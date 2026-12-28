// @vitest-environment jsdom
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import * as THREE from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { COMPANION_ITEMS, HATCHLING_ITEMS, isLittleOne } from "@/lib/shop/companionCollection";
import { SHOP_ITEMS, shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { hasForm } from "@/lib/yumi3d/forms";
import { buildCreature, createOutfitRig } from "@/lib/yumi3d/outfit";
import { coating } from "@/lib/yumi3d/realism";
import { bake, thinWith } from "@/lib/yumi3d/skin";
import { bakedName, guestOf, keepBaked } from "@/lib/yumi3d/skin/baked";
import { pack, unpack, type BakedSkin } from "@/lib/yumi3d/skin/bakedFormat";
import FILES from "@/lib/yumi3d/skin/baked.json";
import { simplifier } from "@/lib/yumi3d/skin/simplify";
import { FRIENDSHIPS } from "@/lib/yumi3d/souls/friends";
import { hasSoul, loadAllSouls } from "@/lib/yumi3d/souls/registry";
import { Bond } from "@/lib/yumi3d/souls/together";
import { tellSouls } from "@/lib/yumi3d/souls/world";

/* =========================================================
   Skins made ahead of time (lib/yumi3d/skin/baked.ts; Chi, 2026-12-15:
   寵物身體事先做好).

   Every form is built here as she wears it, its skin worked out, and the
   file in public/skins/ held to it. A builder that changes a form fails
   this until they are written again:

     UPDATE_SKINS=1 npx vitest run tests/yumiBakedSkins.test.ts

   `SKINS_OF=pal-fox` with it writes that one's only, and leaves the rest as
   they are (quicker, while one is being worked on). Without `UPDATE_SKINS` it
   holds only that one to its file: all of them take minutes, a third of them
   each in three of these at once a third of that.

   And the small animals souls bring (realism/, `coating`; `guestOf`): by the
   piece they live in (`beret`), or by who goes between two friends
   (`mouse`). `SKINS_OF` takes either.
   ========================================================= */

const DIR = join(process.cwd(), "public/skins");
const TABLE = join(process.cwd(), "lib/yumi3d/skin/baked.json");
const files = FILES as Record<string, string>;
const WRITE = process.env.UPDATE_SKINS === "1";
const ONLY = process.env.SKINS_OF?.split(",");

const FORMS = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].filter(item => isLittleOne(item.id))
  .filter(item => !ONLY || ONLY.includes(item.id))
  .flatMap(item => [0, 1, 2, 3, 4].filter(stage => !stage || hasForm(item.id, stage)).map(stage => ({ id: item.id, stage, name: bakedName(item.id, stage) })));
/** Every piece with a soul of its own, and everyone who goes between two friends: most bring nothing with a coat, and have no file. */
const GUESTS = [
  ...SHOP_ITEMS.filter(item => hasSoul(item.id) && !isLittleOne(item.id)).map(item => ({ who: item.id, skins: () => worn(item.id, 0) })),
  ...[...new Map(FRIENDSHIPS.flatMap(pair => ("who" in pair && pair.who ? [[pair.who, pair] as const] : [])))].map(([who, pair]) => ({ who: who as string, skins: () => {
    const bond = new Bond(pair, [new THREE.Color(), new THREE.Color()], { arrive() {}, hush() {} });
    for (const _ of coating(bond.brought)) void _;
    return { rig: { dispose() {} }, skins: skinsIn(bond.root), model: bond.root };
  } })),
].filter(({ who }) => !ONLY || ONLY.includes(who)).map(one => ({ ...one, name: bakedName(guestOf(one.who), 0) }));

const skinsIn = (...roots: THREE.Object3D[]) => {
  const skins: THREE.SkinnedMesh[] = [];
  for (const root of roots) root.traverse(object => { if (object.name === "skin") skins.push(object as THREE.SkinnedMesh); });
  return skins;
};

/** Puts a form on a bare rig, as she wears it, and hands over its skins. */
function worn(id: string, stage: number) {
  const parts = {
    model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
    pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
  } as unknown as Parameters<typeof createOutfitRig>[0];
  tellSouls({ grown: { [id]: stage } });
  const rig = createOutfitRig(parts);
  rig.apply({ [shopItem(id)!.slot]: id } as YumiOutfit);
  return { rig, skins: skinsIn(parts.model, parts.eyeGroup, parts.lookGroup), model: parts.model };
}

const made = new Map<string, BakedSkin[]>();
function keep(name: string, skins: readonly THREE.SkinnedMesh[]) {
  const baked = skins.map(bake).filter(one => one !== null);
  made.set(name, baked.filter((one, i) => baked.findIndex(other => other.parts === one.parts) === i).map(one => structuredClone(one)));
}

