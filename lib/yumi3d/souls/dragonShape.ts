import * as THREE from "three";

import { Mouth } from "../companions";
import { bladeCut, stone } from "../forms/jewels";
import { at, turned, type Head } from "../forms/kit";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { coatMaterial, growsOut } from "../skin/field";
import { leather, spreadWing } from "./batShape";
import { animal } from "./creatures";
import { ball, frontOf, stroke, tube, type FoxEyes, type V3 } from "./foxShape";
import type { Wild } from "./lids";
import { sheet } from "./insectShape";
import { bareHead, seatEyes, surfaceOf } from "./seaShape";
import { silver } from "./silverShape";

/* =========================================================
   The dragon, sculpted (Chi, 2026-12-16: 神 白銀與星光 · 龍 層層龍鱗甲、
   龍角盔 · 龍想換暖色系).

   What it was: the fox's ball in jade green, two cones for horns.

   It is warm now: coral, going to a deep red down its back and to amber at
   its feet and its nose, the edge of every scale gold; cream plates for a
   belly. (The phoenix beside it is flame: orange, and feathers. A dragon is
   coral, and scales.)

   What a dragon is: a long nose with its nostrils up on the end of it, from
   which it blows its smoke rings; whiskers as long as its head, that drift; a
   ridge over each eye; horns that branch as a stag's do; a fan of skin on
   spines behind each cheek, which it moves as another animal does its ears; a
   beard; plates down its front, each lying over the next; a row of fins down
   its back; a hand with claws it is careful with.

   Head units as `animal` has them: a skull about half a unit in radius,
   facing +Z. hatchlings.ts (the one in the egg cup) and forms/dragon.ts
   dress it.
   ========================================================= */

const SIDES = [-1, 1] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const CORAL = 0xd43c31, RED = 0x9a1f2c, AMBER = 0xf0903a, CREAM = 0xffeccb, GOLD = 0xffc24e, SKIN = 0xb52d34, THIN = 0xff9440;

/** A crocodile's (Chi, 2026-12-26): a slit from the adult on, round while it is small or in the dark. */
const wild = (dark: number): Wild => ({ third: "slow", grain: 1, flesh: 0xb4602f, dark: [dark, 0.84] });

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.118, iris: 0xffc02c, deep: 0x9a4206, pupil: [0.6, 0.78], wild: wild(0.78), lid: -0.26, low: -0.28, slant: -0.06, lit: 0.42, fine: 0.7 },
  1: { size: 0.114, iris: 0xffc02c, deep: 0x9a4206, pupil: [0.36, 0.8], wild: wild(0.74), lid: -0.24, low: -0.28, slant: -0.05, lit: 0.46, fine: 0.8 },
  2: { size: 0.104, iris: 0xffc334, deep: 0xa04608, pupil: [0.13, 0.86], wild: wild(0.64), lid: -0.1, low: -0.26, slant: -0.03, lit: 0.52 },
  3: { size: 0.1, iris: 0xffc63c, deep: 0xa04608, pupil: [0.12, 0.86], wild: wild(0.6), lid: -0.04, low: -0.26, slant: -0.02, lit: 0.52, fine: 0.8 },
  4: { size: 0.098, iris: 0xffd052, deep: 0xb0540c, pupil: [0.11, 0.87], wild: wild(0.58), lid: 0, low: -0.24, slant: 0, lit: 0.58, fine: 0.85 },
};

