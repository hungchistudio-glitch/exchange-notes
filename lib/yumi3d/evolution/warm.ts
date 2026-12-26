import { REVISION } from "three";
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

/* What of a material three makes a program from, or the driver a pipeline: any map there, any of these above nothing, and these as they are. */
const SOME = ["clearcoat", "sheen", "iridescence", "transmission", "anisotropy", "dispersion", "alphaTest"] as const;
const SAME = ["side", "transparent", "blending", "vertexColors", "flatShading", "toneMapped", "wireframe", "alphaHash", "forceSinglePass", "premultipliedAlpha", "dithering", "colorWrite", "alphaToCoverage"] as const;

/** A text by a few letters (two 32-bit hashes). */
function short(text: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const materialLooks = new WeakMap<THREE.Material, { version: number; look: string }>();
function materialLook(material: THREE.Material): string {
  const kept = materialLooks.get(material);
  if (kept?.version === material.version) return kept.look;
  const has = material as unknown as Record<string, unknown>;
  const shader = material as THREE.ShaderMaterial;
  const look = short([
    material.type,
    shader.isShaderMaterial ? shader.vertexShader + shader.fragmentShader + JSON.stringify(shader.defines ?? null) : "",
    material.customProgramCacheKey(),
    Object.keys(has).filter(key => /map$/i.test(key) && has[key]).sort().join(),
    SOME.map(key => (Number(has[key]) > 0 ? 1 : 0)).join(""),
    SAME.map(key => String(has[key])).join(),
    material.clippingPlanes?.length ?? 0,
  ].join("|"));
  materialLooks.set(material, { version: material.version, look });
  return look;
}

/** What makes a pipeline: how the material looks, the shape of what it is fed, and how the mesh is drawn. Null: draws nothing, or nothing draws it any more (drawTogether.ts). */
export function lookOf(object: THREE.Object3D): string | null {
  const { geometry, material } = object as Drawable;
  const mesh = object as unknown as THREE.SkinnedMesh & THREE.InstancedMesh & THREE.Line & THREE.Points & THREE.Sprite;
  if (object.layers.mask === 0 || !material || !(mesh.isMesh || mesh.isLine || mesh.isPoints || mesh.isSprite)) return null;
  const materials = (Array.isArray(material) ? material : [material]).map(materialLook).join();
  const fed = geometry ? Object.entries(geometry.attributes).map(([name, { itemSize }]) => name + itemSize).sort().join() : "";
  return short([materials, fed, !!mesh.isSkinnedMesh, !!mesh.isInstancedMesh, !!mesh.instanceColor, !!mesh.isLine, !!mesh.isPoints].join("|"));
}

/** One of each look in the scene. */
export function oneOfEach(scene: THREE.Object3D): THREE.Object3D[] {
  const looks = new Map<string, THREE.Object3D>();
  scene.traverse(object => {
    const look = lookOf(object);
    if (look && !looks.has(look)) looks.set(look, object);
  });
  return [...looks.values()];
}

/* =========================================================
   What this device has drawn before (2026-12-26)

   The system keeps the pipelines it has made, so all of this is for the
   first time a device ever draws a look, and a home that went through it on
   every visit had its pets a second or three later for nothing. So what has
   been drawn is written down here, by look and by what it was drawn into
   (`place`), and what is known goes straight on. Were the system to have
   dropped its own, that is one stall, as it always was.
   ========================================================= */

const KEPT_AT = "exchange-notes:3d-drawn";
/** Three's shaders change with its version, and a browser drops what it kept when it is updated. */
const edition = () => `r${REVISION}-${short(window.navigator.userAgent)}`;
const KEPT_AT_MOST = 800;
let drawnHere: Set<string> | null = null;

function remembered(): Set<string> {
  if (drawnHere) return drawnHere;
  drawnHere = new Set();
  try {
    const [made, ...looks] = (window.localStorage.getItem(KEPT_AT) ?? "").split(" ");
    if (made === edition()) drawnHere = new Set(looks);
  } catch {
    // Private browsing: remembered while the page is open.
  }
  return drawnHere;
}

/** Those of `objects` this device has never drawn into `place`. */
export function neverDrawn(objects: readonly THREE.Object3D[], place: string): THREE.Object3D[] {
  const known = remembered();
  return objects.filter(object => !known.has(`${place}${lookOf(object)}`));
}

export function rememberDrawn(objects: readonly THREE.Object3D[], place: string): void {
  if (!objects.length) return;
  const known = remembered();
  for (const object of objects) known.add(`${place}${lookOf(object)}`);
  try {
    window.localStorage.setItem(KEPT_AT, [edition(), ...[...known].slice(-KEPT_AT_MOST)].join(" "));
  } catch {
    // As above.
  }
}

export function forgetDrawnForTests() {
  drawnHere = null;
}

/*
 * One at a time across every canvas of the page: the driver makes pipelines
 * in the same queue as programs, so a draw beside another canvas's compile
 * waited 1.3 s behind it, and the screen with it.
 */
let turn: Promise<unknown> = Promise.resolve();
/** A driver that never answers (a lost context) holds nobody up for longer. */
const TURN_MS = 12_000;
export function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const mine = turn.then(task);
  turn = Promise.race([mine.catch(() => {}), turn.then(() => new Promise(resolve => setTimeout(resolve, TURN_MS)))]);
  return mine;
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
 * Draws one of each kind through `paint`, which leaves nothing of it to be
 * seen. `rest`: how long the page has to itself after each one the driver did
 * not know, where it is looked at meanwhile. Resolves to those it drew.
 */
export async function drawOnceEach<Eye extends THREE.Camera>({ renderer, scene, camera, objects = oneOfEach(scene), patience = PATIENCE_MS, rest = 0, paint, gone }: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: Eye;
  objects?: readonly THREE.Object3D[];
  patience?: number;
  rest?: number;
  paint: (camera: Eye) => void;
  gone: () => boolean;
}): Promise<THREE.Object3D[]> {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const until = performance.now() + patience;
  const eye = camera.clone();
  eye.layers.set(LAYER);

  const lights: THREE.Object3D[] = [];
  scene.traverse(one => { if ((one as THREE.Light).isLight) lights.push(one); });

  let together = 1;
  for (let at = 0; at < objects.length;) {
    await nextTask();
    if (gone() || gl.isContextLost() || performance.now() > until) return objects.slice(0, at);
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
    } catch {
      // Met in the film instead.
    } finally {
      for (const back of undo) back();
    }
    await drained(gl, until, gone);
    const known = performance.now() - started < KNOWN_MS;
    together = known ? Math.min(HANDFUL, together * 2) : 1;
    if (rest && !known) await new Promise(resolve => setTimeout(resolve, rest));
  }
  return [...objects];
}
