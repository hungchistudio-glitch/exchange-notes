import HangyumiGameReview from "@/components/hangyumi/HangyumiGameReview";
import { LANGUAGE_CODES, type LanguageCode } from "@/lib/languages";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

/*
 * Hangyumi without an account, with a handful of practice words in memory
 * (lib/hangyumi/service.ts): nothing here deals from the real bank, and
 * nothing pays anybody's cookies.
 *
 * ?lang=fr (en, zh-TW, es, fr, it, ja, ko) picks the language being learnt, and
 * ?today=330 starts the day nearly capped, to see a short payment. The
 * clue is in the interface language, as in the game. ?game=wordvault plays
 * Yumi Wordvault on the same screen, and ?streak=3 (or 6) starts its streak
 * there, so the next word holds the medium (or premium) chest. ?wallet=1200
 * makes the wallet answer that many milliseconds late, as a slow network
 * would, to watch Wordvault's way in wait for her outfit. ?wins=2 starts
 * Hangyumi two words won, so the next one unlocks a Nightscale piece, and
 * ?voyages=6 does the same for Starweaver's seventh. ?wear=pal-fox,beret is
 * what she has on (a beret by itself otherwise), and &grown=2 how far whoever
 * lives with her has grown. ?own=1 has four of the reader's own words due
 * today, which are dealt first and reviewed as they are played.
 */
export const metadata = {
  title: "Hangyumi review",
  robots: { index: false, follow: false },
};

const asLanguage = (value: string | undefined, fallback: LanguageCode): LanguageCode =>
  (LANGUAGE_CODES as readonly string[]).includes(value ?? "") ? (value as LanguageCode) : fallback;

export default async function HangyumiReviewPage({ searchParams }: {
  searchParams: Promise<{ lang?: string; today?: string; game?: string; streak?: string; voyages?: string; wins?: string; wallet?: string; wear?: string; grown?: string; own?: string }>;
}) {
  reviewRouteOnly();
  const params = await searchParams;
  const learning = asLanguage(params.lang, "en");
  const today = Math.max(0, Math.min(333, Number(params.today) || 0));
  return (
    <HangyumiGameReview
      learningLanguage={learning}
      earnedToday={today}
      game={params.game === "wordvault" || params.game === "starweaver" ? params.game : "hangyumi"}
      streak={Math.max(0, Math.min(6, Number(params.streak) || 0))}
      voyages={Math.max(0, Math.min(126, Number(params.voyages) || 0))}
      wins={Math.max(0, Math.min(75, Number(params.wins) || 0))}
      walletDelayMs={Math.max(0, Math.min(10000, Number(params.wallet) || 0))}
      wear={params.wear}
      grown={Math.max(0, Math.min(4, Number(params.grown) || 0))}
      own={params.own === "1"}
    />
  );
}
