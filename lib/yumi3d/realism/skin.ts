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

export type SkinKind = "scales" | "wet" | "skin" | "nose" | "eye" | "iris" | "feather" | "chitin" | "shell" | "gem" | "glass-eye" | "down" | "plumage" | "vane" | "lacquer" | "gauze" | "lamp" | "koi" | "ice" | "fin" | "jelly" | "slick" | "leaf" | "pane" | "chroma" | "wood" | "geode" | "whorl" | "hide" | "silver" | "night" | "dragon" | "fleece";

export type SkinOptions = {
  kind: SkinKind;
  /** How big its pattern is, as a share of the whole animal's radius. */
  scale?: number;
  /** How deep its relief is. Of a glass eye, how much of a reptile's grain is in it (0 a fox's: souls/lids.ts). */
  depth?: number;
  /** The iris's colour (eye), the crease colour (scales, shell), the colour deep inside (gem, glass-eye, lamp), a feather's edging (plumage), the gold drawn on it (lacquer), a wing's veins (gauze), its patches (koi), its rays (fin), the foot of a bell (jelly), its spots (slick), the gold of its veins (leaf), every fourth pane (pane), the colour it is changing to (chroma), the gold sunk in its lacquer (wood), the gold a stone is mended with (geode), the flames on a shell (whorl), what lies between its grains (hide), the enamel's far light (silver), the clouds in its sky (night), the gold of its scales' edges (dragon) or the shade between its curls (fleece). */
  tint?: THREE.ColorRepresentation;
  /** A glass eye's pupil, half its width and half its height, of the iris's radius. Of `koi`, `slick`, `chroma`, `wood`, `geode`, `whorl`, `hide` and the four after it, two amounts of their own (KIND_DEFAULTS); of `plumage`, how far it throws colours back as it turns. */
  pupil?: readonly [number, number];
  /** Which way feathers and growth lines run, in the part's frame. Of `chroma`, where its nose is. Of a glass eye, how far its third lid has come (0..1) and which side it comes from (-1, 1; 0 it has none). */
  flow?: readonly [number, number, number];
  /** What glows between its feathers and along their shafts (plumage, vane), of the stars drawn on it (lacquer, gauze), along its rays and lines (fin, jelly), of its rings (slick), the wet flesh of a third lid (glass-eye), as bright as its `emissive` says. */
  glow?: THREE.ColorRepresentation;
  /** A koi's head: the same skin with no scales on it. Its part of the one skin carries it, by how long its flow is (skin/index.ts). */
  bare?: boolean;
  /** Of plumage: its feathers drawn out to a point, as a flame is, not round (tufts.ts). */
  pointed?: boolean;
};

const KIND_NUMBER: Record<SkinKind, number> = { scales: 1, wet: 2, skin: 3, nose: 4, eye: 5, iris: 6, feather: 7, chitin: 8, shell: 9, gem: 10, "glass-eye": 11, down: 12, plumage: 13, vane: 14, lacquer: 15, gauze: 16, lamp: 17, koi: 18, ice: 19, fin: 20, jelly: 21, slick: 22, leaf: 23, pane: 24, chroma: 25, wood: 26, geode: 27, whorl: 28, hide: 29, silver: 30, night: 31, dragon: 32, fleece: 33 };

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
  plumage: { scale: 0.05, depth: 0.8, tint: 0x000000 },
  // Its points say where they are on the feather (souls/birdShape.ts); the scale is only how deep its relief is.
  vane: { scale: 0.05, depth: 0.4, tint: 0x000000 },
  // Its scale is how fine the gold dust in it is.
  lacquer: { scale: 0.012, depth: 0, tint: 0xd9a441 },
  // Its points say where they are on the wing (souls/insectShape.ts).
  gauze: { scale: 1, depth: 0, tint: 0x3a2a10 },
  // Its depth is how many motes of light swim in it.
  lamp: { scale: 0.05, depth: 0, tint: 0x5a7a08 },
  // `pupil`: how much of it is patched with the tint, and which patching it is.
  koi: { scale: 0.05, depth: 0.7, tint: 0xfff4e6 },
  // Its depth is how frosted it is: 0 clear ice, 1 glass the sea has rolled.
  ice: { scale: 0.09, depth: 0.15, tint: 0x0d5a86 },
  // Its points say where they are on the fin, and how many rays it has (souls/seaShape.ts).
  fin: { scale: 1, depth: 0, tint: 0xffe2b8 },
  // Its points say where they are on the bell or the frill (souls/seaShape.ts); none, it is clear water.
  jelly: { scale: 1, depth: 0, tint: 0xff9ad0 },
  // `pupil`: how many spots of colour are in it, and how many rings of light.
  slick: { scale: 0.05, depth: 0.16, tint: 0x8a1f18 },
  // Its points say where they are on the leaf or the petal (souls/leafShape.ts); none, it is a lump of jade. Its depth is how much of the metal is drawn on it.
  leaf: { scale: 0.09, depth: 1, tint: 0xe2b65a },
  // Its points say where they are on the wing, and how many veins it has (souls/leafShape.ts).
  pane: { scale: 1, depth: 0, tint: 0xff9a3c },
  // `pupil`: how far the new colour (tint) has run along it, nose to tail, and how much of a rainbow is in it.
  chroma: { scale: 0.03, depth: 0.8, tint: 0x58b34c },
  // `pupil`: how much gold dust is sunk in its lacquer, and how much of a bamboo it is (0 a tree, with rings). Its `flow` is the way it grew.
  wood: { scale: 0.05, depth: 0, tint: 0xe6b455 },
  // Its points may say where they are on a slice of agate or in a bat's wing (souls/stoneShape.ts); none, it is obsidian. `pupil`: how much sheen is in it, and how much of it is mended with gold.
  geode: { scale: 0.12, depth: 0.7, tint: 0xe2b25c },
  // Its points say where they are on the shell (souls/stoneShape.ts). `pupil`: how many lines it grew by, and how much of it is in flames; of an opal's, how far its sky has turned.
  whorl: { scale: 1, depth: 0.2, tint: 0xb04a26 },
  // `pupil`: how much of it stands up in grains, and how long its lumps are.
  hide: { scale: 0.03, depth: 0.5, tint: 0x5a1c10 },
  // Its points may say where they are on a plate of enamel (souls/silverShape.ts); none, it is the silver itself. `pupil`: how many stars are struck in it, and how many rays are cut under the enamel.
  silver: { scale: 0.04, depth: 0.5, tint: 0x5a7cff },
  // `pupil`: how many stars are in its back, and how deep the pleats of its throat are.
  night: { scale: 0.05, depth: 0.5, tint: 0x6a5cff },
  // Its points may say where they are on the plates of its belly (souls/dragonShape.ts); none, it is scales. `pupil`: how much of each scale's edge is gold, and how far the light comes up between them.
  dragon: { scale: 0.05, depth: 0.8, tint: 0xe6b455 },
  // `pupil`: how many turns a curl has, and how much light is in it.
  fleece: { scale: 0.05, depth: 0.8, tint: 0x7f93c8 },
};

/** Those that shine from inside: what they make of the light is added to what they give off. */
const LIT_WITHIN: ReadonlySet<SkinKind> = new Set(["gem", "glass-eye", "plumage", "vane", "lacquer", "gauze", "lamp", "koi", "ice", "fin", "jelly", "slick", "leaf", "pane", "chroma", "wood", "geode", "whorl", "hide", "silver", "night", "dragon", "fleece"]);
/** Those with no relief of their own: an eye under its cornea, a stone with its facets, lacquer polished flat. */
const SMOOTH: ReadonlySet<SkinKind> = new Set(["gem", "glass-eye", "eye", "iris", "lacquer", "gauze", "lamp", "ice", "fin", "jelly", "leaf", "pane", "wood"]);
/** Those with metal drawn on them. */
const GILT: ReadonlySet<SkinKind> = new Set(["lacquer", "gauze", "leaf", "pane", "wood", "geode", "silver", "dragon"]);

const VERTEX_HEAD = /* glsl */ `
attribute vec3 realRest;
varying vec3 vSkinPos;
#if SKIN_KIND == 13 || SKIN_KIND == 18 || SKIN_KIND == 22 || SKIN_KIND == 29 || SKIN_KIND == 31 || SKIN_KIND == 32 || SKIN_KIND == 33
attribute vec3 furFlow;
varying vec3 vSkinFlow;
varying vec3 vSkinOut;
#endif
#if SKIN_KIND == 13
attribute float furKeep;
varying float vSkinKeep;
#endif
`;

const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vSkinPos = realRest;
#if SKIN_KIND == 13 || SKIN_KIND == 18 || SKIN_KIND == 22 || SKIN_KIND == 29 || SKIN_KIND == 31 || SKIN_KIND == 32 || SKIN_KIND == 33
vSkinFlow = furFlow;
vSkinOut = normal;
#endif
#if SKIN_KIND == 13
vSkinKeep = furKeep;
#endif
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uSkinCell;
uniform float uSkinUnit;
uniform float uSkinDepth;
uniform vec3 uSkinTint;
uniform vec3 uSkinFlow;
uniform vec2 uSkinPupil;
uniform vec3 uSkinGlow;
varying vec3 vSkinPos;
#if SKIN_KIND == 13 || SKIN_KIND == 18 || SKIN_KIND == 22 || SKIN_KIND == 29 || SKIN_KIND == 31 || SKIN_KIND == 32 || SKIN_KIND == 33
varying vec3 vSkinFlow;
varying vec3 vSkinOut;
#endif
#if SKIN_KIND == 13
varying float vSkinKeep;
#endif
vec3 skinLit = vec3(0.0);
float skinH = 0.0;
/* Which way it rises and how fast, where that is known without asking the next pixel. */
vec3 skinGrad = vec3(0.0);
float skinRough = 0.0;
float skinMetal = 0.0;
vec3 skinHash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
// The eight corners of its cell four at a time, each the x of skinHash3 there: a close-up is nearly all noise.
vec4 skinCorners(vec4 x, vec4 y, float z) {
  vec4 s = 2.0 * x * y + z * z + 33.33 * (x + y + z);
  return fract((x + y + 2.0 * s) * (z + s));
}
float skinNoise(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  vec2 x = fract(vec2(i.x, i.x + 1.0) * 0.1031), y = fract(vec2(i.y, i.y + 1.0) * 0.1030), z = fract(vec2(i.z, i.z + 1.0) * 0.0973);
  vec4 n = mix(skinCorners(x.xyxy, y.xxyy, z.x), skinCorners(x.xyxy, y.xxyy, z.y), f.z);
  vec2 m = mix(n.xy, n.zw, f.y);
  return mix(m.x, m.y, f.x);
}
#if SKIN_KIND == 10 || SKIN_KIND == 19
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
#if SKIN_KIND == 22
// As skinCells, for spots no wider than half a cell: past that a centre is out of reach, so eight cells do, not twenty-seven.
vec2 skinSacs(vec3 p) {
  vec3 i = floor(p), f = p - i, side = sign(f - 0.425);
  float d1 = 8.0, id = 0.0;
  for (int n = 0; n < 8; n++) {
    vec3 o = side * vec3(float(n & 1), float((n >> 1) & 1), float(n >> 2));
    vec3 r = skinHash3(i + o), d = o + r * 0.85 - f;
    float l = dot(d, d);
    if (l < d1) { d1 = l; id = r.z; }
  }
  return vec2(sqrt(d1), id);
}
#endif
#if SKIN_KIND == 10 || SKIN_KIND == 11 || SKIN_KIND == 17 || SKIN_KIND == 19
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
#if SKIN_KIND == 15 || SKIN_KIND == 16 || SKIN_KIND == 20 || SKIN_KIND == 21 || SKIN_KIND == 23 || SKIN_KIND == 24 || SKIN_KIND == 27 || SKIN_KIND == 30 || SKIN_KIND == 32
// A line of half width w where x is nothing, as sharp as the pixel lets it be, and paler where it is finer than one.
float skinLine(float x, float w) {
  float px = max(fwidth(x), 1e-5);
  return clamp((w - abs(x)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px + 0.25);
}
#endif
#if SKIN_KIND == 15 || SKIN_KIND == 16
// The stars of one plate or wing, joined one to the next: x how near its lines, y how near a star.
vec2 skinStars(vec2 at, float id, float reach) {
  vec2 last = vec2(0.0), made = vec2(0.0);
  float px = length(fwidth(at));
  for (int i = 0; i < 6; i++) {
    vec3 r = skinHash3(vec3(float(i) * 3.7 + 1.0, id * 91.0 + 2.0, 7.0));
    vec2 star = vec2((0.12 + (float(i) + r.x * 0.7) * 0.135) * reach, (r.y - 0.5) * 1.1);
    float d = length(at - star), big = 0.035 + r.z * 0.04;
    made.y = max(made.y, clamp((big - d) / px + 0.5, 0.0, 1.0) + exp(-d * d / (big * big * 7.0)) * 0.55);
    if (i > 0) {
      vec2 ab = star - last, ap = at - last;
      float l = length(ap - ab * clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0));
      made.x = max(made.x, clamp((0.011 - l) / px + 0.5, 0.0, 1.0) * min(1.0, 0.022 / px + 0.2));
    }
    last = star;
  }
  return made;
}
#endif
vec3 skinBump(vec3 surf, vec3 n, vec2 dh) {
  vec3 sx = dFdx(surf), sy = dFdy(surf);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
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
#elif SKIN_KIND == 13
  /* Plumage: feathers that each grow from a point of their own and lie down
     the way its coat runs there (its points say, furFlow), over the next ones'
     roots. What is seen at a point is the feather it is farthest along: its
     neighbour up the coat covers it, and at its very edge the one under that
     shows through, so no edge is a stair of pixels. Each is a shade of its
     own, dark at its root, hot at its tip; its barbs part at its edge, and
     light of its own comes up from between them. */
  vec3 out1 = normalize(vSkinOut);
  vec3 flow = dot(vSkinFlow, vSkinFlow) > 1e-4 ? vSkinFlow : uSkinFlow;
  flow = normalize(flow - out1 * dot(flow, out1) + 1e-5);
  vec3 side = cross(out1, flow);
  if (uSkinDepth < 0.01) {
    // Its feathers lie on it (tufts.ts): what is seen between them is down, in their shade, and its own light.
    // Right by an eye or its beak there are none, and it is as bright as they are, its down as short as velvet.
    float open1 = 1.0 - smoothstep(0.0, 0.12, vSkinKeep), tuft = skinNoise(vec3(dot(p, side) * 9.0, dot(p, flow) * 2.6, dot(p, out1) * 4.0)), nap = skinNoise(vec3(dot(p, side) * 26.0, dot(p, flow) * 8.0, dot(p, out1) * 12.0));
    diffuseColor.rgb *= mix(0.44 + mix(0.5, tuft, keep) * 0.3, 0.72 + mix(0.5, nap, keep) * 0.4, open1);
    skinRough += 0.2;
    skinLit = uSkinGlow * mix(0.5, 0.14, open1);
  } else {
  vec3 home = floor(p);
  float px = max(length(fwidth(p)) * 0.6, 0.012);
  // The one on top and the one under it: how far along, how far across, which, how much of the pixel.
  vec4 one = vec4(-1.0, 0.0, 0.0, 0.0), two = one;
  vec2 wide = vec2(1.0);
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = home + vec3(float(x), float(y), float(z));
    vec3 r = skinHash3(c);
    vec3 d = p - c - 0.5 - (r - 0.5) * 0.62;
    if (abs(dot(d, out1)) > 0.8) continue;
    float a = dot(d, flow) + 0.42;
    if (a < 0.0 || a > 1.42 || a < two.x) continue;
    float s = dot(d, side) + (r.y - 0.5) * 0.25 * a;
    float round1 = max(0.0, a - 0.6) / 0.82;
    float w = 0.62 * sqrt(max(0.0, 1.0 - round1 * round1)) * smoothstep(-0.25, 0.4, a);
    // The edge of it, barb by barb, where a barb is wider than a pixel.
    w -= 0.07 * abs(fract((a - abs(s) * 0.6) * 4.5 + r.z * 7.0) * 2.0 - 1.0) * clamp(1.2 - px * 9.0, 0.0, 1.0);
    float cover = clamp((w - abs(s)) / px + 0.5, 0.0, 1.0);
    if (cover <= 0.0) continue;
    vec4 this1 = vec4(a, s / max(w, 0.08), r.z, cover);
    if (a > one.x) { two = one; wide.y = wide.x; one = this1; wide.x = w; } else { two = this1; wide.y = w; }
  }
  float tone = 0.0, root = 0.0, edging = 0.0, left = 1.0;
  for (int i = 0; i < 2; i++) {
    vec4 f = i == 0 ? one : two;
    float w = i == 0 ? wide.x : wide.y, much = f.x < 0.0 ? 0.0 : (i == 0 ? f.w : 1.0) * left;
    left -= much;
    float t = f.x / 1.42, across = clamp(f.y, -1.0, 1.0);
    float comb = (t * 1.1 - abs(across) * 0.42) * 60.0;
    float barbs = mix(0.5 + 0.5 * sin(comb), 0.5, smoothstep(0.02, 0.05, px));
    float low = 1.0 - smoothstep(0.1, 0.66, t), shaft = 1.0 - smoothstep(0.03, 0.12, abs(across) * w / 0.62);
    tone += much * (0.8 + f.z * 0.34) * mix(1.1, 0.46, low) * (0.9 + barbs * 0.16) * (1.0 - shaft * 0.16);
    root += much * low;
    edging += much * smoothstep(0.55, 1.0, max(abs(across) * 0.96, smoothstep(0.62, 1.0, t))) * smoothstep(0.45, 0.85, t);
    skinGrad += much * (side * (-0.9 * across / max(w, 0.3)) + flow * 0.3);
  }
  tone += left * 0.3; root += left;
  skinGrad *= keep;
  // A budgerigar's, barred: where its coat is dark each feather is edged in white, as broad as that.
  float dark1 = uSkinPupil.y * (1.0 - smoothstep(0.3, 0.52, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));
  diffuseColor.rgb *= mix(0.78, tone, keep);
  if (dark1 > 0.0) {
    float e = max(abs(one.y) * 0.92, one.x / 1.42 * 1.12), w1 = fwidth(one.x) + 0.04;
    float rim = one.x < 0.0 ? 0.0 : smoothstep(0.84 - w1, 0.84 + w1, e) * smoothstep(0.4, 0.7, one.x);
    diffuseColor.rgb = mix(diffuseColor.rgb, uSkinTint * (0.8 + tone * 0.2), dark1 * mix(0.24, rim * 0.92, keep));
  }
  if (uSkinPupil.x > 0.0) {
    /* A hummingbird's: no dye in them, only thin plates that throw one colour
       back, and another as they turn. Each feather is turned its own way. */
    float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    float turn1 = facing + (one.z - 0.5) * 0.34 * keep;
    vec3 throws = 0.5 + 0.5 * cos(6.2832 * (turn1 * 0.75 + vec3(0.12, 0.3, 0.52)));
    float bright = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
    float strong = uSkinPupil.x * smoothstep(0.12, 0.4, bright - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62 + throws * bright * 0.62, strong * 0.6);
    skinRough -= strong * 0.3;
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinTint, edging * 0.34 * keep * step(0.001, dot(uSkinTint, uSkinTint)));
  skinRough += root * 0.2 * keep;
  skinLit = uSkinGlow * mix(0.14, root * root + edging * 0.1, keep);
  }
