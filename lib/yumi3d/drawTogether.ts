import * as THREE from "three";

import { Bones } from "./bones";
import { tendrilOf } from "./skin/tendrils";
import type { Tendril } from "./souls/creatures";

/* =========================================================
   Moving parts, drawn together (Chi, 2026-12-15: 目前很卡，像是主頁商店頁
   甚至其他頁等等，徹底檢查出問題來源)

   A grown little one is built of a hundred to four hundred parts: every
   plate, feather, crystal and tooth its own mesh, because its soul turns
   them. Each was set up and drawn by itself, every frame and again in her
   reflection, and that, not the triangles, was what Home spent its frame on:
   three guardians were over six hundred draws, and an iPhone's engine fell
   from sixty frames a second to thirty.

   `drawTogether` draws them as a dozen. Every part that keeps its shape is
   copied into one mesh for each kind of surface, and each copy is carried by
   the part it was copied from, as a bone carries skin: the soul still turns,
   moves, grows and hides the parts themselves, and knows nothing of it. The
   parts stay in the tree, drawn by no camera (their layers off, as a part
   taken into the one skin is, skin/), still there for a finger to land on
   (outfit.ts, pieceAt).

   Plain surfaces that differ only in their colour, light, opacity, gloss,
   lacquer and metal are one kind: those are read from the parts' own materials
   each time they are drawn (`tones`), so a soul may still light one up. So are
   surfaces of realism/skin.ts of one kind, with all that skin is worked out
   from (2026-12-28): a parrot's eight tail feathers of forty triangles, each
   lit by its own word, took a millisecond of every frame in an iPhone's
   engine for being eight draws, a chameleon's seven stones as much, and a
   bird's two eyes, whose third lids each come from their own side.

   A tail, a tentacle or a flame that bends (souls/creatures.ts, Tendril) is
   carried by its rings: its points are placed by the graphics card, and
   nothing is worked out or sent for each of them any more.

   Left as they are: anything else that changes its shape as it goes (a fin,
   a wing's cloak), fur, sprites, motes, and any material with a program this
   does not know.

   Same triangles, same places, same look. tests/yumiDrawTogether.test.ts
   plays every form through a day and holds each point of it to the part it
   came from.
   ========================================================= */

/** How many different plain materials one mesh carries: four vec4 each, and WebGL promises 256 in all. Of realism/skin.ts's fewer, of seven each. */
const TONES = 24, SKIN_TONES = 8;
const PER_TONE = 16, PER_SKIN_TONE = 28;

/** Its own name among a piece's parts: the engine's, so nothing takes it for the piece (souls/ends.ts, skin/). */
export const TOGETHER = "life-together";

type Part = {
  mesh: THREE.Mesh;
  /** Where it is in the piece as built. A part built at no size (its soul grows it) is taken at full size. */
  rest: THREE.Matrix4;
  /** Its bone, or the first of its rings'. */
  bone: number;
  tendril: Tendril | null;
};

const NOWHERE = new Float32Array(16);
const bare = (value: number) => (Math.abs(value) < 1e-5 ? 1 : value);

/** The bones: the parts themselves, and a tendril's rings. One that is hidden, or in something hidden, is drawn at no size. */
class Carriers extends Bones {
  private readonly shown: Uint8Array;
  private readonly moved = new THREE.Matrix4();
  constructor(
    carriers: readonly THREE.Object3D[],
    inverses: THREE.Matrix4[],
    /** Every node between the piece and its parts, each after its parent. */
    private readonly tree: ReadonlyArray<{ node: THREE.Object3D; up: number }>,
    private readonly place: readonly number[],
    private readonly rings: ReadonlyArray<{ tendril: Tendril; ring: number } | null>,
  ) {
    super(carriers as unknown as THREE.Bone[], inverses);
    this.shown = new Uint8Array(tree.length);
  }

