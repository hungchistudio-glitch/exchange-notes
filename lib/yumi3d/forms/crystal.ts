import * as THREE from "three";

import { SHELL_RADIUS, TUBE_RADIUS } from "../anatomy";
import { measure, type PlaceKind } from "../crowd";
import { group, mesh, phys, std, type NeckPiece } from "../outfitKit";

/* =========================================================
   What every form is made of (Chi, 2026-12-12)

   Chi chose for the forms: a route of its own for each little one, by its
   nature; a whole new body each time, worn somewhere new; a helmet or mask,
   a weapon and a shield, wings or thrusters, glowing lines and a core in its
   chest; and crystal energy for all of that (水晶能量).

   Where a form is worn (`FormPiece.at`, in her own frame):
     on her neck     the first two, as the shop's piece is (no `at`)
     on her ring     lying along the top of it at the upper left (`onRing`)
     beside her      standing on the ground at her lower left, in front (`BESIDE`)
     behind her      a guardian far bigger than she is, rising behind her
                     upper left (`BEHIND`, `GUARDIAN_SCALE`)
   None of them ever covers her eye. Each also marks on its front what kind
   of place it wants and its size (`front.userData.place`), so that when she
   wears several, each finds a place of its own (crowd.ts; Chi, 2026-12-13).

   Crystal is a lit, faceted, translucent material that glows from within;
   energy is light alone (the lines, the core, a blade's edge). Each little
   one's crystal is tinted by its own colours.
   ========================================================= */

/** A form, and where on her it is worn when not on her neck. */
export type FormPiece = NeckPiece & { at?: readonly [number, number, number] };

const OUTSIDE = SHELL_RADIUS + TUBE_RADIUS;

/**
 * Lying along the top of her ring, at the upper left. The form is built
 * lying on its belly along +X (toward the top of her) with +Y out from the
 * ring and +Z toward the reader; this turns it to lie there.
 */
/** Marks what kind of place a form wants and how big it is as worn (crowd.ts), before it is turned. */
export function wantsPlace(front: THREE.Object3D, kind: PlaceKind, degrees?: number) {
  const rotation = front.rotation.clone();
  front.rotation.set(0, 0, 0);
  front.userData.place = { kind, degrees, ...measure(front) };
  front.rotation.copy(rotation);
}

export function onRing(front: THREE.Object3D, degrees = 138): readonly [number, number, number] {
  wantsPlace(front, "ring", degrees);
  const a = THREE.MathUtils.degToRad(degrees);
  front.rotation.z = a - Math.PI / 2;
  const r = OUTSIDE - TUBE_RADIUS * 0.12;
  return [Math.cos(a) * r, Math.sin(a) * r, 0.04];
}

/** Its feet on the ground at her lower left, in front of her ring. */
export const BESIDE = [-2.3, -OUTSIDE + 0.05, 0.8] as const;
/** Standing beside her: marked, at BESIDE. */
export function besideAt(front: THREE.Object3D) {
  wantsPlace(front, "beside");
  return BESIDE;
}

/**
 * Its chest behind her upper left, far back, so it rises over her as a
 * guardian (the preview sheet Chi approved, 2026-12-12: she stands small in
 * front of its lower right). Built about 2.7 tall and worn at about twice that.
 */
export const BEHIND = [-1.05, 0.55, -1.6] as const;
/** How much bigger than as built a guardian is worn. */
export const GUARDIAN_SCALE = 2.05;
/** A guardian behind her: marked, at BEHIND. */
export function behindAt(front: THREE.Object3D) {
  wantsPlace(front, "behind");
  return BEHIND;
}

/**
 * Faceted, translucent, lit from within, with a lacquer over its facets and
 * a film of colour in them as it turns (Chi, 2026-12-12: 細緻入微以及高級感).
 *
 * `tinted` lets a stone colour what it reflects, as a coloured gem does: on a
 * pale page a stone that reflects the room in white only ever looks paler
 * (measured on the red panda, 2026-12-12: a #ffca28 citrine came out cream).
 */
