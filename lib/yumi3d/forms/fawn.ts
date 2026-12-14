import * as THREE from "three";

import { buildForestFawn } from "../hatchlings";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { furred } from "../souls/creatures";
import { Motes } from "../souls/props";
import { hash, TAU } from "../souls/soul";
import { crystalGeometry, gem, type FormPiece } from "./crystal";
import { matureEyes } from "./eyes";
import {
  addTail, at, behindForm, besideForm, core, foldedPaws, formLife, frostSleeve, guardian, head, helm, kitOf, lyingBody, mane, markings,
  ringForm, shield, sized, still, warrior, weapon, type Colours, type Kit,
} from "./kit";

/* =========================================================
   The fawn's forms (Chi, 2026-12-12): 森林騎士 → 森之守護.
   A word for every blossom, still: its antlers flower as it learns.

     0 寶寶   on its hoop of leaves on a chain (hatchlings.ts)
     1 少年   花角小鹿: a crystal flower on each tine, its spots glowing
     2 成年   花冠鹿: lying along her ring, forked antlers in flower
     3 完全體 森林騎士: beside her, crystal antlers through a visor, a bow
              of vine, a leaf for a shield
     4 究極體 森之守護: behind her, antlers grown like a tree in full
              flower, petals drifting round it, a heart of light
   ========================================================= */

const COLOURS: Colours = { body: 0xc98a52, pale: 0xfff2e0, dark: 0x7a4a22, crystal: 0xffc2d8, glow: 0xff7fb0, core: 0xfff0f6, iris: 0xffb84a };
const BARK = 0xa8784a;

/** A crystal blossom: five petals and a gold heart, `r` across, facing +Z. */
function blossom(k: Kit, r: number) {
  const petals = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * TAU;
    const petal = sized(mesh(new THREE.SphereGeometry(1, 6, 4), k.shell, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0), r * 0.5, r * 0.34, r * 0.14);
    petal.rotation.z = a;
    return petal;
  });
  return group(...petals, mesh(new THREE.IcosahedronGeometry(r * 0.26, 0), k.heart, 0, 0, r * 0.1));
}

/** One branch of antler from point to point, thinning to its tip. */
const branch = (material: THREE.Material, points: ReadonlyArray<readonly [number, number, number]>, r: number, segments = 12) =>
  mesh(taperedTube(new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))), t => r * (1.1 - t * 0.55), segments, 6), material);

/**
 * Its antlers, in head units, `q` how tall: a main beam forking twice, and at
 * `tree` a twig either side of every tine, a blossom on every tip. Returns the
 * antlers and the blossoms (which a soul may open and close).
 */
function antlers(k: Kit, q: number, material: THREE.Material, o: { tree?: boolean; bloom?: number } = {}) {
  const parts: THREE.Object3D[] = [];
  const tips: Array<[number, number, number]> = [];
  for (const side of [-1, 1]) {
    const p0 = [side * 0.14, 0.42, -0.02] as const;
    const p1 = [side * 0.24, 0.42 + 0.2 * q, -0.05] as const;
    const p2 = [side * 0.4, 0.42 + 0.36 * q, -0.04] as const;
    const p3 = [side * 0.46, 0.42 + 0.56 * q, 0] as const;
    parts.push(branch(material, [p0, p1, p2, p3], 0.03 + q * 0.004, 14));
    const inner = [[side * 0.18, p1[1] + 0.15 * q, -0.02], [side * 0.14, p1[1] + 0.28 * q, 0.02]] as const;
    const outer = [[side * 0.55, p2[1] + 0.04 * q, 0], [side * 0.66, p2[1] + 0.12 * q, 0.03]] as const;
    parts.push(branch(material, [p1, ...inner], 0.022), branch(material, [p2, ...outer], 0.021));
    tips.push([...p3], [...inner[1]], [...outer[1]]);
    if (o.tree) {
      // Grown like a tree: every tine forks again, twigs out and up.
      for (const [end, lean] of [[p3, 1], [inner[1], -0.6], [outer[1], 1.2]] as const) {
        for (const turn of [-1, 1]) {
          const tip = [end[0] + side * (0.1 * lean + turn * 0.08) * q, end[1] + (0.14 + (turn > 0 ? 0.04 : 0)) * q, end[2] + turn * 0.04] as const;
          parts.push(branch(material, [end, [(end[0] + tip[0]) / 2 + side * 0.02, (end[1] + tip[1]) / 2, (end[2] + tip[2]) / 2], tip], 0.014, 8));
          tips.push([...tip]);
        }
      }
    }
  }
  const bloom = o.bloom ?? 0.09;
  const blossoms = tips.map(([x, y, z], i) => at(blossom(k, bloom * (0.85 + hash(i) * 0.3)), x, y, z + 0.03));
  return { antlers: group(still(...parts), ...blossoms), blossoms };
}

