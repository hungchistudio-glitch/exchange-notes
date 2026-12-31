import type { ReviewGrade } from "@/types/vocabulary";

/** Each answer's colours, on the review page's keys and on a capsule's (their rise and depth are [data-review-grade]'s, app/globals.css). */
export const GRADE_LOOK: Record<ReviewGrade, string> = {
  again: "border border-red-100 bg-red-50 text-red-600",
  hard: "border border-orange-100 bg-orange-50 text-orange-700",
  good: "border border-emerald-100 bg-emerald-50 text-emerald-700",
  easy: "border border-blue-100 bg-blue-50 text-blue-700",
};
