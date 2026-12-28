import * as THREE from "three";

import { bake, group, mesh, phys, std } from "../outfitKit";
import { real } from "../realism";
import type { TuftKind } from "../realism/tuftPictures";
import { shapes } from "../shapes";
import { carved, coatMaterial, lying } from "../skin/field";
import { drawnByTendril } from "../skin/tendrils";
import { LID, shutLids, WildEyes } from "./lids";
import { clamp01, hash, mix, wander, type Piece, TAU, type SoulFrame } from "./soul";

/* =========================================================
   Eyes and small animals, shared by the souls

   - `MiniEye`: an eye like Yumi's own, one to a piece, on the things that
     turn out to be awake: shut it is a curved line, like something asleep;
     open it is white with a black pupil that finds the reader's pointer.
   - `animal`: the small heads that live in her hats, and the bodies of the
     creature line. Built from a few round solids with a soft sheen, at
     about one unit tall, so each is scaled to where it lives.
   ========================================================= */

const local = new THREE.Vector3();

/** Which way something looks: at the pointer if there is one, else about. x right, y up, -1..1. */
/** Where it looks. `calm` (0..1, a grown form) glances less often, less far, and mostly at the reader. */
export function gaze(f: SoulFrame, from: THREE.Object3D, seed: number, out: { x: number; y: number }, calm = 0) {
  if (f.look) from.worldToLocal(local.copy(f.look));
  // Shrunk to nothing it has no frame to look from, and the numbers are not numbers.
  if (f.look && Number.isFinite(local.x + local.y)) {
    const d = Math.max(0.001, Math.hypot(local.x, local.y, 0.6));
    out.x = local.x / d;
    out.y = local.y / d;
  } else {
    // A glance, held, then another: eyes jump, they do not drift.
    const k = Math.floor(f.c * 0.55 * (1 - calm * 0.65) + seed);
    const far = 1 - calm * 0.7;
    out.x = (hash(k + seed * 3) - 0.5) * 1.5 * far;
    out.y = (hash(k * 1.3 + seed) - 0.5) * 0.9 * far;
  }
  return out;
}

/** 0 open .. 1 shut, for a quick blink now and then; a calm one (0..1) blinks seldom and slowly. */
export function blink(f: SoulFrame, seed: number, calm = 0) {
  const every = (3.1 + hash(seed) * 2) * (1 + calm * 1.3);
  const lasts = 0.16 * (1 + calm * 0.9);
  const at = (f.t + seed * 1.7) % every;
  return at < lasts ? Math.sin((at / lasts) * Math.PI) : 0;
}

const UP = new THREE.Vector3(0, 0, 1);

export class MiniEye {
  readonly group = new THREE.Group();
  private readonly ball: THREE.Group;
  private readonly look: THREE.Group;
  private readonly line: THREE.Mesh;
  private openNow = 0;
  private readonly at = { x: 0, y: 0 };
  private readonly to = { x: 0, y: 0 };

  constructor(
    piece: Piece, parent: THREE.Object3D, at: readonly [number, number, number], normal: readonly [number, number, number],
    size: number, private readonly seed = 1, line: THREE.ColorRepresentation = 0x3a1d0c,
  ) {
    const white = mesh(shapes.sphere(1, 22, 16), phys(0xfbfaf6, { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }));
    white.scale.z = 0.62;
    const pupil = mesh(shapes.sphere(1.03, 20, 12, 0, Math.PI * 2, 0, 0.62), std(0x07080a, 0.1, 0.06));
    pupil.rotation.x = Math.PI / 2;
    const glint = mesh(shapes.sphere(0.13, 8, 6), std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.9 }), -0.2, 0.26, 1);
    this.look = group(pupil, glint);
    const squash = group(this.look);
    squash.scale.z = 0.64;
    this.ball = group(white, squash);
    // Asleep: the lid's line, curved down like a smile turned over a pillow.
    this.line = mesh(shapes.torus(0.86, 0.13, 6, 18, Math.PI * 0.86), std(line, 0, 0.6), 0, 0.28, 0.16);
    this.line.rotation.z = Math.PI * 1.07;
    this.group.add(this.ball, this.line);
    this.group.name = "life-eye";
    this.group.position.set(...at);
    this.group.quaternion.setFromUnitVectors(UP, new THREE.Vector3(...normal).normalize());
    this.group.scale.setScalar(size);
    piece.bring(parent, this.group);
  }

  /** `open` 0 asleep .. 1 awake. */
  update(open: number, f: SoulFrame) {
    this.group.visible = true;
    const wide = 1 + f.joy * 0.18 + f.fresh * 0.12;
    this.openNow += (clamp01(open) - this.openNow) * (1 - Math.exp(-f.dt * 11));
    const lid = this.openNow * (1 - blink(f, this.seed) * 0.94);
    this.ball.visible = lid > 0.06;
    this.ball.scale.set(mix(0.9, 1, lid) * wide, Math.max(0.05, lid) * wide, mix(0.5, 1, lid));
    this.line.visible = lid < 0.3;
    gaze(f, this.group, this.seed, this.to);
    const k = 1 - Math.exp(-f.dt * 12);
    this.at.x += (this.to.x - this.at.x) * k;
    this.at.y += (this.to.y - this.at.y) * k;
    this.look.rotation.set(-this.at.y * 0.55, this.at.x * 0.6, 0);
  }
}

// --------------------------------------------------------------- animals

export type Ears = "round" | "point" | "long" | "tuft" | "small" | "none";

export type AnimalLook = {
  fur: THREE.ColorRepresentation;
  /** Muzzle, chest. */
  pale?: THREE.ColorRepresentation;
  inner?: THREE.ColorRepresentation;
  ears?: Ears;
  /** A beak instead of a muzzle. */
  beak?: THREE.ColorRepresentation;
  nose?: THREE.ColorRepresentation;
  muzzle?: number;
  /** Eyes of one colour with the pupil in it (a frog, an owl); else black beads. */
  iris?: THREE.ColorRepresentation;
  eye?: number;
  /** Eyes stand on top (a frog, a crab). */
  eyesOnTop?: boolean;
  /** Smooth and wet rather than furred. */
  wet?: boolean;
  /** 0 a baby's darting eyes .. 1 a grown form's steady gaze (forms/; Chi, 2026-12-12: 眼神行為變穩). */
  calm?: number;
  paws?: boolean;
  wide?: number;
};


export type Animal = {
  group: THREE.Group;
  head: THREE.Group;
  ears: THREE.Object3D[];
  eyes: THREE.Object3D[];
  paws: THREE.Object3D[];
  /** Blinks, looks about and twitches an ear. */
  live(f: SoulFrame, seed: number, open?: number): void;
};

export function furred(colour: THREE.ColorRepresentation, wet = false) {
  return wet
    // Wet skin: lumps, pores and mottling under a film of water (realism/).
    ? real(phys(colour, { roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15 }), { skin: { kind: "wet" } })
    // A coat: shells of fur over it once the piece is made (realism/).
    : real(phys(colour, { roughness: 0.86, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.35) }), { fur: {} });
}

