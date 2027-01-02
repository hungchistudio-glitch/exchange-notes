import * as THREE from "three";

import { fineChain } from "../companions";
import { heldHere } from "../keepsakes";
import { group, mesh } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { BODY, dressOf, FINS, goldfish, goldHead, PALE, SEA, type Dress } from "../souls/fishLook";
import { barbel, veilTail } from "../souls/fishShape";
import { ball, tube, type V3 } from "../souls/foxShape";
import { beads } from "../souls/insectShape";
import { asLimb } from "../souls/limbs";
import { antler, finOutline, ice, finFilm, frill, ridge, softArm, stood, stream, surfaceOf, veil } from "../souls/seaShape";
import { calmFor } from "./eyes";
import type { FormPiece } from "./crystal";
import { bladeCut, collar, cutStone, growthCut, inlay, rim, setGem, type Bend } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The goldfish's forms (Chi, 2026-12-12): 水鰭騎士 → 水晶龍魚.
   Easy and bright: it leaves its bowl, and the water goes with it.

     0 寶寶   in its glass bowl on her necklace (companions.ts)
     1 少年   長鰭金魚: out of its bowl and on its way through a ring of water
              that stands by itself, its fins longer, two small barbels
     2 成年   水帶金魚: stood up on her ring to face the reader, its tail a
              gown of two tiers lying over it, a scarf of water behind it
     3 完全體 水鰭騎士: beside her, a fish's tail below, a skirt of fins cut
              from sea glass, a trident of ice, a bubble for a shield
     4 究極體 水晶龍魚: behind her, a dragon of a fish, its long body round
              her in a ring with a fin all down its back, antlers of ice, its
              two fins as wide as wings, the sea's light between its scales

   Made finer (Chi, 2026-12-15: 元素材質＋各自造型 · 魚鰭裙甲、三叉戟 · 金魚變
   龍魚): souls/fishShape.ts is its shape, souls/fishLook.ts what it wears at
   every age. All its armour is the shape of a fin or of a scale.
   ========================================================= */

const SIDES = [-1, 1] as const;
const SILK = [FINS.root, FINS.middle, FINS.edge] as const;
type Turns = { turn(part: THREE.Object3D, x: number, y: number, z: number): void };

const glacier = () => ice(0xbdf0ff, 0x0a5a9a, { lit: 1.1, frost: 0.08 });

/** A plate of sea glass set in gold, the shape of a fin: its root at the origin, hanging down -Y, its face to +Z. `lines` of gold run down it. */
function finPlate(d: Dress, length: number, top: number, foot: number, bend: Bend, o: { rays?: number; lines?: number; thick?: number } = {}) {
  const rays = o.rays ?? 4, outline = finOutline(length, top, foot, rays), thick = o.thick ?? 0.016, lines = o.lines ?? 3;
  return group(
    mesh(cutStone(outline, thick, { bend, cuts: [[0.82, 0.8], [0.5, 1]], middle: [0, -length * 0.5] }), d.glass),
    mesh(rim(outline, 0.006, 0.013, bend, true), d.metal),
    ...Array.from({ length: lines }, (_, i) => {
      const u = lines === 1 ? 0 : (i / (lines - 1)) * 2 - 1;
      return mesh(inlay([[u * top * 0.24, -length * 0.06], [u * foot * 0.24, -length * 0.45], [u * foot * 0.34, -length * 0.82]], 0.0045, 0.007, { bend, lift: thick * 0.95, steps: 5 }), d.metal);
    }),
  );
}

/**
 * Fins of sea glass laid over a breast, fanned down from its throat, the outer
 * ones first: `list` is each one's lean and its length. Each lies on the
 * breast at its root and its foot, and stands off as far as the breast is full
 * between the two.
 */
function gorget(d: Dress, on: (to: V3, way: V3, far?: number, lift?: number) => V3, list: ReadonlyArray<readonly [lean: number, length: number]>, o: { y: number; wide: number; foot: number; bend: number; thick: number }) {
  return list.map(([lean, length], i) => {
    const sin = Math.sin(lean), cos = Math.cos(lean), way: V3 = [sin * 0.95, 0, 1 - Math.abs(sin) * 0.3];
    const along = [0, 0.25, 0.5, 0.75, 1].map(t => new THREE.Vector3(...on([sin * (o.wide + t * length * 0.62), o.y - (1 - cos) * -o.wide * 0.6 - t * length * Math.max(0.3, cos), 0], way, 0.8)));
    const up = along[0].clone().sub(along[4]).normalize(), out = new THREE.Vector3(...way).normalize();
    out.addScaledVector(up, -out.dot(up)).normalize();
    const full = Math.max(...along.map(p => p.clone().sub(along[0]).dot(out))) + o.thick * (0.7 + i * 0.22);
    const at = along[0].addScaledVector(out, full);
    const plate = finPlate(d, length, o.foot * 0.46, o.foot, { x: o.bend }, { thick: o.thick });
    plate.position.copy(at);
    return stood(plate, [up.x, up.y, up.z], [out.x, out.y, out.z]);
  });
}

/** A wave's crest in gold, curling over itself, its foot at the origin. */
const crest = (size: number, side: number, metal: THREE.Material) =>
  mesh(inlay([[0, 0], [side * size * 0.5, size * 0.1], [side * size * 0.86, size * 0.52], [side * size * 0.56, size * 0.94], [side * size * 0.2, size * 0.74], [side * size * 0.34, size * 0.5]], size * 0.07, size * 0.09, { steps: 9 }), metal);

