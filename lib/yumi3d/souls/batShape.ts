import * as THREE from "three";

import { Mouth } from "../companions";
import { collar, gold, growthCut, rim, setGem, type Bend, type V2 } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real, realNow } from "../realism";
import { shapes } from "../shapes";
import { carved, growsIn, growsOut } from "../skin/field";
import { animal } from "./creatures";
import { ball, eyeball, fox, frontOf, HAIR, leaf, lock, noseGeometry, stroke, tube, type FoxEyes, type V3 } from "./foxShape";
import { sheet, type Tint } from "./insectShape";
import { bareHead, smoothly, stood, surfaceOf } from "./seaShape";
import { crystal, druse, flaked, geode, growths, obsidian, turnedStone } from "./stoneShape";
import { crescentCut, painted } from "./woodShape";

/* =========================================================
   The bat, sculpted (Chi, 2026-12-15: 照這個水準做 · 石 黑曜岩與晶洞 ·
   蝙蝠 紫晶洞胸甲、晶翼).

   What it was: the fox's old ball in purple, hung up by two wires in a paper
   cone for wings.

   What a bat is: mostly ears, each a tall leaf folded across like a fan, a
   small spear standing in front of it; a round soft head, a short face, two
   teeth that look worse than they are; a mantle of long pale fur about its
   shoulders. And hands: its wing is its hand, four long fingers with a skin
   between them thin enough to see the light through, its thumb a hook. Shut,
   it wears them; open, they are the biggest thing about it.

   A hollow of amethyst is a cave of its own, so that is what it is dressed in.

   Head units, as `animal` has them. forms/bat.ts and the one that hangs from
   her ear (companions.ts) dress it.
   ========================================================= */

const SIDES = [-1, 1] as const, TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const turned = <T extends THREE.Object3D>(object: T, x: number, y = 0, z = 0): T => { object.rotation.set(x, y, z); return object; };
const put = <T extends THREE.Object3D>(object: T, x: number, y: number, z: number): T => { object.position.set(x, y, z); return object; };

export type BatCoat = { fur: number; face: number; mantle: number; dark: number };
export const BAT: BatCoat = { fur: 0x5d4370, face: 0x8c6c9c, mantle: 0xd8c2dc, dark: 0x34253f };
/** Grown: its coat as it is under a moon. */
export const GUARDIAN: BatCoat = { fur: 0x6a4f86, face: 0x9a7cb0, mantle: 0xe9dcf2, dark: 0x3a2a4c };
export const NIGHT = 0x191324, SLATE = 0x40305f, VIOLET = 0xa066ff;

/** Wide, round and amber; calmer as it grows, never narrow. */
export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.138, iris: 0xe89220, deep: 0x4a1e06, pupil: [0.66, 0.68], lid: -0.24, low: -0.24, slant: 0, lit: 0.42 },
  1: { size: 0.134, iris: 0xee9a22, deep: 0x52220a, pupil: [0.6, 0.64], lid: -0.2, low: -0.22, slant: 0.02, lit: 0.46 },
  2: { size: 0.128, iris: 0xf6a528, deep: 0x5a260a, pupil: [0.53, 0.6], lid: -0.14, low: -0.2, slant: 0.04, lit: 0.5, fine: 0.9 },
  3: { size: 0.128, iris: 0xffb02e, deep: 0x64300c, pupil: [0.5, 0.6], lid: -0.15, low: -0.18, slant: -0.03, lit: 0.58, fine: 0.8 },
  4: { size: 0.126, iris: 0xffc04a, deep: 0x703a10, pupil: [0.46, 0.6], lid: -0.13, low: -0.17, slant: -0.02, lit: 0.72, fine: 0.8 },
};

/** The skin of a wing, and the lining of an ear: the light comes through it, as through a hand. `thin` what colour then; `glow` what is in its veins. In gold, the hem of a wing that has turned to stone. */
export const leather = (o: { thin?: THREE.ColorRepresentation; glow?: THREE.ColorRepresentation; lit?: number } = {}) =>
  real(phys(0xffffff, { roughness: 0.46, sheen: 0.5, sheenColor: new THREE.Color(0xd8b0ff), clearcoat: 0.25, clearcoatRoughness: 0.3, vertexColors: true, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.9 }), { skin: { kind: "geode", tint: o.thin ?? 0xe873b4, glow: o.glow ?? 0x3a1250 } });

