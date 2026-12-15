import * as THREE from "three";

import { group, mesh, phys, taperedTube } from "../outfitKit";
import { buildParrot, TONGUES } from "../parrot";
import { real } from "../realism";
import { litCrystal, type FormPiece } from "./crystal";
import {
  addTail, at, behindForm, besideForm, core, formLife, head, helm, kitOf, ringForm, shield, sized, tailMaterial, turned, warrior,
  tipsOf, weapon, wings, type Colours, type Head, type Kit, type Tail, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The parrot's forms (Chi, 2026-12-12): 傳令騎士 → 七語守護.
   It carries words: the seven languages are the seven colours of its
   tail, and each form carries them further.

     0 寶寶   on her neck where a scarf goes, its seven feathers (parrot.ts)
     1 少年   冠羽鸚鵡: a crest of crystal-tipped plumes, its tail grown,
              and all seven greetings to say
     2 成年   棲環鸚鵡: perched on her ring, its crest up, its seven
              feathers falling past the ring
     3 完全體 傳令騎士: beside her, a helm with a feathered crest and a
              visor, a quill for a sword, a scroll for a shield, crystal
              wings
     4 究極體 七語守護: behind her, seven long feathers fanned in the seven
              colours, crystal wings, a crest of light
   ========================================================= */

const COLOURS: Colours = { body: 0x8f7be8, pale: 0xf4f0ff, dark: 0x4f3fa8, crystal: 0xe6f4ff, glow: 0xa890ff, core: 0xfbf8ff, iris: 0xffb43c };

const PLUMAGE = { skin: { kind: "feather" as const, flow: [0, -1, -0.3] as const } };
const violetOf = () => real(phys(COLOURS.body, { roughness: 0.6, sheen: 0.6, sheenRoughness: 0.5, sheenColor: 0xcfc5ff }), PLUMAGE);
const creamOf = () => real(phys(0xfffaf0, { roughness: 0.7, sheen: 0.5, sheenColor: 0xfff4e0 }), PLUMAGE);
const honey = () => phys(0xf3b65c, { roughness: 0.28, clearcoat: 0.9 });
/** One of the seven feathers: its language's colour to a pale crystal tip. */
const featherOf = (colour: number) => tailMaterial([[0, colour], [0.8, colour], [0.94, 0xffffff], [1, COLOURS.crystal]], colour);
/** A long flat feather, thin at the root, wide in the middle, a soft point. */
const vane = (wide: number) => (t: number) => wide * (0.3 + 0.7 * Math.sin(Math.min(1, t / 0.62) * Math.PI * 0.5)) * (t > 0.82 ? Math.sqrt(Math.max(0.0006, 1 - ((t - 0.82) / 0.18) ** 2)) : 1);

/**
 * Its face: a cream mask, a violet crown, blue cere over a short honey beak
 * turned straight down, and a crest of plumes up and back, tipped in
 * crystal.
 */
function parrotHead(k: Kit, scale: number, place: V3, o: { visor?: boolean; crest?: number } = {}): Head & { crest: Tail[] } {
  const crest: Tail[] = [];
  const made = head(k, { fur: k.c.body, pale: 0xfffaf0, ears: "none", muzzle: 0, eye: 0.088, wide: 1.06 }, {
    eyesAt: [0.31, 0.08],
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.3, 0.42], mouthSize: 0.05,
    dress(look) {
      const mask = sized(mesh(new THREE.SphereGeometry(0.5, 24, 16), creamOf(), 0, -0.1, 0.14), 0.92, 0.8, 0.8);
      const cheeks = [-1, 1].map(side => turned(sized(mesh(new THREE.SphereGeometry(1, 12, 8), phys(0x8465f5, { roughness: 0.5 }), side * 0.32, -0.22, 0.36), 0.1, 0.07, 0.04), 0.3, side * 0.66, side * -0.25));
      const cere = [-1, 1].map(side => sized(mesh(new THREE.SphereGeometry(0.05, 12, 8), phys(0x8fc3f7, { roughness: 0.35, clearcoat: 0.6 }), side * 0.036, -0.02, 0.52), 1.05, 0.72, 0.75));
      // Short, broad, and turned straight down: a hook from the cere.
      const curve = new THREE.CatmullRomCurve3([[0, 0.04, -0.04], [0, 0.035, 0.05], [0, -0.025, 0.095], [0, -0.1, 0.075]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const upper = at(mesh(taperedTube(curve, t => 0.09 * Math.sqrt(Math.max(0.0004, 1 - t ** 1.7 * 0.99)), 18, 14), honey()), 0, -0.08, 0.5);
      const chin = sized(mesh(new THREE.SphereGeometry(0.055, 12, 8), honey(), 0, -0.16, 0.5), 0.9, 0.6, 1);
      look.head.add(mask, ...cheeks, ...cere, upper, chin);
      for (let i = 0; i < 5; i += 1) {
        const u = i - 2;
        crest.push(addTail(look.head, featherOf([0x8f7be8, 0xa890ff, 0xb9a8ff, 0xa890ff, 0x8f7be8][i]), (o.crest ?? 0.5) * (1 - Math.abs(u) * 0.14), vane(0.05), [u * 0.07, 0.4, 0.06 - Math.abs(u) * 0.03], -u * 0.3, -0.5, i * 1.1, { lean: -0.6, wave: 0.08, segments: 12, around: 6 }));
      }
      for (const one of crest) one.tail.mesh.scale.z = 0.35;
    },
  });
  return { ...made, crest };
}

/** Its seven feathers from one place, fanned by `fan`, each `length` long (the middle the longest). Flattened, so six sides round are enough. */
function sevenFeathers(parent: THREE.Object3D, from: V3, turn: number, fan: number, length: number, wide: number, lean = 0): Tail[] {
  return TONGUES.map(([, colour], i) => {
    const off = Math.abs(i - 3);
    const one = addTail(parent, featherOf(colour), length * (1 - off * 0.08), vane(wide), [from[0] + (i - 3) * wide * 0.5, from[1], from[2] - off * 0.012], turn + (i - 3) * fan, (i - 3) * 0.05, i * 0.7, { lean, wave: 0.05, segments: 12, around: 6 });
    one.tail.mesh.scale.z = 0.22;
    return one;
  });
}

// ------------------------------------------------------------- 1 少年

/* 冠羽鸚鵡: a crest of crystal-tipped plumes, its tail grown, and all seven greetings to say. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const piece = buildParrot(({ head: face }) => {
    // Five plumes up and back from its crown, the middle the tallest, each tipped with a crystal.
    face.add(...[-2, -1, 0, 1, 2].map(i => {
      const tall = 0.2 - Math.abs(i) * 0.03;
      const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, tall * 0.5, -0.02], [0, tall * 0.85, -tall * 0.35], [0, tall, -tall * 0.75]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const plume = mesh(taperedTube(curve, t => 0.016 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)) + 0.002, 14, 6), violetOf());
      plume.scale.x = 0.55;
      const tip = at(turned(litCrystal(0.012, 0.045, k.shell, k.heart), -1.1, 0, 0), 0, tall, -tall * 0.75);
      return turned(at(group(plume, tip), i * 0.022, 0.17, 0.0), 0, 0, -i * 0.28);
    }));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  piece.front.scale.multiplyScalar(1.12);
  return piece;
}

// ------------------------------------------------------------- 2 成年

/* 棲環鸚鵡: perched on her ring, its crest up, its seven feathers falling past the ring. */
function buildPerched(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const violet = violetOf(), cream = creamOf();
  const body = sized(mesh(new THREE.SphereGeometry(0.2, 24, 16), violet, 0, 0.3, 0), 1.0, 1.25, 0.92);
  body.rotation.z = -0.25;
  const breast = sized(mesh(new THREE.SphereGeometry(0.18, 18, 12), cream, 0.04, 0.28, 0.06), 0.95, 1.1, 0.85);
  breast.rotation.z = -0.25;
  const face = parrotHead(k, 0.34, [0.09, 0.6, 0.05], { crest: 0.55 });
  face.face.rotation.y = 0.55;
  const UP = [0.02, 0.04, 0.02] as const, DOWN = [0.03, -0.03, 0.04] as const;
  face.look.group.position.set(...UP);
  // Wings folded down its sides: violet scales over long dark feathers, a crystal edge.
  const folded = [-1, 1].map(side => {
    const shoulder = sized(mesh(new THREE.SphereGeometry(1, 14, 10), violet, 0, 0, 0), 0.05, 0.2, 0.15);
    const quills = [0, 1, 2].map(i => turned(sized(mesh(new THREE.SphereGeometry(1, 12, 8), i === 2 ? k.shell : k.dark, -i * 0.01, -0.15 - i * 0.04, -0.02 - i * 0.012), 0.03, 0.15 - i * 0.015, 0.07), 0.25, 0, 0));
    const wing = group(shoulder, ...quills);
    wing.position.set(-0.04, 0.38, side * 0.19);
    wing.rotation.set(side * 0.12, 0, 0.3);
    return wing;
  });
  const front = group(body, breast, ...folded, face.face);
  const tails = sevenFeathers(front, [-0.08, 0.16, -0.02], Math.PI - 0.35, 0.09, 0.85, 0.05, 0.15);
  const feet = [-1, 1].map(side => group(...[-1, 0, 1].map(i => turned(mesh(new THREE.CapsuleGeometry(0.012, 0.05, 4, 8), phys(0xc99aa8, { roughness: 0.55 }), i * 0.02, 0.06, side * 0.05 + 0.03), 0.5 * side, 0, i * 0.3))));
  const heart = at(core(k, 0.03), 0.09, 0.32, 0.2);
  front.add(...feet, heart);
  formLife(front, {
    seed: 191, head: face, up: UP, down: DOWN, tilt: 0.12, body, tails: [...tails, ...face.crest],
    lights: [{ at: [0.09, 0.32, 0.25], colour: k.c.glow, size: 0.24, base: 0.55 }],
    more: piece => f => {
      // It bobs its head as a parrot does, and ruffles its wings now and then.
      piece.move(face.face, 0, Math.max(0, Math.sin(f.t * 2.6)) * 0.015 * f.awake, 0);
      const ruffle = Math.max(0, Math.sin(f.t * 0.7 + 2) - 0.93) * 7;
      folded.forEach((wing, i) => piece.turn(wing, (i ? 1 : -1) * ruffle * 0.15, 0, ruffle * 0.1));
    },
  });
  return ringForm(front, 76, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 傳令騎士: beside her, a helm with a feathered crest and a visor, a quill for a sword, a scroll for a shield, crystal wings. */
function buildHerald(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const quill = weapon("quill", k);
  const scroll = shield("scroll", k, 0.27, { colours: TONGUES.map(([, colour]) => colour) });
  const violet = violetOf();
  const w = warrior(k, { stance: "bird", lower: "legs", weapon: quill.object, shield: scroll, hands: k.dark, front: creamOf(), torso: violet, limbMaterial: violet, slim: 0.92 });
  const face = parrotHead(k, 0.52, [w.neck[0], w.neck[1] - 0.04, w.neck[2]], { visor: true, crest: 0.7 });
  helm(k, face.look.head, ["cap", "visor"]);
  face.face.rotation.y = 0.3;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = wings("crystal", k, { at: [w.back[0], w.back[1] + 0.1, w.back[2]], span: 0.85, spread: 0.15, back: 0.45 });
  // Its seven feathers, a train behind it.
  const tails = sevenFeathers(w.front, [w.back[0], w.back[1] - 0.42, w.back[2] - 0.04], Math.PI, 0.16, 0.7, 0.045, 0.5);
  w.front.add(face.face, ...back.map(b => b.pivot));
  formLife(w.front, {
    seed: 193, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: quill.object, limbs: w.limbs,
    tails: [...tails, ...face.crest],
    wings: back.map(b => ({ ...b, amp: 0.15, speed: 0.6, joy: 0.4 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.65 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xece4ff, size: 0.36, base: 0.5 }],
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 七語守護: behind her, seven long feathers fanned in the seven colours, crystal wings, a crest of light. */
function buildSevenTongues(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "bird", tall: 0.9, chest: violetOf(), ruff: creamOf(), mane: false });
  const face = parrotHead(k, 0.76, neck, { crest: 0.85 });
  face.face.rotation.y = 0.25;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  const spread = wings("crystal", k, { at: [0, 0.65, -0.3], span: 1.8, spread: 0.3, back: 0.25, tilt: 0.15 });
  // The seven, fanned up behind it like a hand of cards, each with its lit jewel at the tip.
  const fan = group();
  fan.position.set(0, 0.1, -0.45);
  const tails = TONGUES.map(([, colour], i) => {
    const one = addTail(fan, featherOf(colour), 1.9 - Math.abs(i - 3) * 0.12, vane(0.13), [0, 0, -Math.abs(i - 3) * 0.02], (i - 3) * 0.3, (i - 3) * 0.04, i * 0.7, { wave: 0.05, segments: 22, around: 6 });
    one.tail.mesh.scale.z = 0.2;
    return one;
  });
  let n = 0;
  const jewels = tipsOf(fan, tails, () => {
    const colour = TONGUES[n++][1];
    return sized(mesh(new THREE.OctahedronGeometry(0.06, 0), phys(colour, { roughness: 0.1, clearcoat: 1, emissive: colour, emissiveIntensity: 0.9 })), 1, 1.4, 0.6);
  });
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const front = group(fan, ...spread.map(w => w.pivot), body, heart, face.face);
  formLife(front, {
    seed: 197, head: face, up: UP, down: DOWN, body,
    tails: [...tails, ...face.crest], tips: jewels,
    wings: spread.map(w => ({ ...w, amp: 0.12, speed: 0.45, joy: 0.35 })),
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xece4ff, size: 0.75, base: 0.85 }],
    more: piece => f => {
      // The fan opens a little wider with joy and sways as a whole, its jewels riding their tips.
      piece.turn(fan, 0, 0, Math.sin(f.t * 0.5) * 0.04);
      piece.size(fan, 1 + f.joy * 0.06);
    },
  });
  return behindForm(front);
}

export const PARROT_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildPerched, 3: buildHerald, 4: buildSevenTongues };
