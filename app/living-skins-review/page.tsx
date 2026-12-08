import LivingSkinsReview from "@/components/shop/LivingSkinsReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";
import { LIVING_SKIN_IDS } from "@/lib/yumi3d/livingSkins";
import type { YumiView } from "@/lib/yumi3d/scene";

/* One living skin on Yumi, large, for looking at it closely (Chi, 2026-12-07). */
export const metadata = {
  title: "Living skins review",
  robots: { index: false, follow: false },
};

const VIEWS: readonly YumiView[] = ["front", "three-quarter", "side", "back"];

export default async function LivingSkinsReviewPage({ searchParams }: {
  searchParams: Promise<{ id?: string; view?: string; size?: string; cosmic?: string }>;
}) {
  reviewRouteOnly();
  const params = await searchParams;
  const id = LIVING_SKIN_IDS.includes(params.id ?? "") ? params.id! : LIVING_SKIN_IDS[0];
  const view = VIEWS.includes(params.view as YumiView) ? (params.view as YumiView) : "three-quarter";
  const size = Math.max(0.1, Math.min(0.6, Number(params.size) || 0.3));
  return <LivingSkinsReview id={id} view={view} size={size} cosmic={params.cosmic === "1"} />;
}
