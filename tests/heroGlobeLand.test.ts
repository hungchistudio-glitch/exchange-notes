import { describe, expect, it } from "vitest";

import { PLACES } from "@/components/landing/globe/fibreGlobe";
import { isLand } from "@/components/landing/globe/landMask";

describe("the hero globe's land (Natural Earth, one bit a degree)", () => {
  it("knows land from sea", () => {
    expect(isLand(48, 10)).toBe(true); // central Europe
    expect(isLand(-25, 134)).toBe(true); // Australia
    expect(isLand(40, -100)).toBe(true); // the American plains
    expect(isLand(0, -150)).toBe(false); // the Pacific
    expect(isLand(-30, -20)).toBe(false); // the South Atlantic
  });

  it("puts the seven places of the app's languages on land", () => {
    expect(PLACES).toHaveLength(7);
    for (const [lat, lon] of PLACES) {
      const near = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => isLand(lat + dy, lon + dx)));
      expect(near, `${lat}, ${lon}`).toBe(true);
    }
  });
});
