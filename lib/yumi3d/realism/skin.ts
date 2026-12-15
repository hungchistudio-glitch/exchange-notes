import * as THREE from "three";

/* =========================================================
   Skin, scales, eyes, noses, feathers, carapace and shell (Chi, 2026-12-12:
   每個寵物的臉及身體的質感應該要更真實 · 皮膚與鱗片 · 眼睛與鼻子嘴巴 ·
   羽毛、甲殼、貝殼).

   Each is worked out where it is drawn, in the part's own frame as it was
   built (so a bending tail keeps its scales), from a little geometry of its
   own: overlapping scales and the creases between them, the pores and
   mottling of wet skin, the cobbles of a dog's nose leather, an eye's iris
   fibres under a clear cornea, a feather's barbs, the pits of a beetle's
   back, a shell's growth lines. Each shapes the surface (its normal, by the
   slope of a height it makes up), its colour and how rough it is, and fades
   to its average where it is finer than a pixel.

   The material stays of the standard kind with its shader extended
   (`onBeforeCompile`): lit like everything else, cut by the scan ring, in
   her reflection; one program for each kind (`customProgramCacheKey`).
   ========================================================= */

export type SkinKind = "scales" | "wet" | "skin" | "nose" | "eye" | "iris" | "feather" | "chitin" | "shell";

export type SkinOptions = {
  kind: SkinKind;
  /** How big its pattern is, as a share of the whole animal's radius. */
  scale?: number;
  /** How deep its relief is. */
  depth?: number;
  /** The iris's colour (eye), or the crease colour (scales, shell). */
  tint?: THREE.ColorRepresentation;
  /** Which way feathers and growth lines run, in the part's frame. */
  flow?: readonly [number, number, number];
};

const KIND_NUMBER: Record<SkinKind, number> = { scales: 1, wet: 2, skin: 3, nose: 4, eye: 5, iris: 6, feather: 7, chitin: 8, shell: 9 };

/** Each kind's own size and depth, if the builder names none. */
const KIND_DEFAULTS: Record<SkinKind, { scale: number; depth: number; tint: THREE.ColorRepresentation }> = {
  scales: { scale: 0.075, depth: 0.55, tint: 0x000000 },
  wet: { scale: 0.08, depth: 0.13, tint: 0x000000 },
  skin: { scale: 0.035, depth: 0.3, tint: 0x000000 },
  nose: { scale: 0.022, depth: 0.8, tint: 0x000000 },
  eye: { scale: 1, depth: 0, tint: 0x5a3a20 },
  iris: { scale: 1, depth: 0, tint: 0x000000 },
  feather: { scale: 0.05, depth: 0.5, tint: 0x000000 },
  chitin: { scale: 0.03, depth: 0.45, tint: 0x000000 },
  shell: { scale: 0.05, depth: 0.6, tint: 0x000000 },
};

const VERTEX_HEAD = /* glsl */ `
attribute vec3 realRest;
varying vec3 vSkinPos;
`;

const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vSkinPos = realRest;
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uSkinCell;
uniform float uSkinDepth;
uniform vec3 uSkinTint;
uniform vec3 uSkinFlow;
varying vec3 vSkinPos;
float skinH = 0.0;
float skinRough = 0.0;
vec3 skinHash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float skinNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = skinHash3(i).x, b = skinHash3(i + vec3(1, 0, 0)).x, c = skinHash3(i + vec3(0, 1, 0)).x, d = skinHash3(i + vec3(1, 1, 0)).x;
  float e = skinHash3(i + vec3(0, 0, 1)).x, g = skinHash3(i + vec3(1, 0, 1)).x, h = skinHash3(i + vec3(0, 1, 1)).x, k = skinHash3(i + vec3(1, 1, 1)).x;
  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, g, f.x), mix(h, k, f.x), f.y), f.z);
}
// The nearest two cell centres: x the nearest's distance, y the next's, z the nearest's own number.
vec3 skinCells(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 r = skinHash3(i + o);
    vec3 d = o + r * 0.85 - f;
    float l = dot(d, d);
    if (l < d1) { d2 = d1; d1 = l; id = r.z; } else if (l < d2) d2 = l;
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}
vec3 skinBump(vec3 surf, vec3 n, float h) {
  vec3 sx = dFdx(surf), sy = dFdy(surf);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - grad);
}
`;

/* What each kind makes of the point: a height (skinH, 0..1), a roughness
   change (skinRough) and the colour. `fine` is how far the pattern is under
   a pixel: there it gives way to its average. */
const COLOUR = /* glsl */ `
#include <color_fragment>
{
  vec3 p = vSkinPos / uSkinCell;
  // Under about four pixels a cell, the pattern gives way to its average rather than glitter.
  float fine = clamp(length(fwidth(p)) * 2.6 - 0.45, 0.0, 1.0);
  float keep = 1.0 - fine;
#if SKIN_KIND == 1
  // Scales: rounded plates, each its own shade, the creases between them dark and dry.
  vec3 c = skinCells(p * vec3(1.0, 1.25, 1.0));
  float edge = smoothstep(0.0, 0.3, c.y - c.x);
  float dome = 1.0 - c.x * c.x * 0.9;
  skinH = edge * dome * keep;
  diffuseColor.rgb *= mix(1.0, mix(0.42, 1.0, edge) * (0.9 + c.z * 0.2) * (0.94 + dome * 0.08), keep);
  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinTint, (1.0 - edge) * 0.25 * keep);
  skinRough = (1.0 - edge) * 0.5 * keep;
