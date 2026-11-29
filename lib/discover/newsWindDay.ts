/* =========================================================
   Whether a page arrives on its full wind today (Chi, 2026-11-28: 每天首次
   完整版). Read by the page before its first paint, so its content is
   hidden before it could be seen; the wind itself
   (components/discover/NewsWind.tsx) loads after and takes over.

   Each page keeps its own day (Chi, the same day: the Listen page arrives
   the same way, 這頁也套上相同的進場效果), so the news page's full arrival
   does not use up the Listen page's.
   ========================================================= */

/* The library's stones (lib/motion/stoneArrival.ts) keep their day here too,
   and so does Word Yumi's cyclone (lib/yumi3d/wordSculpture.ts). */
export type WindPlace = "news" | "listen" | "vocabulary" | "word-yumi";

const dayKey = (place: WindPlace) => `${place}-wind-day-v1`;

function today(now: Date) {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

/* React's development double mount asks twice in a moment: one answer, per page. */
const lastTake = new Map<WindPlace, { at: number; full: boolean }>();

/** Whether today's full arrival is still to play on `place`; marks it played. */
export function takeFullArrival(now = new Date(), place: WindPlace = "news"): boolean {
  const at = now.getTime();
  const last = lastTake.get(place);
  if (last && at >= last.at && at - last.at < 1_500) return last.full;
  let full = false;
  try {
    full = window.localStorage.getItem(dayKey(place)) !== today(now);
    if (full) window.localStorage.setItem(dayKey(place), today(now));
  } catch {
    full = false;
  }
  lastTake.set(place, { at, full });
  return full;
}

export function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/** Hide the page under the coming wind; nothing under reduced motion. */
export function prepareNewsWind(stage: HTMLElement, place: WindPlace = "news") {
  if (reducedMotion()) return;
  stage.setAttribute("data-news-wind", "gust");
  if (takeFullArrival(new Date(), place)) stage.setAttribute("data-news-wind-logo", "waiting");
}
