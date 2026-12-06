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
  BASE_ROLL,
  DOLPHIN_BOUNDS,
  calfOf,
  dolphinAt,
  dolphinBodyPoints,
  dolphinJoin,
  dolphinMoving,
  dolphinPoints,
  insideDolphin,
  leapEnds,
  leapMoments,
  placeInBody,
  type DolphinMotion,
  type Leap,
} from "@/components/landing/school/dolphin";
import { linesOf, within } from "@/components/landing/school/textLines";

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

  it("flies as anything thrown does: even across, falling ever faster", () => {
    // Even steps in time are even steps across.
    const step = leap.leap / 10;
    const xs = Array.from({ length: 9 }, (_, i) => dolphinAt(leap, leap.gather + step * (i + 1)).pose.x);
    const dx = xs.map((x, i) => (i ? x - xs[i - 1] : 0)).slice(1);
    for (const d of dx) expect(d).toBeCloseTo(dx[0], 6);
    // And down the screen, its speed changes by the same amount each step: gravity.
    const ys = Array.from({ length: 7 }, (_, i) => dolphinAt(leap, leap.gather + step * (i + 1)).pose.y);
    const dy = ys.map((y, i) => (i ? y - ys[i - 1] : 0)).slice(1);
    const ddy = dy.map((d, i) => (i ? d - dy[i - 1] : 0)).slice(1);
    for (const a of ddy) expect(a).toBeCloseTo(ddy[0], 6);
    expect(ddy[0]).toBeGreaterThan(0);
  });

  it("noses up as it leaves and down as it goes in", () => {
    const right: Leap = { ...leap, to: { x: 760, y: 600 } };
    const out = dolphinAt(right, right.gather + 1).pose.heading;
    const top = dolphinAt(right, right.gather + right.leap * 0.4).pose.heading;
    const going = dolphinAt(right, right.gather + right.leap * 0.95).pose.heading;
    // Screen y is down: up is a negative heading.
    expect(out).toBeLessThan(-0.5);
    expect(Math.abs(top)).toBeLessThan(0.3);
    expect(going).toBeGreaterThan(0.5);
  });
  const still: DolphinMotion = { roll: 0, flex: 0, stroke: 0, beat: 0 };
  const facing = (flip: boolean) => ({ x: 0, y: 0, length: 200, heading: flip ? Math.PI : 0, flip });

  it("keeps its back up whichever way it faces", () => {
    const fin = { x: -0.06, up: 0.08, across: 0, axis: 0.07 };
    // Screen y is down: the fin is above the centre both ways.
    expect(placeInBody(fin, facing(false), still).y).toBeLessThan(0);
    expect(placeInBody(fin, facing(true), still).y).toBeLessThan(0);
    // And its snout leads.
    const snout = { x: 0.5, up: 0, across: 0, axis: 0 };
    expect(placeInBody(snout, facing(false), still).x).toBeGreaterThan(0);
    expect(placeInBody(snout, facing(true), still).x).toBeLessThan(0);
  });

  it("turns round its long axis: half a turn puts its fin under it, a quarter turns it to us", () => {
    const fin = { x: -0.06, up: 0.08, across: 0, axis: 0 };
    expect(placeInBody(fin, facing(false), { ...still, roll: Math.PI }).y).toBeGreaterThan(0);
    const turned = placeInBody(fin, facing(false), { ...still, roll: Math.PI / 2 });
    expect(Math.abs(turned.y)).toBeLessThan(1e-6);
    expect(Math.abs(turned.z)).toBeCloseTo(16, 6);
  });

  it("strokes up and down with its flukes, its head steady", () => {
    const head = { x: 0.4, up: 0, across: 0, axis: 0 };
    const fluke = { x: -0.5, up: 0, across: 0.05, axis: 0 };
    const a = { ...still, stroke: 1, beat: 0 };
    const b = { ...still, stroke: 1, beat: Math.PI };
    expect(placeInBody(head, facing(false), a).y).toBeCloseTo(placeInBody(head, facing(false), b).y, 6);
    expect(Math.abs(placeInBody(fluke, facing(false), a).y - placeInBody(fluke, facing(false), b).y)).toBeGreaterThan(20);
    // Up and down, not side to side: the flukes keep their place across.
    expect(placeInBody(fluke, facing(false), a).z).toBeCloseTo(placeInBody(fluke, facing(false), b).z, 6);
  });

  it("gives every place a point of a round body, flat flukes across it", () => {
    const body = dolphinBodyPoints(400);
    expect(body.length).toBe(1600);
    expect(dolphinBodyPoints(400)).toEqual(body);
    let near = 0;
    let far = 0;
    for (let i = 0; i < 400; i += 1) {
      const across = body[i * 4 + 2];
      if (across > 0.01) near += 1;
      if (across < -0.01) far += 1;
      // The flukes lie flat: wide across, barely up.
      if (body[i * 4] < -0.42) expect(Math.abs(body[i * 4 + 1])).toBeLessThan(0.02);
    }
    // Both sides of it.
    expect(near).toBeGreaterThan(80);
    expect(far).toBeGreaterThan(80);
  });

  it("strokes harder and faster as it nears the surface, and holds still in the air", () => {
    const early = dolphinMoving(leap, 50).motion;
    const late = dolphinMoving(leap, leap.gather - 50).motion;
    expect(late.stroke).toBeGreaterThan(early.stroke);
    const beatEarly = dolphinMoving(leap, 100).motion.beat - dolphinMoving(leap, 0).motion.beat;
    const beatLate = dolphinMoving(leap, leap.gather).motion.beat - dolphinMoving(leap, leap.gather - 100).motion.beat;
    expect(beatLate).toBeGreaterThan(beatEarly * 1.5);
    expect(dolphinMoving(leap, leap.gather + leap.leap * 0.5).motion.stroke).toBeLessThan(0.05);
  });

  it("leaps an arc on its back's side, and spins its turns, going in on its side", () => {
    const arc = dolphinMoving(leap, leap.gather + leap.leap * 0.5).motion;
    expect(arc.roll).toBeCloseTo(BASE_ROLL, 6);
    const spinner: Leap = { ...leap, spins: 2 };
    const end = dolphinMoving(spinner, leapEnds(spinner)).motion.roll;
    expect(end).toBeCloseTo(BASE_ROLL + 2 * Math.PI * 2 + Math.PI / 2, 4);
    // It starts to turn under water, and turns faster once it has tucked in, in the air.
    const under = dolphinMoving(spinner, spinner.gather).motion.roll - BASE_ROLL;
    expect(under).toBeGreaterThan(0.1);
    const rate = (from: number) => {
      const a = dolphinMoving(spinner, spinner.gather + spinner.leap * from).motion.roll;
      const b = dolphinMoving(spinner, spinner.gather + spinner.leap * (from + 0.01)).motion.roll;
      return b - a;
    };
    expect(rate(0.5) / rate(0)).toBeCloseTo(2.65, 1);
  });
});

