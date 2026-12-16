import * as THREE from "three";

import { Mouth } from "../companions";
import { collar, gold, growthCut, inlay, rim, setGem, type Bend, type V2 } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { bake, group, mesh, phys, std } from "../outfitKit";
import { animal } from "./creatures";
import { cupEye } from "./crabShape";
import { ball, frontOf, tube, type FoxEyes, type V3 } from "./foxShape";
import { bareHead, smile, stood, surfaceOf } from "./seaShape";
import { alongWhorl, crystal, druse, flaked, geode, growths, hide, obsidian, porcelain, turnedStone, whorl, type Shell, type Whorl } from "./stoneShape";
import { painted } from "./woodShape";

/* =========================================================
   The snail, sculpted (Chi, 2026-12-15: 石 黑曜岩與晶洞 · 蝸牛 螺紋甲、
   日晷盾).

   What it was: a thin pink hose wound on itself, a ball for a head, two
   black beads on sticks, no face.

   What a snail is: one soft foot and everything else riding on it. Flesh all
   long wet lumps fitted together, smooth on its face; two tall horns with an
   eye at the top of each, that it draws in and lets out again, and two short
   ones it feels the ground with; a mantle rolled round the mouth of its
   house. And the house: five turns, each bigger than the last by the same
   measure, banded in rust on cream. It is in no hurry, and it keeps time.

   Head units, as `animal` has them. forms/snail.ts and the one on her brow
   (companions.ts) dress it.
   ========================================================= */

const SIDES = [-1, 1] as const;
const TAU = Math.PI * 2;

export const FLESH = 0xdfb080, CREAM = 0xfce4c6, BACK = 0xbb7e50, DEEP = 0x8a4a2c, HONEY = 0xffb84a, NIGHT = 0x241a24, SLATE = 0x54404e;

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.158, iris: 0xe8912a, deep: 0x5a2404, pupil: [0.7, 0.74], lid: -0.42, low: -0.42, slant: -0.05, lit: 0.42 },
  1: { size: 0.156, iris: 0xf09a2c, deep: 0x5a2404, pupil: [0.66, 0.7], lid: -0.38, low: -0.4, slant: -0.04, lit: 0.46 },
  2: { size: 0.152, iris: 0xffa92e, deep: 0x6a2c06, pupil: [0.6, 0.66], lid: -0.28, low: -0.38, slant: -0.02, lit: 0.5 },
  3: { size: 0.148, iris: 0xffb436, deep: 0x703006, pupil: [0.52, 0.64], lid: -0.06, low: -0.32, slant: 0.03, lit: 0.54, fine: 0.8 },
  4: { size: 0.142, iris: 0xffc24a, deep: 0x7a3808, pupil: [0.44, 0.62], lid: 0.04, low: -0.28, slant: 0.06, lit: 0.68, fine: 0.8 },
};

/** What a form of it is made of, once each, so that its parts are drawn together. `glow` the light that comes up between the lumps of it. */
export function dressOf(o: { lit?: number; scale?: number; glow?: boolean; mended?: number; sheen?: number } = {}) {
  const lit = o.lit ?? 0.7, coat = { lumps: 0.85, between: 0x8a4a26, lit, scale: o.scale ?? 0.03, glow: o.glow ? HONEY : undefined };
  return {
    /** `face`: smooth, hardly a lump. */
    skin: (colour: number, face = false) => hide(colour, { ...coat, bare: face }),
    lid: phys(0xd9a677, { roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12 }),
    line: std(0x7a3c22, 0, 0.5),
    tip: phys(0xffb54a, { roughness: 0.16, clearcoat: 1, emissive: 0xff9420, emissiveIntensity: 0.36 }),
    stone: obsidian({ gold: 0xe8b864, glow: HONEY, sheen: o.sheen ?? 0.62, mended: o.mended ?? 0.34, lit: 0.95 }),
    crystal: crystal(0xffbe4a, 0x9a3e04, { lit: 1.05 }),
    house: porcelain({ flame: 0x8c2c0c, flames: -1, lines: 120, ribs: 0.1, lit: 0.6 }),
    gold: gold(0xe0aa52),
  };
}
export type Dress = ReturnType<typeof dressOf>;

// ---------------------------------------------------------------------- head

