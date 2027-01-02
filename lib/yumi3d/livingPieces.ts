import * as THREE from "three";
import type { MouthBeat } from "@/lib/shop/petMouth";

import { bake } from "./outfitKit";
import { lighten, realise } from "./realism";
import { hasSoul, soulFor } from "./souls/registry";
import type { Mood, PetMove } from "./souls/moves";
import type { Show } from "./souls/shows";
import { Piece, Soul, type ClothGesture, type Sight, type SoulBuilder, type SoulFrame } from "./souls/soul";
import { soulWorld } from "./souls/world";
import { spread, weld } from "./weld";

/* =========================================================
   Living pieces: shop pieces that move on Yumi (Chi, 2026-12-08)

   After the Living Specimens (livingSkins.ts), Chi asked for at least
   twenty-nine more pieces with life (生命感的飾品) and chose all of the
   thirty-nine put to her, with all three kinds of life:
   - 跟著 Yumi 的動作搖晃: a piece that hangs (a charm, a mouth piece, an
     earring) swings from the point it hangs by as she turns, floats and is
     dragged: a damped pendulum driven by how that point accelerates.
   - 自己一直在動: steam, flame, spinning, rocking, breathing, rippling,
     bubbles, sound rings, drips, sparkles, on a loop of their own.
   - 摸到或掃描時有反應: a finger on the piece, or the shop's scan ring
     passing over it as it goes on, gives it a nudge (a swing, a puff, a
     spin, a burst).
   They cost more for it (a migration, `*_yumi_shop_living_pieces.sql`).

   Then every piece (Chi, 2026-12-09: 把商店裡更多商品改成有生命的; every
   group put to her, the game rewards too), with four more kinds of life:
   - 跟著 Yumi 的動作: besides the hanging pieces, a necklace swings out
     from its two studs, a hat sits loose and rocks as she turns, and a
     scarf's ends trail and flutter (`Cloth`, from outfit.ts's
     `userData.lifeCloth` on the scarf's front).
   - 眼睛跟著你看: with a pupil or an iris on, the shop's stand turns her
     gaze to the pointer (scene.ts, `lookAt`), and back when it lets go.
   - 碰到會有聲音: a finger on a piece plays its `voice` (a mark, or its
     slot's), through the interface sounds and their setting.
   - 夜間模式會發光: in Yumi Cosmic its lamps, lava and starlight glow
     (`glow` marks, and every strongly emissive part on its own).
   Only the pieces that move plainly cost more (lib/shop/livingPieces.ts);
   those whose life is a glint or a slow turn keep their price.

   How a piece says what moves: its builder marks parts with
   `userData.life` (a `LifeMark`, below); the mount it hangs from is marked
   `userData.lifeHang` (outfit.ts). `bringPieceToLife` reads the marks once,
   when the piece is put on, adds the emitters' sprites (so the scan ring's
   clipping plane is adopted with the rest, dressScan.ts) and returns a
   handle the outfit rig ticks every frame.

   Since 2026-12-10 the pieces that had only those have a character too
   (souls/soul.ts): what they do of their own accord, over all of this.

   Smooth: transforms only, never a material a builder may share; emitters
   are small pools of sprites made once; nothing is allocated per frame.
   Geometry that is moved is the piece's own copy. Reduced motion:
   everything holds still (a glow at night still shows, unmoving).
   ========================================================= */

type Axis = "x" | "y" | "z";
type Vec3 = readonly [number, number, number];

/** What a piece sounds like under a finger (lib/sound/interfaceSounds.ts). */
export type PieceSound =
  | "chime" | "bell" | "clink" | "glass" | "bubble" | "pop" | "crunch" | "rustle"
  | "paper" | "felt" | "wood" | "tick" | "whir" | "sizzle"
  /** Whoever is in it, once they can be heard; a knock until then. */
  | "egg";

/** How a mount marked `userData.lifeHang` swings (true: a hanging piece). */
export type HangSpec = {
  /** Swings a second. */
  hz?: number;
  damp?: number;
  /** Radians either way. */
  limit?: number;
  /** How hard her motion pushes it. */
  gain?: number;
  /** Which way it may swing: about x (to and from the reader), z (side to side), or both. */
  axes?: "xz" | "x" | "z";
  /** About x, the range allowed: a necklace may swing out, never into her. */
  xRange?: readonly [number, number];
  /** It sits on its pivot rather than hanging from it (a hat). */
  above?: boolean;
};

export type LifeMark =
  /** Turns round its own axis at `speed` radians a second. */
  | { kind: "spin"; axis: Axis; speed: number }
  /** Rocks about an axis, `amp` radians, `speed` cycles a second. */
  | { kind: "rock"; axis: Axis; amp: number; speed: number; phase?: number }
  /** Rises and falls `amp` model units. */
  | { kind: "bob"; amp: number; speed: number; phase?: number }
  /** Swells by `amp` of its size and back. */
  | { kind: "breathe"; amp: number; speed: number; phase?: number }
  /** A flame: jittering height and width. */
  | { kind: "flicker"; amp: number }
  /** A level meter's bar: its height jumps with a beat. */
  | { kind: "level"; speed: number; phase?: number }
  /** Cloth or water: its vertices ripple along `along`, moving across `across`. */
  | { kind: "ripple"; along: Axis; across: Axis; amp: number; waves: number; speed: number; from?: "min" | "max" }
  /** Something it gives off, at `at` in its own frame. */
  | { kind: "emit"; what: EmitKind; at: Vec3; size: number; colour: number; rate?: number }
  /** To and fro along an axis, `amp` model units. */
  | { kind: "slide"; axis: Axis; amp: number; speed: number; phase?: number }
  /** Turns `step` radians at a time, every `every` seconds (a hand, a dial, a bead). */
  | { kind: "tick"; axis: Axis; step: number; every: number; phase?: number }
  /** Shuts and opens along `axis` every `every` seconds (lashes, a lamp). */
  | { kind: "blink"; every: number; axis?: Axis; phase?: number }
  /** A soft light at `at`, only at night (Yumi Cosmic), breathing at `pulse` a second. */
  | { kind: "glow"; at: Vec3; size: number; colour: number; pulse?: number }
  /** What it sounds like under a finger. */
  | { kind: "voice"; sound: PieceSound };

export type EmitKind = "steam" | "bubbles" | "rings" | "sparkles" | "drip" | "mist" | "embers" | "fall";

export { movesPlainly, LIVING_PIECE_IDS, LIVING_PIECE_PRICES } from "@/lib/shop/livingPieces";

