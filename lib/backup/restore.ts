import type { CopiedFile, NightCopy, StructureLine } from "@/lib/backup/copy";
import { openWith } from "@/lib/backup/seal";
import type { BackupStore } from "@/lib/backup/store";

/* =========================================================
   Putting a copy back (Chi, 2026-12-29: 自動演練還原)

   Into a new, empty database whose structure is this repository's
   migrations; never over one with accounts in it. Every row goes in in one
   transaction, with triggers and foreign keys asleep: a row put back is not
   a new account to be welcomed with an egg, nor a word kept to be paid for.
   Then what pointed at something deleted while the copy was being made is
   put right, whoever deleted their account since is deleted again, and only
   then is any of it kept. The readers' files go in after that, one by one.

   scripts/restore-backup.mjs runs it on a real database (supabase/RESTORE.md
   says how), and tests/backupRehearsal.test.ts on a made-up one, on every
   change.
   ========================================================= */

export type RestoreDatabase = {
  query<T>(sql: string, values?: unknown[]): Promise<T[]>;
};

export type RestoreOptions = {
  /** The new project's address: whole addresses of pictures in the rows move with it. */
  address?: string;
  /** Whose account was deleted after the copy was made (lib/backup/forgotten.ts). */
  forgotten?: (accountId: string) => boolean;
  say?: (what: string) => void;
};

export type RestoreReport = {
  tables: number;
  rows: number;
  /** Rows the copy held twice, changed between two pages of it: the later one is kept. */
  twice: number;
  /** Rows let go, or set loose, because what they pointed at was not in the copy. */
  loose: number;
  /** Accounts deleted since, and deleted again here. */
  forgotten: string[];
};

export class RestoreRefused extends Error {}

/** Files go through the Storage API, which makes their rows itself; its buckets are the migrations'. */
export const LEFT_TO_STORAGE = new Set(["storage.objects", "storage.buckets"]);
const ROWS_AT_ONCE = 500;

