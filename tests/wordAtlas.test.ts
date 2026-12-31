import type { WebGLRenderer } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CELL_H, CELL_W, createWordAtlas } from "@/lib/yumi3d/wordAtlas";

/* The words on Word Yumi's cards, with a pen that writes down what it is asked. */

const COLUMNS = 3;
const ROWS = 2;

function atlas() {
  const pen = {
    fonts: [] as string[],
    texts: [] as string[],
    scale: 1,
    scales: [] as number[],
    set font(value: string) { pen.fonts.push(value); },
    setTransform(a: number) { pen.scale = a; },
    clearRect() {},
    // Every character as wide as its size asks: 42 px a character is too wide for a card from five on.
    measureText: (text: string) => ({ width: Array.from(text).length * 42 }),
    fillText(text: string) { pen.texts.push(text); pen.scales.push(pen.scale); },
    getImageData: () => ({ data: new Uint8ClampedArray(CELL_W * CELL_H * 4) }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
  const copies = vi.fn();
  const renderer = { capabilities: { getMaxAnisotropy: () => 4 }, copyTextureToTexture: copies } as unknown as WebGLRenderer;
  const placed = vi.fn();
  const made = createWordAtlas(renderer, { width: COLUMNS * CELL_W, height: ROWS * CELL_H }, placed);
  const before = pen.texts.length;
  return { made, pen, placed, copies, drawn: () => pen.texts.slice(before) };
}

const word = (label: string, lang = "en") => ({ label, lang });

afterEach(() => vi.restoreAllMocks());

describe("how a word is written", () => {
  it("is at one size whatever its length, made smaller by the pen", () => {
    const { made, pen } = atlas();
    const words = [word("mow"), word("lantern"), word("refrigerator")];
    made.want([0, 1, 2]);
    while (made.draw(words, 50));
    expect(new Set(pen.fonts.map((font) => /\d+px/.exec(font)![0]))).toEqual(new Set(["42px"]));
    const [mow, lantern, refrigerator] = pen.scales.slice(-3);
    expect(mow).toBe(1);
    expect(lantern).toBeLessThan(1);
    expect(refrigerator).toBeLessThan(lantern);
  });

  it("names the Latin face first, or the apostrophe of aujourd’hui is a whole character wide", () => {
    const { made, pen } = atlas();
    made.want([0, 1, 2]);
    while (made.draw([word("aujourd’hui", "fr"), word("燈籠", "zh-TW"), word("ありがとう", "ja")], 50));
    expect(pen.fonts.length).toBeGreaterThan(0);
    for (const font of pen.fonts) expect(font).toMatch(/^650 42px "Noto Sans", /);
  });

  it("is cut only when it would be too small to read", () => {
    const { made, drawn } = atlas();
    made.want([0]);
    made.draw([word("internationalization")], 50);
    expect(drawn()[0]).toMatch(/^intern.*…$/);
  });

  it("has been drawn once before anything is asked: a page's first is the slow one", () => {
    const { pen, placed } = atlas();
    expect(pen.texts).toHaveLength(1);
    expect(placed).not.toHaveBeenCalled();
  });
});

describe("which words are drawn", () => {
  const all = Array.from({ length: 10 }, (_, i) => word(`w${i}`));

  it("is the most wanted first, as many as there is room for", () => {
    const { made, drawn, placed } = atlas();
    made.want([7, 3, 9, 1, 0, 2, 4, 5]);
    while (made.draw(all, 50));
    expect(drawn()).toEqual(["w7", "w3", "w9", "w1", "w0", "w2"]);
    expect(placed).toHaveBeenCalledTimes(COLUMNS * ROWS);
  });

  it("makes room by letting go of the one longest unwanted, and never of one wanted now", () => {
    const { made, placed } = atlas();
    made.want([0, 1, 2, 3, 4, 5]);
    while (made.draw(all, 50));
    made.want([1, 2, 3, 4, 5]);
    made.want([1, 2, 3, 4, 5, 6]);
    placed.mockClear();
    while (made.draw(all, 50));
    expect(placed.mock.calls[0]).toEqual([0, null]);
    expect(placed.mock.calls[1][0]).toBe(6);
    expect(placed).toHaveBeenCalledTimes(2);
  });

  it("draws nothing twice", () => {
    const { made, drawn } = atlas();
    made.want([0, 1]);
    while (made.draw(all, 50));
    made.want([1, 0]);
    expect(made.draw(all, 50)).toBe(false);
    expect(drawn()).toEqual(["w0", "w1"]);
  });
});
