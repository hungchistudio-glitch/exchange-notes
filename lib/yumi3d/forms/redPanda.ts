import * as THREE from "three";

import { buildRedPanda } from "../companions";
import { group, mesh, phys } from "../outfitKit";
import { Glow } from "../souls/props";
import { TAU } from "../souls/soul";
import { crystal, gem, litCrystal, type FormPiece } from "./crystal";
import { matureEyes } from "./eyes";
import {
  addTail, at, behindForm, besideForm, core, crown, fangs, foldedPaws, forePaws, formLife, frosted, guardian, head, helm, kitOf, lyingBody, mane, markings,
  ringForm, shield, sized, tipJewel, turned, warrior, type Colours, type Kit,
} from "./kit";

/* =========================================================
   The red panda's forms (Chi, 2026-12-12): 竹影武僧 → 月輪守護.
   Sleepy and unhurried, so its route is the monk's, by moonlight.

     0 寶寶   asleep across the top of her like a hat (companions.ts)
     1 少年   竹燈小貓熊: crystal at the tips of its ears, the rings of its
              tail beginning to glow, almond eyes; a little bigger
     2 成年   午睡貓熊: lying asleep along the top of her ring, a hood of
              crystal leaves, its ringed tail hanging over the edge
     3 完全體 竹影武僧: standing beside her in a crystal rain hat and visor,
              a bamboo staff of crystal, a pot-lid shield, a lantern on
              its back
     4 究極體 月輪守護: a guardian behind her, a great crystal crescent
              behind it, a little moon on its brow, a full moon in its
              chest, its ringed tail lit ring by ring
   ========================================================= */

const COLOURS: Colours = { body: 0xc4582b, pale: 0xfff4e6, dark: 0x3a1f16, crystal: 0xffe08a, glow: 0xffc24a, core: 0xfff0b0, iris: 0xffb84a };
const RINGS = (n: number, a: number, b: number, tip: number) => {
  const stops: Array<[number, number]> = [];
  for (let i = 0; i <= n; i += 1) stops.push([i / (n + 1), i === n ? tip : i % 2 ? b : a]);
  stops.push([1, tip]);
  return stops;
};

/** Its head: the cream brows and cheeks and the rust tear lines of the kit, lit once grown. */
function pandaHead(k: Kit, scale: number, place: readonly [number, number, number], visor = false) {
  const lit = k.g.glowing > 0.4;
  const cream = lit ? phys(k.c.pale, { roughness: 0.6, sheen: 0.8, emissive: k.c.glow, emissiveIntensity: k.g.glowing * 0.5 }) : k.pale;
  return head(k, { fur: k.c.body, pale: 0xfff6ea, ears: "round", inner: 0xfff1df, muzzle: 0.23, nose: 0x1b0f0c, eye: 0.074, wide: 1.16 }, {
    stage: k.g.stage, scale, at: place, visor, mouth: [0, -0.235, 0.55], mouthSize: 0.085,
    dress(look) {
      for (const side of [-1, 1]) {
        const brow = sized(mesh(new THREE.SphereGeometry(0.085, 11, 8), cream, side * 0.22, 0.25, 0.37), 1.15 + k.g.sharp * 0.4, 0.62 - k.g.sharp * 0.2, 0.5);
        brow.rotation.z = side * k.g.sharp * 0.4;
        const cheek = sized(mesh(new THREE.SphereGeometry(0.16, 12, 9), cream, side * 0.39, -0.12, 0.2), 0.8 + k.g.mane * 0.3, 0.82, 0.75);
        const tear = sized(mesh(new THREE.SphereGeometry(0.07, 10, 8), k.fur, side * 0.255, -0.1, 0.375), 0.62, 1.25 + k.g.sharp * 0.5, 0.6);
        look.head.add(brow, cheek, tear);
      }
      // Crystal at the tips of its ears, bigger with each form.
      look.ears.forEach(ear => ear.add(at(tipJewel(k, 0.05), 0, 0.3, 0.02)));
      fangs(k, look.head, [0, -0.25, 0.52], 0.05);
    },
  });
}

// ------------------------------------------------------------- 1 少年

