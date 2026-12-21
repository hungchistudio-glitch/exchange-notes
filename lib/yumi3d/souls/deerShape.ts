import * as THREE from "three";

import type { EyeStage } from "../forms/eyes";
import { bake, group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { carved, growsIn, growsOut } from "../skin/field";
import { animal } from "./creatures";
import { ball, eyeball, fox, frontOf, insideOf, leaf, lock, noseGeometry, stroke, tube, type FoxEyes, type FoxHead, type V3 } from "./foxShape";
import { sheet } from "./insectShape";
import { blush, jade, leaf as leafOf, through } from "./leafShape";
import { hash, TAU } from "./soul";
import { painted, type Stain } from "./woodShape";

/* =========================================================
   The fawn, sculpted (Chi, 2026-12-15: 照這個水準做 · 木 漆木鎏金).

   What it was: a ball with a ball for a nose, eyes looking straight ahead,
   two flattened balls for ears.

   What a deer is: a wedge of a face, narrow across and long to a broad wet
   nose; large dark eyes at its sides, long lashes over them, white fur round
   its muzzle and down its throat; ears like leaves, held out to
   either side; legs no thicker than a twig, on two toes each; a back with
   plum blossoms on it (梅花鹿), a white scut. And its antlers are a tree's:
   they are of the same cherry wood as what it wears, and they flower.

   Its face is Chi's own dog's (Chi, 2026-12-16: 可以讓小鹿的臉更像我的狗的臉，
   但要保持小鹿的型): chocolate, a white blaze from its crown down between its
   eyes into an all white muzzle, a cream spot for a brow over each eye, tan
   on its cheeks, a liver nose, wide dark wet eyes looking up. The build under
   them is the deer's: its wedge, its ears, its antlers, its plum blossoms.

   Head units as the fox's (foxShape.ts). forms/fawn.ts dresses it.
   ========================================================= */

export type DeerCoat = { fur: number; pale: number; dark: number; leg: number; /** Its face, the rings round its eyes, its brows and its cheeks. */ face: number; mask: number; brow: number; tan: number; nose: number };
export const DEER: DeerCoat = { fur: 0xa9602e, pale: 0xfff4e6, dark: 0x5a2e18, leg: 0x643519, face: 0x6b3c24, mask: 0x4a2717, brow: 0xf0cf9c, tan: 0xbe8a58, nose: 0x6b3a33 };

/** Its eyes as it grows: a fawn's, nearly all pupil, then the brown in them, warmer each time. */
export const DEER_EYES: Record<0 | EyeStage, FoxEyes> = {
  0: { size: 0.13, iris: 0x5c3218, deep: 0x160904, pupil: [0.72, 0.7], lid: -0.08, slant: -0.05, lit: 0.36, low: -0.1 },
  1: { size: 0.128, iris: 0x64371a, deep: 0x180a04, pupil: [0.7, 0.68], lid: -0.07, slant: -0.05, lit: 0.37, low: -0.09, fine: 0.9 },
  2: { size: 0.122, iris: 0x6c3c1c, deep: 0x1a0b05, pupil: [0.68, 0.65], lid: -0.06, slant: -0.04, lit: 0.38, low: -0.08, fine: 0.85 },
  3: { size: 0.118, iris: 0x74401e, deep: 0x1e0d05, pupil: [0.66, 0.62], lid: -0.05, slant: -0.03, lit: 0.4, low: -0.07, fine: 0.85 },
  4: { size: 0.12, iris: 0x8a4e26, deep: 0x260f06, pupil: [0.63, 0.59], lid: -0.04, slant: -0.02, lit: 0.46, low: -0.06, fine: 0.85 },
};

const SIDES = [-1, 1] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const turned = <T extends THREE.Object3D>(object: T, x: number, y = 0, z = 0): T => { object.rotation.set(x, y, z); return object; };

type DeerHeadLook = { coat: DeerCoat; eyes: FoxEyes; /** 0 a fawn .. 1 grown. */ grown: number; ears: number; calm?: number };

/** An ear from its root at the origin, up +Y, open to +Z: a leaf, narrow at its foot, its hollow pale with long hair. */
function deerEar(coat: DeerCoat, h: number, side: number) {
  const shell = leaf(fox(coat.face, 0.5), [[0, -0.08], [0.075, -0.06], [0.1, 0.02], [0.142, h * 0.24], [0.16, h * 0.44], [0.142, h * 0.66], [0.085, h * 0.86], [0.03, h * 0.97], [0, h]], 0.44);
  const cup = carved(leaf(fox(0xc98a72, 0.3), [[0, 0.02], [0.058, 0.04], [0.1, h * 0.24], [0.118, h * 0.44], [0.1, h * 0.64], [0.05, h * 0.82], [0, h * 0.9]], 0.6));
  cup.position.set(0, 0.015, 0.08);
  const hair = fox(coat.brow, 0.6);
  const tufts = [
    lock(hair, [-side * 0.05, 0.0, 0.045], [-side * 0.064, h * 0.52, 0.07], 0.046, [0, 0, 0.014], 0.36),
    lock(hair, [side * 0.03, -0.01, 0.05], [side * 0.05, h * 0.4, 0.07], 0.042, [0, 0, 0.014], 0.36),
  ];
  const bristle = phys(new THREE.Color(coat.brow).lerp(new THREE.Color(0xffffff), 0.3), { roughness: 0.72, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff) });
  const hairs = bake(group(...Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, odd = hash(i * 3 + 1) - 0.5, two = hash(i * 5 + 2) - 0.5, long = h * (0.46 - Math.abs(t - 0.35) * 0.3) * (0.86 + odd * 0.5);
    const root: V3 = [side * (-0.07 + t * 0.14), h * (0.1 + two * 0.08), 0.05], end: V3 = [root[0] + side * (t - 0.5) * 0.07, root[1] + long, 0.08 + odd * 0.05];
    const one = taperedTube(new THREE.CatmullRomCurve3([root, [(root[0] + end[0]) / 2, root[1] + long * 0.5, 0.1 + two * 0.02], end].map(p => new THREE.Vector3(...(p as [number, number, number])))), u => 0.008 * (1 - u * u * 0.94), 4, 3);
    one.deleteAttribute("uv");
    return mesh(one, bristle);
  })));
  return group(shell, cup, ...tufts.map(growsIn), growsOut(hairs));
}

