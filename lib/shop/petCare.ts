import { useCallback, useSyncExternalStore } from "react";

import type { InterfaceLanguage } from "@/lib/appPreferences";

import type { ShopItem } from "./catalog";
import { EGG_ID, isLittleOne, littleName } from "./companionCollection";

/* =========================================================
   Looking after Yumi's little ones (Chi, 2026-12-31: 摸摸牠 · 今天的小狀況 ·
   幫牠取名字 · 出門帶明信片 · 默契)

   What the reader has done for each: its name, how close the two are
   (`bond`), what it was helped with and when, when it was last stroked, the
   places it likes best that have been found, and the postcards it brought.
   The account keeps it and counts it (`*_yumi_pet_care.sql`): once a day for
   a help and a stroke, once ever for each place and each card. The same rule
   is here (`follow`), so a care shows at once, with or without a signal, and
   what has not reached the account yet is done again on top of what it says.

   The bond only grows, pays no energy, and teaches moves (`MOVES`), so there
   is something to come back for after the last form. Nobody is ever hungry,
   sad or worse off for a day missed.

   No database client here and no three.js: it is on the homes' first render.
   ========================================================= */

const KEY = "exchange-notes:pet-care";
export const MOST_LETTERS = 16;

export type PetCare = {
  name: string | null;
  bond: number;
  /** The reader's own days, YYYY-MM-DD. */
  helped: string | null;
  helpedWith: string | null;
  stroked: string | null;
  spots: readonly string[];
};
export type KeptCard = { card: string; item: string; on: string; read: boolean };
export type CareState = { day: string | null; pets: Readonly<Record<string, PetCare>>; cards: readonly KeptCard[] };

export type CareKind = "help" | "stroke" | "spot" | "card";
type Deed = { item: string; kind: CareKind | "name"; detail: string; day: string };
type Kept = {
  /** The account as it last answered. */
  account: CareState;
  /** Done here and not yet told to it. */
  unsent: readonly Deed[];
  /** The account has answered, now or on an earlier visit: there is somewhere to keep it. */
  known: boolean;
};
export type Care = CareState & { known: boolean };

const NOTHING: PetCare = { name: null, bond: 0, helped: null, helpedWith: null, stroked: null, spots: [] };
export const NO_CARE: CareState = { day: null, pets: {}, cards: [] };

// ------------------------------------------------------------ the bond

/** What each step of the bond teaches, in order. */
export const MOVES = ["hand", "spin", "flip", "doze", "sing", "watch", "stars"] as const;
export type Move = (typeof MOVES)[number];
/** The cares each takes: three in a day at most, so the last is a season's work. */
export const BOND_AT = [3, 9, 21, 45, 81, 135, 200] as const;

/** How many moves it knows, 0..7. */
export const bondLevel = (bond: number) => BOND_AT.filter(at => bond >= at).length;
export const movesOf = (bond: number): readonly Move[] => MOVES.slice(0, bondLevel(bond));
/** The next move, how many cares until it, and how far along it is, 0..1; null once it knows them all. */
export function nextMove(bond: number): { move: Move; left: number; reach: number } | null {
  const level = bondLevel(bond);
  if (level >= MOVES.length) return null;
  const from = level ? BOND_AT[level - 1] : 0;
  return { move: MOVES[level], left: BOND_AT[level] - bond, reach: (bond - from) / (BOND_AT[level] - from) };
}

// ------------------------------------------------- the places it likes best

/** Where a finger can be on its face and chest, as it is seen close up. */
export const SPOTS = ["crown", "ear", "nose", "cheek", "chin", "chest"] as const;
export type Spot = (typeof SPOTS)[number];

/**
 * Which place a finger is on, from where its head is on the screen: `u` across
 * and `v` down from the head's middle, in its radius (scene.ts, mouthOf).
 */
export function spotAt(u: number, v: number): Spot {
  if (v > 1.02) return "chest";
  if (v > 0.44) return "chin";
  if (v < -0.4) return Math.abs(u) < 0.52 ? "crown" : "ear";
  return Math.abs(u) < 0.42 ? "nose" : "cheek";
}

/** The three it likes best: its own, always the same, one of each kind of place so that none is all in one corner. */
export function likedSpots(id: string): readonly Spot[] {
  let seed = 17;
  for (const letter of id) seed = (seed * 33 + letter.charCodeAt(0)) % 7919;
  const top: Spot[] = ["crown", "ear"], middle: Spot[] = ["nose", "cheek"], low: Spot[] = ["chin", "chest"];
  return [top[seed % 2], middle[(seed >> 2) % 2], low[(seed >> 4) % 2]];
}

