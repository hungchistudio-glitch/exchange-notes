import * as THREE from "three";

import type { FaceMarks } from "./faceMarks";
import { fineFurMaterial, FINE_DEFAULTS, FINE_LEAST, FINE_SHARE, underFur } from "./fineFur";
import { growHairs } from "./hairs";
import type { Making } from "./making";

/* =========================================================
   Shell fur (Chi, 2026-12-12: 每個寵物的臉及身體的質感應該要更真實 ·
   擬真材質＋可愛比例 · 殼層真毛).

   A furred part keeps its own mesh, now the skin under the fur, and gains
   a hull: the same geometry pushed out along its normals by the length of
   the fur. The hull is where the shells are. Each pixel of it walks down
   through them, outside to skin, a dozen layers, and stops at the first
   strand it meets: so the fur stands up, parts, leans along its flow and
   shows its roots darker, and at the edge of the part, where the walk
   passes through the fur and out again without touching anything, the
   outline is downy. Classic shell fur draws each layer as geometry of its
   own (a dozen copies of every part); walked in the shader it costs one
   copy, which is what kept it under a piece's 20,000 triangles.

   The strands are fixed to the part (object space), never to the screen,
   so they do not swim as she turns. Where a strand is finer than a pixel
   the walk gives way to the coat's average, a soft shell, rather than
   shimmering.

   The hull shares its part's geometry, so a tail that a soul bends
   (Tendril) is furred as it bends. It is a material of the standard kind
   with its shader extended (`onBeforeCompile`), so it is lit like
   everything else, cut by the scan ring (it carries the clipping chunks),
   and drawn in her reflection.
   ========================================================= */

export type FurOptions = {
  /** The fur's length as a share of the whole animal's radius (never more than a third of the part's own). */
  length?: number;
  /** How far apart strands stand, as a share of the fur's length. */
  spacing?: number;
  /** How thick a strand is at its root, as a share of the spacing. */
  thickness?: number;
  /** How far the strands lean along their flow, as a share of their length. */
  lean?: number;
  /** Which way the fur lies, in the part's own frame (down its back, say). */
  flow?: readonly [number, number, number];
  /** How dark the roots are, 0 black .. 1 as the coat. */
  root?: number;
  /** A lighter tip, and how much of it. */
  tip?: THREE.ColorRepresentation;
  tipMix?: number;
  /** Curly (wool) rather than straight. */
  curl?: number;
  /** How much the strands gather into locks at their tips. */
  clump?: number;
  /** Finer fur (fineFur.ts; Chi, 2026-12-15: 我要細緻). */
  fine?: boolean;
  /** On one skin of many coats, how long this one's fur is beside the rest (fine fur only): a muzzle's short, a tail's long. */
  long?: number;
  /** How long the hairs that grow through it are there, beside what its length says (fine fur only; hairs.ts): a paw's trimmed, a ruff's let grow. */
  hair?: number;
  /** It ends round (a red panda's tail), and is seen to: its skin keeps its shape there (skin/index.ts, `bareness`). */
  blunt?: boolean;
  /** A face's own markings (faceMarks.ts; fine fur only). Its skin puts them here as it is dressed. */
  marks?: FaceMarks;
};

const DEFAULTS: Required<Omit<FurOptions, "tip" | "fine" | "long" | "hair" | "blunt" | "marks">> & { tip: THREE.ColorRepresentation | null } = {
  length: 0.055, spacing: 0.26, thickness: 0.7, lean: 1, flow: [0, -1, -0.4], root: 0.58, tip: null, tipMix: 0.3, curl: 0, clump: 0.6,
};

/** The longest fur a part may have, as a share of its own radius. */
const SIZE_SHARE = 0.24;

const VERTEX_HEAD = /* glsl */ `
#ifdef FUR_KEEP
attribute float furKeep;
varying float vFurKeep;
#endif
#ifdef FUR_FLOW
attribute vec3 furFlow;
attribute float furSize;
varying vec3 vFurFlow;
varying float vFurScale;
#endif
uniform float uFurLength;
attribute vec3 realRest;
varying vec3 vFurRest;
varying vec3 vFurPos;
varying vec3 vFurNormal;
varying vec3 vFurCam;
`;

