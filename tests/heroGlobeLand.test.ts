import { describe, expect, it } from "vitest";

import { isLand } from "@/components/landing/globe/landMask";

describe("the landing school's land (Natural Earth, one bit a degree)", () => {
  it("knows land from sea", () => {
    expect(isLand(48, 10)).toBe(true); // central Europe
    expect(isLand(-25, 134)).toBe(true); // Australia
    expect(isLand(40, -100)).toBe(true); // the American plains
    expect(isLand(0, -150)).toBe(false); // the Pacific
    expect(isLand(-30, -20)).toBe(false); // the South Atlantic
  });

  it("has the places of the app's languages on land", () => {
    const places: Array<[number, number]> = [[25.0, 121.5], [35.7, 139.7], [37.6, 127.0], [48.9, 2.35], [41.9, 12.5], [40.4, -3.7], [40.7, -74.0]];
    for (const [lat, lon] of places) {
      const near = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => isLand(lat + dy, lon + dx)));
      expect(near, `${lat}, ${lon}`).toBe(true);
    }
  });
});
