import ReviewOpeningReview from "@/components/review/ReviewOpeningReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

export const metadata = {
  title: "Review opening review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  reviewRouteOnly();
  return <ReviewOpeningReview cosmic={(await searchParams).mode === "cosmic"} />;
}
