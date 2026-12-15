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

export type SkinKind = "scales" | "wet" | "skin" | "nose" | "eye" | "iris" | "feather" | "chitin" | "shell" | "gem" | "glass-eye" | "down";

export type SkinOptions = {
  kind: SkinKind;
  /** How big its pattern is, as a share of the whole animal's radius. */
  scale?: number;
  /** How deep its relief is. */
  depth?: number;
  /** The iris's colour (eye), the crease colour (scales, shell), or the colour deep inside (gem, glass-eye). */
  tint?: THREE.ColorRepresentation;
  /** A glass eye's pupil, half its width and half its height, of the iris's radius. */
  pupil?: readonly [number, number];
  /** Which way feathers and growth lines run, in the part's frame. */
  flow?: readonly [number, number, number];
};

const KIND_NUMBER: Record<SkinKind, number> = { scales: 1, wet: 2, skin: 3, nose: 4, eye: 5, iris: 6, feather: 7, chitin: 8, shell: 9, gem: 10, "glass-eye": 11, down: 12 };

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
  gem: { scale: 0.1, depth: 0, tint: 0x7a3000 },
  "glass-eye": { scale: 1, depth: 0, tint: 0x6a3208 },
  down: { scale: 0.01, depth: 0.3, tint: 0x000000 },
};

/** Those that shine from inside: what they make of the light is added to what they give off. */
const LIT_WITHIN: ReadonlySet<SkinKind> = new Set(["gem", "glass-eye"]);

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
uniform vec2 uSkinPupil;
varying vec3 vSkinPos;
vec3 skinLit = vec3(0.0);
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
#if SKIN_KIND == 10
// As skinCells, of centres that keep near the middle of their cells: eight are enough to look at, not twenty-seven.
vec3 gemPlanes(vec3 p) {
  vec3 i = floor(p - 0.5), f = p - 0.5 - i;
  float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int n = 0; n < 8; n++) {
    vec3 o = vec3(float(n & 1), float((n >> 1) & 1), float(n >> 2));
    vec3 r = skinHash3(i + o);
    vec3 d = o + (r - 0.5) * 0.7 - f;
    float q = dot(d, d);
    if (q < d1) { d2 = d1; d1 = q; id = r.x; } else if (q < d2) d2 = q;
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}
#endif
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
#if SKIN_KIND >= 10
/* The way the reader looks at this point, in the part's own frame, and the
   facet it is on: read from how the part's frame and the reader's both run
   across the screen, so it holds however its soul has turned it. */
vec3 skinLook(vec3 eye, out vec3 facet, out vec3 seenFacet) {
  vec3 px = dFdx(vSkinPos), py = dFdy(vSkinPos);
  vec3 vx = dFdx(eye), vy = dFdy(eye);
  vec3 nv = cross(vx, vy), nl = cross(px, py);
  nv /= max(length(nv), 1e-12);
  nl /= max(length(nl), 1e-12);
  float way = dot(nv, eye) > 0.0 ? -1.0 : 1.0;
  nv *= way;
  seenFacet = nv;
  facet = nl * way;
  vec3 rd = normalize(eye);
  float a = dot(vx, vx), b = dot(vx, vy), c = dot(vy, vy), det = max(a * c - b * b, 1e-18);
  float u = dot(rd, vx), v = dot(rd, vy);
  vec3 across = px * ((u * c - v * b) / det) + py * ((v * a - u * b) / det);
  return normalize(across + facet * dot(rd, nv) * sqrt(dot(px, px) / max(a, 1e-18)));
}
#endif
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
#elif SKIN_KIND == 12
  // Short hair lying flat, as on an eyelid: strands down its flow, in tufts, no shells of fur over it.
  vec3 flow = normalize(uSkinFlow);
  vec3 side = normalize(cross(flow, vec3(0.3, 0.2, 1.0)));
  vec3 strand = vec3(dot(p, side), dot(p, flow) * 0.16, dot(p, cross(flow, side)));
  strand.x += (skinNoise(p * 0.22) - 0.5) * 2.4;
  float hair = skinNoise(strand) * 0.6 + skinNoise(strand * vec3(2.3, 1.6, 2.3) + 5.0) * 0.4;
  float tuft = skinNoise(strand * vec3(0.3, 0.7, 0.3) + 11.0);
  skinH = hair * keep;
  diffuseColor.rgb *= mix(1.0, (0.72 + hair * 0.5) * (0.86 + tuft * 0.28), keep);
  skinRough = (1.0 - hair) * 0.1 * keep;