#elif SKIN_KIND == 14
  /* One feather, a part of its own: its points say how far along it they are
     (x, root to tip), how far across (y, edge to edge) and which it is (z; from
     one up, it has an eye near its tip). Its shaft, thick at the root; barbs
     that slant out to the edge, hold together in strands and part here and
     there; light along the shaft. Its edge is where its barbs end (its alpha, by
     how much of a pixel they cover: souls/birdShape.ts), never a line cut with
     scissors. */
  float t = clamp(vSkinPos.x, 0.0, 1.0), v = vSkinPos.y, id = fract(vSkinPos.z);
  float out1 = abs(v), barb = t * 1.35 - out1 * (0.13 + out1 * 0.09);
  float comb = barb * 340.0;
  float thin = smoothstep(0.7, 1.7, fwidth(comb));
  float barbs = mix(0.5 + 0.5 * sin(comb), 0.5, thin);
  float locks = skinNoise(vec3(barb * 17.0, sign(v) * 3.0 + id * 40.0, 0.0)), strands = skinNoise(vec3(barb * 58.0, sign(v) * 5.0 + id * 23.0, out1 * 1.7));
  float parted = smoothstep(0.62, 0.8, locks) * smoothstep(0.35, 0.95, out1) * smoothstep(0.12, 0.3, t);
  {
    float wide1 = max(fwidth(out1), 1e-4), near1 = clamp(1.4 - wide1 * 5.0, 0.0, 1.0), q = barb * 6.5 + id * 9.0, at1 = floor(q);
    vec3 r = skinHash3(vec3(at1, sign(v) * 2.0 + 3.0, id * 71.0));
    float deep = 0.3 + r.y * 0.6, open1 = (out1 - deep) / (1.0 - deep) * (0.03 + r.z * 0.1) * step(0.42, fract(r.z * 7.3)) * smoothstep(0.1, 0.2, t);
    float ends = (1.0 - (strands * 0.09 + locks * 0.05) * near1 - out1) / wide1, split = open1 * near1 > 0.0 ? (abs(q - at1 - 0.25 - r.x * 0.5) - open1 * near1) / max(fwidth(q), 1e-4) : 1.0;
    diffuseColor.a *= clamp(min(ends, split) + 0.5, 0.0, 1.0);
  }
  float stem = 1.0 - smoothstep(0.05 * (1.2 - t), 0.1 * (1.25 - t) + fwidth(v), out1);
  skinH = locks * 0.22 * out1 - parted * 0.3;
  // Its barbs and its shaft by what they are, not by the difference from one pixel to the next, which breaks up.
  skinGrad = vec3(cos(comb) * 7.0 * (1.0 - thin), -sign(v) * (0.4 + 2.4 * stem * (1.0 - stem)), 0.0);
  float tone = (0.9 + id * 0.16) * (0.76 + barbs * 0.14 + locks * 0.12 + strands * 0.26) * (1.0 - parted * 0.24) * mix(0.62, 1.0, smoothstep(0.0, 0.2, t));
  diffuseColor.rgb *= tone;
  // Of a hummingbird's, which throw one colour back and another as they turn, its shaft is its own colour, paler.
  float shines = step(1.5, uSkinPupil.x);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.0, 0.86, 0.6) * max(diffuseColor.r, 0.35), diffuseColor.rgb * 1.3 + 0.12, shines), stem * 0.5);
  if (shines > 0.5) {
    float bright = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    vec3 throws = 0.5 + 0.5 * cos(6.2832 * (facing * 0.8 + t * 0.45 + out1 * 0.12 + id * 0.2 + vec3(0.12, 0.32, 0.56)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.6 + throws * bright * 0.65, uSkinPupil.y);
    skinRough -= 0.2;
  }
  float ember = stem * (1.0 - t * 0.5) + smoothstep(0.6, 1.0, out1) * smoothstep(0.25, 0.9, t) * (0.35 + locks * 0.65) + pow(t, 3.0) * 0.8;
  if (vSkinPos.z >= 1.0) {
    // The eye in it: deep, a ring of gold, a heart of light.
    // (As round as it is drawn: souls/birdShape.ts, plume, says how wide the feather is there.)
    float there = (0.3 + 0.16 * sin(t * 3.14159)) * (1.0 - max(0.0, (t - 0.93) / 0.07)) + exp(-pow((t - 0.82) / 0.1, 2.0)) * 0.7;
    float r = length(vec2(t - 0.825, v * there * 0.076)) / 0.06;
    float soft = fwidth(r) + 0.04;
    float disc = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, r), inner = 1.0 - smoothstep(0.74 - soft, 0.74 + soft, r), heart = 1.0 - smoothstep(0.34 - soft, 0.34 + soft, r);
    vec3 eye = mix(uSkinTint, mix(vec3(1.0, 0.5, 0.07), uSkinGlow, shines), inner);
    // Its heart a drop, its point back along the shaft.
    float drop = length(vec2((t - 0.83) * (t < 0.83 ? 0.62 : 1.0), v * there * 0.076)) / 0.06;
    eye = mix(eye, uSkinTint * 0.6, 1.0 - smoothstep(0.36 - soft, 0.36 + soft, drop));
    diffuseColor.rgb = mix(diffuseColor.rgb, eye, disc * 0.94);
    ember = mix(ember, inner * 0.6 * (1.0 - heart * 0.8), disc);
  }
  skinRough += (1.0 - barbs) * 0.08;
  skinLit = uSkinGlow * mix(vec3(1.0), diffuseColor.rgb * 1.6, 0.6) * ember;
  if (diffuseColor.a < 0.02) discard;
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
  if (uSkinDepth > 0.0) {
    /* A reptile's, or a bird's (souls/lids.ts). Its iris is sown with grains
       and dark spots and netted with cracks, brown about the pupil, which has
       a thin bright rim; that is round in the dark and in the light a slit
       that comes to a point at both ends. The brow's shadow has an edge, and
       a little sky lies in it. */
    float px = max(fwidth(r), 1e-4), seen = clamp(1.3 - px * 9.0, 0.0, 1.0) * uSkinDepth;
    vec2 q = abs(at) / max(uSkinPupil, vec2(0.01));
    float hole = mix(length(q), q.x + q.y * q.y, smoothstep(0.85, 0.5, uSkinPupil.x / max(uSkinPupil.y, 0.01)));
    float away = (hole - 1.0) * px / max(fwidth(hole), 1e-4);
    // (Turned and stirred, or its noise shows the squares it is made on.)
    vec2 g = mat2(0.8, 0.6, -0.6, 0.8) * at;
    g += (vec2(skinNoise(vec3(g * 9.0, 4.1)), skinNoise(vec3(g * 9.0, 9.7))) - 0.5) * 0.17;
    float dust = skinNoise(vec3(g * 41.0, g.x * 7.0)) * 0.55 + skinNoise(vec3(g.yx * 21.0, g.y * 5.0)) * 0.45, spots = smoothstep(0.6, 0.76, skinNoise(vec3(g * 27.0, g.y * 13.0 + 7.3)));
    float cracks = 1.0 - smoothstep(0.0, 0.07, abs(skinNoise(vec3(g * 9.0, g.x * 3.0 + 2.9)) - 0.5));
    iris *= mix(1.0, (0.76 + dust * 0.52) * (1.0 - spots * 0.6) * (1.0 - cracks * 0.42 * smoothstep(0.2, 0.7, r)), seen);
    iris = mix(iris, uSkinTint * 0.9, smoothstep(0.3, 0.0, away) * smoothstep(0.42, 0.7, fibres) * 0.55 * uSkinDepth);
    iris += diffuseColor.rgb * 0.85 * smoothstep(-0.01, 0.015, away) * (1.0 - smoothstep(0.03, 0.03 + max(0.04, px * 1.5), away));
    iris = mix(iris, vec3(0.006, 0.005, 0.008), 1.0 - smoothstep(-px, px * 0.7, away));
    iris = mix(iris, vec3(0.03, 0.018, 0.014), smoothstep(0.96, 1.06, r));
    float brow = smoothstep(0.3, 0.52, o.y + (fibres - 0.5) * 0.08);
    iris *= 1.0 - 0.5 * brow;
    iris += vec3(0.012, 0.026, 0.048) * smoothstep(0.25, 0.7, o.y) * uSkinDepth;
    if (uSkinFlow.y != 0.0) {
      /* The third lid: from the corner by its nose, a wet fold of flesh and
         behind it a film one can see through, its shade running ahead. */
      float n = atan(o.x * uSkinFlow.y, sqrt(o.z * o.z + o.y * o.y * 0.3)), past = n - mix(0.98, -1.3, uSkinFlow.x) + o.y * o.y * mix(-0.7, 0.3, smoothstep(0.0, 0.25, uSkinFlow.x));
      float line = max(fwidth(past), 1e-4), folded = 1.0 - smoothstep(0.02, 0.3, uSkinFlow.x);
      iris *= 1.0 - 0.4 * smoothstep(-0.2, 0.0, past);
      float edge = max(folded, 1.0 - smoothstep(0.07, 0.11, past)), silk = skinNoise(vec3(o.xy * 6.0, 3.0));
      vec3 film = mix(vec3(0.17, 0.25, 0.36), vec3(0.5, 0.6, 0.72), clamp(silk * 0.5 + smoothstep(-0.6, 0.6, o.y) * 0.5, 0.0, 1.0));
      film = mix(film, uSkinGlow * (0.4 + silk * 0.3 + 0.25 * smoothstep(0.0, 0.05, past)), edge) * (1.0 - 0.45 * smoothstep(0.05, 0.08, past) * (1.0 - smoothstep(0.1, 0.16, past)) * (1.0 - folded));
      iris = mix(iris, film, smoothstep(-line, line, past) * mix(0.56 + silk * 0.2, 1.0, edge));
    }
  } else {
    float hole = length(at / max(uSkinPupil, vec2(0.01)));
    float pupil = 1.0 - smoothstep(1.0 - soft * 2.5 - 0.06, 1.0 + soft * 1.5, hole);
    iris = mix(iris, vec3(0.006, 0.005, 0.008), pupil);
    iris = mix(iris, vec3(0.03, 0.018, 0.014), smoothstep(0.96, 1.06, r));
    iris *= 1.0 - 0.5 * smoothstep(0.05, 0.75, o.y);
  }
  diffuseColor.rgb = iris * 0.75;
  skinLit = iris;