/** Marks a part; returns it, so a builder can mark as it builds. */
export function life<T extends THREE.Object3D>(object: T, ...marks: LifeMark[]): T {
  const own = (object.userData.life as LifeMark[] | undefined) ?? [];
  object.userData.life = [...own, ...marks];
  return object;
}

/** Who a piece is worn with, and where the reader points. */
export type Company = Pick<SoulFrame, "look" | "friend" | "friendOf" | "eye" | "tones"> & {
  /** Somebody to look at when no finger is about: another living piece she wears, or her own eye. */
  glance(id: string, n: number): THREE.Vector3 | null;
};
const ALONE: Company = { look: null, friend: () => null, friendOf: () => null, eye: { pupil: 1 }, tones: [], glance: () => null };

export type PieceLife = {
  /** Per frame: `seconds` on her clock, `dt` since the last frame, `night` 0 (Standard) .. 1 (Cosmic), and who it is worn with. */
  update(seconds: number, dt: number, reducedMotion: boolean, night?: number, company?: Company): void;
  /** A finger or the scan ring: 0..1. */
  nudge(strength: number): void;
  /** Woken by another piece she wears: its soul only. */
  rouse(strength: number): void;
  /** A syllable it says (lib/shop/petSpeech.ts): its body bounces, its mouth opens. 0..1. */
  speak(strength: number, mouth?: MouthBeat | null): void;
  /** Awake for as long as it waits for an answer to its word (souls/soul.ts, attending). */
  attend(on: boolean): void;
  /** Greets the reader before it talks: its own gesture (souls/soul.ts, greet). */
  greet(): void;
  /** Does one of its moves now (souls/moves.ts). */
  perform(move: PetMove): void;
  /** One of the bond's seven, played out in `her` frame (souls/shows.ts); false while it is at one, or has no body to do it with. */
  play(show: Show, her: THREE.Object3D): boolean;
  /** The reader's hand in it, or the end of it (souls/soul.ts, guide). */
  guide(what: { lift?: number | null; end?: boolean }): void;
  /** What it is playing, and where; null for nothing. */
  readonly sight: Sight | null;
  /** What it has until it is helped. */
  feel(mood: Mood | null): void;
  /** A hand on it: how much it likes the place, and where that is from the middle of its head. */
  stroke(k: number, u?: number, v?: number): void;
  /** In the middle of a move, or under a hand. */
  readonly moving: boolean;
  readonly stroked: boolean;
  /** On a shop card: awake, and its habits one after the other from now. */
  show(): void;
  /** Two friends nodding off together: asleep for so many seconds. */
  hush(seconds: number): void;
  /** Its own animal is out to see a friend (souls/together.ts), and not at home. */
  out(away: boolean): void;
  /** True while it has a soul whose code has not come yet (souls/registry.ts). */
  readonly wantsSoul: boolean;
  /** What its soul has brought it (realism/, `coating`). */
  readonly brought: readonly THREE.Object3D[];
  /** Gives it its soul, once that is here. What the soul brought, for the scene to compile, then `begin`. */
  takeSoul(): { brought: readonly THREE.Object3D[]; begin(): void } | null;
  /** What it sounds like under a finger. */
  readonly voice: PieceSound;
  /** Its middle in world space, for a finger's ray (refreshed each update). */
  readonly centre: THREE.Vector3;
  /** A material of the piece, whose clipping plane is the scan ring's while it runs. */
  readonly probe: THREE.Material | null;
};

// ------------------------------------------------------------ the soft dot

/* A soft round dot for the emitters, made in memory (never on a page canvas:
   livingSkins.ts says why). Each emitter takes its own, so a piece's disposal
   (outfit.ts's disposeObject frees every texture it finds) frees only its own. */
function softDot(ring: boolean): THREE.DataTexture {
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      const a = ring
        ? Math.max(0, 1 - Math.abs(d - 0.78) / 0.14) * (d < 1 ? 1 : 0)
        : Math.pow(Math.max(0, 1 - d), 1.8);
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const texture = new THREE.DataTexture(data, n, n);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/* A four-pointed glint: a bright core and two thin flares across it. */
function starDot(): THREE.DataTexture {
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const u = Math.abs(x + 0.5 - n / 2) / (n / 2);
      const v = Math.abs(y + 0.5 - n / 2) / (n / 2);
      const core = Math.pow(Math.max(0, 1 - Math.hypot(u, v) * 2.4), 1.5);
      const flare = Math.max(Math.exp(-v * 22) * (1 - u), Math.exp(-u * 22) * (1 - v));
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(Math.min(1, core + flare) * 255);
    }
  }
  const texture = new THREE.DataTexture(data, n, n);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// ------------------------------------------------------------- emitters

type Mote = { sprite: THREE.Sprite; material: THREE.SpriteMaterial; born: number; seed: number };

const EMIT: Record<EmitKind, { count: number; life: number; every: number; blend: THREE.Blending; ring?: boolean; opacity: number }> = {
  steam: { count: 7, life: 2.4, every: 0.36, blend: THREE.NormalBlending, opacity: 0.38 },
  mist: { count: 8, life: 1.6, every: 0.9, blend: THREE.NormalBlending, opacity: 0.32 },
  bubbles: { count: 8, life: 1.7, every: 0.24, blend: THREE.NormalBlending, opacity: 0.75, ring: true },
  rings: { count: 4, life: 1.5, every: 0.5, blend: THREE.AdditiveBlending, opacity: 0.7, ring: true },
  sparkles: { count: 8, life: 1.1, every: 0.2, blend: THREE.AdditiveBlending, opacity: 0.9 },
  drip: { count: 2, life: 2.6, every: 1.9, blend: THREE.NormalBlending, opacity: 0.95 },
  embers: { count: 7, life: 1.4, every: 0.28, blend: THREE.AdditiveBlending, opacity: 0.95 },
  fall: { count: 5, life: 3.2, every: 1.1, blend: THREE.NormalBlending, opacity: 0.9 },
};

function hash(n: number) {
  const s = Math.sin(n * 127.1 + 0.37) * 43758.5453;
  return s - Math.floor(s);
}

class Emitter {
  readonly holder = new THREE.Group();
  private readonly motes: Mote[] = [];
  private next = 0;
  private burst = 0;
  private count = 0;
  constructor(parent: THREE.Object3D, private readonly mark: Extract<LifeMark, { kind: "emit" }>) {
    const spec = EMIT[mark.what];
    const map = softDot(!!spec.ring);
    this.holder.position.set(...mark.at);
    this.holder.name = `life-emitter:${mark.what}`;
    for (let i = 0; i < spec.count; i += 1) {
      // A material each (one program for all), so each mote fades on its own.
      const material = new THREE.SpriteMaterial({
        map, color: mark.colour, transparent: true, depthWrite: false, blending: spec.blend, opacity: 0,
      });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      sprite.renderOrder = 4;
      this.holder.add(sprite);
      this.motes.push({ sprite, material, born: -1e9, seed: i + 1 });
    }
    parent.add(this.holder);
  }

