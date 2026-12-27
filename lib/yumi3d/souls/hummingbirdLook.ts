import * as THREE from "three";

import { gold, stone } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { calmFor } from "../forms/eyes";
import { group, phys, std } from "../outfitKit";
import { shapes } from "../shapes";
import { coatMaterial } from "../skin/field";
import { BIRD, beakMouth, birdHeadShape, featherMaterial, hackles, plumage, type BirdHead, type Stops } from "./birdShape";
import { ball, type FoxEyes, type V3 } from "./foxShape";
import { bead, type Tint } from "./insectShape";
import { GOLD, jade, jadeLump, petal, through, vine } from "./leafShape";
import { ice } from "./seaShape";

/* =========================================================
   What makes the hummingbird the hummingbird, at every age (Chi, 2026-12-15:
   草 翡翠葉脈 · 蜂鳥 花瓣甲、細長刺劍).

   What it was: green balls, a cone for a bill, flat blades for wings.

   What a hummingbird is: the smallest bird there is, and the brightest; a
   bill as long as the rest of its head, fine as a needle; a back of emerald
   and a throat of ruby that have no dye in them, only plates that throw one
   colour back and another as it turns (`shine`, souls/birdShape.ts); and it
   belongs to flowers, so what it puts on is petals, silk over jade with a
   thin edge of gold (souls/leafShape.ts).

   Worn by the one at its flower (companions.ts) and by its four forms
   (forms/hummingbird.ts).
   ========================================================= */

const SIDES = [-1, 1] as const;

export const COAT = { main: 0x0c8a52, mask: 0x075a50, throat: 0xe01450 };
export const CREAM = 0xeef4e2, DUSK = 0x4c2a8c;

/** Its flight feathers: dusk green at the root, emerald, the blue of shallow water at the tip. */
export const FLIGHT: Stops = [[0, 0x06281f], [0.35, 0x0a6a4a], [0.72, 0x1aa890], [1, 0x7ae6e0]];
export const COVERT: Stops = [[0, 0x053a24], [0.55, 0x0f8a50], [1, 0x52cf78]];
/** Its tail, and its throat. */
export const TAIL: Stops = [[0, 0x2a0a34], [0.45, 0x7a1258], [0.82, 0xdc2a6c], [1, 0xff9cc0]];
export const RUBY: Stops = [[0, 0x4a0420], [0.5, 0xc41046], [1, 0xff5a86]];
/** Its long streamers, emerald out to the racket at their end. */
export const STREAMER: Stops = [[0, 0x06402c], [0.6, 0x0f9a6a], [1, 0x3ad0c8]];

/** Petals: fuchsia, root to tip; the paler ones within them; coral, of the flower it has always had. */
export const FUCHSIA: Tint = through(0xffd9a0, 0xf05a8c, 0xc81468, 0x8a0c5c);
export const ROSE: Tint = through(0xfff0d0, 0xffb0c4, 0xf4668e);
export const VIOLET: Tint = through(0xffe2f0, 0xa46ae0, 0x5a2cb0);
export const CORAL: Tint = through(0xffe08a, 0xff8a4a, 0xf0442c, 0xd82044);

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.142, iris: 0x8a4a1c, deep: 0x1c0a04, pupil: [0.70, 0.70], wild: BIRD, lid: -0.3, low: -0.12, slant: -0.08, lit: 0.36 },
  1: { size: 0.134, iris: 0xb86a1e, deep: 0x341404, pupil: [0.65, 0.65], wild: BIRD, lid: -0.2, low: -0.12, slant: -0.04, lit: 0.42 },
  2: { size: 0.124, iris: 0xe09a24, deep: 0x4c2204, pupil: [0.60, 0.62], wild: BIRD, lid: -0.22, low: -0.12, slant: -0.1, lit: 0.46 },
  3: { size: 0.118, iris: 0xf0ac28, deep: 0x5c2c04, pupil: [0.55, 0.58], wild: BIRD, lid: -0.14, low: -0.1, slant: -0.05, lit: 0.5 },
  4: { size: 0.116, iris: 0xffbf2a, deep: 0x6c3604, pupil: [0.51, 0.56], wild: BIRD, lid: -0.1, low: -0.1, slant: -0.02, lit: 0.62 },
};

