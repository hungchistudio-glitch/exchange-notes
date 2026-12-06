/* =========================================================
   The sign-in card's print, in numbers (Chi, 2026-12-05: 掃描列印, and
   接成一段 from the landing page's eye)

   A head runs down the card at a printer's pace. Behind it each row is
   dot halftone, then contour layers, then liquid glass, each a band
   PRINT_BAND deep, then ink: the card as it is. So the three materials
   are on the card at once, one under another, and every row goes through
   all three. A card 460 px tall is printed in about 1.3 s.

   From the landing page, the scan line that wipes its night away is this
   head: it runs fast down to the card, at the print's pace across it,
   and fast again below it (wipeStops), and the print starts as it
   reaches the card's top.

   Kept apart from loginPrint.ts, and importing nothing, so the landing
   page's transition can read it without the shader coming along.
   ========================================================= */

/** The head's pace down the card, in CSS px a millisecond. */
export const PRINT_SPEED = 0.62;
/** How deep each material is behind the head, in CSS px. */
export const PRINT_BAND = 120;
/** Halftone, contour layers, liquid glass. */
export const PRINT_MATERIALS = 3;

/** How far down the card the head is, `elapsed` ms after it was at its top. */
export function printHead(elapsed: number): number {
  return Math.max(0, Number.isFinite(elapsed) ? elapsed : 0) * PRINT_SPEED;
}

/** How far down the card the ink has reached, with the head at `head`. */
export function printInk(head: number, band = PRINT_BAND): number {
  return head - PRINT_MATERIALS * band;
}

/** From the head at the top of a card `height` tall to its last row in ink, in ms. */
export function printDuration(height: number, band = PRINT_BAND): number {
  return (height + PRINT_MATERIALS * band) / PRINT_SPEED;
}

/** Which material a row `depth` px behind the head is in: 0–2, -1 before the head, 3 in ink. */
export function printMaterialAt(depth: number, band = PRINT_BAND): -1 | 0 | 1 | 2 | 3 {
  if (depth < 0) return -1;
  if (band <= 0) return 3;
  return Math.min(3, Math.floor(depth / band)) as 0 | 1 | 2 | 3;
}

export type WipeStops = {
  /** The whole wipe, top of the screen to its foot, in ms. */
  duration: number;
  /** When the line reaches the card's top on screen, and leaves its foot. */
  reachCard: number;
  leaveCard: number;
  /** The card's top and foot on screen, held to the screen. */
  top: number;
  bottom: number;
  /** When the head is (or would have been) at the card's own top: the print's start. */
  printFrom: number;
};

/**
 * The landing's wipe as the print's head: the screen's height in
 * `screenMs` above and below the card, the print's pace across it.
 */
export function wipeStops(cardTop: number, cardBottom: number, viewportHeight: number, screenMs: number): WipeStops {
  const vh = Math.max(1, viewportHeight);
  const fast = vh / Math.max(1, screenMs);
  const top = Math.min(vh, Math.max(0, cardTop));
  const bottom = Math.min(vh, Math.max(top, cardBottom));
  const reachCard = top / fast;
  const leaveCard = reachCard + (bottom - top) / PRINT_SPEED;
  return {
    duration: leaveCard + (vh - bottom) / fast,
    reachCard,
    leaveCard,
    top,
    bottom,
    printFrom: reachCard - (top - cardTop) / PRINT_SPEED,
  };
}
