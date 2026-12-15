/* =========================================================
   Hold the animations while the catalogue scrolls

   On a phone, scrolling is the thing the reader is doing, and the stand's
   two canvases drawing underneath it were what made the shop feel sticky
   (Chi, 2026-10-13: "手機版的商店介面還是卡卡的"). The shop marks every scroll
   here; the stand and the sky skip their frames until it has been still for
   a moment. Nothing visible is lost: a held frame is still on screen.
   ========================================================= */

const QUIET_MS = 160;
/** Faster than this (px a ms) the pieces are going by, not being looked at. */
const FLYING = 1.1;
let scrollingUntil = 0;
let last: { at: number; now: number } | null = null;
let speed = 0;

/** `at`: where the page is scrolled to now. */
export function markScrolling(now = performance.now(), at?: number) {
  if (at !== undefined) {
    speed = last && now > last.now && now - last.now < QUIET_MS ? Math.abs(at - last.at) / (now - last.now) : 0;
    last = { at, now };
  }
  scrollingUntil = now + QUIET_MS;
}

export function isScrolling(now: number): boolean {
  return now < scrollingUntil;
}

/**
 * The page is flicked past rather than read (Chi, 2026-12-15: 商店頁很卡). A
 * piece that comes onto the screen then is simply there: its rise and its
 * picture's fade, a layer of its own for each of a dozen pieces at once,
 * were half of what a fast scroll cost, and nobody could see them.
 */
export function isFlying(now: number): boolean {
  return now < scrollingUntil && speed > FLYING;
}
