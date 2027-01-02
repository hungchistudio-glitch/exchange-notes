import * as THREE from "three";

import { group, mesh } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { onFlank } from "../souls/deerShape";
import { ball, tube, type V3 } from "../souls/foxShape";
import { banded, boltStone, cloudCircles, cloudLine, cloudStuff, curls, lambDress, lambHead, lambLeg, ramHorn, scroll, silverCloud, sparks, type LambDress, type LambHead } from "../souls/lambShape";
import { asLimb } from "../souls/limbs";
import { stood, surfaceOf } from "../souls/seaShape";
import { cast, edge, framed, gemStar, plate, round, SILVER, sky, star, studs } from "../souls/silverShape";
import { Motes } from "../souls/props";
import { hash, TAU } from "../souls/soul";
import { energy, type FormPiece } from "./crystal";
import { calmFor } from "./eyes";
import { collar, mirrored, setGem, type Bend } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The cloud lamb's forms (Chi, 2026-12-12): 雷雲騎士 → 風暴公羊.
   Soft as a cloud and as soothing, so its storm is a kind one.

     0 寶寶   standing on its own little cloud (hatchlings.ts)
     1 少年   晶角小羊: shorn and long in the leg, leaping off its cloud, its
              horns turning, a stone at their points, a star at its brow
     2 成年   雲床羊: lying on a cloud along the top of her ring, its horns
              round once
     3 完全體 雷雲騎士: beside her, thunderclouds of silver on its shoulders, a
              staff with a bolt in it, a cloud for a shield
     4 究極體 風暴公羊: behind her, a ram on a storm, its horns twice round and
              a rainbow standing from one to the other

   Made finer (Chi, 2026-12-15/16: 照這個水準做 · 神 白銀與星光): its shape is
   souls/lambShape.ts, its silver souls/silverShape.ts. The rainbow and the
   bolts that hung behind the last form are on it now: the one held between
   its horns, the others running through its fleece.
   ========================================================= */

const SIDES = [-1, 1] as const;

/** Its horns on its head, banded in silver, a stone let into the point of each. */
function horned(d: LambDress, head: LambHead, r: number, turns: number, o: { thick?: number; rings?: number; bands?: readonly number[]; lit?: boolean; flare?: number } = {}) {
  return SIDES.map((side, i) => {
    const h = ramHorn(side, r, turns, d.horn, { thick: o.thick, rings: o.rings, flare: o.flare });
    const one = group(h.object, ...(o.bands ?? []).map(t => banded(h, t, r * 0.16, d.metal)));
    if (o.lit) {
      // Lightning along the outside of it, from its root to its point.
      const line = Array.from({ length: 22 }, (_, n) => { const t = 0.06 + (n / 21) * 0.84, { at: p, r: far, along } = h.round(t, 0.99), out = new THREE.Vector3(side, 0, 0.6).addScaledVector(along, -along.dot(new THREE.Vector3(side, 0, 0.6))).normalize(), up = new THREE.Vector3().crossVectors(along, out); return p.clone().addScaledVector(out, far * 0.98).addScaledVector(up, (n % 2 ? 1 : -1) * far * 0.16).toArray() as unknown as V3; });
      one.add(sparks(line, r * 0.024, d.light));
    }
    one.position.set(...head.horns[i]);
    head.look.head.add(one);
    return { one, h };
  });
}

// ------------------------------------------------------------- 1 少年

/* 晶角小羊 (made again, Chi, 2026-12-25: 不應該有相似的進化): shorn, and all legs. It has found out what a cloud is for: up
   off it, its forelegs tucked, one hind hoof still on it; its horns turning, a stone at the point of each. */
