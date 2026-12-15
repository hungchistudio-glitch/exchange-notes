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

export type SkinKind = "scales" | "wet" | "skin" | "nose" | "eye" | "iris" | "feather" | "chitin" | "shell" | "gem" | "glass-eye" | "down" | "plumage" | "vane" | "lacquer" | "gauze" | "lamp";

export type SkinOptions = {
  kind: SkinKind;
  /** How big its pattern is, as a share of the whole animal's radius. */
  scale?: number;
  /** How deep its relief is. */
  depth?: number;
  /** The iris's colour (eye), the crease colour (scales, shell), the colour deep inside (gem, glass-eye, lamp), a feather's edging (plumage), the gold drawn on it (lacquer), or a wing's veins (gauze). */
  tint?: THREE.ColorRepresentation;
  /** A glass eye's pupil, half its width and half its height, of the iris's radius. */
  pupil?: readonly [number, number];
  /** Which way feathers and growth lines run, in the part's frame. */
  flow?: readonly [number, number, number];
  /** What glows between its feathers and along their shafts (plumage, vane), of the stars drawn on it (lacquer, gauze), as bright as its `emissive` says. */
  glow?: THREE.ColorRepresentation;
};

const KIND_NUMBER: Record<SkinKind, number> = { scales: 1, wet: 2, skin: 3, nose: 4, eye: 5, iris: 6, feather: 7, chitin: 8, shell: 9, gem: 10, "glass-eye": 11, down: 12, plumage: 13, vane: 14, lacquer: 15, gauze: 16, lamp: 17 };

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
};

/** Those that shine from inside: what they make of the light is added to what they give off. */
const LIT_WITHIN: ReadonlySet<SkinKind> = new Set(["gem", "glass-eye", "plumage", "vane", "lacquer", "gauze", "lamp"]);
/** Those with no relief of their own: an eye under its cornea, a stone with its facets, lacquer polished flat. */
const SMOOTH: ReadonlySet<SkinKind> = new Set(["gem", "glass-eye", "eye", "iris", "lacquer", "gauze", "lamp"]);
/** Those with metal drawn on them. */
const GILT: ReadonlySet<SkinKind> = new Set(["lacquer", "gauze"]);

const VERTEX_HEAD = /* glsl */ `
attribute vec3 realRest;
varying vec3 vSkinPos;
#if SKIN_KIND == 13
attribute vec3 furFlow;
varying vec3 vSkinFlow;
varying vec3 vSkinOut;
#endif
`;

const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vSkinPos = realRest;
#if SKIN_KIND == 13
vSkinFlow = furFlow;
vSkinOut = normal;
#endif
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uSkinCell;
uniform float uSkinDepth;
uniform vec3 uSkinTint;
uniform vec3 uSkinFlow;
uniform vec2 uSkinPupil;
uniform vec3 uSkinGlow;
varying vec3 vSkinPos;
#if SKIN_KIND == 13
varying vec3 vSkinFlow;
varying vec3 vSkinOut;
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
#if SKIN_KIND == 10 || SKIN_KIND == 11 || SKIN_KIND == 17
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
#if SKIN_KIND == 15 || SKIN_KIND == 16
// A line of half width w where x is nothing, as sharp as the pixel lets it be, and paler where it is finer than one.
float skinLine(float x, float w) {
  float px = max(fwidth(x), 1e-5);
  return clamp((w - abs(x)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px + 0.25);
}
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
  diffuseColor.rgb *= mix(0.78, tone, keep);
  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinTint, edging * 0.34 * keep * step(0.001, dot(uSkinTint, uSkinTint)));
  skinRough = root * 0.2 * keep;
  skinLit = uSkinGlow * mix(0.14, root * root + edging * 0.1, keep);
