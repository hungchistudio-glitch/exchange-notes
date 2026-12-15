import * as THREE from "three";

import { buildCaterpillar } from "../companions";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { coatMaterial } from "../skin/field";
import { TAU } from "../souls/soul";
import { gem, type FormPiece } from "./crystal";
import {
  at, behindForm, besideForm, core, crown, formLife, head, helm, kitOf, ringForm, shield, sized, warrior, weapon,
  wings, type Colours, type Head, type Kit, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The caterpillar's forms (Chi, 2026-12-12): 蝶翼騎士 → 彩窗蝶守護.
   Patient: it eats, it sleeps in crystal, and it opens.

     0 寶寶   on its leaf (companions.ts)
     1 少年   晶斑毛毛蟲: crystal spots down its back, the tips of its
              horns lit
     2 成年   水晶蛹: a crystal chrysalis hanging from her ring, its wings
              folded inside and two eyes lit
     3 完全體 蝶翼騎士: beside her, its helm with antennae and a visor, a
              leaf for a blade and one for a shield, its wings open for the
              first time
     4 究極體 彩窗蝶守護: behind her, great wings of stained glass, the dust
              of its scales drifting
   ========================================================= */

const COLOURS: Colours = { body: 0x8ed04b, pale: 0xd8f5a0, dark: 0x4e8a22, crystal: 0xb8f7ff, glow: 0x6ae0ff, core: 0xf0fdff, iris: 0xffbf2a };
/** The colours its wings are glazed in. */
const GLASS = [0xb8f7ff, 0x6ae0ff, 0x8ed04b, 0xffd27a, 0xff9ad6, 0xd8f5a0];

const lit = (k: Kit) => phys(0xeaffff, { roughness: 0.3, emissive: k.c.glow, emissiveIntensity: 1.1 });
// Its coat, so that a body made of it is one skin (skin/).
const skinOf = (k: Kit) => coatMaterial(real(phys(k.c.body, { roughness: 0.35, clearcoat: 0.6 }), { skin: { kind: "skin", scale: 0.05 } }));

/** An antenna from the origin, up and out to `side`, clubbed and lit at its tip (a butterfly's). */
function antenna(k: Kit, side: number, length: number) {
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [side * length * 0.2, length * 0.5, length * 0.08], [side * length * 0.5, length * 0.85, 0], [side * length * 0.7, length, -length * 0.08]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return group(mesh(taperedTube(curve, () => 0.016, 14, 5), k.dark), sized(mesh(new THREE.SphereGeometry(0.045, 10, 8), lit(k), side * length * 0.7, length, -length * 0.08), 1, 1.3, 1));
}

/** Its face: round and green, big eyes, two clubbed antennae lit at their tips. */
function bugHead(k: Kit, scale: number, place: V3, o: { visor?: boolean; antennae?: number } = {}): Head & { antennae: THREE.Object3D[] } {
  const antennae: THREE.Object3D[] = [];
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.1, wide: 1.08 }, {
    eyesAt: [0.29, 0.06],
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.22, 0.47], mouthSize: 0.06,
    dress(look) {
      for (const side of [-1, 1]) {
        const one = at(antenna(k, side, o.antennae ?? 0.6), side * 0.16, 0.4, 0.18);
        antennae.push(one);
        look.head.add(one);
        // A small pale cheek spot, a caterpillar's still.
        look.head.add(sized(mesh(new THREE.SphereGeometry(0.06, 10, 8), k.pale, side * 0.3, -0.12, 0.36), 1, 0.7, 0.4));
      }
    },
  });
  return { ...made, antennae };
}

// ------------------------------------------------------------- 1 少年