export type SnailHead = Head & { on: ReturnType<typeof surfaceOf>; front: (x: number, y: number) => number; stalks: THREE.Group[]; /** In each stalk's own frame, its eye's cup, and how thick the stalk is a way up it. */ cups: ReadonlyArray<{ at: V3; r: number }>; feelers: THREE.Group[]; /** How far a stalk is drawn in when it is all in. */ deep: number };

/** A line up a horn, its eye's cup at the end of it. */
const horn = (side: number, up: number): V3[] => [[0, -0.1, -0.02], [side * 0.006, 0.08, 0], [side * 0.035, up * 0.5, 0.006], [side * 0.085, up - 0.1, 0.022]];

/** Its head, as `formLife` takes one: a soft blunt face, its eyes up on two horns `long` tall, two short ones under them. */
export function snailHead(stage: 0 | 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; calm?: number; long?: number }): SnailHead {
  const eyes = EYES[stage], s = eyes.size, long = o.long ?? 1, up = 0.36 + 0.3 * long;
  const look = bareHead(animal({ fur: FLESH, pale: CREAM, ears: "none", muzzle: 0, eye: s, wide: 1, calm: o.calm })), { head } = look;
  const main = d.skin(FLESH), face1 = d.skin(0xedc295, true), pale = d.skin(CREAM, true), blush = d.skin(0xfd9a72, true), back = d.skin(BACK), deep = d.skin(DEEP, true);
  const skull = [
    ball(face1, [0, 0.02, 0.05], [0.41, 0.36, 0.36]),
    ball(main, [0, 0.12, -0.12], [0.37, 0.33, 0.33]),
    ball(back, [0, 0.24, -0.1], [0.25, 0.2, 0.28]),
    // Its lip: broad, and drawn down a little at each side, as a snail's is round its mouth.
    ball(pale, [0, -0.15, 0.19], [0.3, 0.16, 0.22]),
    ...SIDES.map(side => ball(blush, [side * 0.28, -0.09, 0.25], [0.1, 0.07, 0.09])),
  ];
  head.add(...skull);
  const front = frontOf(skull), on = surfaceOf(skull);
  const cups: Array<{ at: V3; r: number }> = [];
  const stalks = look.eyes.map((eye, i) => {
    const side = i ? 1 : -1, turn = 0.16, way: V3 = [side * Math.sin(turn), 0.04, Math.cos(turn)], cup: V3 = [side * 0.1, up, 0.03];
    const stalk = group(tube(main, horn(side, up), [0.12, 0.088, 0.068, 0.092], 12, 9), ...cupEye(eye, { eyes, cup, way, turn: side * turn, side, coat: face1, hood: main, deep, lid: d.lid, colour: FLESH }));
    cups.push({ at: cup, r: s * 1.2 });
    stalk.position.set(side * 0.15, 0.27, 0.08);
    head.remove(eye);
    stalk.add(eye);
    head.add(stalk);
    return stalk;
  });
  head.add(smile(front, d.line, { y: -0.13, wide: 0.1, lift: 0.06, thick: 0.0125, proud: 0.01 }));
  // The short horns it feels its way with, a drop at the end of each.
  const feelers = SIDES.map(side => {
    const root = on([side * 0.2, -0.12, 0.1], [side * 0.5, -0.1, 1], 0.9, -0.03);
    const one = group(tube(face1, [[0, 0, 0], [side * 0.05, -0.02, 0.09], [side * 0.09, -0.005, 0.17]], [0.056, 0.044, 0.04], 6, 8), ball(stage ? d.tip : face1, [side * 0.098, 0.0, 0.185], [0.05, 0.05, 0.05]));
    one.position.set(...root);
    return one;
  });
  head.add(...feelers);
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: new Mouth(head, [0, -0.155, front(0, -0.155) + 0.012], 0.05, 10), face, on, front, stalks, cups, feelers, deep: up * 0.8 };
}

// --------------------------------------------------------------------- house

