import { guestOf, guestsFor, skinHere } from "../skin/baked";
import type { SoulBuilder } from "./soul";

/* =========================================================
   Which pieces have a soul, and where its code is

   The eight groups Chi chose (2026-12-10), and the pieces made after them.
   Each group is a file of its own, fetched the first time a piece of it is
   worn, so a Yumi in a plain hat does not bring every soul in the shop to
   the home screen. This file is all that loads with her.
   ========================================================= */

export const SOUL_GROUPS = {
  /** 點心睡醒了: each bite has a temper. It naps, and wakes when touched. */
  snacks: [
    "pineapple-cake", "s33-haw-skewer", "bagel", "pretzel", "croissant", "baguette", "macarons", "s33-cannoli",
    "churros", "olive-tapas", "s33-turron", "s33v3-madeleine", "s33v3-panettone", "s33v3-pintxo",
    "s33v4-orbital-pretzel", "s33v4-space-mars-ration",
    "s33-crescent-pastry", "tea-pearl-earrings", "bagel-orbit-earrings", "macaron-drop-earrings",
    "gelato-drop-earrings", "churro-loop-earrings", "s33v3-canele-bell",
  ],
  /** 花草和小生物現身: it was alive all along. */
  blooms: [
    "s33v3-farfalle", "orchid-clip", "lemon-brooch", "s33v3-orange-blossom", "plum-orbit-necklace",
    "s33v4-orbital-cacao", "s33v4-orbital-baobab", "s33v4-orbital-ammonite", "s33v4-orbital-papercut",
    "s33v4-orbital-seedbank", "s33-rice-chain", "s33v3-rice-parcel",
  ],
  /** 眉環上的小世界: a place small enough to wear over an eye. */
  browWorlds: [
    "s33-jade-hinge", "s33-machined-lock", "s33-pearl-arch", "tw-signal-brow", "us-signal-brow", "fr-signal-brow",
    "it-signal-brow", "es-signal-brow", "s33v3-metro-arch", "s33v3-loggia-cuff", "s33v3-memory-cuff",
    "s33v3-phase-bridge", "s33v4-orbital-bridge", "s33v4-orbital-bamboo", "s33v4-orbital-aqueduct",
    "s33v4-orbital-letterpress", "s33v4-orbital-weft", "s33v4-space-mars-bridge", "s33v4-space-europa-seam",
    "s33v4-space-aurelia",
  ],
  /** 帽子裡的小住客: someone lives in every hat. */
  lodgers: [
    "s33-tea-cone", "baseball-cap", "beret", "hair-comb", "tea-bucket-hat", "orbital-beanie", "riviera-boater",
    "espresso-fedora", "cordoba-flat-hat", "s33v3-quilt-hood", "s33v3-tailored-cap", "s33v4-orbital-woven-canopy",
    "s33v4-orbital-felt-ridge", "s33v4-space-ceres",
  ],
  /** 有情緒的眼睛: pupils, irises and glasses that answer what they see. */
  eyes: [
    "moon-pupil", "cat-pupil", "diamond-pupil", "clover-pupil", "plum-pupil", "star-pupil", "heart-pupil",
    "s33-eight-petal", "s33v3-eclipse-cut", "s33v4-orbital-quill",
    "lake-iris", "amber-iris", "violet-iris", "jade-iris", "s33-tea-radial", "s33-champagne-sunray", "murano-iris",
    "s33-lagoon-rings", "s33v4-orbital-tree-rings", "s33v4-orbital-mineral-cut",
    "round-glasses", "pirate-patch", "long-lashes", "aviator-shades", "s33-titanium-visor", "monocle",
    "cat-eye-glasses", "s33-deco-lens", "s33-racing-lens", "heart-shades", "s33v4-orbital-stainedglass",
    "s33v4-orbital-snowgoggle", "s33v4-space-mercury-shield", "s33v4-space-neptune-depth",
  ],
  /** 會撒嬌的圍巾: a scarf has hands. */
  scarves: [
    "silk-scarf", "s33-pleated-ribbon", "leather-strap", "silk-knot", "s33-ribbed-loop", "s33-fringed-band",
    "market-weave-scarf", "launch-stripe-scarf", "atelier-ribbon-scarf", "riviera-knit-scarf", "fiesta-woven-scarf",
    "s33v3-atelier-collar", "s33v3-woven-cape", "s33v4-orbital-shibori", "s33v4-orbital-andes",
    "s33v4-orbital-linen", "s33v4-orbital-pleated-paper",
  ],
  /** 郵票和吊飾活起來: the story in a small picture goes on. */
  scenes: [
    "s33-mountain-stamp", "s33-boarding-tag", "s33-rosette-stamp", "tw-orbit-stamp", "us-orbit-stamp",
    "fr-orbit-stamp", "it-orbit-stamp", "es-orbit-stamp", "s33v3-rail-ticket", "s33v3-canyon-post",
    "s33v4-space-pluto", "s33v4-space-kepler-window",
    "market-bag", "road-sign", "art-book", "s33-scooter-token", "espadrille", "s33-amphora", "tw-signal-module",
    "us-signal-module", "fr-signal-module", "it-signal-module", "es-signal-module", "s33v3-bookstall",
    "s33v4-space-phobos", "s33v4-space-triton",
  ],
  /** 自己運行的珠寶: jewels that keep a planet's hours. */
  orbits: [
    "s33-mosaic-medal", "lunar-dogtag-necklace", "pearl-satellite-necklace", "sun-medallion-necklace",
    "mosaic-pendant-necklace", "s33v3-skyline-pendant", "s33v4-orbital-atlas", "s33v4-orbital-terrace",
    "s33v4-space-lunar", "s33v4-space-titan", "s33v4-space-confluence",
    "jade-disc-earrings", "silver-star-earrings", "pearl-orbit-earrings", "millefiori-earrings",
    "s33v3-window-lattice", "s33v4-orbital-zellige", "s33v4-orbital-calligraphy", "s33v4-space-mercury",
    "s33v4-space-vesper", "s33v4-space-thalassa",
  ],
} as const satisfies Record<string, readonly string[]>;

