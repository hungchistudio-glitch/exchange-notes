import * as THREE from "three";

import { Mouth } from "../companions";
import { group, mesh } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { ball, fox, foxFoot, HAIR, lock, tube, type V3 } from "../souls/foxShape";
import { jade, vine } from "../souls/leafShape";
import { bambooLeaf, HONEY, PANDA, PANDA_EYES, pandaBrush, pandaHeadShape, pandaLeg, pandaRings, pandaTail, type PandaCoat } from "../souls/pandaShape";
import { asArms, asLimb, rides } from "../souls/limbs";
import { Glow } from "../souls/props";
import { TAU } from "../souls/soul";
import { bead, cane, carvedPlate, crescentCut, cutFace, rounded, slats, wood } from "../souls/woodShape";
import { energy, type FormPiece } from "./crystal";
import { calmFor, type EyeStage } from "./eyes";
import { collar, gold, inlay, mirrored, rim, setGem, stone, type Bend, type V2 } from "./jewels";
import { addTail, at, behindForm, besideForm, followTips, formLife, ringForm, tipsOf, turned } from "./kit";

/* =========================================================
   The red panda's forms (Chi, 2026-12-12): 竹影武僧 → 月輪守護.
   Sleepy and unhurried, so its route is the monk's, by moonlight.

     0 寶寶   asleep across the top of her like a hat (companions.ts)
     1 少年   竹燈小貓熊: up on its hind legs, hugging a cane of bamboo with a
              light in its cut top; a moonstone on its brow
     2 成年   午睡貓熊: lying asleep along the top of her ring under a blanket
              of bamboo slips (竹簡), a collar of bamboo leaves, its ringed
              tail hanging over the edge
     3 完全體 竹影武僧: standing beside her in mail of split bamboo, a rain hat
              on its back, beads round its neck, a staff that ends in a
              crescent, a lacquer shield with the moon's phases round it
     4 究極體 月輪守護: a guardian behind her, its own tail grown into a great
              ringed wheel round it, a moon in its chest, a crown of cut
              bamboo with light standing in it

   Made finer on 2026-12-15 (Chi: 照這個水準做 · 木 漆木鎏金 · 竹節甲、月牙杖):
   its body is souls/pandaShape.ts, its wood souls/woodShape.ts. Bamboo with a
   light in it is where the moon's child was found (竹取物語); the moon had
   been a hoop of crystal behind it, and is now its tail.
   ========================================================= */

const SIDES = [-1, 1] as const;
const MOONLIGHT = 0xffdf9c;
/** Grown: its coat a little lit, its dark parts still dark. */
const GUARDIAN: PandaCoat = { fur: 0xcb5c28, pale: 0xfff3de, dark: 0x2c1714, tear: 0x8a3416 };

/** What it wears is made of. */
const dress = () => ({
  bamboo: wood({ bamboo: 1, lit: 0.85 }),
  lacquer: wood({ dust: 0.14, lit: 0.7 }),
  metal: gold(0xe2ac52),
  moon: stone(0xf4f8ff, 0x7c9ee0, { lit: 1.25, scale: 0.16 }),
  light: energy(MOONLIGHT, 1.45),
  leaf: jade({ gilded: 0.85 }),
  cord: gold(0xc98a3a),
});
type Dress = ReturnType<typeof dress>;
const URUSHI = 0x240a08, VERMILION = 0x8e1d10;

/** A crescent of gold with a moonstone lying in it, facing +Z. */
const moonSet = (d: Dress, r: number, o: { claws?: number; open?: number } = {}) => group(
  mesh(crescentCut(r, r * 0.46, r * 0.17, o.open ?? 1.7), d.metal),
  at(setGem(r * 0.46, d.moon, d.metal, { sides: 10, claws: o.claws ?? 4 }), 0, r * 0.13, r * 0.04),
);

/** A cane cut slantwise with light standing in it, up +Y, in a collar of gold. */
function litCane(d: Dress, length: number, r: number, joints: readonly number[], slant = 1.5) {
  return group(
    cane({ length, r, joints, stain: HONEY, slant, taper: 0.94, around: 8 }, d.bamboo),
    cutFace({ length, r, slant, taper: 0.94, around: 8 }, d.bamboo, d.light),
    at(collar(r * 1.04, r * 0.62, d.metal, 8), 0, -r * 0.1, 0),
  );
}

/** Split bamboo laced with cord: `rows` are how high up it the cords run. */
function laced(d: Dress, o: { n: number; width: number; head: (u: number) => number; foot: (u: number) => number; rows: readonly number[]; bend?: Bend; seed?: number; joint?: number; thick?: number; cord?: number; round?: boolean }) {
  const { plate, on } = slats({ ...o, stain: HONEY }, d.bamboo), w = o.cord ?? 0.0062, half = o.width / 2, n = Math.max(4, Math.round(o.n * 0.8));
  return group(plate, ...o.rows.map(y => vine(Array.from({ length: n + 1 }, (_, i) => on(((i / n) * 2 - 1) * half, y)), w, d.cord, { segments: n, around: 3, tip: 1 })));
}

/** A plate of lacquer, black at its edge and vermilion where hands have worn it (根來), rimmed in gold. */
function lacquered(d: Dress, outline: readonly V2[], thick: number, o: { bend?: Bend; middle?: V2; edge?: number; worn?: number } = {}) {
  const far = Math.max(...outline.map(([x, y]) => Math.hypot(x, y))), black = new THREE.Color(URUSHI), red = new THREE.Color(VERMILION), worn = o.worn ?? 0.8;
  return group(
    carvedPlate(outline, thick, (x, y, _z, out) => { out.copy(red).lerp(black, Math.min(1, (Math.hypot(x, y) / far) ** 1.6 / worn)); }, d.lacquer, { bend: o.bend, middle: o.middle }),
    mesh(rim(outline, o.edge ?? thick * 0.3, (o.edge ?? thick * 0.3) * 1.1, o.bend, true), d.metal),
  );
}

