import { useSyncExternalStore } from "react";

import { JOURNEY_STEPS, type JourneyStep } from "./steps";

/* =========================================================
   How far the reader's first seven days have come

   The database counts and decides (public.yumi_journey); this keeps its last
   answer on the device so Settings can show it at once, and asks again only
   when something may have changed. A reader it is not for (an account from
   before it came out) is told so once and never asked about again, and so is
   one who has opened the gift.
   ========================================================= */

export type Journey = {
  /** Steps done, 0..7. */
  done: number;
  /** Today's thing, or null: done already today, or all seven are. */
  today: JourneyStep | null;
  finished: boolean;
  opened: boolean;
  /** The reader's own date when this was answered. */
  asked: string;
};

type Kept = Journey | "none";

const KEY = "exchange-notes:journey";

let kept: Kept | null | undefined;
/** The step that has just been completed, until its note has been shown. */
let justDone: number | null = null;
let version = 0;
const listeners = new Set<() => void>();
const tell = () => { version += 1; for (const listener of listeners) listener(); };

/** The date on this device, "2026-12-21". */
export function localDate(now = new Date()) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

function clean(value: unknown): Kept | null {
  if (value === "none") return "none";
  const row = value as Partial<Journey> | null;
  if (!row || typeof row !== "object" || !Number.isInteger(row.done)) return null;
  return {
    done: Math.max(0, Math.min(JOURNEY_STEPS.length, row.done!)),
    today: JOURNEY_STEPS.find((step) => step === row.today) ?? null,
    finished: row.finished === true,
    opened: row.opened === true,
    asked: typeof row.asked === "string" ? row.asked : "",
  };
}

function read(): Kept | null {
  if (kept !== undefined) return kept;
  if (typeof window === "undefined") return null;
  try {
    kept = clean(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
  } catch {
    kept = null;
  }
  return kept;
}

function keep(next: Kept) {
  kept = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Asked again next time. */ }
  tell();
}

/** The journey, or null: not known yet, or not for this reader. */
export function getJourney(): Journey | null {
  const now = read();
  return now === "none" ? null : now;
}

/** Whether asking could change anything: not for a reader without one, one who has finished, or one done for today. */
export function worthAsking(today = localDate()): boolean {
  const now = read();
  if (now === "none") return false;
  if (!now) return true;
  if (now.finished) return false;
  return now.today !== null || now.asked !== today;
}

/** Takes the database's answer. */
export function heardJourney(answer: unknown, today = localDate()) {
  const row = answer as (Partial<Journey> & { eligible?: boolean; justDone?: boolean }) | null;
  if (!row || typeof row !== "object") return;
  if (row.eligible === false) { keep("none"); return; }
  const next = clean({ ...row, asked: today });
  if (!next || next === "none") return;
  if (row.justDone === true) justDone = next.done;
  keep(next);
}

let asking: Promise<void> | null = null;

/** Asks where the reader stands; `seen` is what this page can say was just looked at. Never throws. */
export function askJourney(seen: "news" | "egg" | null = null): Promise<void> {
  if (asking) return asking;
  asking = (async () => {
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const { data, error } = await createClient().rpc("yumi_journey", { p_seen: seen });
      // Not there yet (the page can be ahead of the database), or no signal: asked again later.
      if (!error) heardJourney(data);
    } catch {
      /* Asked again at the next thing done. */
    } finally {
      asking = null;
    }
  })();
  return asking;
}

/** The gift has been opened: the journey is over. */
export function giftOpened() {
  const now = getJourney();
  if (now) keep({ ...now, opened: true });
}

export const getJustDone = () => justDone;
export function doneWasShown() {
  if (justDone === null) return;
  justDone = null;
  tell();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const getVersion = () => version;
const noVersion = () => 0;

/** The journey and the step just completed, as they change. Null on the server and before hydration. */
export function useJourney(): { journey: Journey | null; justDone: number | null } {
  const now = useSyncExternalStore(subscribe, getJourney, () => null);
  useSyncExternalStore(subscribe, getVersion, noVersion);
  return { journey: now, justDone };
}

export function resetJourneyForTests() {
  kept = undefined;
  justDone = null;
  version = 0;
  asking = null;
  listeners.clear();
}
