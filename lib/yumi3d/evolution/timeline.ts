/* =========================================================
   When each part of an evolution plays (Chi, 2026-12-13)

   Every evolution, grander each time: the old form stands in the studio's
   light, breaks into tens of thousands of grains, its element's matter
   gathers them into a cocoon that churns, and they come down again as the
   new form, which says its new name and flies back onto Yumi. A young one
   takes a little over four seconds, an ultimate a little over eight.

   Pure arithmetic, no three.js: the studio, the page and the tests read it.
   ========================================================= */

import type { GrowthStage } from "@/lib/shop/growth";

/** Seconds from the studio's light to the new form whole, by the form it grows into. */
const CHANGE_SECONDS: Readonly<Record<1 | 2 | 3 | 4, number>> = { 1: 4.4, 2: 5.6, 3: 6.8, 4: 8.4 };
/** Its new name, said and shown. */
export const NAME_SECONDS = 2.4;
/** Back onto Yumi as the studio fades. */
export const HOME_SECONDS = 0.9;

export type EvolutionStage = Exclude<GrowthStage, 0>;

export const changeSeconds = (stage: EvolutionStage) => CHANGE_SECONDS[stage];
export const evolutionSeconds = (stage: EvolutionStage) => CHANGE_SECONDS[stage] + NAME_SECONDS + HOME_SECONDS;

/** How grand it is, 0.55 into a young one to 1 into an ultimate: grains, light, burst, how near the camera comes. */
export const grandeur = (stage: EvolutionStage) => 0.55 + ((stage - 1) / 3) * 0.45;

/** Each part's window, as fractions of the change. They overlap: one hands over to the next. */
export const PHASES = {
  light: [0, 0.1],
  break: [0.08, 0.27],
  gather: [0.22, 0.42],
  churn: [0.36, 0.72],
  form: [0.66, 0.9],
  reveal: [0.86, 1],
} as const satisfies Record<string, readonly [number, number]>;
export type PhaseName = keyof typeof PHASES;

export type EvolutionMoment = Record<PhaseName, number> & {
  /** 0..1 while the name is said; 1 after. */
  name: number;
  /** 0..1 while it flies home; 1 when done. */
  home: number;
  done: boolean;
};

const within = (u: number, [from, to]: readonly [number, number]) => Math.min(1, Math.max(0, (u - from) / (to - from)));

/** Where every part stands `seconds` after the start, each 0..1 and linear (the studio eases them). */
export function momentAt(seconds: number, stage: EvolutionStage): EvolutionMoment {
  const change = changeSeconds(stage);
  const u = seconds / change;
  const after = seconds - change;
  const moment = {} as EvolutionMoment;
  for (const name of Object.keys(PHASES) as PhaseName[]) moment[name] = within(u, PHASES[name]);
  moment.name = Math.min(1, Math.max(0, after / NAME_SECONDS));
  moment.home = Math.min(1, Math.max(0, (after - NAME_SECONDS) / HOME_SECONDS));
  moment.done = seconds >= evolutionSeconds(stage);
  if (moment.done) moment.name = moment.home = 1;
  return moment;
}

/** How many grains: more for a grander form, fewer on a phone (or a slow machine). */
export function grainCount(stage: EvolutionStage, light: boolean): number {
  const grand = grandeur(stage);
  return Math.round(light ? 7000 + 7000 * grand : 13000 + 15000 * grand);
}

/** Where a skip lands: the new form whole, its name about to be said. */
export const skipTo = (stage: EvolutionStage) => changeSeconds(stage);

/**
 * When it bursts, as a fraction of the change (studio.ts cues it the same
 * way): divine when its pins burst into needles, stone as its mass cracks
 * open, fire as the membrane breaks, water, grass and wood as the churn
 * peaks.
 */
export function burstFraction(element: string): number {
  if (element === "divine") return PHASES.churn[0] + 0.62 * (PHASES.churn[1] - PHASES.churn[0]);
  if (element === "stone") return PHASES.form[0] + 0.1 * (PHASES.form[1] - PHASES.form[0]);
  if (element === "fire") return PHASES.form[0] + 0.05 * (PHASES.form[1] - PHASES.form[0]);
  return PHASES.churn[0] + 0.9 * (PHASES.churn[1] - PHASES.churn[0]);
}

/** How slow the burst plays at its slowest: a third of its speed (Chi, 2026-12-13: 爆開瞬間慢動作). */
export const SLOWEST = 0.3;

/**
 * How many of the timeline's seconds pass in one of the screen's, `seconds`
 * in: 1, dipping smoothly to SLOWEST just after the burst. The studio
 * integrates it, so the evolution runs about a second longer than its
 * timeline, all of it in the burst.
 */
export function playRate(seconds: number, stage: EvolutionStage, element: string): number {
  const burst = burstFraction(element) * changeSeconds(stage);
  const x = (seconds - burst - 0.12) / (0.3 + 0.08 * grandeur(stage));
  return 1 - (1 - SLOWEST) * Math.exp(-x * x);
}
