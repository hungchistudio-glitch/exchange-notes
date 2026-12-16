import * as THREE from "three";

import { TUBE_RADIUS } from "../anatomy";
import { buildHermitCrab } from "../companions";
import { group, mesh } from "../outfitKit";
import { finerSkin } from "../skin";
import { AQUA, claw, clawArm, crabHead, crabLives, dressOf, geodeBoss, helmet, NIGHT, PALE, plate, SHELL, shellCity, SLATE, tower, walkingLeg, type Dress } from "../souls/crabShape";
import { ball, tube, type V3 } from "../souls/foxShape";
import { stood, surfaceOf } from "../souls/seaShape";
import { turnedStone } from "../souls/stoneShape";
import type { FormPiece } from "./crystal";
import { calmFor } from "./eyes";
import { collar, growthCut, inlay, mirrored, type V2 } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The hermit crab's forms (Chi, 2026-12-12): 鉗盾騎士 → 城塞守護.
   It loves its home and it keeps it: the house it carries grows into a
   city, and the city into a mountain with lamps in its windows.

     0 寶寶   in its turban shell on her head (companions.ts)
     1 少年   尖塔寄居蟹: a spire of crystal on the shell's tip
     2 成年   水晶城寄居蟹: on her ring, each turn of its shell a terrace with
              a wall round it, three towers of obsidian, a lamp in each window
     3 完全體 鉗盾騎士: beside her on four legs, the city on its back, a tower
              on each shoulder, its great claw its shield, a lance in the other
     4 究極體 城塞守護: behind her, the shell grown as big as a hill, a city
              winding up it to its spire, a hollow of crystal alight in its breast

   Made finer (Chi, 2026-12-15: 石 黑曜岩與晶洞 · 城塔肩甲、長槍):
   souls/crabShape.ts is its shape and what it is of, souls/stoneShape.ts the
   stone.
   ========================================================= */

const SIDES = [-1, 1] as const;

// ------------------------------------------------------------- 1 少年

