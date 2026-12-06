import { CONSTRUCTION } from "@/lib/brand/exchangeNotesLogo";

import type { MarkState } from "./yumiMaterialTimeline";

/* =========================================================
   Yumi in three materials, one shader

   The opening's three beats (yumiMaterialTimeline.ts) are one shape drawn
   three ways, so they are one fragment shader over the shape's signed
   distance field rather than three pictures. The shape is Yumi's own, as
   the 3D scene builds her and seen from the front: the shell's C with its
   round ends, the arm, the eye, and on the eye the pupil and its bezel
   with the catchlight cut out. The cut to the 3D Yumi then changes only
   what she is made of, never her outline. A distance is all three
   materials need:

   - halftone samples it once per cell of a dot grid fixed to the screen,
     so as the shape turns the dots re-sample and shimmer, as printed dots
     on a moving shape do;
   - contour layers draw it nine times, each slice pushed further down the
     swing and outlined, front to back;
   - liquid glass reads its gradient as a tube's surface, bends a band of
     colour through it and lets a highlight pass.

   Motion blur is real: the beat's shape a moment ago and now, several
   samples between, averaged. Grain is a fresh hash every few frames, on
   the shape only. The canvas is transparent; the ground is the page's.

   The landing runs the same three materials over two more shapes (Chi,
   2026-12-05: 標題關鍵字三拍, and the header logo with it), so the shape
   is a part of the shader that can be swapped and the materials are not:

   - "yumi", above;
   - "brand", the flat logo (lib/brand/exchangeNotesLogo.ts's
     construction), so its last material cuts to the SVG with no step;
   - a field: a signed-distance texture of anything drawn in a page,
     here the title's word in its own font (markField.ts makes it).

   The sign-in card is printed (Chi, 2026-12-05: 掃描列印): a head runs
   down the card and the three materials follow it as bands, so the
   material is chosen per row, by how far behind the head the row is,
   rather than per frame (`print` below). Inside its band each material
   moves on its own: the dots swell, the layers fan out, the glass settles
   while a light crosses it.
   ========================================================= */

export type Rgb = [number, number, number];

export type MarkColours = {
  dotA: Rgb; dotB: Rgb; dotC: Rgb;
  face: Rgb; layerHi: Rgb; layerLo: Rgb; line: Rgb;
  glassA: Rgb; glassB: Rgb; glassC: Rgb; glassD: Rgb; rim: Rgb;
  solid: Rgb;
};

const TOKENS: Record<keyof MarkColours, string> = {
  dotA: "--mark-dot-a", dotB: "--mark-dot-b", dotC: "--mark-dot-c",
  face: "--mark-face", layerHi: "--mark-layer-hi", layerLo: "--mark-layer-lo", line: "--mark-line",
  glassA: "--mark-glass-a", glassB: "--mark-glass-b", glassC: "--mark-glass-c", glassD: "--mark-glass-d",
  rim: "--mark-rim", solid: "--mark-solid",
};

/**
 * A token's colour. Three digits as well as six: the CSS build minifies
 * #ffffff to #fff on its way to the page, so the stylesheet's spelling is
 * not what getComputedStyle hands back.
 */
export function parseHex(value: string): Rgb | null {
  let hex = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.replace(/./g, digit => digit + digit);
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
}

/** The colours from the film's token block, so Cosmic redefines them in CSS. Null if one is not a hex colour. */
export function readMarkColours(element: Element): MarkColours | null {
  const style = getComputedStyle(element);
  const colours = {} as MarkColours;
  for (const [key, token] of Object.entries(TOKENS) as [keyof MarkColours, string][]) {
    const rgb = parseHex(style.getPropertyValue(token));
    if (!rgb) return null;
    colours[key] = rgb;
  }
  return colours;
}

/** How many samples of motion blur a step from `prev` to `now` deserves. */
export function blurSamples(prev: MarkState, now: MarkState, radiusPx: number, layerStepPx: number) {
  const travel = Math.abs(now.scale - prev.scale) * radiusPx
    + Math.abs(now.rotation - prev.rotation) * radiusPx
    + Math.abs(now.lift - prev.lift) * layerStepPx * 8;
  return Math.max(1, Math.min(6, Math.ceil(travel / 2)));
}

