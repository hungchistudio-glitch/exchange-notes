import * as THREE from "three";

import { Mouth } from "../companions";
import { gold } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { group, phys, std } from "../outfitKit";

import { asLimb } from "./limbs";
import type { SoulFrame } from "./soul";
import { barbel, fishHeadShape, veilTail, type FishHead, type Fins } from "./fishShape";
import { ball, tube, type FoxEyes, type V3 } from "./foxShape";
import { finFilm, jelly, koi, seaGlass, veil } from "./seaShape";

/* =========================================================
   What makes the goldfish the goldfish, at every age: red gold scales patched
   with white, a face without any, eyes ringed in gold, fins of silk longer
   than it is. Worn by the one in the bowl on her necklace (companions.ts) and
   by the four forms after it (forms/goldfish.ts).
   ========================================================= */

export const BODY = 0xf04a0c, PALE = 0xffbe78, DEEP = 0x5c1206, WHITE = 0xfff4e6, SEA = 0x3fc6ff;
export const FINS: Fins = { root: 0xf0480e, middle: 0xff7c34, edge: 0xffcf9c };

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.158, iris: 0xffb02e, deep: 0x8a3404, pupil: [0.72, 0.72], lid: -0.26, low: -0.34, slant: -0.06, lit: 0.4, fine: 0.7 },
  1: { size: 0.154, iris: 0xffae2a, deep: 0x8a3404, pupil: [0.7, 0.7], lid: -0.26, low: -0.34, slant: -0.06, lit: 0.42, fine: 0.8 },
  2: { size: 0.148, iris: 0xffaa24, deep: 0x8a3204, pupil: [0.68, 0.68], lid: -0.22, low: -0.34, slant: -0.05, lit: 0.44 },
  3: { size: 0.142, iris: 0xffaa24, deep: 0x8a3204, pupil: [0.64, 0.66], lid: -0.14, low: -0.32, slant: -0.03, lit: 0.46 },
  4: { size: 0.144, iris: 0xffb830, deep: 0x9a3a06, pupil: [0.58, 0.64], lid: -0.1, low: -0.32, slant: 0, lit: 0.56 },
};

/** What a form of it is made of, once each, so that its parts are drawn together. `scale` is how big its scales are. */
export function dressOf(o: { lit?: number; scale?: number; much?: number; which?: number; glow?: THREE.ColorRepresentation; finGlow?: THREE.ColorRepresentation; clear?: number } = {}) {
  const lit = o.lit ?? 0.6, coat = { patch: WHITE, much: o.much ?? 0.42, which: o.which ?? 0, scale: o.scale, lit, glow: o.glow ?? 0x7a1600 };
  return {
    scales: (colour: number, flow: V3 = [0, -1, -0.2]) => koi(colour, { ...coat, flow }),
    bare: (colour: number) => koi(colour, { ...coat, bare: true }),
    film: finFilm({ ray: 0xffdca8, glow: o.finGlow ?? 0x8a2a04, clear: o.clear ?? 0.9, lit: lit + 0.2 }),
    metal: gold(0xe6b455),
    glass: seaGlass(0x7debd9, 0x067a92, { lit: 1 }),
    water: jelly(0x5cc2f2, 0x1f86d8, { glow: 0x2a9ad0, clear: 0.6 }),
    thread: phys(0xff9a4c, { roughness: 0.35, clearcoat: 0.6 }),
    lid: phys(0xd8440c, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    line: std(0x7a2210, 0, 0.5),
    pearl: phys(0xfdf3ea, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.5, sheenColor: new THREE.Color(0xffc8dc) }),
  };
}
export type Dress = ReturnType<typeof dressOf>;

export type GoldHead = Head & { on: FishHead["on"]; front: FishHead["face"]; /** How high the corners of its mouth are. */ lipAt: number; barbels: THREE.Object3D[] };

/** Its head, as `formLife` takes one. */
export function goldHead(stage: 0 | 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; calm?: number; barbels?: number }): GoldHead {
  const made = fishHeadShape({ bare: d.bare, body: BODY, pale: PALE, deep: DEEP, ring: d.metal, lid: d.lid, line: d.line, eyes: EYES[stage], grown: [0, 0.25, 0.6, 0.9, 1][stage], calm: o.calm });
  const { head } = made.look, barbels: THREE.Object3D[] = [];
  if (o.barbels) for (const side of [-1, 1]) {
    const l = o.barbels, one = barbel([[0, 0, 0], [side * l * 0.34, -l * 0.2, l * 0.18], [side * l * 0.66, -l * 0.62, l * 0.1], [side * l * 0.6, -l, -l * 0.02]], 0.011, d.thread);
    one.position.set(side * 0.105, made.lips[1] + 0.012, made.face(side * 0.105, made.lips[1] + 0.012) - 0.008);
    barbels.push(one);
    head.add(one);
  }
  const face = group(made.look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look: made.look, mouth: new Mouth(head, made.lips, 0.045, 10), face, on: made.on, front: made.face, lipAt: made.lips[1] + 0.012, barbels };
}

