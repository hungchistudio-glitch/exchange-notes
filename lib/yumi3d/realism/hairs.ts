import * as THREE from "three";

import { FACE_MARKS, faceUniforms, type FaceMarks } from "./faceMarks";
import { IN_MIRROR } from "./layers";
import { HAIRS, PET_LIGHT, petLight, pixelsAt, roomOf } from "./light";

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

/** The most ribbons one skin has. (Their triangles are counted apart from a piece's 20,000: close to there is one pet, and on a home a thousand are drawn, of four triangles.) */
export const MOST_HAIRS = 7000;
const FEWEST = 220;
/** Points along a ribbon, in pairs; every other one of them for a hair of this many pixels or less, whose bend is not seen. */
const ROWS = 5;
const SHORT_HAIR = 15;
/** Half of how wide one is at the least, in pixels; wider from afar, and then no more of them than this share (at a home's size a thousand looked as seven thousand do). */
const THIN = 0.55;
const FROM_AFAR = { thin: 1.15, share: 0.114 };
/** How many are drawn together, at each size: the fewest of these that are enough. (Dealt so that each of them is a whole coat.) */
const ENDS = [1 / 32, 1 / 14, 1 / 7, 2 / 7, 1 / 2, 1].map(share => Math.round(MOST_HAIRS * share));

/** How far across a lock is, as a share of how long the longest down is. */
const LOCK = 0.62;
/** How much closer together they are on its head, which is what is looked at. */
const ON_HEAD = 3;
/** And where they are let grow (a tail, a mane, a scut), whose outline is nothing but them: no closer than the rest, a tail ended in a few spikes. */
const LET_GROW = 2.6;

/** The longest down anywhere, of what a coat calls its longest (fineFur.ts lets a part have that much more). */
const DEEPEST = 2.2;

const smooth = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
/** How long the hairs are where the down is this long (both of the longest down): close on a face or a paw, long over a ruff. */
export const groomed = (down: number) => (0.16 + down * (1.7 + 0.9 * smooth(0.35, 1, down))) * smooth(0.02, 0.12, down);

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

type Roots = {
  count: number; at: Int16Array; out: Int8Array; way: Int8Array; lock: Int8Array; colour: Uint8Array; bones: Uint16Array | null; weights: Uint8Array | null;
  mid: [number, number, number]; half: [number, number, number]; longest: number; lockWide: number; area: number; mean: number;
  /** Of the skin's own points, how much each is the end of something thin (a lock, an ear), 0..255. */
  ends: Uint8Array;
};
/** Where each hair grows, how long, which way and in which lock: worked out once for a skin's points, whoever wears it. */
const grown = new WeakMap<object, Roots>();

/**
 * How far down the way the coat lies each point is, as near as its neighbours
 * can tell: what lies over what. And how much more skin there is beyond it
 * that way, 0 (the end of a lock, a tail, an ear) to 1.
 */
function* downstream(P: Float32Array, F: Float32Array, index: ArrayLike<number>) {
  const n = P.length / 3, ends = index.length, step = new Float32Array(ends), far = new Float32Array(n), sum = new Float32Array(n), times = new Float32Array(n), beyond = new Float32Array(n);
  const unit = new Float32Array(F.length);
  for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(F[i], F[i + 1], F[i + 2]) || 1; unit[i] = F[i] / l; unit[i + 1] = F[i + 1] / l; unit[i + 2] = F[i + 2] / l; }
  const other = (i: number) => (i % 3 === 2 ? i - 2 : i + 1);
  for (let i = 0; i < ends; i += 1) {
    const a = index[i] * 3, b = index[other(i)] * 3;
    const x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], one = x * unit[a] + y * unit[a + 1] + z * unit[a + 2], two = x * unit[b] + y * unit[b + 1] + z * unit[b + 2], l = Math.hypot(x, y, z) || 1;
    step[i] = (one + two) / 2;
    beyond[a / 3] = Math.max(beyond[a / 3], one / l); beyond[b / 3] = Math.max(beyond[b / 3], -two / l);
    times[index[i]] += 1; times[index[other(i)]] += 1;
  }
  for (let round = 0; round < 26; round += 1) {
    if (round % 9 === 8) yield;
    sum.fill(0);
    for (let i = 0; i < ends; i += 1) { const a = index[i], b = index[other(i)]; sum[b] += far[a] + step[i]; sum[a] += far[b] - step[i]; }
    for (let i = 0; i < n; i += 1) if (times[i]) far[i] = sum[i] / times[i];
  }
  return { far, beyond };
}

