import { fieldFromDrawing } from "@/components/launch/markField";
import {
  createMaterialMark,
  readMarkColours,
  type MarkColours,
  type MarkOptions,
  type MaterialMark,
} from "@/components/launch/materialMark";
import { NO_MARK, beatMotion, type MarkState } from "@/components/launch/yumiMaterialTimeline";

/* =========================================================
   The landing's word in three materials (Chi, 2026-12-05)

   The app's opening cuts Yumi through dot halftone, contour layers and
   liquid glass (components/launch/yumiMaterialTimeline.ts). The landing
   wears the same signature. Its arrival is the whole first screen printed
   through them (heroPrint.ts, Chi's 整個首屏掃描列印, which replaced the
   title word's and the header logo's three beats); this file keeps what
   that and the screen's later life share:

   - the title's word for "phrase" turning into another language
     (heroLife.ts), each turn one cut of its own: the next of the three
     materials for 340 ms, then ink. The word is drawn in its own font into
     a distance field (`createWordOverlay`); it is hidden while a canvas
     over it plays, and shown again in the frame the canvas is cleared;
   - a word's text drawn as the page sets it: its graphemes, its font, the
     faces it needs loaded first (`facesFor`, `probe`), also used by the
     sign-in card's print (components/auth/loginPrint.ts);
   - `playMaterialFilm`, the three beats and the cut to ink on one canvas,
     for the card's word once the dolphin has dived into it.

   Where there is no WebGL, or the word's font is not loaded yet, the word
   simply turns. Reduced motion: none of it.

   One canvas for all of it (Chi, 2026-12-20: 登陸頁 3D 畫布合併). The print,
   the card's word and every title's turns (the first screen's and each
   section's) were each a canvas and a WebGL context of their own, the
   same shader compiled for each as its title first turned, and the
   print's stayed the size of the screen, cleared, over the page for the
   rest of the visit. They are now one canvas (`leasePainter`), lent to
   one film at a time and moved onto whoever plays, and hidden with its
   pixels let go whenever nothing plays on it. A title whose turn comes
   while another film has it turns over like a card instead.
   ========================================================= */

/** One material, for a turn into another language. */
export const SWAP_MATERIAL_MS = 340;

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

/*
 * Pinned to the host's corner and moved onto its word by a transform. Set by
 * left and top, every placement was a layout shift: the browser counts an
 * element whose box starts somewhere new, and the title's word is placed
 * again at every turn (Chi, 2026-12-09: 徹底檢查整個app).
 */
const OVERLAY_STYLE = "position:absolute;left:0;top:0;display:block;pointer-events:none;z-index:1;";

/** The shared canvas over a title: in its heading, pinned to the heading's corner. */
function overlayOn(canvas: HTMLCanvasElement, host: HTMLElement) {
  canvas.removeAttribute("data-hero-print");
  canvas.setAttribute("data-material-overlay", "");
  canvas.style.cssText = OVERLAY_STYLE;
  if (canvas.parentElement !== host) host.appendChild(canvas);
}

/** The colours, from the --mark-* tokens the landing's page defines. */
export function heroMarkColours(element: Element): MarkColours | null {
  return readMarkColours(element);
}

/* ------------------------------------------------------------ the one canvas */

type Painter = { canvas: HTMLCanvasElement; mark: MaterialMark; colours: string; holder: object | null; users: number };
let painter: Painter | null = null;

/** A turn on the landing's one materials canvas. */
export type PainterLease = {
  canvas: HTMLCanvasElement;
  mark: MaterialMark;
  /** Whether a film could start on it now. */
  free(): boolean;
  /** Takes it for a film: false while another plays on it. The caller places and shows it. */
  take(): boolean;
  /** The film is over: cleared, hidden, its pixels let go. */
  rest(): void;
  /** Done with it for good; the last one to let go frees its context. */
  release(): void;
};

/*
 * Hidden, its buffer shrinks to a pixel (the mark sizes it from its box),
 * and a hidden canvas is no layer to draw. It came back as "new", never as
 * a box that moved, so showing it again is no layout shift.
 */
