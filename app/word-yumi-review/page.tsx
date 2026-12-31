import WordYumiReview from "@/components/vocabulary/WordYumiReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";
import type { Arrival } from "@/lib/yumi3d/wordSculpture";

/*
 * Word Yumi without an account (Chi, 2026-11-28: 詞語雕塑): the real view
 * over fixture words, labelled as such. ?n= the number of words (0, 1, 12,
 * 300, 1200…), ?mode=cosmic, ?long=1 for long words, ?like=reader for a
 * library shaped as readers' are; ?arrival=cyclone,
 * short, settle or none instead of today's; ?select=N to come back locked
 * onto the Nth word, ?wave=1 to come back from a pretend review.
 */
export const metadata = {
  title: "Word Yumi review",
  robots: { index: false, follow: false },
};

const ARRIVALS: Record<string, Arrival> = { cyclone: "cyclone", short: "cyclone-short", settle: "settle", none: "none" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ n?: string; mode?: string; long?: string; like?: string; arrival?: string; select?: string; wave?: string }>;
}) {
  reviewRouteOnly();
  const params = await searchParams;
  const n = Math.max(0, Math.min(5000, Number.parseInt(params.n ?? "120", 10) || 0));
  const select = params.select !== undefined && /^\d+$/.test(params.select) ? Number(params.select) : null;
  return (
    <WordYumiReview
      count={n}
      cosmic={params.mode === "cosmic"}
      long={params.long === "1"}
      reader={params.like === "reader"}
      arrival={params.arrival ? ARRIVALS[params.arrival] : undefined}
      select={select}
      wave={params.wave === "1"}
    />
  );
}
