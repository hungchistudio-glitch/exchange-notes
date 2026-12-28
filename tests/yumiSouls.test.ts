import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { shopItem, onSale, type ShopSlot } from "@/lib/shop/catalog";
import { COMPANION_ITEMS, HATCHLING_ITEMS, isLittleOne } from "@/lib/shop/companionCollection";
import { hasForm } from "@/lib/yumi3d/forms";
import { createOutfitRig } from "@/lib/yumi3d/outfit";
import { bringPieceToLife } from "@/lib/yumi3d/livingPieces";
import { HAIRS } from "@/lib/yumi3d/realism/light";
import { hasSoul, loadAllSouls, SOUL_GROUPS, soulFor, type SoulGroup } from "@/lib/yumi3d/souls/registry";
import { moonLit, moonPhase, pretendSkies, tellSouls } from "@/lib/yumi3d/souls/world";

/* =========================================================
   Souls (Chi, 2026-12-10: 將更多不會動沒有生命的飾品改成有靈魂有生命的飾品)

   Every piece in SOUL_GROUPS has a character of its own. Held here, for
   each: it is on sale and its soul is written; it runs through a day of
   rain, snow, every moon, naps and touches without a NaN; it stays well
   under the triangles a phone can carry, what it brought included; and
   under reduced motion it is exactly the piece the shop's picture shows.
   ========================================================= */

afterEach(() => { vi.restoreAllMocks(); pretendSkies(null); tellSouls({ rain: 0, snow: 0, wordsToday: 0, word: null, egg: 0, grown: {} }); });
beforeAll(() => loadAllSouls());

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

function stand() {
  const parts = {
    model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
    pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
  };
  const her = new THREE.Group();
  parts.eyeGroup.add(parts.lookGroup);
  her.add(parts.model, parts.eyeGroup);
  return { parts, her, rig: createOutfitRig(parts) };
}

/** Every part, without what a soul or the engine brought. */
function built(object: THREE.Object3D, visit: (child: THREE.Object3D) => void) {
  if (object instanceof THREE.Sprite || object.name.startsWith("life-")) return;
  visit(object);
  for (const child of object.children) built(child, visit);
}

/** Where each part is in the world, and every vertex: what a picture of it would show. */
function picture(her: THREE.Object3D) {
  her.updateMatrixWorld(true);
  const values: number[] = [];
  built(her, child => {
    if (!(child instanceof THREE.Mesh)) return;
    values.push(...child.matrixWorld.elements.map(v => Math.round(v * 1e4)), child.visible ? 1 : 0);
    const { position, uv } = child.geometry.attributes;
    for (const attribute of [position, uv]) if (attribute) values.push(...Array.from(attribute.array as Float32Array, v => Math.round(v * 1e4)));
  });
  return values;
}

function finite(her: THREE.Object3D, id: string) {
  her.updateMatrixWorld(true);
  her.traverse(child => {
    let on: THREE.Object3D | null = child;
    while (on) { if (!on.visible) return; on = on.parent; }
    if (!child.matrixWorld.elements.every(Number.isFinite)) throw new Error(`${id}: ${child.name || child.type} is nowhere`);
    if (child instanceof THREE.InstancedMesh && !(child.instanceMatrix.array as Float32Array).every(Number.isFinite)) throw new Error(`${id}: a mote is nowhere`);
    if (child instanceof THREE.Mesh && child.geometry.attributes.position.usage === THREE.DynamicDrawUsage
      && !(child.geometry.attributes.position.array as Float32Array).every(Number.isFinite)) throw new Error(`${id}: ${child.name || "a mesh"} has come apart`);
  });
}

/** What a soul or the engine brought that can be seen. */
function brought(object: THREE.Object3D): string[] {
  if (!object.visible) return [];
  if (object.name.startsWith("life-")) return [object.name];
  return object.children.flatMap(brought);
}

