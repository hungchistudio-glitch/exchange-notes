import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import useCapsules from "@/hooks/pet/useCapsules";
import { capsuleQueue, isResting, keepPlaces } from "@/lib/pet/capsules";
import { nextReview } from "@/lib/review/schedule";
import { NEW_A_DAY, noteFirstAnswer, resetFirstAnswersForTests, todaysCards } from "@/lib/review/today";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   Which words are letter capsules (Chi, 2026-12-30: 餵食就是複習 · 到期的字
   會變回膠囊，首頁永遠有東西可餵; 忘了，膠囊浮回去，十分鐘後再來)
   ========================================================= */

const NOW = Date.parse("2026-12-30T12:00:00+08:00");
const DAY = 86_400_000;
const ago = (days: number) => new Date(NOW - days * DAY).toISOString();

function word(id: string, more: Partial<VocabularyItem> = {}): VocabularyItem {
  return {
    id,
    word: id,
    translation: `${id} gloss`,
    word_language: "en",
    translation_language: "es",
    texts: { en: id, es: `${id} gloss` },
    examples: {},
    created_at: ago(30),
    status: "new",
    ...more,
  } as VocabularyItem;
}
/** Answered before: due `days` ago, or in so many days when negative. */
const met = (id: string, days: number, more: Partial<VocabularyItem> = {}) =>
  word(id, { status: "learning", review_count: 2, last_reviewed_at: ago(days + 1), next_review_at: ago(days), last_review_grade: "good", ...more });
/** Forgotten so many minutes ago. */
const forgotten = (id: string, minutes: number) =>
  word(id, { ...nextReview({}, "again", NOW - minutes * 60_000) });
const ids = (words: { id: string }[]) => words.map((one) => one.id);

beforeEach(() => {
  resetFirstAnswersForTests();
  window.localStorage.clear();
});

describe("which words are capsules", () => {
  it("asks first what the day asks for, in the order every other screen has it", () => {
    const words = [
      ...Array.from({ length: 14 }, (_, at) => word(`new${at}`, { created_at: ago(at) })),
      met("yesterday", 1), met("longest", 9), met("not yet", -3),
    ];
    const { words: queue, today } = capsuleQueue(words, NOW);
    const cards = todaysCards(words, NOW).cards;
    expect(today).toBe(cards.length);
    expect(ids(queue.slice(0, today))).toEqual(ids(cards));
    expect(ids(queue.slice(0, 3))).toEqual(["longest", "yesterday", "new0"]);
    // Beyond the day's ten, for whoever goes on feeding.
    expect(ids(queue.slice(today))).toEqual(["new10", "new11", "new12", "new13"]);
    // Answered, and its day has not come: no capsule.
    expect(ids(queue)).not.toContain("not yet");
  });

  it("goes on having some once the day's new words are done, counted by nobody", () => {
    const words = Array.from({ length: 15 }, (_, at) => word(`new${at}`, { created_at: ago(at) }));
    const done = words.map((one, at) => at < NEW_A_DAY ? { ...one, ...nextReview({}, "good", NOW) } : one);
    done.slice(0, NEW_A_DAY).forEach((one) => noteFirstAnswer(one.id, NOW));
    const { words: queue, today } = capsuleQueue(done, NOW);
    expect(today).toBe(0);
    expect(queue).toHaveLength(5);
  });

  it("keeps a word just forgotten as one that rests, until its ten minutes are over", () => {
    const words = [forgotten("just", 1), forgotten("almost", 9), met("due", 1), word("new")];
    expect(ids(capsuleQueue(words, NOW).words)).toEqual(["due", "new", "almost", "just"]);
    expect(words.filter((one) => isResting(one, NOW)).map((one) => one.id)).toEqual(["just", "almost"]);
    // Ten minutes on, both are asked again.
    expect(capsuleQueue(words, NOW + 10 * 60_000).words.some((one) => isResting(one, NOW + 10 * 60_000))).toBe(false);
    expect(ids(capsuleQueue(words, NOW + 10 * 60_000).words)).toEqual(["due", "almost", "just", "new"]);
  });
});

