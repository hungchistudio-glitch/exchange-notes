import * as THREE from "three";

import { isLand } from "./landMask";

/* =========================================================
   The Earth, woven of light in seven languages (Chi, 2026-12-01:
   更強更酷更外太空科技 — 光纖地球, after a reference of glowing fibres
   sweeping into a ring)

   Drawing only; HeroGlobe.tsx says where, when and how far scrolled.

   1. Fibres of light come in from seven directions, one bundle per
      language, each tipped with a letter of it (あ 字 한 é ñ …), swing
      round on a spiral and lay themselves down along the parallels of a
      globe: thick over land, sparse over the sea, so the continents show.
   2. The dial round it lights tick by tick, a scanning beam goes round.
   3. The seven places the app's languages come from light one by one —
      Taipei, Tokyo, Seoul, Paris, Rome, Madrid, New York — each with its
      letter, and arcs rise between them with light running along: the
      exchange.
   4. Then it lives: it turns slowly, leans toward the finger, its fibres
      shimmer. Scrolled, the fibres let go and hang down as one bundle into
      the three-tap card, light running down them. On Start it rushes
      toward the reader.

   One transparent canvas, an orthographic camera in CSS pixels (y down).
   Every fibre is a ribbon whose shape the GPU works out from a few numbers
   of its own and the globe's turn (one 3×3 matrix a frame), so a frame is
   six draw calls whatever the count.
   ========================================================= */

export type GlobeLayout = {
  width: number;
  height: number;
  /** The globe's centre and radius, CSS px in the canvas. */
  cx: number;
  cy: number;
  radius: number;
  /** Where the bundle plugs in: the card's top edge, CSS px in the canvas. */
  cardX: number;
  cardY: number;
  cardWidth: number;
  /** Fibres' opacity: lower where they lie behind text. */
  alpha: number;
};

export type GlobeFrame = {
  /** Seconds since the weave began; large for a still globe. */
  arrive: number;
  /** Seconds, for the life after. */
  time: number;
  /** The globe's turn: longitude facing the reader, and its tilt, radians. */
  yaw: number;
  pitch: number;
  /** 0..1: how far it has let go into the bundle. */
  bundle: number;
  /** 0..1: the rush on Start. */
  zoom: number;
};

export type FibreGlobe = {
  layout(layout: GlobeLayout, pixelRatio: number): void;
  frame(frame: GlobeFrame): void;
  dispose(): void;
};

const SEGMENTS = 10;
const ARC_SEGMENTS = 36;
const TICKS = 96;
const DEG = Math.PI / 180;

/** Letters of each language, in the atlas's order. */
const GLYPHS = ["あ", "こ", "字", "話", "한", "말", "é", "è", "ñ", "á", "ç", "à", "ò", "ì", "a", "w"];
/** The language (0–6) each glyph above belongs to. */
const GLYPH_GROUP = [1, 1, 0, 0, 2, 2, 3, 3, 5, 5, 3, 4, 4, 4, 6, 6];

/** The seven places, as [lat, lon, the letter shown there, language]. */
export const PLACES: Array<[number, number, number, number]> = [
  [25.0, 121.5, 3, 0], // 台北 · 話
  [35.7, 139.7, 0, 1], // 東京 · あ
  [37.6, 127.0, 4, 2], // 서울 · 한
  [48.9, 2.35, 6, 3], // Paris · é
  [41.9, 12.5, 12, 4], // Roma · ò
  [40.4, -3.7, 8, 5], // Madrid · ñ
  [40.7, -74.0, 14, 6], // New York · a
];
/** Where each place's letter stands round its beacon (screen: x right, y down), in the beacon quad's units. */
const SPOTS: Array<[number, number]> = [[0.5, 0.42], [0.52, -0.48], [-0.52, -0.48], [-0.5, -0.5], [0.52, 0.45], [-0.55, 0.45], [0.5, -0.5]];
/** The arcs of the exchange, between places. */
const ARCS: Array<[number, number]> = [[0, 3], [1, 6], [2, 5], [4, 1], [6, 0], [3, 2]];