/** The deer's head. Its antlers are `antlers`, which a form puts on it. */
export function deerHeadShape(o: DeerHeadLook): FoxHead {
  const { coat, grown: k } = o;
  const look = animal({ fur: coat.fur, pale: coat.pale, ears: "none", muzzle: 0, eye: o.eyes.size, wide: 1, calm: o.calm });
  const head = look.head;
  for (const child of [...head.children]) if (child instanceof THREE.Mesh) { head.remove(child); child.geometry.dispose(); }

  const fur = fox(coat.face, 0.62), short = fox(coat.face, 0.36), cream = fox(coat.pale, 0.5), chin = fox(coat.pale, 0.34), mask = fox(coat.mask, 0.3), brow = fox(coat.brow, 0.4), tan = fox(coat.tan, 0.46);
  const tipZ = lerp(0.6, 0.68, k), tipY = lerp(-0.1, -0.125, k);

  // A wedge: broad over its eyes, drawn in to its muzzle, its jaw light.
  const skull = [
    ball(fur, [0, 0.09, -0.06], [lerp(0.4, 0.365, k), lerp(0.4, 0.365, k), 0.4]),
    ...SIDES.map(side => ball(fur, [side * 0.17, 0.0, 0.07], [0.19, 0.2, 0.25])),
    ...SIDES.map(side => ball(fur, [side * 0.135, -0.16, 0.09], [0.155, 0.11, 0.21])),
    ball(cream, [0, -0.2, 0.04], [0.17, 0.12, 0.2]),
  ];
  const face = [
    tube(short, [[0, lerp(0.09, 0.12, k), lerp(0.08, 0.16, k)], [0, 0.07, lerp(0.35, 0.38, k)], [0, 0.03, lerp(0.42, 0.46, k)]], [lerp(0.17, 0.19, k), 0.142, 0.118], 12),
    // Its muzzle, white all round.
    tube(chin, [[0, 0.0, lerp(0.41, 0.46, k)], [0, -0.016, lerp(0.46, 0.52, k)], [0, -0.03, lerp(0.5, 0.57, k)]], [lerp(0.112, 0.12, k), lerp(0.116, 0.12, k), 0.108], 12),
    tube(chin, [[0, -0.1, 0.22], [0, -0.11, lerp(0.4, 0.45, k)], [0, tipY, tipZ - 0.1], [0, tipY, tipZ - 0.045]], [lerp(0.122, 0.145, k), lerp(0.106, 0.118, k), 0.102, 0.078], 12),
    ...SIDES.map(side => ball(chin, [side * 0.052, tipY - 0.03, tipZ - 0.12], [0.074, 0.07, 0.1])),
    ball(chin, [0, tipY - 0.084, tipZ - 0.16], [0.076, 0.048, 0.1]),
  ];
  head.add(...skull, ...face);
  const front = frontOf([...skull, ...face]);
  /* A mark in its coat at (x, y) of its face, `w` by `h` across: a ball most of
     it sunk, thick enough to be one skin with it, so that its cap is the mark. */
  const mark = (material: THREE.Material, x: number, y: number, w: number, h: number, roll = 0) => {
    const e = 0.02, out = new THREE.Vector3(-(front(x + e, y) - front(x - e, y)) / (2 * e), -(front(x, y + e) - front(x, y - e)) / (2 * e), 1).normalize(), deep = Math.max(w, h) * 1.3;
    const one = ball(material, [x - out.x * deep * 0.64, y - out.y * deep * 0.64, front(x, y) - out.z * deep * 0.64], [w * 1.4, h * 1.4, deep]);
    one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
    return one;
  };
  // The blaze: from its crown, narrow between its eyes, opening into its muzzle.
  const blaze = ([[0.37, 0.016], [0.31, 0.034], [0.22, 0.038], [0.13, 0.034], [0.07, 0.048], [0.03, 0.08]] as const).map(([y, r], i) => ({ p: [0, y, front(0, y) - r * (i ? 0.56 : 1.5)] as V3, r }));
  head.add(tube(chin, blaze.map(one => one.p), blaze.map(one => one.r), 10));

  // Eyes out at its sides, looking a little forward, each in a ring of white.
  const s = o.eyes.size, ex = lerp(0.268, 0.25, k), ey = lerp(0.04, 0.05, k), out = 0.46, liner = fox(0x24120b, 0.14), wet = fox(0xb98272, 0.14);
  look.eyes.forEach((eye, i) => {
    const side = i ? 1 : -1, tilt = side * o.eyes.slant, z = front(ex, ey), away: V3 = [side * Math.sin(out), 0, Math.cos(out)];
    for (const child of [...eye.children]) { eye.remove(child); child.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose(); }); }
    const here = (x: number, y: number, deep: number): V3 => [side * ex - away[0] * deep + side * Math.cos(out) * x, ey + y, z - away[2] * deep - Math.sin(out) * x];
    eye.position.set(...here(0, 0, s * 0.8));
    eye.rotation.y = side * out;
    eye.add(eyeball(o.eyes, side, coat.face, real(std(coat.mask, 0, 0.82), { skin: { kind: "down", scale: 0.0052, depth: 0.3, flow: [side * 0.8, 0.6, 0] } })));
    head.add(
      turned(carved(ball(liner, here(s * 0.1, -s * 0.04, s * 0.2), [s * 0.78, s * (0.6 - o.eyes.lid * 0.5), s * 0.98])), 0, side * out, tilt),
      // Dark round it, a little bare rose skin along its lower lid.
      turned(ball(mask, here(0, -s * 0.02, s * 0.5), [s * 1.22, s * 1.12, s * 0.62]), 0, side * out, tilt),
      turned(ball(wet, here(s * 0.04, -s * 0.3, s * 0.42), [s * 1.0, s * 0.62, s * 0.6]), 0, side * out, tilt),
      // A cream spot for a brow, its inner end the higher: it asks.
      mark(brow, side * (ex - s * 0.62), ey + s * 1.3, lerp(0.05, 0.043, k), lerp(0.041, 0.034, k), -side * 0.5),
      // Tan over its cheek, from the corner of its mouth up and back.
      mark(tan, side * 0.155, -0.105, 0.07, 0.042, side * 0.5),
      mark(tan, side * 0.235, -0.065, 0.06, 0.04, side * 0.6),
    );
    // Lashes, off the outer half of its upper lid.
    const lash = std(0x160c08, 0, 0.5);
    head.add(growsOut(bake(group(...[0, 1, 2].map(n => {
      const a = 0.72 + n * 0.28, root = here(Math.sin(a) * s * 0.96, Math.cos(a) * s * 0.66, s * 0.1), end = here(Math.sin(a) * s * (1.46 - n * 0.02), Math.cos(a) * s * 0.84 + s * 0.2, -s * 0.12);
      const hair = taperedTube(new THREE.CatmullRomCurve3([root, [(root[0] + end[0]) / 2, (root[1] + end[1]) / 2 - s * 0.08, (root[2] + end[2]) / 2 + s * 0.05], end].map(p => new THREE.Vector3(...(p as [number, number, number])))), t => 0.0085 * (1 - t * 0.85), 4, 3);
      hair.deleteAttribute("uv");
      return mesh(hair, lash);
    })))));
  });

  const leather = real(phys(coat.nose, { roughness: 0.28, clearcoat: 0.85, clearcoatRoughness: 0.16 }), { skin: { kind: "nose", scale: 0.0034, depth: 0 } });
  const nose = mesh(noseGeometry(lerp(0.077, 0.076, k)), leather, 0, tipY + 0.036, tipZ - 0.022);
  nose.rotation.x = -0.3;
  // A fawn with no mouth says its words with its nose (hatchlings.ts, buildForestFawn).
  nose.userData.nose = true;
  head.add(nose);
  const lip = std(0x55302a, 0, 0.6), on = (x: number, y: number): V3 => [x, y, front(x, y) + 0.008];
  head.add(stroke(lip, [[0, tipY - 0.02, tipZ - 0.016], on(0, tipY - 0.048), on(0, tipY - 0.068)], 0.0068, 4));
  for (const side of SIDES) head.add(stroke(lip, [on(0, tipY - 0.066), on(side * 0.034, tipY - 0.082), on(side * 0.07, tipY - 0.074), on(side * 0.094, tipY - 0.05)], 0.0075, 7));

  for (const side of SIDES) {
    // `live` turns an ear to nothing when it is still, so how it is held is inside it.
    const held = turned(deerEar(coat, o.ears, side), -0.12, side * 0.16, -side * 1.14), root = group(held);
    root.position.set(side * lerp(0.31, 0.285, k), lerp(0.26, 0.25, k), -0.07);
    look.ears.push(root);
    head.add(root);
  }
  return { look, nose: [0, tipY, tipZ], mouth: [0, tipY - 0.086, tipZ - 0.1], brow: [0, 0.27, 0.3], face: front };
}

