import * as THREE from "three";

import { group, mesh, taperedTube } from "../outfitKit";
import { litCrystal } from "./crystal";
import { armour, at, claws, core, frostSleeve, limb, mane, markings, paw, plates, sized, turned, type Kit, type V3 } from "./kit";

/* =========================================================
   究極體的身體 · a guardian's body (Chi, 2026-12-14: 把每個寵物一一做完美 ·
   究極體的身體 → 神獸感)

   Sixteen of the nineteen ultimates were one head on one ball: a snowman,
   with feet, where it had them, floating under it. Each now has the body of
   what it is, held as a guardian statue holds itself: a deep chest, a long
   neck carried high, the head smaller against them, and everything joined
   from the skull to the ground.

     beast   sits upright, forelegs straight, haunches folded at its sides
     hoofed  stands, its barrel running back behind it
     bird    breast forward on two taloned legs
     bat     a bird's stance in fur, broad above and narrow below
     insect  thorax and a banded abdomen, on six jointed legs
     sea     a chest and throat whose body its own file carries on
     snail   a column rising out of a wide foot
     octopus a trunk opening into arms that curl along the ground
     crab    a wide shell on six legs, arms out to its claws
     jelly   a narrow trunk trailing ribbons

   All of it is coat, so the one skin (skin/) joins it: parts only need to
   reach well into each other. The armour, the core and the lines of light
   lie on the chest, at the same places for every build.
   ========================================================= */

export type Build = "beast" | "hoofed" | "bird" | "bat" | "insect" | "sea" | "snail" | "octopus" | "crab" | "jelly";

const SIDES = [-1, 1] as const;

const ball = (material: THREE.Material, [x, y, z]: V3, [rx, ry, rz]: V3) =>
  sized(mesh(new THREE.SphereGeometry(1, 16, 12), material, x, y, z), rx, ry, rz);

/** A smooth tube through `points`, its radius running through `radii` along it. */
export function trunk(material: THREE.Material, points: readonly V3[], radii: readonly number[], segments = 22, radial = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const radius = (t: number) => {
    const s = Math.min(1, Math.max(0, t)) * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(s)), f = s - i;
    const w = (1 - Math.cos(Math.PI * f)) / 2;
    return radii[i] + (radii[i + 1] - radii[i]) * w;
  };
  return mesh(taperedTube(curve, radius, segments, radial), material);
}

/** Where its head is carried, from its chest's middle: high on a long neck, or lower on a thick one. */
const carriedAt = (tall: number): V3 => [-0.14, 1.34 * tall, 0.34];

/** What it wears, and how tall its neck is (1: the longest). */
type Dress = { coat: THREE.Material; bib: THREE.Material; sock: THREE.Material; tall: number };

/** The chest and the long neck every guardian has, from inside its chest to inside its skull. */
function chestAndNeck({ coat, bib, tall }: Dress, o: { wide?: number; throat?: number; deep?: number } = {}) {
  const wide = o.wide ?? 1, throat = (o.throat ?? 1) * (1 + (1 - tall) * 1.5), deep = o.deep ?? 1;
  return [
    ball(coat, [0, 0.1, 0.04], [0.46 * wide, 0.56, 0.46 * deep]),
    ball(bib, [0, 0.16, 0.28 * deep], [0.33 * wide, 0.46, 0.3]),
    trunk(coat, [[0, 0.3, 0], [-0.04, 0.72 * tall, 0], [-0.1, 1.06 * tall, 0.12], [-0.14, 1.3 * tall, 0.28]], [0.38 * throat, 0.29 * throat, 0.225 * throat, 0.21 * throat], 16),
    // The pale of its throat runs up under its chin.
    trunk(bib, [[-0.01, 0.42, 0.22], [-0.06, 0.82 * tall, 0.16], [-0.12, 1.12 * tall, 0.26]], [0.24 * throat, 0.18 * throat, 0.15 * throat], 12),
  ];
}


/** A foot with its toes and claws, and its leg's crystal above it. */
function foot(k: Kit, sock: THREE.Material, where: V3, size: number, hoof: boolean) {
  return [
    at(paw(sock, size, { toes: 4, hoof }), ...where),
    ...(hoof ? [] : [at(claws(k, size * 0.8), where[0], where[1] - size * 0.12, where[2] + size * 0.95)]),
  ];
}