export function dragonDress(o: { scale?: number; lit?: number; gilt?: number; metalScale?: number; metalLit?: number } = {}) {
  const hide = (colour: number, bare = false) => real(phys(colour, { roughness: 0.36, clearcoat: 0.75, clearcoatRoughness: 0.2, envMapIntensity: 0.95, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.7 }), {
    skin: { kind: "dragon", tint: GOLD, glow: 0xff7a1c, pupil: [o.gilt ?? 0.75, 0.5], scale: o.scale, flow: [0, 0.1, -1], ...(bare ? { bare: true } : {}) },
  });
  const metal = silver({ scale: o.metalScale, lit: o.metalLit });
  return {
    back: hide(RED), coat: hide(CORAL), face: hide(CORAL, true), brow: hide(RED, true), warm: hide(AMBER), nose: hide(0xe3693a, true), pale: hide(CREAM, true), deep: hide(0x4c101a, true), rose: hide(0xff8f6a, true),
    // Horn, claw and the plates of its belly: their colours in their points, and no part of the skin.
    bone: coatMaterial(real(phys(0xffffff, { roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 0.95, vertexColors: true, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.7 }), { skin: { kind: "dragon", tint: GOLD, glow: 0xffa23c, pupil: [o.gilt ?? 0.75, 0.5], scale: 0.05 } }), false),
    web: leather({ thin: THIN, glow: 0x7a1408, lit: 0.95 }),
    metal, ember: stone(0xffe29a, 0xff5a1c, { lit: 1.2 }), night: stone(0x9fdcff, 0x1a3fd0, { lit: 1.15 }),
    // Its lids are beaded, finer than the rest of it (Chi, 2026-12-26: a crocodile's).
    lid: coatMaterial(real(phys(0xb8342c, { roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.24, envMapIntensity: 0.9, emissive: 0xffffff, emissiveIntensity: (o.lit ?? 0.7) * 0.8 }), { skin: { kind: "dragon", tint: GOLD, glow: 0xff7a1c, pupil: [(o.gilt ?? 0.75) * 0.6, 0.3], scale: (o.scale ?? 0.05) * 0.42, flow: [0, -1, 0] } }), false),
    line: std(0x521019, 0, 0.5),
  };
}
export type DragonDress = ReturnType<typeof dragonDress>;

type Stain = readonly [root: THREE.ColorRepresentation, middle: THREE.ColorRepresentation, tip: THREE.ColorRepresentation];
const HORN: Stain = [0xa8532a, 0xe9b052, 0xfff3d2];

/** Something of horn along a line, thick at its root and drawn to a point: its rings go round it (realism/skin.ts, "dragon", 2). */
export function horn(points: readonly V3[], radii: readonly number[], d: DragonDress, o: { segments?: number; around?: number; stain?: Stain; seed?: number } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), [root, middle, tip] = (o.stain ?? HORN).map(c => new THREE.Color(c));
  const g = taperedTube(curve, t => {
    const s = Math.min(1, Math.max(0, t)) * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(s));
    return lerp(radii[i], radii[i + 1], s - i);
  }, o.segments ?? 12, o.around ?? 7);
  const uv = g.attributes.uv as THREE.BufferAttribute, rest = new Float32Array(uv.count * 3), colours = new Float32Array(uv.count * 3), c = new THREE.Color(), id = 200 + (((o.seed ?? 0) * 0.618 + 0.21) % 1) * 0.96;
  for (let i = 0; i < uv.count; i += 1) {
    const t = uv.getX(i);
    rest.set([t, uv.getY(i), id], i * 3);
    c.copy(root).lerp(middle, Math.min(1, t * 2.6)).lerp(tip, Math.max(0, t - 0.45) * 1.8);
    colours.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("realRest", new THREE.BufferAttribute(rest, 3));
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  g.deleteAttribute("uv");
  delete g.userData.sweep;
  return mesh(g, d.bone);
}

/** A horn that branches, `h` tall, its root at the origin: back, out and up again at its point. */
export function dragonHorn(side: number, h: number, d: DragonDress, o: { tines?: number; r?: number; fine?: number } = {}) {
  const r = o.r ?? h * 0.13, tines = o.tines ?? 1, more = o.fine ?? 1;
  const stem: V3[] = [[0, -0.07 * h, 0.02 * h], [side * 0.1 * h, 0.26 * h, -0.14 * h], [side * 0.3 * h, 0.56 * h, -0.38 * h], [side * 0.38 * h, 0.84 * h, -0.46 * h], [side * 0.33 * h, 1.04 * h, -0.38 * h]];
  const curve = new THREE.CatmullRomCurve3(stem.map(p => new THREE.Vector3(...p)), false, "centripetal");
  return group(horn(stem, [r, r * 0.92, r * 0.72, r * 0.46, 0.0006], d, { segments: Math.round(16 * more), around: 7, seed: side }), ...Array.from({ length: tines }, (_, i) => {
    const p = curve.getPoint([0.34, 0.62, 0.2][i]), l = h * [0.38, 0.28, 0.2][i], out = [0.5, 0.85, -0.2][i], fore = [0.46, 0.1, 0.8][i];
    return horn([[p.x, p.y, p.z], [p.x + side * l * out * 0.6, p.y + l * 0.3, p.z + l * fore * 0.7], [p.x + side * l * out, p.y + l * 0.92, p.z + l * fore]], [r * 0.62, r * 0.44, 0.0006], d, { segments: Math.round(8 * more), around: 6, seed: i + 3, stain: [0xc98038, 0xf0bd62, 0xfff3d2] });
  }));
}

