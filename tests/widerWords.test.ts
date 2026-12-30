import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toTraditional } from "@/lib/chinese/toTraditional";
import { OBJECT_WORDS, findObjectWord } from "@/lib/vision/objectLexicon";
import { coreWords, findCoreWord } from "@/lib/vocabulary/coreLexicon";
import { lookupByHand } from "@/lib/vocabulary/handWritten";
import { loosely, normalizeTyped, withoutArticle } from "@/lib/vocabulary/lexiconIndex";
import { lookupOffline } from "@/lib/vocabulary/offlineLookup";
import {
  AS_A_VERB_SOURCE,
  SEVERAL_MEANINGS_SOURCE,
  WIDER_CHINESE_SOURCE,
  WIDER_WORDS_SOURCE,
} from "@/lib/vocabulary/widerWordsData";

/* =========================================================
   The wider English–Chinese dictionary (Chi, 2026-12-29: 較難的字也答常用
   的中文 · 手寫 · 每個字寫台灣人會用的說法)

   The first half holds the lists to their own rules, so that a line added
   next year cannot quietly break one. The second asks them what a reader
   would ask, both ways round.
   ========================================================= */

const linesOf = (source: string) => source.trim().split("\n").map((line) => line.split("|"));

const ROWS = linesOf(WIDER_WORDS_SOURCE).map(([english, code, chinese]) => ({
  english,
  code,
  chinese: (chinese ?? "").split(";"),
}));
const SETTLED = linesOf(WIDER_CHINESE_SOURCE).map(([chinese, code, english]) => ({ chinese, code, english }));
const SEVERAL = linesOf(SEVERAL_MEANINGS_SOURCE).map(([english, ...senses]) => ({
  english,
  senses: senses.map((sense) => sense.split(" ")),
}));
const VERBS = linesOf(AS_A_VERB_SOURCE).map(([english, chinese]) => ({ english, chinese }));

const EVERY_CHINESE = [
  ...ROWS.flatMap(({ chinese }) => chinese),
  ...SETTLED.map(({ chinese }) => chinese),
  ...SEVERAL.flatMap(({ senses }) => senses.map(([, chinese]) => chinese)),
  ...VERBS.map(({ chinese }) => chinese),
];

const taiwan = { learning: "en", support: "zh-TW", native: "zh-TW" } as const;
const england = { learning: "zh-TW", support: "en", native: "en" } as const;

const inChinese = (english: string) => lookupByHand(english, { roles: taiwan })?.translation;
const inEnglish = (chinese: string) => lookupByHand(chinese, { roles: taiwan })?.term;

/** One key for every way of typing the same Chinese word, as the index sees it. */
const sameChinese = (text: string) => loosely(withoutArticle(normalizeTyped(text), "zh-TW"), "zh-TW");

const repeated = (keys: readonly string[]) => {
  const seen = new Set<string>();
  return keys.filter((key) => seen.size === seen.add(key).size);
};