/** Bare skin that is one with the rest of an animal and has no hair on it: a mouse's tail and feet, the hollow of an ear. */
export function naked(colour: THREE.ColorRepresentation) {
  return coatMaterial(real(std(colour, 0, 0.7), { skin: { kind: "skin", bare: true } }));
}

/** How far out from the middle of its eye a small animal's pupil sits, of the eye's own size: a low round button whose rim is on the ball. (Sunk in it, what showed was where two round things cut each other, and it was in rags.) */
const PUPIL_OUT = 0.885;

/** What grows on a small animal (realism/, `coating`), said on any part of it; without it, fur. */
const FEATHERED = "feather" satisfies TuftKind;

/** A small animal's head (and its paws on an edge), about one unit across, facing +Z. */
export function animal(look: AnimalLook): Animal {
  const fur = furred(look.fur, look.wet);
  const pale = furred(look.pale ?? 0xf3ece0, look.wet);
  // An ear's hollow is bare skin, cut out of the ear where the animal is one skin (skin/); a dark eye has an iris under a clear cornea (realism/).
  const inner = naked(look.inner ?? 0xe9a9a0);
  const ink = std(0x08090b, 0.1, 0.08);
  const dark = real(phys(0x0b0a0c, { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 }), { skin: { kind: "eye" } });
  const shine = std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 });
  const head = group();
  const wide = look.wide ?? 1.08;
  // (Its hair grows away from its nose, short on its muzzle, its ears and its paws: realism/, `coating`.)
  const skull = lying(mesh(shapes.sphere(0.5, 28, 20), fur), { from: [0, -0.16, 0.5] });
  skull.scale.set(wide, 0.94, 0.94);
  head.add(skull);

  const ears: THREE.Object3D[] = [];
  const kind = look.ears ?? "round";
  for (const side of [-1, 1]) {
    if (kind === "none") break;
    const ear = group();
    if (kind === "round" || kind === "small") {
      const r = kind === "round" ? 0.21 : 0.13;
      const shell = lying(mesh(shapes.sphere(r, 18, 12), fur, 0, r * 0.7, 0), { from: [0, -r, 0] });
      shell.scale.z = 0.42;
      const hollow = lying(carved(mesh(shapes.sphere(r * 0.7, 14, 10), inner, 0, r * 0.72, r * 0.34)), { bald: true });
      hollow.scale.z = 0.4;
      ear.add(shell, hollow);
      ear.position.set(side * (kind === "round" ? 0.36 : 0.34) * wide, 0.3, 0);
      ear.rotation.z = -side * 0.5;
    } else if (kind === "point" || kind === "tuft") {
      // (A cylinder drawn in to almost nothing: a cone would not be one with the head, skin/field.ts.)
      const shell = lying(mesh(shapes.cylinder(0.022, 0.17, kind === "tuft" ? 0.46 : 0.36, 14), fur, 0, 0.16, 0), { from: [0, -0.3, 0] });
      shell.scale.z = 0.5;
      const hollow = lying(carved(mesh(shapes.cylinder(0.012, 0.1, 0.24, 12), inner, 0, 0.13, 0.056)), { bald: true });
      hollow.scale.z = 0.5;
      hollow.rotation.x = -0.2;
      ear.add(shell, hollow);
      ear.position.set(side * 0.27 * wide, 0.34, 0);
      ear.rotation.z = -side * 0.28;
    } else {
      const shell = lying(mesh(shapes.capsule(0.11, 0.42, 6, 14), fur, 0, 0.3, 0), { way: [0, 1, 0] });
      shell.scale.z = 0.5;
      const hollow = lying(carved(mesh(shapes.capsule(0.06, 0.32, 4, 10), inner, 0, 0.3, 0.056)), { bald: true });
      hollow.scale.z = 0.5;
      ear.add(shell, hollow);
      ear.position.set(side * 0.2 * wide, 0.36, -0.02);
      ear.rotation.z = -side * 0.2;
    }
    ears.push(ear);
    head.add(ear);
  }

  const eyes: THREE.Object3D[] = [];
  const size = look.eye ?? (look.iris ? 0.15 : 0.085);
  for (const side of [-1, 1]) {
    const eye = group();
    if (look.iris !== undefined) {
      const ball = mesh(shapes.sphere(size, 18, 14), real(phys(look.iris, { roughness: 0.15, clearcoat: 1 }), { skin: { kind: "iris" } }));
      const pupil = mesh(shapes.sphere(size * 0.47, 20, 10), ink, 0, 0, size * PUPIL_OUT);
      pupil.scale.z = 0.36;
      pupil.name = "life-pupil";
      pupil.userData.on = size;
      eye.add(ball, pupil);
    } else eye.add(mesh(shapes.sphere(size, 16, 12), dark));
    eye.add(mesh(shapes.sphere(size * 0.24, 8, 6), shine, -size * 0.3, size * 0.36, size * (look.iris !== undefined ? 1 : 0.84)));
    if (look.eyesOnTop) {
      const socket = mesh(shapes.sphere(size * 1.25, 16, 12), fur, side * 0.27 * wide, 0.4, 0.12);
      head.add(socket);
      eye.position.set(side * 0.27 * wide, 0.42, 0.12 + size * 0.72);
    } else eye.position.set(side * (look.iris !== undefined ? 0.2 : 0.21) * wide, 0.07, 0.5 * 0.94 * Math.sqrt(1 - 0.17 - 0.02) - size * 0.12);
    eyes.push(eye);
    head.add(eye);
  }

  if (look.beak !== undefined) {
    const beak = mesh(shapes.cone(0.085, 0.22, 12), std(look.beak, 0.1, 0.4), 0, -0.05, 0.54);
    beak.rotation.x = Math.PI / 2;
    beak.scale.z = 0.7;
    head.add(beak);
  } else if ((look.muzzle ?? 0.2) > 0) {
    const r = look.muzzle ?? 0.2;
    const muzzle = lying(mesh(shapes.sphere(r, 18, 14), pale, 0, -0.13, 0.4), { from: [0, r * 0.4, r], long: 0.6 });
    muzzle.scale.set(1.2, 0.85, 0.85);
    // Nose leather, cobbled and wet (realism/).
    const nose = mesh(shapes.sphere(0.052, 14, 10), real(phys(look.nose ?? 0x2a1512, { roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }), { skin: { kind: "nose" } }), 0, -0.06, 0.4 + r * 0.82);
    nose.scale.set(1.25, 0.8, 0.8);
    head.add(muzzle, nose);
  }

  const body = group(head);
  // (A beak has feathers behind it.)
  if (look.beak !== undefined) body.userData.tufts = FEATHERED;
  const paws: THREE.Object3D[] = [];
  if (look.paws) {
    for (const side of [-1, 1]) {
      const paw = lying(mesh(shapes.sphere(0.12, 14, 10), pale, side * 0.33, -0.4, 0.42), { way: [0, -0.35, 1], long: 1.3, apart: true });
      paw.scale.set(1, 0.72, 1.15);
      paws.push(paw);
      body.add(paw);
    }
  }

  const want = { x: 0, y: 0 };
  const now = { x: 0, y: 0 };
  // (Found once it first moves: a sculpted head sets eyes of its own in these.)
  let wild: WildEyes | null | undefined;
  return {
    group: body, head, ears, eyes, paws,
    live(f, seed, open = 1) {
      const calm = look.calm ?? 0;
      gaze(f, body, seed, want, calm);
      const k = 1 - Math.exp(-f.dt * 9);
      now.x += (want.x - now.x) * k;
      now.y += (want.y - now.y) * k;
      head.rotation.set(-now.y * 0.3, now.x * 0.5, wander(f.t * 0.9 * (1 - calm * 0.5), seed) * 0.08 * (1 - calm * 0.6));
      if (wild === undefined) wild = WildEyes.of(eyes);
      const lid = wild ? wild.update(f, seed, calm, open) : Math.max(0.08, open * (1 - blink(f, seed, calm) * 0.92));
      for (const eye of eyes) {
        const upper = eye.getObjectByName(LID);
        if (!shutLids(eye, (1 - lid) / 0.92)) eye.scale.y = lid;
        const pupil = eye.getObjectByName("life-pupil");
        // As a lid comes down its eye goes back to the middle: looking aside, it stood out through the lid (2026-12-26).
        // Under lids that are one it does not move at all: they look where it looks.
        const away = upper ? upper.userData.one ? 0 : ((lid - 0.08) / 0.92) ** 2 * size * 0.3 : size * 0.3;
        if (pupil) {
          pupil.position.x = now.x * away; pupil.position.y = now.y * away;
          // Round the ball of its eye, not through it: looking aside, half of it was under and what showed was in rags.
          const on = pupil.userData.on as number | undefined;
          if (on) {
            const { x, y } = pupil.position, z = Math.sqrt(Math.max(0, (on * PUPIL_OUT) ** 2 - x * x - y * y));
            pupil.position.z = z;
            pupil.rotation.set(-Math.atan2(y, z), Math.atan2(x, Math.hypot(y, z)), 0);
          }
        }
      }
      // One ear flicks by itself; both prick up at a touch.
      ears.forEach((ear, i) => {
        const side = i ? 1 : -1;
        const beat = (f.t * 0.7 + seed + i * 1.9) % 3.4;
        const flick = beat < 0.22 ? Math.sin((beat / 0.22) * Math.PI * 2) * 0.28 : 0;
        ear.rotation.z = -side * ({ round: 0.5, small: 0.5, point: 0.28, tuft: 0.28, long: 0.2, none: 0 }[kind]) * (1 - f.joy * 0.6) + flick;
      });
    },
  };
}