/** A spine, a small fin or a claw up +Y: flat, with an edge at each side. */
export function spur(h: number, w: number, d: DragonDress, o: { thick?: number; bow?: number; stain?: Stain } = {}) {
  const [root, middle, tip] = (o.stain ?? [RED, 0xee7a3c, 0xffd98c] as const).map(c => new THREE.Color(c)), c = new THREE.Color(), bow = o.bow ?? 0;
  const g = bladeCut(h, [[0, w * 0.5], [0.34, w * 0.42], [0.7, w * 0.22]], o.thick ?? w * 0.22, 0, t => bow * h * t * t), p = g.attributes.position as THREE.BufferAttribute, rest = new Float32Array(p.count * 3), colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    const t = Math.min(1, Math.max(0, p.getY(i) / h));
    rest.set([0.5 + t * 0.5, p.getX(i) / w, 200.4], i * 3);
    c.copy(root).lerp(middle, Math.min(1, t * 1.7)).lerp(tip, Math.max(0, t - 0.5) * 1.9);
    colours.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("realRest", new THREE.BufferAttribute(rest, 3));
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  g.deleteAttribute("uv");
  return mesh(g, d.bone);
}

export type Spine = readonly [from: V3, bow: V3, to: V3];
/** Skin held open on spines: a fan behind its cheek, the end of its tail. `web`: how far the skin falls back between them. */
export function fan(spines: readonly Spine[], d: DragonDress, o: { web?: number; r?: number; seed?: number; rows?: number; cols?: number; out?: V3; bulge?: number } = {}) {
  const web = o.web ?? 0.24, out = o.out ?? [0, 0, 1], bulge = o.bulge ?? 0.03, skin = new THREE.Color(SKIN), thin = new THREE.Color(THIN), r = o.r ?? 0.014;
  const on = ([a, b, c]: Spine, t: number): V3 => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]; };
  return group(
    ...spines.slice(1).map((next, cell) => mesh(sheet({
      rows: o.rows ?? 5, cols: o.cols ?? 4, picture: 3, seed: (o.seed ?? 0) + cell, out,
      colour: (t, v, c) => { c.copy(skin).lerp(thin, Math.min(1, t * 0.75 + (1 - v * v) * 0.25)); },
      at: (t0, v) => { const u = (v + 1) / 2, dip = Math.sin(u * Math.PI), t = t0 * (0.94 - dip * web), p = on(spines[cell], t), q = on(next, t), k = dip * Math.sqrt(t) * bulge; return [lerp(p[0], q[0], u) + out[0] * k, lerp(p[1], q[1], u) + out[1] * k, lerp(p[2], q[2], u) + out[2] * k]; },
    }), d.web)),
    ...spines.map((one, i) => horn([on(one, 0), on(one, 0.35), on(one, 0.7), on(one, 1.04)], [r, r * 0.8, r * 0.5, 0.0005], d, { segments: 6, around: 4, seed: i, stain: [RED, 0xe8873e, 0xffdf9c] })),
  );
}

