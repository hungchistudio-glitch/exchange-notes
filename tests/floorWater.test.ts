import { describe, expect, it } from "vitest";

import {
  FLOOR_LIFE,
  FLOOR_SPEED,
  FLOOR_TILT,
  floorDepth,
  floorLineWave,
  onFloor,
  onScreen,
  ringBounds,
  ringHalfWidth,
} from "@/lib/yumi3d/floorWater";

const view = { horizon: 300, floorY: 420, vanishX: 200 };
const screen = { x0: 0, y0: 0, x1: 400, y1: 800 };

describe("the homes' endless floor (floorWater.ts)", () => {
  it("draws the floor line where it stands, pressed by the old tilt", () => {
    const { rise, z0 } = floorDepth(view);
    expect(rise).toBe(120);
    expect(z0).toBeCloseTo(120 / FLOOR_TILT);
    const p = onScreen(view, 0, z0);
    expect(p).toEqual({ x: 200, y: 420 });
  });

  it("takes a screen point to the floor and back", () => {
    for (const [x, y] of [[40, 430], [380, 700], [200, 320]]) {
      const at = onFloor(view, x, y)!;
      const back = onScreen(view, at.u, at.z)!;
      expect(back.x).toBeCloseTo(x, 6);
      expect(back.y).toBeCloseTo(y, 6);
    }
    expect(onFloor(view, 200, 299)).toBeNull();
  });

  it("draws a young ring whole, behind her as well as in front", () => {
    const box = ringBounds(view, { x: 200, age: 0.4, strength: 1 }, screen)!;
    expect(box.y0).toBeLessThan(view.floorY);
    expect(box.y0).toBeGreaterThanOrEqual(view.horizon - 2);
    expect(box.y1).toBeGreaterThan(view.floorY);
    expect(box.x0).toBeLessThan(200 - 0.4 * FLOOR_SPEED * 0.9);
    expect(box.x1).toBeGreaterThan(200 + 0.4 * FLOOR_SPEED * 0.9);
  });

  it("lets an old ring run off the screen's sides and foot", () => {
    const box = ringBounds(view, { x: 200, age: 4, strength: 1 }, screen)!;
    expect(box).toMatchObject({ x0: 0, x1: 400, y1: 800 });
  });

  it("lifts a key only where a ring is passing", () => {
    expect(floorLineWave(view, [], 300)).toEqual({ height: 0, slope: 0 });
    const age = 0.5;
    const front = 200 + age * FLOOR_SPEED;
    const on = floorLineWave(view, [{ x: 200, age, strength: 1 }], front);
    const far = floorLineWave(view, [{ x: 200, age, strength: 1 }], front + 4 * ringHalfWidth(age * FLOOR_SPEED));
    expect(Math.abs(on.height)).toBeGreaterThan(0.2);
    expect(Math.abs(far.height)).toBeLessThan(1e-3);
    const spent = floorLineWave(view, [{ x: 200, age: FLOOR_LIFE, strength: 1 }], 200 + FLOOR_LIFE * FLOOR_SPEED);
    expect(spent.height).toBe(0);
  });
});
