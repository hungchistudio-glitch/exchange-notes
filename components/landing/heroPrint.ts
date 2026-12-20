import { encodeDistances, fieldFromDrawing, signedDistances } from "@/components/launch/markField";
import { readMarkColours } from "@/components/launch/materialMark";
import { NO_MARK, beatMotion, type MarkState } from "@/components/launch/yumiMaterialTimeline";

import {
  HERO_PRINT_BAND,
  HERO_PRINT_BANDS,
  HERO_PRINT_MS,
  WORD_BEAT_MS,
  WORD_INK_MS,
  bandStrips,
  heroPrintHead,
  heroPrintInk,
  stripOrder,
} from "./heroPrintClock";
import { facesFor, facesLoaded, fontOf, graphemes, leasePainter, playMaterialFilm, type MaterialOverlay } from "./heroMaterial";

/* =========================================================
   The first screen, printed: the script's half (Chi, 2026-12-05:
   整個首屏掃描列印; the stylesheet's half and the clock: heroPrintClock.ts)

   The stylesheet has the head running and the cover lifting from the
   first paint. This draws the three materials between the ink and the
   head, from wherever the head is when the page's script arrives:

   - The first screen is drawn, as the page sets it now, into a canvas:
     every line of text in its own font at each character's place, the
     outline of each card, key and chip (a dark key filled, its words cut
     out of it), every icon's own paths. That drawing becomes one signed
     distance field (markField.ts), each part keeping its own stroke for
     the glass.
   - The field is worked out a strip at a time, a few each frame, the
     head's rows and the bands behind it first, so no frame waits on all
     of it: a strip needs only its rows and SPREAD more either side, since
     every distance past SPREAD reads "far" whatever it is.
   - A canvas between the cover and the head draws the bands
     (materialMark.ts's print), on the head's own animation clock, from
     the frame every strip under them is ready. Until then the
     stylesheet's own halftone stands in (the cover pierced by dots,
     LandingPage.module.css), and `data-print-drawn` tells it to stop.

   After the print the same canvas, its shader already built, is moved
   over the card's word and cuts it through the three materials into ink
   once the dolphin has dived into it (`cutWord`): no shader built at the
   moment the word is shown. It is the landing's one materials canvas
   (`leasePainter`, heroMaterial.ts), which the titles' turns borrow too;
   between films it is hidden, so the screen-sized print is no layer over
   the page once it is over (2026-12-20).

   Without WebGL the stylesheet's print, its halftone and its cover, is
   the whole of it. A reader who scrolls or turns the screen mid-print gets the rest
   of it plain.
   ========================================================= */

/** Texels a CSS pixel in the screen's field. */
const DENSITY = 1.5;
/** Texels of distance the field keeps either side of an edge. */
const SPREAD = 8;
/** Rows a strip of the field, in texels. */
const STRIP = 36;
/** What the field's work may take of a frame. */
const BUDGET_MS = 5;
/** The size the materials are scaled to (materialMark's field): about a phone screen's half width. */
const RADIUS_CSS = 150;

type Box = { left: number; top: number; width: number; height: number };
type Part = { box: Box; stroke: number };

const rgba = (colour: string) => {
  const match = colour.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const [r, g, b, a = "1"] = match[1].split(/[\s,/]+/).filter(Boolean);
  return { r: +r, g: +g, b: +b, a: +a };
};
const luminance = (c: { r: number; g: number; b: number }) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;

function seen(element: Element): boolean {
  const check = (element as Element & { checkVisibility?: (options?: object) => boolean }).checkVisibility;
  if (typeof check === "function") return check.call(element, { opacityProperty: true, visibilityProperty: true });
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.height > 0;
}

function roundRect(context: CanvasRenderingContext2D, box: DOMRect, radius: number) {
  const r = Math.max(0, Math.min(radius, box.width / 2, box.height / 2));
  context.beginPath();
  context.moveTo(box.left + r, box.top);
  context.arcTo(box.right, box.top, box.right, box.bottom, r);
  context.arcTo(box.right, box.bottom, box.left, box.bottom, r);
  context.arcTo(box.left, box.bottom, box.left, box.top, r);
  context.arcTo(box.left, box.top, box.right, box.top, r);
  context.closePath();
}