/** Plates down its front, each lying over the next: `line` down the middle of it from its throat, `wide` half the angle they go round. */
export function bellyPlates(d: DragonDress, on: ReturnType<typeof surfaceOf>, line: ReadonlyArray<readonly [at: V3, out: V3]>, n: number, o: { wide?: number | ((t: number) => number); far?: number; lift?: number; cols?: number; colours?: readonly [THREE.ColorRepresentation, THREE.ColorRepresentation] } = {}) {
  const axis = new THREE.CatmullRomCurve3(line.map(([p]) => new THREE.Vector3(...p)), false, "centripetal"), ways = new THREE.CatmullRomCurve3(line.map(([, w]) => new THREE.Vector3(...w)), false, "centripetal");
  const p = new THREE.Vector3(), f = new THREE.Vector3(), along = new THREE.Vector3(), s = new THREE.Vector3(), lift = o.lift ?? 0.006, pale = new THREE.Color(o.colours?.[0] ?? CREAM), gold = new THREE.Color(o.colours?.[1] ?? 0xf2b566), far = o.far ?? 0.6;
  return group(...Array.from({ length: n }, (_, i) => mesh(sheet({
    rows: 3, cols: o.cols ?? 8, picture: 1, seed: i, out: line[Math.min(line.length - 1, Math.round((i / n) * (line.length - 1)))][1],
    colour: (t, v, c) => { c.copy(pale).lerp(gold, Math.min(1, v * v * 0.55 + (1 - t) * 0.25)); },
    at: (t, v) => {
      const half = typeof o.wide === "function" ? o.wide(i / n) : o.wide ?? 0.9, u = Math.min(1, (i + t * 1.24 - v * v * 0.16 * t) / (n + 0.24));
      axis.getPoint(u, p); axis.getTangent(u, along); ways.getPoint(u, f); f.addScaledVector(along, -along.dot(f)).normalize(); s.crossVectors(along, f);
      const a = v * half, way: V3 = [f.x * Math.cos(a) + s.x * Math.sin(a), f.y * Math.cos(a) + s.y * Math.sin(a), f.z * Math.cos(a) + s.z * Math.sin(a)];
      return on([p.x, p.y, p.z], way, far, lift * (0.7 + t * t * 1.4) * (1 - v ** 6 * 1.9));
    },
  }), d.bone)));
}

/** Whiskers as long as its head, from beside its nose: out, down and up again, drifting. */
function whisker(side: number, from: V3, l: number, d: DragonDress) {
  return horn([from, [from[0] + side * l * 0.3, from[1] - l * 0.1, from[2] + l * 0.12], [from[0] + side * l * 0.66, from[1] - l * 0.02, from[2] - l * 0.1], [from[0] + side * l * 0.86, from[1] + l * 0.26, from[2] - l * 0.22], [from[0] + side * l * 0.8, from[1] + l * 0.5, from[2] - l * 0.2]], [0.0175, 0.0145, 0.011, 0.0075, 0.0008], d, { segments: 16, around: 5, seed: side, stain: [0xd07a34, 0xffce76, 0xfff3d2] });
}

export type DragonHead = Head & { front: (x: number, y: number) => number; on: ReturnType<typeof surfaceOf>; /** Where its horns stand. */ horns: readonly [V3, V3]; whiskers: THREE.Group[]; /** The end of its nose, where the smoke comes from. */ nose: V3 };

