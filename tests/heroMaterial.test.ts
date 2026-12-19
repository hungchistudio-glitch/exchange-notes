import { afterEach, describe, expect, it, vi } from "vitest";

import { heroJourneyScript } from "@/components/landing/HeroJourney";
import { SWAP_MATERIAL_MS, facesFor, rangeCovers, swapMarkAt } from "@/components/landing/heroMaterial";
import { wordMarkAt } from "@/components/landing/heroPrint";
import { WORD_BEAT_MS, WORD_INK_MS } from "@/components/landing/heroPrintClock";
import { encodeDistances, signedDistances, strokeHalfWidth } from "@/components/launch/markField";
import { BRAND_RADIUS_UNITS } from "@/components/launch/materialMark";
import { CONSTRUCTION } from "@/lib/brand/exchangeNotesLogo";

/*
 * The landing's first screen is printed through the app opening's three
 * materials (Chi, 2026-12-05: 整個首屏掃描列印, on every visit), and the
 * card's word is cut through them once the dolphin dives into it.
 */
describe("the landing's three materials", () => {
  it("cuts the card's word halftone, layers and glass in order, then nothing: the ink's turn", () => {
    const seen: number[] = [];
    for (let t = -50; t <= WORD_INK_MS + 200; t += 5) {
      const beat = wordMarkAt(t).beat;
      if (seen.at(-1) !== beat) seen.push(beat);
    }
    expect(seen).toEqual([-1, 0, 1, 2, -1]);
    expect(WORD_INK_MS).toBe(3 * WORD_BEAT_MS);
    expect(wordMarkAt(WORD_INK_MS - 1).beat).toBe(2);
    expect(wordMarkAt(WORD_INK_MS).beat).toBe(-1);
  });

  it("lands each of the word's materials square before the next cut", () => {
    for (const beat of [0, 1, 2] as const) {
      const last = wordMarkAt((beat + 1) * WORD_BEAT_MS - 1);
      expect(last.beat).toBe(beat);
      expect(Math.abs(last.rotation), `beat ${beat}`).toBeLessThan(0.02);
    }
  });

  it("gives a language turn one material, then the ink", () => {
    expect(swapMarkAt(0, 1).beat).toBe(1);
    expect(swapMarkAt(SWAP_MATERIAL_MS - 1, 2).beat).toBe(2);
    expect(swapMarkAt(SWAP_MATERIAL_MS, 0).beat).toBe(-1);
  });

  it("prints the whole journey on every visit, from the first paint", () => {
    expect(heroJourneyScript).not.toMatch(/localStorage|data-hero-full/);
    expect(heroJourneyScript).toContain('"data-hero-journey","print"');
    // Reduced motion: no print at all.
    expect(heroJourneyScript).toContain("prefers-reduced-motion: reduce");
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

  /*
   * The CJK stylesheets add some hundreds of faces after the first screen
   * is drawn. Reading every face's ranges again then was 178 ms of a
   * 4×-slowed phone's opening (2026-12-19): a face is read once, and only
   * when its family is asked about.
   */
  it("finds faces that come later, reading each face's ranges only once and only for the families asked", () => {
    const reads: string[] = [];
    const face = (family: string, unicodeRange: string, status = "loaded") => {
      const made = { family, status, weight: "400", style: "normal" } as unknown as FontFace;
      Object.defineProperty(made, "unicodeRange", { get: () => (reads.push(family), unicodeRange) });
      return made;
    };
    const latin = face("Noto Sans", "U+0000-00FF");
    const faces: FontFace[] = [latin];
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { forEach: (run: (face: FontFace) => void) => faces.forEach(run), get size() { return faces.length; } },
    });
    const style = { fontFamily: '"Noto Sans", "Noto Sans KR", sans-serif', fontWeight: "400", fontStyle: "normal" } as CSSStyleDeclaration;
    expect(facesFor(style, "word")).toEqual([latin]);

    const krHangul = face("Noto Sans KR", "U+AC00-D7A3");
    const jpHan = face("Noto Sans JP", "U+4E00-9FFF");
    faces.push(krHangul, jpHan);
    expect(facesFor(style, "단어")).toEqual([krHangul]);
    expect(facesFor(style, "word")).toEqual([latin]);
    // Noto Sans read once, Korean once, Japanese (never in the list) never.
    expect(reads).toEqual(["Noto Sans", "Noto Sans KR"]);
  });
});
