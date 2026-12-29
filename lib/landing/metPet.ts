import { useSyncExternalStore } from "react";

import { isHatchling } from "@/lib/shop/companionCollection";

/* =========================================================
   Who a visitor met on the landing page, waiting for their account
   (Chi, 2026-12-25: 孵出的夥伴等你回家)

   Three words on the landing page open an egg, and somebody comes out. After
   signing in that one is inside the reader's first egg, which is a gift
   (public.claim_landing_egg): three words of their own and they meet again.

   Only who it was, and when, is remembered, on the device and for a week,
   as the word kept there is (trialCarry.ts).

   Once it is in the egg, who it is is known for as long as the page is open
   (`cameHome`): the tour's first step says so over the egg (CoachWords.tsx).
   ========================================================= */

const KEY = "exchange-notes:landing:met-pet";
const LIFE_MS = 7 * 24 * 60 * 60 * 1000;

let home: string | null = null;
let said = false;
const listeners = new Set<() => void>();

/** It is in the reader's first egg now. (Null: tests only.) */
export function cameHome(id: string | null) {
  if (home === id) return;
  home = id;
  said = false;
  for (const listener of listeners) listener();
}
/** The reader has been told so, over the egg: the note that would say it (stay/LandingPetNote.tsx) need not. */
export const saidWhoCameHome = () => { said = true; };
export const whoCameHomeWasSaid = () => said;
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useCameHome = () => useSyncExternalStore(subscribe, () => home, () => null);

export function rememberMetPet(id: string, now = Date.now()) {
  try {
    if (isHatchling(id)) window.localStorage.setItem(KEY, JSON.stringify({ id, at: now }));
  } catch {
    /* Storage refused: it was still met, it only cannot follow. */
  }
}

export function forgetMetPet() {
  try { window.localStorage.removeItem(KEY); } catch { /* As if nobody was met. */ }
}

export function metPet(now = Date.now()): string | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === null) return null;
    const kept = JSON.parse(raw) as { id?: unknown; at?: unknown } | null;
    const age = now - Number(kept?.at);
    if (typeof kept?.id === "string" && isHatchling(kept.id) && age >= 0 && age < LIFE_MS) return kept.id;
  } catch {
    /* Not something this page wrote. */
  }
  forgetMetPet();
  return null;
}
