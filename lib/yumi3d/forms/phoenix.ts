import * as THREE from "three";

import { along, mapped } from "../companions";
import { buildPhoenix } from "../hatchlings";
import { group, mesh, phys, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { TAU } from "../souls/soul";
import { litCrystal, type FormPiece } from "./crystal";
import {
  addTail, at, behindForm, besideForm, core, crown, formLife, head, helm, kitOf, ringForm, shield, sized, turned, warrior, weapon,
  wings, type Colours, type Head, type Kit, type Tail, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The phoenix's forms (Chi, 2026-12-12): 炎翼騎士 → 日輪鳳凰.
   Fire that is reborn: every form burns brighter than the last.

     0 寶寶   in the bottom of its egg on her head (hatchlings.ts)
     1 少年   火冠鳳凰: a crown of crystal flame in its crest, two long
              plumes behind it, each ending in a lit eye
     2 成年   棲環鳳凰: perched on top of her ring, its wings folded, its
              tail of fire falling past the ring
     3 完全體 炎翼騎士: beside her, a fire-crested helm and a visor, a
              crystal blade, a sun for a shield, wings of flame
     4 究極體 日輪鳳凰: behind her, flame wings spread wide before a
              crystal sun, a crown of flame
   ========================================================= */

const COLOURS: Colours = { body: 0xf2662c, pale: 0xffd27a, dark: 0xc03a10, crystal: 0xffe08a, glow: 0xff7a1a, core: 0xfff6d8, iris: 0xffb52e };

const PLUMAGE = { skin: { kind: "feather" as const, flow: [0, -1, -0.3] as const } };
const redOf = () => real(phys(COLOURS.body, { roughness: 0.42, clearcoat: 0.5, sheen: 1, sheenColor: 0xffb070 }), PLUMAGE);
const goldOf = () => real(phys(COLOURS.pale, { roughness: 0.4, clearcoat: 0.5, sheen: 1, sheenColor: 0xfff0c0 }), PLUMAGE);
/** Fire, root to tip: ember red, flame, gold, white-hot. Lit by its own colours. */
function fireOf(hot = 0.6) {
  const m = mapped(phys(0xffffff, { roughness: 0.5 }), along([[0, 0xc03a10], [0.42, 0xf2662c], [0.78, 0xffb52e], [1, 0xffeeb0]]));
  m.emissiveMap = m.map;
  m.emissive.set(0xffffff);
  m.emissiveIntensity = hot;
  return m;
}
/** The fire breathes, brighter with joy; still, it is as it was built. */
function breathes(piece: { whenStill(put: () => void): void }, fire: THREE.MeshStandardMaterial) {
  const rest = fire.emissiveIntensity;
  piece.whenStill(() => { fire.emissiveIntensity = rest; });
  return (f: { t: number; joy: number }) => { fire.emissiveIntensity = rest + Math.sin(f.t * 9) * 0.06 + Math.sin(f.t * 14.3) * 0.05 + f.joy * 0.4; };
}
/** Its beak, warm gold and glossy. */
const beakOf = () => phys(0xf5a623, { roughness: 0.22, clearcoat: 1, metalness: 0.35 });

/**
 * Its face: round, a gold mask from its eyes back, and a short hooked
 * beak angled down (pointed at the reader, a beak is only a point). A crest
 * of fire tendrils sweeps up and back from its brow.
 */
function birdHead(k: Kit, scale: number, place: V3, fire: THREE.Material, o: { visor?: boolean; crest?: number; flames?: number } = {}): Head & { crest: Tail[] } {
  const crest: Tail[] = [];
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.09, wide: 1.06 }, {
    skull: [0.96, 0.92, 1], snout: [{ at: [0, -0.06, 0.32], size: [0.22, 0.2, 0.24] }], eyesAt: [0.3, 0.09],
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.2, 0.46], mouthSize: 0.05,
    dress(look) {
      const beak = beakOf();
      const upper = mesh(new THREE.ConeGeometry(0.1, 0.3, 14), beak, 0, 0, 0.15);
      upper.rotation.x = Math.PI / 2;
      upper.scale.set(1, 1, 0.75);
      // Its hook: the tip bent down over the lower half.
      const hook = turned(mesh(new THREE.ConeGeometry(0.034, 0.1, 10), beak, 0, -0.03, 0.3), Math.PI / 2 + 1.1);
      const lower = sized(mesh(new THREE.ConeGeometry(0.07, 0.18, 12), beak, 0, -0.05, 0.1), 1, 1, 0.6);
      lower.rotation.x = Math.PI / 2 + 0.15;
      const pivot = group(upper, hook, lower);
      pivot.position.set(0, -0.07, 0.5);
      pivot.rotation.x = 0.5;
      // A gold mask from each eye back toward its crest, the way a flame leans.
      const mask = [-1, 1].map(side => turned(sized(mesh(new THREE.SphereGeometry(1, 12, 8), k.pale, side * 0.36, 0.14, 0.26), 0.2, 0.05, 0.08), 0, side * 0.7, side * 0.35));
      look.head.add(pivot, ...mask);
      const n = o.flames ?? 5;
      for (let i = 0; i < n; i += 1) {
        const u = i - (n - 1) / 2;
        crest.push(addTail(look.head, fire, (o.crest ?? 0.55) * (1 - Math.abs(u) * 0.12), (t: number) => 0.055 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)) + 0.004, [u * 0.07, 0.4, 0.05 - Math.abs(u) * 0.03], -u * 0.28, -0.25, i * 1.3, { lean: -0.75, wave: 0.12, segments: 12, around: 8 }));
      }
    },
  });
  return { ...made, crest };
}

