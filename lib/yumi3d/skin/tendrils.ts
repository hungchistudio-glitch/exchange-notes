import type * as THREE from "three";

import type { Tendril } from "../souls/creatures";

/*
 * Which Tendril draws a mesh, kept beside it rather than in its userData:
 * three's clone() copies userData through JSON, and a Tendril holds its own
 * mesh, so a pet holding one could not be cloned at all (the evolution
 * studio's mirror, 2026-12-14). In a file of its own: the skin, the parts
 * drawn together and the souls all ask it.
 */
const tendrils = new WeakMap<THREE.Object3D, Tendril>();

/** Says which Tendril draws `mesh`, so its skin can give it a bone a ring. */
export function drawnByTendril(mesh: THREE.Object3D, tendril: Tendril) {
  tendrils.set(mesh, tendril);
}

export const tendrilOf = (mesh: THREE.Object3D) => tendrils.get(mesh);
