import { group } from "../outfitKit";
import { buildParrot } from "../parrot";
import { finerSkin } from "../skin";
import { birdFoot, feathers, foldedWing, hackles, openWing, trail, type Placed } from "../souls/birdShape";
import { ball, tube, type V3 } from "../souls/foxShape";
import { foldedPair } from "../souls/limbs";
import { surfaceOf } from "../souls/seaShape";
import { cast, edge, framed, gemStar, line, plate, SILVER, star, studs } from "../souls/silverShape";
import { beads, COVERT, CREST, drop, ENAMEL, featherPlate, FLIGHT, parrotDress, parrotHead, quillSword, scrollShield, sevenFeathers, speech, TONGUES, type ParrotDress, type ParrotHead } from "../souls/parrotShape";
import { type FormPiece } from "./crystal";
import { calmFor } from "./eyes";
import { collar, mirrored, type Bend } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, tipsOf, turned } from "./kit";

/* =========================================================
   The parrot's forms (Chi, 2026-12-12): 傳令騎士 → 七語守護.
   It carries words: the seven languages are the seven colours of its
   tail, and each form carries them further.

     0 寶寶   on her neck where a scarf goes, its seven feathers (parrot.ts)
     1 少年   冠羽鸚鵡: singing, its wings thrown up and its seven feathers
              open in half a rainbow, and all seven greetings to say
     2 成年   棲環鸚鵡: perched on her ring, its crest up, its seven
              feathers falling past the ring
     3 完全體 傳令騎士: beside her in feathers of silver, a drop of enamel in
              each of seven of them, a quill for a sword, a scroll of seven
              colours for a shield
     4 究極體 七語守護: behind her, its wings open, its seven feathers
              standing in a fan over it, a star at the end of each

   Made finer (Chi, 2026-12-15/16: 照這個水準做 · 神 白銀與星光): its shape is
   souls/parrotShape.ts, its silver souls/silverShape.ts. The seven feathers
   are what it is known by, so they are what grows.
   ========================================================= */

const SIDES = [-1, 1] as const;

/** Its tongues of light breathe one after another, brighter with joy; still, they are as they were built. */
function sevenLit(piece: { whenStill(put: () => void): void }, d: ParrotDress) {
  const rest = d.tongues.map(one => one.emissiveIntensity);
  piece.whenStill(() => d.tongues.forEach((one, i) => { one.emissiveIntensity = rest[i]; }));
  return (f: { t: number; joy: number; night: number }) => d.tongues.forEach((one, i) => { one.emissiveIntensity = rest[i] * (1 + Math.max(0, Math.sin(f.t * 0.9 - i * 0.7)) ** 3 * (0.5 + f.night * 0.7) + f.joy * (0.5 + 0.5 * Math.sin(f.t * 7 - i * 0.9))); });
}

/** A star let into its brow. */
function browStar(d: ParrotDress, face: ParrotHead, r: number, y = 0.27) {
  const p = face.on([0, y - 0.12, 0.1], [0, 0.5, 1], 0.9, 0.008);
  return turned(at(gemStar(r, d.metal, d.jewel), ...p), -0.45);
}

// ------------------------------------------------------------- 1 少年

/* 冠羽鸚鵡 (made again, Chi, 2026-12-25: 不應該有相似的進化): it sings, wings thrown up, swaying on its perch, its seven
   feathers open in half a rainbow under it; its crest up, a star on each shell, and all seven greetings to say. (Its
   shape and its soul are parrot.ts's still: it is the one that can say them.) */
function buildYoung(): FormPiece {
  const piece = buildParrot(({ d, head, bird }) => {
    const { head: skull } = head.look;
    head.ears.forEach((ear, i) => ear.add(turned(at(gemStar(0.11, d.metal, d.jewel), (i ? 1 : -1) * 0.125, 0.01, 0), 0, (i ? 1 : -1) * Math.PI / 2)));
    skull.add(browStar(d, head, 0.062));
    bird.rotation.z = -0.13;
  });
  piece.front.scale.multiplyScalar(1.08);
  return piece;
}