/** What a form of it is made of, once each, so that its parts are drawn together. */
export function dressOf(o: { coat?: BatCoat; lit?: number; glow?: boolean; mended?: number; sheen?: number } = {}) {
  const coat = o.coat ?? BAT;
  return {
    coat,
    fur: fox(coat.fur, 0.85), short: fox(coat.fur, 0.42), rim: fox(coat.fur, 0.42, HAIR.ear), face: fox(coat.face, 0.42), mantle: fox(coat.mantle, 1.3, HAIR.ruff), limb: fox(coat.dark, 0.5, HAIR.paw),
    leather: leather({ glow: o.glow ? 0x7a30d0 : undefined }),
    lid: real(std(new THREE.Color(coat.fur).lerp(new THREE.Color(coat.face), 0.4), 0, 0.82), { skin: { kind: "down", scale: 0.0052, depth: 0.3, flow: [0, 1, 0] } }),
    claw: phys(0x2a1d33, { roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    line: std(0x2c1826, 0, 0.6),
    tooth: phys(0xfff8ec, { roughness: 0.16, clearcoat: 0.8 }),
    stone: obsidian({ gold: 0xe8b864, glow: VIOLET, sheen: o.sheen ?? 0.66, mended: o.mended ?? 0.34, lit: o.lit ?? 0.95 }),
    crystal: crystal(0xd9a8ff, 0x5a1cb4, { lit: 1.05 }),
    gold: gold(0xe0aa52),
  };
}
export type Dress = ReturnType<typeof dressOf>;

// ---------------------------------------------------------------------- head

export type BatHead = Head & {
  front: (x: number, y: number) => number;
  on: ReturnType<typeof surfaceOf>;
  /** Each ear, its root at the origin, up +Y, and how tall: for what is worn on it. */
  ears: ReadonlyArray<{ ear: THREE.Group; tall: number }>;
};

/** An ear, its root at the origin, up +Y, open to +Z: a tall leaf, furred behind, lined with bare skin folded across like a fan; before it the small spear every bat listens with. */
function batEar(d: Dress, h: number, side: number, fine: boolean) {
  const wide: ReadonlyArray<readonly [number, number]> = [[0, 0.1], [0.1, 0.196], [0.3, 0.238], [0.5, 0.22], [0.72, 0.164], [0.88, 0.092], [1, 0.012]];
  const widthAt = (t: number) => { let i = 0; while (i < wide.length - 2 && t > wide[i + 1][0]) i += 1; const [a, x] = wide[i], [b, y] = wide[i + 1]; return lerp(x, y, smoothly(0, 1, (t - a) / (b - a)) * 0.5 + ((t - a) / (b - a)) * 0.5); };
  const shell = leaf(d.rim, [[0, -0.12], [0.15, -0.09], [0.21, 0.03], [0.246, h * 0.3], [0.228, h * 0.5], [0.17, h * 0.73], [0.094, h * 0.9], [0.03, h * 0.99], [0, h * 1.01]], 0.36);
  const cup = carved(leaf(d.face, [[0, h * 0.08], [0.085, h * 0.1], [0.158, h * 0.2], [0.196, h * 0.34], [0.182, h * 0.52], [0.124, h * 0.74], [0.056, h * 0.9], [0, h * 0.96]], 0.52));
  put(cup, 0, 0.01, 0.088);
  const pink = new THREE.Color(0xb25a7e), deep = new THREE.Color(0x561f42), edge = new THREE.Color(0xdc86a6), rows = fine ? 24 : 15;
  const lining = mesh(sheet({
    rows, cols: 6, picture: 3, seed: side + 3, out: [0, 0, 1],
    colour: (t, v, c) => { c.copy(deep).lerp(pink, smoothly(0.0, 0.42, t)).lerp(edge, v * v * 0.6).lerp(deep, (0.5 + 0.5 * Math.cos(t * TAU * 7)) * 0.42 * (1 - t * 0.6) * (1 - v * v * 0.5)); },
    at: (t, v) => { const w = widthAt(t) * 0.82; return [v * w, h * (0.02 + t * 0.94), 0.01 + (Math.abs(v) ** 2.2) * w * 0.36 + smoothly(0.5, 0.95, t) * 0.034 - Math.cos(t * TAU * 7) * 0.005 * (1 - Math.abs(v) ** 3) * (1 - t)]; },
  }), d.leather);
  lining.name = "lining";
  const spear = growsIn(lock(d.face, [side * -0.012, -0.02, 0.09], [side * -0.03, h * 0.3, 0.125], 0.042, [side * 0.012, 0, 0.014], 0.22));
  const down = [growsIn(lock(d.face, [-side * 0.11, -0.04, 0.06], [-side * 0.088, h * 0.22, 0.1], 0.05, [0, 0, 0.02], 0.3))];
  return group(shell, cup, lining, spear, ...down);
}

/** Its head, as `formLife` takes one. `ears` how tall they stand. */
export function batHead(stage: 0 | 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; calm?: number; ears?: number; ruff?: number; /** It hangs: its mouth is drawn to be read from below, or the smile of it would be a sad one. */ hung?: boolean }): BatHead {
  const eyes = EYES[stage], s = eyes.size, k = [0, 0.3, 0.6, 0.9, 1][stage], tall = o.ears ?? 0.74, { coat } = d;
  const look = bareHead(animal({ fur: coat.fur, pale: coat.mantle, ears: "none", muzzle: 0, eye: s, wide: 1, calm: o.calm })), { head } = look;
  const tipZ = lerp(0.47, 0.5, k), tipY = -0.075;
  const skull = [
    ball(d.fur, [0, 0.07, -0.05], [lerp(0.465, 0.45, k), lerp(0.42, 0.4, k), 0.42]),
    ...SIDES.map(side => ball(d.fur, [side * 0.235, -0.07, 0.05], [0.235, 0.205, 0.24])),
    ball(d.fur, [0, -0.17, 0.1], [0.22, 0.15, 0.22]),
    // Where its ears stand, so that nothing shows between.
    ...SIDES.map(side => ball(d.short, [side * 0.3, 0.235, -0.05], [0.15, 0.13, 0.13])),
  ];
  // A short face, paler round its mouth and up between its eyes: a heart, its point at its nose.
  const face = [
    tube(d.face, [[0, 0.13, 0.22], [0, 0.07, 0.345], [0, tipY + 0.045, tipZ - 0.06]], [0.13, 0.098, 0.07], 10),
    ...SIDES.map(side => turned(ball(d.face, [side * 0.2, 0.05, 0.235], [0.155, 0.15, 0.13]), 0, side * 0.3)),
    ...SIDES.map(side => ball(d.face, [side * 0.072, tipY - 0.032, tipZ - 0.085], [0.1, 0.076, 0.1])),
    ball(d.face, [0, tipY - 0.092, tipZ - 0.14], [0.094, 0.055, 0.094]),
  ];
  head.add(...skull, ...face);
  const front = frontOf([...skull, ...face]), on = surfaceOf([...skull, ...face]);

  const ex = lerp(0.212, 0.204, k), ey = lerp(0.05, 0.06, k), ez = front(ex, ey) - s * 0.8, liner = fox(0x1c1120, 0.14);
  look.eyes.forEach((eye, i) => {
    const side = i ? 1 : -1, tilt = side * eyes.slant;
    for (const child of [...eye.children]) { eye.remove(child); child.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose(); }); }
    eye.position.set(side * ex, ey, ez);
    eye.rotation.y = side * 0.3;
    eye.add(eyeball(eyes, side, coat.fur, d.lid));
    head.add(
      turned(carved(ball(liner, [side * ex, ey - s * 0.02, ez + s * 0.64], [s * 0.89, s * (0.63 - eyes.lid * 0.55), s * 0.98])), 0, side * 0.3, tilt),
      turned(ball(d.short, [side * (ex + 0.004), ey + s * 1.12, front(ex, ey + s * 1.12) - s * 0.5], [s * 1.1, s * 0.28, s * lerp(0.4, 0.54, k)]), 0.2, side * 0.3, tilt),
    );
  });

  // Its nose: broad, rosy, a small leaf standing on it that it calls through.
  const leather1 = real(phys(0x9a4c68, { roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 }), { skin: { kind: "nose", scale: 0.0055, depth: 0 } });
  const nose = put(turned(mesh(noseGeometry(0.062), leather1), -0.1), 0, tipY + 0.022, tipZ - 0.012);
  const blade = mesh(new THREE.LatheGeometry([[0, -0.02], [0.036, 0.0], [0.046, 0.03], [0.034, 0.064], [0.012, 0.092], [0, 0.1]].map(([r, y]) => new THREE.Vector2(r, y)), 10).deleteAttribute("uv"), leather1);
  blade.scale.z = 0.36;
  put(turned(blade, -0.42), 0, tipY + 0.05, tipZ - 0.022);
  head.add(nose, blade);
  const at = (x: number, y: number, out = 0.009): V3 => [x, y, front(x, y) + out];
  head.add(stroke(d.line, [[0, tipY - 0.014, tipZ - 0.02], at(0, tipY - 0.044), at(0, tipY - 0.07)], 0.0075, 5));
  for (const side of SIDES) {
    head.add(stroke(d.line, o.hung ? [at(0, tipY - 0.064), at(side * 0.045, tipY - 0.07), at(side * 0.092, tipY - 0.092), at(side * 0.125, tipY - 0.135)] : [at(0, tipY - 0.066), at(side * 0.045, tipY - 0.086), at(side * 0.096, tipY - 0.078), at(side * 0.14, tipY - 0.04)], 0.009, 9));
    const fang = shapes.cone(0.0185, 0.062, 7);
    fang.deleteAttribute("uv");
    head.add(growsOut(put(turned(mesh(fang, d.tooth), Math.PI - 0.1), side * 0.06, tipY - (o.hung ? 0.1 : 0.106), front(side * 0.06, tipY - 0.092) + 0.004)));
  }
  // A cowlick between its ears, and its cheeks' fur.
  if (stage < 3) for (const i of [-1, 0, 1]) head.add(lock(d.fur, [i * 0.07, 0.42, 0.1], [i * 0.11 + 0.015, 0.55 - Math.abs(i) * 0.05, 0.17], 0.07, [0, 0.02, 0.02], 0.16));
  const f = o.ruff ?? 0.6, long = fox(coat.fur, 1.1, HAIR.ruff);
  for (const side of SIDES) for (let i = 0; i < 4; i += 1) {
    const t = i / 3, a = -0.1 - t * 1.15, c = Math.cos(a), q = Math.sin(a), l = (0.2 + 0.1 * f) * [0.8, 1, 1, 0.8][i], from: V3 = [side * (0.16 + c * 0.21), -0.06 + q * 0.17, lerp(-0.02, 0.1, t)];
    head.add(lock(i > 1 ? d.mantle : long, from, [from[0] + side * c * l, from[1] + q * l - 0.04, from[2] + lerp(-0.1, 0.02, t)], 0.092 - t * 0.012, [side * 0.014, 0.03, 0.02], 0.12));
  }
  const ears = SIDES.map(side => {
    const ear = batEar(d, tall, side, stage < 2), root = group(turned(ear, -0.06, side * 0.2, -side * 0.3));
    put(root, side * lerp(0.262, 0.25, k), 0.29, -0.03);
    look.ears.push(root);
    head.add(root);
    return { ear, tall };
  });
  const whole = group(look.group);
  whole.scale.setScalar(o.scale);
  whole.position.set(...o.at);
  return { look, mouth: new Mouth(head, [0, tipY - 0.078, front(0, tipY - 0.078) + 0.012], 0.06, 10), face: whole, front, on, ears };
}

