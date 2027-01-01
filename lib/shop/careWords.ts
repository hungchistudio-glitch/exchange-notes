import type { LanguageCode } from "@/lib/languages";

import type { BroughtWord, WordLevel } from "./petWordLevels";

/* One thing, in the seven languages: what a pet says when it has been helped
   (petSituations.ts) and what it brings home with a postcard (postcards.ts).
   Written by hand, each the plain everyday word, so nothing is asked of a
   server and every language has every one. */

export type CareWord = { level: WordLevel; category: BroughtWord["category"] } & Readonly<Record<LanguageCode, string>>;

const thing = (category: CareWord["category"]) => (level: WordLevel, en: string, zh: string, es: string, fr: string, it: string, ja: string, ko: string): CareWord =>
  ({ level, category, en, "zh-TW": zh, es, fr, it, ja, ko });
export const object = thing("objects"), other = thing("other");

/** The word as a companion brings one: in the language being learned, its meaning in the one the reader knows. */
export const asBrought = (word: CareWord, learning: LanguageCode, support: LanguageCode): BroughtWord => ({
  term: word[learning], translation: word[support], termLanguage: learning, translationLanguage: support,
  partOfSpeech: "noun", category: word.category, level: word.level,
});
