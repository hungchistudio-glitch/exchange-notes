import {
  CITY_LIGHTS,
  lightOnStrip,
  longitudeOnStrip,
  moonAt,
  readerPlaceNow,
  stripLight,
  sunAt,
  tideAt,
  type Place,
  type Strip,
} from "../heroEarth";
import { titleRipples } from "../heroRipple";
import { sightings } from "./sightings";
import { glyphsOf, type Glyph } from "./textMask";

/* =========================================================
   The title's own light (Chi, 2026-12-06: 藍眼淚的字, 字是島，潮水是真的,
   此刻的太陽; 每一個功能都要提出一個新的更新方式及細節，以及增加一個
   細節小顏色)

   A canvas over the title, drawn into its letters, never over the page
   round them (but for the waterline and a glow's edge):

   - 藍眼淚: the letters' ink is full of the sea's own light, like the blue
     tears off Matsu. Dark until it is stirred: where a fish of the school
     passes behind a letter (sightings.ts), a finger moves over it, a
     ripple of the title runs through it (heroRipple.ts) or a sonar step
     or a tap sends a ring across the page, the ink there lights.
     New: the light runs on along the stroke from where it was stirred, a
     little way, as a wake does (`spread`). Colour: the brightest grain
     has a white core, and a grain going out goes from cyan to indigo.
   - 潮水是真的: each line of the title stands in the sea to the height
     the moon's tide has it now (heroEarth.ts tideAt): the waterline runs
     across the line, the ink under it the sea's teal. Arriving, the
     water comes in to that height.
     New: where the waterline meets a stroke it climbs it a little, as
     water does a glass (`meniscus`), and the range follows the moon's
     phase: spring tides at new and full moon, neap at the quarters.
     Colour: the waterline is sea glass.
   - 此刻的太陽: the screen is a strip of the Earth through the reader's
     place (heroEarth.ts stripLight). Where the sun is up, the edge of
     each stroke facing it is lit; where it is down, the ink is deepened
     to night and city lights come on in it. The line between crosses the
     title round sunrise and sunset.
     New: the lights are thickest where the app's cities are (Taipei,
     Tokyo, Seoul, Madrid, Paris, Rome, London) on the strip, and the one
     under the reader's own place is ice blue. Colour: rose gold on the
     strokes the dawn or the dusk is crossing.
   The shadow the sun throws from the letters, and the islands' contour
   lines round them, are in the light under the sea (causticLight.ts).

   Every letter a ripple moves is drawn where the ripple has it; the
   phrase word is not drawn while its materials are (heroMaterial.ts).
   Started by heroLife.ts once the first screen has arrived; asleep with
   it. The sky is read again every second.
   ========================================================= */

/** How far past the title the canvas reaches, px. */
const PAD = 28;
/** Grains of light this far apart in a stroke, px. */
const STEP = 2;
/** The grains' light falls to this much in a 60th of a second. */
const FADE = 0.955;
/** A grain this bright lights its neighbours along the stroke, to this much of itself. */
const SPREAD_FROM = 0.45;
const SPREAD = 0.86;
/** How far a fish, the finger, stirs the ink, px. */
const FISH_REACH = 20;
const FINGER_REACH = 26;
/** Rings across the page (a tap, a sonar step): how fast, px/s, and how long, ms. */
const RING_SPEED = 520;
const RING_MS = 1400;
const RIPPLE_SPEED = 420;
/** How long the water takes to come in, ms. */
const TIDE_IN_MS = 2400;

const ice = [233, 253, 255];
const cyan = [92, 225, 255];
const indigo = [74, 86, 255];

/** A grain's colour at brightness `e` (0..1): indigo going out, cyan, a white core at the brightest. */
export function grainColour(e: number): [number, number, number] {
  const mix = (a: number[], b: number[], u: number) => a.map((v, i) => Math.round(v + (b[i] - v) * u)) as [number, number, number];
  return e < 0.5 ? mix(indigo, cyan, e / 0.5) : mix(cyan, ice, (e - 0.5) / 0.5);
}

/**
 * One step of the light along the strokes: every grain fades, and a
 * bright one lights its neighbours (`nb`, 4 per grain, −1 for none).
 * `fade` is this step's share kept. Writes into `next`, returns it.
 */
export function spread(e: Float32Array, next: Float32Array, nb: Int32Array, fade: number): Float32Array {
  for (let i = 0; i < e.length; i += 1) next[i] = e[i] * fade;
  for (let i = 0; i < e.length; i += 1) {
    const v = e[i];
    if (v < SPREAD_FROM) continue;
    const pass = v * SPREAD * fade;
    for (let k = 0; k < 4; k += 1) {
      const j = nb[i * 4 + k];
      if (j >= 0 && next[j] < pass) next[j] = pass;
    }
  }
  return next;
}