/** The point of an ear, grown to amethyst: a band of gold round it, a crystal standing out of that. */
export function earTips(head: BatHead, d: Dress, o: { r?: number; h?: number; rings?: number } = {}) {
  head.ears.forEach(({ ear, tall }, i) => {
    const r = o.r ?? 0.07, band = collar(r * 1.15, r * 0.62, d.gold, 8), point = mesh(growthCut(r, o.h ?? 0.3, i + 3, 6), d.crystal);
    band.scale.z = point.scale.z = 0.74;
    ear.add(put(band, 0, tall * 0.9, 0), put(point, 0, tall * 0.88, 0));
    // Rings in its outer edge.
    for (let n = 0; n < (o.rings ?? 0); n += 1) {
      const ring = shapes.torus(0.05, 0.0125, 5, 14), side = i ? 1 : -1;
      ring.deleteAttribute("uv");
      ear.add(put(turned(mesh(ring, d.gold), 0, Math.PI / 2 - side * 0.5), side * (0.226 - n * 0.012), tall * (0.36 + n * 0.13), 0.02));
    }
  });
}

// ---------------------------------------------------------------------- wings

type Flat = readonly [number, number];
const bowed = (a: Flat, b: Flat, c: Flat, t: number): Flat => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; };

/**
 * A wing that shuts. Open it is laid out flat, out along x and up y, in its
 * own width and height; shut it is wrapped round its owner: how far round, in
 * radians from its side, and how far down. Each finger is drawn in both, the
 * skin between them follows, and a pose is somewhere between the two.
 */