/*
 * Yumi's measurements, in the 3D scene's world units (lib/yumi3d/anatomy.ts
 * and actor.ts). Copied rather than imported: anatomy.ts brings three.js
 * with it, and the opening's first bundle must not. A test holds the two
 * copies together (tests/yumiMaterialLaunch.test.tsx).
 */
export const YUMI_FRONT = {
  shellRadius: 1.6,
  tubeRadius: 0.4,
  gapHalfDegrees: 37.5,
  armRadius: 0.145,
  armRootX: -1.6,
  eyeX: 0.1,
  eyeRadius: 0.6,
  pupilRadius: 0.3,
  bezelRadius: 0.4,
  bezelTube: 0.05,
  highlightX: -0.17,
  highlightY: 0.19,
  highlightRadius: 0.072,
} as const;

/* The shader works in hundredths of a world unit, so its distances are of
   a size with the pixels it draws. */
const UNIT = 100;
const units = (n: number) => (n * UNIT).toFixed(3);
const GAP = (YUMI_FRONT.gapHalfDegrees * Math.PI) / 180;

/** The outer radius of the C, in shader units: what the 3D shell's on-screen radius matches. */
export const SHELL_RADIUS_UNITS = (YUMI_FRONT.shellRadius + YUMI_FRONT.tubeRadius) * UNIT;

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const HEAD = `
precision highp float;
uniform vec2 uCentre;
uniform float uUnit;
uniform vec4 uNow;
uniform vec4 uPrev;
uniform float uBeat;
uniform int uSamples;
uniform float uWobble;
uniform float uSweep;
uniform float uTime;
uniform float uSeed;
uniform float uDot;
uniform float uStep;
uniform float uWobbleAmp;
uniform vec3 uDotA, uDotB, uDotC;
uniform vec3 uFace, uLayerHi, uLayerLo, uLine;
uniform vec3 uGlassA, uGlassB, uGlassC, uGlassD, uRim;
uniform vec3 uSolid;
uniform float uPrint;
uniform float uHead;
uniform float uBand;
uniform float uViewH;

/* The material and its motion where this fragment is: the frame's beat,
   or under the print, the band the fragment's row is in. */
float gBeat;
float gSweep;
float gWobble;
float gGrow;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

`;

const YUMI_SHAPE = `
/* Yumi from the front, in shader units, y up, the C's centre at the origin. */
float sdShell(vec2 p) {
  float R = ${units(YUMI_FRONT.shellRadius)};
  float T = ${units(YUMI_FRONT.tubeRadius)};
  if (abs(atan(p.y, p.x)) > ${GAP.toFixed(5)}) return abs(length(p) - R) - T;
  vec2 tip = R * vec2(${Math.cos(GAP).toFixed(5)}, ${Math.sin(GAP).toFixed(5)});
  return min(length(p - tip), length(p - vec2(tip.x, -tip.y))) - T;
}

float sdArm(vec2 p) {
  vec2 a = vec2(${units(YUMI_FRONT.armRootX)}, 0.0);
  vec2 ba = vec2(${units(YUMI_FRONT.eyeX - YUMI_FRONT.armRootX)}, 0.0);
  vec2 pa = p - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - ${units(YUMI_FRONT.armRadius)};
}

float sdEye(vec2 p) {
  return length(p - vec2(${units(YUMI_FRONT.eyeX)}, 0.0)) - ${units(YUMI_FRONT.eyeRadius)};
}

float sdMark(vec2 p) {
  return min(min(sdShell(p), sdArm(p)), sdEye(p));
}

/* The eye's dark parts: the pupil and its bezel, the catchlight cut out. */
float sdInk(vec2 p) {
  vec2 e = p - vec2(${units(YUMI_FRONT.eyeX)}, 0.0);
  float pupil = length(e) - ${units(YUMI_FRONT.pupilRadius)};
  float bezel = abs(length(e) - ${units(YUMI_FRONT.bezelRadius)}) - ${units(YUMI_FRONT.bezelTube)};
  float catchlight = length(e - vec2(${units(YUMI_FRONT.highlightX)}, ${units(YUMI_FRONT.highlightY)})) - ${units(YUMI_FRONT.highlightRadius)};
  return max(min(pupil, bezel), -catchlight);
}

/* The radius of the round part nearest p: how tall its surface stands. */
float partRadius(vec2 p) {
  float shell = sdShell(p);
  float arm = sdArm(p);
  float eye = sdEye(p);
  if (eye <= shell && eye <= arm) return ${units(YUMI_FRONT.eyeRadius)};
  if (arm < shell) return ${units(YUMI_FRONT.armRadius)};
  return ${units(YUMI_FRONT.tubeRadius)};
}

/* What the stand-in is made of where: lacquer, the silver arm, the white eye. */
vec3 solidBase(vec2 pu, float px) {
  if (sdEye(pu) < 0.0) return mix(vec3(0.94, 0.94, 0.91), vec3(0.01), clamp(0.5 - sdInk(pu) * px, 0.0, 1.0));
  if (sdArm(pu) < sdShell(pu)) return vec3(0.55, 0.57, 0.6);
  return uSolid;
}

`;