/** How high the sea stands on a line, as a share of its letters' cap height, for a tide `level` 0..1. */
export function waterFraction(level: number): number {
  return 0.08 + 0.42 * Math.max(0, Math.min(1, level));
}

/** How far the water climbs a stroke at `x`, px, from the edges the waterline crosses. */
export function meniscus(x: number, edges: ReadonlyArray<number>): number {
  let lift = 0;
  for (const edge of edges) lift += 1.8 * Math.exp(-(((x - edge) / 2.6) ** 2));
  return Math.min(2.4, lift);
}

/** How much of a city's light there is at longitude `lon`: some anywhere, most at the app's cities. */
export function cityWeight(lon: number, cities: ReadonlyArray<Place> = CITY_LIGHTS): number {
  let w = 0.16;
  for (const city of cities) {
    const d = Math.abs(((lon - city.lon + 540) % 360) - 180);
    w += 0.9 * Math.exp(-((d / 5) ** 2));
  }
  return Math.min(1, w);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How much a fish swimming at `speed` px/s stirs the ink, 0..1: one milling round the Earth hardly at all, one darting by a lot. */
export const fishStir = (speed: number) => smooth(90, 420, speed);

/** How much of a grain at brightness `e` shows: a dim one none, so the ink is dark until it is stirred, not speckled. */
export const grainAlpha = (e: number) => smooth(0.08, 0.5, e);

/** How dark (0..1) it is where the sun is `light` (the sine of its altitude). */
export const nightOf = (light: number) => 1 - smooth(-0.1, 0.06, light);
/** How much the dawn or the dusk is crossing there. */
export const duskOf = (light: number) => 1 - smooth(0, 0.16, Math.abs(light + 0.02));

/**
 * An element a ripple or a slide moves, where it stands in the title's
 * own layout (its transforms taken away): `chain` is it and its parents
 * up to the title, whose transforms carry it; `slide` how far they have
 * it moved now.
 */
type Group = { el: Element; chain: Element[]; cx: number; cy: number; half: number; line: number; sx: number; slide: { x: number; y: number } };
type Line = { baseline: number; cap: number; left: number; right: number };
type Ring = { x: number; y: number; born: number; strength: number };
type Pose = { dx: number; dy: number; cos: number; sin: number; hidden: boolean };

export type TitleLight = { dispose(): void };

function canvas2d(doc: Document) {
  const canvas = doc.createElement("canvas");
  const context = canvas.getContext("2d");
  return context ? { canvas, context } : null;
}

/** The title's light over `title`, drawn while `awake()`; null where a canvas cannot be had. */
export function startTitleLight(title: HTMLElement, awake: () => boolean): TitleLight | null {
  const doc = title.ownerDocument;
  const view = doc.defaultView;
  const main = canvas2d(doc);
  const ink = canvas2d(doc);
  const shapes = canvas2d(doc);
  const scratch = canvas2d(doc);
  if (!view || !main || !ink || !shapes || !scratch) return null;
  const canvas = main.canvas;
  const g = main.context;
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-title-light", "");
  canvas.style.cssText = `position:absolute;left:${-PAD}px;top:${-PAD}px;pointer-events:none;z-index:1;opacity:0;transition:opacity 1200ms ease;`;
  title.appendChild(canvas);

  const ratio = Math.min(view.devicePixelRatio || 1, 2);
  const place = readerPlaceNow();
  const started = performance.now();
  let width = 1;
  let height = 1;
  let glyphs: Glyph[] = [];
  let glyphGroup: number[] = [];
  let groups: Group[] = [];
  let lines: Line[] = [];
  let rest: Uint8ClampedArray = new Uint8ClampedArray(0);
  // The grains of light in the strokes.
  let gx: Float32Array = new Float32Array(0);
  let gy: Float32Array = new Float32Array(0);
  let gg = new Uint16Array(0);
  // Each grain's own nature, 0..1: the most sensitive answer a ring, the
  // brightest of them glow.
  let gk: Float32Array = new Float32Array(0);
  let energy: Float32Array = new Float32Array(0);
  let spare: Float32Array = new Float32Array(0);
  let near = new Int32Array(0);
  // The grid the grains are found by, cells of CELL px.
  const CELL = 8;
  let cols = 1;
  let cells: number[][] = [];
  // The city lights, at night.
  let lights: Array<{ x: number; y: number; size: number; group: number; phase: number; rate: number; home: boolean; weight: number }> = [];
  // The sky, read every second.
  let strip: Strip = stripLight(new Date(), place);
  let sun = sunAt(new Date(), place);
  let moon = moonAt(new Date(), place);
  let tide = tideAt(new Date(), place.lon);
  let skyAt = 0;
  let inkDirty = true;
  let drawnPose: Pose[] = [];
  // What follows the word slides when it changes (heroLife.ts setWord), until then.
  let slideUntil = 0;
  const rings: Ring[] = [];
  const finger = { x: 0, y: 0, at: -1e9 };
  let frame = 0;
  let timer = 0;
  let last = performance.now();
  let stopped = false;

  const word = title.querySelector<HTMLElement>("[data-title-word]");

  /** The element and its parents up to the title. */
  const chainOf = (el: Element) => {
    const chain: Element[] = [];
    for (let at: Element | null = el; at && at !== title; at = at.parentElement) chain.push(at);
    return chain;
  };

  /** How far the transforms on `chain` move it now (a slide's, mid-way included). */
  const slideOf = (chain: Element[]) => {
    const slide = { x: 0, y: 0 };
    if (typeof DOMMatrixReadOnly !== "function") return slide;
    for (const el of chain) {
      const transform = view.getComputedStyle(el).transform;
      if (!transform || transform === "none") continue;
      const m = new DOMMatrixReadOnly(transform);
      slide.x += m.m41;
      slide.y += m.m42;
    }
    return slide;
  };

  // Every letter is measured where the title's layout has it, without the
  // ripple's push or the slide that moves it now (both are added as it is
  // drawn): measured mid-slide, a letter's light was left where the slide
  // had it then (2026-12-06, a second comma by the real one).
  const measure = () => {
    const box = title.getBoundingClientRect();
    const old = { gx, gy, energy, cols, cells };
    const pushed = titleRipples(title)?.offsets;
    const moved = new Map<Element, { chain: Element[]; slide: { x: number; y: number }; x: number; y: number }>();
    const movedOf = (el: Element) => {
      let entry = moved.get(el);
      if (!entry) {
        const chain = chainOf(el);
        const slide = slideOf(chain);
        const push = pushed?.get(el);
        entry = { chain, slide, x: slide.x + (push?.dx ?? 0), y: slide.y + (push?.dy ?? 0) };
        moved.set(el, entry);
      }
      return entry;
    };
    glyphs = glyphsOf([title], 0).map((glyph) => {
      const off = movedOf(glyph.el);
      return { ...glyph, left: glyph.left - box.left + PAD - off.x, top: glyph.top - box.top + PAD - off.y };
    });
    width = Math.max(1, Math.ceil(box.width + PAD * 2));
    height = Math.max(1, Math.ceil(box.height + PAD * 2));
    for (const c of [main, ink, shapes, scratch]) {
      c.canvas.width = Math.round(width * ratio);
      c.canvas.height = Math.round(height * ratio);
    }
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    // Lines, by where their letters stand.
    lines = [];
    const lineOf: number[] = [];
    for (const glyph of glyphs) {
      const baseline = glyph.top + glyph.height / 2 + glyph.size * 0.39;
      let i = lines.findIndex((line) => Math.abs(line.baseline - baseline) < glyph.size * 0.4);
      if (i < 0) {
        lines.push({ baseline, cap: glyph.size * 0.72, left: glyph.left, right: glyph.left + glyph.width });
        i = lines.length - 1;
      } else {
        lines[i].left = Math.min(lines[i].left, glyph.left);
        lines[i].right = Math.max(lines[i].right, glyph.left + glyph.width);
      }
      lineOf.push(i);
    }
    // The elements a ripple moves, where they rest.
    groups = [];
    glyphGroup = glyphs.map((glyph, i) => {
      let k = groups.findIndex((group) => group.el === glyph.el);
      if (k < 0) {
        const r = glyph.el.getBoundingClientRect();
        const scale = parseFloat((glyph.el as HTMLElement).style?.scale ?? "") || 1;
        const off = movedOf(glyph.el);
        groups.push({
          el: glyph.el,
          chain: off.chain,
          cx: r.left - box.left + r.width / 2 + PAD - off.x,
          cy: r.top - box.top + r.height / 2 + PAD - off.y,
          half: r.width / 2,
          line: lineOf[i],
          sx: scale,
          slide: off.slide,
        });
        k = groups.length - 1;
      }
      return k;
    });

    // The letters at rest, to find the grains in.
    const c = shapes.context;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, shapes.canvas.width, shapes.canvas.height);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawGlyphs(c, null, "#fff");
    const pixels = c.getImageData(0, 0, shapes.canvas.width, shapes.canvas.height).data;
    rest = new Uint8ClampedArray(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) rest[y * width + x] = pixels[(Math.floor(y * ratio) * shapes.canvas.width + Math.floor(x * ratio)) * 4 + 3];
    }
    const xs: number[] = [];
    const ys: number[] = [];
    const gs: number[] = [];
    const ks: number[] = [];
    for (let y = 1; y < height - 1; y += STEP) {
      for (let x = (y / STEP) % 2 ? 1 : 0; x < width; x += STEP) {
        if (rest[y * width + x] < 150) continue;
        // Not on a lattice: each a little off its place.
        xs.push(x + (pseudo(x, y) - 0.5) * 1.4);
        ys.push(y + (pseudo(y + 1, x) - 0.5) * 1.4);
        gs.push(groupAt(x, y));
        ks.push(pseudo(x * 3 + 1, y * 7 + 2));
      }
    }
    const n = xs.length;
    gx = Float32Array.from(xs);
    gy = Float32Array.from(ys);
    gg = Uint16Array.from(gs);
    gk = Float32Array.from(ks);
    energy = new Float32Array(n);
    spare = new Float32Array(n);
    cols = Math.ceil(width / CELL);
    cells = Array.from({ length: cols * Math.ceil(height / CELL) }, () => []);
    for (let i = 0; i < n; i += 1) cells[Math.floor(gy[i] / CELL) * cols + Math.floor(gx[i] / CELL)].push(i);
    // Each grain's nearest few, along the stroke.
    near = new Int32Array(n * 4).fill(-1);
    for (let i = 0; i < n; i += 1) {
      const found: Array<[number, number]> = [];
      for (const j of around(gx[i], gy[i], STEP * 1.6)) {
        if (j === i) continue;
        found.push([Math.hypot(gx[j] - gx[i], gy[j] - gy[i]), j]);
      }
      found.sort((a, b) => a[0] - b[0]);
      for (let k = 0; k < Math.min(4, found.length); k += 1) near[i * 4 + k] = found[k][1];
    }
    // Light still going carries over to the grain nearest where it was.
    if (old.energy.length) {
      for (let i = 0; i < old.energy.length; i += 1) {
        if (old.energy[i] < 0.04) continue;
        let best = -1;
        let bestD = 2.5;
        for (const j of around(old.gx[i], old.gy[i], 2.5)) {
          const d = Math.hypot(gx[j] - old.gx[i], gy[j] - old.gy[i]);
          if (d < bestD) {
            bestD = d;
            best = j;
          }
        }
        if (best >= 0) energy[best] = Math.max(energy[best], old.energy[i]);
      }
    }

    // City lights, thickest at the app's cities on the strip.
    lights = [];
    const screen = view.innerWidth || 1;
    let home = -1;
    let homeD = Infinity;
    for (let row = 2; row < height - 2; row += 3) {
      for (let col = 1; col < width - 1; col += 3) {
        // Off the grid they are looked for on, as a town's lights are.
        const x = Math.round(col + (pseudo(col + 5, row) - 0.5) * 2.6);
        const y = Math.round(row + (pseudo(row + 9, col) - 0.5) * 2.6);
        if (x < 1 || y < 1 || x >= width - 1 || y >= height - 1 || rest[y * width + x] < 170) continue;
        const across = (box.left + x - PAD) / screen;
        const weight = cityWeight(longitudeOnStrip(place, across));
        // Few in the country, most where a city is.
        if (pseudo(col, row) > weight * weight * 0.5) continue;
        lights.push({
          x,
          y,
          size: 1 + pseudo(x + 11, y) * 0.9,
          group: groupAt(x, y),
          phase: pseudo(y, x) * 7,
          rate: 0.6 + pseudo(x + 3, y) * 1.6,
          home: false,
          weight,
        });
        const d = Math.abs(across - 0.5) * screen + Math.abs(y - height / 2) * 0.2;
        if (d < homeD) {
          homeD = d;
          home = lights.length - 1;
        }
      }
    }
    if (home >= 0) lights[home].home = true;
    inkDirty = true;
  };

  /** A repeatable 0..1 for a place. */
  function pseudo(x: number, y: number) {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  function groupAt(x: number, y: number) {
    let best = 0;
    let bestD = Infinity;
    glyphs.forEach((glyph, i) => {
      const dx = Math.max(glyph.left - x, 0, x - (glyph.left + glyph.width));
      const dy = Math.max(glyph.top - y, 0, y - (glyph.top + glyph.height));
      const d = dx + dy;
      if (d < bestD) {
        bestD = d;
        best = glyphGroup[i] ?? 0;
      }
    });
    return best;
  }

  function* around(x: number, y: number, reach: number) {
    const rows = Math.ceil(height / CELL);
    const x0 = Math.max(0, Math.floor((x - reach) / CELL));
    const x1 = Math.min(cols - 1, Math.floor((x + reach) / CELL));
    const y0 = Math.max(0, Math.floor((y - reach) / CELL));
    const y1 = Math.min(rows - 1, Math.floor((y + reach) / CELL));
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) yield* cells[cy * cols + cx];
  }

  /** Where each element is now: a ripple's push, and a slide after a change of word (read while one runs). */
  const poses = (now: number): Pose[] => {
    const moved = titleRipples(title)?.offsets;
    const sliding = now < slideUntil;
    return groups.map((group): Pose => {
      if (sliding) group.slide = slideOf(group.chain);
      const push = moved?.get(group.el);
      const turn = ((push?.turn ?? 0) * Math.PI) / 180;
      return {
        dx: (push?.dx ?? 0) + group.slide.x,
        dy: (push?.dy ?? 0) + group.slide.y,
        cos: Math.cos(turn),
        sin: Math.sin(turn),
        hidden: group.el === word && word?.style.opacity === "0",
      };
    });
  };

  const samePose = (a: Pose[], b: Pose[]) =>
    a.length === b.length &&
    a.every((p, i) => Math.abs(p.dx - b[i].dx) < 0.05 && Math.abs(p.dy - b[i].dy) < 0.05 && Math.abs(p.sin - b[i].sin) < 5e-4 && p.hidden === b[i].hidden);

  const place2 = (x: number, y: number, group: Group, pose: Pose) => {
    const ox = x - group.cx;
    const oy = y - group.cy;
    return [group.cx + pose.dx + ox * pose.cos - oy * pose.sin, group.cy + pose.dy + ox * pose.sin + oy * pose.cos];
  };

  function drawGlyphs(c: CanvasRenderingContext2D, pose: Pose[] | null, fill: string, nudge = { x: 0, y: 0 }) {
    c.fillStyle = fill;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    glyphs.forEach((glyph, i) => {
      const group = groups[glyphGroup[i]];
      const p = pose?.[glyphGroup[i]];
      if (p?.hidden) return;
      c.font = glyph.font;
      const baseline = glyph.top + glyph.height / 2 + glyph.size * 0.39;
      c.save();
      if (p && (p.dx || p.dy || p.sin)) {
        c.translate(group.cx + p.dx, group.cy + p.dy);
        c.rotate(Math.atan2(p.sin, p.cos));
        c.translate(-group.cx, -group.cy);
      }
      c.translate(glyph.left + nudge.x, baseline + nudge.y);
      if (group.sx !== 1) c.scale(group.sx, 1);
      c.fillText(glyph.text, 0, 0);
      c.restore();
    });
  }

  const across = (x: number, box: DOMRect) => (box.left + x - PAD) / (view.innerWidth || 1);

  const waterFrac = (now: number) => {
    const coming = smooth(0, 1, (now - started) / TIDE_IN_MS);
    return waterFraction(tide.level) * coming;
  };

  /** The ink: night deepened, the sea's teal under the waterline, the sun's edge. Drawn again only as it changes. */
  const drawInk = (pose: Pose[], box: DOMRect, now: number) => {
    const w = ink.canvas.width;
    const h = ink.canvas.height;
    const k = ink.context;
    const s = scratch.context;
    const m = shapes.context;
    for (const c of [k, s, m]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, w, h);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    drawGlyphs(m, pose, "#fff");
    const along = (c: CanvasRenderingContext2D, fn: (light: number) => [number, number, number, number]) => {
      const grad = c.createLinearGradient(0, 0, width, 0);
      for (let i = 0; i <= 16; i += 1) {
        const [r, gr, b, a] = fn(lightOnStrip(strip, across((width * i) / 16, box)));
        grad.addColorStop(i / 16, `rgba(${r},${gr},${b},${a.toFixed(3)})`);
      }
      return grad;
    };
    const paint = (fill: CanvasGradient | string, clip?: (c: CanvasRenderingContext2D) => void) => {
      s.setTransform(1, 0, 0, 1, 0, 0);
      s.globalCompositeOperation = "source-over";
      s.clearRect(0, 0, w, h);
      s.drawImage(shapes.canvas, 0, 0);
      s.setTransform(ratio, 0, 0, ratio, 0, 0);
      s.globalCompositeOperation = "source-in";
      s.fillStyle = fill;
      s.fillRect(0, 0, width, height);
      if (clip) {
        s.globalCompositeOperation = "destination-in";
        clip(s);
      }
      k.setTransform(1, 0, 0, 1, 0, 0);
      k.drawImage(scratch.canvas, 0, 0);
      k.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    // Night: the ink deepened.
    paint(along(s, (light) => [10, 20, 58, nightOf(light) * 0.55]));
    // Under the waterline, the sea's teal.
    const frac = waterFrac(now);
    if (frac > 0.01) {
      paint("rgba(16, 112, 128, 0.66)", (c) => {
        c.fillStyle = "#000";
        for (const line of lines) {
          const y = line.baseline - line.cap * frac;
          c.fillRect(0, y, width, line.baseline + line.cap * 0.5 - y);
        }
      });
    }
    // The edge facing the sun (or, at night, a moon that is up): the
    // letters less themselves moved away from it.
    const body = sun.altitude > -2 ? sun : moon.altitude > 3 ? moon : null;
    if (body) {
      const a = (body.azimuth * Math.PI) / 180;
      const toward = { x: Math.sin(a), y: -Math.cos(a) };
      const s2 = scratch.context;
      s2.setTransform(1, 0, 0, 1, 0, 0);
      s2.globalCompositeOperation = "source-over";
      s2.clearRect(0, 0, w, h);
      s2.drawImage(shapes.canvas, 0, 0);
      s2.globalCompositeOperation = "destination-out";
      s2.drawImage(shapes.canvas, -toward.x * 1.3 * ratio, -toward.y * 1.3 * ratio);
      s2.setTransform(ratio, 0, 0, ratio, 0, 0);
      s2.globalCompositeOperation = "source-in";
      s2.fillStyle =
        body === sun
          ? along(s2, (light) => {
              const dusk = duskOf(light);
              const day = smooth(-0.02, 0.2, light);
              // Gold in the day; rose gold where the dawn or the dusk is.
              return [255, Math.round(207 - 50 * dusk), Math.round(122 + 4 * dusk), Math.max(day * 0.8, dusk * 0.95)];
            })
          : "rgba(223, 232, 255, 0.45)";
      s2.fillRect(0, 0, width, height);
      k.setTransform(1, 0, 0, 1, 0, 0);
      k.drawImage(scratch.canvas, 0, 0);
      k.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    inkDirty = false;
  };

  const excite = (x: number, y: number, reach: number, strength: number, sensitive = 0) => {
    for (const i of around(x, y, reach)) {
      if (gk[i] < sensitive) continue;
      const d = Math.hypot(gx[i] - x, gy[i] - y);
      if (d < reach) energy[i] = Math.min(1, energy[i] + (1 - d / reach) ** 2 * strength);
    }
  };

  // A ring passing lights only the most sensitive grains: a glimmer, not a flood.
  const ring = (cx: number, cy: number, radius: number, band: number, strength: number) => {
    if (strength < 0.01) return;
    for (let i = 0; i < energy.length; i += 1) {
      if (gk[i] < 0.6) continue;
      const off = Math.abs(Math.hypot(gx[i] - cx, gy[i] - cy) - radius);
      if (off < band) energy[i] = Math.min(1, energy[i] + (1 - off / band) * strength);
    }
  };

  const draw = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const box = title.getBoundingClientRect();
    if (now - skyAt > 1000) {
      const date = new Date();
      strip = stripLight(date, place);
      sun = sunAt(date, place);
      moon = moonAt(date, place);
      tide = tideAt(date, place.lon);
      skyAt = now;
      inkDirty = true;
    }
    const tideComing = now - started < TIDE_IN_MS + 100;
    const pose = poses(now);
    if (inkDirty || tideComing || !samePose(pose, drawnPose)) {
      drawInk(pose, box, now);
      drawnPose = pose;
    }

    // The grains: stirred, then the light runs on and fades.
    const local = (x: number, y: number) => [x - box.left + PAD, y - box.top + PAD];
    // A fish swimming by stirs it, the faster the more; one holding its
    // place in the Earth hardly at all.
    if (now - sightings.at < 250) {
      for (let i = 0; i < sightings.count; i += 1) {
        const stir = fishStir(sightings.points[i * 3 + 2]);
        if (stir <= 0) continue;
        const [x, y] = local(sightings.points[i * 3], sightings.points[i * 3 + 1]);
        if (x < -FISH_REACH || y < -FISH_REACH || x > width + FISH_REACH || y > height + FISH_REACH) continue;
        excite(x, y, FISH_REACH, stir * 0.07 * dt * 60, 0.3);
      }
    }
    if (now - finger.at < 120) {
      const [x, y] = local(finger.x, finger.y);
      excite(x, y, FINGER_REACH, 0.22 * dt * 60, 0.15);
    }
    for (let r = rings.length - 1; r >= 0; r -= 1) {
      const age = (now - rings[r].born) / 1000;
      if (age * 1000 > RING_MS) {
        rings.splice(r, 1);
        continue;
      }
      const [x, y] = local(rings[r].x, rings[r].y);
      ring(x, y, age * RING_SPEED, 12, 0.12 * rings[r].strength * Math.exp(-age * 1.6) * dt * 60);
    }
    for (const ripple of titleRipples(title)?.ripples ?? []) {
      const age = (now - ripple.born) / 1000;
      ring(ripple.x + PAD, ripple.y + PAD, age * RIPPLE_SPEED, 12, 0.1 * ripple.strength * Math.exp(-age * 1.8) * dt * 60);
    }
    // Now and then a grain lights by itself.
    if (energy.length && Math.random() < dt * 2.5) energy[Math.floor(Math.random() * energy.length)] = 0.55;
    const next = spread(energy, spare, near, FADE ** (dt * 60));
    spare = energy;
    energy = next;

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(ink.canvas, 0, 0);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const t = now / 1000;

    // Each line's ends, where its letters stand now (a slide may carry the last past them).
    const reach = lines.map((line) => ({ left: line.left, right: line.right }));
    groups.forEach((group, i) => {
      const r = reach[group.line];
      if (!r || !pose[i]?.dx) return;
      r.left = Math.min(r.left, group.cx - group.half + pose[i].dx);
      r.right = Math.max(r.right, group.cx + group.half + pose[i].dx);
    });

    // The waterline, across each line, climbing each stroke it meets.
    const frac = waterFrac(now);
    if (frac > 0.01) {
      lines.forEach((line, n) => {
        const y0 = line.baseline - line.cap * frac;
        const row = Math.max(0, Math.min(height - 1, Math.round(y0)));
        const edges: number[] = [];
        for (let x = 1; x < width; x += 1) {
          if (rest[row * width + x] >= 128 === rest[row * width + x - 1] >= 128) continue;
          // Where that letter stands now.
          let shift = 0;
          for (const j of around(x, row, STEP * 2)) {
            shift = pose[gg[j]]?.dx ?? 0;
            break;
          }
          edges.push(x + shift);
        }
        const left = reach[n].left - 10;
        const right = reach[n].right + 10;
        const yAt = (x: number) => y0 - (0.9 * Math.sin(x * 0.045 + t * 1.3 + n) + 0.5 * Math.sin(x * 0.11 - t * 1.9 + n * 2)) - meniscus(x, edges);
        // The water under it, faint, to the line's foot.
        g.fillStyle = "rgba(95, 180, 200, 0.07)";
        g.beginPath();
        g.moveTo(left, line.baseline + line.cap * 0.32);
        for (let x = left; x <= right; x += 3) g.lineTo(x, yAt(x));
        g.lineTo(right, line.baseline + line.cap * 0.32);
        g.closePath();
        g.fill();
        // Sea glass, fading at the ends.
        const grad = g.createLinearGradient(left, 0, right, 0);
        grad.addColorStop(0, "rgba(95, 212, 184, 0)");
        grad.addColorStop(0.06, "rgba(95, 212, 184, 0.85)");
        grad.addColorStop(0.94, "rgba(95, 212, 184, 0.85)");
        grad.addColorStop(1, "rgba(95, 212, 184, 0)");
        g.strokeStyle = grad;
        g.lineWidth = 1.1;
        g.beginPath();
        for (let x = left; x <= right; x += 2) (x === left ? g.moveTo : g.lineTo).call(g, x, yAt(x));
        g.stroke();
        // Glints on the crests.
        g.fillStyle = "rgba(255, 255, 255, 0.8)";
        for (let x = left + 6; x <= right - 6; x += 2) {
          const crest = Math.sin(x * 0.045 + t * 1.3 + n);
          if (crest > 0.985) g.fillRect(x - 1, yAt(x) - 0.6, 2, 1.2);
        }
      });
    }

    // Light under the water, in the strokes under the waterline: thin
    // bands of it drifting, as the sea's own light runs over what is in it.
    if (frac > 0.01) {
      const s = scratch.context;
      s.setTransform(1, 0, 0, 1, 0, 0);
      s.globalCompositeOperation = "source-over";
      s.clearRect(0, 0, scratch.canvas.width, scratch.canvas.height);
      s.setTransform(ratio, 0, 0, ratio, 0, 0);
      s.strokeStyle = "rgba(150, 232, 236, 0.6)";
      s.lineWidth = 0.9;
      lines.forEach((line, n) => {
        const top = line.baseline - line.cap * frac;
        const foot = line.baseline + line.cap * 0.28;
        for (let k = 1; k <= 2; k += 1) {
          const y0 = top + ((foot - top) * k) / 3;
          s.beginPath();
          for (let x = reach[n].left - 4; x <= reach[n].right + 4; x += 3) {
            const y = y0 + 1.6 * Math.sin(x * 0.06 + t * (1.1 + k * 0.3) + n * 1.7 + k * 2.1);
            if (x === reach[n].left - 4) s.moveTo(x, y);
            else s.lineTo(x, y);
          }
          s.stroke();
        }
      });
      s.setTransform(1, 0, 0, 1, 0, 0);
      s.globalCompositeOperation = "destination-in";
      s.drawImage(shapes.canvas, 0, 0);
      s.globalCompositeOperation = "source-over";
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(scratch.canvas, 0, 0);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    // City lights, where it is night.
    for (const light of lights) {
      const night = nightOf(lightOnStrip(strip, across(light.x, box)));
      if (night < 0.05) continue;
      const p = pose[light.group];
      if (p?.hidden) continue;
      const [x, y] = place2(light.x, light.y, groups[light.group], p);
      const a = night * (0.55 + 0.45 * Math.sin(t * light.rate + light.phase)) * (0.5 + 0.5 * light.weight);
      g.fillStyle = light.home ? `rgba(159, 230, 255, ${a.toFixed(3)})` : `rgba(255, 196, 107, ${a.toFixed(3)})`;
      g.beginPath();
      g.arc(x, y, light.size * 0.6, 0, Math.PI * 2);
      g.fill();
      if (light.home || light.weight > 0.6) {
        g.fillStyle = light.home ? `rgba(159, 230, 255, ${(a * 0.25).toFixed(3)})` : `rgba(255, 196, 107, ${(a * 0.18).toFixed(3)})`;
        g.beginPath();
        g.arc(x, y, light.home ? 4 : 3, 0, Math.PI * 2);
        g.fill();
      }
    }

    // The blue tears.
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < energy.length; i += 1) {
      const e = energy[i];
      if (e < 0.08) continue;
      const p = pose[gg[i]];
      if (p?.hidden) continue;
      const [x, y] = place2(gx[i], gy[i], groups[gg[i]], p);
      const [r, gr, b] = grainColour(e);
      const k = gk[i];
      const size = 0.9 + k * 0.9;
      g.fillStyle = `rgba(${r},${gr},${b},${grainAlpha(e).toFixed(3)})`;
      g.beginPath();
      g.arc(x, y, size * 0.6, 0, Math.PI * 2);
      g.fill();
      // Only the brightest of the most sensitive glow past their stroke.
      if (e > 0.6 && k > 0.78) {
        g.fillStyle = `rgba(63, 184, 255, ${((e - 0.6) * 0.32).toFixed(3)})`;
        g.beginPath();
        g.arc(x, y, 3.2, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalCompositeOperation = "source-over";
  };

  const loop = () => {
    frame = 0;
    if (stopped) return;
    if (!awake()) {
      timer = view.setTimeout(() => {
        timer = 0;
        last = performance.now();
        frame = view.requestAnimationFrame(loop);
      }, 500);
      return;
    }
    // performance.now(), the clock every time here is kept by (a frame's
    // own time can run ahead of it: 3.7 s ahead on a virtual clock).
    draw(performance.now());
    frame = view.requestAnimationFrame(loop);
  };

  // A change of the title's letters (its word, a ripple splitting it into
  // letters): measured again, and what slides after a new word followed.
  const watch = new MutationObserver((records) => {
    if (records.every((r) => Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).every((node) => node === canvas))) return;
    measure();
    // What follows a new word slides to meet it (on a 460 ms spring): read as it goes.
    slideUntil = performance.now() + 900;
  });
  watch.observe(title, { childList: true, subtree: true, characterData: true });
  const resize = typeof ResizeObserver === "function" ? new ResizeObserver(() => measure()) : null;
  resize?.observe(title);

  const onMove = (event: PointerEvent) => {
    finger.x = event.clientX;
    finger.y = event.clientY;
    finger.at = performance.now();
  };
  const onDown = (event: PointerEvent) => {
    onMove(event);
    rings.push({ x: event.clientX, y: event.clientY, born: performance.now(), strength: 1 });
    if (rings.length > 4) rings.shift();
  };
  const onSonar = (event: Event) => {
    const detail = (event as CustomEvent<{ x: number; y: number }>).detail;
    if (!detail) return;
    rings.push({ x: detail.x, y: detail.y, born: performance.now(), strength: 0.8 });
    if (rings.length > 4) rings.shift();
  };
  view.addEventListener("pointermove", onMove, { passive: true });
  view.addEventListener("pointerdown", onDown, { passive: true });
  view.addEventListener("landing-sonar", onSonar);

  measure();
  // The fonts may still be coming: measured again when they are.
  void doc.fonts?.ready.then(() => {
    if (!stopped) measure();
  });
  view.requestAnimationFrame(() => {
    canvas.style.opacity = "1";
  });
  frame = view.requestAnimationFrame(loop);

  return {
    dispose() {
      stopped = true;
      if (frame) view.cancelAnimationFrame(frame);
      if (timer) view.clearTimeout(timer);
      watch.disconnect();
      resize?.disconnect();
      view.removeEventListener("pointermove", onMove);
      view.removeEventListener("pointerdown", onDown);
      view.removeEventListener("landing-sonar", onSonar);
      canvas.remove();
    },
  };
}
