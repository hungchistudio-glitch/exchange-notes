import { facesFor, fontOf, graphemes, probe } from "@/components/landing/heroMaterial";
import { encodeDistances, signedDistances, strokeHalfWidth } from "@/components/launch/markField";
import { createMaterialMark, readMarkColours, type MarkField, type MaterialMark } from "@/components/launch/materialMark";

import { PRINT_BAND, printDuration, printHead, printInk } from "./loginPrintTimeline";

/* =========================================================
   The sign-in card, printed (Chi, 2026-12-05: 掃描列印; it replaced
   2026-12-02's 軌道點火)

   A head runs down the card. Behind it Yumi, the title and the Google key come up in the app
   opening's three materials, one band under another: dot halftone just
   behind the head, contour layers above that, liquid glass above those,
   then ink, the card as it always is (the numbers: loginPrintTimeline.ts).

   How:
   - The three are drawn into one signed-distance field (markField.ts), in
     their own places: Yumi from her drawing's own strokes, the title in
     its own font at each character's place as the page sets it, the key
     as the pill Google draws. Each keeps its own stroke for the glass.
   - A canvas over the card's content draws the bands (materialMark.ts's
     print); the content is clipped to the ink, so where the canvas stops
     drawing a row the page's own drawing of it is already there.
   - From the landing page, its night is wiped away by the same head
     (loginTransition.ts): the print is started at the moment the wipe
     reaches the card.
   - Once the ink has passed Yumi her orbit draws round her and her idle
     life starts; the key's light sweeps over it once it is inked; at the
     end she blinks.

   The first frame is drawn in the task that starts the print, so the
   clip and the canvas never show a frame apart. Everything is measured
   in the card's own pixels, so a card still settling into place (its
   rise, scaled a little) is printed where it will rest. A timer finishes the
   print if frames stop coming (a hidden tab), and one starts it if the
   landing page's eye never hands it over.

   Without WebGL there are no bands: the ink follows the head, and the
   card is still printed top to foot. Reduced motion: shown as it is.
   ========================================================= */

/** How far round the content the canvas and the field reach, for the layers' fall. */
const PAD = 18;
/** Texels a CSS pixel in the field. */
const DENSITY = 1.5;
/** Texels of distance the field keeps either side of an edge. */
const SPREAD = 8;
/** The size the materials are scaled to (see materialMark's field): a card's half width. */
const RADIUS_CSS = 150;
/** Room the clip leaves round the content for Yumi's orbit and the key's halo. */
const BLEED = 40;
/** Longest wait for the landing page's eye to hand the print over. */
const HANDOVER_WITHIN_MS = 3200;

/** Yumi's drawing (ExchangeNotesMark), in its 400-unit box: the parts printed in ink. */
const YUMI_BODY = ["M 300,70 Q 110,70 100,180", "M 100,180 Q 110,320 300,320"];
const YUMI_BODY_WIDTH = 60;
const YUMI_BRIDGE = "M 100,180 L 250,180";
const YUMI_BRIDGE_WIDTH = 50;
const YUMI_EYE = { x: 285, y: 180, r: 40, ring: 12 };
const YUMI_PUPIL = { x: 294, y: 172, r: 14 };
const YUMI_CATCHLIGHT = { x: 300, y: 166, r: 5 };

/** Closes and opens every lid on the card's Yumi (both of her looks). */
export function blinkYumi(scope: ParentNode) {
  const lids = scope.querySelectorAll<SVGElement>(".yumi-blink-upper, .yumi-blink-lower");
  lids.forEach((lid) => {
    const upper = lid.classList.contains("yumi-blink-upper");
    const open = upper ? "translateY(-82px)" : "translateY(12px)";
    lid.animate?.(
      [
        { transform: open, opacity: 0 },
        { transform: "translateY(-2px)", opacity: 1, offset: 0.45 },
        { transform: "translateY(-2px)", opacity: 1, offset: 0.6 },
        { transform: open, opacity: 0 },
      ],
      { duration: 240, easing: "ease-in-out" },
    );
  });
}

type Box = { left: number; top: number; width: number; height: number };

