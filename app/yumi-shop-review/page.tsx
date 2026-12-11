import YumiShopReview from "@/components/shop/YumiShopReview";
import { SCENE_CHOICES, type SceneChoice } from "@/lib/shop/atmosphere";
import { getServerInterfaceMode } from "@/lib/preferences/serverPreferences";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * The shop without an account, for looking at it on a phone against a
 * preview deployment. The wallet is in memory and starts at 240 cookies;
 * nothing here reads or writes anybody's cookies or outfit.
 *
 * ?sky=rain (or clear, snow, leaves, butterflies, stars) opens it under that
 * sky, and ?mode=cosmic in Cosmic, so each can be looked at by link.
 * ?vault=5 starts with the Mythic Vault's first five pieces won, and
 * ?relics=4 with the first four Starwoven Relics found, and ?nightscale=6
 * with the first six Nightscale pieces unlocked. ?egg=2 starts with an egg
 * that has had two words, ?hatched=2 with two hatched (the first egg opens at
 * 3 words, then 9, 27, and 81 from the fourth on);
 * ?wear=pal-fox,pal-bat has her own and wear those. The shop's holographic way
 * in plays on every load, as in the live shop; ?entrance=0 leaves it out.
 */
export const metadata = {
  title: "Yumi shop review",
  robots: { index: false, follow: false },
};

export default async function YumiShopReviewPage({ searchParams }: {
  searchParams: Promise<{ sky?: string; mode?: string; collection?: string; vault?: string; relics?: string; nightscale?: string; entrance?: string; egg?: string; hatched?: string; wear?: string }>;
}) {
  reviewRouteOnly();
  const [storedMode, params] = await Promise.all([getServerInterfaceMode(), searchParams]);
  const sky = SCENE_CHOICES.includes(params.sky as SceneChoice) ? (params.sky as SceneChoice) : null;
  const cosmic = params.mode ? params.mode === "cosmic" : storedMode === "yumi-cosmic";
  const vault = Math.max(0, Math.min(33, Number(params.vault) || 0));
  const relics = Math.max(0, Math.min(17, Number(params.relics) || 0));
  const nightscale = Math.max(0, Math.min(24, Number(params.nightscale) || 0));
  const egg = params.egg === undefined ? null : Math.max(0, Math.min(81, Number(params.egg) || 0));
  const hatched = Math.max(0, Math.min(7, Number(params.hatched) || 0));
  return (
    <YumiShopReview
      startCosmic={cosmic} sky={sky} collection03={params.collection === "collection03"}
      vault={vault} relics={relics} nightscale={nightscale} egg={egg} hatched={hatched} wear={params.wear?.split(",")}
      entrance={params.entrance !== "0"}
    />
  );
}
