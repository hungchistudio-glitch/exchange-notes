/* =========================================================
   Each little one's element (Chi, 2026-12-13: 草系 木系 火系 石頭系 水系 神系)

   When one of Yumi's little ones grows into its next form, the change is
   played in its element: its own matter, light, texture and sound (the
   evolution studio, lib/yumi3d/evolution/). The table is Chi's, chosen from
   each one's route of forms and its nature, and it never changes with the
   form: a fox is fire as a cub and as a guardian.

   Small and free of three.js: the homes read it on their first render.
   ========================================================= */

export const ELEMENTS = ["fire", "water", "grass", "wood", "stone", "divine"] as const;
export type PetElement = (typeof ELEMENTS)[number];

const TABLE: Readonly<Record<string, PetElement>> = {
  // 火 · the fox's foxfire, the phoenix, the firefly jar's lantern
  "pal-fox": "fire",
  "hatch-phoenix": "fire",
  "pal-firefly-jar": "fire",
  // 水 · the goldfish, the jellyfish, the octopus, the axolotl
  "pal-goldfish": "water",
  "pal-jellyfish": "water",
  "pal-octopus": "water",
  "hatch-axolotl": "water",
  // 草 · the caterpillar's leaf, the hummingbird's nectar, the chameleon among leaves
  "pal-caterpillar": "grass",
  "pal-hummingbird": "grass",
  "pal-chameleon": "grass",
  // 木 · the red panda's bamboo, the fawn's forest
  "pal-red-panda": "wood",
  "hatch-forest-fawn": "wood",
  // 石 · the hermit crab's fortress, the snail's shell, the bat's crystal cave
  "pal-hermit-crab": "stone",
  "pal-snail": "stone",
  "pal-bat": "stone",
  // 神 · the star whale, the thundercloud lamb, the dragon of the sky, the parrot of seven tongues
  "hatch-star-whale": "divine",
  "hatch-cloud-lamb": "divine",
  "hatch-dragon": "divine",
  "hatch-parrot": "divine",
};

/** The element a little one grows in; null for anything that does not grow. */
export const elementOf = (id: string): PetElement | null => TABLE[id] ?? null;

/** Every id that has an element, in the table's order. */
export const elementalIds = (): string[] => Object.keys(TABLE);

/**
 * Each element's one accent over the studio's black, white and silver (Chi's
 * reference clips: monochrome matter, one colour of its own). Hex, for CSS
 * and three.js alike.
 */
export const ELEMENT_ACCENT: Readonly<Record<PetElement, string>> = {
  fire: "#ff3d1f",
  water: "#9fdcff",
  grass: "#2e8a52",
  wood: "#c98d52",
  stone: "#7fe3ff",
  divine: "#eef2ff",
};

/**
 * The same accents where the page is pale (Standard, by day): deep enough to
 * be seen on it without a glow. A pet waiting to evolve (lib/yumi3d/ripe.ts)
 * and its capsule (components/family/EvolutionCapsule.tsx).
 */
export const ELEMENT_DAY: Readonly<Record<PetElement, string>> = {
  fire: "#f0451f",
  water: "#1f8fd6",
  grass: "#2e8a52",
  wood: "#a3652a",
  stone: "#2793b3",
  divine: "#6877e6",
};
