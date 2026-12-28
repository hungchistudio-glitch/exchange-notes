import * as THREE from "three";

import { elsewhere, pictureOf } from "./elsewhere";
import { IN_MIRROR } from "./layers";
import { layOf, LIES, numbersOf, type Laid } from "./laying";
import { HAIRS, PET_LIGHT, petLight, pixelsAt, roomOf } from "./light";
import type { Making } from "./making";
import { MARGIN, picture, VANE, type TuftKind } from "./tuftPictures";

/* =========================================================
   A coat of pieces, each one there (Chi, 2026-12-27: 所有毛髮應該可以做的更細節
   更質感; the lamb's wool, after the hairs of the four furry ones).

   Wool is not hairs lying down (hairs.ts) and was not wool either as a
   pattern worked out in the skin (realism/skin.ts, "fleece"): that is carved,
   as smooth at its outline as a stone. A fleece is locks, each wound up on
   itself, one lying over the next. So that is what is laid on the skin: some
   hundreds to two thousand small cards, each showing one lock drawn fibre by
   fibre (tuftPictures.ts), carried by the skin's bones.

   What makes them a fleece and not stickers:
     - each pixel of a picture says which way it faces and how deep it lies,
       not what colour it is, so the lamps light every fibre as it turns;
     - they lie at different depths: what is under is in the shade of what is
       over it, and is drawn first;
     - at the outline of the animal they turn some of the way to the reader,
       so a fleece ends in curls;
     - they are smaller where there is less room: on a leg, by an eye, at the
       edge of a plate.
   ========================================================= */

/**
 * How each kind is drawn. (How it lies is laying.ts's.)
 *   least   half of how wide a card is on the screen at the least, in pixels: from further off there are fewer, and bigger
 *   calm    half of how wide one is, in pixels, where each begins to be like the next, and where they all are (`uFar`): a coat
 *           from across the room has a sheen and no pieces, and one whose every tuft was still to be told was knitted
 *   leans   how far one turns to the reader
 *   nearer  how much nearer it is taken to be than it is, at the animal's outline and full on: what leans in is not lost in the skin
 */
const SHOWS: Record<TuftKind, { least: number; calm: readonly [number, number]; leans: string; nearer: string }> = {
  wool: { least: 5.5, calm: [0, 0], leans: "0.6", nearer: "1.15, 0.35" },
  feather: { least: 3.2, calm: [11, 3], leans: "0.34", nearer: "0.55, 0.2" },
  fur: { least: 2, calm: [11, 3], leans: "0.3", nearer: "0.6, 0.16" },
};

/** What each kind asks of the shader. Fur and feathers lie down the coat, root to tip; wool lies any way. */
const LOOKS: Record<TuftKind, Record<string, string>> = {
  wool: {},
  feather: { FEATHERS: "", LIES: "", ASKEW: "0.2", RISES: "0.13", SITS: "0.12", PICTURE_MARGIN: MARGIN.toFixed(4), PICTURE_VANE: VANE.toFixed(4) },
  fur: { FUR: "", LIES: "", ASKEW: "0.42", RISES: "0.16", SITS: "0.1", PICTURE_MARGIN: MARGIN.toFixed(4) },
};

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
uniform float uMany;
uniform float uAll;
uniform float uBigger;
uniform float uTime;
uniform vec2 uCells;
varying vec2 vAt;
varying vec3 vSee;
varying vec4 vRoom;
varying vec2 vPast;
flat varying vec3 vAcross;
flat varying vec3 vUpward;
flat varying vec3 vFace;
flat varying vec3 vOut;
flat varying vec4 vOwn;