/** Painted pieces ask for a canvas (and what is mocked is put back after each test). */
function canvases() {
  const context: unknown = new Proxy({}, {
    get: (_target, name) => name === "createRadialGradient" || name === "createLinearGradient" ? () => ({ addColorStop() {} })
      : name === "getImageData" || name === "createImageData" ? () => ({ data: new Uint8ClampedArray(4) })
        : name === "measureText" ? () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) : () => {},
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as CanvasRenderingContext2D);
}

beforeAll(async () => {
  canvases();
  await loadAllSouls();
  thinWith(await simplifier());
  for (const { id, stage, name } of FORMS) {
    const { rig, skins } = worn(id, stage);
    // Standing by itself, in its evolution, it may hold itself another way (forms/stand.ts): a skin of its own.
    buildCreature(id, stage)!.traverse(object => { if (object.name === "skin") skins.push(object as THREE.SkinnedMesh); });
    keep(name, skins);
    rig.dispose();
  }
  tellSouls({ grown: {} });
  for (const { name, skins: build } of GUESTS) {
    const { rig, skins } = build();
    keep(name, skins);
    rig.dispose();
  }
  if (!WRITE) return;
  mkdirSync(DIR, { recursive: true });
  const table: Record<string, string> = ONLY ? Object.fromEntries(Object.entries(files).filter(([name]) => !made.has(name))) : {};
  const kept = new Set<string>(Object.entries(table).map(([name, hash]) => `${name}.${hash}.bin`));
  for (const [name, skins] of [...made].sort(([a], [b]) => a.localeCompare(b))) {
    if (!skins.length) continue;
    const bytes = gzipSync(pack(skins), { level: 9 });
    table[name] = createHash("sha256").update(pack(skins)).digest("hex").slice(0, 10);
    kept.add(`${name}.${table[name]}.bin`);
    writeFileSync(join(DIR, `${name}.${table[name]}.bin`), bytes);
  }
  for (const file of readdirSync(DIR)) if (!kept.has(file)) rmSync(join(DIR, file));
  writeFileSync(TABLE, `${JSON.stringify(Object.fromEntries(Object.entries(table).sort(([a], [b]) => a.localeCompare(b))), null, 1)}\n`);
  for (const key of Object.keys(files)) delete files[key];
  Object.assign(files, table);
}, 400_000);

afterAll(() => { thinWith(null); tellSouls({ grown: {} }); vi.restoreAllMocks(); });