/*
 * The flat logo, in its construction units (the 1024 master's pixels), y
 * up, its bounding box's centre at the origin: the SVG centres that box on
 * its canvas, so the canvas over it centres the same point. One colour,
 * so no eye of its own to print lighter and no ink in it.
 */
const B = CONSTRUCTION;
const BRAND_HALF = (B.openingHalfAngle * Math.PI) / 180;
const BRAND_W = B.mainStroke / 2;
const BRAND_RING = B.eyeRadius - B.eyeStroke / 2;
const BRAND_LEFT = -(B.arcRadius + BRAND_W);
const BRAND_RIGHT = Math.max(B.eyeCentreOffset + B.eyeRadius, B.arcRadius * Math.cos(BRAND_HALF) + BRAND_W);
/** Where the box's centre sits from the arc's centre, in construction units. */
const BRAND_BOX_CENTRE = (BRAND_LEFT + BRAND_RIGHT) / 2;
const f = (n: number) => n.toFixed(4);

const BRAND_SHAPE = `
float sdArc(vec2 p) {
  if (abs(atan(p.y, p.x)) > ${f(BRAND_HALF)}) return abs(length(p) - ${f(B.arcRadius)}) - ${f(BRAND_W)};
  vec2 tip = vec2(${f(B.arcRadius * Math.cos(BRAND_HALF))}, ${f(B.arcRadius * Math.sin(BRAND_HALF))});
  return min(length(p - tip), length(p - vec2(tip.x, -tip.y))) - ${f(BRAND_W)};
}

float sdBridge(vec2 p) {
  float x1 = ${f(-B.arcRadius)};
  float x2 = ${f(B.eyeCentreOffset - BRAND_RING)};
  vec2 q = abs(p - vec2((x1 + x2) * 0.5, 0.0)) - vec2((x2 - x1) * 0.5, ${f(BRAND_W)});
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

float sdRing(vec2 p) {
  return abs(length(p - vec2(${f(B.eyeCentreOffset)}, 0.0)) - ${f(BRAND_RING)}) - ${f(B.eyeStroke / 2)};
}

/* The pupil with its catchlight cut out (the SVG's even-odd hole; y up here). */
float sdPupil(vec2 p) {
  vec2 e = p - vec2(${f(B.eyeCentreOffset)}, 0.0);
  float catchlight = length(e - vec2(${f(B.highlightOffsetX)}, ${f(-B.highlightOffsetY)})) - ${f(B.pupilRadius * B.highlightRatio)};
  return max(length(e) - ${f(B.pupilRadius)}, -catchlight);
}

float sdMark(vec2 p) {
  p.x += ${f(BRAND_BOX_CENTRE)};
  return min(min(sdArc(p), sdBridge(p)), min(sdRing(p), sdPupil(p)));
}

float sdInk(vec2 p) { return 1e5; }
float sdEye(vec2 p) { return 1e5; }

float partRadius(vec2 p) {
  p.x += ${f(BRAND_BOX_CENTRE)};
  float pupil = sdPupil(p);
  float ring = sdRing(p);
  if (pupil <= ring && pupil <= min(sdArc(p), sdBridge(p))) return ${f(B.pupilRadius)};
  if (ring < min(sdArc(p), sdBridge(p))) return ${f(B.eyeStroke / 2)};
  return ${f(BRAND_W)};
}

vec3 solidBase(vec2 pu, float px) { return uSolid; }
`;