/** What each of its bones, a part it was made of, asks for: how long the hairs are on it (of the longest down; by the down there where it does not say), and, if it is its head's, which way that faces. */
type Groom = { hair?: number; front: THREE.Vector3 | null };

/* Laid out a little at a time, a millisecond or two between one `yield` and the next: 15 to 25 ms for a pet met for the first time, and the page has its frames in between (dress, outfit.ts). */
const AT_A_TIME = 1500;

function* rootsOf(g: THREE.BufferGeometry, down0: number, share: number, least: number, grooms: readonly Groom[]): Generator<undefined, Roots | null, void> {
  const read = (name: string) => (g.getAttribute(name) as THREE.BufferAttribute | undefined)?.array as Float32Array | undefined;
  const P = read("position")!, N = read("normal")!, C = read("color"), F = read("furFlow")!, S = read("furSize")!, K = read("furKeep");
  const bone = read("skinIndex"), weight = read("skinWeight");
  const index = ((g.userData.whole as THREE.BufferAttribute | undefined) ?? g.index!).array, tris = index.length / 3;
  const { far: lies, beyond } = yield* downstream(P, F, index);
  yield;
  // How far each point is out at the tip of something (a lock of its ruff, its tail, an ear): where its hair goes on past the end of it.
  const tip = new Float32Array(S.length);
  for (let i = 0; i < S.length; i += 1) { const x = F[i * 3], y = F[i * 3 + 1], z = F[i * 3 + 2]; tip[i] = Math.max(0, (x * N[i * 3] + y * N[i * 3 + 1] + z * N[i * 3 + 2]) / (Math.hypot(x, y, z) || 1), 1 - smooth(0.1, 0.5, beyond[i])); }
  // How long the down is at each point, of the longest; and how deep it is, which on a paw is less.
  const down = new Float32Array(S.length), deepest = new Float32Array(S.length);
  for (let i = 0; i < S.length; i += 1) {
    const own = (S[i] * share) / down0, keep = K ? K[i] : 1;
    down[i] = Math.min(DEEPEST, Math.max(0.12, own)) * keep;
    deepest[i] = Math.min(DEEPEST, Math.max(least, own)) * keep;
  }

  // How long its hairs are there, and how close together.
  const hair = new Float32Array(S.length), close = new Float32Array(S.length).fill(1), ends = new Uint8Array(S.length);
  for (let i = 0; i < S.length; i += 1) {
    const own = groomed(down[i]), fades = smooth(0.1, 0.6, K ? K[i] : 1);
    if (!bone || !weight || !grooms.length) { hair[i] = own; continue; }
    close[i] = 0;
    for (let k = 0; k < 4; k += 1) {
      const w = weight[i * 4 + k], one = grooms[bone[i * 4 + k]];
      if (!(w > 0) || !one) continue;
      // Its face is trimmed, from its brow down; the back of its head is not.
      const trim = one.front ? 1 - 0.45 * smooth(0, 0.75, one.front.x * N[i * 3] + one.front.y * N[i * 3 + 1] + one.front.z * N[i * 3 + 2]) : 1;
      hair[i] += w * (one.hair === undefined ? own * trim : one.hair * fades);
      close[i] += w * (one.front ? ON_HEAD : (one.hair ?? 0) > 1 ? LET_GROW : 1);
    }
    // A paw's is trimmed all round: it does not go on past the end of its toes.
    tip[i] *= smooth(0.35, 0.8, hair[i]);
    ends[i] = Math.round(255 * (1 - smooth(0.1, 0.5, beyond[i])) * smooth(0.35, 0.8, hair[i]) * (1 - smooth(0.2, 0.3, (S[i] * share) / down0)));
  }

  const sums = new Float64Array(tris);
  let total = 0, area = 0;
  for (let i = 0; i < tris; i += 1) {
    const a = index[i * 3] * 3, b = index[i * 3 + 1] * 3, c = index[i * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const one = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2, d = (down[a / 3] + down[b / 3] + down[c / 3]) / 3;
    const l = (hair[a / 3] + hair[b / 3] + hair[c / 3]) / 3, end = (tip[a / 3] + tip[b / 3] + tip[c / 3]) / 3;
    // Closer together where they are short, where the down is short beneath long ones (a ruff is all hair) and at the end of a lock; none at all under what sits on it, or where a part says so (a paw is its down).
    if (d > 0.05 && l > 0.03) { total += one * close[a / 3] * Math.min(2.8, 0.8 / Math.sqrt(Math.max(0.05, l))) * Math.min(3, Math.max(1, l / (3 * d))) * (1 + 1.5 * end + 6 * end * end); area += one; }
    sums[i] = total;
  }
  if (!(total > 0)) return null;
  yield;

  let seed = 7919;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const count = MOST_HAIRS;
  const at = new Float32Array(count * 3), out = new Float32Array(count * 3), way = new Float32Array(count * 3), colour = new Float32Array(count * 3), long = new Float32Array(count), from = new Uint32Array(count), over = new Float32Array(count), deep = new Float32Array(count), turns = new Float32Array(count), clear = new Float32Array(count).fill(1);
  let longest = 0, sum = 0;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0, t = 0; i < count; i += 1) {
    if (i % AT_A_TIME === AT_A_TIME - 1) yield;
    const want = ((i + random()) / count) * total;
    while (t < tris - 1 && sums[t] < want) t += 1;
    let u = random(), v = random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v, a = index[t * 3], b = index[t * 3 + 1], c = index[t * 3 + 2];
    const mix = (list: Float32Array, k: number) => list[a * 3 + k] * w + list[b * 3 + k] * u + list[c * 3 + k] * v;
    let nx = mix(N, 0), ny = mix(N, 1), nz = mix(N, 2);
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    let fx = mix(F, 0), fy = mix(F, 1), fz = mix(F, 2);
    const along = fx * nx + fy * ny + fz * nz;
    const out0 = tip[a] * w + tip[b] * u + tip[c] * v, keep = along - Math.max(0, Math.min(along, out0)) * 0.9;
    fx -= keep * nx; fy -= keep * ny; fz -= keep * nz;
    let fl = Math.hypot(fx, fy, fz);
    if (fl < 1e-3) { fx = -nz; fy = 0; fz = nx; fl = Math.hypot(fx, fz); if (fl < 1e-3) { fx = 1; fl = 1; } }
    const l = down0 * (hair[a] * w + hair[b] * u + hair[c] * v) * (0.8 + 0.34 * random() + (random() < 0.04 ? 0.22 : 0));
    deep[i] = deepest[a] * w + deepest[b] * u + deepest[c] * v;
    at[i * 3] = mix(P, 0); at[i * 3 + 1] = mix(P, 1); at[i * 3 + 2] = mix(P, 2);
    out[i * 3] = nx; out[i * 3 + 1] = ny; out[i * 3 + 2] = nz;
    way[i * 3] = fx / fl; way[i * 3 + 1] = fy / fl; way[i * 3 + 2] = fz / fl;
    for (let k = 0; k < 3; k += 1) {
      colour[i * 3 + k] = C ? mix(C, k) : 0.8;
      lo[k] = Math.min(lo[k], at[i * 3 + k]); hi[k] = Math.max(hi[k], at[i * 3 + k]);
    }
    long[i] = l;
    // How much a hair this long goes round with it: all the way where it is trimmed, hardly where it is let grow.
    turns[i] = Math.min(0.7, l / (2 * Math.max(1e-4, S[a] * w + S[b] * u + S[c] * v))) * (1 - smooth(0.25, 0.7, l / down0));
    longest = Math.max(longest, l); sum += l;
    from[i] = w >= u && w >= v ? a : u >= v ? b : c;
    over[i] = lies[a] * w + lies[b] * u + lies[c] * v;
  }

  /* None lies over an eye, a mouth or a stone: where its way leads onto what is
     bare (under something that sits on it), it is cut short before it. */
  if (K) {
    yield;
    const size = down0 * 0.45, wide = [0, 1, 2].map(k => Math.floor((hi[k] - lo[k]) / size) + 7), bare = new Uint8Array(wide[0] * wide[1] * wide[2]);
    const cell = (x: number, y: number, z: number) => { const i = Math.floor((x - lo[0]) / size) + 3, j = Math.floor((y - lo[1]) / size) + 3, k = Math.floor((z - lo[2]) / size) + 3; return i < 1 || j < 1 || k < 1 || i > wide[0] - 2 || j > wide[1] - 2 || k > wide[2] - 2 ? -1 : (k * wide[1] + j) * wide[0] + i; };
    // 4 where it is bare, 3 beside that, and 2 and 1 further out.
    let edge: number[] = [];
    for (let i = 0; i < K.length; i += 1) if (K[i] < 0.25) { const c = cell(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); if (c >= 0 && !bare[c]) { bare[c] = 4; edge.push(c); } }
    for (let far = 3; far; far -= 1) {
      const next: number[] = [];
      for (const c of edge) for (const step of [1, -1, wide[0], -wide[0], wide[0] * wide[1], -wide[0] * wide[1]]) if (bare[c + step] === 0) { bare[c + step] = far; next.push(c + step); }
      edge = next;
    }
    for (let i = 0; i < count; i += 1) {
      const start = cell(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]);
      if (start >= 0 && bare[start]) clear[i] = 0;
      for (let s = 1; s <= 4; s += 1) {
        const far = long[i] * s * 0.25, c = cell(at[i * 3] + way[i * 3] * far, at[i * 3 + 1] + way[i * 3 + 1] * far, at[i * 3 + 2] + way[i * 3 + 2] * far);
        if (c >= 0 && bare[c] > 2 && c !== start) { long[i] *= Math.max(0.15, (s - 1) * 0.25); break; }
      }
    }
  }

  yield;
  // Dealt out of order, so that the first few hundred are spread over all of it.
  const order = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) order[i] = i;
  for (let i = count - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)), x = order[i]; order[i] = order[j]; order[j] = x; }

  // Its locks: some of the hairs are the middle of one, and every hair goes to the nearest that faces its way.
  const lockWide = down0 * LOCK, locks = Math.max(40, Math.min(Math.floor(count / 5), Math.round(area / (lockWide * lockWide * 1.9))));
  const across = (k: number) => Math.max(1, Math.floor((hi[k] - lo[k]) / lockWide) + 1), nxs = across(0), nys = across(1), nzs = across(2);
  const first = new Int32Array(nxs * nys * nzs).fill(-1), next = new Int32Array(locks);
  const cellOf = (h: number, k: number) => Math.floor((at[h * 3 + k] - lo[k]) / lockWide);
  const middles = order.slice(0, locks), rank = new Uint16Array(count);
  for (let m = 0; m < locks; m += 1) { const h = middles[m], c = (cellOf(h, 2) * nys + cellOf(h, 1)) * nxs + cellOf(h, 0); next[m] = first[c]; first[c] = m; }

  // In each lot, the ones furthest down the coat first: what lies on them is drawn over them.
  for (let i = 0; i < count; i += 1) rank[order[i]] = i;
  ENDS.forEach((end, i) => order.subarray(i ? ENDS[i - 1] : 0, end).sort((a, b) => over[b] - over[a]));

  const mid = lo.map((v, k) => (v + hi[k]) / 2) as Roots["mid"], half = lo.map((v, k) => Math.max(1e-5, (hi[k] - v) / 2)) as Roots["half"];
  const made: Roots = {
    count, at: new Int16Array(count * 4), out: new Int8Array(count * 4), way: new Int8Array(count * 4), lock: new Int8Array(count * 4), colour: new Uint8Array(count * 4),
    bones: bone && weight ? new Uint16Array(count * 4) : null, weights: bone && weight ? new Uint8Array(count * 4) : null,
    mid, half, longest, lockWide, area, mean: sum / count, ends,
  };
  const signed = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 127);
  for (let i = 0; i < count; i += 1) {
    if (i % AT_A_TIME === 0) yield;
    const h = order[i], x = at[h * 3], y = at[h * 3 + 1], z = at[h * 3 + 2], cx = cellOf(h, 0), cy = cellOf(h, 1), cz = cellOf(h, 2);
    const nx = out[h * 3], ny = out[h * 3 + 1], nz = out[h * 3 + 2], fx = way[h * 3], fy = way[h * 3 + 1], fz = way[h * 3 + 2];
    let best = -1, near = lockWide * lockWide * 1.4;
    for (let k = Math.max(0, cz - 1); k <= Math.min(nzs - 1, cz + 1); k += 1) for (let j = Math.max(0, cy - 1); j <= Math.min(nys - 1, cy + 1); j += 1) for (let e = Math.max(0, cx - 1); e <= Math.min(nxs - 1, cx + 1); e += 1) {
      for (let m = first[(k * nys + j) * nxs + e]; m >= 0; m = next[m]) {
        const o = middles[m] * 3, dx = at[o] - x, dy = at[o + 1] - y, dz = at[o + 2] - z, far = dx * dx + dy * dy + dz * dz;
        if (far >= near || out[o] * nx + out[o + 1] * ny + out[o + 2] * nz < 0.45) continue;
        near = far;
        best = m;
      }
    }
    let toF = 0, toB = 0;
    if (best >= 0) {
      const o = middles[best] * 3, dx = (at[o] - x) / lockWide, dy = (at[o + 1] - y) / lockWide, dz = (at[o + 2] - z) / lockWide;
      toF = dx * fx + dy * fy + dz * fz;
      toB = dx * (ny * fz - nz * fy) + dy * (nz * fx - nx * fz) + dz * (nx * fy - ny * fx);
    }
    const j = i * 4;
    for (let k = 0; k < 3; k += 1) {
      made.at[j + k] = Math.round(((at[h * 3 + k] - mid[k]) / half[k]) * 32767);
      made.out[j + k] = signed(out[h * 3 + k]);
      made.way[j + k] = signed(way[h * 3 + k]);
      made.colour[j + k] = Math.round(Math.sqrt(Math.min(1, Math.max(0, colour[h * 3 + k]))) * 255);
    }
    made.at[j + 3] = Math.round((long[h] / longest) * 32767);
    made.out[j + 3] = signed(clear[h]);
    made.way[j + 3] = signed(turns[h]);
    made.lock[j] = signed(toF);
    made.lock[j + 1] = signed(toB);
    // The same number for all of a lock.
    made.lock[j + 2] = signed((((best + 2) * 0.61803) % 1) * 2 - 1);
    made.lock[j + 3] = signed(deep[h] / DEEPEST);
    // When it is drawn, of all of them (its square root: finest where few are).
    made.colour[j + 3] = Math.round(Math.sqrt(rank[h] / count) * 255);
    if (bone && weight && made.bones && made.weights) {
      const p = from[h] * 4;
      let most = 0, all = 0;
      for (let k = 0; k < 4; k += 1) {
        made.bones[j + k] = bone[p + k];
        made.weights[j + k] = Math.round(weight[p + k] * 255);
        all += made.weights[j + k];
        if (made.weights[j + k] > made.weights[j + most]) most = k;
      }
      made.weights[j + most] += 255 - all;
    }
  }
  return made;
}

