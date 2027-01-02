import * as THREE from "three";

import { TUBE_FRONT, TUBE_RADIUS } from "../anatomy";
import { group, mesh, named } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { axoHead, breathing, dressOf, FEATHERS, gill, hand, PALE, PINK, ROSE, ruff, WATER, type Dress } from "../souls/axoShape";
import { ball, tube, type V3 } from "../souls/foxShape";
import { beads } from "../souls/insectShape";
import { asLimb } from "../souls/limbs";
import { Motes } from "../souls/props";
import { antler, ridge, stood, surfaceOf, veil } from "../souls/seaShape";
import { hash, TAU } from "../souls/soul";
import type { FormPiece } from "./crystal";
import { calmFor } from "./eyes";
import { collar, cutStone, growthCut, inlay, mirrored, setGem } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The axolotl's forms (Chi, 2026-12-12): 水靈術士 → 河靈守護.
   It has never once stopped smiling, and it does not start now.

     0 寶寶   on her brow, under its egg-shell hat (hatchlings.ts)
     1 少年   晶鰓六角: up on its hind feet, its tail swept round beside it, a
              ball of the river in its hands; ice at the ends of its feathers
     2 成年   趴環六角: lying along her ring, its tail with its fin down over
              the front of it, its first twigs of ice coral
     3 完全體 水靈術士: beside her, crowned with ice coral, coral grown on its
              shoulders, a staff that holds a ball of the river, water for a
              shield
     4 究極體 河靈守護: behind her, its six gills grown as long as it is, a
              halo of feathers about its head; fins as wide as wings, a fin
              down all its tail, the river's light in its breast

   Made finer (Chi, 2026-12-15: 冰珊瑚冠與肩甲 · 招牌特徵放大): its best known
   feature is its gills, and it is they that grow. souls/axoShape.ts is its
   shape and what it is of.
   ========================================================= */

const SIDES = [-1, 1] as const;
const SILK = [0xe04878, 0xff9ab8, 0xb4e8ff] as const;
type Turns = { turn(part: THREE.Object3D, x: number, y: number, z: number): void };

const curveOf = (points: readonly V3[]) => new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
const sways = (piece: Turns, list: readonly THREE.Object3D[], amp: number, speed: number, seed = 0) => (t: number, joy: number) =>
  list.forEach((one, i) => piece.turn(one, Math.sin(t * speed * 0.7 + i * 1.9 + seed) * amp * 0.5, Math.sin(t * speed + i * 1.3 + seed) * amp * (1 + joy), Math.sin(t * speed * 0.6 + i + seed) * amp * 0.5));

/** A twig of ice coral up +Y, a bead of light at the foot of it. */
const twig = (d: Dress, height: number, r: number, side: number, seed: number, tines = 2) => antler(height, r, side, d.coral, { tines, seed, lean: 0.3, fine: 4 });

/**
 * A crown of ice coral across the top of its head: twigs out of a band of
 * rose gold, highest in the middle, a stone set where they meet.
 */
function coralCrown(d: Dress, crown: (way: V3, lift?: number) => V3, o: { count: number; height: number; span: number; gem: number; lean?: number; tines?: number }) {
  // Across its brow, over its eyes, and down behind them.
  const along = (u: number): V3 => [Math.sin(u * o.span), 0.86, Math.cos(u * o.span) * 0.62 + 0.02];
  const band = Array.from({ length: 13 }, (_, i) => crown(along((i / 12) * 2 - 1), 0.006));
  const line = new THREE.TubeGeometry(curveOf(band), 26, 0.019, 6);
  line.deleteAttribute("uv");
  const gemAt = crown(along(0), 0.02);
  return group(
    mesh(line, d.metal),
    ...Array.from({ length: o.count }, (_, i) => {
      const u = (i / (o.count - 1)) * 2 - 1, side = Math.sign(u) || 1, p = crown(along(u), -0.005), high = o.height * (1 - 0.5 * Math.abs(u) ** 1.2) * (i % 2 ? 0.82 : 1);
      const one = twig(d, high, o.height * 0.095, side, i * 1.7, o.tines ?? 2);
      one.position.set(...p);
      one.rotation.set(-(o.lean ?? 0.3), 0, -u * 0.75);
      return one;
    }),
    ...[-0.62, -0.31, 0.31, 0.62].map(u => { const p = crown(along(u), 0.02); return at(mesh(shapes.sphere(0.026, 7, 5), d.pearl), p[0], p[1], p[2]); }),
    stood(at(setGem(o.gem, d.rose, d.metal, { sides: 12, claws: 6 }), ...gemAt), [0, 1, -0.75], [0, 0.75, 1]),
  );
}

// ------------------------------------------------------------- 1 少年

/* 晶鰓六角 (made again, Chi, 2026-12-25: 不應該有相似的進化): out of its shell and up on its hind feet, long in the body, a
   tail with a fin down both sides of it swept round beside it, a ball of the river in its hands: its first. Ice at the
   ends of its feathers. */
