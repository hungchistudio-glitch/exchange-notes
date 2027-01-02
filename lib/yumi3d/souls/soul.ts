import * as THREE from "three";
import type { MouthBeat, MouthShape } from "@/lib/shop/petMouth";

import { shareMaterials } from "../outfitKit";
import { tendrilOf } from "../skin/tendrils";
import { spread, weld } from "../weld";

import { bump, clamp01, hold, mix, smooth, TAU } from "./curves";
import { drawFilm, shutLids } from "./lids";
import { MOOD_ACT, MOVE_SECONDS, moodAt, moveAt, rest as atRest, type Mood, type PetMove, type Pose } from "./moves";
import { SHOW_SECONDS, WAITS, atEase, showAt, type Show, type ShowPose } from "./shows";
import { StageBody } from "./stage";

import type { SoulWorld } from "./world";

/* =========================================================
   Souls: what gives a piece a character (Chi, 2026-12-10: 將更多不會動沒有
   生命的飾品改成有靈魂有生命的飾品)

   livingPieces.ts gives every piece its physics: it swings, trails, glints
   and sounds. A soul is what it does of its own accord. The one hundred and
   sixty-seven pieces that had no motion of their own each have one, in eight
   groups (Chi chose them all), and they share four habits she chose too:

   - 有自己的作息: a piece naps. It wakes when it is put on or touched,
     stirs by itself now and then (later at night), and drifts off again.
     `awake` is that, and the soul's own clock `c` runs slow while it naps,
     so a train still creeps and water still trickles in its sleep.
   - 彼此認識: pieces worn together know each other. One that is touched
     wakes the rest a moment later (outfit.ts), and some have something to do
     with a certain other one (`friend`).
   - 跟著真實世界: the hour, the moon and the weather (`world`).
   - 跟著你學習: the words kept today make them livelier (`world.study`),
     never the other way.

   A soul is written over a piece that is already built: it finds the parts
   its builder named (outfitKit.ts, `named`), moves them from where they
   rest, and may bring things of its own (`bring`), which are never in the
   shop's picture. Every part goes back to where it was built when the
   reader asks for less motion, and what a soul brought is hidden.

   Smooth: nothing is allocated per frame, vertices are moved only on small
   meshes, and a soul's code is fetched only when a piece that has it is
   worn (registry.ts).
   ========================================================= */

export { bump, clamp01, hold, mix, smooth, TAU };

export function hash(n: number) {
  const s = Math.sin(n * 127.1 + 0.37) * 43758.5453;
  return s - Math.floor(s);
}

/** A slow wander between -1 and 1, different for every seed. */
export function wander(t: number, seed: number) {
  return (Math.sin(t * 0.83 + seed * 2.4) + Math.sin(t * 1.37 + seed * 5.1) * 0.6 + Math.sin(t * 0.31 + seed) * 0.8) / 2.4;
}

