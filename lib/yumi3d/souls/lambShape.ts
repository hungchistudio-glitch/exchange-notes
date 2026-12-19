import * as THREE from "three";

import { Mouth } from "../companions";
import { energy } from "../forms/crystal";
import { collar, cutStone, stone, type Bend, type V2 } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { bake, group, mesh, phys, std } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { carved, coatMaterial, growsOut } from "../skin/field";
import { animal } from "./creatures";
import { hoof } from "./deerShape";
import { ball, frontOf, noseGeometry, stroke, tube, type FoxEyes, type V3 } from "./foxShape";
import { bareHead, seatEyes, surfaceOf } from "./seaShape";
import { cast, edge, line, plate, silver } from "./silverShape";

/* =========================================================
   The cloud lamb, sculpted (Chi, 2026-12-16: 神 白銀與星光 · 雲朵羊
   雷雲肩甲、閃電杖).

   What it was: a ball for a face, two more for its ears, a dozen white balls
   for its wool.

   What a lamb is: a long soft face, narrow at its nose, dark, its hair short
   and lying down it; a topknot falling over its brow; ears like leaves, held
   out at its sides; eyes far apart whose pupils lie flat, as a sheep's do;
   dark legs on cloven hooves; and a fleece that is curls, each a lock wound
   up on itself, the way clouds are drawn in old pictures (realism/skin.ts,
   "fleece"). Its horns grow as a ram's do, a ring to a season, back and down
   and round again.

   Head units as `animal` has them: a skull about half a unit in radius,
   facing +Z. hatchlings.ts (the lamb on its cloud) and forms/lamb.ts dress it.
   ========================================================= */

const SIDES = [-1, 1] as const, TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const WOOL = 0xf6f9ff, SHADE = 0xc6d3ee, FACE = 0x4b4660, MUZZLE = 0x6d6684, PINK = 0xf0a6b6, BOLT = 0xffcc33;

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.112, iris: 0xffb92e, deep: 0x8a3f08, pupil: [0.8, 0.62], lid: -0.2, low: -0.3, slant: -0.1, lit: 0.42, fine: 0.7 },
  1: { size: 0.11, iris: 0xffb92e, deep: 0x8a3f08, pupil: [0.8, 0.58], lid: -0.18, low: -0.28, slant: -0.1, lit: 0.45, fine: 0.8 },
  2: { size: 0.1, iris: 0xffbb34, deep: 0x8a3f08, pupil: [0.8, 0.5], lid: -0.06, low: -0.26, slant: -0.06, lit: 0.5 },
  3: { size: 0.095, iris: 0xffbe3a, deep: 0x8a3f08, pupil: [0.78, 0.46], lid: 0, low: -0.26, slant: -0.03, lit: 0.55 },
  4: { size: 0.092, iris: 0xffc648, deep: 0x9a4a0c, pupil: [0.76, 0.42], lid: 0.02, low: -0.26, slant: 0, lit: 0.66 },
};

/** What a form of it is made of, once each. `scale` is how big its curls are beside the whole of it. */
export function lambDress(o: { scale?: number; turns?: number; lit?: number; metalScale?: number } = {}) {
  const coat = (colour: number, bare = false) => real(phys(colour, { roughness: 0.94, sheen: bare ? 0.5 : 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color(bare ? 0x8f86b8 : 0xdfe9ff), emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.6 }), {
    skin: { kind: "fleece", tint: 0x8599d6, glow: 0xdfeaff, pupil: [o.turns ?? 2, 0.2], scale: o.scale, flow: bare ? [0, -0.9, 0.3] : [0, -0.9, -0.4], ...(bare ? { bare: true } : {}) },
  });
  return {
    wool: coat(WOOL), shade: coat(SHADE), face: coat(FACE, true), muzzle: coat(MUZZLE, true), rose: coat(0xb87f98, true), deep: coat(0x2a2438, true), white: coat(0xe9eefc, true),
    metal: silver({ scale: o.metalScale, far: 0x7f96ff, glow: 0xfff3c8 }),
    horn: phys(0xffffff, { roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2, vertexColors: true }),
    hoof: phys(0x2a2436, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    bolt: stone(0xffe27c, 0xff9410, { lit: 1.2 }), light: energy(0xffe07a, 1.6),
    lid: phys(0x635c7e, { roughness: 0.85, sheen: 0.4 }), line: std(0x241d33, 0, 0.6),
    nose: real(phys(PINK, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.16 }), { skin: { kind: "nose", scale: 0.0034, depth: 0 } }),
  };
}
export type LambDress = ReturnType<typeof lambDress>;

