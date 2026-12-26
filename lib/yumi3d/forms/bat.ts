import * as THREE from "three";

import { jumpRing } from "../station33Outfit";
import { group, mesh, phys } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { batHead, cave, dressOf, earTips, GUARDIAN, hangingFoot, leather, newMoon, NIGHT, plate, ringing, round, SLATE, spreadWing, talon, VIOLET, wingPair, type BatHead, type Dress } from "../souls/batShape";
import { ball, foxFoot, lock, tube, type V3 } from "../souls/foxShape";
import { sheet } from "../souls/insectShape";
import { smoothly, stood, surfaceOf } from "../souls/seaShape";
import { flaked, growths, turnedStone } from "../souls/stoneShape";
import { Ripple } from "../souls/props";
import { clamp01, hold, Spring, TAU } from "../souls/soul";
import { crescentCut } from "../souls/woodShape";
import type { FormPiece } from "./crystal";
import { calmFor } from "./eyes";
import { collar, growthCut, mirrored, rim, setGem, type V2 } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The bat's forms (Chi, 2026-12-12): 音波刺客 → 夜幕守護.
   It hangs, it keeps the night's hours, it calls and listens.

     0 寶寶   hanging from a little bar under her ear (companions.ts)
     1 少年   水晶耳蝙蝠: from its bar by one foot, its wings wide open,
              amethyst at its ears; its calls rings you can see
     2 成年   披翼蝙蝠: the right way up at last, standing on her ring in the
              cloak of its own wings, a cave of amethyst holding it shut
     3 完全體 音波刺客: beside her, that cave cut to its chest, a moon of
              obsidian in its fist, a gong of agate that rings on its arm
     4 究極體 夜幕守護: behind her, in flight out of the night, its wings turned to
              agate and thrown up over it, a new moon grown on its brow

   Made finer (Chi, 2026-12-15: 石 黑曜岩與晶洞 · 紫晶洞胸甲、晶翼):
   souls/batShape.ts is its shape, souls/stoneShape.ts the stone. The rings of
   sound that used to hang round the last of them are gone (nothing floats
   beside a guardian): it wears them, in its agate.
   ========================================================= */

const SIDES = [-1, 1] as const;
const GLOW = 0xc79bff;

const face4 = (head: BatHead) => ({ look: head.look, mouth: head.mouth, face: head.face });

// ------------------------------------------------------------- 1 少年

/* 水晶耳蝙蝠 (made again, Chi, 2026-12-25: 不應該有相似的進化): it has found out what its wings are for. By one foot
   from its bar, both of them wide open, amethyst at the points of its ears and at its wrists. */
function buildYoung(): FormPiece {
  const d = dressOf({ mended: 0.1 });
  const trunk = group(
    tube(d.fur, [[0, 0.085, 0], [0, 0.16, 0], [0, 0.25, 0], [0, 0.335, 0.004]], [0.034, 0.066, 0.08, 0.058], 11, 10), ball(d.face, [0, 0.215, 0.034], [0.056, 0.086, 0.054]),
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, c = Math.cos(a), s = Math.sin(a); return lock(d.mantle, [s * 0.044, 0.35, c * 0.044], [s * 0.1, 0.283 + (i % 2) * 0.012, c * 0.1], 0.03, [s * 0.016, 0.012, c * 0.016], 0.14); }),
  );
  const head = batHead(1, d, { scale: 0.225, at: [0, 0.41, 0.02], calm: calmFor(1), ears: 0.86, hung: true });
  earTips(head, d, { r: 0.074, h: 0.34 });
  const UP = [0, 0.02, 0.02] as const, DOWN = [0, -0.02, 0.05] as const;
  head.look.group.position.set(...UP);
  const deep = new THREE.Color(0x6a3a86), bright = new THREE.Color(0xc070c4), bone = phys(0xffffff, { roughness: 0.5, vertexColors: true });
  const wings = SIDES.map(side => {
    const wing = spreadWing({ span: 0.47, side, skin: d.leather, bone, boneColour: 0x54386c, seed: side + 2, rows: 8, cols: 6, thick: 0.021, colour: (t, v, c) => { c.copy(deep).lerp(bright, (1 - v * v) * (0.25 + t * 0.6)); } });
    const pivot = at(group(wing.skin, wing.bones, growths([[wing.wrist, [side * 0.1, 1, 0.1], 0.013, 0.085]], d.crystal, side + 3)), side * 0.05, 0.29, -0.02);
    pivot.rotation.set(0.0, side * 0.12, side * 0.42);
    return { pivot, side };
  });
  // One foot has the bar. The other, drawn up, is only looking on.
  const grip = at(group(tube(d.limb, [[0.004, 0.095, 0], [0, 0.055, 0.002], [0, 0.026, 0.004]], [0.021, 0.014, 0.0105], 6, 7), hangingFoot(d, 0.0095, 0.0145, [0, 0.036, 0.004])), 0.012, 0.0, 0);
  const free = at(turned(group(tube(d.limb, [[0, 0.07, 0], [-0.004, 0.03, 0.02], [-0.004, 0.0, 0.028]], [0.021, 0.014, 0.0105], 6, 7), at(hangingFoot(d, 0.0085, 0.0135, [0, 0.03, 0.004]), -0.004, -0.028, 0.026)), 0.2, 0, -0.5), -0.03, 0.055, 0.015);
  const creature = group(...wings.map(w => w.pivot), trunk, head.face, grip, free, turned(at(cave(d, 0.036, { n: 7, seed: 2 }), 0, 0.305, 0.112), -0.1));
  creature.rotation.z = Math.PI;
  creature.scale.setScalar(1.12);
  creature.position.y = -0.072;
  const rod = turnedStone([[0, -0.09], [0.0094, -0.09], [0.0086, 0], [0.0094, 0.09], [0, 0.09]], NIGHT, d.stone, 8);
  const front = group(jumpRing(0.03, 0.009, d.gold), turned(at(group(rod, ...[-0.086, 0, 0.086].map(y => at(collar(0.0124, 0.012, d.gold, 8), 0, y, 0))), 0, -0.072, 0), 0, 0, Math.PI / 2), creature);
  finerSkin(creature);
  formLife(front, {
    seed: 30, head: face4(head), up: UP, down: DOWN, tilt: 0.15, body: trunk, snore: [0.25, -0.5, 0.2],
    wings: wings.map(w => ({ ...w, amp: 0.13, speed: 0.6, joy: 0.35 })),
    more: piece => {
      const calls = [0, 1, 2].map(() => new Ripple(piece, creature, 0xd8c4ff, 0.03, 0.26, [0, 0.4, 0.15]));
      return f => {
        // It rocks on the one foot, very pleased with itself; and calls, in rings you can see.
        piece.turn(creature, 0, Math.sin(f.c * 0.5) * 0.12, Math.sin(f.t * 1.2) * 0.09 + Math.sin(f.t * 8) * f.joy * 0.08);
        piece.turn(free, Math.sin(f.t * 2.1) * 0.2 * f.awake, 0, Math.sin(f.t * 1.3) * 0.15);
        const cry = f.act(7, 5, 1.2);
        calls.forEach((call, i) => call.set(cry >= 0 && f.awake > 0.3 ? Math.min(1, cry * 1.5 - i * 0.2) || -1 : -1, 0.6));
      };
    },
  });
  delete head.look.head.userData.closeLook;
  front.scale.setScalar(1.1);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 披翼蝙蝠 (made again, Chi, 2026-12-25: 不應該有相似的進化; it still hung head down, as both before it do): it has turned
   the right way up. It stands on her ring on its own two feet in its wings, as in a cloak, a cave of amethyst for a clasp. */
