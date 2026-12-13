import * as THREE from "three";

/* Where one of her pieces is, for what goes to it or comes from it (together.ts). Its own small file: a piece is measured as it is put on, before its soul has moved anything, and long before the rest is fetched. */

const bounds = new THREE.Box3();
const scratch = new THREE.Vector3();
const scratch2 = new THREE.Vector3();
const toHer = new THREE.Matrix4();

const brought = (object: THREE.Object3D, top: THREE.Object3D) => {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) { if (at.name.startsWith("life-")) return true; if (at === top) break; }
  return false;
};

/** The box round a mesh in her frame, from its own points: a box round a turned box would be too big to land on. */
function around(solid: THREE.Mesh, herInverse: THREE.Matrix4): THREE.Box3 {
  const box = new THREE.Box3();
  const position = solid.geometry.attributes.position;
  if (!position) return box;
  toHer.multiplyMatrices(herInverse, solid.matrixWorld);
  const step = Math.max(1, Math.floor(position.count / 300));
  for (let i = 0; i < position.count; i += step) box.expandByPoint(scratch.fromBufferAttribute(position, i).applyMatrix4(toHer));
  return box;
}

/** What hangs at the middle of a necklace, from its foot up to the chain: null where there is only chain. */
function pendantOf(roots: readonly THREE.Object3D[], herInverse: THREE.Matrix4, whole: THREE.Box3): THREE.Box3 | null {
  const middle = (whole.min.x + whole.max.x) / 2;
  const each = (visit: (at: THREE.Vector3) => void) => {
    for (const object of roots) object.traverse(child => {
      const solid = child as THREE.Mesh;
      const position = solid.isMesh && !(solid as THREE.InstancedMesh).isInstancedMesh && !brought(solid, object) ? solid.geometry.attributes.position : null;
      if (!position) return;
      toHer.multiplyMatrices(herInverse, solid.matrixWorld);
      const step = Math.max(1, Math.floor(position.count / 1500));
      for (let i = 0; i < position.count; i += step) visit(scratch.fromBufferAttribute(position, i).applyMatrix4(toHer));
    });
  };
  const line = new THREE.Box3();
  each(at => { if (Math.abs(at.x - middle) < 0.12) line.expandByPoint(at); });
  const tall = line.max.y - line.min.y;
  if (line.isEmpty() || tall < 0.16) return null;
  // The chain only rises from the middle, so all that is lower than it there is the pendant's.
  const box = new THREE.Box3();
  each(at => { if (Math.abs(at.x - middle) < 0.6 && at.y < line.min.y + tall * 0.85) box.expandByPoint(at); });
  return box.isEmpty() ? null : box;
}

/**
 * Where a piece is in her frame, measured once as it is worn and then
 * carried by what it hangs from: `read` fills in its front, its top and its
 * middle for this frame. It is the body of the piece that counts, not the
 * chain it hangs by: what hangs, where something does, and of that only the
 * parts about as big as the biggest. `pendant`: of a necklace, only what
 * hangs from its middle, for a closer look at it.
 */
export class End {
  private readonly front = new THREE.Vector3();
  private readonly top = new THREE.Vector3();
  private readonly middle = new THREE.Vector3();
  private readonly carrier: THREE.Object3D;
  /** Half of its longer side, across her front: how big it is, for a closer look at it. */
  readonly half: number;
  constructor(objects: readonly THREE.Object3D[], herInverse: THREE.Matrix4, pendant = false) {
    let hung: THREE.Object3D | null = null;
    let face: THREE.Object3D | null = null;
    for (const object of objects) object.traverse(child => {
      if (child.userData.lifeHang) hung ??= child;
      // What a form says to look at when it is come up to (forms/kit.ts, formLife).
      if (typeof child.userData.closeLook === "number") face ??= child;
    });
    const roots: readonly THREE.Object3D[] = face ? [face] : hung ? [hung] : objects;
    this.carrier = roots[0];
    if (face) {
      this.half = this.portrait(face, herInverse);
      return;
    }
    const parts: Array<{ box: THREE.Box3; size: number }> = [];
    for (const object of roots) {
      object.updateWorldMatrix(true, true);
      object.traverse(child => {
        const solid = child as THREE.Mesh;
        if (!solid.isMesh || (solid as THREE.InstancedMesh).isInstancedMesh || brought(solid, object)) return;
        const box = around(solid, herInverse);
        if (!box.isEmpty()) parts.push({ box, size: box.getSize(scratch2).length() });
      });
    }
    const biggest = Math.max(0, ...parts.map(part => part.size));
    bounds.makeEmpty();
    for (const part of parts) if (part.size >= biggest * 0.4) bounds.union(part.box);
    if (bounds.isEmpty()) bounds.setFromCenterAndSize(scratch.set(0, 0, 0.6), scratch2.set(0.4, 0.4, 0.2));
    const low = pendant ? pendantOf(roots, herInverse, bounds) : null;
    if (low) bounds.copy(low);
    bounds.getSize(scratch2);
    this.half = Math.max(0.1, scratch2.x / 2, scratch2.y / 2);
    this.settle(herInverse);
  }

  /**
   * A face and the chest under it, the portrait a form asks for (Chi,
   * 2026-12-12: 點到寵物時應該要 zoom in): measured from its head's own
   * size, `closeLook` being its skull's radius, never from what the head
   * wears. A guardian's crown, crest or mane measured with it framed as much
   * as the whole of her, and the camera went back rather than forward.
   */
  private portrait(face: THREE.Object3D, herInverse: THREE.Matrix4): number {
    face.updateWorldMatrix(true, false);
    toHer.multiplyMatrices(herInverse, face.matrixWorld);
    const r = (face.userData.closeLook as number) * toHer.getMaxScaleOnAxis();
    scratch.setFromMatrixPosition(toHer);
    // From the tips of its ears to the middle of its chest.
    bounds.setFromCenterAndSize(scratch2.set(scratch.x, scratch.y - r * 0.45, scratch.z), scratch.set(r * 2.5, r * 2.5, r * 2));
    this.settle(herInverse);
    return r * 1.25;
  }

  /** Its front, top and middle in its carrier's own frame, from `bounds` in hers. */
  private settle(herInverse: THREE.Matrix4) {
    bounds.getCenter(this.middle);
    this.front.set(this.middle.x, this.middle.y, bounds.max.z + 0.08);
    this.top.set(this.middle.x, bounds.max.y - 0.02, this.middle.z * 0.45 + bounds.max.z * 0.55);
    toHer.multiplyMatrices(herInverse, this.carrier.matrixWorld).invert();
    for (const point of [this.front, this.top, this.middle]) point.applyMatrix4(toHer);
  }
  read(herInverse: THREE.Matrix4, front: THREE.Vector3, top: THREE.Vector3, middle: THREE.Vector3) {
    toHer.multiplyMatrices(herInverse, this.carrier.matrixWorld);
    front.copy(this.front).applyMatrix4(toHer);
    top.copy(this.top).applyMatrix4(toHer);
    middle.copy(this.middle).applyMatrix4(toHer);
  }
}
