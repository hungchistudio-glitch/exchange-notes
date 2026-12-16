import * as THREE from "three";

import { group, mesh, taperedTube } from "../outfitKit";
import { carved, growsOut } from "../skin/field";
import { animal, type Animal } from "./creatures";
import { ball, frontOf, tube, type FoxEyes, type V3 } from "./foxShape";
import { seatEyes, smile, surfaceOf, veil } from "./seaShape";

/* =========================================================
   The goldfish, sculpted (Chi, 2026-12-15: 水 海玻璃與冰 · 金魚 魚鰭裙甲、
   三叉戟 · 究極體變龍魚).

   What it was: a ball, pebbled, with a ring stuck on it for a mouth and flat
   cut-out fins with bars of crystal laid over them.

   What a goldfish is: a smooth, humped head without a scale on it, running
   forward to a small mouth that pouts; eyes out at its sides, each in a ring
   of gold; a cover over its gills with a slit behind it; then scales, round
   and lapped, gold under red, patched with white; and fins of silk between
   soft rays, longer than the rest of it, in lobes that each go their own way.

   Head units, as `animal` has them: a skull about half a unit in radius,
   facing +Z. forms/goldfish.ts and the bowl (companions.ts) dress it.
   ========================================================= */

const SIDES = [-1, 1] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type FishHeadLook = {
  /** Its smooth skin, of a colour (souls/seaShape.ts, `koi` with `bare`). */
  bare: (colour: number) => THREE.Material;
  body: number;
  pale: number;
  /** Its gills' slit, its mouth's, the sockets of its eyes. */
  deep: number;
  eyes: FoxEyes;
  /** The ring round its eye, its lids, the line of its mouth. */
  ring: THREE.Material;
  lid: THREE.Material;
  line: THREE.Material;
  /** 0 a fry, all eyes .. 1 grown, a hump on its brow. */
  grown: number;
  calm?: number;
};
export type FishHead = {
  look: Animal;
  lips: V3;
  face: (x: number, y: number) => number;
  /** A point on its head, met from far out along `way` toward `to`. */
  on: (to: V3, way: V3, far?: number, lift?: number) => V3;
};

export function fishHeadShape(o: FishHeadLook): FishHead {
  const { grown: k } = o;
  const look = animal({ fur: o.body, pale: o.pale, ears: "none", muzzle: 0, eye: o.eyes.size, wide: 1, calm: o.calm });
  const head = look.head;
  for (const child of [...head.children]) if (child instanceof THREE.Mesh) { head.remove(child); child.geometry.dispose(); }
  const main = o.bare(o.body), pale = o.bare(o.pale), deep = o.bare(o.deep);
  const my = lerp(-0.115, -0.125, k);
  const skull = [
    ball(main, [0, 0.04, -0.1], [lerp(0.43, 0.4, k), 0.41, 0.4]),
    // The hump a grown one has on its brow.
    ball(main, [0, lerp(0.16, 0.2, k), 0.02], [lerp(0.31, 0.29, k), lerp(0.24, 0.27, k), 0.3]),
    ball(main, [0, -0.02, 0.2], [0.285, 0.215, 0.255]),
    // Covers over its gills, full as cheeks.
    ...SIDES.map(side => ball(main, [side * 0.225, -0.075, 0.0], [0.2, 0.245, 0.23])),
    ball(pale, [0, -0.235, 0.05], [0.265, 0.165, 0.3]),
    ball(pale, [0, my - 0.005, 0.37], [0.125, 0.092, 0.098]),
  ];
  head.add(...skull);
  const front = frontOf(skull), on = surfaceOf(skull);

  seatEyes(look, on, { eyes: o.eyes, at: [lerp(0.262, 0.25, k) * 0.7, lerp(0.05, 0.07, k)], turn: lerp(0.5, 0.46, k), coat: main, deep, lid: o.lid, colour: o.body, ring: o.ring });

  /* Its mouth: a small one, soft lips pushed forward, the line between them
     turned up at its ends: it pouts and it is pleased. */
  const lips = [ball(pale, [0, my + 0.022, front(0, my + 0.022) - 0.012], [0.07, 0.034, 0.036]), ball(pale, [0, my - 0.036, front(0, my - 0.036) - 0.014], [0.06, 0.036, 0.036])];
  head.add(...lips);
  head.add(smile(frontOf([...skull, ...lips]), o.line, { y: my, wide: 0.082, lift: 0.03, thick: 0.0085 }));
  // Two nostrils, above it.
  for (const side of SIDES) { const x = side * 0.062, y = my + 0.135; head.add(carved(ball(deep, [x, y, front(x, y) + 0.003], [0.012, 0.009, 0.014]))); }
  // The slit behind each gill cover, from over its cheek down under its chin.
  for (const side of SIDES) {
    const slit = ([[0.2, -0.12], [0.1, -0.2], [-0.05, -0.2], [-0.19, -0.1], [-0.27, 0.06]] as const).map(([y, z]) => on([0, y, z], [side, y * 0.5 - 0.05, 0], 0.9, 0.004));
    head.add(carved(tube(deep, slit, [0.006, 0.02, 0.026, 0.022, 0.006], 14, 6)));
  }
  return { look, lips: [0, my - 0.005, front(0, my) + 0.012], face: front, on };
}

/** A barbel from the origin, feeling its way down and out: a thread, its tip a drop. */
export function barbel(points: readonly V3[], r: number, material: THREE.Material) {
  const g = taperedTube(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), t => r * (t < 0.92 ? 1 - t * 0.72 : 0.42 * Math.sqrt(Math.max(0.01, (1 - t) / 0.08)) + 0.05), 14, 6);
  g.deleteAttribute("uv");
  return growsOut(mesh(g, material));
}

export type Fins = { root: THREE.ColorRepresentation; middle: THREE.ColorRepresentation; edge: THREE.ColorRepresentation };

/**
 * A veil of a tail, its root at the origin, running back along -X (its own
 * frame: up +Y): four lobes, two above and two below, parted like a skirt.
 * Each on a pivot of its own, so they can follow one another.
 */
export function veilTail(length: number, c: Fins, film: THREE.Material, o: { spread?: number; fall?: number; seed?: number; rows?: number; cols?: number; part?: number } = {}) {
  const w = o.spread ?? 1, fall = o.fall ?? 0.3, part = o.part ?? 0.42, colours = [c.root, c.middle, c.edge] as const;
  const lobes = SIDES.flatMap(side => [
    veil({ from: [-1, 0.95 * w, side * part], to: [-1, 0.02, side * part * 1.6], length: u => length * (0.86 + 0.3 * Math.sin((1 - u) * Math.PI * 0.62) - 0.12 * u), fall: [-0.04, -fall, side * 0.1], ruffle: 0.075, folds: 2.4, rays: 11, seed: (o.seed ?? 0) + side + 2, colours, rows: o.rows, cols: o.cols }, film),
    veil({ from: [-1, 0.0, side * part * 1.2], to: [-0.8, -0.95 * w, side * part * 0.8], length: u => length * (0.78 + 0.26 * Math.sin(u * Math.PI * 0.66)), fall: [-0.02, -fall * 0.7, side * 0.06], ruffle: 0.08, folds: 2.1, rays: 10, seed: (o.seed ?? 0) + side + 5, colours, rows: o.rows, cols: o.cols }, film),
  ]).map(lobe => group(lobe));
  return { whole: group(...lobes), lobes };
}
