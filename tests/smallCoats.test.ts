// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { buildYumiActor } from "@/lib/yumi3d/actor";
import { bringPieceToLife } from "@/lib/yumi3d/livingPieces";
import { buildLivingSkin } from "@/lib/yumi3d/livingSkins";
import { buildThumbnailObject, createOutfitRig, disposeObject } from "@/lib/yumi3d/outfit";
import { coating } from "@/lib/yumi3d/realism";
import { BODY_ORDER, IN_MIRROR } from "@/lib/yumi3d/realism/layers";
import { HAIRS } from "@/lib/yumi3d/realism/light";
import { guestsFor } from "@/lib/yumi3d/skin/baked";
import FILES from "@/lib/yumi3d/skin/baked.json";
import { FRIENDSHIPS } from "@/lib/yumi3d/souls/friends";
import { loadSouls, SOUL_GROUPS } from "@/lib/yumi3d/souls/registry";
import { Bond } from "@/lib/yumi3d/souls/together";

/* The coats of what a piece's soul brings: a beret's mouse, a chipmunk under
   a cap, a gull on a scarf, and who goes between two friends (Chi,
   2026-12-27: 帽子裡的小動物; lib/yumi3d/realism, `coating` and tufts.ts).
   And that no coat is cut off where it lies over her. */

/** Who has one, by the skins that are made ahead for them. */
const GUESTS = Object.keys(FILES).filter(name => name.startsWith("guest-")).map(name => name.slice(6, -2));
const TRAVELLERS = new Map(FRIENDSHIPS.flatMap(pair => ("who" in pair && pair.who ? [[pair.who as string, pair] as const] : [])));
const GOERS = GUESTS.filter(who => TRAVELLERS.has(who));
const PIECES = GUESTS.filter(who => !TRAVELLERS.has(who));

/** A page's canvas that takes everything and draws nothing. (What is mocked is put back after each test.) */
function canvases() {
  const nothing: unknown = new Proxy(() => nothing, { get: (_, key) => (key === "data" ? new Uint8ClampedArray(4 * 512 * 512) : key === "width" ? 10 : nothing), set: () => true, apply: () => nothing });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => nothing) as never);
}

beforeAll(async () => {
  canvases();
  vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync(`public${String(url).split("?")[0]}`)));
  await loadSouls(Object.values(SOUL_GROUPS).flat());
  await guestsFor(GOERS);
}, 60_000);

const meshes = (root: THREE.Object3D) => {
  const found: THREE.Mesh[] = [];
  root.traverse(child => { if (child instanceof THREE.Mesh) found.push(child); });
  return found;
};
const count = (root: THREE.Object3D) => { let n = 0; root.traverse(() => { n += 1; }); return n; };
const coats = (root: THREE.Object3D) => meshes(root).filter(mesh => mesh.name === HAIRS && mesh.parent?.name === "skin");
const lit = (mesh: THREE.Mesh) => !Array.isArray(mesh.material) && mesh.material.customProgramCacheKey().includes("-lit-");
/** What a soul brought, the whole of it: the uppermost that is named for it. */
const brought = (mesh: THREE.Object3D) => { let top = mesh; for (let up: THREE.Object3D | null = mesh; up; up = up.parent) if (up.name.startsWith("life-")) top = up; return top; };

/** A piece on all of her, as she wears it. */
function worn(id: string) {
  canvases();
  const actor = buildYumiActor(), her = new THREE.Group().add(actor.model), rig = createOutfitRig(actor), before = count(her);
  rig.apply({ [shopItem(id)!.slot]: id } as YumiOutfit);
  her.updateMatrixWorld(true);
  return { rig, her, before };
}

/** As many as it may have and enough to be a coat; its skin's own, gone when it is; nothing a finger or her floor's mirror meets. */
function holds(coat: THREE.Mesh) {
  const cards = coat.geometry, many = cards.attributes.hairAt.count / 4;
  expect(many).toBeGreaterThan(250);
  expect(many).toBeLessThanOrEqual(2_600);
  expect(Object.keys(cards.attributes).length).toBeLessThanOrEqual(16);
  expect((coat.parent as THREE.Mesh).geometry.index!.count / 3).toBeLessThanOrEqual(2_700);
  const mirror = new THREE.Layers();
  expect(coat.layers.test(mirror)).toBe(true);
  mirror.enable(IN_MIRROR);
  expect(coat.layers.test(mirror)).toBe(false);
  // Drawn over its own skin, and that after her.
  expect(coat.renderOrder).toBeGreaterThan((coat.parent as THREE.Mesh).renderOrder);
}

