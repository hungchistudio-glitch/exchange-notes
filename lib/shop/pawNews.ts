"use client";

import { useSyncExternalStore } from "react";

import { GROWS_AT, LAST_STAGE, stageOf, type GrowthStage } from "./growth";

/* =========================================================
   What the paw key has to say (Chi, 2026-12-20: 平常不提示，有新消息才亮)

   The key used to carry "+3", how many rest at home, all the time. Now it
   says nothing until there is news, and then only a mark:
   - one resting at home that is ready to evolve (it waits there: only the
     first ready one is brought beside her, lib/shop/besideHer.ts);
   - one that came lately (a hatchling, a new companion) and is resting at
     home, that the reader has not looked at since: opening the fan is
     looking, and the mark goes until the next one comes.
   How many are at home is in the fan.

   And under each one in the fan, how far it is from its next form
   (顯示離下次進化還差幾個字): the words still to keep, that it is waiting
   to evolve, or that it is as grown as it gets.
   ========================================================= */

/** How long one that came is news, if the fan is not opened before. */
export const NEW_FOR_MS = 7 * 86_400_000;

export type PawNews = { kind: "ripe" | "new"; id: string };

/**
 * The key's news, if any: the first at home ready to evolve, else the first
 * at home that came after the fan was last opened (`looked`) and lately.
 */
export function pawNews(resting: readonly string[], ripe: readonly string[], since: (id: string) => number | undefined, looked: number, now = Date.now()): PawNews | null {
  const waiting = resting.find(id => ripe.includes(id));
  if (waiting) return { kind: "ripe", id: waiting };
  const fresh = resting.find(id => {
    const came = since(id);
    return came !== undefined && came > looked && now - came < NEW_FOR_MS;
  });
  return fresh ? { kind: "new", id: fresh } : null;
}

export type Growing = { kind: "words"; count: number } | { kind: "ripe" } | { kind: "grown" };

/** How far one is from its next form, shown as `form` having grown by `words` (growthOf). */
export function growing(form: GrowthStage, words: number): Growing {
  const next = GROWS_AT[form as 0 | 1 | 2 | 3];
  if (form >= LAST_STAGE || next === undefined) return { kind: "grown" };
  if (stageOf(words) > form) return { kind: "ripe" };
  return { kind: "words", count: Math.max(1, next - words) };
}

// ------------------------------------------------------------ when the fan was last opened

const KEY = "exchange-notes:yumi-beside-looked";
let looked: number | null = null;
const listeners = new Set<() => void>();

function read(): number {
  if (looked !== null) return looked;
  if (typeof window === "undefined") return 0;
  try {
    looked = Number(window.localStorage.getItem(KEY)) || 0;
  } catch {
    looked = 0;
  }
  return looked;
}

/** The fan is open: whatever is at home has been seen. */
export function lookedAtHome(now = Date.now()) {
  looked = now;
  try {
    window.localStorage.setItem(KEY, String(now));
  } catch {
    // Private browsing or a full disk: seen for this visit.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** When the fan was last opened on this device (0: never). */
export const useLookedAtHome = () => useSyncExternalStore(subscribe, read, () => 0);

/** For a test. */
export function forgetLooked() {
  looked = 0;
  for (const listener of listeners) listener();
}
