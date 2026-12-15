import * as THREE from "three";

import { buildCloudLamb } from "../hatchlings";
import { group, mesh, phys, taperedTube } from "../outfitKit";
import { Motes } from "../souls/props";
import { hash, TAU } from "../souls/soul";
import { gem, litCrystal, type FormPiece } from "./crystal";
import { matureEyes } from "./eyes";
import {
  at, behindForm, besideForm, core, crown, formLife, frostSleeve, head, helm, kitOf, markings, ringForm, shield, sized, tipJewel,
  turned, warrior, weapon, wings, type Colours, type Kit,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The cloud lamb's forms (Chi, 2026-12-12): 雷雲騎士 → 風暴公羊.
   Soft as a cloud and as soothing, so its storm is a kind one.

     0 寶寶   standing on its own little cloud (hatchlings.ts)
     1 少年   晶角小羊: two crystal horn buds, its wool fuller
     2 成年   雲床羊: lying along the top of her ring like a cloud, its
              horns beginning to curl
     3 完全體 雷雲騎士: beside her, curled crystal horns and a visor, a bolt
              for a spear, a cloud for a shield, wings of cloud
     4 究極體 風暴公羊: behind her, great curled horns, a crown of
              lightning, a rainbow and two bolts behind it
   ========================================================= */

const COLOURS: Colours = { body: 0xf4f8ff, pale: 0xffffff, dark: 0x4a3f5c, crystal: 0xb8e0ff, glow: 0xffcc33, core: 0xfff4c0, iris: 0xffd23a };
const FACE = 0x4b4660;

/** A ram's horn: a curl out from the side of its head, crystal, as many turns as it has grown. */
function curl(material: THREE.Material, side: number, size: number, turns: number) {
  const n = Math.round(12 + turns * 10);
  const points = Array.from({ length: n }, (_, i) => {
    const a = (i / (n - 1)) * turns * TAU * 0.5;
    const r = size * (1 - (i / n) * 0.62);
    return new THREE.Vector3(side * (Math.sin(a) * r + (i / n) * size * 0.5), Math.cos(a) * r, (i / n) * size * 0.9);
  });
  return mesh(taperedTube(new THREE.CatmullRomCurve3(points), t => size * 0.42 * (1 - t) + size * 0.06, Math.round(n * 1.6), 8), material);
}

/** Wool: soft balls of white, `places` [x, y, z, r]. */
const wool = (material: THREE.Material, places: ReadonlyArray<readonly [number, number, number, number]>) =>
  places.map(([x, y, z, r]) => mesh(new THREE.SphereGeometry(r, 10, 6), material, x, y, z));

/** Its head: the dark face, side ears, a tuft of wool on top, curled crystal horns. */
function lambHead(k: Kit, scale: number, place: readonly [number, number, number], visor = false) {
  return head(k, { fur: FACE, pale: 0x6b6482, ears: "none", muzzle: 0.17, nose: 0xf0a6b6, eye: 0.085 }, {
    snout: [{ at: [0, -0.12, 0.34], size: [0.23, 0.21, 0.28] }], eyesAt: [0.33, 0.08],
    stage: k.g.stage, scale, at: place, visor, mouth: [0, -0.24, 0.48], mouthSize: 0.07, brow: 0x2e2640,
    dress(look) {
      look.head.scale.set(0.86, 1.02, 0.9);
      for (const side of [-1, 1]) {
        const ear = sized(mesh(new THREE.SphereGeometry(0.16, 10, 6), phys(FACE, { roughness: 0.8, sheen: 0.5 }), side * 0.56, 0.06, -0.05), 1.15, 0.5, 0.35);
        ear.rotation.z = -side * 0.35;
        look.head.add(ear);
        const horn = curl(k.shell, side, 0.14 + k.g.stage * 0.035, 0.9 + k.g.stage * 0.35);
        horn.position.set(side * 0.3, 0.3, -0.02);
        look.head.add(horn);
      }
      look.head.add(...wool(k.fur, [[0, 0.42, 0.12, 0.24], [-0.22, 0.38, 0.06, 0.19], [0.22, 0.38, 0.06, 0.19], [0, 0.36, 0.3, 0.17], [0, 0.56, 0.02, 0.17]]));
      if (k.g.stage >= 3) look.head.add(at(gem(0.045, k.shell, k.trim, k.heart), 0, 0.3, 0.46));
    },
  });
}

// ------------------------------------------------------------- 1 少年

/* 晶角小羊: two crystal horn buds where its horns were, its wool fuller, almond eyes. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const lamb = buildCloudLamb(({ look, horns, fleece }) => {
    matureEyes(look, { stage: 1, size: 0.09, iris: COLOURS.iris, glow: COLOURS.glow, brow: 0x2e2640, wide: 1.08 });
    horns.forEach(horn => { horn.material = k.shell; });
    for (const side of [-1, 1]) look.head.add(at(tipJewel(k, 0.07), side * 0.36, 0.42, 0.06));
    fleece.children.forEach(puff => puff.scale.multiplyScalar(1.1));
  });
  const front = group(lamb);
  front.scale.setScalar(1.15);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 雲床羊: a whole cloud of a lamb lying along the top of her ring, horns curling. */
function buildCloudBed(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const g = 0.2;
  /* Its wool is the cloud: balls along its back, flattened where it lies.
     White on her pale sky is lost, so a cloud's own shading: a blue sheen on
     the top, slate underneath. */
  const top = phys(0xf2f6ff, { roughness: 0.9, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x86a8e6) });
  const fleece = group(...wool(top, [
    [0, g, 0, 0.2], [0.2, g * 1.05, 0.02, 0.17], [-0.2, g * 0.98, 0, 0.18], [-0.36, g * 0.9, 0.02, 0.14], [0.06, g * 1.5, -0.02, 0.15],
    [-0.14, g * 1.45, 0, 0.14], [0.1, g * 0.8, 0.14, 0.15], [-0.12, g * 0.8, 0.15, 0.15], [0.26, g * 0.7, 0.1, 0.12], [-0.3, g * 0.66, 0.1, 0.12],
  ]));
  const under = group(...wool(phys(0xaebfdc, { roughness: 0.95, sheen: 0.7, sheenColor: new THREE.Color(0x6f8fd0) }), [[-0.1, g * 0.3, 0.08, 0.16], [0.14, g * 0.32, 0.08, 0.15], [-0.32, g * 0.36, 0.06, 0.12], [0.3, g * 0.34, 0.06, 0.11]]));
  under.children.forEach(puff => { puff.scale.y = 0.6; });
  const face = lambHead(k, 0.48, [0.38, g * 1.1, 0.12]);
  const UP = [0.02, 0.08, 0.04] as const, DOWN = [0.05, -0.05, 0.06] as const;
  face.look.group.position.set(...UP);
  const hooves = [-1, 1].map(side => at(group(mesh(new THREE.CapsuleGeometry(0.03, 0.12, 3, 8), phys(FACE, { roughness: 0.7 })), at(frostSleeve(k, 0.12, 0.03), 0, 0, 0)), 0.3, 0.06, side * 0.08 + 0.12).rotateZ(Math.PI / 2));
  const heart = at(core(k, 0.035), 0.2, g * 0.9, 0.26);
  const lit = markings(k, [[0, g * 1.25, 0.2, 0.14, 0.4], [-0.18, g * 1.2, 0.18, 0.12, 0.6], [0.14, g * 1.1, 0.24, 0.1, 0.2]]);
  const front = group(under, fleece, face.face, ...hooves, heart, ...lit);
  formLife(front, {
    seed: 51, head: face, up: UP, down: DOWN, tilt: 0.25, body: fleece, snore: [0.45, 0.42, 0.36],
    lights: [{ at: [0.2, g * 0.9, 0.3], colour: k.c.glow, size: 0.28, base: 0.55 }],
    more: piece => f => {
      // The cloud breathes, each ball a little apart from the rest.
      fleece.children.forEach((puff, i) => piece.size(puff, 1 + Math.sin(f.t * 1.4 + i * 1.3) * 0.025 + f.joy * 0.05));
    },
  });
  return ringForm(front, 104, 1.8);
}