#elif SKIN_KIND == 15
  /* Lacquer, coat on coat and polished: a ground almost black, gold dust
     sunk in it, each grain tipped its own way so that it flashes as the thing
     turns. A plate of it (its points say where on it they are: x along, y
     across, z a hundred and over, which picture) has gold drawn on it as
     maki-e is: a double line round its edge, and then
       1  a wing case: ribs down it, dust thick at its outer edge, a constellation
       2  a hood: a dark blot down the middle of it, lined with gold
       3  a plain plate: its edge alone. */
  vec3 toward = normalize(vViewPosition);
  float facing = abs(dot(normalize(vNormal), toward));
  float gilt = 0.0, star = 0.0, dust = 0.05;
  vec3 grain = p;
  if (vSkinPos.z > 50.0) {
    float t = vSkinPos.x, v = vSkinPos.y, id = fract(vSkinPos.z), which = floor(vSkinPos.z / 100.0 + 0.001);
    grain = vec3(t * 2.4, v * 0.5, id * 9.0) * 30.0;
    if (which < 1.5) {
      float e = min(1.0 - abs(v), min(t, 1.0 - t) * 4.8);
      gilt = max(skinLine(e - 0.1, 0.034), skinLine(e - 0.2, 0.011) * 0.9);
      for (int k = 0; k < 3; k++) {
        float at = (-0.4 + 0.42 * float(k)) * (1.0 - 0.55 * t * t);
        gilt = max(gilt, skinLine(v - at, 0.013) * smoothstep(0.07, 0.1, t) * (1.0 - smoothstep(0.6, 0.86 - abs(float(k) - 1.0) * 0.12, t)) * 0.75);
      }
      vec2 sky = skinStars(vec2(t * 4.8, v), id, 4.8);
      star = max(sky.x * 0.75, sky.y);
      dust = 0.06 + 0.6 * pow(1.0 - clamp(e * 1.15, 0.0, 1.0), 2.0) + 0.2 * t * t;
    } else if (which < 2.5) {
      vec2 at = vec2(sin(v * 3.14159), cos(v * 3.14159)) * t;
      float blot = abs(at.x) * (1.0 + 0.5 * at.y) - 0.15 - 0.09 * smoothstep(0.25, 0.0, abs(at.y - 0.1)) + smoothstep(0.35, 0.78, abs(at.y + 0.05)) * 0.2;
      float px = max(fwidth(blot), 1e-4);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.008, 0.012, 0.026), clamp(0.5 - blot / px, 0.0, 1.0));
      gilt = max(max(skinLine(blot, 0.012), skinLine(1.0 - t - 0.045, 0.022)), skinLine(1.0 - t - 0.1, 0.006));
      dust = 0.03 + 0.35 * pow(t, 4.0);
    } else {
      float e = min(1.0 - t, 1.0);
      gilt = max(skinLine(e - 0.13, 0.05), skinLine(e - 0.26, 0.014) * 0.8);
      dust = 0.04 + 0.4 * pow(t, 3.0);
    }
  }
  // The dust: a grain in so many of its cells, whole inside its own.
  float small = clamp(length(fwidth(grain)) * 1.6 - 0.5, 0.0, 1.0);
  vec3 cell = skinHash3(floor(grain) + 3.0);
  float speck = step(cell.x, dust) * (1.0 - smoothstep(0.16, 0.3, length(fract(grain) - 0.35 - 0.3 * cell.yzx)));
  speck = mix(speck, dust * 0.16, small);
  float tip = pow(abs(dot(normalize(cell - 0.5 + 1e-4), toward)), 3.0);
  float gold = max(gilt, speck * (0.35 + tip * 0.9));
  // Deep where it is looked straight into, a breath of blue where the look skims it.
  diffuseColor.rgb *= 0.7 + 0.5 * facing;
  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinTint, clamp(gold, 0.0, 1.0));
  skinMetal = clamp(gold, 0.0, 1.0) * 0.8;
  skinRough = clamp(gold, 0.0, 1.0) * 0.2;
  skinLit = uSkinGlow * star + uSkinTint * speck * tip * 0.35 + vec3(0.02, 0.055, 0.14) * pow(1.0 - facing, 3.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinGlow, clamp(star, 0.0, 1.0) * 0.8);
#elif SKIN_KIND == 16
  /* An insect's wing, clear as gauze: a few long veins fanned from its root,
     and between them a net of uneven cells, as a real one's is, each a film
     of its own colours; its front edge a thick vein with a dark mark near its
     tip; a star where three of the net's threads meet. */
  float t = vSkinPos.x, v = vSkinPos.y, id = fract(vSkinPos.z);
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float bow = v + 0.1 * sin(t * 3.4 + 0.4) * (1.0 - v * v);
  // How wide the wing is here, so the net's cells are as long as they are wide.
  float wide = 0.28 + 0.72 * smoothstep(0.0, 0.5, t);
  vec2 at = vec2(t * 11.0, (bow + 1.0) * 2.9 * wide + 20.0), cell2 = floor(at), part2 = at - cell2;
  float d1 = 9.0, d2 = 9.0, d3 = 9.0;
  vec2 id1 = vec2(0.0), id2 = vec2(0.0), id3 = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell2 + vec2(float(i), float(j));
    vec3 h = skinHash3(vec3(c, id * 13.0 + 2.0));
    // Every other row stands half a cell along, so most cells have six sides.
    vec2 r = vec2(float(i), float(j)) + 0.5 + (h.xy - 0.5) * 0.46 + vec2(mod(c.y, 2.0) * 0.5 - 0.25, 0.0) - part2;
    float d = length(r);
    if (d < d1) { d3 = d2; id3 = id2; d2 = d1; id2 = id1; d1 = d; id1 = c; }
    else if (d < d2) { d3 = d2; id3 = id2; d2 = d; id2 = c; }
    else if (d < d3) { d3 = d; id3 = c; }
  }
  float fade = smoothstep(0.08, 0.2, t);
  float edge = min(1.0 - abs(v), (1.0 - t) * 4.0);
  float lane = (bow + 1.0) * 2.0, beside = abs(fract(lane) - 0.5);
  float vein = max(skinLine(0.5 - beside, 0.075 * (1.25 - t)) * (1.0 - smoothstep(0.55, 0.85, t)), skinLine(d2 - d1, 0.05) * fade * 0.85);
  vein = max(vein, max(skinLine(edge, 0.035), step(0.0, v) * skinLine(1.0 - v, 0.11 * (1.2 - t))));
  vec3 own = skinHash3(vec3(id1, id * 17.0 + 1.0));
  // The film: what colour it throws back goes by how thick it is and how it is looked through.
  float thick = own.x * 0.42 + facing * 1.5 + t * 0.6;
  vec3 film = 0.55 + 0.45 * cos(6.2832 * (thick + vec3(0.0, 0.33, 0.67)));
  // On a dark wing they are a night sky's colours, not a soap bubble's.
  float day = smoothstep(0.02, 0.5, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
  diffuseColor.rgb = mix(diffuseColor.rgb, film * mix(0.12, 1.0, day) + diffuseColor.rgb * (1.0 - day), 0.22 + 0.25 * (1.0 - facing));
  float mark = smoothstep(0.02, 0.05, v - 0.72) * smoothstep(0.66, 0.69, t) * (1.0 - smoothstep(0.78, 0.81, t));
  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinTint, max(vein, mark * 0.9));
  // Stars: which one it is goes by the three cells round it.
  vec3 which = skinHash3(vec3(id1 + id2 + id3, id * 29.0 + 5.0));
  float d = d3 - d1, big = 0.05 + which.y * 0.07, lit = step(which.x, 0.2) * fade, grainy = fwidth(d);
  float star = (clamp((big - d) / max(grainy, 1e-4) + 0.5, 0.0, 1.0) + exp(-d * d / (big * big * 7.0)) * 0.42 * (1.0 - smoothstep(0.12, 0.34, d))) * lit;
  star *= 1.0 - smoothstep(0.25, 0.6, length(fwidth(at)));
  diffuseColor.a = clamp(diffuseColor.a * (0.75 + own.y * 0.5 + (1.0 - facing) * 0.6) + vein * 0.85 + mark * 0.8 + star, 0.0, 1.0);
  skinMetal = vein * 0.6;
  skinRough = vein * 0.2;
  skinLit = uSkinGlow * (star * 1.3 + vein * 0.12 * fade) + film * mix(0.015, 0.05, day);
#elif SKIN_KIND == 17
  /* A lamp of flesh, as a firefly's tail is: pale lobes packed under a clear
     skin, their light thickest where it is looked straight into, the colour
     deep at its edges; looked through, the lobes further in slide behind the
     near ones. Motes of light may swim in it. */
  vec3 facet, seen;
  vec3 look = skinLook(-vViewPosition, facet, seen);
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  vec3 near1 = skinCells(p), far1 = skinCells(p * 0.72 + look * 1.6 + 9.0);
  float lobes = smoothstep(0.0, 0.42, near1.y - near1.x) * 0.55 + smoothstep(0.0, 0.5, far1.y - far1.x) * 0.45;
  lobes = mix(lobes, 0.62, fine);
  float core = pow(facing, 1.25) * (0.62 + lobes * 0.5);
  vec3 lamp = mix(uSkinTint, diffuseColor.rgb, smoothstep(0.1, 0.78, core));
  lamp = mix(lamp, vec3(1.0, 1.0, 0.72), smoothstep(0.8, 1.14, core) * 0.6);
  for (int i = 0; i < 3; i++) {
    vec3 q = (p * 0.6 + look * (0.8 + float(i) * 1.1)) * (1.0 + float(i) * 0.3) + float(i) * 11.0;
    vec3 r = skinHash3(floor(q));
    float d = length(fract(q) - 0.3 - 0.4 * r);
    lamp += vec3(1.0, 1.0, 0.8) * step(r.x, uSkinDepth) * (1.0 - smoothstep(0.03, 0.16, d)) * (1.0 - float(i) * 0.25) * keep;
  }
  diffuseColor.rgb = lamp * 0.5;
  skinLit = lamp;
#elif SKIN_KIND == 18
  /* A fish's scales: each a round plate of its own, lying over the root of the
     next the way its coat runs there (furFlow), as plumage does. Each has the
     fine rings it grew by, a thin bright edge, the shadow of the one before
     across its root, and its own tilt, so that a few flash at a time. White
     patches end along the edges of scales, as a koi's do. Light of its own
     may come up from between them. */
  vec3 out1 = normalize(vSkinOut);
  vec3 flow = dot(vSkinFlow, vSkinFlow) > 1e-4 ? vSkinFlow : uSkinFlow;
  // A head has none: there its flow is a quarter as long.
  float bald = 1.0 - smoothstep(0.36, 0.82, length(flow));
  flow = normalize(flow - out1 * dot(flow, out1) + 1e-5);
  vec3 side = cross(out1, flow);
  vec3 home = floor(p);
  float px = max(length(fwidth(p)) * 0.6, 0.012);
  vec4 one = vec4(-9.0, 0.0, 0.0, 0.0), two = one;
  vec3 at1 = vec3(0.0), at2 = vec3(0.0);
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = home + vec3(float(x), float(y), float(z));
    vec3 r = skinHash3(c);
    vec3 mid = c + 0.5 + (r - 0.5) * 0.44, d = p - mid;
    if (abs(dot(d, out1)) > 0.8) continue;
    float a = dot(d, flow);
    if (a < -0.86 || a > 0.86 || a < two.x) continue;
    float s = dot(d, side), e = a > 0.0 ? length(vec2(a * 0.94, s)) : abs(s) + a * a * 0.2;
    float cover = clamp((0.78 - e) / px + 0.5, 0.0, 1.0);
    if (cover <= 0.0) continue;
    vec4 this1 = vec4(a, s, r.z, cover);
    if (a > one.x) { two = one; at2 = at1; one = this1; at1 = mid; } else { two = this1; at2 = mid; }
  }
  vec3 coat = vec3(0.0);
  float left = 1.0, deep = 0.0, flash = 0.0;
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  for (int i = 0; i < 2; i++) {
    vec4 f = i == 0 ? one : two;
    vec3 mid = i == 0 ? at1 : at2;
    float much = f.x < -8.0 ? 0.0 : (i == 0 ? f.w : 1.0) * left;
    left -= much;
    float e = f.x > 0.0 ? length(vec2(f.x * 0.94, f.y)) : abs(f.y);
    float root = 1.0 - smoothstep(-0.5, 0.2, f.x);
    float rings = mix(0.5 + 0.5 * sin(length(vec2(f.x + 0.5, f.y)) * 46.0), 0.5, smoothstep(0.012, 0.035, px));
    float lip = smoothstep(0.6, 0.72, e) * smoothstep(-0.1, 0.3, f.x);
    float patched = uSkinPupil.x > 0.0 ? step(1.0 - uSkinPupil.x, skinNoise(mid * 0.16 + uSkinPupil.y * 17.0) * 0.8 + skinNoise(mid * 0.34 + 3.0) * 0.2) : 0.0;
    vec3 own = mix(diffuseColor.rgb, uSkinTint * (0.4 + 0.6 * max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))), patched);
    // Gold under the colour: warmer and lighter toward its edge, deep at its root.
    own *= (0.84 + f.z * 0.26) * mix(1.12, 0.5, root) * (0.95 + rings * 0.08);
    own = mix(own, own * 1.25 + vec3(0.1, 0.09, 0.07), lip * 0.65);
    coat += own * much;
    deep += much * root * root;
    // Each lies at its own slant: the light finds them one after another.
    vec2 slant = vec2(fract(f.z * 7.13) - 0.5, fract(f.z * 13.7) - 0.5);
    skinGrad += much * (side * (slant.x * 0.34 - f.y * 0.46) + flow * (0.3 + slant.y * 0.28 - lip * 0.8));
    flash += much * pow(max(0.0, 1.0 - abs(facing - 0.35 - f.z * 0.6) * 5.0), 2.0) * (1.0 - root);
  }
  coat += left * diffuseColor.rgb * 0.34; deep += left;
  // Its bare skin: as smooth as wax, freckled a little with gold, patched as the rest of it is.
  float worn = uSkinPupil.x > 0.0 ? smoothstep(-0.03, 0.03, skinNoise(p * 0.16 + uSkinPupil.y * 17.0) * 0.8 + skinNoise(p * 0.34 + 3.0) * 0.2 - 1.0 + uSkinPupil.x) : 0.0;
  vec3 wax = mix(diffuseColor.rgb, uSkinTint * (0.4 + 0.6 * max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))), worn);
  wax *= 0.94 + 0.1 * skinNoise(p * 0.5 + 9.0) + 0.05 * smoothstep(0.62, 0.8, skinNoise(p * 3.4));
  coat = mix(coat, wax, bald);
  deep *= 1.0 - bald; flash *= 1.0 - bald;
  skinGrad *= keep * (1.0 - bald);
  vec3 sheen = 0.5 + 0.5 * cos(6.2832 * (facing * 1.1 + one.z * 0.3 + vec3(0.02, 0.2, 0.42)));
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, wax, 0.5) * 0.9, coat, max(keep, bald));
  skinRough = (deep * 0.2 - flash * 0.1) * keep;
  skinLit = uSkinGlow * mix(0.12, deep, keep) + sheen * flash * 0.16 * keep;
#elif SKIN_KIND == 19
  /* Ice, or glass the sea has rolled (uSkinDepth). Clear: the look bent in at
     the facet it meets, its own planes flashing as it turns, white veils of
     old cracks, beads of air frozen in strings, deep blue where the look goes
     straight in, frost along what it only skims. Rolled: its face fogged and
     finely pitted, the light in it soft and even, brightest at its edges. */
  vec3 facet, seen;
  vec3 look = skinLook(-vViewPosition, facet, seen);