describe("the lists", () => {
  it("are written the way their note says", () => {
    const wrong = [
      ...ROWS.filter(
        ({ english, code, chinese }) =>
          !english || english !== english.trim() || !/^[nthlvaop]$/.test(code) ||
          chinese.some((form) => !form || form !== form.trim()) || new Set(chinese).size !== chinese.length,
      ).map(({ english }) => english),
      ...SETTLED.filter(({ chinese, code, english }) => !chinese || !english || !/^[nthlvaop]$/.test(code)).map(({ chinese }) => chinese),
      ...SEVERAL.filter(({ senses }) => senses.length < 2 || senses.some(([code, chinese]) => !/^[nthlvaop]$/.test(code) || !chinese)).map(({ english }) => english),
      ...VERBS.filter(({ english, chinese }) => !english || !chinese).map(({ english }) => english),
    ];

    expect(wrong).toEqual([]);
    expect(ROWS.length).toBeGreaterThan(20_000);
  });

  it("are in alphabetical order, with no word twice", () => {
    for (const list of [ROWS, SEVERAL, VERBS]) {
      const keys = list.map(({ english }) => english.toLowerCase());
      expect(keys.filter((key, index) => index > 0 && key < keys[index - 1])).toEqual([]);
      expect(repeated(list.map(({ english }) => normalizeTyped(english)))).toEqual([]);
    }

    const chinese = SETTLED.map((line) => line.chinese);
    expect(chinese.filter((key, index) => index > 0 && key < chinese[index - 1])).toEqual([]);
    expect(repeated(chinese.map(sameChinese))).toEqual([]);
  });

  it("hold no word that another dictionary answers first, since the line would never be read", () => {
    const answered = ROWS.filter(
      ({ english }) =>
        findCoreWord(english, "en", { inflected: false })?.forms.en.some(
          (form) => normalizeTyped(form) === normalizeTyped(english),
        ) || findObjectWord(english, "en"),
    );

    expect(answered.map(({ english }) => english)).toEqual([]);
  });

  it("are Traditional Chinese as Taiwan writes it", () => {
    const mainland =
      /軟件|硬件|硬盤|屏幕|鼠標|打印|網絡|信息|視頻|音頻|博客|互聯網|服務器|數碼|激光|出租車|公共汽車|西紅柿|土豆|菠蘿|酸奶(?!油)|奶酪|黃油|衛生間|冰激凌|冰淇凌|塑料|導彈|宇航|航天|短信|平方米|立交橋|方便麵|盒飯|程序員|文件夾|打車|的士|高清|智能|芯片|筆記本電腦/;

    expect(EVERY_CHINESE.filter((text) => toTraditional(text) !== text)).toEqual([]);
    expect(EVERY_CHINESE.filter((text) => mainland.test(text))).toEqual([]);
    expect(EVERY_CHINESE.filter((text) => !/\p{Script=Han}/u.test(text))).toEqual([]);
  });

  it("say where every Chinese word leads that two of their lines claim", () => {
    // 漫無目的 ends in a 的 of its own, which only the lines' 漫無目的的 may lose.
    const settled = new Set(SETTLED.flatMap(({ chinese }) => [sameChinese(chinese), loosely(chinese, "zh-TW")]));
    const elsewhere = new Set(
      [...coreWords().flatMap((word) => word.forms["zh-TW"]), ...OBJECT_WORDS.map((word) => word["zh-TW"])].map(sameChinese),
    );
    const claims = (forms: (chinese: string[]) => string[]) => {
      const byChinese = new Map<string, string[]>();
      for (const { english, chinese } of ROWS) {
        for (const key of new Set(forms(chinese).map(sameChinese))) {
          byChinese.set(key, [...(byChinese.get(key) ?? []), english]);
        }
      }
      return byChinese;
    };

    const first = claims((chinese) => chinese.slice(0, 1));
    const later = claims((chinese) => chinese.slice(1));
    const open = [
      ...[...first].filter(([, english]) => english.length > 1),
      ...[...later].filter(([key, english]) => english.length > 1 && !first.has(key)),
    ].filter(([key]) => !settled.has(key) && !elsewhere.has(key));

    expect(open.map(([chinese, english]) => `${chinese}: ${english.join(", ")}`)).toEqual([]);
  });
});

describe("every line, asked for", () => {
  it("answers its English with its Chinese, the first two ways of saying it", () => {
    const several = new Set(SEVERAL.map(({ english }) => normalizeTyped(english)));
    const wrong: string[] = [];

    for (const { english, chinese } of ROWS) {
      if (several.has(normalizeTyped(english))) continue;
      const answer = inChinese(english);
      if (answer !== chinese.slice(0, 2).join("；")) wrong.push(`${english}: ${answer}`);
    }

    expect(wrong).toEqual([]);
  });

  it("answers a word of several everyday meanings with all of them", () => {
    const wrong = SEVERAL.filter(
      ({ english, senses }) => inChinese(english) !== [...new Set(senses.map(([, chinese]) => chinese))].join("；"),
    );

    expect(wrong.map(({ english }) => english)).toEqual([]);
  });

  it("answers its Chinese with the English it was told to", () => {
    const wrong = SETTLED.filter(({ chinese, english }) => inEnglish(chinese) !== english);

    expect(wrong.map(({ chinese, english }) => `${chinese}: ${inEnglish(chinese)}, not ${english}`)).toEqual([]);
  });

  it("finds an English word for every Chinese one", () => {
    expect(ROWS.flatMap(({ chinese }) => chinese).filter((chinese) => !inEnglish(chinese))).toEqual([]);
  });
});