// ------------------------------------------------------------- 3 完全體

/* 雷雲騎士: beside her, curled crystal horns and a visor, a bolt, a cloud shield, cloud wings. */
function buildStormKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const bolt = weapon("bolt", k);
  const cloud = shield("cloud", k, 0.28);
  const dark = phys(FACE, { roughness: 0.7, sheen: 0.4 });
  const w = warrior(k, { lower: "legs", weapon: bolt.object, shield: cloud, hands: dark, front: k.pale, torso: k.fur, hoof: true });
  // Wool over its shoulders and chest: it is still a cloud.
  w.body.add(...wool(k.fur, [[-0.26, 1.2, 0.04, 0.13], [0.26, 1.2, 0.04, 0.13], [0, 1.22, 0.12, 0.14], [0, 0.6, 0.12, 0.13]]));
  const face = lambHead(k, 0.56, [w.neck[0], w.neck[1] - 0.06, w.neck[2]], true);
  helm(k, face.look.head, ["visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = wings("cloud", k, { at: [w.back[0], w.back[1] + 0.12, w.back[2]], span: 0.85, spread: 0.1, back: 0.5 });
  w.front.add(face.face, ...back.map(b => b.pivot));
  formLife(w.front, {
    seed: 53, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: bolt.object,
    wings: back.map(b => ({ ...b, amp: 0.1, speed: 0.5 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xfff0a0, size: 0.4, base: 0.5 }],
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/** A bolt of lightning, crystal lit from within, `length` long, down -Y from the origin. */
function lightning(k: Kit, length: number) {
  const steps = [[0, 0], [0.12, -0.22], [-0.04, -0.4], [0.14, -0.62], [-0.02, -0.8], [0.1, -1]] as const;
  const parts: THREE.Object3D[] = [];
  for (let i = 0; i < steps.length - 1; i += 1) {
    const [x0, y0] = steps[i], [x1, y1] = steps[i + 1];
    const a = new THREE.Vector3(x0 * length, y0 * length, 0), b = new THREE.Vector3(x1 * length, y1 * length, 0);
    const along = b.clone().sub(a);
    const seg = mesh(new THREE.CylinderGeometry(length * 0.035 * (1 - i * 0.12), length * 0.03 * (1 - i * 0.12), along.length(), 6), k.heart);
    seg.position.copy(a).addScaledVector(along, 0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
    parts.push(seg);
  }
  parts.push(at(turned(litCrystal(length * 0.05, length * 0.18, k.shell, k.heart), Math.PI), 0.1 * length, -1.02 * length, 0));
  return group(...parts);
}

/* 風暴公羊: behind her, great curled horns, a crown of lightning, a rainbow and two bolts behind. */
function buildStormRam(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "hoofed", tall: 0.9, chest: k.fur, ruff: k.pale });
  body.add(...wool(k.fur, [[-0.5, 0.35, 0.3, 0.26], [0.5, 0.35, 0.3, 0.26], [0, 0.55, 0.42, 0.28], [-0.3, 0.05, 0.5, 0.22], [0.3, 0.05, 0.5, 0.22], [0, -0.3, 0.45, 0.24]]));
  const face = lambHead(k, 0.8, neck);
  face.look.head.add(crown("bolt", k));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // A rainbow arching behind it, seven bands of crystal.
  const bands = [0xff7a7a, 0xffb36b, 0xffe27a, 0x8fe39a, 0x7ec8ff, 0x8f9cff, 0xc59bff].map((colour, i) => {
    const band = mesh(new THREE.TorusGeometry(1.35 - i * 0.06, 0.03, 4, 48, Math.PI), phys(colour, { roughness: 0.15, clearcoat: 1, emissive: colour, emissiveIntensity: 0.35, transparent: true, opacity: 0.85 }));
    return band;
  });
  const rainbow = group(...bands, mesh(new THREE.TorusGeometry(1.39, 0.01, 4, 48, Math.PI), k.trim));
  rainbow.position.set(0, 0.3, -0.6);
  const bolts = [-1, 1].map(side => {
    const one = lightning(k, 0.9);
    one.position.set(side * 1.15, 1.1, -0.3);
    one.rotation.z = side * 0.25;
    return one;
  });
  const moon = at(group(mesh(new THREE.IcosahedronGeometry(0.1, 1), k.heart), mesh(new THREE.TorusGeometry(0.15, 0.018, 4, 32), k.trim)), heartAt[0], heartAt[1], heartAt[2] + 0.12);
  const front = group(rainbow, ...bolts, body, moon, face.face);
  formLife(front, {
    seed: 57, head: face, up: UP, down: DOWN, body,
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xfff0b0, size: 0.7, base: 0.85 }, { parent: face.look.head, at: [0, 0.6, 0.12], colour: 0xffe27a, size: 0.5, base: 0.6 }],
    more: piece => {
      const sparks = new Motes(piece, front, 10, new THREE.OctahedronGeometry(0.03, 0), k.heart);
      return f => {
        // Now and then a bolt flashes; between, the rainbow glows.
        const flash = f.act(13, 6, 0.5);
        bolts.forEach((bolt, i) => piece.size(bolt, 1 + (flash >= 0 && i === Math.floor(f.t / 6) % 2 ? Math.sin(flash * Math.PI) * 0.15 : 0)));
        sparks.show(true);
        for (let i = 0; i < 10; i += 1) {
          const a = hash(i) * TAU + f.t * 0.3;
          sparks.set(i, Math.cos(a) * 1.2, 0.3 + Math.sin(a) * 1.2, -0.5, 0.6 + 0.4 * Math.sin(f.t * 3 + i), f.t, i);
        }
      };
    },
  });
  return behindForm(front);
}

export const LAMB_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCloudBed, 3: buildStormKnight, 4: buildStormRam };
