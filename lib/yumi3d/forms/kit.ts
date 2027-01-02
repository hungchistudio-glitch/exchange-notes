import * as THREE from "three";

import { alive, drowse, Mouth, Snore } from "../companions";
import { group } from "../outfitKit";
import { Tendril, type Animal } from "../souls/creatures";
import { Glow, Motes } from "../souls/props";
import { asArms, asWings } from "../souls/limbs";
import { greeting, hash, Spring, TAU, type SoulFrame } from "../souls/soul";
import {
  behindAt,
  besideAt,
  GUARDIAN_SCALE,
  onRing,
  type FormPiece,
} from "./crystal";

/* =========================================================
   What every form after the first shares (Chi, 2026-12-12)

   Each animal's body, head and armour are its own (souls/*Shape.ts, the
   form's own file, jewels.ts). Here is only what they have in common:

   - `at`, `turned`, `sized`: an object put where it goes.
   - `addTail`, `tipsOf`, `followTips`: tails, and what they carry.
   - `ringForm`, `besideForm`, `behindForm`: where on her a form is worn.
   - `formLife`: what every form does (it naps and wakes, breathes, looks
     about with a steady gaze, its tails and limbs sway, its wings open, its
     lights burn brighter at night and when touched), with room for its own.

   Sizes are in the fox's units (fox.ts): one standing beside her is about
   1.9 tall before it is scaled, a guardian's chest about 1.3 across.
   ========================================================= */

export type Piece = Parameters<Parameters<typeof alive>[1]>[0];
export type V3 = readonly [number, number, number];

// --------------------------------------------------------------- growing

/** An object moved to where it goes. */
export function at<T extends THREE.Object3D>(object: T, x: number, y: number, z: number): T {
  object.position.set(x, y, z);
  return object;
}

/** An object turned. */
export function turned<T extends THREE.Object3D>(object: T, x: number, y = 0, z = 0): T {
  object.rotation.set(x, y, z);
  return object;
}

/** An object scaled. */
export function sized<T extends THREE.Object3D>(object: T, x: number, y = x, z = x): T {
  object.scale.set(x, y, z);
  return object;
}

/** A small flame: a teardrop that burns from within. */
export function flameGeometry() {
  const points = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return new THREE.Vector2(Math.sin(t * Math.PI) * (0.5 - t * 0.32) * (t < 0.5 ? 1 : 1 - (t - 0.5) * 0.9), t * 1.6 - 0.5);
  });
  return new THREE.LatheGeometry(points, 6);
}

// ----------------------------------------------------------------- tails

export type Tail = { tail: Tendril; root: THREE.Group; bend: number; phase: number; wave: number; segments: number; around: number };

/** A point of a tail in its parent's frame: ring `ring`, the point `k` of it. */
function pointOf(one: Tail, ring: number, k: number, into: THREE.Vector3) {
  one.tail.pointAt(ring, k, into);
  one.root.updateMatrix();
  return into.applyMatrix4(one.root.matrix);
}

/** Where a tail's tip is, in its parent's frame: the root does not move, only the tail's own points. */
function tipOf(one: Tail, into: THREE.Vector3) {
  return pointOf(one, one.segments, 0, into);
}

const scratchA = new THREE.Vector3();
const scratchB = new THREE.Vector3();
/** Which way a tail's end points, as an angle about Z from +Y. */
function tipAngle(one: Tail) {
  const ring = one.segments - 3;
  pointOf(one, ring, 0, scratchA);
  pointOf(one, ring, one.tail.opposite, scratchB);
  scratchA.add(scratchB).multiplyScalar(0.5);
  tipOf(one, scratchB).sub(scratchA);
  return Math.atan2(-scratchB.x, scratchB.y);
}

/** A full brush of a tail: thin at the root, round in the middle, a soft point. */
export const fullBrush = (r: number) => (t: number) => r * (0.32 + 0.68 * Math.sin(Math.min(1, t / 0.78) * Math.PI * 0.62)) * (t > 0.8 ? Math.sqrt(Math.max(0.0004, 1 - ((t - 0.8) / 0.2) ** 2)) : 1);