describe("what a reader types", () => {
  const network = vi.fn(async () => ({ ok: false, json: async () => ({}) }));

  beforeEach(() => {
    network.mockClear();
    vi.stubGlobal("fetch", network);
  });
  afterEach(() => vi.unstubAllGlobals());

  // Each of these was answered with slang, a slur or nothing before 2026-12-29.
  it.each([
    ["Korea", "韓國"], ["korea", "韓國"], ["Ukraine", "烏克蘭"], ["Spain", "西班牙"], ["India", "印度"],
    ["Taiwanese", "台灣人"], ["Russian", "俄羅斯人"], ["Tokyo", "東京"], ["Paris", "巴黎"],
    ["hypertension", "高血壓"], ["pacemaker", "心律調節器"], ["taxicab", "計程車"], ["pistachio", "開心果"],
    ["him", "他"],
  ])("%s is %s", (english, chinese) => {
    expect(inChinese(english)?.split("；")).toContain(chinese);
  });

  it("writes a name with its capital, however it was typed", () => {
    expect(lookupByHand("korea", { roles: taiwan })?.term).toBe("Korea");
    expect(lookupByHand("march", { roles: taiwan })?.term).toBe("March");
  });

  it("says a word's other everyday meaning too", () => {
    expect(inChinese("orange")).toBe("柳橙；橘色");
    expect(inChinese("cool")).toBe("涼快；酷");
    // A headword is one word: someone learning Chinese keeps the first.
    expect(lookupByHand("orange", { roles: england })).toMatchObject({ term: "柳橙", translation: "orange" });
  });

  it("finds a word by the form it was met in", () => {
    const formOf = Object.fromEntries(
      [
        "went", "made", "stepchildren", "feet", "stopped", "ranging", "uses", "saves", "happier", "formulae",
        "syllabi", "firemen", "panicking", "overtaken", "misheard", "colours", "travelling", "fibre",
        "recognisable",
      ].map((form) => [form, lookupByHand(form, { roles: taiwan })?.term]),
    );

    expect(formOf).toEqual({
      went: "go", made: "make", stepchildren: "stepchild", feet: "foot", stopped: "stop",
      ranging: "range", uses: "use", saves: "save", happier: "happy", formulae: "formula",
      syllabi: "syllabus", firemen: "fireman", panicking: "panic", overtaken: "overtake",
      misheard: "mishear", colours: "colour", travelling: "travel", fibre: "fiber",
      recognisable: "recognizable",
    });
  });

  it("does not take a verb's form for the noun", () => {
    expect(inChinese("park")).toBe("公園");
    expect(inChinese("parked")).toBe("停車");
    expect(inChinese("to park")).toBe("停車");
    expect(inChinese("aged")).not.toContain("年紀");
    // And "to go" is a phrase of its own before it is the verb.
    expect(inChinese("to go")).toBe("外帶");
  });

  it("gives someone learning English a word for the Chinese they typed", () => {
    expect(inEnglish("餐廳")).toBe("restaurant");
    expect(inEnglish("手錶")).toBe("watch");
    expect(inEnglish("酷")).toBe("cool");
    expect(inEnglish("韓國")).toBe("South Korea");
    expect(inEnglish("標記")).toBe("mark");
    expect(inEnglish("高血壓")).toBe("high blood pressure");
    // However the character is spelt.
    expect(inEnglish("臺灣")).toBe("Taiwan");
    expect(inEnglish("台灣")).toBe("Taiwan");
  });

  it("is answered from this server's own disk", async () => {
    for (const word of ["Korea", "orange", "went", "hypertension", "餐廳", "韓國"]) {
      expect((await lookupOffline(word, { roles: taiwan })).translationUnavailable, word).toBeFalsy();
    }

    expect(network).not.toHaveBeenCalled();
  });
});
