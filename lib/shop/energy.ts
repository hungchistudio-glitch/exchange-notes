/* =========================================================
   Energy cookies: the shop's own currency

   Chi (2026-10-13) set the rules, and they are kept on the server in one
   ledger (supabase/migrations/20261013160810_yumi_energy_ledger.sql):

     +3   the first time a word is saved (deleting it and saving it again
          does not pay twice); it was +1 until Chi raised it on 2026-10-24,
          for words saved from then on;
     +3   every word answered in review, remembered or forgotten, once a
          day a word, and 3 more for every three of them once a round is
          finished, at most 333 a day (Chi, 2026-12-28: 每答一個字都有能量，
          忘記也有 · 做完整輪再加碼; `*_review_pays.sql`). It was 3 for a
          round with every card passed, so it hardly ever paid;
     +33  per US dollar of energy supply, once paid supply opens.

   The server pays these; the numbers below are only for saying so.

   Cookies are spent only in the shop, and nothing bought ever counts as
   learning: no words, no review records, no achievements.
   ========================================================= */

/** What saving a word pays, the first time (private.yumi_award_saved_word). */
export const ENERGY_PER_SAVED_WORD = 3;

/** What a word answered in review pays, remembered or not, once a day (private.credit_review_answer). */
export const ENERGY_PER_REVIEWED_WORD = 3;

/** What reviewing pays at most in a day, as the games do. */
export const ENERGY_REVIEW_CAP = 333;

/** Yumi has three fingers on each hand; with both she counts to 33, her "one". */
export const ENERGY_PER_USD = 33;

/** The supply packs, in US dollars, shown once paid supply is designed in. */
export const SUPPLY_PACKS_USD = [1, 2, 3] as const;

/** Something may have just earned cookies: check the ledger. */
export const ENERGY_REFRESH_EVENT = "yumi-energy-refresh";

/** Cookies have landed: carries how many, for the balance to answer. */
export const ENERGY_LANDED_EVENT = "yumi-energy-landed";

/* ---- a page that says itself what reviewing pays ----

   A review pays with every answer, and a card dropping in from the top at
   each would be twenty in a round. So a page that shows it as it goes (the
   review page's count beside the cards) takes over: while anyone has, the
   reward card waits and nothing is asked of the ledger, and once they let
   go it leaves out what they have told (EnergyRewardObserver). */

let tellers = 0;
let told = 0;

export const energyIsToldElsewhere = () => tellers > 0;

/** Takes over saying what a review pays. Call what comes back when done: `told`, if any of it has been shown there. */
export function tellReviewEnergyHere(): (shown?: number) => void {
  let holding = true;
  tellers += 1;
  return (shown = 0) => {
    if (!holding) return;
    holding = false;
    tellers -= 1;
    told += Math.max(0, shown);
    refreshEnergyRewards();
  };
}

/** How much of `amount`, credited for reviewing, has been shown already; it is forgotten once asked. */
export function takeTold(amount: number): number {
  const taken = Math.min(told, amount);
  told = 0;
  return taken;
}

export function refreshEnergyRewards() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(ENERGY_REFRESH_EVENT));
}

export function announceEnergyLanded(amount: number) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ENERGY_LANDED_EVENT, { detail: { amount } }));
  }
}