/* 尖塔寄居蟹: a crystal spire on its shell's tip, more of it along its seam, its eye stalks longer. */
function buildYoung(): FormPiece {
  const front = group(buildHermitCrab(1));
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 水晶城寄居蟹: on her ring, its legs let down over it, the city on its back. */
function buildCityCrab(): FormPiece {
  const d = dressOf({ lit: 0.68, scale: 0.02, mended: 0.3 }), SCALE = 1.6;
  const { city } = shellCity(d, {
    towers: [[0, -56, 0.04, 0.19], [0, 4, 0.032, 0.115], [1, 66, 0.036, 0.17], [1, -80, 0.029, 0.13]],
    walls: [[0, -120, 70, 13], [1, -100, 80, 9]],
    windows: [[0, -78, 0.04, 0.034], [0, -26, 0.04, 0.034], [0, -14, 0.3, 0.026], [1, 20, 0.0, 0.026], [1, -30, 0.0, 0.026], [1, -58, 0.0, 0.024], [2, 20, 0.0, 0.018], [2, -30, 0.0, 0.018]],
    spire: [0.032, 0.32], road: true,
  });
  const home = at(city, -0.07, 0.215, -0.15);
  home.scale.setScalar(1.28);
  home.rotation.set(-0.06, 0, 0.05);
  const face = crabHead(2, d, { scale: 0.4, at: [0, 0.2, 0.17], calm: calmFor(2), long: 1.05, feelers: 0.8 });
  const UP = [0, 0.02, 0.02] as const, DOWN = [0, -0.04, 0.04] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(stood(at(geodeBoss(d, 0.115, { n: 9, seed: 2 }), ...face.on([0, 0.14, 0], [0, 0.7, 0.8], 0.9, 0.01)), [0, 1, -0.8], [0, 0.7, 0.8]));
  // Its own back, and the soft of it going into its house.
  const trunk = [ball(d.skin(0xdc4a24), [0, 0.19, 0.0], [0.17, 0.12, 0.15]), tube(d.skin(PALE, true), [[0.01, 0.2, -0.04], [0.06, 0.215, -0.12], [0.11, 0.225, -0.22]], [0.1, 0.12, 0.1], 8, 10)];
  const tubeY = -(TUBE_RADIUS * 0.88) / SCALE, tubeR = TUBE_RADIUS / SCALE, over = (a: number, lift: number): readonly [number, number] => [tubeY + Math.cos(a) * (tubeR + lift), Math.sin(a) * (tubeR + lift)];
  // Two legs to each side, let down over the front of the ring and the back of it, their points to it.
  const legs = SIDES.flatMap(side => [0, 1].map(i => {
    const hip: V3 = [side * 0.15, 0.16, i ? 0.0 : 0.12], way = i ? -0.35 : 1, [ky, kz] = over(0.4 * way, 0.17), [ay, az] = over(0.9 * way, 0.07), [ty, tz] = over(1.35 * way, 0.008);
    const on = (x: number, y: number, z: number): V3 => [side * x - hip[0], y - hip[1], z - hip[2]];
    const leg = walkingLeg([[0, 0, 0], on(i ? 0.36 : 0.31, ky, kz), on(i ? 0.47 : 0.4, ay, az), on(i ? 0.5 : 0.41, ty, tz)], 0.037, d, { spines: true });
    leg.position.set(...hip);
    return leg;
  }));
  const arms = SIDES.map(side => {
    const big = side > 0, size = big ? 0.104 : 0.062, wrist: V3 = big ? [0.19, -0.02, 0.13] : [-0.15, -0.045, 0.15];
    const hand = claw(d, size, side, { fat: big ? 1.08 : 0.94 });
    hand.claw.position.set(...wrist);
    hand.claw.rotation.set(0.1, big ? -0.14 : 0.2, side * (big ? -0.14 : 0.14));
    if (big) hand.claw.add(turned(at(geodeBoss(d, 0.046, { n: 6, seed: 5 }), side * 0.006, size * 1.0, size * 0.52), -0.06));
    const arm = group(clawArm([[0, 0, 0], [wrist[0] * 0.66, -0.02, 0.05], wrist], [0.05, 0.046, size * 0.36], d), hand.claw);
    arm.position.set(side * 0.13, 0.15, 0.2);
    return { arm, hand, side };
  });
  const body = group(...trunk);
  const front = group(home, body, face.face, ...legs, ...arms.map(one => one.arm));
  finerSkin(front);
  formLife(front, {
    seed: 91, head: face, up: UP, down: DOWN, tilt: 0.1, body,
    lights: [{ parent: home, at: [-0.08, 0.12, 0.34], colour: 0xffd890, size: 0.34, base: 0.36 }, { parent: home, at: [0, 0.8, 0.04], colour: AQUA, size: 0.26, base: 0.4 }],
    more: piece => { const lives = crabLives(piece, face, { arms, legs }, 91); return f => lives(f); },
  });
  return ringForm(front, 104, SCALE);
}

// ------------------------------------------------------------- 3 完全體

/** A lance up +Y, held at the origin: a shaft, a bell of obsidian over the hand, a long cone with gold wound about it, its last third crystal. */
function lanceOf(d: Dress) {
  const night = (y: number, c: THREE.Color) => { c.set(NIGHT).lerp(dusk, Math.min(1, Math.max(0, y))); };
  const thread = Array.from({ length: 30 }, (_, i): V3 => { const t = i / 29, y = 0.2 + t * 0.52, a = t * Math.PI * 7, r = 0.047 - t * 0.0255; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  return group(
    turnedStone([[0, -0.44], [0.017, -0.4], [0.0155, -0.1], [0.0155, 0.1]], night, d.stone, 8),
    turnedStone([[0.0155, 0.085], [0.07, 0.1], [0.088, 0.135], [0.06, 0.165], [0.05, 0.19], [0.0215, 0.78], [0, 0.78]], night, d.stone, 8),
    mesh(growthCut(0.026, 0.34, 2, 6), d.crystal, 0, 0.76, 0),
    tubeOf(thread, 0.0042, d.gold), at(collar(0.029, 0.035, d.gold, 6), 0, 0.75, 0), at(collar(0.062, 0.024, d.gold, 8), 0, 0.172, 0), at(collar(0.023, 0.026, d.gold, 6), 0, -0.2, 0),
    at(collar(0.023, 0.022, d.gold, 6), 0, -0.4, 0), turned(at(mesh(growthCut(0.019, 0.085, 5, 5), d.crystal), 0, -0.405, 0), Math.PI),
    ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return turned(at(mesh(growthCut(0.011, 0.075, i, 5), d.crystal), Math.cos(a) * 0.08, 0.13, Math.sin(a) * 0.08), Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }),
  );
}
const dusk = new THREE.Color(SLATE);
const tubeOf = (points: readonly V3[], r: number, material: THREE.Material) => { const one = tube(material, points, [r, r, r], points.length, 3); one.geometry.deleteAttribute("uv"); return one; };

/* 鉗盾騎士: beside her on its four legs, upright from the waist, the city on its back. */
function buildClawKnight(): FormPiece {
  const d = dressOf({ lit: 0.74, scale: 0.026, mended: 0.38, sheen: 0.7 }), main = d.skin(SHELL), pale = d.skin(PALE), back = d.skin(0xdc4a24);
  const trunk = [
    ball(main, [0, 0.6, -0.01], [0.205, 0.145, 0.2]), ball(pale, [0, 0.55, 0.04], [0.15, 0.1, 0.15]), ball(back, [0, 0.66, -0.07], [0.17, 0.12, 0.16]),
    tube(main, [[0, 0.6, 0], [0, 0.78, 0], [0, 0.96, -0.005], [0, 1.12, 0]], [0.16, 0.142, 0.175, 0.15], 10, 12),
    ball(main, [0, 1.07, -0.01], [0.235, 0.12, 0.155]), tube(main, [[0, 1.1, 0.0], [0, 1.22, 0.01], [0, 1.34, 0.02]], [0.14, 0.13, 0.15], 6, 10),
  ];
  const legs = SIDES.flatMap(side => [0, 1].map(i => {
    const hip: V3 = [side * 0.13, 0.6, i ? -0.09 : 0.08], on = (x: number, y: number, z: number): V3 => [side * x - hip[0], y - hip[1], z - hip[2]];
    const leg = walkingLeg(i ? [[0, 0, 0], on(0.4, 0.7, -0.15), on(0.54, 0.31, -0.19), on(0.57, 0.0, -0.17)] : [[0, 0, 0], on(0.31, 0.645, 0.22), on(0.385, 0.28, 0.3), on(0.39, 0.0, 0.31)], 0.062, d, { spines: true });
    leg.position.set(...hip);
    return leg;
  }));
  // Its greaves: a plate of obsidian down each shin, where the shin is.
  legs.forEach((leg, n) => {
    const side = n < 2 ? -1 : 1, hind = n % 2, knee: V3 = hind ? [side * 0.27, 0.1, -0.06] : [side * 0.18, 0.045, 0.14], ankle: V3 = hind ? [side * 0.41, -0.29, -0.1] : [side * 0.255, -0.32, 0.22];
    const mid: V3 = [(knee[0] + ankle[0]) / 2, (knee[1] + ankle[1]) / 2, (knee[2] + ankle[2]) / 2], up: V3 = [knee[0] - ankle[0], knee[1] - ankle[1], knee[2] - ankle[2]], out: V3 = [side * 0.55, 0.1, hind ? 0.5 : 1];
    const one = plate(d, mirrored([[0, 0.14], [0.034, 0.1], [0.044, 0.02], [0.03, -0.09], [0, -0.14]]), 0.018, { bend: { x: 0.052 }, seed: n, edge: 0.0055 }), long = Math.hypot(...out);
    stood(at(one, mid[0] + (out[0] / long) * 0.054, mid[1] + 0.01, mid[2] + (out[2] / long) * 0.054), up, out);
    leg.add(one);
  });
  // The breast: one hollow stone, sawn through, its crystals over its heart; obsidian laid round it.
  const breastLine: V2[] = mirrored([[0, 0.135], [0.08, 0.16], [0.17, 0.13], [0.188, 0.04], [0.15, -0.07], [0.08, -0.15], [0, -0.185]]);
  const breast = turned(at(geodeBoss(d, 0.17, { outline: breastLine, bend: { x: 0.2, y: 0.6 }, n: 13, seed: 7, tall: 0.34, middle: [0, 0.01] }), 0, 1.0, 0.178), -0.04);
  const lames = [0, 1, 2].map(i => turned(at(plate(d, mirrored([[0, 0.034], [0.07, 0.036], [0.118 - i * 0.008, 0.024], [0.11 - i * 0.008, -0.022], [0.05, -0.034], [0, -0.045]]), 0.02, { bend: { x: 0.15 }, seed: i + 3, edge: 0.0055 }), 0, 0.815 - i * 0.062, 0.152 + i * 0.012), -0.1));
  const gorget = [-2, -1, 0, 1, 2].map(i => { const a = i * 0.62; return stood(at(plate(d, mirrored([[0, 0.052], [0.05, 0.044], [0.062, 0.0], [0.035, -0.045], [0, -0.07]]), 0.019, { bend: { x: 0.14 }, seed: i + 9, edge: 0.0055 }), Math.sin(a) * 0.172, 1.165, Math.cos(a) * 0.152), [-Math.sin(a) * 0.5, 1, -Math.cos(a) * 0.5], [Math.sin(a), 0.5, Math.cos(a)]); });
  const skirt = [-2, -1, 0, 1, 2].map(i => {
    const a = i * 0.62, long = 1 - Math.abs(i) * 0.06, one = group(plate(d, mirrored([[0, 0.01], [0.062, 0.0], [0.078, -0.08], [0.058, -0.16], [0, -0.225]]), 0.022, { bend: { x: 0.16 }, seed: i + 20, edge: 0.0065, middle: [0, -0.09] }), at(mesh(growthCut(0.0155, 0.06, i + 4, 5), d.crystal), 0, -0.035, 0.016));
    one.children[1].rotation.set(Math.PI, 0, 0);
    one.scale.setScalar(long);
    return stood(at(one, Math.sin(a) * 0.205, 0.665, Math.cos(a) * 0.19), [-Math.sin(a) * 0.42, 1, -Math.cos(a) * 0.42], [Math.sin(a), 0.3, Math.cos(a)]);
  });
  const body = group(...trunk, breast, ...lames, ...gorget, ...skirt);
  const arms = SIDES.map(side => {
    const shield = side > 0, size = shield ? 0.168 : 0.082, wrist: V3 = shield ? [0.11, -0.33, 0.16] : [-0.045, -0.4, 0.05];
    const hand = claw(d, size, side, { fat: shield ? 1.12 : 1 });
    hand.claw.position.set(...wrist);
    if (shield) {
      hand.claw.rotation.set(-0.04, 0.22, -0.2);
      // Its great claw is its shield: a plate of obsidian over the hand of it, a hollow stone for a boss.
      hand.claw.add(at(group(
        plate(d, mirrored([[0, 0.175], [0.06, 0.155], [0.112, 0.08], [0.118, -0.02], [0.075, -0.115], [0, -0.165]]), 0.026, { bend: { x: 0.19, y: 0.34 }, seed: 31, edge: 0.008 }),
        at(geodeBoss(d, 0.068, { n: 8, seed: 12 }), 0, 0.01, 0.02),
        ...SIDES.map(s => at(mesh(inlay([[s * 0.03, 0.13], [s * 0.084, 0.06], [s * 0.088, -0.03], [s * 0.035, -0.115]], 0.0055, 0.006, { steps: 8, lift: 0.022, bend: { x: 0.19, y: 0.34 } }), d.gold), 0, 0, 0)),
      ), side * 0.01, size * 0.95, size * 0.6));
    } else hand.claw.rotation.set(Math.PI / 2, 0, 0);
    // A tower on each shoulder, standing on plates lapped down its arm.
    const pauldron = group(
      at(tower(d, 0.088, 0.135, { merlons: 8, roof: 1.5, foot: 0.5, seed: side + 6 }), 0, 0.085, 0),
      ...[0, 1, 2].map(i => turned(at(plate(d, mirrored([[0, 0.05], [0.07, 0.04], [0.1 - i * 0.008, -0.005], [0.07, -0.052], [0, -0.07]]), 0.022, { bend: { x: 0.11, y: 0.2 }, seed: i + side * 4, edge: 0.0062 }), 0, 0.03 - i * 0.062, 0.102 - i * 0.004), -0.36 + i * 0.16)),
    );
    pauldron.rotation.set(0, side * 0.75, 0);
    const holder = group(pauldron);
    holder.position.set(side * 0.035, 0.02, 0.0);
    holder.rotation.z = -side * 0.2;
    const arm = group(clawArm(shield ? [[0, 0, 0], [0.09, -0.17, -0.02], [0.135, -0.3, 0.05], wrist] : [[0, 0, 0], [-0.07, -0.18, -0.03], [-0.065, -0.33, -0.02], wrist], [0.085, 0.07, 0.06, shield ? 0.058 : 0.036], d), hand.claw, holder);
    arm.position.set(side * 0.25, 1.09, 0.0);
    if (!shield) arm.rotation.z = -0.36;
    return { arm, hand, side };
  });
  const [swordArm, shieldArm] = arms.map(one => one.arm);
  const lance = lanceOf(d);
  lance.position.set(-0.045, -0.4, 0.05 + 0.082 * 1.92);
  lance.rotation.set(0.05, 0, 0.44);
  swordArm.add(lance);
  const { city } = shellCity(d, {
    towers: [[0, -64, 0.052, 0.26], [0, 30, 0.04, 0.14], [1, 74, 0.048, 0.25], [1, -86, 0.038, 0.18]],
    walls: [[0, -130, 60, 12], [1, -100, 80, 8]],
    windows: [[0, -86, 0.04, 0.034], [0, -40, 0.04, 0.034], [1, 45, 0.0, 0.028], [1, -56, 0.0, 0.026]],
    spire: [0.036, 0.4], road: true,
  });
  const home = at(city, -0.03, 0.9, -0.42);
  home.scale.setScalar(1.36);
  home.rotation.set(-0.1, 0, 0);
  const strap = tube(d.skin(PALE, true), [[0, 0.72, -0.08], [0.02, 0.8, -0.2], [0.08, 0.88, -0.34]], [0.12, 0.14, 0.12], 8, 10);
  const face = crabHead(3, d, { scale: 0.64, at: [0, 1.4, 0.06], calm: calmFor(3), long: 1.1, feelers: 0.86, droop: true });
  const UP = [0, 0.03, 0.03] as const, DOWN = [0, -0.05, 0.1] as const;
  face.look.group.position.set(...UP);
  helmet(face, d);
  const front = group(home, strap, body, ...legs, ...arms.map(one => one.arm), face.face);
  finerSkin(front);
  formLife(front, {
    seed: 93, head: face, up: UP, down: DOWN, body, swordArm, shieldArm, weapon: lance,
    lights: [{ at: [0, 1.0, 0.32], colour: AQUA, size: 0.32, base: 0.45 }, { parent: lance, at: [0, 0.98, 0], colour: AQUA, size: 0.24, base: 0.4 }, { parent: home, at: [-0.1, 0.12, 0.3], colour: 0xffd890, size: 0.3, base: 0.3 }],
    more: piece => {
      const lives = crabLives(piece, face, { arms: [], legs }, 93), shield = arms[1].hand.finger;
      return f => { lives(f); piece.turn(shield, 0, 0, 0.04 - Math.max(0, Math.sin(f.t * 5)) * 0.22 * (f.joy + Math.max(0, Math.sin(f.c * 0.7)) * 0.4 * f.awake)); };
    },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 城塞守護: behind her, its shell a hill with a city winding up it, its claws raised to either side, its breast a cave of crystal. */
function buildFortress(): FormPiece {
  const d = dressOf({ lit: 0.95, scale: 0.05, glow: 1, mended: 0.42, sheen: 0.8 }), main = d.skin(SHELL), pale = d.skin(PALE), back = d.skin(0xd2431f);
  const flesh = [
    ball(main, [0, 0.2, 0.0], [0.5, 0.42, 0.4]), ball(back, [0, 0.36, -0.14], [0.46, 0.34, 0.34]), ball(main, [0, -0.2, 0.0], [0.5, 0.38, 0.4]), ball(pale, [0, -0.12, 0.2], [0.34, 0.4, 0.26]),
    tube(main, [[0, 0.3, 0.02], [0, 0.5, 0.12], [0, 0.68, 0.22]], [0.36, 0.3, 0.28], 8, 14),
    ...SIDES.flatMap(side => [ball(main, [side * 0.42, 0.28, 0.1], [0.2, 0.2, 0.2]), ball(main, [side * 0.36, -0.1, 0.04], [0.22, 0.2, 0.24])]),
  ];
  // Four great legs, arched like buttresses, their points set to either side of her.
  const legs = SIDES.flatMap(side => [0, 1].map(i => {
    const hip: V3 = [side * 0.4, i ? 0.02 : -0.14, i ? -0.12 : 0.12], on = (x: number, y: number, z: number): V3 => [side * x - hip[0], y - hip[1], z - hip[2]];
    const leg = walkingLeg(i ? [[0, 0, 0], on(1.16, 0.4, -0.22), on(1.56, -0.34, -0.2), on(1.62, -1.0, -0.12)] : [[0, 0, 0], on(0.92, 0.1, 0.2), on(1.14, -0.5, 0.32), on(1.12, -1.02, 0.38)], i ? 0.135 : 0.14, d, { spines: true });
    leg.position.set(...hip);
    return leg;
  }));
  const on = surfaceOf(flesh);
  // Its breast is a hollow stone broken open: agate in its rind, and in it a cave of crystal with the light on.
  const breastLine: V2[] = mirrored([[0, 0.31], [0.12, 0.33], [0.26, 0.25], [0.315, 0.06], [0.27, -0.14], [0.15, -0.3], [0, -0.36]]);
  const breast = turned(at(group(geodeBoss(d, 0.3, { outline: breastLine, bend: { x: 0.5, y: 0.9 }, n: 17, seed: 7, tall: 0.36, from: 0x0a3c6c, to: 0x6cd0f4 })), 0, 0.06, 0.46), 0.02);
  const collars = [-3, -2, -1, 1, 2, 3].map(i => { const a = i * 0.36 + Math.sign(i) * 0.1, p = on([0, 0.42 + Math.abs(i) * 0.045, 0.05], [Math.sin(a), 0.1, Math.cos(a)], 0.9, 0.012); return stood(at(plate(d, mirrored([[0, 0.14], [0.085, 0.11], [0.1, 0.0], [0.06, -0.12], [0, -0.17]]), 0.04, { bend: { x: 0.3 }, seed: i + 8, edge: 0.0115 }), ...p), [-Math.sin(a) * 0.5 - i * 0.12, 1, -Math.cos(a) * 0.4], [Math.sin(a), 0.4, Math.cos(a)]); });
  const body = group(...flesh, breast, ...collars);
  const arms = SIDES.map(side => {
    const big = side > 0, size = big ? 0.262 : 0.222, wrist: V3 = [side * 0.6, -0.06, 0.4];
    const hand = claw(d, size, side, { fat: 1.08 });
    hand.claw.position.set(...wrist);
    hand.claw.rotation.set(0.06, side * -0.16, -side * 0.06);
    const s = size / 0.168;
    const guard = at(group(
      plate(d, mirrored([[0, 0.175], [0.06, 0.155], [0.112, 0.08], [0.118, -0.02], [0.075, -0.115], [0, -0.165]]), 0.026, { bend: { x: 0.19, y: 0.34 }, seed: 31 + side, edge: 0.008 }),
      at(geodeBoss(d, 0.07, { n: 9, seed: 12 + side }), 0, 0.01, 0.02),
    ), side * 0.015, size * 0.95, size * 0.6);
    guard.scale.setScalar(s);
    hand.claw.add(guard);
    // Along the outer edge of its hand, crystal has grown.
    hand.claw.add(...[0, 1, 2, 3].map(i => { const a = 0.15 + i * 0.36; return turned(at(mesh(growthCut(size * (0.15 - i * 0.012), size * (0.66 - i * 0.07), i + 3, 5), d.crystal), side * size * (0.6 + Math.cos(a) * 0.14), size * (1.42 - i * 0.36), -size * 0.1), 0, 0, -side * (0.62 + i * 0.26)); }));
    const arm = group(clawArm([[0, 0, 0], [side * 0.34, -0.2, 0.1], [side * 0.56, -0.24, 0.28], wrist], [0.19, 0.16, 0.14, size * 0.4], d), hand.claw);
    const pauldron = turned(at(group(
      ...[0, 1, 2].map(i => turned(at(plate(d, mirrored([[0, 0.12], [0.12, 0.09], [0.19 - i * 0.012, -0.01], [0.13, -0.1], [0, -0.15]]), 0.042, { bend: { x: 0.21, y: 0.34 }, seed: i + side * 5, edge: 0.012 }), 0, 0.1 - i * 0.13, 0.12 + i * 0.045), -0.75 + i * 0.28)),
      ...[-1, 0, 1].map(i => turned(at(mesh(growthCut(0.042 - Math.abs(i) * 0.008, 0.26 - Math.abs(i) * 0.07, i + 6, 6), d.crystal), i * 0.08, 0.14, 0.02), 0, 0, -i * 0.3)),
    ), side * 0.07, 0.13, 0.0), 0, side * 0.5, -side * 0.16);
    arm.add(pauldron);
    arm.position.set(side * 0.46, 0.34, 0.1);
    return { arm, hand, side };
  });
  /* The hill: the shell it has carried since it was small, its turns terraces,
     a wall along each, its towers higher as they climb, and the road. */
  const { city, top } = shellCity(d, {
    shell: { rows: 88, around: 17, tall: 0.4, lip: 0.6 },
    towers: [[0, -82, 0.034, 0.17], [0, -50, 0.026, 0.1], [1, 98, 0.034, 0.21], [1, 70, 0.026, 0.12], [1, -96, 0.03, 0.17], [1, -66, 0.024, 0.11], [2, 84, 0.024, 0.15], [2, -84, 0.022, 0.13]],
    walls: [[0, -150, -10, 14], [1, -120, 120, 16], [2, -100, 100, 8]],
    windows: [[0, -110, 0.06, 0.026], [0, -92, 0.06, 0.026], [0, -56, 0.06, 0.026], [0, -80, 0.34, 0.022], [1, 80, 0.0, 0.024], [1, 100, 0.0, 0.024], [1, -78, 0.0, 0.024], [1, -104, 0.0, 0.024], [2, 60, 0.0, 0.018], [2, -60, 0.0, 0.018], [2, 92, 0, 0.018], [2, -92, 0, 0.018]],
    spire: [0.03, 0.27], road: true,
  });
  const hill = at(city, 0.1, -0.3, -1.0);
  hill.scale.setScalar(3.9);
  const strap = tube(d.skin(PALE, true), [[0, 0.1, -0.16], [0.08, 0.02, -0.4], [0.26, -0.2, -0.7]], [0.34, 0.36, 0.36], 8, 12);
  const face = crabHead(4, d, { scale: 0.84, at: [0, 0.72, 0.34], calm: calmFor(4), long: 0.95, feelers: 1.0, droop: true });
  const UP = [0, 0.05, 0.05] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  helmet(face, d, { crest: 1.25 });
  const front = group(hill, strap, body, ...legs, ...arms.map(one => one.arm), face.face);
  finerSkin(front);
  formLife(front, {
    seed: 97, head: face, up: UP, down: DOWN, body,
    lights: [{ at: [0, 0.06, 0.72], colour: 0x9ce8ff, size: 0.8, base: 0.6 }, { parent: hill, at: [0, top, 0], colour: 0xc8f2ff, size: 0.24, base: 0.6 }, { parent: hill, at: [-0.3, 0.1, 0.2], colour: 0xffd890, size: 0.2, base: 0.35 }, { parent: hill, at: [0.3, 0.2, 0.2], colour: 0xffd890, size: 0.2, base: 0.35 }],
    more: piece => { const lives = crabLives(piece, face, { arms, legs }, 97); return f => lives(f); },
  });
  return behindForm(front, 2.05);
}

export const HERMIT_CRAB_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCityCrab, 3: buildClawKnight, 4: buildFortress };
