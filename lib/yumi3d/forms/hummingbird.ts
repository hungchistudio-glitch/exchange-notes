import * as THREE from "three";

import { buildHummingbird } from "../companions";
import { group, mesh, phys, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { type FormPiece } from "./crystal";
import {
  at, behindForm, besideForm, core, crown, formLife, head, helm, kitOf, ringForm, shield, sized, thrusters, turned, warrior,
  weapon, wings, type Colours, type Head, type Kit, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The hummingbird's forms (Chi, 2026-12-12): 噴射騎士 → 千翼守護.
   Quick and jewelled: the faster it goes, the more it shines.

     0 寶寶   at the flower pinned to her (companions.ts)
     1 少年   寶石蜂鳥: its bill crystal, two streamers in its tail
     2 成年   棲枝蜂鳥: perched on her ring, its jewel wings folded, a core
              at its chest
     3 完全體 噴射騎士: beside her, a helm and a visor, its bill a rapier, a
              round shield, jets on its back
     4 究極體 千翼守護: behind her, four wings of jewelled light that leave
              afterimages, a crown of flowers
   ========================================================= */

const COLOURS: Colours = { body: 0x1f9a6b, pale: 0xe8fff4, dark: 0x0f5a3e, crystal: 0xff9ad6, glow: 0xff4fa8, core: 0xfff0f8, iris: 0xffbf2a };

const PLUMAGE = { skin: { kind: "feather" as const, flow: [0, -1, -0.3] as const } };
/** Its throat, ruby and changing as it turns. */
const gorgetOf = () => real(phys(0xe0245e, { roughness: 0.15, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, metalness: 0.3 }), PLUMAGE);
/** Its back, emerald and changing as it turns. */
const backOf = (k: Kit) => real(phys(k.c.body, { roughness: 0.25, clearcoat: 0.9, iridescence: 1, iridescenceIOR: 1.8, metalness: 0.25 }), PLUMAGE);

/** A tail streamer from the origin along +X, `length` long, ending in a crystal racket. */
function streamer(k: Kit, length: number, droop: number, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [length * 0.4, -droop * 0.3, 0], [length * 0.8, -droop * 0.8, 0], [length, -droop, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const shaft = mesh(taperedTube(curve, t => 0.012 * (1 - t * 0.6), 16, 5), material);
  const racket = sized(mesh(new THREE.SphereGeometry(1, 10, 8), k.shell, length + 0.04, -droop - 0.01, 0), 0.06, 0.035, 0.012);
  return group(shaft, racket);
}

/**
 * Its face: a little round head, a ruby throat under its chin, and a long
 * crystal bill. A form turns to look at whoever comes up to it, so the bill
 * is angled down and a little aside (`billDown`, `billSide`): pointed
 * straight at the reader it was a stub, read as a tongue.
 */
function birdHead(k: Kit, scale: number, place: V3, o: { visor?: boolean; bill?: number; billDown?: number; billSide?: number } = {}): Head & { bill: THREE.Mesh } {
  let bill: THREE.Mesh | null = null;
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.085, wide: 1.05 }, {
    // A small round skull running forward into its bill, eyes at the sides.
    skull: [0.92, 0.9, 1], snout: [{ at: [0, -0.06, 0.34], size: [0.2, 0.18, 0.28] }], eyesAt: [0.31, 0.08],
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.16, 0.5], mouthSize: 0.05,
    dress(look) {
      look.head.scale.set(1, 0.96, 1.02);
      // Its gorget: the plumage of its throat itself gone ruby, part of its one skin. Anything laid under its bill read as lips.
      const throat = sized(mesh(new THREE.SphereGeometry(0.5, 18, 12), gorgetOf(), 0, -0.2, 0.05), 0.74, 0.56, 0.84);
      // Its bill, crystal from the root to its fine point, on a pivot at its root.
      const length = o.bill ?? 0.8;
      bill = mesh(new THREE.ConeGeometry(0.045, length, 10), k.shell, 0, 0, length / 2);
      bill.rotation.x = Math.PI / 2;
      const root = mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 16), k.trim);
      const pivot = group(bill, root);
      pivot.position.set(0, -0.08, 0.6);
      pivot.rotation.set(o.billDown ?? 0.35, o.billSide ?? 0, 0);
      look.head.add(throat, pivot);
    },
  });
  return { ...made, bill: bill! };
}

/** A wing folded along its back: three jewelled vanes, root at the origin, lying along -X. */
function foldedWing(k: Kit, back: THREE.Material, length: number) {
  const vanes = [0, 1, 2].map(i => {
    const vane = sized(mesh(new THREE.SphereGeometry(1, 12, 6), i === 0 ? back : k.clear, -length * (0.45 + i * 0.06), -i * 0.025, -i * 0.012), length * (0.5 - i * 0.06), 0.06 - i * 0.012, 0.016);
    vane.rotation.z = 0.12 + i * 0.07;
    return vane;
  });
  const lines = [0, 1, 2].map(i => mesh(new THREE.CylinderGeometry(0.004, 0.004, length * 0.8, 4), k.light, -length * 0.46, 0.012 - i * 0.03, 0.02));
  for (const line of lines) line.rotation.z = Math.PI / 2 + 0.12;
  return group(...vanes, ...lines);
}

