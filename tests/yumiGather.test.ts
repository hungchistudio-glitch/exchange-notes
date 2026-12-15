import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { SHOP_ITEMS, type ShopSlot } from "@/lib/shop/catalog";
import { gather } from "@/lib/yumi3d/gather";
import { createOutfitRig } from "@/lib/yumi3d/outfit";
import { group, lookOf, mesh, std } from "@/lib/yumi3d/outfitKit";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";

/* =========================================================
   Still parts, drawn together (2026-12-11, lib/yumi3d/gather.ts)

   Ten pieces were over two hundred draws a frame. Held here: gathering a
   piece changes nothing that can be seen (the same triangles, facing the
   same way, of the same materials, in the same places), what moves by
   itself is left to move, and no piece is built of so many parts again.
   ========================================================= */

const how = vi.hoisted(() => ({ gathered: true }));
vi.mock("@/lib/yumi3d/gather", async original => {
  const real = await original<typeof import("@/lib/yumi3d/gather")>();
  return { gather: (roots: readonly THREE.Object3D[]) => { if (how.gathered) real.gather(roots); } };
});

beforeAll(() => loadAllSouls());
afterEach(() => vi.restoreAllMocks());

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

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();

/** What a picture of it is made of, by the look of each material: how many triangles, how much they cover, what they enclose (which way they face) and where. */
function seen(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const by = new Map<string, number[]>();
  root.traverse(child => {
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh || Array.isArray(child.material)) return;
    for (let up: THREE.Object3D | null = child; up; up = up.parent) if (!up.visible || up.name.startsWith("life-")) return;
    // Two builds of one piece have textures and programs of their own: alike but for their ids.
    const look = lookOf(child.material).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "its own");
    const sum = by.get(look) ?? [0, 0, 0, 0, 0, 0, 0];
    const { position, normal } = child.geometry.attributes;
    const index = child.geometry.index;
    const total = index ? index.count : position.count;
    const turned = child.matrixWorld.determinant() < 0 ? -1 : 1;
    const normals = new THREE.Matrix3().getNormalMatrix(child.matrixWorld);
    for (let i = 0; i + 2 < total; i += 3) {
      const at = [0, 1, 2].map(k => (index ? index.getX(i + k) : i + k));
      a.fromBufferAttribute(position, at[0]).applyMatrix4(child.matrixWorld);
      b.fromBufferAttribute(position, at[1]).applyMatrix4(child.matrixWorld);
      c.fromBufferAttribute(position, at[2]).applyMatrix4(child.matrixWorld);
      if (normal) for (const i of at) sum[6] += n.fromBufferAttribute(normal, i).applyMatrix3(normals).normalize().dot([a, b, c][at.indexOf(i)]);
      sum[0] += 1;
      sum[1] += a.x + b.x + c.x; sum[2] += a.y + b.y + c.y; sum[3] += a.z + b.z + c.z;
      b.sub(a); c.sub(a); b.cross(c);
      sum[4] += b.length() / 2;
      sum[5] += (turned * a.dot(b)) / 6;
    }
    by.set(look, sum);
  });
  return by;
}

function draws(root: THREE.Object3D) {
  let count = 0;
  root.traverse(child => {
    for (let up: THREE.Object3D | null = child; up; up = up.parent) if (!up.visible || up.name.startsWith("life-")) return;
    // A part taken into a skin is a bone of it: no camera draws it (skin/).
    if ((child as THREE.Mesh).isMesh && child.layers.mask !== 0) count += 1;
  });
  return count;
}

function wear(slot: ShopSlot, id: string) {
  const parts = {
    model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
    pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
  };
  const her = new THREE.Group();
  parts.eyeGroup.add(parts.lookGroup);
  her.add(parts.model, parts.eyeGroup);
  return { her, objects: createOutfitRig(parts).apply({ [slot]: id }) };
}