// --------------------------------------------------------------- insects

export type Insect = { group: THREE.Group; fly(f: SoulFrame, wingbeat: number): void };

/** A bee, a ladybird or a small moth, about one unit long, its head toward +X. */
export function insect(kind: "bee" | "ladybird" | "moth"): Insect {
  const dark = std(0x1b1512, 0.1, 0.4);
  const g = group();
  const wings: THREE.Object3D[] = [];
  const veil = phys(kind === "moth" ? 0xf3d9a4 : 0xeaf6ff, { roughness: 0.2, transparent: kind !== "moth", opacity: kind === "moth" ? 1 : 0.6, side: THREE.DoubleSide, depthWrite: kind === "moth" });
  if (kind === "ladybird") {
    const shell = phys(0xd02a22, { roughness: 0.15, clearcoat: 1 });
    for (const side of [-1, 1]) {
      const half = group(mesh(shapes.sphere(0.4, 20, 12, 0, Math.PI, 0, Math.PI / 2), shell));
      half.rotation.y = side < 0 ? Math.PI : 0;
      for (const [a, b] of [[0.6, 0.55], [1.5, 0.9], [2.4, 0.5]]) {
        half.add(mesh(shapes.sphere(0.07, 8, 6), dark, Math.cos(a) * Math.cos(b) * 0.39, Math.sin(b) * 0.39, Math.sin(a) * Math.cos(b) * 0.39));
      }
      const wing = bake(group(half));
      wings.push(wing);
      g.add(wing);
    }
    g.add(mesh(shapes.sphere(0.2, 14, 10), dark, 0.36, 0.1, 0));
  } else {
    const body = mesh(shapes.sphere(0.3, 18, 14), phys(kind === "bee" ? 0xf0b429 : 0xc79a5a, { roughness: 0.6, sheen: 1 }), -0.05, 0, 0);
    body.scale.set(1.35, 1, 1);
    g.add(body, mesh(shapes.sphere(0.2, 14, 10), dark, 0.38, 0.04, 0));
    if (kind === "bee") for (const x of [-0.24, 0.0]) {
      const band = mesh(shapes.torus(Math.sqrt(1 - ((x + 0.05) / 0.405) ** 2) * 0.295, 0.045, 8, 20), dark, x, 0, 0);
      band.rotation.y = Math.PI / 2;
      g.add(band);
    }
    const shape = shapes.sphere(0.3, 14, 10);
    for (const side of [-1, 1]) {
      const leaf = mesh(shape, veil, -0.04, 0, side * 0.3);
      leaf.scale.set(kind === "moth" ? 1.3 : 0.75, 0.06, 1.1);
      const wing = group(leaf);
      wing.position.set(0.02, 0.24, side * 0.08);
      wings.push(wing);
      g.add(wing);
    }
  }
  for (const side of [-1, 1]) {
    const feeler = mesh(shapes.cylinder(0.014, 0.014, 0.26, 5), dark, 0.5, 0.24, side * 0.08);
    feeler.rotation.z = -0.6;
    g.add(feeler);
  }
  return {
    group: g,
    fly(f, wingbeat) {
      // 0 folded, 1 flying: faster than an eye can follow, so it is drawn as a tremble.
      const beat = Math.sin(f.t * 48) * 0.7 * wingbeat;
      wings.forEach((wing, i) => {
        const side = i ? 1 : -1;
        wing.rotation.x = kind === "ladybird" ? side * wingbeat * 0.9 + beat * 0.15 * side : -side * (wingbeat * 0.35 + beat);
      });
    },
  };
}

// --------------------------------------------------------------- tendrils

const corner = new THREE.Vector3();

