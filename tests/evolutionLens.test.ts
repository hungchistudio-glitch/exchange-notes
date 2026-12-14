import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { aces, beforeAces } from "@/lib/yumi3d/evolution/post";
import { burstFraction, changeSeconds, playRate, SLOWEST } from "@/lib/yumi3d/evolution/timeline";

/* Chi, 2026-12-13: 光影與運鏡. The studio's lens tone-maps the picture
   itself, so the floor's colours are given as what the curve turns into
   them; and the burst plays slowly. */

describe("the studio's lens", () => {
  it("gives back a colour the tone curve turns into the one meant", () => {
    for (const hex of ["#e2e6ec", "#fbfcfd", "#eef1f5", "#0b0e13", "#1b222d", "#030407"]) {
      for (const exposure of [0.9, 1.12]) {
        const meant = new THREE.Color(hex);
        const got = aces(beforeAces(meant, exposure), exposure);
        expect(Math.abs(got.r - meant.r)).toBeLessThan(0.01);
        expect(Math.abs(got.g - meant.g)).toBeLessThan(0.01);
        expect(Math.abs(got.b - meant.b)).toBeLessThan(0.01);
      }
    }
  });
});

describe("the burst in slow motion", () => {
  it("runs at full speed away from the burst and slows to a third through it", () => {
    for (const element of ["fire", "water", "grass", "wood", "stone", "divine"]) {
      for (const stage of [1, 2, 3, 4] as const) {
        const burst = burstFraction(element) * changeSeconds(stage);
        expect(playRate(0.2, stage, element)).toBeGreaterThan(0.99);
        expect(playRate(changeSeconds(stage) + 1.5, stage, element)).toBeGreaterThan(0.99);
        let slowest = 1;
        for (let s = 0; s < changeSeconds(stage) + 3; s += 0.01) {
          const rate = playRate(s, stage, element);
          expect(rate).toBeGreaterThanOrEqual(SLOWEST - 1e-9);
          slowest = Math.min(slowest, rate);
        }
        expect(slowest).toBeLessThan(SLOWEST + 0.01);
        expect(playRate(burst + 0.12, stage, element)).toBeCloseTo(SLOWEST, 5);
      }
    }
  });

  it("adds about a second, never more than two", () => {
    const stage = 4;
    let real = 0, clock = 0;
    while (clock < changeSeconds(stage)) {
      clock += (1 / 60) * playRate(clock, stage, "stone");
      real += 1 / 60;
    }
    expect(real - changeSeconds(stage)).toBeGreaterThan(0.5);
    expect(real - changeSeconds(stage)).toBeLessThan(2);
  });
});
