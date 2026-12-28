import * as THREE from "three";

import { pictureOf } from "./elsewhere";
import { IN_MIRROR, solidThatFades } from "./layers";
import { HAIRS, lightWool, roomOf } from "./light";
import type { Making } from "./making";
import { picture } from "./tuftPictures";
import { layTufts } from "./tufts";
import { clothPicture, STITCHES, type Cloth, type ClothKind } from "./yarnPictures";

/* =========================================================
   Wool that was spun and knitted, woven, or beaten into felt (Chi,
   2026-12-27: 毛線毛氈類飾品; 所有毛髮應該可以做的更細節更質感). A beanie and
   a beret were as smooth as paint, and what tells the hand of a cloth from
   across a table is how it is made: columns of little Vs, each a yarn of
   three plies; a mat of hairs that lie every way; and at its edge, always, a
   few of them standing out.

   A builder says what a material is (`yarn`), and `spinning`, run once a
   piece is whole and its still parts are drawn together, does the rest:
     - the cloth is a picture drawn fibre by fibre (yarnPictures.ts), which
       says of each point how it leans to the light and how open it is. From
       afar it is its own average, so a piece has the colour it always had;
     - how it lies is measured on each surface once: how many stitches go
       round it and how many up it, from how long its u and its v are where
       it is worn, so a cuff and a crown are knitted of the same yarn. Felt
       has no way of its own, and is laid on from three sides;
     - the stray hairs are a few hundred small cards that stand up at the
       outline and nowhere else.

   The material stays the one it was (its shader extended), and no triangle is
   added to the piece.
   ========================================================= */

export type YarnOptions = {
  /** Knitted plain (columns of Vs), knitted in ribs, woven over and under, felted, the cut ends of a pompom, or a fleece as it was shorn (locks of it, tufts.ts: only on what does not move by itself). */
  kind: "knit" | "rib" | "weave" | "felt" | "pile" | "fleece";
  /** How wide a stitch is or a woven thread, or a whole patch of felt: in the piece's own frame. */
  size?: number;
  /** Its columns run round it, not up it. */
  turned?: boolean;
  /** How far the stray hairs stand out of it, in the piece's own frame; 0 for none. */
  strays?: number;
};

/** What each is drawn with, how big, how deep, how far its hairs stand out, and how much light comes through them at its edge. */
const WAYS = {
  knit: { of: "knit", size: 0.062, deep: 1.15, strays: 0.026, edge: 0.5 },
  rib: { of: "rib", size: 0.056, deep: 1.15, strays: 0.026, edge: 0.5 },
  weave: { of: "weave", size: 0.03, deep: 0.9, strays: 0.014, edge: 0.3 },
  felt: { of: "felt", size: 0.46, deep: 0.75, strays: 0.014, edge: 0.3 },
  pile: { of: "felt", size: 0.4, deep: 1.3, strays: 0.045, edge: 0.5 },
  fleece: { of: "felt", size: 0.4, deep: 1.3, strays: 0, edge: 0 },
} as const satisfies Record<YarnOptions["kind"], { of: ClothKind; size: number; deep: number; strays: number; edge: number }>;
/** How tall a stitch is, of how wide. */
const TALL = 0.8;
/** Felt lies every way. */
const everyWay = (kind: YarnOptions["kind"]) => WAYS[kind].of === "felt";
/** Half of how big a lock of fleece is, in the piece's own frame. */
const LOCK = 0.046;
const DEEP = new THREE.Color(0.7, 0.52, 0.34);

/** Says what a cloth is made of. (On the material, or on one part for that part.) */
export function yarn<T extends THREE.Material | THREE.Object3D>(of: T, options: YarnOptions): T {
  of.userData.yarn = options;
  return of;
}

const VERTEX_HEAD = /* glsl */ `
attribute vec3 yarnAt;
varying vec3 vYarn;
#ifdef YARN_ROUND
attribute vec3 yarnOut;
varying vec3 vYarnOut;
#endif
`;
const VERTEX = /* glsl */ `
#include <begin_vertex>
vYarn = yarnAt;
#ifdef YARN_ROUND
vYarnOut = yarnOut;
#endif
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform sampler2D uYarnIs;
uniform vec4 uYarn;
uniform vec2 uYarnTile;
varying vec3 vYarn;
#ifdef YARN_ROUND
varying vec3 vYarnOut;
#endif
vec3 yarnLean = vec3(0.0);
`;

