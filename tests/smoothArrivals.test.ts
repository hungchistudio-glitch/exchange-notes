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

  /** How many letters have changed since this was last asked. */
  const changes = () => {
    const observer = new MutationObserver(() => undefined);
    observer.observe(document.body, { characterData: true, childList: true, attributes: true, subtree: true });
    return () => observer.takeRecords().length;
  };

  it("changes nothing until its turn when it is not on the screen, and waits by the clock on the wall", () => {
    document.body.innerHTML = "<p><span id='seen'>Shop</span></p><p><span id='unseen'>Shop</span></p>";
    const waiting = (id: string, unseen: boolean) => {
      const stop = decodeElements([{ element: document.getElementById(id)!, delayMs: 900, unseen }]);
      const since = changes();
      frame(16);
      for (let i = 0; i < 40; i += 1) frame(16);
      return { stop, since, while: since() };
    };
    // One that can be seen shimmers while it waits (Word Yumi, 2026-11-29).
    const seen = waiting("seen", false);
    expect(seen.while).toBeGreaterThan(0);
    seen.stop();

    const unseen = waiting("unseen", true);
    expect(unseen.while).toBe(0);
    // A page that stood still for a while is no reason to come late: what it is on has been shown meanwhile.
    frame(300);
    for (let i = 0; i < 8; i += 1) frame(16);
    expect(unseen.since()).toBeGreaterThan(0);
    unseen.stop();
  });

  it("moves a crowd on every other frame, and has it done as soon", () => {
    const framesOf = (count: number) => {
      document.body.innerHTML = Array.from({ length: count }, () => "<p><span>Shop</span></p>").join("");
      decodeElements(Array.from(document.querySelectorAll<HTMLElement>("p > span"), (element) => ({ element })));
      const since = changes();
      const drawn: number[] = [];
      for (let i = 0; i < 90 && document.querySelector("[data-title-decode]"); i += 1) {
        frame(16);
        drawn.push(since());
      }
      return drawn;
    };
    const few = framesOf(3);
    const many = framesOf(30);
    // Its first frame starts the clock; from then on, one frame of two asks nothing of the page.
    expect(many.filter((_, i) => i % 2 === 1).every((changed) => changed === 0)).toBe(true);
    expect(many.some((changed) => changed > 0)).toBe(true);
    expect(few.filter((changed, i) => i % 2 === 1 && changed > 0).length).toBeGreaterThan(0);
    expect(Math.abs(many.length - few.length)).toBeLessThanOrEqual(3);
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