const OPEN = { shoulder: [0, 0], elbow: [0.17, 0.07], wrist: [0.34, 0.36], body: [[0, -0.45], [0.02, -0.86]], fingers: [[[0.42, -0.2], [0.4, -0.98]], [[0.68, 0.08], [0.74, -0.74]], [[0.76, 0.5], [1.02, -0.1]]] } as const satisfies Record<string, unknown>;
const SHUT = { shoulder: [-0.5, 0], elbow: [0.2, 0.1], wrist: [0.98, 0.05], body: [[-0.5, -0.5], [-0.4, -0.98]], fingers: [[[0.62, -0.45], [0.5, -1.02]], [[1.22, -0.42], [1.2, -1.04]], [[2.12, -0.3], [1.95, -1.0]]] } as const satisfies Record<string, unknown>;

export class BatWing {
  readonly mesh: THREE.Mesh;
  /** At its wrist, where its thumb is: what is put here goes with it. */
  readonly thumb = group();
  private readonly position: THREE.BufferAttribute;
  private readonly ends = { skin: 0 };
  private readonly rows: number;
  private readonly cols: number;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly n = new THREE.Vector3();
  private readonly across = new THREE.Vector3();

  constructor(private readonly o: { side: number; width: number; height: number; wrap: number; colours?: readonly [skin: number, thin: number, bone: number]; bone?: number; rows?: number; cols?: number; /** How tightly it is drawn in at its feet. */ close?: number }, material: THREE.Material) {
    const rows = this.rows = o.rows ?? 8, cols = this.cols = o.cols ?? 6, [skin, thin, bone] = (o.colours ?? [0x6c4188, 0xa468b4, 0x352442]).map(c => new THREE.Color(c));
    const rest: number[] = [], colours: number[] = [], index: number[] = [], c = new THREE.Color();
    for (let cell = 0; cell < 3; cell += 1) {
      const from = cell * (rows + 1) * (cols + 1);
      for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) {
        const t = i / rows, v = (j / cols) * 2 - 1;
        rest.push(t, v, 300 + ((cell * 0.618 + 0.21) % 1) * 0.96);
        c.copy(skin).lerp(thin, (1 - v * v) * (0.25 + t * 0.6)); colours.push(c.r, c.g, c.b);
        if (i < rows && j < cols) { const p = from + i * (cols + 1) + j, q = p + cols + 1; index.push(p, p + 1, q, p + 1, q + 1, q); }
      }
    }
    this.ends.skin = rest.length / 3;
    // Its bones: the arm, the fingers and the hook of its thumb, four corners round.
    for (let one = 0; one < 5; one += 1) {
      const from = rest.length / 3;
      for (let i = 0; i <= rows; i += 1) for (let k = 0; k < 4; k += 1) {
        rest.push(i / rows, 1, 300.5); c.copy(bone).multiplyScalar(1 + (k === 1 ? 0.5 : 0)); colours.push(c.r, c.g, c.b);
        if (i < rows) { const p = from + i * 4 + k, q = from + i * 4 + ((k + 1) % 4); index.push(p, q, p + 4, q, q + 4, p + 4); }
      }
    }
    const g = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(rest.length), 3);
    this.position.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", this.position);
    g.setAttribute("realRest", new THREE.Float32BufferAttribute(rest, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.add(this.thumb);
    this.pose(0, 0);
  }

  /** From the flat of it, open and shut, to where it is. `sunk`: skin between two fingers. */
  private place([x, y]: Flat, [round, down]: Flat, open: number, flap: number, sunk: number, lift: number, out: THREE.Vector3) {
    const { side, width, height, wrap } = this.o, s = x * width, a = 0.12 + flap * (0.35 + x * 0.65);
    const ox = Math.cos(a) * s - Math.sin(a) * lift, oz = Math.sin(a) * s - Math.sin(x * 3) * 0.06 * width + Math.cos(a) * lift - sunk * 0.07 * width, v = Math.min(1.05, Math.max(0, -down));
    const full = wrap * (side > 0 ? 1.09 : 1) * (1.02 + 0.1 * Math.sin(Math.min(1, v * 1.5) * Math.PI) - v * v * (this.o.close ?? 0.5)) * (1 - sunk * 0.06) + lift;
    return out.set(side * lerp(Math.cos(round) * full, ox, open), lerp(down * height, y * height, open), lerp(Math.sin(round) * full, oz, open));
  }

  pose(open: number, flap: number) {
    const { rows, cols, position, a, b, n, across } = this, w = this.o.width, r = (this.o.bone ?? 0.026) * w;
    const bone = (k: number, t: number): readonly [Flat, Flat] => {
      if (k === 0) return [bowed(OPEN.shoulder, OPEN.body[0], OPEN.body[1], t), bowed(SHUT.shoulder, SHUT.body[0], SHUT.body[1], t)];
      const f = OPEN.fingers[k - 1], g = SHUT.fingers[k - 1];
      return [bowed(OPEN.wrist, f[0], f[1], t), bowed(SHUT.wrist, g[0], g[1], t)];
    };
    const arm = (t: number): readonly [Flat, Flat] => [bowed(OPEN.shoulder, OPEN.elbow, OPEN.wrist, t), bowed(SHUT.shoulder, SHUT.elbow, SHUT.wrist, t)];
    const mixed = (p: Flat, q: Flat, u: number): Flat => [lerp(p[0], q[0], u), lerp(p[1], q[1], u)];
    let at = 0;
    for (let cell = 0; cell < 3; cell += 1) for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) {
      const u = j / cols, dip = Math.sin(u * Math.PI), t = (i / rows) * (1 - dip * lerp(0.05, 0.2, open)), [oa, sa] = bone(cell, t), [ob, sb] = bone(cell + 1, t);
      let flat = mixed(oa, ob, u), shut = mixed(sa, sb, u);
      // The first of them hangs from its whole arm.
      if (!cell) { const keep = (1 - t) ** 2, [p, q] = arm(u), e = mixed(OPEN.shoulder, OPEN.wrist, u), f = mixed(SHUT.shoulder, SHUT.wrist, u); flat = [flat[0] + (p[0] - e[0]) * keep, flat[1] + (p[1] - e[1]) * keep]; shut = [shut[0] + (q[0] - f[0]) * keep, shut[1] + (q[1] - f[1]) * keep]; }
      this.place(flat, shut, open, flap, dip * Math.sqrt(t), 0, a);
      position.setXYZ(at, a.x, a.y, a.z); at += 1;
    }
    const line = (one: number, t: number): readonly [Flat, Flat] => {
      if (one === 0) return arm(t);
      if (one < 4) return bone(one, t);
      return [[OPEN.wrist[0] + Math.sin(t * 2.2) * 0.07, OPEN.wrist[1] + t * 0.2 - t * t * 0.04], [SHUT.wrist[0] + t * 0.16, SHUT.wrist[1] + t * 0.15 - t * t * 0.05]];
    };
    for (let one = 0; one < 5; one += 1) for (let i = 0; i <= rows; i += 1) {
      const t = i / rows, p = line(one, t), q = line(one, Math.min(1, t + 0.02)), e = t > 0.97 ? line(one, t - 0.02) : null;
      this.place(p[0], p[1], open, flap, 0, 0, a); this.place(p[0], p[1], open, flap, 0, 0.01 * w, n); n.sub(a).normalize();
      if (e) { this.place(e[0], e[1], open, flap, 0, 0, b); across.copy(a).sub(b); } else { this.place(q[0], q[1], open, flap, 0, 0, b); across.copy(b).sub(a); }
      across.cross(n).normalize();
      // Thick at the shoulder; a knuckle half way down each finger; drawn out to a point.
      const thick = r * (one === 0 ? 1.5 - t * 0.3 : one === 4 ? 1.1 * (1 - t * 0.9) : (1.06 - t * 0.78) * (1 + 0.4 * Math.exp(-(((t - 0.5) / 0.07) ** 2))));
      for (let k = 0; k < 4; k += 1) {
        const c = Math.cos((k * Math.PI) / 2) * thick, s = Math.sin((k * Math.PI) / 2) * thick;
        position.setXYZ(at, a.x + across.x * c + n.x * s, a.y + across.y * c + n.y * s, a.z + across.z * c + n.z * s); at += 1;
      }
    }
    this.place(OPEN.wrist, SHUT.wrist, open, flap, 0, r * 0.6, a);
    this.thumb.position.copy(a);
    position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** The two of them, hung at its shoulders. */
export const wingPair = (d: Dress, o: Omit<ConstructorParameters<typeof BatWing>[0], "side">) => SIDES.map(side => new BatWing({ ...o, side }, d.leather));

/** A wing laid out for good, its shoulder at the origin, out along `side` x: the bones it has (in its own span), the skin between them. */
export type Spread = {
  span: number;
  side: number;
  /** Its skin: a bat's own, or agate cut thin (`stone`), whose points run the other way, from hem to arm. */
  stone?: boolean;
  skin: THREE.Material;
  colour: Tint;
  seed?: number;
  rows?: number;
  cols?: number;
  /** How far it is hollowed toward the reader at its tip. */
  cup?: number;
  fingers?: ReadonlyArray<readonly [bow: Flat, tip: Flat]>;
  wrist?: Flat;
  elbow?: Flat;
  body?: readonly [Flat, Flat];
  bone: THREE.Material;
  boneColour?: THREE.ColorRepresentation;
  thick?: number;
  /** Into how many lengths a finger is cut, 11 where it is seen close. */
  joints?: number;
};
export function spreadWing(o: Spread) {
  const { span, side } = o, wrist = o.wrist ?? [0.32, 0.34], elbow = o.elbow ?? [0.15, 0.02], body = o.body ?? [[0.0, -0.3], [0.03, -0.56]];
  const fingers = o.fingers ?? [[[0.37, -0.1], [0.34, -0.66]], [[0.58, 0.08], [0.64, -0.5]], [[0.76, 0.28], [0.9, -0.16]], [[0.66, 0.56], [1.02, 0.28]]], cup = o.cup ?? 0.16, rows = o.rows ?? 9, cols = o.cols ?? 6;
  const solid = ([x, y]: Flat, z = 0): V3 => [side * x * span, y * span, (cup * x * x - Math.sin(Math.min(1, x / 0.34) * Math.PI) * 0.03 + z) * span];
  const bone = (k: number, t: number): Flat => (k === 0 ? bowed([0, 0], body[0], body[1], t) : bowed(wrist, fingers[k - 1][0], fingers[k - 1][1], t)), arm = (t: number) => bowed([0, 0], elbow, wrist, t);
  const cells = fingers.map((_, cell) => mesh(sheet({
    rows, cols, picture: o.stone ? 2 : 3, seed: (o.seed ?? 0) + cell, out: [0, 0, 1],
    // (Agate's points run from its hem in; a skin's from the arm out.)
    colour: (t, v, c) => o.colour(o.stone ? 1 - t : t, v, c),
    at: (t0, v) => {
      const hem = o.stone ? 1 - t0 : t0, u = (v + 1) / 2, dip = Math.sin(u * Math.PI), t = hem * (1 - dip * 0.17), p = bone(cell, t), q = bone(cell + 1, t);
      let x = lerp(p[0], q[0], u), y = lerp(p[1], q[1], u);
      if (!cell) { const keep = (1 - t) ** 2, a = arm(u); x += (a[0] - wrist[0] * u) * keep; y += (a[1] - wrist[1] * u) * keep; }
      return solid([x, y], -dip * Math.sqrt(t) * 0.045);
    },
  }), o.skin));
  const rod = (points: readonly V3[], radius: (t: number) => number, segments: number) => {
    const g = taperedTube(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), radius, segments, 5);
    g.deleteAttribute("uv"); delete g.userData.sweep;
    return mesh(painted(g, o.boneColour ?? NIGHT), o.bone);
  };
  const r = (o.thick ?? 0.019) * span, along = (f: (t: number) => Flat, n = 8, z = 0.006) => Array.from({ length: n + 1 }, (_, i) => solid(f(i / n), z));
  const bones = [
    rod(along(arm), t => r * (1.5 - t * 0.3), 8),
    ...fingers.map((_, k) => rod(along(t => bone(k + 1, t)), t => r * (1.08 - t * 0.84) * (1 + 0.42 * Math.exp(-(((t - 0.48) / 0.07) ** 2))), o.joints ?? 11)),
  ];
  return { skin: group(...cells), bones: group(...bones), /** A place on its arm, or on its `k`th finger. */ at: (k: number, t: number, z = 0) => solid(k ? bone(k, t) : arm(t), z), wrist: solid(wrist) };
}