/**
 * A ram's horn, its root at the origin: back over its ear, down and round to
 * the front again, opening outward as it goes. `r` is how wide its first turn
 * is, `turns` how far round it has grown. Ringed, dark at its root, pale and
 * smooth at its point.
 */
export function ramHorn(side: number, r: number, turns: number, material: THREE.Material, o: { thick?: number; rings?: number; flare?: number; young?: boolean; around?: number; steps?: number } = {}) {
  const thick = o.thick ?? 0.34, flare = o.flare ?? 0.62, rings = o.rings ?? Math.round(8 + turns * 12), steps = o.steps ?? rings * 2, n = o.around ?? 8;
  const centre = (t: number) => {
    const a = -0.35 + t * turns * TAU, far = r * (1 - t * 0.46);
    return new THREE.Vector3(side * (Math.sin(a) * far * 0.74 + t * r * flare + r * 0.2), Math.cos(a) * far - r * 0.86, -Math.sin(a) * far * 0.66 + t * r * 0.42);
  };
  const points: number[] = [], colours: number[] = [], index: number[] = [], root = new THREE.Color(o.young ? 0xd8bf94 : 0x8d7456), mid = new THREE.Color(0xe9d5aa), tip = new THREE.Color(0xfff6e0), c = new THREE.Color();
  const up = new THREE.Vector3(side * 1, 0, 0.5).normalize(), v = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps, p = centre(t), along = centre(Math.min(1, t + 0.004)).sub(centre(Math.max(0, t - 0.004))).normalize();
    u.copy(up).addScaledVector(along, -up.dot(along)).normalize(); w.crossVectors(along, u);
    const year = (t * rings) % 1, ring = (1 - Math.abs(year * 2 - 1)) ** 0.6, deep = Math.max(0, 1 - t * 1.15);
    const thickness = i === steps ? 0.0005 : r * thick * (1 - t) ** 0.72 * (1 - 0.15 * (1 - ring) * Math.min(1, deep * 2)) + r * 0.012;
    c.copy(root).lerp(mid, Math.min(1, t * 2.4)).lerp(tip, Math.max(0, t - 0.55) * 2.2).multiplyScalar(1 - (1 - ring) * 0.34 * Math.min(1, deep * 2));
    for (let j = 0; j < n; j += 1) {
      const a = (j / n) * TAU, flat = 1 + 0.14 * Math.cos(a * 3);
      v.copy(p).addScaledVector(u, Math.cos(a) * thickness * 0.86 * flat).addScaledVector(w, Math.sin(a) * thickness * flat);
      points.push(v.x, v.y, v.z); colours.push(c.r, c.g, c.b);
      if (i < steps) { const q = i * n + j, k = i * n + ((j + 1) % n); index.push(q, k, q + n, k, k + n, q + n); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return { object: mesh(g, material), at: centre, /** Round it at `t`, this far out. */ round: (t: number, k = 1.02) => ({ at: centre(t), along: centre(Math.min(1, t + 0.01)).sub(centre(Math.max(0, t - 0.01))).normalize(), r: (r * thick * (1 - t) ** 0.72 + r * 0.012) * k }) };
}

/** A band of silver round a horn. */
export function banded(h: ReturnType<typeof ramHorn>, t: number, wide: number, metal: THREE.Material) {
  const { at, along, r } = h.round(t, 1.08), one = cast(collar(r, wide, metal, 12).geometry, metal);
  one.position.copy(at); one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along);
  return one;
}

export type LambHead = Head & { front: (x: number, y: number) => number; on: ReturnType<typeof surfaceOf>; /** Where its horns grow. */ horns: readonly [V3, V3] };

/** An ear, its root at the origin, out along +X (its mirror for `side` -1), like a leaf, a little cupped. */
const lambEar = (d: LambDress, side: number, l: number) => [
  ball(d.face, [side * l * 0.5, 0, 0], [l * 0.56, l * 0.25, l * 0.13]),
  ball(d.rose, [side * l * 0.5, -l * 0.015, l * 0.07], [l * 0.42, l * 0.155, l * 0.09]),
];

export function lambHead(stage: 0 | 1 | 2 | 3 | 4, d: LambDress, o: { scale: number; at: V3; calm?: number; ears?: number; wool?: number }): LambHead {
  const k = [0, 0.2, 0.65, 0.9, 1][stage], eyes = EYES[stage], fluff = o.wool ?? 1;
  const look = bareHead(animal({ fur: FACE, pale: MUZZLE, ears: "none", muzzle: 0, eye: eyes.size, wide: 1, calm: o.calm })), { head } = look;
  const tipZ = lerp(0.52, 0.64, k), tipY = lerp(-0.14, -0.17, k);
  const skull = [
    ball(d.face, [0, 0.08, -0.06], [lerp(0.38, 0.345, k), lerp(0.38, 0.35, k), 0.38]),
    ...SIDES.map(side => ball(d.face, [side * 0.16, -0.02, 0.07], [0.19, 0.2, 0.24])),
    ...SIDES.map(side => ball(d.face, [side * lerp(0.115, 0.095, k), -0.17, 0.13], [lerp(0.14, 0.12, k), 0.115, 0.2])),
    tube(d.face, [[0, 0.06, 0.12], [0, 0.0, 0.32], [0, tipY + 0.05, tipZ - 0.13]], [lerp(0.24, 0.22, k), lerp(0.185, 0.165, k), 0.125], 12, 12),
    // Its nose end, lighter and soft, a full upper lip each side.
    ball(d.muzzle, [0, tipY + 0.012, tipZ - 0.12], [0.135, 0.112, 0.112]),
    ...SIDES.map(side => ball(d.muzzle, [side * 0.052, tipY - 0.026, tipZ - 0.095], [0.074, 0.07, 0.082])),
    ball(d.muzzle, [0, tipY - 0.086, tipZ - 0.14], [0.085, 0.05, 0.1]),
  ];
  const front = frontOf(skull), on = surfaceOf(skull);
  // Its topknot, falling over its brow; wool round the back of its head and down its cheeks.
  const brow = lerp(0.3, 0.31, k);
  const knot = ([[0, brow + 0.04, 0.2, 0.15], [-0.14, brow + 0.07, 0.12, 0.14], [0.14, brow + 0.07, 0.12, 0.14], [0, brow + 0.17, 0.05, 0.17], [-0.07, brow - 0.045, 0.27, 0.09], [0.085, brow - 0.025, 0.26, 0.085], [-0.2, brow + 0.02, -0.06, 0.16], [0.2, brow + 0.02, -0.06, 0.16]] as const)
    .map(([x, y, z, r]) => ball(d.wool, [x, y, z], [r * fluff, r * fluff, r * fluff]));
  const ruff = [
    ball(d.wool, [0, 0.06, -0.24], [0.36, 0.36, 0.26]),
    ...SIDES.flatMap(side => [ball(d.wool, [side * 0.29, -0.14, -0.08], [0.12, 0.17, 0.16]), ball(d.wool, [side * 0.22, -0.28, -0.05], [0.13, 0.13, 0.15])]),
  ];
  head.add(...skull, ...knot, ...ruff);

  seatEyes(look, on, { eyes, at: [lerp(0.2, 0.19, k), lerp(0.055, 0.075, k)], turn: lerp(0.6, 0.62, k), coat: d.face, deep: d.deep, lid: d.lid, colour: FACE, proud: lerp(0.06, 0, k) });
  if (stage < 2) for (const side of SIDES) { const p = on([side * 0.2, -0.1, 0.1], [side * 0.72, -0.05, 0.75], 1); head.add(ball(d.rose, [p[0] * 0.95, p[1], p[2] * 0.95], [0.052, 0.036, 0.04])); }

  const nose = mesh(noseGeometry(lerp(0.064, 0.068, k)), d.nose, 0, tipY + 0.042, tipZ - 0.022);
  nose.rotation.x = -0.25; nose.scale.y = 0.82;
  head.add(nose);
  const lay = (x: number, y: number): V3 => [x, y, front(x, y) + 0.007];
  head.add(growsOut(stroke(d.line, [[0, tipY - 0.002, tipZ - 0.008], lay(0, tipY - 0.03), lay(0, tipY - 0.052)], 0.0072, 4)));
  for (const side of SIDES) head.add(growsOut(stroke(d.line, [lay(0, tipY - 0.05), lay(side * 0.034, tipY - 0.064), lay(side * 0.072, tipY - 0.054), lay(side * 0.098, tipY - 0.026)], 0.008, 7)));
  for (const side of SIDES) head.add(carved(ball(d.deep, [side * 0.03, tipY + 0.035, tipZ + 0.028], [0.011, 0.007, 0.02])));

  for (const side of SIDES) {
    const held = group(...lambEar(d, side, o.ears ?? 0.44)), root = group(held);
    held.rotation.set(0.1, side * 0.3, -side * lerp(0.28, 0.16, k));
    root.position.set(side * 0.3, 0.1, -0.1);
    look.ears.push(root);
    head.add(root);
  }
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: new Mouth(head, [0, tipY - 0.07, tipZ - 0.08], 0.055, 10), face, front, on, horns: [[-0.2, 0.36, -0.02], [0.2, 0.36, -0.02]] };
}

