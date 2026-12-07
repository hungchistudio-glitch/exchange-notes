/* =========================================================
   The first screen's words, as a soft picture of where they are
   (Chi, 2026-12-06: 魚在字後變淡)

   The school swims behind the page, and its Earth lies behind the title:
   where a fish passes behind a letter it is to look as though it had gone
   deeper, faint and soft, so the words always read; the light from above
   fades there too. Both are drawn on the GPU, so they need the words as a
   picture: each letter drawn in white, thickened, small (a quarter of the
   page's px), so that drawn back at full size it is a soft halo round the
   letters rather than a box round the line.

   Drawn again only when a letter has moved (the title's word changes
   language, the page is resized); `version` says when.
   ========================================================= */

/** Of the page's px, how many the picture has in each direction. */
export const MASK_SCALE = 0.25;
/** How far past the words the picture reaches, px. */
const MARGIN = 16;

export type TextMask = {
  canvas: HTMLCanvasElement;
  /** Where the picture lies, in page px (x, y from the top of the page), width, height. */
  rect: [number, number, number, number];
  /** Goes up each time the picture is drawn afresh. */
  version: number;
  /** Draws the words of `elements` if any has moved since the last time. */
  update(elements: Element[]): boolean;
};

/** A glyph where it is drawn, and the element whose text it is (the one a ripple moves). */
export type Glyph = { text: string; left: number; top: number; width: number; height: number; font: string; size: number; el: Element };

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

/** Every visible glyph of the elements, where it is drawn (page px). */
export function glyphsOf(elements: Element[], scrollY: number): Glyph[] {
  const glyphs: Glyph[] = [];
  for (const element of elements) {
    const doc = element.ownerDocument;
    const walker = doc.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = doc.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? "";
      const parent = node.parentElement;
      if (!text.trim() || !parent || parent.closest(".sr-only, [data-line-track]")) continue;
      const style = getComputedStyle(parent);
      if (style.visibility === "hidden") continue;
      const size = parseFloat(style.fontSize) || 16;
      const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      let offset = 0;
      for (const glyph of graphemes(text)) {
        const end = offset + glyph.length;
        if (glyph.trim()) {
          range.setStart(node, offset);
          range.setEnd(node, end);
          const box = range.getBoundingClientRect();
          if (box.width > 0 && box.height > 0) glyphs.push({ text: glyph, left: box.left, top: box.top + scrollY, width: box.width, height: box.height, font, size, el: parent });
        }
        offset = end;
      }
    }
  }
  return glyphs;
}

/** A soft picture of the words, made once and drawn again as they move. */
export function createTextMask(doc: Document = document): TextMask {
  const canvas = doc.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  let signature = "";
  const mask: TextMask = {
    canvas,
    rect: [0, 0, 1, 1],
    version: 0,
    update(elements) {
      const view = doc.defaultView;
      const glyphs = glyphsOf(elements, view?.scrollY ?? 0);
      const next = glyphs.map((g) => `${g.text}${Math.round(g.left)},${Math.round(g.top)}`).join("|");
      if (next === signature) return false;
      signature = next;
      if (!glyphs.length) {
        canvas.width = 1;
        canvas.height = 1;
        mask.rect = [0, 0, 1, 1];
        mask.version += 1;
        return true;
      }
      const left = Math.min(...glyphs.map((g) => g.left)) - MARGIN;
      const top = Math.min(...glyphs.map((g) => g.top)) - MARGIN;
      const right = Math.max(...glyphs.map((g) => g.left + g.width)) + MARGIN;
      const bottom = Math.max(...glyphs.map((g) => g.top + g.height)) + MARGIN;
      canvas.width = Math.max(1, Math.ceil((right - left) * MASK_SCALE));
      canvas.height = Math.max(1, Math.ceil((bottom - top) * MASK_SCALE));
      mask.rect = [left, top, canvas.width / MASK_SCALE, canvas.height / MASK_SCALE];
      const context = canvas.getContext("2d");
      if (context) {
        context.setTransform(MASK_SCALE, 0, 0, MASK_SCALE, -left * MASK_SCALE, -top * MASK_SCALE);
        context.clearRect(left, top, right - left, bottom - top);
        context.fillStyle = "#fff";
        context.strokeStyle = "#fff";
        context.lineJoin = "round";
        context.textAlign = "left";
        context.textBaseline = "alphabetic";
        for (const g of glyphs) {
          context.font = g.font;
          // A glyph's box is its line's (or its content area's), centred
          // on the text: Noto's baseline lies about 0.39 em below the middle.
          const baseline = g.top + g.height / 2 + g.size * 0.39;
          context.lineWidth = Math.max(4, g.size * 0.22);
          context.strokeText(g.text, g.left, baseline);
          context.fillText(g.text, g.left, baseline);
        }
      }
      mask.version += 1;
      return true;
    },
  };
  return mask;
}