const SHARED = /* glsl */ `
  uniform float uArrive;
  uniform float uTime;
  uniform vec2 uCenter;
  uniform float uRadius;
  uniform mat3 uTurn;
  uniform float uBundle;
  uniform vec3 uCard;
  uniform float uZoom;
  uniform float uScale;

  const float TAU = 6.2831853;
  // The sun, upper left and in front, in the turned globe's frame (y up).
  const vec3 SUN = vec3(-0.58, 0.5, 0.64);

  float easeOut(float x) { x = clamp(x, 0.0, 1.0); return 1.0 - pow(1.0 - x, 3.0); }
  float wrapAngle(float a) { return mod(a + 3.1415927, TAU) - 3.1415927; }
  vec2 polar(float a, float r) { return vec2(cos(a), sin(a)) * r; }

  vec3 onSphere(float lat, float lon) {
    return vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
  }
  // The globe turned, as screen offset (x right, y down) and depth (toward the reader +).
  vec3 seen(vec3 v, float lift) {
    vec3 w = uTurn * v * (1.0 + lift);
    return vec3(w.x * uRadius, -w.y * uRadius, w.z);
  }
  vec2 zoomed(vec2 d) { return d * uScale * (1.0 + uZoom * 2.6); }
`;

const FIBRE_VERTEX = /* glsl */ `
  ${SHARED}
  attribute vec4 aFibre;   // lat, lon, sweep (rad), seed
  attribute vec4 aMore;    // language 0-6, delay s, tone (-1 sea), glyph (-1 none)
  attribute float aKind;   // 0 along a parallel, 1 along a meridian
  attribute float aT;
  attribute float aSide;
  varying float vT;
  varying float vSide;
  varying float vTone;
  varying float vFade;
  varying float vPulse;
  varying float vDepth;
  varying float vLight;
  uniform float uHalo;

  float woven() { return easeOut((uArrive - aMore.y) / 1.35); }
  float letGo() {
    float stagger = fract(aFibre.w * 3.7) * 0.35;
    return smoothstep(stagger, stagger + 0.65, uBundle);
  }

  vec3 normalAt(float t) {
    float lat = aFibre.x + (aKind > 0.5 ? aFibre.z * t : 0.0);
    float lon = aFibre.y + (aKind > 0.5 ? 0.0 : aFibre.z * t);
    return uTurn * onSphere(lat, lon);
  }

  vec3 laid(float t) {
    float lat = aFibre.x + (aKind > 0.5 ? aFibre.z * t : 0.0);
    float lon = aFibre.y + (aKind > 0.5 ? 0.0 : aFibre.z * t);
    // Alive: a shimmer, the fibre lifting off the surface a hair now and then.
    float lift = 0.012 * sin(uTime * 1.4 + aFibre.w * 40.0 + t * 2.0) * t;
    return seen(onSphere(lat, lon), lift);
  }

  vec2 flying(float t, vec2 home2) {
    float e = woven();
    // Woven: where it lies, nothing to work out.
    if (e >= 1.0) return home2;
    float theta = atan(home2.y, home2.x);
    float bundle = aMore.x * TAU / 7.0 - 1.2;
    float a = bundle + wrapAngle(theta - bundle) * 0.16 + 1.7 + 0.55 * t;
    float r = uRadius * (2.1 + 0.25 * aFibre.w) * (0.85 + 0.38 * t);
    vec2 fly = polar(a, r);
    return mix(fly, home2, e);
  }

  vec2 hangAt(float t, vec2 root) {
    float seed = aFibre.w;
    vec2 end = vec2(uCard.x + uCard.z * (0.18 + 0.64 * fract(seed * 7.13)) - uCenter.x, uCard.y - uCenter.y);
    vec2 c1 = root + vec2(0.0, uRadius * 0.7);
    vec2 c2 = end + vec2((seed - 0.5) * uRadius * 0.4, -uRadius * 0.9);
    float u = 1.0 - t;
    return u * u * u * root + 3.0 * u * u * t * c1 + 3.0 * u * t * t * c2 + t * t * t * end;
  }

  vec2 placeAt(float t, out float depth) {
    vec3 home = laid(t);
    depth = home.z;
    vec2 here = flying(t, home.xy);
    // Only a fibre letting go needs its root and the hanging curve.
    float go = letGo();
    if (go <= 0.0) return uCenter + zoomed(here);
    vec2 root = flying(0.0, laid(0.0).xy);
    return uCenter + zoomed(mix(here, hangAt(t, root), go));
  }

  void main() {
    float t = aT;
    float depth;
    float d2;
    vec2 p = placeAt(t, depth);
    // One more sample for the direction (forward, or back at the tip).
    float step = t < 0.95 ? 0.05 : -0.05;
    vec2 q = (placeAt(t + step, d2) - p) * sign(step);
    vec2 n = normalize(vec2(-q.y, q.x) + 1e-5);
    float land = aMore.z >= 0.0 ? 1.0 : 0.0;
    float e0 = woven();
    // The glow is only for lit land and running light: everything else
    // collapses to nothing in that pass, so it costs no pixels.
    if (uHalo > 0.5 && letGo() <= 0.0 && e0 >= 1.0 && (land < 0.5 || depth < -0.05)) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    // Far side out of focus: wider and fainter, as through a lens.
    float blur = mix(1.0, 1.8, (1.0 - smoothstep(-0.3, 0.15, depth)) * e0 * (1.0 - letGo()));
    // The glow pass draws each fibre again, wide and faint, under itself.
    float glowWidth = uHalo > 0.5 ? 3.6 : 1.0;
    p += n * aSide * mix(0.45, 1.2, land) * blur * glowWidth * (1.0 + uZoom);
    vLight = mix(1.0, smoothstep(-0.2, 0.75, dot(normalAt(t), SUN)), e0 * (1.0 - letGo()));
    vT = t;
    vSide = aSide;
    vTone = aMore.z;
    float e = woven();
    // Far side faint, as through glass; in flight and hanging, all of it.
    float far = mix(0.1, 1.0, smoothstep(-0.25, 0.3, depth));
    vDepth = mix(1.0, far, e * (1.0 - letGo()));
    vFade = smoothstep(0.0, 0.25, uArrive - aMore.y) * (1.0 - uZoom);
    float run = fract(uTime * 0.55 + aFibre.w * 5.0);
    vPulse = letGo() * smoothstep(0.12, 0.0, abs(t - run)) + (1.0 - e) * 0.3 * t;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
  }
`;

