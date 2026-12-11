import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RELEASED_ITEMS, SHOP_ITEMS, onSale, shopItem, type ShopItem, type ShopSlot } from "@/lib/shop/catalog";
import { HATCHLING_ITEMS, isCompanion } from "@/lib/shop/companionCollection";
import { MYTHIC_ITEMS } from "@/lib/shop/mythicCollection";
import { NIGHTSCALE_ITEMS } from "@/lib/shop/nightscaleCollection";
import { STARWEAVER_ITEMS } from "@/lib/shop/starweaverCollection";
import { SOUL_PIECE_PRICES, hasSoul } from "@/lib/shop/soulPieces";
import {
  bringPieceToLife, life, movesPlainly, LIVING_PIECE_IDS, LIVING_PIECE_PRICES, type LifeMark, type PieceSound,
} from "@/lib/yumi3d/livingPieces";
import { buildThumbnailObject, createOutfitRig, disposeObject } from "@/lib/yumi3d/outfit";

/* =========================================================
   Living pieces
   - 2026-12-08 (Chi: 至少 29 樣有生命感的飾品): thirty-nine move, priced
     half as much again.
   - 2026-12-10 (Chi: 有靈魂有生命的飾品): every piece left got a soul
     (lib/yumi3d/souls; tests/yumiSouls.test.ts), and the companions came
     with theirs.
   - 2026-12-09 (Chi: 把商店裡更多商品改成有生命的; every group, the game
     rewards too; 跟著 Yumi 的動作, 眼睛跟著你看, 碰到會有聲音, 夜間模式會發光;
     只漲動得明顯的): every piece has life on her, fifty-five more move
     plainly and were priced for it, and the rest kept their price.

   Held here: the priced pieces are exactly the ones with motion of their
   own; every piece she can wear moves on her without NaN and holds still
   under reduced motion; lights glow only at night; a finger on a piece
   sounds it; her gaze may follow the pointer only with an eye piece on.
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

const MOVES = (mark: LifeMark) => mark.kind !== "voice" && mark.kind !== "glow";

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

/** Where each part rests: positions, scales and moved vertices (the engine's own sprites left out). */
function rest(object: THREE.Object3D) {
  const values: number[] = [];
  const walk = (child: THREE.Object3D) => {
    // What the engine or a soul brought with it is left out whole.
    if (child instanceof THREE.Sprite || child.name.startsWith("life-")) return;
    values.push(...child.position.toArray().map(v => Math.round(v * 1e5) + 0), ...child.scale.toArray().map(v => Math.round(v * 1e5) + 0));
    if (child instanceof THREE.Mesh) values.push(...Array.from(child.geometry.attributes.position.array as Float32Array, v => Math.round(v * 1e5) + 0));
    child.children.forEach(walk);
  };
  walk(object);
  return values;
}

function visibleSprites(object: THREE.Object3D) {
  let count = 0;
  object.traverse(child => { if (child instanceof THREE.Sprite && child.visible) count += 1; });
  return count;
}

function stand() {
  const parts = {
    model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
    pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
    onPieceTouch: vi.fn<(sound: PieceSound) => void>(),
  };
  const her = new THREE.Group();
  parts.eyeGroup.add(parts.lookGroup);
  her.add(parts.model, parts.eyeGroup);
  return { parts, her, rig: createOutfitRig(parts) };
}

/** Everything she can wear but a skin: the shelves' pieces and the games' rewards. */
const WEARABLE: readonly ShopItem[] = [
  ...SHOP_ITEMS, ...(MYTHIC_ITEMS as readonly ShopItem[]), ...(STARWEAVER_ITEMS as readonly ShopItem[]),
  ...(NIGHTSCALE_ITEMS as readonly ShopItem[]), ...HATCHLING_ITEMS,
].filter(item => item.slot !== "material");

const SLOTS = [...new Set(WEARABLE.map(item => item.slot))] as ShopSlot[];

describe("Living pieces: what costs more", () => {
  it("are ninety-four pieces on sale, each with motion of its own, priced in threes", () => {
    canvas();
    expect(new Set(LIVING_PIECE_IDS).size).toBe(94);
    const released = new Set(RELEASED_ITEMS.map(item => item.id));
    for (const id of LIVING_PIECE_IDS) {
      expect(released.has(id) && onSale(id), id).toBe(true);
      expect(movesPlainly(id), id).toBe(true);
      expect(LIVING_PIECE_PRICES[id] % 3, id).toBe(0);
      const object = buildThumbnailObject(id);
      expect(object, id).not.toBeNull();
      expect(marksOf(object!).some(MOVES), id).toBe(true);
      disposeObject(object!);
    }
  }, 60_000);

  it("and every other piece has a soul instead: its own hours, not a mark", () => {
    canvas();
    for (const id of Object.keys(SOUL_PIECE_PRICES)) {
      expect(movesPlainly(id), id).toBe(false);
      expect(onSale(id) && shopItem(id)!.price === SOUL_PIECE_PRICES[id], id).toBe(true);
    }
    for (const item of SHOP_ITEMS) {
      if (item.slot === "material" || movesPlainly(item.id)) continue;
      expect(hasSoul(item.id), item.id).toBe(true);
      if (isCompanion(item.id)) continue;
      const object = buildThumbnailObject(item.id);
      if (!object) continue;
      expect(marksOf(object).filter(MOVES), item.id).toEqual([]);
      disposeObject(object);
    }
  }, 60_000);
});

