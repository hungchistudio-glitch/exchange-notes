/* =========================================================
   The light from above (Chi, 2026-12-05: 深海焦散光; 2026-12-06: 真正的水光)

   The net of bright lines a sea's surface throws on what lies under it,
   drifting, under the landing's school of fish. Its own canvas, under the
   fish's (FishSchool.tsx puts it there), for two reasons:
   - the fish's canvas is drawn without premultiplied alpha, and the
     fish's look depends on it; white light blended into it is stored as
     white times its alpha and shown grey. This canvas is premultiplied,
     so its light is light;
   - the light is soft and slow: drawn at a fraction of the screen's
     pixels, every other frame, and stretched by CSS.

   Until 2026-12-06 the pattern was the edges of a field of drifting cells,
   which read as cracked glass (Chi's recording: 像碎玻璃的網格). It is now
   worked out the way the light is made: the sea's surface is a sum of
   travelling waves, each going its own way at the speed deep water gives
   its length; a ray of light through the surface is bent by its slope,
   and where neighbouring rays cross, the floor is lit brightest. How much
   the rays crowd is 1 / |det J|, J the map from the surface to the floor
   (the identity plus the surface's curvature times how far the light
   falls). So the lines are the folds of that map: thin bright curves
   meeting in knots, closing into rounded cells, shimmering as the waves
   pass, and each colour bent a little differently, so their edges are
   faintly split. The fish swimming through it are lit by the same light
   (CAUSTIC_GLSL, in schoolSim.ts).

   Brightest at the surface, the top of the screen; dimmer the further
   down the page the reader has gone, and faint round the first screen's
   words (the text mask, textMask.ts), so the light never runs through a
   letter. On the landing's pale ground the lines are white with an ice
   halo, and the water between them the faintest cobalt.

   Since 2026-12-06 (Chi: 字是島，潮水是真的, 此刻的太陽), on the floor
   under the first screen's words:
   - each word is an island, and the floor round it is drawn as a chart
     draws the sea: contour lines (`earth`'s contour), one every 7 px out
     to about 46 px, every fourth a little stronger, drifting slowly out
     from the coast. They are worked out from the words' picture, as the
     distance from it (`distanceField`), again only when it changes;
   - the letters throw their shadow on the floor, away from the sun (or a
     moon that is up at night), long when it is low, and the light under
     the shadow is less;
   - the screen is the strip of the Earth through the reader's place
     (heroEarth.ts): where the sun is down the light is dimmer and the
     water indigo, and where the dawn or the dusk is, faintly rose.
   ========================================================= */

import { MASK_SCALE } from "./textMask";

/** Screen px a unit of the surface's waves is. */
export const CAUSTIC_SCALE = 72;

/**
 * `causticLight(p, t, bend)`: how crowded the light is at p (screen px,
 * y down) at t (s), 1 where the rays are even; `bend` scales how far they
 * are bent (the colours are bent a little differently).
 * `causticWeb(p, t)`: 0..1, how bright a line of light is there.
 */
export const CAUSTIC_GLSL = /* glsl */ `
  float causticLight(vec2 p, float t, float bend) {
    vec2 q = p / ${CAUSTIC_SCALE.toFixed(1)};
    float hxx = 0.0;
    float hyy = 0.0;
    float hxy = 0.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      // Directions spread by the golden angle, lengths short to long.
      float turn = fi * 2.39996 + 0.4;
      float k = 2.2 + fi * 0.62;
      vec2 kv = vec2(cos(turn), sin(turn)) * k;
      // Deep water: a wave of number k runs at sqrt(g k), slowed to the page.
      float w = sqrt(9.8 * k) * 0.2;
      float a = 0.55 / (k * k);
      float s = sin(dot(kv, q) - w * t + fi * 1.7);
      hxx -= a * s * kv.x * kv.x;
      hyy -= a * s * kv.y * kv.y;
      hxy -= a * s * kv.x * kv.y;
    }
    float b = 1.2 * bend;
    float det = (1.0 + b * hxx) * (1.0 + b * hyy) - b * b * hxy * hxy;
    return 1.0 / (abs(det) + 0.04);
  }
  float causticWeb(vec2 p, float t) {
    return pow(clamp((causticLight(p, t, 1.0) - 1.4) / 9.0, 0.0, 1.0), 0.8);
  }
`;