/* 晶斑毛毛蟲: crystal spots down its back, the tips of its horns lit. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const leaf = buildCaterpillar(({ grub }) => {
    grub.forEach((one, i) => {
      if (i === 0) {
        // Its horns' orange knobs, lit.
        for (const side of [-1, 1]) one.add(mesh(new THREE.SphereGeometry(0.0068, 8, 6), lit(k), 0.009, 0.066, side * 0.019));
        return;
      }
      if (i % 2) one.add(sized(mesh(new THREE.OctahedronGeometry(0.011, 0), k.shell, 0, 0.033, 0), 1, 1.4, 1));
    });
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(leaf);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 水晶蛹: a crystal chrysalis hanging from her ring, its wings folded inside and two eyes lit. */
function buildChrysalis(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const DEGREES = 188;
  /* On her ring's left side, +Y here is out from her (to her left): the
     chrysalis hangs from a thread down the way the world's down is in this
     frame (onRing turns this frame by DEGREES − 90°). */
  const turn = THREE.MathUtils.degToRad(DEGREES) - Math.PI / 2;
  const down = new THREE.Vector2(0, -1).rotateAround(new THREE.Vector2(), -turn);
  const hang = Math.atan2(-down.x, down.y);
  // Its shell: a teardrop of clear crystal, ridged, a band of gold dots near its top.
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i += 1) {
    const t = i / 18;
    profile.push(new THREE.Vector2(Math.max(0.0001, Math.sin(Math.PI * t ** 0.8) * 0.17 * (1 - t * 0.25)), t * 0.62));
  }
  const shellMat = phys(k.c.crystal, { roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.38, iridescence: 1, iridescenceIOR: 1.5, side: THREE.DoubleSide, depthWrite: false, emissive: k.c.glow, emissiveIntensity: 0.12 });
  const shellMesh = mesh(new THREE.LatheGeometry(profile, 14), shellMat);
  shellMesh.renderOrder = 2;
  const ridges = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * TAU;
    const line = new THREE.CatmullRomCurve3(profile.slice(1, 18).map(p => new THREE.Vector3(Math.cos(a) * p.x * 1.01, p.y, Math.sin(a) * p.x * 1.01)));
    return mesh(taperedTube(line, () => 0.0045, 24, 3), k.trim);
  });
  const gold = std(0xffd27a, 0.9, 0.25);
  const dots = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU;
    return mesh(new THREE.SphereGeometry(0.011, 8, 6), gold, Math.cos(a) * 0.13, 0.12, Math.sin(a) * 0.13);
  });
  // Inside: the one it will be, asleep, its wings folded about it.
  const face = bugHead(k, 0.2, [0, 0.42, 0.03], { antennae: 0.5 });
  face.face.rotation.z = Math.PI;
  const UP = [0, 0.03, 0.02] as const, DOWN = [0, -0.02, 0.03] as const;
  face.look.group.position.set(...UP);
  // Folded down along it, toward the chrysalis's tip (+Y here), close in.
  const folded = wings("stained", k, { at: [0, 0.3, -0.02], span: 0.2, spread: 0.03, back: 0.15, colours: GLASS });
  for (const w of folded) w.pivot.rotation.z = w.side * (Math.PI / 2 - 0.3);
  const body = sized(mesh(new THREE.SphereGeometry(0.07, 14, 10), skinOf(k), 0, 0.24, 0), 1, 2.2, 1);
  const thread = mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.12, 6), k.pale, 0, -0.04, 0);
  const pad = sized(mesh(new THREE.SphereGeometry(0.05, 10, 6), k.pale, 0, -0.1, 0), 1, 0.4, 1);
  const chrysalis = group(thread, shellMesh, ...ridges, ...dots, body, ...folded.map(w => w.pivot), face.face, at(core(k, 0.025), 0, 0.2, 0.09));
  chrysalis.position.set(0, 0.12, 0);
  chrysalis.rotation.z = hang;
  // On its own it hangs straight down, not across as her side has it (buildCreature).
  chrysalis.userData.hangs = true;
  chrysalis.scale.setScalar(1.3);
  const holder = group(pad, chrysalis);
  const front = group(holder);
  formLife(front, {
    seed: 161, head: face, up: UP, down: DOWN, tilt: 0.05, body,
    wings: folded.map(w => ({ ...w, amp: 0.05, speed: 0.4, joy: 0.2 })),
    lights: [{ at: [0, 0.2, 0.05], colour: k.c.glow, size: 0.3, base: 0.6 }],
    more: piece => f => {
      // It hangs and turns a little on its thread; touched, it wriggles.
      piece.turn(chrysalis, 0, Math.sin(f.t * 0.5) * 0.25, Math.sin(f.t * 0.7) * 0.05 + Math.sin(f.t * 14) * 0.06 * f.joy);
    },
  });
  // Bigger than the leaf it hung under, which reached a long way below her ring.
  return ringForm(front, DEGREES, 2.0);
}

