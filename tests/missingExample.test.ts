import { describe, expect, it } from "vitest";

import {
  lacksExample,
  languagesWithoutExample,
  type ExampleSides,
} from "@/lib/vocabulary/missingExample";

/*
 * Which kept words the background fill asks a sentence for (Chi, 2026-12-30:
 * AI 有空時，替沒有例句的字補上例句). A word let through by mistake costs a
 * request, or puts a sentence where the reader wanted none.
 */

const kept = (over: Partial<ExampleSides> = {}): ExampleSides => ({
  word: "lamp",
  word_language: "en",
  translation_language: "zh-TW",
  texts: { en: "lamp", "zh-TW": "檯燈" },
  examples: {},
  example_sentence: null,
  translated_example: null,
  ...over,
});

describe("a kept word that has no example", () => {
  it("is one with both its sides and a sentence on neither", () => {
    expect(lacksExample(kept())).toBe(true);
    expect(lacksExample(kept({ example_sentence: " ", translated_example: "" }))).toBe(true);
  });

  it.each([
    ["it has one on either side", { examples: { en: "The lamp is on." } }],
    ["it has one in the other language", { examples: { "zh-TW": "檯燈開著。" } }],
    ["it was kept before a sentence had a language", { example_sentence: "The lamp is on." }],
    ["its meaning is not there yet", { texts: { en: "lamp" } }],
    ["its meaning is blank", { texts: { en: "lamp", "zh-TW": " " } }],
    ["it is a sentence itself", { word: "I will be a little late today.", texts: { en: "I will be a little late today.", "zh-TW": "我今天會晚一點到。" } }],
  ])("is not one where %s", (_, over) => {
    expect(lacksExample(kept(over as Partial<ExampleSides>))).toBe(false);
  });

  it("is not one whose reader took the sentence out", () => {
    expect(lacksExample(kept({ examples: { en: "", "zh-TW": "" } }))).toBe(false);
    expect(lacksExample(kept({ examples: { en: "" } }))).toBe(false);
  });

  it("is still one where a third language has a sentence: the card shows its own two", () => {
    expect(lacksExample(kept({ examples: { fr: "La lampe est allumée." } }))).toBe(true);
  });
});

describe("the languages a sentence is asked for in", () => {
  it("are those the word is known in and has none, never one the reader emptied", () => {
    expect(
      languagesWithoutExample({
        texts: { en: "lamp", "zh-TW": "檯燈", fr: "lampe", it: "lampada", ja: " " },
        examples: { fr: "La lampe est allumée.", it: "" },
      }),
    ).toEqual(["en", "zh-TW"]);
  });
});
