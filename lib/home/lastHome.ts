/* When the reader was last on a home (Chi, 2026-12-31: 好幾天沒來，開心撲上來):
   kept on the device, by the calendar day. Its little ones run up to whoever
   has been away for two days or more, once, and nothing is ever lost or sad
   for it. `lib/review/away.ts` is another question: when words were last
   reviewed. */

const KEY = "exchange-notes:last-home";
/** So many days since the last home visit, and they run up. */
export const MISSED_DAYS = 2;

const dayOf = (at: number) => { const d = new Date(at); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000); };

let pretended: number | null = null;
/** A review screen's. */
export function awayForPreview(days: number) { pretended = days; }

/** The reader is on a home now. Answers how many days it has been, once: asked again, nought. */
export function homeAgain(now = Date.now()): number {
  if (pretended !== null) { const days = pretended; pretended = 0; return days; }
  try {
    const last = Number(window.localStorage.getItem(KEY)) || 0;
    if (!last || dayOf(now) !== dayOf(last)) window.localStorage.setItem(KEY, String(now));
    return last ? Math.max(0, dayOf(now) - dayOf(last)) : 0;
  } catch {
    return 0;
  }
}
