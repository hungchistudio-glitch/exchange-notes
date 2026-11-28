import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { comprehension } from "@/lib/discover/comprehension";
import { clearLaserScan, meaningNearby, requestLaserScan, subscribeLaserScan } from "@/lib/discover/laserScan";
import { SEED_GLYPHS, createNewsWind, frontAt, frontProgress, glyphPool, letterTargets, puffAt, timeAtFront, windAt, withAlpha } from "@/lib/discover/newsWind";
import { prepareNewsWind, takeFullArrival } from "@/lib/discover/newsWindDay";
import { cityOf, greatCircle, project, receiverPlace, signalsOf } from "@/lib/discover/signalSources";
import { PLATES, coasts, densify, landDots, onLand, subsolar } from "@/lib/discover/worldOutline";
import type { DailyNewsCard } from "@/lib/types/dailyNews";

/* =========================================================
   The news page (Chi, 2026-11-28): a wind of today's letters that the page
   condenses out of, the Yumi logo dropped in last, a comprehension
   scanner on every story, a laser scan for a held word, and the map of
   where today's signals come from.
   ========================================================= */

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("the wind", () => {
  it("blows today's letters once they are known, every script before", () => {
    expect(glyphPool("")).toEqual(Array.from(SEED_GLYPHS));
    const pool = glyphPool("Hoor Al Qasimi Named Curator of 2028 Venice Biennale!");
    expect(pool).not.toContain(" ");
    expect(pool).not.toContain("!");
    expect(pool.slice(0, 4)).toEqual(["H", "o", "o", "r"]);
  });

  it("blows left to right behind its front, with swirls in it, and is still ahead of it", () => {
    // Two seconds in, the front is past a phone's width: wind everywhere.
    for (const [x, y] of [[0, 0], [200, 400], [390, 844]] as const) {
      expect(windAt(x, y, 2, 390, 844).vx).toBeGreaterThan(0);
    }
    expect(windAt(100, 100, 2, 390, 844)).not.toEqual(windAt(100, 300, 2, 390, 844));
    // At the start the front has not reached the right edge.
    expect(windAt(390, 400, 0, 390, 844).strength).toBeLessThan(0.05);
  });

  it("blows in puffs, lulls between surges, never dead calm", () => {
    const samples = Array.from({ length: 200 }, (_, i) => puffAt(i * 0.02));
    expect(Math.min(...samples)).toBeGreaterThanOrEqual(0.35);
    expect(Math.max(...samples) / Math.min(...samples)).toBeGreaterThan(1.8);
  });

  it("sends its front across in two surges, and knows when it reaches a place", () => {
    expect(frontProgress(0)).toBe(0);
    expect(frontProgress(1)).toBeCloseTo(1, 6);
    // It only ever moves forward, quickest a quarter and three quarters of the way.
    for (let i = 1; i <= 100; i += 1) expect(frontProgress(i / 100)).toBeGreaterThanOrEqual(frontProgress((i - 1) / 100));
    const rate = (tau: number) => (frontProgress(tau + 0.005) - frontProgress(tau - 0.005)) / 0.01;
    expect(rate(0.25)).toBeGreaterThan(rate(0.5) * 2);
    expect(rate(0.75)).toBeGreaterThan(rate(0.5) * 2);
    const plan = { start: 1000, duration: 740, tilt: 0.35, from: -40, to: 720 };
    expect(frontAt(plan, 999)).toBeNull();
    expect(frontAt(plan, 1000)).toBe(-40);
    // A card's corner at F = 200 is reached when the front says it is there.
    const at = timeAtFront(plan, 200);
    expect(frontAt(plan, at)).toBeCloseTo(200, 1);
    expect(timeAtFront(plan, -500)).toBe(1000);
    expect(timeAtFront(plan, 5000)).toBe(1740);
  });

  it("carries letters while it loads, sweeps, sheds the page's letters, and clears", async () => {
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", { value: 390 });
    Object.defineProperty(canvas, "clientHeight", { value: 844 });
    let n = 0;
    const wind = createNewsWind(canvas, { cosmic: false, budget: 60, glyphs: () => ["a", "b"], random: () => ((n = (n * 9301 + 49297) % 233280) / 233280) });
    wind.blow();
    let now = 1000;
    for (let i = 0; i < 30; i += 1) wind.step((now += 16));
    expect(wind.count()).toBeGreaterThan(10);
    expect(wind.count()).toBeLessThanOrEqual(60);

    const plan = { start: now, duration: 400, tilt: 0.35, from: -40, to: 390 + 0.35 * 844 + 40 };
    wind.sweep(plan, "rgb(243, 239, 232)");
    const fronts: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      wind.step((now += 16));
      fronts.push(wind.front(now) ?? NaN);
    }
    expect(fronts.every((f, i) => i === 0 || f >= fronts[i - 1])).toBe(true);
    const before = wind.count();
    const letters = Array.from({ length: 6 }, (_, i) => ({ x: 40 + i * 20, y: 300, char: "N", font: "700 30px serif", size: 30, color: "rgb(0, 0, 0)" }));
    wind.shed(letters, now + 1, 34);
    wind.step((now += 16));
    expect(wind.count()).toBeGreaterThanOrEqual(before);
    for (let i = 0; i < 30; i += 1) wind.step((now += 16));
    expect(wind.front(now)).toBeNull();

    let cleared = false;
    void wind.clear(200).then(() => { cleared = true; });
    for (let i = 0; i < 20; i += 1) wind.step((now += 16));
    await Promise.resolve();
    expect(cleared).toBe(true);
    expect(wind.count()).toBe(0);
  });

  it("lays the page's own colour over the cut at any alpha", () => {
    expect(withAlpha("rgb(243, 239, 232)", 0.5)).toBe("rgba(243, 239, 232, 0.5)");
    expect(withAlpha("rgba(11, 18, 24, 1)", 0)).toBe("rgba(11, 18, 24, 0)");
  });

  it("gives a place only to letters that can be seen, not past a line clamp", () => {
    const block = document.createElement("p");
    const text = document.createElement("span");
    text.textContent = "Venice Biennale";
    block.appendChild(text);
    document.body.appendChild(block);
    // The block clamps to one line; the second word wraps below it.
    vi.spyOn(window, "getComputedStyle").mockImplementation((element) => ({
      fontSize: "20px", fontWeight: "700", fontStyle: "normal", fontFamily: "serif", color: "rgb(0, 0, 0)",
      overflowX: element === block ? "hidden" : "visible", overflowY: element === block ? "hidden" : "visible",
      getPropertyValue: () => "",
    }) as unknown as CSSStyleDeclaration);
    block.getBoundingClientRect = () => new DOMRect(0, 100, 300, 26);
    text.getBoundingClientRect = () => new DOMRect(0, 100, 300, 52);
    let calls = 0;
    // jsdom lays nothing out: where each letter would be drawn, by hand.
    const had = Object.getOwnPropertyDescriptor(Range.prototype, "getBoundingClientRect");
    Range.prototype.getBoundingClientRect = () => {
      const index = calls++;
      // "Venice" on the first line, "Biennale" on the second.
      return index < 6 ? new DOMRect(index * 12, 100, 11, 26) : new DOMRect((index - 6) * 12, 126, 11, 26);
    };
    try {
      const targets = letterTargets([text], 100, 844);
      expect(targets.map((target) => target.char).join("")).toBe("Venice");
    } finally {
      if (had) Object.defineProperty(Range.prototype, "getBoundingClientRect", had);
      else delete (Range.prototype as { getBoundingClientRect?: unknown }).getBoundingClientRect;
      block.remove();
    }
  });
});

