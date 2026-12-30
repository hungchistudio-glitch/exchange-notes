import "server-only";

import type { LanguageCode } from "@/lib/languages";
import { englishForms, type EnglishForm } from "@/lib/lexicon/englishForms";
import { lemmaCandidates } from "@/lib/lexicon/inflection";
import { normalizeTyped, withoutArticle } from "@/lib/vocabulary/lexiconIndex";

/** A guess at the word a dictionary lists, and the kind of word it has to turn out to be. */
export type DictionaryForm = EnglishForm;

/**
 * What a dictionary may list `text` under when it does not list it as typed,
 * most likely first: "went" is "go" and 食べました is 食べる. English has the
 * fuller rules here on the server (lib/lexicon/englishForms.ts); the other
 * six have the ones the phone uses too (lib/lexicon/inflection.ts).
 */
export function dictionaryForms(text: string, language: LanguageCode): DictionaryForm[] {
  const bare = withoutArticle(normalizeTyped(text), language);

  return language === "en"
    ? englishForms(bare)
    : lemmaCandidates(bare, language).map((form) => ({ form }));
}