// --------------------------------------------------------------------- armour

/** A plate of obsidian in a rim of gold. */
export const plate = (d: Dress, outline: readonly V2[], thick: number, o: { bend?: Bend; seed?: number; edge?: number; middle?: V2; colour?: THREE.ColorRepresentation } = {}) =>
  group(flaked(outline, thick, o.colour ?? NIGHT, d.stone, { bend: o.bend, seed: o.seed, middle: o.middle, back: false }), mesh(rim(outline, o.edge ?? thick * 0.32, thick * 0.42, o.bend, true), d.gold));

export const round = (r: number, n: number): V2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.sin(a) * r, Math.cos(a) * r] as const; });

/** A hollow of amethyst, cut open and set in gold, crystals standing in its heart: `r` across, looking along +Z. */
export function cave(d: Dress, r: number, o: { outline?: readonly V2[]; bend?: Bend; n?: number; seed?: number; tall?: number; middle?: V2; wide?: number; stretch?: number; hollow?: number; edge?: number } = {}) {
  const line = o.outline ?? round(r, 18).map(([x, y], i) => [x * (1 + 0.05 * Math.sin(i * 2.4 + (o.seed ?? 0))), y * (1 + 0.05 * Math.cos(i * 1.7))] as const), [mx, my] = o.middle ?? [0, 0], edge = o.edge ?? r * 0.055;
  const heart = put(druse(r * (o.wide ?? 0.46), r * (o.tall ?? 0.42), o.n ?? 11, d.crystal, { seed: o.seed, sides: 5, stretch: o.stretch }), mx, my, -(o.bend?.y ? (my * my) / (2 * o.bend.y) : 0) - r * 0.02);
  return group(geode(line, r * 0.2, { from: 0x3a1a68, to: 0xb070f0, back: false, bend: o.bend, seed: o.seed, hollow: o.hollow ?? 1.1, middle: o.middle }, d.stone), mesh(rim(line, edge, edge * 2.4, o.bend, true), d.gold), heart);
}

