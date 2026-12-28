// @vitest-environment jsdom
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { SHOP_ITEMS, type YumiOutfit } from "@/lib/shop/catalog";
import { buildYumiActor } from "@/lib/yumi3d/actor";
import { buildEarmuffsPiece, createOutfitRig } from "@/lib/yumi3d/outfit";
import { IN_MIRROR } from "@/lib/yumi3d/realism/layers";
import { HAIRS } from "@/lib/yumi3d/realism/light";
import { spinning, type YarnOptions } from "@/lib/yumi3d/realism/yarn";
import { clothPicture, STITCHES, type Cloth, type ClothKind } from "@/lib/yumi3d/realism/yarnPictures";

/* Wool that was spun and knitted, woven, or beaten into felt
   (lib/yumi3d/realism, yarn.ts; Chi, 2026-12-27: 毛線毛氈類飾品). */

/** Every piece that is of wool, where it is worn and what it is made of. */
const WOOL: Record<string, readonly [slot: keyof YumiOutfit, kinds: readonly YarnOptions["kind"][]]> = {
  "beret": ["head", ["felt"]],
  "orbital-beanie": ["head", ["knit", "rib", "pile"]],
  "espresso-fedora": ["head", ["felt"]],
  "cordoba-flat-hat": ["head", ["felt"]],
  "s33v4-orbital-felt-ridge": ["head", ["felt"]],
  "s33-ribbed-loop": ["neck", ["rib"]],
  "s33-fringed-band": ["neck", ["weave"]],
  "market-weave-scarf": ["neck", ["weave"]],
  "launch-stripe-scarf": ["neck", ["weave"]],
  "fiesta-woven-scarf": ["neck", ["weave"]],
  "riviera-knit-scarf": ["neck", ["knit"]],
  "s33v3-woven-cape": ["neck", ["weave"]],
  "s33v4-orbital-andes": ["neck", ["weave"]],
  "ns-coiled-scale-scarf": ["neck", ["knit"]],
  "myth-golden-fleece": ["neck", ["fleece"]],
};

/** A page's canvas that takes everything and draws nothing. (What is mocked is put back after each test.) */
function canvases() {
  const nothing: unknown = new Proxy(() => nothing, { get: (_, key) => (key === "data" ? new Uint8ClampedArray(4 * 512 * 512) : key === "width" ? 10 : nothing), set: () => true, apply: () => nothing });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => nothing) as never);
}

const meshes = (root: THREE.Object3D) => {
  const found: THREE.Mesh[] = [];
  root.traverse(child => { if (child instanceof THREE.Mesh) found.push(child); });
  return found;
};
const optionsOf = (mesh: THREE.Mesh) => (mesh.userData.yarn ?? (mesh.material as THREE.Material).userData?.yarn) as YarnOptions | undefined;
const strayOf = (mesh: THREE.Mesh) => mesh.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh && child.name === HAIRS);
const everyWay = (kind: YarnOptions["kind"]) => ["felt", "pile", "fleece"].includes(kind);
/** Its ends are moved a corner at a time (livingPieces.ts, `Cloth`). */
const flutters = (object: THREE.Object3D) => { for (let up: THREE.Object3D | null = object; up; up = up.parent) if (up.userData.lifeCloth) return true; return false; };

function worn(id: string) {
  canvases();
  const actor = buildYumiActor(), her = new THREE.Group().add(actor.model), bare = new Set(meshes(her)), rig = createOutfitRig(actor);
  rig.apply({ [WOOL[id][0]]: id } as YumiOutfit);
  her.updateMatrixWorld(true);
  const all = meshes(her).filter(mesh => !bare.has(mesh)), wool = all.filter(mesh => optionsOf(mesh) && mesh.geometry.getAttribute("yarnAt"));
  return { rig, her, all, wool };
}

