import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { shopItem, type ShopSlot } from "@/lib/shop/catalog";
import { COMPANION_ITEMS, HATCHLING_ITEMS, isLittleOne } from "@/lib/shop/companionCollection";
import { drawnTogether, drawTogether, onlyDrawn, SKIN_SWAPS, surfacesOf, TOGETHER, TONE_SWAPS } from "@/lib/yumi3d/drawTogether";
import { hasForm } from "@/lib/yumi3d/forms";
import { createOutfitRig } from "@/lib/yumi3d/outfit";
import { programByProgram } from "@/lib/yumi3d/realism/layers";
import { skinMaterial } from "@/lib/yumi3d/realism/skin";
import { tendrilOf } from "@/lib/yumi3d/skin/tendrils";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";
import { pretendSkies, tellSouls } from "@/lib/yumi3d/souls/world";

/* =========================================================
   Moving parts drawn together (Chi, 2026-12-15: 目前很卡…徹底檢查出問題來源)

   A pet's parts are drawn as a dozen meshes, each point carried by the part
   it was copied from. Held here, for every pet and form: it is a few dozen
   draws at most; through a day of naps, touches and weather every point is
   where its own part has it, hidden when that is hidden, in the colours that
   has now; and no soul swaps a part's shape or surface behind its back.
   ========================================================= */

afterEach(() => { vi.restoreAllMocks(); pretendSkies(null); tellSouls({ rain: 0, snow: 0, wordsToday: 0, word: null, egg: 0, grown: {} }); });
beforeAll(() => loadAllSouls());

/** jsdom has no 2D canvas: every call is accepted and nothing is drawn. */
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

function wear(id: string, stage: number) {
  const parts = {
    model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
    pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
  };
  const her = new THREE.Group();
  parts.eyeGroup.add(parts.lookGroup);
  her.add(parts.model, parts.eyeGroup);
  const rig = createOutfitRig(parts);
  tellSouls({ grown: { [id]: stage } });
  rig.apply({ [shopItem(id)!.slot as ShopSlot]: id });
  return { her, rig };
}

type Kept = { mesh: THREE.Mesh; geometry: THREE.BufferGeometry; material: THREE.Material; version: number };
type Drawn = { one: THREE.SkinnedMesh; points: Array<{ at: number; part: Kept; i: number }> };

/** Which point of which part each drawn point is, worked out from the order they were copied in. */
function watch(her: THREE.Object3D) {
  const parts = new Map<THREE.Object3D, Kept>(), drawn: Drawn[] = [];
  her.traverse(object => {
    if (drawnTogether(object)) {
      const mesh = object as THREE.Mesh;
      parts.set(mesh, { mesh, geometry: mesh.geometry, material: mesh.material as THREE.Material, version: (mesh.geometry.attributes.position as THREE.BufferAttribute).version });
    }
  });
  her.traverse(object => {
    if (object.name !== TOGETHER) return;
    const one = object as THREE.SkinnedMesh;
    const bone = one.geometry.attributes.skinIndex;
    const points: Drawn["points"] = [];
    let last: THREE.Object3D | null = null, i = 0;
    for (let v = 0; v < bone.count; v += 1) {
      // A tendril has a bone for each of its rings, all of them its one mesh.
      const of = one.skeleton.bones[bone.getX(v)];
      if (of !== last) { last = of; i = 0; }
      // A few points of each part are enough to hold all of it: it moves as one.
      if (i % 37 === 0 || i === 1) points.push({ at: v, part: parts.get(of)!, i });
      i += 1;
    }
    drawn.push({ one, points });
  });
  return { parts, drawn };
}

type Skin = Record<"uSkinTint" | "uSkinGlow", { value: THREE.Color }> & Record<"uSkinDepth" | "uSkinCell" | "uSkinUnit", { value: number }> & { uSkinFlow: { value: THREE.Vector3 }; uSkinPupil: { value: THREE.Vector2 } };

/** What three does as it is about to draw one: enough of a renderer for the light of its own (realism/light.ts) that is worked out first. */
const RENDERER = { info: { render: { frame: 0 } }, getCurrentViewport: (to: THREE.Vector4) => to.set(0, 0, 100, 100) } as unknown as THREE.WebGLRenderer;
const SCENE = new THREE.Scene(), CAMERA = new THREE.PerspectiveCamera();
const aboutToDraw = (mesh: THREE.Mesh) => mesh.onBeforeRender(RENDERER, SCENE, CAMERA, mesh.geometry, mesh.material as THREE.Material, null!);

