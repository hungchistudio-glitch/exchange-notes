import type { InterfaceLanguage } from "@/lib/appPreferences";

/**
 * A title's word in each language: as its own title has it (`word`), as it
 * is shown standing in another language's title (`guest`, where that
 * differs: "Lee" opens the Spanish title, "lee" stands in the middle of
 * another), and its language.
 */
export type TitleWords = Record<InterfaceLanguage, { word: string; guest?: string; lang: string }>;

/** The word for "phrase" in each title, which the title trades in its life. */
export const TITLE_WORDS: TitleWords = {
  "traditional-chinese": { word: "一句話", lang: "zh-Hant" },
  english: { word: "phrase", lang: "en" },
  spanish: { word: "frase", lang: "es" },
  french: { word: "phrase", lang: "fr" },
  italian: { word: "frase", lang: "it" },
  japanese: { word: "ひとこと", lang: "ja" },
  korean: { word: "한마디", lang: "ko" },
};