/** How wide a stitch is, and how tall, on each triangle of a part as it is worn; `at` is how much of its widest its surface has there. */
function stitches(mesh: THREE.Mesh) {
  const g = mesh.geometry as THREE.BufferGeometry, P = g.getAttribute("position"), Y = g.getAttribute("yarnAt"), corners = g.index?.count ?? P.count, at = (i: number) => g.index?.getX(i) ?? i;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], found: Array<{ wide: number; tall: number; at: number; area: number }> = [], scale = mesh.parent!.getWorldScale(new THREE.Vector3()).x;
  // (In the piece's own frame: hers is bigger or smaller by one number.)
  const of = mesh.matrixWorld;
  for (let i = 0; i + 2 < corners; i += 3) {
    const [i0, i1, i2] = [at(i), at(i + 1), at(i + 2)];
    a.fromBufferAttribute(P, i0).applyMatrix4(of); b.fromBufferAttribute(P, i1).applyMatrix4(of).sub(a); c.fromBufferAttribute(P, i2).applyMatrix4(of).sub(a);
    const x1 = Y.getX(i1) - Y.getX(i0), y1 = Y.getY(i1) - Y.getY(i0), x2 = Y.getX(i2) - Y.getX(i0), y2 = Y.getY(i2) - Y.getY(i0), det = x1 * y2 - x2 * y1;
    if (Math.abs(det) < 1e-9) continue;
    found.push({
      wide: b.clone().multiplyScalar(y2).addScaledVector(c, -y1).divideScalar(det).length() / scale, tall: c.clone().multiplyScalar(x1).addScaledVector(b, -x2).divideScalar(det).length() / scale,
      at: (Y.getZ(i0) + Y.getZ(i1) + Y.getZ(i2)) / 3, area: b.clone().cross(c).length(),
    });
  }
  return found;
}