  puff(strength: number) {
    this.burst = Math.min(4, this.burst + Math.ceil(strength * 4));
  }

  update(seconds: number, reduced: boolean) {
    const spec = EMIT[this.mark.what];
    const every = spec.every / (this.mark.rate ?? 1);
    if (reduced) {
      for (const m of this.motes) m.sprite.visible = false;
      return;
    }
    if (seconds >= this.next || this.burst > 0) {
      const m = this.motes[this.count % this.motes.length];
      this.count += 1;
      m.born = seconds;
      m.seed = this.count;
      if (this.burst > 0) this.burst -= 1;
      this.next = seconds + every * (0.7 + 0.6 * hash(this.count));
    }
    const s = this.mark.size;
    for (const m of this.motes) {
      const age = (seconds - m.born) / spec.life;
      if (age < 0 || age >= 1) { m.sprite.visible = false; continue; }
      const r1 = hash(m.seed), r2 = hash(m.seed * 1.7 + 3), r3 = hash(m.seed * 2.3 + 7);
      const sp = m.sprite;
      sp.visible = true;
      const fadeIn = Math.min(1, age * 6);
      // In quickly, out slowly; a drip holds until it falls.
      m.material.opacity = spec.opacity * fadeIn * (this.mark.what === "drip" ? 1 - Math.max(0, age - 0.8) * 5 : Math.pow(1 - age, 1.3));
      switch (this.mark.what) {
        case "steam": {
          // Rising and curling, widening as it thins.
          const curl = Math.sin(age * 5 + r1 * 6.28) * s * 0.9 * age;
          sp.position.set(curl + (r2 - 0.5) * s * 0.6, age * s * 5.5, (r3 - 0.5) * s * 0.5);
          sp.scale.setScalar(s * (0.7 + age * 2.2) * fadeIn);
          break;
        }
        case "mist": {
          // A puff out sideways that spreads and fades.
          const dir = r1 < 0.5 ? -1 : 1;
          sp.position.set(dir * age * s * 3.2, (r2 - 0.3) * age * s * 2, (r3 - 0.5) * s);
          sp.scale.setScalar(s * (0.6 + age * 2.6) * fadeIn);
          break;
        }
        case "bubbles": {
          // Up in a wobbling line, growing a little, and popping.
          const wob = Math.sin(age * 14 + r1 * 6.28) * s * 0.35;
          sp.position.set((r2 - 0.5) * s * 2.4 + wob, age * s * 6, (r3 - 0.5) * s * 1.2);
          sp.scale.setScalar(s * (0.45 + 0.5 * r3 + age * 0.4) * (age > 0.9 ? 1 + (age - 0.9) * 6 : 1));
          break;
        }
        case "rings": {
          // A ring of sound widening out from the source.
          sp.position.set(0, 0, 0);
          sp.scale.setScalar(s * (0.4 + age * 4));
          break;
        }
        case "sparkles": {
          const a = r1 * Math.PI * 2;
          const d = (0.4 + r2) * s * 2.4 * age;
          sp.position.set(Math.cos(a) * d, Math.sin(a) * d + age * s, (r3 - 0.5) * s);
          sp.scale.setScalar(s * (0.6 + r3 * 0.6) * Math.sin(Math.PI * Math.min(1, age * 1.2)));
          break;
        }
        case "drip": {
          // Swells at the lip, then falls.
          const hold = 0.55;
          const fall = Math.max(0, (age - hold) / (1 - hold));
          sp.position.set((r1 - 0.5) * s * 0.6, -fall * fall * s * 9, 0);
          const swell = Math.min(1, age / hold);
          sp.scale.set(s * (0.55 + 0.45 * swell), s * (0.55 + 0.45 * swell) * (1 + fall * 0.6), 1);
          break;
        }
        case "embers": {
          // Sparks off something hot: up fast, wandering, flickering out.
          const wander = Math.sin(age * 9 + r1 * 6.28) * s * 0.8 * age;
          sp.position.set((r2 - 0.5) * s * 1.6 + wander, age * s * 7 * (0.7 + r3 * 0.6), (r3 - 0.5) * s * 0.8);
          sp.scale.setScalar(s * (0.35 + 0.4 * r2) * (1 - age * 0.6) * (0.75 + 0.25 * Math.sin(age * 40 + r1 * 9)));
          break;
        }
        case "fall": {
          // A petal, a leaf, a flake: drifting down, swaying, turning.
          const sway = Math.sin(age * 6 + r1 * 6.28) * s * 1.6;
          sp.position.set((r2 - 0.5) * s * 2 + sway, -age * s * 8, (r3 - 0.5) * s * 1.4 + Math.cos(age * 5 + r2 * 6) * s * 0.5);
          sp.scale.set(s * (0.7 + 0.3 * Math.abs(Math.sin(age * 7 + r3 * 5))), s * (0.55 + 0.2 * r1), 1);
          break;
        }
      }
    }
  }
}

// ------------------------------------------------------------- ripples

/* Cloth and water ripple on the CPU: these meshes are small (a few hundred
   vertices), and a shader would mean a program of their own. The base
   positions are kept once, each point worked out once (weld.ts); the
   geometry is the piece's own (each piece is built afresh, never shared
   between two). */
class Ripple {
  private readonly base: Float32Array;
  private readonly moved: Float32Array;
  private readonly at: Uint32Array;
  private readonly position: THREE.BufferAttribute;
  private readonly min: number;
  private readonly span: number;
  private readonly alongIndex: number;
  private readonly acrossIndex: number;
  constructor(mesh: THREE.Mesh, private readonly mark: Extract<LifeMark, { kind: "ripple" }>) {
    const { geometry, points, at } = weld(mesh.geometry);
    mesh.geometry.dispose();
    mesh.geometry = geometry;
    this.position = geometry.attributes.position as THREE.BufferAttribute;
    this.base = points;
    this.moved = points.slice();
    this.at = at;
    this.alongIndex = "xyz".indexOf(mark.along);
    this.acrossIndex = "xyz".indexOf(mark.across);
    let lo = Infinity, hi = -Infinity;
    for (let i = this.alongIndex; i < this.base.length; i += 3) { lo = Math.min(lo, this.base[i]); hi = Math.max(hi, this.base[i]); }
    this.min = lo;
    this.span = Math.max(1e-6, hi - lo);
    this.position.setUsage(THREE.DynamicDrawUsage);
  }

