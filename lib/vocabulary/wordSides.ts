import type { LanguageCode } from "@/lib/languages";
import type { VocabularyItem } from "@/lib/types/app";
import { tileLabel } from "@/lib/vocabulary/wordSculpture";

/* =========================================================
   A word and what it means, as Word Yumi says them

   The word in the language being learnt (else the one it was saved in), and
   its meaning in the reader's own, the only two languages a screen shows
   (hooks/useDisplayLanguages.ts). A word with nothing in the reader's
   language yet has no `meaning`; what a question is answered with then is
   its other side, whatever language that is in, as on the review page, and
   said in that language's voice. It is never the word itself again: a word
   saved in Chinese and learnt in English was asked "lantern", and answered
   "lantern".
   ========================================================= */

export type WordSides = {
  word: string;
  wordLang: LanguageCode;
  /** In the reader's language, or "" when it has none. */
  meaning: string;
  /** What it is answered with, and the language that is in. */
  answer: string;
  answerLang: LanguageCode;
  example: string | null;
};

type Texts = Partial<Record<LanguageCode, string>>;

export function sidesOf(item: VocabularyItem, learning: LanguageCode, support: LanguageCode): WordSides {
  const texts = (item.texts ?? {}) as Texts;
  const examples = (item.examples ?? {}) as Texts;
  const { label: word, lang: wordLang } = tileLabel(item, learning);
  const own = { word: (item.word ?? "").trim(), translation: (item.translation ?? "").trim() };
  const from = item.word_language as LanguageCode, to = item.translation_language as LanguageCode;

  const inSupport = texts[support]?.trim() || (from === support ? own.word : to === support ? own.translation : "");
  const meaning = support === wordLang ? "" : inSupport;
  const other = to === wordLang ? { text: own.word, lang: from } : { text: own.translation, lang: to };
  const example = examples[wordLang]?.trim()
    || (from === wordLang ? item.example_sentence?.trim() : to === wordLang ? item.translated_example?.trim() : "")
    || null;
  return {
    word,
    wordLang,
    meaning,
    answer: meaning || other.text,
    answerLang: meaning ? support : other.lang ?? support,
    example,
  };
}