/** Its house: cream, rosy at its first turns, banded; laid flat, its spiral to the reader, its mouth at `lip` round it. */
export function houseOf(d: Dress, o: Partial<Whorl> = {}): Shell {
  const cream = new THREE.Color(0xfbe6c6), rose = new THREE.Color(0xe58a5e), honey = new THREE.Color(0xf6c98a);
  return whorl({
    turns: 3.9, r: 0.108, thick: 0.064, grow: 1.96, deep: 1.16, spire: 0.6, lip: Math.PI * 0.97, flare: 0.2, rows: 96, around: 14, seed: 5, inside: [0xffe9d8, 0x5a2a1c],
    colour: (t, v, c) => { c.copy(cream).lerp(rose, Math.max(0, 1 - t * 1.9) * 0.75).lerp(honey, Math.max(0, v) * 0.3); },
    ...o,
  }, d.house);
}

/** Crystals all along the seam of its house, smaller toward the tip, on the side `v` says. */
export const crystalSeam = (one: Shell, material: THREE.Material, o: { from: number; to: number; n: number; v: number; r: number; h: number; seed?: number; sides?: number }) => growths(Array.from({ length: o.n }, (_, i): readonly [V3, V3, number, number] => {
  const u = i / (o.n - 1), t = o.from + (o.to - o.from) * u, p = one.on(t, o.v, -o.r * 0.3), k = 0.42 + 0.58 * u, w = Math.sin(i * 2.4 + (o.seed ?? 0));
  // (Up out of the seam, leaning a little off its middle and this way and that.)
  const far = Math.hypot(p.at[0], p.at[1]) || 1;
  return [p.at, [(p.at[0] / far) * 0.42 + p.along[0] * w * 0.35, (p.at[1] / far) * 0.42 + p.along[1] * w * 0.35, Math.sign(o.v)], o.r * k, o.h * k * (0.8 + 0.3 * Math.sin(i * 1.7))];
}), material, o.seed ?? 0, o.sides ?? 5);

// ---------------------------------------------------------------------- foot

/** Its foot along +X from its tail to its chest, as if laid on something whose top is round (`r`; nothing, flat): `long` from end to end, its sole paler and wider than it, ruffled along its edge. */
export function footOf(d: Dress, long: number, girth: number, o: { r?: number } = {}) {
  const on = (x: number, y: number, z = 0): V3 => [x, y - (o.r ? (x * x) / (2 * o.r) : 0), z], main = d.skin(FLESH), pale = d.skin(CREAM, true), back = d.skin(BACK), h = long / 2;
  const ruffle = SIDES.flatMap(side => [tube(pale, Array.from({ length: 9 }, (_, i): V3 => { const u = i / 8, x = -h * 0.82 + u * h * 1.7; return on(x, girth * (0.2 + 0.1 * Math.sin(i * 2.6)), side * girth * (0.35 + 0.95 * Math.sin(Math.min(1, 0.12 + u * 0.98) * Math.PI * 0.62))); }), [girth * 0.1, girth * 0.26, girth * 0.3, girth * 0.24], 20, 7)]);
  return [
    tube(main, [on(-h, girth * 0.12), on(-h * 0.62, girth * 0.4), on(-h * 0.1, girth * 0.7), on(h * 0.5, girth * 0.78), on(h * 0.86, girth * 0.8)], [girth * 0.2, girth * 0.5, girth * 0.86, girth * 0.96, girth * 0.8], 18, 10),
    tube(back, [on(-h * 0.86, girth * 0.42), on(-h * 0.4, girth * 0.94), on(h * 0.6, girth * 1.36)], [girth * 0.22, girth * 0.5, girth * 0.6], 10, 8),
    ...ruffle,
  ];
}

// --------------------------------------------------------------------- armour

/** A plate of obsidian in a rim of gold. */
export const plate = (d: Dress, outline: readonly V2[], thick: number, o: { bend?: Bend; seed?: number; edge?: number; middle?: V2; colour?: THREE.ColorRepresentation } = {}) =>
  group(flaked(outline, thick, o.colour ?? NIGHT, d.stone, { bend: o.bend, seed: o.seed, middle: o.middle, back: false }), mesh(rim(outline, o.edge ?? thick * 0.32, thick * 0.42, o.bend, true), d.gold));

const round = (r: number, n: number): V2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.sin(a) * r, Math.cos(a) * r] as const; });

