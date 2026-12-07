import { describe, expect, it } from "vitest";

import { placeOnEarth, shortTurn } from "@/components/landing/school/FishSchool";
import { distanceField } from "@/components/landing/school/causticLight";
import {
  cityWeight,
  duskOf,
  fishStir,
  grainAlpha,
  grainColour,
  meniscus,
  nightOf,
  spread,
  waterFraction,
} from "@/components/landing/school/titleLight";
import { arcPoint, flightEase } from "@/components/landing/school/wordFlight";
import { LANGUAGE_PLACES } from "@/components/landing/heroEarth";

/*
 * The first screen's title, lit by the sea and the sky (Chi, 2026-12-06:
 * 藍眼淚的字, 字是島，潮水是真的, 此刻的太陽, 一句話從世界那端飛來).
 */
describe("the blue tears in the letters", () => {
  it("runs a bright grain's light on along the stroke, and lets a dim one only fade", () => {
    // Five grains in a row, each the next one's neighbour.
    const nb = new Int32Array(5 * 4).fill(-1);
    for (let i = 0; i < 5; i += 1) {
      nb[i * 4] = i > 0 ? i - 1 : -1;
      nb[i * 4 + 1] = i < 4 ? i + 1 : -1;
    }
    const lit = Float32Array.from([0, 0, 1, 0, 0]);
    const next = spread(lit, new Float32Array(5), nb, 0.95);
    expect(next[2]).toBeCloseTo(0.95, 5);
    expect(next[1]).toBeGreaterThan(0.7);
    expect(next[3]).toBeCloseTo(next[1], 5);
    expect(next[0]).toBe(0);

    const dim = Float32Array.from([0, 0, 0.3, 0, 0]);
    const after = spread(dim, new Float32Array(5), nb, 0.95);
    expect(after[2]).toBeCloseTo(0.285, 5);
    expect(after[1]).toBe(0);
  });

  it("goes from indigo through cyan to a white core", () => {
    expect(grainColour(0)).toEqual([74, 86, 255]);
    expect(grainColour(0.5)).toEqual([92, 225, 255]);
    expect(grainColour(1)).toEqual([233, 253, 255]);
    // Bluer as it goes out.
    expect(grainColour(0.2)[1]).toBeLessThan(grainColour(0.4)[1]);
  });

  it("keeps the ink dark until it is stirred", () => {
    expect(grainAlpha(0.05)).toBe(0);
    expect(grainAlpha(0.3)).toBeGreaterThan(0.3);
    expect(grainAlpha(0.6)).toBe(1);
  });

  it("is stirred by a fish darting by, hardly by one milling round the Earth", () => {
    expect(fishStir(60)).toBe(0);
    expect(fishStir(250)).toBeGreaterThan(0.3);
    expect(fishStir(600)).toBe(1);
  });
});

describe("the tide in the letters", () => {
  it("stands from a little above the foot at low tide to half way at high", () => {
    expect(waterFraction(0)).toBeCloseTo(0.08, 5);
    expect(waterFraction(1)).toBeCloseTo(0.5, 5);
    expect(waterFraction(2)).toBeCloseTo(0.5, 5);
  });

  it("climbs a stroke where the waterline meets it, a little", () => {
    expect(meniscus(50, [50])).toBeCloseTo(1.8, 5);
    expect(meniscus(58, [50])).toBeLessThan(0.01);
    // Two edges close together never lift it more than 2.4 px.
    expect(meniscus(50, [49, 51])).toBeLessThanOrEqual(2.4);
  });
});

describe("the sun on the title", () => {
  it("has the night deep where the sun is well down and none where it is up", () => {
    expect(nightOf(-0.3)).toBe(1);
    expect(nightOf(0.2)).toBe(0);
    // The dusk is where the sun is at the horizon.
    expect(duskOf(-0.02)).toBe(1);
    expect(duskOf(0.4)).toBe(0);
    expect(duskOf(-0.4)).toBe(0);
  });

  it("puts most city lights at the app's cities", () => {
    const tokyo = LANGUAGE_PLACES.ja.place.lon;
    expect(cityWeight(tokyo)).toBeGreaterThan(0.95);
    // The middle of the Pacific, far from all of them.
    expect(cityWeight(-150)).toBeCloseTo(0.16, 2);
    // Across the date line too.
    expect(cityWeight(tokyo + 360)).toBeCloseTo(cityWeight(tokyo), 5);
  });
});

describe("a word flying in from where it is spoken", () => {
  const arc = { from: { x: 300, y: 400 }, to: { x: 100, y: 200 }, lift: 60 };

  it("leaves the place and lands in the word, over both", () => {
    expect(arcPoint(arc, 0)).toEqual({ x: 300, y: 400 });
    expect(arcPoint(arc, 1)).toEqual({ x: 100, y: 200 });
    const mid = arcPoint(arc, 0.5);
    expect(mid.x).toBeCloseTo(200, 5);
    // Lifted over the line between them.
    expect(mid.y).toBeLessThan(300);
    expect(flightEase(0)).toBe(0);
    expect(flightEase(0.5)).toBeCloseTo(0.5, 5);
    expect(flightEase(1)).toBe(1);
  });

  it("finds a city on the school's Earth, on the side facing the reader or not", () => {
    const rect: [number, number, number, number] = [0, 0, 200, 200];
    // A place at the turn's own longitude, on the equator: the middle, in front.
    const front = placeOnEarth({ lat: 0, lon: 30 }, (30 * Math.PI) / 180, 0, rect);
    expect(front.x).toBeCloseTo(100, 5);
    expect(front.y).toBeCloseTo(100, 5);
    expect(front.front).toBe(true);
    // Half the world round: behind.
    expect(placeOnEarth({ lat: 0, lon: -150 }, (30 * Math.PI) / 180, 0, rect).front).toBe(false);
    // North is up.
    expect(placeOnEarth({ lat: 60, lon: 30 }, (30 * Math.PI) / 180, 0, rect).y).toBeLessThan(100);
  });

  it("turns the Earth the short way round", () => {
    expect(shortTurn(0, 1)).toBeCloseTo(1, 5);
    expect(shortTurn(0.2, Math.PI * 2 - 0.2)).toBeCloseTo(-0.4, 5);
    expect(shortTurn(Math.PI * 2 - 0.2, 0.2)).toBeCloseTo(0.4, 5);
    expect(shortTurn(13, 13 + Math.PI * 4 + 0.3)).toBeCloseTo(0.3, 5);
  });
});

describe("the islands' contour lines", () => {
  it("measures the true distance to the nearest letter, round as well as straight", () => {
    const w = 21;
    const h = 21;
    const alpha = new Uint8Array(w * h);
    alpha[10 * w + 10] = 255;
    const field = distanceField(alpha, w, h);
    expect(field[10 * w + 10]).toBe(0);
    expect(field[10 * w + 15]).toBeCloseTo(5, 5);
    expect(field[13 * w + 14]).toBeCloseTo(5, 5);
    expect(field[0]).toBeCloseTo(Math.hypot(10, 10), 5);
  });
});
