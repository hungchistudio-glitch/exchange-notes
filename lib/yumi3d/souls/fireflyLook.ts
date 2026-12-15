import type * as THREE from "three";

import { Mouth } from "../companions";
import { group, std } from "../outfitKit";
import { energy } from "../forms/crystal";
import { gold } from "../forms/jewels";
import type { Head } from "../forms/kit";
import type { FoxEyes, V3 } from "./foxShape";
import { feeler, gauzeMaterial, insectHeadShape, lacquer, lacquerCoat, lampMaterial, plateMaterial, twoTone, type InsectHead } from "./insectShape";

/* =========================================================
   What makes the firefly the firefly, at every age: black lacquer with gold
   drawn on it, a hood of amber with a dark blot, a tail that is a lamp, wings
   of gauze with stars in their veins. Worn by the leader that flies round its
   jar and by the three forms after it (forms/firefly.ts).
   ========================================================= */

/** Navy, nearly black; its face a little lighter; gold; the cold light of its tail. */
export const INK = 0x0a142c, FACE = 0x1b2745, GILT = 0xe0a63c, LIGHT = 0xdcf26a, DEEP = 0x4c6a02, AMBER = 0xc2500a;

export const EYES: Record<1 | 2 | 3 | 4, FoxEyes> = {
  1: { size: 0.168, iris: 0xd8c22e, deep: 0x1c4208, pupil: [0.68, 0.68], lid: 0, slant: 0, lit: 0.42, fine: 0.7 },
  2: { size: 0.152, iris: 0xdcc630, deep: 0x20480a, pupil: [0.64, 0.66], lid: 0.03, slant: 0.06, lit: 0.44 },
  3: { size: 0.148, iris: 0xe2cc34, deep: 0x26500a, pupil: [0.6, 0.64], lid: 0.05, slant: 0.12, lit: 0.5 },
  4: { size: 0.15, iris: 0xecd63c, deep: 0x2c580a, pupil: [0.56, 0.62], lid: 0.05, slant: 0.14, lit: 0.62 },
};

/** What a form of it is made of, once each, so that its parts are drawn together. */
export function dressOf(o: { lit?: number; motes?: number; clear?: number; film?: number } = {}) {
  const lit = o.lit ?? 0.8, drawn = { gold: GILT, star: LIGHT, lit };
  return {
    coat: (colour: number) => lacquerCoat(colour, drawn),
    shell: lacquer(INK, drawn),
    plate: plateMaterial(drawn),
    lamp: lampMaterial(0xd2ee34, DEEP, { lit: lit + 0.1, motes: o.motes }),
    gauze: gauzeMaterial({ film: o.film ?? 0xe9efb0, vein: 0x8a6420, star: 0xf4ffa0, clear: o.clear ?? 0.26, lit }),
    metal: gold(0xe6b455),
    claw: std(0x0d0f16, 0.1, 0.25),
    tip: energy(LIGHT, 1.5),
  };
}
export type Dress = ReturnType<typeof dressOf>;
/** A ring of its tail: lacquer above, horn-pale under. */
export const RING = twoTone(INK, 0x1c2a3e);

export type FireflyHead = Head & Omit<InsectHead, "face"> & { on: InsectHead["face"]; feelers: THREE.Object3D[] };

/** Its head, as `formLife` takes one. `feelers`: how long, and how many teeth they are combed with. */
export function fireflyHead(stage: 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; feelers: readonly V3[]; combs?: number; comb?: number; calm?: number }): FireflyHead {
  const made = insectHeadShape({
    coat: d.coat, shell: d.shell, plate: d.plate, body: INK, face: FACE, eyes: EYES[stage], hood: [AMBER, 0xe89a20],
    grown: [0, 0.4, 0.85, 1][stage - 1], calm: o.calm, smile: std(0xf0cf86, 0, 0.5), cheek: stage === 1 ? energy(0xd9f060, 0.9) : undefined,
  });
  const { head } = made.look, feelers: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const one = feeler(o.feelers.map(([x, y, z]) => [x * side, y, z] as V3), 0.021, { shell: d.shell, tip: d.tip }, { beads: 9, combs: o.combs, comb: o.comb });
    one.position.set(made.brow[0] * side, made.brow[1], made.brow[2]);
    feelers.push(one);
    head.add(one);
  }
  const face = group(made.look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { ...made, mouth: new Mouth(head, made.lips, 0.05, 10), face, on: made.face, feelers };
}
