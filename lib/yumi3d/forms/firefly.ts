import * as THREE from "three";

import { buildFireflyJar } from "../companions";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { coatMaterial } from "../skin/field";
import { hash } from "../souls/soul";
import { gem, type FormPiece } from "./crystal";
import {
  at, beam, behindForm, besideForm, core, crown, formLife, head, helm, kitOf, ringForm, shield, sized, turned, warrior,
  weapon, wings, type Colours, type Head, type Kit, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The firefly's forms (Chi, 2026-12-12): 燈籠騎士 → 星座守護.
   Gentle and bright: one leaves the jar, and in the end it is the stars.

     0 寶寶   a jar of them on her (companions.ts)
     1 少年   領頭螢火: one of them, the leader, leaves the jar on crystal
              wings and flies round it; the rest still inside
     2 成年   螢光女王: lying along her ring, a great light in its tail,
              its wings open, the others circling it
     3 完全體 燈籠騎士: beside her, antennae on its helm, a lantern for a
              shield, a spear of light, crystal wings
     4 究極體 星座守護: behind her, made of linked stars, wings that are
              constellations, its tail light a star for a core
   ========================================================= */

const COLOURS: Colours = { body: 0x2a3550, pale: 0xe6f78a, dark: 0x182033, crystal: 0xf4ff9a, glow: 0xd9ef6a, core: 0xfbffe0, iris: 0xd6e63a };

/** Its tail's light: cold yellow-green, lit from within. */
const lampOf = (k: Kit) => phys(0xf2ff9c, { roughness: 0.3, clearcoat: 0.6, emissive: k.c.glow, emissiveIntensity: 1.1 });
/** Its wing cases: navy, pitted, a pale edge. */
const casesOf = (k: Kit) => real(phys(k.c.body, { roughness: 0.4, metalness: 0.1, clearcoat: 0.6 }), { skin: { kind: "chitin" } });

/** An antenna from the origin, up and out to `side`, its tip lit. */
function antenna(k: Kit, side: number, length: number) {
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [side * length * 0.25, length * 0.45, length * 0.1], [side * length * 0.55, length * 0.8, 0.02], [side * length * 0.8, length * 0.95, -length * 0.1]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const stalk = mesh(taperedTube(curve, t => 0.022 * (1 - t * 0.5), 16, 5), k.dark);
  const tip = mesh(new THREE.SphereGeometry(0.045, 10, 8), lampOf(k), side * length * 0.8, length * 0.95, -length * 0.1);
  return group(stalk, tip);
}

/** Its face: big dark eyes, a pale shield over its brow with a dark spot, two lit antennae. */
function bugHead(k: Kit, scale: number, place: V3, o: { visor?: boolean; antennae?: number } = {}): Head & { antennae: THREE.Object3D[] } {
  const antennae: THREE.Object3D[] = [];
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.105, wide: 1.1 }, {
    eyesAt: [0.31, 0.03],
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.24, 0.46], mouthSize: 0.05,
    dress(look) {
      // The pale shield (a firefly's pronotum) over its crown, a dark spot in it.
      const shieldTop = sized(mesh(new THREE.SphereGeometry(0.52, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), real(phys(k.c.pale, { roughness: 0.35, clearcoat: 0.5 }), { skin: { kind: "chitin" } }), 0, 0.06, -0.04), 1.05, 0.95, 1.05);
      const spot = sized(mesh(new THREE.SphereGeometry(0.12, 12, 8), k.dark, 0, 0.5, 0.05), 1, 0.3, 1.2);
      look.head.add(shieldTop, spot);
      for (const side of [-1, 1]) {
        const one = at(antenna(k, side, o.antennae ?? 0.62), side * 0.14, 0.38, 0.22);
        antennae.push(one);
        look.head.add(one);
      }
    },
  });
  return { ...made, antennae };
}

// ------------------------------------------------------------- 1 少年

/* 領頭螢火: the leader leaves the jar on crystal wings and flies round it. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const jar = buildFireflyJar(({ flies }) => {
    const leader = flies[0];
    leader.userData.leader = true;
    leader.userData.size = 1.7;
    // Its veils turned to crystal, a little light of its own at its brow.
    const wing = phys(COLOURS.crystal, { roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.55, iridescence: 0.8, depthWrite: false, side: THREE.DoubleSide });
    (leader.children[2] as THREE.Mesh).material = wing;
    (leader.children[3] as THREE.Mesh).material = wing;
    leader.add(at(gem(0.005, k.shell, k.trim, k.heart), 0.016, 0.009, 0));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(jar);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 螢光女王: lying along her ring, a great light in its tail, its wings open, the others circling it. */
