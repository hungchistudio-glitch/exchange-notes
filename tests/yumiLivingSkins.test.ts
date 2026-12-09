import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RETIRED_ITEMS, SHOP_ITEMS, cleanOutfit, itemsFor, onSale, shopItem } from "@/lib/shop/catalog";
import { LIVING_SKIN_ITEMS, livingSkinFamily } from "@/lib/shop/livingSkinCollection";
import { buildLivingSkin, LIVING_SKIN_IDS, livingDetail, livingFamily } from "@/lib/yumi3d/livingSkins";
import { createOutfitRig, disposeObject } from "@/lib/yumi3d/outfit";

/* =========================================================
   The Living Specimens (Chi, 2026-12-07)

   Four textures from Chi's references (透視標本玻璃, 點陣掃描, 虹膜纖維,
   電顯白瓷絨毛), four colourways each, take the place of every skin in the
   shop. Held here:
     - the shop and the builders know the same sixteen, family by family;
     - they are dearer than any skin before them (Chi: 特別貴), in threes,
       the reference colourway 33 above its family's other three;
     - the 72 they replace are no longer sold, but whoever owns one keeps
       it, wears it and finds it in the wardrobe;
     - no chest hands one out: they are only bought;
     - they move (Chi: 像影片一樣生動), and draw less of themselves the
       smaller Yumi is on screen (Chi: 無敵細緻，但不影響整體 app 使用順暢度);
     - they go on and come off a rig cleanly.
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

const FAMILIES = ["xray", "scan", "iris", "sem"] as const;

/** What the GPU is asked to draw: instanced meshes by their count, points by their count. */
function drawn(object: THREE.Object3D) {
  let triangles = 0;
  let instanced = 0;
  let points = 0;
  object.traverse(child => {
    if (!child.visible) return;
    if (child instanceof THREE.Points) {
      points += child.geometry.drawRange.count === Infinity ? child.geometry.attributes.position.count : child.geometry.drawRange.count;
      return;
    }
    if (!(child instanceof THREE.Mesh)) return;
    const geometry = child.geometry;
    const one = (geometry.index?.count ?? geometry.attributes.position.count) / 3;
    const copies = child instanceof THREE.InstancedMesh ? child.count
      : geometry instanceof THREE.InstancedBufferGeometry ? geometry.instanceCount : 1;
    const all = one * (Number.isFinite(copies) ? copies : 1);
    triangles += all;
    if (copies !== 1) instanced += all;
  });
  return { triangles, instanced, points };
}

/** Instanced meshes of five hundred copies or more: hairs, fuzz. */
function crowdsOf(object: THREE.Object3D) {
  const crowds: THREE.InstancedMesh[] = [];
  object.traverse(child => { if (child instanceof THREE.InstancedMesh && child.instanceMatrix.count >= 500) crowds.push(child); });
  return crowds;
}

describe("the Living Specimens in the shop", () => {
  it("are sixteen, four colourways of four textures, the same in the shop and the builders", () => {
    expect(LIVING_SKIN_ITEMS).toHaveLength(16);
    expect([...LIVING_SKIN_IDS].sort()).toEqual(LIVING_SKIN_ITEMS.map(item => item.id).sort());
    for (const family of FAMILIES) {
      expect(LIVING_SKIN_ITEMS.filter(item => livingSkinFamily(item.id) === family), family).toHaveLength(4);
    }
    for (const item of LIVING_SKIN_ITEMS) {
      expect(item.slot).toBe("material");
      expect(livingFamily(item.id)).toBe(livingSkinFamily(item.id));
      expect(onSale(item.id)).toBe(true);
    }
  });

  it("are the only skins on the shelves", () => {
    expect(SHOP_ITEMS.filter(item => item.slot === "material").map(item => item.id).sort())
      .toEqual(LIVING_SKIN_ITEMS.map(item => item.id).sort());
  });

  it("cost more than any skin before them, in threes, the reference colourway 33 more", () => {
    const dearestBefore = Math.max(...RETIRED_ITEMS.map(item => item.price));
    for (const item of LIVING_SKIN_ITEMS) {
      expect(item.price, item.id).toBeGreaterThan(dearestBefore);
      expect(item.price % 3, item.id).toBe(0);
    }
    for (const family of FAMILIES) {
      const [reference, ...others] = LIVING_SKIN_ITEMS.filter(item => livingSkinFamily(item.id) === family);
      expect(new Set(others.map(item => item.price)).size, family).toBe(1);
      expect(reference.price - others[0].price, family).toBe(33);
    }
  });

  it("never come out of a chest: the medium chest draws everything but them", () => {
    const dir = join(process.cwd(), "supabase/migrations");
    const file = readdirSync(dir).find(name => name.endsWith("_yumi_shop_living_skins.sql"));
    expect(file).toBeDefined();
    const sql = readFileSync(join(dir, file!), "utf8");
    expect(sql).toContain("create or replace function private.hangyumi_guess");
    expect(sql).toMatch(/not i\.limited and i\.available and i\.id not like 'lv-%'/);
  });
});

