import * as THREE from "three";

import { buildPhoenix } from "../hatchlings";
import { group, mesh } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { beakMouth, birdFoot, feathers, foldedWing, hackles, openWing, trail } from "../souls/birdShape";
import { ball, stroke, tube, type V3 } from "../souls/foxShape";
import { COAT, COVERT, coatOf, crestOf, EMBER, FLAME, phoenixHead, quillsOf } from "../souls/phoenixLook";
import { phys, std } from "../outfitKit";
import { calmFor } from "./eyes";
import { energy, type FormPiece } from "./crystal";
import { bladeCut, brilliantCut, collar, cutStone, gold, growthCut, inlay, mirrored, rim, setGem, stone, type Bend, type V2 } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned, type Head, type Tail } from "./kit";

/* =========================================================
   The phoenix's forms (Chi, 2026-12-12): 炎翼騎士 → 日輪鳳凰.
   Fire that is reborn: every form burns brighter than the last.

     0 寶寶   in the bottom of its egg on her head (hatchlings.ts)
     1 少年   火冠鳳凰: a longer crest, its first stones set at the foot of
              it, two long plumes behind it, each ending in a lit eye
     2 成年   棲環鳳凰: perched on top of her ring, its wings folded, its
              tail of fire falling past the ring
     3 完全體 炎翼騎士: beside her, in feathers of red-hot stone set in gold,
              a blade that waves as a flame does, a sun for a shield
     4 究極體 日輪鳳凰: behind her, its wings raised so that their feathers
              are the sun's rays, a long train of fire, an eye in each plume

   Made finer (Chi, 2026-12-15: 照這個水準做, after the fox): one coat of small
   feathers with its fire showing between them, every long feather a feather
   (souls/birdShape.ts), its armour its own: plates cut as feathers, heated
   red, never the others' breastplate. Nothing floats beside it: the sun that
   hung behind the last form is its own wings now.
   ========================================================= */

const SIDES = [-1, 1] as const;
const both = (lines: ReadonlyArray<readonly V2[]>) => [...lines, ...lines.map(line => line.map(([x, y]) => [-x, y] as const))];