/** A leg of it down -Y from its hip at the origin: wool above, short dark hair below, a cloven hoof; `l` long. */
export function lambLeg(d: LambDress, l: number, r: number, o: { wool?: number; band?: boolean } = {}) {
  const foot = hoof(r * 1.16, d.hoof);
  if (o.band) foot.add(cast(collar(r * 1.22, r * 0.6, d.metal, 12).geometry, d.metal).translateY(r * 1.7));
  foot.position.set(0, -l, r * 0.3);
  return group(...(o.wool ? [ball(d.wool, [0, -l * 0.12, 0], [r * o.wool, l * 0.3, r * o.wool])] : []), tube(d.face, [[0, -l * 0.05, 0], [0, -l * 0.46, r * 0.15], [0, -l * 0.86, 0]], [r * 1.5, r * 1.0, r * 1.1], 8, 8), foot);
}

/** Curls standing out of a fleece: balls of wool over a ball of it, `n` of them, as evenly as seeds in a sunflower. `keep` says which. */
export function curls(d: LambDress, at: V3, size: V3, n: number, r: number, keep: (x: number, y: number, z: number) => boolean = () => true, shaded = -0.55) {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, f = Math.sqrt(1 - y * y), x = Math.cos(a) * f, z = Math.sin(a) * f, big = r * (0.86 + ((i * 0.618) % 1) * 0.32);
    return keep(x, y, z) ? ball(y < shaded ? d.shade : d.wool, [at[0] + x * size[0], at[1] + y * size[1], at[2] + z * size[2]], [big, big, big]) : null;
  }).filter(one => one !== null);
}

