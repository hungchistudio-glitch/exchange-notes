import VocabularyStonesReview from "@/components/vocabulary/VocabularyStonesReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * The library's arrival without an account (Chi, 2026-11-28: 像石頭般從四面八方
 * 到定位): the real sections over fixture words, inside the real RouteStage,
 * with keys to replay the full arrival or the short one. ?mode=cosmic for
 * Yumi Cosmic.
 */
export const metadata = {
  title: "Vocabulary stones review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  reviewRouteOnly();
  return <VocabularyStonesReview cosmic={(await searchParams).mode === "cosmic"} />;
}
