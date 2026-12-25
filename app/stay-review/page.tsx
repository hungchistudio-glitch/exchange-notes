import StayReview, { type StayShow } from "@/components/stay/StayReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/* What Yumi says to bring a reader back (Chi, 2026-12-21), without an
   account: /stay-review?show=invite|welcome|today|done|gift|reveal|row|pet
   and &cosmic=1. The language is the interface's own. */
export const metadata = {
  title: "Stay review",
  robots: { index: false, follow: false },
};

export default async function StayReviewPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  reviewRouteOnly();
  const { show, cosmic, day } = await searchParams;
  return <StayReview show={(show ?? "invite") as StayShow} cosmic={cosmic === "1"} day={Number(day ?? 2)} />;
}
