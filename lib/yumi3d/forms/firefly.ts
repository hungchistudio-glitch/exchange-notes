import * as THREE from "three";

import { jumpRing } from "../station33Outfit";
import { group, mesh, phys, std } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { dressOf, fireflyHead, INK, LIGHT, RING, type Dress } from "../souls/fireflyLook";
import { ball, tube, type V3 } from "../souls/foxShape";
import { bead, beads, gauzeWing, insectLeg, scute, segments, sheet, wingCase } from "../souls/insectShape";
import { asLimb } from "../souls/limbs";
import { smooth, type SoulFrame } from "../souls/soul";
import { calmFor } from "./eyes";
import { energy, type FormPiece } from "./crystal";
import { bladeCut, collar, growthCut, inlay, setGem, stone } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The firefly's forms (Chi, 2026-12-12): 燈籠騎士 → 星座守護.
   Gentle and bright: one leaves the jar, and in the end it is the stars.

     0 寶寶   a jar of them on her (companions.ts)
     1 少年   領頭螢火: the leader up through the neck of the jar to its
              waist, the cork for a hat, its tail lighting the rest
     2 成年   螢光女王: on top of her ring, the cases of its wings lifted, its
              tail alight, the others circling it
     3 完全體 燈籠騎士: beside her, in plates of black lacquer, a lantern in
              its hand, a spear, its wing cases for a cape
     4 究極體 星座守護: behind her, four wings with the constellations in
              their veins, its wing cases raised beside its head, its tail a
              great lamp with the stars swimming in it

   Made finer (Chi, 2026-12-15: 照這個水準做 · 黑漆甲殼描金線、手提燈籠): it is
   plates of black lacquer with gold drawn on them (souls/insectShape.ts), not
   balls striped yellow and navy; its light is its own tail's, and what it
   holds is in its hand. Nothing floats beside it but its own kind.
   ========================================================= */

const SIDES = [-1, 1] as const;
const AMBER_DEEP = new THREE.Color(0xe0660c);

const amber = () => stone(0xff8e14, 0x6a1e00, { lit: 1 });
const glowstone = () => stone(0xe6f65a, 0x4f7400, { lit: 1.5 });

/** Turned so that its +X runs along `x` and its +Z looks along `z`, as nearly as that allows. */
function laid<T extends THREE.Object3D>(object: T, x: V3, z: V3): T {
  const u = new THREE.Vector3(...x).normalize(), n = new THREE.Vector3(...z), y = n.clone().cross(u).normalize();
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, y, u.clone().cross(y)));
  return object;
}
/** A wing case turned so that it runs back along `along` and its back looks along `out`. */
function raised<T extends THREE.Object3D>(object: T, along: V3, out: V3): T {
  const z = new THREE.Vector3(...along).normalize().negate(), x = new THREE.Vector3(...out).cross(z).normalize();
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
  return object;
}

type Breath = { whenStill(put: () => void): void };
/** Its lamp breathes as a firefly's does: up quickly, down slowly, brighter at night and with joy; still, it is as it was built. */
function breathes(piece: Breath, d: Dress) {
  const lamp = d.lamp as THREE.MeshStandardMaterial, rest = lamp.emissiveIntensity;
  piece.whenStill(() => { lamp.emissiveIntensity = rest; });
  return (f: SoulFrame) => {
    const k = (f.t * 0.36) % 1, flash = k < 0.22 ? smooth(k / 0.22) : 1 - smooth((k - 0.22) / 0.78);
    lamp.emissiveIntensity = rest * (0.78 + flash * 0.42 + f.night * 0.2 + f.joy * 0.5);
  };
}
/** Its feelers, always a little busy. */
const feels = (piece: { turn(part: THREE.Object3D, x: number, y: number, z: number): void }, list: readonly THREE.Object3D[], much = 1) => (f: SoulFrame) =>
  list.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.2 + i * 1.7) * 0.08 * much + f.joy * Math.sin(f.t * 15 + i) * 0.12, 0, Math.sin(f.t * 0.9 + i * 2) * 0.07 * much));