/*
 * A field: signed distances in a texture, in texels, 0.5 on the edge and
 * larger outside (markField.ts encodes them). Shape units are mapped onto
 * texels by uFieldScale, the shape's origin at uFieldCentre, y down in the
 * texture as it was drawn. Past the texture's edge the distance keeps
 * growing, so nothing repeats there.
 */
const FIELD_SHAPE = `
uniform sampler2D uField;
uniform vec2 uFieldSize;
uniform vec2 uFieldCentre;
uniform float uFieldScale;
uniform float uFieldSpread;
uniform float uFieldStroke;
uniform float uFieldStrokes;

vec2 fieldTexel(vec2 p) {
  return uFieldCentre + vec2(p.x, -p.y) * uFieldScale;
}

float sdMark(vec2 p) {
  vec2 t = fieldTexel(p);
  float far = length(max(max(-t, t - uFieldSize), 0.0));
  float v = texture2D(uField, clamp(t, vec2(0.5), uFieldSize - 0.5) / uFieldSize).r;
  return ((v - 0.5) * 2.0 * uFieldSpread + far) / uFieldScale;
}

float sdInk(vec2 p) { return 1e5; }
float sdEye(vec2 p) { return 1e5; }
/* One stroke for the whole field, or each part's own, in texels, in the
   texture's second channel: the printed card's title, Yumi and key. */
float partRadius(vec2 p) {
  if (uFieldStrokes < 0.5) return uFieldStroke;
  vec2 t = fieldTexel(p);
  float s = texture2D(uField, clamp(t, vec2(0.5), uFieldSize - 0.5) / uFieldSize).a * 255.0;
  return max(0.5, s) / uFieldScale;
}
vec3 solidBase(vec2 pu, float px) { return uSolid; }
`;