const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
// The normal as built (a skin's bones bend it after, with the point itself: skin/).
vFurNormal = normal;
// Where this point was as built: a tail its soul bends keeps each strand where it grew.
vFurRest = realRest - position;
#ifdef FUR_KEEP
vFurKeep = furKeep;
#endif
#ifdef FUR_FLOW
vFurFlow = furFlow;
// As short over an ear or a paw as it was on the part (furLength's cap by size).
vFurScale = clamp(furSize * ${SIZE_SHARE.toFixed(3)} / uFurLength, 0.2, 1.0);
transformed += normalize(normal) * uFurLength * vFurScale;
#else
transformed += normalize(normal) * uFurLength;
#endif
vFurPos = transformed;
vFurCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
`;

const FRAGMENT_HEAD = /* glsl */ `
#ifdef FUR_KEEP
varying float vFurKeep;
#endif
#ifdef FUR_FLOW
varying vec3 vFurFlow;
varying float vFurScale;
#endif
uniform float uFurLength;
uniform float uFurCell;
uniform float uFurRadius;
uniform float uFurLean;
uniform vec3 uFurFlow;
uniform float uFurRoot;
uniform vec3 uFurTip;
uniform float uFurTipMix;
uniform float uFurTipOwn;
uniform float uFurCurl;
uniform float uFurClump;
uniform int uFurKeepCount;
uniform vec3 uFurKeepAt[KEEP];
uniform vec3 uFurKeepInv[KEEP];
varying vec3 vFurPos;
varying vec3 vFurNormal;
varying vec3 vFurCam;
varying vec3 vFurRest;
uniform mat4 modelMatrix;
uniform mat4 projectionMatrix;
// Where the walk met a strand, and how that strand leans to the light.
vec3 furHit = vec3(0.0);
vec2 furTilt = vec2(0.0);
vec3 furHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
`;

const STEPS = 12;
/** At most this many features a part's fur gives way to. */
export const KEEP = 12;

const FRAGMENT_BODY = /* glsl */ `
#include <color_fragment>
{
#ifdef FUR_FLOW
  float furL = uFurLength * vFurScale;
#else
  float furL = uFurLength;
#endif
  vec3 n = normalize(vFurNormal);
  vec3 rd = normalize(vFurPos - vFurCam);
  float facing = -dot(rd, n);
  // Where a strand is finer than about two pixels, the walk becomes the coat's average.
  float pixel = length(fwidth(vFurPos));
  float fine = clamp((pixel * 4.0 - uFurCell) / uFurCell, 0.0, 1.0);
  float reach = furL / max(facing, 0.22);
  float dt = reach / float(${STEPS});
#ifdef FUR_FLOW
  // A whole skin's fur lies as each part's did, written into its points (skin/).
  vec3 flowWay = normalize(vFurFlow);
#else
  vec3 flowWay = uFurFlow;
#endif
  vec3 flow = flowWay - n * dot(flowWay, n);
  // Short by an eye, a nose, a patch of another colour: whatever sits on the part is not furred over.
  vec3 skin = vFurPos - n * furL + vFurRest;
  float keep = 1.0;
  for (int k = 0; k < KEEP; k++) {
    if (k >= uFurKeepCount) break;
    keep = min(keep, smoothstep(1.0, 1.5, length((skin - uFurKeepAt[k]) * uFurKeepInv[k])));
  }
#ifdef FUR_KEEP
  // A whole skin says in its points where something sits on it (realism/, bareUnder).
  keep = min(keep, vFurKeep);
#endif
  if (keep < 0.04) discard;
  float found = -1.0;
  float shade = 0.5;
  furHit = vFurPos;
  for (int i = 0; i < ${STEPS}; i++) {
    vec3 p = vFurPos + rd * (dt * (float(i) + 0.5));
    float h = 1.0 + dot(p - vFurPos, n) / furL;
    if (h <= 0.0) {
      // Down to the skin between the strands; at a grazing look, past the edge of the part.
      if (facing > 0.28) { found = 0.0; furHit = p; }
      break;
    }
    if (h > 1.0) continue;
    // Back down the strand to where it grows from, leaning along its flow (and curling, for wool).
    vec3 q = p - n * (h * furL) - flow * (h * furL * uFurLean) + vFurRest;
    if (uFurCurl > 0.0) q += cross(n, flow) * sin(h * 9.0) * uFurCurl * uFurCell * 0.35;
    // Strands gather into locks toward their tips, as fur does: undo the gathering to find the root.
    vec3 lc = q / (uFurCell * 5.0);
    vec3 lock = (floor(lc) + 0.5 + (furHash(floor(lc) + 17.0) - 0.5) * 0.6) * uFurCell * 5.0;
    lock -= n * dot(lock - q, n);
    float gather = h * uFurClump;
    q = (q - lock * gather) / (1.0 - gather);
    vec3 c = q / uFurCell;
    vec3 cell = floor(c);
    vec3 r = furHash(cell);
    vec3 d = fract(c) - 0.5 - (r - 0.5) * 0.55;
    d -= n * dot(d, n);
    float tall = mix(0.55, 1.0, r.z) * keep;
    if (h < tall) {
      // Tapering, but never to nothing: a strand's tip a single pixel was a speck of glass in the air.
      float rad = mix(uFurRadius * (1.0 - 0.6 * h / tall), 0.75, fine);
      if (dot(d, d) < rad * rad) { found = h / tall; shade = r.x; furHit = p; furTilt = (r.xy - 0.5) * (1.0 - fine); break; }
    }
  }
  if (found < 0.0) discard;
  /* As deep as the strand it met, not the hull's outside: a paw in front of
     the body is not covered by the body's fur, and fur meets fur as it does. */
  vec4 furClip = projectionMatrix * viewMatrix * modelMatrix * vec4(furHit, 1.0);
  gl_FragDepth = clamp(furClip.z / furClip.w * 0.5 + 0.5, 0.0, 1.0);
  // Each strand a shade of its own, the roots in the shadow of the rest.
  // Light carried through pale hair fills its roots: white fur is not grey at the skin.
  float pale = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  float root = mix(uFurRoot, 1.0, pale * 0.65);
  diffuseColor.rgb *= mix(root, 1.0, smoothstep(0.0, 0.85, found)) * mix(1.0, 0.93 + shade * 0.14, 1.0 - fine);
  // The tip is lighter: its own colour sun-bleached, or the tip it was given.
  vec3 tip = uFurTipOwn > 0.5 ? uFurTip : min(diffuseColor.rgb * 1.22 + 0.03, vec3(1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, tip, smoothstep(0.55, 1.0, found) * uFurTipMix);
}
`;

/** What a hull's uniforms hold, set before it is ever compiled (the test and the scan read them early). */
type FurUniforms = Record<"uFurLength" | "uFurCell" | "uFurRadius" | "uFurLean" | "uFurRoot" | "uFurTipMix" | "uFurTipOwn" | "uFurCurl" | "uFurClump", { value: number }> &
  Record<"uFurFlow" | "uFurTip", { value: THREE.Vector3 | THREE.Color }> &
  { uFurKeepCount: { value: number }; uFurKeepAt: { value: THREE.Vector3[] }; uFurKeepInv: { value: THREE.Vector3[] } };

/** A feature on a part that its fur gives way to: an ellipsoid in the part's own frame. */
export type Keep = { at: THREE.Vector3; half: THREE.Vector3 };

/**
 * The hull's material: the coat's own (its colour, map, sheen), extended to
 * walk the shells. `unit` is the whole animal's radius and `size` the
 * part's own, both in the part's frame: strands stand as close on an ear as
 * on the body, and a thin part (a leg, a tail) has shorter fur.
 */
export function furMaterial(coat: THREE.MeshStandardMaterial, unit: number, size: number, options: FurOptions = {}, keeps: readonly Keep[] = []) {
  if (options.fine) return fineFurMaterial(coat, unit, size, options);
  const o = { ...DEFAULTS, ...options };
  const material = coat.clone();
  const length = furLength(unit, size, options);
  const cell = unit * o.length * o.spacing;
  const tip = new THREE.Color(o.tip ?? 0xffffff);
  const uniforms: FurUniforms = {
    uFurLength: { value: length }, uFurCell: { value: cell }, uFurRadius: { value: o.thickness * 0.5 }, uFurLean: { value: o.lean },
    uFurFlow: { value: new THREE.Vector3(...o.flow).normalize() }, uFurRoot: { value: o.root }, uFurTip: { value: tip }, uFurTipMix: { value: o.tipMix }, uFurTipOwn: { value: o.tip == null ? 0 : 1 },
    uFurCurl: { value: o.curl }, uFurClump: { value: o.clump },
    uFurKeepCount: { value: Math.min(KEEP, keeps.length) },
    uFurKeepAt: { value: Array.from({ length: KEEP }, (_, i) => keeps[i]?.at.clone() ?? new THREE.Vector3()) },
    uFurKeepInv: { value: Array.from({ length: KEEP }, (_, i) => (keeps[i] ? new THREE.Vector3(1 / Math.max(1e-4, keeps[i].half.x), 1 / Math.max(1e-4, keeps[i].half.y), 1 / Math.max(1e-4, keeps[i].half.z)) : new THREE.Vector3())) },
  };
  material.userData = { ...coat.userData, fur: uniforms, coat };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <begin_vertex>", VERTEX_BODY);
    shader.fragmentShader = `#define KEEP ${KEEP}\n` + FRAGMENT_HEAD + shader.fragmentShader
      .replace("#include <color_fragment>", FRAGMENT_BODY)
      // Each strand turned a little its own way, so it catches the light by itself (dark fur shows its hair so).
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal + vec3(furTilt * 0.9, 0.0));")
      /* Hair glints weakly at the edge (no glass's Fresnel mirror of the
         white studio), and the sheen at a strand's edge is the strand's own colour lit through,
         never one colour for the whole coat: a cream tail or a white cheek on
         an orange skin (skin/) rimmed in white read as glass. */
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularF90 = min(material.specularF90, 0.3);\n#ifdef USE_SHEEN\nmaterial.sheenColor = mix(diffuseColor.rgb, vec3(1.0), 0.3) * max(material.sheenColor.r, max(material.sheenColor.g, material.sheenColor.b));\n#endif");
  };
  material.customProgramCacheKey = () => "yumi-fur-1";
  return material;
}

