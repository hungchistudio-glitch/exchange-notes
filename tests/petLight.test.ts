// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { buildCreature, createOutfitRig } from "@/lib/yumi3d/outfit";
import { IN_MIRROR, ON_FLOOR } from "@/lib/yumi3d/realism/layers";
import { HAIRS, LIGHT_SWAPS, type PetLight } from "@/lib/yumi3d/realism/light";
import { bakedName, keepBaked } from "@/lib/yumi3d/skin/baked";
import { unpack } from "@/lib/yumi3d/skin/bakedFormat";
import FILES from "@/lib/yumi3d/skin/baked.json";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";
import { tellSouls } from "@/lib/yumi3d/souls/world";

/* The hairs of the four furry little ones, the light on them, and their
   shade on her floor (lib/yumi3d/realism: hairs, light, floorShade; Chi,
   2026-12-27: 自然 · 影子、暗處、金屬反光，加上夜間專屬的光). */

const FURRY = ["pal-fox", "pal-red-panda", "hatch-forest-fawn", "pal-bat"];
const FORMS = FURRY.flatMap(id => [0, 1, 2, 3, 4].map(stage => [id, stage] as const));

const context: unknown = new Proxy({}, {
  get: (_target, name) => {
    if (name === "createRadialGradient" || name === "createLinearGradient") return () => ({ addColorStop() {} });
    if (name === "getImageData" || name === "createImageData") return () => ({ data: new Uint8ClampedArray(4) });
    if (name === "measureText") return () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
    return () => {};
  },
  set: () => true,
});

beforeAll(async () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as CanvasRenderingContext2D);
  const dir = join(process.cwd(), "public/skins"), files = readdirSync(dir);
  for (const [id, stage] of FORMS) {
    const name = bakedName(id, stage), raw = readFileSync(join(dir, files.find(file => file.includes((FILES as Record<string, string>)[name]))!));
    const bytes = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw;
    keepBaked(name, unpack(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer));
  }
  await loadAllSouls();
}, 60_000);

const meshes = (root: THREE.Object3D) => {
  const found: THREE.Mesh[] = [];
  root.traverse(child => { if (child instanceof THREE.Mesh) found.push(child); });
  return found;
};
const one = (mesh: THREE.Mesh) => mesh.material as THREE.MeshStandardMaterial;
const lightOf = (root: THREE.Object3D) => (meshes(root).find(mesh => mesh.name === HAIRS)!.material as THREE.ShaderMaterial).uniforms as unknown as PetLight;
const isLit = (mesh: THREE.Mesh) => !Array.isArray(mesh.material) && (one(mesh).customProgramCacheKey().includes("-lit-") || mesh.name === HAIRS);
const eye = () => {
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 6);
  camera.updateMatrixWorld();
  return camera;
};
/** Which picture is being drawn, and how many pixels high it is. */
const drawn = (frame: number, high: number) => ({ info: { render: { frame } }, getCurrentViewport: (to: THREE.Vector4) => to.set(0, 0, high, high) }) as unknown as THREE.WebGLRenderer;
/** What three does as it is about to draw one. */
const about = (mesh: THREE.Mesh, scene: THREE.Scene, camera: THREE.Camera, frame: number, high = 1000) => mesh.onBeforeRender(drawn(frame, high), scene, camera, mesh.geometry, one(mesh), null as unknown as THREE.Group);

function studio() {
  const scene = new THREE.Scene(), key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(2, 3, 4);
  scene.add(key);
  scene.updateMatrixWorld();
  return scene;
}