function buildCloaked(): FormPiece {
  const d = dressOf({ mended: 0.3 });
  const trunk = group(
    tube(d.fur, [[0, 0.1, 0], [0, 0.2, 0], [0, 0.36, 0], [0, 0.52, 0.006]], [0.05, 0.1, 0.135, 0.1], 12, 11), ball(d.face, [0, 0.36, 0.055], [0.1, 0.14, 0.095]),
    ...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU, c = Math.cos(a), s = Math.sin(a); return lock(d.mantle, [s * 0.07, 0.6, c * 0.07], [s * 0.176, 0.485 + (i % 2) * 0.022, c * 0.176], 0.05, [s * 0.03, 0.022, c * 0.03], 0.12); }),
  );
  const head = batHead(2, d, { scale: 0.315, at: [0, 0.69, 0.03], calm: calmFor(2), ears: 0.95 });
  earTips(head, d, { r: 0.072, h: 0.34, rings: 1 });
  const wings = wingPair(d, { width: 0.6, height: 0.5, wrap: 0.188, rows: 11, cols: 7, bone: 0.027 });
  wings.forEach((wing, i) => {
    wing.mesh.position.set(0, 0.555, 0);
    wing.thumb.add(growths([[[0, 0, 0], [(i ? 1 : -1) * 0.3, 1, 0.3], 0.0165, 0.1]], d.crystal, i + 1));
  });
  // What holds its cloak shut at its throat: a cave, its light on.
  const line: V2[] = mirrored([[0, 0.078], [0.05, 0.085], [0.086, 0.05], [0.08, -0.015], [0.042, -0.07], [0, -0.098]]);
  const clasp = turned(at(group(
    cave(d, 0.084, { outline: line, bend: { x: 0.2, y: 0.5 }, n: 11, seed: 5, tall: 0.5 }),
    ...SIDES.map(side => turned(at(plate(d, [[0, 0.03], [0.07, 0.042], [0.14, 0.03], [0.168, 0.0], [0.12, -0.02], [0.05, -0.026], [0, -0.016]].map(([x, y]) => [side * x, y] as const), 0.014, { bend: { x: 0.2 }, seed: side + 4, edge: 0.005 }), side * 0.05, 0.03, 0.0), 0, side * 0.36, 0)),
  ), 0, 0.5, 0.222), -0.06);
  const feet = SIDES.map(side => at(group(tube(d.limb, [[side * 0.006, 0.14, 0], [0, 0.09, 0.004], [0, 0.048, 0.006]], [0.034, 0.024, 0.0175], 7, 8), hangingFoot(d, 0.0165, 0.026, [0, 0.06, 0.006])), side * 0.052, 0, 0));
  const creature = group(trunk, head.face, clasp, ...feet, ...wings.map(wing => wing.mesh));
  // The rail it stands on.
  const rod = turned(group(turnedStone([[0, -0.15], [0.0165, -0.15], [0.0148, 0], [0.0165, 0.15], [0, 0.15]], NIGHT, d.stone, 8), ...[-0.135, -0.004, 0.135].map(y => at(collar(0.0215, 0.022, d.gold, 8), 0, y, 0)), ...SIDES.map(side => at(mesh(growthCut(0.015, 0.075, side + 2, 6), d.crystal), 0, side * 0.145, 0)).map((one, i) => (i ? one : turned(one, Math.PI)))), 0, 0, Math.PI / 2);
  const UP = [0, 0.02, 0.02] as const, DOWN = [0, -0.02, 0.06] as const;
  head.look.group.position.set(...UP);
  const front = group(finerSkin(creature), rod);
  formLife(front, {
    seed: 31, head: face4(head), up: UP, down: DOWN, tilt: 0.15, body: trunk,
    lights: [{ parent: creature, at: [0, 0.49, 0.28], colour: GLOW, size: 0.24, base: 0.42 }],
    more: piece => {
      const calls = [0, 1, 2].map(() => new Ripple(piece, creature, 0xd8c4ff, 0.04, 0.36, [0, 0.7, 0.18])), open = new Spring(0, 1.2, 0.55);
      return f => {
        // It sways on its feet, and calls now and then: rings you can see.
        piece.turn(creature, 0, 0, Math.sin(f.t * 1.1) * 0.028);
        const cry = f.act(7, 5, 1.2), stretch = f.act(5, 9, 2.2);
        calls.forEach((call, i) => call.set(cry >= 0 && f.awake > 0.3 ? Math.min(1, cry * 1.5 - i * 0.2) || -1 : -1, 0.7));
        // Its cloak let out a little, and drawn in again; thrown open when it is glad.
        const k = clamp01(open.to(Math.max(stretch >= 0 ? hold(stretch, 0.3) * 0.16 * f.awake : 0, Math.min(0.5, f.joy * 0.7)), f.dt)) + Math.sin(f.t * 1.4) * 0.012 + 0.012;
        wings.forEach((wing, i) => wing.pose(k, Math.sin(f.t * 7 + i * 0.1) * 0.2 * k));
        piece.size(clasp, 1 + Math.sin(f.t * 1.4) * 0.02);
        clasp.position.z = 0.222 + k * 0.02;
      };
    },
  });
  return ringForm(front, 112, 1.85);
}

