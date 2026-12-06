import { afterEach, describe, expect, it } from "vitest";

import { rippleAt, startTitleRipple } from "@/components/landing/heroRipple";
import { lineRoom } from "@/components/landing/heroLife";
import { surfaceHeight } from "@/components/landing/school/splash";
import { idleDrift, tiltFromOrientation } from "@/components/landing/school/tilt";

/*
 * The landing's first screen as water (Chi, 2026-12-06): a living surface
 * on the card's edge, the phone's tilt parting the layers, the title
 * stirred by a finger, and the title's word changing language without a
 * gap or a jump.
 */
describe("the sea's surface", () => {
  it("swells a little on its own", () => {
    for (let x = 0; x < 400; x += 13) {
      for (const now of [0, 700, 4100]) expect(Math.abs(surfaceHeight(x, now, []))).toBeLessThan(2.2);
    }
  });

  it("dips where a fish strikes it, and the ripple runs out from there", () => {
    const kick = { x: 200, born: 1000, strength: 1.4 };
    const still = surfaceHeight(200, 1050, []);
    expect(surfaceHeight(200, 1050, [kick])).toBeLessThan(still - 4);
    // Half a second on, the crests are about 120 px out on each side, and not at the middle.
    const out = (x: number) => Math.abs(surfaceHeight(x, 1500, [kick]) - surfaceHeight(x, 1500, []));
    const near = Math.max(...[100, 105, 110, 115, 120, 125, 130, 135, 140].map((d) => out(200 + d)));
    expect(near).toBeGreaterThan(1);
    expect(out(200 + 320)).toBeLessThan(0.05);
  });

  it("is still again once a strike has run its course", () => {
    const kick = { x: 200, born: 0, strength: 1.4 };
    expect(surfaceHeight(200, 2700, [kick])).toBeCloseTo(surfaceHeight(200, 2700, []));
  });
});

describe("the phone's tilt", () => {
  it("is nothing for a phone held level, a whole lean at eighteen degrees", () => {
    const level = tiltFromOrientation(0, 0, 0);
    expect(level.x).toBeCloseTo(0);
    expect(level.y).toBeCloseTo(0);
    expect(tiltFromOrientation(0, 18, 0).x).toBeCloseTo(1);
    expect(tiltFromOrientation(18, 0, 0).y).toBeCloseTo(1);
  });

  it("follows the screen when it is turned on its side", () => {
    // Turned a quarter, the phone's left-right tip is the screen's up-down.
    const turned = tiltFromOrientation(0, 18, 90);
    expect(turned.x).toBeCloseTo(0);
    expect(Math.abs(turned.y)).toBeCloseTo(1);
  });

  it("drifts slowly, and never far, when nothing leans it", () => {
    for (let now = 0; now < 60_000; now += 777) {
      const drift = idleDrift(now);
      expect(Math.abs(drift.x)).toBeLessThanOrEqual(0.32);
      expect(Math.abs(drift.y)).toBeLessThanOrEqual(0.22);
    }
    const a = idleDrift(10_000);
    const b = idleDrift(10_016);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.01);
  });
});

describe("the title stirred like water", () => {
  it("lifts a letter as the crest reaches it, and leaves it still after", () => {
    const ripple = { x: 0, y: 0, born: 0, strength: 1 };
    expect(rippleAt(84, 0, 0, [])).toEqual({ dx: 0, dy: 0, turn: 0 });
    // The crest runs at 420 px/s: 84 px out at 0.2 s.
    expect(rippleAt(84, 0, 200, [ripple]).dy).toBeLessThan(-5);
    // Long before it arrives, nothing.
    expect(Math.abs(rippleAt(400, 0, 50, [ripple]).dy)).toBeLessThan(0.05);
    const after = rippleAt(84, 0, 1700, [ripple]);
    expect(after).toEqual({ dx: 0, dy: 0, turn: 0 });
  });

  it("rocks the letters on either side of the finger opposite ways", () => {
    const ripple = { x: 100, y: 0, born: 0, strength: 1 };
    const left = rippleAt(40, 0, 160, [ripple]);
    const right = rippleAt(160, 0, 160, [ripple]);
    expect(left.turn).toBeCloseTo(-right.turn);
    expect(left.dx).toBeCloseTo(-right.dx);
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("splits the title into letters on the first touch, keeps the phrase word whole, and is still when stopped", async () => {
    document.body.innerHTML = `
      <section id="stage"><h1 data-journey-title="">
        <span class="sr-only">Notes that travel</span>
        <span aria-hidden="true">
          <span><span style="white-space:nowrap"><span data-journey-unit="">Notes</span></span> </span>
          <span><span style="white-space:nowrap"><span data-journey-unit="" data-title-word="">phrase</span></span> </span>
        </span>
      </h1></section>`;
    const stage = document.getElementById("stage")!;
    const stop = startTitleRipple(stage);
    const title = stage.querySelector("h1")!;
    title.dispatchEvent(new MouseEvent("pointerdown", { clientX: 10, clientY: 10 }));
    const units = stage.querySelectorAll("[data-journey-unit]");
    expect(units[0].querySelectorAll("[data-ripple-letter]")).toHaveLength(5);
    expect(units[0].textContent).toBe("Notes");
    expect(units[1].querySelectorAll("[data-ripple-letter]")).toHaveLength(0);
    expect(units[1].textContent).toBe("phrase");
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    stop();
    for (const el of Array.from(stage.querySelectorAll<HTMLElement>("[data-ripple-letter], [data-title-word]"))) {
      expect(el.style.translate).toBe("");
      expect(el.style.rotate).toBe("");
    }
  });
});

describe("the title's word, drawn at its own width", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  /** Lays out boxes by hand: jsdom draws nothing. */
  function place(el: Element, left: number, top: number, width: number, height = 40) {
    el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) });
  }

  it("knows how much of its line is free, so a longer word slides what follows only that far", () => {
    document.body.innerHTML = `
      <h1 style="font-size:40px">
        <span><span><span data-journey-unit="" id="a">a</span></span> </span>
        <span><span><span data-journey-unit="" data-title-word="" id="w">phrase</span><span data-journey-unit="" id="dot">.</span></span> </span>
        <span><span><span data-journey-unit="" id="b">Discover</span></span></span>
      </h1>`;
    const h1 = document.querySelector("h1")!;
    place(h1, 0, 0, 360, 80);
    place(document.getElementById("a")!, 0, 0, 30);
    place(document.getElementById("w")!, 40, 0, 130);
    place(document.getElementById("dot")!, 170, 0, 12);
    place(document.getElementById("b")!, 0, 40, 200);
    // The line ends at 182 of 360; the next line's word is not counted.
    expect(lineRoom(document.getElementById("w")!)).toBe(360 - 182 - 1);
  });
});