/** Forelegs standing straight under its shoulders. */
function forelegs(k: Kit, { coat, sock }: Dress, o: { x: number; slim: number; hoof: boolean }) {
  return SIDES.flatMap(side => {
    const x = side * o.x, s = o.slim;
    return [
      ball(coat, [side * (o.x + 0.06), 0.14, 0.1], [0.22 * s, 0.36, 0.28]),
      ...limb([[x, 0.1, 0.18, 0.18 * s], [x, -0.22, 0.28, 0.15 * s, 1.1], [x * 0.96, -0.52, 0.33, 0.105 * s], [x * 0.93, -0.76, 0.34, 0.088 * s], [x * 0.93, -0.95, 0.36, 0.1 * s]],
        [[coat, 2.3], [sock, Infinity]], { open: true }),
      at(frostSleeve(k, 0.42, 0.105 * s), x * 0.93, -0.56, 0.35),
      ...foot(k, sock, [x * 0.93, -1.0, 0.43], 0.125 * (o.hoof ? 0.95 : 1), o.hoof),
    ];
  });
}

/** Sitting as a guardian lion sits: haunches folded at its sides, hind feet under them. */
function beast(k: Kit, d: Dress) {
  return [
    ...chestAndNeck(d),
    ball(d.coat, [0.04, -0.42, -0.16], [0.43, 0.52, 0.44]),
    ball(d.coat, [0.06, -0.72, -0.26], [0.46, 0.34, 0.42]),
    ...forelegs(k, d, { x: 0.27, slim: 1, hoof: false }),
    ...SIDES.flatMap(side => [
      ball(d.coat, [side * 0.46 + 0.04, -0.66, -0.06], [0.23, 0.36, 0.42]),
      ball(d.sock, [side * 0.52 + 0.04, -0.98, 0.2], [0.13, 0.1, 0.28]),
      ...foot(k, d.sock, [side * 0.53 + 0.04, -1.0, 0.44], 0.12, false),
    ]),
  ];
}

/** Standing, its barrel running back to its hips, which show beside it. */
function hoofed(k: Kit, d: Dress) {
  const hip: V3 = [0.5, -0.02, -0.82];
  return [
    ...chestAndNeck(d, { wide: 0.92, throat: 0.86 }),
    trunk(d.coat, [[0, 0.06, 0], [0.18, -0.02, -0.34], [0.38, -0.02, -0.62], hip], [0.46, 0.43, 0.41, 0.38], 18),
    ball(d.coat, hip, [0.36, 0.4, 0.38]),
    ...forelegs(k, d, { x: 0.23, slim: 0.82, hoof: true }),
    ...SIDES.flatMap(side => {
      const x = hip[0] + side * 0.24, z = hip[2];
      return [
        ...limb([[x, 0, z, 0.22], [x, -0.3, z + 0.06, 0.17, 1.15], [x, -0.56, z - 0.06, 0.09], [x, -0.78, z - 0.03, 0.075], [x, -0.95, z + 0.02, 0.085]], [[d.coat, 2.3], [d.sock, Infinity]], { open: true }),
        ...foot(k, d.sock, [x, -1.0, z + 0.07], 0.11, true),
      ];
    }),
  ];
}

/** Breast forward, its back running down to its tail, on two taloned legs. */
function bird(k: Kit, d: Dress, furry: boolean) {
  const shank = k.dark;
  return [
    ...chestAndNeck(d, { throat: furry ? 1 : 0.8, wide: furry ? 1.05 : 1, deep: furry ? 1.05 : 1.16 }),
    trunk(d.coat, [[0, 0.05, 0], [0.02, -0.36, -0.1], [0.05, -0.72, -0.3], [0.08, -0.98, -0.52]], furry ? [0.45, 0.35, 0.24, 0.12] : [0.46, 0.35, 0.23, 0.11], 18),
    // Proud of breast, and drawn in to its waist: full all the way down it was a sausage.
    ball(d.bib, furry ? [0.01, -0.28, 0.14] : [0.01, -0.2, 0.17], furry ? [0.31, 0.4, 0.3] : [0.31, 0.36, 0.29]),
    ...SIDES.flatMap(side => {
      const x = side * 0.21 + 0.02;
      return [
        // Its thigh, full and feathered, then a bare shank down to its grip.
        ball(d.coat, [x, -0.56, 0.02], [0.17, 0.27, 0.2]),
        ...limb([[x, -0.56, 0.02, 0.11], [x, -0.74, 0.02, 0.075], [x, -0.88, 0.07, 0.05], [x, -1.02, 0.08, 0.055]], [[d.coat, 0.9], [shank, Infinity]], { open: true }),
        at(paw(shank, 0.085, { toes: furry ? 5 : 3, grip: true }), x, -1.06, 0.12),
        at(claws(k, 0.085), x, -1.07, 0.2),
      ];
    }),
  ];
}