function triangles(her: THREE.Object3D) {
  let count = 0;
  her.traverse(child => {
    // A part taken into a pet's one skin is its bone now, drawn by no camera (skin/).
    if (!(child instanceof THREE.Mesh) || child.layers.mask === 0) return;
    // Nor its shade on her floor: one patch, by day, drawn once and never in the mirror (realism/floorShade.ts; its own size is held in petLight.test.ts).
    if (child.name === "life-floor-shade") return;
    // Nor its coat, fewer cards the further off and none in the mirror (its own size is held in petCoats.test.ts and smallCoats.test.ts).
    if (child.name === HAIRS) return;
    const { index, attributes } = child.geometry;
    count += ((index ? index.count : attributes.position.count) / 3) * (child instanceof THREE.InstancedMesh ? child.count : 1);
  });
  return count;
}

const GROUPS = Object.entries(SOUL_GROUPS) as Array<[SoulGroup, readonly string[]]>;

describe("Souls: who has one", () => {
  it("is every piece in the table, once, each on sale and written", () => {
    const ids = GROUPS.flatMap(([, list]) => [...list]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(hasSoul(id), id).toBe(true);
      expect(soulFor(id), id).toBeTypeOf("function");
      expect(shopItem(id), id).toBeTruthy();
      expect(onSale(id), id).toBe(true);
    }
  });
});

/** The companions, the egg, what hatches from it and the locket: alive as they are built (companions.ts). */
const LITTLE = [["companions", COMPANION_ITEMS.map(item => item.id)], ["hatchlings", HATCHLING_ITEMS.map(item => item.id)]] as const;
const DAYS: Array<readonly [string, readonly string[], number]> = [
  ...GROUPS.map(([group, ids]) => [group, ids, 0] as const),
  ...LITTLE.map(([group, ids]) => [group, ids, 0] as const),
  // And as they are once they have grown up (keepsakes.ts; Chi, 2026-12-10: 會長大).
  ...LITTLE.map(([group, ids]) => [`${group}, grown up`, ids, 3] as const),
  // Each form of its own (forms/; Chi, 2026-12-12: 像數碼寶貝一樣大變身).
  ...([1, 2, 3, 4] as const).map(stage => [`forms at stage ${stage}`, LITTLE.flatMap(([, ids]) => ids.filter(id => hasForm(id, stage))), stage] as const),
];

