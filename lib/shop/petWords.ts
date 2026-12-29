import { useSyncExternalStore } from "react";

import type { LanguageCode } from "@/lib/languages";

import { familyIsPreview } from "./family";
import type { GrowthStage } from "./growth";
import { LEVELS_FOR_STAGE, type BroughtWord, type WordLevel } from "./petWordLevels";

/* =========================================================
   What each little one keeps of the words (Chi, 2026-12-11)

   忘記的字牠幫你收著 · 牠今天想學 · 牠的單字日記. Per companion or
   hatchling, on this device:

   - `held`: the words the reader did not remember when it asked. It keeps
     them and asks them first the next time it is visited (not in the same
     sitting: a word just missed is not asked again a minute later), until
     one comes back.
   - `wish`: the one word it wants to learn today, the same all day.
   - `diary`: what happened to each word it said or brought, newest first.

   On the device, like the family's copy (family.ts), and forgotten on
   sign-out (lib/offline/forgetDevice.ts). No database: a diary on a second
   phone starts empty, and that costs the reader nothing they had to do.
   A review screen keeps it in memory only.
   ========================================================= */

const KEY = "exchange-notes:pet-words";
/** A word missed is asked again once this long has gone by. */
export const HOLD_MS = 10 * 60_000;
const MOST_HELD = 30;
const MOST_LINES = 120;

export type DiaryKind = "remembered" | "forgot" | "kept" | "wish";
export type DiaryLine = {
  at: number;
  kind: DiaryKind;
  text: string;
  meaning: string;
  lang: LanguageCode;
  meaningLang: LanguageCode;
  level?: WordLevel;
};
export type Held = { id: string; at: number };
export type Wish = { day: string; word: BroughtWord; kept: boolean };
export type PetMemory = { held: readonly Held[]; diary: readonly DiaryLine[]; wish: Wish | null };

const EMPTY: PetMemory = { held: [], diary: [], wish: null };
let memory: Readonly<Record<string, PetMemory>> = {};
let hydrated = false;
const listeners = new Set<() => void>();

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const KINDS: readonly string[] = ["remembered", "forgot", "kept", "wish"];

function readLine(value: unknown): DiaryLine | null {
  if (!isRecord(value) || !Number.isFinite(value.at) || !KINDS.includes(value.kind as string)) return null;
  if (typeof value.text !== "string" || typeof value.meaning !== "string" || typeof value.lang !== "string" || typeof value.meaningLang !== "string") return null;
  return value as DiaryLine;
}

function readWish(value: unknown): Wish | null {
  if (!isRecord(value) || typeof value.day !== "string" || !isRecord(value.word)) return null;
  const word = value.word;
  if (typeof word.term !== "string" || typeof word.translation !== "string" || typeof word.termLanguage !== "string") return null;
  return { day: value.day, word: word as BroughtWord, kept: value.kept === true };
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (!isRecord(kept)) return;
    const next: Record<string, PetMemory> = {};
    for (const [id, one] of Object.entries(kept)) {
      if (!isRecord(one)) continue;
      next[id] = {
        held: (Array.isArray(one.held) ? one.held : []).filter((h): h is Held => isRecord(h) && typeof h.id === "string" && Number.isFinite(h.at)),
        diary: (Array.isArray(one.diary) ? one.diary : []).map(readLine).filter((line): line is DiaryLine => !!line),
        wish: readWish(one.wish),
      };
    }
    memory = next;
  } catch {
    // Nothing kept, or something else's: it starts again.
  }
}

function change(pet: string, update: (one: PetMemory) => PetMemory) {
  hydrate();
  memory = { ...memory, [pet]: update(memory[pet] ?? EMPTY) };
  if (!familyIsPreview() && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(memory));
    } catch {
      // Private browsing or a full disk: it remembers until the page closes.
    }
  }
  for (const listener of listeners) listener();
}

/** The reader's own calendar day. */
export function dayOf(at = Date.now()): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ------------------------------------------------------------ held words

/** Not remembered: it keeps the word for next time. */
export function holdWord(pet: string, id: string, now = Date.now()) {
  change(pet, one => ({ ...one, held: [...one.held.filter(h => h.id !== id), { id, at: now }].slice(-MOST_HELD) }));
}

/** Remembered at last, or gone from the library: it lets go. */
export function letGo(pet: string, id: string) {
  if (!(memory[pet]?.held ?? []).some(h => h.id === id)) return;
  change(pet, one => ({ ...one, held: one.held.filter(h => h.id !== id) }));
}

/** The words it has kept long enough to ask again, the longest kept first. */
export function heldToAsk(pet: string, now = Date.now()): string[] {
  hydrate();
  return (memory[pet]?.held ?? []).filter(h => now - h.at >= HOLD_MS).map(h => h.id);
}

// ------------------------------------------------------------ the diary

export function writeDiary(pet: string, line: Omit<DiaryLine, "at">, now = Date.now()) {
  change(pet, one => ({ ...one, diary: [{ ...line, at: now }, ...one.diary].slice(0, MOST_LINES) }));
}

// ------------------------------------------------------------ today's wish

export function wishFor(pet: string, now = Date.now()): Wish | null {
  hydrate();
  const wish = memory[pet]?.wish ?? null;
  return wish && wish.day === dayOf(now) ? wish : null;
}

export function makeWish(pet: string, word: BroughtWord, now = Date.now()) {
  change(pet, one => ({ ...one, wish: { day: dayOf(now), word, kept: false } }));
}

export function wishCameTrue(pet: string) {
  change(pet, one => (one.wish ? { ...one, wish: { ...one.wish, kept: true } } : one));
}

// ------------------------------------------------------------ for React

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function usePetMemory(pet: string): PetMemory {
  return useSyncExternalStore(subscribe, () => { hydrate(); return memory[pet] ?? EMPTY; }, () => EMPTY);
}

/** A review screen's start: in memory only. */
export function petWordsForPreview(next: Record<string, Partial<PetMemory>>) {
  hydrated = true;
  memory = Object.fromEntries(Object.entries(next).map(([id, one]) => [id, { ...EMPTY, ...one }]));
  for (const listener of listeners) listener();
}

// ------------------------------------------------------------ the words it brings

let previewBrought: readonly BroughtWord[] | null = null;
let previewKept: (() => void) | undefined;
/** A review screen's dictionary: no server is asked. `kept`: what its egg does when one of them is. */
export const broughtForPreview = (words: readonly BroughtWord[] | null, kept?: () => void) => { previewBrought = words; previewKept = kept; };
/** A word was kept on a review screen, where nothing is saved. */
export const keptInPreview = () => previewKept?.();

/** A handful of words of its size from the built-in dictionary; none without a signal. */
export async function fetchBrought({ learning, support, stage, count = 12, seed }: {
  learning: LanguageCode;
  support: LanguageCode;
  stage: GrowthStage;
  count?: number;
  seed?: string;
}): Promise<BroughtWord[]> {
  if (previewBrought) {
    const fitting = previewBrought.filter(word => word.termLanguage === learning && LEVELS_FOR_STAGE[stage].includes(word.level));
    return (seed ? fitting : [...fitting].sort(() => Math.random() - 0.5)).slice(0, count);
  }
  const params = new URLSearchParams({ learning, support, stage: String(stage), count: String(count) });
  if (seed) params.set("seed", seed);
  try {
    const response = await fetch(`/api/companion-words?${params}`, { cache: "no-store" });
    if (!response.ok) return [];
    const body: unknown = await response.json();
    return isRecord(body) && Array.isArray(body.words) ? (body.words as BroughtWord[]) : [];
  } catch {
    return [];
  }
}
