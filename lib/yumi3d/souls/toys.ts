import * as THREE from "three";

import { glaze, group, mesh, phys, std } from "../outfitKit";
import { shapes } from "../shapes";

/* Small things several souls build with. */

export const box = (w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(shapes.box(w, h, d), material, x, y, z);

export const lampMaterial = (colour: THREE.ColorRepresentation) => std(colour, 0, 0.4, { emissive: colour, emissiveIntensity: 0.9 });

/** A very small car: nose to +X, wheels on y = 0. */
export function car(colour: THREE.ColorRepresentation) {
  const paint = glaze(colour, 0.2);
  const glass = phys(0x18242f, { roughness: 0.08, clearcoat: 1 });
  const body = group(
    box(0.074, 0.02, 0.034, paint, 0, 0.018), box(0.04, 0.018, 0.03, glass, -0.004, 0.036),
    box(0.006, 0.008, 0.026, lampMaterial(0xfff3c4), 0.037, 0.02), box(0.005, 0.006, 0.026, lampMaterial(0xff3b2f), -0.037, 0.02));
  const tyre = shapes.cylinder(0.0095, 0.0095, 0.038, 12);
  for (const x of [-0.022, 0.022]) {
    const wheel = mesh(tyre, std(0x15181b, 0.1, 0.7), x, 0.0095, 0);
    wheel.rotation.x = Math.PI / 2;
    body.add(wheel);
  }
  return body;
}