/** How long a part's fur is, in its own frame. */
export const furLength = (unit: number, size: number, options: FurOptions = {}) => Math.min(unit * (options.length ?? (options.fine ? FINE_DEFAULTS : DEFAULTS).length), size * SIZE_SHARE);

/** A part's radius in its own frame, from its geometry. */
export function partSize(mesh: THREE.Mesh) {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  return geometry.boundingSphere?.radius ?? 0;
}

/* A finer skin (skin/index.ts) is whole in its fur and drawn in fewer
   triangles under it. The two share their points; the one under sits a little
   back, so a flat of it never comes through where the fur is short. */
function hullOver(part: THREE.Mesh): THREE.BufferGeometry {
  const { whole, under } = part.geometry.userData as { whole?: THREE.BufferAttribute; under?: THREE.BufferAttribute };
  if (!whole || !under) return part.geometry;
  const over = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(part.geometry.attributes)) over.setAttribute(name, attribute);
  over.setIndex(whole);
  over.boundingBox = part.geometry.boundingBox;
  over.boundingSphere = part.geometry.boundingSphere;
  part.geometry.setIndex(under);
  const skin = part.material as THREE.Material;
  skin.polygonOffset = true;
  skin.polygonOffsetFactor = 1.5;
  skin.polygonOffsetUnits = 6;
  return over;
}

