/* =========================================================
   The steps before an account (Chi, 2026-12-21: 匿名漏斗數字)

   A few of the app's events are counted, and only counted: the server adds
   one to today's total for that step in that interface language
   (public.funnel_daily). Nothing is sent that says who, and nothing is kept
   on the device to recognise a visitor by, so the numbers are openings of a
   page rather than people. That is the trade: enough to see where newcomers
   stop, not enough to follow one.

   Where a visit came from is one of a dozen names, counted the same way
   (lib/analytics/source.ts; Chi, 2026-12-29).

   What happens after signing up is read from the tables that already hold
   it, as totals (public.funnel_accounts).
   ========================================================= */

export const FUNNEL_EVENTS = [
  "landing_view",
  "trial_kept",
  /* The landing's egg and who came out of it (PetShowcase; Chi, 2026-12-27:
     先加上孵蛋、餵食、進化的匿名計數). */
  "egg_opened",
  "pet_fed",
  "pet_evolved",
  "start_pressed",
  "login_view",
  "google_pressed",
] as const;

export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

export function isFunnelEvent(value: unknown): value is FunnelEvent {
  return typeof value === "string" && (FUNNEL_EVENTS as readonly string[]).includes(value);
}

export type FunnelNumbers = {
  days: number;
  steps: Record<FunnelEvent, number>;
  /** Landing openings by interface language code, most first. */
  languages: Array<{ language: string; count: number }>;
  /** Visits by the place they came from, and how many of them pressed Google's key; most first. */
  sources: Array<{ source: string; visits: number; signIns: number }>;
  accounts: {
    created: number;
    onboarded: number;
    keptWord: number;
    cameBack: number;
    stayedWeek: number;
    /** Accounts at least a week old: what stayedWeek is out of. */
    oldEnoughForWeek: number;
  };
};
