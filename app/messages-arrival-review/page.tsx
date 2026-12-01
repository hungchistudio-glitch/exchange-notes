import MessagesArrivalReview from "@/components/messages/MessagesArrivalReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * Messages' arrival (MessagesReceive), openable without an account, with
 * made-up conversations that load a moment after the page, as real ones do.
 * ?mode=cosmic for Cosmic; ?count=0 for an empty inbox, ?count=40 for a
 * long one. Development only, like the other review routes.
 */
export const metadata = {
  title: "Messages arrival review",
  robots: { index: false, follow: false },
};

export default async function MessagesArrivalReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; count?: string }>;
}) {
  reviewRouteOnly();
  const { mode, count } = await searchParams;
  return <MessagesArrivalReview cosmic={mode === "cosmic"} count={count === undefined ? 7 : Number(count) || 0} />;
}