/** Its spots, glowing more with each form, laid on its back or its brow. */
const spotsOf = (k: Kit, places: ReadonlyArray<readonly [number, number, number, number]>) => {
  const lit = std(k.c.pale, 0, 0.5, { emissive: k.c.glow, emissiveIntensity: 0.12 + k.g.stage * 0.1 });
  return places.map(([x, y, z, r]) => sized(mesh(new THREE.SphereGeometry(1, 8, 6), lit, x, y, z), r, r * 0.8, r * 0.35));
};

/** Its head: long ears like leaves, cream brows, spots, antlers in flower. */
function fawnHead(k: Kit, scale: number, place: readonly [number, number, number], antler: { q: number; material: THREE.Material; tree?: boolean; bloom?: number }, visor = false) {
  let blossoms: THREE.Object3D[] = [];
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", inner: 0xf2b9a4, muzzle: 0.19, nose: 0x2a1712, eye: 0.1, wide: 0.92 }, {
    stage: k.g.stage, scale, at: place, visor, mouth: [0, -0.26, 0.48], mouthSize: 0.07,
    dress(look) {
      for (const side of [-1, 1]) {
        const shell = sized(mesh(new THREE.SphereGeometry(0.19, 14, 10), furred(k.c.body)), 1.35, 0.5, 0.3);
        const inner = sized(mesh(new THREE.SphereGeometry(0.14, 12, 8), std(0xf4c3b0, 0, 0.7), side * 0.01, 0, 0.035), 1.3, 0.44, 0.2);
        const ear = group(group(shell, inner));
        ear.children[0].position.x = side * 0.2;
        ear.position.set(side * 0.38, 0.2, -0.04);
        ear.rotation.z = side * 0.22;
        look.head.add(ear);
        look.ears.push(ear);
        look.head.add(sized(mesh(new THREE.SphereGeometry(0.045, 10, 8), furred(k.c.pale), side * 0.16, 0.25, 0.4), 1.2, 0.7, 0.5));
      }
      look.head.add(...spotsOf(k, [[0, 0.36, 0.36, 0.027], [-0.1, 0.42, 0.27, 0.027], [0.11, 0.43, 0.26, 0.027], [0, 0.48, 0.18, 0.027]]));
      const grown = antlers(k, antler.q, antler.material, { tree: antler.tree, bloom: antler.bloom });
      blossoms = grown.blossoms;
      look.head.add(grown.antlers);
      if (k.g.stage >= 3) look.head.add(at(gem(0.05, k.shell, k.trim, k.heart), 0, 0.3, 0.44));
    },
  });
  return { ...made, blossoms };
}

// ------------------------------------------------------------- 1 少年

/* 花角小鹿: a crystal flower opening on each tine, its spots glowing. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const fawn = buildForestFawn(({ look, antlers: horns, tips, spots }) => {
    matureEyes(look, { stage: 1, size: 0.1, iris: COLOURS.iris, glow: COLOURS.glow, brow: COLOURS.dark, wide: 0.92 });
    for (const [x, y, z] of tips) horns.add(at(blossom(k, 0.075), x, y, z + 0.03));
    const lit = std(COLOURS.pale, 0, 0.5, { emissive: COLOURS.glow, emissiveIntensity: 0.22 });
    spots.forEach(spot => { spot.material = lit; });
  });
  const front = group(fawn);
  front.scale.setScalar(1.15);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 花冠鹿: lying along her ring, its forked antlers in flower, its spots lit. */