  override update() {
    const { tree, shown, place, rings, bones, boneInverses, moved } = this;
    for (let i = 0; i < tree.length; i += 1) shown[i] = tree[i].node.visible && (tree[i].up < 0 || shown[tree[i].up]) ? 1 : 0;
    let changed = false;
    for (let i = 0; i < bones.length; i += 1) {
      const ring = rings[i];
      const e = !shown[place[i]] ? NOWHERE
        : ring ? ring.tendril.place(ring.ring, moved).premultiply(bones[i].matrixWorld).elements
          : moved.multiplyMatrices(bones[i].matrixWorld, boneInverses[i]).elements;
      if (this.put(i, e)) changed = true;
    }
    if (changed) this.send();
  }
}

const isPlain = (material: THREE.Material): material is THREE.MeshStandardMaterial =>
  (material as THREE.MeshStandardMaterial).isMeshStandardMaterial && !Object.hasOwn(material, "onBeforeCompile");

/** What realism/skin.ts gives a surface of its own: read here, never changed. */
type Skin = {
  uSkinTint: { value: THREE.Color }; uSkinGlow: { value: THREE.Color }; uSkinDepth: { value: number }; uSkinCell: { value: number };
  uSkinFlow: { value: THREE.Vector3 }; uSkinUnit: { value: number }; uSkinPupil: { value: THREE.Vector2 };
};
const skinOf = (material: THREE.Material) => material.userData.skin as Skin | undefined;

/** Skin, scales, eyes, feathers (realism/skin.ts): read from where each point was built, which it keeps. Fur stands out from its own part. */
const known = (material: THREE.Material) =>
  !(material as THREE.ShaderMaterial).isShaderMaterial && (!Object.hasOwn(material, "onBeforeCompile") || !!material.userData.skin);

/** Whether it can be drawn with the others: it keeps its shape, or bends by rings. */
function carried(object: THREE.Object3D): object is THREE.Mesh {
  const mesh = object as THREE.Mesh;
  if (!mesh.isMesh || mesh.layers.mask === 0 || mesh.name === "fur") return false;
  if ((mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(mesh.material)) return false;
  if (Object.hasOwn(mesh, "onBeforeRender") || Object.hasOwn(mesh, "onAfterRender") || !known(mesh.material)) return false;
  const { geometry } = mesh;
  if (!geometry.attributes.position || !geometry.attributes.normal || Object.keys(geometry.morphAttributes).length) return false;
  if (geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity) return false;
  // Fur grown on a tendril is drawn from the tendril's own points.
  const bends = !!tendrilOf(mesh) && !mesh.children.some(child => child.name === "fur");
  return Object.entries(geometry.attributes).every(([name, a]) =>
    a instanceof THREE.BufferAttribute && (a.usage === THREE.StaticDrawUsage || (bends && (name === "position" || name === "normal"))));
}

/** What a tone carries, and what makes no difference to the picture (three reads envMapIntensity only for a map of its own). */
const TONED = new Set(["color", "opacity", "emissive", "emissiveIntensity", "roughness", "metalness", "sheenColor", "_sheen", "_clearcoat", "clearcoatRoughness"]);
const IDLE = new Set(["uuid", "name", "version", "userData", "defines", "_listeners", "clippingPlanes", "onBeforeCompile", "customProgramCacheKey"]);

/** Everything else about a plain material: two with the same of these are one kind. */
function kindOf(material: THREE.MeshStandardMaterial): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(material) as Array<[string, unknown]>) {
    if (IDLE.has(key) || TONED.has(key) || value === null || value === undefined) continue;
    if (key === "envMapIntensity" && !material.envMap) continue;
    if (value instanceof THREE.Color) parts.push(`${key}:${value.r},${value.g},${value.b}`);
    else if (value instanceof THREE.Texture) parts.push(`${key}:${value.uuid}`);
    else if (value instanceof THREE.Vector2) parts.push(`${key}:${value.x},${value.y}`);
    else if (typeof value !== "object") parts.push(`${key}:${String(value)}`);
    else if (Array.isArray(value)) parts.push(`${key}:${value.join(",")}`);
  }
  const { sheen = 0, clearcoat = 0 } = material as THREE.MeshPhysicalMaterial;
  if (sheen > 0) parts.push("sheen");
  if (clearcoat > 0) parts.push("lacquer");
  return parts.join("|");
}