/** Its head, as each form has it, and what lies on its brow. */
function pandaHead(d: Dress, o: { scale: number; at: V3; stage: EyeStage; ears: number; ruff: number; coat?: PandaCoat; moon?: number }) {
  const made = pandaHeadShape({ coat: o.coat ?? PANDA, eyes: PANDA_EYES[o.stage], grown: [0, 0.35, 0.8, 0.95, 1][o.stage], ears: o.ears, ruff: o.ruff, calm: calmFor(o.stage) }), { look } = made;
  const mouth = new Mouth(look.head, made.mouth, 0.07, 10);
  if (o.moon) look.head.add(turned(at(moonSet(d, o.moon), 0, made.brow[1] - 0.005, made.face(0, made.brow[1] - 0.005) + 0.03), -0.5));
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth, face };
}

// ------------------------------------------------------------- 1 少年

/* 竹燈小貓熊 (made again, Chi, 2026-12-25: 不應該有相似的進化): awake, and up on its hind legs, its arms round a
   cane of bamboo taller than it is with a light in its cut top, its tail straight up behind it. */
function buildYoung(): FormPiece {
  const d = dress(), coat = PANDA;
  const rust = fox(coat.fur), dark = fox(coat.dark, 0.7), black = fox(coat.dark, 0.5, HAIR.paw);
  const X = -0.1, POLE: V3 = [0.17, 0, 0.17];
  // Upright: its back rust, all of its front black, as they are.
  const body = group(
    tube(rust, [[X - 0.03, 0.24, -0.04], [X - 0.02, 0.42, -0.03], [X + 0.02, 0.62, -0.01], [X + 0.04, 0.74, 0.01]], [0.185, 0.19, 0.165, 0.135], 12, 11),
    tube(dark, [[X + 0.03, 0.26, 0.07], [X + 0.04, 0.44, 0.09], [X + 0.07, 0.62, 0.08]], [0.14, 0.145, 0.125], 9, 10),
  );
  const hinds = SIDES.map(side => {
    const foot = turned(foxFoot(black, 0.088), 0, side * 0.3 + 0.12);
    foot.position.set(X + side * 0.15, 0.05, 0.13);
    return group(ball(rust, [X + side * 0.1, 0.25, 0.01], [0.13, 0.15, 0.15]), tube(black, [[X + side * 0.12, 0.22, 0.03], [X + side * 0.15, 0.14, 0.07], [X + side * 0.15, 0.065, 0.08]], [0.1, 0.08, 0.064], 8), foot);
  });
  // Round the cane: one paw over the other.
  const arm = (from: V3, elbow: V3, wrist: V3, yaw: number) => { const hand = foxFoot(black, 0.068); hand.position.set(wrist[0] - from[0], wrist[1] - from[1], wrist[2] - from[2]); hand.rotation.set(-0.25, yaw, 0); const one = group(tube(black, [[0, 0, 0], [elbow[0] - from[0], elbow[1] - from[1], elbow[2] - from[2]], [wrist[0] - from[0], wrist[1] - from[1], wrist[2] - from[2]]], [0.082, 0.064, 0.052], 9), hand); one.position.set(...from); return one; };
  const arms = [arm([X - 0.1, 0.62, 0.05], [X - 0.06, 0.5, 0.22], [POLE[0] - 0.035, 0.52, POLE[2] + 0.075], 1.35), arm([X + 0.17, 0.64, 0.03], [POLE[0] + 0.11, 0.62, 0.1], [POLE[0] + 0.05, 0.7, POLE[2] + 0.06], -1.0)];
  const { look, mouth, face } = pandaHead(d, { scale: 0.52, at: [X + 0.02, 0.92, 0.07], stage: 1, ears: 0.46, ruff: 0.75, moon: 0.052 });
  face.rotation.set(0, 0.1, 0.09);
  const UP = [0, 0.02, 0.02] as const, DOWN = [0.1, -0.09, 0.08] as const;
  look.group.position.set(...UP);
  const pole = group(litCane(d, 1.2, 0.052, [0.17, 0.4, 0.63, 0.86], 1.4), ...([[0.76, -1.0, 0.24], [0.77, -1.7, 0.2], [1.02, -0.7, 0.22], [1.03, 0.75, 0.19], [0.3, -1.2, 0.2], [0.31, -0.5, 0.17]] as const).map(([y, a, l], i) => { const one = group(bambooLeaf(l, d.leaf, { seed: i, over: 0.12 })); one.position.set(Math.sin(-a) * 0.045, y, 0.01); one.rotation.set(0.2, 0, a); return one; }));
  pole.position.set(POLE[0], 0.03, POLE[2]);
  pole.rotation.z = -0.07;
  const front = group(body, ...hinds, ...arms, face, pole);
  const tail = addTail(front, pandaBrush(pandaRings(5)), 1.0, pandaTail(0.115), [X - 0.1, 0.17, -0.13], 1.25, 1.15, 0.4, { segments: 26, around: 12, lean: -0.12, wave: 0.06 });
  finerSkin(front);
  asLimb("hand", arms[0], { up: [0.1, -0.9, 0.15], root: "own" });
  asLimb("far", arms[1], { up: [-1.0, 0, 0.15], root: "own" });
  formLife(front, {
    seed: 22, head: { look, mouth, face }, up: UP, down: DOWN, tilt: -0.16, body, tails: [tail], snore: [0.5, 0.5, 0.4],
    lights: [{ parent: pole, at: [0, 1.2, 0.05], colour: MOONLIGHT, size: 0.34, base: 0.5 }],
    more: piece => f => {
      // It rubs its back up and down against nothing at all; glad, it shakes the cane.
      piece.turn(pole, 0, 0, Math.sin(f.t * 10) * f.joy * 0.05 + Math.sin(f.c * 0.7) * 0.015 * f.awake);
      const climb = f.act(6, 9, 2.6), up = climb >= 0 ? Math.sin(climb * Math.PI * 4) * f.awake : 0;
      arms.forEach((one, i) => piece.move(one, 0, (i ? 1 : -1) * up * 0.028 + f.joy * 0.015, 0));
      look.ears.forEach((ear, i) => { const flick = f.act(3 + i * 4, 5 + i, 0.5); if (flick >= 0) ear.rotation.z += (i ? 1 : -1) * Math.sin(flick * Math.PI * 4) * 0.2; });
    },
  });
  delete look.head.userData.closeLook;
  front.scale.setScalar(1.19);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 午睡貓熊: asleep along the top of her ring, under a blanket of bamboo slips. */
function buildNapper(): FormPiece {
  const d = dress(), coat = PANDA, l = 0.74, g = 0.2;
  const rust = fox(coat.fur), dark = fox(coat.dark, 0.8), sock = fox(coat.dark, 0.5, HAIR.paw);
  const back = -l * 0.5 - 0.02, hock: V3 = [back - g * 0.42, -g * 1.1, g * 0.5];
  const sx = l * 0.5 + 0.03, sy = g, sz = 0.08;
  const body = group(
    tube(rust, [[back, 0, -0.02], [-l * 0.2, 0.012, 0], [l * 0.14, 0, 0.01], [l * 0.46, 0.005, 0.03]], [g * 0.98, g * 1.0, g * 1.05, g * 0.98], 14),
    ball(rust, [l * 0.43, g * 0.08, g * 0.12], [g * 0.72, g * 1.0, g * 0.92]),
    tube(dark, [[-l * 0.36, -g * 0.56, g * 0.28], [l * 0.06, -g * 0.62, g * 0.38], [l * 0.42, -g * 0.42, g * 0.46]], [g * 0.52, g * 0.62, g * 0.7], 10),
    ball(dark, [l * 0.5 + 0.05, -g * 0.16, g * 0.46], [g * 0.78, g * 0.94, g * 0.72]),
    // Its hind leg folded along its flank, the foot out in front of it.
    ball(rust, [back + g * 0.16, -g * 0.2, g * 0.42], [g * 0.82, g * 0.86, g * 0.62]),
    tube(sock, [[back + g * 0.36, -g * 0.7, g * 0.7], [back - g * 0.06, -g * 1.0, g * 0.64], hock], [g * 0.44, g * 0.36, g * 0.27], 8),
    tube(sock, [hock, [back - g * 0.2, -g * 1.4, g * 0.62], [back + g * 0.06, -g * 1.52, g * 0.74]], [g * 0.27, g * 0.25, g * 0.26], 7),
    turned(at(foxFoot(sock, g * 0.42), back + g * 0.22, -g * 1.58, g * 0.92), 0.1, 0.5),
  );
  body.position.y = g;
  // The blanket: slips of bamboo side by side across its back, hanging down its flank toward the reader, edged in lacquer.
  const quilt = laced(d, { n: 11, width: 0.44, head: u => 0.24 - u * u * 0.01, foot: u => -0.3 + u * u * 0.015, rows: [0.17, 0.0, -0.2], bend: { y: g * 1.12 }, thick: 0.016, joint: 0.5, round: true });
  quilt.position.set(-0.07, g * (1 + 1.13 * Math.sin(0.82)), g * 1.13 * Math.cos(0.82));
  quilt.rotation.set(-0.82, 0, 0);
  // Where it is clasped: a moon on the side that is seen.
  const clasp = at(turned(moonSet(d, 0.062), 0.06), -0.07, g * 0.98, g * 1.24);
  const { look, mouth, face } = pandaHead(d, { scale: 0.74, at: [sx + 0.12, sy + 0.12, sz + 0.12], stage: 2, ears: 0.46, ruff: 0.95, moon: 0.058 });
  // Its head down on its paws: asleep, as it most often is.
  const UP = [0.02, 0.18, 0.06] as const, DOWN = [0.08, -0.04, 0.1] as const;
  look.group.position.set(...UP);
  const neck = tube(rust, [[sx - 0.1, sy + 0.02, sz - 0.04], [sx + 0.04, sy + 0.12, sz + 0.02], [sx + 0.12, sy + 0.24, sz + 0.1]], [0.19, 0.175, 0.16], 8);
  // Along its hem hang leaves of bamboo, over the black of its belly.
  const leaves = Array.from({ length: 10 }, (_, i) => {
    const u = i / 9, low = i % 2, one = bambooLeaf(low ? 0.2 : 0.155, d.leaf, { seed: i, over: 0.16, curl: 0.03, width: 0.34, rows: 5 });
    return turned(at(one, -0.275 + u * 0.41, g * (low ? 0.9 : 0.94), g * 1.2 + (low ? 0 : 0.012)), 0.16 - low * 0.05, 0, Math.PI - (u - 0.5) * 0.36 + Math.sin(i * 2.4) * 0.07);
  });
  const front = group(body, neck, face, quilt, clasp, ...leaves);
  const paws = [sx + 0.13, sx - 0.09].map((x, i) => {
    const leg = pandaLeg(0.27, 0.064, coat, i ? -1 : 1);
    leg.add(at(collar(0.07, 0.034, d.metal, 10), 0, -0.2, 0.004));
    leg.position.set(x, g * 0.62, g * 0.85);
    leg.rotation.x = -1.2;
    return leg;
  });
  front.add(...paws);
  // Its tail over the front of her ring and hanging down it, as the cub's does.
  const tail = addTail(front, pandaBrush(pandaRings(6)), 1.12, pandaTail(0.125), [back - g * 0.3, g * 1.12, 0.06], Math.PI - 0.34, 0.5, 0, { lean: -0.5, segments: 26, around: 12 });
  finerSkin(front);
  asArms(paws[0], paws[1], [-1.1, 0, 0]);
  formLife(front, {
    seed: 21, head: { look, mouth, face }, up: UP, down: DOWN, tilt: 0.25, body, tails: [tail], snore: [0.5, 0.45, 0.4],
    lights: [{ at: [-0.06, g * 1.44, g * 1.2], colour: MOONLIGHT, size: 0.3, base: 0.45 }],
  });
  return ringForm(front, 96, 1.26);
}

// ------------------------------------------------------------- 3 完全體

/** Its rain hat (斗笠), facing +Z: a low cone plaited of split bamboo, darker in its rings, gold at its rim. */
function rainHat(d: Dress, r: number) {
  // Wedges from its point to its rim, each a slat: every other one over, every other one under.
  const n = 24, rows = [0.04, 0.31, 0.34, 0.63, 0.66, 0.97], points: number[] = [], colours: number[] = [], index: number[] = [], c = new THREE.Color(), pale = new THREE.Color(0xc89440), deep = new THREE.Color(0x6e3c12);
  for (let i = 0; i < n; i += 1) {
    const from = points.length / 3;
    rows.forEach((far, row) => {
      for (const side of [-0.04, 0.5, 1.04]) {
        const a = ((i + side) / n) * TAU, over = (i + Math.floor(row / 2)) % 2 ? 0.012 : 0.0, z = r * 0.36 * (1 - far) ** 0.86 + (over + (side === 0.5 ? 0.008 : 0)) * r * 1.6;
        points.push(Math.cos(a) * far * r, Math.sin(a) * far * r, z);
        c.copy(pale).lerp(deep, (row === 2 || row === 3 ? 0.55 : 0.06) + (over ? 0 : 0.18) + (side === 0.5 ? 0 : 0.2));
        colours.push(c.r, c.g, c.b);
      }
      if (row < rows.length - 1) for (const k of [0, 1]) { const p = from + row * 3 + k; index.push(p, p + 3, p + 1, p + 1, p + 3, p + 4); }
    });
  }
  // And its back, seen when it turns round.
  const back = points.length / 3;
  points.push(0, 0, r * 0.22); colours.push(0.2, 0.1, 0.04);
  for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU; points.push(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, -0.002); colours.push(0.42, 0.24, 0.08); index.push(back, back + 1 + ((i + 1) % n), back + 1 + i); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const ring = (k: number, z: number, w: number) => at(mesh(rim(Array.from({ length: 28 }, (_, i) => [Math.cos((i / 28) * TAU) * r * k, Math.sin((i / 28) * TAU) * r * k] as const), w, w, undefined, true), d.metal), 0, 0, z);
  return group(mesh(g, d.bamboo), ring(0.98, 0.006, 0.013), ring(0.48, r * 0.225, 0.006), at(setGem(r * 0.07, d.moon, d.metal, { sides: 8 }), 0, 0, r * 0.37));
}

/** 月牙杖: a bamboo staff shod in gold, a crescent at its head with a moonstone in it. Its grip at the origin, up +Y. */
function crescentStaff(d: Dress) {
  const low = -0.6, high = 0.8;
  const head = at(mesh(crescentCut(0.15, 0.062, 0.022, 2.15, 22), d.metal), 0, high + 0.2, 0);
  return group(
    at(cane({ length: high - low, r: 0.021, joints: [0.07, 0.22, 0.375, 0.53, 0.685, 0.84, 0.95], stain: HONEY, taper: 0.92, around: 7 }, d.bamboo), 0, low, 0),
    // Wound with cord where it is held.
    at(mesh(shapes.cylinder(0.0245, 0.0245, 0.13, 7, 3, true).deleteAttribute("uv"), d.cord), 0, 0, 0),
    turned(at(mesh(shapes.cone(0.024, 0.09, 7).deleteAttribute("uv"), d.metal), 0, low - 0.03, 0), Math.PI),
    at(collar(0.03, 0.06, d.metal, 8), 0, high - 0.03, 0),
    head,
    at(setGem(0.05, d.moon, d.metal, { sides: 10, claws: 5 }), 0, high + 0.205, 0.004),
    turned(at(setGem(0.05, d.moon, d.metal, { sides: 10, claws: 0 }), 0, high + 0.205, -0.004), 0, Math.PI),
    // Two leaves off its topmost joint.
    ...SIDES.map(side => turned(at(bambooLeaf(0.2 - (side > 0 ? 0.04 : 0), d.leaf, { seed: side }), side * 0.015, high - 0.1, 0.012), 0.35, 0, side * -2.1)),
  );
}

/** Its shield: a round of lacquer, and round it in gold the moon from new to full and back. */
function moonShield(d: Dress, r: number) {
  const round = (k: number, n = 30): V2[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * r * k, Math.sin((i / n) * TAU) * r * k] as const);
  const bend = { x: 0.62, y: 0.62 }, lift = (x: number, y: number) => -(x * x + y * y) / 1.24 + 0.03;
  // Each phase: a disc of gold, as much of it as is lit.
  const phase = (k: number, a: number) => {
    const size = r * 0.115, n = 14, points: V3[] = [], index: number[] = [], lit = Math.cos(k * Math.PI);
    for (let i = 0; i <= n; i += 1) { const t = (i / n) * Math.PI - Math.PI / 2, x = Math.cos(t) * size, y = Math.sin(t) * size; points.push([x, y, 0.005], [x * lit, y, 0.005]); if (i < n) { const p = i * 2; index.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3)); g.setIndex(index); g.computeVertexNormals();
    const x = Math.cos(a) * r * 0.74, y = Math.sin(a) * r * 0.74;
    const one = at(mesh(g, d.metal), x, y, lift(x, y) + 0.004);
    one.rotation.set(-y / 0.62, x / 0.62, 0);
    return one;
  };
  return group(
    lacquered(d, round(1), 0.034, { bend, edge: 0.015, worn: 1.15, middle: [0, 0] }),
    mesh(inlay([...round(0.56, 24), round(0.56, 24)[0]], 0.0052, 0.005, { lift, steps: 40 }), d.metal),
    ...Array.from({ length: 8 }, (_, i) => { const u = i / 8, one = phase(i <= 4 ? Math.max(0.2, i / 4) : Math.max(0.2, 2 - i / 4), Math.PI / 2 - u * TAU - Math.PI); if (i > 4) one.rotateZ(Math.PI); return one; }),
    at(moonSet(d, r * 0.36, { claws: 6 }), 0, -r * 0.02, 0.036),
  );
}