/** A lantern hung by its ring from the origin: a roof with its eaves turned up, paper lit from within, ribs of gold, a drop of amber under it. */
function lantern(r: number, d: Dress, jewel: THREE.Material) {
  const h = r * 1.9, top = -r * 1.15, belly = (t: number) => r * (0.74 + 0.22 * Math.sin(t * Math.PI));
  const six = (a: number) => Math.cos(Math.PI / 6) / Math.cos(((a + Math.PI * 4) % (Math.PI / 3)) - Math.PI / 6);
  const hex = (a: number) => 1 + (six(a) - 1) * 0.8;
  const paper = mesh(sheet({ rows: 5, cols: 12, closed: true, out: [0, 0, 1], at: (t, v) => { const a = v * Math.PI, k = belly(t) * hex(a); return [Math.sin(a) * k, top - t * h, Math.cos(a) * k]; } }), d.lamp);
  const roof = mesh(sheet({
    rows: 5, cols: 18, closed: true, out: [0, 0.6, 1], colour: INK, seed: 4,
    at: (t, v) => { const a = v * Math.PI, k = r * (0.12 + 1.22 * t) * (1 + (hex(a) - 1) * t * 1.6); return [Math.sin(a) * k, top + r * (0.74 * (1 - t) ** 1.7 + 0.02) + r * 0.26 * t ** 4 * (hex(a) - 1) * 8, Math.cos(a) * k]; },
  }), d.plate);
  const ribs = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const line = [0, 0.25, 0.5, 0.75, 1].map(t => { const k = belly(t) * hex(a) * 1.015; return new THREE.Vector3(Math.sin(a) * k, top - t * h, Math.cos(a) * k); });
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 6, r * 0.035, 4);
    g.deleteAttribute("uv");
    return mesh(g, d.metal);
  });
  const ring = mesh(shapes.torus(r * 0.17, r * 0.035, 5, 14), d.metal, 0, -r * 0.17, 0);
  ring.geometry.deleteAttribute("uv");
  return group(
    paper, roof, ...ribs, ring,
    at(collar(r * 0.17, r * 0.16, d.metal, 8), 0, top + r * 0.68, 0),
    at(collar(r * 0.8, r * 0.14, d.metal, 12), 0, top - h - r * 0.06, 0),
    at(collar(r * 0.78, r * 0.1, d.metal, 12), 0, top - r * 0.05, 0),
    bead([0, top - h - r * 0.2, 0], r * 0.13, d.metal),
    at(turned(mesh(growthCut(r * 0.15, r * 0.62, 5), jewel), Math.PI), 0, top - h - r * 0.28, 0),
  );
}

// ------------------------------------------------------------- 1 少年

/* 領頭螢火 (made again, Chi, 2026-12-25: 不應該有相似的進化): the leader has pushed the cork out and come up through
   the neck of the jar to its waist, the cork on its head; its tail, still inside, lights the moss and the others. */
