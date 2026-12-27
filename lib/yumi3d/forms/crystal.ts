import * as THREE from "three";

import { SHELL_RADIUS, TUBE_RADIUS } from "../anatomy";
import { measure, type PlaceKind } from "../crowd";
import { std, type NeckPiece } from "../outfitKit";

/* =========================================================
   Where every form is worn, and its light (Chi, 2026-12-12)

   Where a form is worn (`FormPiece.at`, in her own frame):
     on her neck     the first two, as the shop's piece is (no `at`)
     on her ring     lying along the top of it at the upper left (`onRing`)
     beside her      standing on the ground at her lower left, in front (`BESIDE`)
     behind her      a guardian far bigger than she is, rising behind her
                     upper left (`BEHIND`, `GUARDIAN_SCALE`)
   None of them ever covers her eye. Each also marks on its front what kind
   of place it wants and its size (`front.userData.place`), so that when she
   wears several, each finds a place of its own (crowd.ts; Chi, 2026-12-13).

   Energy is light alone: a line, a core, an edge. The stones are jewels.ts's.
   ========================================================= */

/** A form, and where on her it is worn when not on her neck. */
export type FormPiece = NeckPiece & { at?: readonly [number, number, number] };

const OUTSIDE = SHELL_RADIUS + TUBE_RADIUS;

/** Marks what kind of place a form wants and how big it is as worn (crowd.ts), before it is turned. */
export function wantsPlace(front: THREE.Object3D, kind: PlaceKind, degrees?: number) {
  const rotation = front.rotation.clone();
  front.rotation.set(0, 0, 0);
  front.userData.place = { kind, degrees, ...measure(front) };
  front.rotation.copy(rotation);
}

/**
 * Lying along the top of her ring, at the upper left. The form is built
 * lying on its belly along +X (toward the top of her) with +Y out from the
 * ring and +Z toward the reader; this turns it to lie there.
 */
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

/** Light alone: lines, a core, an edge. */
export function energy(colour: THREE.ColorRepresentation, strength = 1.7) {
  return std(0x000000, 0, 1, { emissive: colour, emissiveIntensity: strength });
}
