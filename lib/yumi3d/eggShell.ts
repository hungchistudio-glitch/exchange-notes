import * as THREE from "three";

import { bake, group, mesh, phys, std } from "./outfitKit";
import { shapes } from "./shapes";
import { hash, mix, TAU } from "./souls/soul";

/* The egg's shell, whole and broken: the egg itself, and the bit of it each
   hatchling keeps (hatchlings.ts, parrot.ts). */

/** An egg's half width, and half height. */
export const EGG_A = 0.128, EGG_B = 0.172;
const A = EGG_A, B = EGG_B;

/** A point on an egg `size` times ours: `t` 0 at its top, π at its bottom; `a` round it. */
export function eggPoint(t: number, a: number, size: number, out: THREE.Vector3) {
  const r = A * Math.sin(t) * (1 - 0.13 * Math.cos(t));
  return out.set(Math.sin(a) * r * size, B * Math.cos(t) * size, Math.cos(a) * r * size);
}

/** Where the shell breaks, going round. */
export const breakAt = (a: number) => {
  const k = ((a / TAU) * 9 + 9) % 1, n = Math.floor(((a / TAU) * 9 + 9) % 9);
  return 1.12 + (k < 0.5 ? k * 2 : 2 - k * 2) * (0.17 + hash(n) * 0.13) - 0.12;
};

export const shellMaterial = () => phys(0xdcecf8, { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 1, iridescenceIOR: 1.45, side: THREE.DoubleSide });

/** One part of an egg's shell, whole or broken: above the break, or below it. */
export function eggShell(part: "lid" | "cup", size = 1, material: THREE.Material = shellMaterial()): THREE.Mesh {
  // Nine teeth: four points to each on a small piece, six on a whole egg.
  const around = size < 0.8 ? 36 : 54, down = size < 0.8 ? 8 : 12;
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const p = new THREE.Vector3();
  for (let j = 0; j <= down; j += 1) for (let i = 0; i <= around; i += 1) {
    const a = (i / around) * TAU, at = breakAt(i === around ? 0 : a);
    const t = part === "lid" ? mix(0.0001, at, j / down) : mix(at, Math.PI - 0.0001, j / down);
    eggPoint(t, a, size, p);
    position.push(p.x, p.y, p.z);
    const n = new THREE.Vector3(Math.sin(a) * Math.sin(t) / A, Math.cos(t) / B, Math.cos(a) * Math.sin(t) / A).normalize();
    normal.push(n.x, n.y, n.z);
    uv.push(i / around, 1 - t / Math.PI);
    if (i < around && j < down) { const k = j * (around + 1) + i; index.push(k, k + around + 1, k + 1, k + 1, k + around + 1, k + around + 2); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return new THREE.Mesh(geometry, material);
}

/** The egg's freckles: lilac and gold, on one part of it. */
export function freckles(part: "lid" | "cup", size = 1): THREE.Object3D {
  const lilac = phys(0xa796dc, { roughness: 0.3, clearcoat: 0.8 }), gold = std(0xe2b85a, 0.8, 0.28);
  const g = group();
  const p = new THREE.Vector3(), n = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 46; i += 1) {
    const a = i * 2.39996, t = Math.acos(1 - (2 * (i + 0.5)) / 46);
    if (part === "lid" ? t > breakAt(a) - 0.07 : t < breakAt(a) + 0.07) continue;
    eggPoint(t, a, size, p);
    n.set(p.x / (A * A), p.y / (B * B), p.z / (A * A)).normalize();
    const dot = mesh(shapes.circle((0.006 + hash(i) * 0.011) * size, size < 0.8 ? 6 : 9), i % 4 ? lilac : gold);
    dot.position.copy(p).addScaledVector(n, 0.0012 * size);
    dot.quaternion.setFromUnitVectors(Z, n);
    dot.scale.y = 0.7 + hash(i + 5) * 0.3;
    g.add(dot);
  }
  return bake(g);
}
