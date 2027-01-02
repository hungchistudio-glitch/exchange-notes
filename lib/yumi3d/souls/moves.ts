import { bump, clamp01, hold, mix, smooth, TAU } from "./curves";

/* =========================================================
   What one of them does when it is asked to, or cannot help (Chi,
   2026-12-31: 默契 · 摸摸牠 · 今天的小狀況 · 開心撲上來)

   A move is a pose of the whole body over a second or a few: how far it is
   from where it stands, turned and drawn up, about its own middle and feet,
   in halves of its own size. So every one of the nineteen does every move in
   every one of its five forms, and what is its own about it is what its soul
   and its form go on doing meanwhile: a knight that shakes hands raises its
   sword arm (`greet`), a fox's tail trails behind a spin.

   The bond's seven (lib/shop/petCare.ts, MOVES) are asked for; `leap` is the
   welcome after days away; `dry` and `hop` are its thanks; `sneeze` and
   `hiccup` come by themselves. A `Mood` is what it has until it is helped:
   small, never sad, and it stays awake enough to be seen.

   Applied after its soul and taken off again before it (soul.ts, posed), so
   nothing here can change how a piece rests. Nothing is allocated.
   ========================================================= */

export type PetMove = "hand" | "spin" | "flip" | "doze" | "sing" | "watch" | "stars" | "leap" | "dry" | "hop" | "sneeze" | "hiccup";
export type Mood = "shiver" | "sneezy" | "hiccups" | "pant" | "droop" | "fidget";

export const MOVE_SECONDS: Readonly<Record<PetMove, number>> = {
  hand: 3.2, spin: 1.9, flip: 1.5, doze: 4.2, sing: 5, watch: 5.2, stars: 3.8, leap: 2.1, dry: 1.3, hop: 1.1, sneeze: 1.25, hiccup: 0.5,
};

export type Pose = {
  /** Moved, in halves of its size: to her left, up, toward the reader. */
  x: number; y: number; z: number;
  /** Turned, radians. */
  rx: number; ry: number; rz: number;
  /** Drawn up (over 1) or squashed about its feet; its width gives way. */
  tall: number;
  /** All of it larger, from its feet: how near it has come. What it stands on is far from the camera for its size, so `z` alone hardly shows. */
  big: number;
  /** How awake it has to look, 0..1; -1 leaves it. */
  awake: number;
  /** Its form's own gesture held this far up, 0..1. */
  greet: number;
  joy: number;
};

export function rest(out: Pose): Pose {
  out.x = out.y = out.z = out.rx = out.ry = out.rz = out.greet = out.joy = 0;
  out.tall = out.big = 1;
  out.awake = -1;
  return out;
}

/** Down to gather itself, up, and down again past where it stood: how drawn up it is through a jump that leaves at `a` and lands at `b`. */
function spring(k: number, a: number, b: number, deep = 0.16) {
  if (k < a) return 1 - deep * bump(k / a * 0.5 + 0.0001) * smooth(k / a);
  if (k < b) return 1 + deep * 0.55 * bump((k - a) / (b - a));
  const after = (k - b) / Math.max(1e-3, 1 - b);
  return 1 - deep * Math.exp(-after * 5) * Math.cos(after * 9);
}
const air = (k: number, a: number, b: number) => (k <= a || k >= b ? 0 : 4 * ((k - a) / (b - a)) * (1 - (k - a) / (b - a)));

/**
 * Where a move is, `k` 0..1 through it, `t` seconds on her clock. `hung`: one
 * on a chain, a thread or a swing, which has no floor to jump from: what the
 * others do with a leap it does by swinging, about the point it hangs from.
 * `perched`: one along the top of her ring, which has no floor to fall over on
 * (turned on its side there it stood on end in the air, 2027-01-01): it sinks
 * where it is, and leans.
 */
export function moveAt(move: PetMove, k: number, t: number, out: Pose, hung = false, perched = false): Pose {
  onFeet(move, k, t, out);
  if (perched && !hung && move === "doze") {
    const down = out.rz / 1.22;
    out.rz *= 0.06;
    out.rx = 0.1 * down;
    out.y = Math.max(0, out.y) * 0.4 - 0.03 * down;
    out.tall = 1 + (out.tall - 1) * 0.6 - 0.07 * down;
  }
  if (!hung) return out;
  out.y *= 0.1;
  out.x *= 0.3;
  out.z *= 0.45;
  out.tall = 1 + (out.tall - 1) * 0.4;
  out.big = 1 + (out.big - 1) * 0.6;
  out.rx *= 0.6;
  if (move === "flip") {
    // Higher, and higher, and a last one as high as it goes.
    out.rx = 0;
    out.rz = 0.95 * Math.sin(k * TAU * 1.5) * smooth(k / 0.5) * (1 - smooth((k - 0.72) / 0.28));
  } else if (move === "doze") out.rz *= 0.26;
  else if (move === "stars" || move === "leap") out.rz += 0.16 * Math.sin(k * TAU * 2) * (1 - k);
  return out;
}

