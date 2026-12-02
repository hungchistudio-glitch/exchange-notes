import { afterEach, describe, expect, it, vi } from "vitest";

import { capsuleThrowPending, requestCapsuleThrow, takeCapsuleThrow } from "@/lib/home/capsuleThrow";
import { playHomeOpening } from "@/lib/home/homeOpening";
import { hasOpeningPending, markOpeningPlayed, takeOpeningPlayed } from "@/lib/launchState";

describe("Home's arrival after the opening", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
    takeCapsuleThrow();
    takeOpeningPlayed();
  });

  it("is owed once per opening, and spent by the first Home to take it", () => {
    expect(hasOpeningPending()).toBe(false);
    markOpeningPlayed();
    expect(hasOpeningPending()).toBe(true);
    expect(takeOpeningPlayed()).toBe(true);
    expect(takeOpeningPlayed()).toBe(false);
  });

  it("asks the capsule field for one throw", () => {
    requestCapsuleThrow(150);
    expect(capsuleThrowPending()).toBe(true);
    expect(takeCapsuleThrow()?.at).toBeGreaterThan(0);
    expect(takeCapsuleThrow()).toBeNull();
  });

  it("writes a word in the search hint and gives the usual hint back", () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<div data-coach-target="search-field"><input placeholder="Search or add a word"></div>`;
    const input = document.querySelector("input")!;
    input.getBoundingClientRect = () => ({ left: 10, top: 10, right: 300, bottom: 54, width: 290, height: 44, x: 10, y: 10, toJSON() {} }) as DOMRect;

    playHomeOpening({ word: "mariposa" });
    vi.advanceTimersByTime(750 + 8 * 70 + 10);
    expect(input.getAttribute("placeholder")).toContain("mariposa");
    vi.advanceTimersByTime(4000);
    expect(input.getAttribute("placeholder")).toBe("Search or add a word");
    expect(document.querySelector("[data-home-opening]")).toBeNull();
  });

  it("hands everything back at once when the reader touches the page", () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<div data-coach-target="search-field"><input placeholder="Ask"></div>`;
    const input = document.querySelector("input")!;
    input.getBoundingClientRect = () => ({ left: 10, top: 10, right: 300, bottom: 54, width: 290, height: 44, x: 10, y: 10, toJSON() {} }) as DOMRect;

    playHomeOpening({ word: "hola" });
    vi.advanceTimersByTime(900);
    expect(input.getAttribute("placeholder")).not.toBe("Ask");
    window.dispatchEvent(new Event("pointerdown"));
    expect(input.getAttribute("placeholder")).toBe("Ask");
    expect(document.querySelector("[data-home-opening]")).toBeNull();
  });
});
