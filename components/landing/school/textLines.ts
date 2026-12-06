/* =========================================================
   The first screen's words, as the lines they are drawn in

   The school swims round the first screen's words while crossing the
   screen (schoolSim.ts, keepOut). Until 2026-12-06 it swam round their
   elements' boxes, which are the column's whole width: the language
   chip's row, the eyebrow and the title made one wall from the header to
   the plain line, the Earth lay almost wholly inside the title's box, and
   the fish bound for it from above were held in a line beside the
   language pill (Chi's recording, 2026-12-06: 這些不知道為什麼卡在上面).
   Now each line of words is its own box, as wide as its words.
   ========================================================= */

export type Box = [x: number, y: number, width: number, height: number];
type Rect = { left: number; top: number; right: number; bottom: number };

/**
 * Rects grouped into the lines they lie on (a rect joins a line it
 * overlaps by more than half the lower of the two heights), each line
 * their union. Rects with no size are left out.
 */
export function linesOf(rects: Rect[]): Box[] {
  const lines: Rect[] = [];
  const sorted = rects.filter((r) => r.right - r.left > 1 && r.bottom - r.top > 1).sort((a, b) => a.top - b.top);
  for (const r of sorted) {
    const line = lines.find((l) => Math.min(l.bottom, r.bottom) - Math.max(l.top, r.top) > Math.min(l.bottom - l.top, r.bottom - r.top) * 0.5);
    if (line) {
      line.left = Math.min(line.left, r.left);
      line.top = Math.min(line.top, r.top);
      line.right = Math.max(line.right, r.right);
      line.bottom = Math.max(line.bottom, r.bottom);
    } else {
      lines.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    }
  }
  return lines.map((l) => [l.left, l.top, l.right - l.left, l.bottom - l.top]);
}

/**
 * Rects that lie within `box`: what is drawn of an element's own words,
 * not an overlay reaching past it. A few px over at the sides; more above
 * and below, where a title's tall lines run past its box (by 10 px on a
 * phone, 2026-12-06).
 */
export function within(rects: Rect[], box: Rect, side = 4, ends = 48): Rect[] {
  return rects.filter((r) => r.left >= box.left - side && r.right <= box.right + side && r.top >= box.top - ends && r.bottom <= box.bottom + ends);
}

/** The lines of words of the elements, together, in the viewport's px. */
export function textLines(elements: Element[]): Box[] {
  const rects: Rect[] = [];
  for (const el of elements) {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    const own = el.getBoundingClientRect();
    const drawn = within(Array.from(range.getClientRects()), own);
    rects.push(...(drawn.length ? drawn : [own]));
  }
  return linesOf(rects);
}
