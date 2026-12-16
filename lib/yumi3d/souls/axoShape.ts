import * as THREE from "three";

import { Mouth } from "../companions";
import { gold } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { group, phys, std } from "../outfitKit";
import { animal } from "./creatures";
import { ball, frontOf, tube, type FoxEyes, type V3 } from "./foxShape";
import { bareHead, finFilm, ice, jelly, ridge, seaGlass, seatEyes, slick, smile, surfaceOf } from "./seaShape";

/* =========================================================
   The axolotl, sculpted (Chi, 2026-12-15: 水 海玻璃與冰 · 六角恐龍 冰珊瑚冠與
   肩甲).

   What it was: a squashed ball with six pipe cleaners in it.

   What an axolotl is: a head broader than it is long, flat as a pebble, its
   mouth a smile from one side of it to the other that it never puts away;
   small round eyes set wide apart, with no lids to speak of; skin like pink
   jelly with light in it and freckles on it; a fin from its nape to the end
   of its tail; hands with four small fingers. And its gills, which are what
   it is known by: three a side, each a stalk with feathers of red all down
   it, moving as it breathes.

   Head units, as `animal` has them. forms/axolotl.ts and the one on her brow
   (hatchlings.ts) dress it.
   ========================================================= */

const SIDES = [-1, 1] as const;

export const PINK = 0xf99fb8, PALE = 0xffe3e8, ROSE = 0xff7799, CRIMSON = 0xd62458, WINE = 0xb03a62, WATER = 0x7fd8ff;

/** What its feathers are: red, as it is born with them, and after that with more and more of the river's ice at their ends. */
export const FEATHERS: Record<0 | 1 | 2 | 3 | 4, readonly [number, number, number]> = {
  0: [0xc01c50, 0xe8386c, 0xff86a8],
  1: [0xd02a60, 0xff7aa4, 0xa8e4ff],
  2: [0xc81e54, 0xf24c80, 0x9fdcff],
  3: [0xc81e54, 0xf0508a, 0x8ad6ff],
  4: [0xc01850, 0xee4c90, 0x6cc8ff],
};

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.118, iris: 0xf2a63a, deep: 0x5a2208, pupil: [0.8, 0.8], lid: -0.6, low: -0.5, slant: 0, lit: 0.4 },
  1: { size: 0.12, iris: 0xffb437, deep: 0x6a2c08, pupil: [0.76, 0.78], lid: -0.56, low: -0.5, slant: 0, lit: 0.44 },
  2: { size: 0.12, iris: 0xffb437, deep: 0x6a2c08, pupil: [0.72, 0.76], lid: -0.5, low: -0.46, slant: 0, lit: 0.48 },
  3: { size: 0.122, iris: 0xffba3a, deep: 0x7a3608, pupil: [0.68, 0.74], lid: -0.42, low: -0.42, slant: 0.01, lit: 0.54 },
  4: { size: 0.118, iris: 0xffc648, deep: 0x8a4408, pupil: [0.62, 0.72], lid: -0.32, low: -0.4, slant: 0.02, lit: 0.68 },
};

/** What a form of it is made of, once each, so that its parts are drawn together. */
export function dressOf(o: { lit?: number; scale?: number; spots?: number; rings?: number } = {}) {
  const lit = o.lit ?? 0.7, coat = { spot: 0xd2486f, spots: o.spots ?? 0.26, rings: o.rings ?? 0, glow: WATER, lit, scale: o.scale ?? 0.03 };
  return {
    /** `face`: without the rings of light. */
    flesh: (colour: number, face = false) => slick(colour, { ...coat, bare: face && !!o.rings }),
    /** Of its feathers, and of its fins: the same silk. */
    frond: finFilm({ ray: 0xffc4d4, glow: o.rings ? WATER : undefined, clear: 0.96, lit: lit * 0.9 }),
    lid: phys(0xf58aa6, { roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.14 }),
    line: std(0x9c2850, 0, 0.5),
    metal: gold(0xf0b49a),
    ice: ice(0xd2f4ff, 0x2a86c8, { lit: 1.1, frost: 0.08 }),
    coral: ice(0xb4e6ff, 0x1f7ccc, { lit: 1.05, frost: 0.22, flat: false }),
    rose: ice(0xffc0d4, 0xc02a68, { lit: 1.05, frost: 0.12 }),
    glass: seaGlass(0xa6e4f4, 0x1a78b0, { lit: 1 }),
    river: seaGlass(0x8fdcf6, 0x0d62a8, { lit: 0.95 }),
    water: jelly(0xb4ecff, 0x58c4f2, { glow: 0x2a9ad8, clear: 0.42 }),
    lamp: std(0xe8fbff, 0, 0.3, { emissive: WATER, emissiveIntensity: 1.1 }),
    pearl: phys(0xfdf3f4, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.5, sheenColor: new THREE.Color(0xffc8dc) }),
  };
}
export type Dress = ReturnType<typeof dressOf>;

