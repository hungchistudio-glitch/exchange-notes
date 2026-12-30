import type { ReviewGrade, ReviewUpdate } from "@/lib/review/sm2";

/* =========================================================
   When a word comes back, worked out on the device

   The database decides (private.apply_review_result_atomic): this is the
   same rule written a second time, for the two places that cannot wait for
   it (Chi, 2026-12-29):

     - a grade's key says how soon the word comes back before it is pressed;
     - an answer given with no signal gives the device's own copy its new
       place, and is sent later with the time it was given
       (lib/offline/vocabulary.ts). The database then works it out again, and
       its answer replaces this one.

   Two copies of one rule drift apart unless something compares them:
   supabase/tests/late_reviews.sql runs the words in
   tests/fixtures/reviewSchedule.json through the database, and
   tests/reviewSchedule.test.ts runs the same words through here.

   Everything is counted in whole thousandths of a day, hundredths of ease
   and tenths of a grade's share, as the database's numerics are, so a half
   rounds the way it rounds there and never the way a float does.
   ========================================================= */

/** What a row holds of its schedule; a word never asked holds none of it. */
export type Scheduled = {
  review_ease?: number | null;
  review_repetitions?: number | null;
  review_interval?: number | null;
  review_count?: number | null;
  correct_count?: number | null;
  review_lapses?: number | null;
  last_reviewed_at?: string | null;
  next_review_at?: string | null;
};

/** A row's place in the schedule, and nothing else of it. */
export function scheduleOf(row: Scheduled): Scheduled {
  const { review_ease, review_repetitions, review_interval, review_count, correct_count, review_lapses, last_reviewed_at, next_review_at } = row;
  return { review_ease, review_repetitions, review_interval, review_count, correct_count, review_lapses, last_reviewed_at, next_review_at };
}

const DAY_MS = 86_400_000;
const EASE_MIN = 130;
const EASE_MAX = 320;
/** Forgotten: ten minutes, as the database rounds them (10 / 1440 of a day). */
const FORGOTTEN = 7;

/** What each grade adds to the ease, in hundredths. */
const EASE_STEP: Record<ReviewGrade, number> = { again: -20, hard: -14, good: 0, easy: 10 };
/** What each grade makes of a full interval, in tenths. */
const SHARE: Record<ReviewGrade, number> = { again: 10, hard: 8, good: 10, easy: 13 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const counted = (value: number | null | undefined) => Math.max(0, value ?? 0);
const moment = (value: string | null | undefined) => {
  const at = Date.parse(value ?? "");
  return Number.isFinite(at) ? at : null;
};

/** A word's new place in the schedule once `grade` is given at `now`. */
export function nextReview(word: Scheduled, grade: ReviewGrade, now = Date.now()): ReviewUpdate {
  const easeWas = clamp(Math.round((word.review_ease ?? 2.5) * 100), EASE_MIN, EASE_MAX);
  const intervalWas = Math.round(counted(word.review_interval) * 1000);
  const stepsWas = counted(word.review_repetitions);
  const count = counted(word.review_count) + 1;
  const remembered = grade !== "again";
  const correct = counted(word.correct_count) + (remembered ? 1 : 0);

  const ease = clamp(easeWas + EASE_STEP[grade], EASE_MIN, EASE_MAX);
  let steps = 0;
  let interval = FORGOTTEN;

  if (remembered) {
    steps = stepsWas + 1;
    /* In millionths of a day until it is rounded, the once, at the end. */
    let full =
      steps === 1
        ? (grade === "easy" ? 4 : 1) * 1e6
        : steps === 2
          ? (grade === "hard" ? 3 : 6) * 1e6
          : Math.max(1e6, intervalWas * ease * SHARE[grade]);

    /* Asked before it was due: only the part of the growth that the time
       since the last answer has earned, and no step before halfway. */
    const last = moment(word.last_reviewed_at);
    const due = moment(word.next_review_at);
    if (last !== null && due !== null && now < due && intervalWas > 0) {
      const progress = clamp((now - last) / DAY_MS / (intervalWas / 1000), 0, 1);
      const was = intervalWas * 1000;
      full = Math.max(was, was + (full - was) * progress);
      if (progress < 0.5) steps = stepsWas;
    }
    interval = Math.floor((full + 500) / 1000);
  }

  const days = interval / 1000;
  const retention = Math.round(clamp((correct / count) * 75 + (Math.min(days, 30) / 30) * 25, 0, 100));

  return {
    status: steps >= 5 && days >= 21 ? "mastered" : "learning",
    next_review_at: new Date(now + days * DAY_MS).toISOString(),
    last_reviewed_at: new Date(now).toISOString(),
    review_interval: days,
    review_ease: ease / 100,
    review_count: count,
    correct_count: correct,
    review_repetitions: steps,
    review_lapses: counted(word.review_lapses) + (remembered ? 0 : 1),
    retention_score: retention,
    last_review_grade: grade,
  };
}

/** How long until a word comes back, in the largest unit that says it well. */
export type Wait = { count: number; unit: "minutes" | "days" | "months" | "years" };

export function waitFor(days: number): Wait {
  if (days < 0.5) return { count: Math.max(1, Math.round(days * 1440)), unit: "minutes" };
  if (days < 30.5) return { count: Math.max(1, Math.round(days)), unit: "days" };
  if (days < 350) return { count: Math.round(days / 30.44), unit: "months" };
  // Half a year matters to one that is out for a year and a half.
  return { count: Math.max(1, Math.round((days / 365.25) * 2) / 2), unit: "years" };
}
