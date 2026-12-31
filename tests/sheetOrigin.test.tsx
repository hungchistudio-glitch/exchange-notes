import { readFileSync } from "node:fs";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BottomSheet from "@/components/foundation/overlays/BottomSheet";

/*
 * Where a sheet grows from.
 *
 * jsdom measures everything as zero, and the whole feature is a measurement —
 * so the boxes are stubbed here. What is actually being pinned is the
 * decision made from them: an origin that can be seen is used, one that has
 * gone or scrolled off screen is not, and the sheet is never left believing
 * in a point the reader cannot see.
 */

const PANEL = { left: 0, top: 200, width: 400, height: 500 };

function rect(box: { left: number; top: number; width: number; height: number }) {
  return {
    ...box,
    right: box.left + box.width,
    bottom: box.top + box.height,
    x: box.left,
    y: box.top,
    toJSON: () => box,
  } as DOMRect;
}

/** What the sheet was each time the page asked for a place or a size of it: the browser settles it there and then. */
let settledAs: { visible?: string; origin?: string; measuring: boolean }[] = [];

function settles(element: Element) {
  if (!(element instanceof HTMLElement) || element.getAttribute("role") !== "dialog") return;
  settledAs.push({ visible: element.dataset.visible, origin: element.dataset.origin, measuring: "measuring" in element.dataset });
}

/** Panels measure as PANEL, the page as the whole screen; anything tagged data-test-box uses its own. */
function stubBoxes() {
  settledAs = [];
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      settles(this);
      const box = this.getAttribute("data-test-box");
      if (box) return rect(JSON.parse(box));
      if (this.getAttribute("role") === "dialog") return rect(PANEL);
      if (this === document.body) return rect({ left: 0, top: 0, width: 400, height: 800 });
      return rect({ left: 0, top: 0, width: 0, height: 0 });
    },
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    settles(this);
    return 0;
  });
}

async function frames() {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

/** Tapped, and let in. */
async function opened(box: { left: number; top: number; width: number; height: number }) {
  const tagged = JSON.stringify(box);
  const view = render(<Host open={false} box={tagged} />);
  fireEvent.pointerDown(screen.getByRole("button", { name: "Open list picker" }));
  view.rerender(<Host open box={tagged} />);
  await frames();
  await frames();
  expect(panel()).toHaveAttribute("data-visible", "true");
  return view;
}

function panel() {
  return screen.getByRole("dialog");
}

/** Where its top edge is before it sets out. It is made small about its lower edge, and moved from there. */
function topBefore() {
  const [from, scale] = ["--sheet-from-y", "--sheet-from-scale"].map((name) => Number.parseFloat(panel().style.getPropertyValue(name)));
  return PANEL.top + PANEL.height + from - PANEL.height * scale;
}

function Host({ open, box }: { open: boolean; box?: string }) {
  return (
    <>
      <button type="button" data-test-box={box}>
        Open list picker
      </button>
      <BottomSheet open={open} onClose={vi.fn()} title="Pick a list">
        <button type="button">Save</button>
      </BottomSheet>
    </>
  );
}

describe("a sheet opened from a control", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    stubBoxes();
    vi.stubGlobal("innerHeight", 800);
    vi.stubGlobal("innerWidth", 400);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("grows out of the row that was tapped", async () => {
    // A 320-wide row, halfway down an 800-tall screen.
    const box = JSON.stringify({ left: 40, top: 400, width: 320, height: 60 });
    const { rerender, unmount } = render(<Host open={false} box={box} />);

    fireEvent.pointerDown(
      screen.getByRole("button", { name: "Open list picker" }),
    );

    rerender(<Host open box={box} />);
    await frames();

    const style = panel().style;

    expect(panel()).toHaveAttribute("data-origin", "true");
    // Both have their middle at 200, and the row's top edge is at 400.
    expect(style.getPropertyValue("--sheet-from-x").trim()).toBe("0px");
    expect(topBefore()).toBeCloseTo(400);
    // 320 / 400, inside the 0.42–0.92 bounds.
    expect(style.getPropertyValue("--sheet-from-scale").trim()).toBe("0.8");

    unmount();
  });

  it("floors the scale so a small button does not smear the sheet", async () => {
    const box = JSON.stringify({ left: 10, top: 300, width: 36, height: 36 });
    const { rerender, unmount } = render(<Host open={false} box={box} />);

    fireEvent.pointerDown(
      screen.getByRole("button", { name: "Open list picker" }),
    );
    rerender(<Host open box={box} />);
    await frames();

    // 36 / 400 is 0.09; the floor holds it at 0.42.
    expect(panel().style.getPropertyValue("--sheet-from-scale").trim()).toBe(
      "0.42",
    );

    unmount();
  });

  it("starts with all of it on the screen, beside a key in the corner", async () => {
    const { unmount } = await opened({ left: 360, top: 20, width: 36, height: 36 });
    // 168 wide there, so its middle is 84 from the edge, at 316, not on the key's at 378.
    expect(panel().style.getPropertyValue("--sheet-from-x")).toBe("116px");
    unmount();
  });

  it("starts no higher than the screen, out of a row half scrolled away", async () => {
    const { unmount } = await opened({ left: 40, top: -30, width: 320, height: 60 });
    expect(topBefore()).toBeCloseTo(0);
    unmount();
  });

  /*
   * A movement begins from what the browser settled last. That was the panel in
   * its own place, being measured: it set out for the row from there, and was
   * let in a frame later, so no sheet was ever seen to grow (until 2026-12-30).
   */
  it("waits over the row, and not at its own place, until it is let in", async () => {
    const { unmount } = await opened({ left: 40, top: 400, width: 320, height: 60 });
    expect(settledAs.filter(({ visible }) => visible === "false").at(-1)).toEqual({ visible: "false", origin: "true", measuring: false });
    unmount();
  });

  it("turns round from where it has got to, closed on its way in", async () => {
    const { unmount } = await opened({ left: 40, top: 400, width: 320, height: 60 });
    // To be measured it is put at its own place: it would jump there first.
    const leave = () => { settledAs = []; act(() => { fireEvent.keyDown(window, { key: "Escape" }); }); };
    leave();
    expect(panel()).toHaveAttribute("data-closing", "true");
    expect(settledAs).toEqual([]);
    expect(panel()).toHaveAttribute("data-origin", "true");
    unmount();
  });

  it("goes on its way out when its page closes it too", async () => {
    const box = { left: 40, top: 400, width: 320, height: 60 };
    const { rerender, unmount } = await opened(box);
    await act(async () => { vi.advanceTimersByTime(400); });
    act(() => { fireEvent.keyDown(window, { key: "Escape" }); });
    expect(panel()).toHaveAttribute("data-closing", "true");
    settledAs = [];
    rerender(<Host open={false} box={JSON.stringify(box)} />);
    await frames();
    expect(settledAs).toEqual([]);
    unmount();
  });

  it("goes back to where the row is by then", async () => {
    const { rerender, unmount } = await opened({ left: 40, top: 400, width: 320, height: 60 });
    await act(async () => { vi.advanceTimersByTime(400); });
    expect(panel()).toHaveAttribute("data-settled", "true");
    // Closed by its page (a language was picked), whose list has moved up meanwhile.
    rerender(<Host open={false} box={JSON.stringify({ left: 40, top: 340, width: 320, height: 60 })} />);
    await frames();
    expect(panel()).toHaveAttribute("data-closing", "true");
    expect(topBefore()).toBeCloseTo(340);
    expect(settledAs.at(-1)).toMatchObject({ origin: "true", measuring: false });
    unmount();
  });

  it("rises the ordinary way when the control has scrolled off screen", async () => {
    // Above the viewport: bottom is negative.
    const box = JSON.stringify({ left: 40, top: -200, width: 320, height: 60 });
    const { rerender, unmount } = render(<Host open={false} box={box} />);

    fireEvent.pointerDown(
      screen.getByRole("button", { name: "Open list picker" }),
    );
    rerender(<Host open box={box} />);
    await frames();

    expect(panel()).not.toHaveAttribute("data-origin");

    unmount();
  });

  it("gives focus back to the tapped control when nothing was focused", async () => {
    // A tap on iOS does not focus the button, so `document.activeElement` is
    // the document — which is the same as having nowhere to send focus back.
    const box = JSON.stringify({ left: 40, top: 400, width: 320, height: 60 });
    const { rerender, unmount } = render(<Host open={false} box={box} />);

    const opener = screen.getByRole("button", { name: "Open list picker" });
    expect(document.activeElement).toBe(document.body);

    fireEvent.pointerDown(opener);
    rerender(<Host open box={box} />);
    await frames();

    expect(panel()).toHaveFocus();

    rerender(<Host open={false} box={box} />);
    // The exit schedules its unmount from inside a frame, so the frame has to
    // run before the clock is worth advancing.
    await frames();
    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    expect(opener).toHaveFocus();

    unmount();
  });

  it("rises the ordinary way when nothing was tapped", async () => {
    const { rerender, unmount } = render(<Host open={false} />);

    // The last tap was long ago. What has the focus is the page, and it is no place to come from.
    vi.spyOn(performance, "now").mockReturnValue(performance.now() + 5000);
    expect(document.activeElement).toBe(document.body);
    rerender(<Host open />);
    await frames();

    expect(panel()).not.toHaveAttribute("data-origin");

    unmount();
  });
});