const transformText = (text: string, transform: string, lang: string) => {
  if (transform === "uppercase") return text.toLocaleUpperCase(lang || undefined);
  if (transform === "lowercase") return text.toLocaleLowerCase(lang || undefined);
  return text;
};

/**
 * Once the page's font stylesheets are all in, or `timeoutMs` has passed.
 * On a first visit the large Chinese, Japanese and Korean ones are only
 * added at `load` (app/layout.tsx); until then a word in one of them is set
 * in the phone's own type, and its field would be drawn from that.
 */
export function fontSheetsIn(timeoutMs: number): Promise<void> {
  const loaded = document.readyState === "complete"
    ? Promise.resolve()
    : new Promise<void>((resolve) => window.addEventListener("load", () => resolve(), { once: true }));
  const sheets = loaded.then(() => Promise.all(
    // After the layout's own `load` listener, which adds them: it was there first.
    Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href^="/fonts/"]'), (link) => link.sheet
      ? undefined
      : new Promise<void>((resolve) => {
        link.addEventListener("load", () => resolve(), { once: true });
        link.addEventListener("error", () => resolve(), { once: true });
      })),
  ));
  return Promise.race([sheets, new Promise((resolve) => window.setTimeout(resolve, timeoutMs))]).then(() => undefined);
}

/**
 * Waits (at most `timeoutMs`) for every face the card's word is set in,
 * asking for any not yet asked for, so that it is cut in the face the page
 * then shows (2026-12-20). True once they are in.
 */
export function wordFacesReady(word: HTMLElement, timeoutMs: number): Promise<boolean> {
  return facesLoaded(facesFor(getComputedStyle(word), word.textContent ?? ""), timeoutMs);
}

/**
 * Draws a text node as the page sets it, each character at its place, in
 * screen px through `context`'s transform. Its part, or null if its font
 * is not loaded yet (the field then leaves it out: it is inked plain).
 */
export function drawTextNode(context: CanvasRenderingContext2D, node: Text): Part | null {
  const parent = node.parentElement;
  const raw = node.data;
  if (!parent || !raw.trim()) return null;
  const style = getComputedStyle(parent);
  const lang = parent.closest<HTMLElement>("[lang]")?.lang ?? "";
  const text = transformText(raw, style.textTransform, lang);
  if (facesFor(style, raw).some((face) => face.status !== "loaded")) return null;
  context.font = fontOf(style);
  context.textBaseline = "alphabetic";
  context.textAlign = "left";
  const metrics = context.measureText("Hg");
  const ascent = metrics.fontBoundingBoxAscent;
  const descent = metrics.fontBoundingBoxDescent;
  const range = document.createRange();
  let index = 0;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const shown = graphemes(text);
  const source = graphemes(raw);
  for (let i = 0; i < source.length; i += 1) {
    const glyph = source[i];
    range.setStart(node, index);
    range.setEnd(node, index + glyph.length);
    index += glyph.length;
    if (!glyph.trim()) continue;
    const rect = range.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    // The glyph's box is its font's content area: the baseline is its ascent down.
    const baseline = Number.isFinite(ascent) && ascent + descent > 0
      ? rect.top + ascent * (rect.height / (ascent + descent))
      : rect.top + rect.height * 0.8;
    context.fillText(shown[i] ?? glyph, rect.left, baseline);
    left = Math.min(left, rect.left);
    top = Math.min(top, rect.top);
    right = Math.max(right, rect.right);
    bottom = Math.max(bottom, rect.bottom);
  }
  if (!Number.isFinite(left)) return null;
  const size = parseFloat(style.fontSize) || 16;
  const weight = (parseFloat(style.fontWeight) || 400) / 500;
  return { box: { left, top, width: right - left, height: bottom - top }, stroke: Math.max(0.8, size * 0.055 * weight) };
}

