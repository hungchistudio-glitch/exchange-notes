import { beforeEach, describe, expect, it, vi } from "vitest";

import { withAnswer } from "@/hooks/useQuickQuiz";
import { LANGUAGE_CODES, type LanguageCode } from "@/lib/languages";
import { nextReview } from "@/lib/review/schedule";
import { resetFirstAnswersForTests } from "@/lib/review/today";
import type { VocabularyItem } from "@/lib/types/app";
import { memoryOf } from "@/lib/vocabulary/wordLight";
import { layAlike, matchesGroup } from "@/lib/vocabulary/wordSculpture";
import { sidesOf } from "@/lib/vocabulary/wordSides";
import { placeCallout } from "@/lib/vocabulary/wordYumiCallout";
import { lastTourWord, noteTourWord, tourStart } from "@/lib/vocabulary/wordYumiTour";

/* =========================================================
   What Word Yumi's room works out before it shows anything (2026-12-31):
   the two sides of a word, where a listen tour goes on, what an answer
   changes on her, and where the panel of a chosen word may lie.
   ========================================================= */

const NOW = Date.parse("2026-12-31T04:00:00Z");
const DAY = 86_400_000;
const word = (over: Partial<VocabularyItem> = {}) => ({
  id: "w1", user_id: "reader", word: "lantern", translation: "燈籠", word_language: "en", translation_language: "zh-TW",
  texts: { en: "lantern", "zh-TW": "燈籠" }, examples: {}, status: "new", category: "objects", created_at: "2026-12-30T00:00:00.000Z", ...over,
}) as unknown as VocabularyItem;

describe("a word and what it is answered with", () => {
  const texts: Record<LanguageCode, string> = { en: "lantern", "zh-TW": "燈籠", es: "farol", fr: "lanterne", it: "lanterna", ja: "提灯", ko: "등불" };

  it("is never answered with itself, whichever way round it was saved", () => {
    for (const from of LANGUAGE_CODES) for (const to of LANGUAGE_CODES) {
      if (from === to) continue;
      // An older row: only its two languages are in it.
      const item = word({ word: texts[from], translation: texts[to], word_language: from, translation_language: to, texts: { [from]: texts[from], [to]: texts[to] } });
      for (const learning of [from, to]) for (const support of LANGUAGE_CODES) {
        const sides = sidesOf(item, learning, support);
        expect(sides.word).toBe(texts[learning]);
        expect(sides.answer).toBe(texts[learning === from ? to : from]);
        // Said in the voice of the language it is in.
        expect(texts[sides.answerLang]).toBe(sides.answer);
      }
    }
  });

  it("says its meaning only in the reader's own language, and its example only in its own", () => {
    const item = word({ examples: { en: "A paper lantern.", "zh-TW": "紙燈籠。" } });
    expect(sidesOf(item, "en", "zh-TW")).toMatchObject({ word: "lantern", meaning: "燈籠", answer: "燈籠", example: "A paper lantern." });
    expect(sidesOf(item, "zh-TW", "fr")).toMatchObject({ word: "燈籠", meaning: "", answer: "lantern", answerLang: "en", example: "紙燈籠。" });
  });
});

describe("where a listen tour goes on", () => {
  const all = ["a", "b", "c", "d", "e"];
  beforeEach(() => window.localStorage.clear());

  it("starts after the last word heard, and at the beginning once all are", () => {
    expect(tourStart(all, all, null)).toBe(0);
    expect(tourStart(all, all, "b")).toBe(2);
    expect(tourStart(all, all, "e")).toBe(0);
    expect(tourStart(all, all, "taken away since")).toBe(0);
  });

  it("finds its place among fewer words, where a filter has left the last one out", () => {
    expect(tourStart(["a", "c", "e"], all, "b")).toBe(1);
    expect(tourStart(["a", "b"], all, "d")).toBe(0);
  });

  it("is each account's own, and does without a place to keep it", () => {
    noteTourWord("reader", "b");
    expect(lastTourWord("reader")).toBe("b");
    expect(lastTourWord("another")).toBeNull();
    expect(lastTourWord(null)).toBeNull();
    const kept = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(() => noteTourWord("reader", "c")).not.toThrow();
    kept.mockRestore();
  });
});