const FIBRE_FRAGMENT = /* glsl */ `
  uniform float uAlpha;
  varying float vT;
  varying float vSide;
  varying float vTone;
  varying float vFade;
  varying float vPulse;
  varying float vDepth;
  varying float vLight;
  uniform float uHalo;

  void main() {
    vec3 deep = vec3(0.11, 0.26, 0.23);
    vec3 mid = vec3(0.17, 0.5, 0.43);
    vec3 ice = vec3(0.4, 0.8, 1.0);
    vec3 gold = vec3(0.93, 0.72, 0.33);
    bool sea = vTone < 0.0;
    vec3 tip = vTone > 0.86 ? gold : ice;
    vec3 colour = sea ? mix(deep, mid, 0.4) : mix(mid, tip, smoothstep(0.2, 1.0, vT));
    // Day and night: lit land bright toward ice, the night side dim, warm.
    vec3 night = mix(deep, vec3(0.36, 0.3, 0.2), 0.35);
    colour = mix(night, colour, vLight);
    colour = mix(colour, vec3(0.92, 0.99, 1.0), vPulse * 0.8 + (sea ? 0.0 : pow(vLight, 6.0) * 0.35 * vT));
    float edge = 1.0 - smoothstep(0.3, 1.0, abs(vSide));
    float body = sea ? 0.11 : mix(0.62, 1.0, vT) * mix(0.42, 1.0, vLight);
    float alpha = body * edge * vFade * vDepth * uAlpha;
    alpha = max(alpha, vPulse * 0.9 * edge * vFade);
    if (uHalo > 0.5) {
      // The glow: soft, ice, only where it is lit or carrying light.
      float soft = exp(-abs(vSide) * abs(vSide) * 3.0);
      float glow = (sea ? 0.0 : 0.09 * pow(vLight, 2.0) * vT) + vPulse * 0.22;
      gl_FragColor = vec4(mix(vec3(0.4, 0.8, 1.0), vec3(0.85, 0.97, 1.0), vPulse), glow * soft * vFade * vDepth);
      return;
    }
    gl_FragColor = vec4(colour, alpha);
  }
`;