describe("where they stand", () => {
  const queue = Array.from({ length: 9 }, (_, at) => `w${at}`);

  it("leaves everyone where they are when one goes, and gives its place to the next", () => {
    const before = keepPlaces([], queue, 4);
    expect(before).toEqual(["w0", "w1", "w2", "w3"]);
    expect(keepPlaces(before, queue.filter((id) => id !== "w1"), 4)).toEqual(["w0", "w4", "w2", "w3"]);
  });

  it("lets nobody on the screen be pushed out by a word that has just fallen due", () => {
    expect(keepPlaces(["w3", "w4"], ["urgent", ...queue], 2)).toEqual(["w3", "w4"]);
    expect(keepPlaces(["w3", "w4"], ["urgent", ...queue.filter((id) => id !== "w4")], 2)).toEqual(["w3", "urgent"]);
  });

  it("closes up when there are fewer than places", () => {
    expect(keepPlaces(["a", "b", "c"], ["c", "a"], 3)).toEqual(["a", "c"]);
  });

  it("lets resting ones hold a third of the places while others wait, and all of them when none do", () => {
    const resting = new Set(["r0", "r1", "r2", "r3", "r4"]);
    const rested = [...resting];
    // Those back soonest make room; the one forgotten last is still seen.
    expect(keepPlaces(rested, [...rested, ...queue], 6, resting)).toEqual(["w0", "w1", "w2", "r3", "r4", "w3"]);
    // Two others waiting: only as many make room as there is anyone to take it.
    expect(keepPlaces(["r0", "r1", "r2", "r3", "r4", "w8"], [...rested, "w8", "w0", "w1"], 6, resting))
      .toEqual(["w0", "w1", "r2", "r3", "r4", "w8"]);
    expect(keepPlaces(rested, rested, 6, resting)).toEqual(rested);
    expect(keepPlaces([], [...rested, "w0"], 6, resting)).toEqual(["r0", "r1", "w0", "r2", "r3", "r4"]);
  });

  it("has nothing left to change once it has settled", () => {
    const resting = new Set(queue.filter((_, at) => at % 2));
    for (let limit = 1; limit < 12; limit += 1) {
      for (const before of [[], ["w8", "w1", "w3", "gone"], ["w1", "w3", "w5", "w7", "w0"]]) {
        const once = keepPlaces(before, queue, limit, resting);
        expect(keepPlaces(once, queue, limit, resting)).toEqual(once);
        expect(new Set(once).size).toBe(once.length);
        expect(once).toHaveLength(Math.min(limit, queue.length));
      }
    }
  });
});

describe("the capsules of a screen", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => { vi.useRealTimers(); });

  const screen = (first: VocabularyItem[], places = 3) => renderHook(
    ({ items }) => useCapsules(items, { places, learningLanguage: "en", supportLanguage: "es" }),
    { initialProps: { items: first } },
  );

  it("shows as many as it has places for, then the rest of the day's, and never the others", () => {
    const words = Array.from({ length: 25 }, (_, at) => word(`new${at}`, { created_at: ago(at) }));
    const { result } = screen(words, 3);
    expect(ids(result.current)).toEqual(Array.from({ length: NEW_A_DAY }, (_, at) => `new${at}`));
  });

  it("takes away the one answered, and brings a word back when its day comes", () => {
    const words = [met("a", 5), met("b", 4), met("c", 3), met("d", 2)];
    const { result, rerender } = screen(words);
    expect(ids(result.current)).toEqual(["a", "b", "c", "d"]);
    const answered = words.map((one) => one.id === "b" ? { ...one, ...nextReview(one, "good", NOW) } : one);
    rerender({ items: answered });
    expect(ids(result.current)).toEqual(["a", "d", "c"]);
  });

  it("asks a forgotten one again after ten minutes, with the app left open", () => {
    const words = [forgotten("a", 0), met("b", 4)];
    const { result } = screen(words);
    const resting = () => result.current.filter((cookie) => cookie.restsUntil).map((cookie) => cookie.id);
    expect(resting()).toEqual(["a"]);
    act(() => { vi.advanceTimersByTime(9 * 60_000); });
    expect(resting()).toEqual(["a"]);
    act(() => { vi.advanceTimersByTime(2 * 60_000); });
    expect(resting()).toEqual([]);
    expect(ids(result.current)).toContain("a");
  });
});