/** A part of the field: where it lies (CSS px from the field's corner) and its stroke, if it knows it. */
type Part = { box: Box; stroke?: number };

/**
 * The card's own pixels, from the screen's: its top left corner (inside
 * any border) and the scale it is drawn at, 1 at rest.
 */
type Frame = { left: number; top: number; scale: number };

function cardFrame(card: HTMLElement): Frame {
  const rect = card.getBoundingClientRect();
  const scale = rect.width / (card.offsetWidth || rect.width) || 1;
  return { left: rect.left + card.clientLeft * scale, top: rect.top + card.clientTop * scale, scale };
}

/** A box on screen in the card's pixels, less `offset` (the field's corner, in the card). */
const boxOf = (rect: DOMRect, frame: Frame, offset: { left: number; top: number }): Box => ({
  left: (rect.left - frame.left) / frame.scale - offset.left,
  top: (rect.top - frame.top) / frame.scale - offset.top,
  width: rect.width / frame.scale,
  height: rect.height / frame.scale,
});

/** The visible drawing of Yumi on the card: one of her two looks is display:none. */
function yumiDrawing(card: HTMLElement): SVGSVGElement | null {
  const drawings = card.querySelectorAll<SVGSVGElement>("[data-login-yumi] svg");
  for (const svg of drawings) if (svg.getBoundingClientRect().width > 0) return svg;
  return null;
}

/** Yumi's dark parts, her eye's white left open. */
function drawYumi(context: CanvasRenderingContext2D, box: Box) {
  const unit = box.width / 400;
  context.save();
  context.translate(box.left, box.top);
  context.scale(unit, unit);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = YUMI_BODY_WIDTH;
  for (const path of YUMI_BODY) context.stroke(new Path2D(path));
  context.lineWidth = YUMI_BRIDGE_WIDTH;
  context.stroke(new Path2D(YUMI_BRIDGE));
  const disc = (x: number, y: number, r: number) => {
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  };
  context.globalCompositeOperation = "destination-out";
  disc(YUMI_EYE.x, YUMI_EYE.y, YUMI_EYE.r);
  context.globalCompositeOperation = "source-over";
  context.lineWidth = YUMI_EYE.ring;
  context.beginPath();
  context.arc(YUMI_EYE.x, YUMI_EYE.y, YUMI_EYE.r, 0, Math.PI * 2);
  context.stroke();
  disc(YUMI_PUPIL.x, YUMI_PUPIL.y, YUMI_PUPIL.r);
  context.globalCompositeOperation = "destination-out";
  disc(YUMI_CATCHLIGHT.x, YUMI_CATCHLIGHT.y, YUMI_CATCHLIGHT.r);
  context.restore();
}

/**
 * The title as the page sets it, each character at its own place, on the
 * baseline a stand-in in the same heading finds. False if its font is not
 * loaded yet or it is not one run of text.
 */
function drawText(context: CanvasRenderingContext2D, element: HTMLElement, frame: Frame, offset: { left: number; top: number }): Box | null {
  const node = element.firstChild;
  const text = element.textContent ?? "";
  if (!text.trim() || element.childNodes.length !== 1 || !(node instanceof Text)) return null;
  if (typeof document.createRange !== "function") return null;
  const style = getComputedStyle(element);
  if (facesFor(style, text).some((face) => face.status !== "loaded")) return null;
  const stand = probe(element, text, element.lang || document.documentElement.lang);
  const ascent = stand.ascent() / frame.scale;
  stand.remove();
  const whole = document.createRange();
  whole.selectNodeContents(element);
  const rect = whole.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const range = document.createRange();
  context.save();
  context.font = fontOf(style);
  context.textBaseline = "alphabetic";
  context.textAlign = "left";
  let index = 0;
  for (const glyph of graphemes(text)) {
    range.setStart(node, index);
    range.setEnd(node, index + glyph.length);
    const at = boxOf(range.getBoundingClientRect(), frame, offset);
    index += glyph.length;
    if (!glyph.trim()) continue;
    context.fillText(glyph, at.left, at.top + ascent);
  }
  context.restore();
  return boxOf(rect, frame, offset);
}

