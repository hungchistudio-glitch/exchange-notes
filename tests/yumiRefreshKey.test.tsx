import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import YumiRefreshKey from "@/components/discover/YumiRefreshKey";
import type { SignalRadarController } from "@/hooks/discover/useSignalRadar";
import en from "@/lib/i18n/en";

/* Discover's refresh key, Yumi drawn flat (Chi, 2026-12-20: 單純做一個有設計版的
   yumi icon…按下時也要有動畫; A, the body is the arrow; 壓扁、彈起、眨眼). */

type Played = { target: Element; frames: Keyframe[]; options: KeyframeAnimationOptions; cancelled: boolean; currentTime: number };
let played: Played[] = [];

beforeEach(() => {
  played = [];
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value(this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
      const run: Played = { target: this, frames, options, cancelled: false, currentTime: 700 };
      played.push(run);
      return { get currentTime() { return run.currentTime; }, cancel() { run.cancelled = true; }, finished: Promise.resolve() };
    },
  });
});
afterEach(() => {
  delete (Element.prototype as { animate?: unknown }).animate;
});

const controller = (state: SignalRadarController["state"], scan = vi.fn()): SignalRadarController => ({
  state,
  scan,
  policy: { tier: "high", reducedMotion: false },
  pressHandlers: { onPointerDown: vi.fn(), onPointerUp: vi.fn(), onPointerLeave: vi.fn(), onPointerCancel: vi.fn() },
});

describe("Discover's refresh key", () => {
  it("is Yumi drawn flat, ready for the news page's arrival at once, with no 3D and no radar", () => {
    const { container } = render(<YumiRefreshKey controller={controller("idle")} copy={en.discover} />);
    const key = screen.getByRole("button");
    expect(key).toHaveAttribute("data-wind-logo");
    expect(key).toHaveAttribute("data-yumi-live");
    expect(key.getAttribute("aria-label")).toContain(en.discover.refreshAction);
    expect(container.querySelectorAll("canvas")).toHaveLength(0);
    // Her body, the arrowhead on it, the bar and her eye.
    expect(container.querySelectorAll("svg path")).toHaveLength(3);
    expect(container.querySelectorAll("svg circle")).toHaveLength(3);
  });

  it("refreshes on a press, squashing, springing back and then blinking", () => {
    const scan = vi.fn();
    const { container } = render(<YumiRefreshKey controller={controller("idle", scan)} copy={en.discover} />);
    fireEvent.click(screen.getByRole("button"));
    expect(scan).toHaveBeenCalledTimes(1);
    const squash = played.find(run => run.target === container.querySelector("svg"))!;
    const scales = squash.frames.map(frame => String(frame.transform));
    expect(scales[1]).toBe("scale(1.16, 0.74)");
    expect(scales.some(scale => /scale\(0\.\d+, 1\.1/.test(scale))).toBe(true);
    expect(scales.at(-1)).toBe("scale(1, 1)");
    const blink = played.find(run => String(run.frames[1]?.transform).startsWith("scaleY(0.08)"))!;
    expect(blink.options.delay).toBeGreaterThan(0);
  });

  it("turns while the feed is asked, eye kept level, and finishes its turn when it answers", () => {
    const { rerender } = render(<YumiRefreshKey controller={controller("scanning")} copy={en.discover} />);
    const turning = played.filter(run => run.options.iterations === Infinity);
    expect(turning.map(run => String(run.frames.at(-1)!.transform))).toEqual(["rotate(360deg)", "rotate(-360deg)"]);
    act(() => rerender(<YumiRefreshKey controller={controller("success")} copy={en.discover} />));
    expect(turning.every(run => run.cancelled)).toBe(true);
    // 700 of 1400 ms: half a turn done, the other half eased home.
    const home = played.filter(run => String(run.frames[0]?.transform) === "rotate(180deg)");
    expect(home).toHaveLength(1);
    expect(String(home[0].frames.at(-1)!.transform)).toBe("rotate(360deg)");
    // And news arrived: she blinks.
    expect(played.some(run => String(run.frames[1]?.transform).startsWith("scaleY(0.08)"))).toBe(true);
  });

  it("says offline by dimming, and moves nothing under reduced motion but a blink", () => {
    const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation(query => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
    render(<YumiRefreshKey controller={controller("offline")} copy={en.discover} />);
    expect(screen.getByRole("button")).toHaveAttribute("data-state", "offline");
    fireEvent.click(screen.getByRole("button"));
    expect(played.map(run => String(run.frames[1]?.transform))).toEqual(["scaleY(0.08)"]);
    matchMedia.mockRestore();
  });
});