describe("the day's full arrival", () => {
  beforeEach(() => window.localStorage.clear());

  it("plays in full once a day, and a short gust after", () => {
    const morning = new Date(2026, 10, 28, 8, 0);
    expect(takeFullArrival(morning)).toBe(true);
    // React's double mount asks again at once: the same answer.
    expect(takeFullArrival(new Date(morning.getTime() + 10))).toBe(true);
    expect(takeFullArrival(new Date(morning.getTime() + 60_000))).toBe(false);
    expect(takeFullArrival(new Date(2026, 10, 29, 8, 0))).toBe(true);
  });

  it("keeps each page's own day: the news page's full arrival leaves the Listen page's", () => {
    const morning = new Date(2026, 10, 28, 8, 0);
    expect(takeFullArrival(morning, "news")).toBe(true);
    expect(takeFullArrival(new Date(morning.getTime() + 5), "listen")).toBe(true);
    expect(takeFullArrival(new Date(morning.getTime() + 60_000), "news")).toBe(false);
    expect(takeFullArrival(new Date(morning.getTime() + 60_000), "listen")).toBe(false);
  });

  it("hides the page under the wind, and nothing under reduced motion", () => {
    const stage = document.createElement("div");
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    prepareNewsWind(stage);
    expect(stage.getAttribute("data-news-wind")).toBe("gust");

    const still = document.createElement("div");
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    prepareNewsWind(still);
    expect(still.hasAttribute("data-news-wind")).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe("the comprehension scanner", () => {
  it("counts a story's key words found in the library, not its little words", () => {
    const text = "The festival opens with a new exhibition about water";
    // "festival" and "water" are kept words.
    const ranges = [{ start: 4, end: 12 }, { start: 47, end: 52 }];
    const reading = comprehension(text, "en-US", "en", ranges);
    expect(reading.total).toBe(4); // festival, opens, exhibition, water
    expect(reading.known).toBe(2);
    expect(reading.percent).toBe(50);
    expect(reading.fresh[0]).toBe("exhibition");
  });

  it("reads Chinese by the characters that carry meaning", () => {
    const reading = comprehension("台灣公布風電計畫。", "zh-TW", "zh-TW", [{ start: 0, end: 2 }]);
    expect(reading.total).toBe(8);
    expect(reading.known).toBe(2);
    expect(reading.percent).toBe(25);
  });
});

describe("the laser scan", () => {
  const rect = new DOMRect(10, 200, 60, 20);

  it("is the plain lookup where nothing draws it", () => {
    expect(requestLaserScan({ word: "swamped", rect, language: "en", meaningLanguage: "zh-TW" })).toBe(false);
    const stop = subscribeLaserScan(() => {});
    expect(requestLaserScan({ word: "swamped", rect, language: "en", meaningLanguage: "zh-TW" })).toBe(true);
    clearLaserScan();
    stop();
  });

  it("means what the reader's library says first, then the story's own word list", () => {
    const request = {
      word: "Curator",
      rect,
      language: "en" as const,
      meaningLanguage: "zh-TW" as const,
      storyWords: [{ texts: { en: "curator", "zh-TW": "策展人（本則）" }, partOfSpeech: "noun", examples: {} }],
    };
    expect(meaningNearby(request, [])).toEqual({ meaning: "策展人（本則）", partOfSpeech: "noun", source: "story" });
    const library = [{ word: "curator", word_language: "en" as const, translation: "策展人", texts: { en: "curator", "zh-TW": "策展人" }, part_of_speech: "noun" }];
    expect(meaningNearby(request, library)).toEqual({ meaning: "策展人", partOfSpeech: "noun", source: "library" });
    expect(meaningNearby({ ...request, word: "biennale", storyWords: [] }, library)).toBeNull();
  });
});

describe("the signal map", () => {
  const card = (sourceName: string, category = "world") => ({ sourceName, category }) as DailyNewsCard;

  it("places each story where its newsroom is", () => {
    expect(cityOf(card("The Guardian"))).toBe("london");
    expect(cityOf(card("Focus Taiwan", "taiwan"))).toBe("taipei");
    expect(cityOf(card("The Japan Times"))).toBe("tokyo");
    expect(cityOf(card("The Korea Herald"))).toBe("seoul");
    expect(cityOf(card("ARTnews"))).toBe("newYork");
    expect(cityOf(card("FashionUnited"))).toBe("amsterdam");
    expect(cityOf(card("Somewhere New", "japan"))).toBe("tokyo");
  });

  it("gathers today's stories by city, busiest first", () => {
    const signals = signalsOf([card("The Guardian"), card("Focus Taiwan"), card("The Guardian"), card("Vogue")]);
    expect(signals.map((signal) => [signal.city, signal.cards.length])).toEqual([["london", 2], ["taipei", 1], ["newYork", 1]]);
  });

  it("draws the front of the globe and runs arcs end to end", () => {
    expect(project(0, 0, 0, 0)).toMatchObject({ x: 0, y: -0, front: true });
    expect(project(0, 180, 0, 0).front).toBe(false);
    const arc = greatCircle({ lat: 51.51, lon: -0.13 }, { lat: 25.03, lon: 121.56 }, 10);
    expect(arc).toHaveLength(11);
    expect(arc[0].lat).toBeCloseTo(51.51, 1);
    expect(arc[10].lon).toBeCloseTo(121.56, 1);
    expect(receiverPlace("Asia/Taipei")).toEqual({ lat: 25.03, lon: 121.56 });
    expect(receiverPlace("Pacific/Nowhere", -540).lon).toBe(135);
  });
});

describe("the world on the globe", () => {
  it("puts today's newsrooms on land and the seas between them in water", () => {
    for (const [lon, lat] of [[121.5, 24.5], [-0.1, 51.5], [139.7, 35.7], [127, 37.5], [-74.2, 41], [4.9, 52.4]]) {
      expect(onLand(lon, lat)).toBe(true);
    }
    for (const [lon, lat] of [[-30, 30], [-150, 0], [75, -20], [18, 35], [34, 43], [51, 42], [114, 15]]) {
      expect(onLand(lon, lat)).toBe(false);
    }
  });

  it("draws the land as dots, the coasts and the plates bent to the globe", () => {
    const dots = landDots(2.6);
    expect(dots.length).toBeGreaterThan(1200);
    expect(dots.length).toBeLessThan(2600);
    expect(coasts().length).toBeGreaterThan(20);
    const ridge = densify(PLATES[0], 2);
    for (let i = 1; i < ridge.length; i += 1) {
      expect(Math.abs(ridge[i][0] - ridge[i - 1][0])).toBeLessThanOrEqual(2.0001);
      expect(Math.abs(ridge[i][1] - ridge[i - 1][1])).toBeLessThanOrEqual(2.0001);
    }
  });

  it("knows where the sun is, for the night side", () => {
    const june = subsolar(new Date("2026-06-21T12:00:00Z"));
    expect(june.lat).toBeCloseTo(23.44, 0);
    expect(june.lon).toBeCloseTo(0, 0);
    const december = subsolar(new Date("2026-12-21T18:00:00Z"));
    expect(december.lat).toBeCloseTo(-23.44, 0);
    expect(december.lon).toBeCloseTo(-90, 0);
  });
});