// ------------------------------------------------------------- 1 少年

/* 寶石蜂鳥: its bill crystal, two streamers in its tail. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const bird = buildHummingbird(({ bill, fan }) => {
    bill.material = k.shell;
    const tail = backOf(k);
    // Two long streamers, each ending in a crystal racket (a racket-tail's).
    fan.add(...[-1, 1].map(side => {
      const one = streamer(k, 0.2, 0.03, tail);
      one.scale.setScalar(1.1);
      one.position.set(0.1, 0, side * 0.012);
      one.rotation.y = side * 0.22;
      return one;
    }));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(bird);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 棲枝蜂鳥: perched on her ring, its jewel wings folded, a core at its chest. */
function buildPerched(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const back = backOf(k);
  const body = sized(mesh(new THREE.SphereGeometry(0.2, 24, 16), back, 0, 0.3, 0), 1.25, 1, 0.92);
  body.rotation.z = -0.55;
  const belly = sized(mesh(new THREE.SphereGeometry(0.18, 18, 12), k.pale, 0.04, 0.27, 0.05), 1.05, 0.95, 0.85);
  belly.rotation.z = -0.55;
  const face = birdHead(k, 0.32, [0.16, 0.52, 0.06], { bill: 0.85, billDown: 0.25 });
  face.face.rotation.y = 0.75;
  const UP = [0.02, 0.04, 0.02] as const, DOWN = [0.03, -0.03, 0.04] as const;
  face.look.group.position.set(...UP);
  const folded = [-1, 1].map(side => {
    const wing = foldedWing(k, back, 0.5);
    wing.position.set(0.02, 0.38, side * 0.17);
    wing.rotation.set(side * 0.12, side * 0.2, 0.75);
    return wing;
  });
  // Its tail, then the streamers falling past the ring toward the reader.
  const tail = group(...[-2, -1, 0, 1, 2].map(i => {
    const feather = sized(mesh(new THREE.SphereGeometry(1, 10, 6), i % 2 ? gorgetOf() : back, -0.12, 0, 0), 0.14, 0.02, 0.04);
    return turned(group(feather), 0, i * 0.18, 0);
  }));
  tail.position.set(-0.2, 0.17, 0);
  tail.rotation.z = 0.9;
  const streamers = [-1, 1].map(side => {
    const one = streamer(k, 0.62, 0.22, back);
    one.position.set(-0.26, 0.1, side * 0.03 + 0.04);
    one.rotation.set(0, Math.PI + side * 0.18, 0.9);
    return one;
  });
  // Its feet, holding on.
  const feet = [-1, 1].map(side => group(...[-1, 0, 1].map(i => turned(mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.07, 5), k.dark, i * 0.02, 0.03, side * 0.05 + 0.02), 0.4 * side, 0, i * 0.4))));
  const heart = at(core(k, 0.03), 0.12, 0.34, 0.17);
  const front = group(body, belly, ...folded, tail, ...streamers, ...feet, face.face, heart);
  formLife(front, {
    seed: 121, head: face, up: UP, down: DOWN, tilt: 0.1, body,
    lights: [{ at: [0.12, 0.34, 0.22], colour: k.c.glow, size: 0.24, base: 0.55 }],
    more: piece => f => {
      // A twitch of its folded wings, and its streamers stirred.
      const flick = Math.max(0, Math.sin(f.t * 0.9 + 1) - 0.92) * 6;
      folded.forEach((wing, i) => piece.turn(wing, 0, 0, flick * 0.18 * (i ? 1 : 1.1)));
      streamers.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.4 + i * 1.7) * 0.08, 0, Math.sin(f.t * 1.1 + i) * 0.06));
      piece.turn(tail, 0, Math.sin(f.t * 1.7) * 0.06 * (1 + f.joy * 3), 0);
    },
  });
  return ringForm(front, 104, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 噴射騎士: beside her, helm and visor, its bill a rapier, a round shield, jets on its back. */
function buildJetKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const rapier = weapon("rapier", k);
  const round = shield("round", k, 0.25);
  const back = backOf(k);
  const w = warrior(k, { stance: "bird", lower: "legs", weapon: rapier.object, shield: round, hands: k.dark, front: k.pale, torso: back, limbMaterial: back, slim: 0.92 });
  const face = birdHead(k, 0.52, [w.neck[0], w.neck[1] - 0.04, w.neck[2]], { visor: true, bill: 0.95, billDown: 0.8, billSide: 0.35 });
  helm(k, face.look.head, ["visor"]);
  // Turned a little toward her, so its bill is seen for what it is, not end on.
  face.face.rotation.y = 0.5;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const jet = thrusters(k, w.back);
  // A short fan of a tail under the jets, and a ruby throat-plate on its chest.
  const tail = group(...[-2, -1, 0, 1, 2].map(i => turned(group(sized(mesh(new THREE.SphereGeometry(1, 10, 6), i % 2 ? gorgetOf() : back, 0, -0.16, 0), 0.04, 0.16, 0.015)), 0, 0, i * 0.22)));
  tail.position.set(w.back[0], w.back[1] - 0.36, w.back[2] - 0.04);
  tail.rotation.x = -0.5;
  w.front.add(face.face, ...jet.parts, tail);
  formLife(w.front, {
    seed: 123, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: rapier.object, limbs: w.limbs,
    jets: jet.jets.map(p => ({ at: p, colour: k.c.glow, size: 0.22 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.3, base: 0.65 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xffd6ec, size: 0.36, base: 0.5 }],
    more: piece => f => piece.turn(tail, 0, 0, Math.sin(f.t * 2.2) * 0.05 * (1 + f.joy * 4)),
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 千翼守護: behind her, four wings of jewelled light, each with its afterimages, a crown of flowers. */
function buildThousandWings(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "bird", tall: 0.9, chest: backOf(k), ruff: k.pale, mane: false });
  // Its gorget runs from its chin down its neck, over a white breast; ruby all down its front looked striped.
  body.add(sized(mesh(new THREE.SphereGeometry(1, 16, 12), gorgetOf(), -0.08, 0.86, 0.24), 0.2, 0.3, 0.16));
  // Its tail: a fan of feathers under it, and the two long rackets it has had since it was grown.
  const green = backOf(k), ruby = gorgetOf();
  const fan = group(...[-2, -1, 0, 1, 2].map(i => turned(group(sized(mesh(new THREE.SphereGeometry(1, 10, 6), i % 2 ? ruby : green, 0, -0.34, 0), 0.085, 0.36, 0.028)), 0.25, 0, i * 0.24)));
  fan.position.set(0.07, -0.86, -0.42);
  const rackets = [-1, 1].map(side => {
    const one = streamer(k, 0.72, -0.16, green);
    one.scale.setScalar(1.7);
    one.position.set(0.07 + side * 0.04, -0.9, -0.5);
    one.rotation.set(0, side < 0 ? Math.PI : 0, -0.3);
    return one;
  });
  body.add(fan, ...rackets);
  const face = birdHead(k, 0.76, neck, { bill: 1.15, billDown: 0.16, billSide: 0.1 });
  face.look.head.add(crown("flower", k));
  face.face.rotation.y = 0.45;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // Two pairs of wings, the upper the greater; they beat, a hummingbird's.
  const upper = wings("jewel", k, { at: [0, 0.75, -0.3], span: 1.55, spread: 0.35, back: 0.25, tilt: 0.25 });
  const lower = wings("jewel", k, { at: [0, 0.35, -0.35], span: 1.15, spread: 0.12, back: 0.3, tilt: -0.3 });
  for (const w of lower) w.pivot.rotation.z = -w.side * 0.55;
  // Where each wing has just been: two faint copies at either end of its beat.
  const ghost = phys(COLOURS.crystal, { roughness: 0.2, transparent: true, opacity: 0.16, depthWrite: false, emissive: k.c.glow, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  const after = [...upper, ...lower].flatMap(w => [-1, 1].map(end => {
    const copy = w.pivot.clone(true);
    copy.traverse(child => { if ((child as THREE.Mesh).isMesh) (child as THREE.Mesh).material = ghost; });
    copy.rotation.x += end * 0.32;
    copy.position.z -= 0.04;
    return copy;
  }));
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const front = group(...after, ...[...upper, ...lower].map(w => w.pivot), body, heart, face.face);
  formLife(front, {
    seed: 127, head: face, up: UP, down: DOWN, body,
    beats: [...upper.map(w => ({ pivot: w.pivot, side: w.side, amp: 0.16, hz: 2.6 })), ...lower.map(w => ({ pivot: w.pivot, side: w.side, amp: 0.13, hz: 2.9 }))],
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xffe0f0, size: 0.7, base: 0.85 }],
    more: piece => f => {
      // The afterimages breathe with the beat, brighter as it goes faster with joy.
      after.forEach((copy, i) => piece.size(copy, 1 + Math.sin(f.t * 5.2 + i) * 0.03 + f.joy * 0.04));
    },
  });
  return behindForm(front);
}

export const HUMMINGBIRD_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildPerched, 3: buildJetKnight, 4: buildThousandWings };