/** How many eyes were looked at: a check that finds none says nothing. */
let eyesSeen = 0;
/** Looked at from in front of each of its eyes, no piece of its coat lies over the middle of it. (Some grow inside the ball, where it sits in the skin: it hides them.) */
function noneOverAnEye(coat: THREE.Mesh) {
  const root = brought(coat), eyes = meshes(root).filter(mesh => ["eye", "iris"].includes((mesh.material as THREE.Material).userData?.real?.skin?.kind));
  const { hairAt, hairOut, hairWay } = coat.geometry.attributes, { uniforms: { uMid, uHalf, uLongest }, defines } = coat.material as THREE.ShaderMaterial;
  // How much nearer the reader one is drawn than it lies: most where it leans away from them (`NEARER` in tufts.ts).
  const [aslant, facing] = String(defines!.NEARER).split(",").map(Number);
  expect(aslant).toBeGreaterThan(0);
  root.updateMatrixWorld(true);
  const scale = coat.matrixWorld.getMaxScaleOnAxis(), at = new THREE.Vector3(), up = new THREE.Vector3(), way = new THREE.Vector3(), looks = new THREE.Vector3();
  for (const one of eyes) {
    one.geometry.computeBoundingSphere();
    const { center, radius } = one.geometry.boundingSphere!.clone().applyMatrix4(one.matrixWorld);
    eyesSeen += 1;
    looks.set(0, 0, 1).transformDirection(one.matrixWorld);
    let over = 0;
    for (let i = 0; i < hairAt.count; i += 1) {
      const long = hairAt.getW(i) * uLongest.value * scale;
      up.fromBufferAttribute(hairOut, i).transformDirection(coat.matrixWorld);
      way.fromBufferAttribute(hairWay, i).transformDirection(coat.matrixWorld);
      const nearer = long * THREE.MathUtils.lerp(aslant, facing, THREE.MathUtils.clamp(up.dot(looks), 0, 1));
      // (From its root to where it is drawn out to nothing.)
      over += [-0.5, 0, 0.4, 0.7].some(s => {
        at.fromBufferAttribute(hairAt, i).multiply(uHalf.value).add(uMid.value).applyMatrix4(coat.matrixWorld).addScaledVector(up, long * 0.16).addScaledVector(way, long * s).sub(center);
        const out = at.dot(looks), aside = Math.sqrt(Math.max(0, at.lengthSq() - out * out));
        return aside < radius * 0.36 && out + nearer > Math.sqrt(radius * radius - aside * aside);
      }) ? 1 : 0;
    }
    expect(over).toBe(0);
  }
}

describe("the small animals a piece brings", () => {
  it("are all known by the skins made for them", () => {
    expect(PIECES.length).toBeGreaterThanOrEqual(20);
    expect(GOERS.sort()).toEqual(["bat", "gull", "mouse", "paw", "pigeon"]);
  });

  it.each(PIECES)("%s: has a coat, a light of its own, and leaves nothing on her", id => {
    const { rig, her, before } = worn(id), found = coats(her);
    expect(found.length).toBeGreaterThan(0);
    for (const coat of found) {
      holds(coat);
      noneOverAnEye(coat);
      const root = brought(coat);
      // Out of sight until its soul brings it out.
      let hidden = false;
      for (let up: THREE.Object3D | null = coat; up; up = up.parent) hidden ||= !up.visible;
      expect(hidden, "hidden at rest").toBe(true);
      // Its light is worked out for it alone: nobody else is drawn with what it is drawn with.
      const own = new Set(meshes(root).filter(lit).map(mesh => mesh.material));
      expect(own.size).toBeGreaterThan(0);
      for (const mesh of meshes(her)) if (lit(mesh) && !found.some(other => brought(other) === brought(mesh))) expect(own.has(mesh.material as THREE.Material), mesh.name).toBe(false);
    }
    const gone = new Set<string>();
    for (const mesh of found) for (const one of [mesh.geometry, mesh.material as THREE.Material]) (one as THREE.EventDispatcher<{ dispose: object }>).addEventListener("dispose", () => gone.add(one.uuid));
    rig.apply({});
    expect(count(her)).toBe(before);
    for (const mesh of found) for (const one of [mesh.geometry, mesh.material as THREE.Material]) expect(gone.has(one.uuid)).toBe(true);
    rig.dispose();
  }, 30_000);

  it("were looked in the eye", () => { expect(eyesSeen).toBeGreaterThanOrEqual(24); });

  it.each(GOERS)("%s, who goes between two friends, has one too", who => {
    canvases();
    const bond = new Bond(TRAVELLERS.get(who)!, [new THREE.Color(), new THREE.Color()], { arrive() {}, hush() {} });
    for (const step of coating(bond.brought)) void step;
    const found = coats(bond.root);
    expect(found.length).toBeGreaterThan(0);
    found.forEach(holds);
  }, 30_000);

  it("are cut by the ring that puts a piece on in the shop, coat and all", () => {
    canvases();
    const plane = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e5)], bond = new Bond(TRAVELLERS.get("mouse")!, [new THREE.Color(), new THREE.Color()], { arrive() {}, hush() {} });
    for (const root of bond.brought) for (const mesh of meshes(root)) (mesh.material as THREE.Material).clippingPlanes = plane;
    for (const step of coating(bond.brought)) void step;
    for (const coat of coats(bond.root)) {
      expect((coat.material as THREE.Material).clippingPlanes).toBe(plane);
      expect(((coat.parent as THREE.Mesh).material as THREE.Material).clippingPlanes).toBe(plane);
      // (A shader of one's own is only cut if it asks to be.)
      expect((coat.material as THREE.ShaderMaterial).clipping).toBe(true);
      for (const chunk of ["clipping_planes_pars_vertex", "clipping_planes_vertex"]) expect((coat.material as THREE.ShaderMaterial).vertexShader).toContain(chunk);
      for (const chunk of ["clipping_planes_pars_fragment", "clipping_planes_fragment"]) expect((coat.material as THREE.ShaderMaterial).fragmentShader).toContain(chunk);
    }
  });
});

