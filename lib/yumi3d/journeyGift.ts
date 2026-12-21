import * as THREE from "three";

import { JOURNEY_GIFT } from "@/lib/journey/gift";

import { life } from "./livingPieces";
import { group, mesh, phys, std } from "./outfitKit";
import { shapes } from "./shapes";
import { jumpRing, necklaceChain } from "./station33Outfit";

/* =========================================================
   Seven-day lights｜七日光珠鍊 (lib/journey/gift.ts; Chi, 2026-12-21)

   Yumi's gift for the first seven days: seven beads of glass hung along her
   chain, one for each day, from deep night to ice, each a little brighter
   and a little larger than the last, the seventh with a gold star set in it.
   They swell one after another, left to right, as if the days were counted
   again. Every bead hangs from a cap and a ring on the chain: none is loose.
   ========================================================= */

const DAYS = [0x16305e, 0x1f4583, 0x2c5fa9, 0x3f7cc4, 0x5a9bd8, 0x86c3ec, 0xc9ecfa] as const;

/** Each a little larger than the day before. */
const SIZES = DAYS.map((_, day) => 0.034 + day * 0.0036);
const GAP = 0.02;

function starShape(points: number, outer: number, inner: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 ? inner : outer, a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return shape;
}

function buildSevenLights(): THREE.Object3D {
  const silver = std(0xcfdbe6, 0.92, 0.24, { envMapIntensity: 1.2 });
  const gold = std(0xd9a441, 0.9, 0.28);
  const g = group(necklaceChain(silver));
  // The chain's own line (necklaceChain), which the beads hang from.
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.65, 0.25, -0.05), new THREE.Vector3(-0.45, 0.02, 0.02), new THREE.Vector3(0, -0.12, 0.07),
    new THREE.Vector3(0.45, 0.02, 0.02), new THREE.Vector3(0.65, 0.25, -0.05),
  ]);
  // Side by side with the same air between them, the row centred on the chain.
  const whole = curve.getLength(), row = SIZES.reduce((sum, size) => sum + size * 2, GAP * (DAYS.length - 1));
  let along = (whole - row) / 2;
  DAYS.forEach((colour, day) => {
    const size = SIZES[day];
    const at = curve.getPointAt((along + size) / whole);
    along += size * 2 + GAP;
    const drop = 0.034 + size;
    const bead = mesh(shapes.sphere(size, 22, 16), phys(colour, {
      roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05,
      emissive: colour, emissiveIntensity: 0.1 + day * 0.05,
    }));
    const cap = mesh(shapes.cylinder(size * 0.34, size * 0.52, 0.014, 16), silver, 0, size * 0.93, 0);
    const hung = group(bead, cap);
    if (day === DAYS.length - 1) {
      const star = mesh(new THREE.ExtrudeGeometry(starShape(5, size * 0.72, size * 0.32), { depth: 0.012, bevelEnabled: false }), gold, 0, 0, size * 0.86);
      hung.add(star);
    }
    hung.position.set(at.x, at.y - drop, at.z + 0.012);
    life(hung,
      { kind: "breathe", amp: 0.09, speed: 0.32, phase: -day * 0.75 },
      { kind: "glow", at: [0, 0, 0], size: size * (2.2 + day * 0.16), colour, pulse: 0.32 },
      { kind: "voice", sound: "chime" });
    const ring = jumpRing(0.017, 0.006, silver, at.y - 0.012);
    ring.position.x = at.x;
    ring.position.z = at.z + 0.008;
    g.add(ring, hung);
  });
  return g;
}

export const JOURNEY_NECKLACE: Record<string, () => THREE.Object3D> = { [JOURNEY_GIFT]: buildSevenLights };