  update(seconds: number, push: number, reduced: boolean) {
    const { amp, waves, speed } = this.mark;
    const array = this.moved;
    if (reduced) {
      spread(this.base, this.at, this.position.array as Float32Array);
      this.position.needsUpdate = true;
      return;
    }
    for (let i = 0; i < array.length; i += 3) {
      const t = (this.base[i + this.alongIndex] - this.min) / this.span;
      // `from`: the end it hangs by (held still), the low end unless it is said.
      const u = this.mark.from === "max" ? 1 - t : t;
      // Held still at the edge it hangs by, freest at the far edge.
      const free = u * u;
      const w = Math.sin(u * waves * Math.PI * 2 - seconds * speed * Math.PI * 2) * amp * (1 + push) * free;
      array[i] = this.base[i];
      array[i + 1] = this.base[i + 1];
      array[i + 2] = this.base[i + 2];
      array[i + this.acrossIndex] += w;
    }
    spread(array, this.at, this.position.array as Float32Array);
    this.position.needsUpdate = true;
  }
}


// --------------------------------------------------------------- swinging

/* Her motion where a mount is: how its point accelerates, in its parent's
   frame (side to side is her side to side whichever way she faces), read
   from its world position frame to frame. */
class Felt {
  readonly accel = new THREE.Vector3();
  private readonly last = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private readonly now = new THREE.Vector3();
  private readonly inverse = new THREE.Quaternion();
  private started = false;

  /** False on the first frame, with nothing yet to compare. */
  read(node: THREE.Object3D, step: number): boolean {
    node.getWorldPosition(this.now);
    if (!this.started || step <= 0) {
      this.last.copy(this.now);
      this.velocity.set(0, 0, 0);
      this.started = true;
      return false;
    }
    // Acceleration: this frame's velocity less the last one's, over the step.
    const a = this.accel.copy(this.now).sub(this.last).divideScalar(step);
    a.sub(this.velocity).divideScalar(step);
    this.velocity.copy(this.now).sub(this.last).divideScalar(step);
    this.last.copy(this.now);
    const parent = node.parent;
    if (parent) a.applyQuaternion(parent.getWorldQuaternion(this.inverse).invert());
    a.clampLength(0, 40);
    return true;
  }
}

/* A hanging piece swings from the point it hangs by: a damped pendulum
   whose pivot's acceleration (her turning, floating, being dragged) pushes
   it, about her frame's x (towards and away from the reader) and z (side to
   side). About one swing a second, settling in a few. It lags: the pivot
   going one way leaves the piece behind, the other way (until 2026-12-09
   it led, which a turn's pull toward her middle swung into her). A hat sits
   on its pivot rather than under it (`above`), stiffer and only a little;
   a necklace swings out from its studs and never into her (`xRange`). */
const SWING = { hz: 1.15, damp: 2.4, limit: 0.55, gain: 0.5, axes: "xz" as HangSpec["axes"] };
const SWING_LENGTH = 0.32;

class Pendulum {
  private readonly base: THREE.Euler;
  private readonly spec: typeof SWING & { xRange?: readonly [number, number]; above: boolean };
  private ax = 0; private az = 0; private vx = 0; private vz = 0;
  private readonly felt = new Felt();
  constructor(private readonly node: THREE.Object3D, spec: HangSpec | true) {
    this.base = node.rotation.clone();
    this.spec = { ...SWING, above: false, ...(spec === true ? {} : spec) };
  }

  kick(strength: number, seed: number) {
    const k = this.spec.limit / SWING.limit;
    if (this.spec.axes !== "x") this.vz += (hash(seed) < 0.5 ? -1 : 1) * strength * 3.2 * k;
    if (this.spec.axes !== "z") {
      // Out, for a piece that may only swing out (xRange's low end is out).
      const way = this.spec.xRange ? -Math.abs(hash(seed + 1) - 0.5) * 2 : hash(seed + 1) - 0.5;
      this.vx += way * strength * 2.2 * k;
    }
  }

  update(dt: number, reduced: boolean) {
    if (reduced) {
      this.node.rotation.copy(this.base);
      return;
    }
    const step = Math.min(dt, 1 / 20);
    if (!this.felt.read(this.node, step)) return;
    const a = this.felt.accel;
    const { hz, damp, limit, gain, axes, xRange, above } = this.spec;
    const w2 = (hz * Math.PI * 2) ** 2;
    // Below its pivot a piece is left behind; on top of it, it tips back the other way.
    const way = above ? -1 : 1;
    if (axes !== "x") {
      this.vz += (-w2 * this.az - damp * this.vz - way * (a.x / SWING_LENGTH) * gain) * step;
      this.az = THREE.MathUtils.clamp(this.az + this.vz * step, -limit, limit);
    }
    if (axes !== "z") {
      this.vx += (-w2 * this.ax - damp * this.vx + way * (a.z / SWING_LENGTH) * gain) * step;
      const [lo, hi] = xRange ?? [-limit, limit];
      const next = this.ax + this.vx * step;
      this.ax = THREE.MathUtils.clamp(next, lo, hi);
      if (this.ax !== next && xRange) this.vx = 0;
    }
    this.node.rotation.set(this.base.x + this.ax, this.base.y, this.base.z + this.az);
  }
}

// ------------------------------------------------------------------ cloth

/* A scarf's ends (Chi, 2026-12-09: 跟著 Yumi 的動作). The scarf's front
   (its knot and tails) is marked `userData.lifeCloth` where outfit.ts
   mounts it; every mesh in it is moved on the CPU, in the front's own
   frame: the further below the knot, the freer. Her motion leaves the ends
   behind and lets them swing back (a damped spring on how far they trail),
   and a flutter runs down them all the while. Stiff collars hardly hang
   below the knot, so they hardly move. Each mesh moved takes its own copy
   of its geometry, which may be shared. */
const CLOTH_HZ = 1.3;
const CLOTH_DAMP = 3.2;

class Cloth {
  private readonly parts: Array<{
    position: THREE.BufferAttribute;
    /** Its points (weld.ts): which each vertex stands on, where they rest, where they are now, how far below the knot and how far to the side. */
    at: Uint32Array; base: Float32Array; moved: Float32Array; depth: Float32Array; side: Float32Array;
    toLocal: THREE.Matrix3;
    /** Which hand it is: -1 left, 1 right, 0 the middle of the scarf, which is never lifted. */
    hand: number;
  }> = [];
  private readonly reach: number;
  private lagX = 0; private lagZ = 0; private vx = 0; private vz = 0;
  private readonly felt = new Felt();
  private readonly d = new THREE.Vector3();
  /** What its soul asks of it (souls/scarves.ts): an end lifted, drawn close, a wave sent down. */
  readonly gesture: ClothGesture = { left: 0, right: 0, hug: 0, surge: 0, ends: [new THREE.Vector3(), new THREE.Vector3()] };
  private readonly tips: Array<{ part: number; at: number; depth: number; toFront: THREE.Matrix4 } | null> = [null, null];

