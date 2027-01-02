import { BOND_AT } from "./petCare";

/* =========================================================
   A constellation for each little one (Chi, 2027-01-01: 撒星星 · 星座 ·
   每種寵物有自己的星座，可以收集)

   The last move a little one learns throws stars, and they join into its
   own: a fox's face, a whale with its spout, a parrot with its long tail.
   Nothing is stored for it. Whoever has come as far as that move has shown
   its constellation, and every reader's bond with each is kept already
   (petCare.ts), so which are found is read from there.

   The points are in a square from -1 to 1, x to the right and y down, as a
   canvas counts; the lines are runs of them, by their place in the list.
   Small and free of three.js: the close-up's card draws them too.
   ========================================================= */

export type Constellation = {
  stars: ReadonlyArray<readonly [number, number]>;
  /** Runs of stars joined one to the next. */
  lines: ReadonlyArray<readonly number[]>;
  /** The brightest, its name star. */
  bright: number;
};

const CONSTELLATIONS: Readonly<Record<string, Constellation>> = {
  // A fox's face: two tall ears, and its nose the brightest.
  "pal-fox": {
    stars: [[-0.68, -0.95], [-0.24, -0.42], [0.24, -0.42], [0.68, -0.95], [0.9, -0.02], [0, 0.9], [-0.9, -0.02], [0, 0.52], [-0.32, 0.02], [0.32, 0.02]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 0], [6, 7, 4], [7, 5]],
    bright: 7,
  },
  // Rising, its wings up and three long feathers under it.
  "hatch-phoenix": {
    stars: [[0, -0.95], [0, -0.5], [-0.52, -0.3], [-1, -0.78], [-0.72, 0.1], [0.52, -0.3], [1, -0.78], [0.72, 0.1], [0, 0.18], [-0.46, 0.95], [0, 1], [0.46, 0.95]],
    lines: [[0, 1, 8], [3, 2, 1, 5, 6], [3, 4, 8, 7, 6], [9, 8, 10], [8, 11]],
    bright: 0,
  },
  // Feelers, four wings, and a lantern for a tail.
  "pal-firefly-jar": {
    stars: [[-0.34, -1], [0, -0.68], [0.34, -1], [0, -0.3], [-0.95, -0.52], [-0.66, 0.16], [0.95, -0.52], [0.66, 0.16], [0, 0.14], [-0.24, 0.55], [0, 0.95], [0.24, 0.55]],
    lines: [[0, 1, 2], [1, 3, 8], [3, 4, 5, 3], [3, 6, 7, 3], [8, 9, 10, 11, 8]],
    bright: 10,
  },
  "pal-goldfish": {
    stars: [[-0.95, 0.04], [-0.5, -0.42], [0, -0.82], [0.34, -0.14], [0.95, -0.66], [0.64, 0.06], [0.95, 0.78], [0.34, 0.24], [-0.34, 0.5], [-0.56, -0.04], [-0.1, 0.86]],
    lines: [[0, 1, 3, 4, 5, 6, 7, 8, 0], [1, 2, 3], [8, 10, 7]],
    bright: 9,
  },
  "pal-jellyfish": {
    stars: [[-0.78, -0.08], [-0.56, -0.68], [0, -0.96], [0.56, -0.68], [0.78, -0.08], [0, 0.08], [-0.5, 0.42], [-0.68, 0.94], [0.08, 0.52], [-0.06, 1], [0.54, 0.42], [0.44, 0.94]],
    lines: [[0, 1, 2, 3, 4, 5, 0], [0, 6, 7], [5, 8, 9], [4, 10, 11]],
    bright: 2,
  },
  // Its round head, and of its eight arms the four that are seen.
  "pal-octopus": {
    stars: [[0, -0.98], [-0.42, -0.6], [-0.26, -0.1], [0.26, -0.1], [0.42, -0.6], [-0.68, 0.08], [-1, -0.28], [-0.5, 0.5], [-0.84, 0.86], [0.5, 0.5], [0.84, 0.86], [0.68, 0.08], [1, -0.28]],
    lines: [[0, 1, 2, 3, 4, 0], [2, 5, 6], [2, 7, 8], [3, 9, 10], [3, 11, 12]],
    bright: 0,
  },
  // Three feathers of gill on each side of a smile.
  "hatch-axolotl": {
    stars: [[-0.46, -0.22], [0.46, -0.22], [0.5, 0.42], [0, 0.72], [-0.5, 0.42], [-0.78, -0.86], [-1, -0.2], [-0.94, 0.42], [0.78, -0.86], [1, -0.2], [0.94, 0.42], [-0.2, 0.26], [0, 0.38], [0.2, 0.26]],
    lines: [[0, 1, 2, 3, 4, 0], [5, 0, 6], [4, 7], [8, 1, 9], [2, 10], [11, 12, 13]],
    bright: 12,
  },
  // What a caterpillar is going to be.
  "pal-caterpillar": {
    stars: [[-0.28, -0.96], [0, -0.42], [0.28, -0.96], [0, 0.5], [-0.96, -0.72], [-0.66, 0.04], [-0.62, 0.84], [0.96, -0.72], [0.66, 0.04], [0.62, 0.84]],
    lines: [[0, 1, 2], [1, 3], [1, 4, 5, 1], [5, 6, 3], [1, 7, 8, 1], [8, 9, 3]],
    bright: 1,
  },
  // Still in the air before a flower, its beak to the right.
  "pal-hummingbird": {
    stars: [[1, -0.62], [0.5, -0.52], [0.18, -0.3], [-0.78, -0.96], [-0.62, -0.24], [-0.08, 0.12], [-0.42, 0.74], [-0.14, 0.98], [0.2, 0.42], [0.44, -0.04]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 1], [2, 5]],
    bright: 1,
  },
  // Its tail rolled up behind it.
  "pal-chameleon": {
    stars: [[0.98, -0.16], [0.6, -0.66], [0.22, -0.42], [-0.3, -0.36], [-0.76, -0.02], [-0.92, 0.46], [-0.6, 0.78], [-0.34, 0.54], [-0.54, 0.36], [0.5, 0.06], [0.06, 0.16], [0.3, 0.66], [-0.14, 0.62]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 7, 8], [0, 9, 10, 4], [9, 11], [10, 12]],
    bright: 8,
  },
  // Sitting, its ringed tail up beside it.
  "pal-red-panda": {
    stars: [[-0.8, -0.96], [-0.5, -0.72], [-0.14, -0.72], [0.16, -0.96], [0.14, -0.36], [-0.32, -0.08], [-0.78, -0.36], [-0.72, 0.9], [0.1, 0.9], [0.56, 0.76], [0.84, 0.3], [0.9, -0.24], [0.66, -0.68]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 0], [5, 7, 8, 5], [8, 9, 10, 11, 12]],
    bright: 12,
  },
  // Its antlers, its ears, and the long face between them.
  "hatch-forest-fawn": {
    stars: [[-0.3, -0.28], [-0.54, -0.58], [-0.78, -0.86], [-0.48, -1], [-0.98, -0.44], [0.3, -0.28], [0.54, -0.58], [0.78, -0.86], [0.48, -1], [0.98, -0.44], [-0.74, -0.02], [0.74, -0.02], [-0.24, 0.02], [0.24, 0.02], [-0.3, 0.38], [0.3, 0.38], [0, 0.92]],
    lines: [[2, 1, 0, 12, 13, 5, 6, 7], [1, 3], [1, 4], [6, 8], [6, 9], [12, 10, 14, 16, 15, 11, 13]],
    bright: 16,
  },
  // A turned shell, and its two claws before it.
  "pal-hermit-crab": {
    stars: [[0, -0.3], [0.3, -0.52], [0.04, -0.96], [-0.48, -0.7], [-0.52, -0.1], [0, 0.24], [0.56, -0.06], [-0.94, -0.16], [-0.74, 0.3], [-0.46, 0.94], [0.46, 0.94], [0.94, -0.16], [0.78, 0.3]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 1], [5, 8, 7], [5, 12, 11], [5, 9], [5, 10]],
    bright: 2,
  },
  "pal-snail": {
    stars: [[-0.28, -0.06], [-0.02, -0.28], [-0.34, -0.62], [-0.8, -0.24], [-0.62, 0.38], [-0.02, 0.42], [-0.98, 0.84], [0.46, 0.84], [0.72, 0.24], [0.56, -0.5], [0.98, -0.42]],
    lines: [[0, 1, 2, 3, 4, 5], [6, 4], [6, 7, 8, 9], [8, 10], [5, 8]],
    bright: 0,
  },
  "pal-bat": {
    stars: [[-0.18, -0.72], [0, -0.44], [0.18, -0.72], [-0.58, -0.62], [-1, 0.06], [-0.58, 0.04], [-0.3, 0.34], [0, 0.72], [0.3, 0.34], [0.58, 0.04], [1, 0.06], [0.58, -0.62]],
    lines: [[0, 1, 2], [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 2], [1, 7]],
    bright: 1,
  },
  // Its back a long arch, and a spout over it.
  "hatch-star-whale": {
    stars: [[0.96, 0.12], [0.62, -0.28], [0.06, -0.38], [-0.52, -0.06], [-0.84, -0.44], [-1, -0.82], [-0.6, -0.72], [-0.24, 0.3], [0.34, 0.5], [0.08, 0.92], [0.54, -0.62], [0.3, -0.96], [0.78, -0.96]],
    lines: [[0, 1, 2, 3, 4, 5], [4, 6], [3, 7, 8, 0], [7, 9, 8], [1, 10, 11], [10, 12]],
    bright: 0,
  },
  // Half a cloud, and half a lamb.
  "hatch-cloud-lamb": {
    stars: [[-0.88, 0.1], [-0.72, -0.4], [-0.26, -0.68], [0.24, -0.54], [0.56, -0.74], [0.94, -0.4], [0.84, 0.02], [0.42, 0.06], [0.32, 0.44], [-0.56, 0.44], [-0.5, 0.96], [0.24, 0.96]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 7, 3], [7, 8, 9, 0], [9, 10], [8, 11]],
    bright: 5,
  },
  // One long line that turns on itself.
  "hatch-dragon": {
    stars: [[1, -0.5], [0.66, -0.74], [0.5, -1], [0.3, -0.5], [-0.24, -0.62], [-0.66, -0.3], [-0.42, 0.1], [0.12, 0.08], [0.58, 0.3], [0.52, 0.76], [0, 0.92], [-0.5, 0.74], [-0.9, 0.96]],
    lines: [[0, 1, 2], [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [1, 3]],
    bright: 0,
  },
  // On its perch, with the longest tail of them all.
  "hatch-parrot": {
    stars: [[-0.14, -1], [0.1, -0.72], [0.48, -0.56], [0.26, -0.36], [0.34, 0.08], [0.04, 0.36], [-0.32, -0.24], [-0.42, 0.3], [-0.62, 0.94], [-0.24, 1], [0.12, 0.92]],
    lines: [[0, 1, 2, 3, 4, 5, 7, 6, 1], [7, 8], [5, 9], [5, 10]],
    bright: 2,
  },
};

/** Every little one that has one, in the order they are told of. */
export const constellationIds = (): string[] => Object.keys(CONSTELLATIONS);
export const constellationOf = (id: string): Constellation | null => CONSTELLATIONS[id] ?? null;

/** The bond at which it throws its stars. */
export const STARS_AT = BOND_AT[BOND_AT.length - 1];

/** Those the reader has seen, by what is kept of each. */
export const foundConstellations = (bonds: Readonly<Record<string, number>>): string[] =>
  constellationIds().filter(id => (bonds[id] ?? 0) >= STARS_AT);
