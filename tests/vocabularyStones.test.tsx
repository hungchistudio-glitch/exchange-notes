import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import StoneStage from "@/components/motion/StoneStage";
import {
  GRAVITY,
  STONE,
  ballistic,
  flightTime,
  prepareStones,
  shakeAmplitude,
  stoneKeyframes,
  throwFrom,
  throwStart,
} from "@/lib/motion/stoneArrival";

/* =========================================================
   The library arriving as thrown stones (Chi, 2026-11-28: 像石頭般從四面八方
   到定位，一樣保持地心引力感): from all four sides along gravity's arcs, set
   down hard, the shock passed on, still at last; Yumi the last boulder.
   ========================================================= */

const viewport = { width: 390, height: 844 };
const card = { left: 21, top: 380, width: 348, height: 150 };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("where a stone comes from", () => {
  it("throws from every side, the boulder from above, and lets a piece choose", () => {
    const sides = new Set(Array.from({ length: 6 }, (_, i) => throwFrom(i, card, viewport, "heavy")));
    expect(sides).toEqual(new Set(["left", "right", "top", "bottom"]));
    expect(throwFrom(0, card, viewport, "boulder")).toBe("top");
    expect(throwFrom(0, card, viewport, "heavy", "top")).toBe("top");
  });

  it("starts each throw off the screen", () => {
    const left = throwStart("left", card, viewport, 0.5);
    expect(card.left + left.dx + card.width).toBeLessThan(0);
    const right = throwStart("right", card, viewport, 0.5);
    expect(card.left + right.dx).toBeGreaterThan(viewport.width);
    const top = throwStart("top", card, viewport, 0.5);
    expect(card.top + top.dy + card.height).toBeLessThan(0);
    const bottom = throwStart("bottom", card, viewport, 0.5);
    expect(card.top + bottom.dy).toBeGreaterThan(viewport.height);
  });
});

describe("gravity", () => {
  it("brings every throw down into its place, falling as it lands", () => {
    for (const from of ["left", "right", "top", "bottom"] as const) {
      const { dx, dy } = throwStart(from, card, viewport, 0.3);
      const T = flightTime("heavy", dy, 1);
      const path = ballistic(dx, dy, T);
      const end = path.at(T);
      expect(end.x).toBeCloseTo(0, 6);
      expect(end.y).toBeCloseTo(0, 6);
      // Coming down onto it, never rising into it, whichever side it came from.
      expect(path.landing).toBeGreaterThan(0);
    }
  });

  it("gives a stone thrown from below time to rise past its place and come down", () => {
    const dy = 600;
    expect(flightTime("light", dy, 1)).toBeGreaterThan(Math.sqrt((2 * dy) / GRAVITY));
    const path = ballistic(0, dy, flightTime("light", dy, 1));
    const T = flightTime("light", dy, 1);
    const highest = Math.min(...Array.from({ length: 50 }, (_, i) => path.at((T * i) / 49).y));
    expect(highest).toBeLessThan(0);
  });

  it("lands it squashed, hops a little and comes to rest exactly in place", () => {
    const { keyframes, duration, flight } = stoneKeyframes("heavy", "left", card, viewport, 1, 0.5);
    expect(duration).toBeGreaterThan(flight);
    const offsets = keyframes.map((frame) => Number(frame.offset));
    expect(offsets.every((offset, i) => i === 0 || offset > offsets[i - 1])).toBe(true);
    expect(keyframes.at(-1)?.transform).toBe("translate(0.0px, 0.0px) rotate(0.00deg) scale(1.000, 1.000)");
    const impact = keyframes.find((frame) => Math.abs(Number(frame.offset) - flight / duration) < 1e-9);
    expect(String(impact?.transform)).toContain(`scale(${(1 + STONE.heavy.squash * 0.6).toFixed(3)}, ${(1 - STONE.heavy.squash).toFixed(3)})`);
  });

  it("shakes what is near harder than what is far, and never wildly", () => {
    expect(shakeAmplitude(1, 50)).toBeGreaterThan(shakeAmplitude(1, 400));
    expect(shakeAmplitude(STONE.boulder.mass, 0)).toBeLessThanOrEqual(6);
    expect(shakeAmplitude(STONE.light.mass, 300)).toBeLessThan(0.6);
  });
});

describe("the stage", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => window.setTimeout(() => callback(performance.now()), 16));
    vi.stubGlobal("cancelAnimationFrame", (handle: number) => window.clearTimeout(handle));
  });

  it("is hidden from its first HTML, plays the day's full arrival once, and ends shown", async () => {
    vi.useFakeTimers();
    try {
      const { container } = render(
        <StoneStage place="vocabulary" ready>
          <p data-stone="light">Yumi is hungry.</p>
        </StoneStage>,
      );
      const stage = container.querySelector("[data-stone-stage]");
      expect(stage).toHaveAttribute("data-stones", "waiting");
      expect(stage).toHaveAttribute("data-stones-full");
      expect(stage).toHaveAttribute("data-own-arrival");
      // The director loads, sees the words are in, and (nothing animatable in
      // this test's DOM) shows the page.
      await act(async () => {
        await vi.dynamicImportSettled();
        await vi.advanceTimersByTimeAsync(5_000);
      });
      expect(stage).not.toHaveAttribute("data-stones");
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows the page at once under reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    const stage = document.createElement("div");
    stage.setAttribute("data-stones", "waiting");
    prepareStones(stage, "vocabulary");
    expect(stage.hasAttribute("data-stones")).toBe(false);
  });
});
