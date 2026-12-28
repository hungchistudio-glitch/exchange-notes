import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { ALL_AT_ONCE, createOutfitRig, LITTLE_ONES_NEXT, type Step } from "@/lib/yumi3d/outfit";
import { coating } from "@/lib/yumi3d/realism";
import { runOut } from "@/lib/yumi3d/realism/making";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";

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

function yumi(soulsAfter = false) {
  const parts = {
    model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
    pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(), soulsAfter,
  };
  const her = new THREE.Group();
  parts.eyeGroup.add(parts.lookGroup);
  her.add(parts.model, parts.eyeGroup);
  const rig = createOutfitRig(parts);
  /** Every step of a dressing. None of these has to wait for anything: they are not driven by somebody who would (realism/making.ts). */
  const steps = (outfit: YumiOutfit, behind = false) => Array.from(rig.dress(outfit, behind), step => {
    expect(step).toBeInstanceOf(Array);
    return step as Exclude<Step, Promise<void>>;
  });
  /** Which slots have anything on her that is seen. */
  const seen = () => {
    const slots = new Set<string>();
    her.traverseVisible(child => { if (typeof child.userData.shopSlot === "string") slots.add(child.userData.shopSlot); });
    return [...slots].sort();
  };
  /** How many things there are on her. */
  const count = () => { let n = 0; her.traverse(() => { n += 1; }); return n; };
  /** Which slots have anything on her. */
  const on = () => {
    const slots = new Set<string>();
    her.traverse(child => { if (typeof child.userData.shopSlot === "string") slots.add(child.userData.shopSlot); });
    return [...slots].sort();
  };
  return { rig, on, seen, steps, count, pupil: parts.pupil };
}

const outfit = (...ids: string[]) => Object.fromEntries(ids.map(id => [shopItem(id)!.slot, id])) as YumiOutfit;
const FIRST = outfit("beret", "hatch-parrot", "moka-charm", "croissant", "lunar-dogtag-necklace");
const SECOND = outfit("pal-red-panda", "star-pupil", "jazz-mic");
/** Nothing of wool, and a little one that grows neither hairs nor feathers. */
const SMOOTH = outfit("hatch-dragon", "croissant", "lunar-dogtag-necklace");