/** A value that follows its target with weight: it overshoots and settles. */
export class Spring {
  v = 0;
  constructor(public x = 0, private readonly hz = 2, private readonly damp = 0.45) {}
  to(target: number, dt: number) {
    // Stepped finely: a long frame must not blow a stiff spring up.
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / steps;
    const w = this.hz * TAU;
    for (let i = 0; i < steps; i += 1) {
      this.v += (w * w * (target - this.x) - 2 * this.damp * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/** A syllable with no shape of its own (a greeting, a touch): a short "ah". */
const AH: MouthBeat = { shape: "open", lips: false, shut: false, ms: 240, open: 0.75, hold: false };

/**
 * Where a mouth is, `p` of the way through a syllable (past 1 while it holds
 * for the voice to end): shut for the lips first if they meet (m, b, p), a
 * little open for any other consonant, open on the vowel, and closing toward
 * the next; held, a little open and moving.
 */
export function mouthAt(said: MouthBeat, p: number, t = 0) {
  const onset = said.lips ? 0.24 : 0.1;
  if (p < onset) return said.lips ? 0 : said.open * 0.35;
  if (p < 0.8) return said.open;
  if (p < 1) return said.shut ? 0 : said.open * 0.4;
  return said.shut ? 0 : said.open * (0.45 + 0.1 * Math.sin(t * 13));
}

/** What a soul is told each frame. */
export type SoulFrame = {
  /** Her clock, in seconds. */
  t: number;
  dt: number;
  /** The soul's own clock: it runs slow while it naps, fast when it is glad. */
  c: number;
  /** 0 asleep .. 1 awake. */
  awake: number;
  /** A finger or the scan ring, just now: 1, gone in about a second. */
  joy: number;
  /**
   * Saying a word (Chi, 2026-12-11: 身體跟著音節動): a spring kicked on each
   * syllable, about 0. Above it the body is drawn up, below it squashed.
   * 0 whenever it is not talking. (The mouth is `mouth`, not this.)
   */
  say: number;
  /**
   * Its mouth as it talks (Chi, 2026-12-20: 嘴巴應該要對嘴張合): how far open,
   * 0..1, following the syllable heard now (lib/shop/petMouth.ts), and in
   * what shape. A mouth reads both (companions.ts, `Mouth.say`), a beak too
   * (birdShape.ts, `beakMouth`); what has neither moves something else by
   * `mouth` (the jellyfish's bell, the jar's lights, the fawn's ears).
   */
  mouth: number;
  shape: MouthShape;
  /**
   * Greeting the reader before it talks (Chi, 2026-12-13: 說話前先有反應): how
   * far through it, 0..1 over GREET_SECONDS, or -1 while it is not. Each form
   * makes its own of it (forms/kit.ts, formLife: wings opened, a salute, its
   * lights up); `greeting(f.greet)` is how much, 0..1.
   */
  greet: number;
  /** Just put on: 1, gone in about three seconds (it looks about). */
  fresh: number;
  /** 0 Standard .. 1 Yumi Cosmic. */
  night: number;
  world: Readonly<SoulWorld>;
  /** Where the reader's pointer is, in the world, or null. */
  look: THREE.Vector3 | null;
  /** Another piece she wears, by id: where its middle is in the world. */
  friend(id: string): THREE.Vector3 | null;
  /** Any of these worn with it: the first one's id. */
  friendOf(ids: readonly string[]): string | null;
  /** The scarf's ends, if the piece is one (livingPieces.ts, Cloth). */
  cloth: ClothGesture | null;
  /** Her own pupil while she wears an iris: 1 as it rests, less in bright light, more when she is moved. */
  eye: { pupil: number };
  /** The colours of the other pieces she has on (a chameleon looks at them). */
  tones: readonly THREE.Color[];
  /** 0 at home .. 1 its own animal has gone to see a friend (together.ts), and is not here. */
  away: number;
  /** In the middle of one of its seven moves (shows.ts): what goes on round it then is the page's. */
  onStage: boolean;
  /** How far through something it does now and then: 0..1, or -1 while it is not. */
  act(seed: number, every: number, lasts: number): number;
};

/** What a soul may ask of a scarf's cloth. */
export type ClothGesture = {
  /** Each end lifted towards the reader and out, radians: as a hand is. */
  left: number;
  right: number;
  /** Drawn in close to her. */
  hug: number;
  /** A wave sent down the ends, its height. */
  surge: number;
  /** Where the two ends are now, in the scarf's own frame (`front`). */
  readonly ends: readonly [THREE.Vector3, THREE.Vector3];
};

export type SoulUpdate = (f: SoulFrame) => void;
export type SoulBuilder = (piece: Piece) => SoulUpdate;

type Rest = { p: THREE.Vector3; r: THREE.Euler; s: THREE.Vector3; visible: boolean };
/** What of a piece moves as it talks (keepsakes.ts, grows). */
export type Talks = { size?: readonly THREE.Object3D[]; hung?: number; fixed?: readonly THREE.Object3D[] };
type Talker = { part: THREE.Object3D; hung: number; fixed: readonly THREE.Object3D[] };
/* What was done to one object this frame: scaled by x, y, z, and moved by dy,
   or with its place scaled as well (`through`). */
type Said = { object: THREE.Object3D; x: number; y: number; z: number; dy: number; through: boolean };

/** The built piece, as a soul sees it. */
export class Piece {
  private readonly rests = new Map<THREE.Object3D, Rest>();
  private readonly brought: THREE.Object3D[] = [];
  private readonly softs: Soft[] = [];
  private readonly kept: Array<{ attribute: THREE.BufferAttribute; was: Float32Array }> = [];
  private readonly stills: Array<() => void> = [];
  /** Something has moved since it was last put back. */
  stirred = false;
  constructor(readonly id: string, readonly roots: readonly THREE.Object3D[]) {}

  /** The part its builder gave this name. */
  part<T extends THREE.Object3D = THREE.Object3D>(name: string): T {
    for (const root of this.roots) {
      const found = root.getObjectByName(name);
      if (found) return found as T;
    }
    throw new Error(`${this.id} has no part named ${name}`);
  }

  /** `name0`, `name1`, … in order. */
  all(name: string): THREE.Object3D[] {
    const found: THREE.Object3D[] = [];
    for (let i = 0; ; i += 1) {
      const next = this.roots.map(root => root.getObjectByName(`${name}${i}`)).find(Boolean);
      if (!next) break;
      found.push(next);
    }
    if (!found.length) throw new Error(`${this.id} has no parts named ${name}0…`);
    return found;
  }

  /** Something of the soul's own, hidden until it says otherwise. */
  bring<T extends THREE.Object3D>(parent: THREE.Object3D, object: T): T {
    object.name ||= "life-soul";
    if (!object.name.startsWith("life-")) object.name = `life-${object.name}`;
    object.visible = false;
    parent.add(object);
    this.brought.push(object);
    return object;
  }

  /** Puts parts in a group that turns about `at` (in the first part's parent), where they are. */
  pivot(parts: readonly THREE.Object3D[], at: readonly [number, number, number]): THREE.Group {
    const group = new THREE.Group();
    group.name = "soul-pivot";
    group.position.set(...at);
    parts[0].parent!.add(group);
    for (const part of parts) {
      group.add(part);
      part.position.x -= at[0];
      part.position.y -= at[1];
      part.position.z -= at[2];
    }
    return group;
  }

  /** Where a part rests (as built, read the first time it is asked for). */
  rest(object: THREE.Object3D): Rest {
    let rest = this.rests.get(object);
    if (!rest) {
      rest = { p: object.position.clone(), r: object.rotation.clone(), s: object.scale.clone(), visible: object.visible };
      this.rests.set(object, rest);
    }
    return rest;
  }

  move(object: THREE.Object3D, x: number, y = 0, z = 0) {
    const { p } = this.rest(object);
    object.position.set(p.x + x, p.y + y, p.z + z);
  }

  turn(object: THREE.Object3D, x: number, y = 0, z = 0) {
    const { r } = this.rest(object);
    object.rotation.set(r.x + x, r.y + y, r.z + z);
  }

  size(object: THREE.Object3D, x: number, y = x, z = x) {
    const { s } = this.rest(object);
    object.scale.set(s.x * x, s.y * y, s.z * z);
  }

  /** A mesh whose vertices the soul moves. */
  soft(mesh: THREE.Object3D): Soft {
    const soft = new Soft(mesh as THREE.Mesh);
    this.softs.push(soft);
    return soft;
  }

  /** A body that is alive as it is built (companions.ts): all of it goes back to how it was made, its moved vertices and its motes too. */
  hold(root: THREE.Object3D) {
    root.traverse(object => {
      this.rest(object);
      const held: Array<THREE.BufferAttribute | undefined> = [];
      if (object instanceof THREE.InstancedMesh) held.push(object.instanceMatrix);
      const attributes = (object as THREE.Mesh).geometry?.attributes as Record<string, THREE.BufferAttribute> | undefined;
      if (attributes?.position?.usage === THREE.DynamicDrawUsage) held.push(attributes.position, attributes.normal);
      for (const attribute of held) if (attribute) this.kept.push({ attribute, was: Float32Array.from(attribute.array as ArrayLike<number>) });
      const tendril = tendrilOf(object);
      if (tendril) this.whenStill(tendril.keep());
    });
  }

  /** What else has to be put back when it stops: a colour of its own. */
  whenStill(put: () => void) { this.stills.push(put); }

  /** How many times it has been put back as built (restAll). */
  rested = 0;

  /** Everything as it was built. */
  restAll() {
    if (!this.stirred) return;
    this.stirred = false;
    this.rested += 1;
    for (const { attribute, was } of this.kept) { (attribute.array as Float32Array).set(was); attribute.needsUpdate = true; }
    for (const put of this.stills) put();
    for (const [object, { p, r, s, visible }] of this.rests) {
      object.position.copy(p);
      object.rotation.copy(r);
      object.scale.copy(s);
      object.visible = visible;
    }
    for (const object of this.brought) object.visible = false;
    for (const soft of this.softs) soft.reset();
  }

  get extras(): readonly THREE.Object3D[] { return this.brought; }
}

const answer = { r: 0, a: 0 };
const turning = new THREE.Quaternion(), angles = new THREE.Euler(), offset = new THREE.Vector3(), pivot = new THREE.Vector3();

/**
 * A mesh moved point by point: its own copy of the geometry (each corner kept
 * once, weld.ts), its rest kept. `count` and `base` are its points, not its
 * vertices: a writer answers where a point goes from where it was.
 */
export class Soft {
  readonly base: Float32Array;
  readonly count: number;
  private readonly at: Uint32Array;
  private readonly moved: Float32Array;
  private readonly position: THREE.BufferAttribute;
  private readonly uv: THREE.BufferAttribute;
  private uvBase: Float32Array | null = null;
  /** Where each vertex's picture is, from the middle: how far (0..1) and round. */
  private polar: Float32Array | null = null;
  private still = true;
  constructor(mesh: THREE.Mesh) {
    const { geometry, points, at } = weld(mesh.geometry);
    mesh.geometry = geometry;
    this.position = mesh.geometry.attributes.position as THREE.BufferAttribute;
    this.position.setUsage(THREE.DynamicDrawUsage);
    this.uv = mesh.geometry.attributes.uv as THREE.BufferAttribute;
    this.base = points;
    this.moved = points.slice();
    this.at = at;
    this.count = points.length / 3;
  }

  /** `write` is given the array to fill and the rest to fill it from. */
  apply(write: (out: Float32Array, base: Float32Array) => void) {
    write(this.moved, this.base);
    spread(this.moved, this.at, this.position.array as Float32Array);
    this.position.needsUpdate = true;
    this.still = false;
  }

  /** The picture on it, moved instead: `at` is given how far from the middle (0..1) and round, and answers in the same. */
  redraw(at: (r: number, a: number, out: { r: number; a: number }) => void) {
    if (!this.polar) {
      this.uvBase = Float32Array.from(this.uv.array as ArrayLike<number>);
      this.polar = this.uvBase.slice();
      for (let i = 0; i < this.polar.length; i += 2) {
        const x = this.uvBase[i] - 0.5, y = this.uvBase[i + 1] - 0.5;
        this.polar[i] = Math.hypot(x, y) * 2;
        this.polar[i + 1] = Math.atan2(y, x);
      }
    }
    const { polar } = this;
    const to = this.uv.array as Float32Array;
    for (let i = 0; i < this.uv.count; i += 1) {
      answer.r = polar[i * 2];
      answer.a = polar[i * 2 + 1];
      at(answer.r, answer.a, answer);
      const r = clamp01(answer.r) * 0.5;
      to[i * 2] = 0.5 + Math.cos(answer.a) * r;
      to[i * 2 + 1] = 0.5 + Math.sin(answer.a) * r;
    }
    this.uv.needsUpdate = true;
    this.still = false;
  }

  reset() {
    if (this.still) return;
    if (this.uvBase) { (this.uv.array as Float32Array).set(this.uvBase); this.uv.needsUpdate = true; }
    this.moved.set(this.base);
    spread(this.base, this.at, this.position.array as Float32Array);
    this.position.needsUpdate = true;
    this.still = true;
  }
}

/** How far into Yumi Cosmic the piece being drawn is. Lights are for the night: by day they would only bleach the page (props.ts, Glow). */
export const ambient = { night: 0 };

// ------------------------------------------------------------------- mood

/** How long it stays up after it is woken, and how long it sleeps. */
/** How long a greeting lasts: up in a third, held, and down by the end. */
export const GREET_SECONDS = 1.1;
/** How much of its greeting it is doing now, 0..1, from `f.greet`. */
export const greeting = (greet: number) => (greet < 0 ? 0 : hold(greet, 0.3));

const UP_SECONDS = 9;
const NAP_SECONDS: readonly [number, number] = [5, 12];
/** The habit all of them have: a look at who they are worn with. */
const GLANCE = 71;

/** A soul at work: the piece, its mood, and what it does. */
export class Soul {
  private readonly update_: SoulUpdate;
  private readonly frame: SoulFrame;
  private upUntil = -1;
  private napUntil = 0;
  private naps = 0;
  private awake = 0;
  private joy = 0;
  private fresh = 1;
  private clock: number;
  private readonly seed: number;
  /** False until its own parts are compiled (scene.ts). */
  live = true;
  /** Its animal is out with a friend. */
  out = false;
  /** Kept awake while it waits for the reader's answer to the word it said
      (Chi, 2026-12-11: 說字時牠會醒來看著你): no nap, no snoring, meanwhile. */
  attending = false;
  private away = 0;
  /* Saying a word (speak): its spring, what of it moves, and what was done
     to that last frame, taken off again before the soul moves it anew. */
  private readonly saying = new Spring(0, 5.2, 0.3);
  /* Its mouth (speak's `mouth`): the syllable heard now, and its lips, quick. */
  private syllable: (MouthBeat & { since: number }) | null = null;
  private readonly lips = new Spring(0, 9, 0.8);
  private talkers: Talker[] | null = null;
  private said: Said[] = [];
  private saidRest = 0;

  constructor(readonly piece: Piece, build: SoulBuilder) {
    let seed = 7;
    for (const ch of piece.id) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
    this.seed = seed;
    this.clock = (seed % 40) + 1;
    this.update_ = build(piece);
    shareMaterials(piece.extras);
    this.frame = {
      t: 0, dt: 0, c: this.clock, awake: 0, joy: 0, say: 0, mouth: 0, shape: "open", greet: -1, fresh: 1, night: 0, away: 0, onStage: false,
      world: { rain: 0, snow: 0, moon: 0, hour: 12, study: 0, word: null, tongues: {}, egg: 0, eggTone: null, eggVoice: null, grown: {} },
      look: null, cloth: null, eye: { pupil: 1 }, tones: [],
      friend: () => null,
      friendOf: () => null,
      act: (id, every, lasts) => {
        if (this.showing) return this.shown(id, lasts);
        const n = this.clock / every + hash(id + seed) * 1.0;
        const k = Math.floor(n);
        let at = (n - k) * every - hash(k * 1.7 + id) * Math.max(0, every - lasts);
        if (at < 0) return -1;
        // While it performs it has no habits: none begins, and what it was at is over four times as soon.
        const began = this.clock - at;
        for (const { from, to } of this.shows) {
          if (began > from && began < to) return -1;
          if (began <= from) at += (Math.min(this.clock, to) - from) * 3;
        }
        return at < lasts ? at / lasts : -1;
      },
    };
  }
  /** The last few of its shows, by its own clock. */
  private readonly shows: Array<{ from: number; to: number }> = [];

  /* On a shop card (lib/yumi3d/liveCard.ts): wide awake, and its habits one
     after the other from the moment it is asked, instead of now and then. */
  private showing = false;
  private showSince = 0;
  private readonly habits = new Map<number, number>();
  private habitsUntil = 0;
  show() {
    this.showing = true;
    this.awake = 1;
    this.fresh = 0;
    this.showSince = this.clock;
    this.habits.clear();
    this.habitsUntil = 0.5;
  }
  private shown(id: number, lasts: number) {
    if (id === GLANCE) return -1;
    let from = this.habits.get(id);
    if (from === undefined) { this.habits.set(id, from = this.habitsUntil); this.habitsUntil = from + lasts * 0.85; }
    const at = this.clock - this.showSince - from;
    return at >= 0 && at < lasts ? at / lasts : -1;
  }

  /**
   * A syllable said (lib/shop/petSpeech.ts): its body is drawn up and comes
   * back down past where it was, and its mouth says it (`mouth`: its shape
   * and length, lib/shop/petMouth.ts; a plain "ah" when there is none, a
   * greeting or a touch); awake while it talks. `strength` 0..1, its own
   * bounce. `mouth` null: the voice has stopped, and the mouth shuts.
   */
  speak(strength: number, mouth?: MouthBeat | null) {
    if (mouth === null) { this.syllable = null; return; }
    // About `strength` at the top of the first bounce (5 Hz, light damping).
    this.saying.v += strength * 40;
    this.joy = Math.min(1, this.joy + strength * 0.12);
    this.upUntil = Math.max(this.upUntil, this.frame.t + 2.5);
    this.syllable = { ...(mouth ?? AH), since: this.frame.t };
  }

  /** How far open its mouth is now, following the syllable heard. */
  private mouthNow(t: number, dt: number) {
    const said = this.syllable;
    let target = 0;
    if (said) {
      const p = ((t - said.since) * 1000) / said.ms;
      if (p >= 1 && !said.hold) this.syllable = null;
      else target = mouthAt(said, p, t);
    }
    const k = this.lips.to(target, dt);
    if (!this.syllable && Math.abs(k) < 1e-3 && Math.abs(this.lips.v) < 1e-2) { this.lips.x = 0; this.lips.v = 0; return 0; }
    return Math.max(0, Math.min(1, k));
  }

  /* What of it moves as it talks: what grows as it grows up, without what
     holds it to her (keepsakes.ts, grows). Nothing of a piece that does not. */
  private findTalkers(): Talker[] {
    const found: Talker[] = [];
    for (const root of this.piece.roots) root.traverse(object => {
      const talks = object.userData.talks as Talks | undefined;
      if (!talks) return;
      for (const part of talks.size ?? [object]) found.push({ part, hung: talks.hung ?? 0, fixed: talks.size ? [] : talks.fixed ?? [] });
    });
    return found;
  }

  private unsay() {
    // Put back as built meanwhile (restAll): nothing of it is left to take off.
    if (this.piece.rested === this.saidRest) {
      for (const { object, x, y, z, dy, through } of this.said) {
        object.scale.x /= x; object.scale.y /= y; object.scale.z /= z;
        if (through) { object.position.x /= x; object.position.y /= y; object.position.z /= z; }
        else object.position.y -= dy;
      }
    }
    this.said.length = 0;
  }

  private sayNow(k: number) {
    this.talkers ??= this.findTalkers();
    if (Math.abs(k) < 0.002 || !this.talkers.length) return;
    const up = 1 + 0.12 * k, wide = 1 - 0.06 * k;
    for (const { part, hung, fixed } of this.talkers) {
      // Hung from a point over its middle: it stretches down from there.
      const dy = -hung * (up - 1);
      part.scale.x *= wide; part.scale.y *= up; part.scale.z *= wide;
      part.position.y += dy;
      this.said.push({ object: part, x: wide, y: up, z: wide, dy, through: false });
      // What holds it to her stays as it is.
      for (const still of fixed) {
        const x = 1 / wide, y = 1 / up;
        still.scale.x *= x; still.scale.y *= y; still.scale.z *= x;
        still.position.x *= x; still.position.y *= y; still.position.z *= x;
        this.said.push({ object: still, x, y, z: x, dy: 0, through: true });
      }
    }
    this.saidRest = this.piece.rested;
  }

  /**
   * Greets the reader: awake, glad, a hop, and its own gesture over the next
   * GREET_SECONDS (f.greet). Asked again meanwhile, it does not start over.
   */
  greet() {
    const t = this.frame.t;
    if (t - this.greetAt < GREET_SECONDS) return;
    this.greetAt = t;
    this.stir(0.8);
    this.speak(0.7);
  }
  private greetAt = -Infinity;

  // ------------------------------------------------ looked after (moves.ts)

  /** Thanking, welcoming, or something of its own: from now, and out of whatever it was doing without a jerk. Asked for the same again meanwhile, it does not start over. */
  perform(move: PetMove) {
    if (this.playing || this.move === move) return;
    if (this.move) { Object.assign(this.before, this.pose); this.beforeLeft = 1; }
    this.move = move;
    this.movedAt = this.frame.t;
    this.stir(0.1);
  }

  /* One of the bond's seven, played out (shows.ts) in a place of its own
     (stage.ts), in `her` frame. One at a time: false while it is at one. */
  play(show: Show, her: THREE.Object3D): boolean {
    if (this.playing || !this.live) return false;
    // Measured as built, before its soul moved any of it this frame.
    this.unpose();
    this.unsay();
    const body = (this.talkers ??= this.findTalkers())[0]?.part;
    if (!body?.parent) return false;
    if (!this.stage) this.piece.restAll();
    this.stage ??= new StageBody(body, this.piece.extras, this.hangs(body) ? "hung" : this.perches(body) ? "lying" : "feet", this.piece.roots);
    this.move = null;
    this.playing = show;
    this.shows.push({ from: this.clock, to: Infinity });
    if (this.shows.length > 4) this.shows.shift();
    this.her = her;
    this.played = this.waited = this.lift = this.liftNow = 0;
    this.touchedAt = -1;
    this.touching = this.released = this.leaving = false;
    this.weight = 1;
    this.stir(0.15);
    return true;
  }
  /** The reader's finger on a show that waits for it (`lift`, -1..1, where it has its hand; null, let go), or enough of it (`end`). */
  guide(what: { lift?: number | null; end?: boolean }) {
    if (!this.playing) return;
    if (what.end) this.leaving = true;
    if (what.lift === undefined) return;
    this.touching = what.lift !== null;
    if (what.lift === null) return;
    this.lift = Math.max(-1, Math.min(1, what.lift));
    const wait = WAITS[this.playing];
    if (wait && this.played >= wait.at && !this.released && this.touchedAt < 0) this.touchedAt = this.waited;
  }
  /** What it is playing and where it stands, for the camera and the page's light; null for nothing. */
  get sight(): Sight | null {
    return this.playing && this.stage && this.placed ? { standing: this.stage.standing, limbs: this.stage.limbs, waiting: this.waiting, waited: this.waited, touchedAt: this.touchedAt, touching: this.touching } : null;
  }
  private stage: StageBody | null = null;
  private playing: Show | null = null;
  private her: THREE.Object3D | null = null;
  private played = 0;
  private waited = 0;
  private weight = 1;
  private lift = 0;
  private liftNow = 0;
  private touchedAt = -1;
  private touching = false;
  private released = false;
  private leaving = false;
  private placed = false;
  private stagedRest = 0;
  private eyes: THREE.Object3D[] | null = null;
  private readonly act: ShowPose = atEase({} as ShowPose);
  /** What it was in the middle of when it was asked for something else, and how much of that is left. */
  private readonly before: Pose = atRest({} as Pose);
  private beforeLeft = 0;

  private get waiting() {
    const wait = this.playing && WAITS[this.playing];
    return !!wait && this.played >= wait.at && !this.released;
  }

  /** The show's clock on, and its pose for this frame. Before its soul. */
  private settleShow(t: number, dt: number): boolean {
    const { playing: show, frame: f, act } = this;
    if (!show) return false;
    if (this.leaving) this.weight = Math.max(0, this.weight - dt / 0.45);
    if (this.waiting) {
      this.waited += dt;
      const { most } = WAITS[show]!;
      // A finger that was there before the hand was: taken as it comes up to it.
      if (show === "hand" && this.touching && this.touchedAt < 0) this.touchedAt = this.waited;
      if (show === "doze") this.released = this.touchedAt >= 0 || this.waited > most;
      else if (this.touchedAt >= 0) this.released = (!this.touching && this.waited - this.touchedAt > 0.7) || this.waited > most;
      else if (this.waited > OFFERED) {
        // Nobody's finger came: it shakes by itself, twice, and is done.
        const own = (this.waited - OFFERED) / 1.15;
        this.lift = Math.sin(own * TAU * 2) * 0.7 * bump(own);
        this.released = own >= 1;
      }
      if (this.released) this.touching = false;
    } else this.played += dt;
    if (this.played >= SHOW_SECONDS[show] || this.weight <= 0) { this.playing = null; this.shows[this.shows.length - 1].to = this.clock; return false; }
    if (!this.touching && this.touchedAt >= 0) this.lift *= Math.exp(-dt * 5);
    this.liftNow += (this.lift - this.liftNow) * (1 - Math.exp(-dt * 11));
    showAt(show, this.played, t, act, this.stage!.stance, this.liftNow);
    f.awake = mix(f.awake, act.awake, this.weight);
    f.joy = Math.max(f.joy, act.joy);
    if (act.greet > 0 && f.greet < 0) f.greet = 0.5 * act.greet;
    // It plays to the reader, not to whoever is beside it.
    f.look = null;
    this.upUntil = Math.max(this.upUntil, t + 2.5);
    return true;
  }
  private unstage() {
    if (!this.placed) return;
    this.placed = false;
    this.stage!.undo(this.piece.rested !== this.stagedRest);
  }
  private stageNow() {
    const { act, weight } = this;
    this.stage!.apply(this.her!, this.playing!, this.played, act, weight);
    this.placed = true;
    this.stagedRest = this.piece.rested;
    if (act.wink <= 0) return;
    // One eye, while the other goes on pretending.
    if (!this.eyes) {
      const found: THREE.Object3D[] = this.eyes = [];
      this.stage!.part.traverse(child => { if (child.name === "life-pupil" && child.parent) found.push(child.parent); });
    }
    const eye = this.eyes[this.eyes.length - 1], open = act.wink * weight;
    if (!eye) return;
    if (!shutLids(eye, 1 - open)) eye.scale.y = Math.max(0.08, open);
    drawFilm(eye, 1 - open, 0.7);
  }
  /** What it has until it is helped; null for nothing. */
  feel(mood: Mood | null) {
    if (mood === this.mood) return;
    this.mood = mood;
    this.nextAct = this.frame.t + 1.2;
  }
  /**
   * A hand going to and fro on it: `k` how much it likes the place (0 when
   * the hand is gone), `u` and `v` where that is from the middle of its head,
   * in its radius. Its eyes close, and it leans into the hand.
   */
  stroke(k: number, u = 0, v = 0) {
    this.strokeWanted = k;
    if (k > 0) { this.strokeU = Math.max(-1.2, Math.min(1.2, u)); this.strokeV = Math.max(-1.2, Math.min(1.2, v)); this.upUntil = Math.max(this.upUntil, this.frame.t + 3); }
  }
  /** Doing something with all of its body: the camera stays where it is (scene.ts). */
  get moving() { return this.move !== null || this.playing !== null; }
  get bliss() { return this.blissNow; }

  private move: PetMove | null = null;
  private movedAt = 0;
  private mood: Mood | null = null;
  private nextAct = 0;
  private strokeWanted = 0;
  private strokeU = 0;
  private strokeV = 0;
  private blissNow = 0;
  private leanU = 0;
  private leanV = 0;
  private readonly pose: Pose = atRest({} as Pose);
  private readonly under: Pose = atRest({} as Pose);
  /* What the pose was laid on, to be taken off before its soul moves it anew. */
  private bodies: Array<{ part: THREE.Object3D; middle: THREE.Vector3; foot: number; top: number; half: number; hung: boolean; perched: boolean; p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }> | null = null;
  private posed = false;
  private posedRest = 0;

  /** The pose for this frame, in `pose`, and what it asks of its face. Before its soul. */
  private settlePose(t: number, dt: number): boolean {
    const { pose, under, frame: f } = this;
    if (this.move && t - this.movedAt >= MOVE_SECONDS[this.move]) this.move = null;
    const act = this.mood && MOOD_ACT[this.mood];
    if (act && !this.move && t >= this.nextAct) { this.move = act.move; this.movedAt = t; this.nextAct = t + act.every * (0.8 + 0.5 * hash(Math.floor(t))); }
    this.blissNow += (this.strokeWanted - this.blissNow) * (1 - Math.exp(-dt * (this.strokeWanted > this.blissNow ? 5 : 1.8)));
    if (this.blissNow < 0.004 && !this.strokeWanted) this.blissNow = 0;
    if (!this.move && !this.mood && !this.blissNow) return false;
    const bodies = (this.bodies ??= this.findBodies());
    if (this.move) moveAt(this.move, (t - this.movedAt) / MOVE_SECONDS[this.move], t, pose, bodies[0]?.hung, bodies[0]?.perched);
    else atRest(pose);
    if (this.mood) {
      moodAt(this.mood, t, under);
      pose.x += under.x; pose.y += under.y; pose.rx += under.rx; pose.rz += under.rz; pose.tall *= under.tall;
      if (pose.awake < 0) pose.awake = under.awake;
    }
    if (this.beforeLeft > 0) {
      this.beforeLeft = Math.max(0, this.beforeLeft - dt / 0.28);
      const { before } = this, k = smooth(this.beforeLeft);
      // Whole turns are not undone: only what is left over of one.
      for (const key of ["rx", "ry", "rz"] as const) pose[key] += Math.atan2(Math.sin(before[key]), Math.cos(before[key])) * k;
      for (const key of ["x", "y", "z"] as const) pose[key] += before[key] * k;
      pose.tall += (before.tall - 1) * k; pose.big += (before.big - 1) * k;
    }
    const bliss = this.move ? 0 : this.blissNow;
    if (bliss) {
      const ease = 1 - Math.exp(-dt * 6);
      this.leanU += (this.strokeU - this.leanU) * ease;
      this.leanV += (this.strokeV - this.leanV) * ease;
      // Into the hand, wherever it is; and the purr is felt more than seen.
      pose.rz -= 0.17 * this.leanU * bliss + 0.02 * Math.sin(t * 2.3) * bliss;
      pose.x += 0.07 * this.leanU * bliss;
      pose.rx += 0.1 * this.leanV * bliss;
      pose.y += (0.035 * -this.leanV + 0.0045 * Math.sin(t * TAU * 23)) * bliss;
      pose.tall *= 1 - 0.018 * bliss + 0.012 * Math.sin(t * 2.3) * bliss;
      pose.awake = Math.min(pose.awake < 0 ? 1 : pose.awake, 1 - 0.63 * bliss);
    }
    if (pose.awake >= 0) f.awake = this.move ? pose.awake : Math.min(Math.max(f.awake, 0.3), pose.awake);
    if (pose.greet > 0 && f.greet < 0) f.greet = 0.5 * pose.greet;
    f.joy = Math.max(f.joy, pose.joy);
    return true;
  }

  /** Its body (what bounces as it talks), and where the middle of it and its feet are in what it stands in. */
  private findBodies() {
    const own = (this.talkers ??= this.findTalkers()).map(one => one.part);
    return (own.length ? own : [...this.piece.roots]).filter(part => part.parent).map(part => {
      const box = new THREE.Box3(), inner = new THREE.Box3(), toIts = new THREE.Matrix4();
      part.parent!.updateWorldMatrix(true, false);
      part.updateWorldMatrix(false, true);
      const back = new THREE.Matrix4().copy(part.parent!.matrixWorld).invert();
      part.traverse(child => {
        const solid = child as THREE.Mesh;
        if (!solid.isMesh || (solid as THREE.InstancedMesh).isInstancedMesh || this.piece.extras.some(extra => extra === solid)) return;
        if (!solid.geometry.boundingBox) solid.geometry.computeBoundingBox();
        box.union(inner.copy(solid.geometry.boundingBox!).applyMatrix4(toIts.multiplyMatrices(back, solid.matrixWorld)));
      });
      if (box.isEmpty()) box.setFromCenterAndSize(part.position, new THREE.Vector3(0.6, 0.6, 0.6));
      const size = box.getSize(new THREE.Vector3());
      return {
        part, middle: box.getCenter(new THREE.Vector3()), foot: box.min.y, top: box.max.y, half: Math.min(size.x, size.y) / 2, hung: this.hangs(part), perched: this.perches(part),
        p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(),
      };
    });
  }

  /** On a chain, a thread or a swing (livingPieces.ts, lifeHang). */
  private hangs(part: THREE.Object3D) {
    for (let at: THREE.Object3D | null = part; at; at = at.parent) {
      if (at.userData.lifeHang) return true;
      if (this.piece.roots.includes(at)) break;
    }
    return false;
  }

  /** Along the top of her ring (forms/crystal.ts, onRing). */
  private perches(part: THREE.Object3D) {
    for (let at: THREE.Object3D | null = part; at; at = at.parent) {
      const place = at.userData.place as { kind?: string } | undefined;
      if (place) return place.kind === "ring";
    }
    return false;
  }

  private unpose() {
    if (!this.posed) return;
    this.posed = false;
    // Put back as built meanwhile (restAll): nothing of it is left to take off.
    if (this.piece.rested !== this.posedRest) return;
    for (const { part, p, q, s } of this.bodies!) { part.position.copy(p); part.quaternion.copy(q); part.scale.copy(s); }
  }

  private poseNow() {
    const { pose } = this;
    const wide = pose.big / Math.sqrt(pose.tall), tall = pose.big * pose.tall;
    turning.setFromEuler(angles.set(pose.rx, pose.ry, pose.rz, "YXZ"));
    for (const { part, middle, foot, top, hung, half, p, q, s } of this.bodies!) {
      p.copy(part.position); q.copy(part.quaternion); s.copy(part.scale);
      // Drawn up from its feet, then turned about its middle (or where it hangs from), then moved.
      pivot.copy(middle);
      if (hung) pivot.y = top;
      offset.copy(part.position);
      offset.y = foot + (offset.y - foot) * tall;
      offset.x = middle.x + (offset.x - middle.x) * wide;
      offset.z = middle.z + (offset.z - middle.z) * wide;
      part.position.copy(offset.sub(pivot).applyQuaternion(turning).add(pivot));
      part.position.x += pose.x * half; part.position.y += pose.y * half; part.position.z += pose.z * half;
      part.quaternion.premultiply(turning);
      part.scale.set(s.x * wide, s.y * tall, s.z * wide);
    }
    this.posed = true;
    this.posedRest = this.piece.rested;
  }

  /** Woken: put on, touched, or by a friend. */
  stir(strength: number) {
    this.joy = Math.min(1, this.joy + strength);
    this.upUntil = this.frame.t + UP_SECONDS * (0.6 + strength * 0.6);
  }

  /** Put to sleep for a while (two friends nodding off together). */
  hush(seconds: number) {
    this.joy = 0;
    this.upUntil = this.frame.t;
    this.napUntil = this.frame.t + seconds;
  }

  update(seconds: number, dt: number, night: number, around: Pick<SoulFrame, "world" | "look" | "friend" | "friendOf" | "cloth" | "eye" | "tones"> & { glance?(id: string, n: number): THREE.Vector3 | null }) {
    if (!this.live) return;
    const f = this.frame;
    const { study } = around.world;
    if (this.upUntil < 0) { this.upUntil = seconds + UP_SECONDS; this.napUntil = 0; }
    // Up, then a nap, then up again of its own accord: shorter naps on a day of study, longer at night.
    if (seconds > this.upUntil && this.napUntil < this.upUntil) {
      this.naps += 1;
      const nap = mix(NAP_SECONDS[0], NAP_SECONDS[1], hash(this.naps + this.seed));
      this.napUntil = seconds + nap * (1 + night * 0.5) * (1 - study * 0.45);
    }
    if (this.napUntil > this.upUntil && seconds > this.napUntil) this.upUntil = seconds + UP_SECONDS * (0.7 + 0.6 * hash(this.naps * 3 + this.seed));
    const wanted = this.showing || this.attending || seconds <= this.upUntil ? 1 : 0;
    // It wakes quickly and nods off slowly.
    this.awake += (wanted - this.awake) * (1 - Math.exp(-dt * (wanted ? 3.2 : 0.9)));
    this.joy = Math.max(0, this.joy - dt * 0.9);
    this.fresh = Math.max(0, this.fresh - dt / 3);
    this.clock += dt * mix(0.28, 1, this.awake) * (1 + this.joy * 1.4) * (1 + study * 0.35);
    f.t = seconds; f.dt = dt; f.c = this.clock;
    this.away += ((this.out ? 1 : 0) - this.away) * (1 - Math.exp(-dt * 11));
    if (this.away < 0.01 && !this.out) this.away = 0;
    f.awake = this.awake; f.joy = this.joy; f.fresh = this.fresh; f.night = night; f.away = this.away;
    const greeted = (seconds - this.greetAt) / GREET_SECONDS;
    f.greet = greeted >= 0 && greeted < 1 ? greeted : -1;
    f.world = around.world; f.cloth = around.cloth;
    f.friend = around.friend; f.friendOf = around.friendOf; f.eye = around.eye; f.tones = around.tones;
    // Worn together they notice each other (Chi: 彼此認識): now and then a look, at one of them or up at her.
    const turn = around.look || this.awake < 0.5 ? -1 : f.act(GLANCE, 9, 2.6);
    f.look = around.look ?? (turn >= 0 ? around.glance?.(this.piece.id, Math.floor(this.clock / 9) + this.seed) ?? null : null);
    this.piece.stirred = true;
    ambient.night = night;
    this.unstage();
    this.unpose();
    this.unsay();
    const onStage = f.onStage = this.settleShow(seconds, dt), posing = !onStage && this.settlePose(seconds, dt);
    f.say = this.saying.to(0, dt);
    if (Math.abs(f.say) < 1e-4 && Math.abs(this.saying.v) < 1e-3) { f.say = 0; this.saying.x = 0; this.saying.v = 0; }
    f.mouth = this.mouthNow(seconds, dt);
    if (this.syllable) f.shape = this.syllable.shape;
    this.update_(f);
    this.sayNow(f.say);
    if (posing) this.poseNow();
    if (onStage) this.stageNow();
  }
}

/** How long a hand is held out before it gives up on the reader's, seconds. */
const OFFERED = 5;
export type Sight = {
  standing: StageBody["standing"];
  limbs: StageBody["limbs"];
  /** It is waiting for the reader now, and has for so many seconds; when in that they came, or -1. */
  waiting: boolean;
  waited: number;
  touchedAt: number;
  touching: boolean;
};
