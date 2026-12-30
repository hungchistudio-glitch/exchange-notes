import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OBJECT_WORDS } from "@/lib/vision/objectLexicon";
import { findCoreWord } from "@/lib/vocabulary/coreLexicon";
import { lookupOffline } from "@/lib/vocabulary/offlineLookup";

/*
 * 2026-12-29: between English and Chinese the offline dictionary answered
 * "dog" with 汪星人, "cat" with 哈基米, "cup" with 拔火罐 and "spoon" with
 * 三號木桿, and 貓 typed in Chinese with "modem". The four hundred everyday
 * things written out by hand (lib/vision/objectLexicon.ts) were skipped for
 * exactly this pair, and what answered was a Chinese dictionary turned round.
 *
 * It is not only what a reader gets when the model is out: it is what every
 * lookup shows for the moment before the model answers.
 */

const taiwan = { learning: "en", support: "zh-TW", native: "zh-TW" } as const;
const england = { learning: "zh-TW", support: "en", native: "en" } as const;
const nobody = async () => null;
const network = vi.fn(async () => ({ ok: false, json: async () => ({}) }));

beforeEach(() => {
  network.mockClear();
  vi.stubGlobal("fetch", network);
});

afterEach(() => vi.unstubAllGlobals());

describe("an everyday thing, looked up between English and Chinese with no model", () => {
  /*
   * Since the wider dictionary (2026-12-29) a card may say a second everyday
   * meaning after the first (orange: 柳橙；橘色), and three Chinese words lead
   * to the English a reader means by them and not to the camera's.
   */
  const LEADS_ELSEWHERE: Record<string, string> = { 餐廳: "restaurant", 手錶: "watch", 開關: "switch" };

  it("is called by its own name, whichever side was typed and whoever is asking", async () => {
    const wrong: string[] = [];

    for (const thing of OBJECT_WORDS) {
      // The built-in dictionary goes first; its card stands where it has one.
      const chinese = [thing["zh-TW"], findCoreWord(thing.en, "en")?.forms["zh-TW"][0]];
      const english = [
        LEADS_ELSEWHERE[thing["zh-TW"]] ?? thing.en,
        findCoreWord(thing["zh-TW"], "zh-TW")?.forms.en[0],
      ];

      const typedEnglish = await lookupOffline(thing.en, { source: "en", roles: taiwan }, nobody);
      const typedChinese = await lookupOffline(thing["zh-TW"], { source: "zh-TW", roles: england }, nobody);

      if (!typedEnglish.translation.split("；").some((name) => chinese.includes(name))) {
        wrong.push(`${thing.en}: ${typedEnglish.translation}, not ${chinese}`);
      }
      if (!english.includes(typedChinese.translation)) {
        wrong.push(`${thing["zh-TW"]}: ${typedChinese.translation}, not ${english}`);
      }
    }

    expect(wrong).toEqual([]);
    expect(OBJECT_WORDS.length).toBeGreaterThan(400);
  });

  it("leads in the language being learnt, though the other was typed", async () => {
    // A Chinese speaker learning English types what they want to be able to say.
    expect(await lookupOffline("貓", { source: null, roles: taiwan }, nobody)).toMatchObject({
      term: "cat", termLanguage: "en", translation: "貓", translationLanguage: "zh-TW",
    });
    expect(await lookupOffline("dog", { source: null, roles: england }, nobody)).toMatchObject({
      term: "狗", termLanguage: "zh-TW", translation: "dog", translationLanguage: "en",
    });
  });

  it("knows more than one of them", async () => {
    expect(await lookupOffline("dogs", { source: null, roles: taiwan }, nobody)).toMatchObject({ term: "dog", translation: "狗" });
  });

  it("is answered without the network, because the preview shows it at once", async () => {
    for (const word of ["dog", "window", "chair", "門", "湯"]) {
      await lookupOffline(word, { source: null, roles: taiwan }, nobody);
    }

    expect(network).not.toHaveBeenCalled();
  });

  it("does not take an English word for another language's thing", async () => {
    // "chat" is a cat in French, and this reader has nothing to do with French.
    const entry = await lookupOffline("chat", { source: null, roles: taiwan }, nobody);

    expect(entry.termLanguage).toBe("en");
    expect(entry.translation).not.toBe("貓");
  });

  it("still leaves the rest to the big dictionary", async () => {
    // On none of the lists written by hand, and what CC-CEDICT explains 二分音符 by.
    expect((await lookupOffline("minim", { source: "en", roles: taiwan }, nobody)).translation).toBe("二分音符");
  });
});
