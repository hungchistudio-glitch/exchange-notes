import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { drawOnceEach, forgetDrawnForTests, inTurn, neverDrawn, oneOfEach, rememberDrawn } from "@/lib/yumi3d/evolution/warm";

/* Every material drawn once before the film, out of sight (warm.ts). */

function room() {
  const scene = new THREE.Scene();
  const fur = new THREE.MeshStandardMaterial(), gold = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
  const ball = new THREE.SphereGeometry(1, 4, 3);
  const old = new THREE.Mesh(ball, fur), twin = new THREE.Mesh(ball, fur), ring = new THREE.Mesh(ball, gold);
  const later = new THREE.Group();
  later.visible = false;
  later.add(ring);
  const light = new THREE.DirectionalLight();
  scene.add(old, twin, later, light);
  return { scene, old, ring, later, light };
}

function driver(answers: number) {
  let asked = 0;
  const SIGNALED = 1;
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 0, SYNC_STATUS: 2, SIGNALED,
    fenceSync: () => { asked = 0; return {}; }, deleteSync: vi.fn(), flush: vi.fn(), isContextLost: () => false,
    getSyncParameter: vi.fn(() => ((asked += 1) >= answers ? SIGNALED : 0)),
  };
  return { gl, renderer: { getContext: () => gl, setRenderTarget: vi.fn(), clear: vi.fn() } as unknown as THREE.WebGLRenderer };
}

/** What a camera would draw: three asks each object's own `visible`, its parents', and its layers. */
function seenBy(scene: THREE.Scene, eye: THREE.Camera) {
  const seen: THREE.Object3D[] = [];
  scene.traverseVisible(one => { if (one.layers.test(eye.layers)) seen.push(one); });
  return seen;
}

describe("drawn once before the film", () => {
  beforeEach(() => { window.localStorage.clear(); forgetDrawnForTests(); });

  it("takes one of each kind, whatever is hidden for now", () => {
    const { scene, old, ring } = room();
    expect(oneOfEach(scene)).toEqual([old, ring]);
  });

  it("tells looks by what makes a program, not by colour, and leaves out a part merged into another", () => {
    const ball = new THREE.SphereGeometry(1, 4, 3), scene = new THREE.Scene();
    const mesh = (material: THREE.Material) => { const one = new THREE.Mesh(ball, material); scene.add(one); return one; };
    const red = mesh(new THREE.MeshStandardMaterial({ color: "red" }));
    mesh(new THREE.MeshStandardMaterial({ color: "blue", roughness: 0.2 }));
    const glass = mesh(new THREE.MeshStandardMaterial({ transparent: true }));
    const mapped = mesh(new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
    mesh(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })).layers.mask = 0;
    const many = new THREE.InstancedMesh(ball, red.material, 2);
    scene.add(many);
    expect(oneOfEach(scene)).toEqual([red, glass, mapped, many]);
  });

  it("remembers what the device has drawn, and into what, over a reload; a browser's update forgets it", () => {
    const { scene, old, ring } = room();
    const all = oneOfEach(scene);
    expect(neverDrawn(all, "screen")).toEqual([old, ring]);
    rememberDrawn([old], "screen");
    forgetDrawnForTests();
    expect(neverDrawn(all, "screen")).toEqual([ring]);
    expect(neverDrawn(all, "floor")).toEqual([old, ring]);
    const agent = vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue("another");
    forgetDrawnForTests();
    expect(neverDrawn(all, "screen")).toEqual([old, ring]);
    agent.mockRestore();
  });

  it("lets one canvas at a time at the driver, and goes on past one that fails", async () => {
    const said: string[] = [];
    const first = inTurn(async () => { said.push("a"); await new Promise(resolve => setTimeout(resolve, 5)); said.push("a done"); throw new Error("no"); });
    const second = inTurn(async () => { said.push("b"); });
    await expect(first).rejects.toThrow("no");
    await second;
    expect(said).toEqual(["a", "a done", "b"]);
  });

  it("gives the page a rest after what the driver did not know, says what it drew, and stops when out of time", async () => {
    const { scene, old, ring } = room();
    let now = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => now);
    const rests = vi.spyOn(globalThis, "setTimeout");
    const run = (patience: number) => drawOnceEach({ renderer: driver(1).renderer, scene, camera: new THREE.OrthographicCamera(), rest: 21, patience, paint: () => { now += 90; }, gone: () => false });
    expect(await run(1000)).toEqual([old, ring]);
    expect(rests.mock.calls.filter(([, ms]) => ms === 21)).toHaveLength(2);
    expect(await run(50)).toEqual([old]);
    clock.mockRestore();
    rests.mockRestore();
  });

  it("draws one at a time under every light, waits for the driver, and leaves the scene as it was", async () => {
    const { scene, old, ring, later, light } = room();
    const { gl, renderer } = driver(3);
    const drawn: THREE.Object3D[][] = [];
    const masks = () => { const all: number[] = []; scene.traverse(one => all.push(one.layers.mask)); return all; };
    const before = masks();
    await drawOnceEach({ renderer, scene, camera: new THREE.PerspectiveCamera(), paint: eye => { drawn.push(seenBy(scene, eye)); }, gone: () => false });
    expect(drawn).toEqual([[old, light], [ring, light]]);
    expect(gl.getSyncParameter).toHaveBeenCalledTimes(6);
    expect(gl.deleteSync).toHaveBeenCalledTimes(2);
    expect(masks()).toEqual(before);
    expect(later.visible).toBe(false);
    expect([old.frustumCulled, ring.frustumCulled]).toEqual([true, true]);
  });

  it("takes them by the handful once the driver knows them, and one at a time again when it does not", async () => {
    const scene = new THREE.Scene();
    for (let i = 0; i < 9; i += 1) {
      const one = new THREE.MeshBasicMaterial();
      one.customProgramCacheKey = () => `kind ${i}`;
      scene.add(new THREE.Mesh(new THREE.BufferGeometry(), one));
    }
    const { renderer } = driver(1);
    // Nothing takes time but the third draw.
    let now = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => now);
    const sizes: number[] = [];
    await drawOnceEach({ renderer, scene, camera: new THREE.PerspectiveCamera(), paint: eye => { sizes.push(seenBy(scene, eye).length); if (sizes.length === 3) now += 90; }, gone: () => false });
    clock.mockRestore();
    expect(sizes).toEqual([1, 2, 4, 1, 1]);
  });

  it("stops when the studio is gone, and never lets one that fails stop the film", async () => {
    const { scene } = room();
    const paint = vi.fn(() => { throw new Error("no"); });
    await drawOnceEach({ renderer: driver(1).renderer, scene, camera: new THREE.PerspectiveCamera(), paint, gone: () => false });
    expect(paint).toHaveBeenCalledTimes(2);
    paint.mockClear();
    await drawOnceEach({ renderer: driver(1).renderer, scene, camera: new THREE.PerspectiveCamera(), paint, gone: () => true });
    expect(paint).not.toHaveBeenCalled();
  });
});
