// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { elementalIds } from "@/lib/shop/elements";
import { buildCreature } from "@/lib/yumi3d/outfit";
import { BODY_ORDER, IN_MIRROR } from "@/lib/yumi3d/realism/layers";
import { HAIRS } from "@/lib/yumi3d/realism/light";
import { loadSkin } from "@/lib/yumi3d/skin/baked";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";

/* The other fifteen little ones (the four furry ones are petLight.test.ts):
   the light of their own that they all have, the lamb's wool and the three
   birds' feathers (lib/yumi3d/realism, tufts.ts; Chi, 2026-12-27: 小羊的羊毛,
   三隻鳥的羽毛, 其他十五隻寵物的光影). */

const FURRY = ["pal-fox", "pal-red-panda", "hatch-forest-fawn", "pal-bat"];
const OTHERS = elementalIds().filter(id => !FURRY.includes(id));
/** Whose coat is of pieces laid on it. */
const TUFTED = ["hatch-cloud-lamb", "hatch-phoenix", "hatch-parrot", "pal-hummingbird"];
/** Whose long feathers end softly (souls/birdShape.ts). */
const WINGED = ["hatch-phoenix", "hatch-parrot", "pal-hummingbird"];
/** A jar of fireflies and a jellyfish that is all bell: no skin to work a light out from, and as they were. */
const BARE = ["pal-firefly-jar 0", "pal-jellyfish 0"];
const FORMS = OTHERS.flatMap(id => [0, 1, 2, 3, 4].map(stage => [id, stage] as const));

beforeAll(async () => {
  const nothing: unknown = new Proxy(() => nothing, { get: (_, key) => (key === "data" ? new Uint8ClampedArray(4 * 512 * 512) : key === "width" ? 10 : nothing), set: () => true, apply: () => nothing });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => nothing) as never);
  vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync(`public${String(url).split("?")[0]}`)));
  await loadAllSouls();
  await Promise.all(FORMS.map(([id, stage]) => loadSkin(id, stage as 0)));
}, 60_000);

const meshes = (root: THREE.Object3D) => {
  const found: THREE.Mesh[] = [];
  root.traverse(child => { if (child instanceof THREE.Mesh) found.push(child); });
  return found;
};
const one = (mesh: THREE.Mesh) => mesh.material as THREE.MeshStandardMaterial;
const kindOf = (mesh: THREE.Mesh) => (one(mesh).userData?.real as { skin?: { kind?: string } } | undefined)?.skin?.kind;
const isLit = (mesh: THREE.Mesh) => !Array.isArray(mesh.material) && one(mesh).customProgramCacheKey().includes("-lit-");
/** How many cards of a coat are drawn: six corners of its faces each. */
const drawnOf = (cards: THREE.BufferGeometry) => Math.min(cards.drawRange.count, cards.index!.count) / 6;

/** Each form is built once, and everything is asked of it. */
const built = new Map<string, THREE.Object3D>();
const creature = (id: string, stage: number) => {
  const key = `${id} ${stage}`, made = built.get(key) ?? buildCreature(id, stage)!;
  built.set(key, made);
  made.updateMatrixWorld(true);
  return made;
};
afterAll(() => built.clear());

it("are fifteen", () => { expect(OTHERS).toHaveLength(15); });

