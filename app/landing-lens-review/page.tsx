import LensStillsReview from "@/components/landing/school/LensStillsReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/* The three things the school makes in the Lens's viewfinder, as stills
   (Chi, 2026-12-13: 茶杯 → 筆記本 → 盆栽), the same points and light the
   fish take. ?size=260 for the frame's size in px. */
export const metadata = {
  title: "Lens objects review",
  robots: { index: false, follow: false },
};

export default async function LandingLensReviewPage({ searchParams }: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  reviewRouteOnly();
  const params = await searchParams;
  return <LensStillsReview size={Math.min(600, Math.max(80, Number(params.size) || 260))} />;
}