/** Pearls strung along a line. */
const string = (points: readonly V3[], r: number, count: number, d: Dress) => beads(points, r, count, d.pearl);

/** It swims where it is: its fins, its lobes, its barbels. */
const sways = (piece: Turns, list: readonly THREE.Object3D[], amp: number, speed: number, seed = 0) => (t: number, joy: number) =>
  list.forEach((one, i) => piece.turn(one, Math.sin(t * speed * 0.7 + i * 1.9 + seed) * amp * 0.5, Math.sin(t * speed + i * 1.3 + seed) * amp * (1 + joy), Math.sin(t * speed * 0.6 + i + seed) * amp * 0.4));

// ------------------------------------------------------------- 1 少年

/* 長鰭金魚 (made again, Chi, 2026-12-25: 不應該有相似的進化): out of its bowl. The glass is gone and the water stands
   by itself, a ring of it, and the fish is on its way through: its fins longer than it is, two small barbels. */
function buildYoung(): FormPiece {
  const d = dressOf({ lit: 0.56, scale: 0.019, much: 0.4, which: 2 }), R = 0.225, Y = -0.4, Z = 0.15;
  const one = goldfish(1, d, { turn: 0.62, veil: 1.02, fine: 0.85, calm: calmFor(1), barbels: 0.24 }), { head } = one;
  const UP = [0, 0.02, 0.02] as const, DOWN = [0, -0.05, 0.04] as const;
  head.look.group.position.set(...UP);
  const swimmer = group(one.group);
  swimmer.scale.setScalar(0.315);
  swimmer.position.set(0.035, 0.005, 0.06);
  swimmer.rotation.set(0, -0.6, 0.3);
  // The ring: water, thicker and thinner as it goes round, a drop or two standing off it.
  const hoop = stream(Array.from({ length: 25 }, (_, i): V3 => { const a = (i / 24) * Math.PI * 2.06 + Math.PI / 2, r = R + Math.sin(a * 3 + 1) * 0.011; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 2) * 0.02]; }), 0.026, d.water, { segments: 72, around: 9, swell: 0.2 });
  const curl = SIDES.map(side => stream([[side * R * 0.72, -R * 0.74, 0.02], [side * R * 1.04, -R * 0.62, 0.05], [side * R * 1.36, -R * 0.24, 0.03], [side * R * 1.4, R * 0.16, 0.0], [side * R * 1.2, R * 0.26, 0.0]], 0.012, d.water, { segments: 20, around: 7 }));
  const drops = Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + 0.4, r = R * (1.2 + (i % 3) * 0.09); return mesh(shapes.sphere(0.009 + (i % 3) * 0.004, 9, 7), d.water, Math.cos(a) * r, Math.sin(a) * r * 0.9, 0.03); });
  // Held where it hangs by a wave of gold with a pearl in it.
  const clasp = group(...SIDES.map(side => at(turned(crest(0.075, side, d.metal), 0, 0, side * 0.5), side * 0.006, R + 0.002, 0.024)), mesh(shapes.sphere(0.02, 12, 9), d.pearl, 0, R + 0.022, 0.034), mesh(shapes.torus(0.026, 0.0065, 7, 18), d.metal, 0, R + 0.05, -0.004));
  const ring = group(hoop, ...curl, ...drops, clasp), pendant = group(ring, swimmer);
  pendant.position.set(0, Y, Z);
  finerSkin(swimmer);
  const held = group(fineChain(d.metal));
  held.userData.holdsUp = true;
  const front = group(held, pendant);
  formLife(front, {
    seed: 100, head, up: UP, down: DOWN, tilt: 0.1, body: one.body, snore: [0.5, 0.5, 0.3],
    lights: [{ parent: pendant, at: [0, 0.0, 0.0], colour: SEA, size: 0.5, base: 0.28 }],
    more: piece => {
      const fins = sways(piece, [one.tail], 0.08, 1.2);
      return f => {
        one.swim(f, 2, 0.2 + f.joy * 0.6, 1, false);
        fins(f.t, f.joy);
        // Through, and back, and through: it never gets tired of it.
        const go = Math.sin(f.c * 0.8) * (0.3 + f.awake * 0.7);
        piece.move(swimmer, go * 0.03 + f.joy * 0.02, Math.sin(f.t * 1.2) * 0.008 + f.joy * Math.abs(Math.sin(f.t * 6)) * 0.03, go * 0.02);
        piece.turn(swimmer, 0, -go * 0.12, Math.cos(f.c * 0.8) * 0.06 + f.joy * Math.sin(f.t * 6) * 0.16);
        piece.turn(hoop, 0, 0, f.c * 0.25);
        curl.forEach((c, i) => piece.turn(c, 0, 0, Math.sin(f.t * 0.9 + i * 2) * 0.05));
        drops.forEach((drop, i) => piece.move(drop, 0, Math.sin(f.t * 1.4 + i * 1.7) * 0.012, 0));
      };
    },
  });
  delete head.look.head.userData.closeLook;
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 水帶金魚 (made again, Chi, 2026-12-26: 先改這三隻): the dancer. It has turned to face the reader and stands on its
   tail, and the tail is a gown: two tiers of it all the way round, lying over her ring; a scarf of water goes up behind its head. */