/** A slice of agate in violet and milk, its rings those a call makes: `r` across. */
export const ringing = (d: Dress, r: number, seed = 1, thick = 0.12) => geode(round(r, 24), r * thick, { from: 0x5c2cb4, to: 0xc48cff, seed, hollow: 0.25, back: true }, d.stone);

/** A new moon of obsidian edged in gold, its horns up. */
export function newMoon(d: Dress, r: number, o: { open?: number; wide?: number; gem?: number; steps?: number } = {}) {
  const wide = o.wide ?? 0.4, open = o.open ?? 1.9, steps = o.steps ?? 16;
  return group(
    mesh(painted(crescentCut(r, r * wide, r * 0.13, open, steps), SLATE), d.stone),
    mesh(crescentCut(r * 1.045, r * 0.1, r * 0.075, open - 0.04, steps), d.gold),
    ...(o.gem ? [put(setGem(r * o.gem, d.crystal, d.gold, { sides: 8, claws: 4 }), 0, r * (o.gem - 1 + wide * 1.02), r * 0.04)] : []),
  );
}

/** A foot for hanging by: four toes hooked round what it holds, which runs along x through the origin, `r` round. */
export function hangingFoot(d: Dress, r: number, size: number, leg: V3) {
  const toe = (x: number, back = false) => {
    const way = back ? -1 : 1, points: V3[] = [[leg[0] * 0.5 + x * 0.4, leg[1] * 0.55, leg[2] * 0.5], [x, r * 1.9 + size * 0.3, way * r * 0.9], [x, r * 0.6, way * (r + size * 0.42)], [x, -r * 0.7, way * (r * 0.85 + size * 0.3)], [x, -r * 1.25, way * r * 0.15]];
    const g = taperedTube(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), t => size * (0.36 - t * 0.28), 9, 5);
    g.deleteAttribute("uv"); delete g.userData.sweep;
    return mesh(g, d.claw);
  };
  return group(...[-1, 0, 1].map(i => toe(i * size * 0.8)), toe(0, true));
}