const hide = (p: Painter) => {
  p.canvas.style.display = "none";
  p.mark.resize();
};

/**
 * The landing's one canvas for the three materials, made by whoever asks
 * first. Colours other than the shared canvas's get one of their own.
 */
export function leasePainter(colours: MarkColours, scale: MarkOptions): PainterLease | null {
  const key = JSON.stringify(colours);
  let p = painter && painter.colours === key ? painter : null;
  if (!p) {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const mark = createMaterialMark(canvas, colours, "field", scale);
    if (!mark) return null;
    p = { canvas, mark, colours: key, holder: null, users: 0 };
    if (!painter) painter = p;
  }
  const own = p;
  const me = {};
  own.users += 1;
  let released = false;
  return {
    canvas: own.canvas,
    mark: own.mark,
    free: () => own.holder === null || own.holder === me,
    take: () => {
      if (released || (own.holder && own.holder !== me)) return false;
      own.holder = me;
      return true;
    },
    rest: () => {
      if (own.holder !== me) return;
      own.holder = null;
      own.mark.clear();
      hide(own);
    },
    release: () => {
      if (released) return;
      released = true;
      if (own.holder === me) {
        own.holder = null;
        own.mark.clear();
        hide(own);
      }
      own.users -= 1;
      if (own.users > 0) return;
      own.mark.dispose();
      own.canvas.remove();
      if (painter === own) painter = null;
    },
  };
}

