import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { applyAppFontSize, applyInterfaceLanguage, applyInterfaceMode } from "@/lib/appPreferences";
import { DECODE_MS, decodeElement, decodeElements, decodeFrame } from "@/lib/motion/pageArrival";

/*
 * Smoother arrivals (Chi, 2026-11-29: 確認所有動畫品質，都應該更高級更質感更絲滑，
 * 不會卡卡頓頓). Measured on a production build with a phone's screen and a
 * CPU four times slower, the stutters were the page's own doing:
 * <html> written again with what it already had, a scramble glyph that
 * fetched a web font, scrambles measured one after another, and a scramble
 * clock that skipped ahead after every busy frame.
 */

describe("the page's root, written only when it changes", () => {
  afterEach(() => {
    const root = document.documentElement;
    delete root.dataset.interfaceMode;
    delete root.dataset.interfaceLanguage;
    delete root.dataset.appFontSize;
    root.style.fontSize = "";
  });

  it("leaves <html> untouched when it already has the mode, language and size", async () => {
    applyInterfaceMode("yumi-cosmic");
    applyInterfaceLanguage("english");
    applyAppFontSize("large");

    const changes: string[] = [];
    const observer = new MutationObserver((records) => {
      records.forEach((record) => changes.push(record.attributeName ?? ""));
    });
    observer.observe(document.documentElement, { attributes: true });
    applyInterfaceMode("yumi-cosmic");
    applyInterfaceLanguage("english");
    applyAppFontSize("large");
    await Promise.resolve();
    expect(changes).toEqual([]);

    applyInterfaceMode("standard");
    await Promise.resolve();
    observer.disconnect();
    expect(changes).toEqual(["data-interface-mode"]);
  });
});

describe("the scramble's glyphs", () => {
  it("are only characters every page already has a face for", () => {
    const frame = decodeFrame("x".repeat(400), 0);
    expect(Array.from(frame).every((glyph) => glyph.charCodeAt(0) < 0x80)).toBe(true);
  });
});

describe("many scrambles at once", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("starts each element once, all hidden together, all ended on time", () => {
    document.body.innerHTML = "<span id='a'>Travel</span><span id='b'>Kitchen</span>";
    const a = document.getElementById("a")!;
    const b = document.getElementById("b")!;
    decodeElements([{ element: a }, { element: b }, { element: a, delayMs: 300 }]);

    expect(a.hasAttribute("data-decoding")).toBe(true);
    expect(b.hasAttribute("data-decoding")).toBe(true);
    expect(a.querySelectorAll("[data-title-decode]")).toHaveLength(1);
    vi.advanceTimersByTime(DECODE_MS + 50);
    expect(a.hasAttribute("data-decoding")).toBe(false);
    expect(b.querySelector("[data-title-decode]")).toBeNull();
    expect(a.textContent).toBe("Travel");
  });
});

/* A laid-out title, letter by letter: what jsdom does not lay out, given. */
function layOut() {
  const box = { left: 0, top: 0, right: 120, bottom: 20, width: 120, height: 20, x: 0, y: 0, toJSON: () => ({}) };
  const elementRects = vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(
    () => Object.assign([box], { item: () => box }) as unknown as DOMRectList,
  );
  const elementBox = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => box as DOMRect);
  let at = 0;
  const original = Range.prototype.getBoundingClientRect;
  Range.prototype.getBoundingClientRect = function () {
    const left = 10 * (this.startOffset ?? at++);
    return { ...box, left, right: left + 10, width: 10 } as DOMRect;
  };
  return () => {
    elementRects.mockRestore();
    elementBox.mockRestore();
    Range.prototype.getBoundingClientRect = original;
  };
}

describe("a scramble's own clock", () => {
  let frames: FrameRequestCallback[] = [];
  let now = 0;
  let restore: () => void = () => undefined;
  const frame = (step: number) => {
    now += step;
    const due = frames;
    frames = [];
    due.forEach((callback) => callback(now));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    frames = [];
    now = 1000;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {
      frames = [];
    });
    restore = layOut();
  });
  afterEach(() => {
    restore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("draws one cell per letter, each at its own place", () => {
    document.body.innerHTML = "<h1><span data-title-text>Shop</span></h1>";
    const title = document.querySelector<HTMLElement>("[data-title-text]")!;
    const stop = decodeElement(title);
    const cells = Array.from(title.querySelectorAll<HTMLElement>("[data-decode-cell]"));
    expect(cells).toHaveLength(4);
    expect(cells.map((cell) => cell.style.left)).toEqual(["0px", "10px", "20px", "30px"]);
    // Stopped early, it leaves the shared frame loop as it found it.
    stop();
    expect(title.querySelector("[data-title-decode]")).toBeNull();
  });

  it("pauses through a stalled frame and carries on from where it was", () => {
    document.body.innerHTML = "<h1><span data-title-text>Shop</span></h1>";
    const title = document.querySelector<HTMLElement>("[data-title-text]")!;
    decodeElement(title);
    const overlay = () => title.querySelector("[data-title-decode]");

    frame(16); // its first frame: the clock starts here
    frame(16);
    // The page busy for half a second: the scramble moves on one frame's worth, not half of it.
    frame(500);
    expect(overlay()).not.toBeNull();
    const text = overlay()!.textContent ?? "";
    expect(text).not.toBe("Shop");

    // On smooth frames it resolves and its letters rise into place.
    for (let i = 0; i < 60 && overlay(); i += 1) frame(16);
    expect(overlay()).toBeNull();
    expect(title.hasAttribute("data-decoding")).toBe(false);
  });

  it("ends anyway when no frames come (a hidden tab)", () => {
    document.body.innerHTML = "<h1><span data-title-text>Shop</span></h1>";
    const title = document.querySelector<HTMLElement>("[data-title-text]")!;
    decodeElement(title);
    vi.advanceTimersByTime(DECODE_MS + 2000);
    expect(title.querySelector("[data-title-decode]")).toBeNull();
    expect(title.hasAttribute("data-decoding")).toBe(false);
  });
});