/** The same of one of realism/skin.ts, or null where it is drawn by itself: what is seen through is drawn in its turn, from the back. */
function skinKindOf(material: THREE.Material): string | null {
  const kind = (material.userData.real as { skin?: { kind?: string } } | undefined)?.skin?.kind;
  return kind && skinOf(material) && !material.transparent ? `${kind}|${kindOf(material as THREE.MeshStandardMaterial)}` : null;
}

const MAPS = ["map", "alphaMap", "aoMap", "bumpMap", "emissiveMap", "lightMap", "metalnessMap", "normalMap", "roughnessMap", "displacementMap", "clearcoatMap", "clearcoatNormalMap", "clearcoatRoughnessMap", "iridescenceMap", "iridescenceThicknessMap", "sheenColorMap", "sheenRoughnessMap", "specularColorMap", "specularIntensityMap", "thicknessMap", "transmissionMap"] as const;

/** The attributes its surface reads, beside where it is and which way it faces. */
function reads(material: THREE.Material, geometry: THREE.BufferGeometry): string[] {
  if (!isPlain(material)) return Object.keys(geometry.attributes).filter(name => name !== "position" && name !== "normal").sort();
  const wanted: string[] = [];
  const mapped = MAPS.some(key => (material as unknown as Record<string, unknown>)[key]);
  for (const name of Object.keys(geometry.attributes)) if ((name.startsWith("uv") && mapped) || (name === "color" && material.vertexColors)) wanted.push(name);
  return wanted.sort();
}

const shapeOf = (geometry: THREE.BufferGeometry, names: readonly string[]) =>
  names.map(name => { const { itemSize, normalized, array } = geometry.attributes[name]; return `${name}:${itemSize}:${normalized}:${array.constructor.name}`; }).join(",");

/* Each point's tone travels in its second bone's place, whose weight is nothing. */
const VERTEX_HEAD = /* glsl */ `
uniform vec4 uTones[${TONES * 4}];
flat varying vec4 vToneA;
flat varying vec4 vToneB;
flat varying vec4 vToneC;
flat varying vec2 vToneD;
`;
const VERTEX_BODY = /* glsl */ `
{
  int tone = int(skinIndex.y + 0.5) * 4;
  vToneA = uTones[tone];
  vToneB = uTones[tone + 1];
  vToneC = uTones[tone + 2];
  vToneD = uTones[tone + 3].xy;
}
mat4 boneMatX = getBoneMatrix(skinIndex.x);
`;
/* One bone a point: one matrix read, not four. */
const NORMAL_BODY = /* glsl */ `
mat4 skinMatrix = bindMatrixInverse * boneMatX;
objectNormal = mat3(skinMatrix) * objectNormal;
`;
const POINT_BODY = /* glsl */ `
transformed = (skinMatrix * vec4(transformed, 1.0)).xyz;
`;
const FRAGMENT_HEAD = /* glsl */ `
flat varying vec4 vToneA;
flat varying vec4 vToneB;
flat varying vec4 vToneC;
flat varying vec2 vToneD;
`;

/** Every change it makes to three's own program, by what it replaces (the test holds that three still has each). */
export const TONE_SWAPS = {
  vertex: [
    ["#include <skinbase_vertex>", VERTEX_BODY],
    ["#include <skinnormal_vertex>", NORMAL_BODY],
    ["#include <skinning_vertex>", POINT_BODY],
  ],
  fragment: [
    ["vec4 diffuseColor = vec4( diffuse, opacity );", "vec4 diffuseColor = vToneA;"],
    ["vec3 totalEmissiveRadiance = emissive;", "vec3 totalEmissiveRadiance = vToneB.rgb;"],
    ["#include <roughnessmap_fragment>", THREE.ShaderChunk.roughnessmap_fragment.replace("= roughness;", "= vToneB.a;")],
    ["#include <metalnessmap_fragment>", THREE.ShaderChunk.metalnessmap_fragment.replace("= metalness;", "= vToneC.a;")],
    ["#include <lights_physical_fragment>", THREE.ShaderChunk.lights_physical_fragment.replace("material.sheenColor = sheenColor;", "material.sheenColor = vToneC.rgb;")
      .replace("material.clearcoat = clearcoat;", "material.clearcoat = vToneD.x;").replace("material.clearcoatRoughness = clearcoatRoughness;", "material.clearcoatRoughness = vToneD.y;")],
  ],
} as const;

