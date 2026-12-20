/* =========================================================
   The first screen's print, by the clock (Chi, 2026-12-05: 整個首屏掃描列印)

   The landing's first screen is printed as the sign-in card is: a head
   runs down the screen and every row behind it comes up in dot halftone,
   then contour layers, then liquid glass, then ink. Here the print starts
   with the first paint, from the stylesheet alone, so the screen is never
   blank while the page's script loads; the script joins it when it can and
   draws the three materials behind the head from where the head then is.

   The stylesheet moves two things over the same time, both straight
   lines (LandingPage.module.css, `hero-print-*`):
   - the head, from the screen's top to BANDS past its foot;
   - a cover of the page's own ground over every row not yet inked: its
     top edge is the ink, BANDS behind the head.
   So the script never steers them; it reads how far the head's animation
   has run (its currentTime) and draws the bands where they are.

   Imports nothing, so a test can read it whole.
   ========================================================= */

/** The whole print: the head from the top to BANDS past the screen's foot. */
export const HERO_PRINT_MS = 1500;
/** How deep each material is behind the head, in CSS px. */
export const HERO_PRINT_BAND = 110;
export const HERO_PRINT_MATERIALS = 3;
/** The materials' depth together: the ink this far behind the head. */
export const HERO_PRINT_BANDS = HERO_PRINT_BAND * HERO_PRINT_MATERIALS;

/**
 * Where the head is, CSS px down the screen, `elapsed` ms into a print
 * whose head runs `travel` px in all (the screen's height and BANDS).
 */
export function heroPrintHead(elapsed: number, travel: number): number {
  if (!(elapsed > 0)) return 0;
  return Math.min(1, elapsed / HERO_PRINT_MS) * travel;
}

/** The ink's edge: every row above it is the page as it always is. */
export function heroPrintInk(head: number): number {
  return head - HERO_PRINT_BANDS;
}

/**
 * The order the field's strips are worked out in, each `strip` rows of
 * `rows`: the head's strip and the next `ahead` below it (the head is
 * about to reach them), then back up from the head to the ink (the bands
 * the reader sees now), then the rest below. Strips the ink has passed
 * are left out: no one will see them in a material again.
 */
export function stripOrder(rows: number, strip: number, headRow: number, inkRow: number, ahead = 4): number[] {
  const size = Math.max(1, strip);
  const count = Math.ceil(rows / size);
  const at = Math.max(0, Math.min(count - 1, Math.floor(headRow / size)));
  const order: number[] = [];
  const near = Math.min(count, at + Math.max(1, ahead));
  for (let i = at; i < near; i += 1) order.push(i);
  for (let i = at - 1; i >= 0; i -= 1) {
    if ((i + 1) * size <= inkRow) break;
    order.push(i);
  }
  for (let i = near; i < count; i += 1) order.push(i);
  return order;
}

/**
 * The strips the bands lie over now, from the ink's to the head's: the
 * script draws the bands only once all of these are worked out (until
 * then the stylesheet's own halftone stands in).
 */
export function bandStrips(rows: number, strip: number, headRow: number, inkRow: number): number[] {
  const size = Math.max(1, strip);
  const count = Math.ceil(rows / size);
  const first = Math.max(0, Math.floor(Math.max(0, inkRow) / size));
  const last = Math.min(count - 1, Math.floor(Math.max(0, headRow) / size));
  const out: number[] = [];
  for (let i = first; i <= last; i += 1) out.push(i);
  return out;
}

/* ---------- after the print ---------- */

/** The card's word cut through the three materials, each this long, once the dolphin has dived into it. */
export const WORD_BEAT_MS = 200;
export const WORD_INK_MS = WORD_BEAT_MS * 3;
/** The steps of 留下 → 讀懂 → 分享 after the word is inked. */
export const AFTER_WORD = { keep: 120, read: 650, share: 950 } as const;
/**
 * Longest the word waits to hear from the school at all, from when the
 * page's script starts the journey. Once the school says a dolphin is
 * coming, the word waits for its dive instead, and at most GRACE past
 * the time the school said it is due (frames that stopped, a hidden tab).
 */
export const DOLPHIN_WAIT_MS = 3200;
export const DOLPHIN_GRACE_MS = 700;

/**
 * At the dive, longest the word waits for its own face if it is still on
 * its way (a slow first visit): the cut then starts that much after the
 * dolphin has gone in. Past it the word is inked plainly, as it was every
 * time before 2026-12-20.
 */
export const WORD_FACE_WAIT_MS = 450;

/** Longest the word's field, worked out ahead of the dive, waits for the page's type. */
export const WORD_PREPARE_WAIT_MS = 6000;