const COLOUR = /* glsl */ `
#include <color_fragment>
{
  float yarnOpen;
  #ifdef YARN_ROUND
  vec3 w = vYarnOut * vYarnOut;
  w *= w;
  w /= w.x + w.y + w.z + 1e-5;
  vec3 a = texture2D(uYarnIs, vYarn.zy).rgb, b = texture2D(uYarnIs, vYarn.xz).rgb, c = texture2D(uYarnIs, vYarn.xy).rgb;
  yarnOpen = a.b * w.x + b.b * w.y + c.b * w.z;
  a.rg = a.rg * 2.0 - 1.0; b.rg = b.rg * 2.0 - 1.0; c.rg = c.rg * 2.0 - 1.0;
  yarnLean = vec3(0.0, a.g, a.r) * w.x + vec3(b.r, 0.0, b.g) * w.y + vec3(c.r, c.g, 0.0) * w.z;
  // Thicker here, thinner there.
  yarnOpen *= 0.72 + 0.28 * uYarn.y * texture2D(uYarnIs, (vYarn.xy + vYarn.zx) * 0.13, 3.0).b;
  #else
  // Toward a crown its columns are knitted two together, or they would be narrower than the yarn: eight of them at a time, each eight at its own height.
  float few = exp2(-floor(clamp(0.5 - log2(max(vYarn.z, 0.02)) + fract(sin(floor(vYarn.x / 8.0) * 12.9) * 437.5) * 0.5 - 0.25, 0.0, 3.0)));
  vec2 per = vec2(few, 1.0) * uYarnTile;
  vec3 a = textureGrad(uYarnIs, vYarn.xy * per, dFdx(vYarn.xy) * per, dFdy(vYarn.xy) * per).rgb;
  yarnOpen = a.b;
  yarnLean.xy = a.rg * 2.0 - 1.0;
  #endif
  diffuseColor.rgb *= yarnOpen * uYarn.y;
  // At its edge light comes through the hairs of it.
  float yarnEdge = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
  diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.3 + 0.015, vec3(1.0)), yarnEdge * yarnEdge * yarnEdge * yarnEdge * uYarn.z);
}
`;

