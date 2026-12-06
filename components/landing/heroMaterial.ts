import { fieldFromDrawing } from "@/components/launch/markField";
import {
  BRAND_RADIUS_UNITS,
  createMaterialMark,
  readMarkColours,
  type MarkColours,
  type MaterialMark,
} from "@/components/launch/materialMark";
import { NO_MARK, beatMotion, type MarkState } from "@/components/launch/yumiMaterialTimeline";
import { CONSTRUCTION, LOGO_TIERS, exchangeNotesLogoGeometry } from "@/lib/brand/exchangeNotesLogo";

/* =========================================================
   The landing's title word and logo in three materials (Chi, 2026-12-05:
   A 標題關鍵字三拍, and 要 for the header logo)

   The app's opening cuts Yumi through dot halftone, contour layers and
   liquid glass (components/launch/yumiMaterialTimeline.ts). The landing
   opens with the same signature, on its own two shapes:

   - the title's word for "phrase" (`[data-title-word]`), drawn in its own
     font into a distance field and cut through the three materials, then
     to the real text in ink: the word is hidden while a canvas over it
     plays, and shown again in the frame the canvas is cleared;
   - the header's logo, the flat mark, the same three beats on the same
     clock, so the two cut together, then to the SVG.

        0 –  240   the title begins to grow and turn into place
      240 –  540   halftone
      540 –  840   contour layers
      840 – 1140   liquid glass
     1140          cut to ink: the word and the logo as they always are

   Each later turn of the word into another language (heroLife.ts) is one
   cut of its own: the next of the three materials for 340 ms, then ink.

   Where there is no WebGL, or the word's font is not loaded yet, the word
   grows and turns into place like the rest of the title, and the logo
   with it: nothing waits on the beats. Reduced motion: none of it.
   ========================================================= */

export const HERO_BEATS_FROM_MS = 240;
export const HERO_BEAT_MS = 300;
/** The cut from the last material to the word and the logo in ink. */
export const HERO_INK_MS = HERO_BEATS_FROM_MS + 3 * HERO_BEAT_MS;
/** One material, for a turn into another language. */
export const SWAP_MATERIAL_MS = 340;

/** The beats on the landing's clock, for the word and the logo alike. */
export function heroMarkAt(time: number, beat?: 0 | 1 | 2): MarkState {
  const t = Number.isFinite(time) ? time : 0;
  if (beat === undefined && (t < HERO_BEATS_FROM_MS || t >= HERO_INK_MS)) return NO_MARK;
  const which = beat ?? (Math.min(2, Math.floor((t - HERO_BEATS_FROM_MS) / HERO_BEAT_MS)) as 0 | 1 | 2);
  return beatMotion(which, (t - HERO_BEATS_FROM_MS - which * HERO_BEAT_MS) / HERO_BEAT_MS);
}

/** One material for a language turn, then nothing: the ink's turn. */
export function swapMarkAt(time: number, beat: 0 | 1 | 2): MarkState {
  if (time >= SWAP_MATERIAL_MS) return NO_MARK;
  return beatMotion(beat, time / SWAP_MATERIAL_MS);
}

export type MaterialOverlay = {
  draw(now: MarkState, prev: MarkState, timeMs: number): void;
  clear(): void;
  dispose(): void;
};

const OVERLAY_STYLE = "position:absolute;display:block;pointer-events:none;z-index:1;";

function overlayCanvas(host: HTMLElement) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-material-overlay", "");
  canvas.style.cssText = OVERLAY_STYLE;
  host.appendChild(canvas);
  return canvas;
}

/** The colours, from the --mark-* tokens the landing's page defines. */
export function heroMarkColours(element: Element): MarkColours | null {
  return readMarkColours(element);
}

/**
 * The header logo's overlay: a canvas over its SVG inside `box` (which is
 * positioned), the brand shape at the SVG's own size. Null without WebGL.
 */
export function createLogoOverlay(box: HTMLElement, colours: MarkColours): MaterialOverlay | null {
  const svg = box.querySelector("svg");
  const size = svg?.getBoundingClientRect().width ?? 0;
  if (!svg || !size) return null;
  /* Room for the turn, the grow and the layers' fall. */
  const pad = Math.round(size * 0.45);
  const canvas = overlayCanvas(box);
  const left = svg.getBoundingClientRect().left - box.getBoundingClientRect().left;
  const top = svg.getBoundingClientRect().top - box.getBoundingClientRect().top;
  canvas.style.left = `${left - pad}px`;
  canvas.style.top = `${top - pad}px`;
  canvas.style.width = `${size + pad * 2}px`;
  canvas.style.height = `${size + pad * 2}px`;
  const geometry = exchangeNotesLogoGeometry(LOGO_TIERS.inApp);
  const cssPerUnit = (size / geometry.canvas) * (geometry.logo.height / (2 * CONSTRUCTION.arcRadius + CONSTRUCTION.mainStroke));
  const radiusCss = BRAND_RADIUS_UNITS * cssPerUnit;
  /* A dot of print and a layer's step a phone can still see at this size. */
  const mark = createMaterialMark(canvas, colours, "brand", { dotCss: Math.max(2, size * 0.065), layerCss: Math.max(0.6, size * 0.022) });
  if (!mark) {
    canvas.remove();
    return null;
  }
  return withCanvas(mark, canvas, () => radiusCss);
}

