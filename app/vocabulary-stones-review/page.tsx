import VocabularyStonesReview from "@/components/vocabulary/VocabularyStonesReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * The library's arrival without an account (Chi, 2026-11-28: 像石頭般從四面八方
 * 到定位): the real sections over fixture words, inside the real RouteStage,
 * with keys to replay the full arrival or the short one. ?mode=cosmic for
 * Yumi Cosmic; ?empty=1 for a reader who has not saved a word yet; ?due=0
 * for a day with nothing left to review (Daily Focus folds to one line).
 */
export const metadata = {
  title: "Vocabulary stones review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string; empty?: string; due?: string }> }) {
  reviewRouteOnly();
  const { mode, empty, due } = await searchParams;
  return <VocabularyStonesReview cosmic={mode === "cosmic"} empty={empty === "1"} due={due === "0" ? 0 : 16} />;
}