describe("the retired skins", () => {
  it("are no longer sold, but are still known, worn and kept", () => {
    expect(RETIRED_ITEMS).toHaveLength(72);
    for (const item of RETIRED_ITEMS) {
      expect(onSale(item.id), item.id).toBe(false);
      expect(shopItem(item.id), item.id).toBe(item);
    }
    expect(cleanOutfit({ material: "jade" })).toEqual({ material: "jade" });
    expect(itemsFor("owned", "all", new Set(["jade", "lv-sem-bone", "beret"])).map(item => item.id))
      .toEqual(["jade", "beret", "lv-sem-bone"]);
  });
});

describe("the Living Specimens on Yumi", () => {
  it("draw everything from 360 device pixels, never less than a quarter, more the larger she is", () => {
    expect(livingDetail(undefined)).toBe(1);
    expect(livingDetail(Number.NaN)).toBe(1);
    expect(livingDetail(360)).toBe(1);
    expect(livingDetail(2000)).toBe(1);
    expect(livingDetail(0)).toBe(0.25);
    let last = 0;
    for (let px = 0; px <= 500; px += 10) {
      const detail = livingDetail(px);
      expect(detail).toBeGreaterThanOrEqual(last);
      last = detail;
    }
  });

  it("build every one as finite, bounded geometry that draws less when small, moves, and disposes", () => {
    canvas();
    for (const id of LIVING_SKIN_IDS) {
      const skin = buildLivingSkin(id)!;
      expect(skin, id).not.toBeNull();
      // Framed as the bare C (thumbnails.ts), and every vertex a number.
      const frame = skin.object.userData.frame as THREE.Box3;
      const size = frame.getSize(new THREE.Vector3());
      expect([size.x, size.y, size.z].every(x => Number.isFinite(x) && x > 0 && x < 6), id).toBe(true);
      skin.object.traverse(child => {
        const position = (child as THREE.Mesh).geometry?.attributes.position;
        if (position) expect(Array.from(position.array as ArrayLike<number>).every(Number.isFinite), id).toBe(true);
      });

      const full = drawn(skin.object);
      // Much more than a shop piece, because it is her body; still bounded.
      expect(full.triangles, id).toBeLessThan(160_000);
      skin.update(3, 1, 40);
      const small = drawn(skin.object);
      expect(small.triangles + small.points, id).toBeLessThanOrEqual(full.triangles + full.points);
      // The fur (its crowds of strands) is what a small Yumi cannot show: most of it goes.
      if (skin.family === "sem") {
        const crowds = crowdsOf(skin.object);
        expect(crowds.length, id).toBeGreaterThan(0);
        expect(crowds.reduce((sum, c) => sum + c.count, 0), id).toBeLessThan(crowds.reduce((sum, c) => sum + c.instanceMatrix.count, 0) * 0.3);
      }

      // It moves: its shaders' clock, or a moving part, changes with the clock.
      const times = () => {
        const values: number[] = [];
        skin.object.traverse(child => {
          const material = (child as THREE.Mesh).material as THREE.Material & { userData: { livingUniforms?: Record<string, { value: unknown }> } } | undefined;
          const shared = material?.userData?.livingUniforms;
          const own = (material as THREE.ShaderMaterial | undefined)?.uniforms;
          for (const uniforms of [shared, own]) {
            const time = uniforms?.uTime?.value;
            if (typeof time === "number") values.push(time);
          }
          values.push(child.position.x, child.position.y, child.rotation.z, child.scale.x);
        });
        return values.join(",");
      };
      skin.update(3, 1);
      const at3 = times();
      skin.update(4.5, 1);
      expect(times(), id).not.toBe(at3);

      const geometries: THREE.BufferGeometry[] = [];
      skin.object.traverse(child => { if (child instanceof THREE.Mesh || child instanceof THREE.Points) geometries.push(child.geometry); });
      const spies = geometries.map(geometry => vi.spyOn(geometry, "dispose"));
      skin.dispose();
      expect(spies.every(spy => spy.mock.calls.length > 0), id).toBe(true);
    }
  });

  it("paint an X-ray's veins off the GPU, and say when they are ready", async () => {
    // A canvas that hands back a whole painting, as a real one would.
    const asked: unknown[] = [];
    const context = new Proxy({}, {
      get: (_target, name) =>
        name === "getImageData" ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(7) })
          : name === "createRadialGradient" || name === "createLinearGradient" ? () => ({ addColorStop() {} })
            : () => {},
      set: () => true,
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((...args: unknown[]) => {
      asked.push(args[1]);
      return context;
    }) as unknown as HTMLCanvasElement["getContext"]);

    const skin = buildLivingSkin("lv-xray-ice")!;
    const ready = skin.object.userData.ready as Promise<unknown>;
    expect(ready).toBeInstanceOf(Promise);
    let map: THREE.DataTexture | undefined;
    skin.object.traverse(child => {
      const material = (child as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (material?.map instanceof THREE.DataTexture) map = material.map;
    });
    expect(map).toBeDefined();
    await ready;
    // Painted whole, the way up a canvas texture was, and never by the GPU:
    // a GPU canvas held every frame of the app for seconds (veinPainting.ts).
    expect(map!.image.width).toBe(2048);
    expect(map!.image.height).toBe(512);
    expect(map!.flipY).toBe(true);
    expect(asked).toContainEqual({ willReadFrequently: true });
    // The next of the same colourway uses the same painting.
    const calls = asked.length;
    await buildLivingSkin("lv-xray-ice")!.object.userData.ready;
    expect(asked).toHaveLength(calls);
    disposeObject(skin.object);
  });

  it("an SEM fur: no threads above, cilia that part under a finger and stand where the scan ring cuts", () => {
    // Chi, 2026-12-08: 上方的長長的刺，改成短的會不斷動的絨毛 (纖毛波浪, 撥開, 掃描豎起, 毛尖閃光).
    for (const id of LIVING_SKIN_IDS.filter(id => livingFamily(id) === "sem")) {
      const skin = buildLivingSkin(id)!;
      // The threads were open cylinders seven units long, rising from her top.
      const tall: THREE.Object3D[] = [];
      skin.object.traverse(child => {
        const geometry = (child as THREE.Mesh).geometry;
        if (geometry instanceof THREE.CylinderGeometry && geometry.parameters.height > 2) tall.push(child);
      });
      expect(tall, id).toHaveLength(0);

      const materials = new Set<THREE.Material>();
      skin.object.traverse(child => { if (child instanceof THREE.InstancedMesh) materials.add(child.material as THREE.Material); });
      const cilia = [...materials].find(material => material.defines && "LV_CILIA" in material.defines)!;
      expect(cilia, id).toBeDefined();
      const uniforms = cilia.userData.livingUniforms as Record<string, { value: unknown }>;
      const level = (name: string) => uniforms[name].value as number;

      skin.update(3, 1);
      skin.touch!(new THREE.Ray(new THREE.Vector3(-1.6, 0, 5), new THREE.Vector3(0, 0, -1)));
      skin.update(3.2, 1);
      expect(level("uTouch"), id).toBeGreaterThan(0.9);
      expect((uniforms.uTouchO.value as THREE.Vector3).x, id).toBeCloseTo(-1.6);
      skin.touch!(null);
      skin.update(3.3, 1);
      skin.update(3.4, 1);
      skin.update(3.5, 1);
      skin.update(3.6, 1);
      skin.update(3.7, 1);
      skin.update(3.8, 1);
      expect(level("uTouch"), id).toBe(0);

      // A plane parked out of the way (no scan) is not the ring.
      cilia.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e5)];
      skin.update(3.9, 1);
      expect(level("uScanOn"), id).toBe(0);
      cilia.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.4)];
      skin.update(4, 1);
      expect(level("uScanOn"), id).toBeGreaterThan(0.9);
      expect((uniforms.uScan.value as THREE.Vector4).toArray().map(x => Math.round(x * 100) / 100), id).toEqual([0, -1, 0, 0.4]);
      skin.dispose();
    }
  });

  it("go on a rig in place of her shell, and come off leaving nothing", () => {
    canvas();
    const parts = {
      model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
      pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
    };
    const rig = createOutfitRig(parts);
    for (const id of ["lv-xray-mint", "lv-scan-abyss", "lv-iris-coral", "lv-sem-bone"]) {
      const added = rig.apply({ material: id });
      expect(added, id).toHaveLength(1);
      expect(added[0].name).toBe(`living-skin:${id}`);
      expect(rig.hasShellFinish()).toBe(true);
      rig.sync(1 / 60, false, 200);
      expect(parts.shellMaterial.visible, id).toBe(false);
    }
    // A retired skin still goes on, as the shell's own finish.
    rig.apply({ material: "jade" });
    expect(parts.model.children.filter(child => child.name.startsWith("living-skin:"))).toHaveLength(0);
    expect(parts.shellMaterial.visible).toBe(true);
    expect(rig.hasShellFinish()).toBe(true);
    rig.apply({});
    expect(parts.model.children).toHaveLength(0);
    expect(rig.hasShellFinish()).toBe(false);
    rig.dispose();
    parts.shellMaterial.dispose();
  });

  it("are not taken apart while their shaders compile", async () => {
    canvas();
    let finish!: () => void;
    const compiling = new Promise<void>(resolve => { finish = resolve; });
    const parts = {
      model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
      pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
    };
    const rig = createOutfitRig({ ...parts, settling: () => compiling });
    const [skin] = rig.apply({ material: "lv-sem-gold" });
    const geometries: THREE.BufferGeometry[] = [];
    skin.traverse(child => { if (child instanceof THREE.Mesh) geometries.push(child.geometry); });
    const spies = geometries.map(geometry => vi.spyOn(geometry, "dispose"));
    rig.apply({ material: "lv-iris-hazel" });
    expect(skin.parent).toBeNull();
    expect(spies.some(spy => spy.mock.calls.length > 0)).toBe(false);
    finish();
    await compiling;
    await Promise.resolve();
    expect(spies.every(spy => spy.mock.calls.length > 0)).toBe(true);
    rig.dispose();
    disposeObject(parts.model);
    parts.shellMaterial.dispose();
  });
});
