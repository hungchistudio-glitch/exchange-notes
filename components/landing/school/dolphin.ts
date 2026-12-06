/* =========================================================
   The school as a dolphin (Chi, 2026-12-05: 魚群化成海豚)

   The first screen's card teaches one word, everywhere the same animal: a
   dolphin (海豚, delfino, 돌고래; trialPhrases.ts). So the school of fish
   behind the landing swims in as one: it gathers off the screen's edge
   into a dolphin's shape, leaps over the title and dives into the card's
   word, which is then cut through the three materials and inked (the
   journey, HeroJourney.tsx); the school bursts out of it as a splash and
   swims on to make the Earth.

   Here: the shape, as points for the fish to keep to (each fish its own),
   and the leap, as the shape's place, heading and size over time. Pure,
   for its tests; FishSchool.tsx plays it and schoolSim.ts swims it.

   The shape is drawn in its own units, a side view facing +x: the snout
   at x = 0.5, the flukes' tips at x = -0.52, y up, the body about 0.16
   deep. A fish's place in it is one of these points, turned and scaled
   to the dolphin's pose on the screen, with the body's swimming wave.
   ========================================================= */

type Point = { x: number; y: number };

/** The body's outline: top and bottom against x, tail stock to snout. */
const BODY: Array<[x: number, top: number, bottom: number]> = [
  [-0.38, 0.012, -0.012],
  [-0.3, 0.022, -0.02],
  [-0.2, 0.04, -0.034],
  [-0.1, 0.062, -0.05],
  [0, 0.082, -0.062],
  [0.1, 0.092, -0.066],
  [0.2, 0.088, -0.062],
  [0.28, 0.075, -0.052],
  // The melon, then the beak.
  [0.34, 0.06, -0.04],
  [0.38, 0.04, -0.03],
  [0.4, 0.018, -0.024],
  [0.47, 0.01, -0.012],
  [0.5, 0, -0.002],
];

/** Fins, as triangles: the dorsal fin swept back, a flipper, the two flukes. */
const FINS: Array<[Point, Point, Point]> = [
  [{ x: 0.12, y: 0.082 }, { x: -0.04, y: 0.07 }, { x: -0.08, y: 0.2 }],
  [{ x: 0.22, y: -0.05 }, { x: 0.13, y: -0.058 }, { x: 0.08, y: -0.145 }],
  [{ x: -0.36, y: 0.012 }, { x: -0.45, y: 0 }, { x: -0.52, y: 0.09 }],
  [{ x: -0.36, y: -0.012 }, { x: -0.45, y: 0 }, { x: -0.52, y: -0.08 }],
];

/** The shape's box in its own units. */
export const DOLPHIN_BOUNDS = { left: -0.52, right: 0.5, bottom: -0.15, top: 0.2 } as const;

function bodyAt(x: number): [number, number] | null {
  if (x < BODY[0][0] || x > BODY[BODY.length - 1][0]) return null;
  for (let i = 1; i < BODY.length; i += 1) {
    const [x1, top1, bottom1] = BODY[i];
    if (x > x1) continue;
    const [x0, top0, bottom0] = BODY[i - 1];
    const t = (x - x0) / (x1 - x0 || 1);
    return [top0 + (top1 - top0) * t, bottom0 + (bottom1 - bottom0) * t];
  }
  return null;
}