/* 竹燈小貓熊: the kit itself, waking: crystal ears, a tail beginning to glow, almond eyes. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const kit = buildRedPanda(({ look, tail, ringed, paws }) => {
    matureEyes(look, { stage: 1, size: 0.074, iris: COLOURS.iris, glow: COLOURS.glow, brow: COLOURS.dark, wide: 1.16 });
    look.ears.forEach(ear => ear.add(at(tipJewel(k, 0.075), 0, 0.3, 0.02)));
    // Its pale rings begin to glow (竹燈: a lantern of bamboo), the tip turning to crystal.
    const lit = frosted(k, ringed, k.g);
    lit.emissiveIntensity = 0.5;
    tail.mesh.material = lit;
    paws.forEach(paw => paw.add(at(litCrystal(0.014, 0.05, k.shell, k.heart), 0, -0.02, 0.08)));
  });
  const front = group(kit);
  front.scale.setScalar(1.16);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 午睡貓熊: asleep along the top of her ring, a hood of crystal leaves, its tail over the edge. */
function buildNapper(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const g = 0.19;
  const { body, shoulder, hip, chest } = lyingBody(k, { length: 0.62, girth: g, belly: k.dark, socks: k.dark });
  body.position.y = g;
  const [sx, sy, sz] = [shoulder.x, shoulder.y + g, shoulder.z];
  const face = pandaHead(k, 0.5, [sx + 0.2, sy + 0.04, sz + 0.1]);
  helm(k, face.look.head, ["hood"]);
  // Its head down on its paws: asleep, as it most often is.
  const UP = [0.02, 0.1, 0.06] as const, DOWN = [0.08, -0.05, 0.1] as const;
  face.look.group.position.set(...UP);
  const flank = markings(k, [[0.1, g + 0.04, g * 0.9, 0.12, 0.9], [-0.06, g + 0.06, g * 0.9, 0.12, 0.9], [-0.22, g + 0.02, g * 0.86, 0.09, 0.4]]);
  const ruff = at(mane(k, 0.16), sx + 0.04, sy + 0.06, sz);
  const heart = at(core(k, 0.04), chest.x + 0.02, chest.y + g - 0.03, chest.z);
  const paws = foldedPaws(k, new THREE.Vector3(sx, sy, sz), g, 0.2);
  const front = group(body, face.face, ...flank, ruff, heart, ...paws);
  // Its tail over the front of her ring and hanging down it, as the kit's does.
  const tail = addTail(front, frosted(k, RINGS(12, 0xb84e24, 0xf0b077, 0x2c1813), k.g), 1.0, 0.12, [hip.x + 0.06, hip.y + g * 0.6, 0.2], Math.PI - 0.2, 0.3, 0, { lean: -0.54, segments: 22 });
  formLife(front, { seed: 21, head: face, up: UP, down: DOWN, tilt: 0.25, body, tails: [tail], snore: [0.5, 0.45, 0.4], lights: [{ at: [chest.x + 0.02, chest.y + g - 0.03, chest.z + 0.05], colour: 0xffd27a, size: 0.3, base: 0.7 }] });
  return ringForm(front, 96, 1.3);
}

// ------------------------------------------------------------- 3 完全體

/** A rain hat of crystal: a wide low cone, a platinum rim, a lit gem. */
function rainHat(k: Kit) {
  const glass = crystal(k.c.crystal, k.c.glow, 0.4, 0.78);
  glass.side = THREE.DoubleSide;
  const cone = mesh(new THREE.ConeGeometry(0.82, 0.34, 28, 1, true), glass, 0, 0.5, 0);
  const rim = turned(mesh(new THREE.TorusGeometry(0.82, 0.02, 4, 48), k.trim, 0, 0.33, 0), Math.PI / 2);
  // Its ribs of platinum lie on the cone, apex to rim, like a bamboo hat's.
  const apex = new THREE.Vector3(0, 0.67, 0), up = new THREE.Vector3(0, 1, 0);
  const ribs = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * TAU;
    const rimAt = new THREE.Vector3(Math.cos(a) * 0.83, 0.33, Math.sin(a) * 0.83);
    const along = rimAt.clone().sub(apex);
    const rib = mesh(new THREE.CylinderGeometry(0.005, 0.008, along.length(), 4), i % 4 ? k.trim : k.light);
    rib.position.copy(apex).addScaledVector(along, 0.5);
    rib.quaternion.setFromUnitVectors(up, along.normalize());
    return rib;
  });
  const knob = at(litCrystal(0.05, 0.16, k.shell, k.heart), 0, 0.64, 0);
  const hat = group(cone, rim, ...ribs, knob);
  hat.rotation.x = -0.18;
  return hat;
}

