import { describe, expect, it } from "vitest";

import { couldBeJapanese, foldHan, tidyChinese, tidyChineseDeep } from "@/lib/chinese/tidyChinese";
import { toTraditional } from "@/lib/chinese/toTraditional";
import { hasJapaneseOnlyKanji, isSharedWithTheMainland } from "@/lib/japanese/traditional";
import { canonicalTerm, identityKey, normalizeQuery, tidyTyped } from "@/lib/lexicon/normalize";
import { coreWords } from "@/lib/vocabulary/coreLexicon";
import { lookupByHand } from "@/lib/vocabulary/handWritten";
import { normalizeVocabularyText } from "@/lib/vocabulary/helpers";

/* =========================================================
   Japanese keeps its own characters (2026-12-30)

   A few hundred characters look the same in Japanese and in Simplified
   Chinese. "Only Traditional Chinese" was made true for every character the
   app shows, so someone learning Japanese who looked up a school was shown
   學校, a cat 貓 and a company 會社: words that Japan does not write so.
   ========================================================= */

const JAPANESE = ["学校", "会社", "猫", "国", "体", "写真", "点数", "来年", "机", "昼", "楽しい", "気持ち", "洒落"];

describe("a Japanese word", () => {
  it.each(JAPANESE)("%s stays as it is where the text says it is Japanese", (word) => {
    expect(tidyChinese(word, "ja")).toBe(word);
    expect(tidyChineseDeep({ term: word, termLanguage: "ja" }).term).toBe(word);
    expect(canonicalTerm(word, word, "ja")).toBe(word);
  });

  it.each(["写真を撮る", "学校に行きます。", "図書館", "経済学", "駅"])(
    "%s says so itself, and needs nobody to say it",
    (text) => {
      expect(tidyChinese(text)).toBe(text);
      expect(normalizeQuery(text)).toBe(text);
    },
  );

  it("takes its question mark back at full width, as Chinese does", () => {
    // NFKC is what made it half-width.
    expect(normalizeQuery("元気ですか？")).toBe("元気ですか？");
    expect(normalizeQuery("ねえ、聞いて！")).toBe("ねえ、聞いて！");
  });

  it("is still made Traditional where it is Chinese", () => {
    expect(tidyChinese("学校", "zh-TW")).toBe("學校");
    expect(tidyChinese("学校")).toBe("學校");
    expect(tidyChineseDeep({ translation: "学校", translationLanguage: "zh-TW" }).translation).toBe("學校");
  });

  it("covers every Japanese word this app's own dictionary has", () => {
    const changed = coreWords()
      .flatMap((word) => word.forms.ja)
      .filter((form) => tidyChinese(form, "ja") !== form || !couldBeJapanese(form));

    expect(changed).toEqual([]);
  });
});

describe("the characters both of them write", () => {
  const shared = [...new Set("芦医嘘云横温画会学机国点数静税体当独内猫没来乱里礼恋楼湾洒刹几凛痒惧弯踪")];

  it("are ones the Traditional table would change, or they would not be listed", () => {
    for (const character of shared) {
      expect(isSharedWithTheMainland(character), character).toBe(true);
      expect(toTraditional(character), character).not.toBe(character);
      expect(hasJapaneseOnlyKanji(character), character).toBe(false);
    }
  });

  it("do not include what only the mainland writes", () => {
    for (const text of ["说话", "经济", "我们", "这里", "飞机", "学习"]) {
      expect(couldBeJapanese(text), text).toBe(false);
    }
  });
});

