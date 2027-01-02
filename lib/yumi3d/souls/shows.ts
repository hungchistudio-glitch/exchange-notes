import { bump, clamp01, mix, smooth, TAU } from "./curves";

/* =========================================================
   The bond's seven, played out (Chi, 2027-01-01: 照推薦的做 · 指尖相觸 ·
   花瓣龍捲 · 穿過 Yumi 的圓環 · 影帝裝死 · 音符變成你的字 · 結界展開 · 星座)

   In its close-up a move is a small show: the little one comes off her to a
   place of its own beside her (souls/stage.ts), the camera goes back until
   all of it is seen, and it does it with its own paws, head and wings
   (souls/limbs.ts). The light, the petals, the words and the stars round it
   are the page's (components/family/show/), drawn to the same clock, which
   is this one: the times below are the only ones there are.

   `moves.ts` is what a whole body does in its place, for thanks and for a
   welcome; it is still that, everywhere but here.

   A show may wait (`WAITS`): a hand held out for the reader's finger, one
   lying "dead" until it is caught at it. It goes on by itself when nobody
   comes.

   Nothing is allocated.
   ========================================================= */

export type Show = "hand" | "spin" | "flip" | "doze" | "sing" | "watch" | "stars";
/** How it stands: on its feet, along the ground as it lies on her ring, or hanging or swimming with no floor under it. */
export type Stance = "feet" | "lying" | "hung";

/** When each thing happens, in seconds of the show. */
export const TIMES = {
  hand: { out: 0.45, up: 1.15, wait: 1.5, down: 1.7, lowered: 2.35, end: 3.1 },
  spin: { from: 0.45, burst: 3.1, end: 4.6 },
  flip: { aside: 0.3, leap: 1.05, through: 1.5, land: 2.05, home: 3.1, end: 4.1 },
  doze: { sway: 0.5, fall: 1.15, thump: 1.7, ghost: 2.05, peek: 3.2, shut: 3.95, wait: 4.7, caught: 4.8, up: 5.55, end: 6.6 },
  sing: { from: 0.65, beat: 0.62, end: 7.9 },
  watch: { stamp: 1.0, dome: 1.05, whole: 1.9, left: 2.1, hit: 3.0, right: 3.3, hitAgain: 4.0, fade: 5.3, end: 6.6 },
  stars: { rear: 0.6, throw: 1.2, still: 2.05, lines: 2.2, sign: 3.45, fall: 5.1, end: 6.9 },
} as const;
export const SHOW_SECONDS: Readonly<Record<Show, number>> = {
  hand: TIMES.hand.end, spin: TIMES.spin.end, flip: TIMES.flip.end, doze: TIMES.doze.end, sing: TIMES.sing.end, watch: TIMES.watch.end, stars: TIMES.stars.end,
};
/** Where it waits for the reader, and the longest it does. */
export const WAITS: Readonly<Partial<Record<Show, { at: number; most: number }>>> = {
  hand: { at: TIMES.hand.wait, most: 14 }, doze: { at: TIMES.doze.wait, most: 7 },
};
/** How many beats a song has: one of the reader's words on each. */
export const BEATS = 10;

export type ShowPose = {
  /** How far it has come from its place on her to the one it performs in. */
  on: number;
  /** Moved, in its own height: to the right, up, toward the reader. */
  x: number; y: number; z: number;
  /** Turned, radians: about Y first, then X, then Z. */
  rx: number; ry: number; rz: number;
  /** Turned about its heels (1) or its middle (0). */
  heel: number;
  /** Drawn up or squashed about its feet. */
  tall: number;
  /** Over on its side on the ground, 0..1. */
  lie: number;
  awake: number;
  /** One eye opened (over `awake`) while the other stays shut, 0..1. */
  wink: number;
  joy: number;
  greet: number;
  /** Its limbs: how far each is out. */
  hand: number; far: number; hind: number; wing: number; wingFar: number;
  /** How much its elbows bend with that. */
  bends: number;
  nod: number; look: number; cock: number;
  /** The camera: 0 all of it, 1 its face; and 1 her, rather than it. */
  face: number;
  her: number;
  /** Her eye out of the way of whoever comes through her, 0..1. */
  hole: number;
};

