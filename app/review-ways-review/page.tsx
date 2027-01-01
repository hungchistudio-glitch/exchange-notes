import WaysReview from "@/components/review/ways/WaysReview";
import { REVIEW_WAYS, type ReviewWay } from "@/lib/review/question";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * The ways a review asks its words, without an account (Chi, 2026-12-31:
 * 複習換花樣): the real card and its keys over words made up for it, nothing
 * saved. ?mode=cosmic for Yumi Cosmic, ?way=listen|spell|blank to begin with
 * one, ?card=3 to begin at a card.
 */
export const metadata = {
  title: "Review ways review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string; way?: string; card?: string }> }) {
  reviewRouteOnly();
  const { mode, way, card } = await searchParams;
  return <WaysReview cosmic={mode === "cosmic"} begin={(REVIEW_WAYS as readonly string[]).includes(way ?? "") ? (way as ReviewWay) : "blank"} from={Math.max(0, Number(card) || 0)} />;
}
