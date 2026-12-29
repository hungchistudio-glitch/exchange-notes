import type { SupabaseClient } from "@supabase/supabase-js";

/* =========================================================
   How often someone who stays away is reminded (Chi, 2026-12-28:
   提醒會停)

   There was no end to it: someone gone for weeks still had one every evening.
   Now it is every evening for the first week away, then once a week four
   times, and then nothing until they are back. The last one says it is the
   last (lib/push/yumiReminderCopy.ts), so silence is not taken for a fault.

   Told from the calendar where the reader is, not from a count of what was
   sent, so there is nothing to keep and nothing to reset: opening the app
   starts it again by itself.
   ========================================================= */

/** Days away with a reminder every evening. */
export const DAILY_DAYS = 7;
/** After those, one a week, this many times. */
export const WEEKLY_TIMES = 4;

/** `send` one tonight, `last` one and say so, `wait` for the week's day, or `stopped`. */
export type Rhythm = "send" | "last" | "wait" | "stopped";

/** `away`: whole days since they were last here, by their own calendar (0, today). */
export function reminderRhythm(away: number): Rhythm {
  if (away <= DAILY_DAYS) return "send";
  const weeks = (away - DAILY_DAYS) / 7;
  if (weeks > WEEKLY_TIMES) return "stopped";
  if (!Number.isInteger(weeks)) return "wait";
  return weeks === WEEKLY_TIMES ? "last" : "send";
}

/** Whole days between two local dates ("2026-12-28"); never less than none. */
export function daysAway(lastHere: string | null, today: string): number {
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${lastHere}T00:00:00Z`)) / 86_400_000);
  return days > 0 ? days : 0;
}

/** The latest of these moments, or null when none of them is one. */
export function latestOf(...moments: Array<string | null | undefined>): string | null {
  let latest: string | null = null;
  for (const moment of moments) {
    if (moment && Number.isFinite(Date.parse(moment)) && (!latest || Date.parse(moment) > Date.parse(latest))) latest = moment;
  }
  return latest;
}

/**
 * When they last did something themselves: kept a word, answered a card,
 * played, bought. "Last opened" alone missed readers of Yumi Cosmic, whose
 * home did not stamp it until 2026-12-28 (lib/pet/noteOpening.ts). Never
 * throws: without an answer the stamp decides, as before.
 */
export async function lastActedAt(supabase: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("yumi_energy_ledger")
    .select("created_at")
    .eq("user_id", userId)
    .in("kind", ["save", "review", "game", "purchase"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.warn("When a reader last did something could not be read:", { code: error.code });
    return null;
  }
  return (data as { created_at: string } | null)?.created_at ?? null;
}