/** What it changes in a skin's own text besides: each of its uniforms is what its tone says. */
export const SKIN_SWAPS = [
  ["uniform vec3 uSkinTint;", "#define uSkinTint uTones[vTone + 3].rgb"],
  ["uniform float uSkinDepth;", "#define uSkinDepth uTones[vTone + 3].a"],
  ["uniform vec3 uSkinGlow;", "#define uSkinGlow uTones[vTone + 4].rgb"],
  ["uniform float uSkinCell;", "#define uSkinCell uTones[vTone + 4].a"],
  ["uniform vec3 uSkinFlow;", "#define uSkinFlow uTones[vTone + 5].xyz"],
  ["uniform float uSkinUnit;", "#define uSkinUnit uTones[vTone + 5].w"],
  ["uniform vec2 uSkinPupil;", "#define uSkinPupil uTones[vTone + 6].xy"],
] as const;
/* Seven vec4 each, too many to pass from point to pixel with all that such a
   surface passes already (some phones take fifteen in all, and draw nothing
   past that): only which tone it is goes, and they are looked up there. */
const SKIN_VERTEX_HEAD = "flat varying int vTone;\n";
const SKIN_VERTEX_BODY = /* glsl */ `
vTone = int(skinIndex.y + 0.5) * 7;
mat4 boneMatX = getBoneMatrix(skinIndex.x);
`;
const SKIN_FRAGMENT_HEAD = /* glsl */ `
uniform vec4 uTones[${SKIN_TONES * 7}];
flat varying int vTone;
#define vToneA uTones[vTone]
#define vToneB uTones[vTone + 1]
#define vToneC uTones[vTone + 2]
#define vToneD uTones[vTone + 6].zw
`;
const swapped = (text: string, swaps: ReadonlyArray<readonly [string, string]>) => swaps.reduce((all, [from, to]) => all.replace(from, to), text);

/** One material that draws every tone of its kind. */
function toned(like: THREE.MeshStandardMaterial, tones: readonly THREE.MeshStandardMaterial[]) {
  const material = like.clone(), skin = skinOf(like);
  // As it is now: what draws a part of the same surface by itself has its own light put on it (realism/light.ts), and this one's comes after.
  const itself = like.onBeforeCompile;
  // The uniforms are in the points instead.
  material.color.set(0xffffff);
  // (What kind of surface it is, for whoever lights it: realism/light.ts.)
  material.userData = skin ? { real: like.userData.real, skin } : {};
  const per = skin ? PER_SKIN_TONE : PER_TONE, values = new Float32Array((skin ? SKIN_TONES : TONES) * per);
  material.onBeforeCompile = (shader, renderer) => {
    if (skin) itself.call(like, shader, renderer);
    shader.uniforms.uTones = { value: values };
    const [[base], ...bones] = TONE_SWAPS.vertex;
    shader.vertexShader = skin ? SKIN_VERTEX_HEAD + swapped(shader.vertexShader, [[base, SKIN_VERTEX_BODY], ...bones]) : VERTEX_HEAD + swapped(shader.vertexShader, TONE_SWAPS.vertex);
    shader.fragmentShader = (skin ? SKIN_FRAGMENT_HEAD : FRAGMENT_HEAD) + swapped(shader.fragmentShader, skin ? [...TONE_SWAPS.fragment, ...SKIN_SWAPS] : TONE_SWAPS.fragment);
  };
  const key = skin ? `${like.customProgramCacheKey()}-tones-2` : "yumi-tones-2";
  material.customProgramCacheKey = () => key;
  const read = () => {
    for (let i = 0; i < tones.length; i += 1) {
      const { color, opacity, emissive, emissiveIntensity, roughness, metalness } = tones[i];
      const at = i * per;
      values[at] = color.r; values[at + 1] = color.g; values[at + 2] = color.b; values[at + 3] = opacity;
      values[at + 4] = emissive.r * emissiveIntensity; values[at + 5] = emissive.g * emissiveIntensity; values[at + 6] = emissive.b * emissiveIntensity; values[at + 7] = roughness;
      const { sheen = 0, sheenColor, clearcoat = 0, clearcoatRoughness = 0 } = tones[i] as THREE.MeshPhysicalMaterial, lacquer = at + per - (skin ? 2 : 4);
      if (sheen > 0) { values[at + 8] = sheenColor.r * sheen; values[at + 9] = sheenColor.g * sheen; values[at + 10] = sheenColor.b * sheen; }
      values[at + 11] = metalness;
      values[lacquer] = clearcoat; values[lacquer + 1] = clearcoatRoughness;
      const own = skin && skinOf(tones[i]);
      if (!own) continue;
      own.uSkinTint.value.toArray(values, at + 12);
      values[at + 15] = own.uSkinDepth.value;
      own.uSkinGlow.value.toArray(values, at + 16);
      values[at + 19] = own.uSkinCell.value;
      own.uSkinFlow.value.toArray(values, at + 20);
      values[at + 23] = own.uSkinUnit.value;
      own.uSkinPupil.value.toArray(values, at + 24);
    }
  };
  read();
  material.userData.tones = values;
  return { material, read };
}