export type SoulGroup = keyof typeof SOUL_GROUPS;

const GROUP_OF = new Map<string, SoulGroup>();
for (const [group, ids] of Object.entries(SOUL_GROUPS) as Array<[SoulGroup, readonly string[]]>) {
  for (const id of ids) GROUP_OF.set(id, group);
}

/** Does this piece have a character of its own? */
export function hasSoul(id: string | null | undefined): boolean {
  return !!id && GROUP_OF.has(id);
}

type Souls = Record<string, SoulBuilder>;

const FETCH: Record<SoulGroup, () => Promise<Souls>> = {
  snacks: () => import("./snacks").then(m => m.SNACK_SOULS),
  blooms: () => import("./blooms").then(m => m.BLOOM_SOULS),
  browWorlds: () => import("./browWorlds").then(m => m.BROW_SOULS),
  lodgers: () => import("./lodgers").then(m => m.LODGER_SOULS),
  eyes: () => import("./eyes").then(m => m.EYE_SOULS),
  scarves: () => import("./scarves").then(m => m.SCARF_SOULS),
  scenes: () => import("./scenes").then(m => m.SCENE_SOULS),
  orbits: () => import("./orbits").then(m => m.ORBIT_SOULS),
};

const loaded = new Map<SoulGroup, Souls>();
const loading = new Map<SoulGroup, Promise<void>>();

/** Whose small animal's skin (skin/baked.ts) did not come: it is worked out on the spot. */
const without = new Set<string>();

/** The soul of a piece, once its group has been fetched, and the skin of the small animal it brings. */
export function soulFor(id: string): SoulBuilder | null {
  const group = GROUP_OF.get(id);
  if (!group || !(skinHere(guestOf(id), 0) || without.has(id))) return null;
  return loaded.get(group)?.[id] ?? null;
}

/** Fetches the souls of these pieces. One that cannot be fetched (no signal) leaves the piece as it is. */
export async function loadSouls(ids: Iterable<string>): Promise<void> {
  const waits: Promise<void>[] = [];
  for (const id of ids) {
    const group = GROUP_OF.get(id);
    if (!group) continue;
    if (!skinHere(guestOf(id), 0) && !without.has(id)) waits.push(guestsFor([id]).then(() => { if (!skinHere(guestOf(id), 0)) without.add(id); }));
    if (loaded.has(group)) continue;
    let wait = loading.get(group);
    if (!wait) {
      wait = FETCH[group]()
        .then(souls => { loaded.set(group, souls); })
        .catch(() => {})
        .finally(() => { loading.delete(group); });
      loading.set(group, wait);
    }
    waits.push(wait);
  }
  await Promise.all(waits);
}

/** What friends do together (together.ts), fetched the first time two of them are worn, with the skins of those who go between them. Null with no signal. */
export async function loadTogether(who: Iterable<string> = []): Promise<typeof import("./together") | null> {
  const skins = guestsFor(who);
  try {
    const made = await import("./together");
    await skins;
    return made;
  } catch { return null; }
}

export function loadAllSouls(): Promise<void> {
  return loadSouls(GROUP_OF.keys());
}
