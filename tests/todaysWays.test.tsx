import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import useTodaysWays, { todaysWays } from "@/hooks/home/useTodaysWays";
import { COACH_FINISHED, setCoachStep } from "@/lib/home/tutorialCoach";
import { reviewWordsOf } from "@/lib/review/getTodaysReview";
import { NEW_A_DAY } from "@/lib/review/today";
import { storyWords } from "@/lib/story/pick";
import { storySample } from "@/lib/story/samples";
import { keepStory } from "@/lib/story/todaysStory";
import type { VocabularyItem } from "@/lib/types/app";

/* When Home offers today's story and the quick sort (Chi, 2027-01-01: 做首頁的
   快速分類和今日故事): only when there is something in them, and by the same
   count as the pages they lead to. */

const place = vi.hoisted(() => ({ off: false }));
vi.mock("@/lib/ai/regionClient", () => ({ aiOffHereOnDevice: () => place.off }));
vi.mock("@/contexts/LearningLanguageContext", () => ({ useOptionalLearningLanguageContext: () => ({ learningLanguage: "en" }) }));

const DAY = 86_400_000;
const NOW = new Date(2027, 0, 1, 15).getTime();
const iso = (days: number) => new Date(NOW + days * DAY).toISOString();
const row = (n: number, more: Partial<VocabularyItem> = {}) => ({
  id: `w${n}`, word: `word${n}`, translation: `字${n}`, word_language: "en", translation_language: "zh-TW", texts: {}, examples: {},
  review_count: 0, last_reviewed_at: null, next_review_at: iso(-1), created_at: iso(-20 + n / 100), ...more,
}) as unknown as VocabularyItem;
/** Answered before; due again in `due` days. */
const met = (n: number, due: number, more: Partial<VocabularyItem> = {}) => row(n, { review_count: 3, last_reviewed_at: iso(-5), next_review_at: iso(due), ...more });
const rows = (count: number, make: (n: number) => VocabularyItem) => Array.from({ length: count }, (_, n) => make(n));
const ways = (items: VocabularyItem[]) => todaysWays(items, "en", NOW);
const story = (more: object = {}) => keepStory({ ...storySample("en"), createdAt: new Date(NOW).toISOString(), readAt: null, ...more });

beforeEach(() => {
  window.localStorage.clear();
  place.off = false;
  setCoachStep(COACH_FINISHED);
});

describe("today's story on Home", () => {
  it("is offered from three of today's words on, and says how many it is made of", () => {
    expect(ways(rows(2, (n) => met(n, -1)))).toBeNull();
    expect(ways(rows(3, (n) => met(n, -1)))).toEqual({ story: { ready: false, words: 3 }, sort: null });
    expect(ways(rows(40, (n) => met(n, -1)))!.story).toEqual({ ready: false, words: 6 });
  });

  it("is still offered to a reader who has done today's cards, out of those", () => {
    const done = rows(5, (n) => met(n, 3, { last_reviewed_at: iso(-0.1) }));
    expect(ways(done)).toEqual({ story: { ready: false, words: 5 }, sort: null });
    expect(ways(rows(5, (n) => met(n, 3)))).toBeNull();
  });

  it("counts what the story's own page counts, whatever the library", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      let at = seed;
      const roll = (most: number) => { at = (at * 48271) % 2147483647; return at % most; };
      const library = rows(roll(90), (n) => {
        const language = (["en", "ja", "fr"] as const)[roll(3)];
        const kind = roll(5);
        const word = { word_language: language, word: roll(9) ? `word${n}` : "x".repeat(41) } as Partial<VocabularyItem>;
        if (kind < 2) return row(n, { ...word, sorted_as: ([null, "learn", "known", "later"] as const)[roll(4)], sorted_at: iso(-2) });
        return met(n, roll(9) - 4, { ...word, review_count: 1 + roll(3), last_reviewed_at: iso(-roll(4) / 8) });
      });
      const page = storyWords(reviewWordsOf(library, NOW), "en", NOW).length;
      expect(ways(library)?.story?.words ?? 0, `library ${seed}`).toBe(page >= 3 ? page : 0);
    }
  });

  it("says when it is written, and is gone for the day once it is read", () => {
    story();
    expect(ways([])).toEqual({ story: { ready: true, words: 6 }, sort: null });
    story({ readAt: new Date(NOW).toISOString() });
    expect(ways(rows(6, (n) => met(n, -1)))).toBeNull();
    // Yesterday's is not today's.
    expect(todaysWays(rows(6, (n) => met(n, -1)), "en", NOW + DAY)!.story).toEqual({ ready: false, words: 6 });
  });

  it("is not offered where the AI is off, unless it is here already", () => {
    place.off = true;
    expect(ways(rows(6, (n) => met(n, -1)))).toBeNull();
    story();
    expect(ways([])!.story).toEqual({ ready: true, words: 6 });
  });
});

describe("the quick sort on Home", () => {
  it("is offered while more new words wait than a day brings out, as on the review page", () => {
    expect(ways(rows(NEW_A_DAY, (n) => row(n)))!.sort).toBeNull();
    expect(ways(rows(NEW_A_DAY + 1, (n) => row(n)))!.sort).toBe(NEW_A_DAY + 1);
    // Sorted already, or asked before: not one of them.
    expect(ways([...rows(NEW_A_DAY, (n) => row(n)), row(90, { sorted_as: "learn", sorted_at: iso(-1) }), met(91, -1)])!.sort).toBeNull();
  });
});

describe("both of them", () => {
  const due = rows(20, (n) => row(n, { next_review_at: new Date(Date.now() - DAY).toISOString() }));

  it("wait for the library, and for the tour to be over", () => {
    const { result, rerender } = renderHook(({ loading }) => useTodaysWays(due, loading), { initialProps: { loading: true } });
    expect(result.current).toBeNull();
    rerender({ loading: false });
    expect(result.current).toEqual({ story: { ready: false, words: 6 }, sort: 20 });
    act(() => setCoachStep(1));
    expect(result.current).toBeNull();
    act(() => setCoachStep(COACH_FINISHED));
    expect(result.current).not.toBeNull();
  });
});
