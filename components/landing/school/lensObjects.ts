/* =========================================================
   What the school makes in the Lens's viewfinder (Chi, 2026-12-13:
   魚群拼出寫實物品 · 茶杯 → 筆記本 → 盆栽).

   "Focus on one thing" shows a viewfinder with three frames. The school
   leaps into one as a dolphin and bursts into the thing it frames: a
   teacup on its saucer, an open notebook with a pen, a plant in a clay
   pot. Each fish keeps one point of the thing's surface in three
   dimensions and takes that point's colour, lit as a photograph would be,
   so the school is the picture; the thing turns a little, as the Earth
   does on the first screen. Under it, fainter, the fish make what it
   stands on (a walnut table, an oak desk, a shelf) with its shadow,
   fading out round it, as in a photograph of it.

   Pure, for its tests: the points and their colours here; schoolSim.ts
   swims them (the same turn and light, in GLSL, from LENS_VIEW), and
   drawLensStill draws one as a still where the school cannot (reduced
   motion, no WebGL 2).

   A point is four numbers of place and four of surface:
   - place: x, y, z (y up, z toward the viewer, the thing about a unit
     across, centred), and its colour packed as 0xRRGGBB in one float
     (exact: a float holds every integer to 2^24);
   - surface: its normal, and what kind of surface: [0, 1) shine on one
     side, [1, 2) 1 + shine on both sides (a leaf, a page), 2 + alpha for
     what it stands on (tipped toward the viewer with it, never turned,
     and lit evenly).
   The ground comes first and the thing after it, far to near as it rests
   (low to high for the plant, which turns all the way round): the fish
   are drawn in that order, so the near side of it covers the far.
   ========================================================= */

export const LENS_OBJECTS = ["teacup", "notebook", "plant"] as const;
export type LensObjectKind = (typeof LENS_OBJECTS)[number];

/**
 * How each is seen: its turn round its own up (rest, sway either side, how
 * fast it sways, and a whole turn's speed for one that goes round), how far
 * we look down on it, how much of the frame it fills and where its middle
 * sits (up, a share of its size).
 */
export const LENS_VIEW = [
  { yaw: -0.62, sway: 0.42, rate: 0.5, spin: 0, pitch: 0.3, size: 0.86, lift: 0.04 },
  { yaw: 0.16, sway: 0.18, rate: 0.42, spin: 0, pitch: 0.98, size: 1.02, lift: 0 },
  { yaw: 0, sway: 0, rate: 0, spin: 0.3, pitch: 0.2, size: 0.96, lift: -0.02 },
] as const;

/** The light, in the viewer's frame: from the upper left, in front. */
export const LENS_LIGHT = normalise([-0.5, 0.55, 0.68]);

/** How much of the school is what the thing stands on. */
export const GROUND_SHARE = 0.18;

export type LensPoints = {
  count: number;
  /** x, y, z, packed colour. */
  place: Float32Array;
  /** nx, ny, nz, kind of surface. */
  surface: Float32Array;
};

type Vec = [number, number, number];
type Rgb = [number, number, number];
type Made = { p: Vec; n: Vec; c: Rgb; flag: number };
type Part = { weight: number; make: (random: () => number) => Made };

