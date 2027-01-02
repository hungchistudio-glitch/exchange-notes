import { cjkSansFor } from "@/lib/fonts/cjkFaces";
import type { Constellation } from "@/lib/shop/constellations";
import type { ShowSight } from "@/lib/yumi3d/scene";
import { BEATS, TIMES, WAITS, type Show } from "@/lib/yumi3d/souls/shows";

import { back, burst, chance, clamp, ease, floorSign, flutter, ghost, glowOf, hump, lin, mist, mix, moonlight, note, out, puff, rgba, rings, shade, stamp, star, TAU, type Rgb, type Tone } from "./art";

/* =========================================================
   The seven scenes (Chi, 2027-01-01: 指尖相觸 · 花瓣龍捲 · 穿過 Yumi 的圓環 ·
   影帝裝死 · 音符變成你的字 · 結界展開 · 星座)

   Each is two drawings round the same moment of the 3D: what is behind Yumi
   and her little one, and what is before them. Where they are on the screen
   is asked of the scene every frame (`sight`), so a petal goes round a fox
   as it does round a whale, and the light follows the camera.

   `T` is the clock everything here runs on: the show's seconds and those it
   has waited, so nothing stands still while it waits for the reader. `u` is
   a pixel at the size these were first drawn, an animal 260 tall.
   ========================================================= */

export type SongWord = { text: string; lang: string };
export type Frame = {
  W: number;
  H: number;
  T: number;
  s: number;
  sight: ShowSight;
  u: number;
  pet: string;
  tone: Tone;
  /** In Yumi Cosmic, where it is night before anything begins. */
  night: boolean;
  /** How dark it is behind them now, 0..1. */
  dark: number;
  /** Drawn once, for a reader who asked for no motion or a phone with no 3D. */
  still: boolean;
  words: readonly SongWord[];
  sign: Constellation | null;
  /** How much the reader's finger (or its own good manners) has its hand, 0..1, eased. */
  held: number;
  /** When its hand was taken, and each time it was shaken, in `T`; -1 for not yet. */
  took: number;
  shakes: readonly number[];
  /** Where it was caught, and when. */
  caught: { x: number; y: number; at: number } | null;
};
type Ctx = CanvasRenderingContext2D;
type Scene = {
  /** How far night falls for it on a pale page, 0..1. */
  veil?: (f: Frame) => number;
  behind: (c: Ctx, f: Frame) => void;
  before: (c: Ctx, f: Frame) => void;
};

const colour = (f: Frame) => (f.dark > 0.5 ? f.tone.light : f.tone.ink);
const lit = (f: Frame) => f.dark > 0.5;
const ground = (f: Frame) => f.sight.foot.y;
/** Its own shade, smaller and fainter the higher it is. */
function underIt(c: Ctx, f: Frame, a = 0.26) {
  const { sight } = f, up = clamp((ground(f) - sight.now.y - sight.h * 1.05) / (sight.h * 2));
  shade(c, sight.foot.x, ground(f), Math.max(30, Math.min(sight.w, sight.h * 1.1)) * (1.15 - 0.5 * up), a * (1 - 0.7 * up) * sight.on ** 3);
}
/** Night over the page, bluer the less of it there is (a little navy on a pale page is only grey), and her light in it, so that she is not black on black. */
export function dusk(c: Ctx, f: Frame, n: number) {
  if (n <= 0.004) return;
  const a = (f.night ? 0.5 : 1) * n, g = c.createLinearGradient(0, 0, 0, f.H), deep = f.night ? 1 : ease(0.1, 0.95, n);
  const sky = (from: Rgb, to: Rgb) => rgba([Math.round(mix(from[0], to[0], deep)), Math.round(mix(from[1], to[1], deep)), Math.round(mix(from[2], to[2], deep))], a);
  g.addColorStop(0, sky([52, 84, 176], [10, 15, 44]));
  g.addColorStop(0.62, sky([76, 112, 204], [20, 27, 66]));
  g.addColorStop(1, sky([104, 138, 222], [34, 42, 88]));
  c.fillStyle = g;
  c.fillRect(0, 0, f.W, f.H);
  if (f.night || f.still) return;
  const { her } = f.sight;
  stamp(c, moonlight(), her.x, her.y, her.r * 4.4, { a: 0.42 * n, add: true });
  stamp(c, moonlight(), f.sight.foot.x, ground(f), f.sight.w * 5, { a: 0.3 * n, add: true, sy: 0.22 });
}
function twinkle(c: Ctx, f: Frame, a: number, low: number) {
  if (a <= 0.01) return;
  for (let i = 0; i < 40; i += 1) stamp(c, moonlight(), chance(i) * f.W, chance(i + 70) * low, 4 + chance(i + 9) * 7, { a: a * (0.35 + 0.45 * Math.sin(f.T * (1 + chance(i + 3) * 2) + i)), add: true });
}

// ------------------------------------------------- 1 指尖相觸

