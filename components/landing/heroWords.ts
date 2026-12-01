import type { InterfaceLanguage } from "@/lib/appPreferences";

/** The word for "phrase" in each title, which the title trades in its life. */
export const TITLE_WORDS: Record<InterfaceLanguage, { word: string; lang: string }> = {
  "traditional-chinese": { word: "一句話", lang: "zh-Hant" },
  english: { word: "phrase", lang: "en" },
  spanish: { word: "frase", lang: "es" },
  french: { word: "phrase", lang: "fr" },
  italian: { word: "frase", lang: "it" },
  japanese: { word: "ひとこと", lang: "ja" },
  korean: { word: "한마디", lang: "ko" },
};
