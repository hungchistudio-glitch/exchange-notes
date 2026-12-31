import { fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   The first touch of a page is most often a scroll

   Making the audio context takes a tenth of a second at a phone's speed,
   and it was made as the first finger landed: with the sounds on, which in
   Yumi Cosmic they are, the page stood still under the finger that had
   just begun to scroll it (2026-12-31). It is made after a tap now, once
   what the tap did has been drawn.
   ========================================================= */

vi.mock("@/contexts/InterfaceModeContext", () => ({ useInterfaceMode: () => ({ isCosmic: true, modeTransition: false }) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/home" }));

const made = vi.fn();
class FakeContext {
  state = "running";
  currentTime = 0;
  sampleRate = 48_000;
  destination = {};
  constructor() { made(); }
  resume = async () => undefined;
  createOscillator = () => ({ type: "", frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() });
  createGain = () => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, connect: vi.fn() });
}

const finger = (node: Element) => fireEvent.pointerDown(node, { button: 0, pointerId: 1, pointerType: "touch" });

describe("The interface's sounds waking", () => {
  let page: HTMLElement;

  beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    made.mockClear();
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeContext;
    document.documentElement.dataset.interfaceMode = "yumi-cosmic";
    const { default: RouteStage } = await import("@/components/foundation/layout/RouteStage");
    page = render(<RouteStage><p>a page</p><button type="button">a key</button></RouteStage>).container;
  });
  afterEach(() => {
    vi.useRealTimers();
    delete (window as unknown as { AudioContext?: unknown }).AudioContext;
    delete document.documentElement.dataset.interfaceMode;
  });

  it("makes nothing as a finger lands, nor for one that scrolls", () => {
    finger(page.querySelector("p")!);
    fireEvent.pointerCancel(page.querySelector("p")!, { pointerId: 1, pointerType: "touch" });
    vi.advanceTimersByTime(1000);
    expect(made).not.toHaveBeenCalled();
  });

  it("makes it once, a moment after the first tap", () => {
    const key = page.querySelector("button")!;
    finger(key);
    fireEvent.click(key);
    expect(made).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(made).toHaveBeenCalledTimes(1);

    finger(key);
    fireEvent.click(key);
    vi.advanceTimersByTime(100);
    expect(made).toHaveBeenCalledTimes(1);
  });

  it("makes it at once for a mouse, which scrolls nothing by pressing", () => {
    fireEvent.pointerDown(page.querySelector("p")!, { button: 0, pointerId: 1, pointerType: "mouse" });
    expect(made).toHaveBeenCalledTimes(1);
  });
});
