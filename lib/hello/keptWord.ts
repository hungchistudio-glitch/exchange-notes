import { isLanguageCode, type LanguageCode } from "@/lib/languages";
import { normalizePartOfSpeech } from "@/lib/vocabulary/partOfSpeech";

import { isValidPair } from "./pairs";
import type { HelloPair, HelloSense, HelloSide, HelloSnapshot } from "./types";
import { isHelloId } from "./url";

/* =========================================================
   The word a friend's Yumi brought, kept (Chi, 2026-12-31: 收下這個字)

   A visitor who takes it before they have an account finds it in their
   library once they do: it waits on this device, for a week, as the word
   kept on the landing page does (lib/landing/trialCarry.ts), and
   components/foundation/TrialWordCarry.tsx brings both in.

   What waits is what the page itself shows anyone with the link: the word in
   the languages it was put into, and whose Yumi brought it. In every
   language, because a new reader has not said yet which two are theirs.
   ========================================================= */

const KEY = "exchange-notes:hello:kept-word";
const LIFE_MS = 7 * 24 * 60 * 60 * 1000;

export type GiftWord = { id: string; from: string; pair: HelloPair; sense: HelloSense };

export function giftFrom(hello: HelloSnapshot, name: string): GiftWord {
  return { id: hello.id, from: name.slice(0, 60), pair: hello.pair, sense: hello.sense };
}

export function rememberGift(gift: GiftWord, now = Date.now()): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...gift, at: now }));
  } catch {
    /* Storage refused: signing in still works, the word stays on its page. */
  }
}

export function forgetGift(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* Nothing to forget. */
  }
}

function sideOf(value: unknown): HelloSide | null {
  const side = value as { text?: unknown; partOfSpeech?: unknown } | null;
  if (typeof side?.text !== "string" || !side.text.trim()) return null;
  return { text: side.text.slice(0, 200), ...(typeof side.partOfSpeech === "string" ? { partOfSpeech: side.partOfSpeech } : {}) };
}

/** The word waiting, if there is one that is ours, whole and not yet a week old. */
export function waitingGift(now = Date.now()): GiftWord | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === null) return null;
    const kept = JSON.parse(raw) as { id?: unknown; from?: unknown; pair?: unknown; sense?: unknown; at?: unknown } | null;
    const age = now - Number(kept?.at);
    if (isHelloId(kept?.id) && typeof kept?.from === "string" && Array.isArray(kept.pair) && isValidPair(kept.pair) && age >= 0 && age < LIFE_MS) {
      const sense: HelloSense = {};
      for (const [code, value] of Object.entries((kept.sense ?? {}) as Record<string, unknown>)) {
        const side = sideOf(value);
        if (side && isLanguageCode(code)) sense[code] = side;
      }
      if (Object.keys(sense).length) return { id: kept.id, from: kept.from, pair: kept.pair, sense };
    }
  } catch {
    /* Not something this page wrote. */
  }
  forgetGift();
  return null;
}

/**
 * The two sides it is saved as: the reader's own two languages, where the word
 * has them. Where it has not, one of the two its sender chose stands in, never
 * the same language twice and never a word filed under a language it is not in.
 */
export function giftSides(gift: Pick<GiftWord, "pair" | "sense">, learning: LanguageCode, support: LanguageCode) {
  const has = (code: LanguageCode) => Boolean(gift.sense[code]?.text.trim());
  const term = has(learning) ? learning : gift.pair.find((code) => code !== support && has(code));
  if (!term) return null;
  const translation = term !== support && has(support) ? support : gift.pair.find((code) => code !== term && has(code)) ?? support;
  return {
    termLanguage: term,
    translationLanguage: translation,
    term: gift.sense[term]!.text.trim(),
    translation: translation === term ? "" : (gift.sense[translation]?.text.trim() ?? ""),
    partOfSpeech: gift.sense[term]?.partOfSpeech ? normalizePartOfSpeech(gift.sense[term]!.partOfSpeech!) : null,
  };
}

/** Into the reader's library, by the door every saved word goes through. "already" for one they have. */
export async function saveGift({ gift, userId, learning, support }: {
  gift: GiftWord;
  userId: string;
  learning: LanguageCode;
  support: LanguageCode;
}): Promise<{ outcome: "saved" | "already"; word: string }> {
  const sides = giftSides(gift, learning, support);
  if (!sides) throw new Error("The word has no side to save.");
  const { createVocabularyEntry, DuplicateVocabularyError } = await import("@/lib/vocabulary/createEntry");
  try {
    await createVocabularyEntry({
      userId,
      term: sides.term,
      translation: sides.translation,
      partOfSpeech: sides.partOfSpeech,
      confidence: "high",
      category: "other",
      status: "new",
      language: {
        pair: [learning, support],
        stated: { term: sides.termLanguage, translation: sides.translationLanguage, source: "explicit-selection" },
      },
    });
  } catch (error) {
    if (!(error instanceof DuplicateVocabularyError)) throw error;
    return { outcome: "already", word: sides.term };
  }
  return { outcome: "saved", word: sides.term };
}