function buildYoung(): FormPiece {
  const d = dressOf({ lit: 0.9, clear: 0.36 }), main = d.coat(INK), Y = -0.63, R = 0.17, NECK = Y + 0.15;
  const profile = [[0.0001, -0.146], [0.66, -0.15], [0.92, -0.14], [1, -0.11], [1.03, -0.03], [0.99, 0.05], [0.9, 0.095], [0.76, 0.12], [0.72, 0.15]].map(([x, y]) => new THREE.Vector2(x * R, y));
  const glass = mesh(new THREE.LatheGeometry(profile, 28), phys(0xeaf7ff, { roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 }), 0, Y, 0);
  glass.renderOrder = 3;
  const lip = turned(mesh(shapes.torus(R * 0.74, 0.0115, 7, 28), phys(0xf2fbff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.8 }), 0, NECK, 0), Math.PI / 2);
  const cord = std(0xd9c39a, 0, 0.9), twine = [0, 1, 2].map(i => turned(mesh(shapes.torus(R * (0.79 + i * 0.022), 0.0075, 5, 24), cord, 0, NECK - 0.02 - i * 0.013, 0), Math.PI / 2));
  // Its handle: brass wire from either side of the neck to where it hangs.
  const handle = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(([[-R * 0.84, NECK - 0.03, 0], [-0.205, NECK + 0.08, -0.02], [-0.2, -0.25, -0.03], [-0.1, -0.085, -0.015], [0, -0.032, 0], [0.1, -0.085, -0.015], [0.2, -0.25, -0.03], [0.205, NECK + 0.08, -0.02], [R * 0.84, NECK - 0.03, 0]] as const).map(p => new THREE.Vector3(...p))), 44, 0.0065, 6);
  handle.deleteAttribute("uv");
  const moss = mesh(shapes.sphere(R * 0.94, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x3f7a34, 0, 0.95), 0, Y - 0.142, 0);
  moss.scale.y = 0.3;
  // The others, small lights in the moss: they are not ready to go yet.
  const others = Array.from({ length: 8 }, (_, i) => { const a = i * 2.4, r = 0.055 + (i % 3) * 0.032; return group(bead([Math.sin(a) * r, Y - 0.075 + (i % 4) * 0.03, Math.cos(a) * r], 0.0125, d.lamp, 9), bead([Math.sin(a) * r, Y - 0.062 + (i % 4) * 0.03, Math.cos(a) * r], 0.0085, d.shell, 7)); });

  const at0: V3 = [0, NECK + 0.02, 0.01];
  const face = fireflyHead(1, d, { scale: 0.235, at: [0, 0.135, 0.03], calm: calmFor(1), feelers: [[0, 0, 0], [0.12, 0.12, 0.1], [0.3, 0.2, 0.08], [0.42, 0.12, 0.02]] });
  const UP = [0, 0.02, 0.02] as const, DOWN = [0.02, -0.05, 0.05] as const;
  face.look.group.position.set(...UP);
  const chest = group(ball(main, [0, 0.0, 0], [0.07, 0.075, 0.06]), tube(main, [[0, 0.07, 0.008], [0, 0.0, 0]], [0.04, 0.055], 6, 9), ball(main, [0, -0.055, -0.004], [0.052, 0.045, 0.047]));
  const tail = segments({ spine: [[0, -0.05, -0.006], [0, -0.1, -0.016], [0, -0.15, -0.004], [0, -0.19, 0.022]], radii: [0.05, 0.074, 0.07, 0.03], count: 6, lamps: 4, colour: RING, around: 16 }, d.plate, d.lamp);
  const limb = { shell: d.shell, joint: d.metal, claw: d.claw };
  // Both hands on the lip of the jar; the next pair just coming over it.
  const arms = SIDES.flatMap(side => [
    insectLeg([[side * 0.05, 0.02, 0.03], [side * 0.135, 0.045, 0.07], [side * 0.1, -0.015, 0.1], [side * 0.092, -0.035, 0.112]], 0.0125, limb),
    insectLeg([[side * 0.05, -0.012, 0.01], [side * 0.15, 0.02, 0.015], [side * 0.142, -0.02, 0.035], [side * 0.134, -0.045, 0.045]], 0.0105, limb),
  ]);
  const wings = SIDES.map(side => {
    const pivot = group(laid(gauzeWing({ span: 0.36, wide: 0.15, side: 1, seed: side + 3 }, d.gauze), [side * 0.9, 0.5, -0.2], [0, 0, 1]), laid(gauzeWing({ span: 0.27, wide: 0.12, side: 1, seed: side + 5 }, d.gauze), [side * 0.95, 0.02, -0.2], [0, 0, 1]));
    pivot.position.set(side * 0.02, 0.03, -0.05);
    return { pivot, side };
  });
  const cases = SIDES.map(side => raised(at(wingCase({ length: 0.21, width: 0.066, deep: 0.05, side, colour: INK, seed: side + 2, rows: 12 }, d.plate), side * 0.022, 0.05, -0.045), [side * 0.62, 0.55, -0.5], [side * -0.2, 0.4, 0.9]));
  // The cork, where it ended up.
  const cork = turned(at(group(
    mesh(new THREE.LatheGeometry([[0.0001, -0.06], [0.3, -0.06], [0.345, 0.05], [0.32, 0.075], [0.0001, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 22), std(0xc99a62, 0, 0.92)),
    ...Array.from({ length: 11 }, (_, i) => { const a = i * 2.1, r = 0.31 + (i % 3) * 0.008; return mesh(shapes.sphere(0.02 + (i % 3) * 0.007, 6, 5), std(0x8a5a30, 0, 0.95), Math.sin(a) * r, -0.035 + (i % 5) * 0.018, Math.cos(a) * r); }),
  ), 0.1, 0.44, -0.02), -0.08, 0, -0.26);
  face.look.head.add(cork);
  const fly = group(...wings.map(w => w.pivot), ...cases, chest, tail.whole, ...arms, face.face);
  fly.position.set(...at0);
  const front = group(jumpRing(0.032, 0.01, d.metal), mesh(handle, d.metal), moss, ...others, fly, glass, lip, ...twine);
  finerSkin(front);
  asLimb("hand", arms[2], { up: [-0.7, 0, 0.75], root: "back" });
  asLimb("far", arms[0], { up: [-0.7, 0, -0.75], root: "back" });
  formLife(front, {
    seed: 141, head: face, up: UP, down: DOWN, tilt: 0.14, body: chest, snore: [0.3, -0.1, 0.2],
    wings: wings.map(w => ({ ...w, amp: 0.16, speed: 3.2, joy: 0.5 })),
    lights: [{ at: [0, Y, 0.06], colour: LIGHT, size: 0.62, base: 0.55 }],
    more: piece => {
      const glow = breathes(piece, d), busy = feels(piece, face.feelers);
      return f => {
        glow(f); busy(f);
        // It pulls itself up a little to see better, and settles.
        const peek = f.act(5, 7, 2.6), up = peek >= 0 ? Math.sin(peek * Math.PI) * f.awake : 0;
        piece.move(fly, 0, up * 0.02 + f.joy * Math.abs(Math.sin(f.t * 7)) * 0.03, 0);
        piece.turn(cork, Math.sin(f.t * 1.3) * 0.02, 0, Math.sin(f.t * 1.7) * 0.03 + f.joy * Math.sin(f.t * 11) * 0.09);
        others.forEach((one, i) => piece.move(one, Math.sin(f.t * 0.7 + i * 2) * 0.014, Math.sin(f.t * 0.9 + i * 1.3) * 0.016, Math.cos(f.t * 0.6 + i) * 0.012));
      };
    },
  });
  delete face.look.head.userData.closeLook;
  front.scale.setScalar(1.1);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 螢光女王: on top of her ring, its wing cases lifted off its wings, its tail alight, the others circling it. */
function buildQueen(): FormPiece {
  const d = dressOf({ lit: 0.8 }), jewel = amber(), heart = glowstone(), main = d.coat(INK);
  const limbs = { shell: d.shell, joint: d.metal, claw: d.claw };
  const chest = group(
    ball(main, [0, 0.18, 0.06], [0.135, 0.125, 0.16]),
    ball(main, [0, 0.17, -0.12], [0.13, 0.105, 0.17]),
    ball(main, [0, 0.21, 0.16], [0.112, 0.108, 0.11]),
    ball(main, [0, 0.25, 0.23], [0.092, 0.092, 0.09]),
  );
  const tail = segments({ spine: [[0, 0.17, -0.16], [0, 0.165, -0.38], [0, 0.15, -0.6], [0, 0.23, -0.82]], radii: [0.11, 0.142, 0.132, 0.06], count: 7, lamps: 3, colour: RING }, d.plate, d.lamp);
  const hinge = group(tail.whole);
  const legs = SIDES.flatMap(side => [[0.14, 0.12], [0.03, 0.02], [-0.08, -0.12]].map(([z, reach]) => insectLeg([[side * 0.045, 0.12, z], [side * 0.22, 0.16, z + reach * 0.6], [side * 0.15, 0.02, z + reach], [side * 0.115, -0.055, z + reach * 1.15]], 0.026, limbs)));
  const face = fireflyHead(2, d, { scale: 0.34, at: [0, 0.31, 0.3], calm: calmFor(2), feelers: [[0, 0, 0], [0.08, 0.3, 0.1], [0.24, 0.6, 0.06], [0.46, 0.78, -0.08]] });
  // Turned to the reader; the rest of it lies along the ring.
  face.face.rotation.y = -0.62;
  const UP = [0, 0.04, 0.02] as const, DOWN = [0, -0.05, 0.05] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(turned(at(setGem(0.05, heart, d.metal, { sides: 8, claws: 5 }), ...face.hood(0.9, 0)), -0.5));
  // The cases of its wings, lifted and parted, and four wings of gauze out from under them.
  const cases = SIDES.map(side => {
    const pivot = group(raised(wingCase({ length: 0.6, width: 0.16, deep: 0.13, side, colour: INK, seed: side + 2 }, d.plate), [side * 0.3, 0.42, -0.86], [side * 0.22, 0.86, 0.42]));
    pivot.position.set(side * 0.025, 0.28, 0.0);
    return pivot;
  });
  const wings = SIDES.map(side => {
    const pivot = group(
      laid(gauzeWing({ span: 0.78, wide: 0.3, side: 1, seed: side + 3 }, d.gauze), [side * 0.42, 0.62, -0.66], [1, 0, 0]),
      laid(gauzeWing({ span: 0.6, wide: 0.25, side: 1, seed: side + 6 }, d.gauze), [side * 0.5, 0.3, -0.82], [1, 0.1, 0]),
    );
    pivot.position.set(side * 0.04, 0.27, -0.05);
    return pivot;
  });
  // A string of gold round its neck, amber at its breast.
  const string = beads([[-0.13, 0.25, 0.15], [-0.1, 0.16, 0.235], [0, 0.125, 0.265], [0.1, 0.16, 0.235], [0.13, 0.25, 0.15]], 0.014, 13, d.metal);
  const drop = turned(at(setGem(0.032, jewel, d.metal, { sides: 8 }), 0, 0.1, 0.272), 0.25);
  const body = group(chest, ...legs, string, drop);
  const beetle = group(body, hinge, ...cases, ...wings, face.face);
  beetle.rotation.y = Math.PI / 2 - 0.2;
  const front = group(beetle);
  finerSkin(front);
  asLimb("hand", legs[3], { up: [-1.1, 0, 0.2], root: "inner" });
  asLimb("far", legs[0], { up: [-1.1, 0, -0.2], root: "inner" });
  formLife(front, {
    seed: 141, head: face, up: UP, down: DOWN, tilt: 0.1, body,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.7, joy: 0.3 })),
    lights: [{ parent: hinge, at: [0, 0.2, -0.72], colour: LIGHT, size: 0.5, base: 0.7 }],
    orbit: { geometry: shapes.sphere(0.014, 8, 6), material: energy(LIGHT, 1.6), count: 6, r: 0.62, y: 0.34, z: 0.05, speed: 0.5, size: 1, tilt: 0.45, colour: LIGHT, x: -0.1 },
    more: piece => {
      const lamp = breathes(piece, d), busy = feels(piece, face.feelers);
      return f => {
        lamp(f); busy(f);
        piece.turn(hinge, Math.sin(f.t * 1.1) * 0.03 * (0.4 + f.awake) + f.joy * Math.sin(f.t * 10) * 0.05, 0, 0);
        const flick = Math.max(0, Math.sin(f.t * 0.7 + 1) - 0.93) * 7;
        cases.forEach((one, i) => piece.turn(one, f.joy * 0.12 + flick * 0.1, 0, (i ? 1 : -1) * -(f.joy * 0.14 + flick * 0.1)));
      };
    },
  });
  return ringForm(front, 100, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 燈籠騎士: beside her in plates of black lacquer, a lantern in its hand, a spear, its wing cases for a cape. */
function buildLanternKnight(): FormPiece {
  const d = dressOf({ lit: 0.85, film: 0xffd27a, clear: 0.32 }), jewel = amber(), heart = glowstone(), main = d.coat(INK);
  const limbs = { shell: d.shell, joint: d.metal, claw: d.claw };
  const torso = group(
    tube(main, [[0, 0.74, -0.04], [0, 0.86, -0.01], [0, 0.98, 0.01], [0, 1.14, 0.0], [0, 1.24, 0]], [0.12, 0.105, 0.13, 0.19, 0.12], 14, 10),
    ball(main, [0, 1.1, 0.01], [0.215, 0.15, 0.155]),
    ball(main, [0, 0.79, -0.04], [0.15, 0.1, 0.13]),
    ...SIDES.map(side => ball(main, [side * 0.2, 1.165, -0.005], [0.085, 0.085, 0.085])),
    tube(main, [[0, 1.2, 0], [0, 1.36, 0.005], [0, 1.5, 0.03]], [0.1, 0.075, 0.1], 7, 8),
  );
  // Bands of lacquer down its breast, each lapped over the next; a skirt of them round its waist.
  const bands = [[0.985, 0.15, 0.27, 0.23, 0.14], [1.07, 0.16, 0.35, 0.3, 0.168], [1.175, 0.18, 0.37, 0.39, 0.172]].map(([y, length, top, foot, z], i) => turned(at(scute({ length, top, foot, bend: 0.185, lip: 0.14, colour: INK, seed: i + 2, cols: 8 }, d.plate), 0, y, z), 0.1));
  const skirt = [-2, -1, 1, 2, 0].map(i => {
    const a = i * 0.62;
    return turned(at(scute({ length: i ? 0.2 : 0.24, top: 0.12, foot: 0.17, bend: 0.14, lip: 0.2, colour: INK, seed: i + 9, point: i ? 0.1 : 0.4 }, d.plate), Math.sin(a) * 0.128, 0.845, Math.cos(a) * 0.12 - 0.015), -0.34, a, 0);
  });
  const belt = beads(Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 3.4; return [Math.sin(a) * 0.142, 0.85, Math.cos(a) * 0.135 - 0.012] as V3; }), 0.017, 13, d.metal);
  const body = group(torso, ...bands, ...skirt, belt,
    turned(at(setGem(0.046, heart, d.metal, { sides: 10, claws: 6 }), 0, 1.115, 0.21), 0.06),
    ...SIDES.map(side => turned(at(setGem(0.02, jewel, d.metal, { sides: 8 }), side * 0.095, 1.135, 0.19), 0, side * 0.5)),
    beads([[-0.12, 1.25, 0.06], [-0.07, 1.2, 0.135], [0, 1.185, 0.155], [0.07, 1.2, 0.135], [0.12, 1.25, 0.06]], 0.014, 11, d.metal));
  // Its tail hangs behind it, its lamp between its knees.
  const tail = segments({ spine: [[0, 0, 0], [0, -0.13, -0.15], [0, -0.36, -0.19], [0, -0.6, -0.06]], radii: [0.1, 0.15, 0.145, 0.055], count: 7, lamps: 3, colour: RING }, d.plate, d.lamp);
  const hinge = at(group(tail.whole), 0, 0.84, -0.09);
  const legs = group(...SIDES.flatMap(side => [
    insectLeg([[side * 0.1, 0.8, -0.01], [side * 0.2, 0.49, 0.12], [side * 0.165, 0.13, -0.02], [side * 0.19, 0.025, 0.14]], 0.068, limbs),
    turned(at(scute({ length: 0.2, top: 0.075, foot: 0.11, bend: 0.06, lip: 0.12, colour: INK, seed: side + 14, point: 0.3 }, d.plate), side * 0.192, 0.46, 0.165), 0.36, side * 0.1, 0),
    turned(at(setGem(0.024, jewel, d.metal, { sides: 8 }), side * 0.2, 0.5, 0.188), -0.1),
  ]));
  // Its middle pair, small, folded at its waist.
  const folded = SIDES.map(side => insectLeg([[side * 0.13, 1.0, 0.08], [side * 0.25, 0.9, 0.12], [side * 0.16, 0.86, 0.2], [side * 0.1, 0.89, 0.215]], 0.027, limbs));
  const arms = SIDES.map(side => {
    const pauldron = turned(at(group(
      scute({ length: 0.225, top: 0.16, foot: 0.25, bend: 0.1, lip: 0.2, colour: INK, seed: side + 20 }, d.plate),
      at(scute({ length: 0.17, top: 0.13, foot: 0.2, bend: 0.09, lip: 0.16, colour: INK, seed: side + 23 }, d.plate), 0, 0.034, 0.026),
      at(setGem(0.022, jewel, d.metal, { sides: 8 }), 0, 0.008, 0.052),
    ), side * 0.04, 0.05, 0.055), 0.06, side * 0.9, 0);
    const arm = group(
      insectLeg([[side * 0.0, 0.0, 0], [side * 0.05, -0.2, -0.02], [side * 0.01, -0.37, 0.1], [side * 0.0, -0.44, 0.145]], 0.052, limbs),
      turned(at(scute({ length: 0.15, top: 0.07, foot: 0.085, bend: 0.05, lip: 0.06, colour: INK, seed: side + 26 }, d.plate), side * 0.034, -0.235, 0.048), -0.62, side * 0.1, 0),
      pauldron,
    );
    arm.position.set(side * 0.255, 1.165, 0);
    arm.rotation.z = side * 0.24;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  // A spear: a lacquered shaft ringed with gold, a leaf of amber for a blade, light down the hollow of it.
  const leaf = [[0, 0.016], [0.1, 0.03], [0.3, 0.052], [0.5, 0.044], [0.75, 0.024], [0.92, 0.009]] as const;
  const shaft = shapes.cylinder(0.0125, 0.0145, 1.55, 8);
  shaft.deleteAttribute("uv");
  const spear = group(
    mesh(shaft, d.shell, 0, 0.12, 0),
    ...[-0.63, -0.17, 0.17, 0.66, 0.84].map((y, i) => at(collar(i === 0 ? 0.021 : 0.0185, 0.03, d.metal, 8), 0, y, 0)),
    at(mesh(bladeCut(0.4, leaf, 0.017), jewel), 0, 0.89, 0),
    ...[1, -1].map(z => at(mesh(bladeCut(0.3, [[0, 0.004], [0.5, 0.0045], [0.9, 0.0016]], 0.003), energy(LIGHT, 1.7)), 0, 0.92, z * 0.0085)),
    ...SIDES.flatMap(side => [0, Math.PI].map(y => turned(at(mesh(inlay([[side * 0.012, 0.0], [side * 0.07, 0.012], [side * 0.085, 0.085], [side * 0.05, 0.14]], 0.012, 0.014, { steps: 8 }), d.metal), 0, 0.885, 0), 0, y))),
    at(setGem(0.02, heart, d.metal, { sides: 8 }), 0, 0.885, 0.014),
    at(turned(mesh(growthCut(0.016, 0.09, 2), jewel), Math.PI), 0, -0.65, 0),
  );
  spear.position.set(-0.0, -0.435, 0.15);
  spear.rotation.set(0.04, 0, 0.3);
  swordArm.add(spear);
  // Its lantern, hung from a hooked rod in its other hand.
  const lamp = lantern(0.112, d, jewel);
  lamp.position.set(0, -0.032, 0.085);
  const rod = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.012, -0.1], [0, 0.0, -0.02], [0, 0.028, 0.05], [0, 0.012, 0.088], [0, -0.028, 0.086]].map(p => new THREE.Vector3(...(p as [number, number, number])))), 12, 0.0095, 6);
  rod.deleteAttribute("uv");
  const carried = group(mesh(rod, d.metal), lamp);
  carried.position.set(0.0, -0.435, 0.15);
  carried.rotation.z = -0.24;
  shieldArm.add(carried);

  const face = fireflyHead(3, d, { scale: 0.56, at: [0, 1.54, 0.03], calm: calmFor(3), feelers: [[0, 0, 0], [0.05, 0.34, 0.1], [0.18, 0.7, 0.05], [0.42, 0.98, -0.1]], combs: 9, comb: 0.09 });
  face.face.rotation.y = 0.24;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // A crest on its hood: two horns of gold from a stone of its own light.
  face.look.head.add(turned(at(group(
    setGem(0.052, heart, d.metal, { sides: 10, claws: 6 }),
    ...SIDES.flatMap(side => [0, 1].map(i => mesh(inlay([[side * 0.045, 0.01 - i * 0.03], [side * (0.16 - i * 0.03), 0.02 - i * 0.05], [side * (0.22 - i * 0.05), 0.13 - i * 0.08]], 0.015, 0.018, { steps: 8 }), d.metal))),
  ), ...face.hood(0.93, 0)), -0.42));

  // Its wing cases hang from its shoulders, parted: a cape. Its wings stand out over them.
  const cape = SIDES.map(side => {
    const pivot = group(raised(wingCase({ length: 0.82, width: 0.215, deep: 0.15, side, colour: INK, seed: side + 2 }, d.plate), [side * 0.5, -0.82, -0.14], [side * 0.2, 0.0, -1]));
    pivot.position.set(side * 0.07, 1.2, -0.11);
    return pivot;
  });
  const wings = SIDES.map(side => {
    const pivot = group(
      laid(gauzeWing({ span: 0.98, wide: 0.36, side: 1, seed: side + 3 }, d.gauze), [side * 0.86, 0.46, -0.2], [0, 0, side]),
      laid(gauzeWing({ span: 0.76, wide: 0.3, side: 1, seed: side + 6 }, d.gauze), [side * 0.98, -0.02, -0.22], [0, 0, side]),
    );
    pivot.position.set(side * 0.05, 1.16, -0.15);
    return pivot;
  });
  const front = group(legs, body, hinge, ...folded, ...arms, face.face, ...cape, ...wings);
  finerSkin(front);
  formLife(front, {
    seed: 143, head: face, up: UP, down: DOWN, body, swordArm, shieldArm, weapon: spear,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.7, joy: 0.3 })),
    lights: [{ parent: carried, at: [0, -0.26, 0.1], colour: 0xf0f27a, size: 0.42, base: 0.75 }, { parent: hinge, at: [0, -0.46, -0.1], colour: LIGHT, size: 0.42, base: 0.6 }],
    more: piece => {
      const breath = breathes(piece, d), busy = feels(piece, face.feelers);
      return f => {
        breath(f); busy(f);
        // The lantern swings as it moves.
        piece.turn(lamp, Math.sin(f.t * 1.7) * 0.06 + f.joy * Math.sin(f.t * 8) * 0.2, 0, Math.sin(f.t * 1.3 + 1) * 0.05);
        piece.turn(hinge, Math.sin(f.t * 1.1) * 0.04 * (0.4 + f.awake), 0, 0);
        cape.forEach((one, i) => piece.turn(one, 0, 0, (i ? 1 : -1) * (f.joy * 0.2 + Math.sin(f.t * 0.8) * 0.015)));
      };
    },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 星座守護: behind her, the constellations in its four wings, its tail a great lamp with the stars in it. */
