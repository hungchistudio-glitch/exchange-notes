import { describe, expect, it } from "vitest";

import {
  HERO_PRINT_BANDS,
  HERO_PRINT_MS,
  bandStrips,
  heroPrintHead,
  heroPrintInk,
  stripOrder,
} from "@/components/landing/heroPrintClock";
import {
  DOLPHIN_BOUNDS,
  dolphinAt,
  dolphinPoints,
  insideDolphin,
  leapEnds,
  leapProgress,
  placeInPose,
  type Leap,
} from "@/components/landing/school/dolphin";

/*
 * The landing's first screen printed (Chi, 2026-12-05: 整個首屏掃描列印) and
 * its school arriving as a dolphin that dives into the card's word
 * (魚群化成海豚).
 */
describe("the first screen's print, by the clock", () => {
  it("runs the head from the top to the bands past the foot, in a straight line", () => {
    const travel = 844 + HERO_PRINT_BANDS;
    expect(heroPrintHead(-10, travel)).toBe(0);
    expect(heroPrintHead(0, travel)).toBe(0);
    expect(heroPrintHead(HERO_PRINT_MS / 2, travel)).toBeCloseTo(travel / 2);
    expect(heroPrintHead(HERO_PRINT_MS, travel)).toBe(travel);
    expect(heroPrintHead(HERO_PRINT_MS * 3, travel)).toBe(travel);
    // The ink is the bands behind the head: at the end it is the screen's foot.
    expect(heroPrintInk(travel)).toBe(844);
  });

  it("works out the head's strips first, then the bands behind it, then the rest, each once", () => {
    const rows = 1000;
    const strip = 36;
    const count = Math.ceil(rows / strip);
    const head = 400;
    const ink = head - 330;
    const order = stripOrder(rows, strip, head, ink, 4);
    const at = Math.floor(head / strip);
    expect(order.slice(0, 4)).toEqual([at, at + 1, at + 2, at + 3]);
    // Back up from the head to the ink's strip, which is still partly in a band.
    const band = order.slice(4, 4 + at - Math.floor(ink / strip));
    expect(band).toEqual(Array.from({ length: band.length }, (_, i) => at - 1 - i));
    expect(band.at(-1)).toBe(Math.floor(ink / strip));
    // Then everything below.
    expect(order.slice(4 + band.length)).toEqual(Array.from({ length: count - (at + 4) }, (_, i) => at + 4 + i));
    expect(new Set(order).size).toBe(order.length);
    // Strips wholly inked are never worked out again.
    expect(order.every((index) => (index + 1) * strip > ink)).toBe(true);
  });

  it("keeps to the field at its edges", () => {
    expect(stripOrder(100, 36, -50, -380)).toEqual([0, 1, 2]);
    expect(stripOrder(100, 36, 5000, 4670)).toEqual([2]);
    expect(stripOrder(0, 36, 0, 0)).toEqual([]);
  });

  it("names the strips the bands lie over, from the ink's to the head's", () => {
    expect(bandStrips(1000, 36, 400, 70)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    // Before the ink has come on screen the bands reach the top.
    expect(bandStrips(1000, 36, 100, -230)).toEqual([0, 1, 2]);
    // Past the field's foot there is nothing left to wait on.
    expect(bandStrips(100, 36, 9999, 9000)).toEqual([]);
  });
});

describe("the school as a dolphin", () => {
  it("knows its own shape: body, dorsal fin and flukes, and nothing round it", () => {
    expect(insideDolphin(0, 0)).toBe(true);
    expect(insideDolphin(0.45, 0)).toBe(true); // the beak
    expect(insideDolphin(-0.06, 0.15)).toBe(true); // the dorsal fin
    expect(insideDolphin(-0.49, 0.06)).toBe(true); // a fluke
    expect(insideDolphin(0, 0.18)).toBe(false); // above the back, ahead of the fin
    expect(insideDolphin(0.5, 0.1)).toBe(false);
    expect(insideDolphin(-0.3, -0.12)).toBe(false);
  });

  it("gives every fish a place in it, the same places every time", () => {
    const points = dolphinPoints(500);
    expect(points).toHaveLength(1000);
    for (let i = 0; i < 500; i += 1) {
      expect(insideDolphin(points[i * 2], points[i * 2 + 1]), `fish ${i}`).toBe(true);
      expect(points[i * 2]).toBeGreaterThanOrEqual(DOLPHIN_BOUNDS.left);
      expect(points[i * 2]).toBeLessThanOrEqual(DOLPHIN_BOUNDS.right);
    }
    expect(dolphinPoints(500)).toEqual(points);
    // The whole length of it is filled, snout to flukes.
    const xs = Array.from({ length: 500 }, (_, i) => points[i * 2]);
    expect(Math.min(...xs)).toBeLessThan(-0.4);
    expect(Math.max(...xs)).toBeGreaterThan(0.4);
  });

  const leap: Leap = { from: { x: 420, y: 300 }, to: { x: 80, y: 600 }, rise: 150, length: 240, gather: 1000, leap: 1100 };

  it("gathers, leaps over the top and is in the word as the leap ends", () => {
    expect(dolphinAt(leap, 0).phase).toBe("gather");
    expect(dolphinAt(leap, leap.gather - 1).phase).toBe("gather");
    expect(dolphinAt(leap, leap.gather + 1).phase).toBe("leap");
    const end = dolphinAt(leap, leapEnds(leap));
    expect(end.phase).toBe("in");
    expect(end.pose.x).toBe(leap.to.x);
    expect(end.pose.y).toBe(leap.to.y);
    // Small in the word, so the fish come together where it is.
    expect(end.pose.length).toBeLessThan(leap.length * 0.2);
    // It faces the way it goes: left, here.
    expect(end.pose.flip).toBe(true);
    expect(dolphinAt({ ...leap, to: { x: 900, y: 600 } }, 0).pose.flip).toBe(false);
  });

  it("rises above both ends, by the rise, at the top of the arc", () => {
    let highest = Infinity;
    for (let t = leap.gather; t < leapEnds(leap); t += 10) highest = Math.min(highest, dolphinAt(leap, t).pose.y);
    expect(highest).toBeLessThan(leap.from.y);
    expect(Math.abs(highest - (leap.from.y - leap.rise))).toBeLessThan(2);
  });

  it("eases the leap along the arc without ever going back", () => {
    expect(leapProgress(0)).toBe(0);
    expect(leapProgress(1)).toBe(1);
    expect(leapProgress(0.5)).toBeCloseTo(0.5);
    let last = -1;
    for (let t = 0; t <= 1; t += 0.01) {
      const s = leapProgress(t);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
  });

  it("keeps its back up whichever way it faces", () => {
    const fin = { x: -0.06, y: 0.15 };
    const right = placeInPose(fin, { x: 0, y: 0, length: 200, heading: 0, flip: false }, 0);
    const left = placeInPose(fin, { x: 0, y: 0, length: 200, heading: Math.PI, flip: true }, 0);
    // Screen y is down: the fin is above the centre both ways.
    expect(right.y).toBeLessThan(0);
    expect(left.y).toBeLessThan(0);
    // And its snout leads.
    expect(placeInPose({ x: 0.5, y: 0 }, { x: 0, y: 0, length: 200, heading: 0, flip: false }, 0).x).toBeGreaterThan(0);
    expect(placeInPose({ x: 0.5, y: 0 }, { x: 0, y: 0, length: 200, heading: Math.PI, flip: true }, 0).x).toBeLessThan(0);
  });
});