describe.each(FORMS)("%s in form %i", (id, stage) => {
  it("is lit by itself, all of it but its eyes", () => {
    const parts = meshes(creature(id, stage)).filter(mesh => mesh.layers.mask !== 0 && !Array.isArray(mesh.material)), lit = parts.filter(isLit);
    if (BARE.includes(`${id} ${stage}`)) { expect(lit).toHaveLength(0); return; }
    expect(lit.length).toBeGreaterThan(0);
    const dark = parts.filter(mesh => one(mesh).isMeshStandardMaterial && !(mesh instanceof THREE.InstancedMesh) && !isLit(mesh));
    expect(dark.map(mesh => `${mesh.name} ${kindOf(mesh)}`).filter(name => !name.endsWith("glass-eye"))).toEqual([]);
    for (const mesh of parts) if (kindOf(mesh) === "glass-eye") expect(isLit(mesh)).toBe(false);
  }, 30_000);

  it("has a coat of pieces if it is a lamb or a bird, and only then", () => {
    const coats = meshes(creature(id, stage)).filter(mesh => mesh.name === HAIRS);
    if (!TUFTED.includes(id)) { expect(coats).toHaveLength(0); return; }
    expect(coats.length).toBeGreaterThan(0);
    let many = 0;
    for (const coat of coats) {
      const cards = coat.geometry, { hairAt, position } = cards.attributes;
      many += drawnOf(cards);
      // One plain mesh, four points a card: dealt out as instances they were half as dear again.
      expect(cards).not.toBeInstanceOf(THREE.InstancedBufferGeometry);
      expect(cards.index!.count).toBe((hairAt.count / 4) * 6);
      for (const i of [0, 1, 2, 3].map(corner => hairAt.count - 4 + corner)) {
        expect([hairAt.getX(i), hairAt.getY(i), hairAt.getZ(i), hairAt.getW(i)]).toEqual([hairAt.getX(hairAt.count - 1), hairAt.getY(hairAt.count - 1), hairAt.getZ(hairAt.count - 1), hairAt.getW(hairAt.count - 1)]);
        expect([position.getX(i), position.getY(i)]).toEqual([i % 2 ? 1 : -1, i % 4 > 1 ? 1 : -1]);
      }
      expect(Object.keys(cards.attributes).length).toBeLessThanOrEqual(16);
      // Its skin's own, so whatever lets go of one lets go of the other; drawn after it, and in the mirror not at all.
      let up: THREE.Object3D | null = coat.parent;
      while (up && up.name !== "skin") up = up.parent;
      expect(up).toBeTruthy();
      expect(coat.renderOrder).toBeGreaterThan((up as THREE.Mesh).renderOrder);
      const mirror = new THREE.Layers();
      expect(coat.layers.test(mirror)).toBe(true);
      mirror.enable(IN_MIRROR);
      expect(coat.layers.test(mirror)).toBe(false);
    }
    expect(many).toBeGreaterThan(400);
    expect(many).toBeLessThanOrEqual(5_200);
  }, 30_000);

  /* The page showed through the edge of every feather, a pale line by day, and her floor's mirror lit it up (layers.ts, `wholeEdges`). */
  it("has what ends softly made whole, once, after all that is solid and before her body", () => {
    const root = creature(id, stage), all = meshes(root).filter(mesh => mesh.layers.mask !== 0 && !Array.isArray(mesh.material));
    const soft = all.filter(mesh => one(mesh).alphaToCoverage), whole = all.filter(mesh => mesh.name === "life-whole-edges");
    expect(soft.length > 0).toBe(WINGED.includes(id));
    expect(whole).toHaveLength(soft.length ? 1 : 0);
    for (const mesh of whole) {
      for (const edge of soft) expect(edge.renderOrder).toBeLessThan(mesh.renderOrder);
      expect(mesh.renderOrder).toBeLessThan(BODY_ORDER);
      // Of what is there only the alpha, of what is not there nothing, and nothing is hidden by it.
      const { blending, blendSrc, blendDst, blendSrcAlpha, blendDstAlpha, depthFunc, depthTest, depthWrite, transparent } = one(mesh);
      expect({ blending, blendSrc, blendDst, blendSrcAlpha, blendDstAlpha, depthFunc, depthTest, depthWrite, transparent }).toEqual({
        blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor,
        depthFunc: THREE.GreaterDepth, depthTest: true, depthWrite: false, transparent: false,
      });
      // Over all that ends softly, with room for a wing to open, and no wider: over the whole picture it was dear.
      const middle = new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, 0).applyMatrix4(mesh.matrixWorld), at = new THREE.Vector3();
      const wide = (mesh.material as THREE.ShaderMaterial).uniforms.uFar.value * new THREE.Vector3().setFromMatrixScale(mesh.matrixWorld).x;
      let reach = 0;
      for (const edge of soft) for (let i = 0; i < edge.geometry.attributes.position.count; i += 1) reach = Math.max(reach, edge.getVertexPosition(i, at).applyMatrix4(edge.matrixWorld).distanceTo(middle));
      expect(wide / reach).toBeGreaterThan(1.9);
      expect(wide / reach).toBeLessThan(4);
      // Whatever measures the animal finds it no bigger for it.
      const own = new THREE.Box3().setFromObject(mesh), skin = new THREE.Box3().setFromObject(meshes(root).find(part => part.name === "skin")!);
      expect(skin.containsBox(own)).toBe(true);
    }
  }, 30_000);
});

