import "./alias-hooks.mjs";

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

const { readCopy } = await import("@/lib/backup/copy");
const { forgottenIn } = await import("@/lib/backup/forgotten");
const { nightsIn } = await import("@/lib/backup/nightly");
const { compareStructure, filesFor, restoreFiles, restoreRows } = await import("@/lib/backup/restore");
const { findRestoreKey, openWith } = await import("@/lib/backup/seal");
const { connectedStore } = await import("@/lib/backup/store");

/* =========================================================
   Puts a night's copy into a new database (Chi, 2026-12-29)

   supabase/RESTORE.md has the whole way from an empty project to an open
   app; this is one step of it.

     node --env-file=.env.restore scripts/restore-backup.mjs
         opens the newest copy, says what is in it and how the database it
         would go into differs, and writes nothing
     … --apply          puts the rows in, then the readers' files
     … --files          the files alone, if the network failed half way
     … --night=<name>   another night than the newest

   Reads from the environment (.env.restore, which git ignores):

     RESTORE_DATABASE_URL       the new project's connection string
     RESTORE_SUPABASE_URL       its address, https://….supabase.co
     RESTORE_SERVICE_ROLE_KEY   its service role key, for the files
     RESTORE_KEY_FILE           where the restore key's file is
     BLOB_READ_WRITE_TOKEN      of the store the copies are in, or
     RESTORE_FROM               a folder they were downloaded to, laid out
                                as in the store (nights/, files/, forgotten/)
   ========================================================= */

const flags = new Set(process.argv.slice(2));
const wanted = process.argv.find((flag) => flag.startsWith("--night="))?.slice("--night=".length);
const need = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set. See supabase/RESTORE.md.`);
  return value;
};

/** The store's own layout, in a folder. Only read. */
async function folderStore(folder) {
  const { readdir, readFile, stat } = await import("node:fs/promises");
  return {
    get: async (path) => (existsSync(join(folder, path)) ? new Uint8Array(await readFile(join(folder, path))) : null),
    async list(prefix) {
      const top = join(folder, prefix);
      if (!existsSync(top)) return [];
      const found = (await readdir(top, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile());
      return Promise.all(
        found.map(async (entry) => {
          const full = join(entry.parentPath, entry.name);
          const { size, mtime } = await stat(full);
          return { path: full.slice(folder.length).replace(/^\/+/, ""), size, at: mtime };
        }),
      );
    },
  };
}

const store = process.env.RESTORE_FROM ? await folderStore(need("RESTORE_FROM")) : connectedStore();
if (!store) throw new Error("Neither RESTORE_FROM nor BLOB_READ_WRITE_TOKEN is set. See supabase/RESTORE.md.");
const restoreKey = findRestoreKey(readFileSync(need("RESTORE_KEY_FILE"), "utf8"));
if (!restoreKey) throw new Error("There is no restore key in RESTORE_KEY_FILE.");

const nights = (await nightsIn(store)).filter((night) => night.about);
const night = wanted ? nights.find((one) => one.night === wanted) : nights[0];
if (!night) throw new Error(`No whole copy${wanted ? ` named ${wanted}` : ""}. There are: ${nights.map((one) => one.night).join(", ") || "none"}`);

const sealed = await store.get(`nights/${night.night}/copy.age`);
const copy = readCopy(gunzipSync(await openWith(restoreKey, sealed)).toString());
const forgotten = await forgottenIn(store);
console.log(`The copy of ${night.night}: ${copy.tables.size} tables, ${copy.rows} rows, ${copy.files.length} files.`);
console.log(`Made while commit ${copy.app || "(unknown)"} was live, from ${copy.from}.`);

const sql = postgres(need("RESTORE_DATABASE_URL"), { max: 1, prepare: false, onnotice: () => {} });
const db = { query: (text, values = []) => sql.unsafe(text, values) };

try {
  const address = need("RESTORE_SUPABASE_URL").replace(/\/+$/, "");
  const [{ made }] = await db.query("select to_regprocedure('public.backup_structure()') is not null as made");
  if (!made) throw new Error("There is nothing in this database yet. Apply the migrations of that commit first (supabase/RESTORE.md, 4).");
  const [{ is }] = await db.query("select public.backup_structure() as is");
  const { missing, different, extra } = compareStructure(copy.structure, is);
  for (const [kind, name] of missing) console.log(`  not here    ${kind} ${name}`);
  for (const { was: [kind, name] } of different) console.log(`  not the same ${kind} ${name}`);
  for (const [kind, name] of extra) console.log(`  only here   ${kind} ${name}`);
  console.log(missing.length + different.length + extra.length ? "The database differs from the one copied in the lines above." : "The database is made as the one copied was.");

  let gone = [];
  if (flags.has("--apply")) {
    const done = await restoreRows(db, copy, { address, forgotten, say: (what) => console.log(`  ${what}`) });
    gone = done.forgotten;
    console.log(`Rows in: ${done.rows} in ${done.tables} tables. In the copy twice: ${done.twice}. Pointing at nothing, put right: ${done.loose}. Deleted again: ${gone.length} accounts.`);
  } else {
    gone = copy.tables.get("auth.users").map((row) => JSON.parse(row).id).filter(forgotten);
  }

  if (flags.has("--apply") || flags.has("--files")) {
    const client = createClient(address, need("RESTORE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
    const { files, missing: lost } = await restoreFiles({
      db, copy, gone, store, restoreKey,
      async upload(bucket, name, body, { contentType, cacheControl }) {
        const { error } = await client.storage.from(bucket).upload(name, body, { contentType, cacheControl, upsert: true });
        if (error) throw new Error(`${bucket}/${name}: ${error.message}. The rows are in; run this again with --files.`);
      },
      say: (what) => console.log(`  ${what}`),
    });
    console.log(`Files in: ${files}.${lost.length ? ` Not in the store: ${lost.join(", ")}` : ""}`);
  } else {
    console.log(`Nothing was written. With --apply: every row, ${filesFor(copy, gone).length} files, and ${gone.length} accounts deleted since left out.`);
  }
} finally {
  await sql.end();
}
