import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RELEASED_ITEMS } from "@/lib/shop/catalog";
import { bringPieceToLife, isLivingPiece, LIVING_PIECE_IDS, type LifeMark } from "@/lib/yumi3d/livingPieces";
import { buildThumbnailObject, disposeObject } from "@/lib/yumi3d/outfit";

/* =========================================================
   Living pieces (Chi, 2026-12-08: 至少 29 樣有生命感的飾品; all 39 chosen)

   Held here: every one of the thirty-nine is a real piece and its builder
   marks what moves; no other piece is marked; a piece comes to life, moves
   frame by frame without NaN, answers a nudge, and holds still under
   reduced motion.
   ========================================================= */

afterEach(() => vi.restoreAllMocks());

/** jsdom has no 2D canvas: every call is accepted and nothing is drawn. */
function canvas() {
  const gradient = { addColorStop() {} };
  const context: Record<string | symbol, unknown> = new Proxy({}, {
    get: (_target, name) =>
      name === "createRadialGradient" || name === "createLinearGradient" ? () => gradient
        : name === "getImageData" || name === "createImageData" ? () => ({ data: new Uint8ClampedArray(4) })
          : () => {},
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
}

function marksOf(object: THREE.Object3D) {
  const marks: LifeMark[] = [];
  object.traverse(child => marks.push(...((child.userData.life as LifeMark[] | undefined) ?? [])));
  return marks;
}

/** Every transform and every visible sprite's place, as one list of numbers. */
function pose(object: THREE.Object3D) {
  const values: number[] = [];
  object.traverse(child => {
    values.push(...child.position.toArray(), child.rotation.x, child.rotation.y, child.rotation.z, ...child.scale.toArray());
    if (child instanceof THREE.Sprite) values.push(child.visible ? 1 : 0);
    if (child instanceof THREE.Mesh && child.geometry.attributes.position?.usage === THREE.DynamicDrawUsage) {
      values.push(...(child.geometry.attributes.position.array as Float32Array).slice(0, 30));
    }
  });
  return values;
}

/** Where each part rests: positions, scales and ripple vertices (a spin keeps the angle it reached). */
function rest(object: THREE.Object3D) {
  const values: number[] = [];
  object.traverse(child => {
    if (child instanceof THREE.Sprite || child.name.startsWith("life-emitter")) return;
    values.push(...child.position.toArray().map(v => Math.round(v * 1e5)), ...child.scale.toArray().map(v => Math.round(v * 1e5)));
    if (child instanceof THREE.Mesh) values.push(...Array.from(child.geometry.attributes.position.array as Float32Array, v => Math.round(v * 1e5)));
  });
  return values;
}

// Each builds every piece it names, a few hundred in all: slow on a busy machine.
describe("Living pieces", () => {
  it("are thirty-nine real pieces, each with something that moves", () => {
    canvas();
    expect(new Set(LIVING_PIECE_IDS).size).toBe(39);
    const released = new Set(RELEASED_ITEMS.map(item => item.id));
    for (const id of LIVING_PIECE_IDS) {
      expect(released.has(id), id).toBe(true);
      const object = buildThumbnailObject(id);
      expect(object, id).not.toBeNull();
      expect(marksOf(object!).length, id).toBeGreaterThan(0);
      disposeObject(object!);
    }
  }, 30_000);

  it("marks no other piece", () => {
    canvas();
    for (const item of RELEASED_ITEMS) {
      if (isLivingPiece(item.id)) continue;
      const object = buildThumbnailObject(item.id);
      if (!object) continue;
      expect(marksOf(object), item.id).toEqual([]);
      disposeObject(object);
    }
  }, 30_000);

  it("move frame by frame, answer a nudge and hold still under reduced motion", () => {
    canvas();
    for (const id of LIVING_PIECE_IDS) {
      const object = buildThumbnailObject(id)!;
      const root = new THREE.Group();
      root.add(object);
      const alive = bringPieceToLife(id, [object]);
      expect(alive, id).not.toBeNull();
      const still = pose(object);

      let t = 0;
      for (let frame = 0; frame < 90; frame += 1) {
        t += 1 / 60;
        // She floats a little, so whatever hangs has a pivot that moves.
        root.position.y = Math.sin(t * 2) * 0.05;
        alive!.update(t, 1 / 60, false);
      }
      const moving = pose(object);
      expect(moving.every(Number.isFinite), id).toBe(true);
      expect(moving, id).not.toEqual(still);
      expect(alive!.centre.toArray().every(Number.isFinite), id).toBe(true);

      alive!.nudge(1);
      for (let frame = 0; frame < 30; frame += 1) {
        t += 1 / 60;
        alive!.update(t, 1 / 60, false);
      }
      expect(pose(object).every(Number.isFinite), id).toBe(true);

      // Reduced motion: every part back where the builder put it, no sprite shown.
      alive!.update(t + 1, 1 / 60, true);
      const fresh = buildThumbnailObject(id)!;
      expect(rest(object), id).toEqual(rest(fresh));
      disposeObject(fresh);
      let sprites = 0;
      object.traverse(child => { if (child instanceof THREE.Sprite && child.visible) sprites += 1; });
      expect(sprites, id).toBe(0);
      disposeObject(object);
    }
  }, 30_000);

  it("is nothing for a piece that is not one of them", () => {
    expect(bringPieceToLife("round-glasses", [new THREE.Group()])).toBeNull();
  });
});