function buildYoung(): FormPiece {
  const d = lambDress({ scale: 0.075, turns: 1.9, metalScale: 0.03 });
  const body = group(
    tube(d.wool, [[0.17, 0.03, 0.05], [0.09, 0.09, 0.05], [-0.01, 0.18, 0.06], [-0.08, 0.27, 0.075]], [0.085, 0.102, 0.1, 0.082], 12, 10),
    tube(d.wool, [[-0.07, 0.26, 0.075], [-0.11, 0.35, 0.09], [-0.125, 0.44, 0.1]], [0.08, 0.07, 0.066], 8, 10), ...curls(d, [-0.11, 0.35, 0.09], [0.06, 0.07, 0.06], 12, 0.034),
    ...curls(d, [0.13, 0.07, 0.05], [0.095, 0.085, 0.085], 20, 0.038), ...curls(d, [0.0, 0.18, 0.06], [0.095, 0.095, 0.09], 22, 0.038), ...curls(d, [-0.08, 0.28, 0.075], [0.07, 0.07, 0.07], 14, 0.036),
    ball(d.wool, [0.255, 0.1, 0.045], [0.05, 0.042, 0.042]),
  );
  const limb = (points: readonly V3[], turn: V3) => {
    const toe = lambLeg(d, 0.001, 0.0205).children.at(-1)!, last = points[points.length - 1];
    toe.position.set(0, 0, 0);
    return group(tube(d.face, points, [0.042, 0.029, 0.022, 0.021], 12, 8), turned(at(group(toe), last[0], last[1], last[2]), ...turn));
  };
  // The far hind leg flung out behind it, the near one the last thing on the cloud.
  const legs = [
    limb([[0.15, 0.03, 0.1], [0.1, -0.09, 0.13], [0.185, -0.17, 0.12], [0.165, -0.285, 0.12]], [0, 0, -0.1]),
    limb([[0.19, 0.05, 0.0], [0.27, -0.03, -0.01], [0.35, 0.0, -0.01], [0.44, -0.045, -0.01]], [0, 0, 1.1]),
    limb([[-0.06, 0.18, 0.12], [-0.2, 0.17, 0.15], [-0.225, 0.075, 0.15], [-0.15, 0.035, 0.15]], [0, 0, 1.2]),
    limb([[-0.08, 0.2, 0.02], [-0.21, 0.235, 0.02], [-0.3, 0.17, 0.03], [-0.36, 0.09, 0.03]], [0, 0, -0.7]),
  ];
  const face = lambHead(1, d, { scale: 0.262, at: [-0.13, 0.45, 0.13], calm: calmFor(1), ears: 0.52, wool: 0.72 }), { look } = face;
  const UP = [0, 0.03, 0.02] as const, DOWN = [-0.02, -0.08, 0.05] as const;
  look.group.position.set(...UP);
  face.face.rotation.set(-0.06, 0.05, 0.14);
  for (const { one, h } of horned(d, face, 0.18, 0.8, { thick: 0.4, rings: 10, bands: [0.16] })) {
    const { at: p, along } = h.round(0.93), tip = mesh(shapes.octahedron(0.04, 0).deleteAttribute("uv"), d.bolt, p.x, p.y, p.z);
    tip.scale.y = 1.9; tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along);
    one.add(tip);
  }
  look.head.add(turned(at(gemStar(0.085, d.metal, d.bolt), ...face.on([0, 0.2, 0.1], [0, 0.35, 1], 0.9, 0.03)), -0.3));
  const lamb = group(body, ...legs, face.face);
  finerSkin(lamb);
  // Pressed in where it jumped from, a head of it risen on either side.
  const cloud = at(cloudBed(0.235, 0.1, 0.15), 0.13, -0.345, 0.1);
  const front = group(cloud, lamb);
  asLimb("hand", legs[2], { up: [-1.2, 0, -0.3] });
  asLimb("far", legs[3], { up: [-0.9, 0, -0.6] });
  formLife(front, {
    seed: 50, head: face, up: UP, down: DOWN, tilt: 0.16, body, snore: [0.45, 0.42, 0.36],
    lights: [{ at: [0.15, -0.26, 0.24], colour: 0xffdf8a, size: 0.3, base: 0.28 }],
    more: piece => {
      const flecks = new Motes(piece, front, 9, shapes.octahedron(0.0125, 0), energy(0xffe07a, 1.6));
      return f => {
        // Up and down on it: the cloud gives, and gives it back.
        const u = Math.abs(Math.sin(f.t * 2.1)) * (0.35 + 0.65 * f.awake) + f.joy * Math.abs(Math.sin(f.t * 7)) * 0.7, low = 1 - Math.min(1, u);
        piece.move(lamb, 0, u * 0.055 - 0.012, 0);
        piece.turn(lamb, 0, 0, (u - 0.4) * -0.1);
        legs.forEach((leg, i) => piece.turn(leg, 0, 0, (i ? 1 : 0.25) * Math.sin(f.t * 4.2 + i * 1.7) * 0.07));
        piece.size(cloud, 1 + low * 0.06, 1 - low * 0.12, 1 + low * 0.06);
        flecks.show();
        for (let i = 0; i < 9; i += 1) { const v = (f.t * 0.7 + hash(i)) % 1, a = hash(i + 3) * TAU; flecks.set(i, 0.165 + Math.cos(a) * (0.04 + v * 0.15), -0.27 + Math.sin(v * Math.PI) * 0.1, 0.16 + Math.sin(a) * v * 0.08, Math.sin(v * Math.PI) * (0.5 + f.joy * 0.6), f.t * 3, i); }
      };
    },
  });
  delete look.head.userData.closeLook;
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/** A cloud to lie on: heads along it, each rolled, blue underneath. `l` half its length. */
function cloudBed(l: number, h: number, scale: number, colours: readonly [number, number] = [0xfafcff, 0xb4c5ea]) {
  const top = cloudStuff(colours[0], { scale }), under = cloudStuff(colours[1], { scale });
  return group(...Array.from({ length: 13 }, (_, i) => {
    const u = (i / 12) * 2 - 1, low = i % 3 === 2, r = h * (low ? 0.8 : 0.96 + hash(i) * 0.36) * (1 - Math.abs(u) ** 3 * 0.45);
    const one = mesh(shapes.sphere(r, 12, 8).deleteAttribute("uv"), low ? under : top, u * l, (low ? -0.5 : -0.06 + hash(i + 4) * 0.2) * h, (hash(i + 8) - 0.35) * h * 1.1 + (low ? 0.1 * h : 0));
    one.scale.y = 0.8;
    return one;
  }));
}

