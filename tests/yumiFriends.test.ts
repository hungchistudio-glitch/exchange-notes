import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { shopItem } from "@/lib/shop/catalog";
import { FRIENDSHIPS_IN_ALL } from "@/lib/shop/family";
import { createOutfitRig } from "@/lib/yumi3d/outfit";
import { FRIENDSHIPS, friendsAmong } from "@/lib/yumi3d/souls/friends";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";
import * as together from "@/lib/yumi3d/souls/together";

describe("專屬友誼: sixty-three pairs", () => {
  it("are sixty-three, each once, between pieces that can be worn together", () => {
    expect(FRIENDSHIPS).toHaveLength(63);
    expect(FRIENDSHIPS_IN_ALL).toBe(FRIENDSHIPS.length);
    expect(new Set(FRIENDSHIPS.map(({ id }) => id)).size).toBe(63);
    const wrong = FRIENDSHIPS.filter(({ a, b }) => {
      const from = shopItem(a), to = shopItem(b);
      return !from || !to || from.slot === to.slot;
    }).map(({ a, b }) => `${a} (${shopItem(a)?.slot}) + ${b} (${shopItem(b)?.slot})`);
    expect(wrong).toEqual([]);
  });

  it("are found among what she has on, and only there", () => {
    expect(friendsAmong(["beret", "moka-charm"])).toEqual([]);
    expect(friendsAmong(["beret", "croissant", "moka-charm"]).map(({ id }) => id)).toEqual(["beret+croissant"]);
  });
});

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

describe("專屬友誼: what they do together", () => {
  beforeAll(() => loadAllSouls());
  afterEach(() => { vi.restoreAllMocks(); });

  it("each happens in front of the reader, says so once, and leaves nothing behind", () => {
    canvas();
    const quiet: string[] = [], lost: string[] = [], left: string[] = [];
    for (const { id, a, b } of FRIENDSHIPS) {
      const parts = {
        model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
        pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
      };
      const her = new THREE.Group();
      parts.eyeGroup.add(parts.lookGroup);
      her.add(parts.model, parts.eyeGroup);
      const met: string[] = [];
      const rig = createOutfitRig({ ...parts, onFriends: pair => { met.push(pair); } });
      rig.apply({ [shopItem(a)!.slot]: a, [shopItem(b)!.slot]: b });
      const bonds = rig.takeFriends(together);
      const brought = bonds.flatMap(bond => [...bond.brought]);
      for (const bond of bonds) bond.begin();
      let seen = false;
      for (let t = 0; t < 34; t += 1 / 20) {
        her.updateMatrixWorld(true);
        rig.sync(1 / 20, false);
        if (met.length && brought.some(object => object.visible)) {
          seen = true;
          for (const object of brought) object.traverse(child => {
            if (!child.matrixWorld.elements.every(Number.isFinite)) lost.push(id);
          });
        }
      }
      if (!met.includes(id) || !seen) quiet.push(id);
      // Nobody is asked to watch twice, and still for a reader who asks for less motion.
      rig.sync(1 / 60, true);
      if (brought.some(object => object.visible)) left.push(`${id} (still)`);
      rig.dispose();
      if (parts.model.children.length) left.push(`${id} (${parts.model.children.length})`);
    }
    expect(quiet, "never seen").toEqual([]);
    expect([...new Set(lost)], "nowhere").toEqual([]);
    expect(left, "left behind").toEqual([]);
  }, 240_000);
});
