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

   Since 2026-12-06 (Chi: 手機版看不到海豚) the dolphin is seen more than
   once and more on a phone: it swims in and forms on the screen before
   it leaps; a tap on the card's word calls one; one leaps out of the
   Earth now and then; and one comes when the page is reached from inside
   the app, without the print. Those are made of part of the school
   (`share`), the rest keeping the Earth, and its fish join it and leave
   it in streams (dolphinJoin).

   And it moves as a real one does (Chi, 2026-12-06, after a film of
   spinner dolphins: 去研究真實海豚動作…要做就要做到最好). She chose:
   - Two leaps. The opening is a spinner's: it starts to turn under water,
     bursts out nearly upright, turns round its long axis, faster once in
     the air (as a spinner tucks in, its spin speeds up about 2.65 times:
     Fish & Nicastro, J Exp Biol 2006), and goes in on its side, a quarter
     turn past its last whole one. The others are arc leaps: out at an
     angle, body straight, head first back in.
   - A mother and her calf, the calf seven tenths her size, at her flank
     and a little behind, in step; its arc is lower, so it is in first.
   - A dolphin's stroke, not a fish's: the flukes beat up and down, the
     wave only in the last third of the body, the head steady, faster as
     it nears the surface; out of the water it holds still.
   - Real gravity: in the air the leap is ballistic, even across and
     falling as it should, and the body's pitch follows its flight, nose
     up as it leaves, level over the top, nose down going in.
   - Countershading: the fish making its back are dark, its belly pale
     (schoolSim.ts), so a turn shows.
   - Water as it leaves and goes in (splash.ts): a spray off it as it
     breaks the surface, falling back by the leap's own gravity; a crown,
     or a sheet when it goes in on its side; rings on the surface, and
     bubbles rising from where it went.

   The shape is drawn in its own units, a side view facing +x: the snout
   at x = 0.5, the flukes' tips at x = -0.52, y up, the body about 0.16
   deep. A fish's place in it is a point of its body in three dimensions:
   on the body's round surface, in the dorsal fin's plane, out on a
   flipper, or across the flat flukes. The body is bent by its arch and
   its stroke, turned round its long axis (its roll), then turned and
   scaled to its pose on the screen (placeInBody here, the same in
   schoolSim.ts on the GPU).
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
 * `count` places in the dolphin's outline, two numbers each (x, y in its
 * units, a side view). A share of them on its outline, so the shape reads
 * at a glance even when the fish inside it are loose.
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

/** How wide the body is across, for its depth (a dolphin's body is a little narrower than it is deep). */
const BREADTH = 0.86;

/**
 * Each place in the dolphin as a point of its body, four numbers each: x
 * along it; up (y) and across (z) from its long axis; and the axis's own
 * height there. From the side view (dolphinPoints): a body point lies on
 * the body's surface, on this side or the far one; the dorsal fin is thin
 * and upright; a flipper reaches out and down from a side; the flukes are
 * flat, so the side view's upper and lower fluke are one reaching to each
 * side, and a dolphin seen from the side shows them edge on.
 */
export function dolphinBodyPoints(count: number, seed = 7): Float32Array {
  const flat = dolphinPoints(count, seed);
  const next = random(seed * 31 + 5);
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const x = flat[i * 2];
    const y = flat[i * 2 + 1];
    const side = next() < 0.5 ? -1 : 1;
    const body = bodyAt(x);
    let axis = 0;
    let up = y;
    let across = 0;
    if (body && y <= body[0] && y >= body[1]) {
      axis = (body[0] + body[1]) / 2;
      const half = Math.max(1e-4, (body[0] - body[1]) / 2);
      up = y - axis;
      const v = Math.max(-1, Math.min(1, up / half));
      across = side * half * BREADTH * Math.sqrt(1 - v * v);
    } else if (inTriangle({ x, y }, FINS[0])) {
      // The dorsal fin, from the back at its root.
      const root = bodyAt(Math.min(0.12, Math.max(-0.08, x)));
      axis = root ? (root[0] + root[1]) / 2 : 0;
      up = y - axis;
      across = (next() - 0.5) * 0.006;
    } else if (inTriangle({ x, y }, FINS[1])) {
      // A flipper, out from a side and down.
      const root = bodyAt(Math.min(0.22, Math.max(0.08, x)));
      axis = root ? (root[0] + root[1]) / 2 : 0;
      const half = root ? (root[0] - root[1]) / 2 : 0.06;
      up = y - axis;
      across = side * (half * BREADTH + (-half - up) * 0.7);
    } else {
      // The flukes: flat, out to each side from the tail's axis.
      axis = 0;
      across = y * 1.1;
      up = Math.abs(y) * 0.1;
    }
    out.set([x, up, across, axis], i * 4);
  }
  return out;
}

