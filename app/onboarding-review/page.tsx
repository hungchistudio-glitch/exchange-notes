import OnboardingReview from "@/components/onboarding/OnboardingReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * The two-page start and the tour's closing choice of look, openable without
 * an account (Chi, 2026-11-30; the choice since 2026-12-09). Development
 * only, like /tutorial-review.
 * ?page=languages | name | choose
 */
export const metadata = {
  title: "Onboarding review",
  robots: { index: false, follow: false },
};

export default async function OnboardingReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  reviewRouteOnly();
  const { page } = await searchParams;

  return <OnboardingReview page={page ?? "languages"} />;
}