function onFeet(move: PetMove, k: number, t: number, out: Pose): Pose {
  rest(out);
  out.awake = 1;
  switch (move) {
    case "hand": {
      // Leans over with a paw (or a sword, or a fin) out, and it is shaken: three times, firmly.
      const h = hold(k, 0.22), shaken = smooth((k - 0.24) / 0.1) * smooth((0.82 - k) / 0.1);
      out.greet = h;
      out.rx = 0.2 * h;
      out.rz = -0.09 * h;
      out.z = 0.16 * h;
      out.y = 0.07 * shaken * Math.sin((k - 0.24) * MOVE_SECONDS.hand * TAU * 1.7);
      out.joy = 0.25 * h;
      break;
    }
    case "spin": {
      // Gathers, twice round on its toes, and lands.
      const a = 0.16, b = 0.86, along = clamp01((k - a) / (b - a));
      out.ry = TAU * 2 * (along < 0.5 ? 2 * along * along : 1 - 2 * (1 - along) ** 2) - 0.35 * bump(k / a * 0.5) * (k < a ? 1 : 0);
      out.y = 0.34 * air(k, a, b);
      out.tall = spring(k, a, b);
      out.joy = 0.5 * hold(k, 0.2);
      break;
    }
    case "flip": {
      const a = 0.24, b = 0.78, along = smooth((k - a) / (b - a));
      out.rx = -TAU * along + 0.22 * (k < a ? smooth(k / a) : 0) * (1 - smooth((k - a * 0.8) / (a * 0.2)));
      out.y = 1.15 * air(k, a, b);
      out.tall = spring(k, a, b, 0.22);
      out.joy = 0.6 * hold(k, 0.15);
      break;
    }
    case "doze": {
      // Over it goes. One eye, to see whether it is being believed. And up.
      const down = smooth(k / 0.14) * (1 - smooth((k - 0.84) / 0.07)), peek = hold((k - 0.5) / 0.22, 0.3);
      out.rz = 1.22 * down * (1 + 0.05 * Math.sin(t * 2.2));
      out.y = -0.3 * down + 0.5 * air(k, 0.84, 0.98);
      out.tall = k > 0.84 ? spring((k - 0.84) / 0.16, 0.05, 0.8, 0.14) : 1 + 0.02 * Math.sin(t * 2.2) * down;
      out.awake = mix(1, 0.03, down) + peek * 0.62 * down;
      break;
    }
    case "sing": {
      // From side to side, a beat to each foot, its head back on the long notes.
      const h = hold(k, 0.08), beat = k * MOVE_SECONDS.sing * 1.6;
      out.rz = 0.13 * h * Math.sin(beat * Math.PI);
      out.x = -0.06 * h * Math.sin(beat * Math.PI);
      out.y = 0.07 * h * Math.abs(Math.sin(beat * Math.PI));
      out.rx = -0.1 * h * (0.5 + 0.5 * Math.sin(beat * 0.5 * Math.PI));
      out.joy = 0.2 * h;
      break;
    }
    case "watch": {
      // Up to its full height, and it looks out to one side, then the other.
      const h = hold(k, 0.12);
      out.tall = 1 + 0.06 * h;
      out.ry = 0.62 * h * Math.sin(clamp01((k - 0.1) / 0.8) * TAU);
      out.rx = -0.05 * h;
      out.greet = 0.6 * hold((k - 0.02) / 0.3, 0.4) + 0.6 * hold((k - 0.7) / 0.3, 0.4);
      break;
    }
    case "stars": {
      // Down small, then all of it thrown up and open.
      const a = 0.26, b = 0.62;
      out.y = 0.8 * air(k, a, b) + 0.12 * hold((k - b) / (1 - b), 0.3) * Math.abs(Math.sin(t * 5));
      out.tall = spring(k, a, b, 0.26);
      out.rx = -0.16 * hold((k - a) / (1 - a), 0.25);
      out.greet = hold((k - a * 0.8) / (1 - a * 0.8), 0.2);
      out.joy = k > a ? 0.85 * (1 - k) + 0.15 : 0;
      break;
    }
    case "leap": {
      // At the reader: gathered, off, and there, big and close; a bounce for joy right in front of them, and back.
      const a = 0.12, b = 0.4, c = 0.6, d = 0.84, near = smooth((k - a) / 0.22) * (1 - smooth((k - c) / 0.22));
      const landed = (at: number) => (k < at ? 0 : Math.exp(-(k - at) * 16) * Math.cos((k - at) * 34));
      out.y = 0.85 * air(k, a, b) + 0.46 * air(k, b, c) + 0.42 * air(k, c, d) + 0.08 * air(k, d, 0.97);
      out.z = 1.5 * near;
      out.big = 1 + 0.55 * near;
      out.rx = 0.2 * near - 0.12 * (k < a ? smooth(k / a) : 0);
      out.rz = 0.1 * Math.sin((k - a) * 30) * near;
      out.tall = k < b ? spring(k, a, b, 0.2) : 1 - 0.15 * landed(b) - 0.12 * landed(c) - 0.1 * landed(d);
      out.greet = near;
      out.joy = 1 - k * 0.5;
      break;
    }
    case "dry": {
      // From its nose to its tail, as a dog does it.
      const h = Math.sin(Math.PI * Math.sqrt(k)) ** 0.7;
      out.ry = 0.34 * h * Math.sin(t * TAU * 7.5);
      out.rz = 0.13 * h * Math.sin(t * TAU * 7.5 + 1.1);
      out.awake = 1 - 0.5 * h;
      break;
    }
    case "hop": {
      out.y = 0.42 * air(k, 0.14, 0.52) + 0.2 * air(k, 0.56, 0.86);
      out.tall = k < 0.54 ? spring(k, 0.14, 0.52) : 1 - 0.1 * Math.exp(-(k - 0.54) * 9) * Math.cos((k - 0.54) * 26);
      out.joy = 0.8 * (1 - k);
      break;
    }
    case "sneeze": {
      // In, in, in… and out.
      const a = 0.55;
      if (k < a) {
        const inhale = (k / a) * (0.82 + 0.18 * Math.sin((k / a) * 15));
        out.rx = -0.24 * inhale;
        out.tall = 1 + 0.1 * inhale;
        out.awake = 1 - 0.8 * inhale;
      } else {
        const after = (k - a) / (1 - a), snap = Math.exp(-after * 5);
        out.rx = 0.5 * snap * Math.cos(after * 5);
        out.z = 0.22 * snap;
        out.y = 0.1 * bump(after * 2.4);
        out.tall = 1 - 0.13 * snap;
        out.awake = clamp01(0.1 + after * 2.4);
      }
      break;
    }
    case "hiccup": {
      out.y = 0.15 * air(k, 0.02, 0.5);
      out.tall = 1 + 0.1 * bump(k * 1.6) - 0.05 * bump((k - 0.6) / 0.4);
      out.rx = -0.07 * bump(k * 1.6);
      break;
    }
  }
  return out;
}