/** A foot to stand on and to take hold with, its sole at the origin: three long toes and one behind, a hook of gold on each. */
export function talon(d: Dress, size: number) {
  const toe = (a: number, long: number) => {
    const x = Math.sin(a), z = Math.cos(a), p = (far: number, y: number): V3 => [x * far * size, y * size, z * far * size];
    const hook = taperedTube(new THREE.CatmullRomCurve3([p(long * 0.9, 0.2), p(long * 1.16, 0.23), p(long * 1.34, 0.06), p(long * 1.36, -0.12)].map(q => new THREE.Vector3(...q)), false, "centripetal"), t => size * 0.12 * (1 - t * 0.9), 5, 5);
    hook.deleteAttribute("uv"); delete hook.userData.sweep;
    return [tube(d.limb, [p(0, 0.34), p(long * 0.5, 0.36), p(long * 0.8, 0.18), p(long, 0.18)], [size * 0.3, size * 0.2, size * 0.19, size * 0.13], 8, 7), growsOut(mesh(hook, d.gold))];
  };
  return group(ball(d.limb, [0, size * 0.32, 0], [size * 0.36, size * 0.32, size * 0.4]), ...toe(-0.6, 1), ...toe(0, 1.22), ...toe(0.6, 1), ...toe(Math.PI, 0.6));
}