/* ---------- the leap ---------- */

/** Where the dolphin is and how it lies: its centre (screen px), length (px), heading (radians, screen y down) and whether it faces left. */
export type DolphinPose = { x: number; y: number; length: number; heading: number; flip: boolean };

/** Its body as it moves: turned round its long axis (radians), arched (+, back up) or bent (-), and its stroke (how hard, 0..1, and where in its beat, radians). */
export type DolphinMotion = { roll: number; flex: number; stroke: number; beat: number };

export type Leap = {
  /** Where it leaves the water, and where it dives in (the word's centre). */
  from: Point;
  to: Point;
  /** How far above the higher of the two the arc reaches, px. */
  rise: number;
  length: number;
  /** ms: swimming in to where it leaves the water, then in the air (and the dive at its end). */
  gather: number;
  leap: number;
  /** Px it swims in along its first heading while it gathers, so it is seen forming. */
  approach?: number;
  /** Whole turns round its long axis in the air, a spinner's leap; none, an arc leap. It goes in on its side. */
  spins?: number;
  /** ms after the flight sets out that this one does (a calf in step with its mother: none). */
  delay?: number;
  /** The sea's surface it goes back into, px (the card's top edge), where it splashes. */
  surface?: number;
};

/** Gathering, in the air, and gone into the word. */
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
  return { x, y, heading: Math.atan2(dy, dx), top, k, apex };
}

/** Its back a little toward us: a three-quarter view, so the flukes show and the dorsal fin stands. */
export const BASE_ROLL = 0.42;
/** Fluke beats a second as it swims in, and at the surface (a dolphin's cruise and sprint). */
const BEAT_FROM_HZ = 1.6;
const BEAT_TO_HZ = 3.2;
/** As a spinner tucks in in the air its spin speeds up (Fish & Nicastro 2006: 2.65 on film). */
export const AIR_SPIN_GAIN = 2.65;
/** How soon in the air it has tucked in, as a share of the leap. */
const TUCK = 0.15;

/** ∫₀ˢ smoothstep(0, TUCK, x) dx. */
function tucked(s: number) {
  if (s >= TUCK) return s - TUCK / 2;
  const u = s / TUCK;
  return TUCK * (u * u * u - (u * u * u * u) / 2);
}

/** For a spinner: its spin at the surface (radians a second), so it goes in on its side after its turns. */
function surfaceSpin(leap: Leap) {
  const spins = leap.spins ?? 0;
  if (spins <= 0) return 0;
  const air = leap.leap / 1000;
  const gather = leap.gather / 1000;
  // Under water it spins up over the last 40% of its swim in (0.2 g w0),
  // then in the air w0 (s + (gain - 1) tucked(s)) T.
  const total = spins * Math.PI * 2 + Math.PI / 2;
  return total / (0.2 * gather + air * (1 + (AIR_SPIN_GAIN - 1) * tucked(1)));
}

/** Its sprint up to the surface, s, from a cruise, px/s. */
const SPRINT = 0.34;
const CRUISE = 60;

/**
 * How far it is from where it leaves the water, px, `t` s into its swim
 * in of `g` s: it comes in from about `back` px away, slowing to a cruise,
 * then sprints for the surface and leaves it at `exit` px/s, so the leap
 * goes on from the swim at the same speed (a dolphin that stopped below
 * the surface and then flew would leave its fish behind, 2026-12-06).
 */
export function swimIn(t: number, g: number, back: number, exit: number): number {
  if (t >= g) return 0;
  const sprint = Math.min(SPRINT, g * 0.5);
  const glide = g - sprint;
  const run = ((CRUISE + exit) / 2) * sprint;
  const first = Math.max(0, (2 * Math.max(0, back - run)) / Math.max(1e-3, glide) - CRUISE);
  if (t >= glide) {
    const w = t - glide;
    return CRUISE * (sprint - w) + ((exit - CRUISE) / (2 * sprint)) * (sprint * sprint - w * w);
  }
  const u = Math.max(0, t);
  return run + first * (glide - u) + ((CRUISE - first) / (2 * glide)) * (glide * glide - u * u);
}

