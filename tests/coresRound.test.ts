import { describe, expect, it } from "vitest";

import { CORE, standsFor, type Box, type DeckStage, type Stand } from "@/lib/cosmic/coresRound";

/* =========================================================
   Where the learning cores stand round her on Cosmic's Home (Chi,
   2026-12-30: 餵食就是複習, 一般版和星際版都做): clear of her, of every key
   and of the egg, and in front of a little one only where there is nowhere
   else for the first of them.
   ========================================================= */

/** Her place on a stage, as anchorFor in CosmicHomeYumi.tsx has it. */
const her = (width: number, height: number) => ({ x: width / 2, y: height * 0.47, r: Math.min(width * 0.25, height * 0.29) });
/** An iPhone from the Home Screen, an iPhone in Safari, the narrowest phone, a computer. */
const STAGES = [[358, 303], [358, 260], [288, 260], [560, 504]] as const;
const keys = (width: number, height: number): Box[] => [
  { left: 0, top: height - 48, right: 194, bottom: height - 4 },
  { left: width - 48, top: height - 48, right: width - 4, bottom: height - 4 },
];
const stage = (width: number, height: number, more: Partial<DeckStage> = {}): DeckStage => ({
  width, height, her: her(width, height), littleOnes: [], ...more, things: [...keys(width, height), ...(more.things ?? [])],
});
const boxOf = ({ x, y }: Stand): Box => ({ left: x - CORE / 2, top: y - CORE / 2, right: x + CORE / 2, bottom: y + CORE / 2 });
const over = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const there = (stands: readonly (Stand | null)[]) => stands.filter((stand) => stand !== null);

/** The egg beside her and its tag, as they stood on a phone (358 × 303). */
const EGG: Box[] = [{ left: 275, top: 134, right: 356, bottom: 243 }, { left: 292, top: 86, right: 337, bottom: 110 }];
/** A grown one on the ground at her left. */
const BESIDE: Box = { left: 4, top: 136, right: 96, bottom: 242 };

describe("the cores round her", () => {
  it.each(STAGES)("stands three of them on a stage of %i by %i, off her, off the keys and off each other", (width, height) => {
    const stands = there(standsFor(stage(width, height), 3));
    expect(stands).toHaveLength(3);
    for (const stand of stands) {
      const box = boxOf(stand);
      expect(Math.min(box.left, box.top, width - box.right, height - box.bottom)).toBeGreaterThanOrEqual(0);
      expect(Math.hypot(stand.x - width / 2, stand.y - height * 0.47)).toBeGreaterThanOrEqual(her(width, height).r + CORE / 2);
      for (const key of keys(width, height)) expect(over(key, box)).toBe(0);
      for (const other of stands) if (other !== stand) expect(over(boxOf(other), box)).toBe(0);
    }
  });

  it("leaves the egg and its tag alone, and whoever stands beside her", () => {
    const stands = there(standsFor(stage(358, 303, { things: EGG, littleOnes: [BESIDE] }), 3));
    // Fewer of them, rather than one in front of a face.
    expect(stands.length).toBeGreaterThanOrEqual(1);
    for (const stand of stands) {
      for (const thing of EGG) expect(over(thing, boxOf(stand))).toBe(0);
      expect(over(BESIDE, boxOf(stand)) / CORE ** 2).toBeLessThan(0.25);
    }
  });

  it("takes a guardian behind her for the sky: one before its wing is not before its face", () => {
    const wings: Box = { left: -60, top: -90, right: 420, bottom: 270 };
    expect(standsFor(stage(358, 303, { littleOnes: [wings] }), 3)).toEqual(standsFor(stage(358, 303), 3));
  });

  it("always has one to give her, however many are round her", () => {
    const crowd: Box[] = [{ left: 0, top: 0, right: 179, bottom: 303 }, { left: 179, top: 0, right: 358, bottom: 303 }];
    expect(there(standsFor(stage(358, 303, { littleOnes: crowd }), 3))).toHaveLength(1);
  });

  it("keeps each in its place, and moves only the one that is in the way", () => {
    const before = standsFor(stage(358, 303), 3);
    expect(standsFor(stage(358, 303), 3, before)).toEqual(before);

    const card: Box = { ...boxOf(before[0]!) };
    const after = standsFor(stage(358, 303, { things: [card] }), 3, before);
    expect(after.slice(1)).toEqual(before.slice(1));
    expect(after[0]?.deg).not.toBe(before[0]!.deg);
    // The card has gone: it stays where it went.
    expect(standsFor(stage(358, 303), 3, after)).toEqual(after);
  });

  it("has none where there is no room at all", () => {
    expect(standsFor(stage(358, 303, { things: [{ left: 0, top: 0, right: 358, bottom: 303 }] }), 3)).toEqual([null, null, null]);
  });
});