function buildCrowned(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const g = 0.16;
  const hooves = phys(0x3a241a, { roughness: 0.4, clearcoat: 0.6 });
  const { body, shoulder, hip, chest } = lyingBody(k, { length: 0.62, girth: g, belly: k.pale, socks: hooves });
  body.position.y = g;
  const [sx, sy, sz] = [shoulder.x, shoulder.y + g, shoulder.z];
  const face = fawnHead(k, 0.46, [sx + 0.18, sy + 0.14, sz + 0.08], { q: 1, material: std(BARK, 0, 0.7), bloom: 0.085 });
  const UP = [0.02, 0.1, 0.04] as const, DOWN = [0.07, -0.04, 0.08] as const;
  face.look.group.position.set(...UP);
  const paws = foldedPaws(k, new THREE.Vector3(sx, sy, sz), g * 0.8, 0.2, { socks: hooves });
  // Its spots down its back, lit, and lines of light on its flank.
  const back = spotsOf(k, Array.from({ length: 9 }, (_, i) => [sx - 0.06 - i * 0.07, g * 1.9 - Math.abs(i - 3) * 0.006, (i % 2 ? 1 : -1) * 0.05 + 0.02, 0.022] as const));
  const flank = markings(k, [[0.04, g + 0.03, g * 0.92, 0.1, 0.9], [-0.12, g + 0.03, g * 0.9, 0.1, 0.8], [-0.24, g + 0.02, g * 0.86, 0.08, 0.6]]);
  const heart = at(core(k, 0.032), chest.x, chest.y + g - 0.02, chest.z);
  const front = group(body, face.face, ...paws, ...back, ...flank, heart);
  const puff = addTail(front, k.pale, 0.1, (t: number) => 0.05 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) + 0.012, [hip.x - 0.02, hip.y + g * 1.3, 0], 2.4, 0.3, 0, { segments: 8, around: 10 });
  formLife(front, {
    seed: 61, head: face, up: UP, down: DOWN, tilt: 0.2, body, tails: [puff], snore: [0.45, 0.4, 0.42],
    lights: [{ at: [chest.x, chest.y + g, chest.z + 0.05], colour: k.c.glow, size: 0.26, base: 0.55 }],
    more: piece => f => {
      // The blossoms open with the day's words; a finger opens them all.
      const open = Math.min(1, 0.55 + f.world.study * 0.45 + f.joy);
      face.blossoms.forEach((one, i) => piece.size(one, Math.max(0.05, open * (0.92 + Math.sin(f.t * 1.3 + i) * 0.08))));
    },
  });
  return ringForm(front, 102, 1.7);
}

// ------------------------------------------------------------- 3 完全體