/* 竹影武僧: a monk beside her, in split bamboo, a crescent on its staff, its rain hat down its back. */
function buildMonk(): FormPiece {
  const d = dress(), coat = PANDA;
  const rust = fox(coat.fur, 0.85), dark = fox(coat.dark, 0.7), sock = fox(coat.dark, 0.45, HAIR.paw), cream = fox(coat.pale, 1.1);
  const legs = group(...SIDES.flatMap(side => {
    const cut: V3 = [side * 0.178, 0.31, 0.035];
    const greave = laced(d, { n: 3, width: 0.112, head: u => 0.105 - u * u * 0.02, foot: u => -0.11 + u * u * 0.02, rows: [0.055, -0.055], bend: { x: 0.075 }, thick: 0.015, seed: side + 4, cord: 0.005 });
    return [
      tube(rust, [[side * 0.1, 0.76, 0], [side * 0.152, 0.62, 0.04]], [0.135, 0.146], 6),
      tube(dark, [[side * 0.15, 0.63, 0.04], [side * 0.174, 0.47, 0.085], cut], [0.14, 0.108, 0.078], 10),
      tube(sock, [cut, [side * 0.178, 0.2, -0.035], [side * 0.178, 0.115, -0.005], [side * 0.178, 0.07, 0.03]], [0.078, 0.06, 0.056, 0.062], 10),
      turned(at(foxFoot(sock, 0.092), side * 0.182, 0.05, 0.066), 0, side * 0.12),
      turned(at(greave, side * 0.18, 0.3, 0.112), 0.5, side * 0.1, 0),
      turned(at(lacquered(d, rounded([[0, 0.052], [0.044, 0.01], [0.03, -0.04], [0, -0.052], [-0.03, -0.04], [-0.044, 0.01]], 12), 0.018, { bend: { x: 0.06, y: 0.07 }, edge: 0.005 }), side * 0.178, 0.468, 0.192), -0.12, side * 0.1, 0),
      at(collar(0.066, 0.032, d.metal, 10), side * 0.178, 0.118, 0.0),
    ];
  }));
  const torso = group(
    tube(rust, [[0, 0.68, -0.02], [0, 0.87, -0.015], [0, 1.05, -0.01], [0, 1.2, 0]], [0.195, 0.19, 0.222, 0.185], 12),
    ball(dark, [0, 0.745, -0.02], [0.215, 0.14, 0.19]),
    ball(rust, [0, 1.09, -0.01], [0.27, 0.2, 0.2]),
    ...SIDES.map(side => ball(dark, [side * 0.245, 1.15, 0], [0.112, 0.108, 0.112])),
    ball(dark, [0, 0.98, 0.085], [0.175, 0.22, 0.13]), ball(dark, [0, 0.77, 0.085], [0.14, 0.14, 0.12]),
    tube(dark, [[0, 1.17, 0.03], [0, 1.34, 0.03], [0, 1.48, 0.05]], [0.175, 0.15, 0.145], 8),
    // Its white ruff lies over the top of its mail.
    ...[-2, -1, 0, 1, 2].map(i => lock(cream, [i * 0.066, 1.29, 0.1 - Math.abs(i) * 0.016], [i * 0.1, 1.15 + Math.abs(i) * 0.03, 0.222 - Math.abs(i) * 0.034], 0.068, [i * 0.012, 0.01, 0.04])),
  );
  /* 竹胴: split bamboo laced over its chest, a yoke of lacquer above it, the
     moon at their meeting; skirts of the same bamboo, in five, below. */
  const breast = laced(d, { n: 11, width: 0.5, head: u => 0.12 - u * u * 0.03, foot: u => -0.2 + u * u * 0.045, rows: [0.055, -0.03, -0.125], bend: { x: 0.225, y: 0.7 }, thick: 0.023, joint: 0.42 });
  const yoke = lacquered(d, rounded(mirrored([[0, 0.06], [0.08, 0.088], [0.17, 0.108], [0.235, 0.066], [0.22, -0.006], [0.12, -0.04], [0, -0.066]]), 24), 0.024, { bend: { x: 0.215, y: 0.4 }, edge: 0.0085, middle: [0, 0.02] });
  const skirts = [-2, -1, 0, 1, 2].flatMap(i => {
    const a = i * 0.66, one = laced(d, { n: 4, width: 0.176, head: () => 0.0, foot: u => -0.225 + Math.abs(i) * 0.012 + u * u * 0.025, rows: [-0.075, -0.165], bend: { x: 0.24 }, thick: 0.018, seed: i + 7, cord: 0.0056 });
    // Each hangs from a head of lacquer.
    const top = lacquered(d, rounded([[-0.084, 0.036], [0, 0.044], [0.084, 0.036], [0.09, -0.012], [0, -0.044], [-0.09, -0.012]], 14), 0.02, { bend: { x: 0.22 }, edge: 0.006 });
    return [turned(at(group(one, at(top, 0, 0.004, 0.014)), Math.sin(a) * 0.268, 0.79, Math.cos(a) * 0.246 - 0.012), -0.2 + Math.abs(i) * 0.02, a, 0)];
  });
  const belt = [mesh(shapes.torus(0.222, 0.019, 5, 34).deleteAttribute("uv"), d.cord)].map(one => { one.position.set(0, 0.838, -0.008); one.rotation.x = Math.PI / 2; one.scale.y = 0.92; return one; });
  // Its beads: a long string, every sixth a moonstone in gold.
  const string = new THREE.CatmullRomCurve3(([[-0.155, 1.275, 0.07], [-0.185, 1.17, 0.19], [-0.135, 1.04, 0.262], [0, 0.945, 0.29], [0.135, 1.04, 0.262], [0.185, 1.17, 0.19], [0.155, 1.275, 0.07]] as const).map(p => new THREE.Vector3(...p)));
  const beads = Array.from({ length: 19 }, (_, i) => {
    const p = string.getPointAt((i + 0.5) / 19).toArray() as [number, number, number];
    return i === 9 ? at(setGem(0.026, d.moon, d.metal, { sides: 8 }), p[0], p[1] - 0.006, p[2] + 0.006) : i % 4 === 1 ? bead(0.023, 0xd8a84e, d.lacquer, p) : bead(0.023, 0x4a130c, d.lacquer, p);
  });
  const body = group(torso, at(breast, 0, 1.0, 0.24), at(yoke, 0, 1.14, 0.244), ...skirts, ...belt, ...beads);
  const arms = SIDES.map(side => {
    const cut: V3 = [0, -0.25, 0.008];
    // Over each shoulder a fan of bamboo under a cap of lacquer.
    const fan = laced(d, { n: 6, width: 0.25, head: u => 0.07 - u * u * 0.03, foot: u => -0.15 + u * u * 0.04, rows: [-0.015, -0.1], bend: { x: 0.12, y: 0.17 }, thick: 0.018, seed: side * 3, cord: 0.0055 });
    const cap = lacquered(d, rounded([[0, 0.07], [0.085, 0.045], [0.108, -0.012], [0.05, -0.034], [0, -0.04], [-0.05, -0.034], [-0.108, -0.012], [-0.085, 0.045]], 18), 0.022, { bend: { x: 0.12, y: 0.14 }, edge: 0.007 });
    const pauldron = group(fan, at(cap, 0, 0.056, 0.016));
    turned(pauldron, 0.1, side * 0.8, side * 0.1);
    pauldron.position.set(side * 0.078, -0.02, 0.07);
    const arm = group(
      tube(dark, [[-side * 0.09, 0.02, 0], [0, -0.03, 0], [0, -0.14, 0.004], cut], [0.09, 0.1, 0.088, 0.07], 10),
      tube(sock, [cut, [0, -0.325, 0.045], [0, -0.405, 0.108]], [0.07, 0.07, 0.056], 7),
      turned(at(foxFoot(sock, 0.07), 0, -0.45, 0.142), 0.62),
      turned(at(laced(d, { n: 3, width: 0.096, head: u => 0.078 - u * u * 0.015, foot: u => -0.08 + u * u * 0.015, rows: [0.04, -0.04], bend: { x: 0.07 }, thick: 0.014, seed: side + 9, cord: 0.0048 }), 0, -0.325, 0.114), -0.72),
      pauldron,
    );
    arm.position.set(side * 0.335, 1.15, 0.01);
    arm.rotation.z = side * 0.17;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const staff = crescentStaff(d);
  staff.position.set(0.0, -0.455, 0.168);
  staff.rotation.set(0.06, 0, 0.16);
  swordArm.add(staff);
  const guard = moonShield(d, 0.245);
  guard.position.set(0.06, -0.33, 0.21);
  guard.rotation.set(0, 0.35, -0.04);
  shieldArm.add(guard);
  const { look, mouth, face } = pandaHead(d, { scale: 0.78, at: [0, 1.56, 0.06], stage: 3, ears: 0.47, ruff: 1.0, moon: 0.072 });
  const UP = [0, 0.06, 0.04] as const, DOWN = [0, -0.04, 0.12] as const;
  look.group.position.set(...UP);
  // Its hat, pushed off and hanging at its back by a cord: a moon behind its head.
  const hat = at(rainHat(d, 0.68), 0, 1.56, -0.32);
  hat.rotation.x = -0.14;
  const cords = SIDES.map(side => mesh(inlay([[side * 0.12, 0], [side * 0.2, 0.1], [side * 0.3, 0.14]], 0.008, 0.01, { steps: 5 }), d.cord)).map(one => at(one, 0, 1.3, 0.02));
  const front = group(legs, body, ...arms, hat, ...cords, face);
  const tail = addTail(front, pandaBrush(pandaRings(6)), 1.16, pandaTail(0.128), [0.04, 0.66, -0.17], -1.85, -1.55, 0, { lean: -0.16, segments: 26, around: 12 });
  finerSkin(front);
  formLife(front, {
    seed: 23, head: { look, mouth, face }, up: UP, down: DOWN, body, tails: [tail], swordArm, shieldArm, weapon: staff,
    lights: [
      { parent: staff, at: [0, 1.005, 0.05], colour: MOONLIGHT, size: 0.34, base: 0.4 },
      { at: [0, 0.94, 0.34], colour: MOONLIGHT, size: 0.2, base: 0.26 },
      { parent: guard, at: [0, 0, 0.08], colour: MOONLIGHT, size: 0.22, base: 0.28 },
    ],
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 月輪守護: a guardian behind her inside the wheel of its own tail, a moon in its chest, bamboo lit in its crown. */
function buildMoonGuardian(): FormPiece {
  const d = dress(), coat = GUARDIAN;
  const rust = fox(coat.fur), mane = fox(coat.pale, 1.5, HAIR.mane), gilt = fox(0xe89a4c, 1.4, HAIR.mane), dark = fox(coat.dark, 0.9), limb = fox(coat.dark, 0.6, HAIR.paw);
  const neck: V3 = [-0.1, 1.08, 0.34];
  // Sitting upright: broad in the chest, black in front and down its legs, its mane in three rows.
  const flesh = [
    ball(rust, [0, 0.1, 0.0], [0.47, 0.5, 0.42]),
    tube(rust, [[0.05, -0.6, -0.2], [0.045, -0.36, -0.18], [0.01, 0.0, -0.03], [0, 0.3, 0.0]], [0.4, 0.42, 0.42, 0.4], 12),
    tube(rust, [[0, 0.28, -0.02], [-0.03, 0.6, 0.02], [-0.075, 0.88, 0.12], [-0.1, 1.06, 0.24]], [0.34, 0.27, 0.23, 0.21], 12),
    // Its throat is in its mane's own white, up to its chin.
    tube(mane, [[-0.02, 0.62, 0.17], [-0.07, 0.86, 0.27], [-0.1, 1.04, 0.36]], [0.25, 0.22, 0.17], 8),
    ball(dark, [0, 0.12, 0.2], [0.32, 0.42, 0.27]), ball(dark, [0.01, -0.36, 0.14], [0.27, 0.34, 0.26]),
    ...[-2, -1, 0, 1, 2].map(i => lock(mane, [-0.06 + i * 0.1, 0.82 - Math.abs(i) * 0.03, 0.24 - Math.abs(i) * 0.05], [-0.05 + i * 0.2, 0.46 + Math.abs(i) * 0.015, 0.47 - Math.abs(i) * 0.1], 0.135, [i * 0.024, 0.02, 0.06])),
    ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map(i => lock(gilt, [i * 0.12, 0.52 - Math.abs(i) * 0.02, 0.28 - Math.abs(i) * 0.05], [i * 0.19, 0.2 + Math.abs(i) * 0.04, 0.47 - Math.abs(i) * 0.09], 0.135, [i * 0.024, 0.02, 0.07])),
    ...SIDES.flatMap(side => {
      const cut: V3 = [side * 0.205, -0.5, 0.32], heel: V3 = [side * 0.45 + 0.04, -0.95, 0.06];
      return [
        ball(rust, [side * 0.28, 0.1, 0.1], [0.2, 0.33, 0.25]),
        ...asLimb(side > 0 ? "hand" : "far", [
          tube(dark, [[side * 0.245, 0.06, 0.2], [side * 0.225, -0.2, 0.27], cut], [0.19, 0.15, 0.108], 10),
          tube(limb, [cut, [side * 0.2, -0.76, 0.33], [side * 0.2, -0.94, 0.345]], [0.108, 0.094, 0.1], 8),
          turned(at(foxFoot(limb, 0.15, d.metal), side * 0.2, -0.985, 0.41), 0, -side * 0.14),
        ], { up: [-2.1, 0, side * 0.5], bend: [0.6, 0, 0] }),
        ball(rust, [side * 0.38 + 0.04, -0.6, -0.04], [0.25, 0.39, 0.4]),
        tube(limb, [heel, [side * 0.49 + 0.04, -0.985, 0.22], [side * 0.51 + 0.04, -0.985, 0.33]], [0.115, 0.1, 0.1], 8),
        turned(at(foxFoot(limb, 0.132, d.metal), side * 0.525 + 0.04, -0.985, 0.38), 0, side * 0.2),
      ];
    }),
  ];
  // A gorget of split bamboo lying on its mane, and the moon hung under it.
  const gorget = laced(d, { n: 15, width: 0.82, head: u => 0.11 + u * u * 0.1, foot: u => -0.17 + u * u * 0.2, rows: [], bend: { x: 0.42, y: 0.6 }, thick: 0.03, joint: 0.4 });
  const laceLift = (x: number, y: number) => -(x * x) / 0.84 - (y * y) / 1.2 + 0.032;
  const laces = ([[0.05, 0.12], [-0.08, 0.17]] as const).map(([y, rise]) => mesh(inlay([-1, -0.6, -0.2, 0.2, 0.6, 1].map(u => [u * 0.4, y + u * u * rise] as const), 0.0095, 0.01, { lift: laceLift, steps: 16 }), d.cord));
  const bib = at(group(gorget, ...laces), 0, 0.33, 0.57);
  bib.rotation.x = -0.16;
  const full = turned(at(group(
    lacquered(d, Array.from({ length: 26 }, (_, i) => [Math.cos((i / 26) * TAU) * 0.2, Math.sin((i / 26) * TAU) * 0.2] as const), 0.036, { bend: { x: 0.7, y: 0.7 }, edge: 0.013, worn: 1.2 }),
    at(mesh(crescentCut(0.168, 0.07, 0.024, 1.5, 24), d.metal), 0, -0.004, 0.034),
    at(setGem(0.1, d.moon, d.metal, { sides: 14, claws: 7 }), 0, 0.014, 0.04),
  ), 0, 0.02, 0.57), 0.02);
  // Over each shoulder: leaves of bamboo lapped like feathers, a cap of lacquer, canes standing out of it.
  const shoulders = SIDES.map(side => at(turned(group(
    ...[-2, -1, 0, 1, 2].map(i => turned(at(bambooLeaf(0.44 - Math.abs(i) * 0.04, d.leaf, { seed: i + side, over: 0.4, width: 0.34, rows: 8 }), i * 0.05, 0.1, 0.006 + (2 - Math.abs(i)) * 0.012), 0.12, 0, Math.PI + i * 0.3)),
    at(lacquered(d, rounded([[0, 0.13], [0.15, 0.08], [0.18, -0.03], [0.08, -0.075], [0, -0.095], [-0.08, -0.075], [-0.18, -0.03], [-0.15, 0.08]], 22), 0.04, { bend: { x: 0.2, y: 0.24 }, edge: 0.0125 }), 0, 0.1, 0.05),
    at(moonSet(d, 0.058), 0, 0.1, 0.098),
    ...([[0, 0.34, 0.044, 0], [0.092, 0.24, 0.035, -0.28], [-0.092, 0.24, 0.035, 0.28]] as const).map(([x, h, r, lean], i) => turned(at(litCane(d, h, r, [0.34 + i * 0.07], 1.6), x, 0.15, 0.0), -0.14, 0, lean)),
  ), -0.06, side * 0.68, -side * 0.12), side * 0.475, 0.3, 0.25)).map(one => { one.scale.setScalar(1.22); return one; });
  const bands = SIDES.flatMap(side => [at(collar(0.114, 0.06, d.metal, 12), side * 0.2, -0.83, 0.335), at(laced(d, { n: 5, width: 0.2, head: () => 0.075, foot: () => -0.075, rows: [0.0], bend: { x: 0.11 }, thick: 0.018, seed: side + 2 }), side * 0.2, -0.68, 0.432)]);
  rides("far", bands.slice(0, 2));
  rides("hand", bands.slice(2));
  const body = group(...flesh, bib, full, ...shoulders, ...bands);
  const { look, mouth, face } = pandaHead(d, { scale: 0.86, at: neck, stage: 4, ears: 0.5, ruff: 1.2, coat, moon: 0.088 });
  // Its crown: bamboo cut slantwise, tallest at the middle, as at a gate at the new year (門松).
  look.head.add(...[-2, -1, 0, 1, 2].map(i => turned(at(litCane(d, 0.34 - Math.abs(i) * 0.075, 0.043 - Math.abs(i) * 0.004, [0.3 + Math.abs(i) * 0.08], 1.7), i * 0.088, 0.415 - i * i * 0.012, 0.07 - Math.abs(i) * 0.012), -0.12, 0, -i * 0.15)));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  look.group.position.set(...UP);
  const front = group(body, face);
  /* The moon's wheel is its own tail: out from under it at one side, up behind
     it and over its head, its end coming down at the other, a moon held there. */
  const tail = addTail(front, pandaBrush(pandaRings(9, { rust: 0xb04a1c, pale: 0xffdca4 }), 1.6), 5.7, pandaTail(0.215), [0.26, -0.66, -0.46], -1.3, -4.62, 0, { lean: 0, wave: 0.015, segments: 38, around: 12 });
  const tips = tipsOf(front, [tail], () => group(
    at(collar(0.17, 0.13, d.metal, 14), 0, -0.12, 0),
    at(mesh(crescentCut(0.25, 0.106, 0.04, 1.7, 22), d.metal), 0, 0.24, 0),
    at(setGem(0.135, d.moon, d.metal, { sides: 12, claws: 6 }), 0, 0.265, 0.014),
    turned(at(setGem(0.135, d.moon, d.metal, { sides: 12, claws: 0 }), 0, 0.265, -0.014), 0, Math.PI),
  ));
  finerSkin(front);
  formLife(front, {
    seed: 27, head: { look, mouth, face }, up: UP, down: DOWN, body, tips,
    lights: [
      { at: [0, 0.035, 0.7], colour: 0xfff0c8, size: 0.56, base: 0.42 },
      { parent: look.head, at: [0, 0.66, 0.14], colour: MOONLIGHT, size: 0.46, base: 0.32 },
    ],
    more: piece => {
      // The pale rings take the light one after another, root to tip, and the moon at its end last.
      const rings = Array.from({ length: 9 }, () => new Glow(piece, front, MOONLIGHT, 0.5));
      const end = new Glow(piece, front, 0xfff0c8, 0.6), p = new THREE.Vector3();
      return f => {
        tail.tail.pose(tail.bend + Math.sin(f.c * 0.5) * 0.07 * (0.3 + f.awake) + f.joy * Math.sin(f.t * 7) * 0.08, 0.02 + f.awake * 0.012, f.t * 0.9, 0.02);
        followTips(piece, tips);
        const at0 = (f.t * 0.16) % 1.25;
        rings.forEach((ring, i) => {
          const u = ((i * 2 + 1.5) / 18) * 0.9, near = Math.max(0, 1 - Math.abs(at0 - u) * 5);
          tail.tail.along(u, p);
          ring.sprite.position.copy(p.applyMatrix4(tail.root.matrix)).setZ(p.z + 0.2);
          ring.set((0.1 + near * 0.8) * (0.5 + f.night * 0.5) + f.joy * 0.4, 1);
        });
        end.sprite.position.copy(tips[0].holder.position);
        end.set(0.5 + Math.max(0, 1 - Math.abs(at0 - 1) * 5) * 0.5 + f.joy * 0.4 + f.night * 0.3, 1);
      };
    },
  });
  return behindForm(front);
}

export const RED_PANDA_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildNapper, 3: buildMonk, 4: buildMoonGuardian };