export function atEase(out: ShowPose): ShowPose {
  out.on = out.x = out.y = out.z = out.rx = out.ry = out.rz = out.heel = out.lie = out.wink = out.joy = out.greet = 0;
  out.hand = out.far = out.hind = out.wing = out.wingFar = out.nod = out.look = out.cock = out.face = out.her = out.hole = 0;
  out.tall = out.bends = out.awake = 1;
  return out;
}

const ease = (a: number, b: number, s: number) => smooth((s - a) / (b - a));
const arc = (a: number, b: number, s: number) => { const u = clamp01((s - a) / (b - a)); return 4 * u * (1 - u); };
/** What is left of a landing at `at`, `s` now. */
const landed = (at: number, s: number) => (s < at ? 0 : Math.exp(-(s - at) * 6) * Math.cos((s - at) * 17));

/**
 * Where one is, `s` seconds into its show, `t` on her clock. `lift` is where
 * the finger has its hand, -1 low .. 1 high.
 */
export function showAt(show: Show, s: number, t: number, out: ShowPose, stance: Stance = "feet", lift = 0): ShowPose {
  atEase(out);
  const end = SHOW_SECONDS[show];
  out.on = ease(0, 0.6, s) * (1 - ease(end - 0.8, end - 0.05, s));
  switch (show) {
    case "hand": {
      const { out: from, up, down, lowered } = TIMES.hand;
      const h = ease(from, up, s) * (1 - ease(down, lowered, s));
      out.hand = h * (1 + 0.2 * lift);
      out.y = 0.018 * lift * h;
      out.tall = 1 + 0.015 * lift * h;
      out.rz = -0.045 * h;
      out.nod = 0.1 * h - 0.1 * lift * h;
      out.look = 0.14 * h;
      out.cock = 0.1 * h;
      out.joy = 0.3 * h;
      break;
    }
    case "spin": {
      // Gathers, three times round as the wind takes it up, and lands as it lets go.
      const { from, burst } = TIMES.spin, k = ease(from, burst, s), wind = ease(from, from + 0.7, s) * (1 - ease(burst - 0.15, burst + 0.1, s));
      out.ry = TAU * 3 * k - 0.3 * bump((s - 0.1) / (from + 0.15 - 0.1) * 0.5) * (s < from + 0.15 ? 1 : 0);
      out.y = 0.16 * wind + 0.02 * wind * Math.sin(t * 7);
      out.tall = 1 + 0.05 * wind - 0.13 * landed(burst, s) - 0.08 * arc(0.1, from + 0.2, s);
      out.wing = out.wingFar = 0.9 * wind;
      out.hand = out.far = 0.42 * wind;
      out.hind = 0.25 * wind;
      out.nod = -0.16 * wind;
      out.rz = 0.07 * wind * Math.sin(t * 3.1);
      out.joy = 0.5 * wind + 0.6 * ease(burst, burst + 0.15, s) * (1 - ease(burst + 0.6, end, s));
      break;
    }
    case "flip": {
      // Round behind her, and through her in one leap, over once in the air.
      const { aside, leap, land, home } = TIMES.flip, u = clamp01((s - leap) / (land - leap));
      out.on = ease(0.15, 0.85, s) * (1 - ease(home, end - 0.15, s));
      out.hole = ease(aside, aside + 0.45, s) * (1 - ease(land + 0.35, home, s));
      out.her = ease(0, 0.7, s) * (1 - ease(home + 0.1, end - 0.05, s));
      const over = TAU * smooth(u);
      if (stance === "lying") { out.ry = -Math.PI / 2 * ease(0.15, 0.85, s) * (1 - ease(home, end - 0.2, s)); out.rz = -over; } else out.rx = over;
      out.tall = 1 - 0.16 * arc(leap - 0.3, leap + 0.04, s) + 0.1 * bump(u) - 0.17 * landed(land, s);
      out.hand = out.far = 0.7 * bump(u) + 0.5 * bump((s - land - 0.15) / 0.8);
      out.hind = 0.5 * bump(u);
      out.wing = out.wingFar = -0.5 * bump(u) + 0.9 * bump((s - land) / 1.05);
      out.nod = 0.25 * bump((s - land - 0.25) / 0.7);
      out.joy = 0.7 * ease(land - 0.1, land + 0.1, s) * (1 - ease(home, end, s));
      break;
    }
    case "doze": {
      // A hand to its brow, it sways, and over it goes. One eye, to see whether it is believed. Caught, it is up in one jump.
      const { sway, fall, thump, peek, shut, wait, caught, up } = TIMES.doze;
      const down = ((s - fall) / (thump - fall)) ** 2, l = s < fall ? 0 : s < thump ? clamp01(down) : 1 - ease(caught, caught + 0.34, s);
      const dizzy = ease(sway, sway + 0.25, s) * (1 - ease(fall, thump, s));
      out.lie = l;
      out.rz = -0.1 * dizzy * Math.sin((s - sway) * 9) - 0.04 * l * landed(thump, s);
      out.look = 0.24 * dizzy * Math.sin((s - sway) * 9 + 1);
      out.nod = -0.22 * dizzy + 0.16 * l;
      out.cock = 0.14 * l;
      out.awake = s < fall ? 1 - 0.35 * dizzy : Math.max(0, 1 - ease(fall, thump - 0.1, s)) + ease(caught, caught + 0.12, s);
      out.wink = ease(peek, peek + 0.16, s) * (1 - ease(shut, shut + 0.14, s));
      out.look += 0.3 * out.wink * Math.sin((s - peek) * 7);
      out.face = ease(peek - 0.25, peek + 0.15, s) * (1 - ease(shut + 0.1, wait - 0.1, s));
      out.hand = 0.55 * dizzy + 0.22 * l;
      out.far = 0.3 * l;
      out.hind = 0.22 * l;
      out.wing = out.wingFar = -0.3 * l + 1.1 * bump((s - caught) / 0.9);
      out.y = 0.2 * arc(caught, up, s) + 0.012 * l * Math.sin(t * 1.6);
      out.tall = 1 - 0.1 * landed(thump, s) * l - 0.15 * landed(up, s);
      out.joy = s < caught ? 0 : 0.9 * (1 - ease(up + 0.2, end, s));
      out.greet = bump((s - caught) / 1.1);
      if (s > caught) { out.hand = Math.max(out.hand, 0.9 * bump((s - caught) / 0.9)); out.far = out.hand; }
      break;
    }
    case "sing": {
      // A foot to each beat, its head back on the long ones.
      const { from, beat } = TIMES.sing, n = (s - from) / beat, h = ease(from - 0.3, from + 0.2, s) * (1 - ease(from + BEATS * beat, from + BEATS * beat + 0.4, s));
      const tap = Math.abs(Math.sin(n * Math.PI));
      out.rz = 0.06 * h * Math.sin(n * Math.PI);
      out.x = -0.03 * h * Math.sin(n * Math.PI);
      out.y = 0.03 * h * tap;
      out.tall = 1 + 0.03 * h * (tap - 0.5);
      out.nod = -h * (0.17 + 0.1 * Math.cos(n * Math.PI));
      out.look = 0.1 * h * Math.sin(n * Math.PI * 0.5);
      out.cock = 0.15 * h * Math.sin(n * Math.PI);
      out.hand = 0.3 * h * Math.max(0, Math.sin(n * Math.PI));
      out.far = 0.3 * h * Math.max(0, -Math.sin(n * Math.PI));
      out.wing = 0.5 * h * Math.max(0, Math.sin(n * Math.PI));
      out.wingFar = 0.5 * h * Math.max(0, -Math.sin(n * Math.PI));
      out.joy = 0.25 * h;
      break;
    }
    case "watch": {
      // Stamps, and stands over her at its full height: one side, then the other.
      const { stamp, left, hit, right, hitAgain, fade } = TIMES.watch, h = ease(stamp, stamp + 0.3, s) * (1 - ease(fade, end - 0.6, s));
      out.hand = 0.85 * (s < stamp ? ease(0.5, stamp - 0.14, s) * (1 - ease(stamp - 0.12, stamp, s)) : 0) + 0.12 * h;
      out.far = 0.12 * h;
      out.tall = 1 + 0.045 * h - 0.12 * landed(stamp, s) * (s > stamp ? 1 : 0) - 0.02 * (landed(hit, s) + landed(hitAgain, s));
      out.wing = out.wingFar = 0.65 * h;
      const turned = mix(mix(0, -0.72, ease(left, left + 0.5, s)), 0.72, ease(right, right + 0.45, s)) * (1 - ease(fade - 0.5, fade, s));
      out.look = turned;
      out.ry = 0.16 * turned;
      out.nod = -0.06 * h;
      out.greet = 0.5 * h;
      out.rz = 0.03 * (landed(hit, s) * (s > hit ? 1 : 0) - landed(hitAgain, s) * (s > hitAgain ? 1 : 0));
      break;
    }
    case "stars": {
      // Up on its heels, and all of them thrown; then it looks at what they became.
      const { rear, throw: thrown, still, sign, fall } = TIMES.stars, r = ease(rear, thrown, s) * (1 - ease(still - 0.45, still + 0.2, s));
      const gazing = ease(still, still + 0.5, s) * (1 - ease(fall, fall + 0.5, s));
      out.heel = 1;
      if (stance === "lying") out.rz = 0.34 * r; else out.rx = -0.34 * r;
      out.tall = 1 - 0.1 * arc(0.3, rear + 0.1, s) + 0.07 * r;
      out.y = 0.07 * bump((s - thrown + 0.1) / 0.5);
      out.hand = r * 1.15;
      out.far = r * 1.05;
      out.wing = out.wingFar = 1.1 * r + 0.25 * gazing;
      out.nod = -0.12 * r - 0.32 * gazing;
      out.look = 0.14 * gazing * Math.sin((s - still) * 1.5);
      out.cock = 0.08 * gazing;
      out.joy = 0.8 * r + 0.35 * ease(sign, sign + 0.3, s) * (1 - ease(fall, end, s));
      out.greet = r;
      break;
    }
  }
  if (stance === "hung") {
    // Nothing under it: what the others do with their feet it does by swinging and bobbing.
    out.tall = 1 + (out.tall - 1) * 0.5;
    out.y += 0.018 * Math.sin(t * 1.7) * out.on;
    if (show === "doze") { out.y -= 0.05 * out.lie; out.rz += 0.05 * Math.sin(t * 1.3) * out.lie; }
  }
  return out;
}

/** Through her in the flip, in her own frame: behind her, up through the middle of her C, and down in front. `half` is half its size. */
export function throughHer(s: number, floor: number, half: number, out: { x: number; y: number; z: number }) {
  const { leap, land } = TIMES.flip, u = clamp01((s - leap) / (land - leap)), low = floor + half;
  // At her middle when it is level with her.
  const at = (TIMES.flip.through - leap) / (land - leap), rise = (0.02 - low) / (4 * at * (1 - at));
  out.x = 0.06;
  out.y = low + rise * 4 * u * (1 - u);
  out.z = mix(-2.9, 2.5, (u + 0.12 * Math.sin(u * TAU) / TAU));
  return out;
}