function buildYoung(): FormPiece {
  const d = dressOf({ lit: 0.62, scale: 0.014 }), main = d.flesh(PINK), pale = d.flesh(PALE), tips = d.flesh(ROSE);
  const face = axoHead(1, d, { scale: 0.335, at: [0, 0.47, 0.03], gills: 0.74, calm: calmFor(1) }), { look } = face;
  const UP = [0, 0.03, 0.02] as const, DOWN = [0, -0.06, 0.05] as const;
  look.group.position.set(...UP);
  face.face.rotation.z = 0.1;
  const body = group(
    tube(main, [[0, 0.05, -0.05], [0, 0.11, -0.03], [0, 0.22, -0.015], [0, 0.34, 0.0], [0, 0.42, 0.01]], [0.076, 0.1, 0.09, 0.08, 0.074], 16, 12),
    tube(pale, [[0, 0.08, 0.02], [0, 0.2, 0.03], [0, 0.34, 0.03]], [0.074, 0.074, 0.062], 9, 10),
  );
  // The ball it holds: water that keeps its shape because it was asked to.
  const BALL: V3 = [0, 0.225, 0.165], pearl = group(mesh(shapes.sphere(0.062, 20, 14).deleteAttribute("uv"), d.river), mesh(shapes.sphere(0.084, 20, 14).deleteAttribute("uv"), d.water), ...[[0.03, 0.04, 0.05], [-0.04, -0.01, 0.055], [0.012, -0.045, 0.06]].map(([x, y, z]) => mesh(shapes.sphere(0.0085, 8, 6).deleteAttribute("uv"), d.lamp, x, y, z)));
  pearl.position.set(...BALL);
  const arms = SIDES.map(side => {
    const palm = group(...hand(main, tips, 0.052));
    palm.position.set(side * 0.092, 0.245, 0.148);
    palm.rotation.set(-0.55, side * 0.3, side * -0.5);
    return group(tube(main, [[side * 0.07, 0.34, 0.015], [side * 0.145, 0.275, 0.05], [side * 0.096, 0.25, 0.138]], [0.034, 0.028, 0.022], 9, 8), palm);
  });
  const legs = SIDES.map(side => {
    const foot = group(...hand(main, tips, 0.056));
    foot.position.set(side * 0.098, 0.022, 0.07);
    foot.rotation.set(-1.35, side * 0.4, 0, "YXZ");
    return group(tube(main, [[side * 0.06, 0.1, -0.02], [side * 0.112, 0.075, 0.035], [side * 0.098, 0.03, 0.06]], [0.052, 0.038, 0.027], 8, 8), foot);
  });
  // Its tail: a third leg to it, and then round, its fin above and below as deep as the tail again.
  const path: V3[] = [[0, 0.085, -0.055], [0.12, 0.04, -0.075], [0.26, 0.05, -0.04], [0.375, 0.135, 0.0], [0.415, 0.25, 0.02], [0.375, 0.335, 0.03]];
  const curve = curveOf(path), radii = [0.07, 0.056, 0.042, 0.029, 0.018, 0.007];
  const fin = (way: number, span: readonly [number, number], tall: number, seed: number) => ridge(curve, {
    span, out: (_u, _p, a) => [way * a.y, -way * a.x, 0.05], sunk: u => 0.5 * radii[Math.min(5, Math.floor((span[0] + u * (span[1] - span[0])) * 5))],
    tall: u => tall * (0.3 + 0.8 * Math.sin(Math.PI * Math.min(1, 0.08 + u * 0.86)) ** 0.8), lean: 0.45, ruffle: 0.1, folds: 5, rays: 30, seed, rows: 4, cols: 30, colours: SILK,
  }, d.frond);
  const tail = group(tube(main, path, radii, 26, 10), fin(1, [0.14, 1], 0.1, 1), fin(-1, [0.24, 1], 0.09, 4));
  // A drop of the river's ice at its brow, a string of pearls under its chin.
  look.head.add(turned(at(setGem(0.1, d.ice, d.metal, { sides: 10, claws: 6 }), ...face.crown([0, 0.62, 1], 0.012)), -0.55));
  const throat = [-1.15, -0.6, 0, 0.6, 1.15].map(a => face.on([0, -0.12, 0], [Math.sin(a), -0.62, Math.cos(a)], 1, 0.012));
  look.head.add(beads(throat, 0.026, 13, d.pearl));
  const all = finerSkin(group(tail, body, ...legs, ...arms, face.face), 5300);
  const stood = group(all, pearl);
  stood.scale.setScalar(1.16);
  // Out from the tube is up, toward the reader is forward: as it sat when it hatched.
  const perch = named("perch", group(stood));
  perch.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
  perch.position.set(TUBE_RADIUS * 0.82, TUBE_FRONT * 0.42, 0);
  perch.userData.stands = 0;
  const front = group(perch), breathe = breathing(face.gills);
  asLimb("hand", arms[1], { up: [-0.95, 0, 0.1] });
  asLimb("far", arms[0], { up: [-0.95, 0, -0.1] });
  formLife(front, {
    seed: 70, head: face, up: UP, down: DOWN, tilt: 0.14, body, snore: [0.45, 0.35, 0.4],
    lights: [{ parent: stood, at: [BALL[0], BALL[1], BALL[2] + 0.06], colour: WATER, size: 0.42, base: 0.42 }],
    more: piece => {
      const swing = sways(piece, [tail], 0.09, 1.2), drops = new Motes(piece, stood, 7, shapes.sphere(0.012, 9, 7), d.water);
      return f => {
        breathe(piece, f.t, f.joy); swing(f.t, f.joy);
        // It is not altogether sure of it: the ball rocks and wobbles in its hands, and its hands go with it.
        const lift = Math.sin(f.t * 1.4) * 0.008 + f.joy * 0.03, wobble = Math.sin(f.t * 3.4) * 0.04 * (0.4 + f.awake * 0.6) + f.joy * Math.sin(f.t * 13) * 0.08;
        piece.move(pearl, 0, lift, 0);
        piece.size(pearl, 1 + wobble, 1 - wobble, 1 + wobble * 0.5);
        arms.forEach(arm => piece.move(arm, 0, lift * 0.8, 0));
        drops.show();
        for (let i = 0; i < 7; i += 1) { const u = (f.t * 0.33 + hash(i)) % 1; drops.set(i, Math.sin(u * 7 + i * 2) * 0.07, BALL[1] + 0.08 + u * 0.3, BALL[2] + 0.02, Math.sin(u * Math.PI) * (0.35 + f.joy * 0.9) * (0.6 + hash(i + 4) * 0.7)); }
      };
    },
  });
  delete look.head.userData.closeLook;
  front.scale.setScalar(1.06);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 趴環六角: lying along her ring, its tail and its fin down over the front of it. */
function buildRingLier(): FormPiece {
  const d = dressOf({ lit: 0.66, scale: 0.026 }), main = d.flesh(PINK), pale = d.flesh(PALE), tips = d.flesh(ROSE);
  const face = axoHead(2, d, { scale: 0.44, at: [0.3, 0.31, 0.1], gills: 0.82, calm: calmFor(2) });
  face.face.rotation.y = -0.12;
  const UP = [0.0, 0.08, 0.04] as const, DOWN = [0.04, -0.05, 0.06] as const;
  face.look.group.position.set(...UP);
  const trunk = [
    tube(main, [[-0.34, 0.145, 0.0], [-0.2, 0.165, 0.0], [0.0, 0.17, 0.01], [0.16, 0.19, 0.02], [0.28, 0.26, 0.03]], [0.12, 0.15, 0.15, 0.145, 0.12], 16, 12),
    tube(pale, [[-0.2, 0.1, 0.05], [0.0, 0.1, 0.07], [0.2, 0.13, 0.08]], [0.1, 0.11, 0.1], 8, 10),
  ];
  // Four short legs, two hands over the edge of her ring.
  const leg = (from: V3, knee: V3, wrist: V3, turn: V3, s = 0.088) => {
    const palm = group(...hand(main, tips, s));
    palm.position.set(...wrist); palm.rotation.set(...turn);
    return group(tube(main, [from, knee, wrist], [0.066, 0.05, 0.038], 10, 8), palm);
  };
  const legs = [
    leg([0.2, 0.15, 0.1], [0.23, 0.07, 0.2], [0.25, 0.0, 0.24], [-0.25, 0, 0.12]), leg([0.36, 0.15, 0.08], [0.43, 0.08, 0.17], [0.46, 0.01, 0.22], [-0.25, 0, 0.3]),
    leg([-0.26, 0.12, 0.08], [-0.2, 0.07, 0.19], [-0.17, 0.01, 0.23], [-0.25, 0, 0.1]),
  ];
  // Its tail: a fin above it and one below, as deep as the tail again.
  const path: V3[] = [[-0.26, 0.16, 0.0], [-0.42, 0.15, 0.04], [-0.58, 0.08, 0.14], [-0.67, -0.1, 0.22], [-0.66, -0.32, 0.25], [-0.55, -0.5, 0.25], [-0.4, -0.56, 0.24]];
  const curve = curveOf(path), radii = [0.13, 0.115, 0.09, 0.066, 0.046, 0.028, 0.01];
  const fin = (way: number, span: readonly [number, number], tall: number, seed: number) => ridge(curve, {
    span, out: (_u, _p, a) => [way * a.y, -way * a.x, 0.05], sunk: u => 0.5 * radii[Math.min(6, Math.floor((span[0] + u * (span[1] - span[0])) * 6))],
    tall: u => tall * (0.35 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.08 + u * 0.86)) ** 0.8), lean: 0.45, ruffle: 0.1, folds: 5, rays: 34, seed, rows: 4, cols: 34, colours: SILK,
  }, d.frond);
  const tail = group(tube(main, path, radii, 30, 10), fin(1, [0.02, 1], 0.17, 1), fin(-1, [0.3, 1], 0.14, 4));
  // The fin goes on up its back to its nape.
  const back = ridge(curveOf([[-0.26, 0.16, 0.0], [-0.1, 0.17, 0.0], [0.08, 0.18, 0.015], [0.22, 0.24, 0.02]]), { span: [0, 1], out: () => [0, 1, 0], sunk: () => 0.12, tall: u => 0.02 + 0.1 * Math.sin(Math.PI * (0.5 + u * 0.45)), lean: -0.5, ruffle: 0.12, folds: 3, rays: 22, seed: 7, rows: 4, cols: 20, colours: SILK }, d.frond);
  face.look.head.add(coralCrown(d, face.crown, { count: 5, height: 0.3, span: 0.85, gem: 0.07 }));
  // A string of pearls under its chin, a drop of ice on it.
  const on = face.on, throat = [-1.15, -0.6, 0, 0.6, 1.15].map(a => on([0, -0.12, 0], [Math.sin(a), -0.62, Math.cos(a)], 1, 0.012));
  const drop = on([0, -0.12, 0], [0, -0.62, 1], 1, 0.03);
  face.look.head.add(beads(throat, 0.028, 15, d.pearl), stood(at(group(setGem(0.06, d.ice, d.metal, { sides: 10, claws: 5 }), at(turned(mesh(growthCut(0.02, 0.1, 2), d.ice), Math.PI), 0, -0.06, 0)), ...drop), [0, 1, 0.4], [0, -0.4, 1]));
  const body = group(...trunk, back);
  const front = group(tail, ...legs, body, face.face);
  finerSkin(front);
  const breathe = breathing(face.gills);
  asLimb("hand", legs[0], { up: [-1.3, 0, 0.1] });
  asLimb("far", legs[1], { up: [-1.2, 0, 0.3] });
  formLife(front, {
    seed: 71, head: face, up: UP, down: DOWN, tilt: 0.14, body, snore: [0.45, 0.35, 0.4],
    lights: [{ parent: face.look.head, at: [drop[0], drop[1], drop[2] + 0.1], colour: WATER, size: 0.36, base: 0.45 }],
    more: piece => { const swing = sways(piece, [tail], 0.05, 1.1); return f => { breathe(piece, f.t, f.joy); swing(f.t, f.joy); }; },
  });
  return ringForm(front, 100, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/** A staff up +Y, held at the origin: a shaft of ice wound with rose gold, and at its head a hand of ice coral that holds a ball of the river. */
function riverStaff(d: Dress) {
  const shaft = shapes.cylinder(0.0135, 0.0155, 1.36, 8), orb = shapes.sphere(0.092, 16, 11);
  for (const g of [shaft, orb]) g.deleteAttribute("uv");
  const wound = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 34 }, (_, i) => { const a = i * 0.72, y = 0.1 + i * 0.0135; return new THREE.Vector3(Math.cos(a) * 0.0165, y, Math.sin(a) * 0.0165); })), 36, 0.0034, 3);
  wound.deleteAttribute("uv");
  const top = 0.83;
  return group(
    mesh(shaft, d.glass, 0, 0.0, 0), mesh(wound, d.metal),
    ...[-0.64, -0.12, 0.08, 0.6].map((y, i) => at(collar(i ? 0.021 : 0.023, 0.034, d.metal, 8), 0, y, 0)),
    // Four branches hold it, two of them longer, each with a tine or two.
    ...[0, 1, 2, 3].map(i => {
      const one = twig(d, i % 2 ? 0.2 : 0.27, 0.02, i % 2 ? -1 : 1, i * 2.1, 2), a = (i / 4) * TAU + 0.4;
      one.position.set(Math.sin(a) * 0.02, 0.64, Math.cos(a) * 0.02);
      one.rotation.set(Math.cos(a) * 0.62, 0, -Math.sin(a) * 0.62);
      return one;
    }),
    mesh(orb, d.water, 0, top - 0.02, 0), at(mesh(growthCut(0.03, 0.1, 4), d.ice), 0, top - 0.075, 0), at(mesh(shapes.sphere(0.018, 8, 6), d.lamp), 0.028, top + 0.02, 0.03),
    at(collar(0.032, 0.03, d.metal, 10), 0, 0.655, 0),
    at(turned(mesh(growthCut(0.019, 0.11, 2), d.ice), Math.PI), 0, -0.67, 0),
  );
}

