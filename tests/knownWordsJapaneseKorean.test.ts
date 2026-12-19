import { describe, expect, it } from "vitest";
import { buildKnownWords, knownRanges } from "@/lib/vocabulary/knownWords";
import type { VocabularyItem } from "@/lib/types/app";

/*
 * The 2026-12-17 audit: with 도서관, 食べる and 経験 kept, nothing lit in a
 * Korean or a Japanese story (#258 brought their news; this never worked).
 */
const kept = (word: string, word_language: VocabularyItem["word_language"]) =>
  ({ id: word, word, word_language, translation: "", texts: {}, examples: {} }) as unknown as VocabularyItem;

const lit = (text: string, tag: string, words: VocabularyItem[]) =>
  knownRanges(text, tag, buildKnownWords(words)).map(({ start, end }) => text.slice(start, end));

describe("kept words in Japanese and Korean news", () => {
  it("lights Korean words with what follows them", () => {
    const words = [kept("도서관", "ko"), kept("공부하다", "ko")];
    expect(lit("학생들이 도서관에서 공부해요. 도서관은 조용해요.", "ko-KR", words)).toEqual([
      "도서관에서",
      "공부해요",
      "도서관은",
    ]);
  });

  it("lights a Japanese noun inside a sentence and a verb in its polite past", () => {
    const words = [kept("食べる", "ja"), kept("経験", "ja")];
    const found = lit("昨日すしを食べました。経験が大事です。", "ja-JP", words);
    expect(found).toContain("経験");
    expect(found.some((part) => part.startsWith("食べ"))).toBe(true);
    expect(found.join("")).not.toContain("が");
  });

  it("lights an adjective in its past", () => {
    expect(lit("この本は高かったです。", "ja-JP", [kept("高い", "ja")])).toEqual(["高かった"]);
  });

  it("keeps kana marks: a kept ばら does not light ほら", () => {
    expect(lit("ほらほら、見て。", "ja-JP", [kept("ばらばら", "ja")])).toEqual([]);
  });

  it("does not light two hiragana inside every sentence", () => {
    expect(lit("これはすこしです。", "ja-JP", [kept("すこ", "ja")])).toEqual([]);
  });

  it("still lights Chinese and English as before", () => {
    expect(lit("他有很多經驗，也在圖書館工作。", "zh-TW", [kept("經驗", "zh-TW"), kept("圖書館", "zh-TW")])).toEqual([
      "經驗",
      "圖書館",
    ]);
    expect(lit("The reports were reported.", "en-US", [kept("report", "en")])).toEqual(["reports", "reported"]);
  });
});