/** 竹節水晶棍: a staff of crystal bamboo, platinum at every node, a crescent at its head. Grip at the origin, up +Y. */
function bambooStaff(k: Kit) {
  const parts: THREE.Object3D[] = [];
  const nodes = [-0.32, -0.05, 0.22, 0.49, 0.76, 1.0];
  for (let i = 0; i < nodes.length - 1; i += 1) {
    const length = nodes[i + 1] - nodes[i] - 0.012;
    parts.push(mesh(new THREE.CylinderGeometry(0.021, 0.024, length, 8), k.shell, 0, nodes[i] + length / 2 + 0.006, 0));
  }
  for (const y of nodes) {
    parts.push(turned(mesh(new THREE.TorusGeometry(0.026, 0.006, 3, 10), k.trim, 0, y, 0), Math.PI / 2));
  }
  // A leaf of crystal off the top node, and the crescent finial holding a lit stone.
  const leaf = sized(mesh(new THREE.SphereGeometry(1, 10, 8), k.shell, 0.05, 0.8, 0), 0.016, 0.08, 0.006);
  leaf.rotation.z = -0.8;
  const crescent = mesh(new THREE.TorusGeometry(0.1, 0.014, 4, 24, Math.PI * 1.4), k.trim, 0, 1.12, 0);
  crescent.rotation.z = -Math.PI * 0.2 - Math.PI / 2;
  const stone = at(gem(0.04, k.shell, k.trim, k.heart), 0, 1.12, 0.004);
  const cap = mesh(new THREE.ConeGeometry(0.024, 0.06, 8), k.trim, 0, -0.35, 0);
  cap.rotation.x = Math.PI;
  return group(...parts, leaf, crescent, stone, cap);
}

/** 鍋蓋圓盾: a pot lid of woven crystal, platinum ribs and rim, a stone for its knob. Faces +Z. */
function potLid(k: Kit, r: number) {
  // A shallow dome out to the rim: its sphere's radius and centre from the rim and its rise.
  const rise = r * 0.24, R = (r * r + rise * rise) / (2 * rise), centre = rise - R;
  const surface = (rho: number) => centre + Math.sqrt(R * R - rho * rho);
  const dome = mesh(new THREE.SphereGeometry(R, 24, 6, 0, TAU, 0, Math.asin(r / R)), k.shell, 0, 0, centre);
  dome.rotation.x = Math.PI / 2;
  const rim = mesh(new THREE.TorusGeometry(r, r * 0.055, 4, 32), k.trim);
  const up = new THREE.Vector3(0, 1, 0);
  const ribs = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU;
    const from = new THREE.Vector3(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2, surface(r * 0.2) + 0.003);
    const to = new THREE.Vector3(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, surface(r * 0.97) + 0.003);
    const along = to.clone().sub(from);
    const rib = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, along.length(), 4), k.trim);
    rib.position.copy(from).addScaledVector(along, 0.5);
    rib.quaternion.setFromUnitVectors(up, along.normalize());
    return rib;
  });
  const weave = [0.45, 0.72].map(f => mesh(new THREE.TorusGeometry(r * f, 0.0045, 3, 28), k.light, 0, 0, surface(r * f) + 0.002));
  const knob = at(gem(r * 0.16, k.shell, k.trim, k.heart), 0, 0, rise + r * 0.03);
  return group(dome, rim, ...ribs, ...weave, knob);
}

