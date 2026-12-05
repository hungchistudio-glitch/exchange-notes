import { afterEach, describe, expect, it, vi } from "vitest";

import { heroJourneyScript } from "@/components/landing/HeroJourney";
import {
  HERO_BEATS_FROM_MS,
  HERO_BEAT_MS,
  HERO_INK_MS,
  SWAP_MATERIAL_MS,
  facesFor,
  heroMarkAt,
  rangeCovers,
  swapMarkAt,
} from "@/components/landing/heroMaterial";
import { encodeDistances, signedDistances, strokeHalfWidth } from "@/components/launch/markField";
import { BRAND_RADIUS_UNITS } from "@/components/launch/materialMark";
import { CONSTRUCTION } from "@/lib/brand/exchangeNotesLogo";

/*
 * The landing's title word and header logo arrive in the app opening's
 * three materials (Chi, 2026-12-05: A 標題關鍵字三拍, the logo too, and the
 * whole journey on every visit).
 */
describe("the landing's three beats", () => {
  it("cuts halftone, layers and glass in order, then nothing: the ink's turn", () => {
    const seen: number[] = [];
    for (let t = 0; t <= HERO_INK_MS + 200; t += 5) {
      const beat = heroMarkAt(t).beat;
      if (seen.at(-1) !== beat) seen.push(beat);
    }
    expect(seen).toEqual([-1, 0, 1, 2, -1]);
    expect(HERO_INK_MS).toBe(HERO_BEATS_FROM_MS + 3 * HERO_BEAT_MS);
    expect(heroMarkAt(HERO_INK_MS - 1).beat).toBe(2);
    expect(heroMarkAt(HERO_INK_MS).beat).toBe(-1);
  });

  it("lands each material square and at full size before the next cut, ready for the ink", () => {
    for (const beat of [0, 1, 2] as const) {
      const end = HERO_BEATS_FROM_MS + (beat + 1) * HERO_BEAT_MS - 1;
      const last = heroMarkAt(end);
      expect(last.beat).toBe(beat);
      expect(Math.abs(last.scale - 1), `beat ${beat}`).toBeLessThan(0.012);
      expect(Math.abs(last.rotation), `beat ${beat}`).toBeLessThan(0.01);
    }
    // The glass the ink cuts from has stopped moving.
    expect(heroMarkAt(HERO_INK_MS - 1).wobble).toBeLessThan(0.01);
  });

  it("asks for a beat's first frame a moment before it, for motion blur", () => {
    const before = heroMarkAt(HERO_BEATS_FROM_MS + HERO_BEAT_MS - 16, 1);
    expect(before.beat).toBe(1);
    expect(before.lift).toBe(0);
  });

  it("gives a language turn one material, then the ink", () => {
    expect(swapMarkAt(0, 1).beat).toBe(1);
    expect(swapMarkAt(SWAP_MATERIAL_MS - 1, 2).beat).toBe(2);
    expect(swapMarkAt(SWAP_MATERIAL_MS, 0).beat).toBe(-1);
  });

  it("plays the whole journey on every visit", () => {
    expect(heroJourneyScript).not.toMatch(/localStorage|data-hero-full/);
    expect(heroJourneyScript).toContain('"data-hero-journey","waiting"');
  });

  it("measures the logo by its own construction", () => {
    expect(BRAND_RADIUS_UNITS).toBe(CONSTRUCTION.arcRadius + CONSTRUCTION.mainStroke / 2);
  });
});

describe("a distance field from a drawing", () => {
  /** A coverage grid: 255 inside the rectangle, 0 outside. */
  const rectangle = (width: number, height: number, x0: number, y0: number, x1: number, y1: number) => {
    const grid = new Uint8Array(width * height);
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) grid[y * width + x] = 255;
    return grid;
  };

  it("measures inside as negative and outside as positive, in pixels", () => {
    const width = 40;
    const grid = rectangle(width, 40, 10, 10, 30, 30);
    const distances = signedDistances(grid, width, 40);
    // Ten pixels in from every side, at the middle.
    expect(distances[20 * width + 20]).toBeLessThan(-9);
    // Six pixels right of the right edge.
    expect(distances[20 * width + 35]).toBeGreaterThan(5);
    expect(distances[20 * width + 35]).toBeLessThan(7);
    // Corners are measured round, not square.
    expect(distances[5 * width + 5]).toBeCloseTo(Math.hypot(5, 5), 0);
  });

  it("places a partly covered pixel's edge inside it", () => {
    const grid = new Uint8Array([0, 0, 128, 255, 255, 255, 255, 255]);
    const distances = signedDistances(grid, 8, 1);
    expect(Math.abs(distances[2])).toBeLessThan(0.1);
    expect(distances[1]).toBeGreaterThan(0.5);
    expect(distances[5]).toBeLessThan(-2);
  });

  it("encodes the edge as the middle value and saturates past the spread", () => {
    const encoded = encodeDistances(new Float32Array([0, -20, 20, 5]), 10);
    expect(encoded[0]).toBe(128);
    expect(encoded[1]).toBe(0);
    expect(encoded[2]).toBe(255);
    expect(encoded[3]).toBe(191);
  });

  it("finds half a stroke's width", () => {
    const width = 60;
    const bar = rectangle(width, 30, 5, 11, 55, 19);
    expect(strokeHalfWidth(signedDistances(bar, width, 30))).toBeCloseTo(4, 0);
  });
});

describe("the font that draws the word", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, "fonts");
  });

  it("reads unicode ranges, wildcards included", () => {
    expect(rangeCovers("U+0000-00FF, U+0131", "p".codePointAt(0)!)).toBe(true);
    expect(rangeCovers("U+0000-00FF, U+0131", 0x0131)).toBe(true);
    expect(rangeCovers("U+0000-00FF", 0x4e00)).toBe(false);
    expect(rangeCovers("U+4??", 0x4ff)).toBe(true);
  });

  /*
   * document.fonts.check() also waits on every family after the one that
   * draws the word, and said no to "phrase" while Noto Sans TC's Latin was
   * unloaded, so the title's word never got its beats.
   */
  it("waits only on the faces of the first family that has the word's characters", () => {
    const face = (family: string, unicodeRange: string, status: string, weight = "400") =>
      ({ family, unicodeRange, status, weight, style: "normal" }) as unknown as FontFace;
    const latin = face("Noto Sans", "U+0000-00FF", "loaded", "300 700");
    const tcLatin = face("Noto Sans TC", "U+0000-00FF", "unloaded", "500");
    const tcHan = face("Noto Sans TC", "U+4E00-9FFF", "unloaded", "500");
    const faces = [latin, tcLatin, tcHan];
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { forEach: (run: (face: FontFace) => void) => faces.forEach(run) },
    });
    const style = { fontFamily: '"Noto Sans", "Noto Sans TC", "PingFang TC", sans-serif', fontWeight: "500", fontStyle: "normal" } as CSSStyleDeclaration;
    expect(facesFor(style, "phrase")).toEqual([latin]);
    expect(facesFor(style, "一句話")).toEqual([tcHan]);
    // A character no face of the page's takes is the system's.
    expect(facesFor(style, "ꙮ")).toEqual([]);
  });
});