const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
{
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), a = cross(q1, normal), b = cross(normal, q0);
  #ifdef YARN_ROUND
  float d = dot(q0, a) * faceDirection;
  vec2 rises = vec2(dot(yarnLean, dFdx(vYarn)), dot(yarnLean, dFdy(vYarn))) * uYarn.x * uYarn.w;
  normal = normalize(abs(d) * normal + sign(d) * (rises.x * a + rises.y * b));
  #else
  vec2 s0 = dFdx(vYarn.xy), s1 = dFdy(vYarn.xy);
  vec3 t = a * s0.x + b * s1.x, u = a * s0.y + b * s1.y;
  float big = max(dot(t, t), dot(u, u));
  normal = normalize(normal + (t * yarnLean.x + u * yarnLean.y) * (big > 0.0 ? uYarn.x * faceDirection * inversesqrt(big) : 0.0));
  #endif
}
`;

const pictures = new Map<ClothKind, { texture: THREE.DataTexture; mean: number }>();
function textured({ data, wide, tall }: { data: Uint8Array; wide: number; tall: number }, repeats: boolean) {
  const texture = new THREE.DataTexture(data, wide, tall, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  if (repeats) { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 4; }
  texture.needsUpdate = true;
  return texture;
}
/** A cloth's picture, drawn the first time one is worn, and kept. */
function* clothOf(kind: ClothKind): Making<{ texture: THREE.DataTexture; mean: number }> {
  const known = pictures.get(kind);
  if (known) return known;
  const { data, size, mean }: Cloth = yield* pictureOf(kind, () => clothPicture(kind)), made = pictures.get(kind) ?? { texture: textured({ data, wide: size, tall: size }, true), mean };
  pictures.set(kind, made);
  return made;
}

function* made(material: THREE.MeshStandardMaterial, options: YarnOptions, scale: number): Making<void> {
  if (material.userData.spun) return;
  material.userData.spun = true;
  const { of, size, deep, edge } = WAYS[options.kind], round = everyWay(options.kind), { texture, mean } = yield* clothOf(of), [across, up] = STITCHES[of];
  const uniforms = { uYarnIs: { value: texture }, uYarn: { value: new THREE.Vector4(deep, 1 / mean, edge, (options.size ?? size) * scale) }, uYarnTile: { value: new THREE.Vector2(1 / across, 1 / up) } };
  if (round) material.defines = { ...material.defines, YARN_ROUND: "" };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <begin_vertex>", VERTEX);
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader.replace("#include <color_fragment>", COLOUR).replace("#include <normal_fragment_maps>", NORMAL);
  };
  material.customProgramCacheKey = () => `yumi-yarn-${round ? "round" : "laid"}`;
  material.needsUpdate = true;
}

const toPiece = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

/** Which surface each corner is on: those that share a triangle are on one, and those that stand on the same place, facing the same way, with the same uv. (Merged parts share nothing.) */
function surfaces(geometry: THREE.BufferGeometry, corners: number, at: (i: number) => number) {
  const { position, normal, uv } = geometry.attributes, n = position.count, to = Int32Array.from({ length: n }, (_, i) => i), first = new Map<string, number>();
  const top = (i: number) => { while (to[i] !== i) { to[i] = to[to[i]]; i = to[i]; } return i; }, join = (i: number, j: number) => { const p = top(i), q = top(j); if (p !== q) to[Math.max(p, q)] = Math.min(p, q); };
  const near = (of: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined, i: number, by: number) => { let s = ""; for (let k = 0; of && k < of.itemSize; k += 1) s += `${Math.round(of.getComponent(i, k) * by)},`; return s; };
  for (let i = 0; i < n; i += 1) {
    const key = near(position, i, 1e4) + near(normal, i, 50) + near(uv, i, 1e3), known = first.get(key);
    if (known === undefined) first.set(key, i); else join(known, i);
  }
  for (let i = 0; i + 2 < corners; i += 3) { join(at(i), at(i + 1)); join(at(i), at(i + 2)); }
  for (let i = 0; i < n; i += 1) to[i] = top(i);
  return to;
}

/** Counts the stitches on a part: how many columns there are to each step of its u and rows to each of its v, as it is worn. */
function counted(geometry: THREE.BufferGeometry, options: YarnOptions, of: THREE.Matrix4) {
  const P = geometry.getAttribute("position"), T = geometry.getAttribute("uv"), n = P.count, size = options.size ?? WAYS[options.kind].size, out = new Float32Array(n * 3);
  if (everyWay(options.kind)) {
    const N = geometry.getAttribute("normal"), facing = new Float32Array(n * 3), turn = new THREE.Matrix3().getNormalMatrix(of);
    for (let i = 0; i < n; i += 1) {
      a.fromBufferAttribute(P, i).applyMatrix4(of).divideScalar(size).toArray(out, i * 3);
      a.fromBufferAttribute(N, i).applyMatrix3(turn).normalize().toArray(facing, i * 3);
    }
    geometry.setAttribute("yarnAt", new THREE.BufferAttribute(out, 3));
    geometry.setAttribute("yarnOut", new THREE.BufferAttribute(facing, 3));
    return;
  }
  const { index } = geometry, corners = index ? index.count : n, at = (i: number) => (index ? index.getX(i) : i);
  const U = new Float32Array(n), V = new Float32Array(n), W = new Float32Array(n);
  for (let i = 0; i < corners; i += 3) {
    const [i0, i1, i2] = [at(i), at(i + 1), at(i + 2)];
    a.fromBufferAttribute(P, i0).applyMatrix4(of); b.fromBufferAttribute(P, i1).applyMatrix4(of).sub(a); c.fromBufferAttribute(P, i2).applyMatrix4(of).sub(a);
    const u1 = T.getX(i1) - T.getX(i0), v1 = T.getY(i1) - T.getY(i0), u2 = T.getX(i2) - T.getX(i0), v2 = T.getY(i2) - T.getY(i0), det = u1 * v2 - u2 * v1;
    if (Math.abs(det) < 1e-10) continue;
    const lu = Math.hypot(b.x * v2 - c.x * v1, b.y * v2 - c.y * v1, b.z * v2 - c.z * v1) / Math.abs(det), lv = Math.hypot(c.x * u1 - b.x * u2, c.y * u1 - b.y * u2, c.z * u1 - b.z * u2) / Math.abs(det);
    const w = b.cross(c).length();
    for (const k of [i0, i1, i2]) { U[k] += lu * w; V[k] += lv * w; W[k] += w; }
  }
  for (let i = 0; i < n; i += 1) if (W[i] > 0) { U[i] /= W[i]; V[i] /= W[i]; }
  // Each surface that is one is measured by itself: a dome, a cuff, a side of a box, the wall of a cylinder and its two ends.
  const face = surfaces(geometry, corners, at), mostU = new Float32Array(n), mostV = new Float32Array(n), from = new Float32Array(n * 2).fill(Infinity), to = new Float32Array(n * 2).fill(-Infinity);
  for (let i = 0; i < n; i += 1) {
    const k = face[i], u = T.getX(i), v = T.getY(i);
    mostU[k] = Math.max(mostU[k], U[i]); mostV[k] = Math.max(mostV[k], V[i]);
    from[k * 2] = Math.min(from[k * 2], u); to[k * 2] = Math.max(to[k * 2], u); from[k * 2 + 1] = Math.min(from[k * 2 + 1], v); to[k * 2 + 1] = Math.max(to[k * 2 + 1], v);
  }
  const wide = options.kind === "weave" ? size : options.turned ? size * TALL : size, tall = options.kind === "weave" ? size : options.turned ? size : size * TALL;
  /* Where a surface may close on itself, whole stitches: columns by eights, so
     that two may be knitted together, and two of those; rows by as many as a
     picture has, or its ends would not meet. A narrow one, whole columns. */
  const { of: cloth } = WAYS[options.kind], [, rows] = STITCHES[cloth];
  const whole = (l: number, range: number, by: number) => (Math.abs(range - 1) > 1e-3 ? l : l > by * 1.5 ? Math.round(l / by) * by : Math.max(1, Math.round(l)));
  for (let i = 0; i < n; i += 1) {
    const k = face[i], ru = to[k * 2] - from[k * 2], rv = to[k * 2 + 1] - from[k * 2 + 1];
    const x = T.getX(i) * whole(mostU[k] / wide, ru, options.turned ? rows : 8), y = T.getY(i) * whole(mostV[k] / tall, rv, options.turned ? 8 : rows);
    if (options.turned) { out[i * 3] = y; out[i * 3 + 1] = x; out[i * 3 + 2] = V[i] / (mostV[k] || 1); }
    else { out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = U[i] / (mostU[k] || 1); }
  }
  geometry.setAttribute("yarnAt", new THREE.BufferAttribute(out, 3));
}

// ------------------------------------------------------------- the stray hairs

const STRAY_VERTEX = /* glsl */ `
#include <common>
#include <lights_pars_begin>
#include <clipping_planes_pars_vertex>
attribute vec4 strayAt;
attribute vec4 strayOut;
uniform float uReach;
uniform float uNight;
uniform vec3 uColour;
uniform vec3 uSheen;
#ifdef STRAY_MAP
attribute vec2 strayUv;
uniform sampler2D uMap;
uniform mat3 uMapTurn;
#endif
varying vec2 vAt;
varying vec4 vLit;
void main() {
  vec4 root = modelViewMatrix * vec4(strayAt.xyz, 1.0);
  vec3 up = normalize(normalMatrix * strayOut.xyz), V = normalize(-root.xyz);
  float facing = dot(up, V), there = smoothstep(-0.42, -0.12, facing);
  #ifndef STRAY_ALL
  there *= 1.0 - smoothstep(0.12, 0.5, facing);
  #endif
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vAt = vec2(0.0); vLit = vec4(0.0);
  if (there < 0.02) return;
  vec3 Y = normalize(up - V * facing), X = cross(Y, V);
  float own = strayAt.w, big = uReach * length(modelViewMatrix[0].xyz) * (0.75 + 0.5 * fract(own * 7.0));
  vec3 P = root.xyz + (X * position.x + Y * (position.y + 0.72) * mix(1.0, 0.45, saturate(facing)) + V * 0.3) * big;
  gl_Position = projectionMatrix * vec4(P, 1.0);
  vec4 mvPosition = vec4(P, 1.0);
  vAt = vec2((floor(own * 3.999) + (strayOut.w > 0.0 ? position.x : -position.x) * 0.5 + 0.5) * 0.25, position.y * 0.5 + 0.5);
  vec3 coat = uColour, light = mix(vec3(0.82), vec3(0.42, 0.47, 0.56), uNight);
  #ifdef STRAY_MAP
  coat *= texture2D(uMap, (uMapTurn * vec3(strayUv, 1.0)).xy).rgb;
  #endif
  coat += uSheen;
  #if NUM_DIR_LIGHTS > 0
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    vec3 l = directionalLights[i].direction;
    // It is lit from its side, and through from behind it.
    light += directionalLights[i].color * (saturate(dot(up, l) * 0.7 + 0.3) * 0.32 + saturate(-dot(l, V)) * saturate(dot(up, l) + 0.6) * 0.28);
  }
  #endif
  vLit = vec4(coat * light, there);
  #include <clipping_planes_vertex>
}
`;
const STRAY_FRAGMENT = /* glsl */ `
#include <common>
#include <clipping_planes_pars_fragment>
uniform sampler2D uPicture;
varying vec2 vAt;
varying vec4 vLit;
void main() {
  #include <clipping_planes_fragment>
  vec4 seen = texture2D(uPicture, vAt);
  float a = seen.a * vLit.a;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vLit.rgb * (seen.b / max(seen.a, 1e-3)) * 1.12, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

let strayPicture: THREE.DataTexture | null = null;
function* pictured(): Making<THREE.DataTexture> {
  if (strayPicture) return strayPicture;
  const { data, across, down, cell } = yield* pictureOf("stray", () => picture("stray"));
  strayPicture ??= textured({ data, wide: across * cell, tall: down * cell }, false);
  return strayPicture;
}

/** How many there are at most on one part. */
const MOST = 900;

/** Stands a few hundred small cards of stray hairs on a part, each to be seen only while it is at the outline. */
function* strays(part: THREE.Mesh, reach: number, of: THREE.Matrix4, all: boolean): Making<void> {
  const g = part.geometry as THREE.BufferGeometry, P = g.getAttribute("position"), N = g.getAttribute("normal"), T = g.getAttribute("uv"), { index } = g;
  if (!P || !N) return;
  const material = part.material as THREE.MeshStandardMaterial, texture = yield* pictured();
  const corners = index ? index.count : P.count, at = (i: number) => (index ? index.getX(i) : i), sums = new Float64Array(corners / 3), turn = new THREE.Matrix3().getNormalMatrix(of);
  let total = 0;
  for (let i = 0; i < corners; i += 3) {
    a.fromBufferAttribute(P, at(i)).applyMatrix4(of); b.fromBufferAttribute(P, at(i + 1)).applyMatrix4(of).sub(a); c.fromBufferAttribute(P, at(i + 2)).applyMatrix4(of).sub(a);
    total += b.cross(c).length() / 2;
    sums[i / 3] = total;
  }
  const count = Math.min(MOST, Math.round(total / (reach * reach * (all ? 0.9 : 2.4))));
  if (count < 4) return;
  yield;
  let seed = 48271 + corners;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const where = new Float32Array(count * 4), out = new Float32Array(count * 4), uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) {
    const want = ((i + random()) / count) * total;
    let low = 0, top = sums.length - 1;
    while (low < top) { const m = (low + top) >> 1; if (sums[m] < want) low = m + 1; else top = m; }
    let u = random(), v = random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v, [i0, i1, i2] = [at(low * 3), at(low * 3 + 1), at(low * 3 + 2)];
    const mix = (list: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: number) => list.getComponent(i0, k) * w + list.getComponent(i1, k) * u + list.getComponent(i2, k) * v;
    // (In the piece's own frame, as the locks are.)
    a.set(mix(P, 0), mix(P, 1), mix(P, 2)).applyMatrix4(of).toArray(where, i * 4);
    a.set(mix(N, 0), mix(N, 1), mix(N, 2)).applyMatrix3(turn).normalize().toArray(out, i * 4);
    where[i * 4 + 3] = random(); out[i * 4 + 3] = random() - 0.5;
    if (T) uv.set([mix(T, 0), mix(T, 1)], i * 2);
  }
  yield;
  const cards = new THREE.InstancedBufferGeometry();
  cards.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
  cards.setIndex([0, 1, 2, 1, 3, 2]);
  cards.setAttribute("strayAt", new THREE.InstancedBufferAttribute(where, 4));
  cards.setAttribute("strayOut", new THREE.InstancedBufferAttribute(out, 4));
  const mapped = !!(material.map && T);
  if (mapped) cards.setAttribute("strayUv", new THREE.InstancedBufferAttribute(uv, 2));
  cards.instanceCount = count;
  if (!g.boundingBox) g.computeBoundingBox();
  cards.boundingBox = g.boundingBox!.clone().applyMatrix4(of);
  cards.boundingSphere = cards.boundingBox.getBoundingSphere(new THREE.Sphere());
  // After every coat of fur, and before what can be seen through.
  const look = solidThatFades(new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), uReach: { value: reach }, uNight: { value: 0 }, uColour: { value: material.color }, uSheen: { value: material instanceof THREE.MeshPhysicalMaterial ? material.sheenColor.clone().multiplyScalar(material.sheen * 0.16) : new THREE.Color(0) }, uPicture: { value: texture }, uMap: { value: material.map }, uMapTurn: { value: material.map?.matrix ?? new THREE.Matrix3() } },
    defines: { ...(mapped ? { STRAY_MAP: "" } : {}), ...(all ? { STRAY_ALL: "" } : {}) }, vertexShader: STRAY_VERTEX, fragmentShader: STRAY_FRAGMENT, lights: true, clipping: true, side: THREE.DoubleSide, depthWrite: false,
  }));
  const hairs = new THREE.Mesh(cards, look);
  hairs.name = HAIRS;
  hairs.frustumCulled = false;
  hairs.renderOrder = part.renderOrder + 2;
  hairs.raycast = () => {};
  const { layers } = hairs, seenBy = layers.test.bind(layers);
  layers.test = of1 => !of1.isEnabled(IN_MIRROR) && seenBy(of1);
  hairs.onBeforeRender = (_renderer, scene) => {
    look.uniforms.uNight.value = roomOf(scene).night ?? 0;
    look.uniformsNeedUpdate = true;
  };
  stand(hairs, part, of);
}