function normalise(v: Vec): Vec {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

/** 0xRRGGBB of a colour (sRGB, 0..1), as a float. */
export function packColour(c: Rgb): number {
  const byte = (x: number) => Math.round(clamp01(x) * 255);
  return byte(c[0]) * 65536 + byte(c[1]) * 256 + byte(c[2]);
}

export function unpackColour(w: number): Rgb {
  return [Math.floor(w / 65536) / 255, Math.floor((w % 65536) / 256) / 255, (w % 256) / 255];
}

/** A small, seeded random: the same thing every visit. */
export function seededRandom(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** A little grain of the surface, so a colour is never flat (as a photograph's never is). */
function grain(random: () => number, c: Rgb, amount: number): Rgb {
  const k = 1 + (random() - 0.5) * amount;
  return shade(c, k);
}

/**
 * A surface of revolution round y: `at(t)` gives its radius and height at
 * t (0..1). Points are spread by area; `inward` turns the normal in.
 */
function lathe(at: (t: number) => [number, number], colour: (t: number, angle: number, random: () => number) => Rgb, options: { inward?: boolean; shine: number; from?: number; to?: number }) {
  const from = options.from ?? 0;
  const to = options.to ?? 1;
  const steps = 160;
  const cdf: number[] = [0];
  let total = 0;
  for (let i = 1; i <= steps; i += 1) {
    const [r0, y0] = at(from + ((to - from) * (i - 1)) / steps);
    const [r1, y1] = at(from + ((to - from) * i) / steps);
    total += ((r0 + r1) / 2) * Math.hypot(r1 - r0, y1 - y0);
    cdf.push(total);
  }
  const area = total * Math.PI * 2;
  const make = (random: () => number): Made => {
    const want = random() * total;
    let i = 1;
    while (i < steps && cdf[i] < want) i += 1;
    const within = (want - cdf[i - 1]) / Math.max(1e-9, cdf[i] - cdf[i - 1]);
    const t = from + ((to - from) * (i - 1 + within)) / steps;
    const [r, y] = at(t);
    const [r2, y2] = at(Math.min(1, t + 0.002));
    const [r1, y1] = at(Math.max(0, t - 0.002));
    const angle = random() * Math.PI * 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    // Outward: across the profile's slope.
    const dr = r2 - r1;
    const dy = y2 - y1;
    let n = normalise([dy * c, -dr, dy * s]);
    if (dy < 0) n = [-n[0], -n[1], -n[2]];
    if (options.inward) n = [-n[0], -n[1], -n[2]];
    return { p: [r * c, y, r * s], n, c: colour(t, angle, random), flag: options.shine };
  };
  return { area, make };
}

/** A flat round disc at height y, facing `up` (1) or down. */
function disc(y: number, radius: number, colour: (r: number, angle: number, random: () => number) => Rgb, shine: number, up = 1) {
  return {
    area: Math.PI * radius * radius,
    make: (random: () => number): Made => {
      const r = radius * Math.sqrt(random());
      const a = random() * Math.PI * 2;
      return { p: [r * Math.cos(a), y, r * Math.sin(a)], n: [0, up, 0], c: colour(r / radius, a, random), flag: shine };
    },
  };
}

// ------------------------------------------------------------ the teacup

const PORCELAIN: Rgb = [0.95, 0.95, 0.93];
const COBALT: Rgb = [0.1, 0.2, 0.56];
const GOLD: Rgb = [0.86, 0.66, 0.28];
const TEA: Rgb = [0.5, 0.22, 0.05];

/** A willow-blue band: leaves and tendrils round the cup. */
function willow(angle: number, v: number) {
  const vine = Math.abs(v - 0.5 - 0.22 * Math.sin(angle * 7)) < 0.09;
  const leaf = Math.sin(angle * 21 + v * 6) * Math.sin(v * Math.PI) > 0.55;
  const dot = Math.sin(angle * 42) * Math.sin(v * 18) > 0.8;
  return vine || leaf || dot;
}

function teacup(): Part[] {
  const SAUCER_Y = -0.26;
  const saucerTop = (r: number) => SAUCER_Y + 0.045 * Math.pow(r / 0.46, 2.2) - (r < 0.16 ? 0.012 * (1 - r / 0.16) : 0);
  const cupBase = SAUCER_Y + 0.01;
  const cupHeight = 0.36;
  const cupR = (t: number) => (t < 0.05 ? 0.12 + t * 0.4 : 0.14 + 0.19 * (1 - Math.pow(1 - (t - 0.05) / 0.95, 2.1)));
  const outer = lathe(
    (t) => [cupR(t), cupBase + t * cupHeight],
    (t, a, random) => {
      if (t > 0.965) return grain(random, GOLD, 0.2);
      if ((t > 0.6 && t < 0.625) || (t > 0.875 && t < 0.895)) return COBALT;
      if (t > 0.64 && t < 0.86 && willow(a, (t - 0.64) / 0.22)) return grain(random, COBALT, 0.25);
      if (t < 0.05) return grain(random, shade(PORCELAIN, 0.9), 0.05);
      return grain(random, PORCELAIN, 0.04);
    },
    { shine: 0.9 },
  );
  const TEA_LEVEL = 0.8;
  const inner = lathe(
    (t) => [cupR(t) - 0.014, cupBase + t * cupHeight],
    (t, _a, random) => (t > 0.9 && t < 0.925 ? COBALT : grain(random, shade(PORCELAIN, 0.96), 0.04)),
    { inward: true, shine: 0.7, from: TEA_LEVEL, to: 1 },
  );
  const teaY = cupBase + TEA_LEVEL * cupHeight;
  const tea = disc(teaY, cupR(TEA_LEVEL) - 0.016, (r, _a, random) => grain(random, mix(TEA, shade(TEA, 0.55), smooth(0.6, 1, r)), 0.08), 0.95);
  const saucer = lathe(
    (t) => [t * 0.46, saucerTop(t * 0.46)],
    (t, a, random) => {
      const r = t * 0.46;
      if (r > 0.448) return grain(random, GOLD, 0.2);
      if (r > 0.355 && r < 0.43 && willow(a * 1.5, (r - 0.355) / 0.075)) return grain(random, COBALT, 0.25);
      if ((r > 0.34 && r < 0.35) || (r > 0.435 && r < 0.443)) return COBALT;
      // The cup's shadow on it.
      return grain(random, shade(PORCELAIN, 0.82 + 0.18 * smooth(0.13, 0.24, r)), 0.04);
    },
    // Its top faces up: the profile rises outward, so "inward" is up.
    { shine: 0.85, from: 0.18, to: 1, inward: true },
  );
  // The handle: a ring on the cup's side, round a little way.
  const handle = {
    area: 2 * Math.PI * 0.09 * 0.022 * Math.PI * 2 * 0.65,
    make: (random: () => number): Made => {
      const theta = -1.75 + random() * 3.5;
      const psi = random() * Math.PI * 2;
      const R = 0.088;
      const rt = 0.021;
      const cx = cupR(0.55) + 0.045;
      const cy = cupBase + 0.55 * cupHeight;
      const n: Vec = [Math.cos(theta) * Math.cos(psi), Math.sin(theta) * Math.cos(psi), Math.sin(psi)];
      const p: Vec = [cx + Math.cos(theta) * R + n[0] * rt, cy + Math.sin(theta) * R * 1.15 + n[1] * rt, n[2] * rt];
      const stripe = Math.abs(Math.sin(psi)) < 0.22 && Math.cos(psi) > 0;
      return { p, n, c: stripe ? COBALT : grain(random, PORCELAIN, 0.04), flag: 0.9 };
    },
  };
  return [
    { weight: outer.area, make: outer.make },
    { weight: inner.area * 1.2, make: inner.make },
    { weight: tea.area * 1.3, make: tea.make },
    { weight: saucer.area * 0.85, make: saucer.make },
    { weight: handle.area * 1.6, make: handle.make },
  ];
}

// ------------------------------------------------------------ the notebook

const PAPER: Rgb = [0.97, 0.96, 0.92];
const RULE: Rgb = [0.6, 0.74, 0.9];
const MARGIN: Rgb = [0.88, 0.36, 0.38];
const INK: Rgb = [0.1, 0.15, 0.36];
const HIGHLIGHT: Rgb = [0.62, 0.86, 0.98];
const COVER: Rgb = [0.11, 0.19, 0.36];

const PAGE_W = 0.4;
const PAGE_D = 0.56;
const LINE = 0.046;

/** Handwriting on a page's lines: words of joined loops, a line or two short. */
function written(x: number, z: number, left: boolean): "ink" | "mark" | null {
  const line = Math.floor((z + PAGE_D / 2 - 0.07) / LINE);
  if (line < 0 || line > 10) return null;
  const lines = left ? 9 : 5;
  if (line >= lines) return null;
  const within = (z + PAGE_D / 2 - 0.07) - line * LINE;
  const start = left ? -0.35 : 0.06;
  const end = left ? -0.05 - (line % 3) * 0.06 : 0.38 - (line % 2) * 0.1;
  if (x < start || x > end) return null;
  // Words, with gaps between them.
  const word = Math.sin(x * 31 + line * 2.3) + Math.sin(x * 13 + line * 5.1) * 0.6;
  if (word < -0.75) return null;
  // Joined loops sitting on the line.
  const height = 0.018 + 0.006 * Math.sin(x * 47 + line);
  const loop = LINE - 0.008 - height * (0.5 + 0.5 * Math.sin(x * 260 + line * 1.7));
  if (Math.abs(within - loop) < 0.0045) return "ink";
  // One word marked, with the highlighter.
  if (!left && line === 1 && x > 0.12 && x < 0.27 && within > LINE - 0.034 && within < LINE - 0.004) return "mark";
  return null;
}

function notebook(): Part[] {
  const bulge = (ax: number) => 0.022 * Math.sin((Math.PI * (ax - 0.02)) / PAGE_W);
  const page = (left: boolean) => ({
    area: PAGE_W * PAGE_D,
    make: (random: () => number): Made => {
      const ax = 0.02 + random() * PAGE_W;
      const x = left ? -ax : ax;
      const z = (random() - 0.5) * PAGE_D;
      const y = bulge(ax);
      const slope = (0.022 * Math.PI * Math.cos((Math.PI * (ax - 0.02)) / PAGE_W)) / PAGE_W;
      const n = normalise([left ? slope : -slope, 1, 0]);
      const writing = written(x, z, left);
      let c: Rgb = writing === "ink" ? INK : writing === "mark" ? HIGHLIGHT : PAPER;
      if (!writing) {
        const within = (z + PAGE_D / 2 - 0.07) % LINE;
        if (z > -PAGE_D / 2 + 0.06 && Math.abs(within) < 0.0035) c = RULE;
        if (left && Math.abs(x + 0.35) < 0.004) c = MARGIN;
        // The spine's shade.
        c = shade(c, 0.86 + 0.14 * smooth(0.02, 0.09, ax));
      }
      return { p: [x, y, z], n, c: grain(random, c, 0.03), flag: 1.15 };
    },
  });
  // The cover's edge round the pages, and the pages' edges at the front.
  const cover = {
    area: 0.9 * 0.62 - 0.84 * 0.56,
    make: (random: () => number): Made => {
      for (;;) {
        const x = (random() - 0.5) * 0.9;
        const z = (random() - 0.5) * 0.62;
        if (Math.abs(x) < 0.43 && Math.abs(z) < 0.285) continue;
        return { p: [x, -0.024, z], n: [0, 1, 0], c: grain(random, COVER, 0.12), flag: 0.35 };
      }
    },
  };
  const edges = {
    area: 0.84 * 0.024,
    make: (random: () => number): Made => {
      const x = (random() - 0.5) * 0.84;
      const y = -0.022 + random() * 0.022;
      const leaf = Math.sin(y * 900) > 0.2;
      return { p: [x, y, PAGE_D / 2 + 0.004], n: [0, 0, 1], c: leaf ? PAPER : shade(PAPER, 0.8), flag: 0.1 };
    },
  };
  // The wire: a loop every few millimetres down the spine.
  const spiral = {
    area: 0.012,
    make: (random: () => number): Made => {
      const k = Math.floor(random() * 13);
      const z = -0.26 + k * 0.0433;
      const a = Math.PI * (0.05 + random() * 0.9);
      const r = 0.03;
      const n = normalise([Math.cos(a), Math.sin(a), 0]);
      return { p: [Math.cos(a) * r, Math.sin(a) * r * 0.8 + 0.002, z + (random() - 0.5) * 0.006], n, c: grain(random, [0.78, 0.8, 0.84], 0.2), flag: 0.95 };
    },
  };
  // A pen lying across the right-hand page.
  const pen = {
    area: 0.3 * 0.1,
    make: (random: () => number): Made => {
      const a: Vec = [0.15, 0.036, 0.24];
      const b: Vec = [0.4, 0.036, -0.15];
      const t = random();
      const axis = normalise([b[0] - a[0], 0, b[2] - a[2]]);
      const side: Vec = [-axis[2], 0, axis[0]];
      const psi = random() * Math.PI * 2;
      const radius = t > 0.9 ? 0.014 * (1 - (t - 0.9) / 0.1) + 0.002 : 0.016;
      const n = normalise([side[0] * Math.cos(psi), Math.sin(psi), side[2] * Math.cos(psi)]);
      const p: Vec = [a[0] + (b[0] - a[0]) * t + n[0] * radius, a[1] + n[1] * radius, a[2] + (b[2] - a[2]) * t + n[2] * radius];
      const c: Rgb = t > 0.9 ? [0.78, 0.8, 0.84] : t < 0.07 ? [0.12, 0.16, 0.3] : t > 0.12 && t < 0.42 && Math.abs(Math.sin(psi) - 1) < 0.12 ? [0.82, 0.84, 0.88] : [0.17, 0.36, 0.84];
      return { p, n, c: grain(random, c, 0.08), flag: 0.9 };
    },
  };
  // Its shadow on the page.
  return [
    { weight: PAGE_W * PAGE_D, make: page(true).make },
    { weight: PAGE_W * PAGE_D, make: page(false).make },
    { weight: cover.area * 1.3, make: cover.make },
    { weight: edges.area * 1.4, make: edges.make },
    { weight: spiral.area, make: spiral.make },
    { weight: pen.area * 0.9, make: pen.make },
  ];
}

// ------------------------------------------------------------ the plant

const CLAY: Rgb = [0.74, 0.39, 0.24];
const SOIL: Rgb = [0.2, 0.13, 0.08];

/** Coin-leaves on long stalks round a stem, lowest widest (a pilea). */
const LEAVES = Array.from({ length: 13 }, (_, k) => {
  const u = k / 12;
  const angle = k * 2.39996;
  const out = 0.27 - 0.2 * u;
  const height = -0.02 + 0.4 * Math.pow(u, 0.9);
  const radius = 0.105 - 0.045 * u;
  const centre: Vec = [Math.cos(angle) * out, height, Math.sin(angle) * out];
  // Facing up and out, the upper ones more up.
  const tilt = 0.95 - 0.7 * u;
  const normal = normalise([Math.cos(angle) * Math.sin(tilt), Math.cos(tilt), Math.sin(angle) * Math.sin(tilt)]);
  const shadeOf = 0.82 + 0.3 * u;
  return { centre, radius, normal, shadeOf, angle };
});

function plant(): Part[] {
  const potR = (t: number) => (t < 0.8 ? 0.16 + 0.07 * (t / 0.8) : 0.245);
  const pot = lathe(
    (t) => [potR(t) + (t > 0.8 && t < 0.83 ? 0.012 * ((t - 0.8) / 0.03) : 0), -0.48 + t * 0.4],
    (t, a, random) => {
      const mottle = 0.9 + 0.1 * Math.sin(a * 9 + t * 14) * Math.sin(a * 4 - t * 9);
      const rim = t > 0.8 ? 1.08 : 1;
      // A chalky bloom where water has dried, low on one side.
      const bloom = smooth(0.4, 0.05, t) * smooth(0.2, 0.9, Math.sin(a * 2 + 1));
      return grain(random, mix(shade(CLAY, mottle * rim * (0.8 + 0.2 * t)), [0.86, 0.8, 0.74], bloom * 0.22), 0.04);
    },
    { shine: 0.15 },
  );
  const soil = disc(-0.1, 0.236, (r, _a, random) => grain(random, shade(SOIL, 0.8 + 0.25 * random() + (r < 0.12 ? -0.15 : 0)), 0.2), 0.05);
  const rimTop = {
    area: Math.PI * (0.257 ** 2 - 0.236 ** 2),
    make: (random: () => number): Made => {
      const r = 0.236 + random() * 0.021;
      const a = random() * Math.PI * 2;
      return { p: [r * Math.cos(a), -0.08, r * Math.sin(a)], n: [0, 1, 0], c: grain(random, shade(CLAY, 1.12), 0.08), flag: 0.1 };
    },
  };
  const leaves = {
    area: LEAVES.reduce((sum, leaf) => sum + Math.PI * leaf.radius ** 2, 0),
    make: (random: () => number): Made => {
      // A leaf by its size.
      let want = random() * LEAVES.reduce((sum, leaf) => sum + leaf.radius ** 2, 0);
      let leaf = LEAVES[0];
      for (const each of LEAVES) {
        want -= each.radius ** 2;
        leaf = each;
        if (want <= 0) break;
      }
      const n = leaf.normal;
      // Two directions in the leaf's face.
      const across = normalise([-Math.sin(leaf.angle), 0, Math.cos(leaf.angle)]);
      const along = normalise([n[1] * across[2] - n[2] * across[1], n[2] * across[0] - n[0] * across[2], n[0] * across[1] - n[1] * across[0]]);
      const r = leaf.radius * Math.sqrt(random());
      const a = random() * Math.PI * 2;
      const u = Math.cos(a) * r;
      const v = Math.sin(a) * r;
      // Cupped a little, its rim up.
      const cup = 0.25 * leaf.radius * (r / leaf.radius) ** 2;
      const p: Vec = [
        leaf.centre[0] + across[0] * u + along[0] * v + n[0] * cup,
        leaf.centre[1] + across[1] * u + along[1] * v + n[1] * cup,
        leaf.centre[2] + across[2] * u + along[2] * v + n[2] * cup,
      ];
      const bend = 0.5 * (r / leaf.radius);
      const normal = normalise([n[0] - (across[0] * u + along[0] * v) * bend * 6, n[1] - (across[1] * u + along[1] * v) * bend * 6, n[2] - (across[2] * u + along[2] * v) * bend * 6]);
      // Where the stalk meets it, a pale spot; veins out from it.
      const fromSpot = Math.hypot(u, v - leaf.radius * 0.15) / leaf.radius;
      const vein = Math.abs(Math.sin(Math.atan2(v - leaf.radius * 0.15, u) * 4.5)) < 0.12 && fromSpot < 0.85;
      const green: Rgb = mix([0.2, 0.46, 0.17], [0.32, 0.58, 0.2], clamp01(fromSpot * 0.6 + random() * 0.2));
      let c = shade(green, leaf.shadeOf);
      if (vein) c = mix(c, [0.55, 0.72, 0.38], 0.55);
      if (fromSpot < 0.12) c = mix(c, [0.62, 0.74, 0.42], 0.7);
      if (r / leaf.radius > 0.93) c = shade(c, 0.75);
      return { p, n: normal, c: grain(random, c, 0.06), flag: 1.45 };
    },
  };
  // The stalks: from the stem to each leaf's spot; and the stem.
  const stalks = {
    area: 0.04,
    make: (random: () => number): Made => {
      const leaf = LEAVES[Math.floor(random() * LEAVES.length)];
      const t = random();
      const base: Vec = [0, -0.1 + Math.min(0.32, Math.max(0, leaf.centre[1] - 0.06)), 0];
      const tip = leaf.centre;
      const sag = Math.sin(t * Math.PI) * 0.04;
      const p: Vec = [base[0] + (tip[0] - base[0]) * t, base[1] + (tip[1] - base[1]) * t + sag, base[2] + (tip[2] - base[2]) * t];
      const a = random() * Math.PI * 2;
      const n = normalise([Math.cos(a), 0.2, Math.sin(a)]);
      return { p: [p[0] + n[0] * 0.006, p[1], p[2] + n[2] * 0.006], n, c: grain(random, [0.36, 0.5, 0.2], 0.1), flag: 0.3 };
    },
  };
  return [
    { weight: pot.area * 0.9, make: pot.make },
    { weight: rimTop.area, make: rimTop.make },
    { weight: soil.area * 0.7, make: soil.make },
    { weight: leaves.area * 1.15, make: leaves.make },
    { weight: stalks.area, make: stalks.make },
  ];
}

// ------------------------------------------------------------ what it stands on

/** Where each stands (its base's height) and how far its ground reaches either side and in front, before it fades. */
const GROUND = [
  { y: -0.27 + 0.04, wide: 0.66, deep: 0.5, back: 0.22 },
  { y: -0.03, wide: 0.66, deep: 0.48, back: 0.36 },
  { y: -0.485 - 0.02, wide: 0.5, deep: 0.42, back: 0.18 },
] as const;

/** The ground's colour at (x, z) of it, its shadow under the thing. */
function groundColour(kind: number, x: number, z: number, random: () => number): Rgb {
  if (kind === 0) {
    // Dark walnut, its grain along x; the saucer's shadow, a little away from the light.
    const lines = 0.84 + 0.16 * Math.sin(z * 120 + Math.sin(x * 8) * 2.4);
    const shadow = smooth(0.62, 0.36, Math.hypot((x - 0.05) * 1.1, (z + 0.04) * 1.25));
    return grain(random, shade([0.32, 0.2, 0.12], lines * (1 - 0.6 * shadow)), 0.1);
  }
  if (kind === 1) {
    // Pale oak planks, the notebook's shadow along its edges.
    const plank = Math.floor((z + 1) * 4.5);
    const lines = 0.9 + 0.1 * Math.sin(x * 52 + Math.sin(z * 30 + plank) * 2 + plank * 4);
    const shadow = smooth(0.08, 0, Math.max(Math.abs(x + 0.02) - 0.45, Math.abs(z + 0.02) - 0.31));
    return grain(random, shade([0.8, 0.64, 0.45], lines * (plank % 2 ? 0.95 : 1.02) * (1 - 0.35 * shadow)), 0.06);
  }
  // A pale shelf, the pot's shadow.
  const shadow = smooth(0.4, 0.2, Math.hypot(x - 0.04, z + 0.02));
  return grain(random, shade([0.82, 0.79, 0.74], (0.94 + 0.06 * Math.sin(x * 40)) * (1 - 0.55 * shadow)), 0.05);
}

/** How much of the ground shows at (x, z): fading out round the thing, and gone well behind it. */
function groundAlpha(kind: number, x: number, z: number) {
  const g = GROUND[kind];
  const out = Math.hypot(x / g.wide, z / g.deep);
  return 0.9 * smooth(1, 0.55, out) * smooth(-g.back, -g.back + 0.12, z);
}

// ------------------------------------------------------------ all of it

const PARTS = [teacup, notebook, plant];

/**
 * `count` points of one thing and the photograph behind it, in a shuffled
 * order: fish i keeps point i, and whichever part it is in is chance.
 */
export function lensObjectPoints(kind: number, count: number, seed = 13): LensPoints {
  const random = seededRandom(seed * 7919 + kind * 104729);
  const parts = PARTS[kind]();
  const total = parts.reduce((sum, part) => sum + part.weight, 0);
  const place = new Float32Array(count * 4);
  const surface = new Float32Array(count * 4);
  const under = Math.round(count * GROUND_SHARE);
  const view = LENS_VIEW[kind];
  const ground = GROUND[kind];
  // The ground first, spread evenly (a jittered grid, so it has no holes).
  const side = Math.ceil(Math.sqrt(under));
  for (let i = 0; i < under; i += 1) {
    const x = (((i % side) + random()) / side - 0.5) * 2 * ground.wide;
    const z = -ground.back + ((Math.floor(i / side) + random()) / side) * (ground.deep + ground.back);
    place.set([x, ground.y + view.lift, z, packColour(groundColour(kind, x, z, random))], i * 4);
    surface.set([0, 1, 0, 2 + groundAlpha(kind, x, z)], i * 4);
  }
  // Then the thing, far to near as it rests.
  const made: Made[] = [];
  for (let i = under; i < count; i += 1) {
    // A part by its share of the surface.
    let want = random() * total;
    let part = parts[0];
    for (const each of parts) {
      want -= each.weight;
      part = each;
      if (want <= 0) break;
    }
    made.push(part.make(random));
  }
  const depth = (m: Made) => (view.spin ? m.p[1] : turnPoint(m.p, view.yaw, view.pitch)[2]);
  made.sort((a, b) => depth(a) - depth(b));
  made.forEach((m, k) => {
    const i = under + k;
    place.set([m.p[0], m.p[1] + view.lift, m.p[2], packColour(m.c)], i * 4);
    surface.set([m.n[0], m.n[1], m.n[2], m.flag], i * 4);
  });
  return { count, place, surface };
}

/** Its turn round its own up at `time` (s): the shader's own (schoolSim.ts). */
export function lensYaw(kind: number, time: number) {
  const view = LENS_VIEW[kind];
  return view.yaw + Math.sin(time * view.rate) * view.sway + time * view.spin;
}

/** A point of it turned and tipped toward the viewer (y up, z toward us). */
export function turnPoint(p: Vec, yaw: number, pitch: number): Vec {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x = p[0] * cy + p[2] * sy;
  const z = -p[0] * sy + p[2] * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  return [x, p[1] * cp - z * sp, p[1] * sp + z * cp];
}

/** A point's colour as lit, in the viewer's frame (the shader's own light). */
export function litColour(albedo: Rgb, normal: Vec, flag: number): Rgb {
  let n = normal;
  const twoSided = flag >= 1 && flag < 2;
  if (twoSided && n[2] < 0) n = [-n[0], -n[1], -n[2]];
  const shine = twoSided ? flag - 1 : flag;
  const diffuse = Math.max(0, n[0] * LENS_LIGHT[0] + n[1] * LENS_LIGHT[1] + n[2] * LENS_LIGHT[2]);
  const ambient = 0.5 + 0.1 * n[1];
  // Blinn: halfway between the light and the eye (+z).
  const half = normalise([LENS_LIGHT[0], LENS_LIGHT[1], LENS_LIGHT[2] + 1]);
  const spec = Math.pow(Math.max(0, n[0] * half[0] + n[1] * half[1] + n[2] * half[2]), 40) * shine;
  const k = ambient + 0.62 * diffuse;
  return [albedo[0] * k + spec * 0.85, albedo[1] * k + spec * 0.85, albedo[2] * k + spec * 0.85];
}

/**
 * The thing as a still, on a canvas the size of its frame (css px): its
 * points drawn far to near as dots. Where the school cannot make it.
 */
export function drawLensStill(canvas: HTMLCanvasElement, kind: number, width: number, height: number, ratio: number) {
  const context = canvas.getContext("2d");
  if (!context || width < 2 || height < 2) return;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  const points = lensObjectPoints(kind, 14000);
  const view = LENS_VIEW[kind];
  const yaw = view.yaw;
  const size = Math.min(width, height) * view.size * 0.9;
  const drawn: Array<{ x: number; y: number; z: number; c: Rgb; a: number; r: number }> = [];
  for (let i = 0; i < points.count; i += 1) {
    const w = points.place[i * 4 + 3];
    const flag = points.surface[i * 4 + 3];
    const albedo = unpackColour(w);
    const ground = flag >= 2;
    const p = turnPoint([points.place[i * 4], points.place[i * 4 + 1], points.place[i * 4 + 2]], ground ? 0 : yaw, view.pitch);
    if (ground) {
      drawn.push({ x: width / 2 + p[0] * size, y: height / 2 - p[1] * size, z: -1e3, c: albedo, a: flag - 2, r: 0.9 });
      continue;
    }
    const n = turnPoint([points.surface[i * 4], points.surface[i * 4 + 1], points.surface[i * 4 + 2]], yaw, view.pitch);
    const twoSided = flag >= 1;
    if (!twoSided && n[2] < -0.05) continue;
    drawn.push({ x: width / 2 + p[0] * size, y: height / 2 - p[1] * size, z: p[2], c: litColour(albedo, n, flag), a: 1, r: 0.8 });
  }
  drawn.sort((a, b) => a.z - b.z);
  for (const dot of drawn) {
    const [r, g, b] = dot.c.map((x) => Math.round(clamp01(x) * 255));
    context.fillStyle = `rgba(${r},${g},${b},${dot.a.toFixed(3)})`;
    context.fillRect(dot.x - dot.r, dot.y - dot.r, dot.r * 2, dot.r * 2);
  }
}
