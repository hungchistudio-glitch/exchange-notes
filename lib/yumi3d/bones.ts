import * as THREE from "three";

const offset = new THREE.Matrix4();

/**
 * A skeleton sent to the graphics card once a pose. She is drawn twice a
 * frame, on the screen and in her reflection, and three works out and sends
 * a skeleton's matrices again for each, moved or not; here they go up only
 * if one of them has changed. Its texture has only the rows it needs.
 */
export class Bones extends THREE.Skeleton {
  override update() {
    const { bones, boneInverses } = this;
    let changed = false;
    for (let i = 0; i < bones.length; i += 1) {
      if (this.put(i, offset.multiplyMatrices(bones[i].matrixWorld, boneInverses[i]).elements)) changed = true;
    }
    if (changed) this.send();
  }

  /** One bone's matrix, if it is not what it was. */
  protected put(i: number, e: ArrayLike<number>) {
    const out = this.boneMatrices as Float32Array, at = i * 16;
    let changed = false;
    for (let k = 0; k < 16; k += 1) {
      const v = Math.fround(e[k]);
      if (v !== out[at + k]) { out[at + k] = v; changed = true; }
    }
    return changed;
  }

  protected send() { if (this.boneTexture) this.boneTexture.needsUpdate = true; }

  /** Sixteen bones a row and no more rows than there are, rather than a square. */
  override computeBoneTexture() {
    const rows = Math.max(1, Math.ceil(this.bones.length / 16));
    const data = new Float32Array(rows * 64 * 4);
    data.set(this.boneMatrices as Float32Array);
    this.boneMatrices = data;
    this.boneTexture = new THREE.DataTexture(data, 64, rows, THREE.RGBAFormat, THREE.FloatType);
    this.boneTexture.needsUpdate = true;
    return this;
  }
}
