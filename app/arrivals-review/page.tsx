import ArrivalsReview from "@/components/motion/ArrivalsReview";
import NotesPenReview from "@/components/notes/NotesPenReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * The review page dealt from a deck and the Lab on a sound wave, on
 * made-up pages shaped like the real ones, openable without an account.
 * ?page=review|speech|notes (with ?count=0–4), ?mode=cosmic. Development only.
 */
export const metadata = {
  title: "Arrivals review",
  robots: { index: false, follow: false },
};

export default async function ArrivalsReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; mode?: string; count?: string }>;
}) {
  reviewRouteOnly();
  const { page, mode, count } = await searchParams;
  if (page === "notes") return <NotesPenReview count={count === undefined ? 4 : Number(count) || 0} cosmic={mode === "cosmic"} />;
  return <ArrivalsReview page={page === "speech" ? "speech" : "review"} cosmic={mode === "cosmic"} />;
}
