import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { shopItem, type ShopSlot } from "@/lib/shop/catalog";
import { COMPANION_ITEMS, HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import { MOVES } from "@/lib/shop/petCare";
import { createOutfitRig } from "@/lib/yumi3d/outfit";
import { MOOD_ACT, MOVE_SECONDS, moodAt, moveAt, rest, type Mood, type PetMove, type Pose } from "@/lib/yumi3d/souls/moves";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";
import { tellSouls } from "@/lib/yumi3d/souls/world";

/* What they do when they are looked after (Chi, 2026-12-31): every move and
   mood ends where it began, in every pet and form, and leaves nothing. */

afterEach(() => { vi.restoreAllMocks(); tellSouls({ grown: {} }); });
beforeAll(() => loadAllSouls());

const ALL = Object.keys(MOVE_SECONDS) as PetMove[];
const MOODS: Mood[] = ["shiver", "sneezy", "hiccups", "pant", "droop", "fidget"];
const PETS = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].map(item => item.id);

function canvas() {
  const gradient = { addColorStop() {} };
  const context: Record<string | symbol, unknown> = new Proxy({}, {
    get: (_target, name) => name === "createRadialGradient" || name === "createLinearGradient" ? () => gradient
      : name === "getImageData" || name === "createImageData" ? () => ({ data: new Uint8ClampedArray(4) })
        : name === "measureText" ? () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) : () => {},
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
}
function stand(id: string) {
  const parts = { model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(), pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial() };
  const her = new THREE.Group();
  parts.eyeGroup.add(parts.lookGroup);
  her.add(parts.model, parts.eyeGroup);
  const rig = createOutfitRig(parts);
  rig.apply({ [shopItem(id)!.slot as ShopSlot]: id });
  return { parts, her, rig };
}
/** Every part as built, in the world: not what its life brought (smoke, sparks), which is hidden when it rests. */
function built(her: THREE.Object3D) {
  her.updateMatrixWorld(true);
  const places: number[] = [];
  const visit = (child: THREE.Object3D) => {
    if (child instanceof THREE.Sprite || child.name.startsWith("life-")) return;
    if (child instanceof THREE.Mesh) places.push(...child.matrixWorld.elements);
    child.children.forEach(visit);
  };
  visit(her);
  return places;
}
const apart = (a: number[], b: number[]) => a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i])), a.length === b.length ? 0 : Infinity);

describe("Moves", () => {
  it("each begins and ends where it stands, and never throws a pet off the screen", () => {
    const pose = {} as Pose;
    for (const hung of [false, true]) for (const move of ALL) {
      for (const k of [0, 1]) {
        moveAt(move, k, 3.3, pose, hung);
        // Twice round is round; what is left of a landing is under a fiftieth.
        for (const turned of [pose.rx, pose.ry, pose.rz]) expect(Math.abs(Math.sin(turned / 2)), `${move} at ${k}`).toBeLessThan(0.03);
        expect(Math.hypot(pose.x, pose.y, pose.z), `${move} at ${k}`).toBeLessThan(0.03);
        expect(Math.abs(pose.tall - 1), `${move} at ${k}`).toBeLessThan(0.03);
        expect(pose.big, `${move} at ${k}`).toBeCloseTo(1, 2);
      }
      for (let k = 0; k <= 1; k += 0.01) {
        moveAt(move, k, k * 4, pose, hung);
        expect(Object.values(pose).every(Number.isFinite), move).toBe(true);
        expect(Math.abs(pose.y), move).toBeLessThan(1.3);
        expect(pose.tall, move).toBeGreaterThan(0.6);
        expect(pose.big, move).toBeLessThan(1.6);
      }
    }
  });
  it("one on her ring dozes where it lies, and does not fall over on a floor it has not got", () => {
    const pose = {} as Pose;
    let asleep = 1;
    for (let k = 0; k <= 1; k += 0.01) {
      moveAt("doze", k, k * 4, pose, false, true);
      expect(Math.abs(pose.rz)).toBeLessThan(0.2);
      expect(Math.abs(pose.y)).toBeLessThan(0.25);
      expect(pose.tall).toBeGreaterThan(0.8);
      asleep = Math.min(asleep, pose.awake);
    }
    expect(asleep).toBeLessThan(0.05);
    moveAt("doze", 1, 4, pose, false, true);
    expect(Math.abs(pose.rx) + Math.abs(pose.rz) + Math.abs(pose.y) + Math.abs(pose.tall - 1)).toBeLessThan(0.03);
  });
  it("the seven the bond teaches are all there, and a mood is small and awake", () => {
    for (const move of MOVES) expect(ALL).toContain(move);
    const pose = rest({} as Pose);
    for (const mood of MOODS) for (let t = 0; t < 12; t += 0.1) {
      moodAt(mood, t, pose);
      expect(Math.hypot(pose.x, pose.y) + Math.abs(pose.rx) + Math.abs(pose.rz), mood).toBeLessThan(0.3);
      expect(pose.awake, mood).toBeGreaterThan(0.25);
    }
    expect(MOOD_ACT.sneezy?.move).toBe("sneeze");
  });
});

describe("Moves on each pet", () => {
  for (const stage of [0, 1, 2, 3, 4]) it(`form ${stage}: does them, and is as it was`, () => {
    canvas();
    tellSouls({ grown: Object.fromEntries(PETS.map(id => [id, stage])) });
    for (const id of PETS) {
      const { rig, her, parts } = stand(id);
      const run = (seconds: number) => { for (let n = 0; n < seconds * 30; n += 1) rig.sync(1 / 30, false); };
      rig.sync(1 / 60, true);
      const before = built(her);
      run(0.5);
      for (const move of ["flip", "leap", "doze"] as const) {
        expect(rig.perform(id, move)).toBe(true);
        run(0.1);
        const from = built(her);
        expect(rig.moving(id), `${id}: ${move}`).toBe(true);
        run(MOVE_SECONDS[move] / 2);
        expect(apart(built(her), from), `${id} did nothing for ${move}`).toBeGreaterThan(0.02);
        run(MOVE_SECONDS[move] / 2 + 0.1);
        expect(rig.moving(id), `${id} is still at ${move}`).toBe(false);
      }
      rig.stroke(id, 1, 0.6, -0.4);
      rig.setMoods({ [id]: "shiver" });
      run(1);
      expect(built(her).every(Number.isFinite), id).toBe(true);
      rig.stroke(id, 0);
      rig.setMoods({});
      // Asked to keep still in the middle of it: exactly the piece the shop's picture shows.
      rig.perform(id, "spin");
      run(0.6);
      rig.sync(1 / 60, true);
      expect(apart(built(her), before), `${id} did not go back`).toBeLessThan(1e-3);
      rig.dispose();
      parts.shellMaterial.dispose();
    }
  }, 120_000);
});