/** Water standing in a ring for a shield, its face to +Z: ripples in rose gold round a stone, ice coral about its edge. */
function rippleShield(r: number, d: Dress) {
  const dome = shapes.sphere(r, 24, 7, 0, TAU, 0, Math.PI * 0.5).rotateX(Math.PI / 2), hoop = (at: number, thick: number) => { const g = shapes.torus(at, thick, at < r ? 3 : 4, at < r ? 18 : 24); g.deleteAttribute("uv"); return g; };
  dome.deleteAttribute("uv");
  const water = mesh(dome, d.water); water.scale.z = 0.36;
  const deep = new THREE.LatheGeometry([[r * 0.97, 0], [r * 0.5, r * 0.07], [0, r * 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 18).rotateX(Math.PI / 2);
  deep.deleteAttribute("uv");
  return group(
    mesh(deep, d.river), water, mesh(hoop(r, 0.014), d.metal),
    ...[[0.66, 0.0065, 0.24], [0.36, 0.0055, 0.33]].map(([k, thick, z]) => at(mesh(hoop(r * k, thick), d.metal), 0, 0, r * z)),
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU, one = twig(d, r * (i % 2 ? 0.34 : 0.5), 0.013, i % 2 ? 1 : -1, i, i % 2 ? 0 : 1); one.position.set(Math.sin(a) * r * 0.98, Math.cos(a) * r * 0.98, 0); one.rotation.z = -a; return one; }),
    ...[0, 1, 2, 3, 4, 5].map(i => turned(at(mesh(cutStone(mirrored([[0, r * 0.3], [r * 0.055, r * 0.2], [0, r * 0.1]]), r * 0.05, { cuts: [[0.3, 1]] }), d.ice), 0, 0, r * 0.35), 0, 0, (i / 6) * TAU)),
    at(setGem(r * 0.13, d.rose, d.metal, { sides: 12, claws: 6 }), 0, 0, r * 0.36),
    turned(mesh(shapes.cylinder(0.01, 0.01, r * 1.96, 6), d.metal, 0, 0, -0.012), 0, 0, 0.3),
  );
}