/* 雲床羊: lying on its cloud along the top of her ring, its horns round once. */
function buildCloudBed(): FormPiece {
  const d = lambDress({ scale: 0.07, turns: 2, metalScale: 0.018 });
  const body = group(
    tube(d.wool, [[-0.3, 0.17, -0.01], [-0.08, 0.2, 0], [0.16, 0.19, 0.01], [0.3, 0.2, 0.03]], [0.15, 0.185, 0.18, 0.14], 12, 10),
    ...curls(d, [-0.12, 0.2, 0.0], [0.235, 0.155, 0.16], 26, 0.075, (_x, y) => y > -0.5),
    ...curls(d, [0.16, 0.2, 0.02], [0.165, 0.16, 0.165], 18, 0.074, (_x, y) => y > -0.5),
    // Its legs folded under it, the near foreleg hanging over the edge of its cloud.
    tube(d.face, [[-0.2, 0.09, 0.14], [-0.3, 0.07, 0.17], [-0.2, 0.045, 0.21], [-0.06, 0.045, 0.22]], [0.05, 0.042, 0.032, 0.03], 12, 8),
    tube(d.face, [[0.26, 0.1, 0.12], [0.36, 0.07, 0.19], [0.4, -0.02, 0.23], [0.4, -0.1, 0.23]], [0.048, 0.038, 0.03, 0.03], 12, 8),
    tube(d.face, [[0.28, 0.1, 0.02], [0.42, 0.07, 0.06], [0.52, 0.05, 0.08]], [0.046, 0.034, 0.028], 9, 8),
    ball(d.wool, [-0.43, 0.23, 0.02], [0.085, 0.07, 0.07]),
  );
  const hooves = ([[-0.05, 0.045, 0.22, 0, 0, -1.5], [0.4, -0.135, 0.235, 0, 0, 0], [0.53, 0.05, 0.08, 0, 0, 1.45]] as const).map(([x, y, z, a, b, c]) => { const one = lambLeg(d, 0.001, 0.027).children.at(-1)!; one.position.set(0, 0, 0); return turned(at(group(one), x, y, z), a, b, c); });
  const chest = tube(d.wool, [[0.24, 0.26, 0.05], [0.3, 0.42, 0.08], [0.32, 0.54, 0.1]], [0.15, 0.125, 0.11], 9, 10);
  const face = lambHead(2, d, { scale: 0.56, at: [0.34, 0.62, 0.16], calm: calmFor(2), ears: 0.46 }), { look } = face;
  face.face.rotation.y = -0.16;
  horned(d, face, 0.21, 0.86, { thick: 0.38, rings: 14, bands: [0.12], flare: 0.8 });
  const UP = [0.02, 0.05, 0.04] as const, DOWN = [0.08, -0.12, 0.1] as const;
  look.group.position.set(...UP);
  // Round its neck silver beads, a cloud hanging from them with a bolt let into it.
  const round1 = surfaceOf([chest]), ring = studs(Array.from({ length: 22 }, (_, i) => { const a = ((i + 0.5) / 22 - 0.5) * TAU * 0.72; return round1([0.285, 0.36 - Math.cos(a) * 0.05, 0.07], [Math.sin(a), 0, Math.cos(a)], 0.5, 0.012); }), 0.0145, d.metal);
  const charm = turned(at(group(silverCloud(0.092, d, { bend: { x: 0.2 }, n: 26 }), at(boltStone(0.1, d), 0, -0.1, 0.01)), 0.31, 0.27, 0.262), -0.14, 0.04, 0);
  const brow = turned(at(gemStar(0.075, d.metal, d.bolt), ...face.on([0, 0.2, 0.1], [0, 0.35, 1], 0.9, 0.035)), -0.3);
  look.head.add(brow);
  const bed = at(cloudBed(0.62, 0.125, 0.11), 0.04, 0, 0.05);
  const front = group(bed, body, chest, ...hooves, face.face, ring, charm);
  finerSkin(front);
  formLife(front, {
    seed: 51, head: face, up: UP, down: DOWN, tilt: 0.25, body, snore: [0.45, 0.42, 0.36],
    lights: [{ at: [0.31, 0.2, 0.34], colour: 0xffdf8a, size: 0.24, base: 0.4 }],
    more: piece => f => {
      // The cloud breathes, each head of it a little apart from the rest.
      bed.children.forEach((puff, i) => piece.size(puff, 1 + Math.sin(f.t * 1.1 + i * 1.3) * 0.03 + f.joy * 0.05));
    },
  });
  return ringForm(front, 104, 1.7);
}

