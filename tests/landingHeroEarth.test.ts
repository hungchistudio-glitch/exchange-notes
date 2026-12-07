import { describe, expect, it } from "vitest";

import {
  LANGUAGE_PLACES,
  lightOnStrip,
  longitudeOnStrip,
  moonSky,
  readerPlace,
  stripLight,
  sunAt,
  sunSky,
  tideAt,
} from "@/components/landing/heroEarth";
import { TITLE_WORDS } from "@/components/landing/heroWords";

const taipei = { lat: 25.03, lon: 121.56 };

describe("the real sky over the title (heroEarth.ts)", () => {
  it("puts the sun over the equator at the equinox and the tropic at the solstice", () => {
    expect(Math.abs(sunSky(new Date("2026-03-20T14:46:00Z")).dec)).toBeLessThan(0.3);
    expect(sunSky(new Date("2026-06-21T08:24:00Z")).dec).toBeCloseTo(23.44, 1);
    expect(sunSky(new Date("2026-12-21T20:50:00Z")).dec).toBeCloseTo(-23.44, 1);
  });

  it("has the sun high in the south at Taipei's noon and under the horizon at midnight", () => {
    // 12:00 in Taipei (UTC+8), 6 December: about 90 − 25 − 22.5 degrees up.
    const noon = sunAt(new Date("2026-12-06T04:00:00Z"), taipei);
    expect(noon.altitude).toBeGreaterThan(39);
    expect(noon.altitude).toBeLessThan(44);
    expect(Math.abs(noon.azimuth - 180)).toBeLessThan(12);
    expect(sunAt(new Date("2026-12-06T16:00:00Z"), taipei).altitude).toBeLessThan(-40);
    // The afternoon sun is in the west.
    expect(sunAt(new Date("2026-12-06T08:00:00Z"), taipei).azimuth).toBeGreaterThan(200);
  });

  it("lights the whole strip at noon, none of it at midnight, and the west side last in the evening", () => {
    const noon = stripLight(new Date("2026-12-06T04:00:00Z"), taipei);
    for (const x of [0, 0.25, 0.5, 0.75, 1]) expect(lightOnStrip(noon, x)).toBeGreaterThan(0);
    const midnight = stripLight(new Date("2026-12-06T16:00:00Z"), taipei);
    for (const x of [0, 0.5, 1]) expect(lightOnStrip(midnight, x)).toBeLessThan(0);
    // 18:30: night over Taipei, still day 40 degrees to its west.
    const evening = stripLight(new Date("2026-12-06T10:30:00Z"), taipei);
    expect(lightOnStrip(evening, 0)).toBeGreaterThan(0);
    expect(lightOnStrip(evening, 1)).toBeLessThan(0);
    expect(longitudeOnStrip(taipei, 0)).toBeCloseTo(81.56, 1);
    expect(longitudeOnStrip(taipei, 1)).toBeCloseTo(161.56, 1);
    // From mid-morning to early afternoon in December, the whole title is in daylight.
    for (const hour of ["02:00", "04:00", "05:30"]) {
      const strip = stripLight(new Date(`2026-12-06T${hour}:00Z`), taipei);
      expect(lightOnStrip(strip, 0)).toBeGreaterThan(0);
      expect(lightOnStrip(strip, 1)).toBeGreaterThan(0);
    }
  });

  it("swings the tide widest at full and new moon, least at the quarters", () => {
    // Full moon 3 January 2026, new moon 18 January, first quarter 26 January.
    expect(tideAt(new Date("2026-01-03T10:03:00Z"), 121.56).range).toBeGreaterThan(0.95);
    expect(tideAt(new Date("2026-01-18T19:52:00Z"), 121.56).range).toBeGreaterThan(0.95);
    expect(tideAt(new Date("2026-01-26T04:47:00Z"), 121.56).range).toBeLessThan(0.45);
    // The moon's longitude runs about 13 degrees a day.
    const a = moonSky(new Date("2026-01-03T00:00:00Z")).lon;
    const b = moonSky(new Date("2026-01-04T00:00:00Z")).lon;
    expect(((b - a + 360) % 360)).toBeGreaterThan(11);
    expect(((b - a + 360) % 360)).toBeLessThan(16);
  });

  it("rises and falls twice in a lunar day", () => {
    const start = new Date("2026-12-06T00:00:00Z").getTime();
    let turns = 0;
    let before = tideAt(new Date(start), 121.56).level;
    let rising = tideAt(new Date(start + 600_000), 121.56).level > before;
    for (let m = 10; m <= 24 * 60 + 50; m += 10) {
      const now = tideAt(new Date(start + m * 60_000), 121.56).level;
      const up = now > before;
      if (up !== rising) turns += 1;
      rising = up;
      before = now;
      expect(now).toBeGreaterThanOrEqual(0);
      expect(now).toBeLessThanOrEqual(1);
    }
    // Two highs and two lows.
    expect(turns).toBe(4);
  });

  it("finds the reader by time zone, or by the offset's longitude", () => {
    expect(readerPlace("Asia/Taipei", 480)).toEqual(taipei);
    expect(readerPlace("Etc/Unknown", 330)).toEqual({ lat: 30, lon: 82.5 });
    expect(readerPlace(undefined, -300).lon).toBe(-75);
  });

  it("has a place and a colour for every language of the title's word", () => {
    for (const { lang } of Object.values(TITLE_WORDS)) {
      expect(LANGUAGE_PLACES[lang]?.colour).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
