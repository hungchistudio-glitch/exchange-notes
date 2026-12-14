import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

/* =========================================================
   The studio's lens (Chi, 2026-12-13: 光影與運鏡 · 顆粒質感)

   Bloom and depth of field for the evolution studio, on computers only (a
   phone draws straight to the screen, as before). three's own passes would
   not do: the studio's canvas is clear over the page's CSS sweep, and the
   bokeh pass writes every pixel opaque. So this is small and its own:

     the scene, drawn linear and unclipped into a multisampled target with
     its depth
       → half size, blurred twice     what is out of focus
       → its brightest, a quarter size, blurred four times     the bloom
       → one pass to the screen: sharp or blurred by each pixel's distance
         from the focus, the bloom added as light (it lights the clear
         canvas too, so a glow reaches past the form), then three's ACES
         curve and sRGB, by hand, on the colour before its alpha, which the
         canvas wants multiplied in again.

   Everything drawn into the target skips three's tone curve (three applies
   it only to the screen), so `toned` gives a colour that was meant as
   seen (the floor's) as what the curve turns into it.
   ========================================================= */

const fit = (v: number) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
const IN = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777);
const OUT = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);

/** three's ACES filmic curve (tonemapping_pars_fragment), on a linear colour. */
export function aces(colour: THREE.Color, exposure: number): THREE.Color {
  const v = new THREE.Vector3(colour.r, colour.g, colour.b).multiplyScalar(exposure / 0.6).applyMatrix3(IN);
  v.set(fit(v.x), fit(v.y), fit(v.z)).applyMatrix3(OUT);
  return new THREE.Color(THREE.MathUtils.clamp(v.x, 0, 1), THREE.MathUtils.clamp(v.y, 0, 1), THREE.MathUtils.clamp(v.z, 0, 1));
}

/** The linear colour the curve turns into `seen` (itself linear). */
export function beforeAces(seen: THREE.Color, exposure: number): THREE.Color {
  // Newton's method on each channel, the curve's slope measured; it flattens toward white.
  const guess = seen.clone();
  const keys = ["r", "g", "b"] as const;
  for (let i = 0; i < 60; i += 1) {
    const got = aces(guess, exposure);
    const next = guess.clone();
    for (const key of keys) {
      const nudged = guess.clone();
      nudged[key] += 1e-4;
      const slope = (aces(nudged, exposure)[key] - got[key]) / 1e-4;
      next[key] = Math.max(0, guess[key] + (seen[key] - got[key]) / Math.max(slope, 0.02));
    }
    guess.copy(next);
  }
  return guess;
}

const QUAD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const BLUR = /* glsl */ `
  uniform sampler2D tMap;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec4 sum = texture2D(tMap, vUv) * 0.227027;
    sum += (texture2D(tMap, vUv + uStep * 1.384615) + texture2D(tMap, vUv - uStep * 1.384615)) * 0.316216;
    sum += (texture2D(tMap, vUv + uStep * 3.230769) + texture2D(tMap, vUv - uStep * 3.230769)) * 0.070270;
    gl_FragColor = sum;
  }
`;

const BRIGHT = /* glsl */ `
  uniform sampler2D tMap;
  uniform float uThreshold;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tMap, vUv);
    float luma = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor = vec4(c.rgb * smoothstep(uThreshold, uThreshold * 1.6, luma), 0.0);
  }
`;

const COMPOSITE = /* glsl */ `
  #include <packing>
  uniform sampler2D tScene, tSoft, tBloom, tDepth;
  uniform float uNear, uFar, uFocus, uAperture, uBloom, uExposure;
  varying vec2 vUv;
  vec3 fit(vec3 v) { return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); }
  vec3 aces(vec3 c) {
    const mat3 IN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
    const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
    return clamp(OUT * fit(IN * (c * uExposure / 0.6)), 0.0, 1.0);
  }
  vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  void main() {
    vec4 sharp = texture2D(tScene, vUv);
    vec4 soft = texture2D(tSoft, vUv);
    float depth = texture2D(tDepth, vUv).x;
    float z = -perspectiveDepthToViewZ(depth, uNear, uFar);
    // Where nothing was drawn, the depth is the far plane: as far from the focus as the grains behind.
    float blur = clamp(abs(z - uFocus) / uFocus * uAperture, 0.0, 1.0);
    vec4 c = mix(sharp, soft, smoothstep(0.0, 1.0, blur));
    vec3 bloom = texture2D(tBloom, vUv).rgb * uBloom;
    float a = c.a;
    vec3 colour = a > 0.0005 ? c.rgb / a : vec3(0.0);
    vec3 seen = aces(colour);
    // The bloom is light: over a clear part of the canvas it is all there is.
    vec3 glow = 1.0 - exp(-bloom * uExposure);
    float glowA = clamp(max(glow.r, max(glow.g, glow.b)), 0.0, 1.0);
    float outA = a + glowA * (1.0 - a);
    vec3 outC = outA > 0.0005 ? (seen * a + glow) / outA : vec3(0.0);
    gl_FragColor = vec4(srgb(clamp(outC, 0.0, 1.0)) * outA, outA);
  }
`;

