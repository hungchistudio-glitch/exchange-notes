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

const FRAGMENT = `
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
uniform vec3 uDotA, uDotB, uDotC;
uniform vec3 uFace, uLayerHi, uLayerLo, uLine;
uniform vec3 uGlassA, uGlassB, uGlassC, uGlassD, uRim;
uniform vec3 uSolid;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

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
  float r = uDot * 0.5 * sqrt(cover) * 0.94;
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
        float lightBand = exp(-pow((dot(pu, vec2(0.7, 0.7)) / 245.0) - mix(-1.6, 1.6, uSweep), 2.0) * 6.0);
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
  pu += uWobble * vec2(sin(pu.y * 0.026 + uTime * 11.0), cos(pu.x * 0.023 + uTime * 9.0)) * 9.0;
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
  vec3 light = normalize(vec3(mix(-1.3, 1.3, uSweep), 0.8, 0.9));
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
  vec3 base = uSolid;
  float shell = sdShell(pu);
  float arm = sdArm(pu);
  float eye = sdEye(pu);
  if (eye < 0.0) base = mix(vec3(0.94, 0.94, 0.91), vec3(0.01), inkCover(pu, px));
  else if (arm < shell) base = vec3(0.55, 0.57, 0.6);
  float fres = pow(1.0 - n.z, 2.4);
  float spec = pow(max(dot(n, normalize(vec3(-0.5, 0.8, 1.6))), 0.0), 60.0);
  vec3 col = base * (0.6 + 0.4 * n.z) + uRim * fres * 0.45 + vec3(spec * 0.9);
  return vec4(col * a, a);
}

vec4 material(vec2 fc, vec4 x) {
  if (uBeat < 0.5) return halftone(fc, x);
  if (uBeat < 1.5) return layers(fc, x);
  if (uBeat < 2.5) return glass(fc, x);
  return solid(fc, x);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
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

export type MaterialMark = {
  /**
   * Draws one frame. `radiusCss` is the C's outer radius on screen, in CSS
   * pixels: the radius the 3D Yumi is given, so the cut lands on her size.
   */
  draw(now: MarkState, prev: MarkState, timeMs: number, radiusCss: number): void;
  resize(): void;
  dispose(): void;
};

/** Null where WebGL or the shader is unavailable: the film runs without the beats. */
export function createMaterialMark(canvas: HTMLCanvasElement, colours: MarkColours): MaterialMark | null {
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
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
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
    dot: at("uDot"), step: at("uStep"),
  };
  const colourUniforms: [WebGLUniformLocation | null, Rgb][] = [
    [at("uDotA"), colours.dotA], [at("uDotB"), colours.dotB], [at("uDotC"), colours.dotC],
    [at("uFace"), colours.face], [at("uLayerHi"), colours.layerHi], [at("uLayerLo"), colours.layerLo], [at("uLine"), colours.line],
    [at("uGlassA"), colours.glassA], [at("uGlassB"), colours.glassB], [at("uGlassC"), colours.glassC], [at("uGlassD"), colours.glassD],
    [at("uRim"), colours.rim], [at("uSolid"), colours.solid],
  ];
  for (const [location, rgb] of colourUniforms) gl.uniform3f(location, rgb[0], rgb[1], rgb[2]);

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
  return {
    draw(now, prev, timeMs, radiusCss) {
      if (!gl) return;
      if (now.beat < 0) {
        if (!blank) {
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          blank = true;
        }
        return;
      }
      blank = false;
      const radius = radiusCss * ratio;
      const unit = radius / SHELL_RADIUS_UNITS;
      const step = radius * 0.042;
      const sample = prev.beat === now.beat ? prev : now;
      gl.uniform2f(u.centre, canvas.width / 2, canvas.height / 2);
      gl.uniform1f(u.unit, unit);
      gl.uniform4f(u.now, now.scale, now.rotation, now.lift, now.swing);
      gl.uniform4f(u.prev, sample.scale, sample.rotation, sample.lift, sample.swing);
      gl.uniform1f(u.beat, now.beat);
      gl.uniform1i(u.samples, blurSamples(sample, now, radius, step));
      gl.uniform1f(u.wobble, now.wobble);
      gl.uniform1f(u.sweep, now.sweep);
      gl.uniform1f(u.time, timeMs / 1000);
      gl.uniform1f(u.seed, (Math.floor(timeMs / 41) % 97) * 1.37);
      gl.uniform1f(u.dot, (radius * 2) / 30);
      gl.uniform1f(u.step, step);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    resize,
    dispose() {
      if (!gl) return;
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
