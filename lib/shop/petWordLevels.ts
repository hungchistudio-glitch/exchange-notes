import type { LanguageCode } from "@/lib/languages";

import type { GrowthStage } from "./growth";

/* =========================================================
   How hard the words a companion brings are, by its size

   寵物帶新字來 (Chi, 2026-12-11: 成長後說的單字越來越難，但一開始就要有些
   難度). What Chi was shown: 剛孵出來 A2–B1、長大後 B1–B2、最大時 B2. The
   levels themselves are lib/vocabulary/coreLexiconLevels.ts (server-only);
   this table is what both the page and the server agree on, so it has no
   three.js and no dictionary in it.
   ========================================================= */

export type WordLevel = "A2" | "B1" | "B2";

export const LEVELS_FOR_STAGE: Readonly<Record<GrowthStage, readonly WordLevel[]>> = {
  0: ["A2", "B1"],
  1: ["B1"],
  2: ["B1", "B2"],
  3: ["B2"],
  4: ["B2"],
};

/** A word a companion brings: not in the library yet. */
export type BroughtWord = {
  term: string;
  translation: string;
  termLanguage: LanguageCode;
  translationLanguage: LanguageCode;
  partOfSpeech: "noun" | "verb" | "adjective" | "phrase" | "other";
  category: "people" | "objects" | "actions" | "other";
  level: WordLevel;
};