describe("what a reader types", () => {
  it("is left as typed for someone who has to do with Japanese, where Japan writes it so", () => {
    expect(normalizeQuery("学校", ["ja", "zh-TW"])).toBe("学校");
    expect(normalizeQuery("学校", ["en", "zh-TW"])).toBe("學校");
    // Written so on the mainland only: Chinese, whoever types it.
    expect(normalizeQuery("学习", ["ja", "zh-TW"])).toBe("學習");
  });

  it("keeps the comma of a Chinese sentence from the same reader", () => {
    expect(normalizeQuery("今天天氣很好，我想出去。", ["ja", "zh-TW"])).toBe("今天天氣很好，我想出去。");
  });

  it("is not touched while it is still being typed but for its characters", () => {
    expect(tidyTyped("学校 ", ["ja", "zh-TW"])).toBe("学校 ");
    expect(tidyTyped("学校 ", ["en", "zh-TW"])).toBe("學校 ");
  });

  it("finds the Japanese word by either spelling", () => {
    const roles = { learning: "ja", support: "zh-TW", native: "zh-TW" } as const;

    expect(lookupByHand("会社", { roles })).toMatchObject({ term: "会社", translation: "公司", termLanguage: "ja" });
    // What a keyboard set to Taiwan's characters writes.
    expect(lookupByHand("會社", { roles })).toMatchObject({ translation: "公司", termLanguage: "ja" });
  });

  it("is the same word to the library, however it is spelled", () => {
    expect(identityKey("学校", "ja")).toBe(identityKey("學校", "ja"));
    expect(normalizeVocabularyText("学校")).toBe(normalizeVocabularyText("學校"));
    expect(foldHan("cat")).toBe("cat");
  });
});

describe("a whole answer", () => {
  it("keeps the Japanese side and makes the Chinese one Traditional", () => {
    expect(
      tidyChineseDeep({
        term: "学生",
        termLanguage: "ja",
        translation: "学生",
        translationLanguage: "zh-TW",
        termExample: "彼は学生です。",
        translationExample: "他是学生。",
        termReadings: [{ pronunciation: "gakusei", meaning: "学生", example: "大学生" }],
        highlight: { term: "学生", translation: "学生" },
      }),
    ).toEqual({
      term: "学生",
      termLanguage: "ja",
      translation: "學生",
      translationLanguage: "zh-TW",
      termExample: "彼は学生です。",
      translationExample: "他是學生。",
      termReadings: [{ pronunciation: "gakusei", meaning: "學生", example: "大学生" }],
      highlight: { term: "学生", translation: "學生" },
    });
  });

  it("does so with the sides the other way round", () => {
    expect(
      tidyChineseDeep({ term: "学校", termLanguage: "zh-TW", translation: "学校", translationLanguage: "ja" }),
    ).toMatchObject({ term: "學校", translation: "学校" });
  });

  it("keeps the Japanese that a Chinese explanation quotes", () => {
    const { insight } = tidyChineseDeep({
      term: "会社に行きたくない。",
      termLanguage: "ja",
      translation: "我不想去公司。",
      translationLanguage: "zh-TW",
      insight: {
        language: "zh-TW",
        gist: "说话的人不想去「会社」，也就是公司。",
        context: "「行きたくない」是不想去的意思。",
        phrases: [{ phrase: "会社", note: "公司，不是「社会」。" }],
      },
    });

    expect(insight).toEqual({
      language: "zh-TW",
      gist: "說話的人不想去「会社」，也就是公司。",
      context: "「行きたくない」是不想去的意思。",
      phrases: [{ phrase: "会社", note: "公司，不是「社會」。" }],
    });
  });

  it("goes by what the caller says where the answer does not", () => {
    const words = { words: [{ id: "1", text: "学校", example: "学校は近い。" }] };

    expect(tidyChineseDeep(words, "ja")).toEqual(words);
    expect(tidyChineseDeep({ words: [{ id: "1", text: "学校" }] }, "zh-TW")).toEqual({
      words: [{ id: "1", text: "學校" }],
    });
  });

  it("knows each side of a shared word by its own language", () => {
    expect(
      tidyChineseDeep({ sides: [{ language: "ja", text: "猫" }, { language: "zh-TW", text: "猫" }] }),
    ).toEqual({ sides: [{ language: "ja", text: "猫" }, { language: "zh-TW", text: "貓" }] });
  });
});
