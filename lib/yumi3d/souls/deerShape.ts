import * as THREE from "three";

import type { EyeStage } from "../forms/eyes";
import { bake, group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { coatSpot, faceMarked } from "../realism/faceMarks";
import { carved, growsOut } from "../skin/field";
import { animal } from "./creatures";
import { ball, eyeball, fox, frontOf, HAIR, insideOf, leaf, noseGeometry, stroke, tube, type FoxEyes, type FoxHead, type V3 } from "./foxShape";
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

   Its face is Honey's, Chi's own dog (Chi, 2026-12-16: 可以讓小鹿的臉更像我的狗
   的臉，但要保持小鹿的型; 2026-12-26, from nine photographs: 將小鹿的臉特徵做的更像
   Honey · 身體要同一顏色). Dark chocolate, its body too, in all five forms; a
   white line no wider than a few hairs from its crown down between its eyes,
   opening only below them into a white muzzle; a cream almond close over the
   inner half of each eye; cream and tan from the corner of its mouth up behind
   its eye, a darker patch left round the eye itself; amber eyes, no bigger
   than a dog's; a broad liver nose with nostrils; long hair falling from its
   ears, off its cheeks and down its chest, which is white. The build under
   them is the deer's: its wedge, its leaf ears, its antlers, its plum blossoms.

   Head units as the fox's (foxShape.ts). forms/fawn.ts dresses it.
   ========================================================= */

export type DeerCoat = { /** Its face and all its body. */ fur: number; pale: number; /** Round its eyes. */ dark: number; brow: number; tan: number; nose: number };
export const DEER: DeerCoat = { fur: 0x54352a, pale: 0xfff7ec, dark: 0x3a221a, brow: 0xe8c795, tan: 0xc08d5c, nose: 0x472a26 };

/** Its eyes as it grows: Honey's, brown with light in them. A fawn's are the larger, its pupils wide. */
export const DEER_EYES: Record<0 | EyeStage, FoxEyes> = {
  0: { size: 0.112, iris: 0x70411f, deep: 0x26100a, pupil: [0.6, 0.58], lid: 0.03, slant: 0.1, lit: 0.36 },
  1: { size: 0.107, iris: 0x72421f, deep: 0x26100a, pupil: [0.58, 0.55], lid: 0.04, slant: 0.1, lit: 0.36, fine: 0.9 },
  2: { size: 0.101, iris: 0x754421, deep: 0x28110a, pupil: [0.55, 0.52], lid: 0.06, slant: 0.11, lit: 0.37, fine: 0.85 },
  3: { size: 0.098, iris: 0x794822, deep: 0x2a130a, pupil: [0.53, 0.5], lid: 0.07, slant: 0.11, lit: 0.38, fine: 0.85 },
  4: { size: 0.099, iris: 0x855026, deep: 0x2e150a, pupil: [0.51, 0.48], lid: 0.07, slant: 0.12, lit: 0.42, fine: 0.85 },
};

const SIDES = [-1, 1] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const turned = <T extends THREE.Object3D>(object: T, x: number, y = 0, z = 0): T => { object.rotation.set(x, y, z); return object; };

type DeerHeadLook = { coat: DeerCoat; eyes: FoxEyes; /** 0 a fawn .. 1 grown. */ grown: number; ears: number; calm?: number };

/** Long hair, darker at its root than where it ends. All of a head's is of one stuff, its colours in its points. */
export type Hair = { material: THREE.Material; root: THREE.Color; tip: THREE.Color };
export const hairStuff = () => phys(0xffffff, { side: THREE.DoubleSide, vertexColors: true, roughness: 0.72, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x9a7a64) });
export const hairOf = (material: THREE.Material, root: THREE.ColorRepresentation, tip: THREE.ColorRepresentation): Hair => ({ material, root: new THREE.Color(root), tip: new THREE.Color(tip) });
/**
 * A hair, from `from` to `to`, bowed by `sag`: a ribbon that ends in a point,
 * five triangles. As round tubes a head's four hundred came to twelve
 * thousand, and a piece with that much on it gets no skin (skin/index.ts).
 */
