import { beforeEach, describe, expect, it } from "vitest";

import { buildReviewAnalytics } from "@/lib/review/analytics";
import { metToday, NEW_A_DAY, noteFirstAnswer, resetFirstAnswersForTests, todaysCards } from "@/lib/review/today";

/* Today's cards (Chi, 2026-12-27): everything to review, and at most ten new
   words a day, the newest kept first. */

const NOW = new Date(2026, 11, 27, 15).getTime();
const day = (days: number, hour = 9) => new Date(2026, 11, 27 + days, hour).toISOString();

const fresh = (id: string, kept = -1) => ({ id, created_at: day(kept), next_review_at: day(kept), last_reviewed_at: null, review_count: 0 });
const known = (id: string, due: number, last = -5, count = 2) => ({ id, created_at: day(-30), next_review_at: day(due), last_reviewed_at: day(last), review_count: count });

beforeEach(() => {
  window.localStorage.clear();
  resetFirstAnswersForTests();
});

describe("today's cards", () => {
  it("is every word to review, longest waiting first, then ten of the new ones, newest kept first", () => {
    const rows = [
      ...Array.from({ length: 40 }, (_, at) => fresh(`new-${at}`, -40 + at)),
      known("yesterday", -1),
      known("last-week", -7),
      known("tomorrow", 1),
    ];
    const today = todaysCards(rows, NOW);
    expect(today.cards.slice(0, 2).map((word) => word.id)).toEqual(["last-week", "yesterday"]);
    expect(today.cards.slice(2).map((word) => word.id)).toEqual(Array.from({ length: NEW_A_DAY }, (_, at) => `new-${39 - at}`));
    expect(today).toMatchObject({ review: 2, fresh: 10, waiting: 30 });
  });

  it("lets out only what is left of the day's ten, and none once they are met", () => {
    const met = (count: number) => Array.from({ length: count }, (_, at) => known(`met-${at}`, 1, 0, 1));
    const waiting = Array.from({ length: 30 }, (_, at) => fresh(`new-${at}`));
    expect(todaysCards([...met(7), ...waiting], NOW)).toMatchObject({ fresh: 3, waiting: 27 });
    expect(todaysCards([...met(10), ...waiting], NOW)).toMatchObject({ fresh: 0, waiting: 30 });
    // More than ten met today (from free practice): none, never a negative count.
    expect(todaysCards([...met(14), ...waiting], NOW)).toMatchObject({ fresh: 0, waiting: 30 });
  });

  it("still counts a new word answered twice today, and forgets yesterday's", () => {
    const twice = known("twice", 0, 0, 2);
    expect(metToday([twice], NOW)).toBe(0);
    noteFirstAnswer("twice", NOW);
    expect(metToday([twice], NOW)).toBe(1);
    // Kept on the device, so a reload does not free its place.
    resetFirstAnswersForTests();
    expect(metToday([twice], NOW)).toBe(1);
    const tomorrow = NOW + 86_400_000;
    expect(metToday([{ ...twice, last_reviewed_at: new Date(tomorrow).toISOString() }], tomorrow)).toBe(0);
  });

  it("is the number both homes and the library show", () => {
    const rows = [...Array.from({ length: 300 }, (_, at) => fresh(`new-${at}`)), known("a", -1), known("b", -2)];
    expect(buildReviewAnalytics(rows as never).due).toBeLessThanOrEqual(NEW_A_DAY + 2);
  });
});
