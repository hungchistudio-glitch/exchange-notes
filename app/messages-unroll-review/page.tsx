import MessagesUnrollReview from "@/components/messages/MessagesUnrollReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * Messages' hanging-scroll arrival (ScrollUnroll), openable without an
 * account, with made-up conversations. ?mode=cosmic for Cosmic's rod.
 * Development only, like the other review routes.
 */
export const metadata = {
  title: "Messages unroll review",
  robots: { index: false, follow: false },
};

export default async function MessagesUnrollReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  reviewRouteOnly();
  const { mode } = await searchParams;
  return <MessagesUnrollReview cosmic={mode === "cosmic"} />;
}
