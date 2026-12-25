import type { LanguageCode } from "@/lib/languages";

/* =========================================================
   The three words that open the landing page's egg (Chi, 2026-12-25)

   The moon, snow, a star: short, known to everyone, and lovely to hear.
   Each is shown in a language that is not the reader's, with its meaning in
   theirs, and in a form that does not give it away: 雪 is already read by a
   reader of Chinese or Japanese, "luna" by one of Spanish or Italian.
   ========================================================= */

type Named = Record<LanguageCode, string>;

const MOON: Named = { en: "moon", "zh-TW": "月亮", es: "luna", fr: "lune", it: "luna", ja: "月", ko: "달" };
const SNOW: Named = { en: "snow", "zh-TW": "雪", es: "nieve", fr: "neige", it: "neve", ja: "雪", ko: "눈" };
const STAR: Named = { en: "star", "zh-TW": "星星", es: "estrella", fr: "étoile", it: "stella", ja: "星", ko: "별" };

export type PetWord = { text: string; language: LanguageCode; meaning: string };

/** The three, for a reader of this language. */
export function petWordsFor(reader: LanguageCode): readonly PetWord[] {
  const romance = reader === "es" || reader === "it" || reader === "fr";
  const word = (named: Named, language: LanguageCode): PetWord => ({ text: named[language], language, meaning: named[reader] });
  return [
    word(MOON, romance ? "ko" : "it"),
    word(SNOW, reader === "ja" || reader === "zh-TW" ? "es" : "ja"),
    word(STAR, romance ? "en" : "fr"),
  ];
}
