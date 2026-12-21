import { useSyncExternalStore } from "react";

import type { EggState } from "./wallet";

/* =========================================================
   The moment an egg can be opened (Chi, 2026-12-20: 達到可以打開時的提示)

   Filling it on the home used to stand it beside Yumi without a word, and
   away from home a note came seconds later, once each time the app opened.
   Now the word that fills it is seen flying into it, and its last words are
   counted down (components/family/EggMoment.tsx); after that, until it is
   opened, an egg rocks on the paw key (PawMark.tsx) and says nothing more.

   A moment is only something seen happening here: the egg the database
   told of before, with more words now. Opening the app on an egg that is
   already full is not one, nor an egg filled on another device and first
   heard of here.
   ========================================================= */

/** Counted down after each of its last words but the one that fills it: 還差 2, 還差 1. */
export const COUNTDOWN = 2;

export type EggMoment = {
  /** Filled by this word; or a word or two from it. */
  kind: "ready" | "near";
  egg: EggState;
  /** Its words before this one came. */
  from: number;
  /** A new one for every moment. */
  key: number;
};

/** What happened to the egg between two answers, if anything worth saying. */
export function eggMomentOf(before: EggState | null, after: EggState | null): Omit<EggMoment, "key"> | null {
  if (!before || !after || before.id !== after.id || after.words <= before.words) return null;
  const left = after.needed - after.words;
  if (left <= 0) return before.words < before.needed ? { kind: "ready", egg: after, from: before.words } : null;
  return left <= COUNTDOWN ? { kind: "near", egg: after, from: before.words } : null;
}

let moment: EggMoment | null = null;
let made = 0;
const listeners = new Set<() => void>();
const changed = () => { for (const listener of listeners) listener(); };

/** Told by the family store with every answer (family.ts). The newest moment goes before one not yet said. */
export function noteEgg(before: EggState | null, after: EggState | null) {
  const next = eggMomentOf(before, after);
  if (!next) return;
  moment = { ...next, key: ++made };
  changed();
}

/* Where the cookie card for the last word stood (EnergyReward.tsx): the egg
   is heard of a second or two after it lands, often once it has gone, and
   the word's light still leaves from there. */
let card: { x: number; y: number; at: number } | null = null;
const CARD_FOR_MS = 6_000;

export function cardStoodAt(x: number, y: number) {
  card = { x, y, at: Date.now() };
}

/** The cookie card's middle, if it stood there in the last few seconds. */
export function whereTheCardStood(): { x: number; y: number } | null {
  return card && Date.now() - card.at < CARD_FOR_MS ? { x: card.x, y: card.y } : null;
}

/** Said (or let go): the next answer may bring another. */
export function eggMomentHeard(key: number) {
  if (moment?.key !== key) return;
  moment = null;
  changed();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const read = () => moment;
export const useEggMoment = () => useSyncExternalStore(subscribe, read, () => null);

/* Shown where it stands (Chi: 在首頁會直接指向 Yumi 旁的蛋). Asked by the
   moment's key or by the paw key; the egg beside her (EggAtHome.tsx) knocks
   and is ringed, now if it is standing, or as soon as the home has it. */
export const EGG_POINT_EVENT = "yumi-egg-point";
/** Asked and not yet shown: honoured on a home reached within this long. */
const POINT_FOR_MS = 60_000;
let pointing = 0;

export function pointAtEgg() {
  pointing = Date.now();
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EGG_POINT_EVENT));
}

/** Whether it has been asked to be shown since it last was. */
export function takePointing() {
  const asked = pointing > 0 && Date.now() - pointing < POINT_FOR_MS;
  pointing = 0;
  return asked;
}

export function resetEggMomentForTests() {
  moment = null;
  pointing = 0;
  card = null;
  changed();
}