/** Where it is in its beat, radians, `t` s into its swim in: quickening from cruise to sprint. */
function beatAt(leap: Leap, t: number) {
  const g = Math.max(1e-3, leap.gather / 1000);
  const u = Math.min(t, g);
  const swum = 2 * Math.PI * (BEAT_FROM_HZ * u + ((BEAT_TO_HZ - BEAT_FROM_HZ) * u * u) / (2 * g));
  return swum + 2 * Math.PI * BEAT_TO_HZ * Math.max(0, t - g);
}

/**
 * The dolphin at `elapsed` ms since its flight set out: where it is, how
 * its body moves, and which part of the leap it is in. Swimming in, it
 * noses up toward the surface along the arc's first heading, gliding then
 * sprinting, beating harder and faster (and a spinner starts to turn); in the air it follows
 * the arc at an even pace across, as anything thrown does, its body still
 * but for a last stroke as it leaves, arched over the top; over the last
 * sixth it shrinks into the word, going deep.
 */
export function dolphinMoving(leap: Leap, elapsed: number): { pose: DolphinPose; motion: DolphinMotion; phase: LeapPhase } {
  const t = elapsed - (leap.delay ?? 0);
  const flip = leap.to.x < leap.from.x;
  const start = arc(leap, 0);
  const w0 = surfaceSpin(leap);
  const gather = leap.gather / 1000;
  const spunUp = 0.2 * gather * w0;
  if (t < leap.gather) {
    const u = Math.max(0, t / leap.gather);
    const T = leap.leap / 1000;
    const exit = Math.hypot((leap.to.x - leap.from.x) / T, (2 * start.k * -start.top) / T);
    const back = swimIn(Math.max(0, t) / 1000, gather, leap.length * 0.35 + (leap.approach ?? 0), exit);
    const k = Math.max(0, (u - 0.6) / 0.4);
    return {
      pose: {
        x: start.x - Math.cos(start.heading) * back,
        y: start.y - Math.sin(start.heading) * back,
        length: leap.length,
        heading: start.heading,
        flip,
      },
      motion: { roll: BASE_ROLL + w0 * 0.4 * gather * 0.5 * k * k, flex: 0, stroke: 0.55 + 0.45 * u, beat: beatAt(leap, Math.max(0, t) / 1000) },
      phase: "gather",
    };
  }
  const air = t - leap.gather;
  const s = air / leap.leap;
  const T = leap.leap / 1000;
  const rollAt = (v: number) => BASE_ROLL + spunUp + w0 * T * (v + (AIR_SPIN_GAIN - 1) * tucked(v));
  if (s >= 1) {
    return {
      pose: { x: leap.to.x, y: leap.to.y, length: leap.length * 0.12, heading: arc(leap, 1).heading, flip },
      motion: { roll: rollAt(1), flex: 0, stroke: 0, beat: beatAt(leap, t / 1000) },
      phase: "in",
    };
  }
  const at = arc(leap, s);
  const dive = Math.max(0, Math.min(1, (s - 5 / 6) * 6));
  return {
    pose: { x: at.x, y: at.y, length: leap.length * (1 - 0.88 * dive * dive), heading: at.heading, flip },
    motion: {
      roll: rollAt(s),
      // Arched over the top, as a dolphin carries itself through the air.
      flex: 0.22 * Math.sin(Math.PI * s),
      // One last beat as it leaves the water, then still.
      stroke: Math.exp(-air / 140),
      beat: beatAt(leap, t / 1000),
    },
    phase: "leap",
  };
}

/** The dolphin's place and phase alone (dolphinMoving). */
export function dolphinAt(leap: Leap, elapsed: number): { pose: DolphinPose; phase: LeapPhase } {
  const { pose, phase } = dolphinMoving(leap, elapsed);
  return { pose, phase };
}

/** When the dolphin is in the word: the end of the gather and the leap. */
export const leapEnds = (leap: Leap) => (leap.delay ?? 0) + leap.gather + leap.leap;

