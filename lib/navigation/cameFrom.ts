/* =========================================================
   Where a page's back key goes: back to the door it was opened from
   (Chi, 2026-11-20: 從哪進來就回哪)

   A page opened from Settings goes back to Settings, and one opened from
   the review page goes back there, so Settings → review → this week →
   back → back ends where it began. The door travels as ?from=, which is
   matched against the fixed list below and never used as a path: the
   query string is the reader's to edit, and a destination taken from it
   would be an open redirect.
   ========================================================= */

/**
 * The review page's doors. With none, leaving it goes Home, as it always has.
 * Word Yumi's card (2026-11-28) is a door of its own, twice: opened inside
 * the library, or opened from Home's light entry, so going back reopens
 * Word Yumi and its own close key still knows where it came from.
 */
export type ReviewDoor = "vocabulary" | "settings" | "word-yumi" | "word-yumi-home";

const REVIEW_DOORS: readonly ReviewDoor[] = ["vocabulary", "settings", "word-yumi", "word-yumi-home"];

export function reviewDoor(from: string | null): ReviewDoor | null {
  return (REVIEW_DOORS as readonly (string | null)[]).includes(from) ? (from as ReviewDoor) : null;
}

export function reviewExitHref(door: ReviewDoor | null): string {
  switch (door) {
    case "vocabulary":
      return "/vocabulary";
    case "settings":
      return "/profile";
    case "word-yumi":
      return "/vocabulary?view=word-yumi";
    case "word-yumi-home":
      return "/vocabulary?view=word-yumi&from=home";
    default:
      return "/home";
  }
}

/** Whether a door is Word Yumi's, in or out of the library. */
export const isWordYumiDoor = (door: ReviewDoor | null) => door === "word-yumi" || door === "word-yumi-home";

/** The ?from= a link out of the review page carries: the review page, and how it was reached. */
export function recapFromReview(door: ReviewDoor | null): string {
  return door ? `review-${door}` : "review";
}

/** Where quick sort's back key goes (Chi, 2026-12-31: 快速分類): the library, Home, or the review page it was opened on. */
export const sortBackHref = (from: string | null) => (from === "vocabulary" ? "/vocabulary" : recapBackHref(from));

/**
 * Where the weekly recap's back key goes, and the day's story's. Settings →
 * Settings; Home → Home (the story, Chi, 2027-01-01); the review page → the
 * review page, opened from wherever it was. Anything else (a
 * bookmark, a reload of an old link) goes to the review page, which is
 * where the recap has always gone back to.
 */
export function recapBackHref(from: string | null): string {
  switch (from) {
    case "settings":
      return "/profile";
    case "home":
      return "/home";
    case "review-settings":
      return "/review?from=settings";
    case "review-vocabulary":
      return "/review?from=vocabulary";
    case "review-word-yumi":
      return "/review?from=word-yumi";
    case "review-word-yumi-home":
      return "/review?from=word-yumi-home";
    default:
      return "/review";
  }
}