/** A soft limb: a tentacle, a tail, a stem. It grows along +Y from its root and bends as it is told. */
export class Tendril {
  readonly mesh: THREE.Mesh;
  private readonly position: THREE.BufferAttribute;
  private readonly normal: THREE.BufferAttribute;
  constructor(
    material: THREE.Material, private readonly length: number, private readonly radius: (t: number) => number,
    private readonly segments = 12, private around = 7,
    /** One vane of a feather and not a tube: its edges and its shaft, seen from both its sides (souls/birdShape.ts). `around` is 2 then. */
    private readonly vane = false,
  ) {
    if (vane) this.around = around = 2;
    const count = (segments + 1) * (around + 1);
    const geometry = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("normal", this.normal);
    const uv = new Float32Array(count * 2);
    const index: number[] = [];
    for (let i = 0; i <= segments; i += 1) for (let j = 0; j <= around; j += 1) {
      uv[(i * (around + 1) + j) * 2] = j / around;
      uv[(i * (around + 1) + j) * 2 + 1] = i / segments;
      if (i < segments && j < around) {
        const a = i * (around + 1) + j;
        if (vane) index.push(a, a + 1, a + 4, a, a + 4, a + 3);
        else index.push(a, a + around + 1, a + 1, a + 1, a + around + 1, a + around + 2);
      }
    }
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(index);
    for (let j = 0; j <= around; j += 1) {
      this.circle[j * 2] = this.ways[j * 2] = vane ? j - 1 : Math.cos((j / around) * Math.PI * 2);
      this.circle[j * 2 + 1] = this.ways[j * 2 + 1] = vane ? 0 : Math.sin((j / around) * Math.PI * 2);
    }
    // A vane's shaft stands a little proud of its edges, and it faces out.
    if (vane) { this.circle[3] = 0.16; this.ways.set([-0.2, 0.98, 0, 1, 0.2, 0.98]); }
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    drawnByTendril(this.mesh, this);
    this.pose(0, 0, 0);
  }

  /* Where each ring is as last posed, its angle, and its radius: what its
     bones follow once the skin has taken it in (skin/, Chi, 2026-12-13:
     尾巴沒接好). */
  private readonly rings: Float64Array = new Float64Array((this.segments + 1) * 5);
  private readonly circle: Float64Array = new Float64Array((this.around + 1) * 2);
  /** Which way each of them faces: the same, for a tube. */
  private readonly ways: Float64Array = new Float64Array((this.around + 1) * 2);
  /** The point of a ring opposite its first. */
  get opposite() { return this.vane ? 2 : Math.floor(this.around / 2); }
  /** One bone a ring, children of its mesh, made by the skin (skin/index.ts). */
  bones: THREE.Object3D[] | null = null;

  /** Its rings as they rest now, (x, y, z, r) in its mesh's frame, and a bone for each, posed from now on. */
  rig(): { rings: Array<[number, number, number, number]>; bones: THREE.Object3D[] } {
    if (!this.bones) {
      this.bones = Array.from({ length: this.segments + 1 }, (_, i) => {
        const bone = new THREE.Object3D();
        bone.name = `tendril-bone${i}`;
        this.mesh.add(bone);
        return bone;
      });
      this.placeBones();
    }
    const rings = Array.from({ length: this.segments + 1 }, (_, i) => [this.rings[i * 5], this.rings[i * 5 + 1], this.rings[i * 5 + 2], this.rings[i * 5 + 4]] as [number, number, number, number]);
    return { rings, bones: this.bones };
  }

  private rest: Float64Array | null = null;
  private placeBones() {
    const bones = this.bones!;
    this.rest ??= Float64Array.from({ length: this.segments + 1 }, (_, i) => this.rings[i * 5 + 4] || 1);
    for (let i = 0; i <= this.segments; i += 1) {
      const k = i * 5;
      bones[i].position.set(this.rings[k], this.rings[k + 1], this.rings[k + 2]);
      bones[i].rotation.set(0, 0, -this.rings[k + 3]);
      bones[i].scale.setScalar(this.rings[k + 4] / this.rest[i]);
    }
  }

  /** `bend` in all its length (radians, toward +X), a travelling `wave` of that height, `sway` out of the plane, `reach` its length. */
  pose(bend: number, wave: number, phase: number, sway = 0, reach = 1, curl = 0) {
    const step = (this.length * reach) / this.segments;
    let x = 0, y = 0, z = 0;
    for (let i = 0; i <= this.segments; i += 1) {
      const t = i / this.segments;
      const a = bend * t + curl * t * t * t + Math.sin(phase - t * 4.6) * wave * t;
      const s = Math.sin(a), c = Math.cos(a);
      const out = Math.sin(phase * 0.8 - t * 3.7) * sway * t;
      const r = this.radius(t) * Math.min(1, reach * 1.6);
      const ring = i * 5;
      this.rings[ring] = x; this.rings[ring + 1] = y; this.rings[ring + 2] = z; this.rings[ring + 3] = a; this.rings[ring + 4] = r;
      x += s * step; y += c * step; z += out * step;
    }
    // Taken into a skin, or drawn with its other parts (drawTogether.ts): its rings are all they read.
    if (this.mesh.layers.mask !== 0) this.write();
    if (this.bones) this.placeBones();
    return this.tip.set(x, y, z);
  }

  /** Its points from its rings as last posed, for a mesh drawn by itself. */
  write() {
    const p = this.position.array as Float32Array;
    const n = this.normal.array as Float32Array;
    const { rings, circle, ways, around } = this;
    for (let i = 0, k = 0; i <= this.segments; i += 1) {
      const ring = i * 5;
      const x = rings[ring], y = rings[ring + 1], z = rings[ring + 2], r = rings[ring + 4];
      const s = Math.sin(rings[ring + 3]), c = Math.cos(rings[ring + 3]);
      for (let j = 0; j <= around; j += 1, k += 3) {
        const u = circle[j * 2], v = circle[j * 2 + 1];
        p[k] = x + c * u * r; p[k + 1] = y - s * u * r; p[k + 2] = z + v * r;
        const nu = ways[j * 2];
        n[k] = c * nu; n[k + 1] = -s * nu; n[k + 2] = ways[j * 2 + 1];
      }
    }
    this.position.needsUpdate = true;
    this.normal.needsUpdate = true;
  }

  /** The point `k` round its ring `ring`, as last posed, in its mesh's frame. */
  pointAt(ring: number, k: number, into: THREE.Vector3) {
    const at = ring * 5, { rings, circle } = this;
    const u = circle[k * 2] * rings[at + 4];
    return into.set(rings[at] + Math.cos(rings[at + 3]) * u, rings[at + 1] - Math.sin(rings[at + 3]) * u, rings[at + 2] + circle[k * 2 + 1] * rings[at + 4]);
  }

