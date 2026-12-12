import PetVoicesReview from "@/components/family/PetVoicesReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/* 寵物嗓音試聽 (Chi, 2026-12-11: 先做試聽頁，我逐隻聽): every little one's
   call, and a word in its own voice, before the close-up says words in it. */
export const metadata = {
  title: "Pet voices review",
  robots: { index: false, follow: false },
};

export default function PetVoicesReviewPage() {
  reviewRouteOnly();
  return <PetVoicesReview />;
}
