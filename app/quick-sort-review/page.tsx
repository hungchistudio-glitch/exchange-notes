import { Suspense } from "react";

import QuickSortReview from "@/components/review/sort/QuickSortReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * Quick sort without an account (Chi, 2026-12-31: 快速分類): the real page
 * over words made up for it, nothing saved. ?mode=cosmic for Yumi Cosmic,
 * ?words=300 for a large library.
 */
export const metadata = {
  title: "Quick sort review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string; words?: string; round?: string }> }) {
  reviewRouteOnly();
  const { mode, words, round } = await searchParams;
  return (
    <Suspense fallback={null}>
      <QuickSortReview cosmic={mode === "cosmic"} words={Number(words) > 0 ? Math.min(2_000, Math.ceil(Number(words))) : null} round={Number(round) || 0} />
    </Suspense>
  );
}