describe("what an answer changes on her", () => {
  const before = [word(), word({ id: "w2", word: "harbour", texts: { en: "harbour" }, category: "other" })];

  it("is the word, not its place", () => {
    const answered = [{ ...before[0], ...nextReview(before[0], "good", NOW) } as VocabularyItem, before[1]];
    expect(answered[0].status).not.toBe("new");
    expect(layAlike(before, answered, "en")).toBe(true);
  });

  it("but another word, another spelling or another kind lays her out again", () => {
    expect(layAlike(before, [...before, word({ id: "w3" })], "en")).toBe(false);
    expect(layAlike(before, [before[1], before[0]], "en")).toBe(false);
    expect(layAlike(before, [word({ texts: { en: "Lantern" } }), before[1]], "en")).toBe(false);
    expect(layAlike(before, [before[0], { ...before[1], category: "people" } as VocabularyItem], "en")).toBe(false);
    // Learnt in another language, it is another word on her.
    expect(layAlike(before, before.map((item) => ({ ...item, texts: { ...item.texts, "zh-TW": `${item.id}字` } }) as VocabularyItem), "zh-TW")).toBe(false);
  });

  it("stands until the library's own row says the same, or later", () => {
    const answer = nextReview(before[0], "good", NOW);
    expect(withAnswer(before[0], undefined)).toBe(before[0]);
    expect(withAnswer(before[0], answer)).toMatchObject({ id: "w1", word: "lantern", status: "learning", review_count: 1 });
    const later = word({ last_reviewed_at: new Date(NOW + 60_000).toISOString(), status: "mastered" });
    expect(withAnswer(later, answer)).toBe(later);
  });
});

describe("what goes by the clock", () => {
  beforeEach(() => { window.localStorage.clear(); resetFirstAnswersForTests(); });
  const met = (id: string, ago: number, every: number) => word({
    id, status: "learning", review_count: 3, correct_count: 3, last_review_grade: "good", created_at: new Date(NOW - 90 * DAY).toISOString(),
    last_reviewed_at: new Date(NOW - ago * DAY).toISOString(), next_review_at: new Date(NOW + (every - ago) * DAY).toISOString(),
  } as Partial<VocabularyItem>);

  it("counts today's cards as every other screen does, and what is remembered well", () => {
    const words = [
      met("just", 0.1, 6), met("still", 3, 12), met("today", 6.2, 6), met("long ago", 40, 6),
      ...Array.from({ length: 14 }, (_, n) => word({ id: `new ${n}`, created_at: new Date(NOW - n * 3_600_000).toISOString() })),
      word({ id: "no meaning", translation: "", texts: { en: "?" } }),
    ];
    const memory = memoryOf(words, (item) => item.id !== "no meaning", NOW);
    // The one waiting longest first, then ten of the new, the newest kept first.
    expect(memory.today.cards.map((item) => item.id).slice(0, 4)).toEqual(["long ago", "today", "new 0", "new 1"]);
    expect(memory.today.cards).toHaveLength(12);
    expect(memory.today.review).toBe(2);
    expect(memory.strong).toBe(2);
    expect(memory.week).toBe(15);
    const light = (id: string) => memory.lights.get(id)!;
    expect(light("just")).toBeGreaterThan(light("still"));
    expect(light("still")).toBeGreaterThan(light("today"));
    expect(light("today")).toBeGreaterThan(light("long ago"));
  });

  it("filters by how far a word has come", () => {
    const grouping = { collections: [], categoryNames: {} };
    expect([word(), word({ status: "learning" }), word({ status: "mastered" })].map((item) => matchesGroup(item, "s:learning", grouping))).toEqual([false, true, false]);
    expect(matchesGroup(word(), "s:new", grouping)).toBe(true);
  });
});

describe("the panel of the word locked onto", () => {
  const panel = { width: 168, height: 90 };

  it("lies inside what is seen of the stage, and never over the word it is about", () => {
    let placed = 0;
    for (const stage of [{ width: 366, height: 372 }, { width: 366, height: 170 }, { width: 366, height: 104 }, { width: 900, height: 640 }]) {
      for (let x = 20; x < stage.width; x += 23) for (let y = 10; y < stage.height; y += 17) for (const size of [66, 104]) {
        const place = placeCallout({ x, y, size }, stage, panel);
        if (!place) continue;
        placed += 1;
        expect(place.x).toBeGreaterThanOrEqual(0);
        expect(place.x + panel.width).toBeLessThanOrEqual(stage.width);
        expect(place.y).toBeGreaterThanOrEqual(0);
        expect(place.y + panel.height).toBeLessThanOrEqual(stage.height);
        // The card is a lying one: half its long side across, less than a quarter of it up and down.
        const beside = place.x >= x + size / 2 || place.x + panel.width <= x - size / 2;
        const apart = place.y >= y + size / 2 || place.y + panel.height <= y - size / 2;
        expect(beside || apart).toBe(true);
      }
    }
    expect(placed).toBeGreaterThan(400);
  });

  it("is not there at all where a sheet leaves no room for it", () => {
    expect(placeCallout({ x: 183, y: 80, size: 80 }, { width: 366, height: 165 }, panel)).toBeNull();
    expect(placeCallout({ x: 183, y: 80, size: 80 }, { width: 366, height: 372 }, panel)).not.toBeNull();
  });
});