/** Draws an SVG's own shapes, in screen px through `context`'s transform. */
function drawSvg(context: CanvasRenderingContext2D, svg: SVGSVGElement, density: number): Part | null {
  if (typeof Path2D !== "function") return null;
  const shapes = svg.querySelectorAll<SVGGraphicsElement>("path, circle, ellipse, rect, line, polyline, polygon");
  let drew = false;
  let widest = 1;
  for (const shape of shapes) {
    const matrix = shape.getScreenCTM?.();
    if (!matrix) continue;
    const style = getComputedStyle(shape);
    const fill = style.fill !== "none" && !/rgba\(.*,\s*0\)$/.test(style.fill);
    const stroke = style.stroke !== "none" && !/rgba\(.*,\s*0\)$/.test(style.stroke);
    if (!fill && !stroke) continue;
    let path: Path2D | null = null;
    const n = (name: string) => parseFloat(shape.getAttribute(name) ?? "0") || 0;
    switch (shape.tagName.toLowerCase()) {
      case "path":
        path = new Path2D(shape.getAttribute("d") ?? "");
        break;
      case "circle":
        path = new Path2D();
        path.arc(n("cx"), n("cy"), n("r"), 0, Math.PI * 2);
        break;
      case "ellipse":
        path = new Path2D();
        path.ellipse(n("cx"), n("cy"), n("rx"), n("ry"), 0, 0, Math.PI * 2);
        break;
      case "rect":
        path = new Path2D();
        path.rect(n("x"), n("y"), n("width"), n("height"));
        break;
      case "line":
        path = new Path2D(`M${n("x1")},${n("y1")}L${n("x2")},${n("y2")}`);
        break;
      default: {
        const points = (shape.getAttribute("points") ?? "").trim();
        if (points) path = new Path2D(`M${points}${shape.tagName.toLowerCase() === "polygon" ? "Z" : ""}`);
      }
    }
    if (!path) continue;
    context.save();
    context.setTransform(matrix.a * density, matrix.b * density, matrix.c * density, matrix.d * density, matrix.e * density, matrix.f * density);
    if (fill) context.fill(path);
    if (stroke) {
      const width = parseFloat(style.strokeWidth) || 1;
      context.lineWidth = width;
      context.lineCap = (style.strokeLinecap as CanvasLineCap) || "butt";
      context.lineJoin = (style.strokeLinejoin as CanvasLineJoin) || "miter";
      context.stroke(path);
      widest = Math.max(widest, width * Math.hypot(matrix.a, matrix.b));
    }
    context.restore();
    drew = true;
  }
  if (!drew) return null;
  const box = svg.getBoundingClientRect();
  return { box: { left: box.left, top: box.top, width: box.width, height: box.height }, stroke: Math.max(1, widest / 2) };
}

/**
 * The first screen as the page sets it, drawn white on clear at `density`
 * texels a CSS px: text, the outlines of cards, keys and chips (a dark key
 * filled and its words cut out), and icons. What is held back for later
 * (`[data-journey-word]`, `[data-journey-reading]`, or anything at no
 * opacity) is left out, as is everything below `height`.
 */
export function drawScreen(context: CanvasRenderingContext2D, roots: Element[], density: number, height: number): Part[] {
  const parts: Part[] = [];
  context.setTransform(density, 0, 0, density, 0, 0);
  context.fillStyle = "#fff";
  context.strokeStyle = "#fff";
  const visit = (element: Element, solid: boolean) => {
    if (element.matches("canvas, script, style, [data-journey-word], [data-journey-reading], [data-hero-cover], [data-hero-head]")) return;
    const box = element.getBoundingClientRect();
    if (box.bottom < 0 || box.top > height || !box.width) return;
    // Words for a screen reader only (sr-only: a pixel's box, its text spilling out of it).
    if (box.width <= 1.5 && box.height <= 1.5) return;
    if (!seen(element)) return;
    if (element instanceof SVGSVGElement) {
      context.globalCompositeOperation = solid ? "destination-out" : "source-over";
      const part = drawSvg(context, element, density);
      context.setTransform(density, 0, 0, density, 0, 0);
      if (part) parts.push(part);
      return;
    }
    if (!(element instanceof HTMLElement)) return;
    const style = getComputedStyle(element);
    let inside = solid;
    const background = rgba(style.backgroundColor);
    const borderWidth = Math.max(parseFloat(style.borderTopWidth) || 0, parseFloat(style.borderBottomWidth) || 0);
    const border = rgba(style.borderTopColor);
    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    // Nothing the size of the screen: the page's own sections are its ground.
    const piece = box.width < window.innerWidth * 0.98 || box.height < 160;
    if (piece) {
      if (background && background.a > 0.5 && luminance(background) < 0.4) {
        context.globalCompositeOperation = "source-over";
        roundRect(context, box, radius);
        context.fill();
        parts.push({ box: { left: box.left, top: box.top, width: box.width, height: box.height }, stroke: Math.min(18, box.height / 2) });
        inside = true;
      } else if ((borderWidth >= 1 && border && border.a > 0.15) || (background && background.a > 0.5 && style.boxShadow !== "none")) {
        context.globalCompositeOperation = "source-over";
        context.lineWidth = Math.max(1.4, borderWidth);
        roundRect(context, box, radius);
        context.stroke();
        parts.push({ box: { left: box.left, top: box.top, width: box.width, height: box.height }, stroke: 1.2 });
      }
    }
    for (const child of Array.from(element.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        context.globalCompositeOperation = inside ? "destination-out" : "source-over";
        const part = drawTextNode(context, child as Text);
        if (part) parts.push(part);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        visit(child as Element, inside);
      }
    }
  };
  for (const root of roots) visit(root, false);
  context.globalCompositeOperation = "source-over";
  context.setTransform(1, 0, 0, 1, 0, 0);
  return parts;
}