// ------------------------------------------------------------- what it is of

/** Cherry wood, polished and lacquered: its armour, its antlers. */
export const CHERRY = 0x8e3d22, HEARTWOOD = 0xc07a44, BARK = 0x5a2a1a;
/** Its blossoms: deep at the claw, nearly white at the edge. */
const SAKURA = through(0xc01f58, 0xff6c9c, 0xffa2c0, 0xffcedd);
/** The flesh of a petal. */
export const petalSkin = (lit = 0.82) => jade({ gold: 0xffd9a0, gilded: 0.12, lit });

/** One petal of it from its claw at the origin, up +Y, its face to +Z: broad, and notched at its end, as a cherry's is. */
export const sakuraPetal = (r: number, material: THREE.Material, seed = 0, fine = false) => mesh(sheet({
  rows: fine ? 5 : 3, cols: fine ? 4 : 2, picture: 2, seed, out: [0, 0, 1], colour: SAKURA,
  at: (t, v) => {
    const half = r * 0.53 * (0.2 + 0.8 * Math.sin(Math.min(1, t * 1.42) * Math.PI * 0.5)) * (t > 0.67 ? 1 - ((t - 0.67) / 0.33) ** 2 * 0.36 : 1);
    return [v * half, r * t * (1 - 0.2 * Math.max(0, t - 0.6) * 2.5 * (1 - Math.abs(v)) - 0.04 * v * v), r * (0.2 * Math.sin(t * Math.PI * 0.8) * (0.4 + v * v * 0.8) - 0.1 * t ** 3)];
  },
}), material);