const opened = (name: string) => {
  const bytes = gunzipSync(readFileSync(join(DIR, `${name}.${files[name]}.bin`)));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

/**
 * How far one skin's points lie from the other's surface, either way round, at
 * most, as a share of its size. Where two thinnings are equally good, the last
 * bit of a number chooses between them, and that bit is not the same on every
 * machine (2026-12-15: one phoenix of ninety-five came out with other points
 * on GitHub's than on a Mac, on the same surface).
 */
function apart(a: BakedSkin, b: BakedSkin): number {
  const size = Array.from(b.positions).reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  const p = new THREE.Vector3(), on = new THREE.Vector3(), triangle = new THREE.Triangle();
  const from = (one: BakedSkin, other: BakedSkin) => {
    let most = 0;
    for (let v = 0; v < one.positions.length / 3; v += 41) {
      p.fromArray(one.positions as unknown as number[], v * 3);
      let near = Infinity;
      for (let i = 0; i < other.indices.length; i += 3) {
        const corner = other.indices[i] * 3;
        // Nowhere near it: a triangle is never this big.
        if (Math.abs(other.positions[corner] - p.x) > size * 0.3 || Math.abs(other.positions[corner + 1] - p.y) > size * 0.3) continue;
        triangle.a.fromArray(other.positions as unknown as number[], corner);
        triangle.b.fromArray(other.positions as unknown as number[], other.indices[i + 1] * 3);
        triangle.c.fromArray(other.positions as unknown as number[], other.indices[i + 2] * 3);
        near = Math.min(near, triangle.closestPointToPoint(p, on).distanceToSquared(p));
      }
      most = Math.max(most, Math.sqrt(near));
    }
    return most / size;
  };
  return Math.max(from(a, b), from(b, a));
}
/** The same skin, point for point. */
function exactly(one: BakedSkin, now: BakedSkin): boolean {
  if (one.parts !== now.parts || one.positions.length !== now.positions.length || one.indices.length !== now.indices.length || one.coat !== now.coat || !!one.keep !== !!now.keep) return false;
  if (JSON.stringify([one.bones, one.sources]) !== JSON.stringify([now.bones, now.sources])) return false;
  const far = (a: ArrayLike<number>, b: ArrayLike<number>) => { let most = 0; for (let k = 0; k < a.length; k += 1) most = Math.max(most, Math.abs(a[k] - b[k])); return most; };
  const size = now.positions.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  return far(one.positions, now.positions) < size * 1e-3 && far(one.normals, now.normals) < 2e-3
    && far(one.colours, now.colours) < 4e-3 && far(one.flows, now.flows) < 9e-3 && far(one.skinWeight, now.skinWeight) < 1.2e-2
    && far(one.indices, now.indices) === 0 && far(one.skinIndex, now.skinIndex) === 0 && (!one.keep || far(one.keep, now.keep!) < 4e-3);
}
/** The same skin, cut into other triangles: good enough on GitHub's machine. Where they are made they are held to every point. */
const alike = (a: BakedSkin, b: BakedSkin) =>
  !!process.env.CI && a.parts === b.parts && a.coat === b.coat && !!a.keep === !!b.keep && JSON.stringify([a.bones, a.sources]) === JSON.stringify([b.bones, b.sources])
  && Math.abs(a.indices.length - b.indices.length) < b.indices.length * 0.02 && apart(a, b) < 0.02;

// With nothing at all to run, vitest would not even make them.
it.runIf(!!ONLY && WRITE)("writes the ones asked for", () => {
  expect(made.size).toBeGreaterThan(0);
  for (const [name, skins] of made) if (skins.length) expect(files[name], name).toBeTruthy();
});

describe.skipIf(!!ONLY && WRITE)("skins made ahead", () => {
  it.skipIf(!!ONLY)("are there for every form that has one, and nothing else is", () => {
    expect(FORMS.length).toBe(95);
    expect(Object.keys(files).sort()).toEqual([...made].filter(([, skins]) => skins.length).map(([name]) => name).sort());
    expect(readdirSync(DIR).sort()).toEqual(Object.entries(files).map(([name, hash]) => `${name}.${hash}.bin`).sort());
  });

  it("are what each form's builder makes (else: UPDATE_SKINS=1 npx vitest run tests/yumiBakedSkins.test.ts)", () => {
    const stale: string[] = [];
    for (const [name, skins] of made) {
      if (!skins.length) continue;
      if (!files[name]) { stale.push(name); continue; }
      const kept = unpack(opened(name));
      if (kept.length === skins.length && kept.every((one, i) => exactly(one, skins[i]) || alike(one, skins[i]))) continue;
      stale.push(name);
    }
    expect(stale).toEqual([]);
  });

  it("are small enough to send for on a phone", () => {
    for (const name of Object.keys(files)) expect(readFileSync(join(DIR, `${name}.${files[name]}.bin`)).length, name).toBeLessThan(160_000);
  });

  it("go on the parts they were made of, on her and standing by itself, and nothing is worked out again", () => {
    canvases();
    for (const name of Object.keys(files)) keepBaked(name, unpack(opened(name)));
    const worked: string[] = [];
    for (const { name, skins: build } of GUESTS) {
      if (!files[name]) continue;
      const { rig, skins } = build();
      if (!skins.length || skins.some(skin => bake(skin) !== null)) worked.push(name);
      rig.dispose();
    }
    for (const { id, stage, name } of FORMS) {
      if (!files[name]) continue;
      const { rig, skins, model } = worn(id, stage);
      // One put on from a file has nothing to hand over.
      if (!skins.length || skins.some(skin => bake(skin) !== null)) worked.push(`${name} worn`);
      model.updateMatrixWorld(true);
      skins.forEach((skin, i) => {
        // It rests where the one worked out does.
        skin.skeleton.update();
        const p = new THREE.Vector3(), was = made.get(name)![i];
        // Other triangles of the same surface (`alike`): each of its points has no other to be held to.
        if (!exactly(unpack(opened(name))[i], was)) return;
        let most = 0;
        for (let v = 0; v < skin.geometry.attributes.position.count; v += 53) {
          p.fromBufferAttribute(skin.geometry.attributes.position as THREE.BufferAttribute, v);
          most = Math.max(most, Math.hypot(p.x - was.positions[v * 3], p.y - was.positions[v * 3 + 1], p.z - was.positions[v * 3 + 2]));
        }
        expect(most, name).toBeLessThan(0.002);
      });
      rig.dispose();
      const alone = buildCreature(id, stage)!;
      alone.traverse(object => { if (object.name === "skin" && bake(object as THREE.SkinnedMesh) !== null) worked.push(`${name} alone`); });
    }
    expect(worked).toEqual([]);
  }, 120_000);
});