function buildRibbon(): FormPiece {
  const d = dressOf({ lit: 0.62, scale: 0.05, much: 0.4, which: 1 }), silk = [FINS.root, 0xff6a22, 0xffb676] as const;
  const scales = d.scales(BODY, [0, -1, 0]), pale = d.scales(PALE, [0, -1, 0]);
  const head = goldHead(2, d, { scale: 0.47, at: [0, 0.56, 0.05], calm: calmFor(2), barbels: 0.3 });
  const UP = [0, 0.05, 0.02] as const, DOWN = [0, -0.06, 0.05] as const;
  head.look.group.position.set(...UP);
  const body = group(
    ball(scales, [0, 0.36, -0.02], [0.19, 0.2, 0.17]), ball(pale, [0, 0.34, 0.05], [0.15, 0.17, 0.125]),
    tube(scales, [[0, 0.3, 0], [0, 0.18, 0], [0, 0.07, 0]], [0.17, 0.105, 0.085], 9, 12),
  );
  /* The gown. A lobe to either side of her ring lies along it; those before and behind hang down past it. */
  const lobe = (i: number, n: number, off: number, o: { long: number; flat: number; drop: number; fall: number; y: number; r: number; seed: number }) => {
    const a = ((i + off) / n) * Math.PI * 2, half = (Math.PI / n) * 1.16, way = (b: number): V3 => [Math.sin(b), -o.flat - o.drop * Math.cos(b) ** 2, Math.cos(b)], over = Math.cos(a) ** 2;
    const one = group(veil({ from: way(a - half), to: way(a + half), length: u => o.long * (0.9 + 0.14 * Math.sin(u * Math.PI)), fall: [Math.sin(a) * 0.06, -o.fall * (0.35 + over), Math.cos(a) * 0.06], ruffle: 0.07, folds: 2.2, rays: 10, seed: o.seed + i, colours: silk, rows: 8, cols: 13 }, d.film));
    one.position.set(Math.sin(a) * o.r, o.y, Math.cos(a) * o.r);
    return one;
  };
  const under = Array.from({ length: 6 }, (_, i) => lobe(i, 6, 0.5, { long: 0.68, flat: 0.2, drop: 0.3, fall: 0.3, y: 0.09, r: 0.05, seed: 20 }));
  const over = Array.from({ length: 5 }, (_, i) => lobe(i, 5, 0, { long: 0.38, flat: 0.12, drop: 0.24, fall: 0.3, y: 0.155, r: 0.07, seed: 40 }));
  const gown = group(...under, ...over);
  // Its two fins held out for sleeves, and the one down its back.
  const sleeves = SIDES.map(side => {
    const one = group(veil({ from: [side, 0.42, 0.1], to: [side * 0.62, -0.62, 0.3], length: u => 0.4 * (0.86 + 0.2 * Math.sin(u * Math.PI)), fall: [0, -0.2, 0], ruffle: 0.06, folds: 2, rays: 9, seed: side + 10, colours: silk, rows: 7, cols: 12 }, d.film));
    one.position.set(side * 0.155, 0.4, 0.05);
    return one;
  });
  const back = group(veil({ root: [[0, 0.12, 0], [0, -0.2, 0.02]], from: [0, 1, -0.35], to: [0, 0.05, -1], length: 0.36, fall: [0, -0.05, -0.05], ruffle: 0.07, folds: 2.4, rays: 11, seed: 8, colours: silk, rows: 7, cols: 13 }, d.film));
  back.position.set(0, 0.5, -0.15);
  // Its scarf of water, worn as a dancer in the clouds wears hers: up behind its head in one arch, over both sleeves, its ends let go.
  const half = [[0.0, 0.985, -0.2], [0.2, 0.93, -0.19], [0.345, 0.77, -0.14], [0.36, 0.58, -0.05], [0.315, 0.44, 0.08], [0.39, 0.32, 0.2], [0.55, 0.26, 0.24], [0.64, 0.36, 0.2], [0.735, 0.4, 0.12]] as const;
  const gauze = finFilm({ ray: 0xf2feff, glow: 0x0a5a9a, clear: 0.86, lit: 0.8 });
  const sash = group(frill([...[...half].reverse().map(([x, y, z]): V3 => [-x, y - (x > 0.5 ? 0.05 : 0), z]), ...half.slice(1).map(([x, y, z]): V3 => [x, y, z])], t => 0.05 + 0.026 * Math.abs(t * 2 - 1) ** 2, { ruffle: 0.3, folds: 5, twist: 1.2, rows: 60, cols: 5, colour: 0x5cc4f2, facing: [0, 0.2, 1] }, gauze));
  const belt = string(Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * Math.PI * 2; return [Math.sin(a) * 0.118, 0.172, Math.cos(a) * 0.118]; }), 0.0125, 30, d);
  const buckle = group(at(setGem(0.05, d.glass, d.metal, { sides: 10, claws: 6 }), 0, 0, 0), ...SIDES.map(side => at(turned(crest(0.07, side, d.metal), 0, 0, side * -0.4), side * 0.04, -0.018, -0.004)));
  buckle.position.set(0, 0.17, 0.128);
  // Sea glass under its chin, pearls either side of it.
  const place = head.on([0, -0.3, 0.1], [0, -0.55, 1], 0.9, 0.012);
  const pendant = group(at(setGem(0.056, d.glass, d.metal, { sides: 10, claws: 6 }), 0, 0, 0.012), at(turned(mesh(growthCut(0.014, 0.075, 3), d.glass), Math.PI), 0, -0.07, 0.006));
  pendant.position.set(...place);
  pendant.rotation.x = 0.45;
  pendant.scale.setScalar(1.4);
  head.look.head.add(pendant, string([[-0.36, -0.14, 0.0], [-0.29, -0.28, 0.2], [0, -0.33, 0.33], [0.29, -0.28, 0.2], [0.36, -0.14, 0.0]], 0.026, 17, d));
  const dancer = group(body, gown, ...sleeves, back, sash, belt, buckle, head.face);
  dancer.position.set(0, 0.2, 0.02);
  const front = group(dancer);
  finerSkin(front);
  asLimb("hand", sleeves[1], { up: [-0.5, 0, 0.75], root: "own" });
  asLimb("far", sleeves[0], { up: [-0.5, 0, -0.75], root: "own" });
  formLife(front, {
    seed: 101, head, up: UP, down: DOWN, tilt: 0.1, body,
    lights: [{ parent: dancer, at: [0, 0.17, 0.26], colour: SEA, size: 0.4, base: 0.5 }],
    more: piece => {
      const hem = sways(piece, [...under, ...over], 0.05, 1.3);
      return f => {
        hem(f.t, f.joy);
        // It sways from the waist; touched, it swirls its gown one way and then the other.
        const step = Math.sin(f.c * 0.7) * (0.3 + f.awake * 0.7);
        piece.turn(dancer, 0, step * 0.12 + Math.sin(f.t * 4) * f.joy * 0.5, step * 0.05);
        piece.move(dancer, step * 0.02, Math.sin(f.t * 1.3) * 0.008 + f.joy * Math.abs(Math.sin(f.t * 4)) * 0.03, 0);
        piece.turn(gown, 0, -Math.sin(f.t * 4 - 0.7) * f.joy * 0.35, 0);
        sleeves.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.6 + i) * 0.08, 0, (i ? 1 : -1) * (Math.sin(f.t * 1.1 + i * 0.6) * 0.1 + f.joy * 0.3 - (1 - f.awake) * 0.35)));
        piece.turn(back, 0, Math.sin(f.t * 1.2) * 0.12, 0);
        piece.turn(sash, Math.sin(f.t * 0.8) * 0.03, Math.sin(f.t * 0.6 + 1) * 0.06, 0);
        head.barbels.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.3 + i) * 0.14, 0, 0));
      };
    },
  });
  return ringForm(front, 100, 1.5);
}