describe("a piece gathered", () => {
  it("draws one mesh a material, and shows exactly what it did", () => {
    const pearl = std(0x231612), shared = new THREE.SphereGeometry(0.04, 8, 6);
    const pearls = group();
    for (let i = 0; i < 24; i += 1) pearls.add(mesh(shared, pearl, Math.cos(i), i / 10, Math.sin(i)));
    const mirrored = mesh(new THREE.ConeGeometry(0.1, 0.3, 7), std(0xff8800), 0.4, 0, 0);
    mirrored.scale.set(-1.5, 0.7, 1);
    const tilted = group(mirrored, mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 12), std(0xff8800)));
    tilted.rotation.set(0.4, 1, 0.2);
    const cup = mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.8, 12), std(0xffffff));
    cup.add(pearls);
    cup.position.y = 0.3;
    const root = group(group(cup, tilted));
    const before = seen(root);
    gather([root]);
    const after = seen(root);
    expect(draws(root)).toBe(3);
    expect([...after.keys()].sort()).toEqual([...before.keys()].sort());
    for (const [look, sums] of before) after.get(look)!.forEach((value, i) => expect(value).toBeCloseTo(sums[i], 3));
  });

  it("leaves what has a name, a mark or a soul where it is, and carries the rest on it", () => {
    const red = std(0xff0000);
    const wheel = group(mesh(new THREE.BoxGeometry(), red, 1), mesh(new THREE.BoxGeometry(), red, -1));
    wheel.userData.life = [{ kind: "spin", axis: "z", speed: 1 }];
    const bird = group(mesh(new THREE.BoxGeometry(), red), mesh(new THREE.BoxGeometry(), red));
    bird.userData.soul = () => () => {};
    const lamp = mesh(new THREE.SphereGeometry(), red);
    lamp.name = "lamp";
    const root = group(wheel, bird, lamp, mesh(new THREE.BoxGeometry(), red, 3), mesh(new THREE.BoxGeometry(), red, 4));
    const birds = [...bird.children];
    gather([root]);
    expect(wheel.children).toHaveLength(1);
    expect(bird.children).toEqual(birds);
    expect(root.getObjectByName("lamp")).toBe(lamp);
    expect(draws(root)).toBe(1 + 2 + 1 + 1);
  });

  it("keeps a scarf's two ends apart, so each can be lifted like a hand", () => {
    const wool = std(0x88aa55);
    const front = group(mesh(new THREE.BoxGeometry(0.1, 0.6, 0.02), wool, -0.2, -0.35), mesh(new THREE.BoxGeometry(0.1, 0.6, 0.02), wool, 0.2, -0.35), mesh(new THREE.BoxGeometry(0.1, 0.1, 0.05), wool), mesh(new THREE.BoxGeometry(0.08, 0.1, 0.05), wool));
    front.userData.lifeCloth = true;
    gather([front]);
    expect(draws(front)).toBe(3);
  });
});

describe("every piece in the shop", () => {
  const PIECES = SHOP_ITEMS.filter(item => item.slot !== "material");

  it("is the same to look at once it is gathered, and few enough draws for a phone", () => {
    canvas();
    const different: string[] = [];
    let total = 0;
    const many: string[] = [];
    for (const item of PIECES) {
      how.gathered = false;
      const apart = wear(item.slot, item.id);
      how.gathered = true;
      const together = wear(item.slot, item.id);
      const count = draws(together.her);
      total += count;
      if (count > 60) many.push(`${item.id} (${count})`);
      const before = seen(apart.her), after = seen(together.her);
      for (const [look, sums] of before) {
        const now = after.get(look) ?? [];
        if (sums.some((value, i) => !(Math.abs(value - (now[i] ?? Infinity)) <= 1e-3 + Math.abs(value) * 1e-4))) {
          different.push(`${item.id}: ${sums.map(v => v.toFixed(3))} became ${now.map(v => v.toFixed(3))}`);
          break;
        }
      }
    }
    expect(different).toEqual([]);
    expect(many, "built of too many parts").toEqual([]);
    // 2,995 before they were gathered, 1,755 after: some six a piece.
    expect(total / PIECES.length).toBeLessThan(7);
  }, 240_000);
});