/** Red-hot: orange where the light comes out of it, nearly black a long way in. */
const redHot = (lit = 1) => stone(0xff5a12, 0x4c0800, { lit });
/** Its heart, and the stones about it. */
const sunStone = () => stone(0xffb428, 0xd03800, { lit: 1.25 });
/** Legs of warm horn, dark claws. */
const legOf = () => phys(0xd98a24, { roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
const clawOf = () => std(0x2a140c, 0.1, 0.3);

type Fire = { whenStill(put: () => void): void };
/** Its fire breathes, brighter with joy; still, it is as it was built. */
function breathes(piece: Fire, quills: THREE.MeshStandardMaterial) {
  const rest = quills.emissiveIntensity;
  piece.whenStill(() => { quills.emissiveIntensity = rest; });
  return (f: { t: number; joy: number; night: number }) => { quills.emissiveIntensity = rest * (1 + Math.sin(f.t * 2.3) * 0.12 + Math.sin(f.t * 5.1) * 0.06 + f.night * 0.25 + f.joy * 0.7); };
}

/** Its head on a form, as `formLife` takes one. */
function headOf(stage: 2 | 3 | 4, scale: number, place: V3, dress: (colour: number) => THREE.Material, quills: THREE.Material, crest: Parameters<typeof crestOf>[3]): Head & { crest: Tail[]; crown: V3; on: (x: number, y: number) => number } {
  const made = phoenixHead(stage, dress, calmFor(stage)), { look } = made;
  // Lines of light from the corner of each eye, out and up: two on the grown ones, longer with each.
  const light = energy(0xff9a2c, 1.5), on = (x: number, y: number): V3 => [x, y, made.face(x, y) + 0.008], long = [0.09, 0.12, 0.13][stage - 2];
  for (const side of SIDES) {
    look.head.add(stroke(light, [on(side * 0.262, 0.11), on(side * (0.262 + long * 0.45), 0.145), on(side * (0.262 + long * 0.8), 0.2)], 0.0085));
    if (stage > 2) look.head.add(stroke(light, [on(side * 0.215, -0.02), on(side * 0.27, 0.0), on(side * 0.315, 0.05)], 0.0065));
  }
  const face = group(look.group);
  face.scale.setScalar(scale);
  face.position.set(...place);
  return { look, mouth: beakMouth(made.lower), face, crest: crestOf(look.head, made.crown, quills, crest), crown: made.crown, on: made.face };
}

// ----------------------------------------------------------- its armour

/** The outline of a plate cut as a feather: its quill at the top, its point at the foot. */
const featherOutline = (w: number, h: number): V2[] => mirrored([[0, h * 0.3], [w * 0.32, h * 0.26], [w * 0.5, h * 0.06], [w * 0.46, -h * 0.28], [w * 0.22, -h * 0.58], [0, -h * 0.7]]);

/** A feather of red-hot stone in a gold setting, a quill of gold down it. */
function featherPlate(w: number, h: number, jewel: THREE.Material, metal: THREE.Material, bend?: Bend, barbs = false) {
  const outline = featherOutline(w, h), thick = w * 0.17, edge = Math.min(w * 0.065, 0.011);
  const over = thick * 0.86;
  return group(
    mesh(cutStone(outline, thick, { bend, middle: [0, -h * 0.1], cuts: [[0.78, 0.7], [0.3, 1]] }), jewel),
    mesh(rim(outline, edge, edge * 1.25, bend, true), metal),
    mesh(inlay([[0, h * 0.24], [w * 0.015, -h * 0.1], [0, -h * 0.56]], edge * 0.62, edge * 0.75, { bend, lift: over, steps: 4 }), metal),
    ...(barbs ? both([[[0, -h * 0.02], [w * 0.16, -h * 0.12], [w * 0.28, -h * 0.28]], [[0, h * 0.12], [w * 0.18, h * 0.04], [w * 0.33, -h * 0.08]]]).map(line => mesh(inlay(line, edge * 0.42, edge * 0.5, { bend, lift: over * 0.8, steps: 3 }), metal)) : []),
  );
}

/** A small sun: a stone, and flames of gold round it. */
function sunGem(r: number, jewel: THREE.Material, metal: THREE.Material, rays = 10) {
  return group(
    setGem(r, jewel, metal, { sides: 10, claws: 5 }),
    ...Array.from({ length: rays }, (_, i) => {
      const a = (i / rays) * Math.PI * 2, long = i % 2 ? 0.62 : 0.95;
      const s = Math.sin(a), c = Math.cos(a), on = (far: number, aside: number): V2 => [s * far * r + c * aside * r, c * far * r - s * aside * r];
      return mesh(inlay([on(1.12, 0), on(1.12 + long * 0.5, 0.16), on(1.12 + long, 0)], r * 0.17, r * 0.16, { steps: 3 }), metal);
    }),
  );
}

// ------------------------------------------------------------- 1 少年

/* 火冠鳳凰: its crest grown out, stones at the foot of it, two long plumes behind, each ending in a lit eye. */
function buildYoung(): FormPiece {
  const jewel = redHot(), metal = gold(), heart = sunStone();
  const roost = buildPhoenix(({ look, face, tail, flames, chick }) => {
    const [, y, z] = face.crown;
    // A sun at its brow, a flame of stone each side of it, out of gold.
    look.head.add(turned(at(sunGem(0.042, heart, metal, 8), 0, y - 0.085, face.face(0, y - 0.085) + 0.012), -0.5));
    for (const side of SIDES) look.head.add(turned(at(group(at(collar(0.03, 0.028, metal, 8), 0, -0.01, 0), mesh(growthCut(0.028, 0.19, side + 3), jewel)), side * 0.115, y - 0.045, z + 0.1), -0.32, 0, -side * 0.42));
    tail.push(...SIDES.map(side => trail(chick, flames, { length: 0.74, width: 0.125, stops: FLAME, point: 0.4, eye: true, seed: 20 + side, segments: 12 }, [side * 0.03, 0.005, -0.205], -side * 1.0, -side * 0.75, side, { lean: -0.25, wave: 0.05 })));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(roost);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 棲環鳳凰: perched on top of her ring, its wings folded, its tail of fire falling past the ring. */
function buildPerched(): FormPiece {
  const dress = coatOf({ scale: 0.034 }), quills = quillsOf(0.5), jewel = redHot(), metal = gold(), heart = sunStone();
  const main = dress(COAT.main), throat = dress(COAT.throat), horn = legOf(), claw = clawOf();
  // Upright on the ring, its breast to the top of her, its back running down into its tail.
  const body = group(
    tube(main, [[-0.25, 0.13, -0.01], [-0.12, 0.23, 0], [0.04, 0.32, 0.01], [0.13, 0.47, 0.03], [0.17, 0.62, 0.05]], [0.06, 0.165, 0.195, 0.135, 0.12], 16, 10),
    ball(main, [0.01, 0.31, 0.02], [0.2, 0.185, 0.185]),
    tube(throat, [[0.08, 0.2, 0.06], [0.15, 0.32, 0.07], [0.19, 0.46, 0.08], [0.2, 0.58, 0.09]], [0.11, 0.145, 0.11, 0.09], 10, 8),
    ...SIDES.map(side => ball(main, [0.02, 0.17, side * 0.085 + 0.01], [0.085, 0.11, 0.075])),
  );
  const face = headOf(2, 0.42, [0.19, 0.68, 0.085], dress, quills, { count: 5, long: 0.82, wide: 0.15, fan: 0.17, lean: -0.75 });
  face.face.rotation.y = 0.5;
  const UP = [0, 0.04, 0.02] as const, DOWN = [0.02, -0.05, 0.05] as const;
  face.look.group.position.set(...UP);
  // Its wings along its flanks: the near one turned to the reader, the far one away.
  const folded = ([-1, 1] as const).map(side => {
    const wing = foldedWing({ span: 0.6, side, quills, flight: FLAME, coverts: COVERT, coat: main });
    const pivot = group(side < 0 ? wing : turned(group(wing), 0, Math.PI));
    pivot.position.set(0.085, 0.43, side * -0.165);
    pivot.rotation.set(side * 0.06, -side * 0.14, 0.2);
    return pivot;
  });
  // A collar of three feathers of stone on its breast, the sun at their meeting.
  const gorget = turned(at(group(
    ...[[-0.062, -0.018, -0.36], [0.062, -0.018, 0.36]].map(([x, y, a]) => turned(at(featherPlate(0.085, 0.15, jewel, metal, { x: 0.12, y: 0.2 }), x, y, -0.012), 0, 0, a)),
    at(featherPlate(0.1, 0.19, jewel, metal, { x: 0.12, y: 0.2 }, true), 0, -0.03, 0),
    at(sunGem(0.03, heart, metal, 8), 0, 0.035, 0.028),
  ), 0.245, 0.39, 0.185), -0.12, 0.62, 0.02);
  // Its feet, holding on.
  const feet = [0.075, -0.045].map((x, i) => {
    const foot = birdFoot(horn, claw, 0.105, [0.0, 0.14, -0.01], 0.35);
    foot.position.set(x, -0.005, i ? -0.03 : 0.06);
    foot.rotation.set(0, 0.5, 0);
    return foot;
  });
  const front = group(body, ...folded, face.face, gorget, ...feet);
  // A stone at its brow, its crest rising behind.
  face.look.head.add(turned(at(sunGem(0.036, heart, metal, 8), 0, face.crown[1] - 0.13, face.on(0, face.crown[1] - 0.13) + 0.01), -0.55));
  // Its tail: five tongues of flame, and three long plumes past the ring, an eye in each.
  const tails = [
    ...[-2, -1, 0, 1, 2].map(i => trail(front, quills, { length: 0.66 - Math.abs(i) * 0.06, width: 0.105, stops: FLAME, point: 0.7, seed: i + 5, segments: 10 }, [-0.22, 0.15 + i * 0.012, i * 0.018], Math.PI / 2 + 0.62 + i * 0.13, 0.3, i * 1.1, { wave: 0.06, yaw: 0.1 })),
    ...[-1, 0, 1].map(i => trail(front, quills, { length: 1.22 - Math.abs(i) * 0.12, width: 0.17, stops: FLAME, point: 0.3, eye: true, seed: i + 12, segments: 15 }, [-0.23, 0.14 + i * 0.014, -0.03 + i * 0.02], Math.PI / 2 + 0.72 + i * 0.26, 0.42 + i * 0.14, i * 1.6 + 2, { wave: 0.07 })),
  ];
  finerSkin(front);
  formLife(front, {
    seed: 171, head: face, up: UP, down: DOWN, tilt: 0.1, body, tails: [...tails, ...face.crest],
    lights: [{ at: [0.3, 0.42, 0.26], colour: EMBER, size: 0.24, base: 0.5 }],
    more: piece => {
      const burn = breathes(piece, quills);
      return f => {
        // A shake of its folded wings now and then, and the fire breathes.
        const flick = Math.max(0, Math.sin(f.t * 0.8 + 1) - 0.92) * 6;
        folded.forEach((wing, i) => piece.turn(wing, 0, 0, flick * 0.2 * (i ? 1.1 : 1) + f.joy * (0.25 + Math.sin(f.t * 22) * 0.12)));
        burn(f);
      };
    },
  });
  return ringForm(front, 98, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 炎翼騎士: beside her, feathers of red-hot stone for armour, a blade that waves, a sun for a shield, its wings half open. */
function buildFlameKnight(): FormPiece {
  const dress = coatOf({ scale: 0.025 }), quills = quillsOf(0.6), jewel = redHot(1.05), metal = gold(), heart = sunStone();
  const light = energy(0xff8a2a, 1.9);
  const main = dress(COAT.main), throat = dress(COAT.throat), horn = legOf(), claw = clawOf();
  const grip = std(0x3a120c, 0.1, 0.6);

  // Legs: feathered to the hock, horn below it, a greave of one feather on each, a stone at the knee.
  const legs = group(...SIDES.flatMap(side => {
    const hock: V3 = [side * 0.16, 0.4, -0.03];
    const foot = birdFoot(horn, claw, 0.15, [side * 0.0, 0.365, -0.09]);
    foot.position.set(side * 0.165, 0.035, 0.06);
    foot.rotation.y = side * 0.16;
    return [
      tube(main, [[side * 0.1, 0.82, 0], [side * 0.15, 0.66, 0.045], [side * 0.16, 0.5, 0.03], hock], [0.13, 0.135, 0.085, 0.05], 10, 8),
      foot,
      turned(at(featherPlate(0.095, 0.2, jewel, metal, { x: 0.07 }), side * 0.165, 0.27, 0.035), 0.28, 0, 0),
      turned(at(setGem(0.026, heart, metal, { sides: 8 }), side * 0.162, 0.47, 0.115), -0.1),
    ];
  }));

  // A deep keel of a breast, a slight waist, a long neck.
  const torso = group(
    tube(main, [[0, 0.72, -0.03], [0, 0.88, 0], [0, 1.06, 0.015], [0, 1.2, 0]], [0.16, 0.165, 0.215, 0.16], 12, 10),
    ball(main, [0, 0.8, -0.05], [0.185, 0.15, 0.17]),
    ball(main, [0, 1.07, 0.02], [0.24, 0.2, 0.19]),
    ...SIDES.map(side => ball(main, [side * 0.225, 1.165, -0.005], [0.1, 0.1, 0.1])),
    tube(throat, [[0, 1.2, 0.1], [0, 1.34, 0.065], [0, 1.5, 0.08]], [0.09, 0.075, 0.07], 7, 8),
    tube(main, [[0, 1.16, 0], [0, 1.34, -0.005], [0, 1.54, 0.035]], [0.175, 0.13, 0.12], 8, 9),
  );
  // Feathers of stone, three rows lapped down its breast, the sun at the top of them.
  const breast: Array<readonly [x: number, y: number, w: number, h: number, out: number]> = [
    [-0.06, 0.885, 0.115, 0.18, 0.0], [0.06, 0.885, 0.115, 0.18, 0.0],
    [-0.13, 0.985, 0.135, 0.21, 0.004], [0, 0.955, 0.145, 0.23, 0.014], [0.13, 0.985, 0.135, 0.21, 0.004],
    [-0.078, 1.095, 0.155, 0.22, 0.022], [0.078, 1.095, 0.155, 0.22, 0.022],
  ];
  const onBreast = (x: number) => 0.262 - x * x * 2.9;
  const plates = breast.map(([x, y, w, h, out]) => turned(at(featherPlate(w, h, jewel, metal, { x: 0.14, y: 0.3 }, x === 0 || y > 1), x, y, onBreast(x) + out - (y < 0.9 ? 0.03 : 0)), y < 0.9 ? 0.16 : 0.02, x * 3.4, x * 1.4));
  const body = group(torso, ...plates, at(sunGem(0.05, heart, metal, 12), 0, 1.115, 0.322),
    hackles({ at: [0, 1.24, 0.0], wide: [0.15, 0, 0.15], rows: [
      { up: -0.03, out: 1.22, length: 0.22, width: 0.09, count: 12, tip: 0.7, stops: FLAME },
      { up: 0.06, out: 1.0, length: 0.18, width: 0.08, count: 10, tip: 0.55, stops: COVERT },
    ], round: 2.4 }, quills));

  // Its arms: feathered, a vambrace on each, a pauldron of feathers of stone, a hand of talons.
  const arms = SIDES.map(side => {
    const wrist: V3 = [0, -0.395, 0.1];
    const pauldron = turned(group(
      ...[[0.062, -0.06, 0.5], [-0.062, -0.06, -0.5], [0, -0.085, 0]].map(([x, y, a], i) => turned(at(featherPlate(0.115, 0.2, jewel, metal, { x: 0.1, y: 0.14 }, i === 2), x, y, i === 2 ? 0.012 : 0), 0, 0, a)),
      ...[[0.052, 0.02, 0.62], [-0.052, 0.02, -0.62], [0, 0.0, 0]].map(([x, y, a], i) => turned(at(featherPlate(0.1, 0.16, jewel, metal, { x: 0.09, y: 0.12 }), x, y, 0.028 + (i === 2 ? 0.014 : 0)), 0, 0, a)),
      at(setGem(0.024, heart, metal, { sides: 8 }), 0, 0.035, 0.062),
    ), 0.2, side * 0.95, 0);
    pauldron.position.set(side * 0.045, 0.03, 0.062);
    const hand = birdFoot(horn, claw, 0.07, undefined, 0.75);
    hand.position.set(0, -0.44, 0.125);
    hand.rotation.set(0.9, 0, 0);
    // Feathers off its forearm, as a sleeve.
    const sleeve = turned(at(feathers([0, 1, 2, 3].map(i => ({ from: [0, -i * 0.055, 0] as V3, angle: -1.05 + i * 0.1, length: 0.24 - i * 0.025, width: 0.075, stops: COVERT, point: 0.5, rows: 5, seed: i + side * 9 })), quills, 1), side * 0.02, -0.17, 0), 0, side > 0 ? 0.5 : Math.PI - 0.5, 0);
    const arm = group(
      tube(main, [[-side * 0.09, 0.02, 0], [0, -0.03, 0], [0, -0.15, 0.002], [0, -0.26, 0.015]], [0.07, 0.078, 0.062, 0.052], 10, 8),
      tube(main, [[0, -0.26, 0.015], [0, -0.33, 0.055], wrist], [0.052, 0.048, 0.03], 6, 8),
      hand, sleeve,
      turned(at(featherPlate(0.082, 0.16, jewel, metal, { x: 0.06 }), 0, -0.315, 0.108), -0.78),
      pauldron,
    );
    arm.position.set(side * 0.31, 1.165, 0.0);
    arm.rotation.z = side * 0.2;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  // A blade that waves as a flame does, a line of fire down the hollow of it, its guard two wings of gold.
  const wave = (t: number) => Math.sin(t * Math.PI * 3.4) * 0.02 * (0.35 + t * 0.65);
  const guardWing = (side: number, k: number) => mesh(inlay([[side * 0.012, 0.004 * k], [side * 0.07, 0.012 - k * 0.014], [side * (0.12 - k * 0.02), 0.058 - k * 0.026]], 0.013, 0.016, { steps: 6 }), metal);
  const steps = Array.from({ length: 12 }, (_, i) => i / 12);
  const sword = group(
    at(mesh(bladeCut(0.88, steps.map(t => [t, (0.044 - t * 0.02) * (1 + 0.22 * Math.sin(t * Math.PI * 6.8 + 0.6))] as const), 0.014, 0.2, wave), jewel), 0, 0.03, 0),
    ...[1, -1].map(z => at(mesh(bladeCut(0.72, steps.slice(0, 10).map(t => [t, 0.0045 - t * 0.0025] as const), 0.003, 0.2, t => wave(t * 0.82)), light), 0, 0.045, z * 0.0075)),
    ...SIDES.flatMap(side => [guardWing(side, 0), guardWing(side, 1), turned(guardWing(side, 0), 0, Math.PI)]),
    at(setGem(0.023, heart, metal, { sides: 8 }), 0, 0.006, 0.016),
    mesh(new THREE.LatheGeometry([[0.0001, -0.162], [0.016, -0.158], [0.0135, -0.145], [0.0165, -0.13], [0.0135, -0.115], [0.0165, -0.1], [0.0135, -0.085], [0.0165, -0.07], [0.0135, -0.055], [0.0165, -0.04], [0.013, -0.02], [0.017, 0.01]].map(([r, y]) => new THREE.Vector2(r, y)), 8), grip),
    turned(at(mesh(brilliantCut(0.02, 8), heart), 0, -0.172, 0), Math.PI / 2),
  );
  sword.position.set(0, -0.475, 0.165);
  sword.rotation.set(0.5, 0, 0.35);
  swordArm.add(sword);
  // Its shield is a sun: a disc of stone in gold, twelve flames bent round it one way, a heart of light.
  const round = (r: number, n = 18): V2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r] as const; });
  const bend = { x: 0.5, y: 0.5 };
  const shield = group(
    mesh(cutStone(round(0.172), 0.04, { bend, cuts: [[0.8, 0.7], [0.44, 1]] }), jewel),
    mesh(rim(round(0.172, 24), 0.012, 0.018, bend), metal),
    ...Array.from({ length: 12 }, (_, i) => {
      const k = i % 2 ? 0.72 : 1, ray: V2[] = [[-0.032, 0], [0.032, 0], [0.04 * k, 0.045 * k], [0.018 * k, 0.085 * k], [0.03 * k, 0.135 * k], [-0.008, 0.096 * k], [-0.026, 0.05 * k]];
      return turned(group(at(group(mesh(cutStone(ray, 0.016, { cuts: [[0.7, 0.8], [0.3, 1]] }), i % 2 ? metal : jewel), ...(i % 2 ? [] : [mesh(rim(ray, 0.0042, 0.007, undefined, true), metal)])), 0, 0.168, -0.026)), 0, 0, (i / 12) * Math.PI * 2);
    }),
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2, turn = (r: number, b: number): V2 => [Math.sin(a + b) * r, Math.cos(a + b) * r];
      return mesh(inlay([turn(0.062, 0), turn(0.1, 0.22), turn(0.148, 0.2)], 0.006, 0.008, { bend, lift: 0.034, steps: 6 }), metal);
    }),
    at(sunGem(0.044, heart, metal, 8), 0, 0, 0.044),
  );
  shield.position.set(0.05, -0.34, 0.215);
  shield.rotation.set(0, 0.35, -0.04);
  shieldArm.add(shield);

  // Its head in a helm that is feathers too: a brow of gold with the sun at it, two wings swept back, its crest of flame rising through.
  const face = headOf(3, 0.66, [0, 1.6, 0.05], dress, quills, { count: 7, long: 0.95, wide: 0.17, fan: 0.15, lean: -0.78 });
  const { head } = face.look, [, crownY] = face.crown;
  const brow = mirrored([[0, 0.12], [0.07, 0.1], [0.16, 0.125], [0.27, 0.11], [0.2, 0.03], [0.1, -0.005], [0.045, -0.06], [0, -0.135]]);
  const browBend = { x: 0.36, y: 0.44 };
  head.add(turned(at(group(
    mesh(cutStone(brow, 0.034, { bend: browBend, cuts: [[0.8, 0.66], [0.4, 1]] }), jewel),
    mesh(rim(brow, 0.0105, 0.013, browBend), metal),
    ...both([[[0.05, -0.02], [0.12, 0.045], [0.22, 0.085]]]).map(line => mesh(inlay(line, 0.0058, 0.007, { bend: browBend, lift: 0.028, steps: 6 }), metal)),
    at(sunGem(0.036, heart, metal, 8), 0, 0.02, 0.036),
  ), 0, crownY - 0.15, face.on(0, crownY - 0.15) + 0.016), -0.52));
  for (const side of SIDES) head.add(...[0, 1, 2].map(i => turned(at(featherPlate(0.1 - i * 0.012, 0.34 - i * 0.07, i === 1 ? metal : jewel, metal), side * (0.325 - i * 0.008), 0.2 - i * 0.07, 0.02 - i * 0.02), 0.25, side * 1.05, side * (Math.PI - 0.95 + i * 0.2))));
  face.face.rotation.y = 0.3;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);

  // Wings half open at its back.
  const wings = SIDES.map(side => {
    const wing = openWing({ span: 0.92, side, quills, flight: FLAME, coverts: COVERT, coat: main, up: 0.5, point: 0.55 });
    const pivot = group(wing);
    pivot.position.set(side * 0.12, 1.12, -0.13);
    pivot.rotation.set(0, side * 0.42, side * 0.16);
    return pivot;
  });
  const front = group(legs, body, ...arms, face.face, ...wings);
  // A train of fire from under its wings, falling behind it, an eye in the two longest.
  const tails = [-2, -1, 0, 1, 2].map(i => trail(front, quills, { length: 0.82 - Math.abs(i) * 0.04, width: i % 2 ? 0.17 : 0.11, stops: FLAME, point: 0.6, eye: !!(i % 2), seed: i + 8, segments: 11 }, [i * 0.035, 0.76, -0.16], Math.PI + i * 0.42, i * 0.16, i * 1.2, { lean: 0.42, wave: 0.07 }));
  finerSkin(front);
  formLife(front, {
    seed: 173, head: face, up: UP, down: DOWN, body, swordArm, shieldArm, weapon: sword,
    tails: [...tails, ...face.crest],
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.6, joy: 0.35 })),
    lights: [{ at: [0, 1.1, 0.34], colour: EMBER, size: 0.32, base: 0.6 }],
    more: piece => breathes(piece, quills),
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 日輪鳳凰: behind her, its wings raised so that their feathers are the rays of the sun, its train of fire about it. */
function buildSunWheel(): FormPiece {
  const dress = coatOf({ scale: 0.022, lit: 0.6 }), quills = quillsOf(0.75), jewel = redHot(1.1), metal = gold(0xf0b44c), heart = sunStone();
  const main = dress(COAT.main), throat = dress(COAT.throat), horn = legOf(), claw = clawOf();
  const neck: V3 = [-0.13, 1.15, 0.33];
  // A deep keel, thighs under it, and a neck that goes up in the long S a crane's does.
  const flesh = [
    ball(main, [0, 0.14, 0.05], [0.335, 0.34, 0.36]),
    tube(main, [[0, -0.56, -0.32], [0, -0.3, -0.16], [0, 0.04, 0], [0, 0.34, 0.05]], [0.13, 0.245, 0.305, 0.28], 12, 10),
    tube(main, [[0, 0.32, 0.07], [0.04, 0.6, 0.14], [-0.02, 0.84, 0.08], [-0.1, 1.03, 0.14], [-0.13, 1.16, 0.27]], [0.285, 0.2, 0.162, 0.15, 0.155], 18, 10),
    tube(throat, [[0.02, 0.66, 0.2], [-0.03, 0.85, 0.155], [-0.1, 1.04, 0.215]], [0.12, 0.1, 0.095], 10, 9),
    ...SIDES.flatMap(side => [
      ball(main, [side * 0.27, 0.3, -0.04], [0.15, 0.2, 0.17]),
      tube(main, [[side * 0.17, -0.2, 0.06], [side * 0.22, -0.44, 0.14], [side * 0.22, -0.62, 0.08]], [0.2, 0.15, 0.065], 9, 9),
    ]),
  ];
  const feet = SIDES.map(side => {
    const foot = birdFoot(horn, claw, 0.26, [0, 0.4, -0.06]);
    foot.position.set(side * 0.22, -1.03, 0.16);
    foot.rotation.y = side * 0.2;
    return foot;
  });
  // A collar of feathers of stone, the longest at its breast, the sun set over them.
  const necklace = [-3, -2, -1, 1, 2, 3, 0].map(i => {
    const a = i * 0.3, k = [1.45, 1.2, 1, 0.82][Math.abs(i)];
    return turned(at(featherPlate(0.125 * k, 0.235 * k, jewel, metal, { x: 0.22, y: 0.36 }, Math.abs(i) < 2), Math.sin(a) * 0.31, 0.2 - Math.cos(a) * 0.12, 0.475 - Math.abs(i) * 0.05 + (i ? 0 : 0.014)), 0.06, i * 0.26, i * 0.27);
  });
  const core = at(sunGem(0.08, heart, metal, 14), 0, 0.14, 0.53);
  // Its neck feathers fall over its breast and shoulders, three rows of them.
  const mane = hackles({ at: [0.02, 0.44, 0.09], wide: [0.25, 0, 0.23], rows: [
    { up: -0.06, out: 1.24, length: 0.42, width: 0.15, count: 13, tip: 0.5, stops: FLAME },
    { up: 0.07, out: 1.04, length: 0.36, width: 0.135, count: 12, tip: 0.55, stops: FLAME },
    { up: 0.2, out: 0.82, length: 0.3, width: 0.11, count: 11, tip: 0.5, stops: COVERT },
  ], round: 2.5 }, quills);
  const shoulders = SIDES.map(side => turned(at(group(...[[0.085, -0.06, 0.5], [-0.085, -0.06, -0.5], [0, -0.1, 0]].map(([x, y, t], i) => turned(at(featherPlate(0.17, 0.32, jewel, metal, { x: 0.17, y: 0.26 }, i === 2), x, y, i === 2 ? 0.02 : 0), 0, 0, t)), at(setGem(0.036, heart, metal, { sides: 8 }), 0, 0.04, 0.05)), side * 0.375, 0.33, 0.14), -0.08, side * 1.02, side * 0.1));
  const bands = SIDES.map(side => at(collar(0.052, 0.07, metal, 12), side * 0.22, -0.72, 0.09));
  const body = group(...flesh, ...feet, mane, ...necklace, core, ...shoulders, ...bands);

  const face = headOf(4, 0.84, neck, dress, quills, { count: 9, long: 1.02, wide: 0.17, fan: 0.15, lean: -0.62 });
  const { head } = face.look, [, crownY] = face.crown;
  // A crown of flames of stone, five out of a band of gold, the sun before them.
  const band = mirrored([[0, 0.05], [0.12, 0.045], [0.24, 0.02], [0.23, -0.02], [0.12, -0.012], [0, -0.05]]);
  head.add(
    turned(at(group(mesh(cutStone(band, 0.026, { bend: { x: 0.3 }, cuts: [[0.8, 0.7], [0.5, 1]] }), jewel), mesh(rim(band, 0.011, 0.014, { x: 0.3 }), metal), at(sunGem(0.04, heart, metal, 10), 0, 0.005, 0.034)), 0, crownY - 0.12, face.on(0, crownY - 0.12) + 0.01), -0.5),
    ...[-2, -1, 0, 1, 2].map(i => turned(at(group(at(collar(0.031, 0.03, metal, 8), 0, -0.012, 0), mesh(bladeCut(0.34 - Math.abs(i) * 0.075, [[0, 0.02], [0.22, 0.038], [0.45, 0.026], [0.68, 0.024], [0.86, 0.011]], 0.02, 0.2, t => Math.sin(t * 5.2) * 0.014 * (i < 0 ? -1 : 1)), jewel)), i * 0.088, crownY - 0.035 - i * i * 0.014, 0.165 - i * i * 0.02), -0.22, 0, -i * 0.22)),
  );
  face.face.rotation.y = 0.26;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);

  // Its wings raised: the fan of their feathers is the sun.
  const wings = SIDES.map(side => {
    const wing = openWing({ span: 1.72, side, quills, flight: FLAME, coverts: COVERT, coat: main, up: 1.22, point: 0.6, hand: 12, arm: 11 });
    const pivot = group(wing);
    pivot.position.set(side * 0.14, 0.3, -0.22);
    pivot.rotation.set(-0.06, side * 0.16, side * 0.12);
    return pivot;
  });
  const front = group(body, face.face, ...wings);
  // Its train, swept out low to either side and up at its ends, an eye in every other plume.
  const tails = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].map(i => {
    const side = Math.sign(i), far = Math.abs(i) - 1, eye = far % 2 === 0;
    return trail(front, quills, { length: (eye ? 1.5 : 1.18) - far * 0.07, width: eye ? 0.22 : 0.15, stops: FLAME, point: 0.6, eye, seed: i + 7, segments: 11 }, [side * (0.05 + far * 0.018), -0.5 + far * 0.03, -0.36 - (eye ? 0 : 0.05)], -side * (2.5 - far * 0.2), side * (0.62 - far * 0.05), i * 0.9, { lean: 0.08, wave: 0.05 });
  });
  const under = [-2, -1, 0, 1, 2].map(i => trail(front, quills, { length: 0.62, width: 0.15, stops: FLAME, point: 0.7, seed: i + 30, segments: 9 }, [i * 0.05, -0.5, -0.33], Math.PI - i * 0.4, -i * 0.12, i * 1.3, { lean: 0.35, wave: 0.06 }));
  finerSkin(front);
  formLife(front, {
    seed: 177, head: face, up: UP, down: DOWN, body,
    tails: [...tails, ...under, ...face.crest],
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.07, speed: 0.4, joy: 0.28 })),
    lights: [{ at: [0, 0.2, 0.68], colour: 0xffb050, size: 0.6, base: 0.7 }, { parent: head, at: [0, crownY + 0.12, 0.2], colour: 0xffc070, size: 0.5, base: 0.4 }],
    orbit: { geometry: shapes.octahedron(0.016, 0), material: energy(0xffa040, 1.8), count: 9, r: 1.2, y: 0.5, z: 0.1, speed: 0.2, size: 1, tilt: 0.6, colour: EMBER },
    more: piece => breathes(piece, quills),
  });
  return behindForm(front);
}

export const PHOENIX_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildPerched, 3: buildFlameKnight, 4: buildSunWheel };
