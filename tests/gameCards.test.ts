import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import type { LanguageCode } from "@/lib/languages";
import { findGameCard } from "@/lib/vocabulary/gameCards";
import { GAME_CARDS_SOURCE } from "@/lib/vocabulary/gameCardsData";
import { lookupByHand } from "@/lib/vocabulary/handWritten";
import { gameCardsSource } from "@/scripts/game-cards-data.mjs";

/*
 * The word games' 1,680 cards, as a dictionary the offline lookup can ask
 * (Chi, 2026-12-29: 遊戲現成的 1,680 張字卡也接進來，七種語言都受惠).
 */

const LANGUAGES = ["en", "zh-TW", "es", "fr", "it", "ja", "ko"] as const;

const cards = GAME_CARDS_SOURCE.trim().split("\n").map((line) => {
  const [head, , ...sides] = line.split("|");
  return { language: head as LanguageCode, word: sides[LANGUAGES.indexOf(head as LanguageCode)] };
});

describe("the word games' cards", () => {
  it("are the bank's as it stands: run node scripts/game-cards-data.mjs after changing it", () => {
    expect(readFileSync(join(process.cwd(), "lib/vocabulary/gameCardsData.ts"), "utf8")).toBe(gameCardsSource());
    expect(cards).toHaveLength(1_680);
  });

  it("answer a reader of any of the seven languages, in the one they read", () => {
    const silent = cards.filter(({ language, word }) => {
      const support = language === "zh-TW" ? "en" : "zh-TW";
      const entry = lookupByHand(word, { roles: { learning: language, support, native: support } });
      return !entry?.translation || entry.termLanguage !== language;
    });

    expect(silent).toEqual([]);
  });

  it("answer between any two of them", () => {
    // Nowhere else on this server: "aprovechar", for an Italian who learns Spanish.
    const italian = { learning: "es", support: "it", native: "it" } as const;

    expect(lookupByHand("aprovechar", { roles: italian })).toMatchObject({
      term: "aprovechar", translation: "approfittare", termLanguage: "es", translationLanguage: "it",
    });
    expect(findGameCard("눈치", "ko")?.forms["zh-TW"][0]).toBe("眼色");
  });
});
