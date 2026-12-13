import type { VocabularyItem } from "@/lib/types/app";
import { isDue } from "@/lib/review/analytics";
import { getVocabularyCardSides, type VocabularyCardSides } from "@/lib/vocabulary/cardSides";
import { foldLatinAccents } from "@/lib/lexicon/normalize";
import type { LanguageCode } from "@/lib/languages";

import type { GrowthStage } from "./growth";

/* 摸一下，牠說單字 (Chi, 2026-12-10): which word a companion says when it is
   touched. One that is due for review and has a meaning to remember; the ones
   waiting longest first, but not always the same one; never one it has just
   said. Remembering it here is a review like any other
   (components/family/CompanionWord.tsx).

   挑你自己較難的字 (Chi, 2026-12-11: 成長後說的單字越來越難，但一開始就要有些
   難度). What Chi was shown: 從你存的字裡，依忘記次數、答對率和字的長短排出難
   度。剛孵出來就跳過最簡單的那一批，每長大一級換更難的一批. So the reader's
   own words are ranked by how hard they have been for this reader
   (`hardness`), and a companion passes over the easiest quarter of them
   while small, the easiest half once it has grown, three quarters at its
   biggest (`PASSED_OVER`). A library too small to have an easiest quarter
   loses nothing. A word it is keeping for the reader (lib/shop/petWords.ts,
   忘記的字牠幫你收著) comes before all of them. */

export type CompanionWord = { item: VocabularyItem; sides: VocabularyCardSides };

/** Of so many waiting longest, one is picked. */
const AMONG = 7;

/** The easiest share of the reader's words a companion of this size passes over. */
export const PASSED_OVER: Readonly<Record<GrowthStage, number>> = { 0: 0.25, 1: 0.375, 2: 0.5, 3: 0.625, 4: 0.75 };

/* Kanji, kana and hanzi carry about two letters' worth each; Hangul a little less. */
const WIDE = /[぀-ヿ㐀-鿿豈-﫿]/;
const HANGUL = /[가-힯]/;
const lettersIn = (text: string) => [...text.trim()].reduce((n, ch) => n + (WIDE.test(ch) ? 2 : HANGUL.test(ch) ? 1.5 : /\s/.test(ch) ? 0 : 1), 0);

/**
 * How hard one of the reader's own words has been for them: the times it
 * was forgotten, how often it was not got right, and how long it is. A word
 * never asked counts as half got right. Higher is harder.
 */
export function hardness(item: VocabularyItem, text: string): number {
  const asked = item.review_count ?? 0;
  const missed = asked > 0 ? 1 - Math.min(asked, item.correct_count ?? 0) / asked : 0.5;
  const marked = item.difficulty === "hard" ? 1 : item.difficulty === "easy" ? -0.5 : 0;
  return (item.review_lapses ?? 0) * 1.2 + missed * 2 + Math.min(lettersIn(text), 18) / 6 + marked;
}

export function wordToSay(
  items: readonly VocabularyItem[],
  learning: LanguageCode,
  support: LanguageCode | undefined,
  said: ReadonlySet<string>,
  now = Date.now(),
  random = Math.random,
  { stage = 0, held = [], easier = false }: {
    /** How big it is: what it passes over. */
    stage?: GrowthStage;
    /** The words it is keeping for the reader, to ask first. */
    held?: readonly string[];
    /** Only the words it would pass over: when nothing harder is waiting and it has nothing new to bring. */
    easier?: boolean;
  } = {},
): CompanionWord | null {
  const known = items
    .map(item => ({ item, sides: getVocabularyCardSides(item, learning, support), at: Date.parse(item.next_review_at ?? "") || 0 }))
    .filter(({ sides }) => sides.primary.text && sides.secondary.text && sides.primary.text !== sides.secondary.text)
    .map(one => ({ ...one, hard: hardness(one.item, one.sides.primary.text) }));

  // A word it kept for the reader, whether or not it is due.
  for (const id of held) {
    const kept = !said.has(id) && known.find(one => one.item.id === id);
    if (kept) return { item: kept.item, sides: kept.sides };
  }

  const ranked = [...known].sort((a, b) => a.hard - b.hard);
  const passedOver = new Set(ranked.slice(0, Math.floor(ranked.length * PASSED_OVER[stage])).map(one => one.item.id));
  const waiting = known
    .filter(({ item }) => !said.has(item.id) && isDue(item, now) && passedOver.has(item.id) === easier)
    // A word in the language being learned before one kept under another.
    .sort((a, b) => Number(b.sides.matchesLearningLanguage) - Number(a.sides.matchesLearningLanguage) || (easier ? b.hard - a.hard : a.at - b.at));
  if (!waiting.length) return null;
  const learningFirst = waiting.filter(one => one.sides.matchesLearningLanguage);
  const pool = (learningFirst.length ? learningFirst : waiting).slice(0, AMONG);
  const { item, sides } = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  return { item, sides };
}

const folded = (text: string) => foldLatinAccents(text.trim().toLowerCase());

/** Whether the library already has this word in this language. */
export function inLibrary(items: readonly VocabularyItem[], term: string, language: LanguageCode): boolean {
  return !!findInLibrary(items, term, language);
}

/** The reader's own card for a word, ignoring case and accents: the diary asks one again by it. */
export function findInLibrary(items: readonly VocabularyItem[], term: string, language: LanguageCode): VocabularyItem | null {
  const want = folded(term);
  return items.find(item => {
    const own = item.texts?.[language] ?? (item.word_language === language ? item.word : item.translation_language === language ? item.translation : "");
    return !!own && folded(own) === want;
  }) ?? null;
}

/** A review screen's words: spoken and remembered, and nothing is saved. */
let preview: readonly VocabularyItem[] | null = null;
export const wordsForPreview = (items: readonly VocabularyItem[] | null) => { preview = items; };
export const previewWords = () => preview;