#ifndef FLAT_SHADED
  seen = normalize(vNormal);
  seen *= dot(seen, vViewPosition) < 0.0 ? -1.0 : 1.0;
#endif
  vec3 into = refract(look, facet, 0.76);
  float facing = clamp(dot(seen, normalize(vViewPosition)), 0.0, 1.0);
  float lit = 0.5 + 0.5 * dot(seen, vec3(0.42, 0.66, 0.2));
  lit = mix(lit, abs(fract(dot(into, vec3(1.7, 2.3, 1.1))) * 2.0 - 1.0), 0.24 * (1.0 - uSkinDepth));
  vec3 cell = gemPlanes(p * 0.8 + into * 1.0);
  vec3 plane = normalize(skinHash3(vec3(cell.z * 91.7 + 1.0, cell.z * 37.1 + 5.0, 2.0)) - 0.5);
  float flash = smoothstep(0.5, 0.98, abs(dot(plane, into)));
  vec3 under = p * 0.5 + into * 0.7;
  float sheet1 = abs(skinNoise(under * 1.5) - 0.5), veil = (1.0 - smoothstep(0.0, 0.07, sheet1)) * smoothstep(0.42, 0.7, skinNoise(under * 0.7 + 5.0));
  vec3 q = p * 1.5 + into * 0.9, h = skinHash3(floor(q));
  float d = length(fract(q) - 0.35 - h * 0.3), big = 0.06 + h.y * 0.12;
  float air = step(h.x, 0.2) * (1.0 - smoothstep(big * 0.8, big, d)) * (0.35 + 0.65 * smoothstep(big * 0.3, big * 0.8, d));
  lit += (flash * 0.34 - 0.1) * keep * (1.0 - uSkinDepth * 0.8);
  float grain = mix(skinNoise(p * 7.0) * 0.6 + skinNoise(p * 17.0) * 0.4, 0.5, clamp(length(fwidth(p)) * 14.0 - 0.6, 0.0, 1.0));
  float skim = pow(1.0 - facing, 2.2);
  float frost = clamp(uSkinDepth * (0.5 + grain * 0.5) + skim * (0.35 + grain * 0.4), 0.0, 1.0);
  vec3 bright = diffuseColor.rgb;
  vec3 inside = mix(uSkinTint, bright, smoothstep(0.12, 0.86, lit));
  inside = mix(inside, vec3(0.94, 0.985, 1.0), clamp(veil * 0.5 + air * 0.6, 0.0, 1.0) * keep * (1.0 - uSkinDepth * 0.7));
  // Fogged: the light is spread all through it.
  vec3 soft = mix(mix(uSkinTint, bright, smoothstep(0.1, 0.95, lit * 0.9 + skim * 0.5)), vec3(1.0), 0.02 + skim * 0.5 + grain * 0.07);
  inside = mix(inside, soft, frost * 0.85);
  skinLit = inside * 0.34;
  diffuseColor.rgb = inside * 0.52;
  skinRough = frost * 0.5;
#elif SKIN_KIND == 20
  /* A fin: soft rays fanned from its root, each forking once and again on its
     way out, jointed like bamboo; between them silk, thinner toward the edge,
     which is worn into shallow scallops; a film of colours on it where it is
     only skimmed. Its points say how far out they are (x), how far across
     (y, edge to edge), how many rays it has and which fin it is (z). */
  float t = clamp(vSkinPos.x, 0.0, 1.0), v = vSkinPos.y, id = fract(vSkinPos.z), rays = floor(vSkinPos.z);
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float lane = (v * 0.5 + 0.5) * rays, k = floor(lane), off = lane - k - 0.5;
  vec3 own = skinHash3(vec3(k + 1.0, id * 57.0, 3.0));
  float from = 0.3 + own.x * 0.2;
  float apart = 0.25 * smoothstep(from, 1.1, t), again = 0.125 * smoothstep(0.62 + own.y * 0.12, 1.12, t);
  float d = abs(abs(abs(off) - apart) - again);
  float wide = 0.1 * (1.25 - t * 0.95) * smoothstep(-0.05, 0.12, t);
  float ray = skinLine(d, wide), body = 1.0 - smoothstep(wide * 0.6, wide * 3.2, d);
  float joint = mix(0.5 + 0.5 * cos(t * 150.0 + own.z * 6.0), 0.5, clamp(fwidth(t) * 60.0 - 0.4, 0.0, 1.0));
  // Worn back between its rays at the edge, a nick here and there.
  float far = 1.0 - (0.035 + own.z * 0.03) * smoothstep(0.02, 0.2, d) - 0.02 * skinNoise(vec3(v * 30.0, id * 9.0, 0.0));
  float cut = clamp((far - t) / max(fwidth(t), 1e-4) + 0.5, 0.0, 1.0);
  float folds = 0.5 + 0.5 * sin(lane * 1.9 + t * 3.0 + id * 20.0);
  vec3 film = 0.5 + 0.5 * cos(6.2832 * (facing * 1.5 + t * 0.7 + v * 0.35 + id + vec3(0.0, 0.3, 0.62)));
  vec3 silk = diffuseColor.rgb * (0.86 + folds * 0.22) * (1.0 + (1.0 - t) * 0.06);
  silk = mix(silk, silk * 0.7 + film * 0.34, 0.16 + 0.34 * (1.0 - facing));
  vec3 bone = mix(diffuseColor.rgb * 0.8, uSkinTint, 0.55) * (0.9 + joint * 0.16);
  diffuseColor.rgb = mix(silk * (1.0 - body * 0.12), bone, ray * 0.8);
  float thin = mix(1.0, 0.62, smoothstep(0.15, 1.0, t));
  diffuseColor.a = clamp(diffuseColor.a * thin * (0.82 + folds * 0.16 + (1.0 - facing) * 0.4) + ray * 0.4, 0.0, 1.0) * cut;
  skinRough = -ray * 0.05;
  skinLit = uSkinGlow * (ray * (0.3 + t * 0.5) + pow(t, 4.0) * 0.5) + diffuseColor.rgb * (0.1 + 0.12 * folds);
#elif SKIN_KIND == 21
  /* Jelly: clear where it is looked straight through, bright where the look
     skims it. Drawn on it, as its points say (x along, y across, z which):
       1  a bell: canals run down it and branch into a net near its rim,
          freckles on its crown, a row of small lights at its edge
       2  a frill: a rib down it, its ruffled edges bright, spots strung along
       0  nothing: water, a bubble, a thread. */
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float skim = pow(1.0 - facing, 1.7);
  float which = floor(vSkinPos.z / 100.0 + 0.001), id = fract(vSkinPos.z);
  float line = 0.0, spark = 0.0, t = clamp(vSkinPos.x, 0.0, 1.0), v = vSkinPos.y;
  if (which < 0.5) t = 0.4;
  if (which > 0.5 && which < 1.5) {
    float lane = (v * 0.5 + 0.5) * 16.0, k = floor(lane), off = lane - k - 0.5;
    float wander1 = (skinNoise(vec3(t * 9.0, k * 3.0, id * 9.0)) - 0.5) * 0.24 * t;
    line = skinLine(off + wander1, 0.05 + 0.03 * t) * smoothstep(0.1, 0.22, t);
    // They branch, and the branches meet, in the last third.
    vec2 net = vec2(lane * 2.0, t * 15.0);
    float web = abs(skinNoise(vec3(net, id * 7.0)) - 0.5);
    line = max(line, (1.0 - smoothstep(0.0, 0.05 + fwidth(web), web)) * smoothstep(0.58, 0.8, t) * 0.6);
    line = max(line, skinLine(t - 0.955, 0.012) * 0.8);
    // Freckles on its crown, and the lights at its edge.
    vec2 spot = vec2(lane * (0.5 + t * 1.4), t * 17.0 + 3.0), s1 = floor(spot);
    vec3 r = skinHash3(vec3(s1, id * 3.0 + 1.0));
    spark = step(r.z, 0.4) * (1.0 - smoothstep(0.1 + r.x * 0.12, 0.16 + r.x * 0.14, length(fract(spot) - 0.3 - 0.4 * r.xy))) * (1.0 - smoothstep(0.55, 0.85, t)) * 0.5;
    float lamp = length(vec2(off * 1.0, (t - 0.955) * 7.5));
    spark = max(spark, 1.0 - smoothstep(0.1, 0.2, lamp)) + exp(-lamp * lamp * 14.0) * 0.5 * smoothstep(0.85, 0.95, t);
  } else if (which > 1.5) {
    float edge1 = smoothstep(0.55, 1.0, abs(v));
    line = max(skinLine(v, 0.05) * 0.7, edge1 * (0.55 + 0.45 * skinNoise(vec3(t * 60.0, v * 2.0, id * 5.0))));
    float beadAt = fract(t * 13.0 + id) - 0.5;
    spark = (1.0 - smoothstep(0.04, 0.1, length(vec2(beadAt * 0.45, v * 0.36)))) * 0.8;
  }
  vec3 film = 0.5 + 0.5 * cos(6.2832 * (facing * 1.25 + t * 0.35 + id + vec3(0.0, 0.3, 0.6)));
  vec3 own = mix(diffuseColor.rgb, uSkinTint, smoothstep(0.35, 1.0, t) * 0.75);
  own = mix(own, film * mix(vec3(1.0), own, 0.5), 0.08 + skim * 0.2);
  own = mix(own, uSkinTint, line * 0.8);
  own *= 1.0 - skim * 0.16;
  diffuseColor.rgb = mix(own, vec3(1.0), spark * 0.5);
  diffuseColor.a = clamp(diffuseColor.a * (0.5 + skim * 1.5) + line * 0.42 + spark * 0.6, 0.0, 0.97);
  skinLit = own * (0.1 + skim * 0.22) + uSkinGlow * (line * 0.3 + spark * 1.3 + skim * 0.18);
#elif SKIN_KIND == 22
  /* Wet, soft flesh: an octopus's, an axolotl's. Light goes a little way into
     it, so its edges are warm and bright; it is clouded, lighter and darker;
     in it sacs of colour, each a round spot of its own size, dark in the
     middle; a few of them in rings that may shine. Under a film of slime. */
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float cloud = skinNoise(p * 0.22 + 3.0) * 0.65 + skinNoise(p * 0.6) * 0.35;
  float lumps = skinNoise(p * 1.1) * 0.6 + skinNoise(p * 2.7) * 0.4;
  vec2 c = skinSacs(p * 1.25);
  float most = uSkinPupil.x, big = (0.1 + fract(c.y * 17.3) * 0.26) * step(fract(c.y * 7.7), most);
  float soft = fwidth(c.x) + 0.05;
  float sac = big > 0.0 ? 1.0 - smoothstep(big - soft, big + soft, c.x) : 0.0;
  float fineSacs = smoothstep(0.66, 0.8, skinNoise(p * 4.6 + 11.0)) * most;
  skinH = (lumps * 0.8 - sac * 0.12) * keep;
  vec3 flesh = diffuseColor.rgb * (0.82 + cloud * 0.3);
  flesh = mix(flesh, uSkinTint, (sac * 0.5 + fineSacs * 0.24) * mix(0.35, 1.0, keep));
  float ring = 0.0, halo = 0.0;
  if (uSkinPupil.y > 0.0) {
    vec2 g = skinSacs(p * 0.3 + 5.0);
    // None on a face (bare).
    float bald = dot(vSkinFlow, vSkinFlow) > 1e-4 ? 1.0 - smoothstep(0.4, 0.95, length(vSkinFlow)) : 0.0;
    float has = step(fract(g.y * 5.3), uSkinPupil.y) * (1.0 - bald), r1 = 0.2 + fract(g.y * 3.1) * 0.12, w = fwidth(g.x) + 0.02;
    ring = has * (1.0 - smoothstep(0.025, 0.035 + w, abs(g.x - r1)));
    halo = has * (exp(-pow((g.x - r1) / 0.09, 2.0)) * 0.5 + (1.0 - smoothstep(0.02, 0.06 + w, g.x)) * 0.8);
    flesh = mix(flesh, uSkinTint * 0.7, has * (1.0 - smoothstep(r1, r1 + 0.2, g.x)) * 0.5);
    flesh = mix(flesh, uSkinGlow, ring * 0.7);
  }
  float edge1 = pow(1.0 - facing, 2.0);
  // The blood in it: redder where it is thin.
  flesh = mix(flesh, flesh * vec3(1.16, 0.94, 0.95) + vec3(0.05, 0.01, 0.015), edge1);
  diffuseColor.rgb = flesh;
  skinRough = (lumps - 0.5) * 0.1 * keep;
  skinLit = flesh * (0.05 + edge1 * 0.22) + uSkinGlow * (ring + halo * 0.5);