/** A tail plume from the origin, back along -Z, rising at its end into a lit crystal eye. */
function plume(k: Kit, fire: THREE.Material, length: number, side: number) {
  const points: V3[] = [[0, 0, 0], [side * 0.05, -0.04, -length * 0.3], [side * 0.1, -0.06, -length * 0.62], [side * 0.14, 0, -length * 0.88], [side * 0.15, 0.07, -length]];
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const shaft = mesh(taperedTube(curve, t => 0.016 * (1 - t * 0.55), 18, 6), fire);
  const eye = at(turned(litCrystal(0.03, 0.09, k.shell, k.heart), 0.9, 0, 0), side * 0.15, 0.07, -length);
  return group(shaft, eye);
}

/** A wing folded along its back: red, gold, then fire, root at the origin, lying along -X. */
function foldedWing(k: Kit, red: THREE.Material, gold: THREE.Material, fire: THREE.Material, length: number) {
  return group(...[red, gold, fire].map((material, i) => {
    const vane = sized(mesh(new THREE.SphereGeometry(1, 12, 6), material, -length * (0.45 + i * 0.07), -i * 0.03, -i * 0.014), length * (0.5 - i * 0.04), 0.07 - i * 0.012, 0.02);
    vane.rotation.z = 0.12 + i * 0.08;
    return vane;
  }), ...[0, 1].map(i => turned(mesh(new THREE.CylinderGeometry(0.004, 0.004, length * 0.8, 4), k.light, -length * 0.46, 0.01 - i * 0.035, 0.024), 0, 0, Math.PI / 2 + 0.12)));
}

// ------------------------------------------------------------- 1 少年

/* 火冠鳳凰: a crown of crystal flame in its crest, two long plumes behind, each ending in a lit eye. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const roost = buildPhoenix(({ chick, flames }) => {
    // Three shards of crystal flame at the foot of its crest, leaning back.
    chick.add(...[-1, 0, 1].map(i => at(turned(litCrystal(0.02 - Math.abs(i) * 0.005, 0.12 - Math.abs(i) * 0.03, k.shell, k.heart), -0.35, 0, -i * 0.45), i * 0.03, 0.18, 0.05)));
    // Its gold mask, back from each eye.
    chick.add(...[-1, 1].map(side => turned(sized(mesh(new THREE.SphereGeometry(1, 10, 6), k.pale, side * 0.12, 0.085, 0.13), 0.045, 0.011, 0.02), 0, side * 0.6, side * 0.3)));
    // Two plumes behind, over the rim of its cup, rising at their lit eyes.
    chick.add(...[-1, 1].map(side => at(plume(k, flames, 0.42, side), side * 0.03, 0, -0.17)));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(roost);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 棲環鳳凰: perched on top of her ring, its wings folded, its tail of fire falling past the ring. */