// ------------------------------------------------------------- 3 完全體

/** A trident up +Y, held at the origin: a shaft wound with gold, three prongs of ice. */
function trident(d: Dress, blade: THREE.Material) {
  const shaft = shapes.cylinder(0.0125, 0.0145, 1.5, 8);
  shaft.deleteAttribute("uv");
  const wound = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 34 }, (_, i) => { const a = i * 0.72, y = -0.5 + i * 0.0105; return new THREE.Vector3(Math.cos(a) * 0.0155, y, Math.sin(a) * 0.0155); })), 34, 0.003, 3);
  wound.deleteAttribute("uv");
  const leaf = [[0, 0.016], [0.16, 0.03], [0.42, 0.036], [0.72, 0.02], [0.92, 0.007]] as const;
  return group(
    mesh(shaft, d.glass, 0, 0.07, 0), mesh(wound, d.metal),
    ...[-0.67, -0.14, 0.2, 0.62, 0.78].map((y, i) => at(collar(i ? 0.0185 : 0.021, 0.032, d.metal, 8), 0, y, 0)),
    at(mesh(bladeCut(0.36, leaf, 0.017), blade), 0, 0.87, 0),
    // Its outer two spring from a wave of gold either side.
    ...SIDES.flatMap(side => [
      at(mesh(bladeCut(0.27, [[0, 0.014], [0.2, 0.026], [0.5, 0.026], [0.8, 0.012], [0.94, 0.005]], 0.015, 0.2, t => side * 0.03 * Math.sin(t * Math.PI)), blade), side * 0.112, 0.895, 0),
      ...[0, Math.PI].map(y => turned(at(mesh(inlay([[side * (y ? -1 : 1) * 0.006, -0.02], [side * (y ? -1 : 1) * 0.07, -0.012], [side * (y ? -1 : 1) * 0.112, 0.03], [side * (y ? -1 : 1) * 0.112, 0.075]], 0.013, 0.015, { steps: 8 }), d.metal), 0, 0.85, 0), 0, y)),
      at(turned(crest(0.06, side, d.metal), 0, 0, side * 1.9), side * 0.05, 0.84, 0.006),
      at(collar(0.02, 0.03, d.metal, 6), side * 0.112, 0.9, 0),
    ]),
    at(setGem(0.03, blade, d.metal, { sides: 10, claws: 5 }), 0, 0.855, 0.014),
    at(turned(mesh(growthCut(0.017, 0.1, 2), blade), Math.PI), 0, -0.685, 0),
  );
}