#elif SKIN_KIND == 23
  /* Jade, carved as thin as a leaf: clouds in it, paler veils between them,
     light soaking in at its edges. On a leaf of it (its points say where: x
     root to tip, y edge to edge, z which picture) its veins are laid in gold:
       1  a leaf: a rib down it, side veins bowed toward its tip, a net between
       2  a petal: veins fanned from its root, each forking, no gold but its edge
       3  a scale of armour: its edge lined twice, its grain running out to it */
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float skim = pow(1.0 - facing, 1.8);
  vec3 q = p;
  float gilt = 0.0, sap = 0.0, dark = 0.0, t = 0.5, pale = 0.0;
  if (vSkinPos.z > 50.0) {
    float v = vSkinPos.y, away = abs(v), id = fract(vSkinPos.z), which = floor(vSkinPos.z / 100.0 + 0.001);
    t = clamp(vSkinPos.x, 0.0, 1.0);
    q = vec3(t * 5.5, v * 1.7, id * 23.0);
    if (which < 1.5) {
      float rib = 0.07 * (1.35 - t);
      float lane = (t - away * 0.17 - away * away * 0.07) * 8.0 + (v > 0.0 ? 0.5 : 0.0), off = fract(lane) - 0.5;
      float side1 = skinLine(off, 0.05 * (1.2 - away)) * smoothstep(1.0, 0.82, away) * smoothstep(0.0, 0.05, t);
      // Fine veins across from one side vein to the next, bent a little, each lane's in its own places.
      float rung = away * 9.0 + skinNoise(vec3(lane * 1.7, away * 4.0, id * 9.0)) * 1.4 + floor(lane) * 0.37;
      float net = skinLine(fract(rung) - 0.5, 0.05) * clamp(1.2 - fwidth(rung) * 4.0, 0.0, 1.0);
      gilt = max(skinLine(v, rib), side1 * 0.85);
      gilt = max(gilt, skinLine(1.0 - away - 0.035, 0.035));
      sap = exp(-pow(off / 0.16, 2.0)) * 0.5 + exp(-pow(v / 0.16, 2.0)) * 0.8 + net * 0.35;
      // The flesh between two veins swells a little, and is darker along them.
      dark = exp(-pow((abs(off) - 0.14) / 0.1, 2.0)) * 0.16 + exp(-pow((away - rib - 0.07) / 0.06, 2.0)) * 0.18;
      pale = net * 0.16;
    } else if (which < 2.5) {
      float lane = v * 4.0 + 0.5, off = fract(lane) - 0.5, fork = 0.25 * smoothstep(0.3, 1.05, t);
      float d = abs(abs(off) - fork), thin = 0.03 * (1.5 - t);
      float vein = (1.0 - smoothstep(thin, thin + 0.05 + fwidth(off), d)) * smoothstep(0.0, 0.1, t);
      dark = vein * 0.26 * (1.0 - t * 0.5);
      sap = vein * 0.25 + (1.0 - smoothstep(0.0, 0.4, t)) * 0.7;
      pale = smoothstep(0.75, 1.0, t) * 0.1;
      gilt = max(skinLine(1.0 - away - 0.03, 0.03), skinLine(1.0 - t - 0.012, 0.014)) * 0.9;
    } else {
      float e = min(1.0 - t, (1.0 - away) * 0.55);
      gilt = max(skinLine(e - 0.035, 0.032), skinLine(e - 0.13, 0.01) * 0.8);
      float grain = fract(v * 5.0 + skinNoise(vec3(t * 3.0, v * 2.0, id * 5.0)) * 0.7) - 0.5;
      dark = exp(-pow(grain / 0.16, 2.0)) * 0.12 * smoothstep(0.1, 0.5, t);
      sap = smoothstep(0.35, 0.0, e) * 0.35;
    }
  }
  float clouds = skinNoise(q * 0.7 + 2.0) * 0.6 + skinNoise(q * 1.9 + 7.0) * 0.4;
  float veil = smoothstep(0.52, 0.86, skinNoise(q * vec3(0.9, 1.5, 0.9) + 13.0));
  vec3 jade = diffuseColor.rgb * (0.62 + clouds * 0.62) * (1.0 - dark);
  jade = mix(jade, diffuseColor.rgb * 1.2 + 0.1, (veil * 0.38 + pale + skim * 0.16));
  float metal = gilt * uSkinDepth;
  diffuseColor.rgb = mix(jade, uSkinTint, metal);
  skinMetal = metal * 0.85;
  skinRough = metal * 0.1;
  // It soaks the light up, and gives it back along its veins.
  skinLit = jade * (0.12 + skim * 0.16 + clouds * 0.1) * (1.0 - metal) + uSkinGlow * (sap * 0.42 + skim * 0.12) * (1.0 - metal * 0.6);
#elif SKIN_KIND == 24
  /* A butterfly's wing as a window of stained glass: its points say how far
     from the root they are (x), where between its front edge and its back one
     (y, -1 to 1), how many veins it has and which wing it is (z; from a
     hundred up, a rose window is set in it). Leads run along its veins; long
     panes near the root, shorter ones further out, and along its edge a dark
     band, a pearl of light in each of its cells. The glass is uneven: it
     streaks, it is thick and dark by its leads, and the day comes through. */
  float t = clamp(vSkinPos.x, 0.0, 1.0), u = vSkinPos.y * 0.5 + 0.5, z1 = vSkinPos.z, rose = step(100.0, z1);
  z1 = mod(z1, 100.0);
  float id = fract(z1), lanes = floor(z1), facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float bent = clamp(u + 0.1 * u * (1.0 - u) * sin(t * 5.0 + id * 9.0), 0.0, 0.9999);
  float lane = bent * lanes, k = floor(lane), off = lane - k, wide3 = floor(k / 3.0);
  vec3 own3 = skinHash3(vec3(wide3 + 1.0, id * 57.0, 3.0)), own1 = skinHash3(vec3(k + 1.0, id * 31.0, 8.0));
  float b1 = 0.42 + (own3.x - 0.5) * 0.12, b2 = 0.66 + (own1.x - 0.5) * 0.12, b3 = 0.875;
  // How far it is across to the nearest lead and along to the next, in spans of the wing.
  float broad = 0.17 * t * 8.0 / lanes, across1, along1;
  vec3 cell;
  if (t < b1) { float w = lane / 3.0 - wide3, last = min(3.0, lanes - wide3 * 3.0) / 3.0; across1 = min(w, last - w) * 3.0 * broad; along1 = b1 - t; cell = vec3(wide3, 0.0, 0.26); }
  else { across1 = min(off, 1.0 - off) * broad; if (t < b2) { along1 = min(t - b1, b2 - t); cell = vec3(k, 1.0, 0.54); } else if (t < b3) { along1 = min(t - b2, b3 - t); cell = vec3(k, 2.0, 0.76); } else { along1 = min(t - b3, 1.0 - t); cell = vec3(k, 3.0, 0.94); } }
  float d = min(across1, along1);
  vec3 own = skinHash3(vec3(cell.xy + 2.0, id * 41.0 + 1.0));
  vec3 glass = diffuseColor.rgb * (0.72 + own.x * 0.56);
  glass = mix(glass, uSkinTint * (0.8 + own.y * 0.35), step(0.74, own.z) * 0.85);
  glass = mix(glass, glass.brg, (own.y - 0.4) * 0.26);
  float band = step(2.5, cell.y), pearl = 0.0;
  if (band > 0.5) {
    vec2 c = vec2((off - 0.5) * broad, t - (b3 + 1.0) * 0.5 + 0.004);
    float r = length(c * vec2(1.0, 1.15)), px = fwidth(r);
    pearl = clamp((0.034 - r) / max(px, 1e-4) + 0.5, 0.0, 1.0);
    glass = mix(diffuseColor.rgb * vec3(0.1, 0.14, 0.2) + vec3(0.012, 0.02, 0.05), uSkinGlow, pearl);
    d = min(d, abs(r - 0.037));
  }
  if (rose > 0.5) {
    // A rose window: a round of eight petals about a heart of light.
    vec2 c = vec2((t - 0.585) * 1.0, (u - 0.46) * 1.32 * t);
    float r = length(c), R = 0.152;
    if (r < R + 0.012) {
      float a = atan(c.y, c.x) / 6.2832 * 8.0, n = floor(a), in1 = (fract(a) - 0.5) / 8.0 * 6.2832;
      float spoke = r * abs(sin(0.3927 - abs(in1)));
      float petal = length(vec2(r * cos(in1) - R * 0.66, r * sin(in1))) - R * 0.25;
      d = min(min(abs(r - R), abs(r - R * 0.3)), r < R * 0.3 ? 1.0 : min(spoke + 0.003, abs(petal) + 0.002));
      vec3 outer = mix(uSkinTint, diffuseColor.rgb * 1.2, step(0.5, fract(n * 0.5) + 0.01));
      glass = r < R * 0.3 ? uSkinGlow : (petal < 0.0 ? outer : glass * 0.55 + vec3(0.02, 0.05, 0.16));
      if (r > R) glass = diffuseColor.rgb * 0.3;
      pearl = r < R * 0.3 ? 1.0 : 0.0; band = 0.0;
    }
  }
  float px = max(fwidth(d), 1e-5);
  px = min(px, 0.02);
  float lead = clamp((0.0085 - d) / px + 0.5, 0.0, 1.0) * min(1.0, 0.02 / px + 0.35), gold1 = clamp((0.0028 - d) / px + 0.5, 0.0, 1.0) * min(1.0, 0.008 / px);
  float thick = smoothstep(0.004, 0.05, d);
  float streak = skinNoise(vec3(t * 9.0 + own.x * 20.0, u * 22.0 + own.y * 20.0, id * 7.0)) * 0.6 + skinNoise(vec3(t * 26.0, u * 46.0 + own.x * 9.0, 3.0)) * 0.4;
  float through = mix(0.42, 1.0, thick) * (0.76 + streak * 0.48);
  glass *= mix(through, 1.0, pearl);
  vec3 film = 0.5 + 0.5 * cos(6.2832 * (facing * 1.1 + own.x * 0.4 + t * 0.5 + vec3(0.0, 0.32, 0.64)));
  glass = mix(glass, glass * 0.75 + film * 0.22, 0.1 + 0.3 * (1.0 - facing));
  diffuseColor.rgb = mix(mix(glass * 0.8, vec3(0.028, 0.02, 0.024), lead), vec3(0.86, 0.62, 0.26), gold1 * 0.85);
  diffuseColor.a = clamp(diffuseColor.a * (0.9 + (1.0 - facing) * 0.2) + lead + band * 0.2 + pearl * 0.3, 0.0, 1.0);
  skinMetal = gold1 * 0.8;
  skinRough = lead * 0.25;
  skinLit = glass * (0.3 + streak * 0.16 + pearl * 0.8) * (1.0 - lead);
#elif SKIN_KIND == 25
  /* A chameleon's: small round grains, a larger one standing up among them
     here and there, dry and dark in between. It is not dyed but tuned: under
     each grain its crystals throw back one colour, which the animal can move.
     The new one (uSkinTint) runs along it as a wave, nose to tail, each grain
     turning over in its own time; the wave's own edge is every colour. Broad
     bands of it stay darker whatever it wears. */
  vec3 c = skinCells(p);
  vec3 big = skinCells(p * 0.37 + 4.0);
  float boss = step(0.55, big.z) * smoothstep(0.42, 0.26, big.x);
  float edge = smoothstep(0.0, 0.26, c.y - c.x), dome = 1.0 - c.x * c.x * 0.95;
  float ring1 = smoothstep(0.26, 0.34, big.x) * (1.0 - smoothstep(0.34, 0.46, big.x)) * step(0.55, big.z);
  edge = mix(edge, 1.0, boss);
  dome = mix(dome, 1.0 - big.x * big.x * 4.0, boss);
  // How far from its nose this grain is: its flow is where that is.
  float far = clamp(length(vSkinPos - uSkinFlow) / (uSkinUnit * 1.5), 0.0, 1.0);
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float own = mix(c.z, big.z, boss);
  float wave = uSkinPupil.x * 1.6 - far * 1.1 - own * 0.28;
  float turned1 = smoothstep(0.0, 0.2, wave), crest = turned1 * (1.0 - smoothstep(0.1, 0.4, wave)) * step(0.001, uSkinPupil.x) * step(uSkinPupil.x, 0.999);
  float value = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
  vec3 was = diffuseColor.rgb, now = mix(was, uSkinTint * (0.3 + value * 0.8), 0.72);
  vec3 coat = mix(was, now, turned1);
  vec3 every = 0.5 + 0.5 * cos(6.2832 * (far * 1.4 + own * 0.14 + facing * 0.4 + vec3(0.0, 0.33, 0.67)));
  coat = mix(coat, every * (0.35 + value * 0.75), clamp(crest * 0.8 + uSkinPupil.y, 0.0, 1.0));
  // Tuned a shade apart, grain by grain; lit from under where the look skims it.
  vec3 shift = 0.5 + 0.5 * cos(6.2832 * (facing * 0.55 + own * 0.35 + vec3(0.1, 0.35, 0.6)));
  coat *= mix(vec3(1.0), 0.72 + shift * 0.5, 0.55);
  coat *= mix(0.9, mix(0.34, 1.0, edge) * (0.82 + own * 0.3) * (0.86 + dome * 0.24), keep);
  coat = mix(coat, coat * 1.35 + 0.06, (boss * 0.55 + ring1 * 0.1) * keep);
  diffuseColor.rgb = coat;
  skinH = edge * dome * keep * (1.0 + boss * 0.5);
  skinRough = ((1.0 - edge) * 0.4 - boss * 0.1) * keep;
  skinLit = coat * (0.05 + pow(1.0 - facing, 2.5) * 0.2 + crest * 0.6 + uSkinPupil.y * 0.25) + uSkinGlow * (1.0 - edge) * 0.5 * keep;
#elif SKIN_KIND == 26
  /* Wood under clear lacquer. Its colour is in its points; here it has grown:
     a tree's rings, its heart off to one side, so that a plate cut from it
     shows them as long arches, each darkening to its edge and starting pale
     again; or a bamboo's fibres, straight and close, with no rings. Over the
     grain lies its figure, bands that light up and go out as it turns, and
     gold dust sunk at different depths in the lacquer. */
  vec3 toward = normalize(vViewPosition);
  float facing = abs(dot(normalize(vNormal), toward)), skim = pow(1.0 - facing, 2.0);
  float bamboo = uSkinPupil.y, up = dot(p, uSkinFlow);
  vec3 across = p - uSkinFlow * up;
  float bend = skinNoise(across * 0.2 + uSkinFlow * up * 0.1 + 3.0);
  vec3 heart = across + vec3(1.9, 1.3, 2.7) + (bend - 0.5) * 2.6;
  heart -= uSkinFlow * dot(heart, uSkinFlow);
  float ring = length(heart) * 2.3, year = fract(ring);
  float late = smoothstep(0.25, 0.93, year) * (1.0 - smoothstep(0.93, 1.0, year));
  late = mix(late, 0.34, clamp(fwidth(ring) * 2.2 - 0.35, 0.0, 1.0));
  vec3 drawn = across * mix(4.6, 7.0, bamboo) + uSkinFlow * up * 0.2;
  float fibre = mix(skinNoise(drawn), 0.5, clamp(length(fwidth(drawn)) * 1.1 - 0.35, 0.0, 1.0));
  float figure = 0.5 + 0.5 * sin(skinNoise(across * 0.45 + uSkinFlow * up * mix(1.3, 0.3, bamboo) + 11.0) * 9.0 + facing * 6.0);
  vec3 grown = diffuseColor.rgb;
  grown = pow(grown, vec3(1.0 + late * 0.42 * (1.0 - bamboo)));
  grown *= (1.0 - late * 0.3 * (1.0 - bamboo)) * (0.82 + fibre * 0.36) * (0.88 + figure * 0.24);
  float dust = 0.0, tip = 0.0;
  if (uSkinPupil.x > 0.0) {
    vec3 grain = p * 4.6, cell = skinHash3(floor(grain) + 3.0);
    dust = step(cell.x, uSkinPupil.x) * (1.0 - smoothstep(0.14, 0.3, length(fract(grain) - 0.35 - 0.3 * cell.yzx)));
    dust = mix(dust, uSkinPupil.x * 0.16, clamp(length(fwidth(grain)) * 1.6 - 0.5, 0.0, 1.0));
    tip = pow(abs(dot(normalize(cell - 0.5 + 1e-4), toward)), 3.0);
  }
  float metal = clamp(dust * (0.35 + tip), 0.0, 1.0);
  diffuseColor.rgb = mix(grown, uSkinTint, metal);
  skinMetal = metal * 0.8;
  // The lacquer carries the light down into it and back, warmer than it went in.
  skinLit = grown * (0.1 + skim * 0.14 + figure * 0.05) + uSkinTint * dust * tip * 0.3 + uSkinGlow * ((1.0 - late) * 0.12 + fibre * 0.1 + skim * 0.25);
