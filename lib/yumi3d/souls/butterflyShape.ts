import * as THREE from "three";

import { Mouth } from "../companions";
import { gold, stone } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { group, phys, std } from "../outfitKit";
import { growsOut } from "../skin/field";
import { animal } from "./creatures";
import { ball, frontOf, tube, type FoxEyes, type V3 } from "./foxShape";
import { bead, feeler, type Tint } from "./insectShape";
import { DEEP, glassWing, GOLD, jade, JADE, jadeLump, pane, velvet } from "./leafShape";
import { bareHead, ice, seatEyes, smile, smoothly, surfaceOf } from "./seaShape";

/* =========================================================
   The caterpillar and the butterfly it is, sculpted (Chi, 2026-12-15: 草 翡翠
   葉脈 · 毛毛蟲 彩繪玻璃翅、葉形劍).

   What it was: a string of beads with two dots for eyes, then a green ball
   with feelers behind wings of flat colour.

   What it is: one soft animal all through, plump rings with a dark crease
   between them and gold freckles in its skin, a round face with big amber
   eyes and a small smile. That face it keeps; what changes is what grows from
   it: two orange horns, then feelers with a gold bud at their ends, then
   wings, each a window of stained glass with its leads along the veins, the
   hind ones tailed as a swallowtail's are.

   Head units, as `animal` has them. forms/caterpillar.ts and the one on its
   leaf (companions.ts) dress it.
   ========================================================= */

const SIDES = [-1, 1] as const;

export const GREEN = 0x7cc63c, LIME = 0xd6ec78, PALE = 0xf0f7c4, MOSS = 0x3f7a24, ORANGE = 0xf0862a;

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.168, iris: 0xe8a026, deep: 0x4a2406, pupil: [0.78, 0.8], lid: -0.5, low: -0.45, slant: 0, lit: 0.4, fine: 0.7 },
  1: { size: 0.168, iris: 0xf2ac2c, deep: 0x5a2c06, pupil: [0.74, 0.78], lid: -0.48, low: -0.45, slant: 0, lit: 0.44, fine: 0.7 },
  2: { size: 0.162, iris: 0xf6b432, deep: 0x643206, pupil: [0.7, 0.76], lid: -0.42, low: -0.42, slant: 0.01, lit: 0.5 },
  3: { size: 0.15, iris: 0xfabc38, deep: 0x703a08, pupil: [0.64, 0.72], lid: -0.3, low: -0.36, slant: 0.04, lit: 0.56 },
  4: { size: 0.146, iris: 0xffc844, deep: 0x7c420a, pupil: [0.58, 0.7], lid: -0.22, low: -0.32, slant: 0.06, lit: 0.68 },
};