/*
 * Chi, 2026-12-06 (手機版目前看不到海豚): the dolphin forms on the screen,
 * is called by a tap on the word and out of the Earth, made of part of
 * the school whose fish join and leave in streams; with her calf (母子一對).
 */
describe("the dolphin seen more", () => {
  const leap: Leap = { from: { x: 300, y: 360 }, to: { x: 60, y: 600 }, rise: 150, length: 330, gather: 1600, leap: 1800 };

  it("swims in to where it leaps from, gliding, then sprinting to leave the water at its leap's speed", () => {
    const start = dolphinAt({ ...leap, approach: 150 }, 0).pose;
    const ready = dolphinAt({ ...leap, approach: 150 }, leap.gather - 1).pose;
    // Back along its heading (down and to the right, here) at first, about as far as it was asked to come.
    const away = Math.hypot(start.x - leap.from.x, start.y - leap.from.y);
    expect(away).toBeGreaterThan(leap.length * 0.35 + 150 - 40);
    expect(start.x).toBeGreaterThan(leap.from.x);
    expect(start.y).toBeGreaterThan(leap.from.y);
    expect(Math.hypot(ready.x - leap.from.x, ready.y - leap.from.y)).toBeLessThan(2);
    // As fast as it leaves the water, the moment before.
    const speed = (t: number) => {
      const a = dolphinAt(leap, t).pose;
      const b = dolphinAt(leap, t + 4).pose;
      return Math.hypot(b.x - a.x, b.y - a.y) / 0.004;
    };
    const { leaving } = leapMoments(leap);
    expect(speed(leap.gather - 8)).toBeGreaterThan(Math.hypot(leaving.x, leaving.y) * 0.95);
    expect(speed(leap.gather + 4)).toBeCloseTo(Math.hypot(leaving.x, leaving.y), -1);
    // Slower in its glide than its sprint.
    expect(speed(leap.gather * 0.6)).toBeLessThan(speed(leap.gather - 8) * 0.5);
    // Never back the way it came.
    let last = Infinity;
    for (let t = 0; t < leap.gather; t += 20) {
      const p = dolphinAt(leap, t).pose;
      const left = Math.hypot(p.x - leap.from.x, p.y - leap.from.y);
      expect(left).toBeLessThanOrEqual(last + 1e-6);
      last = left;
    }
  });

  it("has a calf beside her, smaller, on a lower arc inside hers, in first", () => {
    const calf = calfOf(leap);
    expect(calf.length).toBeCloseTo(leap.length * 0.7);
    expect(leapEnds(calf)).toBeLessThan(leapEnds(leap));
    // Leaving behind her (she swims left, here), going in before her.
    expect(calf.from.x).toBeGreaterThan(leap.from.x);
    expect(calf.to.x).toBeGreaterThan(leap.to.x);
    // Its arc lower than hers all the way over.
    for (let s = 0.1; s < 0.9; s += 0.1) {
      const her = dolphinAt(leap, leap.gather + leap.leap * s).pose;
      const its = dolphinAt(calf, calf.gather + calf.leap * s).pose;
      expect(its.y).toBeGreaterThan(her.y);
    }
  });

  it("knows when it leaves the water, comes down through the surface, and is in", () => {
    const into: Leap = { ...leap, surface: 520 };
    const moments = leapMoments(into);
    expect(moments.out).toBe(into.gather);
    expect(moments.in).toBe(leapEnds(into));
    expect(moments.through).not.toBeNull();
    const at = dolphinAt(into, moments.through!.at).pose;
    expect(at.y).toBeCloseTo(520, 0);
    expect(at.x).toBeCloseTo(moments.through!.x, 0);
    // Without a surface, none to come through.
    expect(leapMoments(leap).through).toBeNull();
  });

  it("has its fish join in streams, and leave as a splash once it is in", () => {
    expect(dolphinJoin(leap, 0, 500, 1100)).toBe(0);
    expect(dolphinJoin(leap, 250, 500, 1100)).toBeCloseTo(0.5);
    expect(dolphinJoin(leap, 600, 500, 1100)).toBe(1);
    // The school swimming in as one is in it from the start.
    expect(dolphinJoin(leap, 0, 0, 1100)).toBe(1);
    const end = leapEnds(leap);
    expect(dolphinJoin(leap, end - 1, 500, 1100)).toBe(1);
    expect(dolphinJoin(leap, end + 550, 500, 1100)).toBeCloseTo(0.5);
    expect(dolphinJoin(leap, end + 1100, 500, 1100)).toBe(0);
    expect(dolphinJoin(leap, end + 5000, 500, 1100)).toBe(0);
  });
});

