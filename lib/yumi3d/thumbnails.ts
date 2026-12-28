import * as THREE from "three";

import { shopItem } from "@/lib/shop/catalog";

import { buildThumbnailObject, disposeObject } from "./outfit";
import { makeStudioEnvironment } from "./scene";

/* =========================================================
   The catalogue's pictures, rendered here rather than shipped

   A card per piece cannot each have its own WebGL scene — seventy contexts
   is more than a phone will give a page — and a static image per piece would
   be seventy files to keep in step with the code that builds the piece. So
   each picture is rendered from the same builder the stand uses, on one small
   borrowed canvas released as soon as the batch is done.

   Normally none of this runs: every piece ships as a picture in
   public/shop-thumbs, made by this same code ahead of time
   (scripts/render-shop-thumbnails.mjs). Which pictures are wanted, when they
   may be drawn and where they are kept is lib/shop/thumbnailQueue.ts, which
   fetches this file only when one has to be drawn. Import that one from a
   page: this one brings three.js and every builder with it.
   ========================================================= */

const SIZE = 160;

/** Pose: three quarters for things, nearly square-on for flat ones, from above for hats. */
function pose(id: string, pivot: THREE.Object3D) {
  const item = shopItem(id);
  const flat = item?.slot === "pin" || item?.slot === "pupil" || item?.slot === "iris" || item?.slot === "eyewear" || id === "road-sign";
  const hat = item?.slot === "head";
  pivot.rotation.set(hat ? 0.5 : flat ? 0.06 : 0.2, flat ? -0.22 : -0.48, 0);
}

/** The little room every picture is taken in; a living card plays in one of its own (liveCard.ts). */
export type Studio = { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; canvas: HTMLCanvasElement };

export function openStudio(size = SIZE): Studio | null {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = makeStudioEnvironment(renderer);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3.4, 4.2, 5);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(-4, -1.4, 2.6);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(-2.4, 2, -4.5);
  scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0x6b6a64, 0.55));
  return { renderer, scene, camera: new THREE.PerspectiveCamera(28, 1, 0.05, 100), canvas };
}

export function closeStudio(studio: Studio) {
  studio.scene.environment?.dispose();
  studio.renderer.dispose();
  studio.renderer.forceContextLoss();
}

async function drawThumbnail(studio: Studio, id: string): Promise<THREE.Group | null> {
  const object = buildThumbnailObject(id);
  if (!object) return null;
  /* A piece still painting a texture elsewhere (an X-ray skin's veins,
     livingSkins.ts) is drawn once it has. */
  await (object.userData.ready as Promise<unknown> | undefined)?.catch(() => {});
  const pivot = frameInStudio(studio, id, object);
  studio.renderer.render(studio.scene, studio.camera);
  return pivot;
}

/** Stands the piece in the studio and puts the camera where every picture of it is taken from. */
export function frameInStudio(studio: Studio, id: string, object: THREE.Object3D): THREE.Group {
  const { scene, camera } = studio;

  const pivot = new THREE.Group();
  pivot.add(object);
  pose(id, pivot);
  scene.add(pivot);
  pivot.updateMatrixWorld(true);
  /* A piece that knows its own frame says so (a living skin: the bare C,
     so it is framed as the old skins were). */
  const frame = object.userData.frame;
  const box = frame instanceof THREE.Box3 ? frame.clone().applyMatrix4(object.matrixWorld) : new THREE.Box3().setFromObject(pivot);
  const centre = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  pivot.position.sub(centre);

  // Fit the larger of width and height, with a little air, from in front of its nearest face.
  const half = Math.max(size.x, size.y) / 2 * 1.12;
  const distance = half / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) + size.z / 2;
  camera.position.set(0, 0, distance);
  camera.near = distance / 50;
  camera.far = distance * 4;
  camera.updateProjectionMatrix();
  camera.lookAt(0, 0, 0);
  return pivot;
}

/** One picture, for the shop's queue (lib/shop/thumbnailQueue.ts). */
export async function renderThumbnail(studio: Studio, id: string, type = "image/png", quality?: number): Promise<Blob | null> {
  const pivot = await drawThumbnail(studio, id);
  if (!pivot) return null;
  try {
    return await new Promise<Blob | null>(resolve => studio.canvas.toBlob(resolve, type, quality));
  } finally {
    studio.scene.remove(pivot);
    disposeObject(pivot);
  }
}

/** How many times over a shipped picture is drawn before it is brought down to its size: a coat's hairs (realism/hairs.ts) are then as fine in it as close to, not the few thick ones of a pet seen from afar, which stood on a back like thorns. */
const OVER = 3;

/**
 * Every listed piece rendered at once, as data URLs, for the script that
 * writes public/shop-thumbs (through app/yumi-shop-thumbnails-review). Not
 * used by the shop itself.
 */
export async function renderThumbnailSet(
  ids: readonly string[],
  size = 256,
  type = "image/webp",
  quality = 0.9,
  cancelled: () => boolean = () => false,
  onProgress?: (done: number, total: number) => void,
): Promise<Record<string, string>> {
  if (cancelled()) return {};
  const paper = document.createElement("canvas"), ink = paper.getContext("2d");
  const studio = ink && openStudio(size * OVER);
  if (!studio) return {};
  paper.width = paper.height = size;
  ink.imageSmoothingQuality = "high";
  const out: Record<string, string> = {};
  try {
    for (const id of ids) {
      if (cancelled()) break;
      const pivot = await drawThumbnail(studio, id);
      if (!pivot) continue;
      try {
        // Offline export only. Avoid background-tab Blob/FileReader throttling;
        // the live shop continues to encode asynchronously in idle time.
        ink.clearRect(0, 0, size, size);
        ink.drawImage(studio.canvas, 0, 0, size, size);
        out[id] = paper.toDataURL(type, quality);
        onProgress?.(Object.keys(out).length, ids.length);
      } finally {
        studio.scene.remove(pivot);
        disposeObject(pivot);
      }
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    }
  } finally {
    closeStudio(studio);
  }
  return out;
}