describe("while its coat is being made", () => {
  /** Its page has a frame each time: whoever is not ready yet must be in none of them. */
  function unseen(all: readonly THREE.Object3D[]) {
    let frames = 0;
    for (const work = coating(all); !work.next().done; frames += 1) for (const one of all) expect(one.visible, `frame ${frames}`).toBe(false);
    for (const one of all) expect(one.visible).toBe(false);
    expect(frames).toBeGreaterThan(3);
  }

  // (A bare one stood there for a dozen frames each time a page was opened, its soul coming after its piece.)
  it.each(PIECES)("nobody sees who is in %s", id => {
    canvases();
    const piece = buildThumbnailObject(id)!, holder = new THREE.Group().add(piece), life = bringPieceToLife(id, [piece])!;
    unseen(life.brought);
    expect(coats(holder).length).toBeGreaterThan(0);
    disposeObject(holder);
  }, 30_000);

  it.each(GOERS)("nor %s, who goes between two friends", who => {
    canvases();
    const bond = new Bond(TRAVELLERS.get(who)!, [new THREE.Color(), new THREE.Color()], { arrive() {}, hush() {} });
    unseen(bond.brought);
    expect(coats(bond.root).length).toBeGreaterThan(0);
  }, 30_000);
});

describe("what lies over her", () => {
  /** Which list three.js puts a thing in, and where: all that is `transparent` comes after all that is not, and then the order of the group it is in goes before its own (WebGLRenderLists). */
  const drawnAt = (mesh: THREE.Mesh) => {
    let group: THREE.Object3D | null = mesh.parent;
    while (group && !(group instanceof THREE.Group)) group = group.parent;
    return ((mesh.material as THREE.Material).transparent ? 1e6 : 0) + (group?.renderOrder ?? 0) * 1e3 + mesh.renderOrder;
  };

  it.each([undefined, "amber-glass", "lv-xray-mint", "lv-sem-frost", "lv-iris-hazel", "lv-scan-sonar"])("is drawn after her body (%s), or every hair past its animal's edge would be painted over", skin => {
    canvases();
    const actor = buildYumiActor(), her = new THREE.Group().add(actor.model), rig = createOutfitRig(actor), bare = new Set(meshes(her));
    rig.apply({ head: "orbital-beanie", ...(skin ? { material: skin } : {}) } as YumiOutfit);
    her.updateMatrixWorld(true);
    const living: THREE.Object3D[] = [];
    her.traverse(child => { if (child.name.startsWith("living-skin:")) living.push(child); });
    expect(living).toHaveLength(skin?.startsWith("lv-") ? 1 : 0);
    // What hides what is behind it: her own, and a living skin's that is not clear.
    const body = [...bare, ...living.flatMap(meshes)].filter(mesh => { const m = mesh.material as THREE.Material; return m.visible && m.depthWrite; });
    const over = meshes(her).filter(mesh => mesh.name === HAIRS);
    expect(body.length).toBeGreaterThan(3);
    expect(over.length).toBeGreaterThan(0);
    // (An X-ray's body is clear all through, and so are the frost's drops: what is clear comes after, and lets what is over it show.)
    const solid = body.filter(mesh => bare.has(mesh) || (!skin!.includes("xray") && (mesh.material as THREE.Material).opacity === 1));
    expect(solid.length).toBeGreaterThan(3);
    expect(Math.max(...solid.map(drawnAt))).toBeLessThan(Math.min(...over.map(drawnAt)));
    if (!skin) expect(Math.max(...body.map(mesh => mesh.renderOrder))).toBe(BODY_ORDER);
    rig.dispose();
  }, 30_000);

  it.each(["lv-scan-abyss", "lv-scan-ember", "lv-scan-sonar", "lv-scan-gilt"])("nor are the marks that track %s painted over by it (they were, since the day it was made)", id => {
    canvases();
    const root = buildLivingSkin(id)!.object, all = meshes(new THREE.Group().add(root)), marks = all.filter(mesh => "aTrack" in mesh.geometry.attributes);
    expect(marks).toHaveLength(1);
    expect(all.length).toBeGreaterThan(5);
    for (const one of all) if (one !== marks[0]) expect(drawnAt(one)).toBeLessThan(drawnAt(marks[0]));
  });
});
