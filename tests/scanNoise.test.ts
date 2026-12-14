import { describe, expect, it } from "vitest";

import { NOISE_STEP_MS, scrambleAt } from "@/lib/motion/scramble";

/*
 * The scan's noise keeps running until it is read (Chi, 2026-12-13: 文字應該要
 * 不斷跑亂碼，不應該停在看不懂的亂碼字), each character of its own script.
 */
describe("running noise", () => {
  it("is the same at the same moment, so the server and the first paint agree", () => {
    expect(scrambleAt("Sliced pork with garlic sauce", 0, 1234)).toBe(scrambleAt("Sliced pork with garlic sauce", 0, 1234));
  });

  it("keeps changing: every letter turns within a step, never to the same letter twice running", () => {
    const text = "teacup";
    let last = Array.from(scrambleAt(text, 0, 0));
    for (let now = NOISE_STEP_MS; now < NOISE_STEP_MS * 40; now += NOISE_STEP_MS) {
      const next = Array.from(scrambleAt(text, 0, now));
      next.forEach((char, i) => expect(char, `letter ${i} at ${now} ms`).not.toBe(last[i]));
      expect(next.join("")).not.toBe(text);
      last = next;
    }
  });

  it("turns each letter at its own moment, not all at once", () => {
    const a = Array.from(scrambleAt("notebook", 0, 1000));
    const b = Array.from(scrambleAt("notebook", 0, 1000 + NOISE_STEP_MS / 2));
    const turned = a.filter((char, i) => char !== b[i]).length;
    expect(turned).toBeGreaterThan(0);
    expect(turned).toBeLessThan(8);
  });

  it("holds what is read from the left, keeps spaces and marks, and stays in the word's own script", () => {
    const half = scrambleAt("plant pot.", 0.5, 777);
    expect(half.slice(0, 5)).toBe("plant");
    expect(half[5]).toBe(" ");
    expect(half.at(-1)).toBe(".");
    expect(scrambleAt("盆栽", 0, 90)).toMatch(/^[一-鿿]{2}$/);
    expect(scrambleAt("화분", 0, 90)).toMatch(/^[가-힯]{2}$/);
    expect(scrambleAt("teacup", 1, 90)).toBe("teacup");
  });
});
