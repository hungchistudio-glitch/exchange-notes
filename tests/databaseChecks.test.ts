import { readdirSync, readFileSync } from "node:fs";

import type { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sortedReplies, sortedRow, type SortedReply } from "@/lib/review/quickSort";
import type { SortedAs, VocabularyItem } from "@/lib/types/app";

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

/* Two copies of one rule: what sorting a word does to it, on the phone until
   the database has answered (lib/review/quickSort.ts) and in the database. */
describe("a word sorted before it was ever asked", () => {
  const AT = Date.parse("2026-12-30T13:15:00Z");
  const TOMORROW = Date.parse("2026-12-30T16:00:00Z");
  const HOUR = 3_600_000;
  const WORDS: Record<string, string> = {
    fresh: "status = 'new'",
    "kept a moment after, by a clock that is behind": `created_at = to_timestamp(${(AT + 60_000) / 1000})`,
    "called mastered by hand": "status = 'mastered'",
    "called learning by hand": "status = 'learning'",
    asked: "review_count = 2, correct_count = 1, last_reviewed_at = created_at + interval '1 day', review_interval = 3, review_repetitions = 1, status = 'learning'",
  };
  const SORTS: [SortedAs | null, number][][] = [
    [["known", 0]], [["learn", 0]], [["later", 0]],
    [["known", 0], [null, 5_000]], [["learn", 0], [null, 5_000]], [["later", 0], [null, 5_000]],
    [["known", 0], ["learn", HOUR]], [["later", 0], ["known", HOUR]], [["known", 0], ["later", -1_000]], [["known", 0], [null, 1_000], ["later", 500]],
  ];

  it("stands in the same place on the phone and in the database", async () => {
    db = await chainDatabase();
    const { rows: [{ reader }] } = await db.query<{ reader: string }>("insert into auth.users(id, email, raw_user_meta_data) values (gen_random_uuid(), 'sort@audit.invalid', '{}') returning id as reader");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [reader]);

    const time = (value: unknown) => (value ? Date.parse(String(value)) : null);
    const place = (row: SortedReply) => ({
      ...Object.fromEntries((["sorted_as", "status", "review_count", "correct_count", "review_repetitions", "review_lapses", "retention_score", "last_review_grade"] as const).map((key) => [key, row[key] ?? null])),
      review_interval: Number(row.review_interval), review_ease: Number(row.review_ease),
      sorted_at: time(row.sorted_at), next_review_at: time(row.next_review_at), last_reviewed_at: time(row.last_reviewed_at),
    });

    for (const [name, set] of Object.entries(WORDS)) for (const sorts of SORTS) {
      const what = `${name}: ${sorts.map(([as, later]) => `${as} at ${later}`).join(", ")}`;
      // One word at a time: how many checks fall on a day is the one thing the phone does not know.
      await db.query("delete from public.vocabulary_items where user_id = $1", [reader]);
      const { rows: [{ was }] } = await db.query<{ was: VocabularyItem }>(
        "insert into public.vocabulary_items(user_id, word, translation, word_language, translation_language, texts, created_at, next_review_at) values ($1, $2, '字', 'en', 'zh-TW', jsonb_build_object('en', $2::text, 'zh-TW', '字'), to_timestamp($3::numeric), to_timestamp($3::numeric)) returning to_jsonb(vocabulary_items) as was",
        [reader, what.slice(0, 200), (AT - 72 * HOUR) / 1000],
      );
      const { rows: [{ row }] } = await db.query<{ row: VocabularyItem }>(`update public.vocabulary_items set ${set} where id = $1 returning to_jsonb(vocabulary_items) as row`, [was.id]);
      const given = sorts.map(([as, later]) => ({ id: row.id, as, at: new Date(AT + later).toISOString(), tomorrow: new Date(TOMORROW).toISOString() }));
      const { rows: [{ told }] } = await db.query<{ told: unknown }>("select public.sort_words($1::jsonb) as told", [JSON.stringify(given)]);
      const { rows: [{ now }] } = await db.query<{ now: VocabularyItem }>("select to_jsonb(i) as now from public.vocabulary_items i where id = $1", [row.id]);

      const here = sorts.reduce((word, [as, later]) => sortedRow(word, as, AT + later, TOMORROW), row);
      expect(place(here as SortedReply), what).toEqual(place(now as SortedReply));
      // And what it is told is what is written there.
      expect(sortedReplies(told).map(place), what).toEqual(name === "asked" ? sortedReplies(told).map(() => place(now as SortedReply)) : [place(now as SortedReply)]);
    }
  });
});