function buildQueen(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const cases = casesOf(k), lamp = lampOf(k);
  // Its body, head toward +X: thorax under the wing cases, then the lit tail.
  const thorax = sized(mesh(new THREE.SphereGeometry(0.16, 20, 14), k.dark, 0.02, 0.15, 0), 1.2, 0.85, 1);
  const elytra = [-1, 1].map(side => {
    const one = sized(mesh(new THREE.SphereGeometry(0.17, 20, 12), cases, -0.12, 0.2, side * 0.08), 1.7, 0.55, 0.62);
    one.rotation.set(side * -0.25, side * 0.12, 0.08);
    return one;
  });
  const rims = [-1, 1].map(side => turned(sized(mesh(new THREE.TorusGeometry(0.17, 0.008, 4, 28), k.pale, -0.12, 0.2, side * 0.1), 1.7, 0.6, 1), Math.PI / 2 - side * 0.2, 0, 0.08));
  const tail = group(...[0, 1, 2, 3].map(i => sized(mesh(new THREE.SphereGeometry(0.11 - i * 0.012, 16, 10), i < 2 ? k.dark : lamp, -0.34 - i * 0.09, 0.12 - i * 0.01, 0), 0.75, 0.8, 0.95)));
  // The great light: a lantern in its tail's last segments.
  const light = sized(mesh(new THREE.SphereGeometry(0.12, 18, 12), lamp, -0.6, 0.1, 0), 1, 0.9, 1);
  const face = bugHead(k, 0.3, [0.24, 0.2, 0.06], { antennae: 0.7 });
  const UP = [0.02, 0.04, 0.02] as const, DOWN = [0.03, -0.03, 0.04] as const;
  face.look.group.position.set(...UP);
  // Wings open, crystal, behind the cases.
  const span = wings("insect", k, { at: [-0.05, 0.28, -0.08], span: 0.62, spread: 0.25, back: 0.4, tilt: 0.1 });
  const legs = [-0.06, 0.04, 0.14].flatMap(x => [-1, 1].map(side => turned(mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.16, 5), k.dark, x, 0.04, side * 0.11), side * 0.6, 0, 0.3)));
  const heart = at(core(k, 0.028), 0.1, 0.14, 0.13);
  const front = group(thorax, ...elytra, ...rims, tail, light, ...span.map(s => s.pivot), ...legs, face.face, heart);
  formLife(front, {
    seed: 141, head: face, up: UP, down: DOWN, tilt: 0.1, body: thorax,
    wings: span.map(s => ({ ...s, amp: 0.14, speed: 0.7, joy: 0.4 })),
    lights: [{ at: [-0.6, 0.1, 0.14], colour: k.c.glow, size: 0.42, base: 0.7 }],
    orbit: { geometry: new THREE.SphereGeometry(0.018, 8, 6), material: lamp, count: 6, r: 0.62, y: 0.3, z: 0.05, speed: 0.5, size: 1, tilt: 0.45, colour: k.c.glow, x: -0.1 },
    more: piece => f => {
      // Its light breathes, and flashes with joy.
      const pulse = 1 + Math.max(0, Math.sin(f.t * 1.4)) * 0.08 + f.joy * 0.12;
      piece.size(light, pulse);
      face.antennae.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.2 + i) * 0.1, 0, Math.sin(f.t * 0.9 + i * 2) * 0.08));
    },
  });
  return ringForm(front, 102, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 燈籠騎士: beside her, antennae on its helm, a lantern for a shield, a spear of light, crystal wings. */
function buildLanternKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const spear = weapon("spear", k);
  const lantern = shield("lantern", k, 0.27);
  const cases = coatMaterial(casesOf(k));
  const w = warrior(k, { stance: "insect", lower: "legs", weapon: spear.object, shield: lantern, hands: k.dark, front: k.pale, torso: cases, limbMaterial: k.dark, slim: 0.9 });
  const face = bugHead(k, 0.52, [w.neck[0], w.neck[1] - 0.04, w.neck[2]], { visor: true, antennae: 0.8 });
  helm(k, face.look.head, ["cap", "visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = wings("insect", k, { at: [w.back[0], w.back[1] + 0.1, w.back[2]], span: 0.72, spread: 0.2, back: 0.5 });
  // Its tail's light, under its back plate.
  const tailLight = sized(mesh(new THREE.SphereGeometry(0.14, 16, 12), lampOf(k), w.back[0], w.back[1] - 0.3, w.back[2] - 0.06), 1, 1.2, 0.9);
  w.front.add(face.face, ...back.map(b => b.pivot), tailLight);
  formLife(w.front, {
    seed: 143, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: spear.object, limbs: w.limbs,
    wings: back.map(b => ({ ...b, amp: 0.12, speed: 0.8 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { at: [w.back[0], w.back[1] - 0.3, w.back[2] - 0.2], colour: k.c.glow, size: 0.36, base: 0.6 }],
    more: piece => f => face.antennae.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.2 + i) * 0.1, 0, Math.sin(f.t * 0.9 + i * 2) * 0.08)),
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 星座守護: behind her, made of linked stars, wings that are constellations, its tail light a star for a core. */
function buildConstellation(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "insect", tall: 0.9, chest: coatMaterial(casesOf(k)), ruff: k.pale, mane: false });
  const face = bugHead(k, 0.77, neck, { antennae: 0.9 });
  face.look.head.add(crown("stars", k));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // Stars over its chest and shoulders, linked by lines of light: what it is made of.
  const star = std(0xffffff, 0, 0.3, { emissive: k.c.glow, emissiveIntensity: 1.2 });
  const points: V3[] = [[-0.55, 0.55, 0.62], [-0.25, 0.75, 0.75], [0.15, 0.7, 0.78], [0.5, 0.5, 0.66], [0.35, 0.15, 0.85], [-0.05, -0.05, 0.92], [-0.4, 0.2, 0.82], [0.6, -0.15, 0.7], [-0.62, -0.2, 0.66]];
  const stars = points.map(([x, y, z], i) => sized(mesh(new THREE.OctahedronGeometry(i % 3 ? 0.03 : 0.05, 0), star, x, y, z), 1, 1, 0.6));
  const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [4, 7], [6, 8], [1, 6], [2, 4]].map(([a, b]) => beam(k.light, points[a], points[b], 0.007));
  // Wings of constellations, and a great one of the four.
  const span = wings("star", k, { at: [0, 0.55, -0.3], span: 1.7, spread: 0.3, back: 0.3, tilt: 0.15 });
  const small = wings("star", k, { at: [0, 0.15, -0.35], span: 1.1, spread: 0.12, back: 0.3, tilt: -0.3 });
  for (const w of small) w.pivot.rotation.z = -w.side * 0.55;
  // Its tail light, become a star for a core: rays of light round the heart.
  const heart = at(core(k, 0.1), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2, r = i % 2 ? 0.22 : 0.34;
    return beam(k.light, [heartAt[0] + Math.cos(a) * 0.11, heartAt[1] + Math.sin(a) * 0.11, heartAt[2] + 0.08], [heartAt[0] + Math.cos(a) * r, heartAt[1] + Math.sin(a) * r, heartAt[2] + 0.08], 0.008);
  });
  const constellation = group(...stars, ...links);
  // Close over its chest, which is narrower than the stars were laid out for.
  constellation.scale.set(0.78, 0.86, 0.8);
  const front = group(...span.map(s => s.pivot), ...small.map(s => s.pivot), body, constellation, heart, ...rays, face.face);
  formLife(front, {
    seed: 147, head: face, up: UP, down: DOWN, body,
    wings: [...span, ...small].map(s => ({ ...s, amp: 0.1, speed: 0.45, joy: 0.3 })),
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xf8ffd0, size: 0.8, base: 0.9 }],
    orbit: { geometry: new THREE.OctahedronGeometry(0.03, 0), material: star, count: 7, r: 1.35, y: 0.5, z: -0.1, speed: 0.25, size: 1, tilt: 0.55, colour: k.c.glow },
    more: piece => f => {
      // Its stars twinkle, each to its own time.
      stars.forEach((one, i) => piece.size(one, 1 + Math.max(0, Math.sin(f.t * (1.3 + hash(i)) + i * 2)) * 0.5));
      face.antennae.forEach((one, i) => piece.turn(one, Math.sin(f.t * 0.9 + i) * 0.08, 0, 0));
    },
  });
  return behindForm(front);
}

export const FIREFLY_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildQueen, 3: buildLanternKnight, 4: buildConstellation };