/** What a form of it is made of, once each, so that its parts are drawn together. */
export function dressOf(o: { lit?: number; scale?: number; clear?: number } = {}) {
  const lit = o.lit ?? 0.7;
  return {
    skin: (colour: number) => velvet(colour, { lit, scale: o.scale }),
    leaf: jade({ lit: lit * 0.72, glow: 0x58c85a }),
    stem: jadeLump(0x14683c, { lit: lit * 0.7, glow: 0x58c85a }),
    glass: pane({ accent: 0xff8a2e, pearl: 0xf4ffd8, clear: o.clear, lit: 0.95 }),
    lid: phys(0x9ad04e, { roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    line: std(0x2f5418, 0, 0.5),
    metal: gold(GOLD),
    emerald: stone(0x48e08a, 0x044a30, { lit: 1.05 }),
    amber: stone(0xff9c28, 0x8a2a02, { lit: 1.05 }),
    dew: ice(0xeafff0, 0x46b98a, { frost: 0.05, flat: false, lit: 1.05 }),
    claw: std(0x2c3a12, 0.1, 0.3),
    horn: phys(ORANGE, { roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    tip: std(0xfff2c4, 0, 0.3, { emissive: 0xffcf5a, emissiveIntensity: 1.2 }),
  };
}
export type Dress = ReturnType<typeof dressOf>;

const colours = (...list: readonly THREE.ColorRepresentation[]) => list.map(c => new THREE.Color(c));
const FORE = colours(0x0e8a4e, 0x22b070, 0x36c8c0, 0x3a94e0), HIND = colours(0x0e8a4e, 0x64c040, 0xe8c83a, 0xf48a3a);
/** The glass of its wings: emerald at the root; the fore ones go to the blue of the sky, the hind ones to the gold of an evening. */
const tintOf = (list: readonly THREE.Color[]): Tint => (t, v, out) => {
  const x = Math.min(0.9999, Math.max(0, t * 0.94 + v * 0.1)) * (list.length - 1), i = Math.floor(x);
  out.copy(list[i]).lerp(list[i + 1], smoothly(0, 1, x - i));
};

export const FORE_GLASS = tintOf(FORE), HIND_GLASS = tintOf(HIND);

/** One side's two wings, on a pivot at their root. `open` how far they are turned back from flat. */
export function wingPair(d: Dress, side: number, span: number, o: { rose?: boolean; seed?: number; hind?: number; raise?: number } = {}) {
  const seed = o.seed ?? 0, raise = o.raise ?? 0;
  const fore = glassWing({ span, side, colour: FORE_GLASS, rose: o.rose, seed: seed + 1 + side, from: 62 + raise, to: -8 + raise }, d.glass);
  const hind = glassWing({ span: span * (o.hind ?? 0.94), side, hind: true, colour: HIND_GLASS, seed: seed + 4 + side, from: -4 + raise * 0.5, to: -96 + raise * 0.5 }, d.glass);
  hind.position.set(side * span * 0.01, -span * 0.04, -span * 0.02);
  return group(fore, hind);
}

export type GrubHead = Head & { feelers: THREE.Object3D[]; smile: THREE.Mesh; on: ReturnType<typeof surfaceOf>; front: (x: number, y: number) => number; /** A point on it, met from far out along `way`. */ crown: (way: V3, lift?: number) => V3 };

/**
 * Its head, as `formLife` takes one. `horns`: the two soft orange ones a
 * caterpillar puts out; `feelers`: a butterfly's, the points of its left one,
 * from its brow.
 */
export function grubHead(stage: 0 | 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; calm?: number; horns?: number; feelers?: readonly V3[]; beads?: number; nape?: boolean }): GrubHead {
  const look = bareHead(animal({ fur: GREEN, pale: PALE, ears: "none", muzzle: 0, eye: EYES[stage].size, wide: 1, calm: o.calm })), { head } = look;
  const k = [0, 0, 0.3, 0.8, 1][stage], mix = (a: number, b: number) => a + (b - a) * k;
  const main = d.skin(GREEN), pale = d.skin(PALE), lime = d.skin(LIME), moss = d.skin(MOSS);
  const skull = [
    ball(main, [0, 0.08, -0.05], [mix(0.45, 0.405), mix(0.42, 0.4), mix(0.42, 0.4)]),
    ...SIDES.map(side => ball(main, [side * 0.2, -0.03, 0.12], [0.22, 0.22, 0.22])),
    ball(main, [0, -0.1, 0.13], [0.26, mix(0.22, 0.2), 0.25]),
    ball(pale, [0, -0.175, 0.2], [0.175, 0.1, 0.165]),
    ...SIDES.map(side => ball(lime, [side * 0.12, 0.33, 0.14], [0.1, 0.09, 0.1])),
  ];
  // A stripe of moss over its crown, down to its brow, as its back's goes on.
  const stripe = tube(moss, [[0, 0.42, -0.2], [0, 0.435, 0.0], [0, 0.345, 0.225]], [0.085, 0.075, 0.03], 8, 7);
  head.add(...skull, stripe, ...(o.nape === false ? [] : [tube(main, [[0, 0.02, -0.2], [0, -0.16, -0.34]], [0.3, 0.24], 4, 10)]));
  const front = frontOf(skull), on = surfaceOf(skull);
  seatEyes(look, on, { eyes: EYES[stage], at: [mix(0.215, 0.205), mix(0.03, 0.045)], turn: 0.34, coat: main, deep: d.skin(0x16240c), lid: d.lid, colour: GREEN, proud: 0.06 });
  const line = smile(front, d.line, { y: -0.165, wide: 0.085, lift: 0.03, thick: 0.0095, proud: 0.007 });
  head.add(line);
  // A flush on its cheeks.
  for (const side of SIDES) {
    const spot = bead([side * 0.285, -0.15, front(side * 0.285, -0.15) - 0.014], 0.05, d.horn, 8);
    spot.scale.set(1, 0.68, 0.44);
    spot.rotation.y = side * 0.7;
    head.add(growsOut(spot));
  }
  const feelers: THREE.Object3D[] = [];
  const brow = on([0.13, 0.2, 0], [0.34, 1, 0.42], 1);
  for (const side of SIDES) {
    let one: THREE.Object3D | null = null;
    if (o.feelers) one = feeler(o.feelers.map(([x, y, z]) => [x * side, y, z] as V3), 0.019, { shell: d.stem, tip: d.tip }, { beads: o.beads ?? 9 });
    else if (o.horns) {
      const h = o.horns, horn = tube(d.horn, [[0, -0.04, 0], [side * h * 0.12, h * 0.5, 0.03], [side * h * 0.42, h, 0.06]], [0.05, 0.038, 0.03], 8, 7);
      horn.geometry.deleteAttribute("uv");
      one = group(growsOut(horn), bead([side * h * 0.42, h, 0.06], 0.052, stage ? d.tip : d.horn, 8));
    }
    if (!one) continue;
    one.position.set(brow[0] * side, brow[1] - 0.01, brow[2]);
    feelers.push(one);
    head.add(one);
  }
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: new Mouth(head, [0, -0.185, front(0, -0.185) + 0.008], 0.05, 10), face, feelers, smile: line, on, front, crown: (way, lift = 0) => on([0, 0.08, -0.05], way, 1.2, lift) };
}

/**
 * A ring of its body at the origin, the way it goes along +X and its back up
 * +Y: plump, pale under, a dark crease before the next, its feet under it.
 */
export function ring(d: Dress, r: number, i: number, o: { feet?: "true" | "soft" | "none"; spots?: boolean } = {}) {
  const main = d.skin(i % 2 ? LIME : GREEN), moss = d.skin(MOSS), pale = d.skin(PALE), feet = o.feet ?? "none";
  return group(
    ball(main, [0, 0, 0], [r * 0.86, r * 1.02, r]),
    ball(pale, [0, -r * 0.42, 0], [r * 0.78, r * 0.6, r * 0.74]),
    // The crease behind it, and a saddle of moss on its back.
    ball(moss, [-r * 0.66, r * 0.1, 0], [r * 0.3, r * 0.86, r * 0.84]),
    ball(moss, [0, r * 0.8, 0], [r * 0.34, r * 0.26, r * 0.4]),
    ...(feet === "none" ? [] : SIDES.map(side => (feet === "soft"
      ? ball(d.skin(LIME), [0, -r * 0.95, side * r * 0.4], [r * 0.28, r * 0.34, r * 0.26])
      : growsOut(strip(tube(d.horn, [[0, -r * 0.8, side * r * 0.34], [r * 0.14, -r * 1.1, side * r * 0.46], [r * 0.34, -r * 1.24, side * r * 0.4]], [r * 0.14, r * 0.1, r * 0.03], 4, 5)))))),
    ...(o.spots === false ? [] : SIDES.map(side => bead([0, r * 0.12, side * r * 0.97], r * 0.17, d.horn, 7))),
  );
}
const strip = <T extends THREE.Mesh>(one: T): T => { one.geometry.deleteAttribute("uv"); return one; };

export { DEEP, JADE };