/** Where the reader's finger goes: the end of what it holds out. */
export const handAt = ({ hand, now, w, h }: ShowSight) => hand ?? { x: now.x + w * 0.7, y: now.y - h * 0.1 };
const offered = (f: Frame) => ease(0.75, 1.3, f.s) * (1 - ease(TIMES.hand.down, TIMES.hand.lowered - 0.1, f.s));

const hand: Scene = {
  behind(c, f) {
    underIt(c, f);
    const at = handAt(f.sight), up = offered(f);
    stamp(c, glowOf(f.tone, lit(f)), at.x, at.y, (150 + 50 * f.held) * f.u, { a: up * (0.35 + 0.55 * f.held), add: lit(f) });
  },
  before(c, f) {
    const at = handAt(f.sight), up = offered(f), ink = colour(f), r = Math.max(25, 21 * f.u), asks = up * (1 - f.held);
    // The ring of light: here. It breathes, and sends itself out, until somebody comes.
    if (asks > 0.01) {
      for (let i = 0; i < 2; i += 1) {
        const q = (f.T * 0.8 + i * 0.5) % 1;
        c.strokeStyle = rgba(ink, 0.6 * asks * (1 - q));
        c.lineWidth = 2;
        c.beginPath();
        c.arc(at.x, at.y, r * (1 + q * 1.15), 0, TAU);
        c.stroke();
      }
      c.fillStyle = `rgba(255,255,255,${(0.3 * asks).toFixed(3)})`;
      c.strokeStyle = rgba(ink, 0.95 * asks);
      c.lineWidth = 3;
      c.beginPath();
      c.arc(at.x, at.y, r * (1 + 0.05 * Math.sin(f.T * 4)), 0, TAU);
      c.fill();
      c.stroke();
      // Nobody yet: a fingertip comes and shows how.
      const waiting = f.T - WAITS.hand!.at - 0.9;
      if (f.took < 0 && waiting > 0 && !f.still) {
        const q = (waiting % 2.1) / 2.1, near = ease(0, 0.42, q), a = ease(0, 0.14, q) * (1 - ease(0.72, 0.92, q)), down = hump(0.38, 0.72, q);
        const x = at.x + (1 - near) * 54, y = at.y + (1 - near) * 66 + 7 * Math.sin(Math.PI * 4 * lin(0.45, 0.72, q));
        c.fillStyle = `rgba(255,255,255,${(0.72 * a).toFixed(3)})`;
        c.strokeStyle = `rgba(13,27,46,${(0.75 * a).toFixed(3)})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x, y, 15 - 3 * down, 0, TAU);
        c.fill();
        c.stroke();
      }
    }
    if (f.took < 0) return;
    const gone = f.T - f.took;
    stamp(c, glowOf(f.tone, lit(f)), at.x, at.y, 96 * f.u, { a: 0.9 * f.held, add: lit(f) });
    rings(c, at.x, at.y, gone, { r: 118 * f.u, colour: ink, count: 4 });
    burst(c, f.tone, at.x, at.y, gone, { count: 24, speed: 104 * f.u, size: 15 * f.u });
    f.shakes.forEach((when, i) => {
      rings(c, at.x, at.y, f.T - when, { r: 62 * f.u, colour: ink, count: 1, life: 0.6, width: 2 });
      burst(c, f.tone, at.x, at.y, f.T - when, { count: 6, seed: 30 + i * 9, speed: 56 * f.u, life: 1.1, size: 11 * f.u });
    });
  },
};

// ------------------------------------------------- 2 花瓣龍捲

const PIECES = 120;
/** The pieces of its matter that go up round it: those on the far side first, then those on the near. */
function whirl(c: Ctx, f: Frame, near: boolean) {
  const { T: t, sight, u } = f, { burst: END } = TIMES.spin, x = sight.foot.x, low = ground(f), tall = Math.min(sight.h * 2.3, low + 20), wide = Math.min(sight.w * 0.9, f.W * 0.36);
  for (let i = 0; i < PIECES; i += 1) {
    const born = 0.5 + chance(i) * 1.95;
    if (t < born) continue;
    const held = Math.min(t, END), up = lin(born, born + 1.5, held) ** 0.9, fly = out(lin(END, END + 1, t)) * (60 + 110 * chance(i + 31)) * u, after = Math.max(0, t - END);
    const a = chance(i + 7) * TAU + held * 6.2 + after * 0.8 - up * 1.8, depth = Math.sin(a);
    if (depth >= 0 !== near) continue;
    const r = wide * (0.78 + 0.5 * up) + 8 * u * Math.sin(i + t * 3) + fly;
    flutter(c, f.tone, x + Math.cos(a) * r, low - 6 - up * tall + depth * r * 0.27 + (46 * after * after - 10 * after) * u, (9 + chance(i + 3) * 10) * u, i, t, lin(0, 0.15, t - born) * (1 - ease(END + 0.85, END + 1.45, t)) * (near ? 1 : 0.85));
  }
}
function wind(c: Ctx, f: Frame, near: boolean) {
  const { T: t, sight } = f, a = ease(0.6, 1.2, t) * (1 - ease(TIMES.spin.burst - 0.15, TIMES.spin.burst + 0.15, t));
  if (a <= 0) return;
  const low = ground(f), wide = Math.min(sight.w * 0.9, f.W * 0.36), broad = f.tone.matter === "drop" || f.tone.matter === "flame";
  c.lineCap = "round";
  for (let i = 0; i < 7; i += 1) {
    const q = (i / 7 + t * 0.45) % 1, r = wide * (0.85 + 0.5 * q);
    c.strokeStyle = rgba(colour(f), (broad ? 0.3 : 0.42) * a * Math.sin(Math.PI * q));
    c.lineWidth = (broad ? 9 : 2.4) * f.u * (near ? 1 : 0.7);
    c.beginPath();
    c.ellipse(sight.foot.x, low - 6 - q * sight.h * 2.2, r, r * 0.27, 0, near ? 0.15 : Math.PI + 0.1, near ? Math.PI - 0.4 : TAU - 0.5);
    c.stroke();
  }
}
const spin: Scene = {
  behind(c, f) {
    const { T: t, sight } = f, on = ease(0.5, 1.4, t) * (1 - ease(TIMES.spin.burst, TIMES.spin.burst + 0.7, t));
    underIt(c, f);
    stamp(c, glowOf(f.tone, lit(f)), sight.now.x, sight.now.y, sight.h * 3.4, { a: 0.7 * on + 0.5 * hump(TIMES.spin.burst - 0.1, TIMES.spin.burst + 0.6, t), add: lit(f) });
    wind(c, f, false);
    whirl(c, f, false);
  },
  before(c, f) {
    wind(c, f, true);
    whirl(c, f, true);
    rings(c, f.sight.foot.x, ground(f), f.T - TIMES.spin.burst, { flat: 0.27, r: 200 * f.u, colour: colour(f), width: 4 });
    burst(c, f.tone, f.sight.now.x, f.sight.now.y, f.T - TIMES.spin.burst, { count: 20, seed: 300, speed: 190 * f.u, size: 17 * f.u, life: 1.3 });
  },
};

// ------------------------------------------------- 3 穿過 Yumi 的圓環

const { through: THROUGH, land: LAND, home: HOME } = TIMES.flip;
const lightUp = (t: number) => (t > THROUGH - 0.06 ? Math.exp(-(t - THROUGH + 0.06) * 1.7) : 0) * (1 - ease(HOME - 0.2, HOME + 0.2, t));
const arc = (c: Ctx, { her }: ShowSight, r: number) => { c.beginPath(); c.ellipse(her.x, her.y, her.r * r * Math.max(0.2, her.squeeze), her.r * r, 0, 0.68, TAU - 0.68); };
const flip: Scene = {
  veil: f => 0.72 * ease(0.1, 0.9, f.s) * (1 - ease(HOME - 0.5, HOME + 0.4, f.s)),
  behind(c, f) {
    const { her } = f.sight, glow = lightUp(f.s), ready = ease(0.5, 1, f.s) * (1 - ease(THROUGH, THROUGH + 0.3, f.s));
    stamp(c, lit(f) || f.dark > 0.15 ? moonlight() : glowOf(f.tone, false), her.x, her.y, her.r * 4.6, { a: 0.35 * ready + 0.95 * glow, add: f.dark > 0.15 });
    if (f.s > LAND - 0.3) underIt(c, f, 0.3);
  },
  before(c, f) {
    const { s, sight, u } = f, { her } = sight, glow = lightUp(s), bright = f.dark > 0.2;
    // Lit all the way round as it goes through, and the light thrown off it.
    if (glow > 0.02) {
      c.save();
      if (bright) c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      for (const [wide, k] of [[0.2, 0.28], [0.1, 0.45], [0.03, 1]] as const) {
        c.strokeStyle = bright ? `rgba(188,214,255,${(glow * k).toFixed(3)})` : rgba(f.tone.ink, glow * k * 0.8);
        c.lineWidth = her.r * wide;
        arc(c, sight, 1);
        c.stroke();
      }
      c.restore();
      // It is before her now, and no light lies over it.
      if (s > THROUGH) {
        c.save();
        c.globalCompositeOperation = "destination-out";
        c.translate(sight.now.x, sight.now.y);
        c.scale(Math.max(1, sight.w * 0.95), Math.max(1, sight.h * 1.05));
        const hole = c.createRadialGradient(0, 0, 0.55, 0, 0, 1);
        hole.addColorStop(0, "rgba(0,0,0,1)");
        hole.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = hole;
        c.beginPath();
        c.arc(0, 0, 1, 0, TAU);
        c.fill();
        c.restore();
      }
      for (let i = 0; i < 26; i += 1) {
        const a = 0.72 + (i / 26) * (TAU - 1.44), far = her.r + Math.max(0, s - THROUGH) * (60 + 150 * chance(i)) * u;
        const x = her.x + Math.cos(a) * far * Math.max(0.3, her.squeeze), y = her.y + Math.sin(a) * far;
        if (bright) stamp(c, star(), x, y, (22 * glow + 4) * u, { a: glow, rot: i, add: true });
        else flutter(c, f.tone, x, y, (16 * glow + 3) * u, i, s, glow);
      }
    }
    // What it brought with it comes at the reader, and grows as it comes.
    for (let i = 0; i < 46; i += 1) {
      const k = (s - THROUGH) / 1.5;
      if (k <= 0 || k >= 1) break;
      const a = chance(i) * TAU, v = (30 + 230 * chance(i + 8) * out(k)) * u;
      flutter(c, f.tone, her.x + Math.cos(a) * v, her.y + Math.sin(a) * v * 0.9 + 80 * k * k * u, (8 + 22 * k * chance(i + 2)) * u, i, s, 1 - ease(0.5, 1, k));
    }
    rings(c, sight.foot.x, sight.foot.y, s - LAND, { r: 190 * u, flat: 0.26, colour: colour(f), width: 4 });
    burst(c, f.tone, sight.foot.x, sight.foot.y - 8, s - LAND, { count: 20, seed: 90, speed: 130 * u, up: 14, fall: 60, life: 1.3, size: 14 * u });
  },
};

// ------------------------------------------------- 4 影帝裝死

const { thump: THUMP, ghost: GHOST, caught: CAUGHT, up: UP } = TIMES.doze;
const doze: Scene = {
  veil: f => 0.3 * ease(THUMP, GHOST + 0.4, f.s) * (1 - ease(CAUGHT, UP, f.s)),
  behind(c, f) { underIt(c, f); },
  before(c, f) {
    const { s, T, sight, u } = f, ink = colour(f), low = ground(f);
    // Down it comes, and the dust with it.
    const dust = s - THUMP;
    if (dust > 0 && dust < 0.8) for (let i = 0; i < 16; i += 1) {
      const side = i % 2 ? 1 : -1, far = sight.w * (0.35 + 0.75 * chance(i) * out(dust / 0.8) + 0.5 * out(dust / 0.8));
      stamp(c, puff(), sight.foot.x + side * far, low - (4 + chance(i + 3) * 34 * out(dust / 0.8)) * u, (26 + 46 * chance(i + 8) + 40 * dust) * u, { a: 0.75 * (1 - dust / 0.8), sy: 0.7 });
    }
    // Its soul goes up, and looks down at the rest of it. Caught, it is back in a wink.
    const gone = ease(GHOST, GHOST + 0.9, s), home = ease(CAUGHT - 0.06, CAUGHT + 0.24, s);
    if (s > GHOST && home < 1) {
      const size = Math.max(0.8, 1.15 * u), top = Math.max(90 * size, sight.now.y - sight.h * 1.05 - 52 * size);
      ghost(c, f.pet, f.tone,
        mix(mix(sight.now.x, sight.middle.x + sight.w * 0.12 + 8 * Math.sin(T * 1.3) * u, gone), sight.now.x, home),
        mix(mix(sight.now.y, top + Math.sin(T * 2) * 7 * u, gone), sight.now.y, home),
        mix(0.45, 1, gone) * size * (1 - home * 0.6), T, gone * (1 - home * 0.9) * 0.97, home > 0.02, f.dark > 0.5);
    }
    // Is it asleep? A finger would say.
    if (sight.waiting && !f.still) {
      const head = sight.head, r = Math.max(24, head.r * 0.9);
      for (let i = 0; i < 2; i += 1) {
        const q = (T * 0.75 + i * 0.5) % 1;
        c.strokeStyle = rgba(ink, 0.75 * (1 - q));
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(head.x, head.y, r * (0.8 + q * 0.7), 0, TAU);
        c.stroke();
      }
    }
    if (f.caught) rings(c, f.caught.x, f.caught.y, T - f.caught.at, { count: 2, r: 76, life: 0.7, colour: ink });
    if (s > CAUGHT && s < CAUGHT + 0.55) {
      const k = back(lin(CAUGHT, CAUGHT + 0.24, s)) * Math.max(0.9, u);
      c.save();
      c.translate(Math.max(26, sight.now.x - sight.w * 0.95), Math.max(64, sight.now.y - sight.h * 0.62));
      c.scale(k, k);
      c.rotate(-0.12);
      c.globalAlpha *= 1 - ease(CAUGHT + 0.35, CAUGHT + 0.55, s);
      c.fillStyle = rgba(ink, 1);
      c.strokeStyle = "rgba(255,255,255,.96)";
      c.lineWidth = 7;
      for (const part of [() => c.roundRect(-6, -36, 12, 35, 6), () => c.arc(0, 12, 7, 0, TAU)]) { c.beginPath(); part(); c.stroke(); c.fill(); }
      c.restore();
    }
    burst(c, f.tone, sight.now.x, sight.now.y, s - CAUGHT - 0.2, { count: 26, seed: 60, speed: 150 * u, life: 1.5, size: 15 * u });
    rings(c, sight.foot.x, low, s - UP, { r: 120 * u, flat: 0.26, colour: ink, count: 2 });
  },
};

// ------------------------------------------------- 5 音符變成你的字

const { from: SUNG, beat: BEAT } = TIMES.sing;
/** How long one word is on its way, from its mouth to the edge. */
const ON_ITS_WAY = 3.9;
const ROWS = [0.9, -0.9, 0.5, -0.5, 1, -0.8, 0.4, -1, 0.8, -0.4] as const;
/**
 * Where the song goes: out of its mouth to one side, back over the two of
 * them, and away. Even in its going (a cubic alone hurries through its
 * middle), and `across` is measured across the way it goes, so five lines
 * stay a staff round every bend.
 */
function songline(f: Frame) {
  const { mouth } = f.sight, { W, H } = f, steps = 44;
  const [a, b, to] = f.still
    ? [{ x: W * 1.5, y: mouth.y + H * 0.2 }, { x: -W * 0.7, y: H * 0.68 }, { x: W + 46, y: H * 0.8 }]
    : [{ x: W * 1.7, y: mouth.y }, { x: -W * 0.9, y: H * 0.2 }, { x: W + 46, y: H * 0.11 }];
  const points: Array<{ x: number; y: number; far: number }> = [];
  for (let i = 0; i <= steps; i += 1) {
    const q = i / steps, k = 1 - q, wave = Math.sin(q * 9 - f.T * 2.1) * 8 * ease(0.05, 0.35, q);
    const x = k * k * k * mouth.x + 3 * k * k * q * a.x + 3 * k * q * q * b.x + q * q * q * to.x, y = k * k * k * mouth.y + 3 * k * k * q * a.y + 3 * k * q * q * b.y + q * q * q * to.y + wave;
    const last = points[i - 1];
    points.push({ x, y, far: last ? last.far + Math.hypot(x - last.x, y - last.y) : 0 });
  }
  const length = points[steps].far;
  return (q: number, across: number) => {
    const want = clamp(q) * length;
    let i = 1;
    while (i < steps && points[i].far < want) i += 1;
    const from = points[i - 1], next = points[i], k = (want - from.far) / (next.far - from.far || 1), before = points[Math.max(0, i - 2)], after = points[Math.min(steps, i + 1)];
    const dx = after.x - before.x, dy = after.y - before.y, l = Math.hypot(dx, dy) || 1, off = across * ease(0.01, 0.14, q);
    return { x: mix(from.x, next.x, k) + (-dy / l) * off, y: mix(from.y, next.y, k) + (dx / l) * off };
  };
}
const sing: Scene = {
  veil: f => 0.86 * ease(0, 0.7, f.s) * (1 - ease(TIMES.sing.end - 0.7, TIMES.sing.end - 0.1, f.s)),
  behind(c, f) {
    twinkle(c, f, Math.max(0, f.dark - 0.2), f.H * 0.6);
    underIt(c, f, 0.4);
  },
  before(c, f) {
    const { T: t, sight, u } = f, show = ease(0.35, 1, t) * (1 - ease(TIMES.sing.end - 0.9, TIMES.sing.end - 0.3, t)), dark = f.dark > 0.3;
    const gap = Math.max(6, 7.5 * u), reach = ease(0.35, 1.9, t), along = songline(f);
    c.save();
    if (dark) c.globalCompositeOperation = "lighter";
    c.lineWidth = 1.5;
    c.strokeStyle = dark ? `rgba(190,212,255,${(0.75 * show).toFixed(3)})` : rgba(f.tone.ink, 0.5 * show);
    for (let j = -2; j <= 2; j += 1) {
      c.beginPath();
      for (let i = 1; i <= 46 * reach; i += 1) { const at = along(i / 46, j * gap); c.lineTo(at.x, at.y); }
      c.stroke();
    }
    c.restore();
    for (let i = 0; i < Math.min(BEATS, f.words.length); i += 1) {
      const q = (t - SUNG - i * BEAT) / ON_ITS_WAY;
      if (q <= 0 || q >= 1) continue;
      const at = along(q, ROWS[i % ROWS.length] * gap * 1.6), a = lin(0, 0.04, q) * (1 - lin(0.95, 1, q)) * show, turned = ease(0.1, 0.19, q);
      if (q < 0.13) {
        c.globalAlpha = a * (1 - ease(0.08, 0.13, q));
        note(c, at.x, at.y + 6, Math.max(1.3, 1.4 * u), dark ? "#fff" : rgba(f.tone.ink, 1), i % 2 === 1);
        c.globalAlpha = 1;
      }
      if (turned <= 0) continue;
      stamp(c, glowOf(f.tone, dark), at.x, at.y, 92 * turned, { a: 0.6 * a * (1 - ease(0.22, 0.45, q)), add: dark });
      word(c, f.words[i], at.x, at.y, back(turned) * (f.W < 360 ? 0.86 : 1), a * turned, f.W);
    }
    // A breath of light at its mouth on every beat.
    const beat = ((t - SUNG) / BEAT) % 1;
    if (t > SUNG && t < SUNG + BEATS * BEAT) stamp(c, glowOf(f.tone, dark), sight.mouth.x, sight.mouth.y, sight.head.r * 1.5, { a: 0.55 * (1 - beat) * show, add: dark });
  },
};
function word(c: Ctx, { text, lang }: SongWord, x: number, y: number, k: number, a: number, W: number) {
  if (a <= 0 || k <= 0) return;
  c.save();
  c.font = `700 18px "Noto Sans", ${cjkSansFor(text, lang)}, system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const w = c.measureText(text).width + 26;
  // All of it is read: it keeps off the left edge, and only leaves by the right.
  c.translate(Math.max(x, (w / 2) * k + 8), y);
  const fits = Math.min(k, (W - 24) / w);
  c.scale(fits, fits);
  c.globalAlpha *= clamp(a);
  c.fillStyle = "rgba(255,255,255,.97)";
  c.beginPath();
  c.roundRect(-w / 2, -17, w, 34, 17);
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = "rgba(42,87,194,.28)";
  c.stroke();
  c.fillStyle = "#0d1b2e";
  c.fillText(text, 0, 1);
  c.restore();
}

// ------------------------------------------------- 6 結界展開

type Cell = { x: number; y: number; far: number; points: readonly (readonly [number, number])[] };
/** The dome, cell by cell: a half ball seen from the side, as flat as the screen, x -1..1 and y 0 (the floor)..1. */
const CELLS: readonly Cell[] = (() => {
  const cells: Cell[] = [], r = 0.098;
  const swell = (x: number, y: number) => { const d = Math.min(1, Math.hypot(x, y)); return d ? Math.sin((d * Math.PI) / 2) / d : 1; };
  for (let row = -1; row < 13; row += 1) for (let col = -8; col <= 8; col += 1) {
    const u = (col + (row % 2 ? 0.5 : 0)) * r * 1.732, v = row * r * 1.5, far = Math.hypot(u, v);
    if (far > 0.99 || v < -0.03) continue;
    const points = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * TAU + Math.PI / 6, x = u + Math.cos(a) * r * 0.93, y = v + Math.sin(a) * r * 0.93, m = swell(x, y);
      return [x * m, Math.max(0, y * m)] as const;
    });
    const m = swell(u, v);
    cells.push({ x: u * m, y: v * m, far, points });
  }
  return cells;
})();
const { dome: DOME, whole: WHOLE, hit: HIT, hitAgain: AGAIN, fade: FADES, stamp: STAMPS } = TIMES.watch;
const HITS = [{ at: HIT, x: -0.86, y: 0.5, side: -1 }, { at: AGAIN, x: 0.84, y: 0.54, side: 1 }] as const;
/** Over the two of them, whatever the one is and wherever she stands. */
function domeOf(f: Frame) {
  const { sight, W } = f, { her } = sight, low = ground(f) + 6;
  if (f.still) return { x: sight.middle.x, y: low, rx: Math.min(W * 0.47, sight.w * 1.5), ry: Math.min(low - 12, sight.h * 2.45) };
  const left = Math.min(sight.middle.x - sight.w, her.x - her.r), right = Math.max(sight.middle.x + sight.w, her.x + her.r), top = Math.min(sight.middle.y - sight.h, her.y - her.r);
  const rx = Math.min(W * 0.49, (right - left) * 0.62);
  return { x: clamp((left + right) / 2, rx + W * 0.01, W - rx - W * 0.01), y: low, rx, ry: Math.min(low - 60, (low - top) * 1.3) };
}
const standing = (t: number) => ease(STAMPS, WHOLE, t) * (1 - ease(FADES, FADES + 0.6, t));
const watch: Scene = {
  veil: f => 0.84 * ease(0.5, 1.5, f.s) * (1 - ease(FADES, FADES + 0.9, f.s)),
  behind(c, f) {
    const t = f.T, on = standing(t), dome = domeOf(f);
    twinkle(c, f, 0.8 * Math.max(0, f.dark - 0.2), f.H * 0.7);
    stamp(c, glowOf(f.tone, true), dome.x, dome.y - dome.ry * 0.35, dome.rx * 2.7, { a: 0.24 * on, add: true });
    floorSign(c, f.tone, dome.x, dome.y, dome.rx * 0.95, t * 0.25, on, ease(DOME, WHOLE, t));
    underIt(c, f, 0.4);
  },
  before(c, f) {
    const t = f.T, on = standing(t), { x: cx, y: cy, rx, ry } = domeOf(f), grown = out(lin(DOME, WHOLE, t)), u = Math.max(0.8, f.u);
    for (const { at, x: hx, y: hy, side } of HITS) {
      const q = t - at, X = cx + hx * rx, Y = cy - hy * ry;
      if (q < 0 && q > -1.7) {
        // Out of the corner of the night, down on the dome, with two eyes of its own.
        const k = lin(-1.7, 0, q), come = k * k, x = X + side * (10 + 34 * (1 - k)) - side * 46 * Math.sin(Math.PI * k), y = mix(Math.max(40, cy - ry * 1.16), Y, come), a = ease(0, 0.25, k);
        for (let i = 0; i < 8; i += 1) { const back = i / 8; stamp(c, mist(), x + Math.sin(t * 3 + i * 2) * 9 * (0.4 + back), y - back * 58 * (0.3 + come) + Math.cos(t * 2.4 + i) * 6, (78 - back * 34) * u, { a: 0.9 * a * (1 - back * 0.6) }); }
        c.fillStyle = `rgba(255,232,196,${(0.95 * a).toFixed(3)})`;
        for (const e of [-8, 8]) { c.beginPath(); c.ellipse(x + e * u, y - 2, 3.6 * u, 2.2 * u, e < 0 ? 0.45 : -0.45, 0, TAU); c.fill(); }
      } else if (q >= 0 && q < 1.5) {
        const k = lin(0, 0.9, q);
        for (let i = 0; i < 8; i += 1) stamp(c, mist(), X + side * (14 + out(k) * (46 + 34 * chance(i))), Y + (i - 4) * 14 * out(k), 50 * u, { a: 0.8 * (1 - k) });
        burst(c, f.tone, X, Y, q, { count: 14, seed: 40 + side * 9, speed: 80 * u, life: 1.4, size: 13 * u });
      }
    }
    if (on > 0.005) {
      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineJoin = "round";
      c.lineWidth = 1.2;
      for (const cell of CELLS) {
        const shown = lin(cell.y * 0.85, cell.y * 0.85 + 0.2, grown * 1.1);
        if (shown <= 0) continue;
        let hot = 0;
        for (const hit of HITS) { const q = t - hit.at; if (q > 0 && q < 1.2) hot += Math.max(0, 1 - Math.abs(Math.hypot(cell.x - hit.x, cell.y - hit.y) - q * 1.1) * 4.5) * (1 - q / 1.2); }
        const front = grown < 1 ? Math.max(0, 1 - Math.abs(cell.y - grown) * 6) : 0, edge = cell.far ** 3, a = on * shown;
        c.beginPath();
        for (const [x, y] of cell.points) c.lineTo(cx + x * rx, cy - y * ry);
        c.closePath();
        c.fillStyle = rgba(f.tone.ink, a * (0.05 + 0.2 * edge + 0.55 * hot + 0.4 * front + 0.03 * Math.sin(t * 2 + cell.x * 9 + cell.y * 5)));
        c.fill();
        c.strokeStyle = rgba(f.tone.light, a * (0.16 + 0.5 * edge + 0.7 * hot + 0.6 * front));
        c.stroke();
      }
      c.restore();
    }
    rings(c, f.sight.foot.x, ground(f), t - STAMPS, { r: 220 * u, flat: 0.27, colour: colour(f), width: 5 });
  },
};

// ------------------------------------------------- 7 星座

const { throw: THROWN, lines: LINES, sign: SIGN, fall: FALL } = TIMES.stars;
/** Where its constellation stands: over its head, or under it where the picture is at the top of the page. */
export function skyOf(f: Frame) {
  const r = Math.min(f.W * 0.38, f.H * 0.165);
  return { x: f.W / 2, y: f.still ? f.H * 0.68 : Math.max(r * 1.08 + 22, Math.min(f.H * 0.23, f.sight.middle.y - f.sight.h - r * 1.05)), r };
}
const stars: Scene = {
  veil: f => 0.97 * ease(0.1, 1, f.s) * (1 - ease(TIMES.stars.end - 0.75, TIMES.stars.end - 0.1, f.s)),
  behind(c, f) {
    twinkle(c, f, 0.6 * Math.max(0, f.dark - 0.2), f.H * 0.75);
    underIt(c, f, 0.4);
    const sky = skyOf(f), a = ease(SIGN - 0.2, SIGN + 0.4, f.T) * (1 - lin(FALL, FALL + 0.3, f.T));
    stamp(c, glowOf(f.tone, true), sky.x, sky.y, sky.r * 3.2, { a: a * (0.3 + 0.08 * Math.sin(f.T * 4)), add: true });
  },
  before(c, f) {
    const { T: t, sight, sign } = f;
    if (!sign || t < THROWN - 0.15) return;
    const sky = skyOf(f), at = (i: number) => ({ x: sky.x + sign.stars[i][0] * sky.r, y: sky.y + sign.stars[i][1] * sky.r });
    const from = { x: sight.head.x, y: sight.head.y - sight.head.r }, gone = lin(FALL - 0.1, FALL + 0.15, t), low = ground(f), named = ease(SIGN, SIGN + 0.3, t);
    // One line after another, in the order it was written.
    c.save();
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    const steps = sign.lines.reduce((sum, run) => sum + run.length - 1, 0), each = (SIGN - LINES - 0.25) / steps;
    let step = 0;
    for (const run of sign.lines) for (let i = 1; i < run.length; i += 1, step += 1) {
      const k = ease(LINES + step * each, LINES + step * each + 0.28, t);
      if (k <= 0 || gone >= 1) continue;
      const a = at(run[i - 1]), b = at(run[i]), x = mix(a.x, b.x, k), y = mix(a.y, b.y, k);
      for (const [wide, strength] of [[6, 0.14 + 0.2 * named], [1.8, 0.85]] as const) {
        c.strokeStyle = `rgba(190,212,255,${(strength * (1 - gone)).toFixed(3)})`;
        c.lineWidth = wide;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(x, y);
        c.stroke();
      }
      if (k < 1) stamp(c, star(), x, y, 20, { a: 0.9, add: true });
    }
    c.restore();
    const joined = new Set(sign.lines.flat());
    sign.stars.forEach((_, i) => {
      const k = back(lin(THROWN - 0.1, THROWN + 0.65 + chance(i) * 0.25, t)), drop = FALL + chance(i + 60) * 0.55, falls = lin(drop, drop + 0.55, t), high = at(i);
      const to = { x: mix(f.W * 0.08, f.W * 0.92, chance(i + 11)), y: low - 26 + 60 * chance(i + 5) };
      const x = mix(mix(from.x, high.x, k), to.x, falls * falls), y = mix(mix(from.y, high.y, k), to.y, falls * falls);
      if (falls > 0 && falls < 1) {
        c.save();
        c.globalCompositeOperation = "lighter";
        const back = Math.atan2(to.y - high.y, to.x - high.x), tail = 86 * falls, tx = x - Math.cos(back) * tail, ty = y - Math.sin(back) * tail, g = c.createLinearGradient(x, y, tx, ty);
        g.addColorStop(0, "rgba(220,234,255,.95)");
        g.addColorStop(1, "rgba(150,186,255,0)");
        c.strokeStyle = g;
        c.lineWidth = 2.8;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(tx, ty);
        c.stroke();
        c.restore();
      }
      // Those joined to nothing are its eyes: one of them winks.
      const eye = !joined.has(i), wink = eye && i === sign.stars.length - 1 ? 1 - hump(SIGN + 0.5, SIGN + 0.95, t) : 1;
      const size = (i === sign.bright ? 44 : eye ? 32 : 22 + chance(i + 3) * 12) * (0.88 + 0.12 * Math.sin(t * 5 + i)) * (1 + 0.25 * named * hump(SIGN, SIGN + 0.6, t));
      if (falls < 1) stamp(c, star(), x, y, size, { sy: Math.max(0.1, wink), add: true });
      rings(c, to.x, to.y, t - drop - 0.55, { count: 2, r: 40, flat: 0.3, life: 0.7, colour: [200, 220, 255], width: 2 });
    });
    stamp(c, star(), from.x, from.y, 230 * f.u * hump(THROWN - 0.15, THROWN + 0.3, t), { a: hump(THROWN - 0.15, THROWN + 0.3, t), add: true });
    for (let i = 0; i < 22; i += 1) {
      const q = (t - THROWN + 0.1) / (1 + chance(i));
      if (q <= 0 || q >= 1) continue;
      const a = -Math.PI * chance(i + 2), r = out(q) * (110 + 120 * chance(i + 6));
      stamp(c, star(), from.x + Math.cos(a) * r, from.y + Math.sin(a) * r, 16, { a: 1 - q, rot: i + t * 2, add: true });
    }
  },
};

export const SCENES: Readonly<Record<Show, Scene>> = { hand, spin, flip, doze, sing, watch, stars };
/** The moment that says it all, for a picture that does not move. */
export const STILL: Readonly<Record<Show, { s: number; waited: number }>> = {
  hand: { s: 1.5, waited: 1.1 }, spin: { s: 2.7, waited: 0 }, flip: { s: 1.72, waited: 0 }, doze: { s: 3.1, waited: 0 }, sing: { s: 4.1, waited: 0 }, watch: { s: 2.9, waited: 0 }, stars: { s: 3.9, waited: 0 },
};
/** What is seen of a little one that stays where it is: its middle and half its size say the rest. */
export function stillSight(show: Show, x: number, y: number, r: number): ShowSight {
  const { s, waited } = STILL[show];
  return {
    show, s, on: 1, waiting: false, waited, touchedAt: show === "hand" ? 0.6 : -1, touching: show === "hand",
    middle: { x, y }, w: r * 0.85, h: r, now: { x, y }, foot: { x, y: y + r },
    hand: { x: x + r * 0.8, y: y + r * 0.1 }, far: null, head: { x, y: y - r * 0.25, r: r * 0.5 }, mouth: { x: x + r * 0.1, y: y + r * 0.1 },
    her: { x, y, r: r * 1.32, squeeze: 1 },
  };
}