const BODY = `
vec2 toUnits(vec2 fc, vec4 x) {
  vec2 p = fc - uCentre;
  float c = cos(-x.y);
  float s = sin(-x.y);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  return p / (uUnit * x.x);
}

/* A rounded surface from the field: its outward slope and how far up it. */
vec3 tubeNormal(vec2 pu, float d) {
  float e = 1.5;
  vec2 g = vec2(sdMark(pu + vec2(e, 0.0)) - sdMark(pu - vec2(e, 0.0)),
                sdMark(pu + vec2(0.0, e)) - sdMark(pu - vec2(0.0, e)));
  g = g / max(length(g), 1e-4);
  float s = clamp(-d / partRadius(pu), 0.0, 1.0);
  float side = 1.0 - s;
  return normalize(vec3(g * side, sqrt(max(1.0 - side * side, 0.0)) + 0.06));
}

/* How much of a pixel at pu, px pixels to the unit, the eye's ink covers. */
float inkCover(vec2 pu, float px) {
  return clamp(0.5 - sdInk(pu) * px, 0.0, 1.0);
}

vec4 halftone(vec2 fc, vec4 x) {
  vec2 cell = floor(fc / uDot);
  vec2 centre = (cell + 0.5) * uDot;
  vec2 pu = toUnits(centre, x);
  float dpx = sdMark(pu) * uUnit * x.x;
  float cover = clamp(0.5 - dpx / (uDot * 0.9), 0.0, 1.0);
  /* The eye is printed lighter, and its pupil and bezel in the dark ink,
     so she still looks out of a page of dots. */
  bool inEye = sdEye(pu) < 0.0;
  bool ink = sdInk(pu) < 0.0;
  if (inEye && !ink) cover *= 0.42;
  float r = uDot * 0.5 * sqrt(cover) * 0.94 * gGrow;
  float a = clamp(r - length(fc - centre) + 0.5, 0.0, 1.0) * step(0.03, cover);
  float across = clamp(dot(pu, vec2(0.62, -0.78)) / 420.0 + 0.5, 0.0, 1.0);
  vec3 col = hash(cell) < across ? uDotB : uDotA;
  if (hash(cell + 17.31) > 0.93) col = uDotC;
  if (inEye) col = ink ? uDotA : uDotC;
  return vec4(col * a, a);
}

vec4 layers(vec2 fc, vec4 x) {
  vec2 dir = vec2(cos(x.w), sin(x.w));
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    vec2 off = dir * uStep * fi * x.z;
    off += vec2(sin(fi * 1.7 + uTime * 2.6), cos(fi * 1.3 + uTime * 2.1)) * uStep * 0.16 * fi / 8.0 * x.z;
    vec2 pu = toUnits(fc - off, x);
    float px = uUnit * x.x;
    float dpx = sdMark(pu) * px;
    float a = clamp(0.5 - dpx, 0.0, 1.0);
    if (a > 0.0) {
      vec3 col;
      if (i == 0) {
        float lightBand = exp(-pow((dot(pu, vec2(0.7, 0.7)) / 245.0) - mix(-1.6, 1.6, gSweep), 2.0) * 6.0);
        col = mix(uFace, uLayerHi, clamp(-pu.y / 570.0 + 0.25, 0.0, 1.0)) + vec3(0.22) * lightBand;
        col = mix(col, uLine, inkCover(pu, px));
      } else {
        col = mix(uLayerHi, uLayerLo, (fi - 1.0) / 7.0);
      }
      float edge = 1.0 - smoothstep(0.4, 1.6, -dpx);
      col = mix(col, uLine, edge * (i == 0 ? 0.5 : 0.75));
      acc += (1.0 - acc.a) * vec4(col * a, a);
      if (acc.a > 0.995) break;
    }
  }
  return acc;
}

vec4 glass(vec2 fc, vec4 x) {
  vec2 pu = toUnits(fc, x);
  pu += gWobble * vec2(sin(pu.y * 0.026 + uTime * 11.0), cos(pu.x * 0.023 + uTime * 9.0)) * uWobbleAmp;
  float px = uUnit * x.x;
  float d = sdMark(pu);
  float a = clamp(0.5 - d * px, 0.0, 1.0);
  if (a <= 0.0) return vec4(0.0);
  vec3 n = tubeNormal(pu, d);
  vec2 q = pu + n.xy * 57.0;
  float band = q.x * 0.005 - q.y * 0.0073 + uTime * 0.6;
  vec3 back = mix(uGlassA, uGlassB, 0.5 + 0.5 * sin(band * 6.2832));
  back = mix(back, uGlassC, 0.35 * (0.5 + 0.5 * sin(band * 3.1 + 1.7)));
  back = mix(back, uGlassD, smoothstep(0.2, -0.7, n.y) * 0.55);
  /* The pupil and bezel as dark glass, under the same light. */
  back = mix(back, uGlassD, inkCover(pu, px) * 0.86);
  float fres = pow(1.0 - n.z, 2.2);
  vec3 light = normalize(vec3(mix(-1.3, 1.3, gSweep), 0.8, 0.9));
  float spec = pow(max(dot(n, normalize(light + vec3(0.0, 0.0, 1.0))), 0.0), 70.0);
  vec3 col = back * (0.78 + 0.22 * n.z) + uRim * fres * 0.9 + vec3(spec * 1.1);
  return vec4(col * a, a);
}

/* The stand-in: her lacquer, her silver arm and her white eye, lit simply. */
vec4 solid(vec2 fc, vec4 x) {
  vec2 pu = toUnits(fc, x);
  float px = uUnit * x.x;
  float d = sdMark(pu);
  float a = clamp(0.5 - d * px, 0.0, 1.0);
  if (a <= 0.0) return vec4(0.0);
  vec3 n = tubeNormal(pu, d);
  vec3 base = solidBase(pu, px);
  float fres = pow(1.0 - n.z, 2.4);
  float spec = pow(max(dot(n, normalize(vec3(-0.5, 0.8, 1.6))), 0.0), 60.0);
  vec3 col = base * (0.6 + 0.4 * n.z) + uRim * fres * 0.45 + vec3(spec * 0.9);
  return vec4(col * a, a);
}

vec4 material(vec2 fc, vec4 x) {
  if (gBeat < 0.5) return halftone(fc, x);
  if (gBeat < 1.5) return layers(fc, x);
  if (gBeat < 2.5) return glass(fc, x);
  return solid(fc, x);
}

/* The print: rows uHead pixels down the canvas have just been reached by
   the head; each material is uBand deep behind it, then the ink's turn,
   which is the page's own drawing, so nothing here. k runs 0 to 1 through
   a band, from where the material begins to where it hands on. */
vec4 printed(vec2 fc) {
  float depth = uHead - (uViewH - fc.y);
  float m = floor(depth / uBand);
  if (m < 0.0 || m > 2.0) return vec4(0.0);
  float k = depth / uBand - m;
  gBeat = m;
  gSweep = k;
  gWobble = (1.0 - k) * (1.0 - k);
  gGrow = 0.3 + 0.7 * smoothstep(0.0, 0.55, k);
  float lift = m > 0.5 && m < 1.5 ? smoothstep(0.0, 0.7, k) : 0.0;
  return material(fc, vec4(1.0, 0.0, lift, uNow.w));
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  if (uPrint > 0.5) {
    vec4 ink = printed(fc);
    ink.rgb += (hash(fc + uSeed) - 0.5) * 0.07 * ink.a;
    gl_FragColor = vec4(clamp(ink.rgb, 0.0, 1.0), ink.a);
    return;
  }
  gBeat = uBeat;
  gSweep = uSweep;
  gWobble = uWobble;
  gGrow = 1.0;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 6; i++) {
    if (i >= uSamples) break;
    float k = uSamples > 1 ? float(i) / float(uSamples - 1) : 1.0;
    acc += material(fc, mix(uPrev, uNow, k));
  }
  acc /= float(uSamples);
  acc.rgb += (hash(fc + uSeed) - 0.5) * 0.07 * acc.a;
  gl_FragColor = vec4(clamp(acc.rgb, 0.0, 1.0), acc.a);
}
`;

