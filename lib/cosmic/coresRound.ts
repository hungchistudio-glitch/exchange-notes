/* =========================================================
   Where the learning cores stand round her on the bridge (Chi, 2026-12-30:
   餵食就是複習, 一般版和星際版都做)

   On Standard's Home a dozen capsules drift and push off one another. The
   bridge is a quiet instrument with a stage half as tall: up to three stand
   still, on the orbit she sits inside (CommandDeck.module.css, .orbit),
   each where there is room for it. Nothing here touches the page; what is
   there is measured by whoever asks (components/cosmic/DeckCapsules.tsx).
   ========================================================= */

/** All in px of the stage, from its top left. */
export type Box = { left: number; top: number; right: number; bottom: number };

/** Where one stands: its middle, and which place round her that is. */
export type Stand = { x: number; y: number; deg: number };

/** The stage as Yumi knows it (CosmicHomeYumi says it). */
export type HerStage = {
  width: number;
  height: number;
  /** Her shell: its middle, and its radius. */
  her: { x: number; y: number; r: number };
  /** Those beside her. */
  littleOnes: readonly Box[];
};

export type DeckStage = HerStage & {
  /** Words, keys and the egg: never stood on. */
  things: readonly Box[];
};

/** As wide as a core is drawn (.slot in CookieTray.module.css). */
export const CORE = 52;
/** Between a core and anything else, and between a core and her shell. */
const AIR = 6, OFF_HER = 4;
/** Between the middles of two cores. */
const APART = CORE + 12;

/**
 * The places round her, by the clock from her right (degrees, as the screen
 * counts them), the first asked for first: over her left shoulder, over her
 * right, at her left side; then wherever there is room. None is over the
 * middle of her head, where hats and crowns are worn, or under her, where her
 * reflection and the review key are.
 */
const ROUND = [222, 318, 186, 336, 204, 240, 354, 168, 300, 12, 150, 30] as const;
/** One of them this much of the stage across is a guardian behind her, wings and all: what is before a wing is not before its face. */
const BEHIND_HER = 0.7;
/** In front of a little one by more than this, in tenths of a core: only the first may be, where there is no other place at all. */
const TOO_MUCH = 2;

/* Her orbit, as the stylesheet lays it out: 84u across, pressed to 0.781 of
   that, turned by -18 degrees; u is the smaller of a hundredth of the stage's
   width and 1.12 hundredths of its height. */
const ACROSS = 42, PRESSED = 0.781, TURNED = -18;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** How far out her orbit is in that direction. */
function orbitAt(deg: number, width: number, height: number) {
  const a = ACROSS * Math.min(width / 100, (1.12 * height) / 100), b = a * PRESSED;
  const along = rad(deg - TURNED);
  return (a * b) / Math.hypot(b * Math.cos(along), a * Math.sin(along));
}

const boxOf = ({ x, y }: { x: number; y: number }, air = 0): Box => ({
  left: x - CORE / 2 - air, top: y - CORE / 2 - air, right: x + CORE / 2 + air, bottom: y + CORE / 2 + air,
});
const meet = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
/** How much of a core there would be in front of it, 0..1. */
const covers = (one: Box, core: Box) =>
  (Math.max(0, Math.min(one.right, core.right) - Math.max(one.left, core.left)) *
    Math.max(0, Math.min(one.bottom, core.bottom) - Math.max(one.top, core.top))) / (CORE * CORE);

/**
 * Where `count` of them stand, each in the place it had while that is still a
 * good one: null for one there is no room for. On a crowded stage there are
 * fewer of them; there is always one while there is any place for it.
 */
export function standsFor(stage: DeckStage, count: number, before: readonly (Stand | null)[] = []): (Stand | null)[] {
  const { width, height, her, things } = stage;
  const littleOnes = stage.littleOnes.filter((one) => one.right - one.left < width * BEHIND_HER);
  const free = ROUND.flatMap((deg, order) => {
    const out = Math.max(orbitAt(deg, width, height), her.r + CORE / 2 + OFF_HER);
    const at = { x: her.x + Math.cos(rad(deg)) * out, y: her.y + Math.sin(rad(deg)) * out };
    const core = boxOf(at);
    if (core.left < 0 || core.top < 0 || core.right > width || core.bottom > height) return [];
    if (things.some((thing) => meet(thing, boxOf(at, AIR)))) return [];
    /* In tenths: a little one breathes, and its box with it. */
    const inFront = Math.round(Math.max(0, ...littleOnes.map((one) => covers(one, core))) * 10);
    return [{ ...at, deg, order, inFront }];
  });

  const taken: Stand[] = [];
  const open = (spot: Stand) => taken.every((one) => Math.hypot(one.x - spot.x, one.y - spot.y) >= APART);
  const take = ({ x, y, deg }: Stand) => {
    const stand = { x, y, deg };
    taken.push(stand);
    return stand;
  };

  const stands = Array.from({ length: count }, (_, nth): Stand | null => {
    const had = free.find((spot) => spot.deg === before[nth]?.deg);
    return had && had.inFront <= TOO_MUCH && open(had) ? take(had) : null;
  });
  return stands.map((stand, nth) => {
    if (stand) return stand;
    /* Two places as bad as each other are not changed between as someone breathes. */
    const cost = (spot: (typeof free)[number]) => spot.inFront - (spot.deg === before[nth]?.deg ? 1 : 0);
    const [best] = free.filter(open).sort((a, b) => cost(a) - cost(b) || a.order - b.order);
    return best && (best.inFront <= TOO_MUCH || !taken.length) ? take(best) : null;
  });
}
