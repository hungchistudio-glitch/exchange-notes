/* =========================================================
   天門 · where an evolved one comes home (Chi, 2026-12-19: 天門降臨＋登錄卡)

   The film's new form flies up into a gate that opens over the pet's place
   on the home (EvolutionStage's flight) and comes down from it in light
   (EvolutionArrival). Both need the same point, so it is worked out here.
   ========================================================= */

export type HeadOnScreen = { x: number; y: number; hx: number; hy: number; r: number };

/**
 * Up in the sky over its place: near a quarter of the way down, above
 * Yumi (a little one on her necklace has her face right over it, and a gate
 * a few heads up hung over her eye), and always some way above its head.
 */
export function gatePoint(home: HeadOnScreen | null): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  const sky = Math.max(72, window.innerHeight * 0.23);
  if (!home) return { x: window.innerWidth / 2, y: sky };
  return { x: home.hx, y: Math.max(56, Math.min(sky, home.hy - home.r - 70)) };
}

/** How wide the gate opens: about five of its heads, kept to a size a phone can see. */
export const gateSize = (home: HeadOnScreen | null) => Math.round(Math.min(168, Math.max(104, (home?.r ?? 24) * 5)));
