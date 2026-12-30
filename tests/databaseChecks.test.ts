import { readdirSync, readFileSync } from "node:fs";

import type { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it, vi } from "vitest";

import { chainDatabase } from "./helpers/chainDatabase";

// The first makes the database from every migration there is, which takes some ten seconds.
vi.setConfig({ testTimeout: 90_000 });

/* =========================================================
   The database's own tests, on every change (2026-12-29)

   supabase/tests/*.sql ask the rules that live in the database: what a
   review pays, which word a game deals, who may read what. They were run by
   hand, against production, when somebody remembered to. Here each runs on a
   database made from the migrations (tests/helpers/chainDatabase.ts); any
   failed expectation in them raises, and the message says which.
   ========================================================= */

const FILES = readdirSync("supabase/tests").filter((name) => name.endsWith(".sql")).sort();
let db: PGlite | null = null;
afterEach(async () => {
  await db?.close();
  db = null;
});

describe("supabase/tests, on a database made from the migrations", () => {
  it("finds them", () => expect(FILES.length).toBeGreaterThanOrEqual(13));

  it.each(FILES)("%s", async (file) => {
    db = await chainDatabase();
    await db.exec(readFileSync(`supabase/tests/${file}`, "utf8"));
  });
});
