import { describe, expect, it } from "vitest";

import { INTERFACE_LANGUAGE_CODE, type LanguageCode } from "@/lib/languages";
import { STARTERS, starterCards, starterWords } from "@/lib/vocabulary/starterWords";

const LANGUAGES = Object.values(INTERFACE_LANGUAGE_CODE) as LanguageCode[];

describe("the words to begin with", () => {
  it("are six in every language a reader can learn, none twice", () => {
    expect(LANGUAGES).toHaveLength(7);
    for (const language of LANGUAGES) {
      const words = starterWords(language);
      expect(words, language).toHaveLength(STARTERS);
      expect(new Set(words).size, language).toBe(STARTERS);
    }
  });

  it("are six cards in every pair, each with a meaning that is not the word again", () => {
    for (const learning of LANGUAGES) for (const support of LANGUAGES) {
      const cards = starterCards(learning, support);
      if (learning === support) { expect(cards).toEqual([]); continue; }
      expect(cards.length, `${learning} in ${support}`).toBeGreaterThanOrEqual(STARTERS);
      for (const card of cards) {
        expect(card.term.trim(), `${learning} in ${support}`).not.toBe("");
        expect(card.translation.trim(), `${learning} in ${support}`).not.toBe("");
        expect(card.translation.toLowerCase(), `${learning} in ${support}`).not.toBe(card.term.toLowerCase());
        expect(card).toMatchObject({ termLanguage: learning, translationLanguage: support });
      }
    }
  });

  it("say the same thing in the same place", () => {
    expect(starterCards("en", "zh-TW").slice(0, 3).map(card => [card.term, card.translation])).toEqual([["coffee", "咖啡"], ["umbrella", "雨傘"], ["window", "窗戶"]]);
    // café and café, 週末 and 週末: another word in their place.
    expect(starterCards("es", "fr").map(card => card.term)).not.toContain("café");
    expect(starterCards("ja", "zh-TW").map(card => card.term)).not.toContain("週末");
  });
});