function withCanvas(mark: MaterialMark, canvas: HTMLCanvasElement, radius: () => number): MaterialOverlay {
  return {
    draw: (now, prev, timeMs) => mark.draw(now, prev, timeMs, radius()),
    clear: () => mark.clear(),
    dispose: () => {
      mark.dispose();
      canvas.remove();
    },
  };
}

export type WordOverlay = MaterialOverlay & {
  /**
   * Waits (up to `timeoutMs`) for the font `text` will be set in, in
   * `lang`, so the word can be cut to without a fallback face showing.
   */
  ready(text: string, lang: string, timeoutMs: number): Promise<boolean>;
  /**
   * Draws the word as the page now sets it into the field and puts the
   * canvas over it. False if its font is not loaded or it cannot be read,
   * in which case the word should simply be shown.
   */
  capture(): boolean;
};

export function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

export const fontOf = (style: CSSStyleDeclaration) => `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

/** Whether a @font-face's unicode-range takes in `code`. */
export function rangeCovers(range: string, code: number): boolean {
  return range.split(",").some((part) => {
    const match = part.trim().match(/^U\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i);
    if (!match) return false;
    const low = parseInt(match[1].replace(/\?/g, "0"), 16);
    const high = match[2] ? parseInt(match[2], 16) : parseInt(match[1].replace(/\?/g, "f"), 16);
    return code >= low && code <= high;
  });
}

const unquote = (family: string) => family.trim().replace(/^["']|["']$/g, "");

/**
 * The page's own font faces that will draw `text` in `style`: for each
 * character, the faces of the first family in the list that has one for
 * it, at the style's weight where the family has that weight. Not
 * document.fonts.check(), which also waits on every family after the one
 * that draws it (Noto Sans TC's Latin, for "phrase"), so it says no for
 * a word the page has already drawn. A character no face of the page's
 * takes is the system's, and needs nothing.
 */
export function facesFor(style: CSSStyleDeclaration, text: string): FontFace[] {
  if (typeof document === "undefined" || !document.fonts) return [];
  const all: FontFace[] = [];
  document.fonts.forEach((face) => all.push(face));
  const families = style.fontFamily.split(",").map(unquote);
  const weight = parseFloat(style.fontWeight) || 400;
  const italic = style.fontStyle !== "normal";
  const weighs = (face: FontFace) => {
    const [low, high = low] = face.weight.split(/\s+/).map((n) => parseFloat(n) || 400);
    return weight >= low && weight <= high;
  };
  const needed = new Set<FontFace>();
  for (const character of new Set(Array.from(text.replace(/\s/g, "")))) {
    const code = character.codePointAt(0) ?? 0;
    for (const family of families) {
      const faces = all.filter((face) => unquote(face.family) === family
        && (face.style !== "normal") === italic
        && rangeCovers(face.unicodeRange, code));
      if (!faces.length) continue;
      const exact = faces.filter(weighs);
      (exact.length ? exact : faces).forEach((face) => needed.add(face));
      break;
    }
  }
  return Array.from(needed);
}

/**
 * A stand-in for the word, inside the same heading and in the same
 * language, never seen: it gives the font the word will be set in, and
 * where that font's baseline sits under the top of its text.
 */
export function probe(host: HTMLElement, text: string, lang: string) {
  const span = document.createElement("span");
  span.setAttribute("aria-hidden", "true");
  span.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;";
  if (lang) span.lang = lang;
  span.textContent = text;
  const marker = document.createElement("span");
  marker.style.cssText = "display:inline-block;width:0;height:0;";
  span.appendChild(marker);
  host.appendChild(span);
  return {
    /* A snapshot: the span is gone once it has been asked. */
    style: () => {
      const live = getComputedStyle(span);
      return { fontFamily: live.fontFamily, fontWeight: live.fontWeight, fontStyle: live.fontStyle } as CSSStyleDeclaration;
    },
    /** From the top of the text's box down to its baseline, in CSS px. */
    ascent: () => {
      const range = document.createRange();
      range.selectNodeContents(span.firstChild as Text);
      return marker.getBoundingClientRect().bottom - range.getBoundingClientRect().top;
    },
    remove: () => span.remove(),
  };
}

/** The title word's overlay. Its canvas lives in the heading, over the word. Null without WebGL. */
export function createWordOverlay(word: HTMLElement, colours: MarkColours): WordOverlay | null {
  const host = word.closest("h1") ?? word.parentElement;
  if (!host || typeof document.createRange !== "function") return null;
  const canvas = overlayCanvas(host);
  const fontSize = parseFloat(getComputedStyle(word).fontSize) || 40;
  const mark = createMaterialMark(canvas, colours, "field", {
    /* Fine enough that a character of many strokes (話) still reads in dots. */
    dotCss: Math.min(4, Math.max(2.4, fontSize * 0.06)),
    layerCss: Math.max(1, fontSize * 0.04),
    wobbleUnits: 4,
  });
  if (!mark) {
    canvas.remove();
    return null;
  }
  let radiusCss = 1;
  const drawing = document.createElement("canvas");

  const capture = () => {
    const text = word.textContent ?? "";
    const node = word.firstChild;
    if (!text.trim() || word.childNodes.length !== 1 || !(node instanceof Text)) return false;
    const style = getComputedStyle(word);
    const font = fontOf(style);
    if (facesFor(style, text).some((face) => face.status !== "loaded")) return false;
    const context = drawing.getContext("2d", { willReadFrequently: true });
    if (!context) return false;

    const stand = probe(host, text, word.lang);
    const ascent = stand.ascent();
    stand.remove();

    /* The text's own box, not the element's: a word squeezed into another's
       width (heroLife.ts) is set from its start edge and runs past the
       element's box as it is drawn. */
    const whole = document.createRange();
    whole.selectNodeContents(word);
    const box = whole.getBoundingClientRect();
    const hostBox = host.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    /* A fit squeezes the word along its line (heroLife.ts): draw it so too. */
    const squeeze = parseFloat(style.scale) || 1;

    const range = document.createRange();
    const glyphs: { text: string; left: number; top: number }[] = [];
    let offset = 0;
    for (const glyph of graphemes(text)) {
      range.setStart(node, offset);
      range.setEnd(node, offset + glyph.length);
      const rect = range.getBoundingClientRect();
      glyphs.push({ text: glyph, left: rect.left, top: rect.top });
      offset += glyph.length;
    }
    if (!glyphs.length) return false;

    const density = 2;
    const spread = 10;
    const margin = fontSize * 0.35 + spread / density;
    const left = box.left - margin;
    const top = box.top - margin;
    const width = Math.ceil((box.width + margin * 2) * density);
    const height = Math.ceil((box.height + margin * 2) * density);
    drawing.width = width;
    drawing.height = height;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#fff";
    context.font = font;
    context.textBaseline = "alphabetic";
    context.textAlign = "left";
    for (const glyph of glyphs) {
      context.setTransform(density * squeeze, 0, 0, density, (glyph.left - left) * density, (glyph.top + ascent - top) * density);
      context.fillText(glyph.text, 0, 0);
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    const pixels = context.getImageData(0, 0, width, height).data;
    radiusCss = box.width / 2;
    mark.setField(fieldFromDrawing({
      pixels,
      width,
      height,
      density,
      centreX: (box.width / 2 + margin) * density,
      centreY: (box.height / 2 + margin) * density,
      radiusCss,
      spread,
    }));

    /* The canvas centred on the word, with room for the turn and the fall. */
    const pad = Math.max(28, box.height * 0.8);
    canvas.style.left = `${box.left - hostBox.left - pad}px`;
    canvas.style.top = `${box.top - hostBox.top - pad}px`;
    canvas.style.width = `${box.width + pad * 2}px`;
    canvas.style.height = `${box.height + pad * 2}px`;
    mark.resize();
    return true;
  };

  const ready = async (text: string, lang: string, timeoutMs: number) => {
    const stand = probe(host, text, lang);
    const faces = facesFor(stand.style(), text);
    stand.remove();
    if (faces.every((face) => face.status === "loaded")) return true;
    let timer = 0;
    const late = new Promise<false>((resolve) => {
      timer = window.setTimeout(() => resolve(false), timeoutMs);
    });
    const loaded = Promise.all(faces.map((face) => face.load())).then(() => true, () => false);
    const result = await Promise.race([loaded, late]);
    window.clearTimeout(timer);
    return result;
  };

  return { ...withCanvas(mark, canvas, () => radiusCss), ready, capture };
}

/**
 * Plays the beats on `overlays` from `start` until `inkAt`, then clears
 * them and calls `onInk` in that same frame: the hard cut to the page's
 * own drawing. The first frame is drawn at once, in the caller's task, so
 * a cut that hides something in that task never shows an empty frame.
 * A timer finishes the film if frames stop coming (a hidden tab).
 */
export function playMaterialFilm({
  overlays,
  markAt,
  inkAt,
  onInk,
  start = performance.now(),
}: {
  overlays: MaterialOverlay[];
  markAt: (time: number, beat?: 0 | 1 | 2) => MarkState;
  inkAt: number;
  onInk: () => void;
  start?: number;
}): () => void {
  let frame = 0;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    overlays.forEach((overlay) => overlay.clear());
    onInk();
  };
  const draw = (now: number) => {
    const t = now - start;
    if (t >= inkAt) {
      finish();
      return;
    }
    const state = markAt(t);
    const prev = state.beat >= 0 && state.beat <= 2 ? markAt(t - 16, state.beat as 0 | 1 | 2) : state;
    overlays.forEach((overlay) => overlay.draw(state, prev, t));
    frame = requestAnimationFrame(draw);
  };
  const timer = window.setTimeout(finish, inkAt - (performance.now() - start) + 400);
  draw(performance.now());
  return () => {
    done = true;
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
  };
}