const TIP_VERTEX = /* glsl */ `
  ${SHARED}
  attribute vec4 aFibre;
  attribute vec4 aMore;
  attribute float aKind;
  attribute vec2 aCorner;
  varying vec2 vCorner;
  varying float vGlyph;
  varying float vShow;
  varying float vTone;
  varying float vFade;

  float woven() { return easeOut((uArrive - aMore.y) / 1.35); }

  void main() {
    // Only the fibres that carry a letter have a tip of their own, and only
    // in flight: woven, the letters are the places' (the beacons).
    float lat = aFibre.x + (aKind > 0.5 ? aFibre.z : 0.0);
    float lon = aFibre.y + (aKind > 0.5 ? 0.0 : aFibre.z);
    vec3 home = seen(onSphere(lat, lon), 0.0);
    float e = woven();
    float theta = atan(home.y, home.x);
    float bundle = aMore.x * TAU / 7.0 - 1.2;
    float a = bundle + wrapAngle(theta - bundle) * 0.16 + 2.25;
    vec2 fly = polar(a, uRadius * (2.1 + 0.25 * aFibre.w) * 1.23);
    vec2 p = uCenter + zoomed(mix(fly, home.xy, e));
    vShow = (1.0 - smoothstep(0.7, 1.0, e)) * (1.0 - uBundle);
    p += aCorner * 12.0 * vShow;
    vCorner = aCorner;
    vGlyph = aMore.w;
    vTone = aMore.z;
    vFade = smoothstep(0.0, 0.2, uArrive - aMore.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
  }
`;

const GLYPH_FRAGMENT = /* glsl */ `
  uniform sampler2D uGlyphs;
  uniform float uAlpha;
  varying vec2 vCorner;
  varying float vGlyph;
  varying float vShow;
  varying float vTone;
  varying float vFade;

  void main() {
    if (vShow <= 0.0) discard;
    vec2 uv = vCorner * 0.5 + 0.5;
    uv.y = 1.0 - uv.y;
    vec2 cell = vec2(mod(vGlyph, 4.0), 3.0 - floor(vGlyph / 4.0)); // the atlas is flipped on upload
    float ink = texture2D(uGlyphs, (cell + uv) / 4.0).a;
    vec3 tint = vTone > 0.86 ? vec3(0.78, 0.55, 0.16) : vec3(0.12, 0.45, 0.6);
    float glow = smoothstep(1.0, 0.2, length(vCorner)) * 0.25;
    gl_FragColor = vec4(tint, max(ink, glow) * vShow * vFade * min(1.0, uAlpha + 0.25));
  }
`;

const PLACE_VERTEX = /* glsl */ `
  ${SHARED}
  attribute vec4 aPlace;   // lat, lon, glyph, order
  attribute vec2 aSpot;    // where its letter stands, round the beacon
  attribute vec2 aCorner;
  varying vec2 vSpot;
  varying vec2 vCorner;
  varying float vGlyph;
  varying float vLit;
  varying float vRing;
  void main() {
    vec3 at = seen(onSphere(aPlace.x, aPlace.y), 0.0);
    vLit = smoothstep(0.0, 0.25, uArrive - 1.45 - aPlace.w * 0.12) * smoothstep(-0.05, 0.2, at.z) * (1.0 - uBundle) * (1.0 - uZoom);
    vRing = fract(uTime * 0.45 + aPlace.w * 0.21);
    vGlyph = aPlace.z;
    vCorner = aCorner;
    vSpot = aSpot;
    // A beacon on the place, and its letter standing beside it.
    vec2 p = uCenter + zoomed(at.xy) + aCorner * 40.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
  }
`;