/** What it has while it waits to be helped, laid over whatever it is doing. */
export function moodAt(mood: Mood, t: number, out: Pose): Pose {
  rest(out);
  switch (mood) {
    case "shiver": {
      const gust = 0.35 + 0.65 * smooth(0.5 + 0.5 * Math.sin(t * 1.3));
      out.x = 0.016 * gust * Math.sin(t * TAU * 11);
      out.rz = 0.014 * gust * Math.sin(t * TAU * 9.3 + 1);
      out.tall = 0.965;
      out.awake = 0.82;
      break;
    }
    case "pant":
      out.tall = 1 + 0.026 * Math.sin(t * TAU * 2.6);
      out.rx = 0.05;
      out.awake = 0.66;
      break;
    case "droop":
      // Nods, catches itself, and nods again.
      out.awake = 0.34 + 0.4 * Math.exp(-(((t * 0.24) % 1) * 7));
      out.rx = 0.12 * (1 - Math.exp(-(((t * 0.24) % 1) * 3)));
      break;
    case "fidget":
      out.rz = 0.07 * Math.sin(t * 2.6) * smooth(0.5 + 0.5 * Math.sin(t * 0.7));
      out.y = 0.03 * Math.abs(Math.sin(t * 5.2)) * smooth(0.5 + 0.5 * Math.sin(t * 0.7));
      out.awake = 1;
      break;
    default:
      out.awake = 0.9;
  }
  return out;
}
/** Those two come now and then by themselves: the seconds between, and what. */
export const MOOD_ACT: Readonly<Partial<Record<Mood, { move: PetMove; every: number }>>> = {
  sneezy: { move: "sneeze", every: 5.2 }, hiccups: { move: "hiccup", every: 2.3 },
};
