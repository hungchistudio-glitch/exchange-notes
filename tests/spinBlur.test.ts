import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createSpinBlur, likeTheCanvas } from "@/lib/yumi3d/spinBlur";

/* The motion blur of a fast turn (lib/yumi3d/spinBlur.ts), on a card that only
   writes down what it is asked. What is held here is what cannot be seen until
   somebody flicks her for the first time on a phone that never has: drawn into
   anything the canvas is not made of, every look she has gets a pipeline of its
   own in the driver, in the middle of the gesture (2.8 seconds, 2026-12-28). */

type Into = (THREE.WebGLRenderTarget & { isXRRenderTarget?: boolean }) | null;

function card() {
  let target: Into = null;
  const alpha = { colour: new THREE.Color(0x123456), alpha: 0.5 };
  const drawn: Array<{ what: THREE.Object3D; into: Into; turned?: number }> = [], compiled: Array<{ into: Into; settle: () => void }> = [];
  const renderer = {
    extensions: { has: () => true },
    autoClear: true,
    getDrawingBufferSize: (size: THREE.Vector2) => size.set(780, 1688),
    getRenderTarget: () => target,
    setRenderTarget: (next: Into) => { target = next; },
    getClearColor: (into: THREE.Color) => into.copy(alpha.colour),
    getClearAlpha: () => alpha.alpha,
    setClearColor: (colour: THREE.ColorRepresentation, to: number) => { alpha.colour.set(colour); alpha.alpha = to; },
    clear: () => {},
    render: (what: THREE.Object3D) => { drawn.push({ what, into: target, turned: what.children[0]?.rotation.y }); },
    compileAsync: () => new Promise<void>(settle => { compiled.push({ into: target, settle }); }),
  };
  return { renderer: renderer as unknown as THREE.WebGLRenderer, drawn, compiled, alpha, into: () => target };
}

/** Its own programs made, and nothing of that left in what was written down. */
async function readied({ renderer, drawn, compiled }: ReturnType<typeof card>) {
  const blur = createSpinBlur(renderer), done = blur.ready();
  for (const { settle } of compiled) settle();
  await done;
  drawn.length = 0;
  return blur;
}

/** Her, in a scene, turned by `radians` since the frame before. */
function turned(radians: number) {
  const scene = new THREE.Scene(), her = new THREE.Group(), from = her.quaternion.clone();
  scene.add(her);
  her.rotation.y = radians;
  return { scene, her, from, camera: new THREE.PerspectiveCamera() };
}

describe("a fast turn", () => {
  it("is drawn into what a canvas is made of, with the screen's own programs", async () => {
    const it = card(), { drawn } = it, { scene, her, from, camera } = turned(0.3);
    expect((await readied(it)).render(scene, camera, her, from)).toBe(true);
    const hers = drawn.filter(({ what }) => what === scene);
    expect(hers.length).toBeGreaterThan(1);
    for (const { into } of hers) {
      expect(into).toMatchObject({ samples: 4, stencilBuffer: true, depthBuffer: true, width: 780, height: 1688, isXRRenderTarget: true });
      // Eight bits a colour, and no light worked out of them: `sRGB8_ALPHA8` is another format to the driver.
      expect(into!.texture).toMatchObject({ internalFormat: "RGBA8", type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace });
    }
    // The same as what everything new on her is first drawn into (scene.ts, dressing.ts).
    const small = likeTheCanvas(8, 8);
    for (const what of ["internalFormat", "type", "format", "colorSpace"] as const) expect(small.texture[what]).toBe(hers[0].into!.texture[what]);
  });

  it("is drawn a few times along the way she came, then once onto the canvas, and leaves her where she is", async () => {
    const it = card(), { renderer, drawn, alpha, into } = it, blur = await readied(it);
    const slow = turned(0.02), jump = turned(2.5), fast = turned(0.12);
    expect(blur.render(slow.scene, slow.camera, slow.her, slow.from)).toBe(false);
    expect(blur.render(jump.scene, jump.camera, jump.her, jump.from)).toBe(false);
    expect(drawn).toHaveLength(0);
    expect(blur.render(fast.scene, fast.camera, fast.her, fast.from)).toBe(true);
    const angles = drawn.filter(({ what }) => what === fast.scene).map(({ turned: angle }) => angle!);
    expect(angles).toHaveLength(5);
    // The shutter opens half way through the frame's turn, and shuts at the end of it.
    expect(angles[0]).toBeCloseTo(0.06, 5);
    expect(angles[4]).toBeCloseTo(0.12, 5);
    expect([...angles].sort((a, b) => a - b)).toEqual(angles);
    expect(drawn.at(-1)!.into).toBeNull();
    expect(fast.her.rotation.y).toBeCloseTo(0.12, 5);
    expect(into()).toBeNull();
    expect(renderer.autoClear).toBe(true);
    expect(alpha).toEqual({ colour: new THREE.Color(0x123456), alpha: 0.5 });
  });

  it("has its own two programs made ahead, each for what it is drawn into, and asks once", async () => {
    const { renderer, drawn, compiled, into } = card(), blur = createSpinBlur(renderer), done = blur.ready();
    expect(blur.ready()).toBe(done);
    expect(compiled).toHaveLength(2);
    // Nothing of it is left behind while it is compiled: the page goes on drawing her.
    expect(into()).toBeNull();
    expect(compiled[0].into!.texture).toMatchObject({ type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace });
    expect(compiled[1].into!.texture).toMatchObject({ internalFormat: "RGBA8" });
    expect(drawn).toHaveLength(0);
    for (const { settle } of compiled) settle();
    await done;
    expect(drawn.map(one => one.into)).toEqual(compiled.map(one => one.into));
    expect(into()).toBeNull();
  });

  it("is drawn once, as it is, until those two are there: nobody's finger waits for them", async () => {
    const { renderer, drawn, compiled } = card(), { scene, her, from, camera } = turned(0.3), blur = createSpinBlur(renderer);
    expect(blur.render(scene, camera, her, from)).toBe(false);
    const done = blur.ready();
    expect(blur.render(scene, camera, her, from)).toBe(false);
    expect(drawn).toHaveLength(0);
    for (const { settle } of compiled) settle();
    await done;
    expect(blur.render(scene, camera, her, from)).toBe(true);
  });

  it("is not taken apart under a compile that is still being asked for", async () => {
    const { renderer, drawn, compiled } = card(), blur = createSpinBlur(renderer), done = blur.ready(), thrown: string[] = [];
    const dispose = THREE.Material.prototype.dispose;
    THREE.Material.prototype.dispose = function () { thrown.push(this.type); dispose.call(this); };
    try {
      blur.dispose();
      await Promise.resolve();
      expect(thrown).toEqual([]);
      for (const { settle } of compiled) settle();
      await done;
      await Promise.resolve();
      expect(thrown).toEqual(["ShaderMaterial", "ShaderMaterial"]);
      expect(drawn).toHaveLength(0);
    } finally { THREE.Material.prototype.dispose = dispose; }
  });
});