const PLACE_FRAGMENT = /* glsl */ `
  uniform sampler2D uGlyphs;
  varying vec2 vSpot;
  varying vec2 vCorner;
  varying float vGlyph;
  varying float vLit;
  varying float vRing;
  void main() {
    if (vLit <= 0.0) discard;
    vec3 ice = vec3(0.4, 0.8, 1.0);
    vec3 ink = vec3(0.07, 0.24, 0.21);
    float d = length(vCorner);
    float core = smoothstep(0.12, 0.035, d);
    float halo = smoothstep(0.36, 0.0, d) * 0.65;
    float ring = smoothstep(0.04, 0.0, abs(d - vRing * 0.75)) * (1.0 - vRing);
    vec4 beacon = vec4(mix(ice, vec3(1.0), core), max(core + halo, ring * 0.8));
    // The letter, up and to the right of the beacon.
    vec2 uv = (vCorner - vSpot) / 0.42 * 0.5 + 0.5;
    float letter = 0.0;
    if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
      uv.y = 1.0 - uv.y;
      vec2 cell = vec2(mod(vGlyph, 4.0), 3.0 - floor(vGlyph / 4.0)); // the atlas is flipped on upload
      letter = texture2D(uGlyphs, (cell + uv) / 4.0).a;
    }
    vec3 c = letter > beacon.a ? ink : beacon.rgb;
    gl_FragColor = vec4(c, max(beacon.a, letter) * vLit);
  }
`;

const ARC_VERTEX = /* glsl */ `
  ${SHARED}
  attribute vec4 aArc;     // lat1, lon1, lat2, lon2
  attribute float aOrder;
  attribute float aT;
  attribute float aSide;
  varying float vT;
  varying float vSide;
  varying float vDrawn;
  varying float vLight;
  varying float vDepth;

  vec3 arcAt(float t) {
    vec3 a = onSphere(aArc.x, aArc.y);
    vec3 b = onSphere(aArc.z, aArc.w);
    float omega = acos(clamp(dot(a, b), -1.0, 1.0));
    vec3 v = (sin((1.0 - t) * omega) * a + sin(t * omega) * b) / max(sin(omega), 1e-4);
    return seen(v, 0.32 * sin(3.1415927 * t) * omega / 2.0);
  }

  void main() {
    vec3 h = arcAt(aT);
    vec3 q = arcAt(min(1.0, aT + 0.03)) - arcAt(max(0.0, aT - 0.03));
    vec2 n = normalize(vec2(-q.y, q.x) + 1e-5);
    vec2 p = uCenter + zoomed(h.xy) + n * aSide * 1.7;
    float start = 1.75 + aOrder * 0.14;
    vDrawn = smoothstep(start, start + 0.7, uArrive);
    vLight = smoothstep(0.06, 0.0, abs(aT - fract(uTime * 0.32 + aOrder * 0.19)));
    vDepth = mix(0.15, 1.0, smoothstep(-0.2, 0.25, h.z)) * (1.0 - uBundle) * (1.0 - uZoom);
    vT = aT;
    vSide = aSide;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
  }
`;

const ARC_FRAGMENT = /* glsl */ `
  varying float vT;
  varying float vSide;
  varying float vDrawn;
  varying float vLight;
  varying float vDepth;
  void main() {
    if (vT > vDrawn) discard;
    vec3 c = mix(vec3(0.93, 0.72, 0.33), vec3(1.0, 0.97, 0.88), vLight);
    float edge = 1.0 - smoothstep(0.3, 1.0, abs(vSide));
    gl_FragColor = vec4(c, (0.55 + vLight * 0.45) * edge * vDepth);
  }
`;

const DIAL_VERTEX = /* glsl */ `
  ${SHARED}
  attribute vec2 aCorner;
  attribute float aIndex;
  varying float vLit;
  varying float vBeam;
  varying float vAlpha;
  varying vec2 vCorner;
  void main() {
    float a = aIndex / ${TICKS.toFixed(1)} * TAU - 1.5707963;
    bool major = mod(aIndex, 8.0) < 0.5;
    float inner = uRadius * 1.2;
    float len = uRadius * (major ? 0.09 : 0.045);
    vec2 dir = vec2(cos(a), sin(a));
    vec2 side = vec2(-dir.y, dir.x);
    vec2 d = dir * (inner + (aCorner.y * 0.5 + 0.5) * len) + side * aCorner.x * (major ? 1.1 : 0.7);
    vLit = smoothstep(0.0, 0.08, uArrive - 0.95 - aIndex / ${TICKS.toFixed(1)} * 0.7);
    float beam = mod(uTime * 0.9, TAU) - 1.5707963;
    vBeam = smoothstep(0.35, 0.0, abs(wrapAngle(a - beam)));
    vAlpha = (1.0 - uBundle) * (1.0 - uZoom) * (major ? 1.0 : 0.7);
    vCorner = aCorner;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(uCenter + zoomed(d), 0.0, 1.0);
  }
`;

