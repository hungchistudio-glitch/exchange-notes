import type * as THREE from "three";

import { nextTask } from "../prepareWhenIdle";

/* =========================================================
   Every material drawn once before the film (2026-12-26)

   `compileAsync` makes the programs, and they were ready. But the first time
   one is drawn with, the graphics driver still makes a pipeline for it, a
   twentieth to a fifth of a second each on a phone that has never seen the
   film, and the page is held at its next question to the driver. The first
   frame drew nine new ones and stood still for 0.8 s; the new form's own
   four came at the reveal, another 0.4 s. A second showing has them in the
   system's cache, which is why it was never seen twice.

   So while the studio's canvas is still out of sight each is drawn once, one
   at a time, and the driver is let finish (a fence, asked now and then)
   before the next: the page is never the one that waits. Where the driver
   answers at once it knows them already, and the rest go by the handful, or
   every showing after the first would open half a second later for nothing.

   One is picked out by a layer of its own, so its parents, its children and
   the lights stay as they are; what is hidden for now is drawn too.
   ========================================================= */

/** A layer nothing in the studio is on. */
const LAYER = 30;
/** Drained sooner than this, there was nothing to make. */
const KNOWN_MS = 14;
/** Drawn together at most. */
const HANDFUL = 8;
/** After this the film starts all the same, and what is left is made as it is met: nobody waits longer for a slow phone. */
const PATIENCE_MS = 3000;

type Drawable = THREE.Object3D & { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };

/** What makes a pipeline: the material, the shape of what it is fed, and how the mesh is drawn. */
function kindOf(object: Drawable): string | null {
  const { geometry, material } = object;
  const mesh = object as unknown as THREE.SkinnedMesh & THREE.InstancedMesh & THREE.Line & THREE.Points & THREE.Sprite;
  if (!material || !(mesh.isMesh || mesh.isLine || mesh.isPoints || mesh.isSprite)) return null;
  const materials = (Array.isArray(material) ? material : [material]).map(one => one.uuid).join();
  const fed = geometry ? Object.entries(geometry.attributes).map(([name, { itemSize }]) => name + itemSize).sort().join() : "";
  return [materials, fed, mesh.isSkinnedMesh, mesh.isInstancedMesh, mesh.isLine, mesh.isPoints].join("|");
}

/** One of each kind of thing in the scene that takes a pipeline of its own. */
export function oneOfEach(scene: THREE.Object3D): THREE.Object3D[] {
  const kinds = new Map<string, THREE.Object3D>();
  scene.traverse(object => {
    const kind = kindOf(object as Drawable);
    if (kind && !kinds.has(kind)) kinds.set(kind, object);
  });
  return [...kinds.values()];
}

/**
 * Of those, the ones nothing has been drawn with yet: a home's scene, where
 * only the new form is new. Three looks up a material's uniforms the first
 * time it draws with it, and not before.
 */
export function neverDrawn(renderer: THREE.WebGLRenderer, scene: THREE.Object3D): THREE.Object3D[] {
  return oneOfEach(scene).filter(object => {
    const material = (object as Drawable).material!;
    return (Array.isArray(material) ? material : [material]).some(one => !(renderer.properties.get(one) as { uniformsList?: unknown }).uniformsList);
  });
}

/** The driver has done all it was given, or `until` has come. The page is free meanwhile. */
async function drained(gl: WebGL2RenderingContext, until: number, gone: () => boolean) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  gl.flush();
  // Its answer changes only between tasks.
  do await new Promise(resolve => setTimeout(resolve, 4));
  while (!gone() && !gl.isContextLost() && performance.now() < until && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED);
  gl.deleteSync(fence);
}

/**
 * Draws one of each kind through `paint` (what the film's own frames are
 * drawn with), then wipes the canvas. Whoever calls it draws nothing until it
 * settles.
 */
export async function drawOnceEach({ renderer, scene, camera, objects = oneOfEach(scene), patience = PATIENCE_MS, paint, gone }: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  objects?: readonly THREE.Object3D[];
  patience?: number;
  paint: (camera: THREE.PerspectiveCamera) => void;
  gone: () => boolean;
}): Promise<void> {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const until = performance.now() + patience;
  const eye = camera.clone();
  eye.layers.set(LAYER);

  const lights: THREE.Object3D[] = [];
  scene.traverse(one => { if ((one as THREE.Light).isLight) lights.push(one); });

  let together = 1;
  for (let at = 0; at < objects.length;) {
    await nextTask();
    if (gone() || gl.isContextLost() || performance.now() > until) return;
    const started = performance.now();
    const some = objects.slice(at, at + together);
    at += some.length;
    const undo: Array<() => void> = [];
    for (const light of lights) { light.layers.enable(LAYER); undo.push(() => light.layers.disable(LAYER)); }
    for (const object of some) {
      const { frustumCulled } = object;
      object.frustumCulled = false;
      object.layers.enable(LAYER);
      undo.push(() => { object.frustumCulled = frustumCulled; object.layers.disable(LAYER); });
      for (let one: THREE.Object3D | null = object; one; one = one.parent) {
        const it = one;
        if (!it.visible) { it.visible = true; undo.push(() => { it.visible = false; }); }
      }
    }
    try {
      paint(eye);
      renderer.setRenderTarget(null);
      renderer.clear();
    } catch {
      // Met in the film instead.
    } finally {
      for (const back of undo) back();
    }
    await drained(gl, until, gone);
    together = performance.now() - started < KNOWN_MS ? Math.min(HANDFUL, together * 2) : 1;
  }
}
