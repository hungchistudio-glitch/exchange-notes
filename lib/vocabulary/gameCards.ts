import "server-only";

import type { LanguageCode } from "@/lib/languages";
import { GAME_CARDS_SOURCE } from "@/lib/vocabulary/gameCardsData";
import { LexiconIndex, type CoreWord } from "@/lib/vocabulary/lexiconIndex";

/* =========================================================
   The word games' cards, as a dictionary (Chi, 2026-12-29)

   1,680 words the app already had, reviewed and in all seven languages, that
   the offline lookup never asked: "aprovechar", "dépaysement" and 눈치 were
   on a card of Hangyumi and had no answer. Asked after the seven-language
   dictionary and the wider English–Chinese lists, for any pairing. The data
   is written by scripts/game-cards-data.mjs.
   ========================================================= */

const LANGUAGE_ORDER: readonly LanguageCode[] = ["en", "zh-TW", "es", "fr", "it", "ja", "ko"];

function layOut(): LexiconIndex {
  const index = new LexiconIndex();

  const cards = GAME_CARDS_SOURCE.trim()
    .split("\n")
    .map((line) => {
      const [head, partOfSpeech, ...sides] = line.split("|");
      const word = {
        partOfSpeech: partOfSpeech as CoreWord["partOfSpeech"],
        category: partOfSpeech === "verb" ? "actions" : "other",
        forms: Object.fromEntries(
          LANGUAGE_ORDER.map((language, side) => [language, sides[side].split(";")]),
        ) as unknown as Record<LanguageCode, readonly string[]>,
      } satisfies CoreWord;

      return { head: head as LanguageCode, word };
    });

  // The word a card is about, before the words it is explained with.
  for (const { head, word } of cards) {
    for (const form of word.forms[head]) index.claim(form, head, word);
  }
  for (const { head, word } of cards) {
    for (const language of LANGUAGE_ORDER) {
      if (language === head) continue;
      for (const form of word.forms[language]) index.claim(form, language, word);
    }
  }

  return index;
}

let laidOut: LexiconIndex | null = null;

/** The games' card this text names in `language`; of the kind asked for, where one is. */
export function findGameCard(
  text: string,
  language: LanguageCode,
  only?: CoreWord["partOfSpeech"],
): CoreWord | null {
  return (laidOut ??= layOut()).find(text, language, only);
}
