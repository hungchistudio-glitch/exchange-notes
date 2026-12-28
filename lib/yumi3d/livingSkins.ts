import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { GAP_HALF, SHELL_DEPTH, SHELL_RADIUS, TUBE_RADIUS } from "./anatomy";
import { seeded, type Rand } from "./outfitKit";
import { BODY_ORDER, solidThatFades } from "./realism/layers";
import { shapes } from "./shapes";
import { paintVeins, VEIN_HEIGHT, VEIN_WIDTH, type VeinPalette } from "./veinPainting";
import type { VeinReply, VeinRequest } from "./veinWorker";

/* =========================================================
   Living skins: Yumi's shell as a specimen under a scientific eye

   Chi, 2026-12-07, from four references (an X-ray mantis with a garden in
   its head, a point-cloud octopus with its tracking numbers, a macro iris
   whose fibres drift, and a white creature under an electron microscope
   with hairs that sway): 徹底清楚了解這些質感的品質細節及顏色風格，去取代
   商城裡的 yumi skin 選項. She chose all four, and asked that they cost
   much more than any finish before them, because on Yumi they move as the
   films do. Then: 把他們做到無敵細緻，但不影響整體 app 使用順暢度.

   Each is more than a repainted shell: the shell's own material is hidden
   while one is on (outfit.ts) and the skin brings its own body and what
   lives in it, ticking every frame from one clock.

   - xray   透視標本玻璃: a glass body, clear in the middle and bright at
            its edges (pearl sheen), faint segment rings; inside, tissue
            whose density moves along her like peristalsis, red-orange veins
            that taper and branch with nodes at their forks, pale nerve cords
            with ganglia, pulsing; cells with nuclei and cilia drifting, a
            drift of plankton specks, a few flowers in the bend.
   - scan   點陣掃描: a halftone of dots whose size is the light falling on
            them, finer dots thinning the shadows as a point cloud thins, a
            scan line with a crisp front and an afterglow, a lattice lifting
            off it, two rows of suckers drawn in dots that grip in a wave,
            and tracking marks (brackets, a crosshair, a reading that ticks)
            following points along her.
   - iris   虹膜纖維: fibres in two layers running round the tube, a collarette
            ridge zig-zagging along her inner side, crypts between bundles,
            contraction furrows, pigment flecks, a limbal ring; the fibres
            drift and the whole iris breathes, under a cornea that only
            reflects.
   - sem    電顯白瓷絨毛: porcelain bone in rings, beaded and pored, lit as an
            electron microscope lights things (faces turned to it grey, edges
            bright); long hairs below, swaying, and short fur all over that
            beats as cilia do, in waves along her (Chi, 2026-12-08: the
            threads that rose from her top became this fur), parts under a
            finger, stands where the scan ring passes and glints at its
            tips; drops that swell.

   Smoothness (the second half of Chi's ask):
   - The detail lives in fragment shaders. They cost only the pixels Yumi
     covers, and every pattern fades to its average where it would be finer
     than a pixel (fwidth), so a small Yumi is cheap and never shimmers.
   - Geometry is instanced, and thinned by her size on screen: `update`
     takes `shellPx`, the device pixels her C's outer radius spans
     (`livingDetail`). A key-sized Yumi draws a quarter of the hairs and no
     tracking marks; the shop's stage draws everything.
   - Motion is computed on the GPU from one clock where it can be (hairs,
     specks, tracking marks); the CPU moves at most a few dozen instances a
     frame and allocates nothing.
   - Every colour is a uniform and every shader's source is the same for its
     family, so the four colourways of a family share their programs.
   ========================================================= */

export type LivingFamily = "xray" | "scan" | "iris" | "sem";

type XrayPalette = { body: string; edge: string; vein: string; capillary: string; jewels: string[]; blooms: [string, string] };
type ScanPalette = { ground: string; dot: string; hot: string; lattice: string; pearl: string; sheen: string; core: string };
type IrisPalette = { deep: string; base: string; light: string; white: string };
type SemPalette = { body: string; hair: string; edge: string; drop: string; sheen: string; metalness: number; roughness: number };

type Spec =
  | { family: "xray"; seed: number; palette: XrayPalette }
  | { family: "scan"; seed: number; palette: ScanPalette }
  | { family: "iris"; seed: number; palette: IrisPalette }
  | { family: "sem"; seed: number; palette: SemPalette };

const SPECS: Record<string, Spec> = {
  "lv-xray-mint": { family: "xray", seed: 11, palette: { body: "#7fe3c9", edge: "#c9aaff", vein: "#ff5426", capillary: "#ff9a5c", jewels: ["#56b4ff", "#ff8cc6", "#8ef0a8", "#ffd36e", "#b9a2ff"], blooms: ["#ffffff", "#b79cff"] } },
  "lv-xray-amber": { family: "xray", seed: 12, palette: { body: "#ffc46e", edge: "#ff86ae", vein: "#c4102a", capillary: "#ff6a3d", jewels: ["#2fd6c4", "#ffe9a3", "#ff6f91", "#7ec8ff"], blooms: ["#fff4dc", "#ff9ec0"] } },
  "lv-xray-rose": { family: "xray", seed: 13, palette: { body: "#ffb3cb", edge: "#b8a0ff", vein: "#7a2dff", capillary: "#d06bff", jewels: ["#7fe3c9", "#ffd36e", "#5fa8ff", "#ffffff"], blooms: ["#ffffff", "#ffd1e2"] } },
  "lv-xray-ice": { family: "xray", seed: 14, palette: { body: "#86c4f2", edge: "#f0f7ff", vein: "#ff6a4a", capillary: "#ffb08a", jewels: ["#ff8cc6", "#ffd36e", "#8ef0a8", "#c9aaff"], blooms: ["#ffffff", "#9fd8ff"] } },

  "lv-scan-abyss": { family: "scan", seed: 21, palette: { ground: "#0a1730", dot: "#2f70bd", hot: "#dcefff", lattice: "#e8f2ff", pearl: "#e6f0ff", sheen: "#ffd8cf", core: "#b8262a" } },
  "lv-scan-ember": { family: "scan", seed: 22, palette: { ground: "#1a0d0a", dot: "#d4512b", hot: "#ffe0b0", lattice: "#ffc29a", pearl: "#ffe6cc", sheen: "#ffe3b8", core: "#e0a12f" } },
  "lv-scan-sonar": { family: "scan", seed: 23, palette: { ground: "#03130e", dot: "#1fcf8c", hot: "#d8ffec", lattice: "#97ffd0", pearl: "#dcfff0", sheen: "#c7ffe6", core: "#0d6a49" } },
  "lv-scan-gilt": { family: "scan", seed: 24, palette: { ground: "#13101a", dot: "#c9a44c", hot: "#fff2c6", lattice: "#f4de9c", pearl: "#fff1d0", sheen: "#ffe9b0", core: "#7b1f2c" } },

  "lv-iris-coral": { family: "iris", seed: 31, palette: { deep: "#541a12", base: "#d65e3c", light: "#ffae86", white: "#f1dccf" } },
  "lv-iris-hazel": { family: "iris", seed: 32, palette: { deep: "#2a180a", base: "#94601f", light: "#d6a94c", white: "#c4d49a" } },
  "lv-iris-glacier": { family: "iris", seed: 33, palette: { deep: "#122a46", base: "#5689b6", light: "#b9dbef", white: "#eef6fb" } },
  "lv-iris-amethyst": { family: "iris", seed: 34, palette: { deep: "#1f0f3c", base: "#7a4cbd", light: "#ccb0f3", white: "#efe4ff" } },

  "lv-sem-bone": { family: "sem", seed: 41, palette: { body: "#e2ddd2", hair: "#f2efe8", edge: "#ffffff", drop: "#f6faff", sheen: "#ffffff", metalness: 0, roughness: 0.55 } },
  "lv-sem-obsidian": { family: "sem", seed: 42, palette: { body: "#26262b", hair: "#3a3b41", edge: "#a7aeb8", drop: "#c8d2dd", sheen: "#9aa2ad", metalness: 0.1, roughness: 0.42 } },
  "lv-sem-gold": { family: "sem", seed: 43, palette: { body: "#c7a356", hair: "#e6cd88", edge: "#fff1c6", drop: "#fff6de", sheen: "#ffe8a8", metalness: 0.7, roughness: 0.36 } },
  "lv-sem-frost": { family: "sem", seed: 44, palette: { body: "#a9bdd2", hair: "#d6e4f2", edge: "#eef8ff", drop: "#e6f5ff", sheen: "#f2fbff", metalness: 0.05, roughness: 0.5 } },
};

export const LIVING_SKIN_IDS: readonly string[] = Object.keys(SPECS);

export function isLivingSkin(id: string | null | undefined): boolean {
  return !!id && id in SPECS;
}

export function livingFamily(id: string | null | undefined): LivingFamily | undefined {
  return id ? SPECS[id]?.family : undefined;
}

export type LivingSkin = {
  family: LivingFamily;
  /** In the shell's own group's space: added beside the shell, it stands where the shell stands. */
  object: THREE.Group;
  /**
   * `seconds` since it was put on (held still for reduced motion); `fade` is
   * the shell's opacity; `shellPx` the device pixels her C's outer radius
   * spans (undefined: draw everything, as a thumbnail does).
   */
  update(seconds: number, fade: number, shellPx?: number): void;
  /** A finger on her, as a ray in world space (null: let go). Only a skin with fur does anything with it. */
  touch?(ray: THREE.Ray | null): void;
  dispose(): void;
};

/**
 * How much of a skin's instanced geometry is drawn for a Yumi whose C spans
 * `shellPx` device pixels: all of it from 360, a quarter at 60 and below.
 */
export function livingDetail(shellPx?: number): number {
  if (shellPx === undefined || !Number.isFinite(shellPx)) return 1;
  return THREE.MathUtils.clamp((shellPx - 60) / 300, 0.25, 1);
}

/** Model units per device pixel at her size, for strands that must never be thinner than a pixel. */
const unitsPerPixel = (shellPx?: number) => (shellPx && shellPx > 0 ? (SHELL_RADIUS + TUBE_RADIUS) / shellPx : 0);

// ------------------------------------------------------------------ shape

const ARC = Math.PI * 2 - GAP_HALF * 2;
const thetaAt = (u: number) => GAP_HALF + u * ARC;

/** A point on (or, with `lift`, off) the tube, at `theta` round the C and `phi` round the tube; phi 0 is the outer side, PI/2 faces the viewer. */
function surface(theta: number, phi: number, lift = 1, target = new THREE.Vector3()) {
  const r = TUBE_RADIUS * lift;
  const ring = SHELL_RADIUS + r * Math.cos(phi);
  return target.set(ring * Math.cos(theta), ring * Math.sin(theta), r * Math.sin(phi) * SHELL_DEPTH);
}

