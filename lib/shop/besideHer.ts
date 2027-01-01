"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";

import { skinsFor } from "@/lib/yumi3d/skin/baked";

import type { YumiOutfit } from "./catalog";
import { isLittleOne } from "./companionCollection";
import { formOf, keptSizes, ripePets, useFamily } from "./family";
import { useWornOutfit, WORN_SLOTS } from "./wornOutfit";

/* =========================================================
   Who stays beside her on the homes (Chi, 2026-12-17: 身邊最多 3 隻，其他在家)

   Eight slots can each hold a little one, and a home is a phone's width
   wherever it is drawn: with eight around her only three or four were on
   the screen, one stood right behind her, and every one of them was built
   and compiled on the phone before any could be seen (six seconds and more
   in WebKit). So the homes show at most three, and so does the shop's stand
   (Chi, 2026-12-19: 進入商店時 yumi 也應該保持相同寵物佩戴設置). The others
   are still worn; there they rest, and the paw key (components/family/
   BesideHer.tsx, bottom left on the homes, on the stand in the shop) brings
   one over.

   Who the three are:
   1. the first one ready to evolve, which waits there to be tapped
      (ripePets in family.ts; only one, so the one that has just evolved is
      not pushed out by the next);
   2. those the reader brought, last brought first;
   3. the rest by how far they have grown, then by slot. One the reader sent
      home stays there, room or not: sending one home brings nobody else.

   The choice is kept on this device. A little one put on in the shop that
   the reader has never placed comes beside her if there is room.
   ========================================================= */

export const BESIDE_HER = 3;

const KEY = "exchange-notes:yumi-beside";
/** More than could ever be worn at once: a few taken off are remembered for when they come back. */
const KEPT = 12;

export type Beside = {
  /** The homes' outfit: everything she wears, but only these little ones. */
  outfit: YumiOutfit;
  /** The little ones beside her, first first. */
  beside: readonly string[];
  /** Worn, resting at home, in the order they would come. */
  resting: readonly string[];
};

/**
 * Who is beside her. `choice` is the reader's: those they brought, first
 * first, and those they sent home; `ripe` the one ready to evolve, if any
 * (more are allowed, first first); `stage` how far each has grown (as shown).
 */
export function besideHer(
  outfit: YumiOutfit,
  choice: Choice,
  ripe: readonly string[],
  stage: (id: string) => number,
  room = BESIDE_HER,
): Omit<Beside, "outfit"> {
  const little = littleOnes(outfit);
  const at = new Map(little.map((id, index) => [id, index]));
  const rank = (id: string) => {
    const r = ripe.indexOf(id), c = choice.brought.indexOf(id);
    return [r < 0 ? 1 : 0, r < 0 ? 0 : r, c < 0 ? 1 : 0, c < 0 ? 0 : c, choice.home.includes(id) ? 1 : 0, -stage(id), at.get(id) ?? 0];
  };
  const inOrder = [...little].sort((a, b) => {
    const x = rank(a), y = rank(b);
    for (let i = 0; i < x.length; i += 1) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
  });
  // One sent home stays there, room or not, unless it is waiting to evolve.
  const beside = inOrder.filter(id => ripe.includes(id) || !choice.home.includes(id)).slice(0, room);
  return { beside, resting: inOrder.filter(id => !beside.includes(id)) };
}

/** The homes' outfit: the resting ones taken out of their slots. */
export function withoutResting(outfit: YumiOutfit, resting: readonly string[]): YumiOutfit {
  if (!resting.length) return outfit;
  const next: YumiOutfit = { ...outfit };
  for (const slot of WORN_SLOTS) if (next[slot] && resting.includes(next[slot]!)) delete next[slot];
  return next;
}

// ------------------------------------------------------------ the choice

/** The reader's choice: those brought beside her, first first, and those sent home. */
export type Choice = { brought: readonly string[]; home: readonly string[] };

const NO_CHOICE: Choice = { brought: [], home: [] };
let choice: Choice = NO_CHOICE;
let hydrated = false;
const listeners = new Set<() => void>();

