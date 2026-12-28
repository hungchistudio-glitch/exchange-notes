import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MADE_BY } from "@/lib/yumi3d/realism/kept";

/* What a device keeps of the coats it has worked out (lib/yumi3d/realism/
   kept.ts; Chi, 2026-12-15: 我要細緻，但是不影響整個app流暢度), and that what was
   kept is used without anybody waiting for it (elsewhere.ts). */

/** A page opened anew, on this device or on another. */
const opened = async (device = new IDBFactory()) => {
  vi.resetModules();
  vi.stubGlobal("indexedDB", device);
  return { device, ...(await import("@/lib/yumi3d/realism/kept")) };
};
/** All a device has kept. */
const all = async (device: IDBFactory) => {
  const said = <T>(request: IDBRequest<T>) => new Promise<T>((yes, no) => { request.onsuccess = () => yes(request.result); request.onerror = () => no(request.error); });
  const db = await said(device.open("yumi-coats", 1)), store = db.transaction("made").objectStore("made"), found = await said(store.getAllKeys());
  db.close();
  return found.map(String).sort();
};
const LAID = () => ({ at: new Float32Array([1, 2.5, -3]), who: new Uint16Array([7, 8]), many: 2 });

beforeEach(() => { vi.stubGlobal("indexedDB", new IDBFactory()); });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("what a device has worked out of a coat", () => {
  it("is known by the code that worked it out", () => {
    const sum = createHash("sha1");
    for (const file of ["laying", "tuftPictures", "yarnPictures"]) sum.update(readFileSync(`lib/yumi3d/realism/${file}.ts`));
    const now = sum.digest("hex").slice(0, 10);
    expect(MADE_BY, `laying.ts, tuftPictures.ts or yarnPictures.ts has changed: devices would go on using what the old one made. Write MADE_BY = "${now}" in lib/yumi3d/realism/kept.ts.`).toBe(now);
  });

  it("is there the next time, as it was", async () => {
    const { device, keep, shelfOf } = await opened();
    expect(await shelfOf("hatch-cloud-lamb-0.abc")).toBeUndefined();
    await keep("hatch-cloud-lamb-0.abc", "tufts/1", LAID());
    await keep("hatch-cloud-lamb-0.abc", "balls/2", [{ x: 1 }]);
    const again = await opened(device), shelf = (await again.shelfOf("hatch-cloud-lamb-0.abc"))! as { "tufts/1": ReturnType<typeof LAID>; "balls/2": unknown };
    const { at, who, many } = shelf["tufts/1"];
    // (Numbers of their own kind, which jsdom's page does not take for its own.)
    expect([at, who].map(one => Object.prototype.toString.call(one))).toEqual(["[object Float32Array]", "[object Uint16Array]"]);
    expect([[...at], [...who], many]).toEqual([[1, 2.5, -3], [7, 8], 2]);
    expect(shelf["balls/2"]).toEqual([{ x: 1 }]);
    expect(await again.shelfOf("hatch-cloud-lamb-1.abc")).toBeUndefined();
  });

  it("is the last six of a skin, and what another version of the code made goes", async () => {
    const { device, keep, shelfOf } = await opened(), db = await new Promise<IDBDatabase>(yes => {
      const request = device.open("yumi-coats", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("made");
      request.onsuccess = () => yes(request.result);
    });
    await new Promise(yes => { const put = db.transaction("made", "readwrite").objectStore("made").put({ old: 1 }, "before/pal-fox-0.abc"); put.onsuccess = yes; });
    db.close();
    for (let i = 0; i < 8; i += 1) await keep("pal-fox-0.abc", `hairs/${i}`, { i });
    // One worked out again is the newest.
    await keep("pal-fox-0.abc", "hairs/3", { i: 33 });
    expect(Object.keys((await shelfOf("pal-fox-0.abc"))!)).toEqual(["hairs/2", "hairs/4", "hairs/5", "hairs/6", "hairs/7", "hairs/3"]);
    expect(await all(device)).toEqual([`${MADE_BY}/pal-fox-0.abc`]);
  });

  it("does not grow for ever", async () => {
    const { device, keep } = await opened();
    for (let i = 0; i < 64; i += 1) await keep(`one-${i}`, "a", 1);
    expect(await all(device)).toHaveLength(64);
    const next = await opened(device);
    await next.keep("another", "a", 1);
    expect(await all(device)).toEqual([`${MADE_BY}/another`]);
  });

  it("has a name with every number of what was asked in it, and none of what rounding leaves", async () => {
    const { named } = await opened(), points = new Float32Array([0.1, 0.2, 0.3]), asked = (over: object = {}) => ({ points, turn: [0, 0.5, 1], close: true, ...over });
    const name = named("tufts", asked());
    expect(named("tufts", asked({ points: new Float32Array(points) }))).toBe(name);
    expect(named("tufts", asked({ turn: [-0, 0.5 + 1e-9, 1 - 1e-9] }))).toBe(name);
    const others = [
      named("hairs", asked()), named("tufts", asked({ points: new Float32Array([0.1, 0.2, 0.3000001]) })), named("tufts", asked({ points: new Float32Array([0.1, 0.2]) })),
      named("tufts", asked({ turn: [0, 0.5, 1.0001] })), named("tufts", asked({ turn: [0, 0.5] })), named("tufts", asked({ close: false })), named("tufts", asked({ more: 1 })),
      // Of bytes, and not in whole fours.
      named("tufts", asked({ points: new Uint8Array([1, 2, 3, 4, 5]) })), named("tufts", asked({ points: new Uint8Array([1, 2, 3, 4, 6]) })),
    ];
    expect(new Set([name, ...others]).size).toBe(others.length + 1);
  });

  it("is done without where a browser keeps nothing, or does not answer", async () => {
    const none = await opened(null as never);
    vi.stubGlobal("indexedDB", undefined);
    expect(none.canKeep()).toBe(false);
    expect(await none.openKept()).toBeNull();
    await none.keep("one", "a", 1);
    expect(await none.shelfOf("one")).toBeUndefined();

    const open = vi.fn(() => ({})), silent = await opened({ open } as never);
    vi.useFakeTimers();
    const asked = silent.shelfOf("one");
    await vi.advanceTimersByTimeAsync(500);
    expect(await asked).toBeUndefined();
    // And it is not asked a second time.
    expect(await silent.shelfOf("one")).toBeUndefined();
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe("what came with a skin", () => {
  it("is put on at once, also by somebody who cannot wait", async () => {
    const { device, keep, named } = await opened(), points = new Float32Array(9), ask = [points, 5] as never;
    await keep("pal-fox-0.abc", named("hairs", ask), { roots: 3 });
    vi.resetModules();
    vi.stubGlobal("indexedDB", device);
    // The skins' own worker, which looks on the shelf as it reads the file (skin/bakedWorker.ts).
    const { shelfOf } = await import("@/lib/yumi3d/realism/kept"), shelf = await shelfOf("pal-fox-0.abc");
    vi.doMock("@/lib/yumi3d/skin/baked", () => ({ keptWith: (on: object) => (on === points ? { of: "pal-fox-0.abc", shelf } : undefined) }));
    const { elsewhere } = await import("@/lib/yumi3d/realism/elsewhere"), { runOut } = await import("@/lib/yumi3d/realism/making");
    const here = vi.fn(function* () { yield; return { roots: 4 } as never; });
    expect(runOut(elsewhere("hairs", ask, here, points))).toEqual({ roots: 3 });
    expect(here).not.toHaveBeenCalled();
    // Another pose of it, or another animal: worked out.
    expect(runOut(elsewhere("hairs", [points, 6] as never, here, points))).toEqual({ roots: 4 });
    expect(runOut(elsewhere("hairs", ask, here, new Float32Array(9)))).toEqual({ roots: 4 });
    expect(here).toHaveBeenCalledTimes(2);
    vi.doUnmock("@/lib/yumi3d/skin/baked");
  });
});