describe("three's own light, which the animal's replaces", () => {
  it("still has every text it takes the place of", () => {
    const [from] = LIGHT_SWAPS.lamps;
    // (Once: what comes after it, up to its #endif, is left out.)
    expect(THREE.ShaderChunk.lights_fragment_begin.split(from)).toHaveLength(2);
    const { vertexShader, fragmentShader } = THREE.ShaderLib.physical;
    expect(vertexShader).toContain("#include <project_vertex>");
    for (const chunk of ["lights_fragment_begin", "lights_fragment_maps", "lights_fragment_end", "aomap_fragment"]) expect(fragmentShader).toContain(`#include <${chunk}>`);
  });

  it("still has everything it calls by name", () => {
    const all = Object.values(THREE.ShaderChunk).join("\n");
    for (const name of ["void RE_Direct_Physical(", "IncidentLight directLight;", "vec3 BRDF_Lambert(", "vec3 BRDF_GGX(", "vec3 BRDF_Sheen(", "float IBLSheenBRDF(", "vec3 getIBLIrradiance(", "vec3 getHemisphereLightIrradiance(", "vec3 getAmbientLightIrradiance(", "float computeSpecularOcclusion(", "uniform sampler2D dfgLUT", "diffuseContribution", "vec3 sheenSpecularIndirect", "vec3 clearcoatSpecularIndirect"]) expect(all, name).toContain(name);
    // The room is read before it is swapped for what the metal mirrors.
    expect(THREE.ShaderChunk.lights_fragment_maps).toContain("radiance +=");
  });
});

