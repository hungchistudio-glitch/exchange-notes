/* =========================================================
   會長大、記得你 (Chi, 2026-12-10)

   A companion or a hatchling grows up with the words kept since it came:
   three sizes, and it only ever grows. How many words and since when are the
   database's to say (`*_yumi_growing_companions.sql`, from the energy
   ledger); here they become a size, a count of days, and the day worth
   saying something about. No three.js: what each size looks like is
   lib/yumi3d/keepsakes.ts.
   ========================================================= */

/** Since when one has been the reader's (ms), and the words kept in that time. */
export type Companionship = { since: number; words: number };

/** Words that make it grow: to its second size, and to its third. */
export const GROWS_AT = [33, 99] as const;
export type GrowthStage = 0 | 1 | 2;

export const stageOf = (words: number): GrowthStage => (words >= GROWS_AT[1] ? 2 : words >= GROWS_AT[0] ? 1 : 0);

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
