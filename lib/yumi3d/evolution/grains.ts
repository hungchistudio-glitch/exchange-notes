import * as THREE from "three";

import type { PetElement } from "@/lib/shop/elements";

import type { Grains } from "./sample";

/* =========================================================
   The grains an evolution is made of (Chi, 2026-12-13; her five clips)

   One instanced mesh: each grain knows where it stood on the old form and
   where it will stand on the new one, which way each surface faced and its
   colour there. Everything between is worked out on the GPU from a handful
   of uniforms (the parts of the timeline, timeline.ts), so a frame costs
   the CPU nothing but those.

   Every element shares the flow (break, gather, churn, form, reveal) and
   has its own matter in the middle, after one of the clips:

     fire    clip 4  lava blobs churning inside a glass membrane (membrane.ts)
     water   clip 2  glittering droplets tumbling as a crumpled sheet, then a ball
     grass   clip 5  green ink: a dense core whose tendrils grow out and fray
     wood    clip 1  pin art: the form raised in pins, an egg of pins with rings
     stone   clip 3  obsidian: shards drawn into black lobes, which crack apart
     divine  clip 1  silver pins raise the new form head first, burst into
                     needles of light, and rain back down as its body

   Since Chi's second look (2026-12-13: 更好更逼真), the grains are glossy
   and catch the light as they turn, a few flare; each is drawn stretched
   along its own motion over a frame (a shutter's blur, from how fast the
   phases run, `uRates`); and what is loose obeys simple physics: water
   falls and splashes, embers rise, leaves drift, obsidian shards are flung
   from the cracked mass on gravity's arcs and bounce on the floor before
   they fly home. Depth of field and bloom are the studio's (post.ts).

   Noise here is sums of sines, not simplex: the position is worked out for
   every vertex of every grain, and a phone has to keep up.
   ========================================================= */

export const ELEMENT_INDEX: Readonly<Record<PetElement, number>> = { fire: 0, water: 1, grass: 2, wood: 3, stone: 4, divine: 5 };

/** Each grain's shape: round for matter, a pin or a streak where it points, a shard for stone. */
function grainGeometry(element: PetElement, light: boolean): THREE.BufferGeometry {
  if (element === "fire" || element === "water") {
    const ball = new THREE.IcosahedronGeometry(1, element === "fire" && !light ? 1 : 0);
    // Round light on a few faces: the normal of a sphere, not of its facets.
    const p = ball.getAttribute("position");
    const n = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 1) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
      n.set([v.x, v.y, v.z], i * 3);
    }
    ball.setAttribute("normal", new THREE.BufferAttribute(n, 3));
    return ball;
  }
  if (element === "stone") return new THREE.TetrahedronGeometry(1, 0);
  // A pin (wood, divine) or a streak (grass): along +y from 0 to 1, rounded a little at the tip.
  const pin = new THREE.CylinderGeometry(element === "grass" ? 0.55 : 0.9, 1, 1, element === "grass" ? 4 : 6, 1, false);
  pin.translate(0, 0.5, 0);
  return pin;
}