const DIAL_FRAGMENT = /* glsl */ `
  uniform float uAlpha;
  varying float vLit;
  varying float vBeam;
  varying float vAlpha;
  varying vec2 vCorner;
  void main() {
    vec3 c = mix(vec3(0.11, 0.24, 0.21), vec3(0.4, 0.8, 1.0), max(vLit * 0.55, vBeam));
    float a = mix(0.12, 0.6, vLit) + vBeam * 0.4 * vLit;
    a *= 1.0 - smoothstep(0.6, 1.0, abs(vCorner.x));
    gl_FragColor = vec4(c, a * vAlpha * uAlpha);
  }
`;

const AIR_VERTEX = /* glsl */ `
  ${SHARED}
  attribute vec2 aCorner;
  varying vec2 vCorner;
  varying float vOpen;
  void main() {
    vOpen = smoothstep(0.6, 1.5, uArrive) * (1.0 - uBundle) * (1.0 - uZoom);
    vCorner = aCorner * 1.18;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(uCenter + zoomed(aCorner * 1.18 * uRadius), 0.0, 1.0);
  }
`;

const AIR_FRAGMENT = /* glsl */ `
  uniform float uArrive;
  varying vec2 vCorner;
  varying float vOpen;
  void main() {
    float d = length(vCorner);
    // The globe's glass body, lit from the upper left, and its air at the rim.
    float body = (1.0 - smoothstep(0.97, 1.0, d)) * (0.05 + 0.1 * smoothstep(1.0, -0.6, dot(vCorner, vec2(0.6, 0.6))));
    vec2 sun = normalize(vec2(-0.58, -0.5));
    float lit = 0.35 + 0.65 * smoothstep(-0.6, 0.9, dot(normalize(vCorner + 1e-5), sun));
    float air = smoothstep(1.18, 1.0, d) * smoothstep(0.86, 1.0, d) * 0.6 * lit;
    // Once woven, a band of light sweeps across the glass, once.
    float sweepAt = (uArrive - 1.7) * 1.6 - 1.3;
    float sweep = smoothstep(0.22, 0.0, abs(dot(vCorner, normalize(vec2(1.0, 0.55))) - sweepAt)) * (1.0 - smoothstep(0.96, 1.0, d)) * 0.35;
    vec3 c = mix(vec3(0.97, 0.99, 0.99), vec3(0.4, 0.8, 1.0), air / max(air + body + sweep, 1e-4));
    gl_FragColor = vec4(c, (body + air + sweep) * vOpen);
  }
`;

function glyphAtlas(): THREE.Texture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ink = canvas.getContext("2d");
  if (ink) {
    ink.fillStyle = "#fff";
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    ink.font = `700 44px "Noto Sans TC", "Noto Sans JP", "Noto Sans KR", "Noto Sans", sans-serif`;
    GLYPHS.forEach((glyph, i) => ink.fillText(glyph, (i % 4) * 64 + 32, Math.floor(i / 4) * 64 + 34));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The fibres: most over land along the parallels, a few over the sea, a grid of meridians. */
function fibres(count: number) {
  const random = rand(11);
  const fibre = new Float32Array(count * 4);
  const more = new Float32Array(count * 4);
  const kind = new Float32Array(count);
  const meridians = Math.round(count * 0.03);
  let i = 0;
  let guard = 0;
  while (i < count && guard < count * 40) {
    guard += 1;
    const group = Math.floor(random() * 7);
    const delay = group * 0.06 + random() * 0.3;
    let glyph = -1;
    if (random() < 0.055) {
      const own = GLYPH_GROUP.flatMap((g, index) => (g === group ? [index] : []));
      glyph = own[Math.floor(random() * own.length)] ?? -1;
    }
    if (i < meridians) {
      // The grid: lines of longitude, in pieces.
      const lon = (Math.floor(random() * 18) * 20 - 180) * DEG;
      const lat = (random() * 140 - 70) * DEG;
      fibre.set([lat, lon, (12 + random() * 24) * DEG, random()], i * 4);
      more.set([group, delay, 0.5, glyph], i * 4);
      kind[i] = 1;
      i += 1;
      continue;
    }
    const lat = Math.asin(2 * random() - 1) / DEG;
    const lon = random() * 360 - 180;
    const land = isLand(lat, lon);
    if (!land && random() > 0.07) continue;
    // Wound along the parallels, all one way, like thread on a spool.
    const sweep = (land ? 4 + random() * 8 : 8 + random() * 12) / Math.max(0.35, Math.cos(lat * DEG));
    fibre.set([lat * DEG, lon * DEG, sweep * DEG, random()], i * 4);
    more.set([group, delay, land ? random() : -1, glyph], i * 4);
    kind[i] = 0;
    i += 1;
  }
  return { fibre, more, kind, count: i };
}

function quad() {
  return {
    position: new Float32Array(18),
    corner: new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]),
  };
}