  /** How many rings it has. */
  get count() { return this.segments + 1; }
  /** How wide ring `i` is built; 1 for one that closes to a point. */
  wide(i: number) { return this.radius(i / this.segments) || 1; }
  /** Its point `n` as built, on its own ring before that is turned or placed, and which way it faces. */
  built(n: number, position: Float32Array, normal: Float32Array, at: number) {
    const ring = Math.floor(n / (this.around + 1)), k = n % (this.around + 1), wide = this.wide(ring);
    normal[at] = this.ways[k * 2]; normal[at + 2] = this.ways[k * 2 + 1];
    position[at] = this.circle[k * 2] * wide; position[at + 2] = this.circle[k * 2 + 1] * wide;
  }
  /** Where ring `i` is now, turned as it is and grown as it has, from a ring as wide as `wide`. */
  place(i: number, into: THREE.Matrix4) {
    const at = i * 5, { rings } = this;
    const g = rings[at + 4] / this.wide(i);
    const c = Math.cos(rings[at + 3]) * g, s = Math.sin(rings[at + 3]) * g;
    return into.set(
      c, s, 0, rings[at],
      -s, c, 0, rings[at + 1],
      0, 0, g, rings[at + 2],
      0, 0, 0, 1,
    );
  }
  /** As it is posed now; called, it is so again (souls/soul.ts, hold). */
  keep() {
    const was = this.rings.slice();
    return () => {
      this.rings.set(was);
      if (this.mesh.layers.mask !== 0) this.write();
      if (this.bones) this.placeBones();
    };
  }
  readonly tip = new THREE.Vector3();

  /** The middle of it at `t` as it was last posed, and which way it leans there. */
  along(t: number, out: THREE.Vector3) {
    const i = Math.min(this.segments - 1, Math.floor(t * this.segments));
    // Opposite corners of two rings: the first of each is out along +X, half way round is along -X.
    const h = this.vane ? 2 : Math.round(this.around / 2);
    const { x: x0, y: y0, z: z0 } = this.pointAt(i, 0, corner);
    const { x: x1, y: y1, z: z1 } = this.pointAt(i, h, corner);
    const ax = (x0 + x1) / 2, ay = (y0 + y1) / 2;
    const { x: x2, y: y2 } = this.pointAt(i + 1, 0, corner);
    const { x: x3, y: y3 } = this.pointAt(i + 1, h, corner);
    const bx = (x2 + x3) / 2, by = (y2 + y3) / 2;
    const k = t * this.segments - i;
    out.set(ax + (bx - ax) * k, ay + (by - ay) * k, (z0 + z1) / 2);
    return Math.atan2(bx - ax, by - ay);
  }
}

/** Turns a part toward the reader's pointer, like a flower to the sun; a little about when there is none. */
export class Turning {
  private readonly to = { x: 0, y: 0 };
  readonly at = { x: 0, y: 0 };
  step(f: SoulFrame, from: THREE.Object3D, seed: number, speed = 3) {
    if (f.look) gaze(f, from, seed, this.to);
    else { this.to.x = wander(f.c * 0.6, seed); this.to.y = wander(f.c * 0.5, seed + 4) * 0.6; }
    const k = 1 - Math.exp(-f.dt * speed);
    this.at.x += (this.to.x - this.at.x) * k;
    this.at.y += (this.to.y - this.at.y) * k;
    return this.at;
  }
}

/** Where a friend's middle is, in this part's parent's space. */
export function toward(world: THREE.Vector3, part: THREE.Object3D, out: THREE.Vector3) {
  return part.parent!.worldToLocal(out.copy(world));
}

// ------------------------------------------------------------ whole bodies

export type Walker = { group: THREE.Group; live(f: SoulFrame, seed: number, open: number, moving: number): void };

/** A small bird, about one unit tall, facing +Z. `moving` 0 perched .. 1 flying. */
export function bird(look: { back: THREE.ColorRepresentation; breast: THREE.ColorRepresentation; beak: THREE.ColorRepresentation; ring?: THREE.ColorRepresentation; /** A chick, in its down. */ down?: boolean }): Walker {
  const back = furred(look.back), breast = furred(look.breast);
  const ink = std(0x0a0b0c, 0.1, 0.08);
  const shine = std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 });
  const body = lying(mesh(shapes.sphere(0.32, 22, 16), breast, 0, 0.34, 0), { way: [0, -1, -0.25] });
  body.scale.set(0.95, 1, 1.15);
  const mantle = lying(mesh(shapes.sphere(0.31, 22, 16), back, 0, 0.39, -0.06), { way: [0, -0.55, -1] });
  mantle.scale.set(0.98, 0.98, 1.15);
  const head = group(lying(mesh(shapes.sphere(0.22, 20, 14), back), { from: [0, 0, 0.24] }));
  const chin = lying(mesh(shapes.sphere(0.17, 16, 12), breast, 0, -0.07, 0.07), { from: [0, 0.08, 0.18] });
  const beak = mesh(shapes.cone(0.045, 0.16, 10), std(look.beak, 0.1, 0.4), 0, -0.01, 0.27);
  beak.rotation.x = Math.PI / 2;
  head.add(chin, beak);
  head.position.set(0, 0.76, 0.12);
  const eyes: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const eye = group(mesh(shapes.sphere(0.042, 12, 10), ink), mesh(shapes.sphere(0.012, 6, 5), shine, side * 0.018, 0.016, 0.034));
    if (look.ring !== undefined) eye.add(mesh(shapes.torus(0.05, 0.018, 8, 18), std(look.ring, 0, 0.6), 0, 0, 0.008));
    eye.position.set(side * 0.12, 0.04, 0.17);
    eye.rotation.y = side * 0.6;
    eyes.push(eye);
    head.add(eye);
  }
  const wings = [-1, 1].map(side => {
    const leaf = lying(mesh(shapes.sphere(0.24, 16, 10), back, side * 0.05, -0.1, -0.08), { way: [0, -0.3, -1], long: 2 });
    leaf.scale.set(0.28, 0.75, 1.25);
    const wing = group(leaf);
    wing.position.set(side * 0.27, 0.48, 0);
    return wing;
  });
  const tail = lying(mesh(shapes.sphere(0.2, 14, 10), back, 0, 0.3, look.down ? -0.34 : -0.44), { way: [0, 0, -1], long: 3 });
  tail.scale.set(0.5, 0.17, look.down ? 0.7 : 1.2);
  tail.rotation.x = 0.3;
  const legs = [-1, 1].map(side => mesh(shapes.cylinder(0.014, 0.014, 0.16, 6), std(look.beak, 0.1, 0.5), side * 0.1, 0.04, 0.03));
  const g = group(body, mantle, head, ...wings, tail, ...legs);
  if (!look.down) g.userData.tufts = FEATHERED;
  const want = { x: 0, y: 0 };
  const now = { x: 0, y: 0 };
  return {
    group: g,
    live(f, seed, open, moving) {
      gaze(f, g, seed, want);
      // A bird's head does not drift: it is here, then there.
      const k = 1 - Math.exp(-f.dt * 20);
      now.x += (want.x - now.x) * k;
      now.y += (want.y - now.y) * k;
      const tucked = 1 - open;
      head.rotation.set(-now.y * 0.35 + tucked * 0.5, now.x * 0.9 + tucked * 1.6, Math.sin(Math.floor(f.c * 0.8 + seed)) * 0.22 * open);
      head.position.y = 0.76 - tucked * 0.1;
      const lid = Math.max(0.1, open * (1 - blink(f, seed)));
      for (const eye of eyes) eye.scale.y = lid;
      const beat = Math.sin(f.t * 34) * moving;
      wings.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * (moving * 1.2 + beat * 0.75 + f.joy * 0.3); });
      for (const leg of legs) leg.scale.y = 1 - moving * 0.7;
      tail.rotation.x = 0.3 + Math.max(0, Math.sin(f.c * 2.3 + seed)) ** 6 * 0.35;
      const puffed = 1 + tucked * 0.1 + Math.sin(f.t * 1.7) * 0.015;
      body.scale.set(0.95 * puffed, 1, 1.15 * puffed);
    },
  };
}