const ids = (value: unknown) => (Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && isLittleOne(id)))].slice(0, KEPT) : []);

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (kept && typeof kept === "object") choice = { brought: ids((kept as Choice).brought), home: ids((kept as Choice).home) };
  } catch {
    // Nothing kept: the default three.
  }
}

function keep(next: Choice) {
  choice = { brought: next.brought.slice(0, KEPT), home: next.home.slice(-KEPT) };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(choice));
  } catch {
    // Private browsing or a full disk: the choice lasts this visit.
  }
  for (const listener of listeners) listener();
}

const read = () => { hydrate(); return choice; };
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/**
 * Brings one beside her. `now` is who is beside her this moment: with no
 * room left, the one there longest goes home, never one waiting to evolve.
 * Returns those who went home to make room.
 */
export function bringBeside(id: string, now: readonly string[], ripe: readonly string[] = [], room = BESIDE_HER): readonly string[] {
  hydrate();
  let brought = [id, ...now.filter(other => other !== id)];
  const going: string[] = [];
  while (brought.length > room) {
    const one = [...brought].reverse().find(other => other !== id && !ripe.includes(other));
    if (!one) break;
    going.push(one);
    brought = brought.filter(other => other !== one);
  }
  keep({ brought, home: [...choice.home.filter(other => other !== id && !going.includes(other)), ...going] });
  return going;
}

/** Sends one home: the others beside her stay, and nobody comes in its place (`resting` stay home too). */
export function sendHome(id: string, now: readonly string[], resting: readonly string[] = []) {
  hydrate();
  const staying = [...resting, id];
  keep({ brought: now.filter(other => other !== id), home: [...choice.home.filter(other => !staying.includes(other)), ...staying] });
}

/** For a test. */
export function forgetBeside() {
  choice = NO_CHOICE;
  hydrated = true;
  for (const listener of listeners) listener();
}

/** The little ones she wears, in slot order. */
export const littleOnes = (outfit: YumiOutfit) => WORN_SLOTS.map(slot => outfit[slot]).filter((id): id is string => !!id && isLittleOne(id));

/**
 * Yumi with none of her little ones, in everything else she wears: the three
 * games' (Chi, 2026-12-31: 猜對後的 Yumi 現身不要帶寵物). The whole round, not
 * only once the word is won: in two of the three she is there from the start.
 */
export const byHerself = (outfit: YumiOutfit): YumiOutfit => withoutResting(outfit, littleOnes(outfit));

const list = (key: string): readonly string[] => (key ? key.split(",") : []);

/**
 * The homes' outfit and who is resting. Its identity changes only when what
 * she wears or who rests changes, so a frame loop that dresses her on a new
 * identity does not rebuild her because a word was kept.
 */
export function useBesideHer(): Beside & { ripe: readonly string[] } {
  const worn = useWornOutfit({ skins: false });
  return useBesideFor(worn, worn);
}

/**
 * The same, over an outfit in hand (the shop's, while trying pieces on):
 * a little one tried on that she does not wear yet comes beside her first,
 * so a try-on is always seen, and so does one picked in the catalogue
 * (`looking`). `worn` is what she wears.
 */
export function useBesideFor(outfit: YumiOutfit, worn: YumiOutfit, looking: string | null = null): Beside & { ripe: readonly string[] } {
  const family = useFamily();
  const picked = useSyncExternalStore(subscribe, read, () => NO_CHOICE);
  const { besideKey, restingKey, ripeKey } = useMemo(() => {
    const little = littleOnes(outfit);
    const own = new Set(littleOnes(worn));
    const trying = little.filter(id => !own.has(id) || id === looking);
    const choice: Choice = trying.length
      ? { brought: [...trying, ...picked.brought.filter(id => !trying.includes(id))], home: picked.home.filter(id => !trying.includes(id)) }
      : picked;
    const ripe = ripePets(family, little).map(one => one.id).filter(id => little.includes(id)).slice(0, 1);
    const { beside, resting } = besideHer(outfit, choice, ripe, formOf);
    return { besideKey: beside.join(), restingKey: resting.join(), ripeKey: ripe.join() };
  }, [outfit, worn, looking, family, picked]);
  const shown = useMemo(() => withoutResting(outfit, list(restingKey)), [outfit, restingKey]);
  const beside = useMemo(() => list(besideKey), [besideKey]);
  const resting = useMemo(() => list(restingKey), [restingKey]);
  const ripe = useMemo(() => list(ripeKey), [ripeKey]);
  // Their skins, before her scene's own code has come (skin/baked.ts): only those she will wear here.
  useEffect(() => { void skinsFor(shown, keptSizes()); }, [shown]);
  return useMemo(() => ({ outfit: shown, beside, resting, ripe }), [shown, beside, resting, ripe]);
}

