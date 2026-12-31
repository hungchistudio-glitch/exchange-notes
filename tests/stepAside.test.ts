import { describe, expect, it } from "vitest";

import { STEP_ASIDE, stepAside } from "@/lib/yumi3d/stepAside";
import { CARD_VERTEX } from "@/lib/yumi3d/wordSculptureShaders";

/*
 * The words round the chosen one make room for it (Chi, 2026-11-29: 選字鎖定).
 * What went wrong until 2026-12-31: pushed hard over a short way, a word
 * stood over the letters of the next one, and the finger was never told, so
 * a tap on one that had moved chose the one behind it.
 */
const chosen = { x: 0.4, y: -0.2, z: 0.1 };
/** How far a card facing the reader is moved, `far` to the right of the chosen one. */
const moved = (far: number, size = 1) => stepAside(chosen.x + far, chosen.y, chosen.z, 0, 0, 1, chosen, size, { x: 0, y: 0, z: 0 });

describe("the words round the chosen one", () => {
  it("move straight away from it, those near it most, and those far off not at all", () => {
    const [near, further, off] = [moved(0.14), moved(0.6), moved(1.4)];
    expect(near.x).toBeGreaterThan(0.09);
    expect(near.y).toBeCloseTo(0);
    expect(further.x).toBeGreaterThan(0);
    expect(further.x).toBeLessThan(near.x);
    expect(off).toEqual({ x: 0, y: 0, z: 0 });
    // The chosen one itself is where it is.
    expect(moved(0)).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("leave each other's letters to be read: two of them are never pushed much closer than they were", () => {
    for (let far = 0.05; far < 1.6; far += 0.01) {
      const step = 0.01;
      const between = far + step + moved(far + step).x - (far + moved(far).x);
      expect(between / step).toBeGreaterThan(0.84);
    }
  });

  it("move along her surface, never off it or into it", () => {
    const facing = [0.48, 0.6, 0.64] as const;
    const by = stepAside(chosen.x + 0.2, chosen.y + 0.05, chosen.z - 0.1, ...facing, chosen, 1, { x: 0, y: 0, z: 0 });
    expect(Math.hypot(by.x, by.y, by.z)).toBeGreaterThan(0.05);
    expect(by.x * facing[0] + by.y * facing[1] + by.z * facing[2]).toBeCloseTo(0);
  });

  it("go by the size of a card: with a thousand small ones, half the size, half the way", () => {
    expect(moved(0.1, 0.5).x).toBeCloseTo(moved(0.2, 1).x / 2);
  });

  it("are moved by the same sum in the picture", () => {
    expect(CARD_VERTEX).toContain(STEP_ASIDE.trim());
  });
});