export function addTail(parent: THREE.Object3D, material: THREE.Material, length: number, radius: number | ((t: number) => number), from: V3, turn: number, bend: number, phase: number, options: { wave?: number; lean?: number; segments?: number; around?: number } = {}): Tail {
  const segments = options.segments ?? 20;
  const around = options.around ?? 14;
  const tail = new Tendril(material, length, typeof radius === "number" ? fullBrush(radius) : radius, segments, around);
  const root = group(tail.mesh);
  root.position.set(...from);
  root.rotation.set(options.lean ?? 0, 0, turn);
  parent.add(root);
  const wave = options.wave ?? 0.07;
  tail.pose(bend, wave, phase);
  return { tail, root, bend, phase, wave, segments, around };
}

/** Something carried at the end of each tail, built where the tip rests, pointing the way it points. */
export type Tip = { one: Tail; holder: THREE.Group; rest: THREE.Vector3; angle: number };
export function tipsOf(parent: THREE.Object3D, tails: Tail[], make: () => THREE.Object3D): Tip[] {
  return tails.map(one => {
    const rest = tipOf(one, new THREE.Vector3());
    const angle = tipAngle(one);
    const holder = group(make());
    holder.position.copy(rest);
    holder.rotation.z = angle;
    parent.add(holder);
    return { one, holder, rest, angle };
  });
}
const tipNow = new THREE.Vector3();
export function followTips(piece: Piece, tips: Tip[]) {
  for (const { one, holder, rest, angle } of tips) {
    tipOf(one, tipNow);
    piece.move(holder, tipNow.x - rest.x, tipNow.y - rest.y, tipNow.z - rest.z);
    piece.turn(holder, 0, 0, tipAngle(one) - angle);
  }
}

/** Wraps a built soul with more of its own, which needs the piece. */
export function withMore(front: THREE.Object3D, more: (piece: Piece) => ((f: SoulFrame) => void) | void) {
  const base = front.userData.soul as Parameters<typeof alive>[1];
  front.userData.soul = ((piece: Piece) => {
    const own = base(piece);
    const extra = more(piece);
    return (f: SoulFrame) => { own(f); extra?.(f); };
  }) as typeof base;
  return front;
}

// ------------------------------------------------------------------ head

export type Head = { look: Animal; mouth: Mouth; face: THREE.Group };

// ----------------------------------------------------------------- limbs

export type Limb = { tendril: Tendril; bend: number; wave: number; phase: number; curl?: number; sway?: number };

// ----------------------------------------------------------------- places

export const ringForm = (front: THREE.Group, degrees: number, scale: number): FormPiece => {
  front.scale.setScalar(scale);
  return { band: group(), front, alive: true, at: onRing(front, degrees) };
};
export const besideForm = (front: THREE.Group, scale: number): FormPiece => {
  front.scale.setScalar(scale);
  return { band: group(), front, alive: true, at: besideAt(front) };
};
export const behindForm = (front: THREE.Group, scale = GUARDIAN_SCALE): FormPiece => {
  front.scale.setScalar(scale);
  return { band: group(), front, alive: true, at: behindAt(front) };
};

// ------------------------------------------------------------------ life

export type FormLife = {
  seed: number;
  head: Head;
  /** Where its head is held awake and where it sinks asleep. */
  up: V3;
  down: V3;
  tilt?: number;
  /** What breathes. */
  body?: THREE.Object3D;
  tails?: Tail[];
  tips?: Tip[];
  limbs?: Limb[];
  /** Opened and folded slowly, wide with joy. */
  wings?: Array<{ pivot: THREE.Object3D; side: number; amp?: number; speed?: number; joy?: number }>;
  /** A wing that beats fast (a hummingbird, an insect). */
  beats?: Array<{ pivot: THREE.Object3D; side: number; amp: number; hz: number }>;
  swordArm?: THREE.Object3D;
  shieldArm?: THREE.Object3D;
  weapon?: THREE.Object3D;
  whip?: Tendril;
  /** Floats up and down. */
  float?: Array<{ part: THREE.Object3D; amp: number; speed?: number; phase?: number }>;
  /** Turns slowly round. */
  spin?: Array<{ part: THREE.Object3D; speed: number; axis: "x" | "y" | "z" }>;
  lights?: Array<{ parent?: THREE.Object3D; at: V3; colour: number; size: number; base: number }>;
  /** Jets that flare when it moves and with joy. */
  jets?: Array<{ at: V3; colour: number; size: number }>;
  snore?: V3;
  /** Little lights that circle it. */
  orbit?: { geometry: THREE.BufferGeometry; material: THREE.Material; count: number; r: number; y: number; z: number; speed: number; size: number; tilt?: number; colour: number; x?: number };
  more?: (piece: Piece) => ((f: SoulFrame) => void) | void;
};

