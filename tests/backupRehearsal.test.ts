import { gunzipSync } from "node:zlib";

import type { PGlite } from "@electric-sql/pglite";
import { generateX25519Identity } from "age-encryption";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { CopyUnreadable, readCopy, type NightCopy } from "@/lib/backup/copy";
import { forgottenIn, noteForgotten } from "@/lib/backup/forgotten";
import { fileName, PUBLIC_KEY, runBackup } from "@/lib/backup/nightly";
import { compareStructure, restoreFiles, restoreRows, RestoreRefused } from "@/lib/backup/restore";
import { openWith, recipientOf, sealFor } from "@/lib/backup/seal";
import type { BackupSource } from "@/lib/backup/source";

import { chainDatabase } from "./helpers/chainDatabase";
import { heldStore } from "./helpers/heldStore";

/* =========================================================
   The restore, rehearsed (Chi, 2026-12-29: 自動演練還原)

   A copy nobody has put back is a hope. On every change this makes the
   database from the migrations, gives it made-up readers, copies it the way
   the night does, opens the copy with the key, puts it into a second, new
   database, copies that one too, and holds the two copies to be the same
   line for line.
   ========================================================= */

/* A database is made from 140 files here, twice over; alone it takes ten seconds. */
vi.setConfig({ testTimeout: 60_000, hookTimeout: 120_000 });

const MEI = "a1000000-0000-4000-8000-000000000001";
const LEO = "a2000000-0000-4000-8000-000000000002";
const NOA = "a3000000-0000-4000-8000-000000000003";
const TALK = "c0000000-0000-4000-8000-000000000001";
const HELLO = "hello-of-noa";
const WAS = "https://was.supabase.test";
const IS = "https://is.supabase.test";
const AT = new Date("2026-12-29T18:10:04Z");

/** Everything a column can hold that a careless copy would change. */
const EVERY_KIND = `
  create table public.every_kind (
    who uuid, what text, big bigint, exact numeric, near double precision, small real,
    at timestamptz, day date, clock time, yes boolean, tags text[], people uuid[], said jsonb,
    primary key (who, what));
  alter table public.every_kind enable row level security;`;

const READERS = `
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${MEI}', 'mei@example.test', '{"display_name":"小美"}'),
    ('${LEO}', 'leo@example.test', '{"display_name":"Léo"}'),
    ('${NOA}', 'noa@example.test', '{"display_name":"Noa"}');
  insert into auth.identities (provider_id, user_id, identity_data, provider) values ('g-1', '${MEI}', '{"sub":"g-1"}', 'google');
  insert into public.vocabulary_items (user_id, word, translation, word_language, translation_language, example_sentence, status, confidence)
    select '${MEI}', 'word ' || n, '字 ' || n, 'en', 'zh-TW', case when n % 3 = 0 then E'two\\nlines, "quoted" and a \\\\' end, 'new', 'high' from generate_series(1, 20) n;
  insert into public.vocabulary_items (user_id, word, translation, word_language, translation_language, status) values ('${NOA}', 'été', '夏天', 'fr', 'zh-TW', 'learning');
  update public.profiles set avatar_url = '${WAS}/storage/v1/object/public/avatars/${MEI}/me.webp' where id = '${MEI}';
  insert into public.yumi_hellos (id, owner_id, request_key, sender_exchange_id, mode, pair, source_language, sense)
    select '${HELLO}', '${NOA}', 'request-1', exchange_id, 'standard', array['en', 'fr'], 'en', '{}' from public.profiles where id = '${NOA}';
  insert into public.conversations (id) values ('${TALK}');
  insert into public.conversation_members (conversation_id, user_id) values ('${TALK}', '${MEI}'), ('${TALK}', '${NOA}');
  insert into public.messages (conversation_id, sender_id, body) select '${TALK}', case when n % 2 = 0 then '${MEI}'::uuid else '${NOA}'::uuid end, 'hello ' || n from generate_series(1, 9) n;
  insert into public.every_kind values
    ('${MEI}', E'# not the start of anything\\n{"nor": "this"}', 9007199254740993, 12345678901234567890.123456789, 0.1, 1.5,
     '2026-12-29 03:04:05.678901+08', '2026-02-28', '23:59:59.5', true, array['a,b', 'c"d', null, ''], array['${LEO}'::uuid], '{"深": [1.10, null, "\\u0041"], "n": 9007199254740993}'),
    ('${LEO}', '', null, null, 'NaN', null, null, null, null, null, '{}', null, 'null');`;