// ---------------------------------------------------------- clouds in silver

/** A cloud's outline: what can be seen of `circles` [x, y, r] from (0, 0), flat underneath where `foot` says. */
export function cloudLine(circles: ReadonlyArray<readonly [number, number, number]>, n = 44, foot = -Infinity): V2[] {
  return Array.from({ length: n }, (_, i) => {
    const a = Math.PI / 2 - (i / n) * TAU, x = Math.cos(a), y = Math.sin(a);
    let far = 0;
    for (const [cx, cy, r] of circles) { const along = x * cx + y * cy, off = along * along - (cx * cx + cy * cy - r * r); if (off >= 0) far = Math.max(far, along + Math.sqrt(off)); }
    if (y < -1e-3) far = Math.min(far, foot / y);
    return [x * far, y * far] as const;
  });
}
/** The old pictures' cloud: three heads, the middle one highest, two ends that roll under. `w` half its width. */
export const cloudCircles = (w: number) => [[0, w * 0.2, w * 0.5], [-w * 0.52, -w * 0.02, w * 0.4], [w * 0.52, -w * 0.02, w * 0.4], [-w * 0.2, -w * 0.24, w * 0.32], [w * 0.2, -w * 0.24, w * 0.32]] as const;

/** A curl of cloud, in silver: a line wound in from (x, y) to its own middle. */
export function scroll(x: number, y: number, r: number, hand: number, metal: THREE.Material, o: { bend?: Bend; lift?: number; turns?: number; from?: number; wide?: number; steps?: number } = {}) {
  const turns = o.turns ?? 1.35, from = o.from ?? -Math.PI / 2;
  return line(Array.from({ length: 12 }, (_, i) => { const t = i / 11, a = from + hand * t * turns * TAU, far = r * (1 - t * 0.86); return [x + Math.cos(a) * far, y + Math.sin(a) * far] as const; }), o.wide ?? r * 0.17, r * 0.16, metal, { bend: o.bend, lift: o.lift, steps: o.steps ?? 14 });
}