  constructor(private readonly root: THREE.Object3D, skip: ReadonlySet<THREE.Object3D>) {
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    const relative = new THREE.Matrix4();
    const p = new THREE.Vector3();
    let reach = 0;
    root.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || skip.has(mesh)) return;
      const source = mesh.geometry.attributes.position;
      if (!source || source.itemSize !== 3 || !(source instanceof THREE.BufferAttribute)) return;
      const { geometry, points, at } = weld(mesh.geometry);
      mesh.geometry = geometry;
      const position = geometry.attributes.position as THREE.BufferAttribute;
      position.setUsage(THREE.DynamicDrawUsage);
      relative.multiplyMatrices(inverse, mesh.matrixWorld);
      const toLocal = new THREE.Matrix3().setFromMatrix4(relative).invert();
      const depth = new Float32Array(points.length / 3);
      const side = new Float32Array(points.length / 3);
      for (let i = 0; i < depth.length; i += 1) {
        p.fromArray(points, i * 3).applyMatrix4(relative);
        depth[i] = Math.max(0, -p.y);
        side[i] = p.x;
        const end = p.x < 0 ? 0 : 1;
        if (depth[i] > (this.tips[end]?.depth ?? 0)) this.tips[end] = { part: this.parts.length, at: i, depth: depth[i], toFront: relative.clone() };
        reach = Math.max(reach, depth[i]);
      }
      let lean = 0, weight = 0, low = 0;
      for (let i = 0; i < depth.length; i += 1) { lean += side[i] * depth[i]; weight += depth[i]; low = Math.max(low, depth[i]); }
      lean = weight > 0 ? lean / weight : 0;
      // A whole end is a hand. What hangs in the middle, or hardly hangs, is not.
      const hand = low > 0.2 && Math.abs(lean) > 0.035 ? Math.sign(lean) : 0;
      this.parts.push({ position, at, base: points, moved: points.slice(), depth, side, toLocal, hand });
    });
    this.reach = Math.max(reach, 1e-3);
  }

  update(seconds: number, dt: number, push: number, reduced: boolean) {
    if (reduced) {
      for (const part of this.parts) {
        part.moved.set(part.base);
        spread(part.base, part.at, part.position.array as Float32Array);
        part.position.needsUpdate = true;
      }
      return;
    }
    const step = Math.min(dt, 1 / 20);
    if (this.felt.read(this.root, step)) {
      const a = this.felt.accel;
      const w2 = (CLOTH_HZ * Math.PI * 2) ** 2;
      // How far the ends trail, per unit below the knot: left behind by her motion.
      this.vx += (-w2 * this.lagX - CLOTH_DAMP * this.vx - a.x * 0.06) * step;
      this.vz += (-w2 * this.lagZ - CLOTH_DAMP * this.vz - a.z * 0.06) * step;
      this.lagX = THREE.MathUtils.clamp(this.lagX + this.vx * step, -0.7, 0.7);
      // Out from her more than in: behind the scarf is her shell.
      this.lagZ = THREE.MathUtils.clamp(this.lagZ + this.vz * step, -0.12, 0.7);
    }
    const flutter = 0.016 * (1 + push * 2);
    const { left, right, hug, surge } = this.gesture;
    const posed = left !== 0 || right !== 0 || hug !== 0 || surge !== 0;
    for (const part of this.parts) {
      const { moved: array, base, depth, side, toLocal, hand } = part;
      const raised = hand < 0 ? left : hand > 0 ? right : 0;
      for (let i = 0, j = 0; i < depth.length; i += 1, j += 3) {
        const h = depth[i];
        if (h <= 0) {
          array[j] = base[j]; array[j + 1] = base[j + 1]; array[j + 2] = base[j + 2];
          continue;
        }
        const t = h / this.reach;
        const w = t * Math.sqrt(t);
        const wave = Math.sin(h * 16 - seconds * 3.4 + side[i] * 7) * flutter * w
          + Math.sin(seconds * 1.3 + side[i] * 3) * flutter * 0.45 * w;
        this.d.set(this.lagX * h * w + wave * 0.35, 0, this.lagZ * h * w + wave);
        if (posed) {
          /* An end is lifted about the knot, out to its own side and toward
             the reader (her shell is behind it), the far end furthest. */
          const x = side[i];
          const lift = raised * Math.min(1, Math.sqrt(t) * 1.15);
          if (lift !== 0) {
            const turn = lift * hand;
            const c = Math.cos(turn), n = Math.sin(turn);
            this.d.x += x * c + h * n - x;
            this.d.y += x * n - h * c + h;
            this.d.z += Math.abs(Math.sin(lift)) * h * 0.35;
          }
          this.d.x -= x * hug * t * 0.55;
          this.d.z += Math.sin(t * 9 - seconds * 9) * surge * w;
          this.d.x += Math.cos(t * 9 - seconds * 9) * surge * w * 0.5;
        }
        this.d.applyMatrix3(toLocal);
        array[j] = base[j] + this.d.x;
        array[j + 1] = base[j + 1] + this.d.y;
        array[j + 2] = base[j + 2] + this.d.z;
      }
      spread(array, part.at, part.position.array as Float32Array);
      part.position.needsUpdate = true;
    }
    this.tips.forEach((tip, i) => {
      if (tip) this.gesture.ends[i].fromArray(this.parts[tip.part].moved, tip.at * 3).applyMatrix4(tip.toFront);
    });
  }
}

// ------------------------------------------------------------------- glow

/* At night (Yumi Cosmic), a soft light over a piece's lamps, lava and
   starlight: its `glow` marks, and on its own every strongly emissive part
   (the largest few). Additive sprites, unseen by day. */
const AUTO_GLOWS = 4;

class Glow {
  private readonly lights: Array<{ sprite: THREE.Sprite; material: THREE.SpriteMaterial; strength: number; pulse: number; seed: number }> = [];
  private map: THREE.DataTexture | null = null;

  get count() { return this.lights.length; }

