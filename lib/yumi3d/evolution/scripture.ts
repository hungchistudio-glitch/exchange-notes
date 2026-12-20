import * as THREE from "three";

import { drawGlyphAtlas, seedsOf } from "./glyphs";
import type { EvolutionMoment } from "./timeline";

/* =========================================================
   古文字編譯 · the old script compiled (Chi, 2026-12-19: 科技神話感)

   Glyphs of a script nobody reads (glyphs.ts) come out of the dark as the
   element gathers, orbit the cocoon in bands, faster with the churn, and
   are drawn into it as the armillary locks (armillary.ts): the code is
   compiled into the new form. Its name is then decoded out of the same
   script on the page (EvolutionStage).

   One instanced quad a glyph, placed and turned to the camera on the GPU,
   from a small atlas drawn once a film (16 glyphs, 64 px each): no text,
   no font, a few draws.
   ========================================================= */

export type Scripture = {
  mesh: THREE.Mesh;
  update(m: EvolutionMoment, dt: number): void;
  dispose(): void;
};

const COLUMNS = 4;
const CELL = 64;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const vertex = /* glsl */ `
  attribute float aGlyph, aPhase, aBand, aSpeed;
  uniform float uSpin, uRadius, uSize, uShow, uCompile, uColumns;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    float angle = aPhase + uSpin * aSpeed;
    // Drawn in as it is compiled: the orbit closes on the cocoon's heart and flattens.
    float k = uCompile * uCompile;
    float r = uRadius * mix(1.0, 0.08, k);
    vec3 centre = vec3(cos(angle) * r, aBand * uRadius * 0.5 * (1.0 - k), sin(angle) * r);
    vec4 view = modelViewMatrix * vec4(centre, 1.0);
    view.xy += position.xy * uSize * (1.0 - 0.7 * k);
    gl_Position = projectionMatrix * view;
    float column = mod(aGlyph, uColumns);
    float row = floor(aGlyph / uColumns);
    vUv = (vec2(column, uColumns - 1.0 - row) + uv) / uColumns;
    // Each glyph flickers on its own, like characters still being written.
    vAlpha = uShow * (0.7 + 0.3 * sin(uSpin * 5.0 + aPhase * 11.0));
  }
`;
const fragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uAccent;
  uniform float uNight;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    float a = texture2D(uAtlas, vUv).a * vAlpha;
    if (a < 0.003) discard;
    vec3 colour = uNight > 0.5 ? mix(uAccent, vec3(1.0), 0.5) * 1.5 : mix(uAccent, vec3(0.05, 0.1, 0.18), 0.5);
    gl_FragColor = vec4(colour, a);
    #include <colorspace_fragment>
  }
`;

export function makeScripture(id: string, to: number, radius: number, accent: string, night: boolean, phone: boolean): Scripture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  const seeds = seedsOf(`${id}:${to}:scripture`).concat(seedsOf("evolution", to)).slice(0, COLUMNS * COLUMNS);
  while (seeds.length < COLUMNS * COLUMNS) seeds.push(seeds.length * 101 + to);
  if (!drawGlyphAtlas(canvas, seeds, COLUMNS, CELL)) return null;
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.NoColorSpace;
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;

  const count = phone ? 20 : 32;
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setAttribute("uv", quad.getAttribute("uv"));
  const glyphs = new Float32Array(count), phases = new Float32Array(count), bands = new Float32Array(count), speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const band = i % 3;
    glyphs[i] = i % (COLUMNS * COLUMNS);
    phases[i] = (i / count) * Math.PI * 2 * 3 + band * 0.7;
    // Three bands, the middle one widest; neighbours turn opposite ways.
    bands[i] = band === 0 ? 0 : band === 1 ? 0.55 : -0.55;
    speeds[i] = (band === 1 ? -1 : 1) * (0.55 + 0.12 * band);
  }
  geometry.setAttribute("aGlyph", new THREE.InstancedBufferAttribute(glyphs, 1));
  geometry.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
  geometry.setAttribute("aBand", new THREE.InstancedBufferAttribute(bands, 1));
  geometry.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(speeds, 1));
  geometry.instanceCount = count;

  const uniforms = {
    uAtlas: { value: atlas },
    uAccent: { value: new THREE.Color(accent) },
    uNight: { value: night ? 1 : 0 },
    uSpin: { value: 0 },
    uRadius: { value: radius * 1.95 },
    uSize: { value: radius * (phone ? 0.3 : 0.26) },
    uShow: { value: 0 },
    uCompile: { value: 0 },
    uColumns: { value: COLUMNS },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: night ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "evolution-scripture";
  // Placed on the GPU: its quad's own bounds mean nothing.
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;

  return {
    mesh,
    update(m, dt) {
      const compile = smooth(0.74, 0.97, m.churn);
      const show = smooth(0.15, 0.75, m.gather) * (1 - smooth(0.7, 1, compile)) * (m.form > 0.05 ? 0 : 1);
      uniforms.uShow.value = show;
      uniforms.uCompile.value = compile;
      // Faster as the churn rises, fastest as it is drawn in.
      uniforms.uSpin.value += dt * (1 + 2.2 * smooth(0, 0.7, m.churn) + 3 * compile);
      mesh.visible = show > 0.003;
    },
    dispose() {
      geometry.dispose();
      quad.dispose();
      material.dispose();
      atlas.dispose();
    },
  };
}