// ------------------------------------------------------------- the rules

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isPet = (id: string) => isLittleOne(id) || id === EGG_ID;

/** What was typed, as it will be kept: one space between words and none at the ends, 16 letters at most. */
export function tidyName(typed: string): string {
  const clean = typed.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return [...clean].slice(0, MOST_LETTERS).join("").trim();
}

/** The database's answer (or this device's copy of it), whatever is in it. */
export function readCare(value: unknown): CareState | null {
  if (!isRecord(value)) return null;
  const pets: Record<string, PetCare> = {};
  for (const [id, one] of Object.entries(isRecord(value.pets) ? value.pets : {})) {
    if (!isPet(id) || !isRecord(one)) continue;
    const name = typeof one.name === "string" ? tidyName(one.name) : "";
    const helpedWith = one.helpedWith ?? one.with;
    pets[id] = {
      name: name || null,
      bond: Math.max(0, Math.floor(Number(one.bond)) || 0),
      helped: isDay(one.helped) ? one.helped : null,
      helpedWith: typeof helpedWith === "string" ? helpedWith : null,
      stroked: isDay(one.stroked) ? one.stroked : null,
      spots: Array.isArray(one.spots) ? one.spots.filter((spot): spot is string => typeof spot === "string").slice(0, 3) : [],
    };
  }
  const cards = (Array.isArray(value.cards) ? value.cards : []).flatMap((one): KeptCard[] => (
    isRecord(one) && typeof one.card === "string" && typeof one.item === "string" && isDay(one.on)
      ? [{ card: one.card, item: one.item, on: one.on, read: one.read === true }] : []
  ));
  return { day: isDay(value.day) ? value.day : null, pets, cards };
}

/** One thing done, by the same rule as the database's. `closer`: it was a step of the bond. */
export function follow(state: CareState, deed: Deed): { state: CareState; closer: boolean } {
  const was = state.pets[deed.item] ?? NOTHING;
  const put = (change: Partial<PetCare>, closer: boolean, cards = state.cards) => ({
    state: { ...state, cards, pets: { ...state.pets, [deed.item]: { ...was, ...change, bond: was.bond + (closer ? 1 : 0) } } },
    closer,
  });
  switch (deed.kind) {
    case "name": return put({ name: tidyName(deed.detail) || null }, false);
    case "help": return was.helped && was.helped >= deed.day ? { state, closer: false } : put({ helped: deed.day, helpedWith: deed.detail }, true);
    case "stroke": return was.stroked && was.stroked >= deed.day ? { state, closer: false } : put({ stroked: deed.day }, true);
    case "spot": return was.spots.length >= 3 || was.spots.includes(deed.detail) ? { state, closer: false } : put({ spots: [...was.spots, deed.detail] }, true);
    case "card": {
      const card = state.cards.find(one => one.card === deed.detail && one.item === deed.item && !one.read);
      return card ? put({}, true, state.cards.map(one => (one === card ? { ...one, read: true } : one))) : { state, closer: false };
    }
  }
}

// -------------------------------------------------------------- the store

const EMPTY: Kept = { account: NO_CARE, unsent: [], known: false };
let kept: Kept = EMPTY;
let care: Care = { ...NO_CARE, known: false };
const UNKNOWN: Care = care;
let hydrated = false;
let keeping = true;
const listeners = new Set<() => void>();

const DEEDS: readonly string[] = ["help", "stroke", "spot", "card", "name"];
function readDeed(value: unknown): Deed[] {
  return isRecord(value) && typeof value.item === "string" && isPet(value.item) && DEEDS.includes(value.kind as string) && typeof value.detail === "string" && isDay(value.day)
    ? [value as Deed] : [];
}

const derive = (from: Kept): Care => ({ ...from.unsent.reduce((state, deed) => follow(state, deed).state, from.account), known: from.known });

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    const account = isRecord(stored) ? readCare(stored.account) : null;
    if (!account || !isRecord(stored)) return;
    kept = { account, unsent: (Array.isArray(stored.unsent) ? stored.unsent : []).flatMap(readDeed), known: true };
    care = derive(kept);
  } catch {
    // Nothing kept, or something else's: the account will say.
  }
}

