import { describe, expect, it } from "vitest";

import { createPace } from "@/lib/yumi3d/pace";

/** Plays `seconds` of frames, each as long as `gap` says for how sharp she is. */
function play(pace: ReturnType<typeof createPace>, seconds: number, gap: (share: number) => number, from = 1000) {
  let now = from;
  for (const end = from + seconds * 1000; now < end; now += gap(pace.share)) pace.frame(now);
  return now;
}

describe("her sharpness while a device cannot keep up", () => {
  it("is never touched where the frames come in time", () => {
    const pace = createPace();
    play(pace, 60, () => 16.7);
    expect(pace.share).toBe(1);
  });

  it("goes down only as far as it takes", () => {
    const pace = createPace();
    play(pace, 20, share => (share < 1 ? 16.7 : 24));
    expect(pace.share).toBe(0.85);
    const slower = createPace();
    play(slower, 20, share => 30 * share * share + 2);
    expect(slower.share).toBe(0.725);
  });

  it("tries the second step where the first still misses the screen's beat", () => {
    // Three guardians in WebKit: 27 ms of work, shown every second beat until it fits in one.
    const pace = createPace();
    play(pace, 20, share => (share < 0.8 ? 18 : 26.5));
    expect(pace.share).toBe(0.725);
  });

  it("goes on down from a step that was enough, when there is more to draw later", () => {
    const pace = createPace();
    const now = play(pace, 10, share => (share < 1 ? 16.7 : 24));
    expect(pace.share).toBe(0.85);
    play(pace, 10, share => (share < 0.8 ? 17 : 26), now);
    expect(pace.share).toBe(0.725);
  });

  it("comes back, and stays, where it was not the resolution", () => {
    const pace = createPace();
    let now = play(pace, 10, () => 33.3);
    expect(pace.share).toBe(1);
    let least = 1;
    for (let i = 0; i < 600; i += 1) { now += 33.3; pace.frame(now); least = Math.min(least, pace.share); }
    expect(least).toBe(1);
  });

  it("tries afresh when what she wears changes, and judges nothing meanwhile", () => {
    const pace = createPace();
    const now = play(pace, 10, share => (share < 1 ? 16.7 : 24));
    expect(pace.share).toBeLessThan(1);
    pace.afresh();
    expect(pace.share).toBe(1);
    for (let i = 0; i < 400; i += 1) { pace.frame(now + i * 40); pace.wait(); }
    expect(pace.share).toBe(1);
  });
});
