import { describe, expect, it } from "vitest";

import { DUE_LIGHT, LEAST_LIGHT, NEW_LIGHT, wordLight } from "@/lib/vocabulary/wordLight";

/* Word Yumi's light is memory (Chi, 2026-12-31: 亮度就是記憶): the brightest just answered, dimmer by the day. */

const NOW = Date.parse("2026-12-31T04:00:00Z");
const DAY = 86_400_000;
const word = (ago: number, every: number, over: object = {}) => ({
  last_reviewed_at: new Date(NOW - ago * DAY).toISOString(),
  next_review_at: new Date(NOW + (every - ago) * DAY).toISOString(),
  review_count: 3,
  correct_count: 2,
  last_review_grade: "good" as const,
  ...over,
});

describe("how brightly a word is remembered", () => {
  it("is at its best just answered, and only dims from there", () => {
    expect(wordLight(word(0, 6), NOW)).toBeCloseTo(1);
    const days = [0, 1, 3, 6, 9, 20, 200].map((ago) => wordLight(word(ago, 6), NOW));
    for (let i = 1; i < days.length; i += 1) expect(days[i]).toBeLessThanOrEqual(days[i - 1]);
    expect(days[3]).toBeCloseTo(DUE_LIGHT);
    expect(days.at(-1)).toBe(LEAST_LIGHT);
  });

  it("dims more slowly the longer it is kept for", () => {
    expect(wordLight(word(3, 24), NOW)).toBeGreaterThan(wordLight(word(3, 6), NOW));
  });

  it("starts lower for a word that was hard, and low for one that was forgotten", () => {
    const [good, hard, again] = (["good", "hard", "again"] as const).map((last_review_grade) => wordLight(word(0, 6, { last_review_grade }), NOW));
    expect(good).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThan(again);
    expect(again).toBeLessThan(NEW_LIGHT);
  });

  it("knows rows from before grades were kept by whether they were ever right", () => {
    expect(wordLight(word(0, 6, { last_review_grade: null }), NOW)).toBeCloseTo(1);
    expect(wordLight(word(0, 6, { last_review_grade: null, correct_count: 0 }), NOW)).toBeLessThan(0.7);
  });

  it("gives a word never answered a light of its own, whenever it was kept", () => {
    expect(wordLight({ last_reviewed_at: null, next_review_at: "2026-01-01T00:00:00Z", review_count: 0, correct_count: 0 }, NOW)).toBe(NEW_LIGHT);
  });

  it("does not forget in twenty minutes a word asked again in ten", () => {
    const minutes = (ago: number, next: number) => ({ last_reviewed_at: new Date(NOW - ago * 60_000).toISOString(), next_review_at: new Date(NOW + (next - ago) * 60_000).toISOString(), review_count: 1, correct_count: 1, last_review_grade: "good" as const });
    expect(wordLight(minutes(20, 10), NOW)).toBeGreaterThan(0.9);
  });

  it("takes a clock that is behind the server's for now", () => {
    expect(wordLight(word(-0.01, 6), NOW)).toBeCloseTo(1);
  });
});
