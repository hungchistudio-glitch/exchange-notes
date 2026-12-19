import { describe, expect, it } from "vitest";
import { detectLanguage } from "@/lib/languageDetection";
import { hasJapaneseOnlyKanji } from "@/lib/japanese/traditional";

/*
 * The 2026-12-17 audit: a reader of Japanese who looked up 経験, 図書館 or
 * 駅 was asked "which language is this?" every time, because kanji alone
 * read as Chinese at 0.99.
 */
describe("Japanese words written in kanji alone", () => {
  it("are Japanese when a form only Japan writes is in them", () => {
    for (const word of ["経験", "図書館", "駅", "電気", "楽しい"]) {
      expect(detectLanguage(word, ["ja", "zh-TW"]).language).toBe("ja");
    }
  });

  it("leave Taiwan's and shared forms to the reader's pair", () => {
    for (const word of ["經驗", "圖書館", "東京", "日本", "學生"]) {
      const found = detectLanguage(word, ["ja", "zh-TW"]);
      expect(found.language).toBe("zh-TW");
      expect(found.hanAlone).toBe(true);
    }
  });

  it("do not count forms the mainland or Taiwan also write", () => {
    for (const shared of "学国会体万来画点台芸浜豊") expect(hasJapaneseOnlyKanji(shared)).toBe(false);
  });

  it("stay Chinese for a reader with no Japanese", () => {
    expect(detectLanguage("経験", ["zh-TW", "en"]).language).toBe("zh-TW");
  });
});
