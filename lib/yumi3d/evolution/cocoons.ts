import * as THREE from "three";

import type { PetElement } from "@/lib/shop/elements";

/* =========================================================
   What an element wraps its grains in (evolution/), and the studio's floor

   fire    a glass membrane, wobbling, its rim in a thin film's colours,
           that cracks along glowing seams and falls away (clip 4)
   stone   a black obsidian mass of tumbling lobes, volcanic glass with
           only the studio's hard soft boxes in it (no thin film: Chi saw a
           soap bubble), cracking with light that runs out from one point
           before it bursts into shards (clip 3)
   divine  two rings of light and a beam from above

   The floor is the studio's seamless sweep: a pool of the top light under
   the form, her reflection under it (the studio draws a mirrored copy
   first and the floor over it, part clear), and a ring of light that runs
   out across it as the new form arrives, and a soft contact shadow under
   whatever stands or floats over it (`uShadow`, `uShadowR`). The flash is a soft light over
   the moment the new form takes over from the grains.
   ========================================================= */

const NOISE = /* glsl */ `
  float lobes(vec3 d, float t) {
    float r = 0.0;
    for (int k = 0; k < 10; k++) {
      float fk = float(k);
      vec3 c = normalize(vec3(sin(fk * 2.1 + t * 0.37), cos(fk * 1.7 + t * 0.29), sin(fk * 3.3 + t * 0.23 + 1.0)));
      // Bulging lobes that meet in creases (clip 3).
      r = max(r, pow(max(dot(d, c), 0.0), 9.0) * (0.3 + 0.1 * sin(fk * 1.3)));
      r += pow(max(dot(d, c), 0.0), 3.0) * 0.035;
    }
    return r;
  }
  float seams(vec3 d) {
    return abs(sin(d.x * 9.0 + sin(d.y * 7.0) * 2.0) * sin(d.y * 11.0 + sin(d.z * 6.0) * 2.0) * sin(d.z * 8.0 + 1.0));
  }
`;

export type CocoonUniforms = {
  uT: { value: number };
  uShow: { value: number };
  uCrack: { value: number };
  uNight: { value: number };
  uAccent: { value: THREE.Color };
};

export type Cocoon = {
  /** Its meshes, placed about the cocoon's middle; the studio sizes and mirrors them. */
  parts: THREE.Mesh[];
  uniforms: CocoonUniforms;
  dispose(): void;
};