export function crystal(tint: THREE.ColorRepresentation, glow: THREE.ColorRepresentation, strength = 0.45, opacity = 0.84, room = 2.2, tinted = 0.12) {
  return phys(tint, {
    metalness: tinted, roughness: 0.05, ior: tinted > 0.3 ? 1.8 : 2.2, clearcoat: tinted > 0.3 ? 0.55 : 1, clearcoatRoughness: 0.04,
    iridescence: tinted > 0.3 ? 0.3 : 0.5, iridescenceIOR: 1.8,
    emissive: glow, emissiveIntensity: strength, transparent: opacity < 1, opacity, flatShading: true, envMapIntensity: room,
  });
}

/** The metal every setting, rim and band is made of: satin platinum, warmed by its own tint. */
export function platinum(tint: THREE.ColorRepresentation = 0xe4e0d8) {
  return std(tint, 1, 0.13, { envMapIntensity: 1.5 });
}

/** A brilliant: its table up +Y, its point down. About `r` across. */
export function gemGeometry(r: number, sides = 8) {
  return new THREE.LatheGeometry([
    new THREE.Vector2(0.0001, -r * 0.92),
    new THREE.Vector2(r, 0),
    new THREE.Vector2(r * 0.64, r * 0.36),
    new THREE.Vector2(0.0001, r * 0.36),
  ], sides);
}

/** A cut stone in a metal bezel, facing +Z, with light at its heart. */
export function gem(r: number, stone: THREE.Material, metal: THREE.Material, heart?: THREE.Material) {
  const cut = mesh(gemGeometry(r), stone);
  cut.rotation.x = Math.PI / 2;
  const bezel = mesh(new THREE.TorusGeometry(r * 1.04, r * 0.15, 4, 12), metal, 0, 0, -r * 0.08);
  const parts: THREE.Object3D[] = [cut, bezel];
  if (heart) parts.push(mesh(new THREE.OctahedronGeometry(r * 0.42, 0), heart, 0, 0, -r * 0.1));
  return group(...parts);
}

/** A crystal with a hot heart, pointing up +Y. */
export function litCrystal(radius: number, height: number, shell: THREE.Material, heart: THREE.Material, sides = 6) {
  return group(
    mesh(crystalGeometry(radius, height, sides), shell),
    mesh(new THREE.OctahedronGeometry(radius * 0.5, 0), heart, 0, height * 0.32, 0),
  );
}

/** Light alone: lines, a core, an edge. */
export function energy(colour: THREE.ColorRepresentation, strength = 1.7) {
  return std(0x000000, 0, 1, { emissive: colour, emissiveIntensity: strength });
}

/** A crystal: six sides, a long point up +Y from the origin, a short one down. */
export function crystalGeometry(radius: number, height: number, sides = 6) {
  return new THREE.LatheGeometry([
    new THREE.Vector2(0, -height * 0.16),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.9, height * 0.6),
    new THREE.Vector2(0, height),
  ], sides);
}

/** A blade up +Y from the origin: four faces, widest near the hilt. Flatten it in z. */
export function bladeGeometry(width: number, length: number) {
  return new THREE.LatheGeometry([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(width, length * 0.08),
    new THREE.Vector2(width * 0.82, length * 0.78),
    new THREE.Vector2(0, length),
  ], 4);
}

/** An armour plate: a faceted stone, flattened. */
export function plateGeometry() {
  return new THREE.DodecahedronGeometry(1, 0);
}

/** A cap of crystal over the top and front of a head of radius r (a helmet). */
export function helmetGeometry(r: number, down = 0.36) {
  return new THREE.SphereGeometry(r, 9, 4, Math.PI * 0.08, Math.PI * 0.84, 0, Math.PI * down);
}

/** A band of light across the eyes of a head of radius r (a visor), facing +Z. */
export function visorGeometry(r: number, height: number) {
  return new THREE.CylinderGeometry(r, r * 0.96, height, 12, 1, true, -1.15, 2.3);
}

/** A thin line of light along +Y, centred on the origin. */
export function lineGeometry(length: number, width = 0.012) {
  return new THREE.CapsuleGeometry(width, length, 2, 6);
}