/** The outer radius of the logo's C, in its construction units: what `radiusCss` stands for with "brand". */
export const BRAND_RADIUS_UNITS = B.arcRadius + BRAND_W;
/** What `radiusCss` stands for with a field: its `radiusCss`, in shader units. */
export const FIELD_RADIUS_UNITS = 200;

/**
 * Signed distances to a shape, in a texture (markField.ts). One byte a
 * texel, rows top to bottom: 128 on the edge, 0 deep inside and 255 far
 * outside, `spread` texels from the edge either way.
 */
export type MarkField = {
  data: Uint8Array;
  width: number;
  height: number;
  /** Texels from the edge to 0 or 255. */
  spread: number;
  /** Texels per CSS pixel. */
  density: number;
  /** The shape's origin in the texture, in texels: the canvas's centre is put on it. */
  centreX: number;
  centreY: number;
  /** Half the width of the shape's strokes, in texels: how tall the glass stands. */
  stroke: number;
  /** The size the materials are scaled to, in CSS pixels: half the shape's width. */
  radiusCss: number;
  /**
   * Each texel's own stroke half-width, in texels (to 255), for a field of
   * parts of different weights; without it every part has `stroke`.
   */
  strokes?: Uint8Array;
};

export type MarkShape = "yumi" | "brand" | "field";

export type MarkOptions = {
  /** The halftone's dot pitch, in CSS pixels. By default a fifteenth of the radius. */
  dotCss?: number;
  /** How far apart the contour layers fall, in CSS pixels. By default 4.2% of the radius. */
  layerCss?: number;
  /** How far the glass's liquid moves, in shape units (9 by default, Yumi's). */
  wobbleUnits?: number;
};

const RADIUS_UNITS: Record<MarkShape, number> = {
  yumi: SHELL_RADIUS_UNITS,
  brand: BRAND_RADIUS_UNITS,
  field: FIELD_RADIUS_UNITS,
};
const SHAPES: Record<MarkShape, string> = { yumi: YUMI_SHAPE, brand: BRAND_SHAPE, field: FIELD_SHAPE };

