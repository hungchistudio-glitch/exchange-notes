import type { GrowthStage } from "./growth";

/** Bump when the shadows are drawn again (tests/petShadows.test.ts). */
const VERSION = 6;

/**
 * One of her little ones in the form it has, as a shadow: white on nothing,
 * for a CSS mask. Made ahead (tests/petShadows.test.ts), so that a capsule
 * on any page needs none of the 3D (components/family/EvolutionCapsule.tsx).
 * Only the forms one can still grow out of.
 */
export const petShadow = (id: string, stage: GrowthStage) => `/pet-shadows/${id}-${stage}.webp?v=${VERSION}`;
