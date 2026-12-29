import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { playRingThrough } from "@/lib/motion/sceneCuts";

/* Through Yumi's ring into the games. One press in nine stuck for a moment
   (found 2026-12-29): the first frame can have begun before the press was
   handled, and a time before the start is a size that is not a number. */

let frames: FrameRequestCallback[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => frames.push(frame));
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  document.body.animate = vi.fn() as never;
  // As a browser's does: a gradient of nothing is refused.
  const refuse = (...at: number[]) => {
    if (!at.every(Number.isFinite)) throw new TypeError("The provided double value is non-finite.");
    return { addColorStop: () => {} };
  };
  HTMLCanvasElement.prototype.getContext = vi.fn(() => new Proxy({}, {
    get: (_, name) => (name === "createLinearGradient" ? refuse : () => {}),
    set: () => true,
  })) as never;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("through Yumi's ring", () => {
  it("goes on time when the first frame began before the press", () => {
    const go = vi.fn();
    const start = performance.now();
    playRingThrough(document.body.appendChild(document.createElement("a")), go);
    for (const at of [start - 7, start + 9, start + 210, start + 421]) {
      const next = frames.splice(0);
      expect(next).not.toHaveLength(0);
      next.forEach((frame) => frame(at));
    }
    // Not left to the timer that catches a cut gone wrong.
    expect(go).toHaveBeenCalledTimes(1);
  });
});
