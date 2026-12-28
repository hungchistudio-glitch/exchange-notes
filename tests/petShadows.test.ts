import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { COMPANION_ITEMS, HATCHLING_ITEMS, isLittleOne } from "@/lib/shop/companionCollection";
import { shopItem } from "@/lib/shop/catalog";
import { petShadow } from "@/lib/shop/petShadows";
import { buildCreature } from "@/lib/yumi3d/outfit";

/* =========================================================
   The shadows in the evolution capsules (Chi, 2026-12-15: 膠囊裡是寵物
   顫抖的剪影). Each form a pet can wait in, built by its own builder and
   its triangles filled flat, here rather than on a phone. Written by

     UPDATE_PET_SHADOWS=1 npx vitest run tests/petShadows.test.ts

   after a form's shape changes (then bump VERSION in lib/shop/petShadows.ts).
   The check is loose on purpose: a shadow a little out of date still says
   who it is.
   ========================================================= */

const DIR = join(process.cwd(), "public/pet-shadows");
const WRITE = process.env.UPDATE_PET_SHADOWS === "1";
const SIZE = 192, FINE = 4;
/** Bytes: a page may show a dozen of them. */
const HEAVY = 6_000;
const FORMS = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].filter(item => isLittleOne(item.id)).flatMap(item => ([0, 1, 2, 3, 4] as const).map(stage => ({ id: item.id, stage })));

/** Turned a little, as the close-up's shadow of the next form is (formShadow.ts). */
const TURN = -0.35;

/** A bowl and a jar are looked through: a pale shadow, with who is in it whole. */
const LOOKED_THROUGH = new Set(["pal-goldfish", "pal-firefly-jar"]);
const glass = (mesh: THREE.Mesh) => [mesh.material].flat().some(material => material.side === THREE.BackSide || (material as THREE.MeshPhysicalMaterial).transmission > 0 || (material.transparent && material.opacity < 0.6));
const PALE = 90;

function shadowOf(id: string, stage: number, px: number): Uint8Array {
  const built = buildCreature(id, stage)!;
  // One whose chain was left on her (forms/stand.ts) is whole as it is.
  let unhung = false;
  built.traverse(object => { if (object.userData.unhung) unhung = true; });
  const pivot = new THREE.Group();
  pivot.add(built);
  pivot.rotation.y = TURN;
  pivot.updateMatrixWorld(true);
  const points: number[] = [], inks: number[] = [], v = new THREE.Vector3(), box = new THREE.Box3();
  const visit = (object: THREE.Object3D) => {
    if (!object.visible) return;
    const mesh = object as THREE.Mesh;
    // (What is drawn many times over is put where it goes by the graphics card: a coat's hairs, realism/hairs.ts. Its down is outline enough.)
    if (mesh.isMesh && mesh.layers.mask !== 0 && !(mesh as THREE.InstancedMesh).isInstancedMesh && !(mesh.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry) {
      const pale = LOOKED_THROUGH.has(id) && stage < 2 && glass(mesh);
      const { index } = mesh.geometry, count = index ? index.count : mesh.geometry.attributes.position.count;
      for (let i = 0; i < count; i += 1) {
        mesh.getVertexPosition(index ? index.getX(i) : i, v).applyMatrix4(mesh.matrixWorld);
        points.push(v.x, v.y, v.z);
        if (i % 3 === 0) inks.push(pale ? PALE : 255);
        box.expandByPoint(v);
      }
    }
    for (const child of object.children) visit(child);
  };
  visit(pivot);
  // One on a necklace hangs at the foot of its chain: the pet alone, not the chain.
  const left: boolean[] = [];
  if (!unhung && stage < 2 && shopItem(id)!.slot === "necklace") {
    const { min, max } = box.clone(), middle = (min.x + max.x) / 2;
    box.makeEmpty();
    for (let i = 0; i < points.length; i += 9) {
      const low = Math.max(points[i + 1], points[i + 4], points[i + 7]) < min.y + (max.y - min.y) * 0.5;
      left[i / 9] = !low || Math.abs(points[i] - middle) > (max.x - min.x) * 0.2;
      if (!left[i / 9]) for (let j = i; j < i + 9; j += 3) box.expandByPoint(v.set(points[j], points[j + 1], points[j + 2]));
    }
  }
  const centre = box.getCenter(new THREE.Vector3()), extent = box.getSize(new THREE.Vector3());
  const half = (Math.max(extent.x, extent.y) / 2) * 1.08, scale = px / 2 / half;
  const mask = new Uint8Array(px * px);
  const X = (i: number) => (points[i] - centre.x) * scale + px / 2, Y = (i: number) => px / 2 - (points[i + 1] - centre.y) * scale;
  for (let i = 0; i < points.length; i += 9) {
    if (left[i / 9]) continue;
    const ax = X(i), ay = Y(i), bx = X(i + 3), by = Y(i + 3), cx = X(i + 6), cy = Y(i + 6);
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (!area) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(px - 1, Math.max(ay, by, cy)); y += 1) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(px - 1, Math.max(ax, bx, cx)); x += 1) {
        const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area, w = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
        if (u >= -0.01 && w >= -0.01 && 1 - u - w >= -0.01) mask[y * px + x] = Math.max(mask[y * px + x], inks[i / 9]);
      }
    }
  }
  return mask;
}