// ------------------------------------------------------------- 3 完全體

/* 蝶翼騎士: beside her, its helm with antennae and a visor, a leaf blade and a leaf shield, its wings open for the first time. */
function buildWingKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const blade = weapon("leaf", k);
  const leaf = shield("leaf", k, 0.28);
  const skin = skinOf(k);
  const w = warrior(k, { stance: "insect", lower: "legs", weapon: blade.object, shield: leaf, hands: k.dark, front: k.pale, torso: skin, limbMaterial: skin, slim: 0.92 });
  const face = bugHead(k, 0.52, [w.neck[0], w.neck[1] - 0.04, w.neck[2]], { visor: true, antennae: 0.75 });
  helm(k, face.look.head, ["cap", "visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = wings("stained", k, { at: [w.back[0], w.back[1] + 0.1, w.back[2]], span: 0.85, spread: 0.15, back: 0.45, colours: GLASS });
  w.front.add(face.face, ...back.map(b => b.pivot));
  formLife(w.front, {
    seed: 163, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: blade.object, limbs: w.limbs,
    wings: back.map(b => ({ ...b, amp: 0.16, speed: 0.6, joy: 0.4 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.65 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xd8fbff, size: 0.36, base: 0.5 }],
    more: piece => f => face.antennae.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.1 + i) * 0.08, 0, Math.sin(f.t * 0.8 + i * 2) * 0.06)),
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 彩窗蝶守護: behind her, great wings of stained glass, the dust of its scales drifting. */
function buildStainedGlass(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "insect", tall: 0.9, chest: skinOf(k), ruff: k.pale, mane: false });
  const face = bugHead(k, 0.76, neck, { antennae: 0.85 });
  face.look.head.add(crown("gem", k), at(gem(0.06, k.shell, k.trim, k.heart), 0, 0.28, 0.46));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  const upper = wings("stained", k, { at: [0, 0.6, -0.3], span: 1.9, spread: 0.25, back: 0.3, tilt: 0.15, colours: GLASS });
  // `spread` is how far apart the pair stand; the lower pair is turned down by its roll.
  const lower = wings("stained", k, { at: [0, 0.2, -0.32], span: 1.25, spread: 0.12, back: 0.3, tilt: -0.25, colours: GLASS });
  for (const w of lower) w.pivot.rotation.z = -w.side * 0.6;
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const front = group(...upper.map(w => w.pivot), ...lower.map(w => w.pivot), body, heart, face.face);
  formLife(front, {
    seed: 167, head: face, up: UP, down: DOWN, body,
    wings: [...upper, ...lower].map(w => ({ ...w, amp: 0.12, speed: 0.4, joy: 0.35 })),
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xe0fbff, size: 0.75, base: 0.85 }],
    // The dust of its scales, glinting as it drifts round.
    orbit: { geometry: new THREE.OctahedronGeometry(0.022, 0), material: lit(k), count: 9, r: 1.5, y: 0.45, z: -0.1, speed: 0.18, size: 1, tilt: 0.5, colour: k.c.glow },
    more: piece => f => face.antennae.forEach((one, i) => piece.turn(one, Math.sin(f.t * 0.8 + i) * 0.06, 0, 0)),
  });
  return behindForm(front);
}

export const CATERPILLAR_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildChrysalis, 3: buildWingKnight, 4: buildStainedGlass };
