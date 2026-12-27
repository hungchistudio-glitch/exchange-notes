import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createFormChange, type FormChange } from "@/lib/landing/formChange";

/* The light a pet changes form in on the landing (Chi, 2026-12-26: 原地變身):
   nothing under it is touched before it is shut, and it opens only when told. */

const pen = () => new Proxy({} as Record<string, unknown>, {
  get: (held, key: string) => (key in held ? held[key] : key.startsWith("create") ? () => ({ addColorStop() {} }) : () => {}),
  set: (held, key: string, value) => { held[key] = value; return true; },
}) as unknown as CanvasRenderingContext2D;

describe("the light a form changes in", () => {
  let light: FormChange;
  /** What has happened by now, in order. */
  let done: string[];
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const note = (what: string, when: Promise<void>) => { void when.then(() => done.push(what)); };

  beforeEach(() => {
    vi.useFakeTimers();
    done = [];
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => pen()) as never);
    light = createFormChange(document.createElement("canvas"), { tint: "#4a6fd0", night: false })!;
  });
  afterEach(() => {
    light.dispose();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("is shut before anything under it changes, and stays shut until told to open", async () => {
    note("shut", light.begin("a", "b"));
    await pass(200);
    expect(done).toEqual([]);
    await pass(300);
    expect(done).toEqual(["shut"]);
    await pass(5000);
    note("seen", light.open());
    await pass(100);
    expect(done).toEqual(["shut"]);
    await pass(500);
    expect(done).toEqual(["shut", "seen"]);
  });

  it("takes about a second and a half when the form is ready at once", async () => {
    const began = performance.now();
    await Promise.all([light.begin("a", "b").then(() => light.open()), pass(3000)]);
    note("shut", light.begin("a", "b").then(() => light.open()));
    const from = performance.now();
    while (!done.length) await pass(16);
    expect(performance.now() - from).toBeGreaterThan(1000);
    expect(performance.now() - from).toBeLessThan(1700);
    expect(began).toBeLessThan(from);
  });

  it("asked for another before it has opened, keeps shut and turns to that one", async () => {
    note("first", light.begin("a", "b"));
    await pass(500);
    note("never opened on b", light.open());
    note("second", light.begin("b", "c"));
    await pass(100);
    // The one it was to open on is let go of, and the light is still shut for the newer.
    expect(done).toEqual(["first", "never opened on b", "second"]);
    note("seen", light.open());
    await pass(400);
    expect(done).not.toContain("seen");
    await pass(800);
    expect(done).toContain("seen");
  });

  it("leaves nobody waiting when the page goes", async () => {
    note("shut", light.begin("a", "b"));
    light.dispose();
    await pass(0);
    expect(done).toEqual(["shut"]);
    note("seen", light.open());
    await pass(0);
    expect(done).toEqual(["shut", "seen"]);
  });
});