/** A hollow stone in honey, cut open and set in gold, crystals standing in its heart. */
export function honeyGeode(d: Dress, r: number, o: { outline?: readonly V2[]; bend?: Bend; n?: number; seed?: number; tall?: number; middle?: V2 } = {}) {
  const line = o.outline ?? round(r, 18).map(([x, y], i) => [x * (1 + 0.05 * Math.sin(i * 2.4 + (o.seed ?? 0))), y * (1 + 0.05 * Math.cos(i * 1.7))] as const), [mx, my] = o.middle ?? [0, 0];
  const heart = druse(r * 0.46, r * (o.tall ?? 0.42), o.n ?? 11, d.crystal, { seed: o.seed, sides: 4 });
  heart.position.set(mx, my, -(o.bend?.y ? (my * my) / (2 * o.bend.y) : 0) - r * 0.02);
  return group(geode(line, r * 0.2, { from: 0x7a2f10, to: 0xffb84c, back: false, bend: o.bend, seed: o.seed, hollow: 1.1, middle: o.middle }, d.stone), mesh(rim(line, r * 0.055, r * 0.14, o.bend, true), d.gold), heart);
}

/** The face of a clock, or of a sundial, `r` across, looking along +Z: agate in bands, a ring of gold, an hour cut at each of twelve, a stone at every third. */
export function hourFace(d: Dress, r: number, o: { seed?: number; from?: THREE.ColorRepresentation; to?: THREE.ColorRepresentation; stones?: boolean } = {}) {
  const edge = round(r, 24), thin = new THREE.TorusGeometry(r * 0.6, r * 0.012, 3, 22);
  thin.deleteAttribute("uv");
  const marks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU, big = i % 3 === 0, one = big && o.stones !== false ? setGem(r * 0.066, d.crystal, d.gold, { sides: 6, claws: 0 }) : mesh(inlay([[0, r * -0.09], [0, 0], [0, r * 0.09]], r * (big ? 0.03 : 0.018), r * 0.03, { steps: 3 }), d.gold);
    one.position.set(Math.sin(a) * r * 0.78, Math.cos(a) * r * 0.78, r * 0.085);
    one.rotation.z = -a;
    return one;
  });
  return group(
    geode(edge, r * 0.09, { from: o.from ?? 0xfff0d6, to: o.to ?? 0xf0a24a, back: true, seed: o.seed ?? 3, hollow: 0, steps: [0, 0.035, 0.085, 0.1, 0.34, 0.6, 0.66] }, d.stone),
    mesh(geode(edge.map(([x, y]) => [x * 0.345, y * 0.345] as const), r * 0.02, { from: 0xe89a44, to: 0xffcf7c, back: false, seed: (o.seed ?? 3) + 2, hollow: 0, steps: [0.1, 0.5, 1] }, d.stone).geometry, d.stone, 0, 0, r * 0.062),
    mesh(rim(edge, r * 0.06, r * 0.13, undefined, true), d.gold), mesh(thin, d.gold, 0, 0, r * 0.084), ...marks,
  );
}

/** A hand of a clock up +Y from its boss at the origin: a shaft, a ring like a new moon near its end, a point of crystal. */
export function clockHand(d: Dress, long: number, wide: number) {
  const moon = new THREE.TorusGeometry(wide * 2.1, wide * 0.55, 4, 12), y = long * 0.66;
  moon.deleteAttribute("uv");
  return group(
    mesh(inlay([[0, -long * 0.16], [0, 0], [0, y - wide * 2]], wide, wide * 1.2, { steps: 5 }), d.gold),
    mesh(moon, d.gold, 0, y, wide * 0.4),
    mesh(flat([[0, long], [wide * 1.5, y + wide * 4.4], [wide * 0.5, y + wide * 2.2], [-wide * 0.5, y + wide * 2.2], [-wide * 1.5, y + wide * 4.4]], wide * 1.1), d.crystal),
  );
}
function flat(line: readonly V2[], thick: number) {
  const made = flaked(line, thick, 0xffffff, plain, { even: true }), g = made.geometry;
  g.deleteAttribute("color");
  return g;
}
const plain = new THREE.MeshBasicMaterial();

