import * as THREE from "three";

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
 *
 * What only holds it up on her, a necklace's chain and cords, is left on her
 * (`userData.holdsUp`): the pet is then the whole of its picture, not a small
 * thing at the foot of a chain (Chi, 2026-12-25, the young fawn). As many
 * empty places are kept as it had parts: a skin made ahead knows its animal's
 * parts by their order (skin/index.ts, partsKey), so the one she wears fits
 * here too, and a phone sends for one skin, not two.
 */
export function standAlone(piece: THREE.Object3D) {
  const left: THREE.Object3D[] = [];
  piece.traverse(part => {
    if (part.userData.holdsUp === true) left.push(part);
    const turn: unknown = part.userData.stands;
    if (typeof turn === "number") part.rotation.set(0, turn, 0);
    else if (part.userData.hangs === true) part.rotation.set(0, 0, Math.PI);
  });
  for (const one of left) {
    let parts = -1;
    one.traverse(() => { parts += 1; });
    one.clear();
    for (let i = 0; i < parts; i += 1) one.add(new THREE.Group());
  }
  if (left.length) piece.userData.unhung = true;
}
