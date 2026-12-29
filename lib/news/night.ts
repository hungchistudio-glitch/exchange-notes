/* What a night of news is, for whoever counts one without making it
   (lib/owner/watch.ts) as well as for the runs that do (lib/news/refillPool.ts). */

/** Twelve slots, so twelve cards make a full night. */
export const DAILY_TARGET = 12;

/** When the night's runs begin; its cards are counted from here. */
export const NIGHT_STARTS_UTC_HOUR = 18;

/*
 * Fewer than this is a night that lost a batch.
 *
 * It was four, which caught a night that lost everything but not one that
 * lost half: 5 cards on 2026-11-10 and 6 on the 12th, each batch the first
 * model refusing 503 and the second hanging to its 504. The fortnight to
 * 2026-11-13 shows what a whole night makes: 8 to 11 cards, never fewer
 * when no batch failed. So eight (Chi, 2026-11-13: 不到 8 張就白天補做).
 *
 * A refill takes only articles the pool does not hold, so the lost batch's
 * articles come back first, and a night that was short only because the
 * feeds were quiet costs nothing more than the feed reads: with no new
 * article there is nothing to ask a model.
 */
export const THIN_DAY = 8;

/** The night's work, the backup's and the news's, is over by this many hours after it began. */
export const NIGHT_HOURS = 6;

/** The most recent NIGHT_STARTS_UTC_HOUR:00 UTC at or before `now`. */
export function nightStart(now: number): number {
  const start = new Date(now);
  start.setUTCHours(NIGHT_STARTS_UTC_HOUR, 0, 0, 0);
  if (start.getTime() > now) start.setUTCDate(start.getUTCDate() - 1);
  return start.getTime();
}
