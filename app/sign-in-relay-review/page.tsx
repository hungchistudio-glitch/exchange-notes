import SignInRelayReview from "@/components/home/SignInRelayReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

export const metadata = {
  title: "Sign-in relay review",
  robots: { index: false, follow: false },
};

/** Development only: Home's relay from the sign-in card, over a stand-in Home. */
export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string; kind?: string }> }) {
  reviewRouteOnly();
  const { mode, kind } = await searchParams;
  return <SignInRelayReview cosmic={mode === "cosmic"} first={kind === "first"} />;
}
