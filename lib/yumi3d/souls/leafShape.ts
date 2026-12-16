import * as THREE from "three";

import { group, mesh, phys, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { coatMaterial } from "../skin/field";
import type { V3 } from "./foxShape";
import { sheet, type Tint } from "./insectShape";
import { smoothly } from "./seaShape";

/* =========================================================
   What grass is made of (Chi, 2026-12-15: 草 翡翠葉脈). The caterpillar, the
   hummingbird and the chameleon share these and nothing else: each has a file
   of its own for its shape.

   Jade carved as thin as a leaf, its veins laid in gold (`jade`, `leaf`,
   `petal`); a window of stained glass that is a butterfly's wing (`pane`,
   `glassWing`); gold wire that grows as a vine does (`vine`). What is drawn on
   each is worked out in realism/skin.ts ("leaf", "pane") from where on the
   sheet its points say they are (souls/insectShape.ts, `sheet`).
   ========================================================= */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const GOLD = 0xe6b455, JADE = 0x1c9455, DEEP = 0x05402c, SPRING = 0x79c850;

/** What a leaf, a petal or a scale of armour is of; their colours are in their points. `gilded`: how much gold is drawn on it, 0..1. */
export function jade(o: { gold?: THREE.ColorRepresentation; glow?: THREE.ColorRepresentation; lit?: number; gilded?: number } = {}) {
  return real(phys(0xffffff, { roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 1.05, vertexColors: true, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), { skin: { kind: "leaf", tint: o.gold ?? GOLD, glow: o.glow, depth: o.gilded ?? 1 } });
}
/** The same stone where it is a part of its own: a limb, a hilt, a bud. */
export function jadeLump(colour: THREE.ColorRepresentation, o: { glow?: THREE.ColorRepresentation; lit?: number; scale?: number } = {}) {
  return real(phys(colour, { roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.1, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), { skin: { kind: "leaf", glow: o.glow, scale: o.scale } });
}

/** Soft skin as a caterpillar's is: light goes a little way into it, its folds are dry; `spot` the freckles in it. */
export function velvet(colour: THREE.ColorRepresentation, o: { spot?: THREE.ColorRepresentation; spots?: number; lit?: number; scale?: number } = {}) {
  return coatMaterial(real(phys(colour, { roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.4, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.7 }), { skin: { kind: "slick", tint: o.spot ?? 0xf2f08a, pupil: [o.spots ?? 0.3, 0], scale: o.scale ?? 0.03, depth: 0.1 } }));
}

/** What a wing of stained glass is of: its panes' colours are in its points, every fourth one is `accent`, its pearls `pearl`. */
export function pane(o: { accent?: THREE.ColorRepresentation; pearl?: THREE.ColorRepresentation; clear?: number; lit?: number } = {}) {
  return real(phys(0xffffff, { roughness: 0.1, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.1, transparent: true, opacity: o.clear ?? 0.94, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.95 }), { skin: { kind: "pane", tint: o.accent ?? 0xff9a3c, glow: o.pearl ?? 0xf6ffe0 } });
}

// --------------------------------------------------------------------- tints

/** Deep at its root, `bright` at its tip, paler toward its edges. */
export const blush = (deep: THREE.ColorRepresentation, bright: THREE.ColorRepresentation, edge = 0.25): Tint => {
  const a = new THREE.Color(deep), b = new THREE.Color(bright);
  return (t, v, out) => { out.copy(a).lerp(b, Math.min(1, smoothly(0, 0.9, t) * (1 - edge) + Math.abs(v) ** 2 * edge * smoothly(0, 0.2, t))); };
};
/** Through these, root to tip. */
export const through = (...colours: THREE.ColorRepresentation[]): Tint => {
  const list = colours.map(c => new THREE.Color(c));
  return (t, _v, out) => { const x = Math.min(0.9999, Math.max(0, t)) * (list.length - 1), i = Math.floor(x); out.copy(list[i]).lerp(list[i + 1], smoothly(0, 1, x - i)); };
};

// -------------------------------------------------------------------- leaves

export type Leaf = {
  length: number;
  width: number;
  colour?: THREE.ColorRepresentation | Tint;
  /** The round it is bent to across, so that it lies on a body; none is flat. */
  bend?: number;
  /** The round it is bent over along its length, as one laid on a crown is. */
  over?: number;
  /** How far its two halves stand up from its rib, of its width: a fold. */
  fold?: number;
  /** How far its tip curls toward the reader, of its length. */
  curl?: number;
  /** Arched along it: its middle stands out, of its length. */
  arch?: number;
  /** How many teeth its edge has, and how deep they are. */
  teeth?: number;
  bite?: number;
  /** Where it is broadest, 0..1: 0.35 an elm's, 0.6 a magnolia's. */
  broad?: number;
  /** Hanging from its root (down -Y) rather than standing on it. */
  down?: boolean;
  seed?: number;
  cols?: number;
  rows?: number;
};

const ovate = (broad: number) => {
  // sin(pi * t^k) is fullest where t^k is a half.
  const k = Math.log(0.5) / Math.log(broad);
  return (t: number) => Math.max(0, Math.sin(Math.PI * Math.min(1, t) ** k)) ** 0.82;
};

function leafSheet(o: Leaf, swell: (v: number, w: number) => number, picture = 1) {
  const { length: l, width: w } = o, full = ovate(o.broad ?? 0.4), teeth = o.teeth ?? 0, bite = o.bite ?? 0.1, down = o.down ? -1 : 1;
  const rows = teeth ? teeth * 2 : o.rows ?? 9, curl = o.curl ?? 0, arch = o.arch ?? 0;
  return sheet({
    rows, cols: o.cols ?? 4, picture, seed: o.seed, out: [0, 0, 1], colour: o.colour ?? blush(DEEP, JADE),
    at: (t, v) => {
      const tooth = teeth ? (Math.round(t * rows) % 2 ? 1 + bite * 0.35 : 1 - bite) : 1, half = (w / 2) * Math.max(0.035, full(t)) * (t > 0.999 ? 0.1 : 1);
      const x = v * half * lerp(1, tooth, Math.abs(v) ** 3), y = t * l + Math.abs(v) * half * 0.1 * (1 - t);
      const z = (o.fold ?? 0) * Math.abs(x) - (o.bend ? (x * x) / (2 * o.bend) : 0) - (o.over ? (y * y) / (2 * o.over) : 0) + curl * l * t * t + arch * l * Math.sin(t * Math.PI) + swell(v, half);
      return [x, y * down, z];
    },
  });
}

/** A leaf from its root at the origin, up +Y (or `down`), its face to +Z. */
export const leaf = (o: Leaf, material: THREE.Material) => mesh(leafSheet(o, () => 0), material);

/** A leaf as a blade: two of them back to back, thick at the rib, ground to an edge. */
export function leafBlade(o: Leaf & { thick: number }, material: THREE.Material) {
  const one = leafSheet({ ...o, bend: undefined, curl: 0, arch: 0 }, (v, half) => o.thick * (1 - Math.abs(v)) ** 0.8 * Math.min(1, half / (o.width * 0.3)));
  const two = one.clone().rotateY(Math.PI);
  return group(mesh(one, material), mesh(two, material));
}

/** Turned so that its own +Y runs along `along` and its face looks out along `out`: a leaf or a petal laid on a body. */
export function laid<T extends THREE.Object3D>(object: T, along: V3, out: V3): T {
  const y = new THREE.Vector3(...along).normalize(), z = new THREE.Vector3(...out), x = y.clone().cross(z).normalize();
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  return object;
}

/** A petal from its root at the origin, up +Y (or `down`), its face to +Z: narrow at its claw, broad and round at its end. `cup` closes it toward the reader, `curl` turns its end away. */
export function petal(o: { length: number; width: number; colour: THREE.ColorRepresentation | Tint; cup?: number; curl?: number; ruffle?: number; claw?: number; point?: number; broad?: number; down?: boolean; /** As a leaf's. */ over?: number; seed?: number; rows?: number; cols?: number }, material: THREE.Material) {
  const { length: l, width: w } = o, cup = o.cup ?? 0.3, curl = o.curl ?? 0.15, ruffle = o.ruffle ?? 0.03, claw = o.claw ?? 0.2, broad = o.broad ?? 0.62, point = o.point ?? 0, down = o.down ? -1 : 1, seed = o.seed ?? 0;
  return mesh(sheet({
    rows: o.rows ?? 6, cols: o.cols ?? 4, picture: 2, seed, out: [0, 0, 1], colour: o.colour,
    at: (t, v) => {
      const past = Math.max(0, (t - broad) / (1 - broad)), half = (w / 2) * lerp(claw, 1, smoothly(0, broad, t)) * Math.max(0.03, (1 - past ** (2.3 - point * 0.9)) ** (0.5 + point * 0.4));
      const x = v * half;
      return [x, (t * l - v * v * l * 0.03) * down, cup * w * 0.5 * (Math.abs(v) ** 2) * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.5) * (half / (w / 2)) - curl * l * t ** 2.4 - (o.over ? (t * l) ** 2 / (2 * o.over) : 0) + cup * l * 0.3 * Math.sin(t * Math.PI) + Math.sin(v * 8 + seed * 2.1) * ruffle * w * t * t];
    },
  }), material);
}

/** A flower looking along +Z: rings of petals, each ring set between the last one's. `open` 0 closed .. 1 flat. */
export function blossom(o: { r: number; petals?: number; rings?: number; open?: number; colour: THREE.ColorRepresentation | Tint; inner?: THREE.ColorRepresentation | Tint; seed?: number; rows?: number; cols?: number; point?: number; wide?: number }, material: THREE.Material) {
  const n = o.petals ?? 5, rings = o.rings ?? 1, open = o.open ?? 0.85;
  return group(...Array.from({ length: rings * n }, (_, i) => {
    const ring = Math.floor(i / n), k = 1 - ring * 0.28, one = petal({ length: o.r * k, width: o.r * (o.wide ?? (5.4 / n)) * k, colour: ring && o.inner ? o.inner : o.colour, cup: 0.35, curl: 0.16, point: o.point, seed: i + (o.seed ?? 0), rows: o.rows ?? 5, cols: o.cols ?? 4 }, material);
    const held = group(one);
    one.rotation.x = (1 - open) * 1.35 + ring * 0.3;
    held.rotation.z = ((i % n) / n + ring * 0.5 / n) * Math.PI * 2;
    held.position.z = ring * o.r * 0.03;
    return held;
  }));
}

/** Gold wire, or a stem, through `points`, thick where it grows; `bud`: it ends in one. */
export function vine(points: readonly V3[], r: number, material: THREE.Material, o: { segments?: number; around?: number; tip?: number } = {}) {
  const g = taperedTube(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), t => r * (1 - t * (1 - (o.tip ?? 0.3))), o.segments ?? 18, o.around ?? 5);
  g.deleteAttribute("uv");
  return mesh(g, material);
}

/** The points of a tendril that runs from the origin up +Y and rolls itself up to `side`. */
export function curled(length: number, side: number, turns = 1.4, steps = 16): V3[] {
  const points: V3[] = [];
  let x = 0, y = 0;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps, a = side * (t ** 2) * turns * Math.PI * 2, step = (length / steps) * (1 - t * 0.72);
    points.push([x, y, 0.012 * length * t]);
    x += Math.sin(a) * step; y += Math.cos(a) * step;
  }
  return points;
}

