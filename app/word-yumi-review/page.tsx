import WordYumiReview from "@/components/vocabulary/WordYumiReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * Word Yumi without an account (Chi, 2026-11-28: 詞語雕塑): the real view
 * over fixture words, labelled as such. ?n= the number of words (0, 1, 12,
 * 300, 1200…), ?mode=cosmic, ?long=1 for long words, ?view=stars to start
 * on the star map.
 */
export const metadata = {
  title: "Word Yumi review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ n?: string; mode?: string; long?: string }> }) {
  reviewRouteOnly();
  const params = await searchParams;
  const n = Math.max(0, Math.min(5000, Number.parseInt(params.n ?? "120", 10) || 0));
  return <WordYumiReview count={n} cosmic={params.mode === "cosmic"} long={params.long === "1"} />;
}