/** A thorax and a banded abdomen tapering under it, on six jointed legs. */
function insect(k: Kit, d: Dress) {
  const band: Array<[V3, V3]> = [[[0.01, -0.3, -0.08], [0.39, 0.27, 0.37]], [[0.03, -0.57, -0.12], [0.35, 0.24, 0.34]], [[0.05, -0.8, -0.08], [0.28, 0.2, 0.28]], [[0.07, -0.98, 0.02], [0.18, 0.15, 0.19]]];
  return [
    ...chestAndNeck(d, { throat: 0.8, wide: 0.94 }),
    ...band.map(([where, size], i) => ball(i % 2 ? d.bib : d.coat, where, size)),
    ...SIDES.flatMap(side => [0, 1, 2].map(i => {
      // Out from its side, up to a knee, and down to a point.
      const y = 0.02 - i * 0.2, reach = 0.72 + (i === 1 ? 0.14 : 0);
      return trunk(k.dark, [[side * 0.3, y, 0.14 - i * 0.1], [side * (reach - 0.12), y + 0.12 - i * 0.05, 0.26 - i * 0.16], [side * reach, y - 0.3, 0.32 - i * 0.18], [side * (reach + 0.1), -0.84 - i * 0.08, 0.34 - i * 0.2]], [0.075, 0.05, 0.042, 0.02], 14, 7);
    })),
  ];
}

/** A wide foot along the ground, its edge rippling, and a column rising from it. */
function snail(d: Dress) {
  return [
    ...chestAndNeck(d, { wide: 0.86, throat: 1.05 }),
    trunk(d.coat, [[0, 0.1, 0], [0.02, -0.34, -0.02], [0.06, -0.72, -0.06], [0.1, -0.94, -0.1]], [0.42, 0.37, 0.4, 0.46], 18),
    ball(d.coat, [0.16, -0.95, -0.06], [0.56, 0.16, 0.86]),
    // Its tail, out behind along the ground.
    trunk(d.coat, [[0.2, -0.94, -0.5], [0.52, -0.98, -0.78], [0.95, -1.02, -0.9]], [0.24, 0.16, 0.03], 14),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI * (1.05 - (i / 8) * 1.1);
      return ball(d.bib, [0.16 + Math.cos(a) * 0.53, -1.02, -0.06 + Math.sin(a) * 0.82], [0.13, 0.07, 0.13]);
    }),
  ];
}

/** A trunk opening into arms that run out along the ground and curl up at their ends. */
function octopus(d: Dress) {
  return [
    ...chestAndNeck(d, { wide: 0.9, throat: 1.1 }),
    trunk(d.coat, [[0, 0.1, 0], [0, -0.3, 0], [0, -0.66, 0]], [0.42, 0.36, 0.42], 14),
    // Two arms curl up at its sides, two lie forward along the ground, clear of each other.
    ...SIDES.flatMap(side => [
      trunk(d.coat, [[side * 0.14, -0.42, 0.04], [side * 0.34, -0.82, 0.12], [side * 0.62, -1.02, 0.28], [side * 0.92, -1.0, 0.36], [side * 1.14, -0.83, 0.36], [side * 1.12, -0.64, 0.28]], [0.2, 0.16, 0.125, 0.095, 0.07, 0.042], 26, 10),
      trunk(d.coat, [[side * 0.1, -0.45, 0.06], [side * 0.22, -0.84, 0.26], [side * 0.34, -1.04, 0.5], [side * 0.54, -1.06, 0.68], [side * 0.76, -1.0, 0.7], [side * 0.84, -0.86, 0.6]], [0.19, 0.15, 0.12, 0.09, 0.065, 0.042], 24, 10),
    ]),
  ];
}

