import type * as THREE from "three";

import { BIRD, birdHeadShape, feathers, featherMaterial, plumage, trail, type BirdHead, type Feather, type Stops } from "./birdShape";
import type { FoxEyes, V3 } from "./foxShape";

/* =========================================================
   What makes the phoenix the phoenix, at every age: the colours of its
   coat and its fire, its eyes, its crest of flame. Worn by the chick in its
   egg cup (hatchlings.ts) and by its four forms (forms/phoenix.ts).
   ========================================================= */

/** Ember red, dark as wine about its eyes, a throat and a breast of gold. */
export const COAT = { main: 0xc42a0a, mask: 0x98180a, throat: 0xee9420 };
/** Its light. */
export const EMBER = 0xff6a14;

/** A feather of flame, root to tip: blood, ember, flame, gold, white-hot. */
export const FLAME: Stops = [[0, 0x5a0a06], [0.3, 0xa81a06], [0.6, 0xe24a0c], [0.86, 0xff9418], [1, 0xffbe3c]];
/** Those lapped over its flight feathers: the same fire, earlier on. */
export const COVERT: Stops = [[0, 0x5a0a06], [0.55, 0xb82208], [0.86, 0xea6410], [1, 0xffa62a]];

/** Its small feathers. Their edges are gold; its fire shows between them. */
export const coatOf = (o: { lit?: number; scale?: number } = {}) => (colour: THREE.ColorRepresentation) =>
  plumage(colour, { edge: 0xff9a28, glow: 0xff4a08, lit: o.lit ?? 0.5, scale: o.scale, pointed: true });
/** Every long feather it has. `lit` is how hot they burn. */
export const quillsOf = (lit = 0.55) => featherMaterial({ glow: 0xff7a1c, lit, deep: 0x6a0c10 });

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  // A nestling's are round and wide open; they narrow as it grows, and stay calm.
  0: { size: 0.134, iris: 0xd07a1c, deep: 0x3a1204, pupil: [0.60, 0.60], wild: BIRD, lid: -0.26, slant: -0.12, lit: 0.45 },
  1: { size: 0.126, iris: 0xe08a20, deep: 0x5a1c04, pupil: [0.56, 0.56], wild: BIRD, lid: -0.14, slant: -0.04, lit: 0.45 },
  2: { size: 0.108, iris: 0xe88418, deep: 0x6a1c04, pupil: [0.51, 0.51], wild: BIRD, lid: 0.05, slant: 0.14, lit: 0.42 },
  3: { size: 0.106, iris: 0xf08c1a, deep: 0x741f04, pupil: [0.48, 0.49], wild: BIRD, lid: 0.05, slant: 0.2, lit: 0.5 },
  4: { size: 0.106, iris: 0xf8961e, deep: 0x7c2404, pupil: [0.44, 0.48], wild: BIRD, lid: 0.05, slant: 0.2, lit: 0.62 },
};

export function phoenixHead(stage: 0 | 1 | 2 | 3 | 4, dress: (colour: number) => THREE.Material, calm = 0): BirdHead {
  const k = [0, 0.3, 0.75, 0.9, 1][stage];
  return birdHeadShape({
    coat: COAT, dress, eyes: EYES[stage], grown: k, calm, blush: stage === 0 ? 0xe8601c : undefined,
    beak: { colour: 0xf2a21c, dark: 0x4a1a06, long: [0.18, 0.21, 0.25, 0.27, 0.28][stage], deep: [0.092, 0.09, 0.088, 0.09, 0.092][stage], wide: [1.25, 1.05, 0.86, 0.82, 0.82][stage], hook: [0.25, 0.4, 0.8, 0.95, 1][stage] },
  });
}

/** Its crest: `count` feathers of flame from its crown, swept up and back, the middle one longest. */
export function crestOf(head: THREE.Object3D, crown: V3, quills: THREE.Material, o: { count: number; long: number; wide?: number; fan?: number; lean?: number; eye?: boolean }) {
  // Small feathers about its foot, so that it grows out of its crown and is not set on it.
  const foot = feathers(Array.from({ length: 9 }, (_, i) => {
    const u = i - 4, row = i % 2;
    return { from: [crown[0] + u * 0.034, crown[1] - 0.035 - u * u * 0.0045, crown[2] + 0.075 - row * 0.03] as V3, angle: Math.PI / 2 - u * 0.17, tip: -0.75 - row * 0.1, length: o.long * 0.24, width: 0.085, stops: COVERT, point: 0.5, rows: 3, seed: i + 60 };
  }), quills);
  head.add(foot);
  return Array.from({ length: o.count }, (_, i) => {
    const u = i - (o.count - 1) / 2, far = Math.abs(u) / Math.max(1, (o.count - 1) / 2);
    const feather: Feather & { segments: number } = { length: o.long * (1 - far * 0.38), width: (o.wide ?? 0.13) * (1 - far * 0.2), stops: FLAME, point: 0.8, seed: i + 3, segments: 9, eye: o.eye };
    return trail(head, quills, feather, [crown[0] + u * 0.05, crown[1] - 0.03 - far * 0.05, crown[2] - 0.02 - far * 0.02 - (i % 2) * 0.012], -u * (o.fan ?? 0.2), -u * 0.1, i * 1.1, { lean: o.lean ?? -0.55, wave: 0.05, yaw: u * 0.12 });
  });
}