/** What readers put in, and whose the database says it is: a hello's picture is nobody's. */
const PICTURES: Record<string, { body: Uint8Array; owner: string | null }> = {
  [`avatars/${MEI}/me.webp`]: { body: new Uint8Array([1, 2, 3]), owner: MEI },
  [`vocabulary-images/${MEI}/tree.jpg`]: { body: new Uint8Array(70_000).fill(7), owner: MEI },
  [`message-attachments/${TALK}/noa.webp`]: { body: new Uint8Array([4]), owner: NOA },
  [`yumi-hellos/${HELLO}/poster.png`]: { body: new Uint8Array([5]), owner: null },
};
const placeOf = (path: string) => [path.slice(0, path.indexOf("/")), path.slice(path.indexOf("/") + 1)] as const;

/** The database as the nightly run reads it, seven rows at a time: every table worth the name comes in pages. */
function sourceOf(db: PGlite, meanwhile?: (table: string, page: number) => Promise<unknown>): BackupSource {
  const one = async <T,>(sql: string, values: unknown[] = []) => (await db.query<{ v: T }>(sql, values)).rows[0].v;
  const pages = new Map<string, number>();
  return {
    address: WAS,
    tables: async () => (await db.query<{ name: string; key: string[]; parents: string[] }>("select * from public.backup_tables()")).rows,
    async page(table, after) {
      const page = await one<{ rows: number; lines: string; last: string | null }>("select public.backup_page($1, $2, 7) as v", [table, after]);
      pages.set(table, (pages.get(table) ?? 0) + 1);
      await meanwhile?.(table, pages.get(table)!);
      return page;
    },
    structure: () => one("select public.backup_structure() as v"),
    file: async (bucket, name) => PICTURES[`${bucket}/${name}`]?.body ?? null,
  };
}

const into = (db: PGlite) => ({ query: async <T,>(sql: string, values?: unknown[]) => (await db.query<T>(sql, values)).rows });