/** A cherry blossom looking along +Z, gold at its heart. */
export function sakura(r: number, petals: THREE.Material, heart: THREE.Material, o: { open?: number; seed?: number; fine?: boolean } = {}) {
  const middle = mesh(shapes.icosahedron(r * 0.2, 0).deleteAttribute("uv"), heart, 0, 0, r * 0.1);
  return group(...Array.from({ length: 5 }, (_, i) => turned(group(turned(sakuraPetal(r, petals, i + (o.seed ?? 0), o.fine), (1 - (o.open ?? 0.84)) * 1.35)), 0, 0, (i / 5) * TAU)), middle);
}
/** A leaf of the cherry, young. */
export const sprig = (length: number, material: THREE.Material, seed = 0) => leafOf({ length, width: length * 0.46, broad: 0.46, fold: 0.22, curl: 0.12, rows: 4, cols: 2, seed, colour: blush(0x3a7a34, 0xa4d860) }, material);

/** A limb of wood through `points`, its bark darker where it is old. */
export function bough(points: readonly V3[], r: number, material: THREE.Material, o: { segments?: number; around?: number; tip?: number; young?: number; old?: number; knots?: number } = {}) {
  const line = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), segments = o.segments ?? 8, around = o.around ?? 5, tip = o.tip ?? 0.4, knots = o.knots ?? 0;
  const g = taperedTube(line, t => r * (1 - t * (1 - tip)) * (1 + (knots ? 0.16 * Math.sin(t * knots * TAU) : 0)), segments, around);
  const old = new THREE.Color(o.old ?? BARK), young = new THREE.Color(o.young ?? CHERRY), per = around + 1;
  let i = 0;
  const stain: Stain = (_x, _y, _z, out) => { const t = Math.floor(i / per) / segments; i += 1; out.copy(old).lerp(young, Math.min(1, t * 1.2)); };
  return mesh(painted(g, stain), material);
}

