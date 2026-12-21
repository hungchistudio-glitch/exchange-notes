/* The first seven days, in order: one a day (Chi, 2026-12-21: 新人七天旅程).
   The database has the same list and decides (private.yumi_journey_steps in
   *_first_seven_days.sql; tests/journey.test.ts compares them). */

export const JOURNEY_STEPS = ["save", "review", "news", "game", "egg", "note", "feed"] as const;
export type JourneyStep = (typeof JOURNEY_STEPS)[number];

/** Where each is done. Saving a word opens the lookup over the page instead. */
export const JOURNEY_HREF: Record<Exclude<JourneyStep, "save">, string> = {
  review: "/review",
  news: "/discover",
  game: "/games",
  egg: "/shop",
  note: "/notes",
  feed: "/home",
};

/** The two that leave no row of their own: being on the page is the thing. */
export function seenOn(pathname: string): "news" | "egg" | null {
  if (pathname === "/discover" || pathname.startsWith("/discover/")) return "news";
  if (pathname === "/shop" || pathname.startsWith("/shop/")) return "egg";
  return null;
}