/* 竹影武僧: a monk beside her, rain hat and visor, a bamboo staff, a pot lid, a lantern on its back. */
function buildMonk(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const staff = { object: bambooStaff(k) };
  const lid = potLid(k, 0.27);
  const w = warrior(k, { lower: "legs", weapon: staff.object, shield: lid, hands: k.dark, front: k.dark });
  const face = pandaHead(k, 0.56, [w.neck[0], w.neck[1] - 0.09, w.neck[2]], true);
  helm(k, face.look.head, ["visor"]);
  face.look.head.add(rainHat(k));
  const UP = [0, 0.06, 0.04] as const, DOWN = [0, -0.05, 0.12] as const;
  face.look.group.position.set(...UP);
  // A lantern on a pole over its shoulder.
  const lantern = shield("lantern", k, 0.12);
  const pole = group(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6), k.dark, 0, 0.35, 0), at(lantern, 0.16, 0.66, 0));
  pole.position.set(-0.18, 1.0, -0.24);
  pole.rotation.z = 0.5;
  pole.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), k.trim, 0.16, 0.76, 0));
  w.front.add(face.face, pole);
  const tail = addTail(w.front, frosted(k, RINGS(12, 0xb84e24, 0xf0b077, 0x2c1813), k.g), 1.0, 0.13, [0, 0.66, -0.2], -2.4, -0.4, 0, { lean: -0.6, segments: 22 });
  formLife(w.front, {
    seed: 23, head: face, up: UP, down: DOWN, body: w.body, tails: [tail], swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: staff.object,
    lights: [
      { at: [0, 1.05, 0.3], colour: 0xffd27a, size: 0.34, base: 0.75 },
      { parent: lantern, at: [0, 0, 0], colour: 0xffc24a, size: 0.4, base: 0.9 },
      { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xffd890, size: 0.45, base: 0.45 },
    ],
    float: [{ part: lantern, amp: 0.012, speed: 2.2 }],
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 月輪守護: a guardian behind her with a great crystal crescent, a moon on its brow and in its chest. */
function buildMoonGuardian(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { chest: k.fur, ruff: k.pale });
  const face = pandaHead(k, 0.98, neck);
  face.look.head.add(crown("moon", k));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // The crescent: a great arc of crystal behind it, lit along its inner edge, stars at its horns.
  const arc = Math.PI * 1.25;
  const moon = mesh(new THREE.TorusGeometry(1.2, 0.11, 4, 48, arc), k.shell);
  const edge = mesh(new THREE.TorusGeometry(1.1, 0.012, 4, 48, arc), k.light);
  const rim = mesh(new THREE.TorusGeometry(1.31, 0.014, 4, 48, arc), k.trim);
  const ends = [0, arc].map(a => at(gem(0.07, k.shell, k.trim, k.heart), Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0.08));
  const stars = Array.from({ length: 9 }, (_, i) => {
    const a = arc + 0.25 + (i / 8) * (TAU - arc - 0.5);
    return sized(mesh(new THREE.OctahedronGeometry(0.03 + (i % 3) * 0.012, 0), k.heart, Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0), 1, 1.4, 0.5);
  });
  const crescent = group(moon, edge, rim, ...ends, ...stars);
  crescent.rotation.z = Math.PI * 0.6;
  crescent.position.set(-0.05, 0.75, -0.45);
  // A full moon in its chest.
  const full = at(group(mesh(new THREE.IcosahedronGeometry(0.11, 2), k.heart), turned(mesh(new THREE.TorusGeometry(0.15, 0.02, 4, 24), k.trim), 0)), heartAt[0], heartAt[1], heartAt[2] + 0.04);
  const paws = forePaws(k, [-0.42, 0.42], 0.36, -0.45, 0.42, 0.09);
  const front = group(crescent, body, full, face.face, ...paws);
  // Its great ringed tail sweeping behind her, and a light running down it ring by ring.
  const tail = addTail(front, frosted(k, RINGS(14, 0xd9874f, 0xffe2b8, 0x5a3424), k.g), 1.5, 0.15, [0.45, -0.55, -0.25], -0.9, -1.2, 0, { lean: -0.2, segments: 26, around: 12 });
  (tail.tail.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55;
  formLife(front, {
    seed: 27, head: face, up: UP, down: DOWN, body, tails: [tail],
    lights: [
      { at: [heartAt[0], heartAt[1], heartAt[2] + 0.1], colour: 0xfff0b0, size: 0.7, base: 0.85 },
      { parent: face.look.head, at: [0, 0.6, 0.12], colour: 0xffe08a, size: 0.5, base: 0.6 },
    ],
    spin: [{ part: crescent, speed: 0.04, axis: "z" }],
    more: piece => {
      const runner = new Glow(piece, front, 0xffd27a, 0.38);
      const p = new THREE.Vector3();
      return f => {
        // One ring lit after another, root to tip.
        tail.tail.along((f.t * 0.22) % 1, p);
        tail.root.updateMatrix();
        runner.sprite.position.copy(p.applyMatrix4(tail.root.matrix));
        runner.set(0.8 + f.joy * 0.4 + f.night * 0.3, 1 + Math.sin(f.t * 6) * 0.1);
      };
    },
  });
  return behindForm(front);
}

export const RED_PANDA_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildNapper, 3: buildMonk, 4: buildMoonGuardian };
