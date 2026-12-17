import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { createOutfitRig, LITTLE_ONES_NEXT } from "@/lib/yumi3d/outfit";

/* 打開 App 不再定格 (Chi, 2026-12-11): she is dressed a piece at a time, with
   the page's frames in between, so she can be told to wear something else
   half way. Whatever she is told last is what she ends up in. */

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
afterEach(() => vi.restoreAllMocks());

function yumi() {
  const parts = {
    model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
    pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
  };
  const her = new THREE.Group();
  parts.eyeGroup.add(parts.lookGroup);
  her.add(parts.model, parts.eyeGroup);
  const rig = createOutfitRig(parts);
  /** Which slots have anything on her. */
  const on = () => {
    const slots = new Set<string>();
    her.traverse(child => { if (typeof child.userData.shopSlot === "string") slots.add(child.userData.shopSlot); });
    return [...slots].sort();
  };
  return { rig, on, pupil: parts.pupil };
}

const outfit = (...ids: string[]) => Object.fromEntries(ids.map(id => [shopItem(id)!.slot, id])) as YumiOutfit;
const FIRST = outfit("beret", "hatch-parrot", "moka-charm", "croissant", "lunar-dogtag-necklace");
const SECOND = outfit("pal-red-panda", "star-pupil", "jazz-mic");

describe("dressed a piece at a time", () => {
  it("has a pause before each piece is made, two more while a little one is, and one step to each", () => {
    canvas();
    const { rig, on } = yumi();
    const steps = [...rig.dress(FIRST)];
    // The parrot is built, made real and brought to life in turns (2026-12-15), after a mark that her little ones come next (2026-12-17).
    expect(steps.filter(step => step.length === 0)).toHaveLength(Object.keys(FIRST).length + 3);
    expect(steps.filter(step => step.length > 0)).toHaveLength(Object.keys(FIRST).length);
    expect(on()).toEqual(Object.keys(FIRST).sort());
  });

  it("puts on her own pieces first and her little ones after, behind one mark (好一隻就先出現一隻)", () => {
    canvas();
    const { rig } = yumi();
    const steps = [...rig.dress(outfit("hatch-parrot", "beret", "pal-octopus", "croissant"))];
    const mark = steps.indexOf(LITTLE_ONES_NEXT);
    expect(steps.filter(step => step === LITTLE_ONES_NEXT)).toHaveLength(1);
    const slotsOf = (from: readonly (readonly THREE.Object3D[])[]) => from.flat().map(object => object.userData.shopSlot as string);
    expect(new Set(slotsOf(steps.slice(0, mark)))).toEqual(new Set(["head", "mouth"]));
    expect(new Set(slotsOf(steps.slice(mark)))).toEqual(new Set(["neck", "charm"]));
    // None at all: no mark.
    expect([...yumi().rig.dress(outfit("beret"))]).not.toContain(LITTLE_ONES_NEXT);
  });

  it("ends in what she was told last, wherever the first was left off", () => {
    canvas();
    const whole = [...yumi().rig.dress(FIRST)].length;
    for (let stop = 0; stop <= whole; stop += 1) {
      const { rig, on } = yumi();
      const steps = rig.dress(FIRST);
      for (let i = 0; i < stop; i += 1) steps.next();
      steps.return();
      rig.apply(SECOND);
      expect(on(), `left off after ${stop}`).toEqual(Object.keys(SECOND).sort());
      for (const id of Object.values(SECOND)) expect(rig.wears(id!)).toBe(true);
      for (const id of Object.values(FIRST)) expect(rig.wears(id!)).toBe(false);
      rig.apply({});
      expect(on()).toEqual([]);
    }
    // (A dozen dressings, a finer little one in each: four seconds alone, more beside the other tests.)
  }, 20_000);

  it("is never without a pupil: her own stands in until the new one can be drawn", () => {
    canvas();
    const { rig, pupil } = yumi();
    const added = rig.apply(outfit("star-pupil"));
    for (const object of added) object.visible = false;
    rig.lendPupil();
    expect(pupil.visible).toBe(true);
    for (const object of added) object.visible = true;
    rig.lendPupil();
    expect(pupil.visible).toBe(false);
    rig.apply({});
    rig.lendPupil();
    expect(pupil.visible).toBe(true);
  });
});