export function dragonHead(stage: 0 | 1 | 2 | 3 | 4, d: DragonDress, o: { scale: number; at: V3; calm?: number; horns?: number; tines?: number; whiskers?: number; frills?: number; fine?: number }): DragonHead {
  const k = [0, 0.2, 0.6, 0.85, 1][stage], eyes = EYES[stage];
  const look = bareHead(animal({ fur: CORAL, pale: CREAM, ears: "none", muzzle: 0, eye: eyes.size, wide: 1, calm: o.calm })), { head } = look;
  const tipZ = lerp(0.56, 0.72, k), tipY = lerp(-0.1, -0.115, k);
  const upper = [
    ball(d.coat, [0, 0.1, -0.1], [lerp(0.42, 0.375, k), lerp(0.38, 0.335, k), 0.42]),
    ball(d.back, [0, 0.2, -0.16], [0.3, 0.3, 0.38]),
    ...SIDES.map(side => ball(d.face, [side * 0.19, -0.02, 0.06], [0.2, 0.2, 0.25])),
    // Its nose: broad at the brow, low and long, lifted again at the nostrils.
    tube(d.face, [[0, 0.07, 0.12], [0, 0.0, 0.34], [0, tipY + 0.04, tipZ - 0.13]], [lerp(0.25, 0.225, k), lerp(0.185, 0.16, k), 0.13], 12, 12),
    ball(d.nose, [0, tipY + 0.02, tipZ - 0.13], [0.165, 0.09, 0.12]),
    ...SIDES.map(side => ball(d.nose, [side * 0.085, tipY + 0.065, tipZ - 0.12], [0.066, 0.06, 0.078])),
  ];
  const lower = [
    ball(d.pale, [0, tipY - 0.112, tipZ - 0.19], [lerp(0.155, 0.145, k), 0.07, 0.17]),
    ball(d.pale, [0, -0.2, 0.1], [0.23, 0.1, 0.25]),
  ];
  const skull = [...upper, ...lower], front = frontOf(skull), on = surfaceOf(skull);
  // A ridge over each eye, going up and back.
  const ridges = SIDES.map(side => tube(d.brow, [[side * 0.1, 0.17, 0.235], [side * 0.2, 0.245, 0.2], [side * 0.3, 0.245, 0.06]], [0.03, 0.046, 0.026], 8, 7));
  head.add(...skull, ...ridges);

  seatEyes(look, on, { eyes, at: [lerp(0.205, 0.195, k), lerp(0.08, 0.095, k)], turn: lerp(0.52, 0.5, k), coat: d.face, deep: d.deep, lid: d.lid, colour: CORAL, proud: lerp(-0.04, -0.2, k) });
  if (stage < 2) for (const side of SIDES) { const p = on([side * 0.2, -0.1, 0.1], [side * 0.8, -0.06, 0.7], 1); head.add(ball(d.rose, [p[0] * 0.95, p[1], p[2] * 0.95], [0.055, 0.038, 0.04])); }

  // A row of plates down the top of its nose, amber going to gold.
  head.add(bellyPlates(d, on, [[[0, 0.06, 0.06], [0, 0.8, 0.6]], [[0, 0.02, 0.28], [0, 1, 0.25]], [[0, tipY + 0.03, tipZ - 0.17], [0, 1, 0.1]]], 6, { wide: t => 0.46 - t * 0.18, far: 0.5, lift: 0.015, cols: 4, colours: [0xf08a44, 0xd04a2c] }));

  // Its mouth: along under the whole of its nose, its corners lifted: a smile it cannot help.
  const lip = lerp(0.2, 0.185, k), lipY = (x: number) => tipY - 0.1 - 0.012 * Math.sin(Math.min(1, Math.abs(x) / (lip * 0.55)) * Math.PI) + 0.07 * (Math.abs(x) / lip) ** 2.2;
  const lay = (x: number, lift = 0.019): V3 => [x, lipY(x), front(x, lipY(x)) + lift];
  head.add(growsOut(stroke(d.line, Array.from({ length: 13 }, (_, i) => lay((i / 6 - 1) * lip)), 0.0105, 26)));
  for (const side of SIDES) {
    const hole = growsOut(at(mesh(shapes.sphere(1, 8, 6).deleteAttribute("uv"), d.line), ...on([side * 0.07, tipY + 0.05, tipZ - 0.13], [side * 0.34, 0.42, 0.85], 0.3, 0.002)));
    hole.scale.set(0.024, 0.016, 0.014); hole.rotation.set(-0.45, side * 0.35, side * 0.4);
    head.add(hole);
    // Two teeth that show, small and quite clean.
    const tooth = growsOut(at(turned(spur(lerp(0.05, 0.07, k), 0.034, d, { stain: [0xfff3dc, 0xfffaf0, 0xffffff] }), Math.PI), ...lay(side * lip * 0.52, 0.012)));
    head.add(tooth);
  }

  // A fan behind each cheek, for ears.
  const size = (o.frills ?? 1) * lerp(0.86, 1.1, k);
  for (const side of SIDES) {
    const ways: V3[] = stage < 2 ? [[0.3, 0.17, -0.14], [0.36, -0.03, -0.1], [0.27, -0.2, -0.05]] : [[0.22, 0.31, -0.2], [0.35, 0.13, -0.16], [0.36, -0.07, -0.11], [0.25, -0.24, -0.05]];
    const held = fan(ways.map(([x, y, z], i): Spine => [[0, (1 - i / (ways.length - 1) * 2) * 0.09, 0], [side * x * size * 0.55, y * size * 0.36 + 0.01, z * size * 0.35], [side * x * size, y * size, z * size]]), d, { seed: side + 2, web: 0.26, r: 0.016, rows: stage < 2 ? 4 : 5, out: [side * 0.25, 0, 1] }), root = group(held);
    root.position.set(side * lerp(0.36, 0.325, k), 0.02, -0.07);
    look.ears.push(root);
    head.add(root);
  }
  // Fins down the back of its head, a small spine at the corner of each brow and jaw.
  for (let i = 0; i < 3; i += 1) { const a = 0.35 + i * 0.5, p = on([0, 0.1, -0.12], [0, Math.cos(a), -Math.sin(a)], 1, -0.015); head.add(at(turned(spur(lerp(0.13, 0.17, k) - i * 0.02, 0.1, d, { bow: 0, thick: 0.022 }), -a - 0.5, 0, 0).rotateY(Math.PI / 2), ...p)); }
  const horns: readonly [V3, V3] = [[-0.185, lerp(0.37, 0.335, k), -0.09], [0.185, lerp(0.37, 0.335, k), -0.09]];
  if (o.horns) SIDES.forEach((side, i) => head.add(at(turned(dragonHorn(side, o.horns!, d, { tines: o.tines ?? 1, fine: o.fine }), 0, 0, side * -0.1), ...horns[i])));

  const l = o.whiskers ?? lerp(0.3, 0.62, k);
  const whiskers = SIDES.map(side => { const p = on([0, tipY + 0.012, tipZ - 0.15], [side, 0.1, 0.45], 0.5, -0.006), one = group(whisker(side, [0, 0, 0], l, d)); one.position.set(...p); head.add(one); return one; });

  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: new Mouth(head, lay(0, -0.004), 0.07, 10), face, front, on, horns, whiskers, nose: [0, tipY + 0.07, tipZ + 0.02] };
}