describe("a piece of wool", () => {
  it.each(Object.keys(WOOL))("%s: is spun, once, and stays light", id => {
    const { rig, all, wool } = worn(id), marked = all.filter(optionsOf);
    // Nothing that is said to be wool is left as smooth as paint.
    expect(marked.length).toBeGreaterThan(0);
    expect(wool).toHaveLength(marked.length);
    expect(new Set(wool.map(mesh => optionsOf(mesh)!.kind))).toEqual(new Set(WOOL[id][1]));
    for (const mesh of wool) {
      const g = mesh.geometry as THREE.BufferGeometry, material = mesh.material as THREE.MeshStandardMaterial, { kind } = optionsOf(mesh)!;
      expect(material.customProgramCacheKey()).toBe(everyWay(kind) ? "yumi-yarn-round" : "yumi-yarn-laid");
      expect(!!g.getAttribute("yarnOut")).toBe(everyWay(kind));
      const { array } = g.getAttribute("yarnAt") as THREE.BufferAttribute;
      expect(Array.from(array).every(Number.isFinite)).toBe(true);
    }
    // A picture for each kind of cloth, and two programs for all of them.
    const cards = wool.flatMap(strayOf).filter(mesh => !WOOL[id][1].includes("fleece") || (mesh.geometry as THREE.InstancedBufferGeometry).getAttribute("strayAt"));
    for (const mesh of cards) {
      expect((mesh.geometry as THREE.InstancedBufferGeometry).instanceCount).toBeLessThanOrEqual(900);
      const mirror = new THREE.Layers();
      expect(mesh.layers.test(mirror)).toBe(true);
      mirror.enable(IN_MIRROR);
      expect(mesh.layers.test(mirror)).toBe(false);
    }
    const triangles = all.reduce((sum, mesh) => sum + (mesh.name === HAIRS || mesh.userData.fused ? 0 : (mesh.geometry.index?.count ?? mesh.geometry.getAttribute("position").count) / 3 * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1)), 0);
    expect(triangles).toBeLessThan(20_000);
    rig.dispose();
  }, 30_000);

  it.each(Object.keys(WOOL).filter(id => WOOL[id][1][0] !== "fleece"))("%s: stray hairs stand out of it, but not out of ends that flutter", id => {
    const { rig, wool } = worn(id);
    expect(wool.flatMap(strayOf).length).toBeGreaterThan(0);
    for (const mesh of wool.filter(flutters)) expect(strayOf(mesh)).toHaveLength(0);
    // Each stands on the part it grows from.
    for (const mesh of wool) for (const card of strayOf(mesh)) {
      const cards = card.geometry as THREE.InstancedBufferGeometry, at = cards.getAttribute("strayAt"), box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute("position") as THREE.BufferAttribute).applyMatrix4(mesh.matrixWorld).expandByScalar(1e-3), one = new THREE.Vector3();
      card.updateWorldMatrix(true, false);
      for (let i = 0; i < cards.instanceCount; i += 37) expect(box.containsPoint(one.fromBufferAttribute(at, i).applyMatrix4(card.matrixWorld))).toBe(true);
    }
    rig.dispose();
  }, 30_000);

  it("is knitted of one yarn, a crown and a cuff alike", () => {
    const { rig, wool } = worn("orbital-beanie");
    for (const mesh of wool.filter(mesh => !everyWay(optionsOf(mesh)!.kind))) {
      const { kind } = optionsOf(mesh)!, size = kind === "rib" ? 0.056 : 0.062;
      // Where a surface is at its widest; toward a crown its columns come together, and are knitted two into one.
      const broad = stitches(mesh).filter(one => one.at > 0.9), mean = (of: "wide" | "tall") => broad.reduce((sum, one) => sum + one[of] * one.area, 0) / broad.reduce((sum, one) => sum + one.area, 0);
      expect(broad.length).toBeGreaterThan(20);
      expect(mean("wide") / size).toBeGreaterThan(0.8);
      expect(mean("wide") / size).toBeLessThan(1.2);
      expect(mean("tall") / (size * 0.8)).toBeGreaterThan(0.75);
      expect(mean("tall") / (size * 0.8)).toBeLessThan(1.25);
    }
    rig.dispose();
  }, 30_000);

  it("is whole where it closes on itself: no stitch is cut at a seam", () => {
    const { rig, wool } = worn("orbital-beanie");
    for (const mesh of wool.filter(mesh => !everyWay(optionsOf(mesh)!.kind))) {
      const Y = mesh.geometry.getAttribute("yarnAt"), T = mesh.geometry.getAttribute("uv");
      let from = Infinity, to = -Infinity;
      for (let i = 0; i < Y.count; i += 1) { if (T.getX(i) < 1e-4) from = Math.min(from, Y.getX(i)); if (T.getX(i) > 1 - 1e-4) to = Math.max(to, Y.getX(i)); }
      expect((to - from) % STITCHES.knit[0]).toBeCloseTo(0, 3);
    }
    rig.dispose();
  }, 30_000);
});

describe("the golden fleece", () => {
  it("has locks of wool, none of them through the ram that clasps it", () => {
    const { rig, all, wool } = worn("myth-golden-fleece");
    const locks = wool.flatMap(strayOf), sits = all.filter(mesh => !wool.includes(mesh) && !mesh.name.startsWith("life-"));
    expect(locks.length).toBeGreaterThan(0);
    expect(sits.length).toBeGreaterThan(0);
    const boxes = sits.map(mesh => new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute("position") as THREE.BufferAttribute).applyMatrix4(mesh.matrixWorld)), at = new THREE.Vector3();
    let many = 0;
    for (const lock of locks) {
      const { uMid, uHalf } = (lock.material as THREE.ShaderMaterial).uniforms, { hairAt } = lock.geometry.attributes;
      lock.updateWorldMatrix(true, false);
      many += hairAt.count / 4;
      for (let i = 0; i < hairAt.count; i += 4) {
        at.fromBufferAttribute(hairAt, i).multiply(uHalf.value).add(uMid.value).applyMatrix4(lock.matrixWorld);
        expect(boxes.some(box => box.containsPoint(at))).toBe(false);
      }
    }
    expect(many).toBeGreaterThan(300);
    rig.dispose();
  }, 30_000);
});