/** A gecko or a lizard, lying in the x/y plane with its head toward +Y and its back to +Z, about one unit long. */
export function lizard(colour: THREE.ColorRepresentation, spots: THREE.ColorRepresentation): Walker & { skin: THREE.MeshStandardMaterial; tail: Tendril } {
  const skin = furred(colour, true);
  const body = mesh(shapes.sphere(0.1, 18, 14), skin);
  body.scale.set(0.95, 2, 0.7);
  const head = group(mesh(shapes.sphere(0.1, 18, 14), skin));
  head.children[0].scale.set(1.05, 1.25, 0.72);
  head.position.set(0, 0.26, 0.01);
  const eyes = [-1, 1].map(side => {
    const eye = group(mesh(shapes.sphere(0.038, 14, 10), phys(0xf6d860, { roughness: 0.1, clearcoat: 1 })), mesh(shapes.sphere(0.026, 10, 8), std(0x0a0a0a, 0, 0.1), side * 0.008, 0.006, 0.02));
    eye.position.set(side * 0.072, 0.045, 0.045);
    head.add(eye);
    return eye;
  });
  const tail = new Tendril(skin, 0.5, t => 0.055 * (1 - t * 0.92) * (1 + Math.sin(t * 9) * 0.04), 16, 8);
  tail.mesh.position.set(0, -0.16, 0);
  tail.mesh.rotation.z = Math.PI;
  const mottle = std(spots, 0, 0.5);
  const marks = group();
  const g = group(body, head, tail.mesh, marks);
  for (let i = 0; i < 6; i += 1) {
    const spot = mesh(shapes.sphere(0.02, 8, 6), mottle, (i % 2 ? 1 : -1) * 0.038, 0.12 - i * 0.05, 0.062);
    spot.scale.z = 0.4;
    marks.add(spot);
  }
  bake(marks);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([side, end]) => {
    const upper = mesh(shapes.capsule(0.026, 0.1, 4, 8), skin, side * 0.06, 0, 0);
    upper.rotation.z = Math.PI / 2;
    const foot = group();
    for (let t = -1; t <= 1; t += 1) {
      const toe = mesh(shapes.capsule(0.01, 0.04, 3, 6), skin, side * 0.135 + side * Math.cos(t * 0.7) * 0.02, Math.sin(t * 0.7) * 0.034, -0.01);
      toe.rotation.z = -side * (Math.PI / 2 - t * 0.7 * side * side);
      foot.add(toe, mesh(shapes.sphere(0.015, 8, 6), skin, side * 0.135 + side * Math.cos(t * 0.7) * 0.046, Math.sin(t * 0.7) * 0.052, -0.01));
    }
    const leg = bake(group(upper, foot));
    leg.position.set(side * 0.06, end * 0.11, -0.02);
    leg.userData.side = side; leg.userData.end = end;
    g.add(leg);
    return leg;
  });
  const want = { x: 0, y: 0 };
  return {
    group: g, skin, tail,
    live(f, seed, open, moving) {
      const step = f.t * 13 * moving;
      legs.forEach(leg => {
        const { side, end } = leg.userData as { side: number; end: number };
        leg.rotation.z = side * end * 0.35 + (moving > 0.02 ? Math.sin(step + (side * end > 0 ? 0 : Math.PI)) * 0.45 * side : 0);
      });
      gaze(f, g, seed, want);
      head.rotation.z = -want.x * 0.4 * open + Math.sin(step) * 0.16 * moving;
      tail.pose(Math.sin(f.c * 0.7) * 0.6, 0.35 + moving * 0.5, f.t * (2 + moving * 8), 0.1, 1, Math.sin(f.c * 0.5 + seed) * 1.4);
      const lid = Math.max(0.12, open * (1 - blink(f, seed)));
      for (const eye of eyes) eye.scale.set(1, lid, 1);
    },
  };
}

/** A crab, about one unit across, facing +Z and standing on y = 0. It only goes sideways. */
export function crab(colour: THREE.ColorRepresentation): Walker {
  // Carapace: hard, glossy, finely pitted (realism/).
  const shell = real(phys(colour, { roughness: 0.3, clearcoat: 0.7 }), { skin: { kind: "chitin" } });
  const ink = std(0x08090b, 0.1, 0.08);
  const shine = std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 });
  const body = mesh(shapes.sphere(0.28, 22, 14), shell, 0, 0.22, 0);
  body.scale.set(1.25, 0.6, 0.9);
  const g = group(body);
  const eyes = [-1, 1].map(side => {
    const stalk = group(mesh(shapes.cylinder(0.02, 0.026, 0.14, 8), shell, 0, 0.07, 0), mesh(shapes.sphere(0.062, 14, 10), ink, 0, 0.16, 0), mesh(shapes.sphere(0.018, 6, 5), shine, -0.016, 0.186, 0.05));
    stalk.position.set(side * 0.1, 0.34, 0.14);
    stalk.name = "eye-stalk";
    g.add(stalk);
    return stalk;
  });
  const claws = [-1, 1].map(side => {
    const arm = mesh(shapes.capsule(0.035, 0.12, 4, 8), shell, side * 0.07, 0.04, 0.02);
    arm.rotation.z = -side * 1.1;
    const palm = mesh(shapes.sphere(0.1, 14, 10), shell, side * 0.17, 0.14, 0.05);
    palm.scale.set(0.8, 1.1, 0.6);
    const finger = group(mesh(shapes.cone(0.035, 0.14, 8), shell, 0, 0.06, 0));
    finger.position.set(side * 0.2, 0.22, 0.05);
    const thumb = mesh(shapes.cone(0.03, 0.12, 8), shell, side * 0.13, 0.27, 0.05);
    const claw = group(bake(group(arm, palm, thumb)), finger);
    claw.position.set(side * 0.3, 0.2, 0.12);
    claw.userData.finger = finger;
    claw.userData.side = side;
    g.add(claw);
    return claw;
  });
  const legs = [-1, 1].flatMap(side => [0, 1, 2].map(i => {
    const leg = group();
    const shin = mesh(shapes.capsule(0.02, 0.17, 4, 8), shell, side * 0.09, -0.04, 0);
    shin.rotation.z = side * 0.95;
    leg.add(shin);
    leg.position.set(side * 0.28, 0.18, 0.06 - i * 0.13);
    leg.rotation.y = side * (i - 1) * 0.4;
    leg.userData.i = i; leg.userData.side = side;
    g.add(leg);
    return leg;
  }));
  return {
    group: g,
    live(f, seed, open, moving) {
      const step = f.t * 16 * moving;
      legs.forEach(leg => { leg.rotation.z = Math.sin(step + leg.userData.i * 2 + (leg.userData.side > 0 ? Math.PI : 0)) * 0.35 * moving; });
      eyes.forEach((eye, i) => { eye.rotation.set(0.1, 0, (i ? -1 : 1) * 0.12 + wander(f.c * 1.4, seed + i) * 0.22); eye.scale.y = Math.max(0.15, open * (1 - blink(f, seed + i))); });
      claws.forEach((claw, i) => {
        const side = claw.userData.side as number;
        // It waves the big one, as if it knew you.
        const wave = i ? Math.max(0, Math.sin(f.c * 0.9 + seed)) : Math.max(0, Math.sin(f.c * 0.6 + seed + 2)) * 0.5;
        claw.rotation.z = side * (0.1 + (wave * Math.sin(f.t * 5) * 0.35 + f.joy * 0.7) * open);
        (claw.userData.finger as THREE.Object3D).rotation.z = side * (0.15 - Math.max(0, Math.sin(f.t * 6 + i)) * 0.5 * (wave + f.joy));
      });
      body.position.y = 0.22 + Math.sin(f.t * 2 + seed) * 0.008 - (1 - open) * 0.06;
    },
  };
}