export type Tine = { tip: V3; /** Which way it points. */ way: V3; big: boolean };
type Fork = readonly [t: number, dx: number, dy: number, dz: number, r: number];
const FORKS: Record<0 | EyeStage, readonly Fork[]> = {
  0: [[0.3, -0.1, 0.24, 0.1, 0.62], [0.66, 0.22, 0.14, 0.04, 0.6]],
  1: [[0.3, -0.1, 0.26, 0.1, 0.62], [0.64, 0.24, 0.16, 0.04, 0.6]],
  2: [[0.1, 0.04, 0.16, 0.24, 0.55], [0.34, -0.14, 0.3, 0.1, 0.62], [0.6, 0.28, 0.14, 0.04, 0.6], [0.82, -0.12, 0.2, 0.08, 0.6]],
  3: [[0.1, 0.05, 0.16, 0.28, 0.55], [0.32, -0.14, 0.32, 0.12, 0.62], [0.52, 0.32, 0.12, 0.06, 0.62], [0.7, -0.15, 0.26, 0.08, 0.6], [0.86, 0.2, 0.18, -0.02, 0.6]],
  4: [[0.08, 0.1, 0.18, 0.3, 0.6], [0.24, -0.16, 0.36, 0.14, 0.64], [0.38, 0.42, 0.14, 0.08, 0.66], [0.52, -0.2, 0.36, 0.06, 0.62], [0.66, 0.42, 0.22, 0.0, 0.62], [0.8, -0.16, 0.34, 0.1, 0.6], [0.92, 0.26, 0.26, 0.04, 0.6]],
};

/**
 * Its antlers, in head units, `q` how tall: a main beam out, back and up, its
 * tines off it, and at the last form twigs off every tine, as a tree grows.
 * Returns the wood, baked, and where each tip is.
 */
