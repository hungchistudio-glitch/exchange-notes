import { afterEach, describe, expect, it } from "vitest";

import { sceneFor, type ShopWeather } from "@/lib/shop/atmosphere";
import { keptToday } from "@/lib/shop/keptToday";
import { eggIsWaiting, tellEgg, tellSky, tellWeather } from "@/lib/shop/soulSigns";
import { soulWorld, tellSouls } from "@/lib/yumi3d/souls/world";

/* What the app tells Yumi's living pieces (Chi, 2026-12-10: 跟著真實世界,
   跟著你學習): today's words by the reader's clock, the weather outside, the
   shop's own sky while the reader is there, and how far an egg has come. */

const weather = (condition: ShopWeather["condition"]) => ({ condition }) as ShopWeather;

afterEach(() => {
  tellEgg(null);
  tellSky(null);
  tellWeather(weather("clear"));
  tellSouls({ wordsToday: 0, word: null });
});

describe("today's words", () => {
  const now = new Date(2026, 11, 10, 9, 0);
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();

  it("counts from the reader's midnight, and keeps the latest in the language being learned", () => {
    const items = [
      { created_at: at(9, 23), word: "pomeriggio", word_language: "it", texts: {} },
      { created_at: at(10, 1), word: "sea", word_language: "en", texts: { it: "mare" } },
      { created_at: at(10, 8), word: "tree", word_language: "en", texts: {} },
      { created_at: null, word: "undated", word_language: "it", texts: {} },
    ];
    expect(keptToday(items, "it", now)).toMatchObject({ count: 2, word: "mare" });
    // Each in its own language, for the parrot's tail.
    expect(keptToday([...items, { created_at: at(10, 7), word: "海", word_language: "ja", texts: {} }, { created_at: at(10, 7), word: "?", word_language: null }], "it", now).tongues).toEqual({ en: 2, ja: 1 });
    // A day without words: none counted, and the last one kept stays in the locket.
    expect(keptToday(items.slice(0, 1), "it", now)).toMatchObject({ count: 0, word: "pomeriggio" });
    expect(keptToday([], "it", now)).toEqual({ count: 0, word: null, tongues: {} });
  });
});

describe("the sky", () => {
  it("is the real one, except the shop's own while the reader is there", () => {
    tellWeather(weather("rain"));
    expect(soulWorld()).toMatchObject({ rain: 0.8, snow: 0 });
    tellSky(sceneFor("snow", null, new Date(2026, 11, 10, 12)));
    expect(soulWorld()).toMatchObject({ rain: 0, snow: 1 });
    // The real weather read again while the reader is there does not stop the snow.
    tellWeather(weather("storm"));
    expect(soulWorld()).toMatchObject({ rain: 0, snow: 1 });
    tellSky(null);
    expect(soulWorld()).toMatchObject({ rain: 1, snow: 0 });
    // A cloudy or foggy day is a dry one.
    tellWeather(weather("fog"));
    expect(soulWorld()).toMatchObject({ rain: 0, snow: 0 });
  });
});

describe("an egg", () => {
  it("warms with its words, and is asked after only while it needs more", () => {
    tellEgg({ id: "e", words: 9, needed: 27, tone: "#8f7be8" });
    expect(soulWorld()).toMatchObject({ egg: 1 / 3, eggTone: "#8f7be8", eggVoice: null });
    expect(eggIsWaiting()).toBe(true);
    tellEgg({ id: "e", words: 27, needed: 27, tone: "#8f7be8", voice: "chatter" });
    expect(soulWorld()).toMatchObject({ egg: 1, eggVoice: "chatter" });
    expect(eggIsWaiting()).toBe(false);
    tellEgg(null);
    expect(soulWorld()).toMatchObject({ egg: 0, eggTone: null, eggVoice: null });
    expect(eggIsWaiting()).toBe(false);
  });
});