void main() {
  vec3 at = uMid + hairAt.xyz * uHalf, n = normalize(hairOut.xyz), f = normalize(hairWay.xyz);
  float own = hairLock.z * 0.5 + 0.5, level = hairOut.w * 0.5 + 0.5;
  // Fewer from afar: the last of those drawn are only growing in.
  float L = hairAt.w * uLongest * uBigger * smoothstep(0.0, 1.0, clamp((uMany - hairColour.w * hairColour.w * uAll) / (uMany * 0.2), 0.0, 1.0));
  vAt = vec2(0.0); vSee = vAcross = vUpward = vFace = vOut = vec3(0.0); vRoom = vOwn = vec4(0.0); vPast = vec2(0.0);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (L < 1e-5) return;

  #ifdef USE_SKINNING
  mat4 held = getBoneMatrix(skinIndex.x) * skinWeight.x;
  if (skinWeight.y > 0.0) held += getBoneMatrix(skinIndex.y) * skinWeight.y;
  if (skinWeight.z > 0.0) held += getBoneMatrix(skinIndex.z) * skinWeight.z;
  if (skinWeight.w > 0.0) held += getBoneMatrix(skinIndex.w) * skinWeight.w;
  mat4 bent = modelViewMatrix * (bindMatrixInverse * held * bindMatrix);
  #else
  mat4 bent = modelViewMatrix;
  #endif
  mat3 turn = mat3(bent);
  float scale = length(turn[0]), big = L * scale;
  vec3 up = normalize(turn * n);
  vec4 root = bent * vec4(at, 1.0), there = projectionMatrix * root;
  vec3 V = normalize(-root.xyz);
  float facing = dot(up, V);
  // On the far side of it, or off the screen.
  vec2 reach = vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * big * 1.6 + there.w;
  if (facing < -0.35 || abs(there.x) > reach.x || abs(there.y) > reach.y) return;

  vec3 F = turn * f;
  F = normalize(F - up * dot(F, up) + 1e-6);
  vec3 S = cross(F, up);
  #ifdef LIES
  // Down the coat, a little askew, its root in it and its tip clear of it: at rest it lifts and settles by a breath.
  float spin = hairLock.y * ASKEW, c = cos(spin), s = sin(spin), rise = RISES * (1.0 + 0.8 * level) + sin(uTime * 0.9 + own * 6.28 + at.y * 9.0) * 0.016;
  vec3 X = S * c + F * s, down = F * c - S * s, Y = down * cos(rise) + up * sin(rise), flat1 = cross(X, Y);
  vec3 face = normalize(mix(flat1, V, LEANS * (1.0 - clamp(facing, 0.0, 1.0)))), to = (flat1 + face) / (1.0 + dot(flat1, face));
  float high = SITS;
  #else
  // Flat on the skin, turned as it grew, then up toward the reader some of the way.
  float spin = hairLock.y * PI + sin(uTime * 1.1 + own * 6.28 + at.x * 7.0) * 0.03, c = cos(spin), s = sin(spin);
  vec3 X = S * c + F * s, Y = F * c - S * s, face = normalize(mix(up, V, LEANS)), to = (up + face) / (1.0 + dot(up, face));
  float high = mix(0.02, 0.34, level);
  #endif
  X = (X - to * dot(X, face)) * (hairLock.w > 0.0 ? 1.0 : -1.0);
  Y -= to * dot(Y, face);
  vec3 P = root.xyz + (up * high + X * position.x + Y * position.y) * big;
  gl_Position = projectionMatrix * vec4(P, 1.0);
  // The half of it that leans in is not lost in the skin it grows from.
  vec4 nearer = projectionMatrix * vec4(P * (1.0 - big * mix(NEARER, clamp(facing, 0.0, 1.0)) / max(length(P), 1e-4)), 1.0);
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;

  vec4 mvPosition = vec4(P, 1.0);
  vec2 cell = vec2(mod(hairLock.x * 127.0 + 0.5, uCells.x), (hairLock.x * 127.0 + 0.5) / uCells.x);
  vAt = (floor(cell) + position.xy * 0.5 + 0.5) / uCells;
  vSee = P; vAcross = X; vUpward = Y; vFace = face; vOut = up;
  vec3 coat = hairColour.rgb * hairColour.rgb;
  #ifdef LIES
  // (Which of them it is: each a shade of its own.)
  vOwn = vec4(coat, own);
  #else
  vOwn = vec4(coat * (0.95 + 0.1 * own), level);
  #endif
  vec3 where = root.xyz + up * big * 0.4, out1 = up;
  petRight(where, out1);
  petAround(where, out1, vRoom, vPast);
  #include <clipping_planes_vertex>
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <clipping_planes_pars_fragment>
${PET_LIGHT}
uniform sampler2D uPicture;
uniform vec3 uTint;
uniform vec4 uGlow;
uniform vec2 uCells;
uniform vec2 uWays;
uniform float uFar;
varying vec2 vAt;
varying vec3 vSee;
varying vec4 vRoom;
varying vec2 vPast;
flat varying vec3 vAcross;
flat varying vec3 vUpward;
flat varying vec3 vFace;
flat varying vec3 vOut;
flat varying vec4 vOwn;
#ifdef FUR
float bell(float x, float w) { return exp(-0.5 * x * x / (w * w)) / (w * 2.5066); }
#endif
void main() {
  #include <clipping_planes_fragment>
  vec4 seen = texture2D(uPicture, vAt);
  if (seen.a < 0.008) discard;
  #ifdef FUR
  // As the hairs of the bigger ones are (hairs.ts): a hair shines along itself, whichever way its card faces.
  vec3 q = seen.rgb / seen.a, V = normalize(-vSee), along1 = normalize(vUpward + vAcross * (q.y * 2.0 - 1.0));
  vec3 N = normalize(mix(vFace, vOut, 0.45 + 0.4 * uFar) + vAcross * (q.x * 2.0 - 1.0) * 0.8 * (1.0 - 0.7 * uFar));
  N = normalize(N - along1 * dot(N, along1));
  float t = clamp((fract(vAt.y * uCells.y) - PICTURE_MARGIN) / (1.0 - 2.0 * PICTURE_MARGIN), 0.0, 1.0), low = (1.0 - smoothstep(0.0, 0.75, t)) * (1.0 - 0.75 * uFar);
  float pale = sqrt(dot(vOwn.rgb, vec3(0.299, 0.587, 0.114))), facing = clamp(dot(vOut, V), 0.0, 1.0);
  // Richer and darker down at its root, paler at its tip, and no two quite the same.
  vec3 coat = pow(vOwn.rgb, vec3(1.0 + 0.24 * low * low)) * mix(1.06, mix(0.5, 0.86, pale), low * low);
  coat *= (1.0 + (vOwn.w - 0.5) * mix(0.34, 0.12, pale) * (1.0 - 0.7 * uFar)) * mix(mix(mix(0.5, 0.72, pale), 1.16, smoothstep(0.3, 0.98, q.z)), 0.97, uFar * 0.75);
  coat *= mix(vec3(1.0), mix(vec3(1.06, 0.97, 0.9), vec3(0.96, 1.02, 1.05), fract(vOwn.w * 7.31)), 0.6 * (1.0 - uFar));
  coat = mix(coat, min(coat * 1.36, vec3(1.0)), smoothstep(0.55, 1.0, t) * 0.3);
  vec3 skyward = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 lit = coat * (mix(vec3(0.74, 0.73, 0.72), vec3(0.88, 0.9, 0.93), 0.5 + 0.5 * dot(N, skyward)) * PET_SKY * vRoom.a * mix(1.0, 0.74, low) + vRoom.rgb);
  #if PET_LAMPS > 0
  for (int i = 0; i < PET_LAMPS; i++) {
    vec3 l = PET_LAMP_WAY(i), c = PET_LAMP(i) * petLit(i, vRoom, vPast);
    float nl = dot(N, l), sl = dot(along1, l), sv = dot(along1, V), cl = sqrt(max(1.0 - sl * sl, 1e-3)), cv = sqrt(max(1.0 - sv * sv, 1e-3));
    lit += coat * c * clamp(nl * 0.62 + 0.38, 0.0, 1.0) * cl * 0.31;
    if (i == PET_WEAK) continue;
    float cosPhi = clamp(dot(l - along1 * sl, V - along1 * sv) / (cl * cv), -1.0, 1.0), th = sl + sv + (vOwn.w - 0.5) * 0.12;
    // (Less white in it than in one hair's: a tuft lies one way all over, and a black cat was grey where the lamp was.)
    vec3 shine = (vec3(0.007) + coat * 0.02) * bell(th - 0.12, 0.13) * sqrt(0.5 + 0.5 * cosPhi) + pow(coat, vec3(0.7)) * 0.1 * bell(th + 0.18, 0.24) * exp(5.0 * cosPhi - 5.0);
    lit += c * shine * clamp(nl * 1.4 + 0.35, 0.0, 1.0) * smoothstep(0.1, 0.45, t);
    lit += c * pow(coat, vec3(0.6)) * 1.5 * bell(th, 0.34) * exp(-3.65 * cosPhi - 3.98) * smoothstep(0.3, 0.9, t) * (1.0 - facing);
  }
  #endif
  #elif defined(FEATHERS)
  vec3 q = seen.rgb / seen.a, V = normalize(-vSee);
  // No two of them lie quite alike, or none would catch the light before the next.
  vec2 lean = ((q.xy * 2.0 - 1.0) * 1.35 + (vec2(fract(vOwn.w * 7.31), fract(vOwn.w * 3.7)) - 0.5) * 0.36) * (1.0 - 0.6 * uFar);
  vec3 N = normalize(vAcross * lean.x + vUpward * lean.y + vFace * sqrt(max(1.0 - dot(lean, lean), 0.08)));
  // Where on the feather this is: how far to its tip, and how far to its edge.
  vec2 cell = vAt * uCells, spot = fract(cell);
  float point = floor(cell.y) * 0.75, t = clamp((spot.y - PICTURE_MARGIN) / (1.0 - 2.0 * PICTURE_MARGIN), 0.0, 1.0), past = max(0.0, (t - 0.5 + point * 0.16) / (0.5 + point * 0.16));
  float w = smoothstep(-0.12, 0.44, t) * pow(max(0.0, 1.0 - pow(past, 2.2 - point * 0.5)), 0.5 + point * 0.32), across = abs(spot.x * 2.0 - 1.0) / max(w * PICTURE_VANE, 0.06);
  // (Of half a card.)
  float off = min((1.0 - across) * w * PICTURE_VANE, (1.0 - t) * 2.0 * (1.0 - 2.0 * PICTURE_MARGIN)), low = (1.0 - smoothstep(0.06, 0.52, t)) * (1.0 - 0.6 * uFar), skim = pow(1.0 - clamp(dot(vOut, V), 0.0, 1.0), 2.0);
  vec3 skyward = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float high = dot(N, skyward), day = 1.0 - PET_NIGHT;
  // Its root lies in the shade of the ones over it.
  float tone = mix(0.94 + vOwn.w * 0.26, 1.07, uFar * 0.7) * mix(1.04, 0.5, low) * mix(mix(0.5, 1.1, smoothstep(0.3, 0.98, q.z)), 0.95, uFar * 0.6), edging = (1.0 - smoothstep(0.0, 0.26, off)) * smoothstep(0.3, 0.6, t);
  vec3 coat = vOwn.rgb * tone;
  // A budgerigar's, barred: where its coat is dark each feather is edged in white, as broad as that.
  float dark1 = uWays.y * (1.0 - smoothstep(0.3, 0.52, max(vOwn.r, max(vOwn.g, vOwn.b)))), rim = (1.0 - smoothstep(0.5, 0.6, min((1.0 - across) * w * 1.9, (1.0 - t) * 1.82))) * smoothstep(0.3, 0.52, t);
  coat = mix(coat, uTint * (0.74 + tone * 0.26), dark1 * rim * 0.94);
  if (uWays.x > 0.0) {
    // A hummingbird's: no dye in them, only thin plates that throw one colour back, and another as they turn.
    float turn1 = abs(dot(N, V)) + (vOwn.w - 0.5) * 0.34;
    vec3 throws = 0.5 + 0.5 * cos(6.2832 * (turn1 * 0.75 + vec3(0.12, 0.3, 0.52)));
    float bright = max(coat.r, max(coat.g, coat.b)), strong = uWays.x * smoothstep(0.12, 0.4, bright - min(coat.r, min(coat.g, coat.b)));
    coat = mix(coat, coat * 0.62 + throws * bright * 0.62, strong * 0.6);
  }
  coat = mix(coat, uTint, edging * 0.46 * (1.0 - dark1) * step(0.001, dot(uTint, uTint)));
  vec3 got = vec3(0.0), through = vec3(0.0);
  // Its gloss: that of a rough surface (roughness 0.74), a hummingbird's smoother.
  vec3 shine = vec3(0.0);
  float nv = max(dot(N, V), 0.03), rough = mix(0.3, 0.12, uWays.x);
  #if PET_LAMPS > 0
  for (int i = 0; i < PET_LAMPS; i++) {
    vec3 l = PET_LAMP_WAY(i), c = PET_LAMP(i) * petLit(i, vRoom, vPast);
    float nl = dot(N, l), wrap = clamp(nl * 0.8333 + 0.1667, 0.0, 1.0);
    got += c * max(wrap * wrap, nl);
    float n1 = clamp(nl, 0.0, 1.0);
    vec3 h = normalize(l + V);
    float nh = clamp(dot(N, h), 0.0, 1.0), peak = nh * nh * (rough - 1.0) + 1.0;
    shine += c * (n1 * (0.04 + 0.96 * pow(1.0 - clamp(dot(V, h), 0.0, 1.0), 5.0)) * RECIPROCAL_PI * rough / (peak * peak) * 0.5 / (n1 * sqrt(rough + (1.0 - rough) * nv * nv) + nv * sqrt(rough + (1.0 - rough) * n1 * n1) + 1e-3));
    through += c * (clamp(-dot(l, V), 0.0, 1.0) * clamp(nl + 0.75, 0.0, 1.0));
  }
  #endif
  vec3 room = mix(vec3(0.74, 0.73, 0.72), vec3(0.88, 0.9, 0.93), 0.5 + 0.5 * high) * PET_SKY * vRoom.a * mix(1.0, 0.7, low) + vRoom.rgb;
  // What any surface throws back of the room, whatever its colour, the more the more it is skimmed: without it a feather is dyed cloth.
  float film = 0.04 + 0.16 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
  vec3 lit = coat * (got * RECIPROCAL_PI + room) * (1.0 - film) + room * film + shine + through * sqrt(coat) * skim * 0.3;
  lit += uGlow.rgb * (low * low * (1.0 - vRoom.a * 0.4) + edging * 0.1) * uGlow.a;
  #else
  vec3 q = seen.rgb / seen.a, V = normalize(-vSee);
  vec2 lean = q.xy * 2.0 - 1.0;
  vec3 curl = normalize(vAcross * lean.x + vUpward * lean.y + vFace * sqrt(max(1.0 - dot(lean, lean), 0.08))), N = normalize(mix(curl, vOut, 0.3));
  float open = q.z, deep = clamp(1.0 - open, 0.0, 1.0), skim = pow(1.0 - clamp(dot(vOut, V), 0.0, 1.0), 2.0);
  vec3 skyward = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float high = dot(N, skyward);
  // Down between the fibres, and under the locks that lie on it, it is in its own shade.
  float shade = clamp(smoothstep(0.0, 0.42, deep) * 0.95 + (1.0 - vOwn.w) * 0.36, 0.0, 1.0), day = 1.0 - PET_NIGHT;
  vec3 wool = mix(vOwn.rgb, vOwn.rgb * uTint * 1.2, shade * mix(0.76, 0.66, day)) * (1.0 - 0.03 * day);
  #ifdef GILT
  // Gold: amber where it turns to the ground, and each fibre of it shines.
  wool *= mix(vec3(1.0), vec3(0.88, 0.62, 0.34), clamp(smoothstep(0.4, -0.85, high) * 0.9 + skim * 0.25, 0.0, 1.0));
  #else
  // Blue where it turns to the ground and at its outline: on a pale page there would be no telling where it ends.
  wool *= mix(vec3(1.0), vec3(0.68, 0.77, 0.97), clamp(smoothstep(0.35, -0.85, high) * 0.8 + skim * mix(0.16, 0.62, day), 0.0, 1.0));
  #endif
  vec3 got = vec3(0.0), through = vec3(0.0), shine = vec3(0.0);
  #if PET_LAMPS > 0
  for (int i = 0; i < PET_LAMPS; i++) {
    vec3 l = PET_LAMP_WAY(i), c = PET_LAMP(i) * petLit(i, vRoom, vPast);
    #ifdef GILT
    // (The night's ice light made gold green.)
    c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(1.06, 1.0, 0.86), c, 0.2);
    #endif
    float nl = dot(N, l), wrap = clamp(nl * 0.7143 + 0.2857, 0.0, 1.0);
    got += c * max(wrap * wrap, nl);
    through += c * (clamp(-dot(l, V), 0.0, 1.0) * clamp(nl + 0.75, 0.0, 1.0));
    #ifdef GILT
    float nh = clamp(dot(curl, normalize(l + V)), 0.0, 1.0);
    shine += c * (pow(nh, 14.0) * 0.16 + pow(nh, 70.0) * 0.42) * clamp(nl * 1.4 + 0.2, 0.0, 1.0) * open;
    #endif
  }
  #endif
  vec3 room = mix(vec3(0.74, 0.73, 0.72), vec3(0.88, 0.9, 0.93), 0.5 + 0.5 * high) * PET_SKY * vRoom.a * mix(1.0, 0.72, shade) + vRoom.rgb;
  vec3 lit = wool * (got * RECIPROCAL_PI + room) + through * sqrt(wool) * skim * 0.5 + shine * sqrt(vOwn.rgb);
  lit += (wool * (0.07 + skim * 0.2) + uGlow.rgb * (shade * 0.8 + skim * 0.4)) * uGlow.a;
  #endif
  gl_FragColor = vec4(lit, seen.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const drawnAlready = new Map<TuftKind, { texture: THREE.DataTexture; across: number; down: number }>();
/** The picture of a kind, drawn once for the page. It stays: the next pet that wears it has it. */
function* pictured(kind: TuftKind): Making<{ texture: THREE.DataTexture; across: number; down: number }> {
  const known = drawnAlready.get(kind);
  if (known) return known;
  const { data, across, down, cell } = yield* pictureOf(kind, () => picture(kind));
  const texture = new THREE.DataTexture(data, across * cell, down * cell, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  const made = drawnAlready.get(kind) ?? { texture, across, down };
  drawnAlready.set(kind, made);
  return made;
}

/** Where each lies: worked out once for a skin's points, whoever wears it. */
const laid = new WeakMap<object, Laid | null>();

/** A card's four corners, from side to side and from root to tip, and its two faces. */
const CORNERS = [-127, -127, 0, 127, 127, -127, 0, 127, -127, 127, 0, 127, 127, 127, 0, 127], FACES = [0, 1, 2, 1, 3, 2];

/** What a coat of them is: which picture, how big one is (half of it, in the skin's own frame), the shade between them (a feather's edging), what light is in it and how much. */
export type TuftOptions = { kind: TuftKind; size: number; tint: THREE.Color; glow: THREE.Color; lit: number; /** Of feathers: how far they throw colours back as they turn, and how plainly the dark ones are edged. */ ways?: THREE.Vector2; /** Which cells of the picture it takes, the first and how many. */ cells?: readonly [from: number, count: number]; /** Wool of gold. */ gilt?: boolean };

/**
 * Lays a coat of pieces on a whole skin (skin/), or on a thing with no bones
 * whose shape says what a skin's does (yarn.ts). They are its child, and go
 * when it does. It `yield`s as it goes, as `growHairs` does.
 */
export function* layTufts(skin: THREE.Mesh, options: TuftOptions): Making<THREE.Mesh | null> {
  const g = skin.geometry as THREE.BufferGeometry;
  if (!g.getAttribute("furFlow") || !g.getAttribute("furSize") || !g.index) return null;
  const { least, calm, leans, nearer } = SHOWS[options.kind], { ends } = LIES[options.kind], drawn = yield* pictured(options.kind);
  yield;
  const key = (g.userData.from as object | undefined) ?? g.getAttribute("position").array;
  let lies = laid.get(key);
  if (lies === undefined) {
    const ask = [numbersOf(g), options.kind, options.size, options.cells ?? [0, drawn.across * drawn.down]] as const;
    lies = yield* elsewhere("tufts", ask, () => layOf(...ask), key);
  }
  laid.set(key, lies);
  if (!lies) return null;

  const one = new THREE.BufferGeometry(), corners = new Int8Array(lies.count * 16), faces = new Uint16Array(lies.count * 6);
  for (let i = 0; i < lies.count; i += 1) {
    corners.set(CORNERS, i * 16);
    for (let k = 0; k < 6; k += 1) faces[i * 6 + k] = i * 4 + FACES[k];
  }
  one.setAttribute("position", new THREE.BufferAttribute(corners, 4, true));
  one.setIndex(new THREE.BufferAttribute(faces, 1));
  for (const [name, list] of [["hairAt", lies.at], ["hairOut", lies.out], ["hairWay", lies.way], ["hairLock", lies.lock], ["hairColour", lies.colour]] as const) one.setAttribute(name, new THREE.BufferAttribute(list, 4, true));
  if (skin instanceof THREE.SkinnedMesh) {
    one.setAttribute("skinWeight", new THREE.BufferAttribute(lies.weights, 4, true));
    one.setAttribute("skinIndex", new THREE.BufferAttribute(lies.bones, 4));
  }
  if (!g.boundingBox) g.computeBoundingBox();
  if (!g.boundingSphere) g.computeBoundingSphere();
  one.boundingBox = g.boundingBox!.clone();
  one.boundingSphere = g.boundingSphere!.clone();

  const own = {
    uMid: { value: new THREE.Vector3(...lies.mid) }, uHalf: { value: new THREE.Vector3(...lies.half) }, uLongest: { value: lies.longest }, uMany: { value: lies.count * 1.25 }, uAll: { value: lies.count }, uBigger: { value: 1 }, uFar: { value: 0 }, uTime: { value: 0 },
    uCells: { value: new THREE.Vector2(drawn.across, drawn.down) }, uPicture: { value: drawn.texture }, uTint: { value: options.tint }, uGlow: { value: new THREE.Vector4(options.glow.r, options.glow.g, options.glow.b, options.lit) }, uWays: { value: options.ways ?? new THREE.Vector2() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...petLight(), ...own }, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { LEANS: leans, NEARER: nearer, ...LOOKS[options.kind], ...(options.gilt ? { GILT: "" } : {}) },
    clipping: true, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const tufts = skin instanceof THREE.SkinnedMesh ? new THREE.SkinnedMesh(one, material) : new THREE.Mesh(one, material);
  if (tufts instanceof THREE.SkinnedMesh) {
    tufts.bind((skin as THREE.SkinnedMesh).skeleton, (skin as THREE.SkinnedMesh).bindMatrix);
    tufts.boundingBox = one.boundingBox;
    tufts.boundingSphere = one.boundingSphere;
  }
  tufts.name = HAIRS;
  tufts.frustumCulled = false;
  tufts.renderOrder = skin.renderOrder + 1;
  // The card each is drawn on is nothing a finger could be on.
  tufts.raycast = () => {};
  // In her floor's mirror a coat is the skin under it.
  const { layers } = tufts, seenBy = layers.test.bind(layers);
  layers.test = of => !of.isEnabled(IN_MIRROR) && seenBy(of);
  const where = new THREE.Vector3(), size = new THREE.Vector3();
  tufts.onBeforeRender = (renderer, scene, camera) => {
    const unit = size.setFromMatrixScale(tufts.matrixWorld).x * pixelsAt(renderer, camera, where.setFromMatrixPosition(tufts.matrixWorld));
    // As few as have some pixels each, and those as much bigger as they are fewer.
    const share = Math.min(1, Math.max(1 / 6, (lies.mean * unit / least) ** 2));
    own.uBigger.value = Math.min(2.2, 1 / Math.sqrt(share));
    own.uFar.value = calm[0] ? 1 - smooth(calm[1], calm[0], lies.mean * unit) : 0;
    own.uMany.value = lies.count * share * 1.25;
    one.setDrawRange(0, Math.round((ends.find(end => end >= share * 1.25) ?? 1) * lies.count) * 6);
    own.uTime.value = roomOf(scene).time ?? 0;
    material.uniformsNeedUpdate = true;
  };
  skin.add(tufts);
  return tufts;
}
