// @vitest-environment jsdom
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import type { CoatReply, CoatRequest } from "@/lib/yumi3d/realism/elsewhere";

/* A coat is drawn and laid off the page for whoever can wait for it, and on
   the page for whoever cannot (lib/yumi3d/realism/elsewhere.ts; Chi,
   2026-12-15: 我要細緻，但是不影響整個app流暢度). Either way it is the same coat,
   to the last bit; and a worker that fails costs time, never the coat. */

type Answers = (request: CoatRequest, answer: (reply: CoatReply) => void, fail: () => void) => void;

/** A page opened anew, its workers standing in for real ones: what is asked of the one that does the coats goes to `answers`. */
function page(answers?: Answers) {
  vi.resetModules();
  const asked: string[] = [], made: string[] = [], let_go = vi.fn();
  if (!answers) { vi.stubGlobal("Worker", undefined); return { asked, made, let_go }; }
  vi.stubGlobal("Worker", class {
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onerror: (() => void) | null = null;
    private readonly coats: boolean;
    constructor(url: URL) { this.coats = String(url).includes("coatWorker"); if (this.coats) made.push(String(url)); }
    postMessage(request: CoatRequest) {
      // The one that reads the skins has nothing: the page reads them itself.
      if (!this.coats) { void Promise.resolve().then(() => this.onmessage?.({ data: { id: request.id, skins: null, shelf: {} } })); return; }
      asked.push(request.kind === "picture" ? request.ask[0] : request.kind);
      answers(structuredClone(request), reply => this.onmessage?.({ data: structuredClone(reply) }), () => this.onerror?.());
    }
    terminate() { let_go(); }
  });
  return { asked, made, let_go };
}

/** The worker's own code, off the page. */
async function realOne(): Promise<Answers> {
  const scope: { onmessage: ((event: { data: CoatRequest }) => void) | null; postMessage: (reply: CoatReply) => void } = { onmessage: null, postMessage: () => {} }, self = globalThis.self;
  vi.stubGlobal("self", scope);
  await import("@/lib/yumi3d/realism/coatWorker");
  vi.stubGlobal("self", self);
  return (request, answer) => void Promise.resolve().then(() => { scope.postMessage = answer; scope.onmessage!({ data: request }); });
}

const outfit = (id: string) => ({ [shopItem(id)!.slot]: id }) as YumiOutfit;

/** One number for each coat and each cloth on her: its points, where they lie, and what it is drawn from. */
async function wearing(id: string, how: "laid out" | "at once") {
  const THREE = await import("three"), { createOutfitRig } = await import("@/lib/yumi3d/outfit"), { wardrobe } = await import("@/lib/yumi3d/dressing"), { loadSkin } = await import("@/lib/yumi3d/skin/baked");
  if (shopItem(id)!.slot !== "head") await loadSkin(id, 0);
  const parts = { model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(), pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial() };
  parts.eyeGroup.add(parts.lookGroup);
  const her = new THREE.Group().add(parts.model, parts.eyeGroup), rig = createOutfitRig(parts), clothes = wardrobe(rig);
  if (how === "at once") rig.apply(outfit(id));
  else { await clothes.lay(outfit(id)); clothes.change(); }
  expect(rig.wears(id)).toBe(true);
  const found: string[] = [];
  her.updateMatrixWorld(true);
  her.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const hash = createHash("sha1"), { geometry } = child as { geometry: InstanceType<typeof THREE.BufferGeometry> };
    for (const name of Object.keys(geometry.attributes).sort()) { const { array } = geometry.getAttribute(name) as { array: Float32Array }; hash.update(name).update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength)); }
    for (const material of [child.material].flat()) {
      const shader = { uniforms: { ...(material as { uniforms?: object }).uniforms } as Record<string, { value: unknown }>, defines: {}, vertexShader: "", fragmentShader: "" };
      material.onBeforeCompile(shader as never, null as never);
      for (const [name, { value }] of Object.entries(shader.uniforms).sort(([a], [b]) => (a < b ? -1 : 1))) {
        if (value instanceof THREE.DataTexture) hash.update(name).update(value.image.data as Uint8Array);
        else if (value instanceof Float32Array) hash.update(name).update(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      }
    }
    found.push(`${child.name} ${hash.digest("hex")}`);
  });
  rig.dispose();
  return found;
}

