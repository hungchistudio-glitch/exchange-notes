import { Suspense } from "react";

import ListenWindReview from "@/components/listen/ListenWindReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * The Listen page's arrival without an account (Chi, 2026-11-28: 這頁也套上
 * 相同的進場效果): the real ListenMode over the news review's fixed batch,
 * with keys to replay the full wind or the short gust. ?mode=cosmic for
 * Yumi Cosmic.
 */
export const metadata = {
  title: "Listen wind review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  reviewRouteOnly();
  const cosmic = (await searchParams).mode === "cosmic";
  return (
    <Suspense fallback={null}>
      <ListenWindReview cosmic={cosmic} />
    </Suspense>
  );
}