function ribbonGeometry(segments: number) {
  const geometry = new THREE.InstancedBufferGeometry();
  const verts = (segments + 1) * 2;
  const t = new Float32Array(verts);
  const side = new Float32Array(verts);
  for (let i = 0; i <= segments; i += 1) {
    t[i * 2] = t[i * 2 + 1] = i / segments;
    side[i * 2] = -1;
    side[i * 2 + 1] = 1;
  }
  const index: number[] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geometry.setIndex(index);
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
  geometry.setAttribute("aT", new THREE.BufferAttribute(t, 1));
  geometry.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
  return geometry;
}

function quadGeometry(instanced: boolean) {
  const q = quad();
  const geometry = instanced ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(q.position, 3));
  geometry.setAttribute("aCorner", new THREE.BufferAttribute(q.corner, 2));
  return geometry;
}

export function createFibreGlobe(canvas: HTMLCanvasElement, count: number): FibreGlobe | null {
  let renderer: THREE.WebGLRenderer;
  try {
    // No multisampling: the fibres are soft-edged in their own shader, and at
    // these pixel ratios MSAA only multiplies the fill (Chi, 2026-12-01: 卡卡的).
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10);
  const atlas = glyphAtlas();
  const turn = new THREE.Matrix3();

  const uniforms = {
    uArrive: { value: 0 },
    uTime: { value: 0 },
    uCenter: { value: new THREE.Vector2() },
    uRadius: { value: 100 },
    uTurn: { value: turn },
    uBundle: { value: 0 },
    uCard: { value: new THREE.Vector3() },
    uZoom: { value: 0 },
    uScale: { value: 1 },
    uHalo: { value: 0 },
    uAlpha: { value: 1 },
    uGlyphs: { value: atlas },
  };
  const material = (vertexShader: string, fragmentShader: string) =>
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const meshes: THREE.Mesh[] = [];
  const add = (geometry: THREE.BufferGeometry, vertex: string, fragment: string, order: number) => {
    const mesh = new THREE.Mesh(geometry, material(vertex, fragment));
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    meshes.push(mesh);
    scene.add(mesh);
  };

  // The air and glass of the globe, under everything.
  add(quadGeometry(false), AIR_VERTEX, AIR_FRAGMENT, 0);

  // The dial.
  const dial = quadGeometry(true) as THREE.InstancedBufferGeometry;
  dial.setAttribute("aIndex", new THREE.InstancedBufferAttribute(Float32Array.from({ length: TICKS }, (_, i) => i), 1));
  dial.instanceCount = TICKS;
  add(dial, DIAL_VERTEX, DIAL_FRAGMENT, 1);

  // The fibres.
  const made = fibres(count);
  const ribbon = ribbonGeometry(SEGMENTS);
  ribbon.setAttribute("aFibre", new THREE.InstancedBufferAttribute(made.fibre, 4));
  ribbon.setAttribute("aMore", new THREE.InstancedBufferAttribute(made.more, 4));
  ribbon.setAttribute("aKind", new THREE.InstancedBufferAttribute(made.kind, 1));
  ribbon.instanceCount = made.count;
  // The glow first, under the fibres: the same ribbons, wide and faint.
  const glow = new THREE.Mesh(ribbon, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uHalo: { value: 1 } },
    vertexShader: FIBRE_VERTEX,
    fragmentShader: FIBRE_FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  glow.frustumCulled = false;
  glow.renderOrder = 2;
  meshes.push(glow);
  scene.add(glow);
  add(ribbon, FIBRE_VERTEX, FIBRE_FRAGMENT, 2);

  // The arcs of the exchange.
  const arcs = ribbonGeometry(ARC_SEGMENTS);
  arcs.setAttribute("aArc", new THREE.InstancedBufferAttribute(Float32Array.from(ARCS.flatMap(([a, b]) => [PLACES[a][0] * DEG, PLACES[a][1] * DEG, PLACES[b][0] * DEG, PLACES[b][1] * DEG])), 4));
  arcs.setAttribute("aOrder", new THREE.InstancedBufferAttribute(Float32Array.from(ARCS.map((_, i) => i)), 1));
  arcs.instanceCount = ARCS.length;
  add(arcs, ARC_VERTEX, ARC_FRAGMENT, 3);

  // The letters in flight.
  const lettered = Array.from({ length: made.count }, (_, i) => i).filter((i) => made.more[i * 4 + 3] >= 0);
  const tips = quadGeometry(true) as THREE.InstancedBufferGeometry;
  tips.setAttribute("aFibre", new THREE.InstancedBufferAttribute(Float32Array.from(lettered.flatMap((i) => Array.from(made.fibre.subarray(i * 4, i * 4 + 4)))), 4));
  tips.setAttribute("aMore", new THREE.InstancedBufferAttribute(Float32Array.from(lettered.flatMap((i) => Array.from(made.more.subarray(i * 4, i * 4 + 4)))), 4));
  tips.setAttribute("aKind", new THREE.InstancedBufferAttribute(Float32Array.from(lettered.map((i) => made.kind[i])), 1));
  tips.instanceCount = lettered.length;
  add(tips, TIP_VERTEX, GLYPH_FRAGMENT, 4);

  // The seven places.
  const places = quadGeometry(true) as THREE.InstancedBufferGeometry;
  places.setAttribute("aPlace", new THREE.InstancedBufferAttribute(Float32Array.from(PLACES.flatMap(([lat, lon, glyph], i) => [lat * DEG, lon * DEG, glyph, i])), 4));
  // Each letter on its own side of its beacon, so Europe's three never sit on one another.
  places.setAttribute("aSpot", new THREE.InstancedBufferAttribute(Float32Array.from(SPOTS.flat()), 2));
  places.instanceCount = PLACES.length;
  add(places, PLACE_VERTEX, PLACE_FRAGMENT, 5);

  const yawMatrix = new THREE.Matrix4();
  const pitchMatrix = new THREE.Matrix4();

  return {
    layout(layout, pixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(layout.width, layout.height, false);
      camera.right = layout.width;
      camera.bottom = layout.height;
      camera.updateProjectionMatrix();
      uniforms.uCenter.value.set(layout.cx, layout.cy);
      uniforms.uRadius.value = layout.radius;
      uniforms.uCard.value.set(layout.cardX, layout.cardY, layout.cardWidth);
      uniforms.uAlpha.value = layout.alpha;
    },
    frame(frame) {
      // Longitude `yaw` faces the reader; then the globe leans back by `pitch`.
      yawMatrix.makeRotationY(-frame.yaw);
      pitchMatrix.makeRotationX(frame.pitch);
      turn.setFromMatrix4(pitchMatrix.multiply(yawMatrix));
      uniforms.uArrive.value = frame.arrive;
      uniforms.uTime.value = frame.time;
      uniforms.uBundle.value = frame.bundle;
      uniforms.uZoom.value = frame.zoom;
      // The camera's slow push in as it weaves.
      const push = Math.min(1, frame.arrive / 2.8);
      uniforms.uScale.value = 0.86 + 0.14 * (1 - (1 - push) ** 5);
      renderer.render(scene, camera);
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      atlas.dispose();
      renderer.dispose();
    },
  };
}