  add(parent: THREE.Object3D, at: THREE.Vector3, size: number, colour: THREE.ColorRepresentation, strength: number, pulse: number) {
    this.map ??= softDot(false);
    const material = new THREE.SpriteMaterial({
      map: this.map, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
    });
    const sprite = new THREE.Sprite(material);
    sprite.name = "life-glow";
    sprite.position.copy(at);
    sprite.scale.setScalar(size);
    sprite.visible = false;
    sprite.renderOrder = 4;
    parent.add(sprite);
    this.lights.push({ sprite, material, strength, pulse, seed: this.lights.length * 1.9 });
  }

  update(seconds: number, night: number, reduced: boolean) {
    for (const light of this.lights) {
      const breath = reduced ? 1 : 0.8 + 0.2 * Math.sin(seconds * light.pulse * Math.PI * 2 + light.seed);
      const opacity = night * light.strength * breath;
      light.sprite.visible = opacity > 0.01;
      light.material.opacity = opacity;
    }
  }
}

const emissiveScratch = new THREE.Color();

function glowFromEmissive(objects: THREE.Object3D[], glow: Glow) {
  const found: Array<{ mesh: THREE.Mesh; radius: number; colour: THREE.Color }> = [];
  for (const root of objects) {
    root.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || !mesh.parent) return;
      const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (!(material instanceof THREE.MeshStandardMaterial)) return;
      /* A skin or a leaf whose shader says where it is lit (between the grains
         of a chameleon, along a vein or a shaft) is not a lamp: a light the size of the
         whole part would be a patch of fog beside it. */
      const kind = (material.userData.real as { skin?: { kind?: string } } | undefined)?.skin?.kind;
      if (kind === "chroma" || kind === "leaf" || kind === "wood" || kind === "geode" || kind === "whorl" || kind === "hide" || kind === "silver" || kind === "night" || kind === "dragon" || kind === "fleece" || kind === "vane" || kind === "plumage") return;
      emissiveScratch.copy(material.emissive).multiplyScalar(material.emissiveIntensity);
      if (emissiveScratch.r + emissiveScratch.g + emissiveScratch.b < 0.32) return;
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const sphere = mesh.geometry.boundingSphere;
      if (!sphere) return;
      const scale = Math.max(mesh.scale.x, mesh.scale.y, mesh.scale.z);
      found.push({ mesh, radius: sphere.radius * scale, colour: material.emissive.clone() });
    });
  }
  found.sort((a, b) => b.radius - a.radius);
  for (const { mesh, radius, colour } of found.slice(0, AUTO_GLOWS)) {
    // In the mesh's parent, so a squashed mesh does not squash its light.
    const at = mesh.geometry.boundingSphere!.center.clone().applyMatrix4(mesh.matrix);
    glow.add(mesh.parent!, at, Math.min(0.5, radius * 3.2), colour, 0.5, 0.35);
  }
}

// ------------------------------------------------------------------ glint

/* A piece with no motion of its own still catches the light: every few
   seconds a glint flares on one of its shiny points (metal, glaze, a
   stone) and goes. One sprite, moved from point to point. Its points are
   taken from the piece's own vertices, a little out along their normals,
   so the piece itself hides a glint on its far side. */
class Glint {
  private readonly points: Array<{ mesh: THREE.Object3D; at: THREE.Vector3; size: number }> = [];
  private readonly sprite: THREE.Sprite;
  private readonly material: THREE.SpriteMaterial;
  private next = 0;
  private start = -1e9;
  private count = 0;

  constructor(objects: THREE.Object3D[], private readonly seed: number) {
    this.material = new THREE.SpriteMaterial({
      map: starDot(), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
    });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.name = "life-glint";
    this.sprite.visible = false;
    this.sprite.renderOrder = 5;
    const first = objects[0];
    if (!first) return;
    first.updateWorldMatrix(true, true);
    const box = new THREE.Box3();
    for (const o of objects) box.expandByObject(o, false);
    const firstScale = first.getWorldScale(new THREE.Vector3()).x || 1;
    // A glint a fifth of the piece across, in world terms; each point converts it to its mesh's own.
    const across = box.isEmpty() ? 0.3 : box.getSize(new THREE.Vector3()).length() / firstScale;
    const glintSize = THREE.MathUtils.clamp(across * 0.2, 0.06, 0.2) * firstScale;
    /* Its shiny parts (metal, glaze, a stone); a piece with none (felt,
       leather) catches the light on whatever it has, a softer sheen. */
    const shiny: THREE.Mesh[] = [];
    const any: THREE.Mesh[] = [];
    for (const root of objects) {
      root.traverse(object => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
        const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (!(material instanceof THREE.MeshStandardMaterial)) return;
        any.push(mesh);
        const coat = (material as THREE.MeshPhysicalMaterial).clearcoat ?? 0;
        if (material.metalness >= 0.5 || material.roughness <= 0.3 || coat >= 0.5) shiny.push(mesh);
      });
    }
    const meshes = shiny.length ? shiny : any;
    if (!shiny.length) this.material.color.setScalar(0.55);
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const wanted = 24;
    let total = 0;
    for (const mesh of meshes) total += mesh.geometry.attributes.position?.count ?? 0;
    const stride = Math.max(1, Math.floor(total / wanted));
    let index = Math.floor(hash(seed) * stride);
    let offset = 0;
    for (const mesh of meshes) {
      const position = mesh.geometry.attributes.position;
      const normal = mesh.geometry.attributes.normal;
      if (!position) continue;
      const meshScale = mesh.getWorldScale(scale).x || 1;
      for (; index - offset < position.count; index += stride) {
        const i = index - offset;
        p.fromBufferAttribute(position, i);
        if (normal) p.addScaledVector(n.fromBufferAttribute(normal, i), 0.012);
        this.points.push({ mesh, at: p.clone(), size: glintSize / meshScale });
        if (this.points.length >= wanted) break;
      }
      offset += position.count;
      if (this.points.length >= wanted) break;
    }
    // Parked on its first point until it flares.
    (this.points[0]?.mesh ?? first).add(this.sprite);
    this.next = 0.8 + hash(seed + 3) * 2.5;
  }

  flare(seconds: number) {
    if (!this.points.length) return;
    this.count += 1;
    const point = this.points[Math.floor(hash(this.seed * 7 + this.count) * this.points.length)];
    if (this.sprite.parent !== point.mesh) point.mesh.add(this.sprite);
    this.sprite.position.copy(point.at);
    this.sprite.userData.size = point.size;
    this.start = seconds;
    this.next = seconds + 2.4 + hash(this.seed + this.count * 1.3) * 3.4;
  }

  update(seconds: number, reduced: boolean, kicked: boolean) {
    if (reduced || !this.points.length) { this.sprite.visible = false; return; }
    if (seconds >= this.next || kicked) this.flare(seconds);
    const age = (seconds - this.start) / 0.6;
    if (age < 0 || age >= 1) { this.sprite.visible = false; return; }
    const k = Math.sin(Math.PI * age);
    this.sprite.visible = true;
    this.sprite.scale.setScalar((this.sprite.userData.size as number) * (0.3 + 0.7 * k));
    this.material.rotation = age * 1.1;
    this.material.opacity = 0.95 * k;
  }
}