describe.each(FORMS)("%s in form %i", (id, stage) => {
  it("is lit by itself, all but its eyes, and what lights it is always a number", () => {
    const creature = buildCreature(id, stage)!, scene = studio(), camera = eye();
    scene.add(creature);
    scene.updateMatrixWorld(true);
    const parts = meshes(creature).filter(mesh => mesh.layers.mask !== 0 && !Array.isArray(mesh.material));
    expect(parts.filter(mesh => mesh.name === HAIRS).length).toBeGreaterThan(0);
    for (const mesh of parts) {
      const kind = (one(mesh).userData.real as { skin?: { kind?: string } } | undefined)?.skin?.kind;
      if (kind === "glass-eye") expect(isLit(mesh), "its eyes are left alone").toBe(false);
      else if (one(mesh).isMeshStandardMaterial && !(mesh instanceof THREE.InstancedMesh)) expect(isLit(mesh), mesh.name).toBe(true);
    }

    /* Drawn by itself ahead of time (evolution/warm.ts), a part of its armour
       can come before its skin was ever posed. Its bones were then all noughts,
       the light divided by them, three.js threw on what came out, and the home
       stood still for good (2026-12-27). */
    const light = lightOf(creature), skins = meshes(creature).filter((mesh): mesh is THREE.SkinnedMesh => mesh.name === "skin" && mesh instanceof THREE.SkinnedMesh);
    for (const { skeleton } of skins) (skeleton.boneMatrices as Float32Array).fill(0);
    const hard = parts.find(mesh => isLit(mesh) && mesh.name !== HAIRS && mesh.name !== "fur" && mesh.name !== "skin") ?? parts.find(isLit)!;
    for (const night of [0, 1]) {
      scene.userData.room = { night, floor: -1, ground: 1 };
      about(hard, scene, camera, 1 + night);
      for (const [name, { value }] of Object.entries(light)) {
        if (!name.startsWith("uPet")) continue;
        const list = ArrayBuffer.isView(value) ? [...(value as unknown as Float32Array)] : (value as THREE.Vector4).toArray();
        expect(list.every(Number.isFinite), `${name}, night ${night}`).toBe(true);
      }
    }
    // It is where it is: in front of the camera, and not all in one point.
    expect(light.uPetOf.value.some(x => x < -4 && x > -8)).toBe(true);
  }, 30_000);

  it("has so many hairs and no more, and takes them with it when it goes", () => {
    const creature = buildCreature(id, stage)!, hairs = meshes(creature).filter(mesh => mesh.name === HAIRS);
    const count = hairs.reduce((sum, mesh) => sum + (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount, 0);
    expect(count).toBeGreaterThan(800);
    expect(count).toBeLessThanOrEqual(7_600);
    for (const mesh of hairs) {
      // Of the skin it grows on, so whatever lets go of one lets go of the other.
      let up: THREE.Object3D | null = mesh.parent;
      while (up && up.name !== "skin") up = up.parent;
      expect(up).toBeTruthy();
      expect(Object.keys(mesh.geometry.attributes).length).toBeLessThanOrEqual(16);
    }
  }, 30_000);
});

describe("its coat of hairs", () => {
  const hairsOf = (root: THREE.Object3D) => meshes(root).find(mesh => mesh.name === HAIRS)!;

  it.each(FORMS)("%s in form %i: none lies over the middle of an eye", (id, stage) => {
    const creature = buildCreature(id, stage)!;
    creature.updateMatrixWorld(true);
    const eyes = meshes(creature).filter(mesh => !Array.isArray(mesh.material) && (one(mesh).userData.real as { skin?: { kind?: string } } | undefined)?.skin?.kind === "glass-eye").map(mesh => {
      mesh.geometry.computeBoundingSphere();
      const { center, radius } = mesh.geometry.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld);
      return { center, radius, looks: new THREE.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld) };
    });
    expect(eyes).toHaveLength(2);
    // Along each hair as its shader lays it, but for the draw of its lock.
    const hairs = hairsOf(creature), { hairAt, hairWay, hairOut } = hairs.geometry.attributes, { uMid, uHalf, uLongest } = (hairs.material as THREE.ShaderMaterial).uniforms;
    const root = new THREE.Vector3(), way = new THREE.Vector3(), out = new THREE.Vector3(), at = new THREE.Vector3();
    let over = 0;
    for (let i = 0; i < hairAt.count; i += 1) {
      root.fromBufferAttribute(hairAt, i).multiply(uHalf.value).add(uMid.value);
      way.fromBufferAttribute(hairWay, i).normalize();
      out.fromBufferAttribute(hairOut, i).normalize();
      const long = hairAt.getW(i) * uLongest.value;
      over += [0.25, 0.5, 0.75, 1].some(s => {
        at.copy(root).addScaledVector(way, long * (0.6 * s + 0.42 * s * s)).addScaledVector(out, long * 0.33 * s * (1 - 0.42 * s)).applyMatrix4(hairs.matrixWorld);
        return eyes.some(eye => { const off = at.clone().sub(eye.center); return off.length() < eye.radius * 2.2 && off.angleTo(eye.looks) < 0.6; });
      }) ? 1 : 0;
    }
    expect(over).toBe(0);
  }, 30_000);

  it.each(FURRY)("%s: as many as can be seen of them, still where nothing moves, and none in her floor's mirror", id => {
    const creature = buildCreature(id, 2)!, scene = studio(), camera = eye(), hairs = hairsOf(creature);
    scene.add(creature);
    scene.updateMatrixWorld(true);
    const many = (frame: number, high: number) => { about(hairs, scene, camera, frame, high); return (hairs.geometry as THREE.InstancedBufferGeometry).instanceCount; };
    // Filling the screen; and some three hundred pixels long, as on a home.
    const near = many(1, 6000), home = many(2, 300);
    expect(near).toBe(7000);
    expect(home).toBeLessThanOrEqual(1000);
    expect(home).toBeGreaterThan(200);
    const { uTime } = (hairs.material as THREE.ShaderMaterial).uniforms;
    expect(uTime.value).toBe(0);
    scene.userData.room = { time: 3 };
    many(3, 300);
    expect(uTime.value).toBe(3);

    const mirror = new THREE.Layers();
    expect(hairs.layers.test(mirror)).toBe(true);
    mirror.enable(IN_MIRROR);
    expect(hairs.layers.test(mirror)).toBe(false);
  }, 30_000);
});