/**
 * One gill from its root at the origin, up +Y and bowed out to `side`: a
 * stalk, and its feathers in three rows down it, longest a third of the way
 * along, their ends as fine as the film can draw them.
 */
export function gill(d: Dress, length: number, side: number, colours: readonly [number, number, number], o: { seed?: number; bow?: number; full?: number; cols?: number; thick?: number } = {}) {
  const bow = o.bow ?? 0.36, l = length, full = o.full ?? 1, thick = o.thick ?? 1;
  const points: V3[] = [[0, -0.06 * l, 0.02 * l], [side * 0.03 * l, 0.3 * l, 0], [side * bow * 0.42 * l, 0.68 * l, -0.03 * l], [side * bow * l, l, 0.02 * l]];
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  // (Closed over its tip, as a leaf's is: left tall there, its two sides stood apart past the end of it.)
  const tall = (u: number) => l * full * (0.1 + 0.22 * Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.8)) ** 0.8) * Math.sqrt(1 - 0.94 * Math.max(0, (u - 0.72) / 0.28) ** 2);
  const row = (out: (along: THREE.Vector3) => V3, n: number, k: number) => ridge(curve, {
    span: [0.07, 1], out: (_u, _p, along) => out(along), sunk: u => (0.012 - 0.028 * u * u) * l, tall: u => tall(u) * k,
    lean: 0.75, ruffle: 0.1, folds: 3.5, rays: 26, seed: (o.seed ?? 0) + n, rows: 4, cols: o.cols ?? 15, colours,
  }, d.frond);
  return group(
    tube(d.flesh(ROSE), points, [0.075 * l * thick, 0.058 * l * thick, 0.04 * l * thick, 0.016 * l * thick], 12, 6),
    row(a => [a.y, -a.x, 0.12], 0, 1), row(a => [-a.y, a.x, 0.12], 1, 1), row(() => [side * 0.15, 0, 1], 2, 0.62),
  );
}

export type AxoHead = Head & { gills: THREE.Group[]; smile: THREE.Mesh; on: ReturnType<typeof surfaceOf>; front: (x: number, y: number) => number; /** A point on top of it, met from far out along `way`. */ crown: (way: V3, lift?: number) => V3 };