describe("Souls: a day of each", () => {
  for (const [group, ids, grown] of DAYS) {
    it(`${group}: lives through every weather and rests as built`, () => {
      canvas();
      for (const id of ids) {
        const slot = shopItem(id)!.slot as ShopSlot;
        const { parts, her, rig } = stand();
        tellSouls({ grown: { [id]: grown } });
        rig.apply({ [slot]: id });
        rig.sync(1 / 60, true);
        const before = picture(her);
        // A companion's own pupils carry the engine's name; they were there from the start.
        const born = brought(her);

        let moved = false;
        let t = 0;
        const run = (seconds: number, step = 1 / 30) => {
          for (let n = 0; n < seconds / step; n += 1) {
            t += step;
            her.position.y = Math.sin(t * 2) * 0.05;
            her.rotation.y = Math.sin(t * 1.3) * 0.4;
            her.updateMatrixWorld(true);
            rig.sync(step, false);
          }
          finite(her, id);
        };
        run(6);
        pretendSkies({ hour: 21, moon: 0.5 });
        tellSouls({ rain: 1, wordsToday: 12, word: "dolphin", egg: 0.5 });
        rig.setNight(1);
        run(5);
        pretendSkies({ hour: 3.2, moon: 0.97 });
        tellSouls({ rain: 0, snow: 1, egg: 1, word: "a word longer than its tray" });
        rig.setLook(new THREE.Vector3(0.6, 0.4, 3));
        run(5);
        // A finger on it, and what it does about that.
        her.updateMatrixWorld(true);
        const middle = new THREE.Box3().setFromObject(slot === "pupil" || slot === "iris" ? parts.eyeGroup : parts.model).getCenter(new THREE.Vector3());
        rig.touch(new THREE.Ray(middle.clone().setZ(10), new THREE.Vector3(0, 0, -1)));
        run(4);
        // It greets the reader (Chi, 2026-12-13: 說話前先做動作), and is as it was after.
        rig.greet(id);
        run(2);
        // Where its words come from, for the bubble from its mouth (PetBubble.tsx).
        if (isLittleOne(id)) {
          const mouth = new THREE.Vector3(), head = new THREE.Vector3();
          expect(rig.mouthOf(id, mouth, head), `${id}'s head`).toBeGreaterThan(0);
          expect([...mouth.toArray(), ...head.toArray()].every(Number.isFinite), `${id}'s mouth`).toBe(true);
        }
        rig.setLook(null);
        pretendSkies({ hour: 12, moon: 0 });
        tellSouls({ snow: 0, wordsToday: 0, word: null, egg: 0 });
        rig.setNight(0);
        // Long enough for a nap.
        run(24, 1 / 15);
        moved = picture(her).some((v, i) => v !== before[i]);
        expect(moved, `${id} never moved`).toBe(true);
        expect(triangles(her), `${id}'s triangles`).toBeLessThan(20_000);

        her.position.set(0, 0, 0);
        her.rotation.set(0, 0, 0);
        her.updateMatrixWorld(true);
        rig.sync(1 / 60, true);
        const after = picture(her);
        expect(after.length, id).toBe(before.length);
        expect(after.findIndex((v, i) => Math.abs(v - before[i]) > 1), `${id} did not go back as built`).toBe(-1);
        expect(brought(her), `${id} still shows`).toEqual(born);
        rig.dispose();
        parts.shellMaterial.dispose();
      }
    }, 240_000);
  }
});