const VERTEX = /* glsl */ `
  #define ELEMENT __ELEMENT__
  uniform float uT, uBreak, uGather, uChurn, uForm, uReveal, uGrand, uSize, uNight, uFloor, uBlur;
  uniform vec3 uAccent, uCore, uRates;
  uniform float uCoreR;
  uniform vec2 uToY;
  uniform vec3 uToCentre;
  attribute vec3 aFrom, aTo, aNFrom, aNTo, aCFrom, aCTo;
  attribute vec4 aSeed;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vGlow;
  varying float vSeed;
  varying float vLoose;

  float ease(float x) { return x * x * (3.0 - 2.0 * x); }
  float stag(float u, float s, float spread) { return ease(clamp((u - s * spread) / (1.0 - spread), 0.0, 1.0)); }
  // How fast stag() runs, per unit of u.
  float stagRate(float u, float s, float spread) { float x = clamp((u - s * spread) / (1.0 - spread), 0.0, 1.0); return 6.0 * x * (1.0 - x) / (1.0 - spread); }
  // Thrown from p with v under gravity for tau, bouncing once off the floor.
  vec3 thrown(vec3 p, vec3 v, float tau, float gravity) {
    vec3 q = p + v * tau + vec3(0.0, -0.5 * gravity * tau * tau, 0.0);
    float under = uFloor - q.y;
    if (under > 0.0) q.y = uFloor + under * 0.28;
    return q;
  }
  vec3 dirOf(vec2 s) {
    float z = s.x * 2.0 - 1.0;
    float a = s.y * 6.2831853;
    float r = sqrt(max(0.0, 1.0 - z * z));
    return vec3(r * cos(a), z, r * sin(a));
  }
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  vec3 flow(vec3 p) {
    return vec3(
      sin(p.y * 1.7 + uT * 0.6) + sin(p.z * 2.3 - uT * 0.4),
      sin(p.z * 1.9 + uT * 0.5) + sin(p.x * 2.1 + uT * 0.3),
      sin(p.x * 1.6 - uT * 0.7) + sin(p.y * 2.4 + uT * 0.5)) * 0.5;
  }
  vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
  mat3 along(vec3 d) {
    vec3 up = abs(d.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 x = normalize(cross(up, d));
    return mat3(x, d, cross(x, d));
  }
  mat3 tumble(vec3 r, float t) {
    float a = r.x * 6.283 + t * (1.0 + r.y * 2.0), b = r.z * 6.283 + t * 0.7;
    float ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
    return mat3(ca, sa, 0.0, -sa, ca, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cb, sb, 0.0, -sb, cb);
  }
  // The obsidian's lobes (membrane.ts draws the same mass).
  float lobes(vec3 d, float t) {
    float r = 0.0;
    for (int k = 0; k < 10; k++) {
      float fk = float(k);
      vec3 c = normalize(vec3(sin(fk * 2.1 + t * 0.37), cos(fk * 1.7 + t * 0.29), sin(fk * 3.3 + t * 0.23 + 1.0)));
      r = max(r, pow(max(dot(d, c), 0.0), 9.0) * (0.3 + 0.1 * sin(fk * 1.3)));
      r += pow(max(dot(d, c), 0.0), 3.0) * 0.035;
    }
    return r;
  }

  void main() {
    vec3 r3 = fract(aSeed.wzy * vec3(13.17, 7.31, 3.77) + aSeed.xyz * vec3(5.13, 11.7, 17.3));
    float hT = clamp((aTo.y - uToY.x) / max(1e-4, uToY.y - uToY.x), 0.0, 1.0);
    float b = stag(uBreak, aSeed.x, 0.55);
    float g = stag(uGather, aSeed.y, 0.5);
    float gRate = stagRate(uGather, aSeed.y, 0.5);
    #if ELEMENT == 5
      // Its head first.
      g = stag(uGather, mix(aSeed.y, 1.0 - hT, 0.75), 0.6);
      gRate = stagRate(uGather, mix(aSeed.y, 1.0 - hT, 0.75), 0.6);
    #endif
    float formOrder = mix(aSeed.z, hT, 0.7);
    #if ELEMENT == 5
      formOrder = mix(aSeed.z, 1.0 - hT, 0.75);
    #endif
    float f = stag(uForm, formOrder, 0.55);
    float fRate = stagRate(uForm, formOrder, 0.55);
    // Seconds since this grain came loose, and since it left the cocoon.
    float looseFor = b * 0.9;
    float flungFor = f * 1.1;
    float rv = stag(uReveal, aSeed.w, 0.45);

    // Off the old form: a little out from its surface, as if it loosened.
    vec3 broken = aFrom + aNFrom * (0.02 + 0.09 * aSeed.z) * b * uGrand;
    vec3 cocoon = uCore;
    vec3 face = aNFrom;
    vec3 matter = aCFrom;
    float glow = 0.0;
    float size = 1.0;
    float len = 1.0;
    vec3 arc = vec3(0.0);

    #if ELEMENT == 0
      // Lava in glass: seven blobs wander inside the membrane, the grains of each about its heart.
      // Loose, an ember rises on the heat and wavers.
      broken += vec3(sin(uT * 3.1 + aSeed.w * 40.0) * 0.06, 0.9 * looseFor * looseFor * (0.4 + aSeed.x), cos(uT * 2.7 + aSeed.z * 40.0) * 0.06) * b * uGrand;
      float fk = floor(aSeed.w * 7.0);
      float tc = uT * (0.55 + 0.6 * uChurn);
      vec3 heart = vec3(sin(tc * 0.9 + fk * 1.7), sin(tc * 1.1 + fk * 2.9) * 0.8, cos(tc * 0.8 + fk * 1.3)) * uCoreR * 0.42;
      float rr = pow(r3.z, 0.45) * uCoreR * (0.2 + 0.09 * sin(uT * 2.0 + fk) + 0.08 * hash(fk + 3.0));
      cocoon = uCore + heart + dirOf(r3.xy) * rr;
      // Molten: a dark crust where it cools, bright where it churns.
      float heat = 0.5 + 0.5 * sin(uT * 3.0 + fk * 2.0 + r3.x * 2.0 + length(dirOf(r3.xy) * 3.0));
      matter = mix(vec3(0.16, 0.008, 0.0), uAccent * 1.35, heat * heat);
      glow = (g * (1.0 - f)) * (0.5 + 0.8 * heat) + b * (1.0 - g) * 0.5;
      // Drawn into the molten hearts (cocoons.ts draws them), out again as the form begins.
      float melted = smoothstep(0.5, 0.92, g) * (1.0 - smoothstep(0.02, 0.16, uForm));
      size = mix(1.0, 1.6, g * (1.0 - f)) * (1.0 - melted);
      arc = vec3(0.0, 0.55 * uGrand * (0.4 + r3.x), 0.0);
    #elif ELEMENT == 1
      // Droplets as a crumpled sheet that tumbles, a few loose, then drawn into a ball of water.
      // Loose, a drop falls and splashes off the floor before it is drawn up.
      broken = thrown(broken, aNFrom * (0.3 + 0.5 * r3.z), looseFor, 6.5);
      vec3 d = dirOf(r3.xy);
      float ball = smoothstep(0.5, 0.95, uChurn);
      float fold = sin(d.x * 3.1 + uT * 0.7) * sin(d.y * 2.7 - uT * 0.5) + 0.6 * sin(d.z * 4.3 + uT * 0.9);
      float loose = step(0.62, sin(d.x * 5.3 + 1.0) * sin(d.y * 4.1) * sin(d.z * 6.2 + 2.0) + 0.5);
      float reach = 1.0 + (0.3 * fold + loose * 0.45 * r3.z) * (1.0 - ball);
      cocoon = uCore + rotY(d, uT * 0.4) * uCoreR * reach * mix(1.0, 0.78, ball);
      matter = uNight > 0.5 ? mix(vec3(0.42, 0.5, 0.6), vec3(0.92, 0.97, 1.0), r3.x) : mix(vec3(0.1, 0.16, 0.24), vec3(0.42, 0.55, 0.68), r3.x);
      float glint = step(0.972, aSeed.w);
      float twinkle = pow(0.5 + 0.5 * sin(uT * 8.0 + aSeed.x * 60.0), 6.0);
      glow = glint * (0.6 + 2.2 * twinkle) * g;
      size = 1.0 + glint * 1.6 * g;
    #elif ELEMENT == 2
      // Ink: a dense core, and strands that grow out of it and fray.
      // Loose, a fleck drifts down, rocking on the air.
      broken += vec3(sin(uT * 2.3 + aSeed.w * 30.0) * 0.1, -0.35 * looseFor * looseFor, cos(uT * 1.9 + aSeed.z * 30.0) * 0.1) * b;
      float strand = floor(aSeed.w * 180.0);
      vec3 sd = dirOf(vec2(hash(strand), hash(strand + 7.3)));
      vec3 cube = sd / max(max(abs(sd.x), abs(sd.y)), abs(sd.z));
      vec3 own = dirOf(r3.xy);
      vec3 ownCube = own / max(max(abs(own.x), abs(own.y)), abs(own.z));
      bool tendril = aSeed.w > 0.48;
      float grow = smoothstep(0.0, 0.85, uChurn) * (1.0 - smoothstep(0.82, 1.0, uChurn) * 0.6);
      float s = r3.z;
      vec3 root = uCore + cube * uCoreR * 0.4;
      vec3 out1 = normalize(cube + flow(root * 2.3 + vec3(s * 1.6)) * 0.9);
      float reach = uCoreR * 1.35 * grow * (0.45 + 0.55 * hash(strand + 1.7));
      vec3 path = root + out1 * s * reach + flow(root * 4.1 + vec3(s * 3.0)) * 0.3 * s * s * reach + (r3 - 0.5) * 0.07 * s * reach;
      cocoon = tendril ? path : uCore + ownCube * uCoreR * 0.4 * pow(r3.z, 0.35);
      face = tendril ? out1 : normalize(ownCube);
      matter = uNight > 0.5 ? uAccent * (0.9 + 0.5 * r3.x) : mix(vec3(0.015, 0.04, 0.025), uAccent * 0.35, 0.25 * r3.x);
      glow = uNight > 0.5 ? 0.5 * g * (1.0 - f) : 0.0;
      len = tendril ? 1.0 + 1.6 * grow : 0.6;
      arc = flow(aTo * 2.0) * 0.35;
    #elif ELEMENT == 3
      // Pin art: the old form bristles, the pins gather into an egg, and rings of growth climb it.
      broken += vec3(sin(uT * 2.0 + aSeed.w * 30.0) * 0.06, -0.25 * looseFor * looseFor, 0.0) * b;
      vec3 d = dirOf(r3.xy);
      vec3 shape = vec3(0.62, 0.84, 0.62);
      cocoon = uCore + d * shape * uCoreR;
      face = normalize(d / (shape * shape));
      float ring = sin(d.y * shape.y * 16.0 - uT * 4.0);
      float crest = smoothstep(0.55, 1.0, ring) * smoothstep(0.05, 0.4, uChurn);
      float stripe = 0.5 + 0.5 * sin((d.x + d.z) * 22.0 + sin(d.y * 9.0) * 2.0);
      matter = mix(vec3(0.84, 0.73, 0.56), vec3(0.5, 0.33, 0.18), stripe * 0.6);
      matter = mix(matter, uAccent * 1.3, crest);
      glow = crest * 0.8;
      len = 0.6 + 1.4 * b * (1.0 - f) + 1.6 * crest;
      arc = normalize(aTo - uToCentre + vec3(0.0001)) * 0.25;
    #elif ELEMENT == 4
      // Obsidian: the shards land on the black mass and sink into it; it cracks, and they fly.
      vec3 d = dirOf(r3.xy);
      cocoon = uCore + d * uCoreR * (0.72 + lobes(d, uT));
      // Loose, a shard drops and skips on the floor before the mass pulls it in.
      broken = thrown(broken, aNFrom * (0.4 + 0.4 * r3.z), looseFor, 9.8);
      matter = vec3(0.018, 0.02, 0.026);
      float absorbed = smoothstep(0.55, 0.95, g) * (1.0 - smoothstep(0.04, 0.16, uForm));
      size = 1.0 - absorbed;
      // A few shards are still hot from the crack as they fly.
      glow = (1.0 - smoothstep(0.05, 0.35, f)) * smoothstep(0.02, 0.1, uForm) * 1.2 * step(0.82, r3.z);
    #elif ELEMENT == 5
      // Silver pins raise the new form, head first; it bursts into needles of light that rain back as its body.
      cocoon = aTo;
      face = aNTo;
      matter = vec3(0.78, 0.8, 0.84);
      vec3 outward = normalize(aTo - uToCentre + (r3 - 0.5) * 0.4);
      float burst = 1.0 - pow(1.0 - smoothstep(0.62, 1.0, uChurn), 3.0);
      float back = f;
      broken.y += 0.35 * b * b * (0.5 + aSeed.x);
      cocoon += (outward * (1.2 + 1.4 * r3.z) + vec3(0.0, 0.5 + 0.8 * r3.x, 0.0)) * burst * uGrand * (1.0 - back);
      face = normalize(mix(face, outward, burst * (1.0 - back)));
      glow = burst * (1.0 - back) * 2.2 + smoothstep(0.3, 0.6, uChurn) * 0.25;
      len = 0.9 + 0.8 * b + burst * (1.0 - back) * 4.0;
      size = mix(1.0, 0.55, burst * (1.0 - back));
    #endif

    vec3 p = mix(broken, cocoon, g);
    #if ELEMENT == 5
      // Its burst is part of the cocoon; f brings each needle home.
      p = mix(p, aTo, smoothstep(0.0, 1.0, f));
      p.y += (1.0 - f) * f * 1.6 * uGrand * r3.y;
    #elif ELEMENT == 4
      // The mass cracks and flings its shards out on gravity's arcs; they hit the floor, skip, and fly home.
      vec3 out1 = normalize(aTo - uCore + (r3 - 0.5) * 0.9 + vec3(0.0001));
      vec3 v0 = out1 * (2.4 + 1.5 * r3.x) * uGrand + vec3(0.0, 2.0 + 1.4 * r3.y, 0.0);
      vec3 flung = thrown(cocoon, v0, flungFor, 9.8);
      p = mix(flung, aTo, smoothstep(0.45, 1.0, f));
      p = mix(mix(broken, cocoon, g), p, step(0.0001, f));
    #else
      p = mix(p, aTo, f) + arc * sin(3.14159 * f);
    #endif
    #if ELEMENT == 1
      // The water comes down in a spiral.
      p = uToCentre + rotY(p - uToCentre, (1.0 - f) * f * 3.2);
    #endif

    vec3 colour = mix(aCFrom, matter, g);
    colour = mix(colour, aCTo, f);
    face = normalize(mix(mix(aNFrom, face, g), aNTo, f));
    glow *= (1.0 - rv);

    // All at once where the old form stood, so it can go; gone as the new one takes over from them.
    float seen = smoothstep(0.0, 0.14, uBreak) * (1.0 - smoothstep(0.15, 1.0, rv)) * size;
    vec3 local = position;
    #if ELEMENT == 0 || ELEMENT == 1
      vec3 world = p + local * uSize * seen;
      vec3 n = normal;
    #elif ELEMENT == 4
      mat3 spin = tumble(r3, uT * 2.0 * (b * (1.0 - g) + f * (1.0 - rv)));
      vec3 world = p + spin * (local * vec3(1.0, 0.7, 1.2)) * uSize * seen;
      vec3 n = spin * normal;
    #else
      mat3 basis = along(face);
      float pinLength = len * uSize * 2.6;
      vec3 world = p + basis * (local * vec3(uSize * 0.32, pinLength, uSize * 0.32)) * seen;
      vec3 n = basis * normal;
    #endif

    // A shutter's blur: drawn stretched along its motion over a frame, thinner across it.
    vec3 velocity = (cocoon - broken) * gRate * uRates.y + (aTo - mix(broken, cocoon, g)) * fRate * uRates.z;
    #if ELEMENT == 4
      velocity += (v0 + vec3(0.0, -9.8 * flungFor, 0.0)) * 1.1 * (1.0 - smoothstep(0.45, 1.0, f)) * step(0.0001, f) * fRate * uRates.z;
    #endif
    float speed = length(velocity);
    if (speed > 1e-4 && uBlur > 0.0) {
      vec3 dir = velocity / speed;
      float stretch = min(1.0 + speed * 0.016 * uBlur / max(uSize, 1e-4), 3.5);
      vec3 offset = world - p;
      vec3 along = dir * dot(offset, dir);
      world = p + along * stretch + (offset - along) / sqrt(stretch);
    }

    vec4 placed = modelMatrix * vec4(world, 1.0);
    vSeed = aSeed.w;
    vLoose = clamp(b * (1.0 - g) + g * (1.0 - f) * 0.6 + f * (1.0 - rv), 0.0, 1.0);
    vWorld = placed.xyz;
    vNormal = normalize(mat3(modelMatrix) * n);
    vColor = colour;
    vGlow = glow;
    gl_Position = projectionMatrix * viewMatrix * placed;
  }
`;

