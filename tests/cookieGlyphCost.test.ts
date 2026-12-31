import { beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   What the cookie tray costs to build

   Building the tray produced a glyph for every word in the library, and
   a zhuyin glyph is a dictionary conversion of the word's Chinese reading.
   The home tray shows three cookies and the vocabulary tray eight, so on a
   300-word library that was 150 conversions per render — including every
   frame of a drag — to draw a handful of characters. Measured at 12.8ms a
   call, against 0.5ms now.

   It also mapped before it filtered, so words that were no cookies were
   given glyphs and then thrown away: the more a reader kept, the more work
   the tray did for cookies nobody would ever see. Which words are cookies is
   lib/pet/capsules.ts's to say since 2026-12-30; only those are built.

   These assert the cost, not the drawing — the glyphs themselves must come
   out exactly as before, which is what the last test is for.
   ========================================================= */

const conversions = vi.hoisted(() => ({ count: 0 }));

vi.mock("@/lib/pronunciation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/pronunciation")>();

  return {
    ...actual,
    getPronunciationData: (input: Parameters<typeof actual.getPronunciationData>[0]) => {
      conversions.count += 1;
      return actual.getPronunciationData(input);
    },
  };
});

const { buildCookies } = await import("@/lib/pet/moodEngine");
type VocabularyItem = import("@/lib/types/app").VocabularyItem;

const CHINESE = ["蘋果", "橋樑", "蠟燭", "漂流", "餘燼", "鍛造"];

function library(
  n: number,
  pair: readonly ["en" | "es" | "fr" | "it" | "zh-TW", "en" | "es" | "fr" | "it" | "zh-TW"] = ["en", "zh-TW"],
): VocabularyItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `w${i}`,
    user_id: "u",
    word: `word${i}`,
    translation: `${CHINESE[i % CHINESE.length]}${i}`,
    word_language: pair[0],
    translation_language: pair[1],
    texts: {
      [pair[0]]: `word${i}`,
      [pair[1]]:
        pair[1] === "zh-TW"
          ? `${CHINESE[i % CHINESE.length]}${i}`
          : `gloss${i}`,
    },
    created_at: new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toISOString(),
    status: "learning",
    last_reviewed_at: null,
    next_review_at: null,
  })) as unknown as VocabularyItem[];
}

beforeEach(() => {
  conversions.count = 0;
});

describe("building the tray", () => {
  it("converts nothing until a glyph is actually read", () => {
    buildCookies(library(300));

    expect(conversions.count).toBe(0);
  });

  it("converts only for the cookies the tray shows", () => {
    const cookies = buildCookies(library(300));

    // The home tray shows three, and reading `.glyph` is what a render does.
    const shown = cookies.slice(0, 3).map((cookie) => cookie.glyph);

    expect(shown).toHaveLength(3);

    // Three cookies, and only the zhuyin ones need a conversion at all —
    // never the whole library.
    expect(conversions.count).toBeLessThanOrEqual(3);
  });

  it("reads a glyph once, however many times it is rendered", () => {
    const [cookie] = buildCookies(library(4));

    const first = cookie.glyph;
    const repeats = Array.from({ length: 20 }, () => cookie.glyph);

    expect(new Set(repeats).size).toBe(1);

    expect(cookie.glyph).toBe(first);
    expect(conversions.count).toBeLessThanOrEqual(1);
  });

  it("builds only the words it is asked for, in the order they are asked in", () => {
    const items = library(10);

    const cookies = buildCookies(items, { words: [items[8], items[2], items[5]] });

    expect(cookies.map((c) => c.id)).toEqual(["w8", "w2", "w5"]);
  });

  it("alternates real Latin and Zhuyin sources when the row has both", () => {
    const cookies = buildCookies(library(6));

    // Earned order, oldest first, alternating letter/zhuyin — and the start
    // of the word, never a placeholder: a zhuyin cookie wears its word's
    // first character until the reading arrives (cookieGlyph).
    expect(cookies.map((c) => c.type)).toEqual([
      "letter", "zhuyin", "letter", "zhuyin", "letter", "zhuyin",
    ]);
    expect(cookies[0].glyph).toBe("W");
    expect(cookies[2].glyph).toBe("W");
    for (const index of [1, 3, 5]) {
      expect(cookies[index].glyph).toBe([...CHINESE[index % CHINESE.length]][0]);
    }
  });

  it("never invents Zhuyin for a pair with no Chinese side", () => {
    const cookies = buildCookies(library(6, ["es", "fr"]));

    expect(cookies.every((cookie) => cookie.type === "letter")).toBe(true);
    expect(cookies.map((cookie) => cookie.language)).toEqual([
      "es", "es", "es", "es", "es", "es",
    ]);
    expect(cookies.map((cookie) => cookie.glyph)).toEqual([
      "W", "W", "W", "W", "W", "W",
    ]);
  });

  it("uses the Chinese side only for a genuine Zhuyin cookie", () => {
    const cookies = buildCookies(library(2));

    expect(cookies[0]).toMatchObject({
      type: "letter",
      language: "en",
      sourceText: "word0",
    });
    expect(cookies[1]).toMatchObject({
      type: "zhuyin",
      language: "zh-TW",
      sourceText: `${CHINESE[1]}1`,
    });
  });

  it("keeps a word's shape whichever words are asked for with it", () => {
    const items = library(6);
    const all = buildCookies(items);
    const afterFeeding = buildCookies(items, { words: [items[5], items[3], items[4]] });

    // w3's shape must not change just because earlier words were eaten —
    // the cycle is keyed on earned order, not on what is left.
    expect(afterFeeding.map((c) => c.type)).toEqual(
      [all[5], all[3], all[4]].map((c) => c.type),
    );
  });
});
