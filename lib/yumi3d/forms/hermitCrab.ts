import * as THREE from "three";

import { group, mesh, std } from "../outfitKit";
import { finerSkin } from "../skin";
import { AQUA, claw, clawArm, crabHead, crabLives, dressOf, geodeBoss, helmet, NIGHT, PALE, plate, SHELL, shellCity, SLATE, tower, turban, walkingLeg, type Dress } from "../souls/crabShape";
import { ball, tube, type V3 } from "../souls/foxShape";
import { asLimb } from "../souls/limbs";
import { stood, surfaceOf } from "../souls/seaShape";
import { alongWhorl, growths, turnedStone } from "../souls/stoneShape";
import { painted } from "../souls/woodShape";
import type { FormPiece } from "./crystal";
import { calmFor } from "./eyes";
import { collar, growthCut, inlay, mirrored, type V2 } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, sized, turned } from "./kit";

/* =========================================================
   The hermit crab's forms (Chi, 2026-12-12): 鉗盾騎士 → 城塞守護.
   It loves its home and it keeps it: the house it carries grows into a
   city, and the city into a mountain with lamps in its windows.

     0 寶寶   in its turban shell on her head (companions.ts)
     1 少年   尖塔寄居蟹: moved into a tall spire of a shell that goes to
              crystal at its tip; up on its legs, its great claw over its head
     2 成年   水晶城寄居蟹: indoors. Its shell a castle on her ring, a wall
              round each turn of it, and it looking out of the gate
     3 完全體 鉗盾騎士: beside her on four legs, the city standing over its head, a
              tower on each shoulder, its great claw a shield as tall as its body, a
              lance in the other
     4 究極體 城塞守護: behind her at the full length of its legs, the shell grown
              as big as a hill, a city winding up it, its claws raised either side of
              it for a gate, a hollow of crystal alight in its breast

   Made finer (Chi, 2026-12-15: 石 黑曜岩與晶洞 · 城塔肩甲、長槍):
   souls/crabShape.ts is its shape and what it is of, souls/stoneShape.ts the
   stone.
   ========================================================= */

const SIDES = [-1, 1] as const;

// ------------------------------------------------------------- 1 少年

/* 尖塔寄居蟹 (made again, Chi, 2026-12-25: 不應該有相似的進化): it has moved house, from the round turban to a tall
   spire of a shell going to crystal toward its tip; it stands up under it, its great claw over its head. */
