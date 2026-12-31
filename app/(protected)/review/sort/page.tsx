import { Suspense } from "react";

import QuickSortPage from "@/components/review/sort/QuickSortPage";
import { pageTitle } from "@/lib/metadata/pageTitle";

/* The page's name in the tab, in the reader's language (lib/metadata/pageTitle.ts). */
export async function generateMetadata() {
  return pageTitle((t) => t.quickSort.title);
}

/* Words never asked, sorted one swipe at a time (Chi, 2026-12-31: 快速分類): components/review/sort/QuickSort. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <QuickSortPage />
    </Suspense>
  );
}