describe("a night's copy, put back", () => {
  let key: string;
  let live: PGlite;
  let text: string;
  let copy: NightCopy;
  let sealed: Uint8Array;
  const { store, things } = heldStore();

  const opened = async (source: BackupSource) => {
    const held = heldStore();
    held.things.set(PUBLIC_KEY, new TextEncoder().encode(await recipientOf(key)));
    const done = await runBackup({ store: held.store, source, now: () => AT });
    if (done.outcome !== "copied") throw new Error(done.outcome);
    return readCopy(gunzipSync(await openWith(key, held.things.get(`nights/${done.night}/copy.age`)!)).toString());
  };

  beforeAll(async () => {
    key = await generateX25519Identity();
    live = await chainDatabase();
    await live.exec(EVERY_KIND);
    await live.exec(READERS);
    for (const [path, { owner }] of Object.entries(PICTURES)) {
      await live.query("insert into storage.objects (bucket_id, name, owner_id, created_at, metadata) values ($1, $2, $3, '2026-05-01', $4)", [
        ...placeOf(path), owner, { eTag: `"${path.length}"`, mimetype: "image/webp", cacheControl: "max-age=3600" },
      ]);
    }

    things.set(PUBLIC_KEY, new TextEncoder().encode(await recipientOf(key)));
    const done = await runBackup({ store, source: sourceOf(live), app: "3f2a", now: () => AT });
    if (done.outcome !== "copied") throw new Error(done.outcome);
    sealed = things.get(`nights/${done.night}/copy.age`)!;
    text = gunzipSync(await openWith(key, sealed)).toString();
    copy = readCopy(text);
  });
  afterAll(() => live?.close());

  it("holds every table there is, whoever made it", async () => {
    const { rows } = await live.query<{ name: string }>(
      "select schemaname || '.' || tablename as name from pg_tables where schemaname in ('public', 'private') order by 1",
    );
    expect([...copy.tables.keys()].filter((name) => /^(public|private)\./.test(name)).sort()).toEqual(rows.map((row) => row.name).sort());
    expect(copy.tables.get("auth.users")).toHaveLength(3);
    expect(copy.tables.get("public.profiles")).toHaveLength(3);
    expect(copy.tables.get("public.vocabulary_items")).toHaveLength(21);
    expect(copy.app).toBe("3f2a");
  });

  it("comes back the same, line for line, in a database made from nothing", async () => {
    const fresh = await chainDatabase();
    await fresh.exec(EVERY_KIND);
    const report = await restoreRows(into(fresh), copy);
    expect(report).toMatchObject({ loose: 0 });

    const after = await opened(sourceOf(fresh));
    for (const [table, rows] of copy.tables) {
      if (table === "storage.objects") continue;
      expect([table, after.tables.get(table)]).toEqual([table, rows]);
    }
    expect(compareStructure(copy.structure, after.structure)).toEqual({ missing: [], different: [], extra: [] });

    // It goes on from there: numbers from the last one, and a new account gets its profile.
    const next = await fresh.query<{ id: number }>(
      "insert into public.messages (conversation_id, sender_id, body) values ($1, $2, 'and on') returning id", [TALK, MEI],
    );
    expect(next.rows[0].id).toBe(10);
    await fresh.query("insert into auth.users (id, email) values ('b0000000-0000-4000-8000-000000000009', 'new@example.test')");
    const { rows } = await fresh.query("select 1 from public.profiles where id = 'b0000000-0000-4000-8000-000000000009'");
    expect(rows).toHaveLength(1);
    await fresh.close();
  });

  it("opens with the restore key and no other, and says nothing closed", async () => {
    expect(Buffer.from(sealed).includes("example.test")).toBe(false);
    await expect(openWith(await generateX25519Identity(), sealed)).rejects.toThrow();
  });

  it("keeps readers' files sealed, under names that say nothing", async () => {
    expect(copy.files).toHaveLength(4);
    for (const file of copy.files) {
      expect(file.at).toMatch(/^files\/[0-9a-f]{64}\.age$/);
      expect(await openWith(key, things.get(file.at)!)).toEqual(PICTURES[`${file.bucket}/${file.name}`].body);
    }
    const names = [...things.keys()].join(" ");
    expect(names).not.toContain(MEI);
  });

  it("moves to a new address with its files, but not with an account deleted since", async () => {
    await noteForgotten(store, NOA);
    const fresh = await chainDatabase();
    await fresh.exec(EVERY_KIND);
    const db = into(fresh);
    const { forgotten } = await restoreRows(db, copy, { address: IS, forgotten: await forgottenIn(store) });
    expect(forgotten).toEqual([NOA]);

    const put = new Map<string, { body: Uint8Array; contentType?: string; cacheControl?: string }>();
    const done = await restoreFiles({
      db, copy, gone: forgotten, store, restoreKey: key,
      async upload(bucket, name, body, as) {
        put.set(`${bucket}/${name}`, { body, ...as });
        // As the Storage API writes it: made now, by the server, which is nobody.
        await fresh.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, name]);
      },
    });
    expect(done).toEqual({ files: 2, missing: [] });
    expect([...put.keys()].sort()).toEqual([`avatars/${MEI}/me.webp`, `vocabulary-images/${MEI}/tree.jpg`]);
    expect(put.get(`avatars/${MEI}/me.webp`)).toEqual({ body: new Uint8Array([1, 2, 3]), contentType: "image/webp", cacheControl: "3600" });

    const { rows: owned } = await fresh.query("select count(*)::int as n from storage.objects where owner_id = $1 and created_at < '2026-06-01'", [MEI]);
    expect(owned).toEqual([{ n: 2 }]);
    const { rows: people } = await fresh.query<{ id: string; avatar_url: string | null }>("select id, avatar_url from public.profiles order by id");
    expect(people).toEqual([
      { id: MEI, avatar_url: `${IS}/storage/v1/object/public/avatars/${MEI}/me.webp` },
      { id: LEO, avatar_url: null },
    ]);
    const { rows: hers } = await fresh.query("select 1 from public.vocabulary_items where user_id = $1", [NOA]);
    expect(hers).toHaveLength(0);
    await fresh.close();
  });

  it("is not taken for whole when it was cut short or a row is gone", () => {
    const lines = text.split("\n");
    const word = lines.findIndex((line) => line.includes('"word 7"'));
    for (const broken of [
      lines.slice(0, -2).join("\n"),
      lines.filter((_, at) => at !== word).join("\n"),
      `${text}{"more":1}\n`,
      "",
    ]) {
      expect(() => readCopy(broken)).toThrow(CopyUnreadable);
    }
  });

  it("never goes over a database with accounts in it, nor into one without its tables", async () => {
    await expect(restoreRows(into(live), copy)).rejects.toThrow(RestoreRefused);

    const other = await chainDatabase();
    await expect(restoreRows(into(other), copy)).rejects.toThrow(/public\.every_kind/);
    await other.exec(EVERY_KIND.replace("yes boolean, ", ""));
    await expect(restoreRows(into(other), copy)).rejects.toThrow(/public\.every_kind\.yes/);
    expect((await other.query("select 1 from auth.users")).rows).toHaveLength(0);
    await other.close();
  });

  it("puts right what changed while the copy was being made", async () => {
    const busy = await chainDatabase();
    await busy.exec(EVERY_KIND);
    await busy.exec(READERS);
    await busy.exec(`insert into public.vocabulary_collections (user_id, name) select '${MEI}', 'list ' || n from generate_series(1, 8) n`);
    const torn = await opened(
      sourceOf(busy, async (table, page) => {
        // A list already copied is deleted and made again: the copy has two of a name only one may have.
        if (table === "public.vocabulary_collections" && page === 1) {
          await busy.exec(`
            with first as (delete from public.vocabulary_collections where id = (select id from public.vocabulary_collections order by id limit 1) returning user_id, name)
            insert into public.vocabulary_collections (id, user_id, name) select 'ffffffff-ffff-4fff-8fff-ffffffffffff', user_id, name from first`);
        }
        // An account is deleted when its words are copied and it is not.
        if (table === "public.vocabulary_items" && page === 3) await busy.query("delete from auth.users where id = $1", [NOA]);
      }),
    );
    expect(torn.tables.get("public.vocabulary_collections")).toHaveLength(9);
    expect(torn.tables.get("public.vocabulary_items")).toHaveLength(21);
    expect(torn.tables.get("auth.users")).toHaveLength(2);
    await busy.close();

    const fresh = await chainDatabase();
    await fresh.exec(EVERY_KIND);
    const { loose, twice } = await restoreRows(into(fresh), torn);
    expect(loose).toBeGreaterThan(0);
    expect(twice).toBe(1);
    const { rows: lists } = await fresh.query<{ id: string }>("select id from public.vocabulary_collections order by id");
    expect(lists).toHaveLength(8);
    // The later of the two is the one there is.
    expect(lists.at(-1)!.id).toMatch(/^ffffffff/);
    const { rows: hers } = await fresh.query("select 1 from public.vocabulary_items where user_id = $1", [NOA]);
    expect(hers).toHaveLength(0);
    await fresh.close();
  });

  it("is read by the server alone", async () => {
    for (const role of ["anon", "authenticated"]) {
      for (const call of ["backup_tables()", "backup_page('auth.users')", "backup_structure()"]) {
        await live.exec(`set role ${role}`);
        await expect(live.query(`select public.${call}`)).rejects.toThrow(/permission denied/);
        await live.exec("reset role");
      }
    }
    await live.exec("set role service_role");
    await expect(live.query("select public.backup_page('auth.sessions')")).rejects.toThrow(/Not a table/);
    await expect(live.query("select public.backup_page('public.profiles; drop table public.notes')")).rejects.toThrow(/Not a table/);
    await live.exec("reset role");
  });

  it("holds what was once made by hand in the dashboard", () => {
    const has = (kind: string, name: RegExp) => copy.structure.some((line) => line[0] === kind && name.test(line[1]));
    expect(has("trigger", /^auth\.users\.on_auth_user_created$/)).toBe(true);
    expect(has("live updates", /^public\.messages$/)).toBe(true);
    for (const bucket of ["avatars", "message-attachments", "vocabulary-images", "yumi-hellos"]) expect(has("bucket", new RegExp(`^${bucket}$`))).toBe(true);
    expect(has("policy", /^storage\.objects\.Members can view attachments$/)).toBe(true);
  });

  it("knows a function by its code, whatever its comments say", async () => {
    const said = async (body: string) => {
      await live.exec(`begin; create function private.told() returns int language plpgsql as $told$ ${body} $told$`);
      const { rows: [{ v }] } = await live.query<{ v: readonly (readonly string[])[] }>("select public.backup_structure() as v");
      await live.exec("rollback");
      return v.find(([kind, name]) => kind === "function" && name === "private.told()")![2];
    };
    const plain = await said("begin return 1; end");
    expect(await said("/* one */ begin -- two (supabase/*.sql)\n return 1; /* three */ end")).toBe(plain);
    // Between two of them there is code.
    expect(await said("/* one */ begin return 2; /* three */ end")).not.toBe(await said("/* one */ begin return 1; /* three */ end"));
  });

  it("says what a database it is about to go into has otherwise", () => {
    const [first, second, ...rest] = copy.structure;
    const is = [...rest, [second[0], second[1], "something else"] as const, ["table", "new", ""] as const];
    expect(compareStructure(copy.structure, is)).toEqual({
      missing: [first], different: [{ was: second, is: [second[0], second[1], "something else"] }], extra: [["table", "new", ""]],
    });
  });

  it("names a file anew for a new key or a new picture", async () => {
    const names = [["k1", "a", "b", "1"], ["k2", "a", "b", "1"], ["k1", "a", "b", "2"], ["k1", "a", "c", "1"]].map((of) => fileName(of[0], of[1], of[2], of[3]));
    expect(new Set(names).size).toBe(4);
    expect(await openWith(key, await sealFor(await recipientOf(key), new Uint8Array(0)))).toHaveLength(0);
  });
});