/** What a form of it is made of, once each, so that its parts are drawn together. */
export function dressOf(o: { lit?: number; scale?: number } = {}) {
  const lit = o.lit ?? 0.5;
  return {
    coat: (colour: THREE.ColorRepresentation) => plumage(colour, { edge: 0x3fe0b0, glow: 0x0a7a5a, lit: lit * 0.8, scale: o.scale, shine: 0.9 }),
    quills: featherMaterial({ glow: 0x58f0d0, deep: 0x38084a, lit, shine: 0.75 }),
    /** A wing where it has just been. */
    caught: featherMaterial({ glow: 0x2cf0c8, deep: 0x0a5a60, lit: lit * 2.6, shine: 0.3, clear: 0.5 }),
    petal: jade({ gold: 0xf6cc80, glow: 0xff8a90, lit: 0.5, gilded: 0.9 }),
    leaf: jade({ lit: 0.5, glow: 0x58c85a }),
    stem: jadeLump(0x14683c, { lit: 0.5, glow: 0x58c85a }),
    metal: gold(GOLD),
    crystal: jadeLump(0xc81c58, { glow: 0xff8ab0, lit: 0.6, scale: 0.05 }),
    needle: ice(0xff9cc0, 0x9a0c48, { frost: 0.02, lit: 1 }),
    ruby: stone(0xff4a7c, 0x6a0024, { lit: 1.1 }),
    dew: ice(0xf2fff8, 0x58c8a8, { frost: 0.05, flat: false, lit: 1.05 }),
    /** Its lids: its own feathers, the smallest and the darkest it has. */
    lid: coatMaterial(plumage(0x0a5c4a, { edge: 0x2cb890, glow: 0x06543e, lit: lit * 0.6, scale: 0.013, shine: 0.5, flow: [0, -1, 0.2] }), false),
    leg: phys(0x3a3340, { roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    claw: std(0x15121a, 0.1, 0.3),
    pollen: std(0xffdf6b, 0, 0.4, { emissive: 0xffc83a, emissiveIntensity: 0.9 }),
  };
}
export type Dress = ReturnType<typeof dressOf>;

export type HummerHead = Head & { made: BirdHead; crown: V3; on: (x: number, y: number) => number; lower: THREE.Group };

/**
 * Its head, as `formLife` takes one: round, its bill as long as the rest of
 * it and fine as a needle (crystal, once it has grown), a pale mark behind
 * each eye, its throat in scales of ruby. `bill` its length, `dip` how far
 * it is held down.
 */
export function hummerHead(stage: 0 | 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; bill?: number; dip?: number; gorget?: number }): HummerHead {
  const grown = [0, 0.2, 0.5, 0.7, 0.8][stage];
  const made = birdHeadShape({
    coat: COAT, dress: d.coat, lid: d.lid, eyes: EYES[stage], grown, calm: calmFor(stage),
    beak: { of: stage ? d.crystal : undefined, colour: 0x1a1620, dark: 0x0c0a10, long: o.bill ?? 0.95, deep: [0.05, 0.048, 0.04, 0.04, 0.04][stage], wide: 1, hook: 0.5 },
  });
  const { look } = made, pale = d.coat(CREAM);
  for (const side of SIDES) look.head.add(ball(pale, [side * (0.335 - grown * 0.06), 0.07 - grown * 0.01, 0.1], [0.055, 0.04, 0.05]));
  made.lower.parent!.rotation.x = o.dip ?? 0;
  const n = o.gorget ?? 11;
  look.head.add(hackles({ at: [0, -0.15, 0.05], wide: [0.2, 0, 0.2], rows: [
    { up: -0.14, out: 1.06, length: 0.24, width: 0.15, count: n, tip: 0.34, stops: RUBY, point: 0.25 },
    { up: -0.05, out: 1.02, length: 0.19, width: 0.13, count: n, tip: 0.3, stops: RUBY, point: 0.2 },
    { up: 0.02, out: 0.94, length: 0.15, width: 0.11, count: n - 2, tip: 0.26, stops: RUBY, point: 0.2 },
  ], round: 1.5 }, d.quills));
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: beakMouth(made.lower), face, made, crown: made.crown, on: made.face, lower: made.lower };
}

/** A flower like a trumpet, up +Y from its stem at the origin: five long petals that make a tube and turn out at its mouth, three stamens in it. */
export function trumpet(d: Dress, length: number, o: { colour?: Tint; mouth?: number; rows?: number; cols?: number; stamens?: number; seed?: number } = {}) {
  const l = length, r = l * 0.09, n = 5;
  const petals = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, held = group(petal({ length: l * 1.06, width: l * (o.mouth ?? 0.62), claw: 0.26, broad: 0.8, cup: -0.42, curl: -0.42, ruffle: 0.04, colour: o.colour ?? CORAL, seed: i + (o.seed ?? 0), rows: o.rows ?? 8, cols: o.cols ?? 6 }, d.petal));
    held.children[0].position.z = r;
    held.children[0].rotation.x = 0.06;
    held.rotation.y = a;
    return held;
  });
  const stamens = Array.from({ length: o.stamens ?? 3 }, (_, i) => {
    const a = i * 2.1 + 0.4, end: V3 = [Math.sin(a) * l * 0.12, l * 1.16, Math.cos(a) * l * 0.12];
    return group(vine([[0, l * 0.3, 0], [Math.sin(a) * l * 0.04, l * 0.8, Math.cos(a) * l * 0.04], end], l * 0.014, d.metal, { segments: 5, around: 3, tip: 0.8 }), bead(end, l * 0.042, d.pollen, 6));
  });
  // The green cup it grows from.
  const cup = tube(d.stem, [[0, -0.05 * l, 0], [0, 0.04 * l, 0], [0, 0.14 * l, 0], [0, 0.2 * l, 0]], [0.04 * l, 0.12 * l, 0.135 * l, 0.1 * l]);
  return group(...petals, ...stamens, cup);
}
const tube = (material: THREE.Material, points: readonly V3[], radii: readonly number[]) => {
  const g = new THREE.LatheGeometry(points.map((p, i) => new THREE.Vector2(radii[i], p[1])), 9);
  g.deleteAttribute("uv");
  return new THREE.Mesh(g, material);
};

/** Where a wing has been in one beat: a fan of `angle` from `from`, gone to nothing at its edges and at its root. */
export function sweptBy(radius: number, from: number, angle: number) {
  const fan = shapes.ring(radius * 0.12, radius, 14, 5, from, angle), { position } = fan.attributes, seen = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i), y = position.getY(i), out = Math.hypot(x, y) / radius;
    let round = Math.atan2(y, x) - from;
    while (round < -0.01) round += Math.PI * 2;
    seen.set([1, 1, 1, Math.sin(Math.PI * Math.min(1, round / angle)) ** 1.4 * Math.sin(Math.PI * Math.min(1, (out - 0.12) / 0.88)) ** 1.2], i * 4);
  }
  fan.deleteAttribute("uv");
  fan.setAttribute("color", new THREE.BufferAttribute(seen, 4));
  return fan;
}
