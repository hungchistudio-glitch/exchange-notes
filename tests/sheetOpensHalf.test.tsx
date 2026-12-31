import { readFileSync } from "node:fs";

import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import useSheetMotion from "@/components/foundation/overlays/useSheetMotion";

/* =========================================================
   A long window opens half way, however busy the phone (2026-12-30)

   It is measured, and let in, on the second frame after the press. A phone
   with its hands full has not drawn the window by then: there was nothing to
   measure, and it stood at its whole height at once, without its slide. In
   Chrome, with React 120 ms late, that was 29 openings of 40.

   Two frames inside one act() are that phone: what the first asks React for is
   drawn only once both have passed.

   And it is half way before it is let in, not on its way there: what brings it
   in goes on without the page, but only the page can draw a height, so a busy
   phone showed it whole until it had a moment. What a browser makes of that is
   seen in the walk (tests/walk/flows.ts).
   ========================================================= */

/** An iPhone's screen in Safari, and how tall the window is on its own. */
const SCREEN = { innerWidth: 390, innerHeight: 664 };
let tall = 532;

let frames: Map<number, FrameRequestCallback>;
let asked = 0;

/** What was asked for by now, once; anything it asks for waits for the next. */
function frame() {
  const due = [...frames.values()];
  frames.clear();
  due.forEach((each) => each(performance.now()));
}

type Kind = { presentation?: "fullscreen"; closeDisabled?: boolean };

function Window({ open, drawn = true, ...kind }: { open: boolean; drawn?: boolean } & Kind) {
  const motion = useSheetMotion({ open, onClose: () => undefined, ...kind });
  if (!motion.rendered || !drawn) return null;
  return <div role="dialog" {...motion.panelProps}>Which language is this?</div>;
}

/** Where its top edge is before it sets out, for one that comes to stand at the foot of the screen. */
const topBefore = (height: number) => {
  const { style } = screen.getByRole("dialog");
  const [from, scale] = ["--sheet-from-y", "--sheet-from-scale"].map((name) => Number.parseFloat(style.getPropertyValue(name)));
  return SCREEN.innerHeight + from - height * scale;
};

const standing = () => {
  const window = screen.queryByRole("dialog");
  return window && { shown: window.dataset.visible, height: window.dataset.detent ?? "whole" };
};

beforeEach(() => {
  frames = new Map();
  tall = 532;
  for (const [name, value] of Object.entries(SCREEN)) vi.stubGlobal(name, value);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++asked, callback);
    return asked;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(() => tall);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function pressed(kind: Kind = {}) {
  const view = render(<Window open={false} {...kind} />);
  view.rerender(<Window open {...kind} />);
  return view;
}

describe("a long window", () => {
  it("opens half way on its second frame, from out of sight", () => {
    pressed();
    act(frame);
    expect(standing()).toEqual({ shown: "false", height: "whole" });
    act(frame);
    expect(standing()).toEqual({ shown: "true", height: "half" });
  });

  it("does so too when it is drawn later than that", () => {
    pressed();
    act(() => { frame(); frame(); });
    // In the page at last, and still out of sight: there is something to slide in.
    expect(standing()).toEqual({ shown: "false", height: "whole" });
    act(frame);
    expect(standing()).toEqual({ shown: "true", height: "half" });
  });

  it("does so when its page has it ready only many frames later", () => {
    const view = render(<Window open={false} drawn={false} />);
    view.rerender(<Window open drawn={false} />);
    for (let passed = 0; passed < 30; passed++) act(frame);
    view.rerender(<Window open />);
    act(frame);
    expect(standing()).toEqual({ shown: "true", height: "half" });
  });

  it("has come to its half height before it is let in", () => {
    // A browser settles a height when it is asked for: what it says last, out of sight, is what comes in.
    const asked: (string | undefined)[][] = [];
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      asked.push([this.dataset.visible, this.dataset.detent]);
      return tall;
    });
    pressed();
    act(frame);
    act(frame);
    expect(asked).toEqual([["false", undefined], ["false", "half"]]);
  });

  it("grows out of the row it was opened from, at the height it has", () => {
    const box = (top: number, height: number) => ({ top, height, left: 0, width: 390, right: 390, bottom: top + height, x: 0, y: top, toJSON: () => null });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.tagName === "BUTTON") return box(240, 36);
      return this.getAttribute("data-detent") === "half" ? box(292, 372) : box(132, 532);
    });
    const page = (open: boolean) => <><button type="button">Install</button><Window open={open} /></>;
    const view = render(page(false));
    screen.getByRole("button").focus();
    view.rerender(page(true));
    act(frame);
    act(frame);
    // On the row's top edge with the height it has, 372, and not the 532 it could have.
    expect(topBefore(372)).toBeCloseTo(240);
  });

  it("changes its height by degrees only once it is in", () => {
    const sheet = readFileSync("components/foundation/overlays/SheetMotion.module.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const moving = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => /transition:[^;]*max-height/.test(body)).flatMap(([, of]) => of.split(","));
    expect(moving).toHaveLength(2);
    for (const of of moving) expect(of).toContain('[data-visible="true"]');
  });

  it("is waited for no longer once it has been closed", () => {
    const view = pressed();
    act(() => { frame(); frame(); });
    view.rerender(<Window open={false} />);
    act(frame);
    expect(standing()?.shown).toBe("false");
    expect(frames.size).toBe(0);
  });
});

