import * as THREE from "three";

import { formFor } from "./forms";
import { standAlone } from "./forms/stand";
import { fuse } from "./skin";

/* =========================================================
   The next form's shadow (Chi, 2026-12-13: 下一形態剪影)

   A little one's close-up shows what it grows into next, as a shadow only.
   The form is built from its own builder, drawn once in one flat colour
   (the scene's `overrideMaterial`, so one small program and none of its
   own) into a small target of the scene's own renderer, never a second
   WebGL context, and kept as a picture for the rest of the visit. The
   close-up paints that picture in its own ink (a CSS mask).

   It is drawn between two of the scene's frames and leaves the renderer
   as it found it. A geometry the scene is drawing (`keep`) is never
   disposed: a form may share one with what she wears.
   ========================================================= */

const made = new Map<string, string | null>();

/** Turned a little, so its shape reads more than straight on. */
const TURN = -0.35;

export function drawFormShadow(
  renderer: THREE.WebGLRenderer,
  id: string,
  stage: number,
  keep: ReadonlySet<THREE.BufferGeometry>,
  size = 96,
): string | null {
  const key = `${id}@${stage}`;
  if (made.has(key)) return made.get(key) ?? null;
  const build = formFor(id, stage);
  if (!build) {
    made.set(key, null);
    return null;
  }

  const { front } = build();
  standAlone(front);
  // Its one skin, as it will be worn (skin/): its outline is the skin's. Made of the animal, as realise() does, so one made ahead fits it.
  const animals: THREE.Object3D[] = [];
  front.traverse(child => { if (child.userData.realisable) animals.push(child); });
  for (const animal of animals.length ? animals : [front]) fuse(animal);
  // As built: a ring form lies on its belly along +X, seen from the side; the others stand.
  front.position.set(0, 0, 0);
  front.rotation.set(0, 0, 0);
  front.traverse(child => {
    // Light and motes are no part of its shape.
    if ((child as THREE.Sprite).isSprite || (child as THREE.Points).isPoints || (child as THREE.Line).isLine) child.visible = false;
  });
  const pivot = new THREE.Group();
  pivot.add(front);
  pivot.rotation.y = TURN;
  const flat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const room = new THREE.Scene();
  room.overrideMaterial = flat;
  room.add(pivot);
  pivot.updateMatrixWorld(true);

  // Framed as the shop's pictures are (thumbnails.ts, frameInStudio).
  const box = new THREE.Box3().setFromObject(pivot);
  const centre = box.getCenter(new THREE.Vector3());
  const extent = box.getSize(new THREE.Vector3());
  pivot.position.sub(centre);
  pivot.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
  const half = (Math.max(extent.x, extent.y) / 2) * 1.08;
  const distance = half / Math.tan(THREE.MathUtils.degToRad(14)) + extent.z / 2;
  camera.position.set(0, 0, distance);
  camera.near = distance / 50;
  camera.far = distance * 4;
  camera.updateProjectionMatrix();

  // Twice the size, read back, and drawn down: smooth edges without a multisampled target.
  const px = size * 2;
  const target = new THREE.WebGLRenderTarget(px, px);
  const before = renderer.getRenderTarget();
  const clear = renderer.getClearColor(new THREE.Color());
  const alpha = renderer.getClearAlpha();
  const pixels = new Uint8Array(px * px * 4);
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(room, camera);
    renderer.readRenderTargetPixels(target, 0, 0, px, px, pixels);
  } finally {
    renderer.setRenderTarget(before);
    renderer.setClearColor(clear, alpha);
    target.dispose();
    flat.dispose();
    front.traverse(child => {
      const geometry = (child as THREE.Mesh).geometry;
      if (geometry && !keep.has(geometry)) geometry.dispose();
    });
  }

  const whole = document.createElement("canvas");
  whole.width = px;
  whole.height = px;
  const small = document.createElement("canvas");
  small.width = size;
  small.height = size;
  const wholeContext = whole.getContext("2d");
  const smallContext = small.getContext("2d");
  if (!wholeContext || !smallContext) {
    made.set(key, null);
    return null;
  }
  // The target is read from the bottom up.
  const image = wholeContext.createImageData(px, px);
  const row = px * 4;
  for (let y = 0; y < px; y += 1) image.data.set(pixels.subarray((px - 1 - y) * row, (px - y) * row), y * row);
  wholeContext.putImageData(image, 0, 0);
  smallContext.imageSmoothingQuality = "high";
  smallContext.drawImage(whole, 0, 0, size, size);
  const url = small.toDataURL("image/png");
  made.set(key, url);
  return url;
}