function groomOf(bone: THREE.Object3D, skin: THREE.SkinnedMesh): Groom {
  // A tail's bones are its rings', each a child of its mesh.
  const part = (bone as THREE.Mesh).isMesh ? bone : bone.parent;
  const fur = ((part as THREE.Mesh | null)?.material as THREE.Material | undefined)?.userData.real as { fur?: { hair?: number } } | undefined;
  let front: THREE.Vector3 | null = null;
  for (let o: THREE.Object3D | null = bone; o && !front; o = o.parent) if (o.userData.closeLook) front = new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld).transformDirection(skin.matrixWorld.clone().invert());
  return { hair: fur?.fur?.hair, front };
}

/**
 * Grows the hairs of a whole skin (skin/) through its fine fur. `down` is
 * how long its longest down is, `share` how much of a part's own size that may
 * be and `least` how much of the longest it is at least (fineFur.ts). They are
 * its child, and go when its fur does. It `yield`s as it goes: whoever has a
 * page to draw stops there for a frame, whoever has not runs it to its end.
 */
export function* growHairs(skin: THREE.Mesh, down: number, share: number, least: number, order: number, marks?: FaceMarks): Generator<undefined, THREE.Mesh | null, void> {
  const g = skin.geometry as THREE.BufferGeometry;
  if (!g.getAttribute("furFlow") || !g.getAttribute("furSize") || !g.index) return null;
  // Worked out by its points: the same skin again, on another of the same pet, has them already.
  const key = (g.userData.from as object | undefined) ?? g.getAttribute("position").array;
  const roots = grown.get(key) ?? (yield* rootsOf(g, down, share, least, skin instanceof THREE.SkinnedMesh ? skin.skeleton.bones.map(bone => groomOf(bone, skin)) : []));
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
    one.instanceCount = ENDS.find(end => end >= own.uMany.value) ?? roots.count;
    own.uTime.value = roomOf(scene).time ?? 0;
    material.uniformsNeedUpdate = true;
  };
  skin.add(hairs);
  return hairs;
}