beforeAll(async () => {
  const context: unknown = new Proxy({}, {
    get: (_target, name) => name === "createRadialGradient" || name === "createLinearGradient" ? () => ({ addColorStop() {} })
      : name === "getImageData" || name === "createImageData" ? () => ({ data: new Uint8ClampedArray(4) })
        : name === "measureText" ? () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) : () => {},
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as CanvasRenderingContext2D);
  if (!WRITE) return;
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });
  for (const { id, stage } of FORMS) {
    const px = SIZE * FINE, mask = shadowOf(id, stage, px);
    const alpha = await sharp(Buffer.from(mask), { raw: { width: px, height: px, channels: 1 } }).resize(SIZE, SIZE, { kernel: "lanczos3" }).extractChannel(0).raw().toBuffer();
    const whole = Buffer.alloc(SIZE * SIZE * 4, 255);
    for (let i = 0; i < SIZE * SIZE; i += 1) whole[i * 4 + 3] = alpha[i];
    const at = (alphaQuality: number) => sharp(whole, { raw: { width: SIZE, height: SIZE, channels: 4 } }).webp({ quality: 40, alphaQuality, effort: 6 }).toBuffer();
    // The fawn's falling hair is all edge: a little coarser where a shadow would weigh too much.
    const fine = await at(80);
    writeFileSync(join(DIR, `${id}-${stage}.webp`), fine.length < HEAVY ? fine : await at(50));
  }
}, 300_000);

describe("a waiting pet's shadow", () => {
  it("is there for every form one can grow out of, and for nothing else", () => {
    expect(readdirSync(DIR).sort()).toEqual(FORMS.map(one => `${one.id}-${one.stage}.webp`).sort());
    for (const { id, stage } of FORMS) expect(readFileSync(join(process.cwd(), "public", petShadow(id, stage).split("?")[0])).length).toBeLessThan(HEAVY);
  });

  it("is of that form (else: UPDATE_PET_SHADOWS=1 npx vitest run tests/petShadows.test.ts)", async () => {
    const px = SIZE, stale: string[] = [];
    for (const { id, stage } of FORMS) {
      const mask = shadowOf(id, stage, px);
      const kept = await sharp(join(DIR, `${id}-${stage}.webp`)).resize(px, px).extractChannel(3).raw().toBuffer();
      let both = 0, either = 0;
      for (let i = 0; i < px * px; i += 1) {
        const a = mask[i] > 45, b = kept[i] > 45;
        if (a && b) both += 1;
        if (a || b) either += 1;
      }
      if (both / either < 0.82) stale.push(`${id}@${stage} ${(both / either).toFixed(2)}`);
    }
    expect(stale).toEqual([]);
  }, 300_000);
});
