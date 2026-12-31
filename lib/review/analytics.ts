import type { VocabularyItem } from "@/lib/types/app";
import { calculateRetention } from "@/lib/review/sm2";
import { isDueAt, todaysCards } from "@/lib/review/today";

export type ReviewAnalytics = {
  /** Today's cards: what is to be reviewed and the day's new words (lib/review/today.ts). */
  due: number;
  reviewed: number;
  accuracy: number;
  retention: number;
  mastered: number;
  weak: number;
  /** Words answered today that are no longer due: today's queue, cleared. Sorting one is no answer. */
  clearedToday: number;
};

export function isDue(item: VocabularyItem, now: number) {
  return isDueAt(item, now);
}

export function buildReviewAnalytics(items: VocabularyItem[]): ReviewAnalytics {
  const reviewedItems = items.filter((item) => (item.review_count ?? 0) > 0);
  const totalReviews = reviewedItems.reduce(
    (sum, item) => sum + (item.review_count ?? 0),
    0,
  );
  const correct = reviewedItems.reduce(
    (sum, item) => sum + (item.correct_count ?? 0),
    0,
  );
  const retention = reviewedItems.length
    ? Math.round(
        reviewedItems.reduce((sum, item) => sum + calculateRetention(item), 0) /
          reviewedItems.length,
      )
    : 100;

  const now = Date.now();
  const today = new Date(now).toDateString();

  return {
    due: todaysCards(items, now).cards.length,
    reviewed: totalReviews,
    accuracy: totalReviews ? Math.round((correct / totalReviews) * 100) : 0,
    retention,
    mastered: items.filter((item) => item.status === "mastered").length,
    weak: items.filter(
      (item) => (item.review_lapses ?? 0) >= 2 || calculateRetention(item) < 60,
    ).length,
    clearedToday: items.filter(
      (item) =>
        (item.review_count ?? 0) > 0 &&
        Boolean(item.last_reviewed_at) &&
        new Date(item.last_reviewed_at as string).toDateString() === today &&
        !isDue(item, now),
    ).length,
  };
}