/** Over each of its eyes a hood of obsidian edged in gold, a splinter of crystal on it, rings of gold down the horn; on its brow its own shell, small, in gold. */
export function visor(head: SnailHead, d: Dress, o: { crest?: number; rings?: number } = {}) {
  head.stalks.forEach((stalk, i) => {
    const side = i ? 1 : -1, { at, r } = head.cups[i], was = new THREE.SphereGeometry(r * 1.13, 10, 3, 0, TAU, 0, Math.PI * 0.37), cap = was.toNonIndexed(), lip = new THREE.TorusGeometry(r * 1.04, r * 0.06, 3, 18).rotateX(Math.PI / 2);
    was.dispose(); cap.computeVertexNormals(); cap.setIndex(Array.from({ length: cap.attributes.position.count }, (_, n) => n)); lip.deleteAttribute("uv");
    const crest = growths([[[0, r * 1.06, 0], [0, 1, -0.1], r * 0.16, r * (o.crest ?? 0.8)], [[side * r * 0.42, r * 0.95, -r * 0.1], [side * 0.5, 1, -0.2], r * 0.12, r * (o.crest ?? 0.8) * 0.6]], d.crystal, i + 2), worn = group(mesh(painted(cap, NIGHT), d.stone), mesh(lip, d.gold, 0, r * 0.44, 0), crest);
    worn.position.set(...at);
    worn.rotation.set(-0.28, 0, -side * 0.1);
    stalk.add(worn);
    const line = new THREE.CatmullRomCurve3(horn(side, at[1]).map(p => new THREE.Vector3(...p)), false, "centripetal");
    for (const t of Array.from({ length: o.rings ?? 2 }, (_, n) => 0.44 + n * 0.16)) {
      const p = line.getPointAt(t), a = line.getTangentAt(t), band = collar(0.083, 0.052, d.gold, 8);
      band.position.copy(p);
      band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a);
      stalk.add(band);
    }
  });
  const brow = head.on([0, 0.2, 0], [0, 0.5, 0.86], 0.9, 0.012), small = whorl({ turns: 2.6, r: 0.052, thick: 0.048, grow: 2, deep: 0.8, lip: 0.4, rows: 26, around: 7, seed: 2, flare: 0.1, colour: (t, _v, c) => { c.set(0x3a2630).lerp(new THREE.Color(0xb06a3a), Math.max(0, 1 - t * 1.5)); } }, d.house);
  const worn = group(small.shell, alongWhorl(small, 0.2, 0.99, 0.62, 0.008, d.gold, { lift: 0.002, steps: 20, sides: 3 }));
  const gem = setGem(0.03, d.crystal, d.gold, { sides: 8, claws: 4 });
  gem.position.set(0, 0, 0.056);
  worn.add(gem);
  worn.scale.setScalar(1.5);
  stood(worn, [0, 1, -0.6], [0, 0.55, 0.85]);
  worn.position.set(...brow);
  head.look.head.add(worn);
}

// ---------------------------------------------------------------------- alive

type Turns = { turn(part: THREE.Object3D, x: number, y: number, z: number): void; move(part: THREE.Object3D, x: number, y: number, z: number): void };

/** Its horns, each about its own business, drawn in (`out` 0) and let out again one after the other; the short ones, always touching something. */
export function snailLives(piece: Turns, head: SnailHead, seed: number, calm = 0) {
  return (f: { t: number; c: number; joy: number; awake: number }, out = 1) => {
    const still = 1 - calm * 0.6;
    head.stalks.forEach((stalk, i) => {
      // Now and then one goes in by itself, and thinks better of it.
      const shy = Math.max(0, Math.sin(f.c * 0.53 + seed + i * 2.6) - 0.86) * 4 * still * f.awake, k = Math.min(1, Math.max(0, out * 1.5 - 0.35 - shy * 0.5 - (1 - f.awake) * 0.42 - i * (1 - out) * 0.15));
      piece.move(stalk, 0, (k - 1) * head.deep, (1 - k) * -0.02);
      piece.turn(stalk, (Math.sin(f.c * 0.8 + seed + i * 2.1) * 0.1 - f.joy * 0.12) * still, 0, (Math.sin(f.c * 1.1 + seed + i * 1.7) * 0.09 + (i ? -1 : 1) * f.joy * 0.14) * still);
    });
    head.feelers.forEach((one, i) => piece.turn(one, Math.sin(f.t * 2.3 + i * 1.9) * 0.2 * (0.3 + f.awake) * still, Math.sin(f.t * 1.7 + i * 2.4) * 0.2 * (0.3 + f.awake) * still, 0));
  };
}

export { alongWhorl, bake, growthCut, stood, turnedStone };
