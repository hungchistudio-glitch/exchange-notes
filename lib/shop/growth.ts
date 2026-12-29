/* =========================================================
   會長大、記得你 (Chi, 2026-12-10)

   A companion or a hatchling grows up with the words kept since it came,
   and it only ever grows. Since 2026-12-12 (Chi: 外型要有所變化, after how
   a Digimon evolves) that is five forms, each a new look of its own that
   keeps only its colours and what it is known by: baby, young, grown,
   perfect, ultimate, at 9, 33, 99 and 333 words, one path each. The forms
   are lib/yumi3d/forms/. Since 2026-12-28 (Chi: 複習也讓寵物長大) reviewing
   feeds it as well: every three words answered, remembered or not, are one
   word more. How many words and since when are the database's to say
   (`*_yumi_growing_companions.sql`, `*_review_pays.sql`, from the energy
   ledger); here they become a size, a count of days, and the day worth
   saying something about. No three.js: what each size looks like is
   lib/yumi3d/keepsakes.ts.
   ========================================================= */

/** Since when one has been the reader's (ms), the words kept in that time, and the words answered in review in it (once a day each). */
export type Companionship = { since: number; words: number; reviewed?: number };

/** Words answered in review that feed as much as one word kept. */
export const REVIEWS_A_WORD = 3;

/** What one has grown by: this, never `words` alone, is what its size and its next form are counted from. */
export const growthOf = ({ words, reviewed = 0 }: Pick<Companionship, "words" | "reviewed">): number => words + Math.floor(reviewed / REVIEWS_A_WORD);

/** Words that make it grow into each form after the first. */
export const GROWS_AT = [9, 33, 99, 333] as const;
export type GrowthStage = 0 | 1 | 2 | 3 | 4;
export const LAST_STAGE: GrowthStage = 4;

export const stageOf = (words: number): GrowthStage => GROWS_AT.filter(at => words >= at).length as GrowthStage;

/** Where the stage it is in began, in words. */
export const stageFrom = (stage: GrowthStage): number => (stage === 0 ? 0 : GROWS_AT[stage - 1]);

/** Words still to keep before it grows; null once it is as big as it gets. */
export function wordsToGrow(words: number): number | null {
  const next = GROWS_AT.find(at => words < at);
  return next === undefined ? null : next - words;
}

const DAY = 86_400_000;
const midnight = (at: number) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

/** The day they are on, by the reader's own calendar: the day it came is day 1. */
export function daysTogether(since: number, now = Date.now()): number {
  // Rounded: a day is 23 or 25 hours long twice a year.
  return Math.max(1, Math.round((midnight(now) - midnight(since)) / DAY) + 1);
}

/** The days it remembers. */
export const ANNIVERSARIES: readonly number[] = [7, 33, 100, 365];
export const isAnniversary = (day: number) => ANNIVERSARIES.includes(day) || (day > 365 && day % 365 === 0);