/** A foot or a hand, `size` across, its toes toward +Z: three toes and a thumb, a claw on each, kept short. */
export function dragonFoot(d: DragonDress, size: number, o: { open?: number; thumb?: number } = {}) {
  const open = o.open ?? 1;
  return group(
    ball(d.warm, [0, 0, 0], [size * 0.78, size * 0.58, size * 0.86]),
    ...[-1, 0, 1].flatMap(i => {
      const x = i * size * 0.5 * open, z = size * (0.92 - Math.abs(i) * 0.12);
      return [
        tube(d.warm, [[x * 0.6, 0, size * 0.3], [x * 1.1, size * 0.08, z], [x * 1.3, -size * 0.18, z + size * 0.36]], [size * 0.38, size * 0.35, size * 0.29], 7, 7),
        growsOut(horn([[x * 1.28, -size * 0.12, z + size * 0.4], [x * 1.4, -size * 0.14, z + size * 0.66], [x * 1.44, -size * 0.36, z + size * 0.86]], [size * 0.17, size * 0.11, 0.0005], d, { segments: 3, around: 5, seed: i, stain: [0xb5652c, 0xf1c271, 0xfff6e0] })),
      ];
    }),
    ...(o.thumb ? [tube(d.warm, [[o.thumb * size * 0.5, 0, 0], [o.thumb * size * 0.95, size * 0.04, size * 0.3], [o.thumb * size * 1.0, -size * 0.1, size * 0.58]], [size * 0.26, size * 0.2, size * 0.15], 6, 7), growsOut(horn([[o.thumb * size * 1.0, -size * 0.08, size * 0.56], [o.thumb * size * 0.98, -size * 0.24, size * 0.86]], [size * 0.12, 0.0005], d, { segments: 2, around: 5, stain: [0xb5652c, 0xf1c271, 0xfff6e0] }))] : []),
  );
}

/** The end of its tail: a fan of skin on five spines, up +Y from the origin. */
export function tailFan(d: DragonDress, l: number, o: { wide?: number; seed?: number; fine?: number } = {}) {
  const w = o.wide ?? 0.62;
  return fan([-1, -0.52, 0, 0.52, 1].map((x): Spine => { const tall = l * (1 - x * x * 0.42); return [[x * l * 0.05, 0, 0], [x * l * w * 0.72, tall * 0.42, 0], [x * l * w, tall, 0]]; }), d, { seed: o.seed, web: 0.2, r: l * 0.034, rows: 5, cols: o.fine ?? 4, bulge: l * 0.05 });
}

