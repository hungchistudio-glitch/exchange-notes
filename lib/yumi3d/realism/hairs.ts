import * as THREE from "three";

import { elsewhere } from "./elsewhere";
import { FACE_MARKS, faceUniforms, type FaceMarks } from "./faceMarks";
import { IN_MIRROR } from "./layers";
import { DEEPEST, HAIR_LOTS, numbersOf, rootsOf, type Groom, type Roots } from "./laying";
import { HAIRS, PET_LIGHT, petLight, pixelsAt, roomOf } from "./light";
import type { Making } from "./making";

/* =========================================================
   Hairs, each one there (Chi, 2026-12-27: 所有毛髮應該可以做的更細節更質感 ·
   自然：像示範圖，腳掌和臉上修短、修整齊).

   Fine fur (fineFur.ts) is worked out inside a hull, pixel by pixel, and it
   reads as down: soft, even, all of one length. What an animal's outline is
   made of, and what light runs along, are the longer hairs that grow through
   it. So a coat has both now. These are a few thousand ribbons, three hairs
   to each, rooted all over the one skin and bent by its bones, each in the
   colour of the place it grows from.

   What makes them a coat and not bristles:
     - they lie over each other as tiles do: one is drawn after those it lies
       on, so what is seen of a hair is its lit end, and its root is in the
       shade of the next;
     - they grow in locks: the hairs near each other draw together toward
       their tips, turn the same way and end near the same place;
     - they are groomed: by how long the down is there, and by what a part
       asks for (`hair` in its fur), so a face and a paw are short and lie
       close, a ruff and a tail are long and stand;
     - a hair is lit along itself (a pale line off its skin, a coloured one
       from inside it, and what comes clean through from behind), as no
       surface is.

   What they cost is how many there are and not their pixels: all of the light
   is worked out at the few points of each ribbon, and one that is there at all
   costs nearly what a whole one does. So how many are drawn follows how big
   the pet is on the screen, the last of them only growing in, and none is ever
   seen to appear: seven thousand close to, a thousand on a home, none in the
   mirror of her floor.
   ========================================================= */

/** The fewest of them there are drawn, however far off. */
const FEWEST = 220;
/** Points along a ribbon, in pairs; every other one of them for a hair of this many pixels or less, whose bend is not seen. */
const ROWS = 5;
const SHORT_HAIR = 15;
/** Half of how wide one is at the least, in pixels; wider from afar, and then no more of them than this share (at a home's size a thousand looked as seven thousand do). */
const THIN = 0.55;
const FROM_AFAR = { thin: 1.15, share: 0.114 };
const smooth = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
${PET_LIGHT}
attribute vec4 hairAt;
attribute vec4 hairOut;
attribute vec4 hairWay;
attribute vec4 hairLock;
attribute vec4 hairColour;
uniform vec3 uMid;
uniform vec3 uHalf;
uniform float uLongest;
uniform float uLockWide;
uniform float uDown;
uniform float uWide;
uniform float uLeast;
uniform float uMany;
uniform float uAll;
uniform float uTime;
varying vec4 vHair;
varying vec3 vCard;

float bell(float x, float w) { return exp(-0.5 * x * x / (w * w)) / (w * 2.5066); }

