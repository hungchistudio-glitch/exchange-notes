import { describe, expect, it } from "vitest";

import { both, CARD_CROP, reachOf, standFor, type Reach, type Stand } from "@/lib/yumi3d/framing";

/* The square a shared card cuts out of her canvas holds her and everybody with
   her (2027-01-01: a pet on her head was cut flat along the top). */

const BOX = { width: 324, height: 220 };
const MOST = 79;
const inside = (reach: Reach, { x, y, r }: Stand) => {
  const half = (Math.min(BOX.width, BOX.height) * CARD_CROP) / 2;
  return x - reach.left * r >= BOX.width / 2 - half && x + reach.right * r <= BOX.width / 2 + half
    && y - reach.up * r >= BOX.height / 2 - half && y + reach.down * r <= BOX.height / 2 + half;
};
/** A picture with a box drawn on it, in pixels. */
function picture(left: number, top: number, right: number, bottom: number) {
  const pixels = new Uint8ClampedArray(BOX.width * BOX.height * 4);
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) pixels[(y * BOX.width + x) * 4 + 3] = 255;
  return pixels;
}

describe("where she stands for a picture", () => {
  it("is the middle, as large as ever, when she is by herself", () => {
    expect(standFor({ left: 1, right: 1, up: 1, down: 1 }, BOX, MOST)).toEqual({ x: 162, y: 110, r: MOST });
    expect(standFor(null, BOX, MOST)).toEqual({ x: 162, y: 110, r: MOST });
  });

  it.each<[string, Reach]>([
    ["a pet on her head", { left: 1, right: 1, up: 2.2, down: 1 }],
    ["one beside her", { left: 3.1, right: 1, up: 1.2, down: 1 }],
    ["a guardian behind and two beside", { left: 2.6, right: 2.4, up: 2.9, down: 1.3 }],
  ])("has all of it inside the square with %s", (_, reach) => {
    const at = standFor(reach, BOX, MOST);
    expect(inside(reach, at)).toBe(true);
    expect(at.r).toBeLessThan(MOST);
  });

  it("moves her no further than that takes", () => {
    const at = standFor({ left: 1, right: 1, up: 2.2, down: 1 }, BOX, MOST);
    expect(at.x).toBe(162);
    expect(at.y).toBeGreaterThan(110);
  });
});

describe("what is seen of her", () => {
  it("is measured from her middle, in her own size", () => {
    expect(reachOf(picture(142, 50, 192, 130), BOX, { x: 162, y: 110, r: 20 })).toEqual({ left: 1, right: 1.5, up: 3, down: 1 });
  });

  it("is taken to go on where the picture cuts it off", () => {
    expect(reachOf(picture(142, 0, 182, 130), BOX, { x: 162, y: 110, r: 20 })!.up).toBeGreaterThan(5.5);
  });

  it("is nothing in an empty picture, and all sides of a turn together", () => {
    expect(reachOf(picture(0, 0, 0, 0), BOX, { x: 162, y: 110, r: 20 })).toBeNull();
    const a = { left: 1, right: 3, up: 1, down: 1 }, b = { left: 2, right: 1, up: 2, down: 1 };
    expect(both(a, b)).toEqual({ left: 2, right: 3, up: 2, down: 1 });
    expect(both(null, a)).toBe(a);
  });
});
