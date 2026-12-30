import "server-only";

import type { LanguageCode } from "@/lib/languages";
import { dictionaryForms } from "@/lib/lexicon/dictionaryForms";
import type { LexiconEntry } from "@/lib/lexicon/types";
import type { VocabularyCategory } from "@/lib/types/app";
import { CORE_LEXICON_SOURCE } from "@/lib/vocabulary/coreLexiconData";
import {
  LexiconIndex,
  formAsTyped,
  type CoreWord,
} from "@/lib/vocabulary/lexiconIndex";

export type { CoreWord } from "@/lib/vocabulary/lexiconIndex";

/* =========================================================
   The built-in seven-language dictionary — looking a word up

   The first answer the server has when Gemini is busy, and the basic
   translation service (MyMemory) may be too: see handWritten.ts. The data and
   how it was made are in coreLexiconData.ts; how a typed word is matched is
   in lexiconIndex.ts, which the lists asked after this one share
   (widerWords.ts, gameCards.ts).
   ========================================================= */

/**
 * The columns of a data line, in order. Japanese and Korean were added to
 * all 4,126 lines on 2026-11-16; a line with five language columns still
 * parses, and its Japanese and Korean are empty (a language with no form
 * is a language this entry cannot answer in).
 */
const LANGUAGE_ORDER: readonly LanguageCode[] = ["en", "zh-TW", "es", "fr", "it", "ja", "ko"];

/** Whether the entry has a form in this language at all. */
export function hasCoreForm(word: CoreWord, language: LanguageCode): boolean {
  return word.forms[language].length > 0;
}

const PARTS_OF_SPEECH = new Set(["noun", "verb", "adjective", "phrase", "other"]);
const CATEGORIES = new Set(["people", "objects", "actions", "other"]);

function parse(source: string): CoreWord[] {
  const words: CoreWord[] = [];

  for (const line of source.split("\n")) {
    const fields = line.trim().split("|");
    if (fields.length !== 7 && fields.length !== 9) continue;

    const [partOfSpeech, category, ...languages] = fields;
    if (!PARTS_OF_SPEECH.has(partOfSpeech) || !CATEGORIES.has(category)) continue;

    words.push({
      partOfSpeech: partOfSpeech as CoreWord["partOfSpeech"],
      category: category as VocabularyCategory,
      forms: Object.fromEntries(
        LANGUAGE_ORDER.map((language, index) => [
          language,
          (languages[index] ?? "")
            .split(";")
            .map((form) => form.trim())
            .filter(Boolean),
        ]),
      ) as Record<LanguageCode, string[]>,
    });
  }

  return words;
}

/* ---------- the index ---------- */

const WORDS = parse(CORE_LEXICON_SOURCE);

/** "cara" beside "caro", "mariée" beside "marié": the first form with another ending. */
function isItsOtherGender(form: string, first: string, language: LanguageCode): boolean {
  if (language !== "es" && language !== "fr" && language !== "it") return false;

  const stem = first.slice(0, -1);
  const longer = form.length - first.length;
  return form !== first && /[ae]$/.test(form) && longer >= 0 && longer <= 2 && form.startsWith(stem);
}

const INDEX = (() => {
  const index = new LexiconIndex();
  const otherGenders: Array<[string, LanguageCode, CoreWord]> = [];

  // The first entry to claim a form keeps it, which is what the order of the data is for.
  for (const word of WORDS) {
    for (const language of LANGUAGE_ORDER) {
      const [first, ...others] = word.forms[language];
      if (first) index.claim(first, language, word);

      for (const form of others) {
        if (isItsOtherGender(form, first, language)) otherGenders.push([form, language, word]);
        else index.claim(form, language, word);
      }
    }
  }

  // Except that a word's other gender waits for the words that are spelled so:
  // "cara" is a face before it is something dear, "sorpresa" a surprise.
  for (const [form, language, word] of otherGenders) index.claim(form, language, word);

  return index;
})();

/** How many entries the dictionary holds. */
export const CORE_LEXICON_SIZE = WORDS.length;

/** Every entry, in the data's order: the order coreLexiconLevels.ts marks them in. */
export const coreWords = (): readonly CoreWord[] => WORDS;

/**
 * The entry this text names in `language`, if the dictionary has it — as
 * typed first, then as the dictionary form it most likely is ("shoes" →
 * "shoe", "went" → "go", "navi" → "nave"; see lib/lexicon/dictionaryForms.ts).
 * With `only`, an entry of that kind or none.
 */
export function findCoreWord(
  text: string,
  language: LanguageCode,
  { inflected = true, only }: { inflected?: boolean; only?: CoreWord["partOfSpeech"] } = {},
): CoreWord | null {
  const exact = INDEX.find(text, language, only);
  if (exact || !inflected) return exact;

  for (const guess of dictionaryForms(text, language)) {
    const hit = INDEX.find(guess.form, language, only ?? guess.only);
    if (hit) return hit;
  }

  return null;
}

/**
 * Whether `typed` is one of `forms`, the way findCoreWord would match it:
 * case, punctuation, a leading article and accents aside.
 */
export function matchesForm(
  forms: readonly string[],
  typed: string,
  language: LanguageCode,
): boolean {
  return formAsTyped(forms, typed, language) !== null;
}

/**
 * A dictionary card for one entry, with no request behind it.
 *
 * Marked as a basic translation — the app's "簡易翻譯" — because that is
 * what it is: the word in both languages and nothing more. No example
 * sentences: an invented sentence is what the offline path learned not to
 * write (see unresolvedEntry in offlineLookup.ts).
 */
export function coreWordEntry(
  word: CoreWord,
  termLanguage: LanguageCode,
  translationLanguage: LanguageCode,
  queryLanguage: LanguageCode = termLanguage,
): LexiconEntry {
  return {
    term: word.forms[termLanguage][0],
    translation: word.forms[translationLanguage][0],
    partOfSpeech: word.partOfSpeech,
    termExample: "",
    translationExample: "",
    confidence: "medium",
    category: word.category,
    termLanguage,
    translationLanguage,
    queryLanguage,
    kind: word.partOfSpeech === "phrase" ? "phrase" : "word",
    highlight: null,
    basicTranslation: true,
  };
}
