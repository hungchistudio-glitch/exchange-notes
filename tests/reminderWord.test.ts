import { describe, expect, it, vi } from "vitest";

import { chooseDueWord, dueWordFor, reminderUrl } from "@/lib/push/dueWord";
import { yumiReminderCopy } from "@/lib/push/yumiReminderCopy";
import { EASY_CARDS, easiestDue, parseReviewScope, scopeParam, scopedReviewWords, startsItself } from "@/lib/review/scope";
import { mapReviewWord, type ReviewWord } from "@/lib/review/getTodaysReview";

/* =========================================================
   A reminder brings one of the reader's own words, and opens that card
   (Chi, 2026-12-21); a reader who has been away starts with the easiest.
   ========================================================= */

const ID = "7d4f8a2e-3b1c-4d5e-9f60-1a2b3c4d5e6f";
const row = (id: string, word: string, over: Record<string, unknown> = {}) =>
  ({ id, word, translation: "雨傘", word_language: "en", texts: null, ...over }) as Parameters<typeof chooseDueWord>[0][number];

describe("the word a reminder carries", () => {
  it("turns with the reader's date, and comes back round", () => {
    const rows = [row("a", "umbrella"), row("b", "window"), row("c", "friend")];
    const days = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"].map((day) => chooseDueWord(rows, day)!.term);
    expect(new Set(days.slice(0, 3)).size).toBe(3);
    expect(days[3]).toBe(days[0]);
  });

  it("passes over what cannot stand in a title, and says none rather than a blank", () => {
    const long = "a phrase far too long to be the title of any notification on a phone";
    expect(chooseDueWord([row("a", long), row("b", ""), row("c", "tea", { translation: "" }), row("d", "window")], "2026-12-21")).toEqual({ id: "d", term: "window" });
    expect(chooseDueWord([row("a", long)], "2026-12-21")).toBeNull();
    expect(chooseDueWord([], "2026-12-21")).toBeNull();
  });

  it("reads the word in its own language", () => {
    expect(chooseDueWord([row("a", "ombrello", { word_language: "it", texts: { it: "l’ombrello", en: "umbrella" } })], "2026-12-21")?.term).toBe("l’ombrello");
  });

  it("opens that card, or the library when there is none", () => {
    expect(reminderUrl({ id: ID, term: "umbrella" })).toBe(`/review?scope=word:${ID}`);
    expect(reminderUrl(null)).toBe("/vocabulary");
  });

  it("goes out without a word when the library cannot be read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const chain = { select: () => chain, eq: () => chain, or: () => chain, order: () => chain, limit: async () => ({ data: null, error: { code: "57014" } }) };
    await expect(dueWordFor({ from: () => chain } as never, "u", "2026-12-21", new Date())).resolves.toBeNull();
    warn.mockRestore();
  });

  it("names the word in every interface language, once, with both languages under it", async () => {
    const languages = ["english", "traditional-chinese", "spanish", "french", "italian", "japanese", "korean"] as const;
    const titles = await Promise.all(languages.map(async (language) => (await yumiReminderCopy(language, "it", "ombrello")).title));
    for (const title of titles) expect(title.split("ombrello")).toHaveLength(2);
    expect(new Set(titles).size).toBe(7);
    const both = await yumiReminderCopy("english", "it", "ombrello");
    expect(both.body.split(" · ")).toHaveLength(2);
    // Without a word it is the line it always was.
    expect((await yumiReminderCopy("english", null, null)).title).toBe("Yumi misses you");
  });
});

const card = (id: string, hard: number): ReviewWord => ({ id, term: id, termLanguage: "en", translation: "x", translationLanguage: "zh-TW", hard });

describe("a review that begins by itself", () => {
  it("is one word, or the easiest; anything else is chosen by the reader", () => {
    expect(parseReviewScope(`word:${ID.toUpperCase()}`)).toEqual({ kind: "word", id: ID });
    expect(parseReviewScope("easy")).toEqual({ kind: "easy" });
    for (const bad of ["word:", "word:all", "easy:3", "easiest"]) expect(parseReviewScope(bad)).toBeNull();
    for (const text of [`word:${ID}`, "easy"]) expect(scopeParam(parseReviewScope(text)!)).toBe(text);
    expect(startsItself(parseReviewScope("easy"))).toBe(true);
    expect(startsItself(parseReviewScope("category:people"))).toBe(false);
    expect(startsItself(null)).toBe(false);
  });

  it("deals only that word", () => {
    const words = [card(ID, 1), card("other", 0)];
    expect(scopedReviewWords(words, { kind: "word", id: ID }, null, null).map((word) => word.id)).toEqual([ID]);
  });

  it("deals the three easiest, what has waited longest first among equals", () => {
    const due = [card("hard", 5), card("first", 1), card("second", 1), card("easiest", 0), card("harder", 9)];
    expect(EASY_CARDS).toBe(3);
    expect(easiestDue(due).map((word) => word.id)).toEqual(["easiest", "first", "second"]);
    expect(easiestDue(due.slice(0, 1))).toHaveLength(1);
  });

  it("measures how hard a word has been from its row", () => {
    const easy = mapReviewWord({ id: "a", word: "tea", translation: "茶", review_count: 4, correct_count: 4, review_lapses: 0 });
    const hard = mapReviewWord({ id: "b", word: "tea", translation: "茶", review_count: 4, correct_count: 1, review_lapses: 3 });
    expect(hard.hard!).toBeGreaterThan(easy.hard!);
  });
});