/** How many triangles a part is drawn in once its fur is on, the fur's own included. */
export function furredCost(geometry: THREE.BufferGeometry) {
  const { whole, under } = geometry.userData as { whole?: THREE.BufferAttribute; under?: THREE.BufferAttribute };
  if (whole && under) return (whole.count + under.count) / 3;
  return ((geometry.index ? geometry.index.count : geometry.getAttribute("position").count) / 3) * 2;
}

/**
 * Furs one part: a hull over it, sharing its geometry, as its child (so it
 * moves, turns and grows with it). Named "fur" so that the counts see it.
 */
export function furPart(part: THREE.Mesh, unit: number, options: FurOptions = {}, keeps: readonly Keep[] = []) {
  const material = furMaterial(part.material as THREE.MeshStandardMaterial, unit, partSize(part), options, keeps);
  // A whole skin (skin/) bends with its bones: so does its fur, on the same skeleton.
  const over = hullOver(part);
  const hull = part instanceof THREE.SkinnedMesh ? new THREE.SkinnedMesh(over, material) : new THREE.Mesh(over, material);
  if (over !== part.geometry && options.fine && part.geometry.getAttribute("furKeep")) underFur(part.material as THREE.Material, material);
  if (hull instanceof THREE.SkinnedMesh && part instanceof THREE.SkinnedMesh) hull.bind(part.skeleton, part.bindMatrix);
  const keepIn = !!part.geometry.getAttribute("furKeep"), flowIn = !!part.geometry.getAttribute("furFlow");
  if (keepIn || flowIn) {
    material.defines = { ...material.defines, ...(keepIn ? { FUR_KEEP: "" } : {}), ...(flowIn ? { FUR_FLOW: "" } : {}) };
    const kind = material.customProgramCacheKey();
    material.customProgramCacheKey = () => `${kind}${keepIn ? "-keep" : ""}${flowIn ? "-flow" : ""}`;
  }
  hull.name = "fur";
  hull.castShadow = false;
  hull.frustumCulled = part.frustumCulled;
  // Fine fur's soft edge goes over everything solid behind it, so it is drawn after it.
  hull.renderOrder = part.renderOrder + (options.fine ? 1 : 0);
  part.add(hull);
  return hull;
}

/** And the longer hairs that grow through a fine one (hairs.ts), where it is over one whole skin: a little at a time, as `growHairs`. */
export function* hairsThrough(part: THREE.Mesh, hull: THREE.Mesh, options: FurOptions = {}): Making<void> {
  if (!options.fine || !(part instanceof THREE.SkinnedMesh)) return;
  const { uFurLength } = (hull.material as THREE.Material).userData.fur as FurUniforms;
  if (yield* growHairs(part, uFurLength.value, FINE_SHARE, FINE_LEAST, hull.renderOrder + 1, options.marks)) hull.geometry.setAttribute("furEnd", part.geometry.getAttribute("furEnd"));
}