// ------------------------------------------------------------ a new one put on

/* Chi, 2026-12-19: 新蛋打開按 Wear it 時，如果已佩戴三個寵物在身邊，應該要
   有選擇替換掉哪個寵物 (chosen: on the reveal card; the shop's Put on asks
   the same). A little one put on for the first time used to rank below the
   grown ones and rest at home at once: the reader pressed Wear it and saw
   nobody new on the home. Now its seat is settled as it is put on. */

/** Who is beside her on the homes now, as the homes work it out, outside React. */
export function besideNow(outfit: YumiOutfit): Omit<Beside, "outfit"> & { ripe: readonly string[] } {
  const little = littleOnes(outfit);
  const ripe = ripePets(undefined, little).map(one => one.id).filter(id => little.includes(id)).slice(0, 1);
  return { ...besideHer(outfit, read(), ripe, formOf), ripe };
}

export type Seat = {
  /** The new one. */
  id: string;
  /** Who stays beside her once it is on (the one it takes the place of gone), first first. */
  others: readonly string[];
  /** The one waiting to evolve, who cannot be sent home. */
  ripe: readonly string[];
  /** Every seat is taken: the reader chooses who goes home, or keeps the new one at home. */
  full: boolean;
};

/**
 * The seat for each little one `after` puts on that `before` did not have,
 * first first. A one that takes the slot of one beside her takes its seat;
 * the next is asked about only once the one before it is seated (`seat`).
 */
export function seatsFor(before: YumiOutfit, after: YumiOutfit): Seat[] {
  const had = new Set(littleOnes(before));
  const coming = littleOnes(after).filter(id => !had.has(id));
  if (!coming.length) return [];
  const now = besideNow(before);
  const still = new Set(littleOnes(after));
  const others = now.beside.filter(id => still.has(id));
  return coming.map(id => ({ id, others, ripe: now.ripe, full: others.length >= BESIDE_HER }));
}

/** Who is beside her once `seat` is seated so: nothing is kept by this. */
export function seated(seat: Seat, goingHome: string | null = null): readonly string[] {
  if (seat.full && !goingHome) return seat.others;
  return [seat.id, ...seat.others.filter(id => id !== goingHome)].slice(0, BESIDE_HER);
}

/**
 * Seats a new one: beside her, with `goingHome` (one of `others`) sent home
 * to make room when every seat is taken; or, `goingHome` null on a full
 * row, kept at home for now. Returns who is beside her after.
 */
export function seat(seat: Seat, goingHome: string | null = null): readonly string[] {
  hydrate();
  const now = seated(seat, goingHome);
  if (seat.full && !goingHome) {
    sendHome(seat.id, now);
    return now;
  }
  // Those brought before and taken off since are remembered behind them, for when they are worn again.
  const remembered = choice.brought.filter(id => !now.includes(id) && id !== goingHome);
  const home = goingHome ? [goingHome] : [];
  keep({ brought: [...now, ...remembered], home: [...choice.home.filter(id => id !== seat.id && id !== goingHome), ...home] });
  return now;
}

/** The next new one's seat, once the one before it has been seated beside `now`. */
export const after = (next: Seat, now: readonly string[]): Seat => ({ ...next, others: now, full: now.length >= BESIDE_HER });

/**
 * Seats each in turn where nobody has to be asked, and returns the rest from
 * the first that has: every seat taken, the reader chooses.
 */
export function seatInTurn(list: readonly Seat[]): Seat[] {
  let rest = [...list];
  while (rest.length && !rest[0].full) {
    const now = seat(rest[0]);
    rest = rest.slice(1).map(next => after(next, now));
  }
  return rest;
}