// ------------------------------------------------------------- 3 完全體

/** 閃電杖: a staff up +Y, held at the origin: silver, a cloud at its head, a bolt standing in it. */
function boltStaff(d: LambDress) {
  return group(
    cast(shapes.cylinder(0.0125, 0.015, 1.4, 10), d.metal, 0xb4c0e0).translateY(0.02),
    ...[-0.62, -0.2, 0.18, 0.5, 0.68].map((y, i) => at(cast(collar(i % 4 ? 0.0185 : 0.022, 0.03, d.metal, 10).geometry, d.metal), 0, y, 0)),
    ...[0, 1].map(i => turned(at(silverCloud(0.135, d, { thick: 0.024, n: 26 }), 0, 0.785, i ? -0.004 : 0.004), 0, i * Math.PI)),
    at(boltStone(0.46, d, { wide: 0.4, thick: 0.034 }), -0.012, 1.0, 0),
    ...SIDES.map(side => at(turned(boltStone(0.17, d, { wide: 0.36 }), 0, 0, side * 0.32), side * 0.1, 0.665, 0)),
    at(cast(shapes.cone(0.02, 0.09, 8).rotateX(Math.PI), d.metal), 0, -0.715, 0),
  );
}

/** 雲盾: a cloud for a shield, `w` half its width, facing +Z: night enamel in a frame of silver, curls laid over it, rain of silver under it. */
function cloudShield(w: number, d: LambDress) {
  const bend: Bend = { x: w * 2.1, y: w * 2.6 }, outline = cloudLine(cloudCircles(w), 42), thick = w * 0.13, up = thick * 1.0;
  return group(
    sky(outline, thick, d.metal, { bend, middle: [0, 0], size: w, seed: 9, colour: 0x2d46a4 }), edge(outline, w * 0.075, thick * 1.2, d.metal, { bend }),
    scroll(0, w * 0.2, w * 0.36, 1, d.metal, { bend, lift: up, wide: w * 0.045 }), scroll(-w * 0.52, -w * 0.02, w * 0.28, 1, d.metal, { bend, lift: up * 0.9, wide: w * 0.04 }), scroll(w * 0.52, -w * 0.02, w * 0.28, -1, d.metal, { bend, lift: up * 0.9, wide: w * 0.04 }),
    at(star(w * 0.2, d.metal), 0, w * 0.2, up * 1.35), at(silvered(d)(setGem(w * 0.075, d.bolt, d.metal, { sides: 10, claws: 4 })), 0, w * 0.2, up * 1.5),
    ...([[-0.42, 0.34], [-0.14, 0.5], [0.14, 0.5], [0.42, 0.34]] as const).map(([x, h]) => at(boltStone(w * h, d, { wide: 0.34 }), w * x, -w * 0.62, 0)),
  );
}
const silvered = (d: LambDress) => <T extends THREE.Object3D>(one: T): T => { one.traverse(part => { if (part instanceof THREE.Mesh && part.material === d.metal && !part.geometry.getAttribute("color")) cast(part.geometry, d.metal, SILVER); }); return one; };

