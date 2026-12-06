/* =========================================================
   The light from above (Chi, 2026-12-05: 深海焦散光)

   The net of bright lines a sea's surface throws on what lies under it,
   drifting, under the landing's school of fish. Its own canvas, under the
   fish's (FishSchool.tsx puts it there), for two reasons:
   - the fish's canvas is drawn without premultiplied alpha, and the
     fish's look depends on it; white light blended into it is stored as
     white times its alpha and shown grey. This canvas is premultiplied,
     so its light is light;
   - the light is soft and slow: drawn at a fraction of the screen's
     pixels, every other frame, and stretched by CSS.

   The pattern is the edges of a field of drifting cells (the distance to
   the second-nearest of a scatter of moving points less the distance to
   the nearest is small along every boundary between two cells), in two
   layers of different sizes, gently warped so no edge is straight: the
   way real caustics look, bright thin lines in a net of rounded cells.
   The fish swimming through it are lit by the same function
   (CAUSTIC_GLSL, in schoolSim.ts).

   Brightest at the surface, the top of the screen; dimmer the further
   down the page the reader has gone. On the landing's pale ground the
   lines are white with an ice halo, and the water between them the
   faintest cobalt, so the net reads.
   ========================================================= */

/** Screen px a cell of the larger layer is, about. */
export const CAUSTIC_CELL = 95;

/** `causticWeb(p, t)`: 0..1, how bright the light is at p (screen px, y down) at t (s). */
export const CAUSTIC_GLSL = /* glsl */ `
  vec2 causticHash(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }
  // How near p is to a boundary between two of the drifting cells, in cell units.
  float causticEdge(vec2 p, float t) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    float f1 = 8.0;
    float f2 = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = causticHash(cell + g);
        o = 0.5 + 0.42 * sin(t + 6.2831853 * o);
        float d = length(g + o - f);
        if (d < f1) {
          f2 = f1;
          f1 = d;
        } else if (d < f2) {
          f2 = d;
        }
      }
    }
    return f2 - f1;
  }
  float causticWeb(vec2 p, float t) {
    vec2 q = p / ${CAUSTIC_CELL.toFixed(1)};
    q += 0.22 * vec2(sin(q.y * 1.3 + t * 0.31), sin(q.x * 1.1 - t * 0.27));
    float a = causticEdge(q, t * 0.5);
    float b = causticEdge(q * 1.8 + vec2(3.1, 7.7), t * 0.62 + 1.7);
    float la = 1.0 - smoothstep(0.0, 0.2, a);
    float lb = 1.0 - smoothstep(0.0, 0.16, b);
    la = la * la * la;
    lb = lb * lb * lb;
    return clamp(la * 0.9 + lb * 0.5, 0.0, 1.0);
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
  varying vec2 vUv;
  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uView;
    float down = clamp(p.y / uView.y, 0.0, 1.0);
    float near = mix(1.0, 0.3, smoothstep(0.0, 1.0, down)) * (1.0 - 0.55 * uDepth);
    float web = causticWeb(p, uTime) * near;
    // Shafts: soft bands slanting down from the surface, drifting.
    float shaft = 0.5 + 0.5 * sin((p.x + p.y * 0.38) * 0.011 + uTime * 0.16);
    shaft *= 0.5 + 0.5 * sin((p.x - p.y * 0.21) * 0.0063 - uTime * 0.11);
    shaft = shaft * shaft * (1.0 - down) * (1.0 - 0.6 * uDepth);
    // The water between the lines, the faintest cobalt, deeper further down.
    vec3 cobalt = vec3(0.165, 0.357, 0.843);
    vec3 ice = vec3(0.659, 0.863, 0.961);
    float water = 0.05 * (0.6 + 0.4 * down) * (1.0 - web);
    // A line: an ice halo round a white core.
    float halo = clamp(web * 0.55 + shaft * 0.12, 0.0, 1.0);
    float core = smoothstep(0.55, 1.0, web) * 0.75;
    // Premultiplied: each layer over the one below.
    vec4 c = vec4(cobalt * water, water);
    c = vec4(ice * halo, halo) + c * (1.0 - halo);
    c = vec4(vec3(core), core) + c * (1.0 - core);
    gl_FragColor = c * uAlpha;
  }
`;

export type CausticLight = {
  resize(width: number, height: number): void;
  frame(time: number, depth: number, alpha: number): void;
  dispose(): void;
};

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
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  let frames = 0;
  let lastAlpha = -1;
  return {
    resize(width, height) {
      canvas.width = Math.max(1, Math.round(width * SCALE));
      canvas.height = Math.max(1, Math.round(height * SCALE));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uView, width, height);
      frames = 0;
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
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    },
  };
}
