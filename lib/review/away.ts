import { useSyncExternalStore } from "react";

/* =========================================================
   A reader who has been away (Chi, 2026-12-21: 久沒來的人的歡迎回來)

   The audit found readers who saved words on one day and never came back,
   and what waited for whoever did was the whole pile at once. Now the first
   opening after some days away offers the three easiest cards instead
   (components/stay/WelcomeBack.tsx, and a card on the review page).

   How long it has been comes from the row Home and the library read anyway
   ("last opened", lib/pet/repository.ts), handed over here before they
   stamp it again. Kept for this visit only: once those cards are done, or
   the app is opened afresh the next day, nothing more is said. Never how
   many days it was: she is glad, not counting.
   ========================================================= */

export const AWAY_DAYS = 4;
const DAY = 24 * 60 * 60 * 1000;
const KEY = "exchange-notes:away";

let days: number | null | undefined;
const listeners = new Set<() => void>();
const tell = () => { for (const listener of listeners) listener(); };

function read(): number | null {
  if (days !== undefined) return days;
  if (typeof window === "undefined") return null;
  try {
    const kept = Number(window.sessionStorage.getItem(KEY));
    days = kept >= AWAY_DAYS ? kept : null;
  } catch {
    days = null;
  }
  return days;
}

/** The "last opened" just read, before it is stamped anew. */
export function noteLastOpened(lastOpenedAt: string | null, now = Date.now()) {
  const at = Date.parse(lastOpenedAt ?? "");
  if (Number.isNaN(at)) return;
  const gone = Math.floor((now - at) / DAY);
  if (gone < AWAY_DAYS || read() !== null) return;
  days = gone;
  try { window.sessionStorage.setItem(KEY, String(gone)); } catch { /* This visit's memory is enough. */ }
  tell();
}

/** Welcomed: said once, or answered. */
export function forgetAway() {
  if (read() === null) return;
  days = null;
  try { window.sessionStorage.removeItem(KEY); } catch { /* Nothing was kept. */ }
  tell();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const onServer = () => null;

/** Days away while this visit is a return, or null. */
export const useAway = () => useSyncExternalStore(subscribe, read, onServer);

export function resetAwayForTests() {
  days = undefined;
  listeners.clear();
}