#elif SKIN_KIND == 10
  /* A cut stone: the light bent in at the facet it meets. Each facet gives
     back its own share of it, which changes as the stone turns; behind them
     the stone's own inner planes flash and go out, a flaw runs between two of
     them, and it is deep in colour where the look goes straight in. */
  vec3 facet, seen;
  vec3 look = skinLook(-vViewPosition, facet, seen);
  vec3 into = refract(look, facet, 0.6);
  // Where the light comes from is the room's, not the stone's: above, a little to the right.
  float lit = 0.5 + 0.62 * dot(seen, vec3(0.42, 0.66, 0.2));
  lit = mix(lit, abs(fract(dot(into, vec3(1.9, 2.7, 1.3))) * 2.0 - 1.0), 0.34);
  vec3 cell = gemPlanes(p + into * 1.1);
  vec3 plane = normalize(skinHash3(vec3(cell.z * 91.7 + 1.0, cell.z * 37.1 + 5.0, 2.0)) - 0.5);
  float flash = smoothstep(0.45, 0.98, abs(dot(plane, into)));
  float flaw = 1.0 - smoothstep(0.0, 0.07, cell.y - cell.x);
  lit += (flash * 0.42 - 0.13 + flaw * 0.1) * keep;
  // At its rim the look only skims it: paler, as thin glass is.
  lit += pow(1.0 - clamp(-dot(look, facet), 0.0, 1.0), 2.0) * 0.2;
  vec3 inside = mix(uSkinTint, diffuseColor.rgb, smoothstep(0.16, 0.82, lit));
  inside = mix(inside, mix(diffuseColor.rgb, vec3(1.0, 0.82, 0.46), 0.5), smoothstep(0.86, 1.25, lit));
  skinLit = inside * 0.36;
  diffuseColor.rgb = inside * 0.46;
#elif SKIN_KIND == 11
  /* An eye of glass: the iris lies a little way in, under a clear cornea that
     bends the look, so it moves behind it as the head turns; its fibres run
     out from the pupil, gold near it and deep at the ring; light gathers
     opposite where it comes in; the lid's shadow lies across its top. */
  vec3 facet, seen;
  vec3 look = skinLook(-vViewPosition, facet, seen);
  vec3 o = normalize(vSkinPos);
  vec3 into = refract(look, o, 0.727);
  if (dot(into, into) < 0.01) into = look;
  float t = clamp((0.56 - o.z) / min(into.z, -0.12), 0.0, 0.8);
  vec2 at = (o + into * t).xy / 0.84;
  float r = length(at);
  float a = atan(at.y, at.x);
  float soft = max(0.02, fwidth(r));
  float fibres = skinNoise(vec3(cos(a) * 7.0, sin(a) * 7.0, r * 2.6)) * 0.5 + skinNoise(vec3(cos(a) * 19.0, sin(a) * 19.0, r * 1.6 + 4.0)) * 0.5;
  vec3 iris = mix(diffuseColor.rgb * 1.18, uSkinTint, smoothstep(0.34, 1.02, r + (fibres - 0.5) * 0.3));
  iris *= 0.72 + fibres * 0.56;
  iris += diffuseColor.rgb * smoothstep(-0.15, 0.85, -at.y) * smoothstep(1.0, 0.5, r) * 0.42;
  iris *= 1.0 - smoothstep(0.84, 1.0, r) * 0.74;
  float hole = length(at / max(uSkinPupil, vec2(0.01)));
  float pupil = 1.0 - smoothstep(1.0 - soft * 2.5 - 0.06, 1.0 + soft * 1.5, hole);
  iris = mix(iris, vec3(0.006, 0.005, 0.008), pupil);
  iris = mix(iris, vec3(0.03, 0.018, 0.014), smoothstep(0.96, 1.06, r));
  iris *= 1.0 - 0.5 * smoothstep(0.05, 0.75, o.y);
  diffuseColor.rgb = iris * 0.75;
  skinLit = iris;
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
    uSkinPupil: { value: new THREE.Vector2(...(options.pupil ?? [0.5, 0.5])) },
  };
  material.userData.skin = uniforms;
  const kind = KIND_NUMBER[options.kind];
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <begin_vertex>", VERTEX_BODY);
    let fragment = `#define SKIN_KIND ${kind}\n` + FRAGMENT_HEAD + shader.fragmentShader.replace("#include <color_fragment>", COLOUR);
    if (LIT_WITHIN.has(options.kind)) {
      // What it gives off is the light in it (its `emissive` says how much), never one flat glow.
      fragment = fragment.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = skinLit * max(totalEmissiveRadiance.r, max(totalEmissiveRadiance.g, totalEmissiveRadiance.b));");
    } else if (options.kind !== "eye" && options.kind !== "iris") {
      fragment = fragment.replace("#include <roughnessmap_fragment>", ROUGHNESS).replace("#include <normal_fragment_maps>", NORMAL).replace("#include <clearcoat_normal_fragment_maps>", CLEARCOAT);
    }
    else fragment = fragment.replace("#include <roughnessmap_fragment>", ROUGHNESS);
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = () => `yumi-skin-${kind}`;
  material.needsUpdate = true;
  return material;
}
