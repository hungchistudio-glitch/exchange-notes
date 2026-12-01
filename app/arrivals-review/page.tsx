import ArrivalsReview from "@/components/motion/ArrivalsReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * The review page dealt from a deck and the Lab on a sound wave, on
 * made-up pages shaped like the real ones, openable without an account.
 * ?page=review|speech, ?mode=cosmic. Development only.
 */
export const metadata = {
  title: "Arrivals review",
  robots: { index: false, follow: false },
};

export default async function ArrivalsReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; mode?: string }>;
}) {
  reviewRouteOnly();
  const { page, mode } = await searchParams;
  return <ArrivalsReview page={page === "speech" ? "speech" : "review"} cosmic={mode === "cosmic"} />;
}