#elif SKIN_KIND == 27
  /* Stone of a volcano, and what grows in a hollow of it. Its points may say
     where they are (z); where they do not, it is obsidian:
       0  glass struck into shape: hollow flakes that meet in ridges, rings
          running out across each from where it was struck, a sheen that lies
          at its own depth and slides as it turns, thin edges the light comes
          through; here and there a crack mended with gold, light in it
       1  a slice of agate: x 0 its rind .. 1 its heart, y once round it; bands
          laid down one inside the next, crystals small as sugar at the heart
       2  the same in a bat's wing: x 0 its hem .. 1 its arm, y across it
       3  a bat's own wing: x 0 the arm .. 1 the hem, y from finger to finger */
  vec3 toward = normalize(vViewPosition);
  float facing = abs(dot(normalize(vNormal), toward)), skim = pow(1.0 - facing, 2.0);
  float which = floor(vSkinPos.z / 100.0 + 0.001), id = fract(vSkinPos.z);
  vec3 own = diffuseColor.rgb;
  if (which < 0.5) {
    vec3 i = floor(p - 0.5), f = p - 0.5 - i, to = vec3(0.0);
    float d1 = 8.0, d2 = 8.0, flake = 0.0;
    for (int n = 0; n < 8; n++) {
      vec3 o = vec3(float(n & 1), float((n >> 1) & 1), float(n >> 2));
      vec3 r = skinHash3(i + o), d = o + (r - 0.5) * 0.7 - f;
      float q = dot(d, d);
      if (q < d1) { d2 = d1; d1 = q; flake = r.x; to = d; } else if (q < d2) d2 = q;
    }
    float edge = sqrt(d2) - sqrt(d1);
    vec3 struck = to + (skinHash3(vec3(flake * 71.0, 3.0, 9.0)) - 0.5) * 1.5;
    float far = length(struck), waves = keep * (1.0 - clamp(fwidth(far) * 14.0 - 0.6, 0.0, 1.0));
    skinGrad = (-to * 1.5 + struck / max(far, 1e-3) * cos(far * 30.0) * 0.3 * exp(-far * 0.8)) * mix(keep, waves, 0.4);
    float ridge = (1.0 - smoothstep(0.0, 0.07, edge)) * keep;
    float lie = skinNoise(p * 0.33 + 5.0);
    float sheen = pow(0.5 + 0.5 * sin(lie * 11.0 + facing * 8.0 + flake * 1.6), 3.0) * uSkinPupil.x;
    vec3 film = 0.6 + 0.4 * cos(6.2832 * (lie * 1.4 + facing * 0.7 + vec3(0.0, 0.16, 0.38)));
    vec3 glass = own * (0.72 + flake * 0.5) * (1.0 + ridge * 1.1);
    float crack = 0.0, halo = 0.0;
    if (uSkinPupil.y > 0.0) {
      vec3 q = p * 0.62 + (skinNoise(p * 1.3) - 0.5) * 0.5;
      float vein = abs(skinNoise(q + 21.0) - 0.5), here = smoothstep(1.0 - uSkinPupil.y, 1.06 - uSkinPupil.y, skinNoise(q * 0.6 + 2.0));
      float w = max(fwidth(vein), 1e-4);
      crack = clamp((0.011 - vein) / w + 0.5, 0.0, 1.0) * min(1.0, 0.022 / w + 0.3) * here;
      halo = exp(-vein * vein / 0.0016) * here;
    }
    diffuseColor.rgb = mix(glass, uSkinTint, crack);
    skinMetal = crack * 0.9;
    skinRough = crack * 0.18;
    skinLit = own * (0.1 + skim * 1.5) + (own * 0.8 + uSkinTint * 0.16) * film * sheen + uSkinGlow * (halo * 0.5 + crack * 0.25);
  } else if (which < 2.5) {
    float wing = step(1.5, which), t = clamp(vSkinPos.x, 0.0, 1.0), v = vSkinPos.y, a = v * 3.14159;
    vec2 at = mix(vec2(cos(a), sin(a)) * (1.25 - t), vec2(v * 1.7, t * 1.2), wing);
    float swing = skinNoise(vec3(at * 1.9, id * 17.0)), small = skinNoise(vec3(at * 5.2, id * 9.0 + 4.0));
    float deep = t + ((swing - 0.5) * 0.42 + (small - 0.5) * 0.1) * smoothstep(0.02, 0.35, t);
    float lane = deep * mix(9.0, 13.0, wing), k = floor(lane), off = lane - k;
    vec3 r = skinHash3(vec3(k + 2.0, id * 31.0, 5.0)), next = skinHash3(vec3(k + 3.0, id * 31.0, 5.0));
    float px = fwidth(lane), step1 = smoothstep(1.0 - max(0.16, px), 1.0, off);
    // Each band a shade of its own, every third or so milk white; fine lines between them.
    float tone = mix(r.x, next.x, step1), milk = mix(step(0.66, r.y), step(0.66, next.y), step1);
    vec3 band = own * (0.6 + tone * 0.75);
    band = mix(band, own * 0.35 + 0.62, milk * 0.72);
    float fineLine = 0.5 + 0.5 * sin(lane * 6.2832 * 3.0);
    band *= 1.0 + (fineLine - 0.5) * 0.16 * clamp(1.0 - px * 4.0, 0.0, 1.0);
    // At the heart (along the arm, in a wing) it is crystals: each with its own face to the light.
    float sugar = smoothstep(0.68, 0.8, t + (small - 0.5) * 0.16);
    vec3 g = vec3(at * mix(26.0, 34.0, wing), id * 40.0), cell = skinHash3(floor(g) + 3.0);
    float glint = pow(abs(dot(normalize(cell - 0.5 + 1e-4), toward)), 7.0), still = clamp(length(fwidth(g.xy)) * 1.4 - 0.5, 0.0, 1.0);
    vec3 druse = own * (0.4 + cell.y * 0.75) + glint * (own * 0.8 + 0.5);
    druse = mix(druse, own * 0.95, still);
    vec3 stone1 = mix(band, druse, sugar);
    // Its rind: dull, rough, brown; a line of gold where the stone begins.
    float rind = (1.0 - wing) * (1.0 - smoothstep(0.07, 0.085, t));
    stone1 = mix(stone1, vec3(0.2, 0.165, 0.15) * (0.6 + skinNoise(vec3(at * 14.0, 3.0)) * 0.9), rind);
    float gilt = skinLine(t - mix(0.09, 0.022, wing), mix(0.012, 0.018, wing));
    diffuseColor.rgb = mix(stone1, uSkinTint, gilt);
    diffuseColor.a = clamp(diffuseColor.a * (0.86 + milk * 0.18 + skim * 0.3 + sugar * 0.15) + gilt, 0.0, 1.0);
    skinMetal = gilt * 0.9;
    skinRough = rind * 0.6 + sugar * 0.12 * (1.0 - glint) + gilt * 0.15;
    // Cut thin, it lets the light through.
    skinLit = stone1 * (0.3 + milk * 0.12 + skim * 0.2) * (1.0 - rind) * (1.0 - gilt) + uSkinGlow * (sugar * (0.18 + glint * 0.7) + (1.0 - milk) * 0.07) * (1.0 - rind);
  } else {
    float t = clamp(vSkinPos.x, 0.0, 1.0), v = vSkinPos.y, away = 1.0 - abs(v);
    // Veins off each finger, forking toward the middle; between them the fine folds it closes along.
    float lane = t * 7.0 + away * 1.8 + (v > 0.0 ? 0.5 : 0.0) + skinNoise(vec3(t * 5.0, v * 3.0, id * 7.0)) * 0.8, off = abs(fract(lane) - 0.5);
    float vein = skinLine(off, 0.035 * (1.3 - away)) * smoothstep(1.0, 0.55, away);
    float web = abs(skinNoise(vec3(t * 13.0, v * 8.0, id * 11.0)) - 0.5);
    vein = max(vein, (1.0 - smoothstep(0.0, 0.035 + fwidth(web), web)) * 0.45);
    float fold = 0.5 + 0.5 * sin((t * 34.0 + skinNoise(vec3(v * 4.0, t * 6.0, 2.0)) * 5.0));
    fold = mix(fold, 0.5, clamp(fwidth(t) * 60.0 - 0.5, 0.0, 1.0));
    float thin = smoothstep(0.0, 0.5, away) * (0.55 + 0.45 * t);
    vec3 skin1 = own * (0.82 + fold * 0.2 + thin * 0.16) * (1.0 - vein * 0.34);
    skin1 = mix(skin1, skin1 * 1.2 + uSkinTint * 0.16, thin * 0.6);
    float hem = skinLine(1.0 - t - 0.012, 0.014);
    diffuseColor.rgb = skin1 * (1.0 - hem * 0.3);
    skinRough = (fold - 0.5) * 0.14;
    // The light behind it comes through, redder where it is thin, and not through its veins.
    skinLit = mix(own, uSkinTint, 0.4) * thin * (1.0 - vein * 0.75) * 0.34 + uSkinGlow * (vein * 0.35 + skim * 0.1);
  }
#elif SKIN_KIND == 28
  /* A shell, as its animal laid it down: its points say how far along its
     coil they are (x, 0 its tip .. 1 its lip) and where round it (y, 0 its
     back, 1 and -1 where the turn before it lies). z:
       1  porcelain: a line for every day it grew, a ridge where it paused,
          flames of colour across the turn, mother of pearl at its lip
       2  night opal: the turn is the arm of a galaxy, its tip the bright
          heart; flakes of every colour in the dark of it, each lighting up
          and going out as it turns; stars at three depths */
  vec3 toward = normalize(vViewPosition);
  float facing = abs(dot(normalize(vNormal), toward)), skim = pow(1.0 - facing, 2.0);
  float t = clamp(vSkinPos.x, 0.0, 1.0), v = vSkinPos.y, id = fract(vSkinPos.z), which = floor(vSkinPos.z / 100.0 + 0.001);
  vec3 film = 0.55 + 0.45 * cos(6.2832 * (facing * 1.2 + t * 3.0 + v * 0.3 + vec3(0.0, 0.33, 0.67)));
  vec3 own = diffuseColor.rgb;
  if (which < 1.5) {
    float lean = t + v * v * 0.012, day = lean * uSkinPupil.x + skinNoise(vec3(lean * 40.0, v * 2.0, id * 5.0)) * 0.9;
    float seen = clamp(1.25 - fwidth(day) * 4.0, 0.0, 1.0) * smoothstep(0.98, 0.7, abs(v));
    float line = mix(0.5, 0.5 + 0.5 * sin(day * 6.2832), seen);
    float paused = smoothstep(0.7, 0.9, skinNoise(vec3(lean * uSkinPupil.x * 0.16, 3.0, id * 9.0)));
    float cord = 0.5 + 0.5 * cos(v * 3.14159 * 9.0);
    skinH = (line * 0.3 + paused * line * 0.6) * seen + cord * 0.12;
    // The flames: broad at the seam, licking over its back, each turn's a little behind the last's.
    float lick = skinNoise(vec3(lean * 46.0 + abs(v) * 1.1, id * 3.0, v * 1.2)) * 0.72 + skinNoise(vec3(lean * 120.0, v * 4.0, 7.0)) * 0.28;
    float flame = smoothstep(0.475, 0.53, lick + (abs(v) - 0.5) * 0.2) * max(0.0, uSkinPupil.y);
    // Or bands, all the way along it, broad and narrow by turns, a little broken where it paused: a garden snail's.
    if (uSkinPupil.y < 0.0) {
      float sway = (skinNoise(vec3(lean * 60.0, v * 3.0, id * 4.0)) - 0.5) * 0.05, w = fwidth(v) + 1e-4, u = v + sway;
      float band = 0.0;
      band = max(band, 0.17 - abs(u - 0.5)); band = max(band, 0.075 - abs(u - 0.2)); band = max(band, 0.13 - abs(u + 0.1)); band = max(band, 0.06 - abs(u + 0.36)); band = max(band, 0.1 - abs(u + 0.6));
      flame = clamp(band / (w + 0.012) + 0.5, 0.0, 1.0) * smoothstep(0.02, 0.14, t) * -uSkinPupil.y * (1.0 - paused * 0.35);
    }
    vec3 glaze1 = own * (0.95 + line * 0.06 * seen - paused * 0.06);
    glaze1 = mix(glaze1, uSkinTint * (0.8 + line * 0.25), flame * (0.8 + 0.2 * skinNoise(vec3(lean * 20.0, v, 1.0))));
    float pearl = smoothstep(0.965, 0.995, t);
    glaze1 = mix(glaze1, own * (0.62 + film * 0.34), clamp(pearl * 0.7 + skim * 0.1, 0.0, 1.0));
    diffuseColor.rgb = glaze1;
    skinRough = (1.0 - line) * 0.08 * seen;
    skinLit = glaze1 * (0.04 + skim * 0.1) + uSkinGlow * (paused * line * seen * 0.6 + skim * 0.1);
  } else {
    // How far it is along the turn in widths of it, so that nothing drawn on it is stretched.
    float wide = 0.06 + t, spin = uSkinPupil.x;
    vec2 at = vec2(log(wide) * 5.2 - spin, v);
    vec2 drift = toward.xy;
    vec3 c = vec3(0.0);
    float dust = skinNoise(vec3(at * vec2(1.3, 2.2) + drift * 0.25, 3.0)) * 0.6 + skinNoise(vec3(at * vec2(3.4, 5.0) + drift * 0.3, 8.0)) * 0.4;
    float arm = exp(-pow((v + (dust - 0.5) * 0.9) / 0.4, 2.0)), heart = 1.0 - smoothstep(0.05, 0.34, t);
    // Flakes of fire, as an opal has them: whole patches of one colour, each going out toward its edges (cut off short, they looked like torn paper).
    vec3 q = vec3(at * vec2(2.6, 3.4) + drift * 0.55, id * 7.0), i = floor(q), f = q - i;
    float d1 = 8.0, d2 = 8.0, flake = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); vec3 r = skinHash3(vec3(i.xy + o, i.z)); vec2 d = o + r.xy * 0.9 - f.xy; float l = abs(d.x + d.y * 0.4) + abs(d.y) * 0.8; if (l < d1) { d2 = d1; d1 = l; flake = r.z; } else if (l < d2) d2 = l; }
    vec3 fire = 0.5 + 0.5 * cos(6.2832 * (flake * 1.3 + facing * 0.9 + vec3(0.02, 0.36, 0.66)));
    float flash = pow(0.5 + 0.5 * sin(flake * 40.0 + dot(toward, vec3(9.0, 7.0, 3.0))), 4.0) * smoothstep(0.95, 0.3, d1) * smoothstep(0.0, 0.34, d2 - d1);
    for (int n = 0; n < 3; n++) {
      float fn = float(n), big = 6.0 + fn * 6.0;
      vec2 s = at * vec2(big, big * 1.2) + drift * (0.4 + fn * 0.5) + fn * 17.0, cell = floor(s);
      vec3 r = skinHash3(vec3(cell, fn + id * 5.0));
      float d = length(s - cell - 0.25 - 0.5 * r.xy), size = 0.06 + r.z * 0.09, px = fwidth(d);
      float star = step(r.z, 0.42 + arm * 0.3) * (clamp((size - d) / max(px, 1e-4) + 0.5, 0.0, 1.0) * min(1.0, size / max(px, 1e-4) * 0.7) + exp(-d * d / 0.012) * 0.3);
      c += mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.86, 0.62), fract(r.x * 7.0)) * star * (1.0 - fn * 0.22) * (0.65 + 0.35 * sin(spin * 9.0 + r.x * 40.0));
    }
    vec3 cloud = mix(uSkinTint, uSkinGlow, smoothstep(0.35, 0.75, dust) * 0.7 + heart * 0.4);
    vec3 sky = own * (0.75 + dust * 0.5) + cloud * arm * (0.16 + dust * 0.4) + fire * flash * (0.34 - heart * 0.2);
    sky += uSkinGlow * heart * 0.7;
    diffuseColor.rgb = sky * 0.55;
    skinLit = sky * 0.62 + c * 0.85 + film * skim * 0.24;
  }