beforeEach(() => {
  const nothing: unknown = new Proxy(() => nothing, { get: (_, key) => (key === "data" ? new Uint8ClampedArray(4 * 512 * 512) : key === "width" ? 10 : nothing), set: () => true, apply: () => nothing });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => nothing) as never);
  vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync(`public${String(url).split("?")[0]}`)));
  // Nothing kept from before (tests/coatsKept.test.ts).
  vi.stubGlobal("indexedDB", undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("a coat made off the page", () => {
  it.each([
    ["hatch-cloud-lamb", ["wool", "tufts", "balls"]],
    ["pal-fox", ["hairs", "balls"]],
    ["hatch-parrot", ["feather", "tufts", "balls"]],
    ["beret", ["felt", "stray"]],
  ])("is the same as on it: %s", async (id, kinds) => {
    page();
    const here = await wearing(id, "at once");
    const { asked } = page((...one) => real(...one)), real = await realOne();
    const elsewhere = await wearing(id, "laid out");
    for (const kind of kinds) expect(asked, `asked for ${kind}`).toContain(kind);
    expect(elsewhere).toEqual(here);
  }, 60_000);

  it("is made on the page by somebody who has no time to wait", async () => {
    const { asked } = page(() => {});
    expect((await wearing("beret", "at once")).length).toBeGreaterThan(0);
    expect(asked).toEqual([]);
  }, 60_000);
});

describe("a worker", () => {
  const parts = async () => ({ ...(await import("@/lib/yumi3d/realism/elsewhere")), ...(await import("@/lib/yumi3d/realism/making")) });
  const rest = () => Promise.resolve();
  function* here() { yield; return "here" as never; }

  it("that fails is not asked again, and what it owed is worked out here", async () => {
    const { asked, made, let_go } = page((_, __, fail) => fail()), { elsewhere, unhurried } = await parts();
    const both = [unhurried(elsewhere("hairs", [1] as never, here), rest), unhurried(elsewhere("tufts", [2] as never, here), rest)];
    expect(await Promise.all(both)).toEqual(["here", "here"]);
    expect(await unhurried(elsewhere("balls", [3] as never, here), rest)).toBe("here");
    expect([asked, made.length, let_go.mock.calls.length]).toEqual([["hairs"], 1, 1]);
  });

  it("that could not work something out goes on with the next", async () => {
    const { asked } = page((request, answer) => answer({ id: request.id, ...(request.kind === "hairs" ? {} : { made: "there" as never }) })), { elsewhere, unhurried } = await parts();
    expect(await unhurried(elsewhere("hairs", [1] as never, here), rest)).toBe("here");
    expect(await unhurried(elsewhere("tufts", [1] as never, here), rest)).toBe("there");
    expect(asked).toEqual(["hairs", "tufts"]);
  });

  it("that never answers is waited for ten seconds, once", async () => {
    vi.useFakeTimers();
    const { asked } = page(() => {}), { elsewhere, unhurried } = await parts(), done = vi.fn();
    void unhurried(elsewhere("hairs", [1] as never, here), rest).then(done);
    await vi.advanceTimersByTimeAsync(9_000);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(done).toHaveBeenCalledWith("here");
    expect(await unhurried(elsewhere("tufts", [1] as never, here), rest)).toBe("here");
    expect(asked).toEqual(["hairs"]);
  });

  it("is given one thing at a time, what she is about to wear first, and let go when there is nothing left", async () => {
    vi.useFakeTimers();
    const waiting: Array<() => void> = [], { asked, made, let_go } = page((request, answer) => { waiting.push(() => answer({ id: request.id, made: "there" as never })); }), { elsewhere, paintAhead, unhurried } = await parts();
    const ahead = [paintAhead("felt", false), paintAhead("rib", false)];
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toEqual(["felt"]);
    const hers = unhurried(elsewhere("tufts", [1] as never, here), rest);
    // And now she waits for that one too.
    await vi.advanceTimersByTimeAsync(0);
    void paintAhead("rib");
    for (let i = 0; i < 3; i += 1) { await vi.advanceTimersByTimeAsync(0); waiting.shift()?.(); }
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toEqual(["felt", "rib", "tufts"]);
    expect(await hers).toBe("there");
    await Promise.all(ahead);
    expect(paintAhead("felt")).toBeNull();
    expect(let_go).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(21_000);
    expect(let_go).toHaveBeenCalledTimes(1);
    void unhurried(elsewhere("hairs", [2] as never, here), rest);
    await vi.advanceTimersByTimeAsync(0);
    expect(made).toHaveLength(2);
  });
});