function buildConstellation(): FormPiece {
  const d = dressOf({ lit: 1, motes: 0.3, film: 0x101f5c, clear: 0.86 }), jewel = amber(), heart = glowstone(), main = d.coat(INK);
  const limbs = { shell: d.shell, joint: d.metal, claw: d.claw };
  const torso = group(
    ball(main, [0, 0.14, 0.04], [0.31, 0.31, 0.29]),
    ...SIDES.map(side => ball(main, [side * 0.24, 0.36, 0.02], [0.13, 0.15, 0.14])),
    tube(main, [[0, 0.3, 0.05], [0, 0.5, 0.07], [-0.01, 0.68, 0.1], [-0.04, 0.9, 0.17]], [0.28, 0.215, 0.138, 0.15], 12, 12),
    tube(main, [[0, 0.1, 0], [0, -0.12, -0.05], [0, -0.24, -0.08]], [0.24, 0.17, 0.2], 7, 10),
  );
  // Great bands down its breast, petals of lacquer and amber for a collar.
  const bands = [[0.02, 0.3, 0.4, 0.32, 0.27], [0.18, 0.28, 0.5, 0.45, 0.31]].map(([y, length, top, foot, z], i) => turned(at(scute({ length, top, foot, bend: 0.25, lip: 0.12, colour: INK, seed: i + 2, cols: 10, rows: 6 }, d.plate), 0, y, z), 0.12));
  const petals = [-4, -3, -2, -1, 1, 2, 3, 4, 0].map(i => {
    const a = i * 0.36, k = 1.45 - Math.abs(i) * 0.11;
    return turned(at(scute({ length: 0.26 * k, top: 0.085 * k, foot: 0.2 * k, bend: 0.13, lip: 0.24, colour: (t, _v, out) => { out.set(INK).lerp(AMBER_DEEP, Math.max(0, t - 0.35) * 1.1); }, seed: i + 8, point: 0.5 }, d.plate), Math.sin(a) * 0.27, 0.49 - Math.cos(a) * 0.05, 0.06 + Math.cos(a) * 0.24), -0.3, a, 0);
  });
  const core = turned(at(setGem(0.088, heart, d.metal, { sides: 12, claws: 8 }), 0, 0.17, 0.375), 0.08);
  const rays = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.15 : 0.2, on = (far: number) => [Math.sin(a) * far, Math.cos(a) * far] as const;
    return turned(at(mesh(inlay([on(0.105), on((0.105 + r) / 2), on(r)], 0.011, 0.012, { steps: 3 }), d.metal), 0, 0.17, 0.372), 0.08);
  });
  const shoulders = SIDES.map(side => turned(at(group(
    scute({ length: 0.36, top: 0.24, foot: 0.36, bend: 0.17, lip: 0.2, colour: INK, seed: side + 20, cols: 8 }, d.plate),
    at(scute({ length: 0.26, top: 0.19, foot: 0.28, bend: 0.15, lip: 0.18, colour: INK, seed: side + 23, cols: 8 }, d.plate), 0, 0.05, 0.04),
    at(setGem(0.036, jewel, d.metal, { sides: 8 }), 0, 0.02, 0.085),
  ), side * 0.31, 0.43, 0.1), -0.02, side * 0.95, 0));
  const string = beads([[-0.2, 0.56, 0.16], [-0.12, 0.49, 0.28], [0, 0.47, 0.32], [0.12, 0.49, 0.28], [0.2, 0.56, 0.16]], 0.024, 13, d.metal);
  const legs = SIDES.flatMap(side => [
    // Its fore pair raised before it, its middle and hind ones down.
    insectLeg([[side * 0.2, 0.27, 0.2], [side * 0.47, 0.11, 0.36], [side * 0.33, -0.13, 0.5], [side * 0.22, -0.2, 0.58]], 0.056, limbs),
    insectLeg([[side * 0.22, 0.06, 0.08], [side * 0.62, 0.1, 0.16], [side * 0.64, -0.4, 0.24], [side * 0.72, -0.62, 0.36]], 0.06, limbs),
    insectLeg([[side * 0.18, -0.1, 0.0], [side * 0.52, -0.22, 0.02], [side * 0.5, -0.78, 0.1], [side * 0.58, -1.02, 0.24]], 0.064, limbs),
  ]);
  const body = group(torso, ...bands, ...petals, core, ...rays, ...shoulders, string, ...legs);
  const tail = segments({ spine: [[0, 0, 0], [0, -0.28, -0.07], [0, -0.64, 0.02], [0, -0.92, 0.3]], radii: [0.2, 0.31, 0.3, 0.1], count: 7, lamps: 4, colour: RING, around: 22 }, d.plate, d.lamp);
  const hinge = at(group(tail.whole), 0, -0.16, -0.06);

  const face = fireflyHead(4, d, { scale: 0.86, at: [-0.05, 1.0, 0.24], calm: calmFor(4), feelers: [[0, 0, 0], [0.07, 0.3, 0.12], [0.26, 0.62, 0.08], [0.56, 0.78, -0.08]], combs: 16, comb: 0.17 });
  face.face.rotation.y = 0.16;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(turned(at(group(
    setGem(0.056, heart, d.metal, { sides: 12, claws: 6 }),
    ...[-2, -1, 0, 1, 2].map(i => turned(mesh(inlay([[0, 0.07], [0, 0.12], [0, 0.22 - Math.abs(i) * 0.04]], 0.013, 0.016, { steps: 4 }), d.metal), 0, 0, -i * 0.5)),
    ...SIDES.map(side => at(setGem(0.026, jewel, d.metal, { sides: 8 }), side * 0.13, -0.02, -0.03)),
  ), ...face.hood(0.92, 0)), -0.42));

  // Its wing cases raised either side of its head, what is drawn on them to the reader; four wings under them.
  const cases = SIDES.map(side => {
    const pivot = group(raised(wingCase({ length: 1.3, width: 0.36, deep: 0.2, side, colour: INK, seed: side + 2, rows: 18 }, d.plate), [side * 0.66, 0.78, -0.12], [side * 0.1, 0.1, 1]));
    pivot.position.set(side * 0.2, 0.42, -0.16);
    return pivot;
  });
  const wings = SIDES.map(side => {
    const pivot = group(
      laid(gauzeWing({ span: 2.05, wide: 0.86, side: 1, seed: side + 3, sweep: 0.16 }, d.gauze), [side * 0.97, 0.2, -0.1], [0, 0, side]),
      laid(gauzeWing({ span: 1.66, wide: 0.74, side: 1, seed: side + 6, sweep: 0.06 }, d.gauze), [side * 0.9, -0.36, -0.1], [0, 0, side]),
    );
    pivot.position.set(side * 0.1, 0.3, -0.24);
    return pivot;
  });
  const front = group(body, hinge, face.face, ...cases, ...wings);
  finerSkin(front);
  asLimb("hand", legs[3], { up: [-0.7, 0, 0.75], root: "back" });
  asLimb("far", legs[0], { up: [-0.7, 0, -0.75], root: "back" });
  formLife(front, {
    seed: 147, head: face, up: UP, down: DOWN, body,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.08, speed: 0.45, joy: 0.28 })),
    lights: [{ parent: hinge, at: [0, -0.62, 0.4], colour: LIGHT, size: 0.95, base: 0.8 }, { at: [0, 0.17, 0.5], colour: 0xf4ffb0, size: 0.5, base: 0.6 }],
    orbit: { geometry: shapes.sphere(0.016, 8, 6), material: energy(LIGHT, 1.7), count: 8, r: 1.3, y: 0.4, z: 0.1, speed: 0.22, size: 1, tilt: 0.55, colour: LIGHT },
    more: piece => {
      const breath = breathes(piece, d), busy = feels(piece, face.feelers, 0.7);
      return f => {
        breath(f); busy(f);
        piece.turn(hinge, Math.sin(f.t * 0.9) * 0.035 * (0.4 + f.awake), 0, Math.sin(f.t * 0.6) * 0.03);
        cases.forEach((one, i) => piece.turn(one, 0, 0, (i ? -1 : 1) * (f.joy * 0.16 + Math.sin(f.t * 0.7) * 0.02)));
      };
    },
  });
  return behindForm(front);
}

export const FIREFLY_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildQueen, 3: buildLanternKnight, 4: buildConstellation };
