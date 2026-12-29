import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

/* =========================================================
   A database made from supabase/migrations and nothing else

   Postgres itself, in this process (PGlite), with what Supabase provides
   before our first file (tests/fixtures/supabase.sql) and then every file in
   order. The two extensions that reach out of the database, pg_cron and
   pg_net, are stood in for: a schedule is written down and nothing is sent.
   ========================================================= */

const MIGRATIONS = join(process.cwd(), "supabase/migrations");
let made: Promise<Blob> | null = null;

async function make(): Promise<Blob> {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(readFileSync(join(process.cwd(), "tests/fixtures/supabase.sql"), "utf8"));
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith(".sql")).sort()) {
    const sql = readFileSync(join(MIGRATIONS, file), "utf8")
      .replace(/create extension[^;]*\b(pg_cron|pg_net)\b[^;]*;/gi, "")
      .replace(/create extension if not exists pgcrypto[^;]*;/gi, "create extension if not exists pgcrypto with schema extensions;");
    try {
      await db.exec(`begin;${sql}\n;commit;`);
    } catch (error) {
      throw new Error(`${file}: ${(error as Error).message}`);
    }
  }
  const files = await db.dumpDataDir("none");
  await db.close();
  return files;
}

/** A fresh one each time; the files are run once for all of them. */
export async function chainDatabase(): Promise<PGlite> {
  made ??= make();
  const db = await PGlite.create({ extensions: { pgcrypto }, loadDataDir: await made });
  await db.exec(`set search_path = "$user", public, extensions`);
  return db;
}