describe.each(FORMS.filter(([id]) => TUFTED.includes(id)))("the coat of %s in form %i", (id, stage) => {
  it("lies over neither eye", () => {
    const root = creature(id, stage), eyes = meshes(root).filter(mesh => kindOf(mesh) === "glass-eye");
    expect(eyes).toHaveLength(2);
    const at = new THREE.Vector3(), up = new THREE.Vector3(), way = new THREE.Vector3(), looks = new THREE.Vector3();
    for (const coat of meshes(root).filter(mesh => mesh.name === HAIRS)) {
      const { hairAt, hairOut, hairWay } = coat.geometry.attributes, { uniforms: { uMid, uHalf, uLongest }, defines } = coat.material as THREE.ShaderMaterial, scale = coat.matrixWorld.getMaxScaleOnAxis();
      const [aslant, facing] = String(defines!.NEARER).split(",").map(Number);
      for (const eye of eyes) {
        eye.geometry.computeBoundingSphere();
        const { center, radius } = eye.geometry.boundingSphere!.clone().applyMatrix4(eye.matrixWorld);
        looks.set(0, 0, 1).transformDirection(eye.matrixWorld);
        let over = 0;
        for (let i = 0; i < hairAt.count; i += 4) {
          const long = hairAt.getW(i) * uLongest.value * scale;
          up.fromBufferAttribute(hairOut, i).transformDirection(coat.matrixWorld);
          way.fromBufferAttribute(hairWay, i).transformDirection(coat.matrixWorld);
          const nearer = long * THREE.MathUtils.lerp(aslant, facing, THREE.MathUtils.clamp(up.dot(looks), 0, 1));
          over += [-0.5, 0, 0.4, 0.7].some(s => {
            at.fromBufferAttribute(hairAt, i).multiply(uHalf.value).add(uMid.value).applyMatrix4(coat.matrixWorld).addScaledVector(up, long * 0.16).addScaledVector(way, long * s).sub(center);
            const out = at.dot(looks), aside = Math.sqrt(Math.max(0, at.lengthSq() - out * out));
            return out > 0 && out < radius * 4 && aside < radius * 0.36 && out + nearer > Math.sqrt(radius * radius - aside * aside);
          }) ? 1 : 0;
        }
        expect(over).toBe(0);
      }
    }
  }, 30_000);

  it("is less from afar", () => {
    const root = creature(id, stage), scene = new THREE.Scene().add(root), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0, 6);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld(true);
    const [coat] = meshes(root).filter(mesh => mesh.name === HAIRS), cards = coat.geometry;
    const drawn = (high: number) => {
      const renderer = { info: { render: { frame: high } }, getCurrentViewport: (to: THREE.Vector4) => to.set(0, 0, high, high) } as unknown as THREE.WebGLRenderer;
      coat.onBeforeRender(renderer, scene, camera, cards, coat.material as THREE.Material, null as unknown as THREE.Group);
      const { uBigger } = (coat.material as THREE.ShaderMaterial).uniforms;
      return { many: drawnOf(cards), bigger: uBigger.value as number };
    };
    const near = drawn(6000), afar = drawn(60);
    expect(near.bigger).toBe(1);
    expect(afar.many).toBeLessThanOrEqual(near.many);
    // Each is as much bigger as they are fewer, but never a leaf.
    expect(afar.bigger).toBeGreaterThanOrEqual(1);
    expect(afar.bigger).toBeLessThanOrEqual(2.2);
    scene.remove(root);
  }, 30_000);
});