// --------------------------------------------------------------- swimmers

const finShape = (length: number, spread: number) => {
  const fin = new THREE.Shape();
  fin.moveTo(0, 0);
  fin.bezierCurveTo(-length * 0.3, spread * 0.25, -length * 0.75, spread * 0.95, -length, spread);
  fin.bezierCurveTo(-length * 0.82, spread * 0.45, -length * 0.74, spread * 0.12, -length * 0.7, 0);
  fin.bezierCurveTo(-length * 0.74, -spread * 0.12, -length * 0.82, -spread * 0.45, -length, -spread);
  fin.bezierCurveTo(-length * 0.75, -spread * 0.95, -length * 0.3, -spread * 0.25, 0, 0);
  return fin;
};

export type Fish = { group: THREE.Group; swim(f: SoulFrame, seed: number, speed: number, open?: number): void };

/** A fish about one unit long, head toward +X, back toward +Y. `veil` gives a fancy goldfish its long tail. */
export function fish(look: { body: THREE.ColorRepresentation; belly: THREE.ColorRepresentation; patch?: THREE.ColorRepresentation; veil?: number; round?: number; iris?: THREE.ColorRepresentation }): Fish {
  // Overlapping scales under a slime of water (realism/).
  const skin = real(phys(look.body, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, metalness: 0.1 }), { skin: { kind: "scales", scale: 0.022, depth: 0.45 } });
  const pale = real(phys(look.belly, { roughness: 0.25, clearcoat: 0.8 }), { skin: { kind: "scales", scale: 0.022, depth: 0.35 } });
  const film = phys(look.body, { roughness: 0.3, clearcoat: 0.5, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  const round = look.round ?? 1;
  const body = mesh(shapes.sphere(0.3, 26, 18), skin);
  body.scale.set(1.15, 0.72 * round, 0.56 * round);
  const belly = mesh(shapes.sphere(0.27, 22, 16), pale, 0.04, -0.07 * round, 0);
  belly.scale.set(1.05, 0.62 * round, 0.55 * round);
  const g = group(body, belly);
  if (look.patch !== undefined) {
    const ink = phys(look.patch, { roughness: 0.22, clearcoat: 1 });
    for (const [x, y, z, r] of [[0.06, 0.14, 0.06, 0.13], [-0.14, 0.12, -0.05, 0.1]] as const) {
      const spot = mesh(shapes.sphere(r, 14, 10), ink, x, y * round, z * round);
      spot.scale.set(1.2, 0.72, 1);
      g.add(spot);
    }
  }
  const length = 0.42 * (look.veil ?? 1);
  const tail = group(mesh(new THREE.ShapeGeometry(finShape(length, 0.26 * (look.veil ?? 1)), 10), film));
  tail.position.x = -0.3;
  const tail2 = group(mesh(new THREE.ShapeGeometry(finShape(length * 0.9, 0.2 * (look.veil ?? 1)), 10), film));
  tail2.position.x = -0.3;
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0.12, 0); dorsalShape.bezierCurveTo(0.06, 0.2, -0.08, 0.22, -0.2, 0.14); dorsalShape.lineTo(-0.16, 0);
  const dorsal = mesh(new THREE.ShapeGeometry(dorsalShape, 8), film, 0, 0.19 * round, 0);
  const fins = [-1, 1].map(side => {
    const leaf = mesh(new THREE.ShapeGeometry(finShape(0.2, 0.07), 8), film);
    const fin = group(leaf);
    fin.position.set(0.1, -0.06, side * 0.14 * round);
    fin.rotation.set(side * 1.1, side * 0.5, 0);
    return fin;
  });
  const ink = std(0x07080a, 0.1, 0.08);
  const eyes = [-1, 1].map(side => {
    const eye = group(mesh(shapes.sphere(0.052, 14, 10), real(phys(look.iris ?? 0xf4e3b0, { roughness: 0.1, clearcoat: 1 }), { skin: { kind: "iris" } })), mesh(shapes.sphere(0.036, 12, 8), ink, 0.004, 0, side * 0.024));
    eye.position.set(0.21, 0.05, side * 0.135 * round);
    return eye;
  });
  // Found by name by what dresses it as it grows (forms/goldfish.ts).
  tail.name = tail2.name = "fish-tail";
  dorsal.name = "fish-dorsal";
  for (const eye of eyes) eye.name = "fish-eye";
  g.add(tail, tail2, dorsal, ...fins, ...eyes);
  return {
    group: g,
    swim(f, seed, speed, open = 1) {
      const beat = f.t * (3 + speed * 9) + seed * 2;
      tail.rotation.y = Math.sin(beat) * (0.35 + speed * 0.4);
      tail2.rotation.y = Math.sin(beat - 0.7) * (0.45 + speed * 0.4) + 0.2;
      tail2.rotation.x = 0.35;
      tail.rotation.x = -0.2;
      dorsal.rotation.x = Math.sin(beat * 0.6) * 0.16;
      fins.forEach((fin, i) => { fin.rotation.z = Math.sin(f.t * 4 + i * 2 + seed) * 0.4; });
      body.rotation.y = Math.sin(beat + 1.4) * 0.08 * (0.4 + speed);
      for (const eye of eyes) eye.scale.y = Math.max(0.2, open);
    },
  };
}