/** The key's face as Google draws it, a pill. */
function pill(context: CanvasRenderingContext2D, box: Box) {
  const r = box.height / 2;
  context.beginPath();
  context.moveTo(box.left + r, box.top);
  context.lineTo(box.left + box.width - r, box.top);
  context.arc(box.left + box.width - r, box.top + r, r, -Math.PI / 2, Math.PI / 2);
  context.lineTo(box.left + r, box.top + box.height);
  context.arc(box.left + r, box.top + r, r, Math.PI / 2, (Math.PI * 3) / 2);
  context.closePath();
  context.fill();
}

/** Where the key's face is: Google's iframe once it is drawn, the fallback's button, or the placeholder before either. */
function keyFace(card: HTMLElement): HTMLElement | null {
  const key = card.querySelector<HTMLElement>("[data-print-key]");
  if (!key) return null;
  const face = key.querySelector<HTMLElement>("iframe")
    ?? key.querySelector<HTMLElement>("button")
    ?? key.querySelector<HTMLElement>("[class*='placeholder']");
  return face && face.getBoundingClientRect().width > 0 ? face : null;
}

/** Texels round a part where its distances are worked out; past SPREAD they are all "far" anyway. */
const MARGIN = SPREAD + 2;

type Region = { x0: number; y0: number; x1: number; y1: number; parts: Part[] };

/** A part's texels, grown by `grow` texels and held to the field. */
function texels(box: Box, grow: number, width: number, height: number) {
  return {
    x0: Math.max(0, Math.floor(box.left * DENSITY) - grow),
    y0: Math.max(0, Math.floor(box.top * DENSITY) - grow),
    x1: Math.min(width, Math.ceil((box.left + box.width) * DENSITY) + grow),
    y1: Math.min(height, Math.ceil((box.top + box.height) * DENSITY) + grow),
  };
}

/** The parts' regions, those that touch made one. */
function regionsOf(parts: Part[], width: number, height: number): Region[] {
  let regions: Region[] = parts.map((part) => ({ ...texels(part.box, MARGIN, width, height), parts: [part] }));
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < regions.length; i += 1) {
      for (let j = i + 1; j < regions.length; j += 1) {
        const a = regions[i];
        const b = regions[j];
        if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) {
          regions[i] = {
            x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0),
            x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1),
            parts: [...a.parts, ...b.parts],
          };
          regions = regions.filter((_, k) => k !== j);
          merged = true;
          break outer;
        }
      }
    }
  }
  return regions.filter((region) => region.x1 > region.x0 && region.y1 > region.y0);
}

/**
 * The field: everything printed, as distances, and each texel's stroke,
 * that of the part whose box (grown by PAD) it is in. The distances are
 * worked out only round each part: everything further than SPREAD from
 * an edge reads "far" whatever it is, so the rest of the card costs
 * nothing (a whole card took 50–70 ms on a computer). `read` gives a
 * rectangle of the drawing's RGBA pixels. Exported for its test.
 */