/* 雷雲騎士: up on its hooves beside her, thunderclouds of silver on its shoulders, a staff with a bolt in it, a cloud for a shield. */
function buildStormKnight(): FormPiece {
  const d = lambDress({ scale: 0.04, turns: 2, metalScale: 0.014 });
  const legs = group(...SIDES.flatMap(side => {
    const cut: V3 = [side * 0.165, 0.33, -0.005], foot = lambLeg(d, 0.001, 0.05).children.at(-1)!;
    foot.position.set(side * 0.168, 0, 0.03);
    const greave = mirrored([[0, 0.12], [0.044, 0.08], [0.056, 0.01], [0.034, -0.08], [0, -0.135]]);
    return [
      tube(d.wool, [[side * 0.09, 0.8, 0], [side * 0.14, 0.66, 0.035], [side * 0.16, 0.5, 0.06]], [0.125, 0.145, 0.105], 10, 10),
      ...curls(d, [side * 0.145, 0.62, 0.03], [0.105, 0.14, 0.105], 10, 0.066, x => x * side > -0.4),
      tube(d.face, [[side * 0.162, 0.5, 0.06], cut, [side * 0.168, 0.2, -0.02], [side * 0.168, 0.09, 0.018]], [0.072, 0.052, 0.042, 0.046], 11, 9),
      foot,
      turned(at(group(plate(greave, 0.018, d.metal, { bend: { x: 0.06 } }), edge(greave, 0.006, 0.01, d.metal, { bend: { x: 0.06 } }), at(boltStone(0.1, d, { wide: 0.42 }), 0, 0, 0.018)), side * 0.166, 0.33, 0.064), 0.28, 0, 0),
    ];
  }));
  const trunk = [
    tube(d.wool, [[0, 0.72, -0.01], [0, 0.88, 0], [0, 1.06, 0], [0, 1.2, 0]], [0.17, 0.155, 0.2, 0.16], 12, 10),
    ball(d.wool, [0, 1.09, -0.005], [0.245, 0.19, 0.185]),
    ...SIDES.map(side => ball(d.wool, [side * 0.225, 1.165, 0], [0.105, 0.1, 0.105])),
  ];
  const ruff = [
    tube(d.wool, [[0, 1.18, 0], [0, 1.34, 0.01], [0, 1.48, 0.03]], [0.17, 0.145, 0.13], 9, 10),
    ...curls(d, [0, 1.3, 0.02], [0.185, 0.085, 0.165], 18, 0.082),
  ];
  const on = surfaceOf(trunk);
  // Its breastplate: a cloud across its chest, the night in it, a bolt down its middle.
  const bend: Bend = { x: 0.23, y: 0.46 }, card = mirrored([[0, 0.1], [0.07, 0.125], [0.15, 0.15], [0.222, 0.095], [0.218, 0.0], [0.165, -0.09], [0.09, -0.15], [0, -0.225]]);
  const z = on([0, 1.03, 0], [0, 0.04, 1], 0.6)[2];
  const pane = (side: number) => mirroredOne(side, [[0.062, 0.07], [0.145, 0.11], [0.188, 0.07], [0.18, 0.0], [0.13, -0.062], [0.068, -0.07]]);
  const breast = turned(at(group(
    plate(card, 0.028, d.metal, { bend, middle: [0, 0] }), edge(card, 0.009, 0.015, d.metal, { bend, ridge: true }),
    ...SIDES.flatMap(side => [at(framed(pane(side), 0.009, d.metal, { bend, seed: side + 3, wide: 0.0042, middle: [side * 0.125, 0.02] }), 0, 0, 0.0215), scroll(side * 0.128, 0.03, 0.036, side, d.metal, { bend, lift: 0.034, wide: 0.006 })]),
    at(boltStone(0.27, d, { wide: 0.36, thick: 0.024 }), -0.004, -0.02, 0.032),
  ), 0, 1.03, z + 0.012), -0.05);
  const belly = [0, 1].map(i => { const y = 0.852 - i * 0.045, w = 0.138 - i * 0.004; return at(plate(mirrored([[0, 0.03], [w * 0.7, 0.027], [w, 0.004], [w * 0.62, -0.026], [0, -0.042]]), 0.013, d.metal, { bend: { x: 0.17 } }), 0, y, on([0, y, 0], [0, 0, 1], 0.6)[2] + 0.012 - i * 0.002); });
  const hip = (a: number, r: number): V3 => [Math.sin(a) * r, 0.778, Math.cos(a) * r * 0.96 - 0.006];
  const belt = studs(Array.from({ length: 22 }, (_, i) => hip((i / 22) * TAU, 0.2)), 0.0135, d.metal);
  // Its skirt: lappets each ending in a cloud.
  const skirt = [-2.5, 2.5, -1.55, 1.55, -0.62, 0.62].map((i, n) => {
    const a = i * 0.62, way: V3 = [Math.sin(a), 0, Math.cos(a)], p = hip(a, 0.222 + (n % 2) * 0.003), strap = mirrored([[0, 0.08], [0.05, 0.07], [0.042, -0.02], [0.05, -0.1], [0, -0.12]]);
    return stood(at(group(plate(strap, 0.014, d.metal, { bend: { x: 0.14 } }), at(silverCloud(0.07, d, { bend: { x: 0.14 }, n: 22, curls: 1, rim: false }), 0, -0.13, 0.008), at(boltStone(0.09, d), 0, -0.205, 0.004)), p[0] + way[0] * 0.02, p[1] - 0.06, p[2] + way[2] * 0.02), [-way[0] * 0.24, 1, -way[2] * 0.24], [way[0], 0.24, way[2]]);
  });
  const buckle = at(silvered(d)(setGem(0.03, d.bolt, d.metal, { sides: 10, claws: 4 })), 0, 0.778, 0.205);

  const arms = SIDES.map(side => {
    const cut: V3 = [0, -0.25, 0.008], fist = lambLeg(d, 0.001, 0.041).children.at(-1)!;
    // 雷雲肩甲: a thundercloud over each shoulder, one behind it, bolts under them.
    const pauldron = group(
      turned(at(silverCloud(0.15, d, { bend: { x: 0.16, y: 0.2 }, colour: 0x9fb0d8, curls: 0, rim: false, n: 26 }), side * 0.03, 0.055, -0.028), 0, 0, side * -0.2),
      silverCloud(0.145, d, { bend: { x: 0.14, y: 0.19 }, n: 28 }),
      ...([[-0.062, 0.12], [0.004, 0.16], [0.07, 0.11]] as const).map(([x, h]) => at(boltStone(h, d, { wide: 0.34 }), x, -0.098 - h * 0.28, -0.002)),
      at(silvered(d)(setGem(0.024, d.bolt, d.metal, { sides: 10, claws: 4 })), 0, 0.04, 0.026),
    );
    turned(pauldron, -0.08, side * 0.72, side * -0.1);
    pauldron.position.set(side * 0.085, 0.045, 0.075);
    fist.position.set(0, -0.45, 0.16); fist.rotation.x = -0.7;
    const cuff = mirrored([[0, 0.08], [0.036, 0.05], [0.042, -0.03], [0, -0.085]]);
    const arm = group(
      tube(d.wool, [[-side * 0.09, 0.02, 0], [0, -0.03, 0], [0, -0.14, 0.004]], [0.085, 0.092, 0.078], 8, 9),
      tube(d.face, [[0, -0.14, 0.004], cut, [0, -0.325, 0.05], [0, -0.405, 0.12]], [0.062, 0.052, 0.044, 0.043], 9, 8),
      turned(at(group(plate(cuff, 0.014, d.metal, { bend: { x: 0.055 } }), edge(cuff, 0.005, 0.009, d.metal, { bend: { x: 0.055 } }), at(boltStone(0.07, d, { wide: 0.42 }), 0, 0, 0.013)), 0, -0.322, 0.096), -0.74),
      fist, pauldron,
    );
    arm.position.set(side * 0.31, 1.15, 0.01);
    arm.rotation.z = side * 0.18;
    return arm;
  });
  const [staffArm, shieldArm] = arms;
  const staff = boltStaff(d);
  staff.position.set(0.02, -0.44, 0.2);
  staff.rotation.set(0.05, 0.1, 0.2);
  staffArm.add(staff);
  const guard = cloudShield(0.27, d);
  guard.position.set(0.06, -0.36, 0.24);
  guard.rotation.set(-0.02, 0.3, -0.16);
  shieldArm.add(guard);

  const face = lambHead(3, d, { scale: 0.64, at: [0, 1.6, 0.07], calm: calmFor(3), ears: 0.46 }), { head } = face.look;
  horned(d, face, 0.25, 0.8, { thick: 0.37, rings: 15, bands: [0.1, 0.34], flare: 0.95 });
  const UP = [0, 0.05, 0.04] as const, DOWN = [0, -0.04, 0.12] as const;
  face.look.group.position.set(...UP);
  // A circlet under its topknot: a cloud at its brow, a star on it.
  const p = face.on([0, 0.16, 0.1], [0, 0.4, 1], 0.9, 0.085), curl: Bend = { x: 0.3, y: 0.5 };
  head.add(turned(at(group(silverCloud(0.16, d, { bend: curl, n: 26, curls: 1 }), at(gemStar(0.1, d.metal, d.bolt), 0, 0.03, 0.026)), ...p), -0.32));
  const body = group(...trunk, ...ruff, breast, ...belly, belt, buckle, ...skirt);
  const front = group(legs, body, ...arms, face.face, ball(d.wool, [0.01, 0.82, -0.2], [0.075, 0.08, 0.075]));
  finerSkin(front);
  formLife(front, {
    seed: 53, head: face, up: UP, down: DOWN, body, swordArm: staffArm, shieldArm, weapon: staff,
    lights: [{ at: [0, 1.02, z + 0.14], colour: 0xffdf8a, size: 0.3, base: 0.5 }, { parent: staff, at: [0, 1.0, 0.04], colour: 0xffe9a8, size: 0.34, base: 0.5 }],
  });
  return besideForm(front, 1.6);
}
const mirroredOne = (side: number, points: ReadonlyArray<readonly [number, number]>) => points.map(([x, y]) => [x * side, y] as const);

