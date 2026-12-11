import type { VocabularyItem } from "@/lib/types/app";
import { isDue } from "@/lib/review/analytics";
import { getVocabularyCardSides, type VocabularyCardSides } from "@/lib/vocabulary/cardSides";
import type { LanguageCode } from "@/lib/languages";

/* 摸一下，牠說單字 (Chi, 2026-12-10): which word a companion says when it is
   touched. One that is due for review and has a meaning to remember; the ones
   waiting longest first, but not always the same one; never one it has just
   said. Remembering it here is a review like any other
   (components/family/CompanionWord.tsx). */

export type CompanionWord = { item: VocabularyItem; sides: VocabularyCardSides };

/** Of so many waiting longest, one is picked. */
const AMONG = 7;

export function wordToSay(
  items: readonly VocabularyItem[],
  learning: LanguageCode,
  support: LanguageCode | undefined,
  said: ReadonlySet<string>,
  now = Date.now(),
  random = Math.random,
): CompanionWord | null {
  const waiting = items
    .filter(item => !said.has(item.id) && isDue(item, now))
    .map(item => ({ item, sides: getVocabularyCardSides(item, learning, support), at: Date.parse(item.next_review_at ?? "") || 0 }))
    .filter(({ sides }) => sides.primary.text && sides.secondary.text && sides.primary.text !== sides.secondary.text)
    // A word in the language being learned before one kept under another.
    .sort((a, b) => Number(b.sides.matchesLearningLanguage) - Number(a.sides.matchesLearningLanguage) || a.at - b.at);
  if (!waiting.length) return null;
  const learningFirst = waiting.filter(one => one.sides.matchesLearningLanguage);
  const pool = (learningFirst.length ? learningFirst : waiting).slice(0, AMONG);
  const { item, sides } = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  return { item, sides };
}

/** A review screen's words: spoken and remembered, and nothing is saved. */
let preview: readonly VocabularyItem[] | null = null;
export const wordsForPreview = (items: readonly VocabularyItem[] | null) => { preview = items; };
export const previewWords = () => preview;