export function printField(
  read: (x: number, y: number, w: number, h: number) => ArrayLike<number>,
  width: number,
  height: number,
  parts: Part[],
): MarkField {
  const data = new Uint8Array(width * height).fill(255);
  const known: number[] = [];
  const strokeOf = new Map<Part, number>();
  for (const region of regionsOf(parts, width, height)) {
    const w = region.x1 - region.x0;
    const h = region.y1 - region.y0;
    const distances = signedDistances(read(region.x0, region.y0, w, h), w, h, 4, 3);
    const encoded = encodeDistances(distances, SPREAD);
    for (let y = 0; y < h; y += 1) data.set(encoded.subarray(y * w, (y + 1) * w), (region.y0 + y) * width + region.x0);
    for (const part of region.parts) {
      let stroke = part.stroke;
      if (stroke === undefined) {
        const own = texels(part.box, 0, width, height);
        const inside = new Float32Array(Math.max(0, (own.x1 - own.x0) * (own.y1 - own.y0)));
        let i = 0;
        for (let y = own.y0; y < own.y1; y += 1) {
          for (let x = own.x0; x < own.x1; x += 1) inside[i++] = distances[(y - region.y0) * w + (x - region.x0)];
        }
        stroke = strokeHalfWidth(inside);
      }
      strokeOf.set(part, Math.min(255, Math.max(1, Math.round(stroke))));
      known.push(stroke);
    }
  }
  known.sort((a, b) => a - b);
  const whole = known.length ? known[Math.floor(known.length / 2)] : 1;
  const strokes = new Uint8Array(width * height).fill(Math.min(255, Math.max(1, Math.round(whole))));
  for (const part of parts) {
    const stroke = strokeOf.get(part);
    if (stroke === undefined) continue;
    const grown = texels(part.box, Math.round(PAD * DENSITY), width, height);
    for (let y = grown.y0; y < grown.y1; y += 1) strokes.fill(stroke, y * width + grown.x0, y * width + Math.max(grown.x0, grown.x1));
  }
  return {
    data,
    width,
    height,
    spread: SPREAD,
    density: DENSITY,
    centreX: width / 2,
    centreY: height / 2,
    stroke: whole,
    radiusCss: RADIUS_CSS,
    strokes,
  };
}

export type LoginPrint = {
  /**
   * Starts the print, its head at the card's top at `at` (a
   * performance.now() time, now by default; later, and it waits).
   * `fromEye`: the landing page's wipe is the head, so the card draws none.
   */
  start(at?: number, fromEye?: boolean): void;
  /** Stops it and puts the card back as it was before, waiting. */
  cancel(): void;
};