/** A bubble carried as a shield, its face to +Z: a dome of water in a ring of gold, waves breaking round it, small ones inside. */
function bubbleShield(r: number, d: Dress, jewel: THREE.Material) {
  const dome = shapes.sphere(r, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  dome.rotateX(Math.PI / 2);
  const ring = shapes.torus(r, 0.0135, 5, 30);
  ring.deleteAttribute("uv");
  const bubbles = [[0.42, 0.3, 0.1], [-0.46, 0.16, 0.075], [0.2, -0.5, 0.085], [-0.3, -0.44, 0.055], [0.05, 0.56, 0.05]] as const;
  return group(
    at(sizedZ(mesh(dome, d.water), 0.42), 0, 0, 0.0), mesh(ring, d.metal),
    ...bubbles.map(([x, y, s]) => mesh(shapes.sphere(r * s, 8, 6), d.water, x * r, y * r, r * 0.1)),
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return at(turned(crest(r * 0.3, 1, d.metal), 0, 0, a), Math.cos(a - Math.PI / 2) * r * 0.98, Math.sin(a - Math.PI / 2) * r * 0.98, 0.02); }),
    // Three fins of gold meet at the stone in its middle, over a bar it is held by.
    ...[0, 1, 2].map(i => turned(at(group(mesh(inlay([[0, r * 0.2], [r * 0.05, r * 0.55], [0, r * 0.96]], 0.008, 0.012, { steps: 6 }), d.metal)), 0, 0, 0.0), 0, 0, (i / 3) * Math.PI * 2)),
    at(setGem(r * 0.19, jewel, d.metal, { sides: 12, claws: 6 }), 0, 0, r * 0.4),
    turned(mesh(shapes.cylinder(0.01, 0.01, r * 1.96, 6), d.metal, 0, 0, -0.012), 0, 0, 0.3),
  );
}
const sizedZ = <T extends THREE.Object3D>(one: T, z: number): T => { one.scale.z = z; return one; };