describe("her earmuffs, which no shop sells", () => {
  it("are spun by whoever puts them on, and round", () => {
    canvases();
    const piece = buildEarmuffsPiece();
    piece.updateMatrixWorld(true);
    for (const step of spinning([piece])) void step;
    const wool = meshes(piece).filter(optionsOf);
    expect(wool.length).toBe(2);
    for (const mesh of wool) {
      expect(mesh.geometry.getAttribute("yarnAt")).toBeTruthy();
      expect(strayOf(mesh)).toHaveLength(1);
      // Each corner once, its light its own: no facet shows.
      expect(mesh.geometry.index).toBeTruthy();
      const P = mesh.geometry.getAttribute("position"), places = new Set(Array.from({ length: P.count }, (_, i) => [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(5)).join()));
      expect(places.size).toBe(P.count);
    }
    // Once is enough.
    const before = wool.map(mesh => mesh.geometry.getAttribute("yarnAt"));
    for (const step of spinning([piece])) void step;
    wool.forEach((mesh, i) => { expect(mesh.geometry.getAttribute("yarnAt")).toBe(before[i]); expect(strayOf(mesh)).toHaveLength(1); });
  });
});

describe("the picture of a cloth", () => {
  const drawn = new Map<ClothKind, Cloth>();
  beforeAll(() => {
    for (const kind of Object.keys(STITCHES) as ClothKind[]) {
      const work = clothPicture(kind);
      let step = work.next();
      while (!step.done) step = work.next();
      drawn.set(kind, step.value);
    }
  }, 30_000);

  it.each(Object.keys(STITCHES) as ClothKind[])("%s: goes on where it leaves off, and is as light as its colour says", kind => {
    const { data, size, mean } = drawn.get(kind)!, at = (x: number, y: number, k: number) => data[(((y + size) % size) * size + ((x + size) % size)) * 4 + k];
    // From one of its sides to the other is no further than from any of its pixels to the next.
    const steps = (x: (i: number) => number, y: (i: number) => number, dx: number, dy: number) => { let sum = 0; for (let i = 0; i < size; i += 1) for (let k = 0; k < 3; k += 1) sum += Math.abs(at(x(i), y(i), k) - at(x(i) + dx, y(i) + dy, k)); return sum; };
    const inside = (across: boolean) => { let most = 0; for (let j = 2; j < size - 2; j += 1) most = Math.max(most, across ? steps(() => j, i => i, 1, 0) : steps(i => i, () => j, 0, 1)); return most; };
    expect(steps(() => size - 1, i => i, 1, 0)).toBeLessThanOrEqual(inside(true) * 1.1);
    expect(steps(i => i, () => size - 1, 0, 1)).toBeLessThanOrEqual(inside(false) * 1.1);
    // Its shader divides by `mean`: together, its light and dark come to nothing.
    let open = 0;
    for (let i = 2; i < data.length; i += 4) open += data[i] / 255;
    expect(open / (size * size) / mean).toBeCloseTo(1, 1);
    // It leans to neither side.
    for (const k of [0, 1]) { let lean = 0; for (let i = k; i < data.length; i += 4) lean += data[i] / 255 - 0.5; expect(Math.abs(lean / (size * size))).toBeLessThan(0.03); }
    // And it is not flat (felt is the flattest).
    let rough = 0;
    for (let i = 0; i < data.length; i += 4) rough += Math.abs(data[i] / 255 - 0.5) + Math.abs(data[i + 1] / 255 - 0.5);
    expect(rough / (size * size)).toBeGreaterThan(0.05);
  });

  it("is of every piece that is said to be wool", () => {
    // (A piece that is newly of wool goes in the list above. Rewards are not on the shelves.)
    for (const id of Object.keys(WOOL)) if (!/^(ns|myth)-/.test(id)) expect(SHOP_ITEMS.some(item => item.id === id), id).toBe(true);
  });
});
