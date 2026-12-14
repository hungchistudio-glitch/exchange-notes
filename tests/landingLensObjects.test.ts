import { describe, expect, it } from "vitest";

import {
  GROUND_SHARE,
  LENS_OBJECTS,
  LENS_VIEW,
  lensObjectPoints,
  litColour,
  packColour,
  turnPoint,
  unpackColour,
} from "@/components/landing/school/lensObjects";

/*
 * The three things the school makes in the Lens's frames (Chi, 2026-12-13:
 * 茶杯 → 筆記本 → 盆栽, realistic, as the Earth at the top is): points on
 * the thing's own shape in its own colours, on a ground of its own.
 */

describe("a thing's points", () => {
  it("are the same every visit, three things in the frames' order", () => {
    expect(LENS_OBJECTS).toEqual(["teacup", "notebook", "plant"]);
    expect(LENS_VIEW).toHaveLength(3);
    const a = lensObjectPoints(1, 600);
    const b = lensObjectPoints(1, 600);
    expect(Array.from(a.place)).toEqual(Array.from(b.place));
    expect(Array.from(a.surface)).toEqual(Array.from(b.surface));
  });

  it("keep their colour through the float they are packed in", () => {
    for (const c of [[0, 0, 0], [1, 1, 1], [0.15, 0.32, 0.78], [0.62, 0.31, 0.18]] as Array<[number, number, number]>) {
      const back = unpackColour(packColour(c));
      for (let i = 0; i < 3; i += 1) expect(Math.abs(back[i] - c[i])).toBeLessThanOrEqual(1 / 255 + 1e-6);
    }
  });

  it("lie inside the frame, the ground first and then the thing far to near", () => {
    for (let kind = 0; kind < 3; kind += 1) {
      const count = 2_000;
      const { place, surface } = lensObjectPoints(kind, count);
      const under = Math.round(count * GROUND_SHARE);
      const view = LENS_VIEW[kind];
      let lastDepth = -Infinity;
      for (let i = 0; i < count; i += 1) {
        const [x, y, z, colour] = place.subarray(i * 4, i * 4 + 4);
        const flag = surface[i * 4 + 3];
        for (const value of [x, y, z, colour, flag]) expect(Number.isFinite(value)).toBe(true);
        // Within a unit's reach of the frame's middle: the shader scales it to the frame.
        expect(Math.hypot(x, y, z), `${LENS_OBJECTS[kind]} point ${i}`).toBeLessThan(1.6);
        expect(colour).toBeGreaterThanOrEqual(0);
        expect(colour).toBeLessThanOrEqual(0xffffff);
        if (i < under) {
          // The ground: flat, facing up, its alpha fading out round the thing.
          expect(flag).toBeGreaterThanOrEqual(2);
          expect(flag).toBeLessThanOrEqual(3);
          continue;
        }
        expect(flag).toBeLessThan(2);
        const depth = view.spin ? y - view.lift : turnPoint([x, y - view.lift, z], view.yaw, view.pitch)[2];
        expect(depth).toBeGreaterThanOrEqual(lastDepth - 1e-5);
        lastDepth = depth;
      }
    }
  });

  it("are drawn lit from one side: a face toward the light is brighter than one away", () => {
    const albedo: [number, number, number] = [0.6, 0.6, 0.6];
    const toward = litColour(albedo, [-0.5, 0.55, 0.68], 0);
    const away = litColour(albedo, [0.5, -0.55, -0.68], 0);
    expect(toward[0]).toBeGreaterThan(away[0]);
  });
});
