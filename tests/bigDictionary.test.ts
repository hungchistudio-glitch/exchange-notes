import { afterEach, describe, expect, it, vi } from "vitest";

import { toTraditional } from "@/lib/chinese/toTraditional";
import { chineseInCedict, englishInCedict, headwordOf } from "@/lib/vocabulary/ccCedict";
import { lookupOffline } from "@/lib/vocabulary/offlineLookup";

/*
 * CC-CEDICT, asked last (Chi, 2026-12-29: 表外的字若答案太冷僻就不顯示). A
 * Chinese dictionary turned round names an English word by whichever entry
 * happened to mention it: slang, a slur, a character nobody writes. So it
 * answers a typed English word only with a Chinese one it explains by that
 * very word and nothing else, and says nothing otherwise.
 */

const taiwan = { learning: "en", support: "zh-TW", native: "zh-TW" } as const;
const england = { learning: "zh-TW", support: "en", native: "en" } as const;
const nobody = async () => null;

const typedEnglish = async (word: string) => lookupOffline(word, { source: "en", roles: taiwan }, nobody);

describe("an English word that only CC-CEDICT has", () => {
  it("is answered where the dictionary explains a Chinese word by it alone", () => {
    expect(englishInCedict("minim")?.chinese).toBe("二分音符");
    // A name is typed with its capital: "phoenix" is not asking for the constellation.
    expect(englishInCedict("Mitsubishi")?.chinese).toBe("三菱");
    expect(englishInCedict("mitsubishi")).toBeNull();
  });

  it("is not answered with a word that is only used about it, or is a slur, or is not everyday", async () => {
    for (const word of ["bimbo", "kerfuffle", "qwertyuiop"]) {
      expect((await typedEnglish(word)).translationUnavailable, word).toBe(true);
    }
  });

  it("is shown in Traditional characters", async () => {
    const { translation } = await typedEnglish("minim");
    expect(toTraditional(translation)).toBe(translation);
  });
});

/* Until 2026-12-30 each came with "Today I learned the word …", which was then
   kept with it, and the word was sent to another dictionary on the way. */
describe("an answer without the AI", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["minim", { source: "en", roles: taiwan } as const],
    ["二分音符", { source: "zh-TW", roles: england } as const],
    ["kerfuffle", { source: "en", roles: taiwan } as const],
  ])("has no example sentence, and asks no one for one: %s", async (word, context) => {
    const network = vi.fn();
    vi.stubGlobal("fetch", network);

    expect(await lookupOffline(word, context, nobody)).toMatchObject({ termExample: "", translationExample: "" });
    expect(network).not.toHaveBeenCalled();
  });
});

describe("a Chinese word that only CC-CEDICT has", () => {
  it("is explained in English", () => {
    expect(chineseInCedict("二分音符")?.english).toMatch(/minim/i);
    expect(chineseInCedict("這不是一個詞")).toBeNull();
  });

  it("gives someone learning English a word, not a definition", () => {
    // A headword is something to keep and to say: nothing with a note in it.
    expect(headwordOf("Reykjavik, capital of Iceland")).toBe("Reykjavik");
    expect(headwordOf("used in 骯髒")).toBeNull();
    expect(headwordOf("variant of 臺")).toBeNull();
  });

  it("is what someone learning Chinese sees, with its explanation", async () => {
    expect(await lookupOffline("二分音符", { source: "zh-TW", roles: england }, nobody)).toMatchObject({
      term: "二分音符", termLanguage: "zh-TW", translation: "minim", translationLanguage: "en",
    });
  });
});