function surfaceNormal(theta: number, phi: number, target = new THREE.Vector3()) {
  return target.set(Math.cos(phi) * Math.cos(theta), Math.cos(phi) * Math.sin(theta), Math.sin(phi) / SHELL_DEPTH).normalize();
}

/** The C at a tube radius of its own, with its two rounded ends, as the shell is built (actor.ts). */
function body(material: THREE.Material, tube = TUBE_RADIUS, radial = 32, tubular = 220) {
  const g = new THREE.Group();
  const torus = new THREE.Mesh(shapes.torus(SHELL_RADIUS, tube, radial, tubular, ARC), material);
  torus.rotation.z = GAP_HALF;
  torus.scale.z = SHELL_DEPTH;
  g.add(torus);
  for (const angle of [GAP_HALF, -GAP_HALF]) {
    const cap = new THREE.Mesh(shapes.sphere(tube, 32, 20), material);
    cap.position.set(Math.cos(angle) * SHELL_RADIUS, Math.sin(angle) * SHELL_RADIUS, 0);
    cap.scale.z = SHELL_DEPTH;
    g.add(cap);
  }
  return g;
}

/*
 * The bare C's box, as the old skins' thumbnails were framed by it. A skin's
 * own box is no guide: the plankton's positions are where each speck began
 * (u, phi, depth; the GPU places them), and the SEM fur bends where the
 * GPU says. Kept on the skin as `userData.frame` for
 * thumbnails.ts, and given to geometry the GPU places, so nothing that
 * reads a bound reads nonsense.
 */
let shellFrame: THREE.Box3 | null = null;
function livingFrame(): THREE.Box3 {
  if (!shellFrame) {
    const material = new THREE.MeshBasicMaterial();
    const c = body(material, TUBE_RADIUS, 8, 48);
    c.updateMatrixWorld(true);
    // Precise: from its vertices, so the pose's turn in thumbnails.ts is the only widening.
    shellFrame = new THREE.Box3().setFromObject(c, true);
    c.traverse(child => { if (child instanceof THREE.Mesh) child.geometry.dispose(); });
    material.dispose();
  }
  return shellFrame.clone();
}

function placedOnTheGpu(geometry: THREE.BufferGeometry) {
  geometry.boundingBox = livingFrame();
  geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
}

/**
 * Which of its layers is drawn when: what is solid of it where her own body
 * is, what can be seen through after. three.js goes by the order of the group
 * a thing is in before its own, so a solid body's group has none: it had, and
 * was drawn after every coat, and over the marks that track it (2026-12-28).
 */
function ordered<T extends THREE.Object3D>(object: T, order: number): T {
  let clear = false;
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const { transparent } = child.material as THREE.Material;
    child.renderOrder = transparent ? order : BODY_ORDER + order / 100;
    clear ||= transparent;
  });
  if (!(object instanceof THREE.Mesh)) object.renderOrder = clear ? order : 0;
  return object;
}

const UP = new THREE.Vector3(0, 1, 0);
const OUT = new THREE.Vector3(0, 0, 1);

/** Materials and the opacity each has when the shell is fully shown. */
function fader() {
  const base = new Map<THREE.Material, number>();
  return {
    keep<M extends THREE.Material>(material: M, opacity = 1): M {
      base.set(material, opacity);
      material.opacity = opacity;
      return opacity === 1 && material.depthWrite && material.blending === THREE.NormalBlending ? solidThatFades(material) : material;
    },
    fade(fade: number) {
      for (const [material, opacity] of base) material.opacity = opacity * fade;
    },
  };
}

// ---------------------------------------------------------------- shaders

const f = (n: number) => n.toFixed(6);

const GLSL_COMMON = /* glsl */ `
varying vec2 vLivingUv;
uniform float uTime;
const float LV_SHELL = ${f(SHELL_RADIUS)};
const float LV_TUBE = ${f(TUBE_RADIUS)};
const float LV_DEPTH = ${f(SHELL_DEPTH)};
const float LV_GAP = ${f(GAP_HALF)};
const float LV_ARC = ${f(ARC)};
float lvHash(float n) { return fract(sin(n * 127.1 + 0.37) * 43758.5453123); }
float lvHash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
/* Value noise that repeats every period cells in y, which runs round the tube. */
float lvNoise(vec2 p, float period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float y0 = mod(i.y, period);
  float y1 = mod(i.y + 1.0, period);
  float a = lvHash2(vec2(i.x, y0));
  float b = lvHash2(vec2(i.x + 1.0, y0));
  float c = lvHash2(vec2(i.x, y1));
  float d = lvHash2(vec2(i.x + 1.0, y1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
/* A point of the tube: u along the C, phi round the tube, lift its radius. */
vec3 lvTorus(float u, float phi, float lift) {
  float theta = LV_GAP + u * LV_ARC;
  float r = LV_TUBE * lift;
  float ring = LV_SHELL + r * cos(phi);
  return vec3(ring * cos(theta), ring * sin(theta), r * sin(phi) * LV_DEPTH);
}
`;

/* Fragment shaders only (derivatives). lvBump is three's perturbNormalArb
   (bumpmap_pars_fragment), for a height worked out here rather than read
   from a map. */