#elif SKIN_KIND == 29
  /* The hide of something soft or hard: a crab's shell, its grains standing
     up pale out of a glaze freckled with dark; or a snail's back, all long
     soft lumps fitted together, wet in the grooves between them (how long:
     uSkinPupil.y). Its lumps lie the way its coat runs (furFlow). What light
     it has in it comes up through the grooves. */
  vec3 out1 = normalize(vSkinOut);
  vec3 flow = dot(vSkinFlow, vSkinFlow) > 1e-4 ? vSkinFlow : uSkinFlow;
  float bald = 1.0 - smoothstep(0.36, 0.82, length(flow));
  flow = normalize(flow - out1 * dot(flow, out1) + 1e-5);
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition))), skim = pow(1.0 - facing, 2.0);
  vec3 i = floor(p), f = p - i, to = vec3(0.0);
  float d1 = 8.0, d2 = 8.0, grain = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z)), r = skinHash3(i + o), d = o + 0.15 + r * 0.7 - f;
    d -= flow * dot(d, flow) * uSkinPupil.y * 0.55;
    float l = dot(d, d);
    if (l < d1) { d2 = d1; d1 = l; grain = r.z; to = d; } else if (l < d2) d2 = l;
  }
  float near1 = sqrt(d1), edge = sqrt(d2) - near1, soft = uSkinPupil.y, hard = uSkinPupil.x;
  float cloud = skinNoise(p * 0.16 + 3.0) * 0.6 + skinNoise(p * 0.5 + 9.0) * 0.4;
  vec3 own = diffuseColor.rgb, coat;
  // Grains: one cell in so many has one, each of its own size.
  float size = (0.12 + fract(grain * 7.3) * 0.2) * step(1.0 - hard, fract(grain * 3.7)) * (1.0 - bald * 0.85);
  float stands = size > 0.0 ? 1.0 - smoothstep(size * 0.55, size, near1) : 0.0;
  float groove = (1.0 - smoothstep(0.02, 0.3, edge)) * soft * (1.0 - bald * 0.6);
  skinGrad = (to * (groove * 1.2 + soft * 0.9 * (1.0 - bald * 0.6)) + to / max(near1, 1e-3) * (size > 0.0 ? smoothstep(size * 0.4, size * 0.75, near1) * (1.0 - smoothstep(size * 0.8, size * 1.15, near1)) : 0.0) * 1.1) * keep;
  float freckle = smoothstep(0.62, 0.72, skinNoise(p * 1.7 + 17.0)) * hard * (1.0 - bald * 0.5);
  coat = own * (0.82 + cloud * 0.34);
  coat = mix(coat, uSkinTint, freckle * 0.34 * mix(0.4, 1.0, keep));
  coat = mix(coat, coat * 0.45 + vec3(0.6, 0.5, 0.42), stands * 0.62 * keep);
  coat *= 1.0 - (size > 0.0 ? smoothstep(size * 0.9, size * 1.1, near1) * (1.0 - smoothstep(size * 1.1, size * 1.9, near1)) : 0.0) * 0.2 * keep;
  coat = mix(coat, coat * 0.6 + uSkinTint * 0.4, groove * 0.55 * keep);
  coat *= 1.0 + (grain - 0.5) * 0.12 * soft * keep;
  coat = mix(coat, coat * vec3(1.14, 0.97, 0.94) + vec3(0.05, 0.02, 0.015), skim * (0.4 + soft * 0.4));
  diffuseColor.rgb = coat;
  skinRough = (stands * 0.12 - groove * 0.1) * keep;
  skinLit = coat * (0.05 + skim * (0.12 + soft * 0.14)) + uSkinGlow * (groove * 0.8 * keep + skim * 0.12);
#elif SKIN_KIND == 30
  /* Silver, and the night sky let into it. Its colour is in its points. Its
     points may say where they are (z); where they do not, it is the metal:
       0  beaten by hand: shallow dimples that meet, a grain under them, the
          hollows gone blue with age, stars of four points struck in it
       1  a window of enamel on it: rays cut in the silver underneath, which
          turn over as it moves; deep blue glass on them; stars at three
          depths, a cloud of light across it, pale and clear at its edge */
  vec3 toward = normalize(vViewPosition);
  float facing = abs(dot(normalize(vNormal), toward)), skim = pow(1.0 - facing, 2.0);
  float which = floor(vSkinPos.z / 100.0 + 0.001), id = fract(vSkinPos.z);
  vec3 own = diffuseColor.rgb;
  if (which < 0.5) {
    vec3 i = floor(p - 0.5), f = p - 0.5 - i, to = vec3(0.0);
    float d1 = 8.0, d2 = 8.0, blow = 0.0;
    for (int n = 0; n < 8; n++) {
      vec3 o = vec3(float(n & 1), float((n >> 1) & 1), float(n >> 2));
      vec3 r = skinHash3(i + o), d = o + (r - 0.5) * 0.7 - f;
      float q = dot(d, d);
      if (q < d1) { d2 = d1; d1 = q; blow = r.x; to = d; } else if (q < d2) d2 = q;
    }
    float meet = (1.0 - smoothstep(0.0, 0.22, sqrt(d2) - sqrt(d1))) * keep;
    float age = skinNoise(p * 0.34 + 5.0) * 0.65 + skinNoise(p * 1.1 + 9.0) * 0.35;
    skinGrad = -to * 0.62 * keep;
    vec3 g = p * 0.82 + 3.0, cell = floor(g), r = skinHash3(cell + 7.0), d = g - cell - 0.32 - 0.36 * r.yzx;
    vec3 n1 = normalize(cross(dFdx(vSkinPos), dFdy(vSkinPos)) + 1e-9), a1 = normalize(cross(n1, vec3(0.31, 0.9, 0.22))), b1 = cross(n1, a1);
    vec2 st = vec2(dot(d, a1), dot(d, b1));
    float big = 0.16 + r.y * 0.1, w = length(fwidth(st)) + 0.01;
    float arm = big * big * 0.055 - abs(st.x * st.y), star = r.x < uSkinPupil.x ? clamp(arm / (w * big * 0.5) + 0.5, 0.0, 1.0) * (1.0 - smoothstep(big * 0.8, big, length(st))) : 0.0;
    star *= keep;
    // Bright above, dark at the horizon, the ground under it: what polished silver shows on a pale page too.
    float up = normalize(vNormal).y + (blow - 0.5) * 0.5 * keep + normalize(vNormal).x * 0.22;
    float seenIn = mix(0.46, 1.0, smoothstep(-0.12, 0.42, up)) + 0.3 * (1.0 - smoothstep(0.0, 0.5, abs(up + 0.62)));
    vec3 metal = own * (0.84 + age * 0.24) * seenIn * (1.0 + meet * 0.1);
    metal = mix(metal, metal * vec3(0.5, 0.6, 0.9), smoothstep(0.5, 0.82, age) * 0.34);
    diffuseColor.rgb = mix(metal, uSkinGlow, star * 0.8);
    skinMetal = 0.96 * (1.0 - star * 0.6);
    skinRough = (age - 0.5) * 0.12 - meet * 0.04;
    skinLit = own * vec3(0.7, 0.84, 1.0) * (0.03 + skim * 0.12) + uSkinGlow * star * (0.5 + 0.5 * sin(r.z * 40.0 + dot(toward, vec3(7.0, 5.0, 3.0))));
  } else {
    vec2 q = vSkinPos.xy, drift = toward.xy;
    float far = length(q), a = atan(q.y, q.x), cut = uSkinPupil.y;
    float lane = a / 6.2832 * cut + sin(far * 9.0) * 0.16, seen = clamp(1.3 - fwidth(lane) * 2.4, 0.0, 1.0) * smoothstep(0.03, 0.16, far);
    float ray = fract(lane) - 0.5, side1 = sign(ray) * (a + 1.5708);
    vec2 slope = vec2(cos(a + 1.5708), sin(a + 1.5708)) * sign(ray);
    float lights = mix(0.45, pow(0.5 + 0.5 * dot(normalize(slope + 1e-4), normalize(drift + vec2(0.35, 0.8))), 2.2), seen);
    float cloud = skinNoise(vec3(q * 3.1 + drift * 0.2, id * 9.0)) * 0.62 + skinNoise(vec3(q * 7.6 + drift * 0.3, id * 5.0 + 4.0)) * 0.38;
    float band = exp(-pow((q.x * 0.62 + q.y * 0.78 + (cloud - 0.5) * 0.9) / 0.34, 2.0));
    vec3 sky = own * (0.5 + lights * 0.5) + uSkinTint * band * (0.18 + cloud * 0.5);
    vec3 stars = vec3(0.0);
    for (int n = 0; n < 3; n++) {
      float fn = float(n), size1 = 4.4 + fn * 4.6;
      vec2 s = q * size1 + drift * (0.22 + fn * 0.24) + fn * 13.0 + id * 31.0, cell = floor(s);
      vec3 r = skinHash3(vec3(cell, fn + 2.0));
      vec2 d = s - cell - 0.28 - 0.44 * r.xy;
      float l = length(d), big = 0.07 + r.z * r.z * 0.13, px = max(fwidth(l), 1e-4);
      float has = step(r.z, 0.35 + band * 0.4) ;
      float rayed = n == 0 ? max(0.0, 1.0 - abs(d.x * d.y) * 900.0 / (1.0 + l * 4.0)) * exp(-l * 11.0) * 0.8 : 0.0;
      stars += mix(vec3(0.74, 0.86, 1.0), vec3(1.0, 0.9, 0.72), fract(r.x * 7.0)) * has * (clamp((big - l) / px + 0.5, 0.0, 1.0) * min(1.0, big / px) + exp(-l * l / 0.016) * 0.28 + rayed) * (1.0 - fn * 0.24);
    }
    diffuseColor.rgb = sky * 0.7;
    skinRough = -0.06;
    skinLit = sky * 0.42 + stars * 0.95 + uSkinGlow * (skim * 0.22 + band * cloud * 0.16);
  }
#elif SKIN_KIND == 31
  /* A whale with the night in it. Its back is clear, and dark a long way in:
     clouds of light drift there, and stars at three depths slide past one
     another as it turns, thickest down its spine. Where it is pale there is no
     sky: that is its throat, pleated (the pleats run the way it swims, set
     round it by which way each point faces, so they close up as it narrows),
     light in the bottom of each. All of it wet. */
  vec3 toward = normalize(vViewPosition), out1 = normalize(vSkinOut);
  vec3 flow = dot(vSkinFlow, vSkinFlow) > 1e-4 ? vSkinFlow : uSkinFlow;
  float bald = 1.0 - smoothstep(0.36, 0.82, length(flow));
  flow = normalize(flow + 1e-5);
  float facing = abs(dot(normalize(vNormal), toward)), skim = pow(1.0 - facing, 2.0);
  vec3 own = diffuseColor.rgb;
  float light1 = dot(own, vec3(0.3, 0.55, 0.15)), dark = 1.0 - smoothstep(0.16, 0.5, light1);
  // Round it: 0 at the middle of its belly.
  vec3 side = normalize(cross(flow, abs(flow.y) > 0.92 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0)) + 1e-5), under = normalize(cross(side, flow));
  float round1 = atan(dot(out1, side), abs(dot(out1, under)) + 1e-4), lane = round1 * 5.2, seen = clamp(1.3 - fwidth(lane) * 2.0, 0.0, 1.0);
  float wave = 0.5 + 0.5 * cos(lane * 6.2832), where = (1.0 - dark) * (1.0 - bald) * uSkinPupil.y * smoothstep(1.35, 1.0, abs(round1)) * (1.0 - smoothstep(0.82, 0.97, abs(dot(out1, flow)))) * seen;
  float pleat = wave * wave * wave * where;
  float lumps = skinNoise(p * 0.8) * 0.6 + skinNoise(p * 2.2 + 3.0) * 0.4;
  skinGrad = normalize(cross(flow, out1) + 1e-5) * sin(lane * 6.2832) * wave * wave * where * -1.9;
  float cloud = skinNoise(p * 0.15 + toward * 0.16 + 2.0) * 0.6 + skinNoise(p * 0.42 + toward * 0.22 + 7.0) * 0.4;
  float way = exp(-pow((cloud - 0.55) / 0.13, 2.0));
  vec3 sky = own * (0.5 + cloud * 0.8) + (uSkinTint * way * 0.2 + uSkinGlow * smoothstep(0.6, 0.85, cloud) * 0.16) * dark;
  vec3 stars = vec3(0.0);
  for (int n = 0; n < 3; n++) {
    float fn = float(n);
    vec3 s = p * (0.42 + fn * 0.36) + toward * (0.12 + fn * 0.14) + fn * 11.0, cell = floor(s), f = s - cell;
    vec3 r = skinHash3(cell + fn * 5.0), d = f - 0.34 - 0.32 * r;
    d -= out1 * dot(d, out1) * 0.86;
    vec3 rim1 = smoothstep(vec3(0.0), vec3(0.16), f) * smoothstep(vec3(0.0), vec3(0.16), 1.0 - f);
    float l = length(d), big = 0.03 + fract(r.x * 9.0) * fract(r.y * 5.0) * fract(r.y * 5.0) * 0.11, px = max(fwidth(l), 1e-4);
    float has = step(r.z, uSkinPupil.x * mix(1.0, 0.45, bald) * (0.6 + way * 0.6)) * rim1.x * rim1.y * rim1.z;
    stars += mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.9, 0.7), fract(r.x * 7.0)) * has * (clamp((big - l) / px + 0.5, 0.0, 1.0) * min(1.0, big / px) + exp(-l * l / (big * big * 4.0)) * 0.22) * (1.0 - fn * 0.2);
  }
  stars *= dark;
  sky = mix(sky, own * (0.94 + lumps * 0.1) * (vec3(1.0) - pleat * vec3(0.5, 0.36, 0.16)), 1.0 - dark);
  sky = mix(sky, sky + uSkinTint * 0.12, skim * 0.8);
  diffuseColor.rgb = sky * mix(0.8, 1.0, 1.0 - dark);
  skinRough = (lumps - 0.5) * 0.08 * keep;
  skinLit = sky * (0.05 + dark * 0.2 + skim * 0.14) + stars + uSkinGlow * (pleat * 0.34 + skim * dark * 0.2);