/* Where nothing is marked: a pupil turns a little and breathes, an iris
   turns slowly round (each of the root's parts, about the eye's axis, so
   the rig's own dilation of the root is left alone). */
const SLOT_LIFE: Partial<Record<string, LifeMark[]>> = {
  pupil: [{ kind: "rock", axis: "z", amp: 0.32, speed: 0.07 }, { kind: "breathe", amp: 0.05, speed: 0.21 }],
  iris: [{ kind: "spin", axis: "z", speed: 0.16 }, { kind: "breathe", amp: 0.025, speed: 0.17 }],
};

// ------------------------------------------------------------------ life

/* What a piece sounds like when nothing says otherwise: by where it is worn. */
const SLOT_VOICE: Record<string, PieceSound> = {
  earrings: "chime", necklace: "clink", charm: "clink", mouth: "pop", neck: "rustle",
  head: "felt", pin: "tick", brow: "tick", eyewear: "glass", pupil: "glass", iris: "glass",
};

type Driven = { object: THREE.Object3D; mark: LifeMark; base: { position: THREE.Vector3; rotation: THREE.Euler; scale: THREE.Vector3 }; seed: number };

/**
 * Brings a piece to life, if it is a living one (every piece since
 * 2026-12-09). `objects` are what the outfit rig added for it. Emitters and
 * lights are added to the marked parts here.
 */