describe("any window", () => {
  it("comes to rest when it has stopped, however late it set out", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let moving = ["opacity", "transform"];
    HTMLElement.prototype.getAnimations = () => moving.map((transitionProperty) => ({ transitionProperty }) as unknown as Animation);
    try {
      const resting = () => screen.getByRole("dialog").dataset.settled;
      pressed();
      act(frame);
      act(frame);
      expect(standing()?.shown).toBe("true");
      // Long enough for the way in, had the phone not been busy.
      act(() => { vi.advanceTimersByTime(400); });
      expect(resting()).toBe("false");
      moving = ["opacity"];
      act(() => { vi.advanceTimersByTime(50); });
      expect(resting()).toBe("true");
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "getAnimations");
      vi.useRealTimers();
    }
  });

  it("that is short has its one height, late or not", () => {
    tall = 300;
    pressed();
    act(() => { frame(); frame(); });
    act(frame);
    expect(standing()).toEqual({ shown: "true", height: "whole" });
  });

  it.each<[string, Kind, number]>([
    ["that takes the whole screen", { presentation: "fullscreen" }, 390],
    ["that may not be closed yet", { closeDisabled: true }, 390],
    ["on a wide screen", {}, 640],
  ])("%s has its one height too, late or not", (_, kind, width) => {
    vi.stubGlobal("innerWidth", width);
    pressed(kind);
    act(() => { frame(); frame(); });
    act(frame);
    expect(standing()).toEqual({ shown: "true", height: "whole" });
  });

  it("grows out of its row too when its page has it ready only later", () => {
    tall = 300;
    const box = (top: number, height: number) => ({ top, height, left: 0, width: 390, right: 390, bottom: top + height, x: 0, y: top, toJSON: () => null });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return this.tagName === "BUTTON" ? box(240, 36) : box(364, 300);
    });
    const page = (open: boolean, drawn: boolean) => <><button type="button">Install</button><Window open={open} drawn={drawn} /></>;
    const view = render(page(false, false));
    screen.getByRole("button").focus();
    view.rerender(page(true, false));
    for (let passed = 0; passed < 5; passed++) act(frame);
    view.rerender(page(true, true));
    act(frame);
    expect(standing()).toEqual({ shown: "true", height: "whole" });
    expect(screen.getByRole("dialog").dataset.origin).toBe("true");
    expect(topBefore(300)).toBeCloseTo(240);
  });

  it("whose page has gone is not waited for", () => {
    const view = render(<Window open={false} drawn={false} />);
    view.rerender(<Window open drawn={false} />);
    for (let passed = 0; passed < 5; passed++) act(frame);
    expect(frames.size).toBe(1);
    view.unmount();
    expect(frames.size).toBe(0);
  });

  it("that never comes is not waited for without end", () => {
    const view = render(<Window open={false} drawn={false} />);
    view.rerender(<Window open drawn={false} />);
    let passed = 0;
    while (frames.size && passed < 1000) { act(frame); passed++; }
    expect(passed).toBeLessThan(200);
    // And stands, should it come after all, rather than stay out of sight.
    view.rerender(<Window open />);
    expect(standing()?.shown).toBe("true");
  });
});