#elif SKIN_KIND == 2
  // Wet skin: soft lumps, fine pores, darker mottling under a film of water.
  float lumps = skinNoise(p) * 0.65 + skinNoise(p * 2.3) * 0.35;
  float pores = smoothstep(0.7, 0.85, skinNoise(p * 6.0));
  skinH = (lumps - pores * 0.25) * keep;
  float spots = smoothstep(0.55, 0.75, skinNoise(p * 0.5 + 7.0));
  diffuseColor.rgb *= mix(1.0, (0.94 + lumps * 0.1) * (1.0 - spots * 0.16), keep);
  skinRough = pores * 0.06 * keep;
#elif SKIN_KIND == 3
  // Bare skin (a paw's pad, an ear's hollow): fine creases and pores, a living flush.
  float crease = abs(skinNoise(p * 1.5) - 0.5) * 2.0;
  float pores = smoothstep(0.65, 0.85, skinNoise(p * 7.0));
  skinH = (smoothstep(0.0, 0.35, crease) - pores * 0.4) * keep;
  diffuseColor.rgb *= mix(1.0, 0.9 + skinNoise(p * 0.6 + 3.0) * 0.18 - (1.0 - smoothstep(0.0, 0.25, crease)) * 0.12, keep);
  skinRough = (pores * 0.15 + (1.0 - crease) * 0.08) * keep;
#elif SKIN_KIND == 4
  // Nose leather: small cobbles, glossy on their tops, the grooves between them dull and dark.
  vec3 c = skinCells(p);
  float groove = 1.0 - smoothstep(0.0, 0.16, c.y - c.x);
  skinH = (1.0 - groove) * (1.0 - c.x * 0.5) * keep;
  diffuseColor.rgb *= mix(1.0, 1.0 - groove * 0.45, keep);
  skinRough = groove * 0.35 * keep;
#elif SKIN_KIND == 5
  // A dark eye: under the cornea, a brown iris of fibres round a black pupil, a dark ring at its edge.
  vec3 d = normalize(vSkinPos);
  float r = length(d.xy);
  float front = smoothstep(0.0, 0.25, d.z);
  float a = atan(d.y, d.x);
  float fibres = skinNoise(vec3(a * 9.0, r * 7.0, 0.0)) * 0.6 + skinNoise(vec3(a * 23.0, r * 3.0, 4.0)) * 0.4;
  float iris = smoothstep(0.36, 0.44, r) * (1.0 - smoothstep(0.78, 0.9, r)) * front;
  vec3 brown = uSkinTint * (0.45 + fibres * 0.8) * (0.7 + 0.3 * smoothstep(0.44, 0.7, r));
  diffuseColor.rgb = mix(diffuseColor.rgb, brown, iris * 0.85);
  skinRough = -0.04;
#elif SKIN_KIND == 6
  // An eye of colour: its fibres run out from the pupil, lighter near it, a dark ring at the edge.
  vec3 d = normalize(vSkinPos);
  float r = length(d.xy);
  float a = atan(d.y, d.x);
  float fibres = skinNoise(vec3(a * 10.0, r * 6.0, 0.0)) * 0.55 + skinNoise(vec3(a * 26.0, r * 2.5, 9.0)) * 0.45;
  float front = smoothstep(-0.1, 0.3, d.z);
  float ring = smoothstep(0.72, 0.95, r) * front;
  diffuseColor.rgb *= mix(1.0, (0.72 + fibres * 0.5) * (1.0 + (1.0 - smoothstep(0.3, 0.6, r)) * 0.25) * (1.0 - ring * 0.6), front);
