import type { SortedAs } from "@/lib/types/app";

/* =========================================================
   A card under a finger (Chi, 2026-12-31: 快速分類 · 一張張滑過去)

   Which way it leans, whether letting go there sorts it, how it turns, and
   where it goes. Only sums: components/review/sort/SortDeck.tsx draws them.

   Right is known, left is to learn, down is for later. Up is nothing, and
   the card is loath to go there.
   ========================================================= */

export type Size = { width: number; height: number };
export type Lean = {
  as: SortedAs;
  /** How far that way: 1 where letting go sorts it. */
  reach: number;
};

/** Where that is, in parts of the card's own width and height. */
const ACROSS = 0.28;
const DOWN = 0.22;
/** A card let go in motion is taken to be where it would have been this much later, in milliseconds. */
const GLIDE = 170;
/** Under this many pixels it was a press, however quick. */
const LEAST = 22;
/** How much of the finger's way up it follows. */
const LOATH = 0.35;
/** Degrees, at a card's width across. */
const TURN = 17;
const MOST_TURN = 14;

const bounded = (value: number, most: number) => Math.max(-most, Math.min(most, value));

export function leanOf(x: number, y: number, { width, height }: Size): Lean {
  const across = Math.abs(x) / Math.max(1, width * ACROSS);
  const down = y / Math.max(1, height * DOWN);
  return down > across ? { as: "later", reach: down } : { as: x > 0 ? "known" : "learn", reach: across };
}

/** What letting go there says of the word, at so many pixels a millisecond; null, and it goes back. */
export function letGo(x: number, y: number, vx: number, vy: number, size: Size): SortedAs | null {
  if (Math.hypot(x, y) < LEAST) return null;
  const here = leanOf(x, y, size);
  const soon = leanOf(x + vx * GLIDE, y + vy * GLIDE, size);
  // Thrown back the way it came, it is not sorted, however far it had been taken.
  return soon.as === here.as && soon.reach >= 1 ? here.as : null;
}

/** Where the card is when the finger has gone so far up or down. */
export const followed = (dy: number) => (dy < 0 ? dy * LOATH : dy);

/** How it turns: about the finger, so the other way when held by its lower half. */
export const turnOf = (x: number, width: number, held: 1 | -1) => bounded((x / Math.max(1, width)) * TURN * held, MOST_TURN);

/** How fast a finger was moving as it let go, from where it has just been; pixels a millisecond. */
export function speedOf(trail: readonly { x: number; y: number; t: number }[], now: number): { vx: number; vy: number } {
  const recent = trail.filter(({ t }) => now - t <= 90);
  const [first, last] = [recent[0], recent.at(-1)];
  if (!first || !last || last.t - first.t < 8) return { vx: 0, vy: 0 };
  return { vx: (last.x - first.x) / (last.t - first.t), vy: (last.y - first.y) / (last.t - first.t) };
}

export type Place = { x: number; y: number; turn: number; /** How plainly it is seen, 0 to 1. */ seen: number };

/** The front card, and the two waiting behind it. */
export const PLACES: readonly Place[] = [
  { x: 0, y: 0, turn: 0, seen: 1 },
  { x: 3, y: 11, turn: -1, seen: 0.75 },
  { x: -6, y: 22, turn: -4, seen: 0.45 },
];

/** Where a card stands, and how large it is drawn when not as large as it is. */
export type Stand = Omit<Place, "seen"> & { scale?: number };

export const transformOf = ({ x, y, turn, scale }: Stand) =>
  `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${turn.toFixed(3)}deg)${scale === undefined ? "" : ` scale(${scale.toFixed(3)})`}`;

/** A card behind, coming up as the one before it goes: 0 where it waited, 1 in the next place. */
export function risen(from: number, t: number): Place {
  const [a, b] = [PLACES[from], PLACES[from - 1]];
  const between = (key: keyof Place) => a[key] + (b[key] - a[key]) * t;
  return { x: between("x"), y: between("y"), turn: between("turn"), seen: between("seen") };
}

/** Where a sorted card goes: off its side of the screen, or small into the key that puts it aside, so far from where it lies. */
export function wayOut(as: SortedAs, { width, height }: Size, screenWidth: number, key: { x: number; y: number }): Stand {
  if (as === "later") return { x: key.x, y: key.y, turn: 0, scale: 0.1 };
  const side = as === "known" ? 1 : -1;
  return { x: side * (screenWidth / 2 + width * 0.72), y: height * 0.06, turn: side * 19 };
}

/** How long it takes to get there, in milliseconds: as fast as it was thrown, within reason. */
export const flightOf = (distance: number, speed: number) => Math.round(Math.max(210, Math.min(380, distance / Math.max(1.15, speed))));