describe("what its light is worked out from", () => {
  it("is less from afar, never more than there is room for, and nothing in the mirror", () => {
    const creature = buildCreature("pal-fox", 3)!, scene = studio(), camera = eye(), light = lightOf(creature), hard = meshes(creature).find(mesh => mesh.layers.mask !== 0 && isLit(mesh))!;
    scene.add(creature);
    scene.updateMatrixWorld(true);
    // (Its last five numbers: how near it is, how many balls, how many stones.)
    const read = (frame: number, high: number) => { about(hard, scene, camera, frame, high); const [near, balls, stones] = light.uPetIn.value.slice(-5); return { near, balls, stones }; };
    const close = read(1, 6000), far = read(2, 300);
    expect(close.near).toBe(1);
    expect(far.near).toBe(0);
    expect(close.balls).toBeGreaterThan(far.balls);
    expect(far.balls).toBeGreaterThan(3);
    expect(close.balls).toBeLessThanOrEqual(12);
    expect(close.stones).toBeLessThanOrEqual(4);
    camera.layers.enable(IN_MIRROR);
    expect(read(3, 6000).near).toBe(-1);
  }, 30_000);
});

/** A form on a bare rig, as she wears it. */
function worn(id: string, stage: number) {
  const parts = { model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(), pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial() } as unknown as Parameters<typeof createOutfitRig>[0];
  tellSouls({ grown: { [id]: stage } });
  const rig = createOutfitRig(parts);
  rig.apply({ [shopItem(id)!.slot]: id } as YumiOutfit);
  return { rig, model: parts.model as THREE.Object3D };
}

/* Its flank was smooth plastic beside its own tail; now that is its body too
   (realism/, `wound`; Chi, 2026-12-27: 所有毛髮應該可以做的更細節更質感). */
describe.each([0, 1])("the fox wound round her, in form %i", stage => {
  const inBand = (mesh: THREE.Object3D) => { for (let up: THREE.Object3D | null = mesh; up; up = up.parent) if (up.userData.wound) return true; return false; };

  it("has a skin and a fur of its own there, no hairs lost inside her, and is lit by the light of its animal", () => {
    const { rig, model } = worn("pal-fox", stage), parts = meshes(model).filter(mesh => mesh.layers.mask !== 0), band = parts.filter(inBand);
    expect(band.filter(mesh => mesh.name === "skin")).toHaveLength(1);
    expect(band.filter(mesh => mesh.name === "fur")).toHaveLength(1);
    const light = lightOf(model), of = (mesh: THREE.Mesh) => (one(mesh).userData.petLight ?? null) as PetLight | null;
    for (const mesh of band) if (one(mesh).isMeshStandardMaterial) { expect(isLit(mesh), mesh.name).toBe(true); if (of(mesh)) expect(of(mesh)!.uPetOf).toBe(light.uPetOf); }
    // What lies on her grows nothing: bare all along where the band turns to her, coated where it turns away.
    const skin = band.find(mesh => mesh.name === "skin")!, { position, furKeep } = skin.geometry.attributes, at = new THREE.Vector3(), centre = new THREE.Vector3(), radii: Array<readonly [number, number]> = [];
    new THREE.Box3().setFromBufferAttribute(position as THREE.BufferAttribute).getCenter(centre);
    for (let i = 0; i < position.count; i += 1) { at.fromBufferAttribute(position, i).sub(centre); at.z = 0; radii.push([at.length(), furKeep.getX(i)]); }
    radii.sort((a, b) => a[0] - b[0]);
    const mean = (list: typeof radii) => list.reduce((sum, [, keep]) => sum + keep, 0) / list.length, tenth = Math.ceil(radii.length / 10);
    expect(mean(radii.slice(0, tenth))).toBeLessThan(0.35);
    expect(mean(radii.slice(-tenth))).toBeGreaterThan(0.8);
    rig.dispose();
  }, 30_000);

  it("fits what a piece may weigh", () => {
    const { rig, model } = worn("pal-fox", stage);
    // (What is drawn: a part that is drawn with others of its kind is on no layer itself.)
    const triangles = meshes(model).filter(mesh => mesh.layers.mask !== 0 && !(mesh.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry)
      .reduce((sum, mesh) => sum + (mesh.geometry.index?.count ?? mesh.geometry.getAttribute("position").count) / 3 * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1), 0);
    expect(triangles).toBeLessThan(20_000);
    rig.dispose();
  }, 30_000);
});