/** A sea turtle about one unit long, head toward +X, back toward +Y. */
export function turtle(shellColour: THREE.ColorRepresentation, skinColour: THREE.ColorRepresentation): Fish {
  const shell = phys(shellColour, { roughness: 0.25, clearcoat: 0.9 });
  const plate = phys(new THREE.Color(shellColour).offsetHSL(0.02, 0.05, 0.12), { roughness: 0.25, clearcoat: 0.9 });
  const skin = furred(skinColour, true);
  const dome = mesh(shapes.sphere(0.3, 24, 14, 0, TAU, 0, Math.PI / 2), shell);
  dome.scale.set(1.15, 0.6, 0.95);
  const under = mesh(shapes.sphere(0.29, 20, 12), skin, 0, 0, 0);
  under.scale.set(1.1, 0.25, 0.9);
  const plates = group();
  const g = group(dome, under, plates);
  for (const [x, z] of [[0, 0], [0.16, 0.09], [0.16, -0.09], [0, 0.17], [0, -0.17], [-0.16, 0.09], [-0.16, -0.09]] as const) {
    const scute = mesh(shapes.cylinder(0.062, 0.075, 0.03, 6), plate, x, 0.17 - (x * x + z * z) * 1.5, z);
    scute.rotation.set(z * 1.6, 0, -x * 1.3);
    plates.add(scute);
  }
  bake(plates);
  const head = group(mesh(shapes.sphere(0.095, 16, 12), skin));
  head.children[0].scale.set(1.25, 0.9, 0.9);
  const ink = std(0x07080a, 0.1, 0.08);
  for (const side of [-1, 1]) head.add(mesh(shapes.sphere(0.02, 10, 8), ink, 0.06, 0.03, side * 0.065));
  head.position.set(0.42, 0.03, 0);
  const flippers = [[0.2, 1, 0.34], [0.2, -1, 0.34], [-0.24, 1, 0.18], [-0.24, -1, 0.18]].map(([x, side, long]) => {
    const blade = mesh(shapes.sphere(0.5, 14, 10), skin, -long * 0.2, 0, side * long * 0.5);
    blade.scale.set(long * 0.42, 0.05, long);
    blade.rotation.y = side * 0.5;
    const flipper = group(blade);
    flipper.position.set(x, 0.01, side * 0.2);
    flipper.userData.side = side; flipper.userData.front = long > 0.3 ? 1 : 0;
    return flipper;
  });
  g.add(head, ...flippers);
  return {
    group: g,
    swim(f, seed, speed, open = 1) {
      const beat = f.t * (1.2 + speed * 2.4) + seed;
      for (const flipper of flippers) {
        const { side, front } = flipper.userData as { side: number; front: number };
        const s_ = Math.sin(beat - (front ? 0 : 1.2));
        flipper.rotation.set(side * s_ * (front ? 0.55 : 0.2), side * (Math.cos(beat) * 0.25 - (front ? 0.1 : 0.4)), 0);
      }
      head.rotation.y = Math.sin(f.c * 0.9 + seed) * 0.3 * open;
      head.position.x = 0.42 - (1 - open) * 0.12;
    },
  };
}

/** A penguin about one unit tall, facing +Z. `moving` is how hard it is trying. */
export function penguin(): Walker {
  // (Its feathers are so small and lie so close that they are a fur.)
  const coat = furred(0x1d232e), bib = furred(0xfdfcf8), close = { way: [0, -1, -0.1] as const, long: 0.8 };
  const orange = std(0xf28a2e, 0, 0.5);
  const ink = std(0x07080a, 0.1, 0.08);
  const shine = std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 });
  const body = lying(mesh(shapes.capsule(0.27, 0.26, 10, 24), coat, 0, 0.42, 0), close);
  const front = lying(mesh(shapes.capsule(0.23, 0.24, 8, 22), bib, 0, 0.39, 0.075), close);
  const head = group(lying(mesh(shapes.sphere(0.22, 22, 16), coat), { from: [0, -0.04, 0.24], long: 0.8 }));
  for (const side of [-1, 1]) {
    const cheek = lying(mesh(shapes.sphere(0.125, 16, 12), bib, side * 0.085, -0.02, 0.115), { from: [-side * 0.085, -0.02, 0.13], long: 0.8 });
    head.add(cheek);
  }
  const beak = mesh(shapes.cone(0.048, 0.13, 10), orange, 0, -0.045, 0.265);
  beak.rotation.x = Math.PI / 2 + 0.15;
  beak.scale.set(1.2, 1, 0.8);
  head.add(beak);
  const eyes = [-1, 1].map(side => {
    const eye = group(mesh(shapes.sphere(0.037, 12, 10), ink), mesh(shapes.sphere(0.011, 6, 5), shine, side * 0.01, 0.014, 0.032));
    eye.position.set(side * 0.095, 0.03, 0.215);
    head.add(eye);
    return eye;
  });
  head.position.set(0, 0.82, 0.02);
  const flippers = [-1, 1].map(side => {
    const blade = lying(mesh(shapes.sphere(0.2, 14, 10), coat, side * 0.02, -0.17, 0), close);
    blade.scale.set(0.2, 1, 0.5);
    const flipper = group(blade);
    flipper.position.set(side * 0.27, 0.58, 0.01);
    return flipper;
  });
  const feet = [-1, 1].map(side => { const foot = mesh(shapes.sphere(0.085, 12, 8), orange, side * 0.12, 0.03, 0.1); foot.scale.set(1, 0.35, 1.5); return foot; });
  const tail = lying(mesh(shapes.cylinder(0.012, 0.06, 0.12, 8), coat, 0, 0.13, -0.27), { way: [0, 1, 0], long: 0.8 });
  tail.rotation.x = -2.0;
  const want = { x: 0, y: 0 };
  return {
    group: group(body, front, head, ...flippers, ...feet, tail),
    live(f, seed, open, moving) {
      gaze(f, head, seed, want);
      head.rotation.set(-want.y * 0.3 + (1 - open) * 0.45, want.x * 0.7, Math.sin(f.c * 0.9 + seed) * 0.12 * open);
      const lid = Math.max(0.1, open * (1 - blink(f, seed)));
      for (const eye of eyes) eye.scale.y = lid;
      flippers.forEach((flipper, i) => { flipper.rotation.z = (i ? 1 : -1) * (0.22 + moving * 0.5 + f.joy * (0.7 + Math.sin(f.t * 26) * 0.4) + Math.sin(f.t * 1.7 + i) * 0.05); });
      feet.forEach((foot, i) => { foot.position.y = 0.03 + Math.max(0, Math.sin(f.t * 11 + i * Math.PI)) * 0.05 * moving; });
    },
  };
}