/** Surfaces drawn as one: each part's numbers, as they are now, are in its tone. */
function holdTones(one: THREE.SkinnedMesh, points: Drawn["points"], name: string) {
  const material = one.material as THREE.MeshPhysicalMaterial, tones = material.userData.tones as Float32Array | undefined, skin = material.userData.skin as Skin | undefined;
  if (!tones) return;
  aboutToDraw(one);
  for (const { at, part } of points) {
    const own = part.material as THREE.MeshPhysicalMaterial, its = own.userData.skin as Skin, t = one.geometry.attributes.skinIndex.getY(at) * (skin ? 28 : 16);
    const { color: c, emissive: e, emissiveIntensity: i } = own;
    const want = Float32Array.of(c.r, c.g, c.b, own.opacity, e.r * i, e.g * i, e.b * i, own.roughness);
    expect(Array.from(tones.subarray(t, t + 8)), `${name}: a part in another's colours`).toEqual(Array.from(want));
    if (!skin) { expect(Array.from(tones.subarray(t + 11, t + 14)), `${name}: a part in another's gloss`).toEqual(Array.from(Float32Array.of(own.metalness, own.clearcoat ?? 0, own.clearcoatRoughness ?? 0))); continue; }
    const { value: tint } = its.uSkinTint, { value: glow } = its.uSkinGlow;
    expect(Array.from(tones.subarray(t + 11, t + 28)), `${name}: a part in another's skin`).toEqual(Array.from(Float32Array.of(
      own.metalness, tint.r, tint.g, tint.b, its.uSkinDepth.value, glow.r, glow.g, glow.b, its.uSkinCell.value, ...its.uSkinFlow.value.toArray(), its.uSkinUnit.value, ...its.uSkinPupil.value.toArray(), own.clearcoat ?? 0, own.clearcoatRoughness ?? 0)));
  }
}

const point = new THREE.Vector3(), truth = new THREE.Vector3();
const bone = new THREE.Matrix4();

function hold({ parts, drawn }: ReturnType<typeof watch>, her: THREE.Object3D, name: string) {
  her.updateMatrixWorld(true);
  let worst = 0, seen = 0;
  // A tendril drawn with the others leaves its own points as they were built: written here to be compared.
  for (const { mesh } of parts.values()) tendrilOf(mesh)?.write();
  for (const { one, points } of drawn) {
    one.skeleton.update();
    const matrices = one.skeleton.boneMatrices as Float32Array;
    for (const { at, part, i } of points) {
      let shown = true;
      for (let on: THREE.Object3D | null = part.mesh; on && on !== one.parent; on = on.parent) shown &&= on.visible;
      bone.fromArray(matrices, one.geometry.attributes.skinIndex.getX(at) * 16);
      if (!shown) { expect(bone.elements.every(v => v === 0), `${name}: a hidden part is drawn`).toBe(true); continue; }
      // What the vertex shader does, then the mesh's own place.
      point.fromBufferAttribute(one.geometry.attributes.position as THREE.BufferAttribute, at).applyMatrix4(bone).applyMatrix4(one.bindMatrixInverse).applyMatrix4(one.matrixWorld);
      truth.fromBufferAttribute(part.geometry.attributes.position as THREE.BufferAttribute, i).applyMatrix4(part.mesh.matrixWorld);
      worst = Math.max(worst, point.distanceTo(truth));
      seen += 1;
    }
  }
  for (const { one, points } of drawn) holdTones(one, points, name);
  expect(worst, `${name}: a point is away from its part`).toBeLessThan(2e-3);
  expect(seen, name).toBeGreaterThan(0);
  for (const part of parts.values()) {
    expect(part.mesh.geometry, `${name}: ${part.mesh.name || "a part"} changed its shape`).toBe(part.geometry);
    expect(part.mesh.material, `${name}: ${part.mesh.name || "a part"} changed its surface`).toBe(part.material);
    if (!tendrilOf(part.mesh)) expect((part.geometry.attributes.position as THREE.BufferAttribute).version, `${name}: ${part.mesh.name || "a part"} bent`).toBe(part.version);
  }
}