/* 水靈術士: beside her, crowned with ice coral, coral on its shoulders, a staff with a ball of the river in it. */
function buildWaterMage(): FormPiece {
  const d = dressOf({ lit: 0.7, scale: 0.024 }), main = d.flesh(PINK), tips = d.flesh(ROSE);
  const trunk = [
    tube(main, [[0, 0.46, -0.02], [0, 0.64, -0.015], [0, 0.84, 0.0], [0, 1.04, 0.0], [0, 1.18, 0.0]], [0.2, 0.215, 0.19, 0.18, 0.15], 14, 12),
    ...SIDES.map(side => ball(main, [side * 0.185, 1.1, 0], [0.085, 0.085, 0.085])),
  ];
  const neck = tube(main, [[0, 1.12, 0], [0, 1.24, 0.005], [0, 1.38, 0.0]], [0.15, 0.145, 0.18], 7, 8);
  const legs = SIDES.map(side => {
    const foot = group(...hand(main, tips, 0.16));
    foot.position.set(side * 0.15, 0.055, 0.04); foot.rotation.set(-1.36, side * 0.3, 0, "YXZ");
    return group(tube(main, [[side * 0.1, 0.5, -0.01], [side * 0.14, 0.32, 0.02], [side * 0.15, 0.16, 0.0], [side * 0.15, 0.07, 0.02]], [0.13, 0.115, 0.09, 0.075], 10, 9), foot);
  });
  // Its tail round behind it and out to its side, a fin above and below it.
  const path: V3[] = [[0.02, 0.56, -0.1], [0.12, 0.36, -0.26], [0.3, 0.2, -0.34], [0.52, 0.16, -0.28], [0.68, 0.3, -0.2], [0.7, 0.5, -0.18], [0.62, 0.64, -0.18]], radii = [0.14, 0.115, 0.09, 0.066, 0.046, 0.028, 0.01];
  const curve = curveOf(path), fin = (way: number, tall: number, seed: number) => ridge(curve, {
    span: [0.1, 1], out: (_u, _p, a) => [-way * a.y, way * a.x, 0.1], sunk: u => 0.5 * radii[Math.min(6, Math.floor((0.1 + u * 0.9) * 6))], tall: u => tall * (0.3 + 0.8 * Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.84)) ** 0.8),
    lean: 0.45, ruffle: 0.1, folds: 4.5, rays: 30, seed, rows: 4, cols: 28, colours: SILK,
  }, d.frond);
  const tail = group(tube(main, path, radii, 26, 9), fin(1, 0.17, 2), fin(-1, 0.14, 5));
  // Its breastplate: ice cut all the way round it, bound in rose gold, coral grown up over it from a stone at its heart.
  const round = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r * 0.9];
  const ring = (r: number, y: number, thick: number) => { const g = shapes.torus(r, thick, 4, 20).rotateX(Math.PI / 2); g.deleteAttribute("uv"); const one = mesh(g, d.metal, 0, y, 0); one.scale.z = 0.9; return one; };
  const shell = new THREE.LatheGeometry(([[0.212, 0.79], [0.226, 0.82], [0.228, 0.93], [0.222, 1.03], [0.196, 1.12], [0.168, 1.17], [0.15, 1.18]] as const).map(([x, y]) => new THREE.Vector2(x, y)), 12);
  shell.deleteAttribute("uv");
  const plate = mesh(shell, d.glass); plate.scale.z = 0.9; plate.rotation.y = Math.PI / 12;
  const heartAt = round(0, 0.236, 0.985);
  const branch = (points: ReadonlyArray<readonly [number, number]>, wide: number) => mesh(inlay(points, wide, wide * 1.5, { steps: 7, bend: { x: 0.215 } }), d.metal);
  const chest = at(group(
    at(setGem(0.054, d.rose, d.metal, { sides: 12, claws: 6 }), 0, 0, 0.006),
    ...SIDES.flatMap(side => [
      at(turned(group(twig(d, 0.2, 0.017, side, side + 3, 2)), 0.12, side * 0.2, -side * 0.62), side * 0.035, 0.03, 0.0),
      branch([[side * 0.05, -0.012], [side * 0.11, 0.0], [side * 0.17, 0.045], [side * 0.2, 0.1]], 0.0085), branch([[side * 0.11, 0.0], [side * 0.15, -0.04], [side * 0.2, -0.05]], 0.007), branch([[side * 0.04, -0.045], [side * 0.09, -0.09], [side * 0.155, -0.115]], 0.0075),
    ]),
    at(turned(mesh(growthCut(0.02, 0.11, 3), d.ice), Math.PI), 0, -0.055, 0.004), at(mesh(growthCut(0.018, 0.1, 5), d.ice), 0, 0.055, 0.0),
  ), ...heartAt);
  const collarSilk = ruff(d, 0.15, 1.19, 0.13, [0xe04878, 0xff9ab8, 0x8adcff], { up: -0.42, deep: 0.95 });
  const belt = beads(Array.from({ length: 9 }, (_, i) => round((i / 8) * TAU, 0.226, 0.785)), 0.018, 18, d.pearl);
  // A robe of the river: a long fall of silk to its feet, and a short one over it.
  const skirt = [[0.2, 0.6, 0], [0.215, 0.33, 1]].flatMap(([r, long, over]) => Array.from({ length: 6 }, (_, i) => {
    const a = ((i + over * 0.5) / 6) * TAU + Math.PI / 6, b = a - 0.62, c = a + 0.62, p = round(b, r, 0), q = round(c, r, 0), out = 0.26 + over * 0.2;
    return at(group(veil({ root: [p, q], from: [Math.sin(b) * out, -1, Math.cos(b) * out], to: [Math.sin(c) * out, -1, Math.cos(c) * out], length: u => long * (1 + 0.08 * Math.sin(u * Math.PI)), fall: [0, -0.02, 0], ruffle: 0.06, folds: 2, rays: 13, seed: i + 3 + over * 9, colours: over ? [0xf0608c, 0xff9ab8, 0xbfeaff] : [0x1f8cd8, 0x62c4fa, 0xff9cc0], rows: 5, cols: 9 }, d.frond)), 0, 0.785, 0);
  }));
  const clasp = group(at(setGem(0.036, d.ice, d.metal, { sides: 10, claws: 5 }), ...round(0, 0.246, 0.785)));
  const body = group(...trunk, neck, plate, ring(0.229, 0.812, 0.011), ring(0.158, 1.175, 0.011), chest, collarSilk, belt, clasp);
  const arms = SIDES.map(side => {
    // A cap of ice on its shoulder, coral grown out of it.
    const cap = shapes.sphere(0.1, 9, 4, 0, TAU, 0, Math.PI * 0.46);
    cap.deleteAttribute("uv");
    const lip = shapes.torus(0.099, 0.0085, 4, 16);
    lip.deleteAttribute("uv");
    const armour = turned(at(group(mesh(cap, d.ice), turned(mesh(lip, d.metal, 0, 0.012, 0), Math.PI / 2),
      ...([[0, 0, 0.25, 0.0], [0.045, 0.03, 0.19, 0.5], [-0.045, 0.02, 0.17, -0.5]] as const).map(([x, z, h, lean], i) => at(turned(group(twig(d, h, 0.019, side * (i === 2 ? -1 : 1), side * 2 + i, i ? 1 : 2)), 0.15 * i - 0.1, 0, -lean), x, 0.07 - Math.abs(x) * 0.6, z)),
    ), side * 0.02, -0.018, 0), 0, 0, side * -0.62);
    const cuff = at(turned(group(collar(0.056, 0.03, d.metal, 12), at(setGem(0.018, d.ice, d.metal, { sides: 8 }), 0, 0, 0.06)), 0.35, 0, side * 0.1), side * 0.018, -0.335, 0.066);
    const palm = [ball(main, [0, -0.43, 0.128], [0.042, 0.048, 0.036]), ...[0.026, -0.002, -0.03].map(y => tube(tips, [[side * -0.03, -0.43 + y, 0.13], [side * -0.034, -0.432 + y, 0.172], [side * 0.004, -0.435 + y, 0.186], [side * 0.028, -0.437 + y, 0.168]], [0.0145, 0.014, 0.0135, 0.0125], 7, 6))];
    const shoulder = group(tube(main, [[0, 0, 0], [side * 0.055, -0.2, -0.02], [side * 0.015, -0.36, 0.085], [0, -0.425, 0.125]], [0.076, 0.06, 0.048, 0.04], 14, 8), ...palm, armour, cuff);
    shoulder.position.set(side * 0.235, 1.1, 0);
    shoulder.rotation.z = side * 0.3;
    return shoulder;
  });
  const [swordArm, shieldArm] = arms;
  const staff = riverStaff(d);
  staff.position.set(0, -0.435, 0.152); staff.rotation.set(0.03, 0.2, 0.44);
  swordArm.add(staff);
  const shield = rippleShield(0.17, d);
  shield.position.set(0.02, -0.43, 0.205); shield.rotation.set(-0.06, 0.26, -0.3);
  shieldArm.add(shield);
  const face = axoHead(3, d, { scale: 0.58, at: [0, 1.48, 0.04], gills: 0.8, calm: calmFor(3), cols: 12 });
  face.face.rotation.y = 0.1;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(coralCrown(d, face.crown, { count: 7, height: 0.46, span: 0.95, gem: 0.085, lean: 0.24 }));
  const front = group(tail, ...skirt, ...legs, body, ...arms, face.face);
  finerSkin(front);
  const breathe = breathing(face.gills);
  formLife(front, {
    seed: 73, head: face, up: UP, down: DOWN, swordArm, shieldArm, weapon: staff,
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.1], colour: 0xffb0d0, size: 0.3, base: 0.5 }, { parent: staff, at: [0, 0.81, 0.06], colour: WATER, size: 0.5, base: 0.55 }],
    more: piece => { const swing = sways(piece, [tail], 0.06, 0.9), fall = sways(piece, skirt, 0.02, 1.3); return f => { breathe(piece, f.t, f.joy); swing(f.t, f.joy); fall(f.t, f.joy); }; },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 河靈守護: behind her, its gills a halo of feathers, its fins as wide as wings, the river's light in its breast. */
