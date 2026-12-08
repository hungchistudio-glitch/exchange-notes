import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";

import { RETIRED_ITEMS, SHOP_ITEMS } from "@/lib/shop/catalog";
import { FINISHES, FINISH_KINDS, finishOf, type Finish } from "@/lib/shop/finishes";
import { isLivingSkinItem } from "@/lib/shop/livingSkinCollection";
import { buildThumbnailObject, disposeObject } from "@/lib/yumi3d/outfit";

/* =========================================================
   Every piece's finish, as its builder makes it (Chi, 2026-12-07: 依質感和光澤篩)

   The shop filters by finish: metal, glass, glossy, matte. A page cannot
   build 277 pieces to find out, so lib/shop/finishes.ts holds the answer,
   and this test works it out again from the builders: each material's
   share of the piece's surface, in triangles' area, decides. A builder that
   changes a piece's finish fails here; write the table again with

     UPDATE_FINISHES=1 npx vitest run tests/shopFinishes.test.ts
   ========================================================= */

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

const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();

/** The world-space area of a mesh's triangles (each instance counted once). */
function area(mesh: THREE.Mesh) {
  const position = mesh.geometry.attributes.position;
  if (!position) return 0;
  const index = mesh.geometry.index;
  const count = index ? index.count : position.count;
  let total = 0;
  for (let i = 0; i + 2 < count; i += 3) {
    const [i0, i1, i2] = index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2];
    a.fromBufferAttribute(position, i0).applyMatrix4(mesh.matrixWorld);
    b.fromBufferAttribute(position, i1).applyMatrix4(mesh.matrixWorld);
    c.fromBufferAttribute(position, i2).applyMatrix4(mesh.matrixWorld);
    total += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
  return total * copies;
}

function kindOf(material: THREE.Material): Finish | null {
  if (!(material instanceof THREE.MeshStandardMaterial)) return null; // unlit lines and glows say nothing of a finish
  const physical = material instanceof THREE.MeshPhysicalMaterial ? material : null;
  if ((physical?.transmission ?? 0) > 0.3 || (material.transparent && material.opacity < 0.7)) return "glass";
  if (material.metalness >= 0.6) return "metal";
  if (material.roughness <= 0.3 || ((physical?.clearcoat ?? 0) > 0.5 && (physical?.clearcoatRoughness ?? 1) <= 0.2)) return "gloss";
  return "matte";
}

function classify(id: string): Finish {
  const object = buildThumbnailObject(id);
  if (!object) throw new Error(`no builder for ${id}`);
  object.updateMatrixWorld(true);
  const shares = new Map<Finish, number>();
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh) || !child.visible) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    const each = area(child) / materials.length;
    for (const material of materials) {
      const kind = kindOf(material);
      if (kind) shares.set(kind, (shares.get(kind) ?? 0) + each);
    }
  });
  disposeObject(object);
  let best: Finish = "matte";
  let most = -1;
  for (const kind of FINISH_KINDS) {
    const share = shares.get(kind) ?? 0;
    if (share > most) { best = kind; most = share; }
  }
  return best;
}

describe("finishes", () => {
  it("are what each piece's builder makes", () => {
    canvas();
    const pieces = [...SHOP_ITEMS, ...RETIRED_ITEMS].filter(item => !isLivingSkinItem(item.id));
    const worked = Object.fromEntries(pieces.map(item => [item.id, classify(item.id)])) as Record<string, Finish>;
    if (process.env.UPDATE_FINISHES === "1") {
      const file = join(process.cwd(), "lib/shop/finishes.ts");
      const source = readFileSync(file, "utf8");
      const body = Object.keys(worked).sort().map(id => `  "${id}": "${worked[id]}",`).join("\n");
      writeFileSync(file, source.replace(/(\/\* table:start \*\/\n)[\s\S]*?(\n\/\* table:end \*\/)/, `$1export const FINISHES: Readonly<Record<string, Finish>> = {\n${body}\n};$2`));
      return;
    }
    const mismatched = pieces.filter(item => FINISHES[item.id] !== worked[item.id]).map(item => `${item.id}: ${FINISHES[item.id]} → ${worked[item.id]}`);
    expect(mismatched).toEqual([]);
    // Every kind is somewhere on the shelves, or its chip would never light.
    for (const kind of FINISH_KINDS) expect(SHOP_ITEMS.some(item => finishOf(item) === kind), kind).toBe(true);
  }, 120_000);

  it("give the Living Specimens their texture's", () => {
    expect(finishOf({ id: "lv-xray-mint" })).toBe("glass");
    expect(finishOf({ id: "lv-scan-gilt" })).toBe("matte");
    expect(finishOf({ id: "lv-iris-hazel" })).toBe("gloss");
    expect(finishOf({ id: "lv-sem-gold" })).toBe("matte");
  });
});