/* 森林騎士: beside her, crystal antlers through its visor, a bow of vine, a leaf shield. */
function buildForestKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const bow = weapon("bow", k);
  const leaf = shield("leaf", k, 0.27);
  const hooves = phys(0x3a241a, { roughness: 0.4, clearcoat: 0.6 });
  const w = warrior(k, { lower: "legs", weapon: bow.object, shield: leaf, hands: hooves, front: k.pale, hoof: true });
  const face = fawnHead(k, 0.54, [w.neck[0], w.neck[1] - 0.06, w.neck[2]], { q: 1.15, material: k.shell, bloom: 0.08 }, true);
  helm(k, face.look.head, ["visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // A cape of leaves down its back, vine at its shoulders.
  const leafy = phys(0x6fae62, { roughness: 0.45, clearcoat: 0.5, side: THREE.DoubleSide });
  const cape = Array.from({ length: 9 }, (_, i) => {
    const row = Math.floor(i / 3), col = (i % 3) - 1;
    const one = sized(mesh(new THREE.SphereGeometry(1, 8, 6), i % 2 ? leafy : k.clear, col * 0.15, 1.18 - row * 0.2, -0.2 - row * 0.02), 0.08, 0.15, 0.015);
    one.rotation.z = col * 0.3;
    return one;
  });
  w.body.add(...cape, ...spotsOf(k, [[-0.16, 1.0, 0.21, 0.025], [0.17, 0.92, 0.22, 0.022], [-0.1, 0.78, 0.22, 0.02]]));
  w.front.add(face.face);
  formLife(w.front, {
    seed: 63, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: bow.object,
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xffd0e4, size: 0.4, base: 0.5 }],
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 森之守護: behind her, antlers grown like a tree in full flower, petals drifting round it. */
function buildForestGuardian(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { chest: k.fur, ruff: k.pale });
  body.add(...spotsOf(k, [[-0.42, 0.3, 0.42, 0.05], [0.44, 0.24, 0.42, 0.05], [-0.3, -0.05, 0.5, 0.045], [0.32, -0.1, 0.5, 0.045], [-0.5, 0.0, 0.25, 0.04], [0.52, 0.02, 0.25, 0.04]]));
  // Bark that turns to crystal toward the tips is too much for one material: bark, its blossoms crystal.
  const face = fawnHead(k, 0.92, neck, { q: 1.55, material: std(BARK, 0.1, 0.55, { emissive: k.c.glow, emissiveIntensity: 0.05 }), tree: true, bloom: 0.1 });
  face.look.head.add(at(mane(k, 0.4), 0, -0.2, -0.2));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // A ring of vine behind its head, crystal leaves along it.
  const vine = mesh(new THREE.TorusGeometry(0.62, 0.016, 4, 48), k.trim);
  const halo = group(vine, ...Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * TAU;
    return at(sized(mesh(crystalGeometry(0.05, 0.14, 4), i % 2 ? k.shell : k.clear), 1, 1, 0.4).rotateZ(a - Math.PI / 2 + 0.6), Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.01);
  }));
  halo.position.set(neck[0], neck[1] + 0.25, neck[2] - 0.45);
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const hooves = phys(0x3a241a, { roughness: 0.4, clearcoat: 0.6 });
  const feet = [-1, 1].map(side => at(group(
    sized(mesh(new THREE.SphereGeometry(0.16, 14, 10), k.fur), 1, 1.1, 1),
    at(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 12), hooves), 0, -0.15, 0.04),
    at(frostSleeve(k, 0.16, 0.1), 0, -0.02, 0),
  ), side * 0.34, -0.78, 0.46));
  const front = group(halo, body, heart, ...feet, face.face);
  const petal = phys(COLOURS.crystal, { roughness: 0.4, side: THREE.DoubleSide, emissive: COLOURS.glow, emissiveIntensity: 0.2 });
  formLife(front, {
    seed: 67, head: face, up: UP, down: DOWN, body,
    spin: [{ part: halo, speed: 0.12, axis: "z" }],
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xffd6e8, size: 0.7, base: 0.85 }],
    more: piece => {
      const petals = new Motes(piece, front, 16, new THREE.CircleGeometry(0.035, 6), petal);
      return f => {
        const open = Math.min(1, 0.7 + f.world.study * 0.3 + f.joy);
        face.blossoms.forEach((one, i) => piece.size(one, Math.max(0.05, open * (0.9 + Math.sin(f.t * 1.1 + i * 0.7) * 0.1))));
        // Petals drifting down round it, turning as they go.
        petals.show();
        for (let i = 0; i < 16; i += 1) {
          const u = (f.t * 0.07 + hash(i)) % 1, a = hash(i + 5) * TAU + u * 2;
          petals.set(i, Math.cos(a) * (0.9 + hash(i + 2) * 0.5), 1.5 - u * 2.6, Math.sin(a) * 0.4 + 0.2, Math.sin(u * Math.PI) * 1.1, u * 7 + i, u * 5, i);
        }
      };
    },
  });
  return behindForm(front);
}

export const FAWN_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCrowned, 3: buildForestKnight, 4: buildForestGuardian };
