import { afterEach, describe, expect, it, vi } from "vitest";

import { playLoginPrint, printField } from "@/components/auth/loginPrint";
import { encodeDistances, signedDistances } from "@/components/launch/markField";
import {
  PRINT_BAND,
  PRINT_MATERIALS,
  PRINT_SPEED,
  printDuration,
  printHead,
  printInk,
  printMaterialAt,
  wipeStops,
} from "@/components/auth/loginPrintTimeline";

/*
 * The sign-in card is printed (Chi, 2026-12-05: 掃描列印): a head runs down
 * it and every row goes through halftone, contour layers and liquid glass,
 * then ink. From the landing page the wipe that clears its night is the
 * head (接成一段).
 */
describe("the print's bands", () => {
  it("puts every row through the three materials in order, then ink", () => {
    const seen: number[] = [];
    for (let depth = -10; depth <= PRINT_BAND * 4; depth += 5) {
      const material = printMaterialAt(depth);
      if (seen.at(-1) !== material) seen.push(material);
    }
    expect(seen).toEqual([-1, 0, 1, 2, 3]);
    expect(printInk(printHead(1000))).toBeCloseTo(1000 * PRINT_SPEED - PRINT_MATERIALS * PRINT_BAND);
  });

  it("prints a card in about a second and a half", () => {
    const ms = printDuration(464);
    expect(ms).toBeGreaterThan(1100);
    expect(ms).toBeLessThan(1600);
    // Its last row reaches ink exactly then.
    expect(printInk(printHead(ms))).toBeCloseTo(464);
  });

  it("with no materials to draw, inks each row as the head reaches it", () => {
    expect(printMaterialAt(0, 0)).toBe(3);
    expect(printInk(200, 0)).toBe(200);
  });
});

describe("the landing's wipe as the head", () => {
  const vh = 844;

  it("runs fast to the card, at the print's pace across it, fast below it", () => {
    const stops = wipeStops(190, 654, vh, 340);
    const fast = vh / 340;
    expect(stops.reachCard).toBeCloseTo(190 / fast);
    expect((654 - 190) / (stops.leaveCard - stops.reachCard)).toBeCloseTo(PRINT_SPEED);
    expect(stops.duration - stops.leaveCard).toBeCloseTo((vh - 654) / fast);
    // The print starts as the line reaches the card's top.
    expect(stops.printFrom).toBeCloseTo(stops.reachCard);
  });

  it("starts the print part way down a card that begins above the screen", () => {
    const stops = wipeStops(-62, 500, vh, 340);
    expect(stops.top).toBe(0);
    expect(stops.reachCard).toBe(0);
    // The head was at the card's top before the wipe began: 62 px of it.
    expect(printHead(-stops.printFrom)).toBeCloseTo(62);
  });

  it("never runs backwards, whatever the card's box", () => {
    for (const [top, bottom] of [[0, 0], [900, 1200], [400, 300], [-50, -10]]) {
      const stops = wipeStops(top, bottom, vh, 340);
      expect(stops.reachCard).toBeLessThanOrEqual(stops.leaveCard);
      expect(stops.leaveCard).toBeLessThanOrEqual(stops.duration);
    }
  });
});

describe("the printed field", () => {
  /** RGBA pixels with alpha 255 inside the given rectangles. */
  const drawing = (width: number, height: number, rects: [number, number, number, number][]) => {
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (const [x0, y0, x1, y1] of rects) {
      for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) pixels[(y * width + x) * 4 + 3] = 255;
    }
    return pixels;
  };

  it("gives each part its own stroke, so thin letters and a fat key both read as glass", () => {
    // At 1.5 texels a CSS px: a thin bar (a letter) high up, a thick one (the key) low down.
    const width = 120;
    const height = 300;
    const pixels = drawing(width, height, [[15, 30, 105, 36], [15, 200, 105, 260]]);
    const read = (x0: number, y0: number, w: number, h: number) => {
      const out = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y += 1) out.set(pixels.subarray(((y0 + y) * width + x0) * 4, ((y0 + y) * width + x0 + w) * 4), y * w * 4);
      return out;
    };
    const field = printField(read, width, height, [
      { box: { left: 10, top: 20, width: 60, height: 4 } },
      { box: { left: 10, top: 133, width: 60, height: 40 }, stroke: 30 },
    ]);
    const thin = field.strokes![33 * width + 60];
    const thick = field.strokes![230 * width + 60];
    expect(thin).toBeGreaterThanOrEqual(2);
    expect(thin).toBeLessThanOrEqual(4);
    expect(thick).toBe(30);
    expect(field.data.length).toBe(width * height);
    // Worked out only round the parts, and the same there as over the whole drawing.
    const everywhere = encodeDistances(signedDistances(pixels, width, height, 4, 3), field.spread);
    for (const at of [33 * width + 60, 26 * width + 60, 40 * width + 10, 230 * width + 60, 196 * width + 50, 262 * width + 108]) {
      expect(field.data[at]).toBe(everywhere[at]);
    }
    // Far from every part, simply far.
    expect(field.data[120 * width + 60]).toBe(255);
    // The canvas is centred on the field.
    expect(field.centreX).toBe(width / 2);
    expect(field.centreY).toBe(height / 2);
  });
});

describe("playing the print", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  /* jsdom draws no frames: one is asked for and never comes. */
  const motion = () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
    vi.stubGlobal("Path2D", undefined);
  };

  const card = () => {
    const section = document.body.appendChild(document.createElement("section"));
    section.setAttribute("data-print", "wait");
    const content = section.appendChild(document.createElement("div"));
    content.setAttribute("data-print-content", "");
    // The stylesheet's hold on a waiting card's content (LoginScreen.module.css).
    content.style.clipPath = "inset(0px 0px 100% 0px)";
    return section;
  };

  it("leaves a card that is already being read as it is", () => {
    motion();
    const section = card();
    (section.firstElementChild as HTMLElement).style.clipPath = "none";
    playLoginPrint(section);
    expect(section.getAttribute("data-print")).toBe("done");
  });

  it("prints a card with nothing to draw in its bands, and lets go of it", () => {
    motion();
    const section = card();
    const print = playLoginPrint(section);
    expect(section.getAttribute("data-print")).toBe("wait");
    print.start();
    // A card with no height is printed as soon as it starts.
    expect(section.getAttribute("data-print")).toBe("done");
    expect(section.hasAttribute("data-print-yumi")).toBe(true);
    expect((section.firstElementChild as HTMLElement).style.clipPath).toBe("");
    expect(section.querySelector("canvas, [data-print-head]")).toBeNull();
  });

  it("puts a card it was stopped on back to waiting", () => {
    motion();
    const section = card();
    const print = playLoginPrint(section);
    print.start(performance.now() + 10_000);
    expect(section.getAttribute("data-print")).toBe("play");
    print.cancel();
    expect(section.getAttribute("data-print")).toBe("wait");
    expect(section.querySelector("canvas, [data-print-head]")).toBeNull();
  });
});