function inTriangle(p: Point, [a, b, c]: [Point, Point, Point]) {
  const side = (u: Point, v: Point) => (p.x - v.x) * (u.y - v.y) - (u.x - v.x) * (p.y - v.y);
  const d1 = side(a, b);
  const d2 = side(b, c);
  const d3 = side(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

/** Whether a point (in the shape's units) is inside the dolphin. */
export function insideDolphin(x: number, y: number): boolean {
  const body = bodyAt(x);
  if (body && y <= body[0] && y >= body[1]) return true;
  return FINS.some((fin) => inTriangle({ x, y }, fin));
}

/** A small seeded generator, so the same fish keep the same places. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * `count` places in the dolphin, two numbers each (x, y in its units).
 * A share of them on its outline, so the shape reads at a glance even
 * when the fish inside it are loose.
 */
export function dolphinPoints(count: number, seed = 7): Float32Array {
  const next = random(seed);
  const out = new Float32Array(count * 2);
  const { left, right, bottom, top } = DOLPHIN_BOUNDS;
  let i = 0;
  let guard = 0;
  while (i < count && guard < count * 400) {
    guard += 1;
    const x = left + next() * (right - left);
    const y = bottom + next() * (top - bottom);
    if (!insideDolphin(x, y)) continue;
    // On the outline: any of four steps a little way out leaves the shape.
    const step = 0.012;
    const edge = !insideDolphin(x + step, y) || !insideDolphin(x - step, y) || !insideDolphin(x, y + step) || !insideDolphin(x, y - step);
    // Inside points are kept only some of the time: the outline is thicker with fish.
    if (!edge && next() < 0.45) continue;
    out[i * 2] = x;
    out[i * 2 + 1] = y;
    i += 1;
  }
  return out;
}

/* ---------- the leap ---------- */

/** Where the dolphin is and how it lies: its centre (screen px), length (px), heading (radians, screen y down) and whether it faces left. */
export type DolphinPose = { x: number; y: number; length: number; heading: number; flip: boolean };

export type Leap = {
  /** Where it gathers, off the screen's edge, and where it dives in (the word's centre). */
  from: Point;
  to: Point;
  /** How far above the higher of the two the arc reaches, px. */
  rise: number;
  length: number;
  /** ms: gathering in place, then the leap, the last part of it the dive. */
  gather: number;
  leap: number;
};

/** Gathering, leaping, and gone into the word. */
export type LeapPhase = "gather" | "leap" | "in";

/** The arc's place and slope at s (0..1 along it), screen y down. */
function arc(leap: Leap, s: number) {
  const { from, to } = leap;
  const apex = Math.min(from.y, to.y) - leap.rise;
  // A parabola through both ends whose highest point is at `apex`:
  // y = apex + k (s - top)², its top nearer the higher end.
  const up = Math.sqrt(Math.max(1e-6, from.y - apex));
  const down = Math.sqrt(Math.max(1e-6, to.y - apex));
  const top = up / (up + down);
  const k = (up + down) ** 2;
  const x = from.x + (to.x - from.x) * s;
  const y = apex + k * (s - top) ** 2;
  const dx = to.x - from.x;
  const dy = 2 * k * (s - top);
  return { x, y, heading: Math.atan2(dy, dx) };
}

/** The leap's own clock: s along the arc, eased out of the water and into the dive. */
export function leapProgress(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  // Quick off the surface, slowing over the top, quick again into the word.
  return u < 0.5 ? 0.5 * (1 - Math.pow(1 - 2 * u, 1.6)) : 0.5 + 0.5 * Math.pow(2 * u - 1, 1.6);
}

/**
 * The dolphin at `elapsed` ms since the school set out. While gathering
 * it noses up toward the surface, already on the arc's first heading; in
 * the leap it follows the arc; over the last sixth it shrinks into the
 * word, so the fish come together where it is.
 */
export function dolphinAt(leap: Leap, elapsed: number): { pose: DolphinPose; phase: LeapPhase } {
  const flip = leap.to.x < leap.from.x;
  const start = arc(leap, 0);
  if (elapsed < leap.gather) {
    // Rising toward the surface along its first heading, slowly.
    const u = Math.max(0, elapsed / leap.gather);
    const back = (1 - u) * leap.length * 0.35;
    return {
      pose: {
        x: start.x - Math.cos(start.heading) * back,
        y: start.y - Math.sin(start.heading) * back,
        length: leap.length,
        heading: start.heading,
        flip,
      },
      phase: "gather",
    };
  }
  const t = (elapsed - leap.gather) / leap.leap;
  if (t >= 1) {
    return { pose: { x: leap.to.x, y: leap.to.y, length: leap.length * 0.12, heading: arc(leap, 1).heading, flip }, phase: "in" };
  }
  const s = leapProgress(t);
  const at = arc(leap, s);
  const dive = Math.max(0, Math.min(1, (s - 5 / 6) * 6));
  return {
    pose: { x: at.x, y: at.y, length: leap.length * (1 - 0.88 * dive * dive), heading: at.heading, flip },
    phase: "leap",
  };
}

/** When the dolphin is in the word: the end of the gather and the leap. */
export const leapEnds = (leap: Leap) => leap.gather + leap.leap;

/**
 * A fish's place, on the screen, for a point of the shape and the pose:
 * the body's wave swimming down it (more toward the tail), then turned,
 * mirrored for a dolphin facing left, and scaled.
 */
export function placeInPose(point: Point, pose: DolphinPose, time: number): Point {
  const tail = Math.max(0, Math.min(1, (0.2 - point.x) / 0.7));
  const wave = Math.sin(point.x * 9 - time * 7) * 0.03 * tail * tail;
  const lx = point.x;
  const ly = point.y + wave;
  // Facing left: mirrored across its own vertical, so its back stays up.
  const heading = pose.flip ? pose.heading - Math.PI : pose.heading;
  const mx = pose.flip ? -lx : lx;
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  // Its y is up; the screen's is down.
  const px = mx * pose.length;
  const py = -ly * pose.length;
  return { x: pose.x + px * c - py * s, y: pose.y + px * s + py * c };
}
