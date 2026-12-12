import "server-only";

import type { LanguageCode } from "@/lib/languages";
import { foldLatinAccents } from "@/lib/lexicon/normalize";
import { coreWords, hasCoreForm } from "@/lib/vocabulary/coreLexicon";
import { coreLevelAt } from "@/lib/vocabulary/coreLexiconLevels";

import type { GrowthStage } from "./growth";
import { LEVELS_FOR_STAGE, type BroughtWord, type WordLevel } from "./petWordLevels";

/* =========================================================
   The words a companion brings (Chi, 2026-12-11: 寵物帶新字來)

   From the built-in seven-language dictionary, at the levels its size
   allows (petWordLevels.ts), in the language being learned with its meaning
   in the reader's own. Read by /api/companion-words; the page drops the ones
   already in the library, so this never needs to know it.

   A seed gives the same words every time (its daily wish, the same on every
   device); none gives a fresh handful.
   ========================================================= */

const pools = new Map<string, readonly number[]>();

const same = (a: string, b: string) => foldLatinAccents(a.toLowerCase()) === foldLatinAccents(b.toLowerCase());

/** Where in the dictionary the words of these levels are, for this pair. */
function pool(learning: LanguageCode, support: LanguageCode, levels: readonly WordLevel[]): readonly number[] {
  const key = `${learning}>${support}:${levels.join(",")}`;
  const kept = pools.get(key);
  if (kept) return kept;
  const found: number[] = [];
  coreWords().forEach((word, index) => {
    const level = coreLevelAt(index);
    if (!level || !(levels as readonly string[]).includes(level)) return;
    if (!hasCoreForm(word, learning) || !hasCoreForm(word, support)) return;
    // A word written the same in both (taxi, piano) teaches nothing.
    if (same(word.forms[learning][0], word.forms[support][0])) return;
    found.push(index);
  });
  pools.set(key, found);
  return found;
}

/** A small, fast generator, so a seed always gives the same words. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wordsToBring({ learning, support, stage, count, seed, random = Math.random }: {
  learning: LanguageCode;
  support: LanguageCode;
  stage: GrowthStage;
  count: number;
  seed?: string;
  random?: () => number;
}): BroughtWord[] {
  if (learning === support) return [];
  const indices = [...pool(learning, support, LEVELS_FOR_STAGE[stage])];
  const next = seed ? seeded(seed) : random;
  const words = coreWords();
  const brought: BroughtWord[] = [];
  // The first `count` of a shuffle, and no further.
  for (let i = 0; i < Math.min(count, indices.length); i++) {
    const j = i + Math.floor(next() * (indices.length - i));
    [indices[i], indices[j]] = [indices[j], indices[i]];
    const word = words[indices[i]];
    brought.push({
      term: word.forms[learning][0],
      translation: word.forms[support][0],
      termLanguage: learning,
      translationLanguage: support,
      partOfSpeech: word.partOfSpeech,
      category: word.category,
      level: coreLevelAt(indices[i]) as WordLevel,
    });
  }
  return brought;
}