export function antlers(stage: 0 | EyeStage, q: number, material: THREE.Material, r: number, o: { young?: number } = {}) {
  const parts: THREE.Object3D[] = [], tines: Tine[] = [], tree = stage === 4;
  for (const side of SIDES) {
    const beam: V3[] = [[side * 0.13, 0.34, -0.02], [side * (0.13 + 0.09 * q), 0.36 + 0.22 * q, -0.02 - 0.06 * q], [side * (0.13 + 0.28 * q), 0.36 + 0.44 * q, -0.02 - 0.06 * q], [side * (0.13 + 0.37 * q), 0.36 + 0.72 * q, -0.01], [side * (0.13 + 0.31 * q), 0.36 + 0.98 * q, 0.04]];
    const line = new THREE.CatmullRomCurve3(beam.map(p => new THREE.Vector3(...p)), false, "centripetal");
    parts.push(bough(beam, r, material, { segments: stage > 1 ? 14 : 10, around: stage > 1 ? 7 : 6, tip: 0.34, knots: 5, young: o.young }));
    const end = line.getPointAt(1), way = line.getTangentAt(1);
    tines.push({ tip: [end.x, end.y, end.z], way: [way.x, way.y, way.z], big: true });
    for (const [t, dx, dy, dz, thin] of FORKS[stage]) {
      const p = line.getPointAt(t), k = q * (tree ? 0.94 : 1), tip: V3 = [p.x + side * dx * k, p.y + dy * k, p.z + dz * k], here = r * (1 - t * 0.66) * thin;
      const mid: V3 = [lerp(p.x, tip[0], 0.56), lerp(p.y, tip[1], 0.36), lerp(p.z, tip[2], 0.6)];
      parts.push(bough([[p.x, p.y, p.z], mid, tip], here, material, { segments: 6, around: 5, tip: 0.4, young: o.young, old: 0x6a3220 }));
      tines.push({ tip, way: [side * dx, dy + 0.1, dz], big: true });
      if (tree) for (const turn of [-1, 1]) {
        const from: V3 = [lerp(mid[0], tip[0], 0.4), lerp(mid[1], tip[1], 0.4), lerp(mid[2], tip[2], 0.4)], twig: V3 = [from[0] + side * (dx * 0.35 + turn * dy * 0.46) * k, from[1] + (dy * 0.42 - turn * Math.abs(dx) * 0.4 + 0.05) * k, from[2] + (turn > 0 ? 0.12 : -0.05) * k];
        parts.push(bough([from, [(from[0] + twig[0]) / 2, (from[1] + twig[1]) / 2 - 0.012, (from[2] + twig[2]) / 2], twig], here * 0.55, material, { segments: 3, around: 4, tip: 0.45, young: o.young, old: 0x7a3c24 }));
        tines.push({ tip: twig, way: [side * turn, 0.5, 0.2], big: false });
      }
    }
  }
  return { wood: bake(group(...parts)), tines };
}

/** What flowers at the end of a tine: a blossom looking out past its tip, one or two smaller by it, a leaf or two. */
export function flowering(one: Tine, r: number, petals: THREE.Material, heart: THREE.Material, green: THREE.Material, seed: number, o: { by?: number; leaves?: number } = {}) {
  const by = o.by ?? 1, leaves = o.leaves ?? 1, cluster = group(), [wx, wy] = one.way;
  const main = sakura(r, petals, heart, { seed });
  main.rotation.set(-0.1 - Math.max(0, wy) * 0.3 + (hash(seed) - 0.5) * 0.4, Math.sign(wx || 1) * 0.3 + (hash(seed + 3) - 0.5) * 0.5, hash(seed + 7) * 2);
  main.position.z = r * 0.16;
  cluster.add(main);
  for (let i = 0; i < by; i += 1) {
    const a = hash(seed * 1.7 + i * 5) * TAU, small = sakura(r * (0.62 + hash(seed + i) * 0.16), petals, heart, { seed: seed + i + 2, open: 0.66 });
    small.position.set(Math.cos(a) * r * 1.02, Math.sin(a) * r * 0.9, -r * 0.1);
    small.rotation.set(-Math.sin(a) * 0.6, Math.cos(a) * 0.6, a * 2);
    cluster.add(small);
  }
  for (let i = 0; i < leaves; i += 1) {
    const green1 = sprig(r * 1.25, green, seed + i), a = hash(seed * 2.3 + i * 3) * TAU;
    green1.position.z = -r * 0.1;
    green1.rotation.set(0.3, 0, a);
    cluster.add(green1);
  }
  cluster.position.set(...one.tip);
  return cluster;
}