/** Hangs what was laid out in the piece's own frame on one of its parts. */
function stand(laid: THREE.Object3D, part: THREE.Object3D, of: THREE.Matrix4) {
  laid.matrixAutoUpdate = false;
  laid.matrix.copy(of).invert();
  part.add(laid);
}

/** Lays locks of gold wool on a part, and none where something sits on it (`sits`: what else the piece has, in its own frame). */
function* locks(part: THREE.Mesh, of: THREE.Matrix4, big: number, sits: readonly THREE.Box3[]): Making<void> {
  const g = part.geometry as THREE.BufferGeometry, P = g.getAttribute("position"), n = P.count, material = part.material as THREE.MeshStandardMaterial;
  // What is seen of the cloth between them lies deep.
  const gold = (material.userData.gold ??= material.color.clone()) as THREE.Color;
  material.color.copy(gold).multiply(DEEP);
  /* What a skin says of itself: which way its wool lies (down), how thick it
     is under it (enough), where it is bare, and its colour. In the piece's own
     frame: the part itself may be squashed, a band to the oval of her, and the
     locks on it were squashed with it. */
  const { r, g: green, b: blue } = gold, like = new THREE.BufferGeometry(), at = new Float32Array(n * 3), out = new Float32Array(n * 3), keep = new Float32Array(n), N = g.getAttribute("normal"), turn = new THREE.Matrix3().getNormalMatrix(of);
  for (let i = 0; i < n; i += 1) {
    a.fromBufferAttribute(P, i).applyMatrix4(of).toArray(at, i * 3);
    keep[i] = THREE.MathUtils.smoothstep(sits.reduce((least, box) => Math.min(least, box.distanceToPoint(a)), Infinity), LOCK * 0.2, LOCK * 1.1);
    a.fromBufferAttribute(N, i).applyMatrix3(turn).normalize().toArray(out, i * 3);
  }
  like.setAttribute("position", new THREE.BufferAttribute(at, 3));
  like.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  like.setAttribute("furKeep", new THREE.BufferAttribute(keep, 1));
  like.setAttribute("furFlow", new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? -1 : 0)), 3));
  like.setAttribute("furSize", new THREE.BufferAttribute(new Float32Array(n).fill(9), 1));
  like.setAttribute("color", new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [r, green, blue][i % 3]), 3));
  like.setIndex(g.index ?? Array.from({ length: n }, (_, i) => i));
  const wool = yield* layTufts(new THREE.Mesh(like, material), { kind: "wool", size: LOCK, tint: gold.clone().multiply(new THREE.Color(0.5, 0.3, 0.12)), glow: gold, lit: 0.12, gilt: true });
  if (!wool) return;
  stand(wool, part, of);
  lightWool(wool, big);
}