describe("the words the fish swim round, line by line", () => {
  const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

  it("makes one box of each line, as wide as its words", () => {
    // The title as the phone draws it: its lines overlap a little, and its
    // spans each give a rect.
    const lines = linesOf([
      rect(18, 214, 233, 283),
      rect(18, 264, 45, 333),
      rect(45, 264, 56, 333),
      rect(56, 264, 220, 333),
      rect(18, 314, 207, 383),
      rect(18, 214, 233, 283),
    ]);
    expect(lines).toEqual([
      [18, 214, 215, 69],
      [18, 264, 202, 69],
      [18, 314, 189, 69],
    ]);
  });

  it("leaves out what has no size", () => {
    expect(linesOf([rect(17, 223, 18, 224), rect(58, 189, 339, 204)])).toEqual([[58, 189, 281, 15]]);
    expect(linesOf([])).toEqual([]);
  });

  it("keeps an element's own words, not an overlay reaching past it", () => {
    const own = rect(18, 224, 372, 474);
    expect(within([rect(17, 213, 1157, 282), rect(18, 264, 220, 333)], own)).toEqual([rect(18, 264, 220, 333)]);
    // A little over is still its own: the title's tall first and last
    // lines run 10 px past its box.
    expect(within([rect(17, 214, 233, 283), rect(18, 414, 231, 483)], own)).toHaveLength(2);
    expect(within([rect(18, 120, 233, 180)], own)).toEqual([]);
  });
});
