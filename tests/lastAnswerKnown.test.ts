import { readFileSync, readdirSync } from "node:fs";

import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { weakWords } from "@/lib/review/weakSpots";
import type { VocabularyItem } from "@/lib/types/app";

import { chainDatabase } from "./helpers/chainDatabase";

vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

/* =========================================================
   What a word was last answered with, on its row
   (Chi, 2026-12-29: 弱點雷達：算進剛答「困難」和「忘記」的字)

   The radar read vocabulary_items.last_review_grade and nothing wrote it, so
   a word answered "hard" was never one of the weak ones. These are the rows
   a database made from the migrations gives, not rows written by hand: the
   radar's other test had given it the grade itself, and passed.
   ========================================================= */

const ME = "aaaaaaaa-0000-4000-8000-000000000001";
const FILL = readFileSync(`supabase/migrations/${readdirSync("supabase/migrations").find((name) => name.endsWith("_last_answer_known.sql"))}`, "utf8");

let db: PGlite;
const keep = async (word: string) =>
  (await db.query<{ id: string }>(
    "insert into public.vocabulary_items (user_id, word, translation, word_language, translation_language) values ($1, $2, '測試', 'en', 'zh-TW') returning id",
    [ME, word],
  )).rows[0].id;

/** Answered as the page does, or as a finished game does. */
const answer = (id: string, grade: string, from: "page" | "game" = "page") =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: ME, role: "authenticated" })]);
    if (from === "game") await tx.query("select private.apply_review_result_atomic($1, $2)", [id, grade]);
    else await tx.query("select public.save_review_answer($1, $2, gen_random_uuid())", [id, grade]);
  });

/** The library as the app reads it, `select *` through PostgREST. */
const library = async () =>
  (await db.query<{ row: VocabularyItem }>("select to_jsonb(v) as row from public.vocabulary_items v where user_id = $1 order by created_at, word", [ME])).rows.map(({ row }) => row);
const lastAnswers = async () => Object.fromEntries((await library()).map((item) => [item.word, item.last_review_grade]));

beforeAll(async () => {
  db = await chainDatabase();
  await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, 'me@example.test', '{}')", [ME]);
});
afterAll(() => db.close());

describe("the words answered before their rows kept it", () => {
  it("are given their newest answer, once", async () => {
    const [twice, once, never] = [await keep("twice"), await keep("once"), await keep("never")];
    for (const [id, grade, at] of [
      [twice, "again", "2026-12-20T10:00:00Z"],
      [twice, "hard", "2026-12-22T10:00:00Z"],
      [twice, "good", "2026-12-21T10:00:00Z"],
      [once, "easy", "2026-11-02T10:00:00Z"],
    ]) {
      await db.query(
        "insert into public.review_events (user_id, vocabulary_item_id, grade, interval_days, ease_factor, created_at) values ($1, $2, $3, 1, 2.5, $4)",
        [ME, id, grade, at],
      );
    }
    const before = await library();

    await db.exec(FILL);
    expect(await lastAnswers()).toEqual({ twice: "hard", once: "easy", never: null });
    // And nothing else of the row, its last change least of all.
    expect((await library()).map((item) => ({ ...item, last_review_grade: null }))).toEqual(before);

    // An answer since then is newer than what the list of answers said.
    await answer(never, "good");
    await db.exec(FILL);
    expect(await lastAnswers()).toEqual({ twice: "hard", once: "easy", never: "good" });
  });
});

describe("a word just answered", () => {
  const weak = async () => weakWords(await library()).map((item) => item.word);

  it.each([["the page", "page"], ["a game", "game"]] as const)("on %s, is on the radar when it was hard or forgotten, and off it when it was not", async (_where, from) => {
    await db.query("delete from public.vocabulary_items where user_id = $1", [ME]);
    const [hard, again, good] = [await keep("hard"), await keep("again"), await keep("good")];
    await answer(hard, "hard", from);
    await answer(again, "again", from);
    await answer(good, "good", from);
    expect(await weak()).toEqual(["again", "hard"]);

    await answer(hard, "good", from);
    await answer(again, "good", from);
    expect(await weak()).toEqual([]);
  });
});