// --------------------------------------------------------------------- wings

/** How far out a wing reaches, from its front edge (0) to its back one (1). */
type Reach = ReadonlyArray<readonly [number, number]>;
const FORE: Reach = [[0, 0.94], [0.05, 0.99], [0.12, 1], [0.24, 0.93], [0.42, 0.81], [0.62, 0.73], [0.8, 0.68], [0.92, 0.6], [1, 0.46]];
const HIND: Reach = [[0, 0.56], [0.1, 0.68], [0.26, 0.77], [0.42, 0.79], [0.56, 0.78], [0.7, 0.74], [0.84, 0.62], [0.94, 0.48], [1, 0.34]];

export type GlassWing = {
  span: number;
  side: number;
  /** Its hind one, with a tail. */
  hind?: boolean;
  /** How far round its front edge and its back one stand from level, in degrees. */
  from?: number;
  to?: number;
  veins?: number;
  colour: Tint;
  rose?: boolean;
  seed?: number;
  rows?: number;
  cols?: number;
  /** How far its edge is bowed back, of its span. */
  bow?: number;
  /** How long its tail is, of its span. */
  tail?: number;
};

/** A butterfly's wing of stained glass, its root at the origin, spread along +X (its mirror for `side` -1), its face to +Z. */
export function glassWing(o: GlassWing, material: THREE.Material) {
  const { span: l, side, hind } = o, reach = hind ? HIND : FORE, veins = o.veins ?? (hind ? 8 : 9), bow = o.bow ?? 0.06, tail = hind ? o.tail ?? 0.46 : 0;
  const from = THREE.MathUtils.degToRad(o.from ?? (hind ? -2 : 60)), to = THREE.MathUtils.degToRad(o.to ?? (hind ? -92 : -10));
  const out = (u: number) => {
    let i = 0;
    while (i + 2 < reach.length && u > reach[i + 1][0]) i += 1;
    const [a, p] = reach[i], [b, q] = reach[i + 1], f = Math.min(1, Math.max(0, (u - a) / (b - a)));
    // Each vein's end stands out a little from the edge between it and the next.
    const round = 1 - 0.035 * Math.sin(Math.PI * ((u * veins) % 1)) ** 2 * smoothly(0.02, 0.2, u) * -1 - 0.035;
    return lerp(p, q, f * f * (3 - 2 * f)) * round + tail * Math.exp(-((Math.abs(u - 0.69) / 0.066) ** 2.6));
  };
  const id = (((o.seed ?? 0) * 0.618 + 0.21) % 1) * 0.96, z0 = (o.rose ? 100 : 0) + veins + id;
  const g = sheet({
    rows: o.rows ?? 7, cols: o.cols ?? veins * (hind ? 4 : 3), colour: o.colour, out: [0, 0, 1],
    at: (t, v) => {
      const u = (v + 1) / 2, r = out(u) * l, past = Math.max(0, t * out(u) - 0.8);
      // Its front edge bows forward, its tail sweeps back toward its body's line.
      const a = lerp(from, to, u) + 0.16 * (1 - u) * Math.sin(t * Math.PI) - (hind ? past * 0.3 : 0);
      const far = t * r;
      return [side * Math.cos(a) * far, Math.sin(a) * far, -bow * l * t * t + 0.02 * l * Math.sin(u * veins * Math.PI) * t * (1 - t * 0.5)];
    },
  });
  const rest = g.attributes.realRest as THREE.BufferAttribute;
  for (let i = 0; i < rest.count; i += 1) rest.setZ(i, z0);
  return mesh(g, material);
}