/** A wing laid open, its shoulder at the origin: an arm of scale, spines for fingers, the light coming through the skin between. */
export function dragonWing(d: DragonDress, side: number, span: number, o: { seed?: number; rows?: number; cols?: number; thick?: number; cup?: number; raise?: number } = {}) {
  const skin = new THREE.Color(SKIN), thin = new THREE.Color(THIN), deep = new THREE.Color(0x8c1f30), up = o.raise ?? 0;
  const wing = spreadWing({
    span, side, skin: d.web, bone: d.bone, boneColour: 0xd9683a, seed: o.seed, rows: o.rows ?? 9, cols: o.cols ?? 6, thick: o.thick ?? 0.021, joints: 8, cup: o.cup ?? 0.14,
    wrist: [0.27, 0.4 + up], elbow: [0.16, 0.06], body: [[0.04, -0.2], [0.07, -0.42]],
    fingers: [[[0.36, -0.02 + up * 0.4], [0.36, -0.52]], [[0.55, 0.14 + up * 0.6], [0.66, -0.36]], [[0.7, 0.34 + up], [0.9, -0.04 + up * 0.5]], [[0.62, 0.62 + up], [0.98, 0.42 + up * 1.4]]],
    colour: (t, v, c) => { c.copy(deep).lerp(skin, Math.min(1, t * 2.4)).lerp(thin, (1 - v * v) * (0.2 + t * 0.55) + t * t * 0.2); },
  });
  const hook = horn([wing.wrist, [wing.wrist[0] + side * span * 0.02, wing.wrist[1] + span * 0.09, wing.wrist[2] + span * 0.03], [wing.wrist[0] + side * span * 0.075, wing.wrist[1] + span * 0.15, wing.wrist[2] + span * 0.05]], [span * 0.026, span * 0.018, 0.0005], d, { segments: 6, around: 6 });
  return { group: group(wing.skin, wing.bones, hook), at: wing.at, wrist: wing.wrist };
}

/** A lock of its mane, or a tassel: a ribbon along a line, pointed, red at its root and gold at its end. */
export function ribbon(points: readonly V3[], wide: number, d: DragonDress, o: { seed?: number; facing?: V3; rows?: number; colours?: readonly [THREE.ColorRepresentation, THREE.ColorRepresentation]; cup?: number } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), face = new THREE.Vector3(...(o.facing ?? [0, 0, 1])), [root, tip] = (o.colours ?? [0xa8241c, 0xf58a2e]).map(c => new THREE.Color(c));
  const p = new THREE.Vector3(), along = new THREE.Vector3(), side = new THREE.Vector3();
  return mesh(sheet({
    rows: o.rows ?? 8, cols: 2, picture: 3, seed: o.seed, out: [face.x, face.y, face.z],
    colour: (t, v, c) => { c.copy(root).lerp(tip, Math.min(1, t * 1.15 + v * v * 0.12)); },
    at: (t, v) => { curve.getPoint(t, p); curve.getTangent(t, along); side.crossVectors(along, face).normalize(); const w = wide * 0.5 * Math.sin(Math.min(1, t * 1.5 + 0.22) * Math.PI * 0.5) * (1 - t ** 2.6), back = v * v * w * (o.cup ?? 0.5); return [p.x + side.x * v * w - face.x * back, p.y + side.y * v * w - face.y * back, p.z + side.z * v * w - face.z * back]; },
  }), d.web);
}

/** Its mane: locks like flames, each from a place round the back of its head, bent one way and then the other. */
export function flameMane(d: DragonDress, list: ReadonlyArray<readonly [from: V3, way: V3, length: number]>, o: { wide?: number; seed?: number; facing?: V3 } = {}) {
  return list.map(([from, way, l], i) => {
    const s = (way[0] < 0 ? -1 : 1) * (i % 4 > 1 ? -1 : 1), on = (t: number, off: number): V3 => [from[0] + way[0] * l * t - way[1] * off * s * l, from[1] + way[1] * l * t + way[0] * off * s * l, from[2] + way[2] * l * t];
    return ribbon([on(0, 0), on(0.32, -0.1), on(0.66, 0.03), on(1, 0.24)], (o.wide ?? 0.3) * l, d, { seed: (o.seed ?? 0) + i, facing: o.facing });
  });
}