function buildPerched(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const red = redOf(), gold = goldOf(), fire = fireOf(0.55);
  const body = sized(mesh(new THREE.SphereGeometry(0.21, 24, 16), red, 0, 0.3, 0), 1.25, 1, 0.92);
  body.rotation.z = -0.5;
  const breast = sized(mesh(new THREE.SphereGeometry(0.19, 18, 12), gold, 0.05, 0.27, 0.05), 1.05, 0.95, 0.85);
  breast.rotation.z = -0.5;
  const face = birdHead(k, 0.34, [0.17, 0.55, 0.06], fire, { crest: 0.6 });
  face.face.rotation.y = 0.7;
  const UP = [0.02, 0.04, 0.02] as const, DOWN = [0.03, -0.03, 0.04] as const;
  face.look.group.position.set(...UP);
  const folded = [-1, 1].map(side => {
    const wing = foldedWing(k, red, gold, fire, 0.52);
    wing.position.set(0.03, 0.39, side * 0.18);
    wing.rotation.set(side * 0.12, side * 0.2, 0.7);
    return wing;
  });
  // Its tail: five tongues of fire from under its wings, falling past the ring.
  const front = group(body, breast, ...folded, face.face);
  const tails = [-2, -1, 0, 1, 2].map(i => addTail(front, fire, 0.85 - Math.abs(i) * 0.1, (t: number) => 0.05 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)) + 0.004, [-0.2, 0.2, i * 0.03], Math.PI / 2 + 0.75 + i * 0.1, 0.35, i * 1.1, { lean: i * 0.12, wave: 0.1, segments: 16, around: 8 }));
  // Its feet, holding on.
  const feet = [-1, 1].map(side => group(...[-1, 0, 1].map(i => turned(mesh(new THREE.CylinderGeometry(0.009, 0.006, 0.075, 5), beakOf(), i * 0.02, 0.03, side * 0.05 + 0.02), 0.4 * side, 0, i * 0.4))));
  const heart = at(core(k, 0.032), 0.13, 0.34, 0.17);
  front.add(...feet, heart);
  formLife(front, {
    seed: 171, head: face, up: UP, down: DOWN, tilt: 0.1, body, tails: [...tails, ...face.crest],
    lights: [{ at: [0.13, 0.34, 0.22], colour: k.c.glow, size: 0.26, base: 0.55 }],
    orbit: { geometry: new THREE.OctahedronGeometry(0.012, 0), material: k.light, count: 5, r: 0.42, y: 0.42, z: 0, speed: 0.35, size: 0.12, tilt: 0.4, colour: k.c.glow },
    more: piece => {
      const burn = breathes(piece, fire);
      return f => {
        // A shake of its folded wings now and then, and the fire breathes.
        const flick = Math.max(0, Math.sin(f.t * 0.8 + 1) - 0.92) * 6;
        folded.forEach((wing, i) => piece.turn(wing, 0, 0, flick * 0.2 * (i ? 1 : 1.1)));
        burn(f);
      };
    },
  });
  return ringForm(front, 98, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 炎翼騎士: beside her, a fire-crested helm and a visor, a crystal blade, a sun for a shield, wings of flame. */
function buildFlameKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const red = redOf(), gold = goldOf(), fire = fireOf(0.6);
  const blade = weapon("sword", k);
  const sun = shield("sun", k, 0.27);
  const w = warrior(k, { stance: "bird", lower: "legs", weapon: blade.object, shield: sun, hands: k.dark, front: gold, torso: red, limbMaterial: red, slim: 0.92 });
  const face = birdHead(k, 0.52, [w.neck[0], w.neck[1] - 0.04, w.neck[2]], fire, { visor: true, crest: 0.7 });
  helm(k, face.look.head, ["cap", "visor"]);
  face.face.rotation.y = 0.35;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = wings("flame", k, { at: [w.back[0], w.back[1] + 0.12, w.back[2]], span: 0.95, spread: 0.15, back: 0.45 });
  // A train of fire from under its wings, falling behind it.
  const tails = [-1, 0, 1].map(i => addTail(w.front, fire, 0.75 - Math.abs(i) * 0.1, (t: number) => 0.05 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)) + 0.004, [i * 0.08, w.back[1] - 0.42, w.back[2] - 0.04], Math.PI + i * 0.35, 0.2, i * 1.2, { lean: 0.55, wave: 0.12, segments: 16, around: 8 }));
  w.front.add(face.face, ...back.map(b => b.pivot));
  formLife(w.front, {
    seed: 173, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: blade.object, limbs: w.limbs,
    tails: [...tails, ...face.crest],
    wings: back.map(b => ({ ...b, amp: 0.16, speed: 0.6, joy: 0.45 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.65 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xfff0c8, size: 0.36, base: 0.5 }],
    more: piece => breathes(piece, fire),
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 日輪鳳凰: behind her, flame wings spread wide before a crystal sun, a crown of flame. */
function buildSunWheel(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const red = redOf(), gold = goldOf(), fire = fireOf(0.7);
  const { body, neck, heartAt } = guardian(k, { build: "bird", tall: 0.96, chest: red, ruff: gold, mane: false });
  const face = birdHead(k, 0.76, neck, fire, { crest: 0.75, flames: 7 });
  face.look.head.add(crown("flame", k));
  face.face.rotation.y = 0.3;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  const spread = wings("flame", k, { at: [0, 0.65, -0.3], span: 2.1, spread: 0.3, back: 0.2, tilt: 0.15 });
  // The crystal sun behind: a ring, a disc of light, and rays of crystal turning slowly round.
  // Faint, so on the pale page it is a sun and not a white-out behind her.
  const glowDisc = phys(COLOURS.pale, { roughness: 0.3, transparent: true, opacity: 0.14, depthWrite: false, emissive: k.c.glow, emissiveIntensity: 0.3, side: THREE.DoubleSide });
  const disc = mesh(new THREE.CircleGeometry(0.86, 48), glowDisc);
  const rim = mesh(new THREE.TorusGeometry(0.88, 0.028, 8, 64), k.shell);
  const inner = mesh(new THREE.TorusGeometry(0.62, 0.012, 6, 48), k.trim);
  const rays = group(...Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * TAU;
    return at(turned(litCrystal(i % 2 ? 0.028 : 0.04, i % 2 ? 0.2 : 0.32, k.shell, k.heart), 0, 0, a - Math.PI / 2), Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0);
  }));
  const sun = group(disc, rim, inner, rays);
  sun.position.set(0, 0.9, -0.75);
  // Its train: seven tongues of fire fanned out low on either side.
  const tails = [-3, -2, -1, 0, 1, 2, 3].map(i => addTail(body, fire, 1.25 - Math.abs(i) * 0.08, (t: number) => 0.075 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)) + 0.005, [i * 0.07, -0.35, -0.3], Math.PI + i * 0.32, -i * 0.08, i * 0.9, { lean: 0.5, wave: 0.12, segments: 18, around: 8 }));
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const front = group(sun, ...spread.map(w => w.pivot), body, heart, face.face);
  formLife(front, {
    seed: 177, head: face, up: UP, down: DOWN, body,
    tails: [...tails, ...face.crest],
    wings: spread.map(w => ({ ...w, amp: 0.12, speed: 0.4, joy: 0.35 })),
    spin: [{ part: rays, speed: 0.12, axis: "z" }],
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xfff0c8, size: 0.75, base: 0.85 }],
    orbit: { geometry: new THREE.OctahedronGeometry(0.02, 0), material: k.light, count: 9, r: 1.45, y: 0.6, z: -0.1, speed: 0.2, size: 1, tilt: 0.5, colour: k.c.glow },
    more: piece => breathes(piece, fire),
  });
  return behindForm(front);
}

export const PHOENIX_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildPerched, 3: buildFlameKnight, 4: buildSunWheel };