// ------------------------------------------------------------- 4 究極體

const RAINBOW = [0xff5f6e, 0xff9a4a, 0xffd84a, 0x58d68a, 0x45c4f4, 0x6a80ff, 0xb47bff] as const;

/* 風暴公羊: a ram behind her on its own storm, a rainbow standing from one horn to the other. */
function buildStormRam(): FormPiece {
  const d = lambDress({ scale: 0.05, turns: 2.1, lit: 0.95, metalScale: 0.012 });
  const trunk = [
    tube(d.wool, [[0, 0.12, 0.28], [0, 0.15, -0.1], [0, 0.11, -0.46], [0, 0.12, -0.7]], [0.4, 0.43, 0.38, 0.32], 14, 12),
    ball(d.wool, [0, 0.16, 0.3], [0.38, 0.46, 0.34]),
    ...SIDES.map(side => ball(d.wool, [side * 0.2, 0.08, -0.68], [0.24, 0.35, 0.29])),
  ];
  const leg = (x: number, front: boolean) => {
    const z = front ? 0.3 : -0.68, foot = lambLeg(d, 0.001, 0.078, { band: true }).children.at(-1)!;
    foot.position.set(x * 1.02, -1.05, z + 0.04);
    const parts = [
      tube(d.wool, [[x, -0.06, z], [x * 1.02, -0.36, z + (front ? 0.02 : 0.08)], [x * 1.02, -0.5, z + (front ? 0.02 : 0.0)]], [0.19, 0.14, 0.1], 9, 10),
      tube(d.face, [[x * 1.02, -0.46, z + (front ? 0.02 : 0.02)], [x * 1.02, -0.72, z - (front ? 0 : 0.05)], [x * 1.02, -0.93, z + 0.02]], [0.098, 0.066, 0.072], 9, 9),
      foot,
    ];
    return front ? asLimb(x > 0 ? "hand" : "far", parts, { up: [-2.3, 0, 0], bend: [0.6, 0, 0] }) : parts;
  };
  const side1 = [...curls(d, [0, 0.14, -0.12], [0.38, 0.38, 0.44], 42, 0.15, (_x, y) => y > -0.82, -0.4), ...curls(d, [0, 0.13, -0.62], [0.34, 0.34, 0.3], 22, 0.14, (_x, y, z) => z < 0.2 && y > -0.82, -0.4)];
  const flank = onFlank([...trunk, ...side1], -1), onIt = (y: number, dz: number, lift: number): V3 => { const { at: p, out } = flank(y, dz); return [p[0] + out.x * lift, p[1] + out.y * lift, p[2] + out.z * lift]; };
  // Lightning through its fleece, down its near side.
  const strikes = ([
    [[0.42, 0.04], [0.28, -0.14], [0.21, -0.02], [0.05, -0.22], [-0.01, -0.1], [-0.2, -0.3]],
    [[0.4, -0.4], [0.27, -0.54], [0.2, -0.42], [0.03, -0.6], [-0.04, -0.5], [-0.2, -0.64]],
    [[0.21, -0.02], [0.12, 0.1], [0.04, 0.05], [-0.08, 0.16]],
    [[0.2, -0.42], [0.12, -0.3], [0.04, -0.34], [-0.06, -0.26]],
  ] as const).map(line => sparks(line.map(([y, z1]) => onIt(y, z1, 0.034)), 0.019, d.light));
  // (Drawn after its locks: realism/tufts.ts.)
  for (const strike of strikes) strike.traverse(one => { one.renderOrder = 2; });
  const trunkAt = group(
    ...trunk,
    ...side1,
    ...[[-0.2, true], [0.2, true], [-0.2, false], [0.2, false]].flatMap(([x, front]) => leg(x as number, front as boolean)),
    ball(d.wool, [0, 0.2, -1.02], [0.15, 0.17, 0.12]),
    ...strikes,
  );
  trunkAt.rotation.y = 0.78;
  const neck: V3 = [0.02, 1.0, 0.48];
  const mane = [
    tube(d.wool, [[0.06, 0.28, 0.2], [0.05, 0.62, 0.3], [0.03, 0.94, 0.38]], [0.34, 0.27, 0.21], 12, 12),
    ball(d.wool, [0.06, 0.2, 0.42], [0.3, 0.4, 0.24]),
    ...curls(d, [0.06, 0.24, 0.36], [0.32, 0.44, 0.3], 28, 0.15, (_x, _y, z) => z > -0.25, -0.75),
    ...curls(d, [0.045, 0.72, 0.36], [0.25, 0.19, 0.24], 18, 0.135, (_x, _y, z) => z > -0.5, -2),
  ];
  // On its breast a thundercloud of silver, the night in it, a bolt through it.
  const core = turned(at(group(
    turned(at(silverCloud(0.3, d, { bend: { x: 0.42, y: 0.6 }, colour: 0x9fb0d8, curls: 0, rim: false }), 0, 0.05, -0.03), 0, 0, 0.04),
    cloudHeart(0.25, d), at(boltStone(0.5, d, { wide: 0.34, thick: 0.04 }), 0, -0.1, 0.07),
  ), 0.08, 0.26, 0.76), -0.06, 0.08);
  const breast1 = surfaceOf(mane), chain = SIDES.map(side => studs(Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = side * (0.5 + t * 1.15); return breast1([0.06, 0.3 + t * 0.26, 0.36], [Math.sin(a), 0, Math.cos(a)], 1, 0.012); }), 0.03, d.metal));
  const body = group(trunkAt, ...mane, core, ...chain);

  const face = lambHead(4, d, { scale: 0.86, at: neck, calm: calmFor(4), ears: 0.46 }), { head } = face.look;
  const horns = horned(d, face, 0.33, 1.42, { thick: 0.36, rings: 26, bands: [0.08, 0.3], lit: true, flare: 1.05 });
  const UP = [0, 0.08, 0.04] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // Seven bands of light, standing from the crown of one horn to the crown of the other.
  const feet = horns.map(({ one, h }) => h.at(0.1).add(one.position)), half = (feet[1].x - feet[0].x) / 2, base = (feet[0].y + feet[1].y) / 2;
  const bow = group(...RAINBOW.map((colour, i) => {
    const r = half + 0.13 - i * 0.036, tall = 1.16, arc = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, n) => { const a = (n / 24) * Math.PI; return new THREE.Vector3(-Math.cos(a) * r, Math.sin(a) * r * tall, 0); })), 20, 0.019, 3);
    arc.deleteAttribute("uv");
    return mesh(arc, energy(colour, 1.05));
  }));
  bow.position.set(0, base - 0.02, feet[0].z);
  head.add(bow);
  for (const foot of feet) head.add(at(turned(silverCloud(0.12, d, { n: 24, curls: 1, rim: false }), -0.1), foot.x * 1.02, base + 0.03, feet[0].z + 0.06));
  const p = face.on([0, 0.16, 0.1], [0, 0.4, 1], 0.9, 0.085);
  head.add(turned(at(group(silverCloud(0.17, d, { bend: { x: 0.3, y: 0.5 }, n: 26, curls: 1 }), at(gemStar(0.115, d.metal, d.bolt), 0, 0.03, 0.028)), ...p), -0.32));

  // The storm it stands on.
  const storm = at(cloudBed(0.95, 0.2, 0.1, [0xa9b8e4, 0x6d7fc0]), 0.02, -1.1, 0.12);
  const front = group(storm, body, face.face);
  finerSkin(front);
  formLife(front, {
    seed: 57, head: face, up: UP, down: DOWN, body,
    lights: [{ at: [core.position.x, core.position.y, core.position.z + 0.2], colour: 0xffe9a8, size: 0.6, base: 0.6 }, { parent: head, at: [0, base + half, feet[0].z], colour: 0xe6ecff, size: 0.7, base: 0.3 }],
    more: piece => {
      const rain = new Motes(piece, front, 12, shapes.octahedron(0.022, 0), d.bolt);
      return f => {
        // Now and then its fleece flashes; its storm rolls under it, a spark or two falling out of it.
        const flash = f.act(13, 6, 0.6), k = flash >= 0 ? Math.sin(flash * Math.PI) : 0;
        strikes.forEach((one, i) => piece.size(one, 1 + (k * 0.01 + f.joy * 0.006) * (i % 2 ? 1 : 0.6)));
        storm.children.forEach((puff, i) => piece.size(puff, 1 + Math.sin(f.t * 0.9 + i * 1.3) * 0.035 + f.joy * 0.05));
        rain.show();
        for (let i = 0; i < 12; i += 1) { const u = (f.t * 0.5 + hash(i)) % 1, big = Math.sin(u * Math.PI) * (0.5 + hash(i + 8) * 0.6); rain.set(i, (hash(i + 5) - 0.5) * 1.5, -1.16 - u * 0.4, 0.12 + (hash(i + 2) - 0.5) * 0.3, big * 0.7, 0, f.t * 3 + i, 0, big * 1.8, big * 0.7); }
      };
    },
  });
  return behindForm(front, 1.86);
}
/** A window of night in the shape of a cloud, framed. */
function cloudHeart(w: number, d: LambDress) {
  const bend: Bend = { x: 0.42, y: 0.6 }, thick = w * 0.2;
  return group(framed(cloudLine(cloudCircles(w), 44), thick, d.metal, { bend, middle: [0, 0], size: w, seed: 11, wide: w * 0.07, colour: 0x2d46a4 }),
    scroll(-w * 0.5, 0, w * 0.24, 1, d.metal, { bend, lift: thick * 0.95 }), scroll(w * 0.5, 0, w * 0.24, -1, d.metal, { bend, lift: thick * 0.95 }), at(edge(round(w * 0.3, 18), w * 0.03, w * 0.04, d.metal), 0, w * 0.2, thick * 0.9));
}

export const LAMB_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCloudBed, 3: buildStormKnight, 4: buildStormRam };