const VERTEX = /* glsl */ `
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  ${CAUSTIC_GLSL}
  uniform vec2 uView;
  uniform float uTime;
  uniform float uDepth;
  uniform float uAlpha;
  uniform sampler2D tMask;
  uniform sampler2D tDist;
  uniform vec4 uMaskRect;
  uniform float uMaskOn;
  uniform vec4 uSun;
  uniform vec2 uStrip;
  uniform float uSunOn;
  uniform vec3 uShadow;
  uniform float uContour;
  varying vec2 vUv;
  bool inside(vec2 m) {
    return m.x > 0.0 && m.y > 0.0 && m.x < 1.0 && m.y < 1.0;
  }
  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uView;
    float down = clamp(p.y / uView.y, 0.0, 1.0);
    float near = mix(1.0, 0.3, smoothstep(0.0, 1.0, down)) * (1.0 - 0.55 * uDepth);
    // Round the first screen's words, the light all but goes.
    vec2 m = (p - uMaskRect.xy) / uMaskRect.zw;
    bool onMask = uMaskOn > 0.5 && inside(m);
    float words = onMask ? texture2D(tMask, m).r : 0.0;
    near *= 1.0 - 0.85 * words;
    // The letters' shadow on the floor, away from the sun.
    vec2 ms = (p - uShadow.xy - uMaskRect.xy) / uMaskRect.zw;
    float shade = uShadow.z > 0.0 && uMaskOn > 0.5 && inside(ms) ? texture2D(tMask, ms).a * uShadow.z : 0.0;
    near *= 1.0 - 0.55 * shade;
    // Day and night on the strip of the Earth the screen stands for.
    float day = 1.0;
    float dusk = 0.0;
    if (uSunOn > 0.5) {
      float x01 = (p.x - uStrip.x) / uStrip.y;
      float cz = uSun.x + uSun.y * cos(uSun.z + (x01 - 0.5) * uSun.w);
      day = smoothstep(-0.10, 0.06, cz);
      dusk = 1.0 - smoothstep(0.0, 0.16, abs(cz + 0.02));
    }
    near *= mix(0.5, 1.0, day);
    // Each colour bent a little differently: the lines' edges split faintly.
    vec3 crowd = vec3(causticLight(p, uTime, 0.96), causticLight(p, uTime, 1.0), causticLight(p, uTime, 1.05));
    vec3 line = pow(clamp((crowd - 1.4) / 9.0, 0.0, 1.0), vec3(0.8));
    // Shafts: soft bands slanting down from the surface, drifting.
    float shaft = 0.5 + 0.5 * sin((p.x + p.y * 0.38) * 0.011 + uTime * 0.16);
    shaft *= 0.5 + 0.5 * sin((p.x - p.y * 0.21) * 0.0063 - uTime * 0.11);
    shaft = shaft * shaft * (1.0 - down) * (1.0 - 0.6 * uDepth) * (1.0 - words);
    vec3 cobalt = mix(vec3(0.18, 0.2, 0.55), vec3(0.165, 0.357, 0.843), day);
    vec3 ice = vec3(0.659, 0.863, 0.961);
    float halo = clamp(line.g * 1.4 * near + shaft * 0.12, 0.0, 1.0) * 0.75;
    float core = smoothstep(0.35, 1.0, line.g) * near * 0.85;
    // The water between the lines, the faintest cobalt, deeper further down.
    float water = 0.05 * (0.6 + 0.4 * down) * (1.0 - halo);
    // The halo leans warm where red is bent most and cool where blue is.
    vec3 tint = ice * vec3(0.8 + 0.4 * line.r, 1.0, 0.9 + 0.2 * line.b);
    // Premultiplied: each layer over the one below.
    vec4 c = vec4(cobalt * water, water);
    c = vec4(tint * halo, halo) + c * (1.0 - halo);
    c = vec4(vec3(core), core) + c * (1.0 - core);
    // Rose where the dawn or the dusk is.
    float rose = 0.05 * dusk;
    c = vec4(vec3(1.0, 0.62, 0.5) * rose, rose) + c * (1.0 - rose);
    // The shadow, the floor's own colour darkened.
    float sa = 0.16 * shade * (1.0 - words);
    c = vec4(vec3(0.04, 0.09, 0.2) * sa, sa) + c * (1.0 - sa);
    // The islands' contour lines, drifting out from the coast.
    if (uContour > 0.0 && onMask) {
      float dist = texture2D(tDist, m).r * 63.75;
      float q = dist - uTime * 0.9;
      float k = mod(q, 7.0);
      float edge = min(k, 7.0 - k);
      float major = mod(floor(q / 7.0), 4.0) < 0.5 ? 1.6 : 1.0;
      float line = (1.0 - smoothstep(0.2, 1.25, edge)) * smoothstep(0.5, 2.5, dist) * (1.0 - smoothstep(20.0, 46.0, dist));
      float ca = line * 0.15 * major * uContour;
      c = vec4(vec3(0.09, 0.22, 0.45) * ca, ca) + c * (1.0 - ca);
    }
    gl_FragColor = c * uAlpha;
  }
`;

