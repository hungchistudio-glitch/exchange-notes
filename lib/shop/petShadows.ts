import type { GrowthStage } from "./growth";

/** Bump when the shadows are drawn again (tests/petShadows.test.ts). */
const VERSION = 7;

/**
 * One of her little ones in the form it has, as a shadow: white on nothing,
 * for a CSS mask. Made ahead (tests/petShadows.test.ts), so that a capsule
 * on any page needs none of the 3D (components/family/EvolutionCapsule.tsx).
 * Every form, the last too: the registry card shows the one just reached
 * (components/family/EvolutionArrival.tsx).
 */
export const petShadow = (id: string, stage: GrowthStage) => `/pet-shadows/${id}-${stage}.webp?v=${VERSION}`;