// ---------------------------------------------------------------- its body

/** A hoof, its sole at the origin, its two toes to +Z. */
export function hoof(r: number, horn: THREE.Material, band?: THREE.Material) {
  const toe = (side: number) => {
    const g = shapes.cylinder(r * 0.5, r * 0.66, r * 1.5, 8, 1);
    g.deleteAttribute("uv");
    const at = g.attributes.position as THREE.BufferAttribute;
    // Drawn out to a point in front, upright behind, flat where the two meet.
    for (let i = 0; i < at.count; i += 1) {
      const x = at.getX(i), y = at.getY(i), z = at.getZ(i), low = 0.5 - y / (r * 1.5);
      at.setXYZ(i, x * 0.74 * (x * side < 0 ? 0.62 : 1) * (z > 0 ? 0.86 : 1), y + r * 0.75, z * (z > 0 ? 1.1 + low * 0.5 : 0.95) + low * r * 0.12);
    }
    g.computeVertexNormals();
    return turned(mesh(g, horn, side * r * 0.4, 0, 0), 0, side * 0.08);
  };
  const dew = SIDES.map(side => { const one = mesh(shapes.cone(r * 0.2, r * 0.42, 5).deleteAttribute("uv"), horn, side * r * 0.34, r * 1.75, -r * 0.74); one.rotation.x = Math.PI + 0.5; return one; });
  const ring = band ? [mesh(shapes.torus(r * 0.84, r * 0.15, 4, 12).deleteAttribute("uv"), band, 0, r * 1.58, 0)] : [];
  ring.forEach(one => { one.rotation.x = Math.PI / 2; });
  return bake(group(toe(-1), toe(1), ...dew, ...ring));
}
export const horn = () => phys(0x2c1a14, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });

/** Where the side `side` of a body is at (y, z), found by walking in from outside along X, and the way it faces there: for what is laid on it. */
export function onFlank(parts: readonly THREE.Mesh[], side: number) {
  const inside = insideOf(parts);
  const at = (y: number, z: number) => {
    let x = 1.2;
    while (x > 0 && !inside(side * x, y, z)) x -= 0.02;
    for (let step = 0.01; step > 0.001; step /= 2) x += inside(side * x, y, z) ? step : -step;
    return side * x;
  };
  return (y: number, z: number): { at: V3; out: THREE.Vector3 } => {
    const e = 0.03, x = at(y, z), dy = (at(y + e, z) - at(y - e, z)) / (2 * e), dz = (at(y, z + e) - at(y, z - e)) / (2 * e);
    return { at: [x, y, z], out: new THREE.Vector3(1, -dy, -dz).multiplyScalar(side).normalize() };
  };
}
/** The same for what faces the reader: (x, y) in, the point and the way it faces out. */
export function onFront(parts: readonly THREE.Mesh[]) {
  const z = frontOf(parts), e = 0.004;
  return (x: number, y: number): { at: V3; out: THREE.Vector3 } => {
    const here = z(x, y), dx = (z(x + e, y) - z(x - e, y)) / (2 * e), dy = (z(x, y + e) - z(x, y - e)) / (2 * e);
    return { at: [x, y, here], out: new THREE.Vector3(-dx, -dy, 1).normalize() };
  };
}
/** A plum blossom on its coat (梅花鹿): a round of pale fur, one skin with it, at `at`, facing `out`. */
export function dapple(material: THREE.Material, at: V3, out: THREE.Vector3, r: number) {
  // A ball nearly all sunk in it, so that it is thick enough to be one skin with it: what shows is its cap, `r` across.
  const R = r * 1.4, deep = R * 0.7, one = ball(material, [at[0] - out.x * deep, at[1] - out.y * deep, at[2] - out.z * deep], [R, R * 0.9, R]);
  one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out);
  return one;
}