/** Its head, as `formLife` takes one: flat and broad, its gills behind its cheeks, `gills` as long as they are (head units). */
export function axoHead(stage: 0 | 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; calm?: number; gills?: number; full?: number; cols?: number; nape?: boolean }): AxoHead {
  const look = bareHead(animal({ fur: PINK, pale: PALE, ears: "none", muzzle: 0, eye: EYES[stage].size, wide: 1.28, calm: o.calm })), { head } = look;
  const main = d.flesh(PINK, true), pale = d.flesh(PALE, true), deep = d.flesh(WINE, true), blush = d.flesh(ROSE, true);
  const skull = [
    ball(main, [0, 0.07, -0.04], [0.54, 0.36, 0.42]),
    // Its muzzle: as broad as its head, and blunt.
    ball(main, [0, -0.04, 0.13], [0.5, 0.245, 0.36]),
    ball(pale, [0, -0.15, 0.1], [0.43, 0.17, 0.34]),
    ...SIDES.map(side => ball(blush, [side * 0.385, -0.05, 0.2], [0.1, 0.065, 0.1])),
  ];
  head.add(...skull, ...(o.nape ?? true ? [tube(main, [[0, 0.05, -0.2], [0, -0.06, -0.4]], [0.34, 0.3], 4, 10)] : [ball(main, [0, -0.06, -0.14], [0.44, 0.36, 0.34])]));
  const front = frontOf(skull), on = surfaceOf(skull);
  seatEyes(look, on, { eyes: EYES[stage], at: [0.345, 0.135], turn: 0.5, coat: main, deep, lid: d.lid, colour: PINK, proud: 0.02 });
  // Two nostrils, small and close to its lip.
  for (const side of SIDES) head.add(ball(deep, [side * 0.075, 0.03, front(side * 0.075, 0.03) - 0.002], [0.0125, 0.0105, 0.008]));
  const line = smile(front, d.line, { y: -0.1, wide: 0.235, lift: 0.1, thick: 0.0125, proud: 0.008 });
  head.add(line);
  const long = o.gills ?? 0.62, gills = SIDES.flatMap(side => [0, 1, 2].map(i => {
    const one = gill(d, long * [1, 0.94, 0.78][i], side, FEATHERS[stage], { seed: side * 3 + i, full: o.full, cols: o.cols, bow: 0.3 - i * 0.12 });
    one.position.set(side * [0.42, 0.47, 0.44][i], [0.2, 0.06, -0.08][i], -0.17);
    one.rotation.set(-0.28, 0, -side * (0.5 + i * 0.52));
    head.add(one);
    return one;
  }));
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: new Mouth(head, [0, -0.13, front(0, -0.13) + 0.012], 0.055, 10), face, gills, smile: line, on, front, crown: (way, lift = 0) => on([0, 0.1, -0.04], way, 1.2, lift) };
}

/** A ruff of its silk stood round a neck: `r` from its middle at `y`, `tall`, leaning out. */
export function ruff(d: Dress, r: number, y: number, tall: number, colours: readonly [number, number, number], o: { up?: number; deep?: number; cols?: number; seed?: number } = {}) {
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r * (o.deep ?? 1)); }), true);
  return ridge(loop, { span: [0, 1], out: (_u, p) => [p.x / r, o.up ?? -0.25, p.z / r], sunk: () => 0, tall: () => tall, lean: 0, ruffle: 0.2, folds: 11, rays: 60, seed: o.seed ?? 3, rows: 4, cols: o.cols ?? 44, colours }, d.frond);
}

/** Its gills breathe: all six swept back and let go, each a little after the one over it. */
export function breathing(gills: readonly THREE.Object3D[]) {
  return (piece: { turn(part: THREE.Object3D, x: number, y: number, z: number): void }, t: number, glad: number) =>
    gills.forEach((one, i) => {
      const side = i < gills.length / 2 ? 1 : -1, breath = Math.max(0, Math.sin(t * 1.5 - (i % 3) * 0.22)) ** 3;
      piece.turn(one, -breath * 0.16, 0, side * (breath * 0.2 + glad * 0.2 + Math.sin(t * 1.1 + i * 0.9) * 0.05));
    });
}

/** A hand, its wrist at the origin, hanging -Y, its back to +Z: a soft palm and four small fingers, spread. */
export function hand(main: THREE.Material, tips: THREE.Material, s: number) {
  return [
    ball(main, [0, -0.42 * s, 0], [0.4 * s, 0.46 * s, 0.26 * s]),
    ...[-1.5, -0.5, 0.5, 1.5].map(i => tube(tips, [[i * 0.16 * s, -0.58 * s, 0], [i * 0.27 * s, -0.86 * s, 0.03 * s], [i * 0.37 * s, -(1.16 - Math.abs(i) * 0.1) * s, 0.0]], [0.165 * s, 0.145 * s, 0.125 * s], 5, 6)),
  ];
}