export type CausticLight = {
  resize(width: number, height: number): void;
  /**
   * The first screen's words, drawn soft (textMask.ts), and where they lie
   * on the screen (px of the view: x, y, width, height); null for none.
   * Uploaded again only when `version` changes.
   */
  mask(canvas: HTMLCanvasElement | null, rect: [number, number, number, number], version: number): void;
  /**
   * The real sky over the floor (heroEarth.ts): the sun on the strip the
   * screen stands for (x0, width: where the strip lies, px of the view),
   * the letters' shadow (px it is moved, and how dark, 0..1), and how much
   * of the islands' contour lines is drawn (0..1).
   */
  earth(state: EarthState): void;
  frame(time: number, depth: number, alpha: number): void;
  dispose(): void;
};

export type EarthState = {
  strip: { a: number; b: number; h0: number; span: number } | null;
  x0: number;
  width: number;
  shadow: { x: number; y: number; strength: number } | null;
  contour: number;
};

/** How far the contour lines reach, px: the field is stored to here, a quarter px a step. */
const FIELD_REACH = 63.75;
/** How many times the words' picture's size the field is worked out at. */
const FIELD_UP = 3;

/** The squared distance to the nearest zero along one row (Felzenszwalb and Huttenlocher's lower envelope of parabolas). */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q += 1) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k -= 1;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k += 1;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q += 1) {
    while (z[k + 1] < q) k += 1;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

/**
 * How far each pixel of a picture of `width` × `height` (alpha, row by
 * row) is from its nearest pixel over half alpha, in pixels: the exact
 * Euclidean distance, so the contour lines drawn from it are smooth.
 */
export function distanceField(alpha: ArrayLike<number>, width: number, height: number): Float32Array {
  const big = 1e12;
  const n = Math.max(width, height);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const grid = new Float64Array(width * height);
  for (let i = 0; i < grid.length; i += 1) grid[i] = alpha[i] > 127 ? 0 : big;
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 1) f[y] = grid[y * width + x];
    edt1d(f, height, d, v, z);
    for (let y = 0; y < height; y += 1) grid[y * width + x] = d[y];
  }
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) f[x] = grid[y * width + x];
    edt1d(f, width, d, v, z);
    for (let x = 0; x < width; x += 1) out[y * width + x] = Math.sqrt(d[x]);
  }
  return out;
}

