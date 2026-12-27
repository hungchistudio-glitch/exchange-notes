import * as THREE from "three";

import { clamp01, hash, mix, smooth, type SoulFrame } from "./soul";

/* =========================================================
   Lids, and the third one (Chi, 2026-12-26: 看這影片並把眼睛細節結合到龍及
   變色龍等等相關動物，以真實性為主).

   The film was of a crocodile's eye. What it does that a fox's does not:

   - Its pupil is a slit in the light and opens in the dark, or when it is
     touched. A dragon's comes to that as it grows: a hatchling's is round,
     or it looks cross.
   - A third lid, a film one can still see through, is drawn across the eye
     from the corner by its nose, over the ball and under the two lids. The
     dragon's goes slowly, every second or third blink, a moment after it is touched,
     and first of all as it falls asleep; a bird's crosses with every blink
     and is gone before one is sure of it.
   - It shuts its eye from below as much as from above.

   A chameleon has no such corner: its two lids are one, a cone of scales
   round a hole hardly wider than its pupil, and the hole closes (`open`).

   The film and the slit are drawn by the eye itself (realism/skin.ts,
   "glass-eye"), so they cost no triangle and no draw: `flow` is how far the
   film has come and which side its nose is.
   ========================================================= */

/** The name of an eye's own upper lid, where it has one: it turns down over the eye. An eye without one is pressed flat. */
export const LID = "upper-lid";
export const LOW_LID = "lower-lid";
/** How far a lid turns to meet the lower one. */
export const LID_SHUT = 1.15;

export type Wild = {
  /** A reptile's third lid is slow, a bird's quick; a chameleon has none to see. */
  third: "slow" | "quick" | "none";
  /** How much of a reptile's grain, spots and cracks is in its iris, 0..1. */
  grain: number;
  /** The wet flesh inside its lids, in the corner by its nose and along the film's edge. */
  flesh: number;
  /** Half its pupil in the dark, or touched; `pupil` (FoxEyes) is what it is in the light. */
  dark: readonly [number, number];
  /** Lids that are one, and leave a hole this wide (its half angle). */
  open?: number;
};

/** What a lid remembers of its eye: plain, since a clone() copies it. */
type Kept = { shut?: number; rise?: number; wild?: Pick<Wild, "third" | "dark"> & { light: readonly [number, number] } };

/** Shuts an eye by its lids: `k` 0 as built .. 1 shut. False for one that has none. */
export function shutLids(eye: THREE.Object3D, k: number) {
  const upper = eye.getObjectByName(LID);
  if (!upper) return false;
  const { shut = LID_SHUT, rise = 0 } = upper.userData as Kept;
  upper.rotation.x = k * shut;
  const lower = rise ? eye.getObjectByName(LOW_LID) : null;
  if (lower) lower.rotation.x = -k * rise;
  return true;
}

type Glass = { uSkinFlow: { value: THREE.Vector3 }; uSkinPupil: { value: THREE.Vector2 } };
/** What its ball of glass is drawn by, once it is made real. */
function glassOf(eye: THREE.Object3D): Glass | null {
  const ball = eye.getObjectByName("life-pupil")?.children[0] as THREE.Mesh | undefined;
  return ((ball?.material as THREE.Material | undefined)?.userData.skin as Glass | undefined) ?? null;
}
/** Draws the film across (0 folded away in its corner .. 1 right over) and opens the pupil (0 in the light .. 1 in the dark). */
export function drawFilm(eye: THREE.Object3D, film: number, wide: number) {
  const wild = (eye.getObjectByName(LID)?.userData as Kept | undefined)?.wild, glass = wild && glassOf(eye);
  if (!wild || !glass) return;
  glass.uSkinFlow.value.x = film;
  glass.uSkinPupil.value.set(mix(wild.light[0], wild.dark[0], wide), mix(wild.light[1], wild.dark[1], wide));
}

/** How far across a film is, `t` seconds after it set out: over, held a moment, and back a little faster. */
export function crossing(t: number, third: "slow" | "quick") {
  const [over, held, back] = third === "slow" ? [0.55, 0.8, 0.42] : [0.09, 0.06, 0.13];
  return t <= 0 ? 0 : t < over ? smooth(t / over) : t < over + held ? 1 : 1 - smooth((t - over - held) / back);
}

/** How long after a touch the film follows: first its pupils open. */
const AFTER_TOUCH = 0.7;

/** The two eyes of an animal with a third lid. */
export class WildEyes {
  private touched = -9;
  private was = false;
  private wide = 0;
  private readonly third: Wild["third"];

  private constructor(private readonly eyes: readonly THREE.Object3D[], wild: NonNullable<Kept["wild"]>) { this.third = wild.third; }

  /** Those of these eyes, or null: a fox's, a fawn's. */
  static of(eyes: readonly THREE.Object3D[]) {
    const wild = (eyes[0]?.getObjectByName(LID)?.userData as Kept | undefined)?.wild;
    return wild ? new WildEyes(eyes, wild) : null;
  }

  /** `open` as its soul has it, 0 asleep .. 1 awake. Gives how far open its lids are. */
  update(f: SoulFrame, seed: number, calm: number, open: number) {
    const { third } = this, every = (3.1 + hash(seed) * 2) * (1 + calm * 1.3), clock = f.t + seed * 1.7;
    // (A grown one blinks seldom: every other time is the film's.)
    const of = calm > 0.5 ? 2 : 3, turn = Math.floor(clock / every) % of === of - 1, at = clock % every, lasts = 0.16 * (1 + calm * 0.9);
    let blinks = at < lasts ? Math.sin((at / lasts) * Math.PI) : 0, film = 0, lids = open;
    if (f.joy > 0.6 && !this.was) this.touched = f.t + AFTER_TOUCH;
    this.was = f.joy > 0.3;
    if (third !== "none") {
      // As it falls asleep the film comes first, and its lids over that.
      film = 1 - smooth((open - 0.45) / 0.4);
      lids = smooth(open / 0.55);
      if (third === "slow") {
        film = Math.max(film, turn ? crossing(at, third) : 0, crossing(f.t - this.touched, third));
        if (turn) blinks = 0;
      } else {
        film = Math.max(film, crossing(at, third));
        // Now and then its lids come with it.
        if (!turn) blinks *= 0.3;
      }
    }
    const lid = Math.max(0.08, lids * (1 - blinks * 0.92) * (third === "slow" ? 1 - film * 0.26 : 1));
    // Its pupil opens slowly and shuts fast, as anyone's does.
    const dark = clamp01(Math.max(f.night * 0.6, f.joy * 1.3, (1 - lid) * 0.6));
    this.wide += (dark - this.wide) * (1 - Math.exp(-f.dt * (dark > this.wide ? 4 : 7)));
    for (const eye of this.eyes) drawFilm(eye, film, this.wide);
    return lid;
  }
}