const FRAGMENT = /* glsl */ `
  #define ELEMENT __ELEMENT__
  uniform vec3 uAccent;
  uniform float uNight, uT;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vGlow;
  varying float vSeed;
  varying float vLoose;

  // The studio's soft boxes, seen in a glossy surface: a key up and to the left, a strip to the right, the floor's horizon.
  // A rectangular soft box seen in a mirror-like surface: k is where it hangs, size its half width and height.
  float panel(vec3 r, vec3 k, vec2 size) {
    vec3 t1 = normalize(cross(k, vec3(0.0, 1.0, 0.0)));
    vec3 t2 = cross(t1, k);
    float f = dot(r, k);
    if (f <= 0.0) return 0.0;
    vec2 q = vec2(dot(r, t1), dot(r, t2)) / f;
    return (1.0 - smoothstep(size.x * 0.8, size.x, abs(q.x))) * (1.0 - smoothstep(size.y * 0.8, size.y, abs(q.y)));
  }
  float softboxes(vec3 r) {
    float key = panel(r, normalize(vec3(-0.35, 0.8, 0.5)), vec2(0.42, 0.26));
    float strip = panel(r, normalize(vec3(0.9, 0.25, 0.35)), vec2(0.07, 0.55));
    float horizon = smoothstep(-0.05, 0.1, r.y) * (1.0 - smoothstep(0.1, 0.4, r.y));
    return key * 2.2 + strip * 1.1 + horizon * (uNight > 0.5 ? 0.12 : 0.4);
  }

  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 l = normalize(vec3(0.35, 1.0, 0.55));
    vec3 v = normalize(cameraPosition - vWorld);
    float hemi = 0.5 + 0.5 * n.y;
    float diffuse = max(dot(n, l), 0.0);
    vec3 h = normalize(l + v);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 colour = vColor * (0.32 + 0.38 * hemi + 0.62 * diffuse);
    vec3 r = reflect(-v, n);
    #if ELEMENT == 4
      // Obsidian, black volcanic glass: nearly no colour of its own, the studio's soft boxes hard and white on its flat faces.
      colour = vColor * (0.6 + 0.4 * hemi) + softboxes(r) * 0.8 * vec3(0.94, 0.96, 1.0) + fres * 0.12 + uAccent * vGlow;
    #elif ELEMENT == 3 || ELEMENT == 5
      float spec = pow(max(dot(n, h), 0.0), 40.0) * (ELEMENT == 5 ? 1.4 : 0.35);
      colour += spec + fres * 0.18;
      colour += (ELEMENT == 5 ? vec3(0.92, 0.95, 1.0) : uAccent) * vGlow;
    #elif ELEMENT == 1
      float spec = pow(max(dot(n, h), 0.0), 60.0) * 1.6;
      colour += spec + softboxes(r) * 0.6 + vec3(0.9, 0.97, 1.0) * vGlow;
    #else
      float spec = pow(max(dot(n, h), 0.0), 30.0) * 0.4;
      colour += spec + softboxes(r) * 0.18 + vColor * vGlow * 1.6;
    #endif
    // One loose grain in five flares now and then as it turns to the light.
    float flare = step(0.8, fract(vSeed * 7.31)) * pow(0.5 + 0.5 * sin(uT * (5.0 + vSeed * 7.0) + vSeed * 91.0), 28.0);
    colour += vec3(1.0, 0.98, 0.94) * flare * vLoose * (uNight > 0.5 ? 2.6 : 1.4);
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export type GrainUniforms = {
  uT: { value: number };
  uBreak: { value: number };
  uGather: { value: number };
  uChurn: { value: number };
  uForm: { value: number };
  uReveal: { value: number };
  uGrand: { value: number };
  uSize: { value: number };
  uNight: { value: number };
  uFloor: { value: number };
  uBlur: { value: number };
  /** How fast break, gather and form run, per second of the screen. */
  uRates: { value: THREE.Vector3 };
  uAccent: { value: THREE.Color };
  uCore: { value: THREE.Vector3 };
  uCoreR: { value: number };
  uToY: { value: THREE.Vector2 };
  uToCentre: { value: THREE.Vector3 };
};

/** Each element's grain, as a fraction of the new form's size. */
const GRAIN_SIZE: Readonly<Record<PetElement, number>> = {
  fire: 0.02,
  water: 0.0095,
  grass: 0.0065,
  wood: 0.0085,
  stone: 0.019,
  divine: 0.0065,
};

export type GrainField = { mesh: THREE.Mesh; uniforms: GrainUniforms; dispose(): void };

/**
 * The grains from `from` (already placed in the studio's frame) to `to`.
 * Both must have the same count.
 */
export function makeGrains(element: PetElement, from: Grains, to: Grains, accent: string, night: boolean, light: boolean, random: () => number): GrainField {
  const count = Math.min(from.count, to.count);
  const shape = grainGeometry(element, light);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = shape.index;
  geometry.setAttribute("position", shape.getAttribute("position"));
  geometry.setAttribute("normal", shape.getAttribute("normal"));
  geometry.instanceCount = count;
  const attribute = (data: Float32Array, size: number) => new THREE.InstancedBufferAttribute(data.subarray(0, count * size), size);
  geometry.setAttribute("aFrom", attribute(from.position, 3));
  geometry.setAttribute("aTo", attribute(to.position, 3));
  geometry.setAttribute("aNFrom", attribute(from.normal, 3));
  geometry.setAttribute("aNTo", attribute(to.normal, 3));
  geometry.setAttribute("aCFrom", attribute(from.color, 3));
  geometry.setAttribute("aCTo", attribute(to.color, 3));
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i += 1) seeds[i] = random();
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));

  const uniforms: GrainUniforms = {
    uT: { value: 0 },
    uBreak: { value: 0 },
    uGather: { value: 0 },
    uChurn: { value: 0 },
    uForm: { value: 0 },
    uReveal: { value: 0 },
    uGrand: { value: 1 },
    uSize: { value: GRAIN_SIZE[element] },
    uNight: { value: night ? 1 : 0 },
    uFloor: { value: -1 },
    uBlur: { value: light ? 0.6 : 1 },
    uRates: { value: new THREE.Vector3() },
    uAccent: { value: new THREE.Color(accent) },
    uCore: { value: new THREE.Vector3() },
    uCoreR: { value: 0.8 },
    uToY: { value: new THREE.Vector2(to.low, to.high) },
    uToCentre: { value: to.centre.clone() },
  };
  const index = String(ELEMENT_INDEX[element]);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX.replace("__ELEMENT__", index),
    fragmentShader: FRAGMENT.replace("__ELEMENT__", index),
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  // Placed on the GPU: its own bounds mean nothing.
  mesh.frustumCulled = false;
  mesh.name = "evolution-grains";
  return {
    mesh,
    uniforms,
    dispose() {
      geometry.dispose();
      shape.dispose();
      material.dispose();
    },
  };
}