#elif SKIN_KIND == 32
  /* A dragon's. Its points may say where they are (z); where they do not, it
     is scales: each comes to a point, a keel down it, lying over the root of
     the next the way its coat runs (furFlow); jade, cloudy and deep, the edge
     of each worn to gold, and light coming up from under their roots.
       1  the plates of its belly: x 0 the root of one .. 1 its lip, y across
       2  horn: x 0 its root .. 1 its tip, y round it */
  vec3 toward = normalize(vViewPosition);
  float facing = abs(dot(normalize(vNormal), toward)), skim = pow(1.0 - facing, 2.0);
  float which = floor(vSkinPos.z / 100.0 + 0.001), id = fract(vSkinPos.z);
  vec3 own = diffuseColor.rgb;
  if (which < 0.5) {
    vec3 out1 = normalize(vSkinOut);
    vec3 flow = dot(vSkinFlow, vSkinFlow) > 1e-4 ? vSkinFlow : uSkinFlow;
    float bald = 1.0 - smoothstep(0.36, 0.82, length(flow));
    flow = normalize(flow - out1 * dot(flow, out1) + 1e-5);
    vec3 side = cross(out1, flow), home = floor(p);
    float px = max(length(fwidth(p)) * 0.6, 0.012);
    vec4 one = vec4(-9.0, 0.0, 0.0, 0.0), two = one;
    // None on its face; and a cell too far off to reach here, wherever in it its scale is (0.35), is not asked.
    if (bald < 0.999) for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 c = home + vec3(float(x), float(y), float(z)), far = p - c - 0.5;
      if (abs(dot(far, out1)) > 1.15 || abs(dot(far, flow) - 0.02) > 1.23 || abs(dot(far, side)) > 1.13 + px) continue;
      vec3 r = skinHash3(c), d = far - (r - 0.5) * 0.4;
      if (abs(dot(d, out1)) > 0.8) continue;
      float a = dot(d, flow);
      if (a < -0.86 || a > 0.9 || a < two.x) continue;
      float s = dot(d, side), e = abs(s) * 0.98 + (a > 0.0 ? a * a * 0.98 : a * a * 0.2);
      float cover = clamp((0.76 - e) / px + 0.5, 0.0, 1.0);
      if (cover <= 0.0) continue;
      vec4 this1 = vec4(a, s, r.z, cover);
      if (a > one.x) { two = one; one = this1; } else two = this1;
    }
    float cloud = skinNoise(p * 0.2 + 3.0) * 0.6 + skinNoise(p * 0.55 + 9.0) * 0.4;
    vec3 coat = vec3(0.0);
    float left = 1.0, deep = 0.0, flash = 0.0, gilt = 0.0;
    for (int i = 0; i < 2; i++) {
      vec4 f = i == 0 ? one : two;
      float much = f.x < -8.0 ? 0.0 : (i == 0 ? f.w : 1.0) * left;
      left -= much;
      float e = abs(f.y) * 0.98 + (f.x > 0.0 ? f.x * f.x * 0.98 : 0.0), root = 1.0 - smoothstep(-0.5, 0.25, f.x);
      float lip = smoothstep(0.58, 0.7, e) * smoothstep(-0.15, 0.2, f.x), keel = exp(-abs(f.y) * 13.0) * smoothstep(-0.5, 0.1, f.x);
      vec3 jade = own * (0.76 + f.z * 0.4) * mix(1.1, 0.42, root) * (0.8 + cloud * 0.42);
      jade = mix(jade, jade * 1.5 + 0.05, keel * 0.6);
      coat += jade * much;
      deep += much * root * root;
      gilt += much * lip * uSkinPupil.x * (0.55 + 0.45 * fract(f.z * 5.3));
      vec2 slant = vec2(fract(f.z * 7.13) - 0.5, fract(f.z * 13.7) - 0.5);
      skinGrad += much * (side * (slant.x * 0.3 - sign(f.y) * (1.0 - exp(-abs(f.y) * 16.0)) * 0.42) + flow * (0.32 + slant.y * 0.24 - lip * 0.8));
      flash += much * pow(max(0.0, 1.0 - abs(facing - 0.35 - f.z * 0.6) * 5.0), 2.0) * (1.0 - root);
    }
    coat += left * own * 0.3; deep += left;
    // Its face: the same skin with grains in it no bigger than sand.
    float sand = bald > 0.0 || keep < 1.0 ? skinNoise(p * 3.1) * 0.6 + skinNoise(p * 6.3 + 5.0) * 0.4 : 0.5;
    vec3 wax = own * (0.84 + cloud * 0.26) * (0.92 + sand * 0.16 * keep);
    coat = mix(coat, wax, bald); deep *= 1.0 - bald; flash *= 1.0 - bald; gilt *= (1.0 - bald) * keep;
    skinGrad *= keep * (1.0 - bald);
    vec3 sheen = 0.5 + 0.5 * cos(6.2832 * (facing * 0.9 + one.z * 0.3 + vec3(0.28, 0.12, 0.4)));
    diffuseColor.rgb = mix(mix(wax * 0.86, coat, max(keep, bald)), uSkinTint, gilt);
    skinMetal = gilt * 0.85;
    skinRough = (deep * 0.2 - flash * 0.1) * keep;
    skinLit = coat * (0.05 + skim * 0.2) + uSkinGlow * mix(0.1, deep, keep) * uSkinPupil.y * (1.0 - bald) + sheen * flash * 0.2 * keep;
  } else if (which < 1.5) {
    float t = vSkinPos.x, v = vSkinPos.y, lip = smoothstep(0.78, 0.95, t), root = 1.0 - smoothstep(0.0, 0.3, t);
    float grain = skinNoise(vec3(v * 9.0, t * 2.0, id * 7.0)) * 0.6 + skinNoise(vec3(v * 26.0, t * 3.0, id * 3.0)) * 0.4;
    vec3 plate = own * (0.86 + grain * 0.22) * (1.0 - root * 0.5) * (1.0 + lip * 0.12);
    float gilt = skinLine(t - 0.95, 0.035) * uSkinPupil.x;
    diffuseColor.rgb = mix(plate, uSkinTint, gilt);
    skinMetal = gilt * 0.85;
    skinRough = root * 0.2;
    skinLit = plate * (0.06 + skim * 0.14) + uSkinGlow * root * root * uSkinPupil.y * 0.9;
  } else {
    float t = clamp(vSkinPos.x, 0.0, 1.0), v = vSkinPos.y;
    float year = t * 26.0 + skinNoise(vec3(v * 2.0, t * 14.0, id * 9.0)) * 1.2, seen = clamp(1.2 - fwidth(year) * 2.4, 0.0, 1.0) * (1.0 - smoothstep(0.45, 0.8, t));
    float ring = mix(0.5, 0.5 + 0.5 * sin(year * 6.2832), seen), grain = skinNoise(vec3(v * 12.0, t * 5.0, id * 5.0));
    vec3 horn1 = own * (0.8 + grain * 0.26) * (1.0 - (1.0 - ring) * 0.3 * seen);
    diffuseColor.rgb = horn1;
    skinRough = (1.0 - ring) * 0.16 * seen;
    skinLit = horn1 * (0.1 + skim * 0.3 + t * t * 0.3) + uSkinGlow * smoothstep(0.6, 1.0, t) * 0.5;
  }
#elif SKIN_KIND == 33
  /* A fleece: curls, each a lock wound up on itself, round after round, its
     hairs lying along the winding, one curl pushed up against the next and
     the shade deep between them; as clouds are drawn in old pictures. Light
     goes into it and comes out at its edges. Where it is bare (a face, a leg)
     it is short hair that lies the way it grows. */
  vec3 out1 = normalize(vSkinOut);
  vec3 flow = dot(vSkinFlow, vSkinFlow) > 1e-4 ? vSkinFlow : uSkinFlow;
  float bald = 1.0 - smoothstep(0.36, 0.82, length(flow));
  flow = normalize(flow - out1 * dot(flow, out1) + 1e-5);
  vec3 side = cross(out1, flow), i = floor(p), f = p - i, to = vec3(0.0), best = vec3(0.0);
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition))), skim = pow(1.0 - facing, 2.0);
  vec3 own = diffuseColor.rgb, wool;
  float shade1;
  if (uSkinPupil.x < 0.01) {
    // Locks lie on it (tufts.ts): what is seen between them is wool too, soft and in their shade.
    float way1 = skinNoise(p * 2.1) * 9.0, fibre = skinNoise(vec3((dot(p, side) * cos(way1) + dot(p, flow) * sin(way1)) * 16.0, way1, dot(p, out1) * 5.0));
    shade1 = (0.78 - skinNoise(p * 3.3 + 7.0) * 0.3) * (1.0 - bald);
    wool = mix(own, own * uSkinTint * 1.2, shade1) * (0.84 + mix(0.5, fibre, clamp(1.4 - length(fwidth(p)) * 5.0, 0.0, 1.0)) * 0.3);
  } else {
  float d1 = 8.0, d2 = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z)), r = skinHash3(i + o), d = o + 0.5 + (r - 0.5) * 0.62 - f;
    float off = dot(d, out1);
    d -= out1 * off * 0.72;
    float l = dot(d, d);
    if (l < d1) { d2 = d1; d1 = l; best = r; to = d; } else if (l < d2) d2 = l;
  }
  vec2 at = vec2(dot(to, flow), dot(to, side));
  float far = length(at), edge = sqrt(d2) - sqrt(d1), hand = best.y > 0.5 ? 1.0 : -1.0;
  float a = atan(at.y, at.x) * hand / 6.2832 + best.x, wind = far * uSkinPupil.x * 1.9 - a, turn1 = fract(wind);
  float calm = keep * (1.0 - bald), rope = sin(turn1 * 3.14159), bank = cos(turn1 * 3.14159);
  // Each winding is round, the next lies against it; hairs along it.
  vec2 out2 = far > 1e-3 ? at / far : vec2(0.0);
  float valley = pow(1.0 - rope, 2.0), gap = 1.0 - smoothstep(0.0, 0.22, edge);
  float strand = wind * 5.0 + skinNoise(vec3(at * 5.0, best.z * 9.0)) * 1.6, fineSeen = clamp(1.2 - fwidth(strand) * 2.0, 0.0, 1.0) * calm, hair = mix(0.5, 0.5 + 0.5 * sin(strand * 6.2832), fineSeen);
  skinGrad = ((flow * out2.x + side * out2.y) * (-bank * 0.95 + (hair - 0.5) * 0.2) + to * 1.1 * (1.0 - smoothstep(0.1, 0.6, edge) * 0.6)) * calm;
  float cloud = skinNoise(p * 0.18 + 3.0);
  wool = own * (0.9 + cloud * 0.16 + (best.z - 0.5) * 0.08) * (0.94 + hair * 0.1);
  shade1 = clamp(valley * 0.5 + gap * 0.75, 0.0, 1.0) * calm;
  wool = mix(wool, wool * uSkinTint * 1.2, shade1 * 0.78);
  }
  // The sky under it: a fleece is blue where it turns to the ground, or on a pale page there is no telling where it ends.
  wool *= mix(vec3(1.0), vec3(0.72, 0.8, 0.98), smoothstep(0.35, -0.85, normalize(vNormal).y) * 0.8 + skim * 0.22);
  // Short hair: fine strokes along its flow, a bloom where the look skims it.
  float lie = skinNoise(vec3(dot(p, side) * 13.0, dot(p, flow) * 2.2, dot(p, out1) * 5.0)), shortKeep = clamp(1.4 - length(fwidth(p)) * 6.0, 0.0, 1.0);
  vec3 down1 = own * (0.86 + mix(0.5, lie, shortKeep) * 0.28) + own * skim * 0.5 + skim * 0.05;
  diffuseColor.rgb = mix(wool, down1, bald);
  skinRough = shade1 * 0.05;
  skinLit = mix(wool * (0.07 + skim * 0.2) + uSkinGlow * uSkinPupil.y * (shade1 * 0.8 + skim * 0.4), down1 * (0.04 + skim * 0.1), bald);
#endif
}
`;

const ROUGHNESS = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + skinRough, 0.02, 1.0);
`;

const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
#if SKIN_KIND == 13 || SKIN_KIND == 18 || SKIN_KIND == 27 || SKIN_KIND == 29 || SKIN_KIND == 30 || SKIN_KIND == 31 || SKIN_KIND == 32 || SKIN_KIND == 33
normal = skinBump(-vViewPosition, normal, vec2(dot(skinGrad, dFdx(vSkinPos)), dot(skinGrad, dFdy(vSkinPos))) * uSkinDepth * 0.35);
#elif SKIN_KIND == 14
normal = skinBump(-vViewPosition, normal, (vec2(dFdx(skinH), dFdy(skinH)) + vec2(dot(skinGrad, dFdx(vSkinPos)), dot(skinGrad, dFdy(vSkinPos)))) * uSkinDepth * uSkinCell * 0.35);
#else
normal = skinBump(-vViewPosition, normal, vec2(dFdx(skinH), dFdy(skinH)) * uSkinDepth * uSkinCell * 0.35);
#endif
`;

const METAL = /* glsl */ `
#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 1.0, skinMetal);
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
    uSkinUnit: { value: unit },
    uSkinDepth: { value: options.depth ?? own.depth },
    uSkinTint: { value: new THREE.Color(options.tint ?? own.tint) },
    uSkinFlow: { value: options.kind === "chroma" || options.kind === "glass-eye" ? new THREE.Vector3(...(options.flow ?? [0, 0, 0])) : new THREE.Vector3(...(options.flow ?? [0, 1, 0])).normalize() },
    uSkinGlow: { value: new THREE.Color(options.glow ?? 0x000000) },
    uSkinPupil: { value: new THREE.Vector2(...(options.pupil ?? (options.kind === "koi" || options.kind === "slick" || options.kind === "plumage" || options.kind === "chroma" || options.kind === "wood" || options.kind === "geode" || options.kind === "whorl" || options.kind === "hide" || KIND_NUMBER[options.kind] > 29 ? [0, 0] : [0.5, 0.5]))) },
  };
  material.userData.skin = uniforms;
  const kind = KIND_NUMBER[options.kind];
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `#define SKIN_KIND ${kind}\n` + VERTEX_HEAD + shader.vertexShader.replace("#include <begin_vertex>", VERTEX_BODY);
    let fragment = `#define SKIN_KIND ${kind}\n` + FRAGMENT_HEAD + shader.fragmentShader.replace("#include <color_fragment>", COLOUR);
    if (LIT_WITHIN.has(options.kind)) {
      // What it gives off is the light in it (its `emissive` says how much), never one flat glow.
      fragment = fragment.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = skinLit * max(totalEmissiveRadiance.r, max(totalEmissiveRadiance.g, totalEmissiveRadiance.b));");
    }
    if (!SMOOTH.has(options.kind)) fragment = fragment.replace("#include <normal_fragment_maps>", NORMAL).replace("#include <clearcoat_normal_fragment_maps>", CLEARCOAT);
    if (GILT.has(options.kind)) fragment = fragment.replace("#include <metalnessmap_fragment>", METAL);
    if (options.kind !== "gem" && options.kind !== "glass-eye") fragment = fragment.replace("#include <roughnessmap_fragment>", ROUGHNESS);
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = () => `yumi-skin-${kind}`;
  material.needsUpdate = true;
  return material;
}