function become(next: Partial<Kept>) {
  kept = { ...kept, ...next };
  care = derive(kept);
  if (keeping) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ account: kept.account, unsent: kept.unsent }));
    } catch {
      // Private browsing or a full disk: the account still knows.
    }
  }
  for (const listener of listeners) listener();
}

/** The reader's own calendar day, as this device has it. */
export function today(at = Date.now()): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** What the database says, with every wardrobe it answers; undefined from one that does not know of it yet. */
export function tellCare(state: CareState | undefined) {
  hydrate();
  if (!state) return;
  become({ account: state, known: true });
  if (kept.unsent.length) send();
}

/** A review screen's: in memory only. */
export function careForPreview(next: Partial<CareState>) {
  hydrated = true;
  keeping = false;
  become({ account: { ...NO_CARE, ...next }, unsent: [], known: true });
}

/** Two weeks with no signal, with three of them looked after every day: as long as the account believes a day (private.yumi_deed_day). */
const MOST_UNSENT = 120;
let sending = 0;
let busy = false;
/** Tells the account what was done here, in order; what does not reach it is tried with its next answer. */
function send(soon = 300) {
  if (!keeping || typeof window === "undefined") return;
  window.clearTimeout(sending);
  sending = window.setTimeout(() => {
    if (busy || !kept.unsent.length || !navigator.onLine) return;
    busy = true;
    void (async () => {
      const [{ createSupabaseWallet, ShopClosedError }, { createClient }] = await Promise.all([import("./wallet"), import("@/lib/supabase/client")]);
      const wallet = createSupabaseWallet(createClient());
      while (kept.unsent.length) {
        const deed = kept.unsent[0];
        /* Told for the day it was done, however late: the bond was seen to grow
           by it, and never goes back (2027-01-01: a day's care with no signal
           was let go the next morning). */
        try {
          const account = deed.kind === "name" ? await wallet.name(deed.item, deed.detail) : (await wallet.care(deed.item, deed.kind, deed.detail || null, deed.day)).care;
          become({ account, unsent: kept.unsent.filter(one => one !== deed) });
        } catch (error) {
          // No signal, or a database that does not know of it yet: kept for later. Anything else it refuses for good.
          if (error instanceof ShopClosedError || !navigator.onLine || error instanceof TypeError) return;
          become({ unsent: kept.unsent.filter(one => one !== deed) });
        }
      }
    })().catch(() => undefined).finally(() => { busy = false; });
  }, soon);
}

function act(deed: Deed): boolean {
  hydrate();
  const { closer, state } = follow(care, deed);
  if (deed.kind !== "name" && !closer) return false;
  if (!keeping) {
    become({ account: { day: state.day, pets: state.pets, cards: state.cards } });
    return closer;
  }
  // Only the last of several names given in a row is told.
  const unsent = deed.kind === "name" ? kept.unsent.filter(one => one.kind !== "name" || one.item !== deed.item) : kept.unsent;
  become({ unsent: [...unsent, deed].slice(-MOST_UNSENT) });
  send();
  return closer;
}

/** Something done for it. True when it brought the two closer. */
export const careFor = (item: string, kind: CareKind, detail = "", now = Date.now()): boolean => act({ item, kind, detail, day: today(now) });
/** Its name; an empty one takes it back. */
export const namePet = (item: string, name: string): void => { act({ item, kind: "name", detail: tidyName(name), day: today() }); };

/** A postcard's arrival (lib/shop/postcardPost.ts asks for it): what the account says now. */
export const cardArrived = (account: CareState) => become({ account });
export const carePreview = () => !keeping;

// ------------------------------------------------------------ for React

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const read = () => { hydrate(); return care; };
export const getCare = read;
/* The server knows nobody, and the first client render agrees with it. */
export const useCare = (): Care => useSyncExternalStore(subscribe, read, () => UNKNOWN);
export const careOf = (state: Care, id: string): PetCare => state.pets[id] ?? NOTHING;

/** The name the reader gave it, where the app would otherwise say which form it is in. */
export function useOwnName(): (id: string) => string | null {
  const { pets } = useCare();
  return useCallback(id => pets[id]?.name ?? null, [pets]);
}

/** What it is called in the middle of a sentence: the name the reader gave it, or what it is ("the fox"). */
export function useCalled(): (item: ShopItem, language: InterfaceLanguage) => string {
  const { pets } = useCare();
  return useCallback((item, language) => pets[item.id]?.name ?? littleName(item, language), [pets]);
}
