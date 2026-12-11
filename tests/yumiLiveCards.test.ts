import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SHOP_ITEMS } from "@/lib/shop/catalog";
import { isLivingSkinItem } from "@/lib/shop/livingSkinCollection";
import { movesPlainly } from "@/lib/shop/livingPieces";
import { hasSoul } from "@/lib/shop/soulPieces";
import { actFor, SHOW_SECONDS } from "@/lib/yumi3d/liveCard";
import { disposeObject } from "@/lib/yumi3d/outfit";
import { loadSouls } from "@/lib/yumi3d/souls/registry";

/* 商品卡自己動 (Chi, 2026-12-10). A card's piece is built on its own, without
   her: every one that may play has to live there too, and show something. */

const ALIVE = SHOP_ITEMS.filter(({ id }) => isLivingSkinItem(id) || hasSoul(id) || movesPlainly(id));

/** So many of a list, and never the same coordinate of every point. */
function stride(length: number, many: number) {
  let n = Math.max(1, Math.floor(length / many));
  while (n % 2 === 0 || n % 3 === 0) n += 1;
  return n;
}

/** Everything that can be seen to change: where parts are, how big, and the points of those that bend. */
function look(objects: readonly THREE.Object3D[]) {
  const out: number[] = [];
  for (const object of objects) {
    object.updateMatrixWorld(true);
    object.traverse(child => {
      out.push(...child.matrixWorld.elements, child.visible ? 1 : 0);
      const points = (child as THREE.Mesh).geometry?.attributes.position as THREE.BufferAttribute | undefined;
      if (points) for (let i = 0; i < points.array.length; i += stride(points.array.length, 24)) out.push(points.array[i]);
      const uv = (child as THREE.Mesh).geometry?.attributes.uv as THREE.BufferAttribute | undefined;
      if (uv) for (let i = 0; i < uv.array.length; i += stride(uv.array.length, 12)) out.push(uv.array[i]);
    });
  }
  return out;
}

/** jsdom has no 2D canvas: every call is accepted and nothing is drawn. */
function canvas() {
  const gradient = { addColorStop() {} };
  const context: Record<string | symbol, unknown> = new Proxy({}, {
    get: (_target, name) =>
      name === "createRadialGradient" || name === "createLinearGradient" ? () => gradient
        : name === "getImageData" || name === "createImageData" ? () => ({ data: new Uint8ClampedArray(4) })
          : name === "measureText" ? () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 })
            : () => {},
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
}
afterEach(() => { vi.restoreAllMocks(); });

describe("living shop cards", () => {
  it("every living piece plays on its card, and is seen to", async () => {
    canvas();
    await loadSouls(ALIVE.map(({ id }) => id));
    const broken: string[] = [], still: string[] = [];
    for (const { id, slot } of ALIVE) {
      try {
        const act = actFor(id)!;
        act.update(0, 0);
        const before = look(act.objects);
        let most = 0;
        const dt = 1 / 30;
        for (let t = dt, n = 0; t < SHOW_SECONDS; t += dt, n += 1) {
          act.update(t, dt);
          if (n % 10 !== 5) continue;
          const now = look(act.objects);
          if (now.some(value => !Number.isFinite(value))) throw new Error("not a number");
          for (let i = 0; i < Math.min(now.length, before.length); i += 1) most = Math.max(most, Math.abs(now[i] - before[i]));
        }
        // A skin's life is in its shader.
        if (slot !== "material" && most < 0.012) still.push(`${id} ${most.toFixed(4)}`);
        for (const object of act.objects) disposeObject(object);
      } catch (error) {
        broken.push(`${id}: ${(error as Error).message}`);
      }
    }
    expect(broken).toEqual([]);
    expect(still).toEqual([]);
  }, 240_000);
});
