import * as THREE from "three";

import { shapes } from "../shapes";
import { ambient, clamp01, type Piece } from "./soul";

/* =========================================================
   What souls bring: motes, glows, rings and trails

   Anything there are several of is one instanced mesh (`Motes`), so a
   shower of sugar costs one draw call. Glows are sprites on a small
   DataTexture, never a page canvas (livingPieces.ts says why).
   ========================================================= */

let dot: THREE.DataTexture | null = null;
/** A soft round dot, one for every glow. It outlives them all. */
export function softDot(): THREE.DataTexture {
  if (dot) return dot;
  const size = 48;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const r = Math.hypot(x - (size - 1) / 2, y - (size - 1) / 2) / (size / 2);
      const a = clamp01(1 - r);
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(255 * a * a * (3 - 2 * a));
    }
  }
  dot = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  dot.magFilter = dot.minFilter = THREE.LinearFilter;
  dot.colorSpace = THREE.SRGBColorSpace;
  dot.needsUpdate = true;
  return dot;
}

/** A light of its own: `set(0..1)`. A third as strong by day. */
export class Glow {
  readonly sprite: THREE.Sprite;
  private readonly material: THREE.SpriteMaterial;
  constructor(piece: Piece, parent: THREE.Object3D, colour: THREE.ColorRepresentation, private readonly size: number, at: readonly [number, number, number] = [0, 0, 0]) {
    this.material = new THREE.SpriteMaterial({
      map: softDot(), color: colour, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.position.set(...at);
    this.sprite.scale.setScalar(size);
    this.sprite.renderOrder = 4;
    piece.bring(parent, this.sprite);
  }
  set(strength: number, grow = 1) {
    const lit = strength * (0.34 + ambient.night * 0.66);
    this.sprite.visible = lit > 0.01;
    this.material.opacity = lit;
    this.sprite.scale.setScalar(this.size * grow);
  }
}

const m = new THREE.Matrix4();
const p = new THREE.Vector3();
const q = new THREE.Quaternion();
const s = new THREE.Vector3();
const e = new THREE.Euler();

/** Many of one small thing. A mote not set this frame keeps its place; size 0 hides it. */
export class Motes {
  readonly mesh: THREE.InstancedMesh;
  constructor(piece: Piece, parent: THREE.Object3D, readonly count: number, geometry: THREE.BufferGeometry, material: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.hide();
    piece.bring(parent, this.mesh);
  }
  hide() {
    m.makeScale(0, 0, 0);
    for (let i = 0; i < this.count; i += 1) this.mesh.setMatrixAt(i, m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  set(i: number, x: number, y: number, z: number, size: number, rx = 0, ry = 0, rz = 0, sy = size, sz = size) {
    p.set(x, y, z);
    q.setFromEuler(e.set(rx, ry, rz));
    m.compose(p, q, s.set(size, sy, sz));
    this.mesh.setMatrixAt(i, m);
  }
  show(on = true) {
    this.mesh.visible = on;
    if (on) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A thin ring that opens and fades: a bell struck, a ripple. */
export class Ripple {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.MeshBasicMaterial;
  constructor(piece: Piece, parent: THREE.Object3D, colour: THREE.ColorRepresentation, private readonly from: number, private readonly to: number, at: readonly [number, number, number] = [0, 0, 0], flat = false) {
    this.material = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.mesh = new THREE.Mesh(shapes.ring(0.9, 1, 40), this.material);
    this.mesh.position.set(...at);
    if (flat) this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = 3;
    piece.bring(parent, this.mesh);
  }
  /** `k` 0..1 through its life, or -1. */
  set(k: number, strength = 0.7) {
    this.mesh.visible = k >= 0 && k < 1;
    if (!this.mesh.visible) return;
    const r = this.from + (this.to - this.from) * (1 - (1 - k) * (1 - k));
    this.mesh.scale.setScalar(r);
    this.material.opacity = strength * (1 - k) * Math.min(1, k * 8) * (0.6 + ambient.night * 0.4);
  }
}

/** A brought part that grows in and goes: hidden at 0. */
export function grow(object: THREE.Object3D, k: number, size = 1) {
  object.visible = k > 0.004;
  if (object.visible) object.scale.setScalar(size * k);
}

/** Steam, breath, cloud: soft puffs that rise and thin. Not a light, so it shows by day. */
export class Puffs {
  readonly sprites: THREE.Sprite[] = [];
  constructor(piece: Piece, parent: THREE.Object3D, count: number, colour: THREE.ColorRepresentation, private readonly size: number) {
    for (let i = 0; i < count; i += 1) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: colour, transparent: true, opacity: 0, depthWrite: false }));
      sprite.renderOrder = 4;
      piece.bring(parent, sprite);
      this.sprites.push(sprite);
    }
  }
  /** `k` through its life 0..1 (or -1), at a place, `strength` at its thickest. */
  set(i: number, k: number, x: number, y: number, z: number, strength = 0.5, grow = 1) {
    const sprite = this.sprites[i];
    const a = k < 0 || k >= 1 ? 0 : Math.sin(Math.PI * Math.sqrt(k)) * strength;
    sprite.visible = a > 0.01;
    if (!sprite.visible) return;
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(this.size * (0.5 + k * grow));
    sprite.material.opacity = a;
  }
}
