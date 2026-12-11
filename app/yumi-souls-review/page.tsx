import SoulsReview from "@/components/shop/SoulsReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/* Every piece with a soul, alive, a group at a time (Chi, 2026-12-10).
   ?group=snacks · ?ids=a,b · ?with=ids worn beside them · ?cosmic=1 ·
   ?strip=2,4,6&poke=5 (one row to a piece, drawn at those seconds) ·
   ?pairs=0,6 (friends, from the first of those for so many) ·
   ?kept=ja@3,en@6 (words kept along a strip) ·
   ?grown=1 or 2 (companions as they are after 33 and 99 words) */
export const metadata = {
  title: "Living pieces review",
  robots: { index: false, follow: false },
};

export default async function YumiSoulsReviewPage({ searchParams }: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  reviewRouteOnly();
  const params = await searchParams;
  const list = (value?: string) => value?.split(",").filter(Boolean) ?? [];
  const numbers = (value?: string) => list(value).map(Number).filter(Number.isFinite);
  return (
    <SoulsReview
      group={params.group ?? "snacks"}
      ids={list(params.ids)}
      also={list(params.with)}
      cosmic={params.cosmic === "1"}
      strip={numbers(params.strip)}
      pokeAt={params.poke ? Number(params.poke) : undefined}
      cell={Math.max(90, Math.min(520, Number(params.cell) || 220))}
      zoom={Math.max(0.2, Math.min(4, Number(params.zoom) || 1))}
      words={params.words ? Number(params.words) : undefined}
      moon={params.moon ? Number(params.moon) : undefined}
      hour={params.hour ? Number(params.hour) : undefined}
      rain={Number(params.rain) || 0}
      snow={Number(params.snow) || 0}
      word={params.word}
      kept={list(params.kept)}
      egg={Number(params.egg) || 0}
      pairs={params.pairs ? numbers(params.pairs) : undefined}
      grown={Number(params.grown) || 0}
    />
  );
}