void main() {
  float s = position.x, side = position.y;
  vec3 at = uMid + hairAt.xyz * uHalf, n = normalize(hairOut.xyz), f = normalize(hairWay.xyz), b = cross(n, f);
  // Three numbers of its own and one of its lock's.
  float r1 = fract(dot(hairAt.xyz, vec3(91.7, 153.1, 67.3))), of = hairLock.z * 0.5 + 0.5, r2 = fract(r1 * 7.77 + of * 3.31), r3 = fract(r1 * 5.3 + r2 * 3.7);
  // Fewer from afar: the last of those drawn are only growing in.
  float L = hairAt.w * uLongest * smoothstep(0.0, 1.0, clamp((uMany - hairColour.w * hairColour.w * uAll) / (uMany * 0.2), 0.0, 1.0));
  if (L < 1e-5) { vHair = vec4(0.0); vCard = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float full = clamp(hairAt.w * 1.3, 0.0, 1.0), deepIn = hairLock.w * DEEPEST * uDown;

  #ifdef USE_SKINNING
  // (Most of them go with one bone or two: no others are looked up.)
  mat4 held = getBoneMatrix(skinIndex.x) * skinWeight.x;
  if (skinWeight.y > 0.0) held += getBoneMatrix(skinIndex.y) * skinWeight.y;
  if (skinWeight.z > 0.0) held += getBoneMatrix(skinIndex.z) * skinWeight.z;
  if (skinWeight.w > 0.0) held += getBoneMatrix(skinIndex.w) * skinWeight.w;
  mat4 bent = modelViewMatrix * (bindMatrixInverse * held * bindMatrix);
  #else
  mat4 bent = modelViewMatrix;
  #endif
  mat3 turn = mat3(bent);
  float scale = length(turn[0]);
  vec3 up = normalize(turn * n);
  // On the far side of it, or off the screen (most of them, close up): not seen, so not worked out. All of a hair, or none of it.
  vec4 root = bent * vec4(at, 1.0), there = projectionMatrix * root;
  vec2 reach = vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * (deepIn + L * 1.6) * scale + there.w;
  if (dot(up, normalize(-root.xyz)) < -0.4 || abs(there.x) > reach.x || abs(there.y) > reach.y) { vHair = vec4(0.0); vCard = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

  // Up through the down and over, the way the coat lies there; its lock swings together, each hair a little by itself.
  float lift = mix(0.14, 0.52, full) * (0.7 + r2 * 0.6);
  float swing = ((of - 0.5) * 0.5 + (r1 - 0.5) * 0.3) * mix(0.4, 1.0, full);
  float breeze = (sin(uTime * 1.3 + dot(at, vec3(5.0, 3.0, 4.0)) * 2.0) * 0.045 + sin(uTime * 2.9 + of * 6.28) * 0.016) * full;
  // (A trimmed one goes round with what it grows on, and does not stand off it.)
  float rest = 1.0 - s, round = hairWay.w;
  vec3 P = at + n * deepIn * (1.0 - 0.65 * rest * rest) + L * (n * (lift * s * (1.0 - 0.42 * s) - round * s * s) + f * (0.6 * s + 0.42 * s * s) + b * (swing + breeze) * s * s);
  vec3 T = n * (lift * (1.0 - 0.84 * s) - 2.0 * round * s + 1.3 * rest * deepIn / max(L, 1e-5)) + f * (0.6 + 0.84 * s) + b * (2.0 * (swing + breeze) * s);
  // Drawn in to the middle of its lock toward its tip.
  vec2 in2 = hairLock.xy * uLockWide;
  float off = length(hairLock.xy);
  in2 *= min(1.0, mix(0.12, 0.5, full) * L / max(length(in2), 1e-5)) * mix(0.42, 0.9, fract(of * 7.31));
  vec3 into = f * in2.x + b * in2.y;
  P += into * s * sqrt(s);
  T = normalize(T * L + into * 1.5 * sqrt(s) + 1e-6);

  vec4 mvPosition = bent * vec4(P, 1.0);
  vec3 t = normalize(turn * T), V = normalize(-mvPosition.xyz);
  float facing = dot(up, V);

  // As wide as three hairs, drawing in toward their tips where they are long, and never thinner than a pixel.
  float wide = uWide * scale * (0.8 + r2 * 0.4) * mix(0.6, 1.0, full) * mix(1.0, mix(0.8, 0.4, full), s * sqrt(s));
  float least = ${THIN.toFixed(2)} * PIXEL(-mvPosition.z);
  float w = max(wide, uLeast * PIXEL(-mvPosition.z)), thick = clamp((wide / least - 1.0) / 3.0, 0.0, 1.0);
  vec3 across = normalize(cross(t, V) + 1e-5);
  mvPosition.xyz += across * side * w;
  gl_Position = projectionMatrix * mvPosition;
  // At its outline a coat is hair all the way in: there they are not hidden behind the soft edge of the down they come out of. (Beside an eye they stay where they are.)
  vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * (1.0 - min(uDown, deepIn) * scale * 1.2 * hairOut.w * (1.0 - smoothstep(0.0, 0.45, facing)) / max(length(mvPosition.xyz), 1e-4)), 1.0);
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;

  // Its colour: the coat's where it grows, richer at its root, paler at its tip, and no two quite the same.
  vec3 coat = hairColour.rgb * hairColour.rgb;
  #ifdef FACE_MARKS
  coat = furMarks(coat, at, vec3(0.0));
  #endif
  float pale = dot(coat, vec3(0.299, 0.587, 0.114)), own1 = mix(0.35, 1.0, thick);
  float deep = (1.0 - s) * mix(0.35, 1.0, full);
  vec3 own = pow(coat, vec3(1.0 + 0.24 * deep * deep));
  own *= mix(1.04, mix(0.55, 0.92, sqrt(pale)), deep * deep * deep) * (1.0 - 0.16 * off * (1.0 - s));
  own1 *= mix(0.45, 1.0, full);
  own *= 1.0 + ((r3 - 0.5) * mix(0.42, 0.14, sqrt(pale)) + (of - 0.5) * mix(0.3, 0.1, sqrt(pale))) * own1;
  own *= mix(vec3(1.0), mix(vec3(1.09, 0.95, 0.86), vec3(0.94, 1.03, 1.07), r1), own1);
  own = mix(own, min(own * 1.42 + 0.02, vec3(1.0)), smoothstep(0.5, 1.0, s) * 0.5 * r2);

  // The light. A lock is round: its hairs face out from its middle.
  vec3 face = normalize(normalize(turn * (n - (f * hairLock.x + b * hairLock.y) * 0.75 * full)) + across * side * 0.35 * thick);
  float sky = 0.5 + 0.5 * dot(face, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  vec3 where = mvPosition.xyz, out1 = up;
  petRight(where, out1);
  vec4 room;
  vec2 past;
  petAround(where, out1, room, past);
  vec3 lit = own * (mix(vec3(0.74, 0.73, 0.72), vec3(0.88, 0.9, 0.93), sky) * PET_SKY * room.a + room.rgb);
  #if PET_LAMPS > 0
  for (int i = 0; i < PET_LAMPS; i++) {
    vec3 l = PET_LAMP_WAY(i), c = PET_LAMP(i) * petLit(i, room, past);
    float nl = dot(face, l), sl = dot(t, l), sv = dot(t, V);
    float cl = sqrt(max(1.0 - sl * sl, 1e-3)), cv = sqrt(max(1.0 - sv * sv, 1e-3));
    float cosPhi = clamp(dot(l - t * sl, V - t * sv) / (cl * cv), -1.0, 1.0), h2 = sqrt(0.5 + 0.5 * cosPhi);
    lit += own * c * clamp(nl * 0.62 + 0.38, 0.0, 1.0) * cl * 0.31;
    if (i == PET_WEAK) continue;
    // Off its skin, white and near its root; from inside it, in its own colour and nearer its tip; and clean through it.
    float th = sl + sv + ((r3 - 0.5) * 0.1 + (of - 0.5) * 0.12);
    vec3 shine = vec3(0.045) * bell(th - 0.12, 0.13) * h2;
    shine += pow(own, vec3(0.6)) * 0.12 * bell(th + 0.18, 0.24) * exp(5.0 * cosPhi - 5.0);
    // (A trimmed one hardly shines: on a black paw it was a speck of white.)
    lit += c * shine * clamp(nl * 1.4 + 0.35, 0.0, 1.0) * smoothstep(0.08, 0.4, s) * mix(0.55, 1.0, thick) * mix(0.25, 1.0, full);
    lit += c * pow(own, vec3(0.6)) * 1.5 * bell(th, 0.34) * exp(-3.65 * cosPhi - 3.98) * smoothstep(0.3, 0.9, s) * (1.0 - abs(facing));
  }
  #endif
  // In out of the down at its root, away to nothing at its tip.
  // (Seen from straight above, a short coat is its down: its hairs are its outline.)
  vHair = vec4(lit, mix(0.8, 1.0, thick) * mix(1.0, mix(0.22, 1.0, full), smoothstep(0.35, 0.8, facing)));
  vCard = vec3(side, s, r3 + of);
  #include <clipping_planes_vertex>
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <clipping_planes_pars_fragment>
varying vec4 vHair;
varying vec3 vCard;
void main() {
  #include <clipping_planes_fragment>
  // Three hairs, each starting and ending where it will and going a little its own way; too small to tell apart, one.
  float x = vCard.x, s = vCard.y, px = max(fwidth(x), 1e-4), far = smoothstep(0.55, 1.5, px);
  float cover = 0.0, tone = 0.0;
  if (far < 1.0) for (int k = 0; k < 3; k++) {
    float h = fract(vCard.z * (7.13 + float(k) * 5.71)), h2 = fract(h * 17.3), h3 = fract(h * 31.7);
    float from = h2 * 0.3, u = (s - from) / (1.0 - from - h3 * 0.22);
    if (u <= 0.0 || u >= 1.0) continue;
    float r = 0.23 * (1.0 - 0.85 * u * u), d = x - (float(k) - 1.0) * 0.6 - (h - 0.5) * 0.35 - (h3 - 0.5) * 0.9 * s * s;
    float a = clamp((r - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * r / px) * smoothstep(0.0, 0.16, u) * (1.0 - smoothstep(0.62, 1.0, u));
    tone += a * ((0.86 + 0.28 * fract(h * 5.7)) * (1.0 - 0.26 * min(d * d / (r * r), 1.0)) - tone);
    cover += a * (1.0 - cover);
  }
  tone = mix(tone / max(cover, 1e-3), 1.0, far);
  cover = mix(cover, 1.0 - smoothstep(0.45, 1.0, s), far);
  gl_FragColor = vec4(vHair.rgb * tone, vHair.a * cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** One ribbon, as it is drawn for each: a strip, its rows from root to tip; and after that the same with every other row, for a short one. */
function strip() {
  const points: number[] = [], faces: number[] = [];
  for (let i = 0; i < ROWS; i += 1) points.push(i / (ROWS - 1), -1, 0, i / (ROWS - 1), 1, 0);
  for (const step of [1, 2]) for (let i = step; i < ROWS; i += step) { const a = (i - step) * 2, b = i * 2; faces.push(a, a + 1, b, a + 1, b + 1, b); }
  return { points: new Float32Array(points), faces: new Uint16Array(faces), whole: (ROWS - 1) * 6, short: ((ROWS - 1) / 2) * 6 };
}

/** Where each hair grows, how long, which way and in which lock: worked out once for a skin's points, whoever wears it. */
const grown = new WeakMap<object, Roots>();

function groomOf(bone: THREE.Object3D, skin: THREE.SkinnedMesh): Groom {
  // A tail's bones are its rings', each a child of its mesh.
  const part = (bone as THREE.Mesh).isMesh ? bone : bone.parent;
  const fur = ((part as THREE.Mesh | null)?.material as THREE.Material | undefined)?.userData.real as { fur?: { hair?: number } } | undefined;
  let front: Groom["front"] = null;
  for (let o: THREE.Object3D | null = bone; o && !front; o = o.parent) if (o.userData.closeLook) {
    const { x, y, z } = new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld).transformDirection(skin.matrixWorld.clone().invert());
    front = { x, y, z };
  }
  return { hair: fur?.fur?.hair, front };
}

/**
 * Grows the hairs of a whole skin (skin/) through its fine fur. `down` is
 * how long its longest down is, `share` how much of a part's own size that may
 * be and `least` how much of the longest it is at least (fineFur.ts). They are
 * its child, and go when its fur does. It `yield`s as it goes: whoever has a
 * page to draw stops there for a frame, or for as long as where they grow is
 * being worked out elsewhere (elsewhere.ts), whoever has not runs it to its end.
 */
export function* growHairs(skin: THREE.Mesh, down: number, share: number, least: number, order: number, marks?: FaceMarks): Making<THREE.Mesh | null> {
  const g = skin.geometry as THREE.BufferGeometry;
  if (!g.getAttribute("furFlow") || !g.getAttribute("furSize") || !g.index) return null;
  // Worked out by its points: the same skin again, on another of the same pet, has them already.
  const key = (g.userData.from as object | undefined) ?? g.getAttribute("position").array;
  let roots = grown.get(key) ?? null;
  if (!roots) {
    const ask = [numbersOf(g), down, share, least, skin instanceof THREE.SkinnedMesh ? skin.skeleton.bones.map(bone => groomOf(bone, skin)) : []] as const;
    roots = yield* elsewhere("hairs", ask, () => rootsOf(...ask), key);
  }
  if (!roots) return null;
  grown.set(key, roots);
  // Skin and down draw in to a point there (fineFur.ts).
  g.setAttribute("furEnd", new THREE.BufferAttribute(roots.ends, 1, true));

  const one = new THREE.InstancedBufferGeometry(), { points, faces, whole, short } = strip();
  one.setAttribute("position", new THREE.BufferAttribute(points, 3));
  one.setIndex(new THREE.BufferAttribute(faces, 1));
  for (const [name, list] of [["hairAt", roots.at], ["hairOut", roots.out], ["hairWay", roots.way], ["hairLock", roots.lock], ["hairColour", roots.colour]] as const) one.setAttribute(name, new THREE.InstancedBufferAttribute(list, 4, true));
  if (roots.bones && roots.weights) {
    one.setAttribute("skinIndex", new THREE.InstancedBufferAttribute(roots.bones, 4));
    one.setAttribute("skinWeight", new THREE.InstancedBufferAttribute(roots.weights, 4, true));
  }
  one.instanceCount = roots.count;
  if (!g.boundingBox) g.computeBoundingBox();
  if (!g.boundingSphere) g.computeBoundingSphere();
  one.boundingBox = g.boundingBox!.clone();
  one.boundingSphere = g.boundingSphere!.clone();

  const own = {
    uMid: { value: new THREE.Vector3(...roots.mid) }, uHalf: { value: new THREE.Vector3(...roots.half) }, uLongest: { value: roots.longest }, uLockWide: { value: roots.lockWide }, uDown: { value: down },
    uWide: { value: down * 0.055 }, uLeast: { value: THIN }, uMany: { value: roots.count * 1.25 }, uAll: { value: roots.count }, uTime: { value: 0 }, uPixel: { value: new THREE.Vector2(0.002, 0) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...petLight(), ...own, ...(marks ? faceUniforms(marks) : {}) },
    vertexShader: `#define DEEPEST ${DEEPEST.toFixed(1)}\nuniform vec2 uPixel;\n#define PIXEL(z) (uPixel.x * (z) + uPixel.y)\n${marks ? FACE_MARKS : ""}${VERTEX}`,
    fragmentShader: FRAGMENT, defines: marks ? { FACE_MARKS: "" } : {},
    clipping: true, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });

  const hairs = skin instanceof THREE.SkinnedMesh ? new THREE.SkinnedMesh(one, material) : new THREE.Mesh(one, material);
  if (hairs instanceof THREE.SkinnedMesh && skin instanceof THREE.SkinnedMesh) {
    hairs.bind(skin.skeleton, skin.bindMatrix);
    hairs.boundingBox = one.boundingBox;
    hairs.boundingSphere = one.boundingSphere;
  }
  hairs.name = HAIRS;
  hairs.frustumCulled = false;
  hairs.renderOrder = order;
  // The strip each is made from is nothing a finger could be on.
  hairs.raycast = () => {};
  // In her floor's mirror a coat is its down.
  const { layers } = hairs, seenBy = layers.test.bind(layers);
  layers.test = of => !of.isEnabled(IN_MIRROR) && seenBy(of);
  const where = new THREE.Vector3(), size = new THREE.Vector3();
  hairs.onBeforeRender = (renderer, scene, camera) => {
    // How big a pixel is a unit away from this camera, in this picture (or anywhere, for one that sees square on).
    const square = (camera as THREE.OrthographicCamera).isOrthographicCamera === true, there = pixelsAt(renderer, camera, where.setFromMatrixPosition(hairs.matrixWorld));
    own.uPixel.value.set(square ? 0 : 1 / (there * Math.max(-where.z, 1e-3)), square ? 1 / there : 0);
    const unit = size.setFromMatrixScale(hairs.matrixWorld).x * there;
    // As many as cover it, in the pixels it has.
    const long = roots.mean * unit, far = 1 - smooth(SHORT_HAIR, SHORT_HAIR * 2, long), wide = own.uLeast.value = THIN + (FROM_AFAR.thin - THIN) * far;
    const many = ((0.75 - 0.33 * far) * roots.area * unit) / (roots.mean * Math.max(wide * 2, own.uWide.value * 1.2 * unit));
    if (long > SHORT_HAIR) one.setDrawRange(0, whole);
    else one.setDrawRange(whole, short);
    own.uMany.value = Math.max(FEWEST, Math.min(roots.count * (1 + (FROM_AFAR.share - 1) * far), many)) * 1.25;
    one.instanceCount = HAIR_LOTS.find(end => end >= own.uMany.value) ?? roots.count;
    own.uTime.value = roomOf(scene).time ?? 0;
    material.uniformsNeedUpdate = true;
  };
  skin.add(hairs);
  return hairs;
}