type Group = { parts: Part[]; tones: THREE.MeshStandardMaterial[] | null; names: string[] };

/** Of a mesh that draws several surfaces as one: how many parts wear each, and where those all are as they rest. */
type Surface = { material: THREE.Material; parts: number; box: THREE.Box3 };
const surfaces = new WeakMap<THREE.BufferGeometry, Surface[]>();
export const surfacesOf = (geometry: THREE.BufferGeometry): readonly Surface[] | undefined => surfaces.get(geometry);

const facing = new THREE.Matrix3();
/** Three numbers a point, as they lie. */
const numbersIn = (a: THREE.BufferAttribute) =>
  a.array instanceof Float32Array && a.itemSize === 3 ? a.array : Float32Array.from({ length: a.count * 3 }, (_, i) => a.getComponent(Math.floor(i / 3), i % 3));

/**
 * The parts' points in one geometry, each where it rests in the piece (a
 * tendril's, on its ring), and held by its part's bone. Three's own steps
 * written out: a grown one is tens of thousands of points, and a call for each
 * of them was half of what drawing it together took on a phone.
 */
function copied({ parts, tones, names }: Group): THREE.BufferGeometry {
  let points = 0, corners = 0;
  for (const { mesh } of parts) {
    const count = mesh.geometry.attributes.position.count;
    points += count;
    corners += mesh.geometry.index?.count ?? count;
  }
  const position = new Float32Array(points * 3), normal = new Float32Array(points * 3);
  const skinIndex = new Uint16Array(points * 4), skinWeight = new Uint8Array(points * 4);
  const index = points > 65_535 ? new Uint32Array(corners) : new Uint16Array(corners);
  const first = parts[0].mesh.geometry;
  const rest = names.map(name => {
    const { itemSize, normalized, array } = first.attributes[name];
    const Kind = array.constructor as new (length: number) => Float32Array;
    return { name, itemSize, normalized, array: new Kind(points * itemSize) };
  });
  // Where it all is as it rests, whatever frame its points are kept in.
  const bounds = new THREE.Box3(), here = new THREE.Box3(), each = tones?.map((material): Surface => ({ material, parts: 0, box: new THREE.Box3() }));
  let v = 0, c = 0;
  for (const { mesh, rest: matrix, bone, tendril } of parts) {
    const { attributes, index: own } = mesh.geometry;
    const at = attributes.position as THREE.BufferAttribute, P = numbersIn(at), N = numbersIn(attributes.normal as THREE.BufferAttribute);
    const tone = tones ? tones.indexOf(mesh.material as THREE.MeshStandardMaterial) : 0;
    const m = matrix.elements, f = facing.getNormalMatrix(matrix).elements;
    const around = tendril ? at.count / tendril.count : 1, of = each?.[tone], { min, max } = here.makeEmpty();
    for (let i = 0; i < at.count; i += 1) {
      const to = (v + i) * 3, a = P[i * 3], b = P[i * 3 + 1], d = P[i * 3 + 2], w = 1 / (m[3] * a + m[7] * b + m[11] * d + m[15]);
      const x = (m[0] * a + m[4] * b + m[8] * d + m[12]) * w, y = (m[1] * a + m[5] * b + m[9] * d + m[13]) * w, z = (m[2] * a + m[6] * b + m[10] * d + m[14]) * w;
      if (x < min.x) min.x = x;
      if (y < min.y) min.y = y;
      if (z < min.z) min.z = z;
      if (x > max.x) max.x = x;
      if (y > max.y) max.y = y;
      if (z > max.z) max.z = z;
      if (tendril) tendril.built(i, position, normal, to);
      else {
        position[to] = x; position[to + 1] = y; position[to + 2] = z;
        const p = N[i * 3], q = N[i * 3 + 1], r = N[i * 3 + 2], nx = f[0] * p + f[3] * q + f[6] * r, ny = f[1] * p + f[4] * q + f[7] * r, nz = f[2] * p + f[5] * q + f[8] * r;
        const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        normal[to] = nx * l; normal[to + 1] = ny * l; normal[to + 2] = nz * l;
      }
      skinIndex[(v + i) * 4] = bone + (tendril ? Math.floor(i / around) : 0);
      skinIndex[(v + i) * 4 + 1] = tone;
      skinWeight[(v + i) * 4] = 255;
    }
    bounds.union(here);
    if (of) { of.parts += 1; of.box.union(here); }
    for (const { name, itemSize, array } of rest) array.set(attributes[name].array as Float32Array, v * itemSize);
    const count = own?.count ?? at.count;
    // A mirrored part's triangles are turned round: three does that for a mesh of its own.
    const mirrored = matrix.determinant() < 0;
    for (let i = 0; i < count; i += 1) {
      const from = mirrored ? i - (i % 3) + (2 - (i % 3)) : i;
      index[c + i] = v + (own ? own.getX(from) : from);
    }
    v += at.count;
    c += count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  for (const { name, itemSize, normalized, array } of rest) geometry.setAttribute(name, new THREE.BufferAttribute(array, itemSize, normalized));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4, true));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.boundingBox = bounds;
  geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  if (each) surfaces.set(geometry, each);
  return geometry;
}