export type HeroPrint = {
  /** Called once the print is over (at once if it already was), with the bands cleared. */
  done: Promise<void>;
  /**
   * Cuts the card's word through the three materials and into ink, on the
   * print's own canvas; `onInk` in the frame it is shown. False where it
   * cannot (no WebGL, its font not loaded): show it at once instead.
   */
  cutWord(word: HTMLElement, onInk: () => void): boolean;
  /** Works out the word's field ahead, once the print is done, so the cut costs its frame nothing. */
  prepareWord(word: HTMLElement): void;
  stop(): void;
};

/** The word's beats: each material WORD_BEAT_MS, then nothing, the ink's turn. */
export function wordMarkAt(time: number, beat?: 0 | 1 | 2): MarkState {
  if (beat === undefined && (time < 0 || time >= WORD_INK_MS)) return NO_MARK;
  const which = beat ?? (Math.min(2, Math.max(0, Math.floor(time / WORD_BEAT_MS))) as 0 | 1 | 2);
  return beatMotion(which, (time - which * WORD_BEAT_MS) / WORD_BEAT_MS);
}

/** Plays the script's half of the print on `page`. Null where nothing can be drawn at all. */
export function playHeroPrint(page: HTMLElement): HeroPrint | null {
  const head = page.querySelector<HTMLElement>("[data-hero-head]");
  const cover = page.querySelector<HTMLElement>("[data-hero-cover]");
  const clockOf = () => head?.getAnimations?.()[0] ?? null;
  const colours = readMarkColours(page);
  if (!colours || typeof requestAnimationFrame !== "function") return null;

  const travel = cover?.offsetHeight ?? 0;
  const height = Math.max(1, travel - HERO_PRINT_BANDS);
  const width = window.innerWidth;
  const scale = { dotCss: 2.6, layerCss: 1.3, wobbleUnits: 4 };
  const lease = leasePainter(colours, scale);
  if (!lease) return null;
  if (!lease.take()) {
    lease.release();
    return null;
  }
  const { canvas, mark } = lease;
  // Between the cover and the head, over the whole first screen.
  const placeOnPage = () => {
    canvas.removeAttribute("data-material-overlay");
    canvas.setAttribute("data-hero-print", "");
    canvas.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:${height}px;z-index:61;pointer-events:none;display:block;`;
    if (canvas.parentElement !== page) page.appendChild(canvas);
  };
  placeOnPage();
  mark.setScale(scale);
  mark.resize();

  let stopped = false;
  let frame = 0;
  let resolve = () => {};
  const done = new Promise<void>((r) => {
    resolve = r;
  });
  // Once: the timer below may come after the print has ended by itself, by
  // when the same canvas may be cutting the card's word.
  let over = false;
  const finish = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(frame);
    frame = 0;
    lease.rest();
    resolve();
  };

  const clock = clockOf();
  const startAt = typeof clock?.currentTime === "number" ? clock.currentTime : null;
  const printing = !!clock && startAt !== null && startAt < HERO_PRINT_MS && travel > 0 && window.scrollY < 40;

  if (!printing) {
    finish();
  } else {
    // The screen, drawn once; its field worked out a strip at a time.
    const fieldWidth = Math.round(width * DENSITY);
    const fieldHeight = Math.round(height * DENSITY);
    const drawing = document.createElement("canvas");
    drawing.width = fieldWidth;
    drawing.height = fieldHeight;
    const context = drawing.getContext("2d", { willReadFrequently: true });
    const roots = Array.from(page.querySelectorAll(":scope > nav, [data-hero]"));
    const parts = context ? drawScreen(context, roots, DENSITY, height) : [];
    const data = new Uint8Array(fieldWidth * fieldHeight).fill(255);
    const strokes = new Uint8Array(fieldWidth * fieldHeight).fill(2);
    // Each part's stroke over its box, a little grown; the later (finer) parts win.
    const grow = Math.round(10 * DENSITY);
    for (const part of parts) {
      const x0 = Math.max(0, Math.floor(part.box.left * DENSITY) - grow);
      const x1 = Math.min(fieldWidth, Math.ceil((part.box.left + part.box.width) * DENSITY) + grow);
      const y0 = Math.max(0, Math.floor(part.box.top * DENSITY) - grow);
      const y1 = Math.min(fieldHeight, Math.ceil((part.box.top + part.box.height) * DENSITY) + grow);
      const value = Math.min(255, Math.max(1, Math.round(part.stroke * DENSITY)));
      for (let y = y0; y < y1; y += 1) strokes.fill(value, y * fieldWidth + x0, y * fieldWidth + Math.max(x0, x1));
    }
    // Rows with something in them, so empty strips cost nothing.
    const used = new Uint8Array(fieldHeight);
    for (const part of parts) {
      const y0 = Math.max(0, Math.floor(part.box.top * DENSITY) - SPREAD);
      const y1 = Math.min(fieldHeight, Math.ceil((part.box.top + part.box.height) * DENSITY) + SPREAD);
      used.fill(1, y0, y1);
    }
    mark.setField({
      data,
      width: fieldWidth,
      height: fieldHeight,
      spread: SPREAD,
      density: DENSITY,
      centreX: fieldWidth / 2,
      centreY: fieldHeight / 2,
      stroke: 2,
      radiusCss: RADIUS_CSS,
      strokes,
    });
    const doneStrips = new Set<number>();
    const strips = Math.ceil(fieldHeight / STRIP);
    const work = (headCss: number) => {
      if (!context) return;
      const started = performance.now();
      const order = stripOrder(fieldHeight, STRIP, headCss * DENSITY, heroPrintInk(headCss) * DENSITY);
      for (const index of order) {
        if (doneStrips.has(index)) continue;
        if (performance.now() - started > BUDGET_MS) return;
        doneStrips.add(index);
        const y0 = index * STRIP;
        const y1 = Math.min(fieldHeight, y0 + STRIP);
        if (!used.subarray(y0, y1).some(Boolean)) continue;
        const r0 = Math.max(0, y0 - SPREAD - 2);
        const r1 = Math.min(fieldHeight, y1 + SPREAD + 2);
        const rows = r1 - r0;
        const pixels = context.getImageData(0, r0, fieldWidth, rows).data;
        const encoded = encodeDistances(signedDistances(pixels, fieldWidth, rows, 4, 3), SPREAD);
        const from = (y0 - r0) * fieldWidth;
        const slice = encoded.subarray(from, from + (y1 - y0) * fieldWidth);
        data.set(slice, y0 * fieldWidth);
        mark.setFieldRows(y0, y1 - y0, slice, strokes.subarray(y0 * fieldWidth, y1 * fieldWidth));
      }
      if (doneStrips.size >= strips) doneStrips.add(-1);
    };

    const scrollAt = window.scrollY;
    let ready = false;
    const draw = () => {
      frame = 0;
      if (stopped) return;
      const t = clockOf()?.currentTime;
      const elapsed = typeof t === "number" ? t : HERO_PRINT_MS;
      // Scrolled or turned mid-print: the rest of it plain.
      if (elapsed >= HERO_PRINT_MS || Math.abs(window.scrollY - scrollAt) > 4 || window.innerWidth !== width) {
        finish();
        return;
      }
      const headCss = heroPrintHead(elapsed, travel);
      work(headCss);
      // The bands are drawn here once every strip under them is worked
      // out; the stylesheet's own dots stand in until then, and step
      // aside as they are.
      if (!ready) {
        ready = bandStrips(fieldHeight, STRIP, headCss * DENSITY, heroPrintInk(headCss) * DENSITY).every((index) => doneStrips.has(index));
        if (ready) page.setAttribute("data-print-drawn", "");
      }
      if (ready) mark.print(headCss, HERO_PRINT_BAND, elapsed, RADIUS_CSS);
      frame = requestAnimationFrame(draw);
    };
    draw();
    // Frames that stop (a hidden tab): the print is over by the clock anyway.
    window.setTimeout(() => {
      if (!stopped) finish();
    }, HERO_PRINT_MS - (startAt ?? 0) + 400);
  }

  let stopFilm: (() => void) | null = null;
  // The word's own field, worked out ahead of the dive (`prepareWord`):
  // drawing it and finding its distances took 70 ms of the frame the
  // dolphin dived in (measured 2026-12-05, production build).
  type WordCut = { field: ReturnType<typeof fieldFromDrawing>; box: DOMRect; size: number; radiusCss: number };
  let prepared: { word: HTMLElement; cut: WordCut } | null = null;
  const measureWord = (word: HTMLElement): WordCut | null => {
    const box = word.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const size = parseFloat(getComputedStyle(word).fontSize) || 36;
    const density = 2;
    const spread = 10;
    const margin = size * 0.35 + spread / density;
    const fw = Math.ceil((box.width + margin * 2) * density);
    const fh = Math.ceil((box.height + margin * 2) * density);
    const drawing = document.createElement("canvas");
    drawing.width = fw;
    drawing.height = fh;
    const context = drawing.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    // The word as it is set, held at no opacity: its text is still laid out.
    context.translate(-(box.left - margin) * density, -(box.top - margin) * density);
    context.scale(density, density);
    context.fillStyle = "#fff";
    const walker = document.createTreeWalker(word, NodeFilter.SHOW_TEXT);
    let drew = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (drawTextNode(context, node as Text)) drew = true;
    }
    if (!drew) return null;
    const pixels = context.getImageData(0, 0, fw, fh).data;
    const radiusCss = box.width / 2;
    const field = fieldFromDrawing({
      pixels,
      width: fw,
      height: fh,
      density,
      centreX: (box.width / 2 + margin) * density,
      centreY: (box.height / 2 + margin) * density,
      radiusCss,
      spread,
    });
    return { field, box, size, radiusCss };
  };
  const sameBox = (a: DOMRect, b: DOMRect) =>
    Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;
  const prepareWord = (word: HTMLElement) => {
    if (stopped || prepared?.word === word) return;
    const cut = measureWord(word);
    if (cut) prepared = { word, cut };
  };
  const cutWord = (word: HTMLElement, onInk: () => void) => {
    if (stopped) return false;
    const ready = prepared?.word === word && sameBox(prepared.cut.box, word.getBoundingClientRect()) ? prepared.cut : null;
    prepared = null;
    const cut = ready ?? measureWord(word);
    if (!cut) return false;
    const { box, size, radiusCss } = cut;
    // Scrolled away from it: the word is inked plainly, with no film nobody sees.
    if (box.bottom < 0 || box.top > window.innerHeight) return false;
    // A title's turn playing on the canvas just now: inked plainly too.
    if (!lease.take()) return false;
    placeOnPage();
    mark.setField(cut.field);
    mark.setScale({ dotCss: Math.min(4, Math.max(2.4, size * 0.06)), layerCss: Math.max(1, size * 0.04), wobbleUnits: 4 });
    // The canvas centred on the word, with room for the turn and the fall.
    // Moved by a transform, its corner left where it is: set by left and top,
    // a screen-sized canvas jumping onto the word counted as a layout shift
    // of the whole screen (CLS 1.0 on every visit; 2026-12-09).
    const pad = Math.max(28, box.height * 0.8);
    Object.assign(canvas.style, {
      transform: `translate(${box.left - pad}px, ${box.top - pad}px)`,
      width: `${box.width + pad * 2}px`,
      height: `${box.height + pad * 2}px`,
    });
    mark.resize();
    const overlay: MaterialOverlay = {
      draw: (now, prev, timeMs) => mark.draw(now, prev, timeMs, radiusCss),
      clear: () => lease.rest(),
      dispose: () => {},
    };
    stopFilm = playMaterialFilm({ overlays: [overlay], markAt: wordMarkAt, inkAt: WORD_INK_MS, onInk });
    return true;
  };

  return {
    done,
    prepareWord,
    cutWord,
    stop: () => {
      stopped = true;
      stopFilm?.();
      cancelAnimationFrame(frame);
      lease.release();
      page.removeAttribute("data-print-drawn");
      resolve();
    },
  };
}