/** How many times its own radius a spark's halo is across. */
const HALO = 11;

/** The radius of an animal's skull in its head's own units (souls/creatures.ts, animal). */
export const SKULL = 0.5;

/**
 * A knight's salute, as it greets the reader (soul.ts, greet), in radians at
 * its height: the sword arm up and in before its face, and the weapon turned
 * back in its hand by nearly as much, so a sword, a spear or a staff is held
 * upright there rather than levelled at the reader; the shield arm drawn in.
 */
export const SALUTE = { arm: [-1.5, 0.7], weapon: [1.35, -0.6], shield: [-0.45, -0.3] } as const;

/** What every form does (fox.ts's, for all of them), and what is its own on top. */
export function formLife(front: THREE.Object3D, life: FormLife) {
  const { look, mouth, face } = life.head;
  front.userData.talks = {};
  /* A tap on it brings the camera to its face and chest, not to the whole
     of it: a knight with its spear, or a guardian with its wings, is as big
     as she is, and framed whole it hardly came nearer (Chi, 2026-12-12:
     點到寵物時應該要 zoom in). Its head is marked with its skull's radius
     (souls/creatures.ts, animal), and souls/ends.ts frames from that, a
     little below it to take in the chest: never from what the head wears. */
  life.head.look.head.userData.closeLook = SKULL;
  // A knight gives the hand its shield is on: the other has a weapon in it.
  if (life.shieldArm) asArms(life.shieldArm, life.swordArm);
  if (life.wings) asWings(life.wings.map(one => one.pivot));
  else if (life.beats) asWings(life.beats.map(one => one.pivot));
  return alive(front, piece => {
    const snore = life.snore ? new Snore(piece, face, life.snore, 0.2) : null;
    const tails = life.tails ?? [];
    const wags = tails.map(one => new Spring(one.bend, 1, 0.35));
    const glows = (life.lights ?? []).map(l => ({ glow: new Glow(piece, l.parent ?? front, l.colour, l.size, l.at), base: l.base }));
    const jets = (life.jets ?? []).map(j => new Glow(piece, front, j.colour, j.size, j.at));
    const o = life.orbit;
    const motes = o ? new Motes(piece, front, o.count, o.geometry, o.material) : null;
    /* A spark's halo goes by how big the spark is. It went by `size` alone,
       and a spark of 0.02 wore a light four across: nine of them, each most of
       the screen, laid over one another and again in the mirror, an orange
       mist that cost a phone more than the whole of the pet (2026-12-15). */
    if (o && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const halo = o ? o.geometry.boundingSphere!.radius * o.size * HALO : 0;
    const moteGlows = o ? Array.from({ length: o.count }, () => new Glow(piece, front, o.colour, halo)) : [];
    const extra = life.more?.(piece);
    return (f: SoulFrame) => {
      drowse(f, look, mouth, life.seed, life.up, life.down, life.tilt ?? -0.22);
      snore?.update(f);
      /* Greeting the reader before it talks (Chi, 2026-12-13: 說話前先有反應;
         soul.ts, greet): each form with what it has. A knight raises its
         sword before its face and brings its shield in; wings open wide; its
         chest swells, its lights and jets flare, what circles it swings
         out, a whip cracks and tentacles ripple. The hop is the soul's. */
      const hi = greeting(f.greet);
      const cold = f.world.snow * (1 - f.joy);
      tails.forEach((one, i) => {
        const swing = Math.sin(f.c * 0.9 - i * 0.55) * 0.22 * (0.25 + f.awake) + f.joy * Math.sin(f.t * 12 - i * 0.7) * 0.45;
        const bend = wags[i].to(one.bend - cold * 0.6 + swing, f.dt);
        one.tail.pose(bend, one.wave + f.awake * 0.05 + f.joy * 0.08, f.t * (1 + f.awake * 1.4) + one.phase, 0.06, 1, Math.sin(f.c * 0.47 + i) * 0.3 * f.awake);
      });
      if (life.tips) followTips(piece, life.tips);
      for (const limb of life.limbs ?? []) {
        const sway = limb.sway ?? 0.1;
        limb.tendril.pose(limb.bend + Math.sin(f.c * 0.8 + limb.phase) * sway * (0.3 + f.awake) + f.joy * Math.sin(f.t * 9 + limb.phase) * 0.25 + hi * Math.sin(f.t * 14 + limb.phase) * 0.3, limb.wave + f.awake * 0.03, f.t * (0.8 + f.awake * 0.8) + limb.phase, 0.04, 1, (limb.curl ?? 0) + Math.sin(f.c * 0.6 + limb.phase) * 0.25 * f.awake);
      }
      if (life.whip) life.whip.pose(0.9 + Math.sin(f.c * 1.3) * 0.5 * f.awake - f.joy * 0.8 - hi * 1.0, 0.12 + f.joy * 0.25, f.t * (2 + f.joy * 6), 0.1, 1, Math.sin(f.c * 0.9) * 1.2);
      if (life.body) piece.size(life.body, 1 + hi * 0.035, 1 + Math.sin(f.t * 1.5) * 0.022 + hi * 0.05, 1 + Math.sin(f.t * 1.5) * 0.018 + hi * 0.035);
      for (const w of life.wings ?? []) piece.turn(w.pivot, 0, w.side * (Math.sin(f.c * (w.speed ?? 0.6) + (w.side > 0 ? 0.4 : 0)) * (w.amp ?? 0.1) - f.joy * (w.joy ?? 0.3) - hi * 0.35), w.side * (Math.sin(f.c * (w.speed ?? 0.6) * 0.7) * 0.04 + hi * 0.42));
      for (const b of life.beats ?? []) piece.turn(b.pivot, 0, b.side * Math.sin(f.t * b.hz * TAU) * b.amp * (0.3 + f.awake * 0.7), 0);
      if (life.swordArm) piece.turn(life.swordArm, Math.sin(f.c * 0.8) * 0.05 - f.joy * 0.4 + hi * SALUTE.arm[0], 0, Math.sin(f.c * 0.6) * 0.04 - f.joy * 0.25 + hi * SALUTE.arm[1]);
      if (life.shieldArm) piece.turn(life.shieldArm, Math.sin(f.c * 0.7 + 1) * 0.04 + hi * SALUTE.shield[0], 0, hi * SALUTE.shield[1]);
      if (life.weapon) piece.turn(life.weapon, Math.sin(f.t * 1.1) * 0.03 + hi * SALUTE.weapon[0], 0, hi * SALUTE.weapon[1]);
      for (const fl of life.float ?? []) piece.move(fl.part, 0, Math.sin(f.t * (fl.speed ?? 0.9) + (fl.phase ?? 0)) * fl.amp, 0);
      for (const sp of life.spin ?? []) {
        const a = f.c * sp.speed;
        piece.turn(sp.part, sp.axis === "x" ? a : 0, sp.axis === "y" ? a : 0, sp.axis === "z" ? a : 0);
      }
      for (const { glow, base } of glows) glow.set(base * (0.55 + f.awake * 0.25 + f.joy * 0.5 + f.night * 0.3 + hi * 0.9), 1 + Math.sin(f.t * 2.3) * 0.08 + hi * 0.25);
      jets.forEach((jet, i) => jet.set((0.35 + f.awake * 0.25 + f.joy * 0.6 + f.night * 0.25 + hi * 0.8) * (0.85 + Math.sin(f.t * 17 + i) * 0.15), 1 + f.joy * 0.4 + hi * 0.5));
      if (o && motes) {
        motes.show(true);
        for (let i = 0; i < o.count; i += 1) {
          const a = f.c * o.speed + (i / o.count) * TAU;
          const bob = Math.sin(f.t * 1.7 + i * 1.3) * 0.04;
          const r = o.r * (1 + hi * 0.4);
          const x = (o.x ?? 0) + Math.cos(a) * r, y = o.y + Math.sin(a) * r * (o.tilt ?? 0.5) + bob, z = o.z + Math.sin(a) * 0.15;
          const flicker = 0.85 + Math.sin(f.t * 9 + hash(i) * 20) * 0.15;
          motes.set(i, x, y, z, o.size * flicker, 0, a, 0);
          moteGlows[i].sprite.position.set(x, y, z);
          moteGlows[i].set(0.55 * (0.6 + f.joy * 0.4), flicker);
        }
      }
      extra?.(f);
    };
  });
}