const membraneVertex = /* glsl */ `
  uniform float uT, uShow;
  varying vec3 vN, vW, vL;
  void main() {
    vec3 d = normalize(position);
    float wobble = sin(d.x * 3.0 + uT * 1.3) * sin(d.y * 2.6 - uT * 1.1) * 0.5 + sin(d.z * 4.1 + uT * 0.9) * 0.3;
    vec3 p = d * (1.0 + 0.07 * wobble) * mix(0.35, 1.0, uShow);
    vL = d;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * d);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const membraneFragment = /* glsl */ `
  uniform float uShow, uCrack, uNight;
  uniform vec3 uAccent;
  varying vec3 vN, vW, vL;
  ${NOISE}
  void main() {
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vW);
    float fres = pow(1.0 - abs(dot(n, v)), 2.2);
    vec3 film = 0.5 + 0.5 * cos(6.2831 * (fres * 1.2 + vL.y * 0.3 + vec3(0.0, 0.33, 0.67)));
    float seam = seams(vL);
    float open = uCrack * 0.85;
    if (seam < open) discard;
    float edge = (1.0 - smoothstep(open, open + 0.07, seam)) * step(0.001, uCrack);
    vec3 rim = uNight > 0.5 ? mix(vec3(0.92, 0.96, 1.0), film, 0.6) : mix(vec3(0.18, 0.2, 0.24), film * 0.75, 0.6);
    vec3 colour = rim * fres * 1.15 + uAccent * 0.12 * (1.0 - fres) + uAccent * edge * 2.6;
    float alpha = (0.07 + fres * (uNight > 0.5 ? 0.7 : 0.85) + edge) * uShow;
    gl_FragColor = vec4(colour, clamp(alpha, 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const obsidianVertex = /* glsl */ `
  uniform float uT, uShow;
  varying vec3 vN, vW, vL;
  ${NOISE}
  vec3 surface(vec3 d) { return d * (0.72 + lobes(d, uT)); }
  void main() {
    vec3 d = normalize(position);
    vec3 t1 = normalize(cross(d, abs(d.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 t2 = cross(d, t1);
    vec3 p0 = surface(d);
    vec3 p1 = surface(normalize(d + t1 * 0.012));
    vec3 p2 = surface(normalize(d + t2 * 0.012));
    vec3 n = normalize(cross(p1 - p0, p2 - p0));
    if (dot(n, d) < 0.0) n = -n;
    vL = d;
    vec4 w = modelMatrix * vec4(p0 * uShow, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const obsidianFragment = /* glsl */ `
  uniform float uCrack, uNight;
  uniform vec3 uAccent;
  varying vec3 vN, vW, vL;
  ${NOISE}
  // A rectangular soft box seen in a mirror-like surface: k is where it hangs, size its half width and height.
  float panel(vec3 r, vec3 k, vec2 size) {
    vec3 t1 = normalize(cross(k, vec3(0.0, 1.0, 0.0)));
    vec3 t2 = cross(t1, k);
    float f = dot(r, k);
    if (f <= 0.0) return 0.0;
    vec2 q = vec2(dot(r, t1), dot(r, t2)) / f;
    return (1.0 - smoothstep(size.x * 0.8, size.x, abs(q.x))) * (1.0 - smoothstep(size.y * 0.8, size.y, abs(q.y)));
  }
  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    vec3 r = reflect(-v, n);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    // Volcanic glass: black, and only the studio in it. A key up and to the left, a strip to the right, the floor's horizon.
    float key = panel(r, normalize(vec3(-0.35, 0.8, 0.5)), vec2(0.42, 0.26));
    float strip = panel(r, normalize(vec3(0.9, 0.25, 0.35)), vec2(0.07, 0.55));
    float horizon = smoothstep(-0.05, 0.1, r.y) * (1.0 - smoothstep(0.1, 0.4, r.y)) * (uNight > 0.5 ? 0.12 : 0.4);
    vec3 colour = vec3(0.008, 0.009, 0.012) + (key * 2.0 + strip * 1.0 + horizon) * vec3(0.94, 0.96, 1.0) + fres * vec3(0.16, 0.17, 0.2);
    // Cracks run out from one point over the front, light pouring through them, widening as it opens.
    float reached = smoothstep(1.0 - 2.4 * uCrack, 1.0 - 2.4 * uCrack + 0.25, dot(normalize(vL), normalize(vec3(0.25, 0.55, 0.8))));
    float seam = seams(vL * 1.3);
    float width = 0.025 + 0.1 * uCrack;
    float line = (1.0 - smoothstep(0.0, width, seam)) * reached * step(0.001, uCrack);
    float core = (1.0 - smoothstep(0.0, width * 0.35, seam)) * reached;
    colour += uAccent * line * (1.6 + 2.4 * uCrack) + vec3(1.0, 0.95, 0.85) * core * 2.2 * uCrack;
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const lightFragment = /* glsl */ `
  uniform float uShow, uNight;
  uniform vec3 uAccent;
  varying vec2 vUv;
  void main() {
    // The beam: bright above, gone at the floor; the rings: even.
    float along = vUv.y;
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float a = uShow * (0.06 + 0.22 * along) * (0.4 + 0.6 * across);
    vec3 colour = uNight > 0.5 ? mix(vec3(1.0), uAccent, 0.3) : vec3(0.55, 0.62, 0.75);
    gl_FragColor = vec4(colour, a * (uNight > 0.5 ? 1.0 : 0.6));
    #include <colorspace_fragment>
  }
`;
const lightVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const ringFragment = /* glsl */ `
  uniform float uShow, uNight;
  uniform vec3 uAccent;
  void main() {
    vec3 colour = uNight > 0.5 ? mix(vec3(1.0), uAccent, 0.25) * 1.6 : vec3(0.36, 0.44, 0.6);
    gl_FragColor = vec4(colour, uShow * (uNight > 0.5 ? 0.42 : 0.4));
    #include <colorspace_fragment>
  }
`;

/* Lava (clip 4): a liquid surface rolling over itself, molten where it is
   hot, a dark skin where it cools, and a wet highlight from the top light. */
const lavaVertex = /* glsl */ `
  uniform float uT;
  varying vec3 vN, vW, vL;
  void main() {
    vec3 d = normalize(position);
    float seed = modelMatrix[3].x * 3.1 + modelMatrix[3].y * 1.7;
    float wobble = sin(d.x * 2.6 + uT * 1.6 + seed) * sin(d.y * 2.2 - uT * 1.3) * 0.12 + sin(d.z * 3.4 + uT * 1.1 + seed) * 0.06;
    vec3 p = d * (1.0 + wobble);
    vL = d + vec3(seed);
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * d);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const lavaFragment = /* glsl */ `
  uniform float uT;
  uniform vec3 uAccent;
  varying vec3 vN, vW, vL;
  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 2.0);
    // Broad slow currents, not spots: the skin is where two of them fold over.
    float flow = sin(vL.x * 2.2 + uT * 0.9 + sin(vL.y * 2.6 - uT * 0.7) * 1.6) + sin(vL.z * 2.4 - uT * 0.8 + sin(vL.x * 3.1) * 1.2);
    float skin = smoothstep(0.4, 1.3, flow);
    // Deep red through and through, hotter toward the eye, darker at the rim.
    // Kept under the tone curve's shoulder, where red stays red rather than turning orange.
    vec3 core = vec3(0.92, 0.075, 0.012);
    vec3 body = vec3(0.4, 0.012, 0.005);
    vec3 hot = mix(body, core, pow(1.0 - fres, 2.0));
    vec3 cool = vec3(0.12, 0.004, 0.002);
    vec3 colour = mix(hot, cool, skin * 0.8);
    vec3 r = reflect(-v, n);
    colour += pow(max(dot(r, normalize(vec3(-0.3, 0.85, 0.45))), 0.0), 90.0) * 1.8;
    colour += pow(max(dot(r, normalize(vec3(0.85, 0.2, 0.4))), 0.0), 40.0) * 0.35;
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const LAVA_HEARTS = 7;
const lavaHash = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
/** Where lava heart `k` is and how big, about the cocoon's middle (grains.ts works out the same). */
export function lavaHeart(k: number, seconds: number, churn: number, radius: number, out: THREE.Vector3): number {
  const tc = seconds * (0.55 + 0.6 * churn);
  out.set(Math.sin(tc * 0.9 + k * 1.7), Math.sin(tc * 1.1 + k * 2.9) * 0.8, Math.cos(tc * 0.8 + k * 1.3)).multiplyScalar(radius * 0.42);
  return radius * (0.2 + 0.09 * Math.sin(seconds * 2 + k) + 0.08 * lavaHash(k + 3));
}

function uniformsFor(accent: string, night: boolean): CocoonUniforms {
  return {
    uT: { value: 0 },
    uShow: { value: 0 },
    uCrack: { value: 0 },
    uNight: { value: night ? 1 : 0 },
    uAccent: { value: new THREE.Color(accent) },
  };
}

/** What `element` wraps its grains in; null where the grains are all it needs. */
export function makeCocoon(element: PetElement, accent: string, night: boolean, phone: boolean): Cocoon | null {
  const uniforms = uniformsFor(accent, night);
  const owned: Array<THREE.BufferGeometry | THREE.Material> = [];
  const own = <T extends THREE.BufferGeometry | THREE.Material>(thing: T) => { owned.push(thing); return thing; };
  const parts: THREE.Mesh[] = [];

  if (element === "fire") {
    // Seven molten hearts, where the lava grains gather (grains.ts moves them the same way, `lavaHeart`).
    const lava = own(new THREE.ShaderMaterial({ uniforms, vertexShader: lavaVertex, fragmentShader: lavaFragment }));
    const ball = own(new THREE.IcosahedronGeometry(1, phone ? 4 : 6));
    for (let k = 0; k < LAVA_HEARTS; k += 1) {
      const heart = new THREE.Mesh(ball, lava);
      heart.name = `evolution-lava-${k}`;
      heart.userData.heart = k;
      parts.push(heart);
    }
    const glass = new THREE.Mesh(
      own(new THREE.IcosahedronGeometry(1, phone ? 14 : 22)),
      own(new THREE.ShaderMaterial({ uniforms, vertexShader: membraneVertex, fragmentShader: membraneFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide })),
    );
    glass.name = "evolution-membrane";
    glass.renderOrder = 2;
    parts.push(glass);
  } else if (element === "stone") {
    const mass = new THREE.Mesh(
      own(new THREE.IcosahedronGeometry(1, phone ? 28 : 40)),
      own(new THREE.ShaderMaterial({ uniforms, vertexShader: obsidianVertex, fragmentShader: obsidianFragment })),
    );
    mass.name = "evolution-obsidian";
    parts.push(mass);
  } else if (element === "divine") {
    const additive = night ? THREE.AdditiveBlending : THREE.NormalBlending;
    const beam = new THREE.Mesh(
      own(new THREE.CylinderGeometry(0.5, 1.15, 5.5, 48, 1, true)),
      own(new THREE.ShaderMaterial({ uniforms, vertexShader: lightVertex, fragmentShader: lightFragment, transparent: true, depthWrite: false, blending: additive, side: THREE.DoubleSide })),
    );
    beam.name = "evolution-beam";
    beam.position.y = 2.2;
    beam.renderOrder = 3;
    const ringMaterial = own(new THREE.ShaderMaterial({ uniforms, vertexShader: lightVertex, fragmentShader: ringFragment, transparent: true, depthWrite: false, blending: additive }));
    const rings = [0.98, 1.16].map((radius, i) => {
      const ring = new THREE.Mesh(own(new THREE.TorusGeometry(radius, 0.0032 + i * 0.0012, 6, 200)), ringMaterial);
      ring.name = `evolution-halo-${i}`;
      ring.renderOrder = 3;
      return ring;
    });
    parts.push(beam, ...rings);
  } else {
    return null;
  }
  return {
    parts,
    uniforms,
    dispose() {
      for (const thing of owned) thing.dispose();
    },
  };
}

/* The floor */

const floorVertex = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vXZ = w.xz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const floorFragment = /* glsl */ `
  uniform vec3 uBase, uPool, uFar, uRingColour;
  uniform float uRing, uRingStrength, uNear, uShadow, uShadowR, uFade;
  varying vec2 vXZ;
  void main() {
    float r = length(vXZ * vec2(1.0, 1.25));
    vec3 colour = mix(uPool, uBase, smoothstep(0.0, 2.4, r));
    colour = mix(colour, uFar, smoothstep(2.2, 7.0, r));
    float shade = 1.0 - smoothstep(0.0, uShadowR, r);
    colour *= 1.0 - uShadow * shade * shade;
    colour += uRingColour * uRingStrength * exp(-pow((r - uRing) * 7.0, 2.0));
    float alpha = mix(uNear, 1.0, smoothstep(1.4, 4.5, r)) * uFade;
    gl_FragColor = vec4(colour, alpha);
    #include <colorspace_fragment>
  }
`;

export type Floor = {
  mesh: THREE.Mesh;
  uniforms: {
    uRing: { value: number };
    uRingStrength: { value: number };
    uFade: { value: number };
    uShadow: { value: number };
    uShadowR: { value: number };
  };
  /** Its shadow's strength where nothing is over it. */
  shadow: number;
  dispose(): void;
};

const FLOOR_ORDER = 1;

/**
 * Puts a form (`over`) in front of the floor, or its reflection under it.
 *
 * The floor is part clear and drawn over the reflections, so it sits among
 * the clear parts of the forms, and whatever it is drawn after has to write
 * its depth to be seen. A clear part that does not (the galaxy snail's shell,
 * a fin, a glass bowl) was painted out from the horizon down (Chi,
 * 2026-12-14). Each part keeps its place among its form's others; a form
 * stays under its cocoon's membrane (2), and a reflection under the cocoon's.
 * Groups are left alone: three.js sorts by a Group's order before any part's.
 */
export function layerForm(form: THREE.Object3D, over: boolean) {
  form.traverse(part => {
    if ((part as THREE.Group).isGroup) return;
    part.renderOrder = (over ? FLOOR_ORDER + 0.1 : -1) + Math.min(8, Math.max(0, part.renderOrder)) / 10;
  });
}

/**
 * The studio's floor at `y`, in Cosmic's black or Standard's white.
 * `toned`: the picture is tone mapped afterwards (post.ts), so its colours
 * are given as what the curve turns into them.
 */
export function makeFloor(y: number, night: boolean, accent: string, toned?: (colour: THREE.Color) => THREE.Color): Floor {
  const colour = (hex: string | THREE.Color) => { const c = new THREE.Color(hex); return toned ? toned(c) : c; };
  const uniforms = {
    uBase: { value: colour(night ? "#0b0e13" : "#e2e6ec") },
    uPool: { value: colour(night ? "#1b222d" : "#fbfcfd") },
    uFar: { value: colour(night ? "#030407" : "#eef1f5") },
    uRingColour: { value: colour(new THREE.Color(accent).lerp(new THREE.Color(night ? "#ffffff" : "#3a4b66"), 0.45)) },
    uRing: { value: 0 },
    uRingStrength: { value: 0 },
    uNear: { value: night ? 0.7 : 0.84 },
    uShadow: { value: night ? 0.05 : 0.14 },
    uShadowR: { value: 0.95 },
    uFade: { value: 1 },
  };
  const geometry = new THREE.PlaneGeometry(40, 40, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: floorVertex, fragmentShader: floorFragment, transparent: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  mesh.renderOrder = FLOOR_ORDER;
  mesh.name = "evolution-floor";
  return { mesh, uniforms, shadow: uniforms.uShadow.value, dispose() { geometry.dispose(); material.dispose(); } };
}

/* The flash */

export type Flash = { sprite: THREE.Sprite; set(strength: number, size: number): void; dispose(): void };

export function makeFlash(accent: string, night: boolean): Flash {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const d = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
    const a = Math.max(0, 1 - d) ** 2.2;
    data.set([255, 255, 255, Math.round(a * 255)], (y * size + x) * 4);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.needsUpdate = true;
  const tone = new THREE.Color(accent).lerp(new THREE.Color("#ffffff"), night ? 0.55 : 0.2);
  const material = new THREE.SpriteMaterial({
    map: texture,
    color: tone,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: night ? THREE.AdditiveBlending : THREE.NormalBlending,
    opacity: 0,
  });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 5;
  sprite.name = "evolution-flash";
  return {
    sprite,
    set(strength, scale) {
      material.opacity = Math.max(0, Math.min(1, strength)) * (night ? 0.9 : 0.42);
      sprite.scale.setScalar(scale);
      sprite.visible = strength > 0.002;
    },
    dispose() { texture.dispose(); material.dispose(); },
  };
}