describe("taken off her", () => {
  it.each(FURRY.map(id => [id, 3] as const))("%s in form %i leaves nothing in the graphics card's memory", (id, stage) => {
    const { rig, model } = worn(id, stage), kept = new Set<string>();
    const watch = (one: THREE.BufferGeometry | THREE.Material, name: string) => {
      if (kept.has(`${name} ${one.uuid}`)) return;
      kept.add(`${name} ${one.uuid}`);
      (one as THREE.EventDispatcher<{ dispose: object }>).addEventListener("dispose", () => kept.delete(`${name} ${one.uuid}`));
    };
    for (const mesh of meshes(model)) if (mesh.layers.mask !== 0 && !Array.isArray(mesh.material)) { watch(mesh.geometry, mesh.name); watch(mesh.material, mesh.name); }
    expect([...kept].filter(name => name.startsWith(HAIRS))).toHaveLength(2 * meshes(model).filter(mesh => mesh.name === HAIRS).length);
    rig.apply({});
    expect(meshes(model)).toHaveLength(0);
    expect([...kept]).toEqual([]);
    rig.dispose();
  }, 30_000);
});

describe("its shade on her floor", () => {
  const shades = (root: THREE.Object3D) => meshes(root).filter(mesh => mesh.name === "life-floor-shade");

  it("is there for one that stands beside her, seen by her own camera alone", () => {
    const { rig, model } = worn("pal-fox", 3), [shade] = shades(model);
    expect(shade).toBeTruthy();
    // (Every other camera is on the first layer only: the mirror's, the picture's, a finger's ray.)
    expect(shade.layers.mask).toBe(1 << ON_FLOOR);
    // (Not counted with what the piece may weigh, so it has a limit of its own.)
    expect(shade.geometry.index!.count / 3).toBeLessThan(1_000);
    expect(new THREE.Layers().test(shade.layers)).toBe(false);
    rig.dispose();
    expect(shades(model)).toHaveLength(0);
  }, 30_000);

  it("is not drawn by night, when her floor is black, nor where there is no floor", () => {
    const { rig, model } = worn("pal-fox", 3), [shade] = shades(model), scene = studio(), hers = new THREE.Layers();
    scene.add(model);
    scene.updateMatrixWorld(true);
    hers.enable(ON_FLOOR);
    const seen = (room: object) => { scene.userData.room = room; return shade.layers.test(hers); };
    expect(seen({ night: 0, floor: -1, ground: 1 })).toBe(true);
    expect(seen({ night: 1, floor: -1, ground: 1 })).toBe(false);
    expect(seen({ night: 0, floor: -1, ground: 0 })).toBe(false);
    expect(seen({ night: 0 })).toBe(false);
    rig.dispose();
  }, 30_000);

  it("is not there for a piece that hangs on her, nor for one with no skin to work it out from", () => {
    for (const id of ["pal-fox", "pal-firefly-jar"]) {
      const { rig, model } = worn(id, 0);
      expect(shades(model), id).toHaveLength(0);
      rig.dispose();
    }
  }, 30_000);

  it("is there for one whose coat is scales, or slime, or feathers", () => {
    for (const id of ["pal-goldfish", "pal-snail", "hatch-dragon", "hatch-parrot"]) {
      const { rig, model } = worn(id, 3);
      expect(shades(model), id).toHaveLength(1);
      rig.dispose();
    }
  }, 60_000);
});