// ------------------------------------------------------------- 3 完全體

/** What it fights with: a new moon in its fist, thick at its middle, ground to nothing at its horns, a smaller one of crystal inside it. Held at the origin, curving away from it on the side it is on. */
function moonBlade(d: Dress, side: number) {
  const moons = group(newMoon(d, 0.27, { open: 1.75, wide: 0.3, steps: 18 }), at(mesh(crescentCut(0.178, 0.05, 0.02, 1.9, 16), d.crystal), 0, 0.004, 0.0), at(setGem(0.03, d.crystal, d.gold, { sides: 8, claws: 4 }), 0, -0.226, 0.034));
  const grip = turned(group(turnedStone([[0, -0.1], [0.019, -0.1], [0.0155, 0], [0.019, 0.1], [0, 0.1]], NIGHT, d.stone, 7), at(collar(0.023, 0.022, d.gold, 7), 0, 0.085, 0), at(collar(0.023, 0.022, d.gold, 7), 0, -0.085, 0)), 0, 0, side * 0.62);
  moons.rotation.z = side * 0.95;
  moons.position.set(side * 0.02, 0.0, 0.0);
  // Two struts from its grip to its back.
  const struts = [-0.42, 0.42].map(a => { const far = 0.215, x = Math.sin(side * 0.95 + a) * far, y = -Math.cos(side * 0.95 + a) * far; return tubeOf(d, [[0.0, 0.0, 0], [x * 0.5, y * 0.5, 0.004], [x, y, 0]], 0.0085); });
  return group(moons, grip, ...struts);
}
function tubeOf(d: Dress, points: readonly V3[], r: number) {
  const one = tube(d.gold, points, [r, r, r], 5, 5);
  one.geometry.deleteAttribute("uv"); delete one.geometry.userData.sweep;
  return one;
}

/** 音鑼: rings of agate, one in another, in a rim of struck obsidian; at their middle what it is struck on. */
function gong(d: Dress, r: number) {
  const outer: V2[] = Array.from({ length: 24 }, (_, i) => { const x = (i / 24) * TAU, far = r * (i % 2 ? 1.18 : 1.1); return [Math.sin(x) * far, Math.cos(x) * far] as const; });
  const thin = (k: number) => { const g = shapes.torus(r * k, r * 0.016, 3, 26); g.deleteAttribute("uv"); return mesh(g, d.gold); };
  return group(
    at(flaked(outer, r * 0.14, NIGHT, d.stone, { seed: 5, middle: [0, 0] }), 0, 0, -r * 0.07), at(ringing(d, r * 0.94, 4), 0, 0, r * 0.05), at(mesh(rim(round(r * 0.94, 26), r * 0.06, r * 0.14, undefined, true), d.gold), 0, 0, r * 0.05),
    at(thin(0.66), 0, 0, r * 0.155), at(thin(0.46), 0, 0, r * 0.15), at(cave(d, r * 0.27, { n: 9, seed: 6, tall: 0.6 }), 0, 0, r * 0.15),
    ...[0.785, 2.356, 3.927, 5.498].map((a, i) => turned(at(mesh(growthCut(r * 0.07, r * 0.36, i, 5), d.crystal), Math.sin(a) * r * 1.0, Math.cos(a) * r * 1.0, r * 0.02), 0, 0, -a)),
  );
}

