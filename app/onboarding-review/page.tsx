import OnboardingReview from "@/components/onboarding/OnboardingReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * The two-page start and the tour's rest between chapters, openable without
 * an account (Chi, 2026-11-30). Development only, like /tutorial-review.
 * ?page=languages | name | rest | bookmark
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