describe("dressed a piece at a time", () => {
  it("has a pause before each piece is made, four more while a little one is, and one step to each", () => {
    canvas();
    const { on, steps: dress } = yumi();
    const steps = dress(SMOOTH);
    // The dragon is built, made real, given what its light is worked out from (two turns: 2026-12-28) and brought to life in turns (2026-12-15), after a mark that her little ones come next (2026-12-17).
    expect(steps.filter(step => step.length === 0)).toHaveLength(Object.keys(SMOOTH).length + 5);
    expect(steps.filter(step => step.length > 0)).toHaveLength(Object.keys(SMOOTH).length);
    expect(on()).toEqual(Object.keys(SMOOTH).sort());
  });

  it("has many more while felt is laid and a coat is grown, and still one step to each", () => {
    canvas();
    const { on, steps: dress } = yumi();
    // (A parrot's feathers and a beret's felt, a few milliseconds at a time: Chi, 2026-12-28.)
    const steps = dress(FIRST);
    expect(steps.filter(step => step.length === 0).length).toBeGreaterThan(Object.keys(FIRST).length + 8);
    expect(steps.filter(step => step.length > 0)).toHaveLength(Object.keys(FIRST).length);
    expect(on()).toEqual(Object.keys(FIRST).sort());
  });

  it("puts on her own pieces first and her little ones after, behind one mark (好一隻就先出現一隻)", () => {
    canvas();
    const steps = yumi().steps(outfit("hatch-parrot", "beret", "pal-octopus", "croissant"));
    const mark = steps.indexOf(LITTLE_ONES_NEXT);
    expect(steps.filter(step => step === LITTLE_ONES_NEXT)).toHaveLength(1);
    const slotsOf = (from: readonly (readonly THREE.Object3D[])[]) => from.flat().map(object => object.userData.shopSlot as string);
    expect(new Set(slotsOf(steps.slice(0, mark)))).toEqual(new Set(["head", "mouth"]));
    expect(new Set(slotsOf(steps.slice(mark)))).toEqual(new Set(["neck", "charm"]));
    // None at all: no mark.
    expect(yumi().steps(outfit("beret"))).not.toContain(LITTLE_ONES_NEXT);
  });

  it("behind what she has on: nothing of hers changes until all of it is made", () => {
    canvas();
    const { rig, on, seen, count } = yumi();
    rig.apply(SMOOTH);
    const before = Object.keys(SMOOTH).sort(), had = count(), dressing = rig.dress(SECOND, true);
    for (let step = dressing.next(); step.value !== ALL_AT_ONCE; step = dressing.next()) {
      expect(step.done).toBe(false);
      // Never is there anything to put before the reader yet, and what is new is out of sight.
      expect(step.value).toHaveLength(0);
      expect(seen()).toEqual(before);
      for (const id of Object.values(SMOOTH)) expect(rig.wears(id!)).toBe(true);
      for (const id of Object.values(SECOND)) expect(rig.wears(id!)).toBe(false);
    }
    expect(count()).toBeGreaterThan(had);
    // And then all of it, one step to each.
    const rest = [...dressing] as Exclude<Step, Promise<void>>[];
    expect(rest.filter(step => step.length > 0)).toHaveLength(Object.keys(SECOND).length);
    expect(on()).toEqual(Object.keys(SECOND).sort());
    expect(seen()).toEqual(Object.keys(SECOND).sort());
    for (const id of Object.values(SMOOTH)) expect(rig.wears(id!)).toBe(false);
  }, 20_000);

  it("behind, and left off before it is all made: she is as she was, and nothing of it is left", () => {
    canvas();
    const whole = yumi().steps(SECOND, true).indexOf(ALL_AT_ONCE);
    expect(whole).toBeGreaterThan(4);
    for (const stop of [1, 2, 4, Math.round(whole / 2), whole, whole + 1]) {
      const { rig, on, seen, count } = yumi();
      rig.apply(SMOOTH);
      const had = count(), dressing = rig.dress(SECOND, true);
      for (let i = 0; i < stop; i += 1) dressing.next();
      dressing.return();
      expect(count(), `left off after ${stop}`).toBe(had);
      expect(seen()).toEqual(Object.keys(SMOOTH).sort());
      for (const id of Object.values(SMOOTH)) expect(rig.wears(id!)).toBe(true);
      // And whatever she is told next, she ends up in.
      rig.apply(SECOND);
      expect(on()).toEqual(Object.keys(SECOND).sort());
    }
  }, 20_000);

  it("behind, changes only what changes, and takes off what is told to go", () => {
    canvas();
    const { rig, on } = yumi();
    const [croissant] = rig.apply(SMOOTH).filter(object => object.userData.shopSlot === "mouth");
    const added = ([...rig.dress({ mouth: "croissant", head: "beret" }, true)] as Exclude<Step, Promise<void>>[]).flat();
    expect(added.map(object => object.userData.shopSlot)).toEqual(["head"]);
    expect(on()).toEqual(["head", "mouth"]);
    expect(croissant.parent).not.toBeNull();
  }, 20_000);

  it("ends in what she was told last, wherever the first was left off", () => {
    canvas();
    const whole = yumi().steps(FIRST).length;
    // (Each of the first and the last, and every seventh in between: most of them are its coat being laid.)
    for (let stop = 0; stop <= whole; stop += stop < 12 || stop > whole - 8 ? 1 : 7) {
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

  /* (Last: from here on every soul is here.) The mouse in a beret, with its
     fur, took as long to make as the beret, and she had none of it on
     meanwhile (2026-12-28). */
  it("has a hat on before its small animal is made, where whoever has her gives the souls out after", async () => {
    canvas();
    await loadAllSouls();
    const clothes = outfit("beret", "hatch-dragon"), whole = yumi(), first = yumi(true);
    const together = whole.steps(clothes), sooner = first.steps(clothes);
    expect(whole.rig.soulless()).toEqual([]);
    // The beret's is owed; a little one is alive as it is built.
    expect(first.rig.soulless()).toEqual(["beret"]);
    expect(first.seen()).toEqual(["charm", "head"]);
    expect(sooner.length).toBeLessThan(together.length);
    expect(first.count()).toBeLessThan(whole.count());

    const given = first.rig.takeSouls();
    expect(given).toHaveLength(1);
    expect(first.rig.soulless()).toEqual([]);
    expect(first.rig.takeSouls()).toEqual([]);
    // Its mouse, then, out of sight and with nothing on yet: `coating` gives it its fur.
    const mouse = given[0].brought.filter(one => one.name.startsWith("life-"));
    expect(mouse.length).toBeGreaterThan(0);
    for (const one of mouse) expect(one.parent).not.toBeNull();
    for (const { brought, begin } of given) { runOut(coating(brought)); begin(); }
    expect(first.count()).toBe(whole.count());
  }, 30_000);
});