/** Whatever a camera draws of her, shown or not. */
function draws(her: THREE.Object3D) {
  let count = 0;
  her.traverse(object => { if (object.layers.mask !== 0 && ((object as THREE.Mesh).isMesh || object instanceof THREE.Points || object instanceof THREE.Line)) count += 1; });
  return count;
}

const LITTLE = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].map(item => item.id).filter(isLittleOne);

describe("A pet's parts, drawn together", () => {
  it("still finds what it changes in three's own program", () => {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.physical;
    for (const [from] of TONE_SWAPS.vertex) expect(vertexShader, from).toContain(from);
    for (const [from, to] of TONE_SWAPS.fragment) {
      expect(fragmentShader, from).toContain(from);
      expect(to, from).toContain("vTone");
    }
  });

  /* Eight feathers in the parrot's tail, each lit by its own word, were eight draws; a chameleon's seven stones, seven (2026-12-28). */
  it("takes surfaces of one kind together, whatever their colours, and leaves all that is seen through its own", () => {
    const of = (kind: "vane" | "leaf" | "jelly", tint: number, o: THREE.MeshPhysicalMaterialParameters = {}) => {
      const material = new THREE.MeshPhysicalMaterial({ emissive: 0xffffff, emissiveIntensity: tint / 0xffffff, ...o });
      material.userData.real = { skin: { kind } };
      return new THREE.Mesh(Object.assign(new THREE.PlaneGeometry(), {}), skinMaterial(material, 1, { kind, tint, glow: 0xffffff - tint }));
    };
    const root = new THREE.Group();
    for (const tint of [0x112233, 0x445566, 0x778899]) { root.add(of("vane", tint), of("jelly", tint, { transparent: true, opacity: 0.5 })); }
    root.add(of("leaf", 0x335533));
    drawTogether([root]);
    const drawn = root.children.filter(child => child.layers.mask !== 0) as THREE.Mesh[], ones = drawn.filter(child => child.name === TOGETHER) as THREE.SkinnedMesh[];
    // Three feathers in one; three of jelly and a leaf by itself, each with its own program.
    expect(drawn).toHaveLength(5);
    expect(ones).toHaveLength(1);
    const material = ones[0].material as THREE.MeshPhysicalMaterial;
    expect((material.userData.real as { skin: { kind: string } }).skin.kind).toBe("vane");
    const text = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader } as Parameters<THREE.Material["onBeforeCompile"]>[0];
    material.onBeforeCompile(text, null!);
    // No number of its skin is a uniform any more, but read from its tone, and only which tone it is goes from point to pixel.
    for (const [from, to] of SKIN_SWAPS) { expect(text.fragmentShader).not.toContain(from); expect(text.fragmentShader).toContain(to); }
    expect(text.fragmentShader).not.toMatch(/uniform \w+ uSkin/);
    for (const [, to] of TONE_SWAPS.fragment) expect(text.fragmentShader).toContain(to);
    expect(text.vertexShader).not.toContain("uTones");
    expect(text.vertexShader.match(/varying int vTone;/g)).toHaveLength(1);
    expect(text.vertexShader).toContain("vTone = int(skinIndex.y + 0.5) * 7;");
    expect(material.customProgramCacheKey()).toBe("yumi-skin-14-tones-2");
  });

  /* A stone drawn by itself as well as with others had its light put on both, and what draws them all had it twice: the fox's armour was not drawn at all (2026-12-28). */
  it("takes a surface as it was before anything lights it, and still says where those of each colour are", () => {
    const stone = (tint: number) => { const material = new THREE.MeshPhysicalMaterial({ color: tint }); material.userData.real = { skin: { kind: "gem" } }; return skinMaterial(material, 1, { kind: "gem", tint }); };
    const amber = stone(0xffb428), ruby = stone(0xff5a12), at = (material: THREE.Material, x: number, y: number) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material); mesh.position.set(x, y, 0); return mesh; };
    const alone = at(amber, 9, 9);
    alone.castShadow = true;
    const root = new THREE.Group();
    root.add(at(amber, 0, 0), at(amber, 4, 0), at(ruby, 0, 7), alone);
    drawTogether([root]);
    const [one] = root.children.filter(child => child.name === TOGETHER) as THREE.SkinnedMesh[], itself = amber.onBeforeCompile;
    expect(alone.layers.mask).not.toBe(0);
    amber.onBeforeCompile = (shader, renderer) => { itself.call(amber, shader, renderer); shader.fragmentShader = `// lit\n${shader.fragmentShader}`; };
    const text = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader } as Parameters<THREE.Material["onBeforeCompile"]>[0];
    (one.material as THREE.Material).onBeforeCompile(text, null!);
    expect(text.fragmentShader).toContain("SKIN_KIND 10");
    expect(text.fragmentShader).not.toContain("// lit");
    // Each colour, how many wear it, and where they all are: the light a pet's stones give comes from there (realism/light.ts).
    expect(surfacesOf(one.geometry)!.map(({ material, parts, box }) => [material, parts, box.min.toArray(), box.max.toArray()])).toEqual([
      [amber, 2, [-0.5, -0.5, -0.5], [4.5, 0.5, 0.5]],
      [ruby, 1, [-0.5, 6.5, -0.5], [0.5, 7.5, 0.5]],
    ]);
  });

  for (const stage of [0, 1, 2, 3, 4]) {
    it(`stage ${stage}: a few draws, every point with its part all day`, () => {
      canvas();
      for (const id of LITTLE.filter(one => stage === 0 || hasForm(one, stage))) {
        const name = `${id} at ${stage}`;
        const { her, rig } = wear(id, stage);
        // What its soul lights only now and then included (rain, motes): the fur and flames left apart are the rest.
        expect(draws(her), name).toBeLessThan(60);
        const all = watch(her);
        hold(all, her, name);
        const run = (seconds: number) => {
          for (let n = 0; n < seconds * 15; n += 1) {
            her.position.y = Math.sin(n / 7) * 0.05;
            her.rotation.y = Math.sin(n / 11) * 0.4;
            her.updateMatrixWorld(true);
            rig.sync(1 / 15, false);
            if (n % 9 === 0) hold(all, her, name);
          }
        };
        run(3);
        pretendSkies({ hour: 21, moon: 0.5 });
        tellSouls({ rain: 1, wordsToday: 12, word: "dolphin", egg: 0.5, grown: { [id]: stage } });
        rig.setNight(1);
        rig.greet(id);
        run(4);
        rig.speak(id, 1);
        rig.stir(id, 1);
        run(3);
        pretendSkies({ hour: 12, moon: 0 });
        tellSouls({ rain: 0, snow: 0, wordsToday: 0, word: null, egg: 0, grown: { [id]: stage } });
        rig.setNight(0);
        run(10);
        her.position.set(0, 0, 0);
        her.rotation.set(0, 0, 0);
        rig.sync(1 / 60, true);
        hold(all, her, name);
        rig.dispose();
      }
    }, 240_000);
  }

  it("carries each part's own colour, light, gloss, lacquer and opacity, as they are now", () => {
    const root = new THREE.Group();
    const red = new THREE.MeshPhysicalMaterial({ color: 0xff0000, roughness: 0.2, metalness: 0.9, clearcoat: 0.75, clearcoatRoughness: 0.25 });
    const lit = new THREE.MeshPhysicalMaterial({ color: 0x00ff00, emissive: 0x0000ff, emissiveIntensity: 0.5, clearcoat: 0.5 });
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), red), new THREE.Mesh(new THREE.BoxGeometry(), lit));
    drawTogether([root]);
    const ones = root.children.filter(child => child.name === TOGETHER) as THREE.SkinnedMesh[];
    expect(ones).toHaveLength(1);
    const read = () => { ones[0].onBeforeRender(null!, null!, null!, null!, null!, null!); return Array.from((ones[0].material as THREE.Material).userData.tones as Float32Array); };
    const tones = read();
    expect(tones.slice(0, 4)).toEqual([1, 0, 0, 1]);
    expect(tones[7]).toBeCloseTo(0.2);
    expect(tones[11]).toBeCloseTo(0.9);
    expect(tones.slice(12, 14)).toEqual([0.75, 0.25]);
    expect(tones.slice(16, 20)).toEqual([0, 1, 0, 1]);
    expect(tones[22]).toBeCloseTo(0.5);
    expect(tones.slice(28, 30)).toEqual([0.5, 0]);
    // A soul lights one up.
    red.emissive.set(0xffffff);
    red.emissiveIntensity = 2;
    expect(read().slice(4, 7)).toEqual([2, 2, 2]);
    expect(read()[22]).toBeCloseTo(0.5);
    const tone = ones[0].geometry.attributes.skinIndex;
    expect([tone.getY(0), tone.getY(tone.count - 1)]).toEqual([0, 1]);
    // What has no lacquer is of another kind: three's program for it is another.
    const bare = new THREE.Group();
    bare.add(new THREE.Mesh(new THREE.BoxGeometry(), red), new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshPhysicalMaterial({ ior: 1.5 })));
    drawTogether([bare]);
    expect(bare.children.filter(child => child.name === TOGETHER)).toHaveLength(0);
  });

  /* Three pets on a home changed program forty times a picture for twenty-six of them, a tenth of what it took (2026-12-28). */
  it("is drawn a program at a time, and a coat still after all that is solid", () => {
    const programs = new Map<THREE.Material, number>(), of = (program: number) => { const material = new THREE.Material(); if (program) programs.set(material, program); return material; };
    let sort: (a: unknown, b: unknown) => number = () => 0;
    programByProgram({ properties: { get: (material: THREE.Material) => ({ currentProgram: programs.has(material) ? { id: programs.get(material) } : undefined }) }, setOpaqueSort: (by: typeof sort) => { sort = by; } } as unknown as THREE.WebGLRenderer);
    const [metal, skin, gold, wool, unmet] = [of(7), of(3), of(7), of(1), of(0)];
    const item = (name: string, material: THREE.Material, renderOrder = 0, z = 0, groupOrder = 0) => ({ name, material, renderOrder, groupOrder, z, id: 1, materialVariant: 0 });
    const drawn = [item("her", metal, 0, 0, 1), item("coat", wool, 1), item("ring", metal, 0, 4), item("ruff", skin), item("ring near", metal, 0, 2), item("back", skin, -1), item("chain", gold), item("new", unmet)].sort(sort).map(one => one.name);
    expect(drawn).toEqual(["back", "new", "ruff", "ring near", "ring", "chain", "coat", "her"]);
  });

  it("keeps a mirrored part right side out, and leaves alone what it cannot carry", () => {
    const root = new THREE.Group();
    const material = new THREE.MeshStandardMaterial();
    const left = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), material), right = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), material);
    left.position.x = -3; left.scale.x = -1; right.position.x = 3;
    const bends = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), material);
    (bends.geometry.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    const fur = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), material);
    fur.name = "fur";
    root.add(left, right, bends, fur);
    drawTogether([root]);
    expect(root.children.filter(child => child.layers.mask !== 0).map(child => child.name)).toEqual(["", "fur", TOGETHER]);
    const { geometry } = root.children.at(-1) as THREE.SkinnedMesh;
    const at = geometry.attributes.position as THREE.BufferAttribute, way = geometry.attributes.normal as THREE.BufferAttribute, index = geometry.index!;
    const [a, b, c, n] = Array.from({ length: 4 }, () => new THREE.Vector3());
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(at, index.getX(i)); b.fromBufferAttribute(at, index.getX(i + 1)); c.fromBufferAttribute(at, index.getX(i + 2));
      const face = b.sub(a).cross(c.sub(a));
      if (face.length() < 1e-6) continue;
      expect(face.dot(n.fromBufferAttribute(way, index.getX(i)))).toBeGreaterThan(0);
    }
  });

  it("is still touched through its parts, and compiles only what is drawn", () => {
    canvas();
    const { her, rig } = wear("pal-fox", 4);
    rig.sync(1 / 60, true);
    her.updateMatrixWorld(true);
    let plate: THREE.Mesh | null = null;
    her.traverse(object => { if (!plate && drawnTogether(object) && (object as THREE.Mesh).geometry.type === "SphereGeometry") plate = object as THREE.Mesh; });
    const middle = new THREE.Box3().setFromObject(plate!).getCenter(new THREE.Vector3());
    const ray = new THREE.Raycaster(middle.clone().setZ(40), new THREE.Vector3(0, 0, -1));
    expect(rig.pieceAt(ray)?.id).toBe("pal-fox");
    const compiled: THREE.Object3D[] = [];
    onlyDrawn(her).traverse(object => compiled.push(object));
    expect(compiled.some(drawnTogether)).toBe(false);
    expect(compiled.some(object => object.name === TOGETHER)).toBe(true);
    rig.dispose();
  });
});