function buildRiverGuardian(): FormPiece {
  const d = dressOf({ lit: 0.95, scale: 0.05, spots: 0.22 }), main = d.flesh(PINK), pale = d.flesh(PALE), tips = d.flesh(ROSE);
  const trunk = [
    ball(main, [0, 0.14, 0.02], [0.47, 0.42, 0.38]), ball(main, [0, -0.3, -0.04], [0.5, 0.38, 0.44]), ball(pale, [0, -0.1, 0.16], [0.32, 0.46, 0.27]),
    tube(main, [[0, 0.3, 0.0], [0, 0.56, 0.04], [0, 0.82, 0.1]], [0.37, 0.31, 0.34], 9, 14),
    // Behind each arm its side is full: no narrow cleft there.
    ...SIDES.map(side => ball(main, [side * 0.4, -0.06, 0.08], [0.145, 0.36, 0.17])),
  ];
  // Sitting up as a lion does, its two hands flat before it, its feet to either side.
  const arms = SIDES.map(side => {
    const palm = group(...hand(main, tips, 0.25));
    palm.position.set(side * 0.3, -0.66, 0.4); palm.rotation.set(-1.4, side * 0.2, 0, "YXZ");
    return group(tube(main, [[side * 0.34, 0.2, 0.1], [side * 0.39, -0.08, 0.2], [side * 0.34, -0.4, 0.3], [side * 0.3, -0.64, 0.36]], [0.2, 0.16, 0.125, 0.11], 12, 10), palm);
  });
  const legs = SIDES.map(side => {
    const palm = group(...hand(main, tips, 0.25));
    palm.position.set(side * 0.68, -0.68, 0.14); palm.rotation.set(-1.45, side * 0.75, 0, "YXZ");
    return group(tube(main, [[side * 0.28, -0.4, 0], [side * 0.54, -0.42, 0.06], [side * 0.66, -0.64, 0.08]], [0.28, 0.21, 0.11], 10, 10), palm);
  });
  // Its tail along the ground behind it and up at its side, a fin above it and below it all its length.
  const path: V3[] = [[0.04, -0.44, -0.16], [0.36, -0.7, -0.42], [0.82, -0.78, -0.5], [1.22, -0.56, -0.44], [1.4, -0.14, -0.38], [1.32, 0.24, -0.34], [1.1, 0.4, -0.32]], radii = [0.3, 0.26, 0.2, 0.145, 0.1, 0.058, 0.018];
  const curve = curveOf(path), fin = (way: number, span: readonly [number, number], tall: number, seed: number) => ridge(curve, {
    span, out: (_u, _p, a) => [-way * a.y, way * a.x, 0.1], sunk: u => 0.5 * radii[Math.min(6, Math.floor((span[0] + u * (span[1] - span[0])) * 6))], tall: u => tall * (0.3 + 0.8 * Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.84)) ** 0.8),
    lean: 0.45, ruffle: 0.1, folds: 6, rays: 44, seed, rows: 4, cols: 36, colours: SILK,
  }, d.frond);
  const tail = group(tube(main, path, radii, 32, 12), fin(1, [0.14, 1], 0.36, 2), fin(-1, [0.3, 1], 0.28, 5));
  // Its fins, as wide as wings, from its shoulders: two a side, the upper one the larger.
  const wings = SIDES.flatMap(side => [
    at(group(veil({ from: [side * 0.8, 0.75, -0.3], to: [side * 1, -0.2, -0.25], length: u => 1.5 - 0.26 * Math.sin(u * Math.PI) + 0.1 * Math.cos(u * 9), fall: [0, -0.1, 0], ruffle: 0.045, folds: 3, rays: 17, seed: side + 2, colours: [0xd8306c, 0xff6aa4, 0x3cb0ff], rows: 8, cols: 20 }, d.frond)), side * 0.26, 0.26, -0.14),
    at(group(veil({ from: [side * 1, -0.16, -0.1], to: [side * 0.62, -0.8, 0.1], length: u => 0.95 - 0.14 * Math.sin(u * Math.PI), fall: [0, -0.08, 0], ruffle: 0.05, folds: 2.4, rays: 13, seed: side + 7, colours: [0xd8306c, 0xff6aa4, 0x3cb0ff], rows: 7, cols: 15 }, d.frond)), side * 0.28, 0.02, -0.1),
  ]);
  const on = surfaceOf(trunk);
  // The river's light in its breast: a stone with ice coral grown out round it.
  const heartAt = on([0, 0.1, 0], [0, 0.04, 1], 0.9, 0.02);
  const heart = stood(at(group(
    setGem(0.125, d.ice, d.metal, { sides: 14, claws: 8 }),
    ...SIDES.flatMap(side => [[0.75, 0.3], [1.5, 0.26], [2.3, 0.2]].map(([lean, h], i) => at(turned(group(twig(d, h, 0.02, side, i + side, 2)), 0.12, 0, -side * lean), side * Math.sin(lean) * 0.11, Math.cos(lean) * 0.11, 0.0))),
    at(turned(mesh(growthCut(0.032, 0.2, 3), d.rose), Math.PI), 0, -0.13, 0.01), at(mesh(growthCut(0.026, 0.15, 2), d.rose), 0, 0.125, 0.0),
  ), ...heartAt), [0, 1, -0.1], [0, 0.1, 1]);
  const neck = group(ruff(d, 0.31, 0.6, 0.34, [0xd8306c, 0xff7eae, 0x62c4ff], { up: -0.5, deep: 0.92, cols: 48 }), beads([-1.7, -0.95, 0, 0.95, 1.7].map(a => on([0, 0.6 - 0.05 * Math.cos(a), 0.02], [Math.sin(a), 0, Math.cos(a)], 0.9, 0.02)), 0.032, 14, d.pearl));
  const body = group(...trunk, heart, neck);

  const face = axoHead(4, d, { scale: 0.82, at: [0, 0.97, 0.18], gills: 0.5, calm: calmFor(4), nape: false });
  // Those it had, and over them the great ones: a halo of its own gills.
  for (const one of face.gills) one.removeFromParent();
  const halo = SIDES.flatMap(side => [0, 1, 2].map(i => {
    const one = gill(d, [1.2, 1.22, 1.02][i], side, FEATHERS[4], { seed: side * 3 + i, bow: [-0.22, -0.16, 0.14][i], cols: 18, thick: 0.72, full: 0.94 });
    one.position.set(side * [0.36, 0.45, 0.42][i], [0.22, 0.06, -0.1][i], -0.18);
    one.rotation.set(-0.12, 0, -side * (0.42 + i * 0.56));
    face.look.head.add(one);
    return one;
  }));
  face.gills.splice(0, 6, ...halo);
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(coralCrown(d, face.crown, { count: 7, height: 0.5, span: 0.95, gem: 0.09, lean: 0.2 }));
  const front = group(...wings, tail, ...legs, body, ...arms, face.face);
  finerSkin(front);
  const breathe = breathing(face.gills);
  asLimb("hand", arms[1], { up: [-1.55, 0, 0.4] });
  asLimb("far", arms[0], { up: [-1.55, 0, -0.4] });
  formLife(front, {
    seed: 77, head: face, up: UP, down: DOWN, body,
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xc8f2ff, size: 0.8, base: 0.8 }],
    more: piece => {
      const bubbles = new Motes(piece, front, 14, shapes.sphere(0.045, 10, 8), d.water), beat = sways(piece, wings, 0.05, 0.6), swing = sways(piece, [tail], 0.03, 0.7, 2);
      return f => {
        breathe(piece, f.t * 0.7, f.joy); beat(f.t, f.joy); swing(f.t, f.joy);
        // Bubbles rising round it, as from a river bed.
        bubbles.show();
        for (let i = 0; i < 14; i += 1) {
          const u = (f.t * 0.09 + hash(i)) % 1, a = hash(i + 3) * TAU;
          bubbles.set(i, Math.cos(a) * (0.9 + hash(i + 7) * 0.4) + Math.sin(u * 9 + i) * 0.05, -0.9 + u * 2.6, Math.sin(a) * 0.4 + 0.2, Math.sin(u * Math.PI) * (0.6 + hash(i + 1) * 0.6));
        }
      };
    },
  });
  return behindForm(front);
}

export const AXOLOTL_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildRingLier, 3: buildWaterMage, 4: buildRiverGuardian };
