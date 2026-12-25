import type { TitleWords } from "@/components/landing/heroWords";

/*
 * The one word of each section's title that turns into the other languages
 * (Chi, 2026-12-13: 跟最上面一模一樣), as the first screen's "phrase" does.
 * Each is in its own language's title exactly once, a whole word where the
 * language spaces its words (tests/landingTitleLife.test.ts), as written
 * there (`word`: 문장째, with its particle); `guest` is how it stands in
 * another language's title where that differs (문장; "lee", not "Lee").
 */
export type SectionTitleKey = "pets" | "notes" | "exchange" | "yumi" | "lens" | "closing";

export const SECTION_TITLE_WORDS: Record<SectionTitleKey, TitleWords> = {
  // Tap three words. See who hatches.
  pets: {
    english: { word: "words", lang: "en" },
    "traditional-chinese": { word: "字", lang: "zh-Hant" },
    japanese: { word: "ことば", lang: "ja" },
    korean: { word: "단어", lang: "ko" },
    spanish: { word: "palabras", lang: "es" },
    french: { word: "mots", lang: "fr" },
    italian: { word: "parole", lang: "it" },
  },
  // Save the sentence, not just the definition.
  notes: {
    english: { word: "sentence", lang: "en" },
    "traditional-chinese": { word: "話", lang: "zh-Hant" },
    japanese: { word: "文", lang: "ja" },
    korean: { word: "문장째", guest: "문장", lang: "ko" },
    spanish: { word: "frase", lang: "es" },
    french: { word: "phrase", lang: "fr" },
    italian: { word: "frase", lang: "it" },
  },
  // A useful word can keep moving.
  exchange: {
    english: { word: "word", lang: "en" },
    "traditional-chinese": { word: "詞", lang: "zh-Hant" },
    japanese: { word: "ことば", lang: "ja" },
    korean: { word: "말은", guest: "말", lang: "ko" },
    spanish: { word: "palabra", lang: "es" },
    french: { word: "mot", lang: "fr" },
    italian: { word: "parola", lang: "it" },
  },
  // Learning feels lighter with someone nearby.
  yumi: {
    english: { word: "lighter", lang: "en" },
    "traditional-chinese": { word: "輕", lang: "zh-Hant" },
    japanese: { word: "軽", lang: "ja" },
    korean: { word: "가벼워져요", guest: "가벼운", lang: "ko" },
    spanish: { word: "ligero", lang: "es" },
    french: { word: "léger", lang: "fr" },
    italian: { word: "leggero", lang: "it" },
  },
  // It reads what you point at.
  lens: {
    english: { word: "reads", lang: "en" },
    "traditional-chinese": { word: "讀", lang: "zh-Hant" },
    japanese: { word: "読み取り", lang: "ja" },
    korean: { word: "읽어", lang: "ko" },
    spanish: { word: "Lee", guest: "lee", lang: "es" },
    french: { word: "lit", lang: "fr" },
    italian: { word: "Legge", guest: "legge", lang: "it" },
  },
  // You do not have to learn everything today.
  closing: {
    english: { word: "today", lang: "en" },
    "traditional-chinese": { word: "今天", lang: "zh-Hant" },
    japanese: { word: "今日", lang: "ja" },
    korean: { word: "오늘", lang: "ko" },
    spanish: { word: "hoy", lang: "es" },
    french: { word: "aujourd’hui", lang: "fr" },
    italian: { word: "oggi", lang: "it" },
  },
};
