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
  uniform float uT, uBreak, uGather, uChurn, uForm, uReveal, uGrand, uSize, uNight;
  uniform vec3 uAccent, uCore;
  uniform float uCoreR;
  uniform vec2 uToY;
  uniform vec3 uToCentre;
  attribute vec3 aFrom, aTo, aNFrom, aNTo, aCFrom, aCTo;
  attribute vec4 aSeed;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vGlow;

  float ease(float x) { return x * x * (3.0 - 2.0 * x); }
  float stag(float u, float s, float spread) { return ease(clamp((u - s * spread) / (1.0 - spread), 0.0, 1.0)); }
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
    #if ELEMENT == 5
      // Its head first.
      g = stag(uGather, mix(aSeed.y, 1.0 - hT, 0.75), 0.6);
    #endif
    float formOrder = mix(aSeed.z, hT, 0.7);
    #if ELEMENT == 5
      formOrder = mix(aSeed.z, 1.0 - hT, 0.75);
    #endif
    float f = stag(uForm, formOrder, 0.55);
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
      broken.y += 0.22 * b * aSeed.x * uGrand;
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
      matter = vec3(0.03, 0.035, 0.045);
      arc = normalize(aTo - uCore + vec3(0.0001)) * 0.55 * uGrand;
      float absorbed = smoothstep(0.55, 0.95, g) * (1.0 - smoothstep(0.04, 0.16, uForm));
      size = 1.0 - absorbed;
      glow = (1.0 - smoothstep(0.1, 0.5, f)) * smoothstep(0.02, 0.1, uForm) * 1.4;
    #elif ELEMENT == 5
      // Silver pins raise the new form, head first; it bursts into needles of light that rain back as its body.
      cocoon = aTo;
      face = aNTo;
      matter = vec3(0.78, 0.8, 0.84);
      vec3 outward = normalize(aTo - uToCentre + (r3 - 0.5) * 0.4);
      float burst = 1.0 - pow(1.0 - smoothstep(0.62, 1.0, uChurn), 3.0);
      float back = f;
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

    vec4 placed = modelMatrix * vec4(world, 1.0);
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
  uniform float uNight;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vGlow;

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
    #if ELEMENT == 4
      // Obsidian: a hard studio highlight and a thin film's colours at the edge.
      float spec = pow(max(dot(n, h), 0.0), 90.0) * 2.2;
      vec3 film = 0.5 + 0.5 * cos(6.2831 * (fres * 1.4 + vec3(0.0, 0.33, 0.67)));
      colour = vColor + spec + film * fres * 0.9 + uAccent * vGlow;
    #elif ELEMENT == 3 || ELEMENT == 5
      float spec = pow(max(dot(n, h), 0.0), 40.0) * (ELEMENT == 5 ? 1.4 : 0.35);
      colour += spec + fres * 0.18;
      colour += (ELEMENT == 5 ? vec3(0.92, 0.95, 1.0) : uAccent) * vGlow;
    #elif ELEMENT == 1
      float spec = pow(max(dot(n, h), 0.0), 60.0) * 1.6;
      colour += spec + vec3(0.9, 0.97, 1.0) * vGlow;
    #else
      float spec = pow(max(dot(n, h), 0.0), 30.0) * 0.4;
      colour += spec + vColor * vGlow * 1.6;
    #endif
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