function strand(from: V3, to: V3, r: number, sag: V3, look: Hair) {
  const a = new THREE.Vector3(...from), c = new THREE.Vector3(...to), b = a.clone().add(c).multiplyScalar(0.5).add(new THREE.Vector3(...sag));
  const line = new THREE.QuadraticBezierCurve3(a, b.multiplyScalar(2).addScaledVector(a, -0.5).addScaledVector(c, -0.5), c);
  const at: number[] = [], out: number[] = [], shade: number[] = [], index: number[] = [], rows = 3, c0 = new THREE.Color(), p = new THREE.Vector3(), way = new THREE.Vector3(), over = new THREE.Vector3(), up = new THREE.Vector3(), front = new THREE.Vector3(0, 0.25, 1).normalize();
  for (let i = 0; i <= rows; i += 1) {
    const u = i / rows, w = r * (1 - u * u);
    line.getPoint(u, p); line.getTangent(u, way);
    over.crossVectors(way, front).normalize(); up.crossVectors(over, way).normalize();
    for (const k of i < rows ? [-1, 1] : [0]) { at.push(p.x + over.x * w * k, p.y + over.y * w * k, p.z + over.z * w * k); const n = up.clone().addScaledVector(over, k * 0.5).normalize(); out.push(n.x, n.y, n.z); c0.copy(look.root).lerp(look.tip, u * u); shade.push(c0.r, c0.g, c0.b); }
    if (i < rows - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    else if (i < rows) index.push(i * 2, i * 2 + 1, i * 2 + 2);
  }
  const one = new THREE.BufferGeometry();
  one.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  one.setAttribute("normal", new THREE.Float32BufferAttribute(out, 3));
  one.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
  one.setIndex(index);
  return mesh(one, look.material);
}
/** Hairs that leave together and end together, as long hair falls: `n` of them, `wide` apart at their roots. */
export function sheaf(look: Hair, from: V3, to: V3, wide: V3, n: number, r: number, sag: V3, seed: number) {
  return Array.from({ length: n }, (_, i) => {
    const a = hash(seed + i * 7) - 0.5, b = hash(seed + i * 11 + 3) - 0.5, c = hash(seed + i * 13 + 5), far = 0.72 + c * 0.38;
    const root: V3 = [from[0] + a * wide[0] * 2, from[1] + b * wide[1] * 2, from[2] + (c - 0.5) * wide[2] * 2];
    const end = [0, 1, 2].map(k => root[k] + (to[k] - from[k]) * far - (root[k] - from[k]) * 0.72 + (k === 2 ? a : b) * 0.018) as unknown as V3;
    return strand(root, end, r * (0.8 + c * 0.4), sag, look);
  });
}
/**
 * An ear from its root at the origin, up +Y, open to +Z: a leaf, narrow at its
 * foot, its hollow pale with long hair. Off its lower edge falls Honey's: long,
 * chocolate, lighter where it ends.
 */
function deerEar(coat: DeerCoat, h: number, side: number, stuff: THREE.Material) {
  const shell = leaf(fox(coat.fur, 0.7, HAIR.ear), [[0, -0.08], [0.075, -0.06], [0.1, 0.02], [0.142, h * 0.24], [0.16, h * 0.44], [0.144, h * 0.66], [0.102, h * 0.86], [0.06, h * 0.98], [0.026, h * 1.07], [0, h * 1.1]], 0.46);
  const cup = carved(leaf(fox(0x8d6b5e, 0.34, HAIR.none), [[0, 0.02], [0.05, 0.04], [0.086, h * 0.24], [0.1, h * 0.44], [0.082, h * 0.64], [0.04, h * 0.8], [0, h * 0.88]], 0.6));
  cup.position.set(-side * 0.012, 0.015, 0.08);
  const mid = (k: number) => new THREE.Color(coat.fur).lerp(new THREE.Color(coat.tan), k);
  // Down, as the ear is held (deerHeadShape turns it out to its side by HELD).
  const dx = side * Math.sin(HELD), dy = -Math.cos(HELD), edge = [0.085, 0.122, 0.142, 0.146, 0.126, 0.09];
  const at = (t: number, deep = 0.8, down = 0): V3 => { const k = Math.max(0, t) * (edge.length - 1), f = Math.floor(Math.min(k, edge.length - 1.001)); return [side * lerp(edge[f], edge[f + 1], k - f) * deep + dx * down, h * (0.05 + t * 0.84) + dy * down, 0.006]; };
  // The hair of its lower edge: a soft fold of it, and what falls from that.
  const fold = tube(fox(coat.fur, 1.8, HAIR.ruff), [at(-0.02, 0.5, 0.03), at(0.24, 0.62, 0.05), at(0.5, 0.66, 0.036), at(0.78, 0.6, 0.0)], [0.05, 0.062, 0.052, 0.026], 10);
  const falls = [hairOf(stuff, coat.fur, mid(0.7)), hairOf(stuff, mid(0.1), mid(0.95)), hairOf(stuff, coat.dark, mid(0.35))], hairs: THREE.Object3D[] = [];
  for (let i = 0; i < 13; i += 1) {
    const t = i / 12, far = (0.37 - 0.18 * t) * (0.88 + hash(i * 5 + 1) * 0.28), from = at(t), sway = (hash(i * 17 + 9) - 0.5) * 0.08;
    hairs.push(...sheaf(falls[i % 3], from, [from[0] + dx * far + side * sway, from[1] + dy * far + sway, 0.04], [0.02, h * 0.07, 0.03], 6, 0.0052, [side * 0.026, 0.03, 0.014], i * 31 + 7));
  }
  // A few stand up off its other edge, by its head, and some in its hollow.
  for (let i = 0; i < 4; i += 1) { const y = h * (0.05 + i * 0.1); hairs.push(...sheaf(falls[0], [-side * (0.085 + i * 0.012), y, 0.02], [-side * (0.15 + i * 0.01), y + 0.11, 0.05], [0.012, 0.03, 0.03], 4, 0.0046, [-side * 0.016, -0.006, 0], i * 23 + 3)); }
  const inner = hairOf(stuff, 0x7d5a4a, 0xa88672);
  for (let i = 0; i < 3; i += 1) hairs.push(...sheaf(inner, [-side * (0.05 - i * 0.03), i * 0.02, 0.05], [-side * (0.05 - i * 0.035), h * (0.42 - i * 0.05), 0.08], [0.026, 0.012, 0.008], 5, 0.0046, [0, 0, 0.012], i * 41 + 11));
  return group(shell, cup, fold, growsOut(bake(group(...hairs))));
}

/** How far out to its side an ear is held. */
const HELD = 1.14;

/** The deer's head. Its antlers are `antlers`, which a form puts on it. */
export function deerHeadShape(o: DeerHeadLook): FoxHead {
  const { coat, grown: k } = o;
  const look = animal({ fur: coat.fur, pale: coat.pale, ears: "none", muzzle: 0, eye: o.eyes.size, wide: 1, calm: o.calm });
  const head = look.head;
  for (const child of [...head.children]) if (child instanceof THREE.Mesh) { head.remove(child); child.geometry.dispose(); }

  const s = o.eyes.size, ex = lerp(0.222, 0.206, k), ey = lerp(0.045, 0.055, k), out = 0.36;
  const tipZ = lerp(0.62, 0.71, k), tipY = lerp(-0.1, -0.125, k);
  // Its markings, which every hair of its face is drawn in (realism/faceMarks.ts): its coat is one chocolate under them.
  faceMarked(head, { eye: [ex, ey, s], muzzle: lerp(0.375, 0.425, k), fur: coat.fur, pale: coat.pale, dark: coat.dark, brow: coat.brow, tan: coat.tan, dust: 0xc79a88 });
  const fur = fox(coat.fur, 0.62), short = fox(coat.fur, 0.36), low = fox(coat.fur, 0.34), jaw = fox(coat.fur, 0.5), stuff = hairStuff();

  // A wedge: broad over its eyes, drawn in to its muzzle, its jaw light.
  const skull = [
    ball(fur, [0, 0.09, -0.06], [lerp(0.4, 0.365, k), lerp(0.395, 0.355, k), 0.4]),
    ...SIDES.map(side => ball(fur, [side * 0.17, 0.0, 0.07], [0.19, 0.2, 0.25])),
    ...SIDES.map(side => ball(fur, [side * 0.135, -0.16, 0.09], [0.155, 0.11, 0.21])),
    ball(jaw, [0, -0.2, 0.04], [0.17, 0.12, 0.2]),
  ];
  const face = [
    tube(short, [[0, lerp(0.09, 0.12, k), lerp(0.08, 0.16, k)], [0, 0.068, lerp(0.35, 0.38, k)], [0, 0.026, lerp(0.42, 0.46, k)]], [lerp(0.16, 0.18, k), 0.116, 0.098], 12),
    // Its muzzle, and the lips hanging either side of it.
    tube(low, [[0, 0.0, lerp(0.41, 0.46, k)], [0, -0.02, lerp(0.47, 0.54, k)], [0, -0.036, lerp(0.525, 0.605, k)]], [lerp(0.096, 0.1, k), lerp(0.1, 0.104, k), 0.098], 12),
    tube(low, [[0, -0.1, 0.22], [0, -0.11, lerp(0.41, 0.46, k)], [0, tipY, tipZ - 0.1], [0, tipY, tipZ - 0.045]], [lerp(0.122, 0.145, k), lerp(0.106, 0.118, k), 0.102, 0.078], 12),
    ...SIDES.map(side => ball(low, [side * 0.056, tipY - 0.032, tipZ - 0.13], [0.076, 0.07, 0.112])),
    ball(low, [0, tipY - 0.086, tipZ - 0.16], [0.076, 0.048, 0.104]),
  ];
  head.add(...skull, ...face);
  const front = frontOf([...skull, ...face]);

  // Its eyes, under a brow that only just stands out, looking a little to either side.
  const liner = fox(0x1f110c, 0.14), wet = fox(0x8b5a4b, 0.14);
  look.eyes.forEach((eye, i) => {
    const side = i ? 1 : -1, tilt = side * o.eyes.slant, z = front(ex, ey), away: V3 = [side * Math.sin(out), 0, Math.cos(out)];
    for (const child of [...eye.children]) { eye.remove(child); child.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose(); }); }
    const here = (x: number, y: number, deep: number): V3 => [side * ex - away[0] * deep + side * Math.cos(out) * x, ey + y, z - away[2] * deep - Math.sin(out) * x];
    eye.position.set(...here(0, 0, s * 0.76));
    eye.rotation.y = side * out;
    eye.add(eyeball(o.eyes, side, coat.dark, real(std(coat.dark, 0, 0.82), { skin: { kind: "down", scale: 0.0052, depth: 0.3, flow: [side * 0.8, 0.6, 0] } })));
    head.add(
      turned(carved(ball(liner, here(s * 0.06, -s * 0.03, s * 0.2), [s * 0.84, s * (0.6 - o.eyes.lid * 0.5), s * 0.98])), 0, side * out, tilt),
      turned(ball(short, here(0, -s * 0.02, s * 0.5), [s * 1.22, s * 1.1, s * 0.6]), 0, side * out, tilt),
      // A little bare skin along its lower lid.
      turned(ball(wet, here(s * 0.02, -s * 0.26, s * 0.42), [s * 0.96, s * 0.58, s * 0.56]), 0, side * out, tilt),
      turned(ball(short, [side * (ex - s * 0.3), ey + s * 1.12, front(ex - s * 0.3, ey + s * 1.12) - s * 0.46], [s * 0.95, s * 0.4, s * 0.6]), 0.2, side * out, side * 0.2),
    );
  });

  // Broad, square at its top, a nostril at either side.
  const leather = real(phys(coat.nose, { roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.24 }), { skin: { kind: "nose", scale: 0.0034, depth: 0 } });
  const r = lerp(0.086, 0.084, k), nose = group(mesh(noseGeometry(r), leather), ...SIDES.map(side => { const one = mesh(shapes.sphere(1, 9, 7).deleteAttribute("uv"), std(0x1e0f0d, 0, 0.7), side * r * 0.56, -r * 0.14, r * 0.5); one.scale.set(r * 0.21, r * 0.17, r * 0.16); one.rotation.set(0, side * 0.5, side * 0.45); return one; }));
  nose.position.set(0, tipY + 0.036, tipZ - 0.022);
  nose.rotation.x = -0.24;
  nose.scale.set(1.1, 1.04, 1);
  // A fawn with no mouth says its words with its nose (hatchlings.ts, buildForestFawn).
  nose.userData.nose = true;
  head.add(nose);
  const lip = std(0x4a2a25, 0, 0.6), on = (x: number, y: number): V3 => [x, y, front(x, y) + 0.008];
  head.add(stroke(lip, [[0, tipY - 0.024, tipZ - 0.018], on(0, tipY - 0.05), on(0, tipY - 0.07)], 0.0066, 4));
  for (const side of SIDES) head.add(stroke(lip, [on(0, tipY - 0.068), on(side * 0.034, tipY - 0.083), on(side * 0.072, tipY - 0.078), on(side * 0.102, tipY - 0.054)], 0.0074, 7));

  // The hair of its cheeks: a ruff of long fur in its face's own markings, and hair falling off it from behind its eye to its throat.
  const long = fox(coat.fur, 1.7, 1.1), sandy = new THREE.Color(coat.fur).lerp(new THREE.Color(coat.tan), 0.6), falling: THREE.Object3D[] = [];
  const falls = [hairOf(stuff, coat.fur, sandy), hairOf(stuff, sandy, coat.brow), hairOf(stuff, coat.brow, coat.pale)];
  for (const side of SIDES) {
    head.add(
      turned(ball(long, [side * 0.29, -0.07, -0.05], [0.115, 0.17, 0.15]), 0, 0, -side * 0.5),
      turned(ball(long, [side * 0.21, -0.2, 0.0], [0.115, 0.12, 0.15]), 0, 0, -side * 0.9),
      ball(long, [side * 0.09, -0.27, 0.02], [0.11, 0.085, 0.14]),
    );
    for (let i = 0; i < 11; i += 1) {
      const t = i / 10, a = 0.16 - t * 1.5, c = Math.cos(a), d = Math.sin(a), far = 0.17 + 0.07 * Math.sin(Math.PI * t);
      const from: V3 = [side * (0.12 + c * 0.23), -0.06 + d * 0.2, lerp(-0.07, 0.05, t)];
      falling.push(...sheaf(falls[i > 8 ? 2 : i === 2 || i === 4 || i === 7 ? 1 : 0], from, [from[0] + side * c * far * 0.62, from[1] + d * far * 0.5 - far * 0.72, from[2] - 0.04], [0.03, 0.034, 0.06], 7, 0.005, [side * 0.03, 0.012, 0.012], i * 37 + 5));
    }
  }

  // Whiskers, white as Honey's.
  const white = hairOf(stuff, 0xcdbfae, 0xfffaf2);
  falling.push(...SIDES.flatMap(side => [0, 1, 2, 3].map(i => {
    const y = tipY - 0.012 - i * 0.017, z = tipZ - 0.1 - (i % 2) * 0.03, far = 0.17 + (i % 2) * 0.05;
    return strand([side * 0.09, y, z], [side * (0.09 + far), y + 0.045 - i * 0.04, z - 0.07], 0.0036, [0, 0.016 - i * 0.006, 0.012], white);
  })));
  head.add(growsOut(bake(group(...falling))));

  for (const side of SIDES) {
    // `live` turns an ear to nothing when it is still, so how it is held is inside it.
    const held = turned(deerEar(coat, o.ears, side, stuff), -0.12, side * 0.16, -side * HELD), root = group(held);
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
export const dapple = (at: V3, r: number) => coatSpot(at as [number, number, number], r);
