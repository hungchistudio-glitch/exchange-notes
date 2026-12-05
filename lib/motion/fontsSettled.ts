/* =========================================================
   Start an arrival once the page's text has its faces
   The app's type comes in slices by Unicode range (Noto Sans and Noto
   Sans TC / JP / KR, app/layout.tsx; the app's own copy since 2026-12-04,
   lib/fonts/selfHostedFonts.ts), and a slice is asked for only when a page
   first lays out a character from it. Each one that comes in lays every
   line of text in the document out again. On a phone that keeps them
   they come in together within a frame or two; on a first visit they may
   still be on their way.

   An arrival that starts with the page's words still coming in plays
   through those layouts (2026-12-04, the library on a 4x-slowed phone:
   sixteen slices and four bursts of relayout 800–1350 ms after the tap,
   all inside the book's opening). A stage that keeps its page hidden until
   it starts can wait for them instead, so the relayouts happen while
   nothing is moving and the motion runs on a still page. It waits only for
   what is already on its way, and never longer than `limitMs`.
   ========================================================= */

/**
 * Calls `start` once the fonts the page has asked for are in, or after
 * `limitMs`, whichever comes first. Returns a cancel.
 *
 * `page` is laid out first (one read; the browser would do the same layout
 * before its next paint), so the slices its text needs are already asked
 * for when the fonts' status is read.
 */
export function afterFontsSettle(page: HTMLElement, start: () => void, limitMs: number): () => void {
  const fonts = typeof document !== "undefined" ? document.fonts : undefined;
  void page.offsetHeight;
  if (!fonts || fonts.status !== "loading" || limitMs <= 0) {
    start();
    return () => {};
  }
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    window.clearTimeout(limit);
    start();
  };
  const limit = window.setTimeout(go, limitMs);
  fonts.ready.then(go, go);
  return () => {
    done = true;
    window.clearTimeout(limit);
  };
}
