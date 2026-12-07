import { afterEach, describe, expect, it } from "vitest";

import {
  WATERMARK_BAND,
  isLightInk,
  startWatermarks,
  watermarkPieces,
  watermarkProgress,
  type WatermarkStyle,
} from "@/components/landing/sections/watermark";

/*
 * The landing's words below the first screen come like a watermark as
 * they are scrolled to, and go back to one if the page is scrolled back
 * (Chi, 2026-12-07: 往下滑…文字應該像水印般顯現; all four ways, headings
 * and paragraphs, following the scroll).
 */
const STYLES: WatermarkStyle[] = ["a", "b", "c", "d"];

describe("how far a word has come", () => {
  it("is a watermark low on the screen and ink at the reading height, for every way", () => {
    for (const style of STYLES) {
      expect(watermarkProgress(844, 844, style)).toBe(0);
      expect(watermarkProgress(844 * 0.3, 844, style)).toBe(1);
      const { from, to } = WATERMARK_BAND[style];
      const mid = watermarkProgress(((from + to) / 2) * 844, 844, style);
      expect(mid).toBeGreaterThan(0.3);
      expect(mid).toBeLessThan(0.7);
    }
  });

  it("comes up steadily as the word rises, never back", () => {
    for (const style of STYLES) {
      let before = -1;
      for (let y = 900; y >= 0; y -= 10) {
        const now = watermarkProgress(y, 844, style);
        expect(now).toBeGreaterThanOrEqual(before);
        before = now;
      }
    }
  });

  it("surfaces through a narrow band under the water, more slowly in the others", () => {
    const width = (style: WatermarkStyle) => WATERMARK_BAND[style].from - WATERMARK_BAND[style].to;
    expect(width("b")).toBeLessThan(width("a"));
    expect(width("b")).toBeLessThan(width("c"));
  });

  it("tells light ink (a dark ground) from dark", () => {
    expect(isLightInk("rgb(13, 27, 46)")).toBe(false);
    expect(isLightInk("rgb(228, 236, 238)")).toBe(true);
    expect(isLightInk("transparent")).toBe(false);
  });
});

describe("the words on the page", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  const place = (el: Element, top: number, height = 40) => {
    el.getBoundingClientRect = () => ({ top, bottom: top + height, height, left: 0, right: 300, width: 300, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
  };

  const page = () => {
    document.body.innerHTML = `
      <h2 data-watermark="c"><span data-focus-unit="">不只記住</span><span data-focus-unit="">意思，</span></h2>
      <p data-watermark="d" style="color: rgb(13, 27, 46)">把單字卡交給學習夥伴</p>
      <p data-watermark="b">你指哪裡，它就讀哪裡。</p>
      <p data-watermark="x">not a way</p>`;
    return {
      units: Array.from(document.querySelectorAll<HTMLElement>("[data-focus-unit]")),
      lines: document.querySelector<HTMLElement>('[data-watermark="d"]')!,
      lens: document.querySelector<HTMLElement>('[data-watermark="b"]')!,
    };
  };

  it("takes a heading word by word, and a paragraph whole", () => {
    page();
    const pieces = watermarkPieces(document);
    expect(pieces.map((piece) => [piece.el.textContent, piece.style])).toEqual([
      ["不只記住", "c"],
      ["意思，", "c"],
      ["把單字卡交給學習夥伴", "d"],
      ["你指哪裡，它就讀哪裡。", "b"],
    ]);
  });

  it("draws each from where it stands, keeps its own ink, and lets it be whole when it is", () => {
    const { units, lines, lens } = page();
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 844 });
    place(units[0], 100);
    place(units[1], 100);
    place(lines, 900);
    place(lens, 0.72 * 844 - 20);
    const stop = startWatermarks(document);

    // Above the reading height: whole, and nothing of this on it.
    expect(units[0].hasAttribute("data-wm-done")).toBe(true);
    expect(units[0].style.getPropertyValue("--wm")).toBe("");
    // Below the screen: a watermark, its ink kept.
    expect(lines.style.getPropertyValue("--wm")).toBe("0.000");
    expect(lines.style.getPropertyValue("--wm-ink")).toBe("rgb(13, 27, 46)");
    expect(lines.getAttribute("data-wm-style")).toBe("d");
    // At the water's surface, half way, and swaying.
    const half = Number(lens.style.getPropertyValue("--wm"));
    expect(half).toBeGreaterThan(0.2);
    expect(half).toBeLessThan(0.8);
    expect(lens.hasAttribute("data-wm-under")).toBe(true);

    stop();
    for (const el of [units[0], lines, lens]) {
      expect(el.hasAttribute("data-wm-piece")).toBe(false);
      expect(el.style.getPropertyValue("--wm")).toBe("");
      expect(el.style.getPropertyValue("--wm-ink")).toBe("");
    }
  });

  it("follows the scroll: up to ink as the page goes down, back to a watermark as it comes back", async () => {
    const { lines } = page();
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 844 });
    place(lines, 900);
    const stop = startWatermarks(document);
    expect(lines.style.getPropertyValue("--wm")).toBe("0.000");

    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    place(lines, 200);
    window.dispatchEvent(new Event("scroll"));
    await frame();
    expect(lines.hasAttribute("data-wm-done")).toBe(true);

    place(lines, 860);
    window.dispatchEvent(new Event("scroll"));
    await frame();
    expect(lines.hasAttribute("data-wm-done")).toBe(false);
    expect(lines.style.getPropertyValue("--wm")).toBe("0.000");
    stop();
  });
});