// ------------------------------------------------------------- 2 成年

/* 棲環鸚鵡: perched on her ring, its crest up, its seven feathers falling past the ring. */
function buildPerched(): FormPiece {
  const d = parrotDress({ scale: 0.034, metalScale: 0.014 });
  // Upright on the ring, round in the breast, its back running straight down into its tail.
  const flesh = [
    tube(d.main, [[-0.24, 0.1, -0.01], [-0.13, 0.2, 0], [0.0, 0.31, 0.01], [0.09, 0.45, 0.03], [0.13, 0.6, 0.05]], [0.06, 0.16, 0.205, 0.175, 0.15], 16, 10),
    tube(d.breast, [[0.085, 0.16, 0.06], [0.15, 0.3, 0.075], [0.18, 0.45, 0.08]], [0.11, 0.155, 0.135], 10, 8),
    ball(d.back, [-0.07, 0.36, -0.01], [0.15, 0.19, 0.16]),
    ...SIDES.map(side => ball(d.main, [0.04, 0.16, side * 0.085 + 0.01], [0.085, 0.1, 0.075])),
  ], on = surfaceOf(flesh);
  const face = parrotHead(2, d, { scale: 0.46, at: [0.15, 0.69, 0.07], calm: calmFor(2), count: 5, crest: 0.6, shells: "silver" });
  face.face.rotation.y = 0.5;
  const UP = [0, 0.04, 0.02] as const, DOWN = [0.02, -0.05, 0.05] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(browStar(d, face, 0.075));
  // Its wings along its flanks: the near one turned to the reader, the far one away.
  const folded = SIDES.map(side => {
    const wing = foldedWing({ span: 0.56, side, quills: d.quills, flight: FLIGHT, coverts: COVERT, coat: d.back, point: 0.25 });
    const pivot = group(side < 0 ? wing : turned(group(wing), 0, Math.PI));
    pivot.position.set(0.06, 0.45, side * -0.178);
    pivot.rotation.set(side * 0.05, -side * 0.14, 0.12);
    return pivot;
  });
  // A bubble of speech on its breast, on a chain of silver and of the seven colours.
  const way: V3 = [0.5, 0.05, 0.86], pin = on([0.1, 0.36, 0.06], way, 0.6, 0.006);
  const locket = turned(at(speech(0.15, d, { bend: { x: 0.16, y: 0.2 } }), ...pin), -0.1, 0.53, 0.02);
  const chain = beads(Array.from({ length: 15 }, (_, i) => { const u = i / 14 * 2 - 1, a = 0.53 + u * 1.25; return on([0.1, 0.535 - Math.cos(u * 1.5) * 0.115, 0.05], [Math.sin(a), 0, Math.cos(a)], 0.6, 0.008); }), 0.0165, d);
  const feet = [0.085, -0.03].map((x, i) => {
    const foot = birdFoot(d.leg, d.claw, 0.1, [0.0, 0.12, -0.01], 0.35);
    foot.position.set(x, -0.005, i ? -0.03 : 0.06);
    foot.rotation.set(0, 0.5, 0);
    return foot;
  });
  const front = group(...flesh, ...folded, face.face, locket, chain, ...feet);
  const tails = sevenFeathers(front, d, { from: [-0.24, 0.12, -0.01], turn: Math.PI / 2 + 0.98, fan: 0.115, length: 1.12, width: 0.15, apart: 0.012, step: 0.05, bend: 0.34, segments: 14, wave: 0.06 });
  const over = [-1, 0, 1].map(i => trail(front, d.quills, { length: 0.34 - Math.abs(i) * 0.04, width: 0.11, stops: CREST, point: 0.3, seed: i + 8, segments: 7 }, [-0.18, 0.18 + i * 0.016, 0.03 - Math.abs(i) * 0.01], Math.PI / 2 + 0.84 + i * 0.16, 0.16, i, { wave: 0.02 }));
  finerSkin(front);
  foldedPair(folded[0], folded[1]);
  formLife(front, {
    seed: 191, head: face, up: UP, down: DOWN, tilt: 0.12, body: group(), tails: [...tails, ...over, ...face.crest],
    lights: [{ at: [pin[0] + 0.08, pin[1], pin[2] + 0.1], colour: 0xc8b4ff, size: 0.22, base: 0.4 }],
    more: piece => {
      const lit = sevenLit(piece, d);
      return f => {
        // It bobs its head as a parrot does, and ruffles its wings now and then.
        piece.move(face.face, 0, Math.max(0, Math.sin(f.t * 2.6)) * 0.015 * f.awake, 0);
        const ruffle = Math.max(0, Math.sin(f.t * 0.7 + 2) - 0.93) * 7;
        folded.forEach((wing, i) => piece.turn(wing, 0, 0, ruffle * 0.14 * (i ? 1.1 : 1) + f.joy * (0.22 + Math.sin(f.t * 24) * 0.1)));
        lit(f);
      };
    },
  });
  return ringForm(front, 76, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 傳令騎士: beside her in feathers of silver, a quill for a sword, a scroll of seven colours for a shield, its wings half open. */
function buildHerald(): FormPiece {
  const d = parrotDress({ scale: 0.026, metalScale: 0.013 });
  // Legs: feathered to the hock, bare below it, a feather of silver on each.
  const legs = group(...SIDES.flatMap(side => {
    const foot = birdFoot(d.leg, d.claw, 0.15, [0, 0.34, -0.08], 0, true);
    foot.position.set(side * 0.165, 0.035, 0.06);
    foot.rotation.y = side * 0.16;
    return [
      tube(d.main, [[side * 0.1, 0.82, 0], [side * 0.15, 0.66, 0.045], [side * 0.16, 0.5, 0.03], [side * 0.16, 0.38, -0.02]], [0.13, 0.145, 0.095, 0.05], 10, 8),
      foot,
      turned(at(featherPlate(0.1, 0.19, d, { bend: { x: 0.07 } }), side * 0.165, 0.26, 0.035), 0.26, 0, 0),
      turned(at(star(0.04, d.metal), side * 0.162, 0.46, 0.125), -0.1),
    ];
  }));
  const trunk = [
    tube(d.main, [[0, 0.72, -0.03], [0, 0.88, 0], [0, 1.06, 0.01], [0, 1.2, 0]], [0.165, 0.18, 0.215, 0.165], 12, 10),
    ball(d.main, [0, 0.8, -0.05], [0.185, 0.15, 0.17]),
    ball(d.main, [0, 1.07, 0.02], [0.245, 0.2, 0.19]),
    ball(d.breast, [0, 0.86, 0.07], [0.14, 0.14, 0.115]),
    ball(d.back, [0, 1.05, -0.08], [0.21, 0.2, 0.14]),
    ...SIDES.map(side => ball(d.main, [side * 0.225, 1.165, -0.005], [0.1, 0.1, 0.1])),
  ], on = surfaceOf(trunk);
  const neck = tube(d.main, [[0, 1.16, 0], [0, 1.34, 0.0], [0, 1.5, 0.04]], [0.185, 0.155, 0.15], 8, 9);
  // Feathers of silver, three rows lapped down its breast: seven of them, a language's colour in each; a bubble of speech at the top.
  const breast: Array<readonly [x: number, y: number, w: number, h: number, out: number]> = [
    [-0.078, 0.872, 0.155, 0.21, 0.0], [0.078, 0.872, 0.155, 0.21, 0.0],
    [-0.158, 0.985, 0.17, 0.235, 0.008], [0, 0.95, 0.175, 0.25, 0.016], [0.158, 0.985, 0.17, 0.235, 0.008],
    [-0.118, 1.11, 0.19, 0.24, 0.024], [0.118, 1.11, 0.19, 0.24, 0.024],
  ], order = [1, 2, 0, 3, 6, 4, 5];
  const onBreast = (x: number) => 0.262 - x * x * 2.7;
  const plates = breast.map(([x, y, w, h, out], i) => turned(at(featherPlate(w, h, d, { bend: { x: 0.14, y: 0.3 }, colour: ENAMEL[order[i]] }), x, y, onBreast(x) + out - (y < 0.9 ? 0.03 : 0)), y < 0.9 ? 0.16 : 0.02, x * 3.4, x * 1.4));
  const badge = turned(at(speech(0.175, d, { bend: { x: 0.3 } }), 0, 1.13, 0.325), -0.06);
  const belt = beads(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 * 2 - 1) * 1.7; return on([0, 0.775, -0.01], [Math.sin(a), 0, Math.cos(a)], 0.5, 0.004); }), 0.0165, d);
  const skirt = [-1.3, 1.3, -0.45, 0.45].map(a => { const p = on([0, 0.74, -0.01], [Math.sin(a), 0, Math.cos(a)], 0.5, 0.012); return turned(at(featherPlate(0.12, 0.19, d, { bend: { x: 0.12, y: 0.3 }, plain: true }), p[0], p[1] - 0.035, p[2]), -0.12, a, 0); });
  const body = group(...trunk, neck, ...plates, badge, belt, ...skirt,
    hackles({ at: [0, 1.25, 0.01], wide: [0.17, 0, 0.16], rows: [
      { up: -0.03, out: 1.2, length: 0.2, width: 0.125, count: 12, tip: 0.72, stops: COVERT, point: 0.2 },
      { up: 0.07, out: 0.98, length: 0.18, width: 0.12, count: 10, tip: 0.55, stops: COVERT, point: 0.2 },
    ], round: 2.4 }, d.quills));

  const arms = SIDES.map(side => {
    const wrist: V3 = [0, -0.395, 0.1];
    const pauldron = turned(group(
      ...[[0.062, -0.06, 0.5], [-0.062, -0.06, -0.5], [0, -0.085, 0]].map(([x, y, a], i) => turned(at(featherPlate(0.135, 0.22, d, { bend: { x: 0.1, y: 0.14 }, under: i < 2 }), x, y, i === 2 ? 0.016 : 0), 0, 0, a)),
      at(gemStar(0.062, d.metal, d.jewel), 0, 0.02, 0.042),
    ), 0.2, side * 0.95, 0);
    pauldron.position.set(side * 0.045, 0.03, 0.062);
    const hand = birdFoot(d.leg, d.claw, 0.07, undefined, 0.75, true);
    hand.position.set(0, -0.44, 0.125);
    hand.rotation.set(0.9, 0, 0);
    const sleeve = turned(at(feathers([0, 1, 2, 3].map((i): Placed => ({ from: [0, -i * 0.055, 0], angle: -1.05 + i * 0.1, length: 0.23 - i * 0.025, width: 0.08, stops: COVERT, point: 0.2, rows: 5, seed: i + side * 9 })), d.quills, 1), side * 0.02, -0.17, 0), 0, side > 0 ? 0.5 : Math.PI - 0.5, 0);
    const arm = group(
      tube(d.main, [[-side * 0.09, 0.02, 0], [0, -0.03, 0], [0, -0.15, 0.002], [0, -0.26, 0.015]], [0.07, 0.08, 0.066, 0.056], 10, 8),
      tube(d.main, [[0, -0.26, 0.015], [0, -0.33, 0.055], wrist], [0.056, 0.05, 0.032], 6, 8),
      hand, sleeve,
      turned(at(featherPlate(0.085, 0.16, d, { bend: { x: 0.06 } }), 0, -0.315, 0.11), -0.78),
      pauldron,
    );
    arm.position.set(side * 0.31, 1.165, 0.0);
    arm.rotation.z = side * 0.2;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const quill = quillSword(1.0, d);
  quill.position.set(0, -0.47, 0.17);
  quill.rotation.set(0.1, 0.1, 0.3);
  swordArm.add(quill);
  const scroll = scrollShield(0.4, 0.46, d);
  scroll.position.set(0.08, -0.35, 0.22);
  scroll.rotation.set(-0.02, 0.32, -0.2);
  shieldArm.add(scroll);

  // Its helm: a brow of silver with a star at it, two wings swept back over its ears, its crest rising through.
  const face = parrotHead(3, d, { scale: 0.64, at: [0, 1.6, 0.06], calm: calmFor(3), count: 5, crest: 0.68, shells: "silver" }), { head } = face.look;
  const bend: Bend = { x: 0.36, y: 0.4 }, brow = mirrored([[0, 0.13], [0.09, 0.1], [0.19, 0.12], [0.31, 0.085], [0.2, 0.025], [0.1, 0.0], [0.04, -0.05], [0, -0.1]]), p = face.on([0, 0.16, 0.1], [0, 0.55, 1], 0.9, 0.012);
  head.add(turned(at(group(plate(brow, 0.03, d.metal, { bend }), edge(brow, 0.01, 0.014, d.metal, { bend, ridge: true }), ...SIDES.map(side => line([[side * 0.07, 0.035], [side * 0.15, 0.072], [side * 0.25, 0.08]], 0.008, 0.01, d.metal, { bend, lift: 0.026, steps: 4 })), at(gemStar(0.1, d.metal, d.jewel), 0, 0.02, 0.034)), ...p), -0.5));
  SIDES.forEach((side, i) => face.ears[i].add(...[0, 1].map(n => turned(at(featherPlate(0.105 - n * 0.012, 0.32 - n * 0.07, d, { plain: true, shade: n % 2 ? 0x9dabd6 : SILVER }), side * (0.075 - n * 0.012), 0.1 - n * 0.06, -0.06 - n * 0.02), 0.5, side * 1.15, side * (Math.PI - 0.7 + n * 0.22)))));
  face.face.rotation.y = 0.25;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);

  const wings = SIDES.map(side => {
    const pivot = group(openWing({ span: 0.9, side, quills: d.quills, flight: FLIGHT, coverts: COVERT, coat: d.back, up: 0.2, point: 0.25, hand: 7, arm: 6 }));
    pivot.position.set(side * 0.12, 1.12, -0.13);
    pivot.rotation.set(0, side * 0.4, side * 0.14);
    return pivot;
  });
  const front = group(legs, body, ...arms, face.face, ...wings);
  // Its seven feathers, a train behind it.
  const tails = sevenFeathers(front, d, { from: [0, 0.78, -0.17], turn: Math.PI, fan: 0.2, length: 0.82, width: 0.13, lean: 0.42, step: 0.03, segments: 11 });
  finerSkin(front);
  formLife(front, {
    seed: 193, head: face, up: UP, down: DOWN, body, swordArm, shieldArm, weapon: quill,
    tails: [...tails, ...face.crest],
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.6, joy: 0.35 })),
    lights: [{ at: [0, 1.12, 0.4], colour: 0xc8b4ff, size: 0.3, base: 0.45 }],
    more: piece => sevenLit(piece, d),
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 七語守護: behind her, its wings open, its seven feathers standing in a fan over it, a star at the end of each. */
function buildSevenTongues(): FormPiece {
  const d = parrotDress({ scale: 0.024, metalScale: 0.011, lit: 0.42, tailLit: 0.62 });
  const neck: V3 = [0, 1.06, 0.3];
  const trunk = [
    ball(d.main, [0, 0.12, 0.05], [0.345, 0.35, 0.36]),
    tube(d.main, [[0, -0.58, -0.32], [0, -0.3, -0.16], [0, 0.04, 0], [0, 0.34, 0.05]], [0.13, 0.255, 0.32, 0.29], 12, 10),
    tube(d.main, [[0, 0.32, 0.07], [0.03, 0.58, 0.14], [0.02, 0.82, 0.13], [0, 1.02, 0.2]], [0.295, 0.225, 0.195, 0.205], 16, 10),
    tube(d.breast, [[0, -0.2, 0.215], [0, 0.1, 0.265], [0.02, 0.45, 0.215], [0.02, 0.74, 0.2]], [0.18, 0.225, 0.172, 0.12], 12, 9),
    ball(d.back, [0, 0.34, -0.14], [0.27, 0.34, 0.2]),
    ...SIDES.flatMap(side => [
      ball(d.back, [side * 0.27, 0.3, -0.04], [0.155, 0.2, 0.17]),
      tube(d.main, [[side * 0.17, -0.2, 0.06], [side * 0.22, -0.44, 0.14], [side * 0.22, -0.62, 0.08]], [0.205, 0.155, 0.07], 9, 9),
    ]),
  ], on = surfaceOf(trunk);
  const feet = SIDES.map(side => {
    const foot = birdFoot(d.leg, d.claw, 0.26, [0, 0.4, -0.06]);
    foot.position.set(side * 0.22, -1.03, 0.16);
    foot.rotation.y = side * 0.2;
    return foot;
  });
  // Round its breast seven drops, a language's colour in each, hung in silver; a bubble of night at the middle of them.
  const heart: V3 = on([0, 0.16, 0.1], [0, 0.05, 1], 1, 0.02);
  const drops = TONGUES.map((_, i) => {
    const u = i - 3, a = u * 0.36, p = on([0, 0.2 + Math.abs(u) * 0.085, 0.06], [Math.sin(a), u ? -0.1 : -0.42, Math.cos(a)], 1, 0.016), k = 1 - Math.abs(u) * 0.09;
    return turned(at(group(featherPlate(0.16 * k, 0.28 * k, d, { bend: { x: 0.2, y: 0.36 } }), at(drop(0.052 * k, d, ENAMEL[i]), 0, -0.02, 0.03)), ...p), u ? -0.02 : 0.22, a * 0.94, a * 0.5);
  });
  const core = turned(at(group(speech(0.34, d, { bend: { x: 0.5, y: 0.8 }, seed: 12 })), heart[0], heart[1] + 0.07, heart[2] + 0.05), -0.04);
  const chain = studs(Array.from({ length: 23 }, (_, i) => { const a = (i / 22 * 2 - 1) * 2.1; return on([0.01, 0.62 - Math.cos(a * 0.7) * 0.2, 0.1], [Math.sin(a), 0, Math.cos(a)], 1, 0.012); }), 0.026, d.metal);
  const mane = hackles({ at: [0.02, 0.5, 0.1], wide: [0.27, 0, 0.24], rows: [
    { up: -0.06, out: 1.14, length: 0.36, width: 0.16, count: 12, tip: 0.46, stops: COVERT, point: 0.2 },
    { up: 0.1, out: 0.96, length: 0.33, width: 0.145, count: 12, tip: 0.46, stops: COVERT, point: 0.2 },
    { up: 0.28, out: 0.82, length: 0.3, width: 0.13, count: 11, tip: 0.4, stops: COVERT, point: 0.2 },
  ], round: 2.5, lean: 0.1 }, d.quills);
  const shoulders = SIDES.map(side => turned(at(group(
    ...[[0.085, -0.06, 0.5], [-0.085, -0.06, -0.5], [0, -0.1, 0]].map(([x, y, t], i) => turned(at(featherPlate(0.18, 0.32, d, { bend: { x: 0.17, y: 0.26 }, under: i < 2 }), x, y, i === 2 ? 0.02 : 0), 0, 0, t)),
    at(gemStar(0.1, d.metal, d.jewel), 0, 0.03, 0.05),
  ), side * 0.385, 0.33, 0.14), -0.08, side * 1.02, side * 0.1));
  const bands = SIDES.map(side => at(cast(collar(0.052, 0.07, d.metal, 10).geometry, d.metal), side * 0.22, -0.74, 0.09));
  const body = group(...trunk, ...feet, mane, ...drops, core, chain, ...shoulders, ...bands);

  const face = parrotHead(4, d, { scale: 0.86, at: neck, calm: calmFor(4), count: 7, crest: 0.8, shells: "silver" }), { head } = face.look;
  // A crown of seven rays of silver out of a band, a language's colour in each.
  const bend: Bend = { x: 0.34, y: 0.5 }, band = mirrored([[0, 0.045], [0.12, 0.04], [0.26, 0.03], [0.26, -0.015], [0.12, -0.022], [0, -0.06]]), p = face.on([0, 0.16, 0.1], [0, 0.62, 1], 0.9, 0.012);
  head.add(
    turned(at(group(plate(band, 0.026, d.metal, { bend }), edge(band, 0.01, 0.014, d.metal, { bend, ridge: true }), at(gemStar(0.115, d.metal, d.jewel), 0, 0.0, 0.034)), ...p), -0.55),
    ...TONGUES.map((_, i) => { const u = i - 3, a = u * 0.3, q = face.on([0, 0.2, 0.0], [Math.sin(a) * 0.9, 1.15 - Math.abs(u) * 0.12, 0.62 * Math.cos(a)], 1, -0.012), tall = 0.24 - Math.abs(u) * 0.03, ray = mirrored([[0, tall], [0.02, tall * 0.5], [0.034, tall * 0.2], [0.022, 0]]); return turned(at(group(plate(ray, 0.016, d.metal), at(framed(mirrored([[0, 0.05], [0.015, 0.016], [0.011, -0.014], [0, -0.024]]), 0.01, d.metal, { colour: ENAMEL[i], seed: i, wide: 0.006 }), 0, tall * 0.3, 0.014)), ...q), -0.2, a * 0.5, -a * 0.8); }),
  );
  face.face.rotation.y = 0.2;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);

  const wings = SIDES.map(side => {
    const pivot = group(openWing({ span: 1.5, side, quills: d.quills, flight: FLIGHT, coverts: COVERT, coat: d.back, up: -0.28, point: 0.25, hand: 10, arm: 9 }));
    pivot.position.set(side * 0.16, 0.3, -0.2);
    pivot.rotation.set(-0.04, side * 0.2, side * 0.02);
    return pivot;
  });
  // The seven, standing behind it like a hand of cards, rooted in a tuft of violet.
  const fan = group();
  fan.position.set(0, -0.32, -0.42);
  const tails = sevenFeathers(fan, d, { from: [0, 0, 0], turn: 0, fan: 0.27, length: 2.62, width: 0.36, apart: 0.03, step: 0.06, segments: 16, wave: 0.02, up: true });
  fan.add(feathers(Array.from({ length: 13 }, (_, i): Placed => { const u = i - 6; return { from: [u * 0.03, 0.02 - (i % 2) * 0.05, 0.02 + (i % 2) * 0.02], angle: Math.PI / 2 - u * 0.17, length: 0.72 - (i % 2) * 0.14, width: 0.2, stops: COVERT, point: 0.2, rows: 5, seed: i }; }), d.quills));
  // A star of silver at the end of each, a clear stone in it.
  const stars = tipsOf(fan, tails, () => gemStar(0.12, d.metal, d.jewel));
  const front = group(fan, body, face.face, ...wings);
  const under = [-2, -1, 0, 1, 2].map(i => trail(front, d.quills, { length: 0.5, width: 0.15, stops: CREST, point: 0.3, seed: i + 30, segments: 8 }, [i * 0.05, -0.52, -0.33], Math.PI + i * 0.3, i * 0.1, i * 1.3, { lean: 0.3, wave: 0.05 }));
  finerSkin(front);
  formLife(front, {
    seed: 197, head: face, up: UP, down: DOWN, body,
    tails: [...tails, ...under, ...face.crest], tips: stars,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.07, speed: 0.4, joy: 0.28 })),
    lights: [{ at: [core.position.x, core.position.y, core.position.z + 0.2], colour: 0xc8b4ff, size: 0.55, base: 0.5 }],
    more: piece => {
      const lit = sevenLit(piece, d);
      return f => {
        // The fan opens a little wider with joy and sways as a whole.
        piece.turn(fan, 0, 0, Math.sin(f.t * 0.5) * 0.03);
        piece.size(fan, 1 + f.joy * 0.05);
        lit(f);
      };
    },
  });
  return behindForm(front);
}

export const PARROT_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildPerched, 3: buildHerald, 4: buildSevenTongues };