function buildYoung(): FormPiece {
  const d = dressOf({ lit: 0.66, scale: 0.0125 });
  const sand = new THREE.Color(0xf7e4cc), sea = new THREE.Color(0x5cc4dc), deep = new THREE.Color(0x3a62c0);
  const home = turban(d, { turns: 6.6, r: 0.125, thick: 0.2, grow: 1.42, tall: 0.92, knobs: 0, flare: 0.1, rows: 132, around: 12, seed: 5, inside: [0xd8f0f4, 0x12304c], colour: (t, v, c) => { c.copy(sand).lerp(sea, Math.min(1, Math.max(0, 1 - t) * 2.2)).lerp(deep, Math.min(1, Math.max(0, 0.42 - t) * 2.2)).lerp(sand, Math.max(0, -v) * 0.2); } });
  const tip = home.on(0.03, 0).at, shell = group(home.shell,
    at(collar(0.034, 0.022, d.gold, 8), 0, tip[1] - 0.02, 0),
    growths([[[0, tip[1] - 0.03, 0], [0, 1, 0], 0.03, 0.24], ...[0, 1, 2, 3].map((i): readonly [V3, V3, number, number] => { const a = i * 1.57 + 0.3; return [[Math.cos(a) * 0.02, tip[1] - 0.02, Math.sin(a) * 0.02], [Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6], 0.016, 0.1 + (i % 2) * 0.03]; })], d.crystal, 3),
    alongWhorl(home, 0.12, 0.96, -0.55, 0.0065, d.gold, { lift: 0.001, steps: 70, sides: 4 }),
  );
  const house = group(shell);
  house.position.set(-0.05, 0.43, -0.2);
  house.rotation.set(-0.1, 0, 0.2);

  const face = crabHead(1, d, { scale: 0.35, at: [0.04, 0.42, 0.1], long: 1.2, feelers: 0.84, calm: calmFor(1) });
  const UP = [0, 0.02, 0.01] as const, DOWN = [0, -0.05, 0.04] as const;
  face.look.group.position.set(...UP);
  // Upright from the waist: a soft body, going back up into the house.
  const trunk = [ball(d.skin(0xdc4a24), [0.03, 0.265, 0.02], [0.125, 0.09, 0.115]), tube(d.skin(SHELL), [[0.03, 0.24, 0.02], [0.04, 0.34, 0.05], [0.04, 0.41, 0.07]], [0.13, 0.115, 0.1], 7, 10), ball(d.skin(PALE, true), [0.035, 0.29, 0.1], [0.085, 0.1, 0.07]), tube(d.skin(PALE, true), [[0.03, 0.26, -0.03], [0.02, 0.33, -0.12], [-0.01, 0.42, -0.2]], [0.1, 0.105, 0.085], 8, 10)];
  const legs = SIDES.flatMap(side => [0, 1].map(i => {
    const hip: V3 = [0.03 + side * 0.09, 0.23, i ? -0.03 : 0.07], z = i ? -0.13 : 0.1;
    const leg = walkingLeg([[0, 0, 0], [side * 0.13, 0.13, z * 0.4], [side * 0.235, -0.02, z * 0.8], [side * 0.27, -0.22, z]], 0.03, d, { spines: true });
    leg.position.set(...hip);
    return leg;
  }));
  const arms = SIDES.map(side => {
    const big = side > 0, size = big ? 0.128 : 0.056, wrist: V3 = big ? [0.24, 0.21, 0.1] : [-0.17, 0.07, 0.14];
    const hand = claw(d, size, side, { fat: big ? 1.1 : 0.94 });
    hand.claw.position.set(...wrist);
    hand.claw.rotation.set(0.05, big ? -0.1 : 0.2, side * (big ? 0.06 : -0.1));
    if (big) hand.claw.add(turned(at(geodeBoss(d, 0.05, { n: 7, seed: 5 }), side * 0.006, size * 1.0, size * 0.53), -0.06));
    const arm = group(clawArm(big ? [[0, 0, 0], [0.17, -0.03, 0.05], [0.25, 0.09, 0.09], wrist] : [[0, 0, 0], [-0.12, -0.04, 0.07], wrist], big ? [0.044, 0.046, 0.044, 0.046] : [0.04, 0.036, 0.021], d), hand.claw);
    arm.position.set(0.035 + side * 0.09, 0.33, 0.07);
    return { arm, hand, side };
  });
  const body = group(...trunk), front = group(house, body, face.face, ...legs, ...arms.map(one => one.arm));
  finerSkin(front);
  asLimb("hand", arms[1].arm, { up: [-0.8, 0, 0.35], root: "own" });
  asLimb("far", arms[0].arm, { up: [-0.8, 0, -0.35], root: "own" });
  formLife(front, {
    seed: 90, head: face, up: UP, down: DOWN, tilt: 0.1, body, snore: [0.5, 0.5, 0.4],
    lights: [{ parent: shell, at: [0, tip[1] + 0.1, 0.02], colour: AQUA, size: 0.24, base: 0.45 }],
    more: piece => {
      const lives = crabLives(piece, face, { arms, legs }, 90);
      // Its house is tall, and it is always a little surprised by that.
      return f => { const march = f.act(7, 10, 3); lives(f, 1, march >= 0 ? Math.sin(march * Math.PI) * f.awake : 0); piece.turn(house, Math.sin(f.c * 0.7) * 0.02, 0, Math.sin(f.c * 0.9) * 0.03 * f.awake + Math.sin(f.t * 11) * f.joy * 0.05 - (1 - f.awake) * 0.06); };
    },
  });
  delete face.look.head.userData.closeLook;
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 水晶城寄居蟹 (made again, Chi, 2026-12-26: 先改這三隻): it stays in. Its shell is a castle set down on her ring, and
   all there is to see of it is what comes to the gate: its face under the arch, a claw to each side of the door. */
function buildCityCrab(): FormPiece {
  const d = dressOf({ lit: 0.68, scale: 0.02, mended: 0.3 }), SCALE = 1.6;
  const { city } = shellCity(d, {
    shell: { lip: Math.PI },
    towers: [[0, 78, 0.036, 0.17], [0, -78, 0.036, 0.17], [1, 30, 0.034, 0.15], [1, -62, 0.032, 0.17]],
    walls: [[0, 40, 66, 4], [0, -66, -40, 4], [0, 92, 268, 15], [1, 44, 300, 14]],
    windows: [[0, 62, 0.02, 0.034], [0, -62, 0.02, 0.034], [0, 100, 0.02, 0.034], [0, -100, 0.02, 0.034], [1, 0, 0.0, 0.03], [1, -30, 0.0, 0.026], [1, 58, 0.0, 0.026], [2, 20, 0.0, 0.018], [2, -30, 0.0, 0.018]],
    spire: [0.034, 0.32], road: true,
  });
  const home = at(city, 0, 0.225, -0.1);
  home.scale.setScalar(1.36);
  // Its back door: a hollow stone, closing the mouth of the shell.
  home.add(turned(at(geodeBoss(d, 0.185, { n: 12, seed: 9 }), -0.155, 0, 0.035), 0, Math.PI));
  // The gate: an arch of obsidian standing out of the wall, a tower to each side of it, dark behind.
  const HALF = 0.215, SPRING_AT = 0.27, FRONT = 0.46;
  const archway = Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * Math.PI; return [Math.cos(a) * (HALF + 0.045), SPRING_AT + Math.sin(a) * (HALF + 0.045), 0]; });
  const vault = tube(d.stone, [[HALF + 0.045, 0.02, 0], ...archway, [-HALF - 0.045, 0.02, 0]], [0.062, 0.062], 26, 8);
  vault.geometry.deleteAttribute("uv");
  painted(vault.geometry, SLATE);
  vault.scale.z = 3.4;
  vault.position.z = FRONT - 0.2;
  const stones = Array.from({ length: 9 }, (_, i) => {
    const a = ((i + 0.5) / 9) * Math.PI, w = 0.05, key = i === 4 ? 1.25 : 1;
    return turned(at(plate(d, mirrored([[0, 0.052 * key], [w * 1.02 * key, 0.05 * key], [w * 0.8 * key, -0.05 * key], [0, -0.054 * key]]), 0.024, { seed: i + 2, edge: 0.006 }), Math.cos(a) * (HALF + 0.05), SPRING_AT + Math.sin(a) * (HALF + 0.05), FRONT), 0, 0, a - Math.PI / 2);
  });
  const hollow = new THREE.Shape(); hollow.moveTo(-HALF - 0.03, 0); hollow.lineTo(HALF + 0.03, 0); hollow.lineTo(HALF + 0.03, SPRING_AT); hollow.absarc(0, SPRING_AT, HALF + 0.03, 0, Math.PI, false);
  const night = new THREE.ShapeGeometry(hollow, 10); night.deleteAttribute("uv");
  const gate = group(
    vault, ...stones, mesh(night, std(0x0b1420, 0, 0.9), 0, 0, 0.362),
    ...SIDES.map(side => at(tower(d, 0.082, 0.5, { merlons: 7, roof: 2.1, windows: 1, foot: 0.06, seed: side + 4 }), side * 0.335, 0.02, FRONT - 0.09)),
    at(geodeBoss(d, 0.066, { n: 8, seed: 5 }), 0, SPRING_AT + HALF + 0.075, FRONT + 0.02),
    growths([[[-0.07, SPRING_AT + HALF + 0.09, FRONT - 0.05], [-0.35, 1, 0], 0.018, 0.1], [[0, SPRING_AT + HALF + 0.12, FRONT - 0.05], [0, 1, 0], 0.026, 0.17], [[0.07, SPRING_AT + HALF + 0.09, FRONT - 0.05], [0.35, 1, 0], 0.018, 0.11]], d.crystal, 4),
  );
  // What stands out past her ring is carried from below: a corbel under each tower, and one under the doorstep.
  const footing = group(
    ...SIDES.map(side => at(group(turnedStone([[0, -0.2], [0.03, -0.185], [0.058, -0.12], [0.07, -0.05], [0.106, -0.01], [0.106, 0.03], [0, 0.03]], SLATE, d.stone, 7), at(collar(0.098, 0.024, d.gold, 7), 0, -0.052, 0), turned(at(mesh(growthCut(0.022, 0.11, side + 3, 5), d.crystal), 0, -0.18, 0), Math.PI)), side * 0.335, 0.0, FRONT - 0.09)),
    at(sized(turnedStone([[0, -0.15], [0.07, -0.135], [0.16, -0.08], [0.2, -0.035], [0.27, -0.012], [0.27, 0.012], [0, 0.012]], SLATE, d.stone, 16), 1, 1, 0.62), 0, 0, FRONT - 0.06),
    at(sized(collar(0.262, 0.018, d.gold, 14), 1, 1, 0.62), 0, -0.002, FRONT - 0.06),
  );
  const face = crabHead(2, d, { scale: 0.355, at: [0, 0.2, 0.44], calm: calmFor(2), long: 0.62, feelers: 0.95, droop: true });
  const UP = [0, 0.0, 0.03] as const, DOWN = [0, -0.05, -0.02] as const;
  face.look.group.position.set(...UP);
  const body = group(ball(d.skin(0xdc4a24), [0, 0.17, 0.4], [0.16, 0.12, 0.09]));
  const arms = SIDES.map(side => {
    const big = side > 0, size = big ? 0.108 : 0.07, wrist: V3 = big ? [0.2, -0.07, 0.12] : [-0.18, -0.06, 0.12];
    const hand = claw(d, size, side, { fat: big ? 1.08 : 0.94 });
    hand.claw.position.set(...wrist);
    hand.claw.rotation.set(0.1, big ? -0.14 : 0.2, side * (big ? -0.1 : 0.1));
    if (big) hand.claw.add(turned(at(geodeBoss(d, 0.048, { n: 6, seed: 5 }), side * 0.006, size * 1.0, size * 0.52), -0.06));
    const arm = group(clawArm([[0, 0, 0], [wrist[0] * 0.6, -0.055, 0.06], wrist], [0.046, 0.044, size * 0.36], d), hand.claw);
    arm.position.set(side * 0.12, 0.13, 0.45);
    return { arm, hand, side };
  });
  // (Back a little, so that its weight is over her ring.)
  const castle = at(group(home, gate, footing, body, face.face, ...arms.map(one => one.arm)), 0, 0, -0.12), front = group(castle);
  finerSkin(front);
  asLimb("hand", arms[1].arm, { up: [-0.8, 0, 0.35], root: "own" });
  asLimb("far", arms[0].arm, { up: [-0.8, 0, -0.35], root: "own" });
  formLife(front, {
    seed: 91, head: face, up: UP, down: DOWN, tilt: 0.1, body,
    lights: [{ parent: castle, at: [0, 0.3, 0.4], colour: 0xffd890, size: 0.4, base: 0.4 }, { parent: home, at: [0, 0.8, 0.04], colour: AQUA, size: 0.26, base: 0.4 }],
    more: piece => {
      const lives = crabLives(piece, face, { arms, legs: [] }, 91);
      return f => {
        lives(f);
        // Now and then it goes in, and comes out again to see if you are still there; asleep, it is indoors.
        const peek = f.act(6, 9, 2.4), out = peek >= 0 ? Math.sin(Math.min(1, peek * 1.25) * Math.PI) * f.awake : 0;
        piece.move(face.face, 0, -out * 0.03, -out * 0.09 - (1 - f.awake) * 0.05 + f.joy * 0.05);
      };
    },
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

/* 鉗盾騎士 (made again, Chi, 2026-12-25: 不應該有相似的進化): beside her on its four legs, its great claw grown as tall as its
   body and held before it for a shield, its lance laid back over its shoulder, the city standing up over its head. */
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
    const shield = side > 0, size = shield ? 0.29 : 0.082, wrist: V3 = shield ? [0.2, -0.42, 0.24] : [-0.045, -0.4, 0.05];
    const hand = claw(d, size, side, { fat: shield ? 1.12 : 1 });
    hand.claw.position.set(...wrist);
    if (shield) {
      hand.claw.rotation.set(-0.04, 0.16, -0.16);
      // Its great claw is its shield: a plate of obsidian over the hand of it, a hollow stone for a boss.
      hand.claw.add(at(sized(group(
        plate(d, mirrored([[0, 0.175], [0.06, 0.155], [0.112, 0.08], [0.118, -0.02], [0.075, -0.115], [0, -0.165]]), 0.026, { bend: { x: 0.19, y: 0.34 }, seed: 31, edge: 0.008 }),
        at(geodeBoss(d, 0.068, { n: 8, seed: 12 }), 0, 0.01, 0.02),
        ...SIDES.map(s => at(mesh(inlay([[s * 0.03, 0.13], [s * 0.084, 0.06], [s * 0.088, -0.03], [s * 0.035, -0.115]], 0.0055, 0.006, { steps: 8, lift: 0.022, bend: { x: 0.19, y: 0.34 } }), d.gold), 0, 0, 0)),
      ), size / 0.168), side * 0.01, size * 0.95, size * 0.6));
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
    const arm = group(clawArm(shield ? [[0, 0, 0], [0.12, -0.2, -0.01], [0.19, -0.38, 0.09], wrist] : [[0, 0, 0], [-0.07, -0.18, -0.03], [-0.065, -0.33, -0.02], wrist], [0.085, shield ? 0.085 : 0.07, shield ? 0.088 : 0.06, shield ? 0.095 : 0.036], d), hand.claw, holder);
    arm.position.set(side * 0.25, 1.09, 0.0);
    if (!shield) arm.rotation.z = -0.36;
    return { arm, hand, side };
  });
  const [swordArm, shieldArm] = arms.map(one => one.arm);
  const lance = lanceOf(d);
  lance.position.set(-0.045, -0.4, 0.05 + 0.082 * 1.92);
  lance.rotation.set(-0.28, 0, 0.98);
  swordArm.add(lance);
  const { city } = shellCity(d, {
    towers: [[0, -64, 0.052, 0.26], [0, 30, 0.04, 0.14], [1, 74, 0.048, 0.25], [1, -86, 0.038, 0.18]],
    walls: [[0, -130, 60, 12], [1, -100, 80, 8]],
    windows: [[0, -86, 0.04, 0.034], [0, -40, 0.04, 0.034], [1, 45, 0.0, 0.028], [1, -56, 0.0, 0.026]],
    spire: [0.036, 0.4], road: true,
  });
  const home = at(city, -0.02, 1.12, -0.5);
  home.scale.setScalar(1.95);
  home.rotation.set(-0.06, 0, 0);
  const strap = tube(d.skin(PALE, true), [[0, 0.72, -0.08], [0.02, 0.86, -0.22], [0.08, 1.02, -0.4]], [0.13, 0.17, 0.16], 8, 10);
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

/* 城塞守護 (made again, Chi, 2026-12-25: 不應該有相似的進化): behind her, stood up under its hill to the full length of its
   legs, its great claws over its head to either side of the city like the towers of a gate, its breast a cave of crystal. */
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
    const leg = walkingLeg(i ? [[0, 0, 0], on(0.98, 0.26, -0.24), on(1.2, -0.62, -0.22), on(1.16, -1.42, -0.12)] : [[0, 0, 0], on(0.72, -0.06, 0.24), on(0.82, -0.82, 0.34), on(0.72, -1.44, 0.38)], i ? 0.135 : 0.14, d, { spines: true });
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
    const big = side > 0, size = big ? 0.34 : 0.3, wrist: V3 = [side * 0.66, 0.42, 0.18];
    const hand = claw(d, size, side, { fat: 1.08 });
    hand.claw.position.set(...wrist);
    hand.claw.rotation.set(-0.06, side * -0.16, -side * 0.02);
    const s = size / 0.168;
    const guard = at(group(
      plate(d, mirrored([[0, 0.175], [0.06, 0.155], [0.112, 0.08], [0.118, -0.02], [0.075, -0.115], [0, -0.165]]), 0.026, { bend: { x: 0.19, y: 0.34 }, seed: 31 + side, edge: 0.008 }),
      at(geodeBoss(d, 0.07, { n: 9, seed: 12 + side }), 0, 0.01, 0.02),
    ), side * 0.015, size * 0.95, size * 0.6);
    guard.scale.setScalar(s);
    hand.claw.add(guard);
    // Along the outer edge of its hand, crystal has grown.
    hand.claw.add(...[0, 1, 2, 3].map(i => { const a = 0.15 + i * 0.36; return turned(at(mesh(growthCut(size * (0.15 - i * 0.012), size * (0.66 - i * 0.07), i + 3, 5), d.crystal), side * size * (0.6 + Math.cos(a) * 0.14), size * (1.42 - i * 0.36), -size * 0.1), 0, 0, -side * (0.62 + i * 0.26)); }));
    const arm = group(clawArm([[0, 0, 0], [side * 0.42, -0.12, 0.08], [side * 0.68, 0.12, 0.16], wrist], [0.2, 0.18, 0.16, size * 0.36], d), hand.claw);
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
    shell: { rows: 62, around: 13, tall: 0.4, lip: 0.6 },
    towers: [[0, -82, 0.034, 0.17], [0, -50, 0.026, 0.1], [1, 98, 0.034, 0.21], [1, 70, 0.026, 0.12], [1, -96, 0.03, 0.17], [1, -66, 0.024, 0.11], [2, 84, 0.024, 0.15], [2, -84, 0.022, 0.13]],
    walls: [[0, -150, -10, 14], [1, -120, 120, 16], [2, -100, 100, 8]],
    windows: [[0, -110, 0.06, 0.026], [0, -92, 0.06, 0.026], [0, -56, 0.06, 0.026], [0, -80, 0.34, 0.022], [1, 80, 0.0, 0.024], [1, 100, 0.0, 0.024], [1, -78, 0.0, 0.024], [1, -104, 0.0, 0.024], [2, 60, 0.0, 0.018], [2, -60, 0.0, 0.018], [2, 92, 0, 0.018], [2, -92, 0, 0.018]],
    spire: [0.03, 0.27], road: true,
  });
  const hill = at(city, 0.04, 0.32, -0.95);
  hill.scale.setScalar(3.9);
  const strap = tube(d.skin(PALE, true), [[0, 0.1, -0.16], [0.05, 0.12, -0.42], [0.14, 0.16, -0.7]], [0.34, 0.36, 0.36], 8, 12);
  const face = crabHead(4, d, { scale: 0.88, at: [0, 0.72, 0.34], calm: calmFor(4), long: 0.95, feelers: 1.0, droop: true });
  const UP = [0, 0.05, 0.05] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  helmet(face, d, { crest: 1.25 });
  const front = group(hill, strap, body, ...legs, ...arms.map(one => one.arm), face.face);
  finerSkin(front);
  asLimb("hand", arms[1].arm, { up: [0.75, -0.25, 0], root: "own" });
  asLimb("far", arms[0].arm, { up: [0.75, 0.25, 0], root: "own" });
  formLife(front, {
    seed: 97, head: face, up: UP, down: DOWN, body,
    lights: [{ at: [0, 0.06, 0.72], colour: 0x9ce8ff, size: 0.8, base: 0.6 }, { parent: hill, at: [0, top, 0], colour: 0xc8f2ff, size: 0.24, base: 0.6 }, { parent: hill, at: [-0.3, 0.1, 0.2], colour: 0xffd890, size: 0.2, base: 0.35 }, { parent: hill, at: [0.3, 0.2, 0.2], colour: 0xffd890, size: 0.2, base: 0.35 }],
    more: piece => { const lives = crabLives(piece, face, { arms, legs }, 97); return f => lives(f); },
  });
  return behindForm(front, 2.05);
}

export const HERMIT_CRAB_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCityCrab, 3: buildClawKnight, 4: buildFortress };
