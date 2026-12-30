import { LANGUAGE_CODES, type LanguageCode } from "@/lib/languages";
import { classifyQueryKind } from "@/lib/lexicon/queryKind";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   Which kept words have no example sentence

   A word is kept without one whenever the AI was not the one to answer, and
   whenever the app offered it: the tour's, a little one's, a word game's.

   Asked twice in the background fill, and it has to be the same question:
   by the device, which holds the library and so knows whether there is
   anything to ask for (hooks/useVocabularyExampleFill.ts), and by the
   server, which looks at the row itself before a model is asked or anything
   is written (app/api/vocabulary/examples).
   ========================================================= */

/** How many words one request may carry. */
export const EXAMPLE_BATCH = 10;

export type ExampleSides = Pick<
  VocabularyItem,
  | "word"
  | "word_language"
  | "translation_language"
  | "texts"
  | "examples"
  | "example_sentence"
  | "translated_example"
>;

/**
 * Whether a kept word has a meaning and no example on either side of its card.
 *
 * An empty example is not a missing one. It is what the editor leaves where
 * the reader took a sentence out (VocabularyEditModal), and nothing is
 * written there again.
 *
 * A whole sentence kept as a card is its own example.
 */
export function lacksExample(row: ExampleSides): boolean {
  const sides = [row.word_language, row.translation_language];

  return (
    sides.every(
      (language) =>
        Boolean(row.texts?.[language]?.trim()) &&
        typeof row.examples?.[language] !== "string",
    ) &&
    !row.example_sentence?.trim() &&
    !row.translated_example?.trim() &&
    classifyQueryKind(row.word) !== "sentence"
  );
}

/**
 * The languages a word is known in that have no sentence.
 *
 * All of them, not only the card's two: listening and the word sculpture read
 * the example in the language being learned, which can be a third one.
 */
export function languagesWithoutExample(
  row: Pick<ExampleSides, "texts" | "examples">,
): LanguageCode[] {
  return LANGUAGE_CODES.filter(
    (language) =>
      Boolean(row.texts?.[language]?.trim()) &&
      typeof row.examples?.[language] !== "string",
  );
}
