import PetSkinReview from "@/components/family/PetSkinReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/* A little one's one skin (Chi, 2026-12-13: 一體成形皮膚), large and turnable:
   ?id=hatch-axolotl&stage=2 · its parts as they were on the left, the skin on
   the right · &still=1 holds its soul · &wire=1 shows the skin's triangles ·
   &all=1 every little one at that stage, skin only · &only=1 the skin alone, close (&only=bare: the parts as before, close) · &yaw=0.6 turned ·
   &clear=1 on no ground at all, for taking its picture (public/pets). */
export const metadata = {
  title: "Pet skin review",
  robots: { index: false, follow: false },
};

export default async function PetSkinReviewPage({ searchParams }: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  reviewRouteOnly();
  const params = await searchParams;
  return (
    <PetSkinReview
      id={params.id ?? "hatch-axolotl"}
      stage={Math.min(4, Math.max(0, Number(params.stage) || 0))}
      still={params.still === "1"}
      wire={params.wire === "1"}
      all={params.all === "1"}
      cosmic={params.mode === "cosmic"}
      only={params.only === "1" || params.only === "bare"}
      yaw={Number(params.yaw) || 0}
      clear={params.clear === "1"}
    />
  );
}