/** Prints a card marked `data-print="wait"`, once `start` is called. */
export function playLoginPrint(card: HTMLElement): LoginPrint {
  const content = card.querySelector<HTMLElement>("[data-print-content]");
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
  /* A first load slower than the fail-safe: the content is already being
     read, and is not taken away to be printed. */
  const shown = !!content && getComputedStyle(content).clipPath === "none";
  if (reduced || shown || !content || typeof requestAnimationFrame !== "function") {
    card.setAttribute("data-print", "done");
    return { start: () => {}, cancel: () => {} };
  }

  /* The canvas over the content, and the field it draws, made now: from
     the landing page this is while its eye is still scanning. */
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;display:block;pointer-events:none;z-index:2;";
  const box = {
    left: content.offsetLeft - PAD,
    top: content.offsetTop - PAD,
    width: content.offsetWidth + PAD * 2,
    height: content.offsetHeight + PAD * 2,
  };
  Object.assign(canvas.style, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  });
  card.appendChild(canvas);

  let mark: MaterialMark | null = null;
  const colours = readMarkColours(card);
  if (colours && typeof Path2D === "function") {
    mark = createMaterialMark(canvas, colours, "field", { dotCss: 2.6, layerCss: 1.3, wobbleUnits: 4 });
  }

  /* What the bands have to print, drawn as the page sets it now. */
  const capture = (): boolean => {
    if (!mark) return false;
    const width = Math.round(box.width * DENSITY);
    const height = Math.round(box.height * DENSITY);
    const drawing = document.createElement("canvas");
    drawing.width = width;
    drawing.height = height;
    const context = drawing.getContext("2d", { willReadFrequently: true });
    if (!context) return false;
    const frame = cardFrame(card);
    context.scale(DENSITY, DENSITY);
    context.fillStyle = "#fff";
    context.strokeStyle = "#fff";
    const parts: Part[] = [];

    const yumi = yumiDrawing(card);
    if (yumi) {
      const at = boxOf(yumi.getBoundingClientRect(), frame, box);
      drawYumi(context, at);
      parts.push({ box: at, stroke: (YUMI_BODY_WIDTH / 2) * (at.width / 400) * DENSITY });
    }
    const title = card.querySelector<HTMLElement>("[data-print-title]");
    const titleBox = title ? drawText(context, title, frame, box) : null;
    if (titleBox) parts.push({ box: titleBox });
    const face = keyFace(card);
    if (face) {
      const at = boxOf(face.getBoundingClientRect(), frame, box);
      pill(context, at);
      parts.push({ box: at, stroke: (at.height / 2) * DENSITY });
    }
    if (!parts.length) return false;
    mark.setField(printField((x, y, w, h) => context.getImageData(x, y, w, h).data, width, height, parts));
    return true;
  };
  const printing = capture();
  const band = printing ? PRINT_BAND : 0;
  if (!printing) {
    mark?.dispose();
    mark = null;
    canvas.remove();
  }

  /* The head, a line of light the width of the card. From the landing
     page the wipe's own line is the head, and this one stays hidden. */
  const headLine = document.createElement("i");
  headLine.setAttribute("aria-hidden", "true");
  headLine.setAttribute("data-print-head", "");
  card.appendChild(headLine);

  const yumiStage = card.querySelector<HTMLElement>("[data-login-yumi]");
  const keyHolder = card.querySelector<HTMLElement>("[data-print-key]");
  /* Where each part's foot is, down the card, for the moments it is inked. */
  const resting = cardFrame(card);
  const footOf = (element: HTMLElement | null) => {
    if (!element) return 0;
    const at = boxOf(element.getBoundingClientRect(), resting, { left: 0, top: 0 });
    return at.top + at.height;
  };
  const yumiFoot = footOf(yumiStage);
  const keyFoot = footOf(keyHolder);
  const height = card.offsetHeight;
  const contentTop = content.offsetTop;
  const contentHeight = content.offsetHeight;

  let frame = 0;
  let timer = 0;
  let handover = 0;
  let started = false;
  let finished = false;
  let yumiInked = false;
  let keyInked = false;
  let from = 0;

  const release = () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    window.clearTimeout(handover);
    frame = 0;
    mark?.dispose();
    mark = null;
    canvas.remove();
    headLine.remove();
    content.style.clipPath = "";
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    release();
    card.setAttribute("data-print-yumi", "");
    keyHolder?.setAttribute("data-inked", "");
    card.setAttribute("data-print", "done");
    blinkYumi(card);
  };

  /* The content to the ink, the canvas between it and the head. */
  const draw = (now: number) => {
    const t = now - from;
    const head = t < 0 ? -1 : printHead(t);
    const ink = printInk(head, band);
    if (head >= 0 && ink >= height) {
      finish();
      return;
    }
    content.style.clipPath = `inset(${-BLEED}px ${-BLEED}px ${Math.max(0, contentHeight - (ink - contentTop))}px ${-BLEED}px)`;
    /* Held at the card's foot once past it: it is hidden there, and a line
       still moving below the card made the page taller while the last
       bands printed, a scrollbar and a page that could scroll. */
    headLine.style.transform = `translateY(${Math.min(height, Math.max(0, head))}px)`;
    headLine.style.opacity = head >= 0 && head <= height ? "1" : "0";
    if (head >= 0) mark?.print(head - box.top, band, Math.max(0, t), RADIUS_CSS);
    else mark?.clear();
    if (!yumiInked && ink >= yumiFoot) {
      yumiInked = true;
      card.setAttribute("data-print-yumi", "");
    }
    if (!keyInked && keyHolder && ink >= keyFoot) {
      keyInked = true;
      keyHolder.setAttribute("data-inked", "");
    }
    frame = requestAnimationFrame(draw);
  };

  const start = (at = performance.now(), fromEye = false) => {
    if (started || finished) return;
    started = true;
    if (fromEye) card.setAttribute("data-print-from", "eye");
    window.clearTimeout(handover);
    from = at;
    card.setAttribute("data-print", "play");
    timer = window.setTimeout(finish, Math.max(0, at - performance.now()) + printDuration(height, band) + 400);
    draw(performance.now());
  };

  /* The landing page's eye never handed it over: print it anyway. */
  handover = window.setTimeout(() => start(), HANDOVER_WITHIN_MS);

  return {
    start,
    cancel: () => {
      if (finished) return;
      release();
      card.removeAttribute("data-print-yumi");
      card.removeAttribute("data-print-from");
      keyHolder?.removeAttribute("data-inked");
      card.setAttribute("data-print", "wait");
    },
  };
}
