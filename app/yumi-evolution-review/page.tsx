import EvolutionReview from "@/components/family/EvolutionReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/* Every little one's evolution, in its element's studio (Chi, 2026-12-13).
   ?id=pal-fox&to=2 plays one at once (from the form before; &from=0 for
   another) · &mode=cosmic for the black studio · &loop=1 plays it again and
   again · &at=2.5 holds that moment. Without an id: every one, by element, a key a form. */
export const metadata = {
  title: "Evolution review",
  robots: { index: false, follow: false },
};

export default async function YumiEvolutionReviewPage({ searchParams }: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  reviewRouteOnly();
  const params = await searchParams;
  const to = Math.min(4, Math.max(1, Number(params.to) || 1));
  return (
    <EvolutionReview
      id={params.id ?? null}
      to={to as 1 | 2 | 3 | 4}
      from={params.from !== undefined ? Number(params.from) : to - 1}
      cosmic={params.mode === "cosmic"}
      loop={params.loop === "1"}
      at={params.at !== undefined ? Number(params.at) : undefined}
    />
  );
}