/** A cloud of silver for a shoulder or a shield, facing +Z, curls on it. */
export function silverCloud(w: number, d: LambDress, o: { bend?: Bend; thick?: number; colour?: number; n?: number; /** How many of its heads are curled, and whether it has a rim: a small one needs neither. */ curls?: 0 | 1 | 3; rim?: boolean } = {}) {
  const outline = cloudLine(cloudCircles(w), o.n ?? 32), thick = o.thick ?? w * 0.17, lift = thick * 0.92;
  return group(
    plate(outline, thick, d.metal, { bend: o.bend, middle: [0, 0], colour: o.colour }), ...(o.rim === false ? [] : [edge(outline, w * 0.04, thick * 0.6, d.metal, { bend: o.bend, ridge: true })]),
    ...([[0, 0.26, 0.28, 1], [-0.52, 0, 0.23, 1], [0.52, 0, 0.23, -1]] as const).slice(0, o.curls ?? 3).map(([x, y, r, hand]) => scroll(w * x, w * y, w * r, hand, d.metal, { bend: o.bend, lift: lift * (x ? 0.9 : 1), steps: 10 })),
  );
}

/** A bolt of lightning cut from one stone, `h` from point to point, its point down, facing +Z and -Z. */
export function boltStone(h: number, d: LambDress, o: { thick?: number; wide?: number } = {}) {
  const w = h * (o.wide ?? 0.36), thick = o.thick ?? h * 0.07;
  const outline: V2[] = [[0.1 * w, h * 0.5], [0.92 * w, h * 0.5], [0.4 * w, h * 0.12], [0.94 * w, h * 0.12], [-0.46 * w, -h * 0.5], [-0.06 * w, -h * 0.05], [-0.6 * w, -h * 0.05]];
  const one = cutStone(outline, thick, { middle: [0.16 * w, h * 0.06], cuts: [[0.7, 0.7], [0.3, 1]] });
  return group(mesh(one, d.bolt));
}

/** What it stands on: a cloud, its heads rolled, blue in its shade. Its own stuff, no part of the lamb. */
export function cloudStuff(colour: number, o: { scale?: number; turns?: number } = {}) {
  return coatMaterial(real(phys(colour, { roughness: 0.95, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xdfeaff), emissive: 0xffffff, emissiveIntensity: 0.8 }), {
    skin: { kind: "fleece", tint: 0x9db2e6, glow: 0xe6efff, pupil: [o.turns ?? 2.4, 0.25], scale: o.scale, flow: [0.9, -0.3, 0.2] },
  }), false);
}

/** Light running through its wool: a crooked line on it, branching. */
export function sparks(points: readonly V3[], r: number, light: THREE.Material) {
  return bake(group(...points.slice(1).map((p, i) => {
    const a = new THREE.Vector3(...points[i]), b = new THREE.Vector3(...p), g = shapes.cylinder(r * (1 - (i + 1) / points.length * 0.8), r * (1 - i / points.length * 0.8), a.distanceTo(b) + r, 5, 1, true);
    g.deleteAttribute("uv");
    const one = mesh(g, light);
    one.position.copy(a).lerp(b, 0.5); one.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.sub(a).normalize());
    return one;
  })));
}