export type WordOverlay = MaterialOverlay & {
  /** Whether the shared canvas is free for a turn now (else the word turns over like a card). */
  free(): boolean;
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

// One segmenter for every call: the print asks for each text node of the
// first screen, and each new one was a fresh ICU break iterator.
let segmenter: Intl.Segmenter | null = null;

export function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

export const fontOf = (style: CSSStyleDeclaration) => `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

/** Whether a @font-face's unicode-range takes in `code`. */
export function rangeCovers(range: string, code: number): boolean {
  return parseRanges(range).some(([low, high]) => code >= low && code <= high);
}

const unquote = (family: string) => family.trim().replace(/^["']|["']$/g, "");

type IndexedFace = { face: FontFace; italic: boolean; low: number; high: number; ranges: Array<[number, number]> };

function parseRanges(range: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const part of range.split(",")) {
    const match = part.trim().match(/^U\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i);
    if (!match) continue;
    const low = parseInt(match[1].replace(/\?/g, "0"), 16);
    const high = match[2] ? parseInt(match[2], 16) : parseInt(match[1].replace(/\?/g, "f"), 16);
    out.push([low, high]);
  }
  return out;
}

/*
 * The page's faces by family, their ranges and weights read once: the
 * self-hosted Noto subsets are some hundreds of faces, and the first
 * screen's print asks about every line of it (2026-12-05: 131 ms of a
 * phone's opening, re-reading them all for each line). Read again when
 * the set changes.
 *
 * Only the families asked about are read, and each face only once
 * (`parsedFaces`): the set grows when the CJK stylesheets arrive, and
 * reading all 395 faces' ranges again then was 178 ms of the dolphin's
 * word being prepared on a 4×-slowed phone (2026-12-19), almost all of it
 * the Chinese, Japanese and Korean faces' long unicode-ranges, for a word
 * in Latin letters.
 */
let index: { set: FontFaceSet; size: number | undefined; byFamily: Map<string, FontFace[]>; read: Map<string, IndexedFace[]>; answers: Map<string, FontFace[]> } | null = null;

const parsedFaces = new WeakMap<FontFace, IndexedFace>();

function indexedFace(face: FontFace): IndexedFace {
  let entry = parsedFaces.get(face);
  if (!entry) {
    const [low, high = low] = face.weight.split(/\s+/).map((n) => parseFloat(n) || 400);
    entry = { face, italic: face.style !== "normal", low, high, ranges: parseRanges(face.unicodeRange) };
    parsedFaces.set(face, entry);
  }
  return entry;
}

function faceIndex(set: FontFaceSet) {
  const size = (set as { size?: number }).size;
  if (index && index.set === set && index.size === size) return index;
  const byFamily = new Map<string, FontFace[]>();
  set.forEach((face) => {
    const family = unquote(face.family);
    const list = byFamily.get(family);
    if (list) list.push(face);
    else byFamily.set(family, [face]);
  });
  index = { set, size, byFamily, read: new Map(), answers: new Map() };
  return index;
}

function familyFaces(at: NonNullable<typeof index>, family: string): IndexedFace[] {
  let faces = at.read.get(family);
  if (!faces) {
    faces = (at.byFamily.get(family) ?? []).map(indexedFace);
    at.read.set(family, faces);
  }
  return faces;
}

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
  const at = faceIndex(document.fonts);
  const { answers } = at;
  const families = style.fontFamily.split(",").map(unquote);
  const weight = parseFloat(style.fontWeight) || 400;
  const italic = style.fontStyle !== "normal";
  const needed = new Set<FontFace>();
  for (const character of new Set(Array.from(text.replace(/\s/g, "")))) {
    const code = character.codePointAt(0) ?? 0;
    const key = `${style.fontFamily}|${weight}|${italic}|${code}`;
    let found = answers.get(key);
    if (!found) {
      found = [];
      for (const family of families) {
        const faces = familyFaces(at, family).filter((entry) => entry.italic === italic
          && entry.ranges.some(([low, high]) => code >= low && code <= high));
        if (!faces.length) continue;
        const exact = faces.filter((entry) => weight >= entry.low && weight <= entry.high);
        found = (exact.length ? exact : faces).map((entry) => entry.face);
        break;
      }
      answers.set(key, found);
    }
    found.forEach((face) => needed.add(face));
  }
  return Array.from(needed);
}

/**
 * True once every one of `faces` has loaded, asking for any not yet asked
 * for; false if `timeoutMs` passes first or one fails. At once (no timer)
 * when they all already have.
 */
export async function facesLoaded(faces: readonly FontFace[], timeoutMs: number): Promise<boolean> {
  if (faces.every((face) => face.status === "loaded")) return true;
  let timer = 0;
  const late = new Promise<false>((resolve) => {
    timer = window.setTimeout(() => resolve(false), timeoutMs);
  });
  const loaded = Promise.all(faces.map((face) => face.load())).then(() => true, () => false);
  const result = await Promise.race([loaded, late]);
  window.clearTimeout(timer);
  return result;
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
  const host = word.closest<HTMLElement>("h1, h2") ?? word.parentElement;
  if (!host || typeof document.createRange !== "function") return null;
  const fontSize = parseFloat(getComputedStyle(word).fontSize) || 40;
  const scale: MarkOptions = {
    /* Fine enough that a character of many strokes (話) still reads in dots. */
    dotCss: Math.min(4, Math.max(2.4, fontSize * 0.06)),
    layerCss: Math.max(1, fontSize * 0.04),
    wobbleUnits: 4,
  };
  const lease = leasePainter(colours, scale);
  if (!lease) return null;
  const { canvas, mark } = lease;
  let radiusCss = 1;
  const drawing = document.createElement("canvas");

  const capture = () => {
    if (!lease.free()) return false;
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
    if (!lease.take()) return false;
    radiusCss = box.width / 2;
    mark.setScale(scale);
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
    overlayOn(canvas, host);
    const pad = Math.max(28, box.height * 0.8);
    canvas.style.transform = `translate(${box.left - hostBox.left - pad}px, ${box.top - hostBox.top - pad}px)`;
    canvas.style.width = `${box.width + pad * 2}px`;
    canvas.style.height = `${box.height + pad * 2}px`;
    mark.resize();
    return true;
  };

  const ready = (text: string, lang: string, timeoutMs: number) => {
    const stand = probe(host, text, lang);
    const faces = facesFor(stand.style(), text);
    stand.remove();
    return facesLoaded(faces, timeoutMs);
  };

  return {
    draw: (now, prev, timeMs) => mark.draw(now, prev, timeMs, radiusCss),
    clear: () => lease.rest(),
    dispose: () => lease.release(),
    free: () => lease.free(),
    ready,
    capture,
  };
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