export type Goldfish = { group: THREE.Group; head: GoldHead; body: THREE.Group; tail: THREE.Group; swim(f: SoulFrame, seed: number, speed: number, open?: number, alone?: boolean): void };

/**
 * The whole of it, about one unit long without its tail, its head toward +X,
 * its back up: deep and short as a fancy one is. `turn`: how far its face is
 * turned to whoever it swims past.
 */
export function goldfish(stage: 0 | 1 | 2, d: Dress, o: { turn?: number; veil?: number; calm?: number; barbels?: number; fine?: number } = {}): Goldfish {
  const main = d.scales(BODY, [-1, 0, 0]), pale = d.scales(PALE, [-1, 0, 0]), long = o.veil ?? 0.62, fine = o.fine ?? 1;
  const rows = Math.round(9 * fine), cols = Math.round(16 * fine), colours = [FINS.root, FINS.middle, FINS.edge] as const;
  const body = group(
    ball(main, [-0.03, 0.02, 0], [0.31, 0.235, 0.18]),
    ball(main, [0.05, 0.13, 0], [0.19, 0.14, 0.115]),
    ball(pale, [0.0, -0.105, 0], [0.25, 0.15, 0.165]),
    tube(main, [[-0.14, 0.02, 0], [-0.3, 0.025, 0], [-0.42, 0.04, 0]], [0.185, 0.1, 0.05], 10, 10),
  );
  const head = goldHead(stage, d, { scale: 0.46, at: [0.25, 0.045, 0.0], calm: o.calm, barbels: o.barbels });
  head.face.rotation.y = Math.PI / 2 - (o.turn ?? 0);
  const { whole: tail, lobes } = veilTail(long, FINS, d.film, { rows, cols, seed: stage, fall: 0.32 });
  tail.position.set(-0.39, 0.04, 0);
  const dorsal = group(veil({ root: [[0.17, 0.0, 0], [-0.22, -0.04, 0]], from: [-0.25, 1, 0], to: [-1, 0.5, 0], length: u => long * (0.52 - 0.16 * u), fall: [-0.28, -0.06, 0], ruffle: 0.07, folds: 2.6, rays: 13, seed: 8, colours, rows: rows - 1, cols }, d.film));
  dorsal.position.set(0.0, 0.235, 0);
  const fins = [-1, 1].map(side => {
    const one = group(veil({ from: [0.1, -0.2, side], to: [-0.8, -0.75, side * 0.45], length: long * 0.42, fall: [-0.1, -0.2, 0], ruffle: 0.06, folds: 2, rays: 8, seed: side + 10, colours, rows: rows - 2, cols: cols - 4 }, d.film));
    one.position.set(0.1, -0.11, side * 0.15);
    return one;
  });
  const under = [-1, 1].map(side => {
    const one = group(veil({ from: [-0.2, -1, side * 0.35], to: [-1, -0.55, side * 0.3], length: long * 0.46, fall: [-0.16, -0.1, 0], ruffle: 0.06, folds: 2, rays: 8, seed: side + 13, colours, rows: rows - 2, cols: cols - 4 }, d.film));
    one.position.set(-0.1, -0.22, side * 0.07);
    return one;
  });
  // (The fin it swims with on the side it shows is its hand.)
  asLimb("hand", fins[1], { up: [-1.15, 0, 0.35], root: "own" });
  asLimb("far", fins[0], { up: [1.15, 0, 0.35], root: "own" });
  const whole = group(body, head.face, tail, dorsal, ...fins, ...under);
  return {
    group: whole, head, body, tail,
    swim(f, seed, speed, open = 1, alone = true) {
      const beat = f.t * (2 + speed * 7) + seed * 2;
      tail.rotation.y = Math.sin(beat) * (0.16 + speed * 0.26);
      // Each lobe after the one before it.
      lobes.forEach((lobe, i) => lobe.rotation.set(Math.sin(beat * 0.7 - i * 0.8) * 0.06, Math.sin(beat - 0.7 - (i % 2) * 0.5) * (0.12 + speed * 0.2), Math.sin(beat * 0.5 - i * 0.6) * 0.05));
      dorsal.rotation.x = Math.sin(beat * 0.6) * 0.1;
      fins.forEach((fin, i) => { fin.rotation.x = Math.sin(f.t * 3.4 + i * Math.PI + seed) * 0.28; });
      under.forEach((fin, i) => { fin.rotation.x = Math.sin(f.t * 2.2 + i * 2 + seed) * 0.12; });
      body.rotation.y = Math.sin(beat + 1.4) * 0.05 * (0.4 + speed);
      if (alone) { head.look.live(f, seed, open); head.mouth.say(f); }
      head.barbels.forEach((one, i) => { one.rotation.x = Math.sin(f.t * 1.3 + i) * 0.14; });
    },
  };
}