describe("Living pieces: every piece on her", () => {
  for (const slot of SLOTS) {
    it(`${slot}: moves with her, never into NaN, and rests as built under reduced motion`, () => {
      canvas();
      for (const item of WEARABLE.filter(piece => piece.slot === slot)) {
        const { parts, her, rig } = stand();
        rig.apply({ [slot]: item.id });
        her.updateMatrixWorld(true);
        const built = rest(her);
        const still = pose(her);

        // Four seconds of her floating and turning; something must change on the way.
        let changed = false;
        for (let frame = 1; frame <= 240; frame += 1) {
          const t = frame / 60;
          her.position.y = Math.sin(t * 2) * 0.05;
          her.rotation.y = Math.sin(t * 1.3) * 0.4;
          her.updateMatrixWorld(true);
          rig.sync(1 / 60, false);
          if (!changed && frame % 10 === 0) {
            const now = pose(her);
            changed = now.length !== still.length || now.some((v, i) => Math.abs(v - still[i]) > 1e-6);
          }
        }
        expect(pose(her).every(Number.isFinite), item.id).toBe(true);
        expect(changed, item.id).toBe(true);

        // Reduced motion: every part back where the builder put it, no sprite shown.
        her.position.set(0, 0, 0);
        her.rotation.set(0, 0, 0);
        her.updateMatrixWorld(true);
        rig.sync(1 / 60, true);
        expect(rest(her), item.id).toEqual(built);
        expect(visibleSprites(her), item.id).toBe(0);
        rig.dispose();
        parts.shellMaterial.dispose();
      }
    }, 120_000);
  }
});

describe("Living pieces: the new kinds of life", () => {
  it("light their lamps only at night (Yumi Cosmic)", () => {
    canvas();
    for (const [slot, id] of [["earrings", "s33v4-space-io"], ["mouth", "s33v4-space-luma-nectar"], ["charm", "s33-shuttle-pod"]] as const) {
      const { parts, her, rig } = stand();
      rig.apply({ [slot]: id });
      const glows = () => {
        let lit = 0;
        her.traverse(child => { if (child instanceof THREE.Sprite && child.name === "life-glow" && child.visible) lit += 1; });
        return lit;
      };
      rig.setNight(0);
      for (let frame = 0; frame < 30; frame += 1) rig.sync(1 / 60, false);
      expect(glows(), id).toBe(0);
      rig.setNight(1);
      for (let frame = 0; frame < 30; frame += 1) rig.sync(1 / 60, false);
      expect(glows(), id).toBeGreaterThan(0);
      rig.dispose();
      parts.shellMaterial.dispose();
    }
  });

  it("sounds a piece once as a finger comes onto it", () => {
    canvas();
    const { parts, her, rig } = stand();
    rig.apply({ charm: "skateboard" });
    her.updateMatrixWorld(true);
    rig.sync(1 / 60, false);
    const middle = new THREE.Box3().setFromObject(parts.model).getCenter(new THREE.Vector3());
    rig.touch(new THREE.Ray(middle.clone().setZ(10), new THREE.Vector3(0, 0, -1)));
    for (let frame = 0; frame < 10; frame += 1) rig.sync(1 / 60, false);
    expect(parts.onPieceTouch).toHaveBeenCalledTimes(1);
    expect(parts.onPieceTouch).toHaveBeenCalledWith("wood");
    rig.dispose();
    parts.shellMaterial.dispose();
  });

  it("lets her gaze follow the pointer only with a pupil or an iris on", () => {
    canvas();
    const { parts, rig } = stand();
    rig.apply({ head: "beret" });
    expect(rig.wantsLook()).toBe(false);
    rig.apply({ head: "beret", pupil: "star-pupil" });
    expect(rig.wantsLook()).toBe(true);
    rig.apply({ iris: "lake-iris" });
    expect(rig.wantsLook()).toBe(true);
    rig.dispose();
    parts.shellMaterial.dispose();
  });

  it("swings a necklace out from her, never into her", () => {
    canvas();
    const { parts, her, rig } = stand();
    rig.apply({ necklace: "s33v4-space-jupiter" });
    let pivot: THREE.Object3D | null = null;
    parts.model.traverse(child => { if (child.userData.lifeHang) pivot = child; });
    expect(pivot).not.toBeNull();
    let lowest = 0;
    let highest = 0;
    for (let frame = 1; frame <= 600; frame += 1) {
      const t = frame / 60;
      her.rotation.y = Math.sin(t * 3) * 0.8;
      her.position.z = Math.sin(t * 2.2) * 0.2;
      her.updateMatrixWorld(true);
      rig.sync(1 / 60, false);
      lowest = Math.min(lowest, pivot!.rotation.x);
      highest = Math.max(highest, pivot!.rotation.x);
    }
    expect(lowest).toBeLessThan(-0.01);
    expect(highest).toBeLessThanOrEqual(0.0151);
    rig.dispose();
    parts.shellMaterial.dispose();
  });

  it("steps a dial without a jump when its step does not divide a turn", () => {
    const dial = life(new THREE.Group(), { kind: "tick", axis: "z", step: -Math.PI / 6, every: 0.5 });
    const alive = bringPieceToLife("dial", [dial])!;
    let previous = 0;
    let worst = 0;
    for (let frame = 0; frame < 60 * 60; frame += 1) {
      alive.update(frame / 60, 1 / 60, false);
      const turn = Math.atan2(Math.sin(dial.rotation.z - previous), Math.cos(dial.rotation.z - previous));
      if (frame > 0) worst = Math.max(worst, Math.abs(turn));
      previous = dial.rotation.z;
    }
    expect(worst).toBeLessThan((Math.PI / 6) * 0.5);
  });

  it("is nothing when there is nothing to bring to life", () => {
    expect(bringPieceToLife("round-glasses", [])).toBeNull();
  });
});
