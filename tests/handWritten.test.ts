import { describe, expect, it } from "vitest";

import type { LanguageCode } from "@/lib/languages";
import type { LanguageRoles } from "@/lib/lexicon/languageRouting";
import { isListedWord, languageOfSpelling, lookupByHand } from "@/lib/vocabulary/handWritten";

/*
 * The four hand-written dictionaries asked as one (2026-12-29), for every kind
 * of reader: which language a text is read in, which dictionary is believed,
 * and which two languages the card comes back in.
 */

const reader = (learning: LanguageCode, support: LanguageCode, native = support): LanguageRoles => ({
  learning, support, native,
});

const taiwan = reader("en", "zh-TW");
const england = reader("zh-TW", "en");

/** What a card says, as "cat = 貓". */
function card(query: string, roles: LanguageRoles, more: { source?: LanguageCode; head?: LanguageCode } = {}) {
  const entry = lookupByHand(query, { roles, ...more });
  return entry && `${entry.term} = ${entry.translation}`;
}

describe("between English and Chinese", () => {
  it.each([
    // A few of the words the offline dictionary answered wrongly or not at all.
    ["hypertension", "高血壓"], ["pistachio", "開心果"], ["Korea", "韓國"], ["Taipei", "台北"],
  ])("says what %s is", (word, chinese) => {
    expect(card(word, taiwan)).toBe(`${word} = ${chinese}`);
  });

  it("gives a word that is several everyday words each of them", () => {
    expect(card("orange", taiwan)).toBe("orange = 柳橙；橘色");
    expect(card("cool", taiwan)).toBe("cool = 涼快；酷");
  });

  it("puts the word being learnt first, whichever side was typed", () => {
    expect(card("高血壓", taiwan)).toBe("high blood pressure = 高血壓");
    expect(card("高血壓", england)).toBe("高血壓 = high blood pressure");
    expect(card("dog", england)).toBe("狗 = dog");
  });

  it("answers a form of a word with the word", () => {
    expect(card("went", taiwan)).toMatch(/^go = /);
    expect(card("overtaken", taiwan)).toMatch(/^overtake = /);
    expect(card("libraries", taiwan)).toBe("library = 圖書館");
  });

  it("has a word as it was typed before the word it may be a form of", () => {
    // 鋸子 before "see", a 玫瑰 before "rise", and "the rest" before a rest one takes.
    expect(card("saw", taiwan)).toMatch(/^saw = 鋸子/);
    expect(card("rose", taiwan)).toMatch(/^rose = 玫瑰/);
    expect(card("the rest", taiwan)).toMatch(/^the rest = /);
  });

  it("knows a verb by its \"to\"", () => {
    expect(card("to park", taiwan)).toBe("park = 停車");
    expect(card("park", taiwan)).toMatch(/^park = 公園/);
  });

  it("says nothing of a word it does not have", () => {
    expect(card("kerfuffle", taiwan)).toBeNull();
    expect(card("這不是一個詞", taiwan)).toBeNull();
  });
});

describe("in the other five languages", () => {
  it("reads a word in the language being learnt before English", () => {
    // A talk in English, and a cat to someone learning French.
    expect(card("chat", reader("fr", "zh-TW"))).toBe("chat = 貓");
    expect(card("chat", taiwan)).not.toMatch(/貓/);
  });

  it("keeps the side that was typed as it was typed", () => {
    expect(card("film", reader("fr", "zh-TW"))).toBe("film = 電影");
  });

  it("finds a word where it belongs, met by someone learning another language", () => {
    expect(card("mangiare", taiwan)).toBe("mangiare = 吃");
  });

  it("shows the characters of a Japanese word typed by its reading", () => {
    expect(card("いい", reader("ja", "zh-TW"))).toBe("良い = 好");
  });

  it("takes characters alone for Japanese only from someone who has to do with it", () => {
    expect(lookupByHand("家族", { roles: reader("ja", "en") })?.termLanguage).toBe("ja");
    expect(lookupByHand("家族", { roles: england })?.termLanguage).toBe("zh-TW");
  });

  it("never puts one language on both sides", () => {
    const codes: LanguageCode[] = ["en", "zh-TW", "es", "fr", "it", "ja", "ko"];

    for (const learning of codes) {
      for (const support of codes) {
        if (learning === support) continue;

        for (const word of ["dog", "狗", "perro", "chien", "cane", "犬", "개"]) {
          const entry = lookupByHand(word, { roles: reader(learning, support) });
          if (entry) expect(entry.termLanguage, `${word}: ${learning}, ${support}`).not.toBe(entry.translationLanguage);
        }
      }
    }
  });

  it("leads in the language that was asked for", () => {
    expect(lookupByHand("cat", { roles: taiwan, head: "fr" })).toMatchObject({
      term: "chat", termLanguage: "fr",
    });
  });
});

describe("the language a text is spelled like", () => {
  it("is not believed where English or the reader's own language has the word", () => {
    // Four hundred everyday English words end the way another language's do.
    for (const word of ["dance", "fire", "insurance", "share"]) {
      expect(languageOfSpelling(word, taiwan), word).toBeNull();
      expect(isListedWord(word, "en"), word).toBe(true);
    }
  });

  it("is still named where nothing here knows better", () => {
    expect(languageOfSpelling("mangiare", taiwan)).toBe("it");
    expect(languageOfSpelling("ブロッコリー", taiwan)).toBe("ja");
    expect(languageOfSpelling("사람", taiwan)).toBe("ko");
  });

  it("is not Chinese on the strength of characters alone to a reader of Japanese", () => {
    expect(languageOfSpelling("家族", reader("ja", "en"))).toBeNull();
    expect(languageOfSpelling("家族", england)).toBe("zh-TW");
  });
});