const GLSL_BUMP = /* glsl */ `
/* How far a pattern of this frequency is from being finer than a pixel: 1 sharp, 0 an average. */
float lvSharp(float x, float from, float to) { return 1.0 - smoothstep(from, to, fwidth(x)); }
vec3 lvBump(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz));
  vec3 vSigmaY = normalize(dFdy(surf_pos.xyz));
  vec3 R1 = cross(vSigmaY, surf_norm);
  vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDir;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;

type Injection = {
  uniforms: Record<string, THREE.IUniform>;
  pars?: string;
  vertexPars?: string;
  /** After begin_vertex: `transformed` (local) can be moved. */
  vertex?: string;
  /** In place of project_vertex: must set `mvPosition` and `gl_Position`. */
  project?: string;
  /** After the projection and point size, before logdepthbuf_vertex. */
  vertexEnd?: string;
  afterColor?: string;
  afterNormal?: string;
  beforeOpaque?: string;
};

function inject(material: THREE.Material, key: string, injection: Injection) {
  // Readable before the first compile (tests/yumiLivingSkins.test.ts).
  material.userData.livingUniforms = injection.uniforms;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, injection.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${GLSL_COMMON}\n${injection.vertexPars ?? ""}`)
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvLivingUv = uv;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${injection.vertex ?? ""}`)
      .replace("#include <project_vertex>", injection.project ?? "#include <project_vertex>")
      .replace("#include <logdepthbuf_vertex>", `${injection.vertexEnd ?? ""}\n#include <logdepthbuf_vertex>`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${GLSL_COMMON}\n${GLSL_BUMP}\n${injection.pars ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${injection.afterColor ?? ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${injection.afterNormal ?? ""}`)
      .replace("#include <opaque_fragment>", `${injection.beforeOpaque ?? ""}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key;
}

const colour = (value: string) => ({ value: new THREE.Color(value) });

// ------------------------------------------------------------------- xray

/* The veins (veinPainting.ts), painted in a worker and sent back as pixels;
   on the page only where no worker can paint. One painting per colourway,
   kept for the next try-on and for her twin beside her. The texture is a
   transparent pixel until they come; then it is let go and filled again
   at their size (three.js keeps a texture's size once it is on the GPU).
   The skin's object carries the promise as \`userData.ready\`: the scene
   shows her in it, and the scan ring starts, only once it has settled. */
const veinPaintings = new Map<string, Promise<Uint8ClampedArray | null>>();
const veinReplies = new Map<number, (pixels: Uint8ClampedArray | null) => void>();
let veinWorker: Worker | null | undefined;
let veinAsked = 0;

function veinPainter(): Worker | null {
  if (veinWorker !== undefined) return veinWorker;
  veinWorker = null;
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
  try {
    const painter = new Worker(new URL("./veinWorker.ts", import.meta.url), { type: "module" });
    painter.onmessage = (event: MessageEvent<VeinReply>) => {
      veinReplies.get(event.data.id)?.(event.data.pixels);
      veinReplies.delete(event.data.id);
    };
    // A worker that fails answers nothing more: what it owes is painted here.
    painter.onerror = () => {
      veinWorker = null;
      for (const answer of veinReplies.values()) answer(null);
      veinReplies.clear();
    };
    veinWorker = painter;
  } catch {
    veinWorker = null;
  }
  return veinWorker;
}

function paintVeinsHere(p: XrayPalette, seed: number): Uint8ClampedArray | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = VEIN_WIDTH;
  canvas.height = VEIN_HEIGHT;
  // The CPU's canvas, not the GPU's: see veinPainting.ts.
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  paintVeins(ctx, p, seeded(seed));
  return ctx.getImageData?.(0, 0, VEIN_WIDTH, VEIN_HEIGHT)?.data ?? null;
}

function veinPainting(p: XrayPalette, seed: number) {
  const palette: VeinPalette = { vein: p.vein, capillary: p.capillary, edge: p.edge, blooms: p.blooms };
  const key = `${seed}:${palette.vein}:${palette.capillary}:${palette.edge}:${palette.blooms.join(",")}`;
  let painting = veinPaintings.get(key);
  if (!painting) {
    const painter = veinPainter();
    painting = painter
      ? new Promise<Uint8ClampedArray | null>(resolve => {
          const id = (veinAsked += 1);
          veinReplies.set(id, resolve);
          const request: VeinRequest = { id, palette, seed, width: VEIN_WIDTH, height: VEIN_HEIGHT };
          painter.postMessage(request);
        }).then(pixels => pixels ?? paintVeinsHere(p, seed))
      : Promise.resolve(paintVeinsHere(p, seed));
    // Only a whole painting is kept: anything else is painted again next time.
    painting = painting.then(pixels => {
      const whole = pixels?.length === VEIN_WIDTH * VEIN_HEIGHT * 4 ? pixels : null;
      if (!whole) veinPaintings.delete(key);
      return whole;
    });
    veinPaintings.set(key, painting);
  }
  return painting;
}

function veinTexture(p: XrayPalette, seed: number) {
  const texture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  // As the canvas texture it was: the same way up, mipmapped, unpremultiplied.
  texture.flipY = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.unpackAlignment = 4;
  texture.needsUpdate = true;
  const ready = veinPainting(p, seed).then(pixels => {
    if (!pixels) return;
    texture.dispose();
    texture.image = { data: pixels, width: VEIN_WIDTH, height: VEIN_HEIGHT };
    texture.needsUpdate = true;
  });
  return { texture, ready };
}

/* Cilia round a cell: thin crossed blades from its skin outward. */
function ciliaGeometry(count = 26) {
  const positions: number[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const other = new THREE.Vector3();
  const across = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / (count - 1)) * 2;
    const radius = Math.sqrt(1 - y * y);
    dir.set(Math.cos(golden * i) * radius, y, Math.sin(golden * i) * radius);
    side.crossVectors(dir, Math.abs(dir.y) > 0.9 ? across : UP).normalize();
    other.crossVectors(dir, side).normalize();
    for (const blade of [side, other]) {
      const a = dir.clone().multiplyScalar(0.98).addScaledVector(blade, 0.05);
      const b = dir.clone().multiplyScalar(0.98).addScaledVector(blade, -0.05);
      const c = dir.clone().multiplyScalar(1.62);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/* A daisy: ten petals round a gold heart, coloured by vertex. */
function daisyGeometry(petal: string) {
  const parts: THREE.BufferGeometry[] = [];
  const paintGeometry = (g: THREE.BufferGeometry, value: string) => {
    const c = new THREE.Color(value);
    const n = g.getAttribute("position").count;
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    return g;
  };
  for (let i = 0; i < 10; i += 1) {
    const g = shapes.circle(1, 10);
    g.scale(0.3, 0.95, 1);
    g.translate(0, 1.05, 0);
    g.rotateZ((i / 10) * Math.PI * 2);
    parts.push(paintGeometry(g.toNonIndexed(), petal));
  }
  const heart = shapes.circle(0.42, 14);
  heart.translate(0, 0, 0.02);
  parts.push(paintGeometry(heart.toNonIndexed(), "#ffcf5a"));
  return mergeGeometries(parts)!;
}

function buildXray(p: XrayPalette, seed: number): LivingSkin {
  const rand = seeded(seed);
  const time = { value: 0 };
  const root = new THREE.Group();
  const { keep, fade } = fader();

  const glass = (side: THREE.Side, inside: number, edge: number) => {
    const m = new THREE.MeshPhysicalMaterial({
      color: p.body, metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05,
      iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessMinimum: 240, iridescenceThicknessMaximum: 700,
      sheen: 0.6, sheenColor: p.edge, sheenRoughness: 0.3, envMapIntensity: 1.15,
      transparent: true, depthWrite: false, side,
    });
    inject(m, "lv-xray-glass", {
      uniforms: { uTime: time, uBody: colour(p.body), uEdge: colour(p.edge), uAlpha: { value: new THREE.Vector2(inside, edge) } },
      pars: "uniform vec3 uBody; uniform vec3 uEdge; uniform vec2 uAlpha;",
      beforeOpaque: /* glsl */ `
        float lvF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 1.7);
        // Lit from within, as a specimen on a light box is; a band of the
        // glass's own deep colour inside the rim, as thick glass shows on a
        // pale ground (lost on a dark one, where the rim's light reads).
        float lvBand = smoothstep(0.35, 0.7, lvF) * (1.0 - smoothstep(0.8, 0.97, lvF));
        outgoingLight = mix(outgoingLight, uBody * 1.1, 0.55);
        outgoingLight = mix(outgoingLight, uBody * uBody * 0.55, lvBand * 0.55);
        outgoingLight += uEdge * smoothstep(0.55, 1.0, lvF) * 0.9;
        // Its segments: a fine bright ring every so often along her.
        float lvSegX = vLivingUv.x * 26.0;
        float lvSeg = 1.0 - smoothstep(0.0, fwidth(lvSegX) * 1.2 + 0.012, 0.5 - abs(fract(lvSegX) - 0.5));
        lvSeg *= lvSharp(lvSegX, 0.08, 0.3);
        outgoingLight += uEdge * lvSeg * 0.22;
        diffuseColor.a = opacity * (mix(uAlpha.x, uAlpha.y, lvF) + lvSeg * 0.08);
      `,
    });
    return keep(m);
  };
  root.add(ordered(body(glass(THREE.BackSide, 0.3, 0.55)), 1));

  /* Tissue: denser and lighter where organs lie, the density moving along
     her in a slow wave, as an X-ray of something alive shows. */
  const tissue = keep(new THREE.MeshBasicMaterial({ color: p.body, transparent: true, depthWrite: false }));
  inject(tissue, "lv-xray-tissue", {
    uniforms: { uTime: time, uDeep: { value: new THREE.Color(p.body).multiplyScalar(0.45) }, uEdge: colour(p.edge) },
    pars: "uniform vec3 uDeep; uniform vec3 uEdge;",
    afterColor: /* glsl */ `
      float lvT = lvNoise(vec2(vLivingUv.x * 26.0 - uTime * 0.12, vLivingUv.y * 5.0), 5.0) * 0.65
        + lvNoise(vec2(vLivingUv.x * 71.0 + uTime * 0.05, vLivingUv.y * 11.0), 11.0) * 0.35;
      float lvPeri = 0.5 + 0.5 * sin(vLivingUv.x * 18.0 - uTime * 0.9);
      float lvOrgan = smoothstep(0.42, 0.78, lvT);
      diffuseColor.rgb = mix(uDeep, uEdge, lvOrgan * 0.35);
      diffuseColor.a *= (0.1 + 0.28 * lvOrgan) * (0.7 + 0.3 * lvPeri);
    `,
  });
  root.add(ordered(body(tissue, TUBE_RADIUS * 0.55, 20, 140), 2));

  const veinMap = veinTexture(p, seed);
  root.userData.ready = veinMap.ready;
  const veins = keep(new THREE.MeshBasicMaterial({ map: veinMap.texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  inject(veins, "lv-xray-veins", {
    uniforms: { uTime: time },
    afterColor: /* glsl */ `
      float lvPulse = 0.6 + 0.4 * sin(vLivingUv.x * 64.0 - uTime * 2.4);
      diffuseColor.rgb *= 0.8 + 0.45 * lvPulse;
      diffuseColor.a *= 0.42 + 0.38 * lvPulse;
    `,
  });
  root.add(ordered(body(veins, TUBE_RADIUS * 0.74, 24, 200), 3));

  // Cells drifting along the tube, each with a nucleus and its cilia.
  const CELLS = 18;
  const cellMaterial = keep(new THREE.MeshPhysicalMaterial({
    roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.7, envMapIntensity: 1.2,
    transparent: true, depthWrite: false,
  }), 0.9);
  inject(cellMaterial, "lv-xray-cell", {
    uniforms: { uTime: time },
    beforeOpaque: /* glsl */ `
      float lvF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.0);
      outgoingLight += diffuseColor.rgb * lvF * 1.1;
      diffuseColor.a = opacity * mix(0.45, 1.0, lvF);
    `,
  });
  const cells = new THREE.InstancedMesh(shapes.sphere(1, 18, 12), cellMaterial, CELLS);
  const nucleusMaterial = keep(new THREE.MeshStandardMaterial({ roughness: 0.35, transparent: true, depthWrite: false }), 0.85);
  const nuclei = new THREE.InstancedMesh(shapes.sphere(1, 12, 8), nucleusMaterial, CELLS);
  const ciliaMaterial = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0.5);
  const cilia = new THREE.InstancedMesh(ciliaGeometry(), ciliaMaterial, CELLS);
  const cell = Array.from({ length: CELLS }, (_, i) => ({
    u: rand(), speed: 0.006 + rand() * 0.012, phi: rand() * Math.PI * 2, depth: 0.15 + rand() * 0.4,
    size: 0.032 + rand() * 0.04, spin: rand() * Math.PI * 2, colour: p.jewels[i % p.jewels.length],
  }));
  const tint = new THREE.Color();
  cell.forEach((c, i) => {
    cells.setColorAt(i, tint.set(c.colour));
    nuclei.setColorAt(i, tint.set(c.colour).multiplyScalar(0.45));
  });
  root.add(ordered(nuclei, 4), ordered(cells, 4), ordered(cilia, 4));

  /* Plankton: specks drifting through her, slowly, each its own way. The
     GPU moves them from the clock; the attribute holds where each began
     (u along the C, phi round the tube, its depth). */
  const SPECKS = 340;
  const speckStart = new Float32Array(SPECKS * 3);
  const speckColour = new Float32Array(SPECKS * 3);
  const speckTints = [...p.jewels, p.edge, "#ffffff"];
  for (let i = 0; i < SPECKS; i += 1) {
    speckStart.set([rand(), rand() * Math.PI * 2, 0.1 + rand() * 0.78], i * 3);
    tint.set(speckTints[i % speckTints.length]);
    speckColour.set([tint.r, tint.g, tint.b], i * 3);
  }
  const speckGeometry = new THREE.BufferGeometry();
  speckGeometry.setAttribute("position", new THREE.BufferAttribute(speckStart, 3));
  speckGeometry.setAttribute("color", new THREE.BufferAttribute(speckColour, 3));
  const speckMaterial = keep(new THREE.PointsMaterial({ size: 0.024, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }), 0.85);
  inject(speckMaterial, "lv-xray-specks", {
    uniforms: { uTime: time },
    vertex: /* glsl */ `
      float lvU = position.x + uTime * 0.006 * (fract(position.y * 7.13) - 0.5) + sin(uTime * 0.13 + position.y * 3.0) * 0.012;
      lvU = mod(lvU, 2.0);
      lvU = lvU < 1.0 ? lvU : 2.0 - lvU;
      float lvPhi = position.y + uTime * 0.18 * (fract(position.z * 13.7) - 0.5);
      float lvLift = position.z + sin(uTime * 0.7 + position.y * 5.0) * 0.04;
      transformed = lvTorus(0.02 + lvU * 0.96, lvPhi, lvLift);
    `,
    vertexEnd: /* glsl */ `
      gl_PointSize = max(gl_PointSize * length(modelViewMatrix[0].xyz) * (0.6 + 0.8 * fract(position.z * 31.7)), 1.0);
    `,
    beforeOpaque: /* glsl */ `
      float lvR = length(gl_PointCoord - 0.5);
      diffuseColor.a *= smoothstep(0.5, 0.18, lvR) * (0.65 + 0.35 * sin(uTime * 2.0 + gl_FragCoord.x * 0.07));
      outgoingLight = diffuseColor.rgb * (1.0 + smoothstep(0.25, 0.0, lvR) * 0.6);
    `,
  });
  placedOnTheGpu(speckGeometry);
  const specks = new THREE.Points(speckGeometry, speckMaterial);
  specks.frustumCulled = false;
  root.add(ordered(specks, 4));

  // A few flowers in the bend of the C, where the mantis keeps its garden.
  // The seven of them in two draws, one a colour (2026-12-11).
  const blooms: Array<{ at: THREE.Vector3; size: THREE.Vector3; base: THREE.Quaternion; phase: number }> = [];
  const bloomMaterial = keep(new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide,
    transparent: true, emissive: 0xffffff, emissiveIntensity: 0.08,
  }), 0.95);
  const BLOOMS = 7;
  const daisies = p.blooms.map((bloom, i) => new THREE.InstancedMesh(daisyGeometry(bloom), bloomMaterial, Math.ceil((BLOOMS - i) / 2)));
  for (const daisy of daisies) { daisy.frustumCulled = false; root.add(ordered(daisy, 4)); }
  for (let i = 0; i < BLOOMS; i += 1) {
    const theta = THREE.MathUtils.degToRad(98 + rand() * 52);
    const phi = Math.PI * (0.18 + rand() * 0.5);
    const at = surface(theta, phi, 0.42 + rand() * 0.25);
    const size = new THREE.Vector3().setScalar(0.04 + rand() * 0.035);
    const base = new THREE.Quaternion().setFromUnitVectors(OUT, surfaceNormal(theta, phi).lerp(OUT, 0.5).normalize());
    blooms.push({ at, size, base, phase: rand() * Math.PI * 2 });
  }

  root.add(ordered(body(glass(THREE.FrontSide, 0.38, 0.95)), 5));

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const sway = new THREE.Quaternion();

  return {
    family: "xray",
    object: root,
    update(seconds, opacity, shellPx) {
      time.value = seconds;
      fade(opacity);
      speckGeometry.setDrawRange(0, Math.round(SPECKS * livingDetail(shellPx)));
      cell.forEach((c, i) => {
        // Back and forth along the C, never out of its ends.
        const k = (c.u + c.speed * seconds) % 2;
        const u = 0.05 + 0.9 * (k < 1 ? k : 2 - k);
        const theta = thetaAt(u);
        const phi = c.phi + Math.sin(seconds * 0.5 + i) * 0.35;
        const r = TUBE_RADIUS * c.depth;
        centre.set(Math.cos(theta) * SHELL_RADIUS, Math.sin(theta) * SHELL_RADIUS, 0);
        position.set(Math.cos(phi) * Math.cos(theta) * r, Math.cos(phi) * Math.sin(theta) * r, Math.sin(phi) * r * SHELL_DEPTH).add(centre);
        quaternion.setFromEuler(euler.set(c.spin + seconds * 0.3, c.spin * 2 + seconds * 0.21, 0));
        const size = c.size * (1 + Math.sin(seconds * 1.7 + i) * 0.06);
        matrix.compose(position, quaternion, scale.setScalar(size));
        cells.setMatrixAt(i, matrix);
        cilia.setMatrixAt(i, matrix);
        // The nucleus sits a little off the cell's middle and turns with it.
        offset.set(0.28, 0.16, 0).applyQuaternion(quaternion).multiplyScalar(size);
        matrix.compose(position.add(offset), quaternion, scale.setScalar(size * 0.42));
        nuclei.setMatrixAt(i, matrix);
      });
      cells.instanceMatrix.needsUpdate = true;
      cilia.instanceMatrix.needsUpdate = true;
      nuclei.instanceMatrix.needsUpdate = true;
      blooms.forEach((b, i) => {
        sway.setFromAxisAngle(OUT, Math.sin(seconds * 0.8 + b.phase) * 0.18);
        daisies[i % 2].setMatrixAt(i >> 1, matrix.compose(b.at, quaternion.copy(b.base).multiply(sway), b.size));
      });
      for (const daisy of daisies) daisy.instanceMatrix.needsUpdate = true;
    },
    dispose: () => disposeLiving(root),
  };
}

// ------------------------------------------------------------------- scan

/* A seven-segment figure, in a box 0.6 wide and 1 high (p), with stroke width w. */
const GLSL_FIGURES = /* glsl */ `
const int LV_FIGURES[10] = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111);
const vec4 LV_SEGMENTS[7] = vec4[7](
  vec4(0.1, 0.92, 0.5, 0.92), vec4(0.5, 0.92, 0.5, 0.5), vec4(0.5, 0.5, 0.5, 0.08),
  vec4(0.1, 0.08, 0.5, 0.08), vec4(0.1, 0.08, 0.1, 0.5), vec4(0.1, 0.5, 0.1, 0.92), vec4(0.1, 0.5, 0.5, 0.5));
float lvSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
float lvFigure(vec2 p, int figure, float w, float aa) {
  if (p.x < -0.1 || p.x > 0.7 || p.y < -0.1 || p.y > 1.1) return 0.0;
  int mask = LV_FIGURES[figure];
  float d = 10.0;
  for (int k = 0; k < 7; k++) {
    if (((mask >> k) & 1) == 1) d = min(d, lvSegment(p, LV_SEGMENTS[k].xy, LV_SEGMENTS[k].zw));
  }
  return 1.0 - smoothstep(w, w + aa, d);
}
`;

/* A tracking mark, drawn in one quad turned to the camera: corner brackets
   round a crosshair on the point it follows, and beside them its reading,
   four figures that tick, over a dashed rule. Each follows a point that
   slides back and forth along her; now and then it locks on again (a flash,
   its brackets closing in). Drawn over her as a screen's overlay is, and
   only while the point it follows faces the eye. It lies on her front, all of
   it: she never hides it, and what stands before her does. */
function trackingMaterial(ink: string, plate: string, time: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time, uInk: colour(ink), uPlate: colour(plate), uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    /* The shop's scan cuts it with the rest of her (dressScan.ts). */
    clipping: true,
    vertexShader: /* glsl */ `
      attribute vec4 aTrack;
      varying vec2 vUv;
      varying float vId;
      varying float vFacing;
      varying vec2 vLivingUv;
      uniform float uTime;
      ${GLSL_COMMON.replace("varying vec2 vLivingUv;\nuniform float uTime;", "")}
      #include <clipping_planes_pars_vertex>
      void main() {
        float k = mod(aTrack.x + aTrack.z * uTime, 2.0);
        float u = 0.08 + 0.84 * (k < 1.0 ? k : 2.0 - k);
        float phi = aTrack.y + sin(uTime * 0.4 + aTrack.w) * 0.25;
        vec4 mv = modelViewMatrix * vec4(lvTorus(u, phi, 1.1), 1.0);
        float unit = length(modelViewMatrix[0].xyz);
        mv.xy += (position.xy + vec2(1.0 / 3.0, 0.0)) * vec2(0.96, 0.32) * unit;
        gl_Position = projectionMatrix * mv;
        // As deep as the flat of her front is there, seen from the eye through this corner.
        vec3 front = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
        float past = dot(front, mv.xyz);
        vec4 on = projectionMatrix * vec4(mv.xyz * (past < -0.3 * length(mv.xyz) ? dot(front, (modelViewMatrix * vec4(0.0, 0.0, LV_TUBE * LV_DEPTH * 1.16, 1.0)).xyz) / past : 0.94), 1.0);
        gl_Position.z = on.z / on.w * gl_Position.w;
        vec4 mvPosition = mv;
        #include <clipping_planes_vertex>
        vUv = uv;
        vId = aTrack.w;
        vLivingUv = vec2(u, phi);
        float theta = LV_GAP + u * LV_ARC;
        vec3 n = normalize(normalMatrix * normalize(vec3(cos(phi) * cos(theta), cos(phi) * sin(theta), sin(phi) / LV_DEPTH)));
        vFacing = smoothstep(0.05, 0.35, n.z);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vId;
      varying float vFacing;
      uniform vec3 uInk;
      uniform vec3 uPlate;
      uniform float uOpacity;
      ${GLSL_COMMON}
      ${GLSL_FIGURES}
      #include <clipping_planes_pars_fragment>
      void main() {
        #include <clipping_planes_fragment>
        float lock = exp(-fract(uTime * 0.22 + vId * 0.29) * 9.0);
        float ink = 0.0;
        float plate = 0.0;
        if (vUv.x * 3.0 <= 1.0) {
          vec2 b = (vec2(vUv.x * 3.0, vUv.y) - 0.5) * (1.0 + lock * 0.35) + 0.5;
          float aa = fwidth(b.y) * 1.2;
          vec2 e = min(b, 1.0 - b);
          float inside = step(0.0, min(e.x, e.y));
          float th = 0.075;
          float nearX = 1.0 - smoothstep(th, th + aa, e.x);
          float nearY = 1.0 - smoothstep(th, th + aa, e.y);
          float armX = 1.0 - smoothstep(0.26, 0.26 + aa, e.y);
          float armY = 1.0 - smoothstep(0.26, 0.26 + aa, e.x);
          ink = max(nearX * armX, nearY * armY) * inside;
          vec2 c = abs(b - 0.5);
          float tick = (1.0 - smoothstep(0.024, 0.024 + aa, min(c.x, c.y))) * step(0.08, max(c.x, c.y)) * step(max(c.x, c.y), 0.21);
          ink = max(ink, tick);
          ink = max(ink, 1.0 - smoothstep(0.04, 0.04 + aa, length(b - 0.5)));
          // A leader from the box to its reading.
          ink = max(ink, (1.0 - smoothstep(0.016, 0.016 + aa, abs(b.y - 0.5))) * step(0.96, b.x));
        } else {
          float reading = floor(lvHash(vId * 13.0 + floor(uTime * 5.0 + vId * 0.37)) * 10000.0);
          // A dark plate under the reading, so it reads over any of her.
          vec2 pq = abs(vUv - vec2(0.61, 0.52)) - vec2(0.24, 0.34);
          plate = 1.0 - smoothstep(-0.01, 0.0, max(pq.x * 3.0, pq.y));
          float aa = fwidth(vUv.y) / 0.44 * 1.2;
          for (int i = 0; i < 4; i++) {
            float x0 = 0.40 + float(i) * 0.09 + (i >= 2 ? 0.03 : 0.0);
            vec2 p = vec2((vUv.x - x0) * 3.0 / 0.44, (vUv.y - 0.34) / 0.44);
            int figure = int(mod(floor(reading / pow(10.0, float(3 - i))), 10.0));
            ink = max(ink, lvFigure(p, figure, 0.08, aa));
          }
          float pa = fwidth(vUv.y) * 1.2;
          ink = max(ink, 1.0 - smoothstep(0.028, 0.028 + pa, length(vec2((vUv.x - 0.592) * 3.0, vUv.y - 0.37))));
          float rule = (1.0 - smoothstep(0.014, 0.014 + pa, abs(vUv.y - 0.2))) * step(0.36, vUv.x) * step(vUv.x, 0.84) * step(0.45, fract(vUv.x * 30.0));
          ink = max(ink, rule * 0.7);
        }
        vec3 shade = mix(uPlate, uInk * (1.0 + lock * 0.5), ink);
        gl_FragColor = vec4(shade, max(ink * (0.85 + lock * 0.15), plate * 0.5) * uOpacity * vFacing);
        #include <colorspace_fragment>
      }
    `,
  });
}

function buildScan(p: ScanPalette, seed: number): LivingSkin {
  const rand = seeded(seed);
  const time = { value: 0 };
  const root = new THREE.Group();
  const { keep, fade } = fader();

  /* The halftone: a dot in every cell of a staggered grid, its radius the
     light the studio puts there; in the shadows, where the dots grow small,
     finer dots between them thin out as a point cloud does; a scan line
     passing along the C, a crisp front and an afterglow behind it. */
  const skin = keep(new THREE.MeshStandardMaterial({ color: p.ground, roughness: 0.4, metalness: 0.15, envMapIntensity: 0.85, transparent: true }));
  inject(skin, "lv-scan-skin", {
    uniforms: { uTime: time, uGround: colour(p.ground), uDot: colour(p.dot), uHot: colour(p.hot), uGrid: { value: new THREE.Vector2(170, 60) } },
    pars: "uniform vec3 uGround; uniform vec3 uDot; uniform vec3 uHot; uniform vec2 uGrid;",
    beforeOpaque: /* glsl */ `
      vec2 lvG = vLivingUv * uGrid;
      float lvRow = floor(lvG.y);
      lvG.x += 0.5 * mod(lvRow, 2.0);
      vec2 lvId = vec2(floor(lvG.x), mod(lvRow, uGrid.y));
      vec2 lvC = fract(lvG) - 0.5 + (vec2(lvHash2(lvId), lvHash2(lvId + 7.0)) - 0.5) * 0.12;
      float lvLum = clamp(dot(outgoingLight, vec3(0.299, 0.587, 0.114)), 0.0, 1.5);
      float lvS = vLivingUv.x - fract(uTime * 0.1);
      lvS -= floor(lvS + 0.5);
      float lvScan = exp(-lvS * lvS * 320.0);
      float lvTrail = step(lvS, 0.0) * exp(lvS * 14.0);
      float lvFront = exp(-lvS * lvS * 90000.0);
      float lvTwinkle = 0.86 + 0.14 * sin(uTime * 3.0 + lvHash2(lvId) * 40.0);
      float lvR = clamp(0.1 + sqrt(lvLum) * 0.44 + lvScan * 0.14, 0.08, 0.56);
      float lvD = length(lvC);
      float lvAa = max(fwidth(lvD), 1e-4);
      float lvDot = 1.0 - smoothstep(lvR - lvAa, lvR + lvAa, lvD);
      // Finer than a pixel, a dot is the share of its cell it covers.
      lvDot = mix(lvDot, 3.14159 * lvR * lvR, smoothstep(0.2, 0.45, lvAa));
      // The fine dots, on a grid twice as close, only some, only in the shadows.
      vec2 lvG2 = vLivingUv * uGrid * 2.0;
      float lvRow2 = floor(lvG2.y);
      lvG2.x += 0.5 * mod(lvRow2, 2.0);
      vec2 lvId2 = vec2(floor(lvG2.x), mod(lvRow2, uGrid.y * 2.0));
      float lvD2 = length(fract(lvG2) - 0.5);
      float lvAa2 = max(fwidth(lvD2), 1e-4);
      float lvR2 = 0.16 * (1.0 - smoothstep(0.15, 0.55, lvLum)) * step(0.45, lvHash2(lvId2 + 3.3));
      float lvDot2 = (1.0 - smoothstep(lvR2 - lvAa2, lvR2 + lvAa2, lvD2)) * (1.0 - smoothstep(0.2, 0.45, lvAa2));
      vec3 lvInk = mix(uDot, uHot, clamp(lvScan * 0.9 + lvTrail * 0.35 + lvLum * 0.3, 0.0, 1.0)) * (0.55 + lvLum * 0.95 + lvTrail * 0.3) * lvTwinkle;
      outgoingLight = mix(uGround * (0.3 + lvLum * 0.55), lvInk, max(lvDot, lvDot2 * 0.75));
      outgoingLight += uHot * lvFront * 0.85;
    `,
  });
  root.add(ordered(body(skin), 1));

  /* The lattice: a diamond mesh lifting off the skin in places and breathing,
     lit where the scan passes. */
  const lattice = keep(new THREE.MeshBasicMaterial({ color: p.lattice, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  inject(lattice, "lv-scan-lattice", {
    uniforms: { uTime: time },
    vertex: /* glsl */ `
      transformed += normal * (0.03 * sin(uTime * 0.7 + uv.x * 23.0) * sin(uv.y * 12.566 + uTime * 0.45));
    `,
    afterColor: /* glsl */ `
      vec2 lvQ = vLivingUv * vec2(58.0, 20.0);
      vec2 lvA = vec2(lvQ.x + lvQ.y, lvQ.x - lvQ.y);
      vec2 lvDist = 0.5 - abs(fract(lvA) - 0.5);
      float lvW = fwidth(lvA.x) * 0.8 + 0.015;
      float lvLine = 1.0 - smoothstep(0.0, lvW, min(lvDist.x, lvDist.y));
      float lvNode = 1.0 - smoothstep(0.0, lvW * 2.2, length(lvDist));
      float lvMask = smoothstep(0.42, 0.7, lvNoise(vec2(vLivingUv.x * 7.0 + uTime * 0.04, vLivingUv.y * 4.0), 4.0));
      float lvS = vLivingUv.x - fract(uTime * 0.1);
      lvS -= floor(lvS + 0.5);
      float lvLit = exp(-lvS * lvS * 900.0);
      diffuseColor.rgb *= 1.0 + lvLit * 0.8;
      diffuseColor.a *= max(lvLine * 0.5, lvNode * 0.9) * max(lvMask, lvLit * 0.8) * lvSharp(lvA.x, 0.35, 0.8);
    `,
  });
  root.add(ordered(body(lattice, TUBE_RADIUS * 1.08, 24, 160), 3));

  /* Suckers: two rows on the inner front of the C, largest in the middle of
     its run and smallest at its tips. Each is a rim drawn in dots like the
     rest of her, round a dark cup with rings of finer dots and a pinhole of
     colour at its heart. */
  const DOTTED = (grid: string) => /* glsl */ `
    vec2 lvG = vLivingUv * ${grid};
    lvG.x += 0.5 * mod(floor(lvG.y), 2.0);
    float lvD = length(fract(lvG) - 0.5);
    float lvAa = max(fwidth(lvD), 1e-4);
    float lvLum = clamp(dot(outgoingLight, vec3(0.299, 0.587, 0.114)), 0.0, 1.5);
    float lvR = clamp(0.12 + sqrt(lvLum) * 0.32, 0.1, 0.48);
    float lvDot = 1.0 - smoothstep(lvR - lvAa, lvR + lvAa, lvD);
    lvDot = mix(lvDot, 3.14159 * lvR * lvR, smoothstep(0.2, 0.45, lvAa));
  `;
  const rimMaterial = keep(new THREE.MeshStandardMaterial({ color: p.pearl, roughness: 0.25, metalness: 0.1, envMapIntensity: 1.2, transparent: true }));
  inject(rimMaterial, "lv-scan-rim", {
    uniforms: { uTime: time, uGround: colour(p.ground), uHot: colour(p.hot) },
    pars: "uniform vec3 uGround; uniform vec3 uHot;",
    beforeOpaque: /* glsl */ `
      ${DOTTED("vec2(44.0, 10.0)")}
      outgoingLight = mix(uGround * (0.4 + lvLum * 0.5), outgoingLight * 1.15 + uHot * 0.12, lvDot);
    `,
  });
  const cupMaterial = keep(new THREE.MeshStandardMaterial({ color: p.dot, roughness: 0.5, transparent: true }));
  inject(cupMaterial, "lv-scan-cup", {
    uniforms: { uTime: time, uGround: colour(p.ground), uHot: colour(p.hot), uCore: colour(p.core) },
    pars: "uniform vec3 uGround; uniform vec3 uHot; uniform vec3 uCore;",
    beforeOpaque: /* glsl */ `
      vec2 lvP = vLivingUv - 0.5;
      float lvRad = length(lvP) * 2.0;
      float lvAng = atan(lvP.y, lvP.x) / 6.2831853 + 0.5;
      // Rings of dots, more of them on the outer rings.
      float lvRing = floor(lvRad * 4.0);
      float lvCount = 6.0 + lvRing * 7.0;
      vec2 lvCell = vec2(fract(lvAng * lvCount) - 0.5, fract(lvRad * 4.0) - 0.5);
      lvCell.x *= lvCount / (4.0 * 3.14159 * max(lvRad, 0.05)) * 0.9;
      float lvD = length(lvCell);
      float lvAa = max(fwidth(lvRad * 4.0), 1e-4);
      float lvDot = (1.0 - smoothstep(0.18 - lvAa, 0.18 + lvAa, lvD)) * step(0.5, lvRing) * (1.0 - smoothstep(0.3, 0.6, lvAa));
      float lvLum = clamp(dot(outgoingLight, vec3(0.299, 0.587, 0.114)), 0.0, 1.5);
      vec3 lvCup = uGround * (0.35 + lvLum * 0.4) * (0.6 + 0.4 * lvRad);
      outgoingLight = mix(lvCup, outgoingLight * 0.9 + uHot * 0.05, lvDot * 0.85);
      outgoingLight = mix(outgoingLight, uCore * (0.8 + lvLum * 0.6), 1.0 - smoothstep(0.14, 0.2, lvRad));
    `,
  });
  const suckers: Array<{ at: THREE.Vector3; normal: THREE.Vector3; size: number; u: number }> = [];
  for (const [row, phi] of [[0, Math.PI * 0.62], [1, Math.PI * 0.8]] as const) {
    const count = row ? 22 : 26;
    for (let i = 0; i < count; i += 1) {
      const u = 0.05 + ((i + (row ? 0.5 : 0)) / count) * 0.9;
      const theta = thetaAt(u);
      const size = 0.07 * (0.45 + 0.55 * Math.sin(Math.PI * u)) * (0.85 + rand() * 0.3);
      suckers.push({ at: surface(theta, phi), normal: surfaceNormal(theta, phi), size, u });
    }
  }
  const rims = new THREE.InstancedMesh(shapes.torus(1, 0.3, 12, 36), rimMaterial, suckers.length);
  const cups = new THREE.InstancedMesh(shapes.circle(1, 36), cupMaterial, suckers.length);
  root.add(ordered(cups, 2), ordered(rims, 2));

  /* Tracking marks, moved on the GPU: aTrack is (start along the C, phi, speed, id). */
  const MARKS = 5;
  const plane = shapes.plane(1, 1);
  const marksGeometry = new THREE.InstancedBufferGeometry();
  marksGeometry.index = plane.index;
  marksGeometry.setAttribute("position", plane.getAttribute("position"));
  marksGeometry.setAttribute("uv", plane.getAttribute("uv"));
  const track = new Float32Array(MARKS * 4);
  const phis = [0.42, 0.5, 0.58, 0.46, 0.54];
  for (let i = 0; i < MARKS; i += 1) track.set([rand() * 2, Math.PI * phis[i], 0.008 + rand() * 0.014, i * 1.7 + rand()], i * 4);
  marksGeometry.setAttribute("aTrack", new THREE.InstancedBufferAttribute(track, 4));
  marksGeometry.instanceCount = MARKS;
  const marksMaterial = trackingMaterial(p.hot, p.ground, time);
  const marks = new THREE.Mesh(marksGeometry, marksMaterial);
  marks.frustumCulled = false;
  // (In a group, or the lattice, which is in one, would be laid over them.)
  root.add(ordered(new THREE.Group().add(marks), 6));

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const facing = suckers.map(s => new THREE.Quaternion().setFromUnitVectors(OUT, s.normal));

  return {
    family: "scan",
    object: root,
    update(seconds, opacity, shellPx) {
      time.value = seconds;
      fade(opacity);
      marksMaterial.uniforms.uOpacity.value = opacity;
      marks.visible = livingDetail(shellPx) >= 0.45;
      suckers.forEach((s, i) => {
        // A grip running along the arm: the rim rises and narrows, the cup deepens.
        const grip = Math.max(0, Math.sin(seconds * 2.1 - s.u * 16));
        quaternion.copy(facing[i]);
        const rim = s.size * (1 - grip * 0.14);
        position.copy(s.at).addScaledVector(s.normal, s.size * (0.12 + grip * 0.16));
        matrix.compose(position, quaternion, scale.set(rim, rim, s.size * (0.7 + grip * 0.35)));
        rims.setMatrixAt(i, matrix);
        position.copy(s.at).addScaledVector(s.normal, s.size * (0.1 + grip * 0.06));
        matrix.compose(position, quaternion, scale.set(rim * 0.82, rim * 0.82, 1));
        cups.setMatrixAt(i, matrix);
      });
      rims.instanceMatrix.needsUpdate = true;
      cups.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      disposeLiving(root);
      plane.dispose();
    },
  };
}

// ------------------------------------------------------------------- iris

function buildIris(p: IrisPalette): LivingSkin {
  const time = { value: 0 };
  const root = new THREE.Group();
  const { keep, fade } = fader();

  /* An iris laid along her. Her inner side (toward her eye) is the pupil's
     side, her outer side the iris' rim. Fibres in two layers run from one
     to the other, fading to their average where they would be finer than a
     pixel; a collarette ridge zig-zags along her inner side, the pupillary
     zone within it deeper and denser; crypts lie between bundles,
     contraction furrows cross the outer zone, pigment flecks lie here and
     there, a limbal ring darkens the very rim. The fibres drift and kink as
     the iris breathes. */
  const fibres = keep(new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.52, metalness: 0, sheen: 0.35, sheenColor: p.light, sheenRoughness: 0.4,
    envMapIntensity: 0.55, transparent: true,
  }));
  inject(fibres, "lv-iris-fibres", {
    uniforms: { uTime: time, uDeep: colour(p.deep), uBase: colour(p.base), uLight: colour(p.light), uWhite: colour(p.white) },
    pars: "uniform vec3 uDeep; uniform vec3 uBase; uniform vec3 uLight; uniform vec3 uWhite; float lvH;",
    afterColor: /* glsl */ `
      float lvV = vLivingUv.y * 6.2831853;
      // 0 on her inner side, 1 on her outer.
      float lvRad = abs(vLivingUv.y - 0.5) * 2.0;
      float lvBreath = 0.5 + 0.5 * sin(uTime * 0.31);
      float lvWave = (sin(lvV * 3.0 + vLivingUv.x * 37.0 + uTime * 0.55) * 0.9
        + sin(lvV * 7.0 - uTime * 0.42 + vLivingUv.x * 91.0) * 0.35
        + sin(lvV * 2.0 + uTime * 0.23) * 0.6) * (0.75 + 0.5 * lvBreath);
      float lvX = vLivingUv.x * 240.0 + lvWave;
      float lvF = fract(lvX);
      float lvId = floor(lvX);
      float lvAa1 = lvSharp(lvX, 0.45, 0.9);
      float lvStrand = mix(0.55, pow(sin(lvF * 3.14159), 0.7) * (0.4 + 0.6 * lvHash(lvId)), lvAa1);
      float lvX2 = vLivingUv.x * 610.0 + lvWave * 2.3 + sin(lvV * 11.0 + uTime * 0.3) * 0.5;
      float lvAa2 = lvSharp(lvX2, 0.35, 0.8);
      float lvStrand2 = mix(0.3, pow(sin(fract(lvX2) * 3.14159), 1.4) * lvHash(floor(lvX2) + 17.0), lvAa2);
      float lvB = vLivingUv.x * 46.0 + lvWave * 0.1 + lvNoise(vec2(vLivingUv.x * 30.0, vLivingUv.y * 6.0), 6.0) * 0.8;
      float lvCrypt = smoothstep(0.4, 0.5, abs(fract(lvB) - 0.5)) * (0.35 + 0.65 * lvNoise(vec2(vLivingUv.x * 12.0, vLivingUv.y * 4.0 + 3.0), 4.0));
      float lvOuter = smoothstep(0.1, 0.9, cos(lvV) * 0.5 + 0.5);
      float lvPale = step(0.82, lvHash(lvId + 91.0)) * lvOuter * pow(sin(lvF * 3.14159), 2.0) * lvAa1;

      // The collarette and, inside it, the pupillary zone.
      float lvLine = fwidth(lvRad) + 0.004;
      float lvZigN = lvNoise(vec2(vLivingUv.x * 55.0, 0.5), 1.0);
      float lvZig = 0.36 + (0.012 + 0.022 * lvZigN) * sin(vLivingUv.x * 170.0 + lvZigN * 5.0) + 0.025 * sin(vLivingUv.x * 23.0 + uTime * 0.2);
      float lvColl = (1.0 - smoothstep(0.006, 0.006 + lvLine * 2.5, abs(lvRad - lvZig))) * lvSharp(vLivingUv.x * 170.0, 0.6, 1.4)
        * (0.45 + 0.55 * lvNoise(vec2(vLivingUv.x * 31.0, 1.5), 1.0));
      float lvPupil = 1.0 - smoothstep(lvZig - 0.02, lvZig + 0.02, lvRad);
      // Contraction furrows across the outer zone, broken here and there.
      float lvFur = 0.0;
      for (int i = 0; i < 3; i++) {
        float lvAt = 0.58 + float(i) * 0.14 + 0.02 * sin(vLivingUv.x * (40.0 + float(i) * 17.0) + float(i) * 2.0);
        float lvGap = step(0.32, lvNoise(vec2(vLivingUv.x * 18.0 + float(i) * 5.0, float(i)), 3.0));
        lvFur = max(lvFur, (1.0 - smoothstep(0.006, 0.006 + lvLine * 1.5, abs(lvRad - lvAt))) * lvGap);
      }
      // Pigment flecks: a few dark, a few pale.
      vec2 lvFG = vec2(vLivingUv.x * 70.0, vLivingUv.y * 14.0);
      vec2 lvFId = vec2(floor(lvFG.x), mod(floor(lvFG.y), 14.0));
      float lvFH = lvHash2(lvFId);
      vec2 lvFC = (fract(lvFG) - 0.5 - (vec2(lvHash2(lvFId + 3.1), lvHash2(lvFId + 8.7)) - 0.5) * 0.5) * vec2(1.0, 1.6);
      float lvFleck = step(0.93, lvFH) * (1.0 - smoothstep(0.08, 0.2, length(lvFC))) * lvSharp(lvFG.x, 0.3, 0.7);

      vec3 lvCol = mix(uDeep, uBase, clamp(lvStrand * 0.85 + lvStrand2 * 0.4, 0.0, 1.0));
      lvCol = mix(lvCol, uLight, lvStrand2 * 0.4 * (0.4 + lvOuter * 0.6));
      lvCol = mix(lvCol, lvCol * 0.7 + uDeep * 0.12, lvPupil * 0.6);
      lvCol = mix(lvCol, uDeep * 0.5, lvCrypt * 0.9);
      lvCol *= 0.82 + 0.18 * lvNoise(vec2(vLivingUv.x * 9.0, vLivingUv.y * 3.0), 3.0);
      lvCol = mix(lvCol, uWhite, lvPale * 0.85);
      lvCol = mix(lvCol, mix(lvCol, uLight, 0.6) * 1.08, lvColl * 0.6);
      lvCol = mix(lvCol, uDeep * 0.55, lvFur * 0.55);
      lvCol = mix(lvCol, lvFH > 0.975 ? uWhite : uDeep * 0.4, lvFleck * 0.8);
      lvCol = mix(lvCol, uDeep * 0.75, smoothstep(0.9, 1.0, lvRad) * 0.45);
      lvH = lvStrand * 0.65 + lvStrand2 * 0.35 - lvCrypt * 0.8 + lvColl * 0.5 - lvFur * 0.5 + lvFleck * 0.15;
      diffuseColor.rgb = lvCol;
    `,
    afterNormal: /* glsl */ `
      // Relief fades where the surface turns away: at a grazing angle a bump would only darken her outline.
      float lvFacing = smoothstep(0.08, 0.4, abs(dot(normal, normalize(vViewPosition))));
      normal = lvBump(-vViewPosition, normal, vec2(dFdx(lvH), dFdy(lvH)) * 0.55 * lvFacing, faceDirection);
    `,
    beforeOpaque: /* glsl */ `
      // Light through the tissue at her edges.
      float lvRimI = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
      outgoingLight += uLight * lvRimI * 0.22;
    `,
  });
  root.add(ordered(body(fibres), 1));

  /* The cornea: black and added, so only what it reflects shows. */
  const cornea = keep(new THREE.MeshPhysicalMaterial({
    color: 0x000000, roughness: 0.035, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
    envMapIntensity: 1.35, transparent: true, depthWrite: false,
    /* Light added, alpha left as it was: Yumi's canvas is see-through, and
       an additive blend's alpha alone drew a black ring round her on a
       light page. The fade is multiplied in by the shader. */
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  /* Its grazing edge would ring her in white: only the faces turned to the
     light keep their window. */
  inject(cornea, "lv-iris-cornea", {
    uniforms: { uTime: time },
    beforeOpaque: /* glsl */ `
      float lvG = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
      outgoingLight *= (1.0 - smoothstep(0.35, 0.85, lvG)) * opacity;
    `,
  });
  root.add(ordered(body(cornea, TUBE_RADIUS * 1.05), 2));

  return {
    family: "iris",
    object: root,
    update(seconds, opacity) {
      time.value = seconds;
      fade(opacity);
    },
    dispose: () => disposeLiving(root),
  };
}

// -------------------------------------------------------------------- sem

/* A drop hanging from its neck at the origin, the bulb below. */
function dropGeometry() {
  const profile: Array<[number, number]> = [[0.02, 0], [0.07, -0.18], [0.2, -0.5], [0.3, -0.75], [0.27, -0.92], [0.14, -1.01], [0, -1.04]];
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 28);
}

/* A strand: a ribbon from its root (y 0) to its tip (y 1), `rows` long,
   which the shader bends, sways and turns to the camera. */
function strandGeometry(rows: number) {
  const g = shapes.plane(1, 1, 1, rows);
  g.translate(0, 0.5, 0);
  return g;
}

/* As an electron microscope lights a thing: a face turned to it grey, an
   edge or a slope bright, and brightest of all a rim. */
const SEM_LIGHT = /* glsl */ `
  float lvNV = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
  outgoingLight *= 0.42 + 0.85 * pow(1.0 - lvNV, 1.1);
  outgoingLight += uEdge * pow(1.0 - lvNV, 2.2) * 0.5;
`;

function buildSem(p: SemPalette, seed: number): LivingSkin {
  const rand: Rand = seeded(seed);
  const time = { value: 0 };
  const root = new THREE.Group();
  const { keep, fade } = fader();
  const edge = colour(p.edge);

  /* Bone in rings, beaded along the C and pored between the beads, a
     suture zig-zagging down each groove. */
  const bone = keep(new THREE.MeshPhysicalMaterial({
    color: p.body, roughness: p.roughness, metalness: p.metalness, sheen: 0.5, sheenColor: p.sheen,
    clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.9, transparent: true,
  }));
  inject(bone, "lv-sem-bone", {
    uniforms: { uTime: time, uEdge: edge },
    pars: "uniform vec3 uEdge; float lvH;",
    afterColor: /* glsl */ `
      float lvRibX = vLivingUv.x * 38.0;
      float lvS = fract(lvRibX);
      float lvRib = smoothstep(0.0, 0.3, lvS) * smoothstep(0.75, 0.35, lvS);
      // The suture: a zig-zag in the groove between two rings.
      float lvSut = 1.0 - smoothstep(0.0, fwidth(lvRibX) * 1.5 + 0.01, abs(lvS - 0.86 - 0.04 * sin(vLivingUv.y * 6.2831853 * 24.0)));
      vec2 lvN = vec2(vLivingUv.x * 150.0, vLivingUv.y * 48.0);
      vec2 lvCell = fract(lvN) - 0.5;
      float lvBead = smoothstep(0.42, 0.1, length(lvCell)) * step(0.35, lvHash2(vec2(floor(lvN.x), mod(floor(lvN.y), 48.0))));
      lvBead *= lvSharp(lvN.x, 0.25, 0.6);
      vec2 lvP = vec2(vLivingUv.x * 420.0, vLivingUv.y * 130.0);
      float lvFine = lvSharp(lvP.x, 0.3, 0.7);
      float lvPore = step(0.72, lvHash2(vec2(floor(lvP.x), mod(floor(lvP.y), 130.0)))) * (1.0 - smoothstep(0.12, 0.3, length(fract(lvP) - 0.5))) * lvFine;
      float lvGrain = (lvNoise(vLivingUv * vec2(300.0, 96.0), 96.0) - 0.5) * lvFine;
      lvH = lvRib * 0.7 + lvBead * 0.35 - lvPore * 0.3 + lvGrain * 0.14 - lvSut * 0.25 * lvSharp(lvRibX, 0.2, 0.5);
      diffuseColor.rgb *= 0.55 + 0.45 * clamp(lvH + 0.15, 0.0, 1.0);
    `,
    afterNormal: /* glsl */ `
      normal = lvBump(-vViewPosition, normal, vec2(dFdx(lvH), dFdy(lvH)) * 0.9, faceDirection);
    `,
    beforeOpaque: SEM_LIGHT,
  });
  root.add(ordered(body(bone), 1));

  // Vertebra rings round the tube.
  const RINGS = 38;
  const ringGeometry = shapes.torus(TUBE_RADIUS * 1.01, 0.022, 6, 56);
  ringGeometry.rotateX(Math.PI / 2);
  ringGeometry.scale(1, 1, SHELL_DEPTH);
  const ringMaterial = keep(new THREE.MeshPhysicalMaterial({ color: p.body, roughness: p.roughness * 0.9, metalness: p.metalness, transparent: true }));
  inject(ringMaterial, "lv-sem-ring", { uniforms: { uTime: time, uEdge: edge }, pars: "uniform vec3 uEdge;", beforeOpaque: SEM_LIGHT });
  const rings = new THREE.InstancedMesh(ringGeometry, ringMaterial, RINGS);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < RINGS; i += 1) {
    const theta = thetaAt((i + 0.5) / RINGS);
    matrix.makeRotationZ(theta).setPosition(Math.cos(theta) * SHELL_RADIUS, Math.sin(theta) * SHELL_RADIUS, 0);
    rings.setMatrixAt(i, matrix);
  }
  root.add(ordered(rings, 1));

  /* Hairs and cilia: each strand is a ribbon the vertex shader bends, moves
     and turns to the camera, shaded round across its width so its sides are
     the microscope's bright edges. Never drawn thinner than a pixel: a
     thinner strand is drawn a pixel wide and that much fainter, so none of
     them shimmer.

     Chi, 2026-12-08: 上方的長長的刺，改成短的會不斷動的絨毛. The threads
     that rose from her top are gone; the short fur all over her (denser and
     a little longer on top, where the threads were) beats as cilia do under
     a microscope, a quick straight power stroke and a slow curled recovery,
     in waves that run along the C (纖毛波浪). The long hairs below stay and
     sway as before. All of them (她選了三個):
     - 摸到絨毛會被撥開: a finger on her parts the fur round the ray it is
       on, laying it flat away from it; let go and it springs back.
     - 換裝掃描時豎起: where the shop's scan ring passes, the fur by it
       stands on end and settles behind it, read from the clipping plane the
       ring cuts her with (dressScan.ts), on the skin going on and the one
       going off alike.
     - 毛尖閃光: a tip catches the light at the end of its power stroke, and
       whenever it is parted or standing.
     Everything is computed per vertex from one clock and four uniforms, in
     her own space (the strands' model space is the skin's root). */
  const minWidth = { value: 0 };
  const touchOrigin = { value: new THREE.Vector3(0, 0, 1e4) };
  const touchDirection = { value: new THREE.Vector3(0, 0, -1) };
  const touchLevel = { value: 0 };
  const scanPlane = { value: new THREE.Vector4(0, 1, 0, 1e4) };
  const scanLevel = { value: 0 };
  const strandUniforms = {
    uTime: time, uEdge: edge, uMinWidth: minWidth,
    uTouchO: touchOrigin, uTouchD: touchDirection, uTouch: touchLevel, uScan: scanPlane, uScanOn: scanLevel,
  };
  const PART_RADIUS = 0.46;
  const strandMaterial = (key: string, cilia: boolean) => {
    const material = keep(new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.55, metalness: p.metalness * 0.6, transparent: true }));
    if (cilia) material.defines = { LV_CILIA: "" };
    inject(material, key, {
      uniforms: strandUniforms,
      vertexPars: /* glsl */ `
        uniform float uMinWidth; uniform vec3 uTouchO; uniform vec3 uTouchD; uniform float uTouch;
        uniform vec4 uScan; uniform float uScanOn;
        varying float vLvAcross; varying float vLvCover; varying float vLvGlint; varying float vLvY;
      `,
      project: /* glsl */ `
        #ifdef USE_INSTANCING
          vec3 lvRoot = instanceMatrix[3].xyz;
          vec3 lvA = instanceMatrix[1].xyz;
        #else
          vec3 lvRoot = vec3(0.0);
          vec3 lvA = vec3(0.0, 1.0, 0.0);
        #endif
        float lvLen = max(length(lvA), 1e-4);
        lvA /= lvLen;
        float lvPh = dot(lvRoot, vec3(3.1, 1.7, 2.3));
        float lvY = position.y;
        // Round the C: the way along her body, and out from the tube.
        vec2 lvRing = lvRoot.xy / max(length(lvRoot.xy), 1e-4);
        vec3 lvAlong = vec3(-lvRing.y, lvRing.x, 0.0);
        vec3 lvOut = normalize(lvRoot - vec3(lvRing * ${SHELL_RADIUS.toFixed(4)}, 0.0) + vec3(0.0, 0.0, 1e-4));
        // A finger parts them, away from the ray it is on.
        vec3 lvOff = lvRoot - uTouchO;
        lvOff -= uTouchD * dot(lvOff, uTouchD);
        float lvPart = uTouch * (1.0 - smoothstep(${(PART_RADIUS * 0.3).toFixed(4)}, ${PART_RADIUS.toFixed(4)}, length(lvOff)));
        vec3 lvAway = lvOff - lvA * dot(lvOff, lvA);
        lvAway = dot(lvAway, lvAway) > 1e-8 ? normalize(lvAway) : lvAlong;
        // The scan ring: those just by its cut stand on end (a plane's distance, as three.js clips).
        float lvSd = dot(uScan.xyz, lvRoot) + uScan.w;
        float lvStand = uScanOn * smoothstep(-0.02, 0.03, lvSd) * exp(-max(lvSd, 0.0) * 4.5);
        #ifdef LV_CILIA
          vec3 lvAxis = normalize(mix(lvA, lvOut, lvStand * 0.9) + lvAway * lvPart * 4.0);
          float lvL = lvLen * (1.0 + 0.6 * lvStand) * (1.0 - 0.15 * lvPart);
        #else
          vec3 lvAxis = normalize(mix(lvA, lvOut, lvStand * 0.55) + lvAway * lvPart * 2.6);
          float lvL = lvLen * (1.0 - 0.2 * lvPart);
        #endif
        vec3 lvBeat = lvAlong - lvAxis * dot(lvAlong, lvAxis);
        lvBeat = dot(lvBeat, lvBeat) > 1e-8 ? normalize(lvBeat) : vec3(1.0, 0.0, 0.0);
        vec3 lvP;
        vec3 lvTanM;
        float lvGlint;
        #ifdef LV_CILIA
          /* The beat: a power stroke (straight, fast) and a recovery (curled
             back, slow), its phase running along the C as a metachronal wave.
             Ten waves to the turn, so the wave closes on itself. */
          float lvWave = uTime * 2.1 - atan(lvRoot.y, lvRoot.x) * 10.0 + lvHash(lvPh) * 0.9;
          float lvC = fract(lvWave / 6.2831853);
          float lvTh;
          float lvK;
          if (lvC < 0.3) {
            float k = lvC / 0.3;
            k = k * k * (3.0 - 2.0 * k);
            lvTh = mix(-0.8, 0.8, k);
            lvK = 0.5 * sin(3.14159265 * k);
          } else {
            float k = (lvC - 0.3) / 0.7;
            float e = k * k * (3.0 - 2.0 * k);
            lvTh = mix(0.8, -0.8, e);
            lvK = -2.8 * sin(3.14159265 * k);
          }
          float lvAmp = (1.0 - lvPart) * (1.0 - 0.75 * lvStand);
          lvTh *= lvAmp;
          lvK *= lvAmp;
          // A circular arc from the root: its chord, exactly, at every point along it.
          float lvH = 0.5 * lvK * lvY;
          float lvSinc = abs(lvH) < 1e-3 ? 1.0 - lvH * lvH / 6.0 : sin(lvH) / lvH;
          float lvMid = lvTh + lvH;
          lvP = lvRoot + lvL * lvY * lvSinc * (lvAxis * cos(lvMid) + lvBeat * sin(lvMid));
          float lvEnd = lvTh + lvK * lvY;
          lvTanM = lvAxis * cos(lvEnd) + lvBeat * sin(lvEnd);
          // A flick of light as each power stroke ends, on about half of them.
          lvGlint = smoothstep(0.16, 0.3, lvC) * (1.0 - smoothstep(0.3, 0.44, lvC)) * step(0.5, lvHash(lvPh * 1.7)) * lvAmp;
          float lvW = mix(0.0042, 0.0014, lvY);
        #else
          float lvSx = sin(uTime * 1.25 + lvPh) * 0.6 + sin(uTime * 2.7 + lvPh * 1.9) * 0.25;
          float lvSz = cos(uTime * 1.05 + lvPh * 1.3);
          vec3 lvBend = (lvBeat * lvSx * 0.09 + cross(lvAxis, lvBeat) * lvSz * 0.06) * (1.0 - lvPart);
          lvP = lvRoot + lvAxis * lvL * lvY + lvBend * lvY * lvY;
          lvTanM = lvAxis * lvL + lvBend * 2.0 * lvY;
          lvGlint = 0.6 * pow(max(0.0, sin(uTime * 0.8 + lvPh * 7.0)), 30.0);
          float lvW = mix(0.0075, 0.0012, lvY) * clamp(lvLen * 3.0, 0.3, 1.0);
        #endif
        vLvGlint = max(lvGlint, max(lvStand, 0.7 * lvPart));
        vLvY = lvY;
        vec4 mvPosition = modelViewMatrix * vec4(lvP, 1.0);
        vec3 lvTan = normalize(mat3(modelViewMatrix) * lvTanM);
        vec3 lvToEye = normalize(-mvPosition.xyz);
        vec3 lvSide = cross(lvTan, lvToEye);
        float lvSideLen = length(lvSide);
        lvSide = lvSideLen > 1e-4 ? lvSide / lvSideLen : vec3(1.0, 0.0, 0.0);
        float lvUnit = length(modelViewMatrix[0].xyz);
        float lvDrawn = max(lvW, uMinWidth);
        vLvCover = lvW / lvDrawn;
        mvPosition.xyz += lvSide * position.x * 2.0 * lvDrawn * lvUnit;
        gl_Position = projectionMatrix * mvPosition;
        vLvAcross = position.x * 2.0;
        #ifndef FLAT_SHADED
          vNormal = normalize(lvSide * position.x * 1.6 + lvToEye * 0.6);
        #endif
      `,
      pars: "uniform vec3 uEdge; varying float vLvAcross; varying float vLvCover; varying float vLvGlint; varying float vLvY;",
      beforeOpaque: /* glsl */ `
        float lvEdgeH = vLvAcross * vLvAcross;
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * 0.85, 0.65) * (0.62 + 0.6 * lvEdgeH);
        outgoingLight += uEdge * lvEdgeH * 0.35;
        // 毛尖閃光: the tip, and only the tip, lit by the flick.
        float lvTipGlint = vLvGlint * smoothstep(0.55, 1.0, vLvY);
        outgoingLight += uEdge * lvTipGlint * (1.1 - 0.5 * lvEdgeH);
        diffuseColor.a *= mix(vLvCover, 1.0, lvTipGlint * 0.5);
      `,
    });
    return material;
  };
  const hairMaterial = strandMaterial("lv-sem-hair", false);
  const ciliaMaterial = strandMaterial("lv-sem-cilia", true);

  const base = new THREE.Vector3();
  const n = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const lean = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();

  /* Hairs: most where the tube faces down, longest there, falling with gravity. */
  const HAIRS = 1800;
  const hairs = new THREE.InstancedMesh(strandGeometry(6), hairMaterial, HAIRS);
  for (let placed = 0; placed < HAIRS;) {
    const theta = thetaAt(0.02 + rand() * 0.96);
    const phi = rand() * Math.PI * 2;
    surfaceNormal(theta, phi, n);
    const down = Math.max(0, -n.y);
    if (rand() > 0.3 + down * 0.7) continue;
    surface(theta, phi, 0.99, base);
    dir.copy(n).multiplyScalar(0.85).add(lean.set((rand() - 0.5) * 0.4, -0.55 - rand() * 0.3, (rand() - 0.5) * 0.4)).normalize();
    q.setFromUnitVectors(UP, dir);
    const length = 0.1 + Math.pow(rand(), 1.5) * 0.42 * (0.45 + down * 0.8);
    matrix.compose(base, q, s.set(1, length, 1));
    hairs.setMatrixAt(placed, matrix);
    placed += 1;
  }
  root.add(ordered(hairs, 2));

  /* Cilia: short fur all over, which makes her outline velvet; densest and
     longest on top, where the threads rose until 2026-12-08. Five rows, so
     a recovery stroke curls. */
  const FUZZ = 3600;
  const fuzz = new THREE.InstancedMesh(strandGeometry(5), ciliaMaterial, FUZZ);
  for (let placed = 0; placed < FUZZ;) {
    const theta = thetaAt(0.01 + rand() * 0.98);
    const phi = rand() * Math.PI * 2;
    surfaceNormal(theta, phi, n);
    const up = Math.max(0, n.y);
    if (rand() > 0.55 + up * 0.45) continue;
    surface(theta, phi, 0.995, base);
    dir.copy(n).add(lean.set((rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5)).normalize();
    q.setFromUnitVectors(UP, dir);
    matrix.compose(base, q, s.set(1, 0.03 + rand() * 0.04 + up * 0.025, 1));
    fuzz.setMatrixAt(placed, matrix);
    placed += 1;
  }
  root.add(ordered(fuzz, 2));

  // Drops under the lower curve.
  const dropMaterial = keep(new THREE.MeshPhysicalMaterial({
    color: p.drop, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
    iridescence: 0.25, envMapIntensity: 1.7, transparent: true,
  }), 0.92);
  // One draw for the ten of them (2026-12-11), as for everything else on her there is a lot of.
  const DROPS = 10;
  const hanging = new THREE.InstancedMesh(dropGeometry(), dropMaterial, DROPS);
  hanging.frustumCulled = false;
  const drops: Array<{ at: THREE.Vector3; size: number; phase: number }> = [];
  for (let i = 0; i < DROPS; i += 1) {
    const theta = THREE.MathUtils.degToRad(205 + i * 14 + (rand() - 0.5) * 8);
    const at = surface(theta, (rand() - 0.5) * 0.6, 0.98);
    const size = 0.07 + rand() * 0.05;
    drops.push({ at, size, phase: rand() * Math.PI * 2 });
  }
  root.add(ordered(hanging, 3));
  const dropSize = new THREE.Vector3();
  const dropTurn = new THREE.Quaternion();

  /* The finger and the ring, carried into her own space each frame. The
     ring's plane is the one dressScan.ts cuts her with (world space, parked
     a long way off when no scan runs); its last place is kept while the
     fur settles. */
  const toLocal = new THREE.Matrix4();
  const localRay = new THREE.Ray();
  const localPlane = new THREE.Plane();
  let touching = false;
  let lastSeconds: number | null = null;

  return {
    family: "sem",
    object: root,
    touch(ray) {
      touching = !!ray;
      if (!ray) return;
      toLocal.copy(root.matrixWorld).invert();
      localRay.copy(ray).applyMatrix4(toLocal);
      touchOrigin.value.copy(localRay.origin);
      touchDirection.value.copy(localRay.direction);
    },
    update(seconds, opacity, shellPx) {
      const dt = lastSeconds === null ? 0 : THREE.MathUtils.clamp(seconds - lastSeconds, 0, 0.1);
      lastSeconds = seconds;
      time.value = seconds;
      fade(opacity);
      const detail = livingDetail(shellPx);
      hairs.count = Math.round(HAIRS * detail);
      fuzz.count = Math.round(FUZZ * THREE.MathUtils.clamp((detail - 0.25) / 0.75, 0.2, 1));
      minWidth.value = unitsPerPixel(shellPx) * 0.9;

      // Parted quickly under the finger, springing back in about half a second.
      touchLevel.value = touching
        ? Math.min(1, touchLevel.value + dt * 14)
        : Math.max(0, touchLevel.value - dt * 2.4);
      const plane = ciliaMaterial.clippingPlanes?.[0];
      if (plane && Math.abs(plane.constant) < 1e3) {
        toLocal.copy(root.matrixWorld).invert();
        localPlane.copy(plane).applyMatrix4(toLocal);
        scanPlane.value.set(localPlane.normal.x, localPlane.normal.y, localPlane.normal.z, localPlane.constant);
        scanLevel.value = Math.min(1, scanLevel.value + dt * 12);
      } else {
        scanLevel.value = Math.max(0, scanLevel.value - dt * 3);
      }

      drops.forEach((d, i) => {
        const swell = 1 + Math.sin(seconds * 1.1 + d.phase) * 0.08;
        dropSize.set(d.size / Math.sqrt(swell), d.size * swell, d.size / Math.sqrt(swell));
        hanging.setMatrixAt(i, matrix.compose(d.at, dropTurn.setFromAxisAngle(OUT, Math.sin(seconds * 0.9 + d.phase) * 0.12), dropSize));
      });
      hanging.instanceMatrix.needsUpdate = true;
    },
    dispose: () => disposeLiving(root),
  };
}

// ------------------------------------------------------------------ build

function disposeLiving(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse(child => {
    if (child instanceof THREE.InstancedMesh) child.dispose();
    const m = child as THREE.Mesh;
    if (m.geometry) geometries.add(m.geometry);
    const mat = m.material;
    if (Array.isArray(mat)) mat.forEach(x => materials.add(x));
    else if (mat) materials.add(mat);
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) {
    for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
    m.dispose();
  }
}

/** A living skin, built to be worn; null for any other id. */
export function buildLivingSkin(id: string): LivingSkin | null {
  const spec = SPECS[id];
  if (!spec) return null;
  let skin: LivingSkin;
  if (spec.family === "xray") skin = buildXray(spec.palette, spec.seed);
  else if (spec.family === "scan") skin = buildScan(spec.palette, spec.seed);
  else if (spec.family === "iris") skin = buildIris(spec.palette);
  else skin = buildSem(spec.palette, spec.seed);
  skin.object.name = `living-skin:${id}`;
  skin.object.userData.frame = livingFrame();
  skin.update(2.4, 1);
  return skin;
}