#elif SKIN_KIND == 7
  /* Feathers, each a rounded vane lying over the next, its shaft down the
     middle and fine barbs slanting off it. (Chevrons drawn edge to edge at
     full relief looked knitted on a body this big; Chi, 2026-12-14.) */
  vec3 flow = normalize(uSkinFlow);
  float along = dot(p, flow) * 0.6 + skinNoise(p * 0.25) * 0.35;
  vec3 side = normalize(cross(flow, vec3(0.3, 0.2, 1.0)));
  float across = dot(p, side) * 0.72 + skinNoise(p * 0.3 + 7.0) * 0.12;
  float rowAt = floor(along), down = along - rowAt;
  float col = fract(across + rowAt * 0.5) - 0.5;
  // Past its round tip, what shows is the next row's, lying under it.
  float edge = 1.0 - col * col * 1.9;
  float under = step(edge, down);
  float lip = down - edge;
  col = mix(col, fract(across + rowAt * 0.5 + 0.5) - 0.5, under);
  float t = mix(down, down - 1.0, under);
  float shaft = 1.0 - smoothstep(0.0, 0.05, abs(col));
  float barbs = 0.5 + 0.5 * sin((t + abs(col) * 1.5) * 24.0);
  float shadow = under * (1.0 - smoothstep(0.0, 0.2, lip));
  float rim = (1.0 - under) * smoothstep(-0.16, -0.02, lip);
  skinH = (mix(t * 0.5 + 0.35, 0.0, under) + barbs * 0.06 + shaft * 0.1) * keep;
  diffuseColor.rgb *= mix(1.0, (0.95 + barbs * 0.07) * (1.0 - shadow * 0.3) * (1.0 + rim * 0.14 + shaft * 0.05), keep);
  skinRough = (1.0 - barbs) * 0.06 * keep;
#elif SKIN_KIND == 8
  // Carapace: hard and glossy, fine pits and a faint grain.
  vec3 c = skinCells(p);
  float pit = 1.0 - smoothstep(0.05, 0.28, c.x);
  float grain = skinNoise(p * vec3(0.4, 3.0, 0.4));
  skinH = (grain * 0.5 - pit * 0.6) * keep;
  diffuseColor.rgb *= mix(1.0, (0.92 + grain * 0.14) * (1.0 - pit * 0.25), keep);
  skinRough = pit * 0.2 * keep;
#elif SKIN_KIND == 9
  // Shell: growth lines laid down ring by ring, a little irregular, the old ones paler.
  vec3 flow = normalize(uSkinFlow);
  float grow = dot(p, flow) + skinNoise(p * 0.5) * 0.8;
  // Fine lines, every few a stronger one where growth paused.
  float line = 0.5 + 0.5 * sin(grow * 6.2832 * 2.2);
  float pause = smoothstep(0.82, 0.96, skinNoise(vec3(grow * 0.6, 3.0, 0.0)));
  float bands = skinNoise(vec3(grow * 0.35, 0.0, 0.0));
  skinH = (line * 0.35 + pause * 0.65) * keep;
  diffuseColor.rgb *= mix(1.0, (0.96 + line * 0.05 - pause * 0.1) * (0.93 + bands * 0.14), keep);
  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinTint, (1.0 - line) * 0.15 * keep * step(0.001, dot(uSkinTint, uSkinTint)));
  skinRough = (1.0 - line) * 0.12 * keep;
#endif
}
`;

const ROUGHNESS = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + skinRough, 0.02, 1.0);
`;

const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
normal = skinBump(-vViewPosition, normal, skinH * uSkinDepth * uSkinCell * 0.35);
`;

/* A film of water or a glaze lies on the relief, not over it as smooth glass. */
const CLEARCOAT = /* glsl */ `
#include <clearcoat_normal_fragment_maps>
#ifdef USE_CLEARCOAT
clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.8));
#endif
`;

/**
 * Extends a material to draw a kind of skin. `unit` is the whole animal's
 * radius in the frame of the parts that wear it. Changes the material in
 * place, once.
 */
export function skinMaterial(material: THREE.MeshStandardMaterial, unit: number, options: SkinOptions) {
  if (material.userData.skin) return material;
  const own = KIND_DEFAULTS[options.kind];
  const uniforms = {
    uSkinCell: { value: unit * (options.scale ?? own.scale) },
    uSkinDepth: { value: options.depth ?? own.depth },
    uSkinTint: { value: new THREE.Color(options.tint ?? own.tint) },
    uSkinFlow: { value: new THREE.Vector3(...(options.flow ?? [0, 1, 0])).normalize() },
  };
  material.userData.skin = uniforms;
  const kind = KIND_NUMBER[options.kind];
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <begin_vertex>", VERTEX_BODY);
    let fragment = `#define SKIN_KIND ${kind}\n` + FRAGMENT_HEAD + shader.fragmentShader.replace("#include <color_fragment>", COLOUR);
    if (options.kind !== "eye" && options.kind !== "iris") {
      fragment = fragment.replace("#include <roughnessmap_fragment>", ROUGHNESS).replace("#include <normal_fragment_maps>", NORMAL).replace("#include <clearcoat_normal_fragment_maps>", CLEARCOAT);
    }
    else fragment = fragment.replace("#include <roughnessmap_fragment>", ROUGHNESS);
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = () => `yumi-skin-${kind}`;
  material.needsUpdate = true;
  return material;
}
