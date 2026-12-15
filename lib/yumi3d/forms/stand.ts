import type * as THREE from "three";

/**
 * A form off her, as it is seen on its own: in its evolution (buildCreature)
 * and as the shadow of what comes next (formShadow.ts). Its place on her goes,
 * and a ring form lies along +X, seen from the side; the others stand.
 *
 * One that clings to her side is built leaning as her tube does there, and
 * on a floor it lay on its back or stood on its tail (Chi, 2026-12-14). It
 * says how far round it is turned when it stands on level ground instead
 * (`userData.stands`). One that hangs from her, the chrysalis, says so
 * (`userData.hangs`), and hangs straight down.
 */
export function standAlone(piece: THREE.Object3D) {
  piece.traverse(part => {
    const turn: unknown = part.userData.stands;
    if (typeof turn === "number") part.rotation.set(0, turn, 0);
    else if (part.userData.hangs === true) part.rotation.set(0, 0, Math.PI);
  });
}