/** Which parts of a piece now draw nothing themselves, but may still be touched. */
export const drawnTogether = (object: THREE.Object3D) => object.userData.together === true;

/**
 * Draws every part of these that keeps its shape, or bends by rings, together
 * with the others of its kind. Once, when a piece is whole and alive, before it has moved.
 */
export function drawTogether(roots: readonly THREE.Object3D[]) {
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    const tree: Array<{ node: THREE.Object3D; up: number }> = [];
    const parts: Part[] = [];
    const carriers: THREE.Object3D[] = [], inverses: THREE.Matrix4[] = [], place: number[] = [];
    const rings: Array<{ tendril: Tendril; ring: number } | null> = [];
    const scale = new THREE.Vector3();
    const walk = (object: THREE.Object3D, up: number, rest: THREE.Matrix4) => {
      const here = tree.push({ node: object, up }) - 1;
      if (carried(object)) {
        const tendril = tendrilOf(object) ?? null;
        parts.push({ mesh: object, rest, bone: carriers.length, tendril });
        const inverse = rest.clone().invert();
        for (let ring = 0; ring < (tendril?.count ?? 1); ring += 1) {
          carriers.push(object);
          inverses.push(inverse);
          place.push(here);
          rings.push(tendril && { tendril, ring });
        }
      }
      for (const child of object.children) {
        const own = new THREE.Matrix4();
        if (child.matrixAutoUpdate) own.compose(child.position, child.quaternion, scale.set(bare(child.scale.x), bare(child.scale.y), bare(child.scale.z)));
        else own.copy(child.matrix);
        walk(child, here, own.premultiply(rest));
      }
    };
    walk(root, -1, new THREE.Matrix4());

    const groups = new Map<string, Group[]>();
    // (Four hundred parts are of some sixty materials, and what one is takes a while to say.)
    const kinds = new Map<THREE.Material, { kind: string; most: number; tones: boolean }>();
    const saidOf = (material: THREE.Material) => {
      const plain = isPlain(material), skin = plain ? null : skinKindOf(material);
      const said = { kind: plain ? kindOf(material) : skin ?? material.uuid, most: plain ? TONES : SKIN_TONES, tones: plain || !!skin };
      kinds.set(material, said);
      return said;
    };
    for (const part of parts) {
      const { mesh } = part;
      const material = mesh.material as THREE.MeshStandardMaterial, { kind, most, tones } = kinds.get(material) ?? saidOf(material);
      const names = reads(material, mesh.geometry);
      const key = [kind, shapeOf(mesh.geometry, names), mesh.layers.mask, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder].join("#");
      const alike = groups.get(key) ?? groups.set(key, []).get(key)!;
      let group = alike[alike.length - 1];
      if (!group || (group.tones && !group.tones.includes(material) && group.tones.length >= most)) {
        group = { parts: [], tones: tones ? [] : null, names };
        alike.push(group);
      }
      group.parts.push(part);
      if (group.tones && !group.tones.includes(material)) group.tones.push(material);
    }

    let bones: Carriers | null = null;
    for (const group of [...groups.values()].flat()) {
      const first = group.parts[0].mesh;
      const look = first.material as THREE.Material;
      /* Glass seen from both sides is drawn twice by three, the far side and
         then the near, its program looked up afresh for each, every frame.
         Where it hides nothing behind it, once is the same; where it does,
         it is two meshes here, whose programs never change. */
      const bothSides = !!group.tones && look.transparent && look.side === THREE.DoubleSide && !look.forceSinglePass;
      if (group.parts.length < 2 && !bothSides && !group.parts[0].tendril) continue;
      const geometry = copied(group);
      const sides = !bothSides ? [look.side] : look.depthWrite ? [THREE.BackSide, THREE.FrontSide] : [THREE.DoubleSide];
      bones ??= new Carriers(carriers, inverses, tree, place, rings);
      for (const side of sides) {
        const tone = group.tones ? toned(first.material as THREE.MeshStandardMaterial, group.tones) : null;
        if (tone) { tone.material.side = side; tone.material.forceSinglePass = true; }
        const one = new THREE.SkinnedMesh(geometry, tone?.material ?? look);
        one.name = TOGETHER;
        one.layers.mask = first.layers.mask;
        one.castShadow = first.castShadow;
        one.receiveShadow = first.receiveShadow;
        one.renderOrder = first.renderOrder;
        one.frustumCulled = false;
        one.boundingBox = geometry.boundingBox!.clone();
        one.boundingSphere = geometry.boundingSphere!.clone();
        one.raycast = () => {};
        if (tone) one.onBeforeRender = tone.read;
        one.bind(bones, new THREE.Matrix4());
        root.add(one);
        one.updateMatrixWorld(true);
      }
      for (const { mesh } of group.parts) {
        mesh.userData.together = true;
        mesh.layers.disableAll();
      }
    }
  }
}

/**
 * What of a piece is worth a program, for `compileAsync(onlyDrawn(piece), camera, scene)`:
 * three compiles every material it finds, those of the parts nothing draws
 * any more included. Its lights, if any, are counted with the scene it is in.
 */
export function onlyDrawn(root: THREE.Object3D): THREE.Object3D {
  return {
    traverse: (call: (object: THREE.Object3D) => void) => root.traverse(object => { if (object.layers.mask !== 0) call(object); }),
    traverseVisible: () => {},
  } as unknown as THREE.Object3D;
}

/** One object by itself, without its children, for `compile(only(object), camera, scene)`. */
export function only(object: THREE.Object3D): THREE.Object3D {
  return { traverse: (call: (object: THREE.Object3D) => void) => call(object), traverseVisible: () => {} } as unknown as THREE.Object3D;
}