/** Its ends are moved a corner at a time (livingPieces.ts, `Cloth`): what stands on them would stay where it was. */
const moves = (object: THREE.Object3D) => { for (let o: THREE.Object3D | null = object; o; o = o.parent) if (o.userData.lifeCloth) return true; return false; };

/** Knits, weaves and felts whatever in a piece is said to be (`yarn`). Once, as it is made real; `yield`s as it goes. */
export function* spinning(roots: readonly THREE.Object3D[]): Making<void> {
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    const parts: Array<{ part: THREE.Mesh; options: YarnOptions }> = [];
    root.traverse(child => {
      if (!(child instanceof THREE.Mesh) || Array.isArray(child.material) || !(child.material instanceof THREE.MeshStandardMaterial)) return;
      const options = (child.userData.yarn ?? child.material.userData.yarn) as YarnOptions | undefined;
      if (options && !child.geometry.getAttribute("yarnAt")) parts.push({ part: child, options });
    });
    if (!parts.length) continue;
    const home = root.matrixWorld.clone().invert(), grown = root.matrixWorld.getMaxScaleOnAxis(), sits: THREE.Box3[] = [];
    if (parts.some(({ options }) => options.kind === "fleece")) root.traverse(child => {
      if (child instanceof THREE.Mesh && !child.name.startsWith("life-") && !parts.some(({ part }) => part === child)) sits.push(new THREE.Box3().setFromBufferAttribute(child.geometry.getAttribute("position")).applyMatrix4(toPiece.multiplyMatrices(home, child.matrixWorld)));
    });
    for (const { part, options } of parts) {
      toPiece.multiplyMatrices(home, part.matrixWorld);
      counted(part.geometry, options, toPiece);
      yield* made(part.material as THREE.MeshStandardMaterial, options, grown);
      yield;
      if (options.kind === "fleece" && !moves(part)) yield* locks(part, new THREE.Matrix4().multiplyMatrices(home, part.matrixWorld), grown, sits);
      // (Of a finer yarn, finer.)
      const reach = options.strays ?? WAYS[options.kind].strays * (everyWay(options.kind) ? 1 : (options.size ?? WAYS[options.kind].size) / WAYS[options.kind].size);
      if (reach && !moves(part)) yield* strays(part, reach, new THREE.Matrix4().multiplyMatrices(home, part.matrixWorld), options.kind === "pile");
    }
  }
}
