import type { LanguageCode } from "@/lib/languages";
import type { EggVoice } from "@/lib/shop/companionCollection";

/* =========================================================
   What the world is doing, for the pieces that notice

   Chi (2026-12-10) chose for the shop's pieces: 跟著真實世界 (the hour, the
   moon, the weather where the reader is) and 跟著你學習 (the words kept
   today give them more life). One small store, like `voiceSignal`: whoever
   knows writes it, and every Yumi's pieces read it each frame
   (livingPieces.ts). Nothing here draws, and nothing has to be told for a
   piece to live: the defaults are a calm afternoon.

   The learning only ever adds. A day with no words kept is an ordinary
   day, never a sad one.
   ========================================================= */

export type SoulWorld = {
  /** 0 dry .. 1 raining hard. */
  rain: number;
  /** 0 .. 1 snowing. */
  snow: number;
  /** The moon tonight: 0 new, 0.5 full, 1 new again. */
  moon: number;
  /** The reader's own clock, 0..24. */
  hour: number;
  /** 0 an ordinary day .. 1 a full day's words kept. */
  study: number;
  /** A word kept lately, in the language being learned (the word locket). */
  word: string | null;
  /** Words kept today in each language the app teaches (the parrot's tail, parrot.ts). */
  tongues: Readonly<Partial<Record<LanguageCode, number>>>;
  /** How far the reader's egg has come, 0 .. 1 ready to hatch (hatchlings.ts). */
  egg: number;
  /** What its shell has let out of who is inside: their colour, then their voice. */
  eggTone: string | null;
  eggVoice: EggVoice | null;
  /** How big each companion has grown: 0 as it came, 1, 2 (lib/shop/growth.ts). */
  grown: Readonly<Record<string, number>>;
};

const SYNODIC_DAYS = 29.530588853;
/** A new moon: 2000-01-06 18:14 UTC. */
const NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);

/** The moon's phase at a time: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(at: number): number {
  const turns = (at - NEW_MOON_MS) / (SYNODIC_DAYS * 86_400_000);
  return turns - Math.floor(turns);
}

/** How much of its face is lit, 0..1. */
export function moonLit(phase: number): number {
  return (1 - Math.cos(phase * Math.PI * 2)) / 2;
}

const world: SoulWorld = { rain: 0, snow: 0, moon: 0.2, hour: 14, study: 0, word: null, tongues: {}, egg: 0, eggTone: null, eggVoice: null, grown: {} };
let clockReadAt = -Infinity;
let pretending = false;

/** The world now. The clock and the moon are read at most once a minute. */
export function soulWorld(): Readonly<SoulWorld> {
  const now = Date.now();
  if (!pretending && Math.abs(now - clockReadAt) > 60_000) {
    clockReadAt = now;
    const local = new Date(now);
    world.hour = local.getHours() + local.getMinutes() / 60;
    world.moon = moonPhase(now);
  }
  return world;
}

/** A full day's words, for `study` (the daily plan is about this many). */
const FULL_DAY = 9;

export function tellSouls(next: { rain?: number; snow?: number; wordsToday?: number; word?: string | null; tongues?: Readonly<Partial<Record<LanguageCode, number>>>; egg?: number; eggTone?: string | null; eggVoice?: EggVoice | null; grown?: Readonly<Record<string, number>> }) {
  if (next.rain !== undefined) world.rain = Math.max(0, Math.min(1, next.rain));
  if (next.snow !== undefined) world.snow = Math.max(0, Math.min(1, next.snow));
  if (next.wordsToday !== undefined) world.study = Math.max(0, Math.min(1, next.wordsToday / FULL_DAY));
  if (next.word !== undefined) world.word = next.word;
  if (next.tongues !== undefined) world.tongues = next.tongues;
  if (next.grown !== undefined) world.grown = next.grown;
  if (next.eggTone !== undefined) world.eggTone = next.eggTone;
  if (next.eggVoice !== undefined) world.eggVoice = next.eggVoice;
  if (next.egg !== undefined) world.egg = Math.max(0, Math.min(1, next.egg));
}

/** For tests and the review screen: the clock and the moon set by hand, until `null`. */
export function pretendSkies(next: { moon?: number; hour?: number } | null) {
  pretending = !!next;
  if (!next) { clockReadAt = -Infinity; return; }
  if (next.moon !== undefined) world.moon = next.moon;
  if (next.hour !== undefined) world.hour = next.hour;
}