/* 音波刺客: beside her, an amethyst cave cut to its chest, a moon in its fist, a gong on its arm. */
function buildAssassin(): FormPiece {
  const d = dressOf({ mended: 0.4, sheen: 0.74 });
  const legs = group(...SIDES.flatMap(side => {
    const knee: V3 = [side * 0.172, 0.46, 0.09], cut: V3 = [side * 0.178, 0.29, 0.0];
    return [
      tube(d.fur, [[side * 0.096, 0.76, 0], [side * 0.145, 0.62, 0.05], knee], [0.128, 0.136, 0.098], 9),
      tube(d.limb, [knee, cut, [side * 0.18, 0.16, -0.045], [side * 0.18, 0.07, 0.015]], [0.088, 0.068, 0.052, 0.056], 11),
      turned(at(foxFoot(d.limb, 0.09, d.gold), side * 0.182, 0.05, 0.07), 0, side * 0.12),
      stood(at(plate(d, mirrored([[0, 0.13], [0.05, 0.1], [0.062, 0.0], [0.04, -0.1], [0, -0.14]]), 0.022, { bend: { x: 0.08 }, seed: side + 3, edge: 0.0062 }), side * 0.186, 0.27, 0.07), [0, 1, 0.42], [side * 0.1, -0.35, 1]),
      stood(at(group(plate(d, mirrored([[0, 0.07], [0.05, 0.04], [0.05, -0.02], [0, -0.06]]), 0.022, { bend: { x: 0.07, y: 0.08 }, seed: side + 8, edge: 0.006 }), at(mesh(growthCut(0.016, 0.07, side + 2, 5), d.crystal), 0, 0.02, 0.02)), side * 0.176, 0.47, 0.18), [0, 1, 0.1], [side * 0.1, 0.1, 1]),
      at(collar(0.061, 0.028, d.gold, 10), side * 0.18, 0.112, -0.02),
    ];
  }));
  const trunk = [
    tube(d.fur, [[0, 0.68, -0.02], [0, 0.84, -0.015], [0, 1.02, -0.01], [0, 1.18, 0]], [0.18, 0.152, 0.206, 0.17], 12, 11), ball(d.fur, [0, 1.08, -0.01], [0.262, 0.19, 0.192]), ball(d.face, [0, 0.82, 0.07], [0.118, 0.17, 0.1]),
    ...SIDES.map(side => ball(d.fur, [side * 0.24, 1.14, 0], [0.108, 0.104, 0.108])), tube(d.fur, [[0, 1.16, 0.02], [0, 1.32, 0.03], [0, 1.46, 0.05]], [0.165, 0.135, 0.135], 8, 10),
  ];
  const on = surfaceOf(trunk), round1 = (a: number, y: number, lift: number) => on([0, y, -0.01], [Math.sin(a), 0, Math.cos(a)], 0.7, lift);
  // Its mantle over the top of its mail.
  const mane = [-3, -2, -1, 0, 1, 2, 3].map(i => lock(d.mantle, [i * 0.05, 1.33, 0.08 - Math.abs(i) * 0.02], [i * 0.082, 1.115 + Math.abs(i) * 0.032, 0.236 - Math.abs(i) * 0.044], 0.062, [i * 0.014, 0.016, 0.05], 0.06));
  // 紫晶洞胸甲: the mouth of a cave from its collar to its ribs, plates struck from obsidian lapped either side of it and below.
  const mouth: V2[] = mirrored([[0, 0.135], [0.07, 0.15], [0.15, 0.118], [0.178, 0.03], [0.142, -0.075], [0.066, -0.145], [0, -0.17]]);
  const breast = stood(at(cave(d, 0.17, { outline: mouth, bend: { x: 0.2, y: 0.6 }, n: 15, seed: 5, tall: 0.42, wide: 0.5, hollow: 1.3, edge: 0.0095 }), ...round1(0, 1.03, 0.036)), [0, 1, 0], [0, 0.0, 1]);
  const ribs = SIDES.flatMap(side => [[1.0, 1.09, 0.86, 0.11], [0.92, 0.975, 0.98, 0.1], [0.78, 0.875, 1.1, 0.088]].map(([a, y, lean, size], i) => stood(at(plate(d, [[0.0, 0.6], [0.8, 0.42], [1.1, -0.12], [0.5, -0.5], [-0.5, -0.62], [-0.9, -0.1], [-0.6, 0.45]].map(([x, z]) => [side * x * size, z * size] as const), 0.022, { bend: { x: 0.19 }, seed: i + side * 3, edge: 0.0058 }), ...round1(side * a, y, 0.008)), [-side * 0.2 * lean, 1, 0.05], [side * Math.sin(a), -0.1, Math.cos(a)])));
  const belly = [0, 1].map(i => stood(at(plate(d, mirrored([[0, 0.05], [0.075, 0.042], [0.112, 0.012], [0.075, -0.04], [0, -0.066]]), 0.02, { bend: { x: 0.15 }, seed: i + 6, edge: 0.0055 }), ...round1(0, 0.855 - i * 0.078, 0.012 + i * 0.003)), [0, 1, 0.12], [0, -0.1, 1]));
  const beltG = shapes.torus(0.176, 0.0165, 5, 30); beltG.deleteAttribute("uv");
  const belt = at(turned(mesh(beltG, d.gold), Math.PI / 2), 0, 0.728, -0.016);
  // A skirt of five, each cut as a wing's hem is.
  const skirts = [-2, -1, 0, 1, 2].map(i => {
    const a = i * 0.68, long = 0.25 - Math.abs(i) * 0.018;
    const cut = plate(d, [[-0.066, 0.03], [0, 0.042], [0.066, 0.03], [0.098, -long * 0.5], [0.07, -long * 0.88], [0.042, -long * 0.76], [0, -long], [-0.042, -long * 0.76], [-0.07, -long * 0.88], [-0.098, -long * 0.5]], 0.026, { bend: { x: 0.2 }, seed: i + 14, edge: 0.0062, middle: [0, -long * 0.4] });
    return stood(at(group(cut, at(mesh(growthCut(0.014, 0.075, i + 3, 5), d.crystal), 0, -0.07, 0.022)), Math.sin(a) * 0.21, 0.715, Math.cos(a) * 0.2 - 0.012), [-Math.sin(a) * 0.32, 1, -Math.cos(a) * 0.32], [Math.sin(a), 0.2, Math.cos(a)]);
  });
  const body = group(...trunk, ...mane, breast, ...ribs, ...belly, belt, at(setGem(0.036, d.crystal, d.gold, { sides: 8, claws: 5 }), 0, 0.728, 0.168), ...skirts);
  const arms = SIDES.map(side => {
    const cut: V3 = [side * 0.01, -0.24, -0.004];
    // Over each shoulder two plates and a slice of agate, rings in rings.
    const guard = at(group(
      at(plate(d, mirrored([[0, 0.11], [0.09, 0.082], [0.126, 0.0], [0.1, -0.088], [0.05, -0.07], [0, -0.135]]), 0.03, { bend: { x: 0.125, y: 0.15 }, seed: side + 20, edge: 0.0072 }), 0, -0.045, 0),
      at(plate(d, mirrored([[0, 0.086], [0.076, 0.068], [0.104, 0.0], [0.06, -0.06], [0, -0.084]]), 0.03, { bend: { x: 0.12, y: 0.12 }, seed: side + 23, edge: 0.0072 }), 0, 0.045, 0.024),
      at(ringing(d, 0.056, side + 3, 0.2), 0, 0.044, 0.052), at(mesh(rim(round(0.056, 16), 0.0055, 0.012, undefined, true), d.gold), 0, 0.044, 0.054),
      growths([[[0, 0.116, 0.004], [0, 1, -0.2], 0.02, 0.1], [[0.044, 0.1, 0.0], [0.4, 1, -0.2], 0.016, 0.07], [[-0.044, 0.1, 0.0], [-0.4, 1, -0.2], 0.016, 0.07]], d.crystal, side + 5),
    ), side * 0.085, -0.01, 0.062);
    turned(guard, 0.04, side * 0.72, side * 0.06);
    const bracer = stood(at(group(plate(d, mirrored([[0, 0.1], [0.044, 0.085], [0.058, 0.0], [0.036, -0.075], [0, -0.1]]), 0.02, { bend: { x: 0.064 }, seed: side + 30, edge: 0.0056 }), at(mesh(growthCut(0.0125, 0.06, side + 3, 5), d.crystal), 0, 0, 0.018)), side * 0.04, -0.315, 0.078), [0, 1, -0.6], [side * 0.5, 0.5, 0.8]);
    const arm = group(
      tube(d.fur, [[-side * 0.09, 0.02, 0], [0, -0.03, 0], [side * 0.006, -0.14, 0], cut], [0.088, 0.096, 0.08, 0.062], 10),
      tube(d.limb, [cut, [0, -0.325, 0.04], [0, -0.405, 0.108]], [0.062, 0.06, 0.05], 7),
      turned(at(foxFoot(d.limb, 0.064, d.gold), 0, -0.45, 0.142), 0.62),
      guard, bracer,
    );
    arm.position.set(side * 0.318, 1.14, 0.01);
    arm.rotation.z = side * 0.2;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const blade = moonBlade(d, -1);
  blade.position.set(-0.012, -0.455, 0.185);
  blade.rotation.set(0.0, 0.1, 0.2);
  swordArm.add(blade);
  const shield = gong(d, 0.2);
  shield.position.set(0.05, -0.36, 0.215);
  shield.rotation.set(-0.02, 0.3, -0.2);
  shieldArm.add(shield);

  // Its wings behind it: its own skin still, the bones of them gone to obsidian, amethyst at every point.
  const deep = new THREE.Color(0x56307c), bright = new THREE.Color(0xa564bc);
  const wings = SIDES.map(side => {
    const wing = spreadWing({ span: 0.98, side, skin: d.leather, bone: d.stone, seed: side + 2, rows: 8, cols: 6, colour: (t, v, c) => { c.copy(deep).lerp(bright, (1 - v * v) * (0.2 + t * 0.6)); } });
    const tips = growths([...[1, 2, 3, 4].map((k): readonly [V3, V3, number, number] => { const a = wing.at(k, 0.96), b = wing.at(k, 0.8); return [a, [a[0] - b[0], a[1] - b[1], a[2] - b[2]], 0.0155, 0.095]; }), [wing.wrist, [side * 0.1, 1, 0.1], 0.026, 0.17], [wing.at(0, 0.85, 0.01), [-side * 0.2, 1, 0.1], 0.019, 0.1]], d.crystal, side + 3);
    const bands = [1, 2, 3, 4].map(k => { const p = wing.at(k, 0.48, 0.006), q = wing.at(k, 0.52, 0.006); const one = at(collar(0.026, 0.02, d.gold, 6), ...p); one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize()); return one; });
    const pivot = at(group(wing.skin, wing.bones, tips, ...bands), side * 0.1, 1.16, -0.17);
    pivot.rotation.set(0, side * 0.3, side * 0.2);
    return { pivot, side };
  });

  const head = batHead(3, d, { scale: 0.68, at: [0, 1.53, 0.06], calm: calmFor(3), ears: 0.8, ruff: 0.9 });
  earTips(head, d, { r: 0.062, h: 0.3, rings: 2 });
  // On its brow a plate of obsidian, its wings swept up beside its ears, a stone in it.
  const brow = head.on([0, 0.2, 0], [0, 0.62, 0.8], 0.9, 0.014);
  head.look.head.add(stood(at(group(
    plate(d, mirrored([[0, 0.1], [0.05, 0.075], [0.17, 0.15], [0.205, 0.12], [0.13, 0.02], [0.05, -0.045], [0, -0.11]]), 0.034, { bend: { x: 0.36, y: 0.42 }, edge: 0.0098, middle: [0, 0.01] }),
    at(setGem(0.036, d.crystal, d.gold, { sides: 8, claws: 5, stretch: 1.3 }), 0, 0.005, 0.032),
  ), ...brow), [0, 0.8, -0.62], [0, 0.62, 0.8]));
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  head.look.group.position.set(...UP);
  const front = group(...wings.map(w => w.pivot), legs, body, ...arms, head.face);
  finerSkin(front);
  formLife(front, {
    seed: 33, head: face4(head), up: UP, down: DOWN, body, swordArm, shieldArm, weapon: blade,
    wings: wings.map(w => ({ ...w, amp: 0.12, speed: 0.5 })),
    lights: [{ at: [0, 1.02, 0.34], colour: GLOW, size: 0.32, base: 0.4 }, { parent: shield, at: [0, 0, 0.09], colour: GLOW, size: 0.24, base: 0.3 }],
    more: piece => {
      // It listens with what it has struck: the gong rings, ring after ring.
      const rings = [0, 1, 2].map(() => new Ripple(piece, shield, 0xd8c4ff, 0.08, 0.5, [0, 0, 0.06]));
      return f => { const cry = f.act(9, 7, 1.6); rings.forEach((ring, i) => ring.set(cry >= 0 && f.awake > 0.3 ? Math.min(1, cry * 1.4 - i * 0.2) || -1 : -1, 0.55)); };
    },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 夜幕守護 (made again, Chi, 2026-12-25: it stood as its knight does): behind her, come down out of the night at full
   stretch, its body streaming away behind its head, wings of agate thrown up over her; a cave of light in its chest, a new
   moon on its brow. */
function buildNightGuardian(): FormPiece {
  const d = dressOf({ coat: GUARDIAN, glow: true, mended: 0.46, sheen: 0.86, lit: 1.05 });
  const trunk = [
    tube(d.fur, [[0, -0.64, -0.08], [0, -0.36, -0.04], [0, 0.02, 0.0], [0, 0.36, 0.02]], [0.2, 0.27, 0.4, 0.39], 14, 13), ball(d.fur, [0, 0.26, 0.02], [0.48, 0.38, 0.37]),
    tube(d.fur, [[0, 0.36, 0.02], [0, 0.62, 0.08], [0, 0.84, 0.17]], [0.34, 0.26, 0.235], 10, 12), ball(d.face, [0, -0.34, 0.13], [0.19, 0.3, 0.15]),
    ...SIDES.map(side => ball(d.fur, [side * 0.4, 0.36, 0.02], [0.2, 0.2, 0.2])),
  ];
  const legs = SIDES.flatMap(side => [
    tube(d.fur, [[side * 0.15, -0.5, 0.0], [side * 0.22, -0.66, 0.1], [side * 0.235, -0.8, 0.12]], [0.19, 0.165, 0.1], 9, 10),
    tube(d.limb, [[side * 0.235, -0.79, 0.12], [side * 0.25, -0.98, 0.02], [side * 0.255, -1.1, 0.04]], [0.098, 0.064, 0.056], 9, 9),
    turned(at(talon(d, 0.14), side * 0.258, -1.17, 0.05), 0.2, side * 0.2), at(collar(0.076, 0.044, d.gold, 9), side * 0.252, -1.0, 0.018),
    stood(at(plate(d, mirrored([[0, 0.15], [0.062, 0.11], [0.08, 0.0], [0.05, -0.12], [0, -0.17]]), 0.032, { bend: { x: 0.11 }, seed: side + 33, edge: 0.0095 }), side * 0.244, -0.83, 0.205), [0, 1, 0.34], [side * 0.12, -0.3, 1]),
  ]);
  const on = surfaceOf(trunk), round1 = (a: number, y: number, lift: number) => on([0, y, 0.0], [Math.sin(a), 0, Math.cos(a)], 1, lift);
  const mane = [
    ...[-3, -2, -1, 0, 1, 2, 3].map(i => lock(d.mantle, [i * 0.08, 0.83 - Math.abs(i) * 0.02, 0.2 - Math.abs(i) * 0.045], [i * 0.13, 0.47 + Math.abs(i) * 0.04, 0.47 - Math.abs(i) * 0.09], 0.112, [i * 0.024, 0.03, 0.07], 0.06)),
    ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map(i => lock(d.mantle, [i * 0.11, 0.64 - Math.abs(i) * 0.02, 0.2 - Math.abs(i) * 0.05], [i * 0.168, 0.27 + Math.abs(i) * 0.07, 0.49 - Math.abs(i) * 0.1], 0.126, [i * 0.02, 0.03, 0.08], 0.06)),
  ];
  // The cave: from under its mane down its ribs, crystals as long as a hand in it, its light on.
  const mouth: V2[] = mirrored([[0, 0.31], [0.1, 0.29], [0.215, 0.18], [0.25, 0.0], [0.2, -0.18], [0.1, -0.31], [0, -0.37]]);
  const breast = stood(at(cave(d, 0.27, { outline: mouth, bend: { x: 0.42, y: 1.0 }, n: 23, seed: 5, tall: 0.5, wide: 0.6, stretch: 1.3, hollow: 1.7, edge: 0.0155 }), ...round1(0, 0.05, 0.06)), [0, 1, 0], [0, -0.04, 1]);
  const flanks = SIDES.flatMap(side => [[0.98, 0.2, 0.19], [0.94, 0.02, 0.178], [0.86, -0.15, 0.162], [0.74, -0.3, 0.142], [1.5, 0.12, 0.17], [1.46, -0.05, 0.158]].map(([a, y, size], i) => stood(at(plate(d, [[0.0, 0.62], [0.74, 0.44], [1.0, -0.1], [0.5, -0.56], [-0.2, -0.78], [-0.72, -0.2], [-0.56, 0.44]].map(([x, z]) => [side * x * size, z * size] as const), 0.038, { bend: { x: 0.36 }, seed: i + side * 5, edge: 0.0105 }), ...round1(side * a, y, 0.014)), [-side * 0.14, 1, 0.1], [side * Math.sin(a), -0.12, Math.cos(a)])));
  const belly = [0, 1].map(i => stood(at(plate(d, mirrored([[0, 0.09], [0.12, 0.074], [0.168, 0.01], [0.11, -0.075], [0, -0.12]]), 0.036, { bend: { x: 0.24 }, seed: i + 6, edge: 0.0105 }), ...round1(0, -0.37 - i * 0.135, 0.02)), [0, 1, 0.12], [0, -0.1, 1]));
  // Over each shoulder a slice of agate, ring in ring, out of a bed of obsidian, crystals grown out of the top of it.
  const shoulders = SIDES.map(side => turned(at(group(
    at(plate(d, mirrored([[0, 0.17], [0.14, 0.13], [0.2, 0.0], [0.16, -0.14], [0.08, -0.11], [0, -0.22]]), 0.05, { bend: { x: 0.22, y: 0.26 }, seed: side + 20, edge: 0.0125 }), 0, 0, 0),
    at(ringing(d, 0.118, side + 3, 0.2), 0, 0.02, 0.046), at(mesh(rim(round(0.118, 20), 0.0115, 0.026, undefined, true), d.gold), 0, 0.02, 0.05), at(setGem(0.04, d.crystal, d.gold, { sides: 8, claws: 5 }), 0, 0.02, 0.066),
    growths([[[0, 0.165, -0.01], [0, 1, -0.1], 0.042, 0.23], [[0.084, 0.145, -0.02], [0.42, 1, -0.1], 0.034, 0.16], [[-0.084, 0.145, -0.02], [-0.42, 1, -0.1], 0.034, 0.17]], d.crystal, side + 5, 6),
  ), side * 0.5, 0.42, 0.16), -0.06, side * 0.74, 0));
  const body = group(...trunk, ...legs, ...mane, breast, ...flanks, ...belly, ...shoulders);

  // 晶翼: agate, sliced thin, milk and violet in bands from the crystals along its arm to a hem of gold.
  const agate = leather({ thin: 0xe8bd6a, glow: 0x8a3cff, lit: 1.05 }), violet = new THREE.Color(0x6a36c0), lilac = new THREE.Color(0xc49af4), night = new THREE.Color(0x35206e);
  const stained = (t: number, c: THREE.Color) => { c.copy(night).lerp(violet, smoothly(0.1, 0.5, t)).lerp(lilac, smoothly(0.55, 1, t)); };
  const wings = SIDES.map(side => {
    const wing = spreadWing({
      span: 1.92, side, stone: true, skin: agate, bone: d.stone, boneColour: SLATE, seed: side + 2, rows: 11, cols: 7, cup: 0.2, thick: 0.02, colour: (t, _v, c) => stained(t, c),
      wrist: [0.3, 0.36], elbow: [0.16, 0.0], body: [[0.02, -0.34], [0.06, -0.62]], fingers: [[[0.36, -0.12], [0.34, -0.74]], [[0.56, 0.06], [0.62, -0.6]], [[0.74, 0.26], [0.88, -0.28]], [[0.74, 0.56], [1.05, 0.16]]],
    });
    const tips = [1, 2, 3, 4].flatMap((k): Array<readonly [V3, V3, number, number]> => { const a = wing.at(k, 0.965), b = wing.at(k, 0.8); return [[a, [a[0] - b[0], a[1] - b[1], a[2] - b[2]], 0.026, 0.17]]; });
    // Amethyst all along its arm, tallest at its wrist.
    const along1 = Array.from({ length: 9 }, (_, i): readonly [V3, V3, number, number] => { const t = 0.3 + (i / 8) * 0.7, w = Math.sin(i * 2.7 + side), big = (0.36 + 0.64 * t * t) * (i % 2 ? 0.72 : 1); return [wing.at(0, t, 0.012 + (i % 3) * 0.004), [side * (0.15 + w * 0.3 - (1 - t) * 0.4), 1, 0.14 + (i % 2) * 0.24], 0.047 * big, 0.31 * big]; });
    const bands = [1, 2, 3, 4].flatMap(k => [0.07, 0.48].map(t => { const p = wing.at(k, t, 0.006), q = wing.at(k, t + 0.04, 0.006), one = at(collar(t < 0.1 ? 0.038 : 0.041, 0.032, d.gold, 7), ...p); one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize()); return one; }));
    const pivot = at(group(wing.skin, wing.bones, growths([...tips, ...along1], d.crystal, side + 3, 5), ...bands, at(setGem(0.05, d.crystal, d.gold, { sides: 8, claws: 5 }), wing.wrist[0], wing.wrist[1], wing.wrist[2] + 0.04)), side * 0.27, 0.6, -0.2);
    pivot.rotation.set(0.14, side * -0.1, side * 0.94);
    return { pivot, side };
  });
  // And between its legs the last of it, hung from its hips to its heels.
  const train = mesh(sheet({ rows: 10, cols: 14, picture: 2, seed: 2, out: [0, 0, 1], colour: (t, _v, c) => stained(t, c), at: (t, v) => { const low = 1 - t; return [v * (0.16 + low * 0.34 - low * low * 0.06), -0.42 - low * (0.66 - v * v * 0.2 + 0.1 * Math.cos(v * TAU * 1.5) * low), -0.12 - low * 0.12 + v * v * 0.12 * low]; } }), agate);

  const head = batHead(4, d, { scale: 0.8, at: [0, 0.96, 0.25], calm: calmFor(4), ears: 0.78, ruff: 1.2 });
  earTips(head, d, { r: 0.07, h: 0.36, rings: 2 });
  // 新月: grown on its brow out of its own crystal.
  const brow = head.on([0, 0.2, 0], [0, 0.72, 0.7], 0.9, 0.0);
  head.look.head.add(stood(at(group(
    at(newMoon(d, 0.185, { open: 1.9, wide: 0.36, gem: 0.2 }), 0, 0.2, 0.03),
    growths([[[0, 0.0, 0.0], [0, 1, 0.05], 0.036, 0.13], [[0.06, -0.005, 0.0], [0.6, 1, 0.1], 0.03, 0.12], [[-0.06, -0.005, 0.0], [-0.6, 1, 0.1], 0.03, 0.12], [[0.11, -0.015, -0.01], [1, 0.8, 0.1], 0.024, 0.1], [[-0.11, -0.015, -0.01], [-1, 0.8, 0.1], 0.024, 0.1]], d.crystal, 4, 6),
    at(plate(d, mirrored([[0, 0.06], [0.06, 0.075], [0.13, 0.055], [0.1, -0.02], [0.04, -0.06], [0, -0.12]]), 0.036, { bend: { x: 0.34, y: 0.4 }, edge: 0.0105 }), 0, -0.02, 0.01),
  ), ...brow), [0, 1, 0.06], [0, -0.06, 1]));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  head.look.group.position.set(...UP);
  // All of it streams back from its nape: its chest to the ground it is over, its feet last.
  const flight = group(train, body), nape = new THREE.Vector3(0, 0.8, 0.12);
  flight.rotation.set(0.7, 0, 0.3);
  flight.position.copy(nape).sub(nape.clone().applyEuler(flight.rotation));
  const front = group(...wings.map(w => w.pivot), flight, head.face);
  finerSkin(front);
  front.rotation.z = -0.12;
  formLife(front, {
    seed: 37, head: face4(head), up: UP, down: DOWN, body,
    wings: wings.map(w => ({ ...w, amp: 0.08, speed: 0.4, joy: 0.2 })),
    lights: [{ parent: flight, at: [0, 0.05, 0.62], colour: 0xdcc0ff, size: 0.7, base: 0.5 }, { parent: head.look.head, at: [0, 0.6, 0.3], colour: 0xffe9b8, size: 0.4, base: 0.3 }, ...wings.map(w => ({ parent: w.pivot, at: [w.side * 0.43, 0.6, 0.14] as V3, colour: VIOLET, size: 0.42, base: 0.3 }))],
    more: piece => {
      const calls = [0, 1, 2].map(() => new Ripple(piece, front, 0xd8c4ff, 0.2, 1.8, [0, 0.55, -0.4]));
      return f => {
        // It breathes out a ring of sound now and then, out past its wings.
        const cry = f.act(11, 6, 2.4);
        calls.forEach((call, i) => call.set(cry >= 0 ? Math.min(1, cry * 1.2 - i * 0.25) || -1 : -1, 0.5));
        piece.turn(flight, Math.sin(f.t * 0.9) * 0.04, 0, Math.sin(f.c * 0.5) * 0.04);
        piece.turn(train, Math.sin(f.t * 0.8) * 0.06, 0, Math.sin(f.c * 0.5) * 0.03);
      };
    },
  });
  return behindForm(front);
}

export const BAT_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCloaked, 3: buildAssassin, 4: buildNightGuardian };