describe("Souls: growing up (Chi, 2026-12-10: 會長大)", () => {
  const size = (her: THREE.Object3D) => {
    her.updateMatrixWorld(true);
    const box = new THREE.Box3();
    built(her, child => { if (child instanceof THREE.Mesh) box.expandByObject(child); });
    return box.getSize(new THREE.Vector3()).length();
  };
  /* Five forms (Chi, 2026-12-12): a form of its own where one is made
     (forms/), else its first, grown at 33 and 99 words as before. */
  it("each little one is a new form at 9, 33, 99 and 333 words, or grows as before until its forms are made; never smaller, never too heavy", () => {
    canvas();
    const legacy = (stage: number) => (stage >= 3 ? 2 : stage === 2 ? 1 : 0);
    const look = (id: string, stage: number) => (hasForm(id, stage) ? `form ${stage}` : `as it came, grown ${legacy(stage)}`);
    for (const { id, slot } of [...COMPANION_ITEMS, ...HATCHLING_ITEMS].filter(item => item.id.startsWith("pal-") || item.id.startsWith("hatch-"))) {
      const was = { size: 0, parts: 0, look: "" };
      for (const stage of [0, 1, 2, 3, 4] as const) {
        const { her, rig } = stand();
        tellSouls({ grown: { [id]: stage } });
        rig.apply({ [slot]: id });
        rig.sync(1 / 60, true);
        let count = 0, triangles = 0;
        built(her, child => {
          if (!(child instanceof THREE.Mesh)) return;
          // Fur is a coat over a part (realism/), not a part: a grown piece may wear less of it to stay light.
          if (child.name !== "fur") count += 1;
          if (child.layers.mask === 0) return;
          const g = child.geometry as THREE.BufferGeometry;
          triangles += (g.index ? g.index.count : g.getAttribute("position").count) / 3 * (child instanceof THREE.InstancedMesh ? child.count : 1);
        });
        const now = size(her), seen = look(id, stage);
        expect(triangles, `${id} at ${stage}`).toBeLessThan(20_000);
        if (stage > 0 && seen === was.look) expect(now, `${id} at ${stage}`).toBeCloseTo(was.size, 6);
        else {
          expect(now, `${id} at ${stage}`).toBeGreaterThan(was.size);
          if (!hasForm(id, stage)) expect(count, `${id} at ${stage}`).toBeGreaterThan(was.parts);
        }
        was.size = now; was.parts = count; was.look = seen;
        rig.dispose();
      }
    }
  }, 180_000);

  it("is put on again at its new size the moment it grows, and nobody else is", () => {
    canvas();
    const { rig } = stand();
    const outfit = { neck: "pal-fox", head: "beret" };
    expect(rig.apply(outfit).map(object => object.userData.shopSlot).sort()).toEqual(["head", "neck"]);
    expect(rig.outgrown()).toBe(false);
    tellSouls({ grown: { "pal-fox": 1 } });
    expect(rig.outgrown()).toBe(true);
    expect(rig.apply(outfit).map(object => object.userData.shopSlot)).toEqual(["neck"]);
    expect(rig.outgrown()).toBe(false);
    rig.dispose();
  });

  /* Chi, 2026-12-12 and 13: 點到寵物時應該要 zoom in; 鏡頭越過 Yumi 的肩膀.
     A form is come up to by its face and chest, measured from its head
     alone (souls/ends.ts, portrait), so the camera always comes nearer
     than to all of her, and a guardian is told from a knight by being
     behind her (scene.ts turns her aside for it). */
  it("frames each form by its face and chest, nearer than all of her, a guardian behind her and nothing else", () => {
    canvas();
    const SHELL_OUTER = 2;
    for (const { id, slot } of [...COMPANION_ITEMS, ...HATCHLING_ITEMS].filter(item => item.id.startsWith("pal-") || item.id.startsWith("hatch-"))) {
      for (const stage of [2, 3, 4] as const) {
        if (!hasForm(id, stage)) continue;
        const { her, rig } = stand();
        tellSouls({ grown: { [id]: stage } });
        rig.apply({ [slot]: id });
        rig.sync(1 / 60, true);
        her.updateMatrixWorld(true);
        let face: THREE.Object3D | null = null;
        her.traverse(child => { if (typeof child.userData.closeLook === "number") face ??= child; });
        expect(face, `${id} at ${stage}: its head is marked`).not.toBeNull();
        const close = rig.closeOn(id)!, middle = new THREE.Vector3();
        close.read(middle);
        expect(close.half, `${id} at ${stage}`).toBeLessThan(SHELL_OUTER * 0.8);
        // Its face and the chest under it: the middle is just below its head.
        const head = (face as unknown as THREE.Object3D).getWorldPosition(new THREE.Vector3());
        expect(middle.distanceTo(head), `${id} at ${stage}`).toBeLessThan(close.half * 0.5);
        expect(middle.y, `${id} at ${stage}`).toBeLessThan(head.y);
        if (stage === 4) expect(middle.z, `${id} at ${stage}`).toBeLessThan(-0.25);
        else expect(middle.z, `${id} at ${stage}`).toBeGreaterThan(-0.25);
        // What its head wears is not its head: a crown as big as she is changes nothing.
        (face as unknown as THREE.Object3D).add(new THREE.Mesh(new THREE.BoxGeometry(4, 4, 1)));
        expect(rig.closeOn(id)!.half, `${id} at ${stage}`).toBeCloseTo(close.half, 6);
        rig.dispose();
      }
    }
  }, 120_000);
});

describe("Souls: what they know", () => {
  it("know the moon", () => {
    // Full on 2026-11-24, new on 2026-12-09 (UTC).
    expect(moonLit(moonPhase(Date.UTC(2026, 10, 24, 15)))).toBeGreaterThan(0.97);
    expect(moonLit(moonPhase(Date.UTC(2026, 11, 9, 1)))).toBeLessThan(0.03);
  });

  it("leave a piece without one as it was", () => {
    expect(soulFor("bubble-tea")).toBeNull();
    expect(bringPieceToLife("round-glasses", [])).toBeNull();
  });
});
