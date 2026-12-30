import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import type { ReviewGrade } from "@/lib/review/sm2";
import { isReviewUpdate } from "@/lib/review/sm2";
import { nextReview, waitFor, type Scheduled } from "@/lib/review/schedule";

const NOW = Date.parse("2026-12-29T12:00:00.000Z");
const DAY = 86_400_000;
const GRADES: ReviewGrade[] = ["again", "hard", "good", "easy"];

/** A word last answered `ago` days ago, on an interval of `interval` days. */
const word = (interval: number, ago: number, more: Scheduled = {}): Scheduled => ({
  review_ease: 2.5,
  review_repetitions: 3,
  review_interval: interval,
  review_count: 3,
  correct_count: 3,
  review_lapses: 0,
  last_reviewed_at: new Date(NOW - ago * DAY).toISOString(),
  next_review_at: new Date(NOW - (ago - interval) * DAY).toISOString(),
  ...more,
});
const days = (scheduled: Scheduled) => GRADES.map((grade) => nextReview(scheduled, grade, NOW).review_interval);

describe("when a word comes back, worked out on the device", () => {
  it("starts a word never asked: ten minutes, a day, a day, four days", () => {
    expect(days({})).toEqual([0.007, 1, 1, 4]);
    // Its first answer as the row holds it: due at once, never answered.
    expect(days({ next_review_at: new Date(NOW - DAY).toISOString(), review_count: 0 })).toEqual([0.007, 1, 1, 4]);
  });

  it("gives the second step three days or six, and grows by the ease from the third", () => {
    expect(days(word(1, 1, { review_repetitions: 1 }))).toEqual([0.007, 3, 6, 6]);
    // 6 × 2.36 × 0.8, 6 × 2.5, 6 × 2.6 × 1.3.
    expect(days(word(6, 6, { review_repetitions: 2 }))).toEqual([0.007, 11.328, 15, 20.28]);
  });

  it("moves the ease, and keeps it between 1.3 and 3.2", () => {
    expect(GRADES.map((grade) => nextReview(word(6, 6), grade, NOW).review_ease)).toEqual([2.3, 2.36, 2.5, 2.6]);
    expect(nextReview(word(6, 6, { review_ease: 1.3 }), "again", NOW).review_ease).toBe(1.3);
    expect(nextReview(word(6, 6, { review_ease: 3.2 }), "easy", NOW).review_ease).toBe(3.2);
  });

  it("asked early, grows by the part of the interval that has gone by", () => {
    // Half of twenty days gone: half of the way to 50.
    const half = nextReview(word(20, 10), "good", NOW);
    expect(half.review_interval).toBe(35);
    expect(half.review_repetitions).toBe(4);
    // Just answered: it stays where it was, and is no step.
    const now = nextReview(word(20, 0), "good", NOW);
    expect(now.review_interval).toBe(20);
    expect(now.review_repetitions).toBe(3);
    // "Hard" never shortens a word that is asked early.
    expect(nextReview(word(1, 0.5, { review_repetitions: 5 }), "hard", NOW).review_interval).toBeGreaterThanOrEqual(1);
  });

  it("starts a forgotten word again, however far it had come", () => {
    const update = nextReview(word(120, 130, { review_repetitions: 7, review_lapses: 1, review_count: 9, correct_count: 8 }), "again", NOW);
    expect(update).toMatchObject({ review_repetitions: 0, review_interval: 0.007, review_lapses: 2, review_count: 10, correct_count: 8, status: "learning" });
    expect(Date.parse(update.next_review_at) - NOW).toBeCloseTo(0.007 * DAY, -1);
  });

  it("calls a word mastered at the fifth step and three weeks", () => {
    expect(nextReview(word(10, 10, { review_repetitions: 4 }), "good", NOW).status).toBe("mastered");
    expect(nextReview(word(10, 10, { review_repetitions: 3 }), "good", NOW).status).toBe("learning");
    expect(nextReview(word(4, 4, { review_repetitions: 6 }), "good", NOW).status).toBe("learning");
  });

  it("answers in the shape the database does, whatever the row holds", () => {
    for (const grade of GRADES) {
      expect(isReviewUpdate(nextReview({}, grade, NOW))).toBe(true);
      expect(isReviewUpdate(nextReview({ review_ease: null, review_interval: null, last_reviewed_at: "nonsense", next_review_at: null }, grade, NOW))).toBe(true);
      expect(isReviewUpdate(nextReview(word(400, 500, { review_ease: 9, review_repetitions: 40 }), grade, NOW))).toBe(true);
    }
  });
});

/* Two copies of one rule: the database's own answers to these words
   (supabase/tests/late_reviews.sql asks it the same list), and the page's. */
describe("the same words, asked of the database and of the page", () => {
  type Case = {
    name: string;
    word: { ease: number; repetitions: number; interval: number; count: number; correct: number; lapses: number; lastDaysAgo: number | null; dueInDays: number };
    grade: ReviewGrade;
    after: { status: string; interval: number; ease: number; count: number; correct: number; repetitions: number; lapses: number; retention: number };
  };
  const cases = JSON.parse(readFileSync("tests/fixtures/reviewSchedule.json", "utf8")) as Case[];

  it("are one list, in both places", () => {
    const sql = readFileSync("supabase/tests/late_reviews.sql", "utf8").split("$words$");
    expect(sql).toHaveLength(3);
    expect(JSON.parse(sql[1])).toEqual(cases);
    expect(cases.length).toBeGreaterThanOrEqual(76);
  });

  it.each(cases.map((one) => [one.name, one] as const))("%s", (_name, { word: was, grade, after }) => {
    const update = nextReview(
      {
        review_ease: was.ease,
        review_repetitions: was.repetitions,
        review_interval: was.interval,
        review_count: was.count,
        correct_count: was.correct,
        review_lapses: was.lapses,
        last_reviewed_at: was.lastDaysAgo === null ? null : new Date(NOW - was.lastDaysAgo * DAY).toISOString(),
        next_review_at: new Date(NOW + was.dueInDays * DAY).toISOString(),
      },
      grade,
      NOW,
    );
    expect({
      status: update.status,
      interval: update.review_interval,
      ease: update.review_ease,
      count: update.review_count,
      correct: update.correct_count,
      repetitions: update.review_repetitions,
      lapses: update.review_lapses,
      retention: update.retention_score,
    }).toEqual(after);
    // As the database's row does: the weak-spot radar reads it from either.
    expect(update.last_review_grade).toBe(grade);
  });
});

describe("how long that is, said", () => {
  it("in minutes, days, months and years", () => {
    expect(waitFor(0.007)).toEqual({ count: 10, unit: "minutes" });
    expect(waitFor(1)).toEqual({ count: 1, unit: "days" });
    expect(waitFor(11.328)).toEqual({ count: 11, unit: "days" });
    expect(waitFor(30)).toEqual({ count: 30, unit: "days" });
    expect(waitFor(31)).toEqual({ count: 1, unit: "months" });
    expect(waitFor(182)).toEqual({ count: 6, unit: "months" });
    expect(waitFor(365)).toEqual({ count: 1, unit: "years" });
    expect(waitFor(550)).toEqual({ count: 1.5, unit: "years" });
    expect(waitFor(1500)).toEqual({ count: 4, unit: "years" });
  });
});