export type MaterialMark = {
  /**
   * Draws one frame. `radiusCss` is the shape's outer radius on screen, in
   * CSS pixels: for Yumi the radius the 3D Yumi is given, so the cut lands
   * on her size; for the logo its C's; for a field its own `radiusCss`.
   */
  draw(now: MarkState, prev: MarkState, timeMs: number, radiusCss: number): void;
  /**
   * Draws one frame of the print: the head `headCss` CSS pixels down from
   * the canvas's top, each material `bandCss` deep behind it, the layers
   * falling along `swing` (radians).
   */
  print(headCss: number, bandCss: number, timeMs: number, radiusCss: number, swing?: number): void;
  /** The shape a field draws. Ignored by the other shapes. */
  setField(field: MarkField): void;
  /**
   * Replaces `rows` rows of the field from row `y`, distances and (for a
   * field set with strokes) strokes, without sending the rest again: a
   * field worked out a strip at a time (the landing's print).
   */
  setFieldRows(y: number, rows: number, data: Uint8Array, strokes?: Uint8Array): void;
  /** New sizes for the dots, the layers and the glass's liquid, for the next frames. */
  setScale(options: MarkOptions): void;
  /** Clears the canvas. */
  clear(): void;
  resize(): void;
  dispose(): void;
};

/** Null where WebGL or the shader is unavailable: the film runs without the beats. */
export function createMaterialMark(
  canvas: HTMLCanvasElement,
  colours: MarkColours,
  shape: MarkShape = "yumi",
  initial: MarkOptions = {},
): MaterialMark | null {
  let options: MarkOptions = { ...initial };
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
  } catch {
    gl = null;
  }
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl!.createShader(type);
    if (!shader) return null;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
      if (process.env.NODE_ENV !== "production") console.warn(gl!.getShaderInfoLog(shader));
      gl!.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl.FRAGMENT_SHADER, HEAD + SHAPES[shape] + BODY);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const at = (name: string) => gl!.getUniformLocation(program, name);
  const u = {
    centre: at("uCentre"), unit: at("uUnit"), now: at("uNow"), prev: at("uPrev"), beat: at("uBeat"),
    samples: at("uSamples"), wobble: at("uWobble"), sweep: at("uSweep"), time: at("uTime"), seed: at("uSeed"),
    dot: at("uDot"), step: at("uStep"), wobbleAmp: at("uWobbleAmp"),
    field: at("uField"), fieldSize: at("uFieldSize"), fieldCentre: at("uFieldCentre"),
    fieldScale: at("uFieldScale"), fieldSpread: at("uFieldSpread"), fieldStroke: at("uFieldStroke"),
    fieldStrokes: at("uFieldStrokes"),
    print: at("uPrint"), head: at("uHead"), band: at("uBand"), viewH: at("uViewH"),
  };
  const colourUniforms: [WebGLUniformLocation | null, Rgb][] = [
    [at("uDotA"), colours.dotA], [at("uDotB"), colours.dotB], [at("uDotC"), colours.dotC],
    [at("uFace"), colours.face], [at("uLayerHi"), colours.layerHi], [at("uLayerLo"), colours.layerLo], [at("uLine"), colours.line],
    [at("uGlassA"), colours.glassA], [at("uGlassB"), colours.glassB], [at("uGlassC"), colours.glassC], [at("uGlassD"), colours.glassD],
    [at("uRim"), colours.rim], [at("uSolid"), colours.solid],
  ];
  for (const [location, rgb] of colourUniforms) gl.uniform3f(location, rgb[0], rgb[1], rgb[2]);
  gl.uniform1f(u.wobbleAmp, options.wobbleUnits ?? 9);

  let texture: WebGLTexture | null = null;
  let field: MarkField | null = null;

  /* Two device pixels per CSS pixel at most: a third buys nothing a
     phone's eye can see at this speed and costs half again in fill. */
  let ratio = 1;
  const resize = () => {
    ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl!.viewport(0, 0, width, height);
  };
  resize();

  let blank = false;
  const clear = () => {
    if (!gl || blank) return;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    blank = true;
  };
  /** What every frame sets, whichever way it is drawn. False: nothing to draw. */
  const frame = (radiusCss: number, timeMs: number) => {
    if (!gl || (shape === "field" && !field)) return null;
    blank = false;
    const radius = radiusCss * ratio;
    const unit = radius / RADIUS_UNITS[shape];
    const step = options.layerCss !== undefined ? options.layerCss * ratio : radius * 0.042;
    gl.uniform2f(u.centre, canvas.width / 2, canvas.height / 2);
    gl.uniform1f(u.unit, unit);
    gl.uniform1f(u.time, timeMs / 1000);
    gl.uniform1f(u.seed, (Math.floor(timeMs / 41) % 97) * 1.37);
    gl.uniform1f(u.dot, options.dotCss !== undefined ? options.dotCss * ratio : (radius * 2) / 30);
    gl.uniform1f(u.step, step);
    if (field) {
      /* Shape units to texels: the field's texels per CSS pixel, over
         the CSS pixels a unit is at this radius. */
      const scale = field.density * (radiusCss / FIELD_RADIUS_UNITS);
      gl.uniform1f(u.fieldScale, scale);
      gl.uniform1f(u.fieldStroke, field.stroke / scale);
    }
    return { gl, radius, step };
  };
  const paint = (context: WebGLRenderingContext) => {
    context.clearColor(0, 0, 0, 0);
    context.clear(context.COLOR_BUFFER_BIT);
    context.drawArrays(context.TRIANGLES, 0, 3);
  };

  return {
    draw(now, prev, timeMs, radiusCss) {
      if (!gl) return;
      if (now.beat < 0) {
        clear();
        return;
      }
      const set = frame(radiusCss, timeMs);
      if (!set) {
        clear();
        return;
      }
      const sample = prev.beat === now.beat ? prev : now;
      gl.uniform1f(u.print, 0);
      gl.uniform4f(u.now, now.scale, now.rotation, now.lift, now.swing);
      gl.uniform4f(u.prev, sample.scale, sample.rotation, sample.lift, sample.swing);
      gl.uniform1f(u.beat, now.beat);
      gl.uniform1i(u.samples, blurSamples(sample, now, set.radius, set.step));
      gl.uniform1f(u.wobble, now.wobble);
      gl.uniform1f(u.sweep, now.sweep);
      paint(gl);
    },
    print(headCss, bandCss, timeMs, radiusCss, swing = -0.8) {
      if (!gl) return;
      const set = frame(radiusCss, timeMs);
      if (!set) {
        clear();
        return;
      }
      gl.uniform1f(u.print, 1);
      gl.uniform1f(u.head, headCss * ratio);
      gl.uniform1f(u.band, Math.max(1, bandCss * ratio));
      gl.uniform1f(u.viewH, canvas.height);
      gl.uniform4f(u.now, 1, 0, 1, swing);
      gl.uniform4f(u.prev, 1, 0, 1, swing);
      gl.uniform1i(u.samples, 1);
      paint(gl);
    },
    setField(next) {
      if (!gl || shape !== "field") return;
      field = next;
      if (!texture) texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (next.strokes && next.strokes.length === next.data.length) {
        /* Distance and stroke side by side, one texel's two bytes. */
        const pairs = new Uint8Array(next.data.length * 2);
        for (let i = 0; i < next.data.length; i += 1) {
          pairs[i * 2] = next.data[i];
          pairs[i * 2 + 1] = next.strokes[i];
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, next.width, next.height, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, pairs);
        gl.uniform1f(u.fieldStrokes, 1);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, next.width, next.height, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, next.data);
        gl.uniform1f(u.fieldStrokes, 0);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(u.field, 0);
      gl.uniform2f(u.fieldSize, next.width, next.height);
      gl.uniform2f(u.fieldCentre, next.centreX, next.centreY);
      gl.uniform1f(u.fieldSpread, next.spread);
    },
    setFieldRows(y, rows, data, strokes) {
      if (!gl || !field || !texture || rows <= 0) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (field.strokes && strokes) {
        const pairs = new Uint8Array(data.length * 2);
        for (let i = 0; i < data.length; i += 1) {
          pairs[i * 2] = data[i];
          pairs[i * 2 + 1] = strokes[i];
        }
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, field.width, rows, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, pairs);
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, field.width, rows, gl.LUMINANCE, gl.UNSIGNED_BYTE, data);
      }
    },
    setScale(next) {
      options = { ...next };
      if (gl) gl.uniform1f(u.wobbleAmp, options.wobbleUnits ?? 9);
    },
    clear,
    resize,
    dispose() {
      if (!gl) return;
      if (texture) gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      /* Not loseContext(): a canvas keeps the one context it was given, and
         a remount (React's development double mount among them) asks the
         same canvas again. The canvas leaving the page frees it. */
      gl = null;
    },
  };
}