#elif SKIN_KIND == 14
  /* One feather, a part of its own: its points say how far along it they are
     (x, root to tip), how far across (y, edge to edge) and which it is (z; from
     one up, it has an eye near its tip). Its shaft, thick at the root; barbs
     that slant out to the edge and part here and there; light along the shaft. */
  float t = clamp(vSkinPos.x, 0.0, 1.0), v = vSkinPos.y, id = fract(vSkinPos.z);
  float out1 = abs(v);
  float comb = (t * 1.35 - out1 * 0.2) * 130.0;
  float thin = smoothstep(0.7, 1.7, fwidth(comb));
  float barbs = mix(0.5 + 0.5 * sin(comb), 0.5, thin);
  float locks = skinNoise(vec3((t * 1.35 - out1 * 0.2) * 17.0, sign(v) * 3.0 + id * 40.0, 0.0));
  float parted = smoothstep(0.62, 0.8, locks) * smoothstep(0.35, 0.95, out1) * smoothstep(0.12, 0.3, t);
  float stem = 1.0 - smoothstep(0.05 * (1.2 - t), 0.1 * (1.25 - t) + fwidth(v), out1);
  skinH = locks * 0.22 * out1 - parted * 0.3;
  // Its barbs and its shaft by what they are, not by the difference from one pixel to the next, which breaks up.
  skinGrad = vec3(cos(comb) * 7.0 * (1.0 - thin), -sign(v) * (0.4 + 2.4 * stem * (1.0 - stem)), 0.0);
  float tone = (0.9 + id * 0.16) * (0.86 + barbs * 0.16 + locks * 0.14) * (1.0 - parted * 0.38) * mix(0.62, 1.0, smoothstep(0.0, 0.2, t));
  diffuseColor.rgb *= tone;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.86, 0.6) * max(diffuseColor.r, 0.35), stem * 0.5);
  float ember = stem * (1.0 - t * 0.5) + smoothstep(0.6, 1.0, out1) * smoothstep(0.25, 0.9, t) * (0.35 + locks * 0.65) + pow(t, 3.0) * 0.8;
  if (vSkinPos.z >= 1.0) {
    // The eye in it: deep, a ring of gold, a heart of light.
    // (As round as it is drawn: souls/birdShape.ts, plume, says how wide the feather is there.)
    float there = (0.3 + 0.16 * sin(t * 3.14159)) * (1.0 - max(0.0, (t - 0.93) / 0.07)) + exp(-pow((t - 0.82) / 0.1, 2.0)) * 0.7;
    float r = length(vec2(t - 0.825, v * there * 0.076)) / 0.06;
    float soft = fwidth(r) + 0.04;
    float disc = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, r), inner = 1.0 - smoothstep(0.74 - soft, 0.74 + soft, r), heart = 1.0 - smoothstep(0.34 - soft, 0.34 + soft, r);
    vec3 eye = mix(uSkinTint, vec3(1.0, 0.5, 0.07), inner);
    // Its heart a drop, its point back along the shaft.
    float drop = length(vec2((t - 0.83) * (t < 0.83 ? 0.62 : 1.0), v * there * 0.076)) / 0.06;
    eye = mix(eye, uSkinTint * 0.6, 1.0 - smoothstep(0.36 - soft, 0.36 + soft, drop));
    diffuseColor.rgb = mix(diffuseColor.rgb, eye, disc * 0.94);
    ember = mix(ember, inner * 0.6 * (1.0 - heart * 0.8), disc);
  }
  skinRough = (1.0 - barbs) * 0.08;
  skinLit = uSkinGlow * mix(vec3(1.0), diffuseColor.rgb * 1.6, 0.6) * ember;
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
#endif
}
`;

const ROUGHNESS = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + skinRough, 0.02, 1.0);
`;

const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
#if SKIN_KIND == 13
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
    uSkinDepth: { value: options.depth ?? own.depth },
    uSkinTint: { value: new THREE.Color(options.tint ?? own.tint) },
    uSkinFlow: { value: new THREE.Vector3(...(options.flow ?? [0, 1, 0])).normalize() },
    uSkinGlow: { value: new THREE.Color(options.glow ?? 0x000000) },
    uSkinPupil: { value: new THREE.Vector2(...(options.pupil ?? [0.5, 0.5])) },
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