export type Lens = {
  /** Draws `scene` through the lens. */
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void;
  /** Before `compileAsync`: the scene's programs are the target's, not the screen's. */
  target: THREE.WebGLRenderTarget;
  setSize(width: number, height: number): void;
  /** Where the camera is focused (world units from it), how shallow (0 sharp), how strong the bloom. */
  set(focus: number, aperture: number, bloom: number): void;
  dispose(): void;
};

export function makeLens(renderer: THREE.WebGLRenderer, night: boolean): Lens {
  const options = { type: THREE.HalfFloatType, depthBuffer: false };
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
  const halfA = new THREE.WebGLRenderTarget(1, 1, options);
  const halfB = new THREE.WebGLRenderTarget(1, 1, options);
  const quarterA = new THREE.WebGLRenderTarget(1, 1, options);
  const quarterB = new THREE.WebGLRenderTarget(1, 1, options);

  const copy = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: null }, uStep: { value: new THREE.Vector2() } },
    vertexShader: QUAD_VERTEX,
    fragmentShader: BLUR,
    depthTest: false,
    depthWrite: false,
  });
  const bright = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: null }, uThreshold: { value: night ? 0.9 : 1.15 } },
    vertexShader: QUAD_VERTEX,
    fragmentShader: BRIGHT,
    depthTest: false,
    depthWrite: false,
  });
  const composite = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: target.texture },
      tSoft: { value: halfA.texture },
      tBloom: { value: quarterA.texture },
      tDepth: { value: target.depthTexture },
      uNear: { value: 0.05 },
      uFar: { value: 80 },
      uFocus: { value: 6 },
      uAperture: { value: 0 },
      uBloom: { value: 1 },
      uExposure: { value: renderer.toneMappingExposure },
    },
    vertexShader: QUAD_VERTEX,
    fragmentShader: COMPOSITE,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
  const quad = new FullScreenQuad(copy);
  const pass = (material: THREE.ShaderMaterial, from: THREE.Texture, to: THREE.WebGLRenderTarget | null, step?: [number, number]) => {
    material.uniforms.tMap.value = from;
    if (step) (material.uniforms.uStep.value as THREE.Vector2).set(step[0], step[1]);
    quad.material = material;
    renderer.setRenderTarget(to);
    quad.render(renderer);
  };

  let width = 1, height = 1;
  return {
    target,
    setSize(w, h) {
      const ratio = renderer.getPixelRatio();
      width = Math.max(1, Math.round(w * ratio));
      height = Math.max(1, Math.round(h * ratio));
      target.setSize(width, height);
      halfA.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
      halfB.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
      quarterA.setSize(Math.ceil(width / 4), Math.ceil(height / 4));
      quarterB.setSize(Math.ceil(width / 4), Math.ceil(height / 4));
    },
    set(focus, aperture, bloom) {
      composite.uniforms.uFocus.value = focus;
      composite.uniforms.uAperture.value = aperture;
      composite.uniforms.uBloom.value = bloom;
    },
    render(scene, camera) {
      composite.uniforms.uNear.value = camera.near;
      composite.uniforms.uFar.value = camera.far;
      composite.uniforms.uExposure.value = renderer.toneMappingExposure;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      const hx = 1 / halfA.width, hy = 1 / halfA.height;
      pass(copy, target.texture, halfB, [hx, 0]);
      pass(copy, halfB.texture, halfA, [0, hy]);
      pass(bright, halfA.texture, quarterA);
      const qx = 1 / quarterA.width, qy = 1 / quarterA.height;
      for (const spread of [1, 2.2]) {
        pass(copy, quarterA.texture, quarterB, [qx * spread, 0]);
        pass(copy, quarterB.texture, quarterA, [0, qy * spread]);
      }
      quad.material = composite;
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
    dispose() {
      for (const t of [target, halfA, halfB, quarterA, quarterB]) t.dispose();
      target.depthTexture?.dispose();
      copy.dispose();
      bright.dispose();
      composite.dispose();
      quad.dispose();
    },
  };
}