/** The baby out on a visit, the right way up for once (souls/together.ts), its wings open. A visitor is given no skin of its own (skin/): nothing is cut out of it, so what lies in a hollow of it is brought up to where that would be. */
export function visitingBat() {
  const d = dressOf(), head = batHead(0, d, { scale: 0.5, at: [0, 0.3, 0.06] }), { look } = head, s = EYES[0].size, cuts: THREE.Mesh[] = [];
  head.face.traverse(part => { if (part.userData.carve) cuts.push(part as THREE.Mesh); else if (part.name === "lining") part.position.z += 0.076; });
  for (const cut of cuts) { cut.removeFromParent(); cut.geometry.dispose(); }
  for (const eye of look.eyes) eye.position.z += s * 0.42;
  const trunk = [
    tube(d.fur, [[0, -0.27, 0], [0, -0.1, 0], [0, 0.08, 0], [0, 0.2, 0.02]], [0.09, 0.155, 0.16, 0.12], 10, 10), ball(d.face, [0, -0.04, 0.06], [0.11, 0.16, 0.12]),
    ...[-2, -1, 0, 1, 2].map(i => lock(d.mantle, [i * 0.045, 0.2, 0.08], [i * 0.08, 0.05, 0.19 - Math.abs(i) * 0.02], 0.06, [0, 0.02, 0.03])),
  ];
  const wings = wingPair(d, { width: 0.8, height: 0.54, wrap: 0.2 });
  for (const wing of wings) { wing.mesh.position.set(0, 0.12, 0); wing.pose(1, 0); }
  return { object: realNow(group(...trunk, head.face, ...wings.map(wing => wing.mesh)), 0.6), look, wings };
}

export { growths, stood, turnedStone };
