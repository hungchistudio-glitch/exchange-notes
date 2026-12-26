import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";

import { drawOnceEach, neverDrawn, oneOfEach } from "@/lib/yumi3d/evolution/warm";

/* Every material drawn once before the film, out of sight (warm.ts). */

function room() {
  const scene = new THREE.Scene();
  const fur = new THREE.MeshStandardMaterial(), gold = new THREE.MeshStandardMaterial();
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
  it("takes one of each kind, whatever is hidden for now", () => {
    const { scene, old, ring } = room();
    expect(oneOfEach(scene)).toEqual([old, ring]);
  });

  it("leaves out, on a home, what has been drawn already", () => {
    const { scene, old, ring } = room();
    const renderer = { properties: { get: (one: THREE.Material) => (one === old.material ? { uniformsList: [] } : { uniformsList: null }) } } as unknown as THREE.WebGLRenderer;
    expect(neverDrawn(renderer, scene)).toEqual([ring]);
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
    for (let i = 0; i < 9; i += 1) scene.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()));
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