/** `soulAfter`: its soul is given to it later (`takeSoul`), also where its code is here already. (One built alive has its own from the start.) */
export function bringPieceToLife(id: string, objects: THREE.Object3D[], soulAfter = false): PieceLife | null {
  // Built by itself (a hatching, a card): made real here, if it was not as it went on (realism/).
  realise(objects, id);
  if (!objects.length) return null;
  const driven: Driven[] = [];
  const emitters: Emitter[] = [];
  const ripples: Ripple[] = [];
  const pendulums: Pendulum[] = [];
  const cloths: Cloth[] = [];
  const glow = new Glow();
  let voice: PieceSound = SLOT_VOICE[objects[0]?.userData.shopSlot as string] ?? "clink";
  let probe: THREE.Material | null = null;
  let seed = 0;

  const marked: Array<{ object: THREE.Object3D; mark: LifeMark }> = [];
  const clothRoots: THREE.Object3D[] = [];
  for (const root of objects) {
    root.traverse(object => {
      if (object.userData.lifeHang) pendulums.push(new Pendulum(object, object.userData.lifeHang as HangSpec | true));
      if (object.userData.lifeCloth) clothRoots.push(object);
      for (const mark of (object.userData.life as LifeMark[] | undefined) ?? []) marked.push({ object, mark });
      if (!probe && (object as THREE.Mesh).isMesh) {
        const material = (object as THREE.Mesh).material;
        probe = Array.isArray(material) ? material[0] ?? null : material ?? null;
      }
    });
  }
  // Lights for what glows of itself first, so the marks' sprites are not taken for it.
  glowFromEmissive(objects, glow);
  const slot = objects[0]?.userData.shopSlot as string | undefined;
  const moves = (mark: LifeMark) => mark.kind !== "voice" && mark.kind !== "glow";
  /* A companion is alive as it is built, and brings its own soul with it
     (companions.ts); the rest have theirs by id, fetched when worn. */
  let own: SoulBuilder | null = null;
  for (const root of objects) root.traverse(object => { own ??= (object.userData.soul as SoulBuilder | undefined) ?? null; });
  const souled = hasSoul(id) || !!own;
  if (!souled && !marked.some(({ mark }) => moves(mark)) && slot && SLOT_LIFE[slot]) {
    for (const root of objects) for (const part of root.children) for (const mark of SLOT_LIFE[slot]!) marked.push({ object: part, mark });
  }
  // Nothing of its own that moves: it glints (and swings too, if it hangs).
  const glint = !souled && !marked.some(({ mark }) => moves(mark)) ? new Glint(objects, id.length * 3.7 + id.charCodeAt(0)) : null;
  const rippled = new Set<THREE.Object3D>();
  for (const { object, mark } of marked) {
    seed += 1;
    if (mark.kind === "emit") emitters.push(new Emitter(object, mark));
    else if (mark.kind === "ripple") {
      /* A wire and its two round ends are one thing (2026-12-11: marked on
         their group, the crest and the tide under the ice never moved). */
      const whole = (object as THREE.Mesh).isMesh ? [object] : [...bake(object).children];
      for (const part of whole) ripples.push(new Ripple(part as THREE.Mesh, mark));
      for (const part of whole) rippled.add(part);
    } else if (mark.kind === "glow") glow.add(object, new THREE.Vector3(...mark.at), mark.size, mark.colour, 0.7, mark.pulse ?? 0.5);
    else if (mark.kind === "voice") voice = mark.sound;
    else driven.push({
      object, mark, seed,
      base: { position: object.position.clone(), rotation: object.rotation.clone(), scale: object.scale.clone() },
    });
  }
  for (const root of clothRoots) cloths.push(new Cloth(root, rippled));

  const centre = new THREE.Vector3();
  const box = new THREE.Box3();
  let localCentre: THREE.Vector3 | null = null;
  let push = 0;
  let spinBoost = 0;
  let nudges = 0;
  let kicked = false;
  let attending = false;
  let mood: Mood | null = null;

  let soul: Soul | null = null;
  const around = { ...ALONE, world: soulWorld(), cloth: cloths[0]?.gesture ?? null };
  const piece = souled ? new Piece(id, objects) : null;
  const build = own ?? (souled && !soulAfter ? soulFor(id) : null);
  if (piece && build) soul = new Soul(piece, build);
  // What its soul brought counts too: fur on its smallest parts gives way if it would be too heavy.
  if (soul) lighten(objects);

  return {
    centre,
    voice,
    get probe() { return probe; },
    get wantsSoul() { return !!piece && !soul; },
    get brought() { return piece?.extras ?? []; },
    takeSoul() {
      const late = piece && !soul ? soulFor(id) : null;
      if (!piece || !late) return null;
      const taken = new Soul(piece, late);
      taken.live = false;
      taken.attending = attending;
      taken.feel(mood);
      soul = taken;
      /* Cut by the scan ring with the rest of the piece: the same planes
         (dressScan.ts), before the compile. */
      for (const object of piece.extras) {
        object.traverse(child => {
          const own = (child as THREE.Mesh).material;
          for (const material of Array.isArray(own) ? own : own ? [own] : []) material.clippingPlanes = probe?.clippingPlanes ?? null;
        });
      }
      return { brought: piece.extras, begin() { taken.live = true; } };
    },
    rouse(strength) { soul?.stir(strength); },
    speak(strength, mouth) { soul?.speak(strength, mouth); },
    greet() { soul?.greet(); },
    perform(move) { soul?.perform(move); },
    play(show, her) { return soul?.play(show, her) ?? false; },
    guide(what) { soul?.guide(what); },
    get sight() { return soul?.sight ?? null; },
    feel(next) { mood = next; soul?.feel(next); },
    stroke(k, u, v) { soul?.stroke(k, u, v); },
    get moving() { return soul?.moving ?? false; },
    get stroked() { return (soul?.bliss ?? 0) > 0; },
    attend(on) {
      attending = on;
      if (!soul) return;
      soul.attending = on;
      // Answered: still up a few seconds, not off to sleep at once.
      if (!on) soul.stir(0.15);
    },
    show() { soul?.show(); },
    hush(seconds) { soul?.hush(seconds); },
    out(away) { if (soul) soul.out = away; },
    nudge(strength) {
      soul?.stir(strength);
      nudges += 1;
      push = Math.min(1.5, push + strength);
      spinBoost = Math.min(6, spinBoost + strength * 5);
      for (const p of pendulums) p.kick(strength, nudges);
      for (const e of emitters) e.puff(strength);
      kicked = true;
    },
    update(seconds, dt, reduced, night = 0, company = ALONE) {
      /* Its middle, measured once in the first object's own frame (bounds
         are dear to walk every frame), then carried by that frame. */
      const first = objects[0];
      if (first) {
        if (!localCentre) {
          first.updateWorldMatrix(true, true);
          box.makeEmpty();
          for (const o of objects) box.expandByObject(o, false);
          if (!box.isEmpty()) localCentre = first.worldToLocal(box.getCenter(new THREE.Vector3()));
        }
        if (localCentre) centre.copy(localCentre).applyMatrix4(first.matrixWorld);
      }
      push = Math.max(0, push - dt * 1.6);
      spinBoost = Math.max(0, spinBoost - dt * 4);
      for (const p of pendulums) p.update(dt, reduced);
      for (const e of emitters) e.update(seconds, reduced);
      for (const r of ripples) r.update(seconds, push, reduced);
      for (const c of cloths) c.update(seconds, dt, push, reduced);
      glow.update(seconds, night, reduced);
      glint?.update(seconds, reduced, kicked);
      kicked = false;
      for (const d of driven) {
        const { object, mark, base } = d;
        if (reduced) {
          object.position.copy(base.position);
          object.rotation.copy(base.rotation);
          object.scale.copy(base.scale);
          continue;
        }
        const ph = (mark as { phase?: number }).phase ?? d.seed * 0.7;
        switch (mark.kind) {
          case "spin": {
            const extra = spinBoost * 0.6;
            object.rotation[mark.axis] += (mark.speed + Math.sign(mark.speed || 1) * extra) * dt;
            break;
          }
          case "rock":
            object.rotation[mark.axis] = base.rotation[mark.axis]
              + Math.sin(seconds * mark.speed * Math.PI * 2 + ph) * mark.amp * (1 + push * 1.5);
            break;
          case "bob":
            object.position.y = base.position.y + Math.sin(seconds * mark.speed * Math.PI * 2 + ph) * mark.amp * (1 + push);
            break;
          case "slide":
            object.position[mark.axis] = base.position[mark.axis]
              + Math.sin(seconds * mark.speed * Math.PI * 2 + ph) * mark.amp * (1 + push);
            break;
          case "breathe": {
            const k = 1 + Math.sin(seconds * mark.speed * Math.PI * 2 + ph) * mark.amp * (1 + push);
            object.scale.set(base.scale.x * k, base.scale.y * k, base.scale.z * k);
            break;
          }
          case "tick": {
            // A step, then a rest: eased over the last fifth of each beat, with a small overshoot.
            const beat = Math.max(0, seconds + ph) / mark.every;
            const f = beat - Math.floor(beat);
            const e = f < 0.8 ? 0 : (f - 0.8) / 0.2;
            const turn = e === 0 ? 0 : 1 - Math.pow(1 - e, 3) + Math.sin(e * Math.PI) * 0.12;
            // Whole turns wrapped away, so a step that does not divide a turn never jumps.
            object.rotation[mark.axis] = base.rotation[mark.axis] + ((mark.step * (Math.floor(beat) + turn)) % (Math.PI * 2)) + spinBoost * 0.05;
            break;
          }
          case "blink": {
            const beat = Math.max(0, seconds + ph) / mark.every;
            const f = (beat - Math.floor(beat)) * mark.every;
            // Shut for about a sixth of a second, and once more at a nudge.
            const shut = f < 0.17 ? Math.sin((f / 0.17) * Math.PI) : 0;
            const axis = mark.axis ?? "y";
            object.scale.copy(base.scale);
            object.scale[axis] = base.scale[axis] * (1 - 0.9 * Math.max(shut, Math.min(1, push)));
            break;
          }
          case "level": {
            const beat = Math.abs(Math.sin(seconds * mark.speed * Math.PI + ph)) * 0.6
              + Math.abs(Math.sin(seconds * mark.speed * 2.3 + ph * 1.7)) * 0.4;
            object.scale.y = base.scale.y * (0.2 + 0.8 * Math.min(1, beat + push * 0.5));
            break;
          }
          case "flicker": {
            const n = Math.sin(seconds * 13.1 + ph) * 0.5 + Math.sin(seconds * 7.3 + ph * 2) * 0.3 + Math.sin(seconds * 23.7) * 0.2;
            const k = 1 + n * mark.amp + push * 0.4;
            object.scale.set(base.scale.x * (1 - n * mark.amp * 0.4), base.scale.y * k, base.scale.z * (1 - n * mark.amp * 0.4));
            object.rotation.z = base.rotation.z + Math.sin(seconds * 3.1 + ph) * mark.amp * 0.6;
            break;
          }
        }
      }
      if (!soul) return;
      if (reduced) { soul.piece.restAll(); return; }
      around.look = company.look;
      around.friend = company.friend;
      around.friendOf = company.friendOf;
      around.eye = company.eye;
      around.tones = company.tones;
      around.world = soulWorld();
      soul.update(seconds, dt, night, around);
    },
  };
}
