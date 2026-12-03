/**
 * Whether this page can play the openings at all: Web Animations, and a
 * reader who has not asked for less motion.
 *
 * Asked before an opening's code is fetched, not only inside it. A test
 * runner (jsdom) has no Web Animations, and an opening fetched there on
 * mount can arrive after the test has torn its world down, which the runner
 * reports as an error of its own (CI, 2026-12-03: lookupArrival from
 * LexiconResults). Nothing would have played there anyway.
 */
export function canAnimate(): boolean {
  if (typeof document === "undefined" || typeof document.body?.animate !== "function") return false;
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** The same, without the reader's preference: for what reduced motion still allows. */
export function hasWebAnimations(): boolean {
  return typeof document !== "undefined" && typeof document.body?.animate === "function";
}