/** A wide shell low under its chest, six legs, and arms reaching out to its claws. */
function crab(d: Dress) {
  return [
    ...chestAndNeck(d, { wide: 1, throat: 0.95 }),
    ball(d.coat, [0, -0.36, -0.04], [0.82, 0.36, 0.5]),
    ball(d.bib, [0, -0.46, 0.12], [0.6, 0.26, 0.4]),
    ...SIDES.flatMap(side => [
      trunk(d.coat, [[side * 0.3, 0.12, 0.08], [side * 0.62, 0.2, 0.16], [side * 0.84, 0.06, 0.32], [side * 0.95, -0.05, 0.44]], [0.2, 0.15, 0.13, 0.13], 16, 10),
      ...[0, 1, 2].map(i => trunk(d.coat, [[side * 0.5, -0.36, 0.14 - i * 0.18], [side * (0.98 - i * 0.04), -0.26, 0.24 - i * 0.24], [side * (1.12 - i * 0.05), -0.68, 0.28 - i * 0.26], [side * (1.02 - i * 0.05), -1.05, 0.3 - i * 0.27]], [0.14, 0.095, 0.07, 0.022], 18, 8)),
    ]),
  ];
}

/** A narrow trunk that trails away in ribbons. */
function jelly(d: Dress) {
  return [
    ...chestAndNeck(d, { wide: 0.86, throat: 0.95 }),
    trunk(d.coat, [[0, 0.1, 0], [0, -0.26, 0], [0, -0.52, 0]], [0.4, 0.31, 0.26], 14),
    // Their ends stay rounder than the skin's grid is fine: thinner, they came out torn.
    ...[-2, -1, 0, 1, 2].map(i => trunk(i % 2 ? d.bib : d.coat, [[i * 0.08, -0.34, 0.04], [i * 0.15, -0.66, 0.12 - Math.abs(i) * 0.05], [i * 0.23 + 0.04, -0.94, 0.1], [i * 0.3 - 0.04, -1.2 + Math.abs(i) * 0.08, 0.16], [i * 0.36 + 0.05, -1.26 + Math.abs(i) * 0.14, 0.26]], [0.14, 0.11, 0.085, 0.066, 0.05], 22, 9)),
  ];
}

/**
 * The fourth form's body, behind her, facing the reader: its chest's middle
 * at the origin, its feet at about y = -1.05, its head carried at `neck`.
 * Its breastplate, pauldrons, core, scales and lines are on every build.
 */
export function guardian(k: Kit, o: { build: Build; chest?: THREE.Material; ruff?: THREE.Material; socks?: THREE.Material; mane?: boolean; tall?: number }) {
  const d: Dress = { coat: o.chest ?? k.fur, bib: o.ruff ?? k.pale, sock: o.socks ?? k.dark, tall: o.tall ?? 1 };
  const flesh =
    o.build === "beast" ? beast(k, d)
    : o.build === "hoofed" ? hoofed(k, d)
    : o.build === "bird" || o.build === "bat" ? bird(k, d, o.build === "bat")
    : o.build === "insect" ? insect(k, d)
    : o.build === "snail" ? snail(d)
    : o.build === "octopus" ? octopus(d)
    : o.build === "crab" ? crab(d)
    : o.build === "jelly" ? jelly(d)
    : chestAndNeck(d);
  const plate = at(armour(k, 0.36, 0.31, 0.13, false), 0, 0.06, 0.53);
  const heart = at(core(k, 0.085, 8), 0, 0.06, 0.66);
  const shoulders = SIDES.map(side => at(turned(armour(k, 0.2, 0.15, 0.2, false), 0, 0, -side * 0.35), side * 0.47, 0.42, 0.06));
  const studs = SIDES.map(side => at(turned(litCrystal(0.045, 0.3, k.shell, k.heart), 0, 0, -side * 0.8), side * 0.56, 0.52, 0.04));
  // Plates overlapping down from its shoulders, and lines of light along its ribs.
  const scales = plates(k, SIDES.flatMap(side => [0, 1, 2, 3].map(i => [side * (0.42 + i * 0.015), 0.2 - i * 0.1, 0.32 - i * 0.02, 0.05, side * 0.4] as const)));
  const lit = markings(k, SIDES.flatMap(side => [0, 1, 2].map(i => [side * (0.25 + i * 0.03), -0.2 - i * 0.075, 0.5 - i * 0.03, 0.13, side * (0.6 + i * 0.12)] as const)), 0.011);
  // Only what is furred has a mane: on wet skin, feathers or shell its tufts stood out as chips.
  const full = o.mane === false || !(o.build === "beast" || o.build === "hoofed" || o.build === "bat") || k.c.wet ? [] : [at(mane(k, 0.36), -0.05, 0.74 * d.tall, 0.08)];
  const body = group(...flesh, plate, heart, ...shoulders, ...studs, ...full, scales, ...lit);
  return { body, neck: carriedAt(d.tall), heartAt: [0, 0.06, 0.7] as V3 };
}