/** Of the screen's CSS px, how many the light is drawn at in each direction. */
const SCALE = 0.7;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** The light on `canvas`, or null where WebGL is not to be had. */
export function createCausticLight(canvas: HTMLCanvasElement): CausticLight | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  // Read once, after linking, so the compile is not waited on before then.
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  // One triangle over the whole screen.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uView = gl.getUniformLocation(program, "uView");
  const uTime = gl.getUniformLocation(program, "uTime");
  const uDepth = gl.getUniformLocation(program, "uDepth");
  const uAlpha = gl.getUniformLocation(program, "uAlpha");
  const uMaskRect = gl.getUniformLocation(program, "uMaskRect");
  const uMaskOn = gl.getUniformLocation(program, "uMaskOn");
  const uSun = gl.getUniformLocation(program, "uSun");
  const uStrip = gl.getUniformLocation(program, "uStrip");
  const uSunOn = gl.getUniformLocation(program, "uSunOn");
  const uShadow = gl.getUniformLocation(program, "uShadow");
  const uContour = gl.getUniformLocation(program, "uContour");
  gl.uniform1f(uSunOn, 0);
  gl.uniform3f(uShadow, 0, 0, 0);
  gl.uniform1f(uContour, 0);
  gl.uniform1i(gl.getUniformLocation(program, "tMask"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "tDist"), 1);
  gl.uniform1f(uMaskOn, 0);
  gl.uniform4f(uMaskRect, 0, 0, 1, 1);
  const maskTexture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, maskTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // The distance from the words, for the contour lines: at three times
  // the picture's size, so the lines are smooth.
  const distTexture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, distTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([255]));
  gl.activeTexture(gl.TEXTURE0);
  const upsized = typeof document !== "undefined" ? document.createElement("canvas") : null;
  const fieldOf = (source: HTMLCanvasElement) => {
    const context = upsized?.getContext("2d", { willReadFrequently: true });
    if (!upsized || !context) return;
    const w = source.width * FIELD_UP;
    const h = source.height * FIELD_UP;
    upsized.width = w;
    upsized.height = h;
    context.imageSmoothingEnabled = true;
    context.clearRect(0, 0, w, h);
    context.drawImage(source, 0, 0, w, h);
    const rgba = context.getImageData(0, 0, w, h).data;
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < alpha.length; i += 1) alpha[i] = rgba[i * 4 + 3];
    const field = distanceField(alpha, w, h);
    // A pixel of the field is a third of one of the picture's.
    const px = 1 / (MASK_SCALE * FIELD_UP);
    const bytes = new Uint8Array(w * h);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.min(255, Math.round((field[i] * px * 255) / FIELD_REACH));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, distTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, w, h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.activeTexture(gl.TEXTURE0);
  };
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  let frames = 0;
  let lastAlpha = -1;
  let maskVersion = -1;
  return {
    resize(width, height) {
      canvas.width = Math.max(1, Math.round(width * SCALE));
      canvas.height = Math.max(1, Math.round(height * SCALE));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uView, width, height);
      frames = 0;
    },
    mask(source, rect, version) {
      if (!source || !source.width || !source.height) {
        gl.uniform1f(uMaskOn, 0);
        return;
      }
      gl.uniform4f(uMaskRect, rect[0], rect[1], Math.max(1, rect[2]), Math.max(1, rect[3]));
      gl.uniform1f(uMaskOn, 1);
      if (version === maskVersion) return;
      maskVersion = version;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, maskTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      fieldOf(source);
    },
    earth(state) {
      if (state.strip) {
        gl.uniform4f(uSun, state.strip.a, state.strip.b, state.strip.h0, state.strip.span);
        gl.uniform2f(uStrip, state.x0, Math.max(1, state.width));
        gl.uniform1f(uSunOn, 1);
      } else {
        gl.uniform1f(uSunOn, 0);
      }
      gl.uniform3f(uShadow, state.shadow?.x ?? 0, state.shadow?.y ?? 0, state.shadow?.strength ?? 0);
      gl.uniform1f(uContour, state.contour);
    },
    frame(time, depth, alpha) {
      // The light changes slowly: every other frame is enough, unless it is still fading in.
      const fading = alpha !== lastAlpha;
      frames += 1;
      if (!fading && frames % 2 === 0) return;
      lastAlpha = alpha;
      gl.uniform1f(uTime, time);
      gl.uniform1f(uDepth, depth);
      gl.uniform1f(uAlpha, alpha);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(maskTexture);
      gl.deleteTexture(distTexture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    },
  };
}