/* 水鰭騎士: beside her, a fish's tail below, a skirt of fins in sea glass, a trident of ice, a bubble for a shield. */
function buildFinKnight(): FormPiece {
  const d = dressOf({ lit: 0.62, scale: 0.026, much: 0.36, which: 7, finGlow: 0xa03808 }), blade = glacier();
  const main = d.scales(BODY), pale = d.scales(PALE);
  const trunk = [
    tube(main, [[0, 0.8, -0.015], [0, 0.94, 0.0], [0, 1.08, 0.005], [0, 1.22, 0]], [0.135, 0.12, 0.16, 0.115], 12, 10),
    ball(main, [0, 1.1, 0.0], [0.205, 0.135, 0.14]),
    ball(pale, [0, 1.0, 0.045], [0.105, 0.15, 0.1]),
    ...SIDES.map(side => ball(main, [side * 0.195, 1.165, -0.005], [0.075, 0.075, 0.075])),
  ];
  const neck = tube(main, [[0, 1.2, 0], [0, 1.3, 0.005], [0, 1.44, 0.02]], [0.125, 0.115, 0.15], 7, 8);
  // Its tail, down and forward to where it stands on it.
  const lower: V3[] = [[0, 0.86, -0.01], [0, 0.64, 0.015], [0.015, 0.4, -0.075], [0.035, 0.2, -0.085], [0.05, 0.09, 0.02], [0.055, 0.075, 0.13]];
  const stem = [tube(main, lower, [0.135, 0.165, 0.13, 0.09, 0.06, 0.04], 22, 12), tube(pale, lower.slice(0, 5).map(([x, y, z], i) => [x, y, z + [0.03, 0.05, 0.045, 0.034, 0.014][i]] as V3), [0.1, 0.12, 0.092, 0.062, 0.045], 16, 10)];
  const flukes = SIDES.flatMap(side => [
    veil({ from: [side * 0.2, -0.16, 1], to: [side, 0.36, 0.25], length: u => 0.4 + 0.16 * u, fall: [0, -0.05, 0], ruffle: 0.06, folds: 2.2, rays: 11, seed: side + 2, colours: SILK }, d.film),
    veil({ from: [side * 0.75, 0.42, 0.5], to: [side * 0.5, 1, 0.1], length: 0.44, fall: [side * 0.16, -0.14, 0.05], ruffle: 0.07, folds: 2, rays: 9, seed: side + 5, colours: SILK, rows: 7, cols: 12 }, d.film),
  ]).map(one => at(group(one), 0.055, 0.085, 0.12));
  // Breast: fins of sea glass in gold, fanned down from its throat.
  const on = surfaceOf([...trunk, ...stem]);
  const mail = gorget(d, on, [[-1.25, 0.2], [1.25, 0.2], [-0.66, 0.27], [0.66, 0.27], [0, 0.33]], { y: 1.16, wide: 0.05, foot: 0.17, bend: 0.2, thick: 0.013 });
  const jewel = turned(at(setGem(0.04, blade, d.metal, { sides: 10, claws: 6 }), 0, 1.15, on([0, 1.15, 0], [0, 0, 1], 0.6)[2] + 0.022), -0.1);
  const waves = SIDES.map(side => at(turned(crest(0.075, side, d.metal), 0, side * 0.42, 0), side * 0.04, 1.165, on([side * 0.06, 1.165, 0], [side * 0.3, 0, 1], 0.6)[2] + 0.02));
  const collarPearls = string([[-0.125, 1.235, 0.035], [-0.085, 1.195, 0.115], [0, 1.18, 0.145], [0.085, 1.195, 0.115], [0.125, 1.235, 0.035]], 0.017, 13, d);
  // The skirt: a ring of pearls and gold, fins of glass over fins of silk.
  const round = (a: number, r: number): V3 => [Math.sin(a) * r, 0.845, Math.cos(a) * r * 0.94 - 0.005];
  const belt = string(Array.from({ length: 9 }, (_, i) => round((i / 8) * Math.PI * 2, 0.157)), 0.017, 20, d);
  const skirt = [-2, 2, -1, 1, 0].map((i, n) => {
    const a = i * 0.66, way: V3 = [Math.sin(a), 0, Math.cos(a)], [x, y, z] = round(a, 0.152 + n * 0.002);
    return stood(at(finPlate(d, i ? 0.25 - Math.abs(i) * 0.012 : 0.3, 0.085, 0.175, { x: 0.12 }), x, y, z), [-way[0] * 0.42, 1, -way[2] * 0.42], [way[0], 0.42, way[2]]);
  });
  const silk = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6 + Math.PI / 6, b = a - 0.62, c = a + 0.62, r = 0.13;
    const p: V3 = [Math.sin(b) * r, 0, Math.cos(b) * r], q: V3 = [Math.sin(c) * r, 0, Math.cos(c) * r];
    return at(group(veil({ root: [p, q], from: [Math.sin(b) * 0.6, -1, Math.cos(b) * 0.6], to: [Math.sin(c) * 0.6, -1, Math.cos(c) * 0.6], length: i === 2 ? 0.5 : 0.42, fall: [0, -0.06, 0], ruffle: 0.07, folds: 2, rays: 9, seed: i + 3, colours: SILK, rows: 7, cols: 12 }, d.film)), 0, 0.84, -0.005);
  });
  const body = group(...trunk, neck, ...mail, jewel, ...waves, collarPearls, belt);
  const arms = SIDES.map(side => {
    const shoulder = ([[[1, 0.42, 0.1], 0.2], [[1, -0.2, 0.28], 0.215], [[0.8, -0.85, 0.42], 0.2]] as const).map(([way, l], i) => {
      const along: V3 = [side * way[0], way[1], way[2]], out: V3 = [side * 0.25, 0.8 - i * 0.28, 1];
      return stood(at(finPlate(d, l, 0.06, 0.135, { x: 0.13, y: 0.4 }, { lines: 2 }), side * 0.028, 0.038 - i * 0.012, 0.05 + i * 0.006), [-along[0], -along[1], -along[2]], out);
    });
    const flare = at(group(veil({ from: [side * 0.5, 1, -0.2], to: [side * 0.95, -0.35, -0.4], length: 0.3, ruffle: 0.06, folds: 1.8, rays: 9, seed: side + 20, colours: SILK, rows: 6, cols: 12 }, d.film)), side * 0.02, 0.03, -0.03);
    const cuff = at(group(veil({ root: [[side * 0.005, 0.1, 0], [0, -0.1, 0.07]], from: [side * 0.75, 0.75, -0.55], to: [side * 0.5, -0.5, -0.5], length: 0.17, fall: [0, -0.1, -0.1], ruffle: 0.07, folds: 1.6, rays: 7, seed: side + 24, colours: SILK, rows: 5, cols: 10 }, d.film)), side * 0.035, -0.26, 0.0);
    const bracer = stood(at(finPlate(d, 0.15, 0.085, 0.07, { x: 0.05 }, { rays: 2, lines: 1, thick: 0.012 }), side * 0.058, -0.205, 0.028), [side * 0.2, 0.8, -0.55], [side * 0.75, 0.4, 0.62]);
    const arm = group(
      ...softArm(main, pale, side),
      bracer, cuff, ...shoulder, flare,
    );
    arm.position.set(side * 0.245, 1.17, 0);
    arm.rotation.z = side * 0.26;
    arm.userData.silk = heldHere([cuff, flare]);
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const spear = trident(d, blade);
  spear.position.set(0, -0.435, 0.152);
  spear.rotation.set(0.04, 0, 0.28);
  swordArm.add(spear);
  const bubble = bubbleShield(0.235, d, blade);
  bubble.position.set(0.03, -0.4, 0.2);
  bubble.rotation.set(-0.04, 0.3, -0.26);
  shieldArm.add(bubble);

  const face = goldHead(3, d, { scale: 0.58, at: [0, 1.49, 0.045], calm: calmFor(3), barbels: 0.3 });
  face.face.rotation.y = 0.2;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // Its back fin for a crest, from its brow to its nape; a band of pearls, a fin of glass over its brow.
  const plume = at(group(veil({ root: [[0, 0.0, 0.2], [0, -0.16, -0.38]], from: [0, 1, 0.12], to: [0, 0.35, -1], length: u => 0.46 - 0.1 * Math.abs(u - 0.4), fall: [0, 0.02, -0.2], ruffle: 0.06, folds: 2.4, rays: 13, seed: 4, colours: SILK }, d.film)), 0, 0.44, 0.0);
  const brow = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map(u => face.on([0, 0.16 + 0.1 * (1 - Math.abs(u)), 0], [Math.sin(u * 1.35), 0.42 - 0.1 * Math.abs(u), Math.cos(u * 1.35)], 0.9, 0.012));
  const peak = face.on([0, 0.2, 0], [0, 0.62, 1], 0.9, 0.006);
  face.look.head.add(plume, string(brow, 0.021, 17, d),
    stood(at(finPlate(d, 0.17, 0.05, 0.13, { x: 0.2 }, { lines: 1 }), peak[0], peak[1] + 0.035, peak[2] - 0.02), [0, -1, 0.36], [0, 0.4, 1]),
    stood(at(setGem(0.036, blade, d.metal, { sides: 10, claws: 5 }), peak[0], peak[1], peak[2] + 0.02), [0, 1, -0.5], [0, 0.5, 1]));
  // Two long fins from its shoulders, for a cloak.
  const cloak = SIDES.map(side => at(group(veil({ root: [[side * 0.05, 0.02, 0], [0, -0.12, 0]], from: [side, 0.35, -0.5], to: [side * 0.22, -1, -0.45], length: u => 0.62 + 0.32 * u, fall: [0, -0.2, -0.06], ruffle: 0.06, folds: 2.6, rays: 14, seed: side + 30, colours: SILK, rows: 10, cols: 18 }, d.film)), side * 0.07, 1.18, -0.11));
  const front = group(...stem, ...flukes, ...silk, ...skirt, body, ...arms, face.face, ...cloak);
  finerSkin(front);
  formLife(front, {
    seed: 103, head: face, up: UP, down: DOWN, body, swordArm, shieldArm, weapon: spear,
    wings: cloak.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.6, joy: 0.25 })),
    lights: [{ at: [0, 1.11, 0.24], colour: SEA, size: 0.3, base: 0.55 }, { parent: bubble, at: [0, 0, 0.12], colour: 0x9fe6ff, size: 0.4, base: 0.45 }],
    more: piece => {
      const tail = sways(piece, flukes, 0.12, 1.5), hem = sways(piece, silk, 0.06, 1.2, 2), cuffs = sways(piece, arms.flatMap(arm => arm.userData.silk as THREE.Object3D[]), 0.12, 1.8, 4);
      return f => {
        tail(f.t, f.joy); hem(f.t, f.joy); cuffs(f.t, f.joy);
        piece.turn(plume, Math.sin(f.t * 0.9) * 0.03 - f.joy * 0.2, 0, Math.sin(f.t * 1.2) * 0.04);
        face.barbels.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.3 + i) * 0.14, 0, 0));
      };
    },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 水晶龍魚: behind her, a dragon of a fish: its body round her in a ring, a fin all down its back, antlers of ice. */