/**
 * Its calf, at her side, the same leap in small: seven tenths her size,
 * leaving the water a little behind her and going in a little before her
 * on a lower arc inside hers, a moment sooner, so the two read as two
 * and as a pair (an arc on hers would merge with her into one long body,
 * 2026-12-06).
 */
export function calfOf(leap: Leap): Leap {
  const dir = Math.sign(leap.to.x - leap.from.x) || 1;
  return {
    ...leap,
    from: { x: leap.from.x - dir * leap.length * 0.16, y: leap.from.y + leap.length * 0.04 },
    to: { x: leap.to.x - dir * leap.length * 0.34, y: leap.to.y + 6 },
    rise: leap.rise * 0.62,
    length: leap.length * 0.7,
    leap: leap.leap * 0.86,
  };
}

/** A velocity, px a second, screen y down. */
export type Velocity = { x: number; y: number };

/**
 * When, in ms since the flight set out, it leaves the water (and how fast,
 * which way), comes down through the surface if it goes into one (where,
 * and how fast), and is in; and the gravity its flight falls by, px/s²,
 * which the water it throws up falls by too (splash.ts).
 */
export function leapMoments(leap: Leap): {
  out: number;
  leaving: Velocity;
  through: { at: number; x: number; velocity: Velocity } | null;
  in: number;
  gravity: number;
} {
  const out = (leap.delay ?? 0) + leap.gather;
  const { top, k, apex } = arc(leap, 0);
  const T = Math.max(1e-3, leap.leap / 1000);
  const velocity = (s: number): Velocity => ({ x: (leap.to.x - leap.from.x) / T, y: (2 * k * (s - top)) / T });
  let through: { at: number; x: number; velocity: Velocity } | null = null;
  if (leap.surface !== undefined) {
    const below = leap.surface - apex;
    if (below > 0) {
      const s = top + Math.sqrt(below / k);
      if (s <= 1) through = { at: out + s * leap.leap, x: leap.from.x + (leap.to.x - leap.from.x) * s, velocity: velocity(s) };
    }
  }
  return { out, leaving: velocity(0), through, in: leapEnds(leap), gravity: (2 * k) / (T * T) };
}

const smooth = (u: number) => {
  const v = Math.max(0, Math.min(1, u));
  return v * v * (3 - 2 * v);
};

/**
 * How much of its share of the school is in the dolphin, 0..1, `elapsed`
 * ms after it set out: its fish join it in streams over `joinMs` (0: they
 * are in it from the start, as when the school swims in as one), and
 * leave it as a splash out of the word over `releaseMs` once it is in.
 */
export function dolphinJoin(leap: Leap, elapsed: number, joinMs: number, releaseMs: number): number {
  const end = leapEnds(leap);
  if (elapsed >= end) return 1 - smooth((elapsed - end) / Math.max(1, releaseMs));
  if (joinMs <= 0) return 1;
  return smooth(elapsed / joinMs);
}

/** A point of the body (dolphinBodyPoints: x, up, across, axis) as it moves. */
export type BodyPoint = { x: number; up: number; across: number; axis: number };

/**
 * A fish's place, on the screen, for a point of the body (and how near,
 * px toward the viewer): the body arched and its stroke travelling down
 * the last third, up and down; turned round its long axis; mirrored for a
 * dolphin facing left; turned to its heading and scaled. The same as
 * `dolphinTarget` in schoolSim.ts.
 */
export function placeInBody(point: BodyPoint, pose: DolphinPose, motion: DolphinMotion): Point & { z: number } {
  const tail = Math.max(0, Math.min(1, (0.15 - point.x) / 0.67));
  const bend = -motion.flex * point.x * point.x * 0.7 + motion.stroke * 0.1 * tail * tail * Math.sin(motion.beat + point.x * 4.5);
  const c = Math.cos(motion.roll);
  const s = Math.sin(motion.roll);
  const up = point.axis + bend + point.up * c - point.across * s;
  const near = point.up * s + point.across * c;
  const heading = pose.flip ? pose.heading - Math.PI : pose.heading;
  const mx = pose.flip ? -point.x : point.x;
  const ch = Math.cos(heading);
  const sh = Math.sin(heading);
  // Its y is up; the screen's is down.
  const px = mx * pose.length;
  const py = -up * pose.length;
  return { x: pose.x + px * ch - py * sh, y: pose.y + px * sh + py * ch, z: near * pose.length };
}