const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`;
const tableOf = (name: string) => name.split(".").map(quoted).join(".");

export type StructureDifference = {
  missing: StructureLine[];
  different: { was: StructureLine; is: StructureLine }[];
  extra: StructureLine[];
};

/** What the copied database had and this one has not, has otherwise, or has besides. */
export function compareStructure(was: readonly StructureLine[], is: readonly StructureLine[]): StructureDifference {
  const at = ([kind, name]: StructureLine) => `${kind}\n${name}`;
  const now = new Map(is.map((line) => [at(line), line]));
  const then = new Set(was.map(at));
  return {
    missing: was.filter((line) => !now.has(at(line))),
    different: was.flatMap((line) => {
      const other = now.get(at(line));
      return other && other[2] !== line[2] ? [{ was: line, is: other }] : [];
    }),
    extra: is.filter((line) => !then.has(at(line))),
  };
}

export async function restoreRows(
  db: RestoreDatabase,
  copy: NightCopy,
  { address = copy.from, forgotten, say = () => {} }: RestoreOptions = {},
): Promise<RestoreReport> {
  const [{ accounts }] = await db.query<{ accounts: number }>("select count(*)::int as accounts from auth.users");
  if (accounts > 0) throw new RestoreRefused(`This database has ${accounts} accounts in it. A copy goes into an empty one.`);

  const plan = await planFor(db, copy, say);
  const moved = (row: string) => (copy.from && address !== copy.from ? row.replaceAll(copy.from, address) : row);

  await db.query("begin");
  try {
    await db.query("set local session_replication_role = replica");
    // What the migrations put in themselves (the shop, the word banks) is in the copy too.
    for (const { name } of plan) await db.query(`delete from ${tableOf(name)}`);

    let rows = 0;
    let twice = 0;
    for (const table of plan) {
      const columns = table.columns.map(quoted).join(", ");
      const copied = `select ${columns} from jsonb_populate_recordset(null::${tableOf(table.name)}, $1::text::jsonb)`;
      // The last read first: of a row that changed between two pages, the later is the one that stays.
      const lines = table.rows.map(moved).reverse();
      for (let from = 0; from < lines.length; from += ROWS_AT_ONCE) {
        const some = lines.slice(from, from + ROWS_AT_ONCE);
        const values = [`[${some.join(",")}]`];
        const [{ put }] = await db.query<{ put: number }>(
          `with done as (
             insert into ${tableOf(table.name)} (${columns}) overriding system value ${copied} on conflict do nothing returning 1
           ) select count(*)::int as put from done`,
          values,
        );
        const [{ other }] = await db.query<{ other: number }>(
          `select count(*)::int as other from (${copied} except select ${columns} from ${tableOf(table.name)}) as not_as_copied`,
          values,
        );
        const again = some.length - put;
        if (other > again) throw new Error(`${other - again} rows of ${table.name} did not go in as they were copied.`);
        rows += put;
        twice += again;
      }
      if (lines.length) say(`${table.name}: ${lines.length}`);
    }

    const loose = await putRightWhatIsLoose(db);
    const gone = forgotten ? await forgetAgain(db, forgotten) : [];
    await nextNumbers(db);
    await db.query("commit");
    return { tables: plan.length, rows, twice, loose, forgotten: gone };
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}

/** Which columns of which tables are filled; refuses a database the rows do not fit. */
async function planFor(db: RestoreDatabase, copy: NightCopy, say: (what: string) => void) {
  const here = new Map<string, Map<string, boolean>>();
  for (const { table, column, generated } of await db.query<{ table: string; column: string; generated: boolean }>(`
    select n.nspname || '.' || c.relname as "table", a.attname as "column", a.attgenerated <> '' as generated
      from pg_catalog.pg_attribute a
      join pg_catalog.pg_class c on c.oid = a.attrelid and c.relkind = 'r'
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
     where n.nspname in ('public', 'private', 'auth') and a.attnum > 0 and not a.attisdropped`)) {
    here.set(table, (here.get(table) ?? new Map<string, boolean>()).set(column, generated));
  }

  const lacking: string[] = [];
  const plan = [...copy.tables]
    .filter(([name]) => !LEFT_TO_STORAGE.has(name))
    .map(([name, rows]) => {
      const columns = here.get(name);
      if (!columns) lacking.push(name);
      const copied = rows.length ? Object.keys(JSON.parse(rows[0]) as object) : [];
      for (const column of copied.filter((of) => columns && !columns.has(of))) {
        // The accounts' own table is Supabase's, and changes with its versions.
        if (name.startsWith("auth.")) say(`${name}.${column} is not in this database and is left out.`);
        else lacking.push(`${name}.${column}`);
      }
      // A generated column is in a copied row, and is worked out again here.
      return { name, rows, columns: copied.filter((column) => columns?.get(column) === false) };
    });
  if (lacking.length) {
    throw new RestoreRefused(`This database has no ${lacking.join(", ")}. Its migrations have to be those of commit ${copy.app || "the copy was made at"}.`);
  }
  return plan;
}

/**
 * The tables are read one after another, and an account deleted meanwhile
 * may be in some and not in others. What points at a row that is not there
 * does what its foreign key says of a deletion: goes too, or points nowhere.
 */
async function putRightWhatIsLoose(db: RestoreDatabase): Promise<number> {
  const keys = await db.query<{ child: string; parent: string; nulls: boolean; from: string[]; to: string[] }>(`
    select f.conrelid::regclass::text as child, f.confrelid::regclass::text as parent, f.confdeltype = 'n' as nulls,
           (select array_agg(quote_ident(a.attname) order by k.at) from unnest(f.conkey) with ordinality k(n, at)
              join pg_catalog.pg_attribute a on a.attrelid = f.conrelid and a.attnum = k.n) as "from",
           (select array_agg(quote_ident(a.attname) order by k.at) from unnest(f.confkey) with ordinality k(n, at)
              join pg_catalog.pg_attribute a on a.attrelid = f.confrelid and a.attnum = k.n) as "to"
      from pg_catalog.pg_constraint f
      join pg_catalog.pg_namespace n on n.oid = f.connamespace
     where f.contype = 'f' and (n.nspname in ('public', 'private') or f.conrelid = 'auth.identities'::regclass)`);

  let all = 0;
  for (let found = 1; found > 0; ) {
    found = 0;
    for (const { child, parent, nulls, from, to } of keys) {
      const loose = `${from.map((column) => `c.${column} is not null`).join(" and ")}
        and not exists (select 1 from ${parent} p where ${from.map((column, i) => `p.${to[i]} = c.${column}`).join(" and ")})`;
      const [{ n }] = await db.query<{ n: number }>(
        nulls
          ? `with done as (update ${child} c set ${from.map((column) => `${column} = null`).join(", ")} where ${loose} returning 1) select count(*)::int as n from done`
          : `with done as (delete from ${child} c where ${loose} returning 1) select count(*)::int as n from done`,
      );
      found += n;
    }
    all += found;
  }
  return all;
}

/** Awake again, the database deletes these accounts the way the app does (app/api/account/route.ts). */
async function forgetAgain(db: RestoreDatabase, forgotten: (accountId: string) => boolean): Promise<string[]> {
  const accounts = await db.query<{ id: string }>("select id::text as id from auth.users");
  const gone = accounts.map((account) => account.id).filter(forgotten);
  await db.query("set local session_replication_role = origin");
  for (const id of gone) {
    await db.query("select * from public.prepare_account_deletion($1::text::uuid)", [id]);
    await db.query("delete from auth.users where id = $1::text::uuid", [id]);
  }
  return gone;
}

/** A numbered table goes on from its last number, not from one. */
async function nextNumbers(db: RestoreDatabase) {
  const numbered = await db.query<{ sequence: string; table: string; column: string }>(`
    select s.oid::regclass::text as sequence, d.refobjid::regclass::text as "table", quote_ident(a.attname) as "column"
      from pg_catalog.pg_class s
      join pg_catalog.pg_depend d on d.objid = s.oid and d.classid = 'pg_catalog.pg_class'::regclass and d.deptype in ('a', 'i')
      join pg_catalog.pg_attribute a on a.attrelid = d.refobjid and a.attnum = d.refobjsubid
      join pg_catalog.pg_namespace n on n.oid = s.relnamespace
     where s.relkind = 'S' and n.nspname in ('public', 'private')`);
  for (const { sequence, table, column } of numbered) {
    await db.query(
      `select setval($1::text::regclass, greatest(coalesce(max(${column}), 0), 1), coalesce(max(${column}), 0) > 0) from ${table}`,
      [sequence],
    );
  }
}

/* ── The readers' files ── */

type FileRow = {
  bucket_id: string;
  name: string;
  owner_id: string | null;
  created_at: string;
  metadata: { mimetype?: string; cacheControl?: string } | null;
};

const rowsOf = <T>(copy: NightCopy, table: string) => (copy.tables.get(table) ?? []).map((row) => JSON.parse(row) as T);

/** The files to put back: all but those of accounts deleted since. */
export function filesFor(copy: NightCopy, gone: readonly string[]): (CopiedFile & { row: FileRow })[] {
  const away = new Set(gone);
  // A hello's picture has no owner of its own: its folder is the hello's id.
  const hellos = new Map(rowsOf<{ id: string; owner_id: string }>(copy, "public.yumi_hellos").map((hello) => [hello.id, hello.owner_id]));
  const rows = new Map(rowsOf<FileRow>(copy, "storage.objects").map((row) => [`${row.bucket_id}/${row.name}`, row]));
  return copy.files.flatMap((file) => {
    const row = rows.get(`${file.bucket}/${file.name}`);
    const folder = file.name.split("/")[0];
    return !row || away.has(row.owner_id ?? hellos.get(folder) ?? folder) ? [] : [{ ...file, row }];
  });
}

export async function restoreFiles({
  db,
  copy,
  gone,
  store,
  restoreKey,
  upload,
  say = () => {},
}: {
  db: RestoreDatabase;
  copy: NightCopy;
  gone: readonly string[];
  store: Pick<BackupStore, "get">;
  restoreKey: string;
  upload: (bucket: string, name: string, body: Uint8Array, as: { contentType?: string; cacheControl?: string }) => Promise<void>;
  say?: (what: string) => void;
}): Promise<{ files: number; missing: string[] }> {
  const missing: string[] = [];
  const files = filesFor(copy, gone);
  let done = 0;
  for (const { at, bucket, name, row } of files) {
    const sealed = await store.get(at);
    if (!sealed) {
      missing.push(`${bucket}/${name}`);
      continue;
    }
    await upload(bucket, name, await openWith(restoreKey, sealed), {
      contentType: row.metadata?.mimetype,
      cacheControl: row.metadata?.cacheControl?.replace(/^max-age=/, ""),
    });
    // Uploaded by the server, just now. Whose it is decides who may change it, and what goes with an account.
    await db.query("update storage.objects set owner_id = $3::text, created_at = $4::text::timestamptz where bucket_id = $1::text and name = $2::text", [
      bucket, name, row.owner_id, row.created_at,
    ]);
    done += 1;
    if (done % 25 === 0) say(`${done} of ${files.length} files`);
  }
  return { files: done, missing };
}