function buildDragonFish(): FormPiece {
  const d = dressOf({ lit: 1, scale: 0.036, much: 0.34, which: 6, glow: 0x1e9ad8, finGlow: 0x2a86b8, clear: 0.92 }), horn = glacier();
  const main = d.scales(BODY), pale = d.scales(PALE);
  const line: V3[] = [
    [-0.03, 0.98, 0.1], [-0.01, 0.7, 0.07], [0, 0.4, 0.06], [0.02, 0.08, 0.02], [0.14, -0.26, -0.1], [0.5, -0.52, -0.3], [0.92, -0.36, -0.42],
    [1.16, 0.08, -0.48], [1.13, 0.6, -0.54], [0.82, 1.06, -0.6], [0.32, 1.34, -0.64], [-0.26, 1.36, -0.64], [-0.78, 1.1, -0.6], [-1.12, 0.66, -0.52], [-1.2, 0.16, -0.42],
  ];
  const radii = [0.17, 0.18, 0.25, 0.3, 0.27, 0.235, 0.22, 0.205, 0.19, 0.175, 0.155, 0.135, 0.11, 0.085, 0.055];
  const curve = new THREE.CatmullRomCurve3(line.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const chest = [
    tube(main, line.slice(0, 5), radii.slice(0, 5), 14, 14),
    ball(main, [0, 0.2, 0.05], [0.33, 0.34, 0.29]),
    ball(pale, [0, 0.16, 0.13], [0.22, 0.34, 0.24]),
    tube(pale, [[-0.02, 0.86, 0.17], [0, 0.55, 0.19], [0, 0.3, 0.2]], [0.11, 0.15, 0.17], 8, 10),
  ];
  // Its belly is toward the middle of the ring all the way round.
  const MID = new THREE.Vector3(0, 0.42, 0);
  const inward = (p: THREE.Vector3): V3 => { const w = new THREE.Vector3(MID.x - p.x, MID.y - p.y, 0.28).normalize(); return [w.x, w.y, w.z]; };
  const coil = [
    tube(main, line.slice(3), radii.slice(3), 56, 12),
    tube(pale, line.slice(4).map((q, i) => { const w = inward(new THREE.Vector3(...q)), r = radii[i + 4] * 0.34; return [q[0] + w[0] * r, q[1] + w[1] * r, q[2] + w[2] * r] as V3; }), radii.slice(4).map(r => r * 0.76), 46, 10),
  ];
  const body = group(...chest);
  // A fin all down its back, a mane at its neck, low along its side, high again before its tail.
  const radiusAt = (u: number) => { const x = u * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(x)); return radii[i] + (radii[i + 1] - radii[i]) * (x - i); };
  const back = ridge(curve, {
    span: [0.17, 0.965], rays: 90, rows: 5, cols: 110, folds: 15, ruffle: 0.2, lean: 0.75, seed: 3, colours: SILK,
    out: (_u, p) => { const w = inward(p); return [-w[0], -w[1], -w[2] * 0.2]; },
    sunk: u => radiusAt(0.17 + u * 0.795) * 0.72,
    tall: u => 0.2 + 0.1 * Math.sin(u * Math.PI * 5) ** 2 + 0.1 * u,
  }, d.film);
  const end = curve.getPointAt(0.985), along = curve.getTangentAt(0.97);
  const { whole: tail, lobes } = veilTail(0.95, FINS, d.film, { spread: 0.9, fall: 0.12, part: 0.4, seed: 4, rows: 11, cols: 18 });
  tail.position.copy(end);
  // Its own -X along the way its body ends.
  tail.rotation.z = Math.atan2(along.y, along.x) + Math.PI;
  const fins = SIDES.map(side => {
    const pivot = group(
      veil({ from: [side * 0.62, 1, -0.16], to: [side, -0.34, -0.06], length: u => 1.42 - 0.34 * u, fall: [0, -0.1, -0.12], ruffle: 0.05, folds: 3.2, rays: 17, cup: -0.06, seed: side + 3, colours: SILK, rows: 13, cols: 26 }, d.film),
      veil({ from: [side, 0.1, 0.1], to: [side * 0.42, -1, 0.06], length: u => 0.92 - 0.12 * u, fall: [0, -0.14, -0.04], ruffle: 0.06, folds: 2.6, rays: 13, seed: side + 7, colours: SILK, rows: 9, cols: 18 }, d.film),
    );
    pivot.position.set(side * 0.24, 0.36, 0.02);
    return pivot;
  });
  // Great fins of sea glass down its breast, and where they meet the sea's own light.
  const on = surfaceOf(chest);
  const mail = gorget(d, on, [[-1.5, 0.36], [1.5, 0.36], [-0.98, 0.43], [0.98, 0.43], [-0.49, 0.5], [0.49, 0.5], [0, 0.58]], { y: 0.42, wide: 0.07, foot: 0.25, bend: 0.36, thick: 0.02 });
  const heartAt: V3 = [0, mail[6].position.y - 0.02, mail[6].position.z + 0.035];
  const heart = group(
    setGem(0.084, horn, d.metal, { sides: 12, claws: 8 }),
    ...SIDES.flatMap(side => [at(turned(crest(0.17, side, d.metal), 0, 0, side * -0.25), side * 0.085, -0.02, -0.012), at(turned(crest(0.11, side, d.metal), 0, 0, side * -1.1), side * 0.06, -0.075, -0.006)]),
  );
  heart.position.set(...heartAt);
  heart.rotation.x = -0.05;
  const collarPearls = string([[-0.24, 0.6, 0.12], [-0.17, 0.48, 0.28], [0, 0.43, 0.36], [0.17, 0.48, 0.28], [0.24, 0.6, 0.12]], 0.028, 15, d);

  const face = goldHead(4, d, { scale: 0.86, at: [-0.04, 1.02, 0.26], calm: calmFor(4) });
  face.face.rotation.y = 0.14;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  const { head } = face.look;
  const antlers = SIDES.map(side => { const p = face.on([side * 0.17, 0.2, -0.02], [side * 0.3, 1, -0.05], 0.9, -0.03); return at(turned(antler(0.66, 0.05, side, horn, { tines: 4, seed: side + 2, lean: 0.5 }), -0.22, 0, side * -0.2), ...p); });
  const cups = SIDES.map(side => { const p = face.on([side * 0.17, 0.2, -0.02], [side * 0.3, 1, -0.05], 0.9, -0.012); return at(turned(collar(0.06, 0.05, d.metal, 9), -0.2, 0, side * -0.2), ...p); });
  // A mane of fins behind its gills, and a crest along its crown.
  const mane = SIDES.flatMap(side => [0, 1, 2].map(i => {
    const a = 0.95 - i * 0.85, p = face.on([side * 0.1, Math.sin(a) * 0.14, -0.22], [side * Math.cos(a), Math.sin(a), 0], 0.9, -0.05);
    return at(group(veil({ from: [side * Math.cos(a + 0.42), Math.sin(a + 0.42), -0.35], to: [side * Math.cos(a - 0.42), Math.sin(a - 0.42), -0.35], length: 0.56 - i * 0.05, fall: [0, -0.1, -0.1], ruffle: 0.07, folds: 2, rays: 9, seed: side + i * 2 + 12, colours: SILK, rows: 7, cols: 12 }, d.film)), ...p);
  }));
  const plume = at(group(veil({ root: [[0, 0.0, 0.14], [0, -0.16, -0.4]], from: [0, 1, 0.05], to: [0, 0.4, -1], length: u => 0.42 - 0.1 * Math.abs(u - 0.4), fall: [0, 0.02, -0.2], ruffle: 0.06, folds: 2.4, rays: 13, seed: 4, colours: SILK }, d.film)), 0, 0.45, 0.0);
  // A dragon's whiskers, long, off its lip.
  const whiskers = SIDES.map(side =>
    at(group(barbel([[0, 0, 0], [side * 0.2, 0.02, 0.1], [side * 0.46, -0.2, 0.06], [side * 0.62, -0.56, -0.02], [side * 0.86, -0.72, -0.1]], 0.0135, d.thread)), side * 0.1, face.lipAt, face.front(side * 0.1, face.lipAt) - 0.008));
  const browAt = face.on([0, 0.2, 0], [0, 0.55, 1], 0.9, 0.012);
  const diadem = at(turned(group(
    setGem(0.05, horn, d.metal, { sides: 12, claws: 6 }),
    ...SIDES.map(side => at(turned(crest(0.13, side, d.metal), 0, 0, side * -0.3), side * 0.05, -0.01, -0.014)),
  ), -0.5), ...browAt);
  head.add(...antlers, ...cups, ...mane, plume, ...whiskers, diadem);

  const front = group(...coil, back, tail, ...fins, body, ...mail, heart, collarPearls, face.face);
  finerSkin(front);
  formLife(front, {
    seed: 107, head: face, up: UP, down: DOWN, body,
    wings: fins.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.45, joy: 0.28 })),
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.12], colour: 0x9fe8ff, size: 0.6, base: 0.75 }],
    more: piece => {
      const ends = sways(piece, lobes, 0.12, 1.1), manes = sways(piece, mane, 0.07, 0.9, 1), feels = sways(piece, whiskers, 0.09, 0.8, 3);
      return f => {
        ends(f.t, f.joy); manes(f.t, f.joy); feels(f.t, f.joy);
        piece.turn(plume, Math.sin(f.t * 0.9) * 0.03 - f.joy * 0.2, 0, Math.sin(f.t * 1.2) * 0.04);
      };
    },
  });
  return behindForm(front);
}

export const GOLDFISH_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildRibbon, 3: buildFinKnight, 4: buildDragonFish };