it("lets nothing be seen before the lookup's own sheet", () => {
  // It was a white screen, for a frame or more, before the sheet grew out of its key.
  const waiting = /loading: \(\) => \(([\s\S]*?)\),\n/.exec(readFileSync("contexts/LexiconSearchContext.tsx", "utf8"))?.[1];
  expect(waiting).toContain("fixed inset-0");
  expect(waiting).not.toMatch(/bg-|background/);
});

describe("the stylesheet of the sheets", () => {
  const sheet = readFileSync("components/foundation/overlays/SheetMotion.module.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, of, body]) => ({ of: of.split(",").map((each) => each.trim()), body }));

  it("lets a sheet travel only on its way in and on its way out", () => {
    const travelling = rules.filter(({ body }) => /transition:[^;]*\btransform\b/.test(body)).flatMap(({ of }) => of);
    expect(travelling.length).toBeGreaterThan(3);
    // Out of sight and waiting, it is where it is put, at once.
    for (const each of travelling) expect(each).toMatch(/\[data-visible="true"\]|\[data-closing="true"\]/);
  });

  it("keeps a sheet on its foot on the way, so that what comes to it goes on its top", () => {
    // Where it starts is counted from that edge too: `topBefore`, above.
    const growing = rules.filter(({ of, body }) => of.every((each) => each.includes('[data-origin="true"]')) && /transform-origin/.test(body));
    expect(growing.map(({ body }) => /transform-origin: ([^;]+)/.exec(body)?.[1])).toEqual(["50% 100%"]);
  });

  it("lets nothing travel for a reader who asked for less movement", () => {
    const less = sheet.slice(sheet.indexOf("prefers-reduced-motion"));
    // Most of what sets a movement is more specific than a class on its own.
    expect(less).toMatch(/transition-duration: 1ms !important/);
    expect(less).toMatch(/transition-delay: 0s !important/);
    expect(less).toMatch(/\.panel:not\(\[data-visible="true"\]\) \{\s*transform: none !important/);
  });
});
