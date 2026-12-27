import * as THREE from "three";

import { FACE_MARKS, faceUniforms, markedShader } from "./faceMarks";
import type { FurOptions } from "./fur";

/* =========================================================
   Finer fur (Chi, 2026-12-15: 每個角色的質感還做得很粗曠，我要細緻 · 毛皮和邊緣).
   The fox wears it first, as the sample; every other pet keeps fur.ts until
   Chi has seen it. A coat asks for it with `fur: { fine: true }`.

   What looked coarse in fur.ts, close to:
     - strands stood nearly straight out, so from the front each was a dot,
       with the dark skin showing as more dots between them;
     - a strand was there or not there, pixel by pixel: hard, torn edges, and
       holes of page along an ear;
     - the hull stood off its part by the whole length of the fur even where
       the fur had given way to an ear's hollow or an eye, so tips hung in
       the air with nothing under them;
     - on a skin that bends with its bones, how deep a strand was found was
       worked out as if it had not bent.

   Here the strands lie down along their flow and curve as they go, so each is
   a stroke, not a dot. What each pixel meets on its way in is added up by how
   much of the pixel it covers, so an edge is soft and a wisp is a wisp. The
   hull is only as far out as the fur is long there. Locks a hand's breadth
   wide are shaded apart from each other, which is what still reads once the
   strands are finer than a pixel. Then nothing is walked at all: on the home,
   where a pet is small, this costs less than what it replaces.

   A soft edge is drawn over what is behind it (its own blending, after
   everything solid, `renderOrder`), but the fur still writes its depth: its
   hull's own, let in by part of the fur's length. It used to write the depth of
   each strand it met, and a GPU that is told a pixel's depth by the shader must
   run the shader for every layer of fur behind the first: a third of the cost
   (2026-12-15, measured in WebKit).
   ========================================================= */

export const FINE_DEFAULTS = { length: 0.06, spacing: 0.15, thickness: 0.78, lean: 2.1, flow: [0, -1, -0.4] as const, root: 0.62, tipMix: 0.2, clump: 0.5 };

/** Of a part's own radius, the longest its fur may be. */
const SIZE_SHARE = 0.24;

const VERTEX_HEAD = /* glsl */ `
#ifdef FUR_KEEP
attribute float furKeep;
#endif
#ifdef FUR_FLOW
attribute vec3 furFlow;
attribute float furSize;
#endif
uniform float uFurLength;
uniform vec3 uFurFlow;
varying vec3 vFurPos;
varying vec3 vFurNormal;
varying vec3 vFurCam;
varying vec3 vFurFlow;
varying vec4 vFurToX;
varying vec4 vFurToY;
varying vec4 vFurToZ;
`;

const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vFurNormal = normal;
float furLong = uFurLength;
#ifdef FUR_FLOW
vFurFlow = furFlow;
furLong *= clamp(furSize * ${SIZE_SHARE.toFixed(3)} / uFurLength, 0.12, 2.2);
#else
vFurFlow = uFurFlow;
#endif
float furHere = 1.0;
#ifdef FUR_KEEP
furHere = furKeep;
#endif
// No further out than the fur is long just here.
furLong *= max(furHere, 0.04);
transformed += normalize(normal) * furLong;
vFurPos = transformed;
// How this point has bent with its bones: the way the reader looks at it is taken back to where it was built.
mat4 furBent = modelMatrix;
#ifdef USE_SKINNING
furBent = modelMatrix * skinMatrix;
#endif
vFurCam = (inverse(furBent) * vec4(cameraPosition, 1.0)).xyz;
mat3 furTo = mat3(viewMatrix * furBent);
vFurToX = vec4(furTo[0], furLong);
vFurToY = vec4(furTo[1], furHere);
vFurToZ = vec4(furTo[2], length(furTo[0]));
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uFurCell;
uniform float uFurRadius;
uniform float uFurLean;
uniform float uFurRoot;
uniform vec3 uFurTip;
uniform float uFurTipMix;
uniform float uFurTipOwn;
uniform float uFurClump;
varying vec3 vFurPos;
varying vec3 vFurNormal;
varying vec3 vFurCam;
varying vec3 vFurFlow;
varying vec4 vFurToX;
varying vec4 vFurToY;
varying vec4 vFurToZ;
vec3 furTilt = vec3(0.0);
vec3 furHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float furNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(furHash(i).x, furHash(i + vec3(1, 0, 0)).x, f.x), mix(furHash(i + vec3(0, 1, 0)).x, furHash(i + vec3(1, 1, 0)).x, f.x), f.y),
    mix(mix(furHash(i + vec3(0, 0, 1)).x, furHash(i + vec3(1, 0, 1)).x, f.x), mix(furHash(i + vec3(0, 1, 1)).x, furHash(i + vec3(1, 1, 1)).x, f.x), f.y), f.z);
}
`;

const STEPS = 10;

/* The strands' grid is turned off every axis of the animal: square to one, a
   coat that hangs straight down came out in columns, like knitting. */
const TURN = "mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6)";

const FRAGMENT_BODY = /* glsl */ `
#include <color_fragment>
{
  float furL = vFurToX.w;
  vec3 n = normalize(vFurNormal);
  vec3 rd = normalize(vFurPos - vFurCam);
  float facing = -dot(rd, n);
  float pixel = length(fwidth(vFurPos));
  // Where a strand is finer than a pixel there is nothing to walk: the coat's average, and its soft edge.
  float fine = smoothstep(0.42, 1.0, pixel / uFurCell);
  // Too short to walk into (a muzzle, the rim of an ear, round a stone): fine hairs lying on the skin instead, the one turning into the other.
  float shortly = 1.0 - smoothstep(uFurCell * 0.6, uFurCell * 1.8, furL);
  fine = max(fine, shortly);
  vec3 flow = vFurFlow - n * dot(vFurFlow, n);
  float flowL = length(flow);
  flow = flowL > 1e-4 ? flow / flowL : normalize(cross(n, vec3(0.31, 0.2, 0.93)));

  // Locks, drawn out along the flow: what reads of a coat from further off.
  float lockCell = uFurCell * 8.0;
  vec3 skin = vFurPos - n * furL;
  vec3 drawn = (skin - flow * dot(skin, flow) * 0.68) / lockCell;
  float lockFine = smoothstep(0.3, 0.9, pixel / lockCell);
  float locks = lockFine < 1.0 ? (furNoise(drawn) * 0.65 + furNoise(drawn * 2.3 + 5.0) * 0.35 - 0.5) * (1.0 - lockFine) : 0.0;

#ifdef FACE_MARKS
  // Coloured as the skin its hair grows from, hair by hair: the edge of a marking is as uneven as the coat.
  {
    vec3 along = (skin - flow * dot(skin, flow) * 0.9) / (uFurCell * 1.6);
    float hairs = (furNoise(along) - 0.5) * (1.0 - smoothstep(0.6, 2.0, pixel / uFurCell));
    diffuseColor.rgb = furMarks(diffuseColor.rgb, skin, flow * furL * hairs * -1.4);
  }
#endif
  float edge = 1.0 - clamp(facing / 0.34, 0.0, 1.0);
  /* How the coat rounds away under the look: past the turn of a head the look
     goes in at the tips and out again, and never meets the skin. Taken as
     flat, the hull ended there in a hard, straight cut. */
  vec3 px = dFdx(vFurPos), py = dFdy(vFurPos);
  float rounds = max(0.0, 0.5 * (dot(dFdx(n), px) / max(dot(px, px), 1e-10) + dot(dFdy(n), py) / max(dot(py, py), 1e-10)));
  // (It is one number for a whole triangle: on a sharp fold too great, and a hole in the coat.)
  rounds = min(rounds, 0.09 / furL);
  // How near the skin it comes, 1 the tips, 0 the skin.
  float nearest = max(0.0, 1.0 - max(facing, 0.0) * max(facing, 0.0) / max(2.0 * rounds * furL, 1e-4));
  float softly = (1.0 - smoothstep(0.35, 1.0, edge)) * (1.0 - smoothstep(0.35, 1.0, nearest));
  float cover = softly, tone = 0.86, tips = 0.35;

  if (fine < 0.995 && furL > uFurCell * 0.6) {
    float reach = furL / max(facing, 0.2);
    float dt = reach / float(${STEPS});
    // Each pixel starts its own little way in, so the layers never show as bands.
    // (Not at its edge, where they would show as dots.)
    float start = mix(fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), 0.5, edge);
    float seen = 0.0, sum = 0.0, sumTips = 0.0;
    vec3 lean = vec3(0.0);
    const mat3 turn = ${TURN};
    vec3 at0 = turn * vFurPos, rdT = turn * rd, nT = turn * n, flowT = turn * flow;
    float soft = max(0.12, pixel / uFurCell);
    for (int i = 0; i < ${STEPS}; i++) {
      float t = dt * (float(i) + start);
      vec3 p = at0 + rdT * t;
      float h = 1.0 + (rounds * t * 0.5 - facing) * t / furL;
      if (h <= 0.0 || h > 1.001) break;
      // Down the strand to where it grows: upright at its root, lying along the flow by its tip.
      float lie = h * h * (1.0 - 0.28 * h) * uFurLean + h * 0.35;
      vec3 q = p - nT * (h * furL) - flowT * (lie * furL);
      vec3 lc = q / (uFurCell * 6.0);
      vec3 lr = furHash(floor(lc) + 17.0);
      vec3 lock = (floor(lc) + 0.5 + (lr - 0.5) * 0.6) * uFurCell * 6.0;
      lock -= nT * dot(lock - q, nT);
      float gather = h * h * uFurClump;
      q = (q - lock * gather) / (1.0 - gather);
      vec3 c = q / uFurCell;
      vec3 cell = floor(c);
      vec3 r = furHash(cell);
      vec3 d = fract(c) - 0.5 - (r - 0.5) * 0.5;
      // Measured square to the strand, whichever way it leans there.
      vec3 way = normalize(nT + flowT * (0.35 + h * 1.5 * uFurLean));
      d -= way * dot(d, way);
      float tall = mix(0.6, 1.0, r.z) * (0.86 + lr.x * 0.14);
      float up = h / tall;
      if (up >= 1.0) continue;
      float rad = uFurRadius * (1.0 - 0.82 * up * up);
      float off = length(d);
      float c0 = clamp((rad - off) / soft + 0.5, 0.0, 1.0);
      if (c0 <= 0.003) continue;
      float w = (1.0 - seen) * c0;
      // Darker toward its root, each strand a shade of its own, its side turned from the light a little darker.
      float shade = mix(uFurRoot, 1.0, smoothstep(0.05, 0.85, up)) * (0.9 + r.x * 0.2) * (0.93 + lr.y * 0.12);
      sum += w * shade;
      sumTips += w * smoothstep(0.55, 1.0, up) * (0.5 + r.y);
      lean += w * d / max(rad, 0.05);
      seen += w;
      if (seen > 0.93) break;
    }
    // Between the strands, the down under them: never a hole in the middle of a coat.
    float under = smoothstep(0.1, 0.3, facing) * (1.0 - smoothstep(0.2, 0.6, nearest));
    float left = (1.0 - seen) * under;
    sum += left * uFurRoot * 1.04;
    float all = seen + left;
    float walked = all > 1e-3 ? sum / all : uFurRoot;
    float walkedTips = all > 1e-3 ? sumTips / all : 0.0;
    cover = mix(all, softly, fine);
    tone = mix(walked, tone, fine);
    tips = mix(walkedTips, tips, fine);
    furTilt = mat3(vFurToX.xyz, vFurToY.xyz, vFurToZ.xyz) * (lean * turn) * (1.0 - fine) / max(vFurToZ.w, 1e-4);
  }
  if (shortly > 0.0) {
    float hairCell = uFurCell * 0.6, hairFine = smoothstep(0.35, 1.0, pixel / hairCell);
    if (hairFine < 1.0) {
      vec3 hp = (skin - flow * dot(skin, flow) * 0.87) / hairCell;
      float hair = (furNoise(hp) * 0.6 + furNoise(hp * 2.1 + 3.0) * 0.4 - 0.5) * (1.0 - hairFine);
      tone *= 1.0 + hair * 0.62 * shortly;
    }
  }
  // Short and gone where something sits on it.
  cover *= smoothstep(0.03, 0.2, vFurToY.w);
  if (cover < 0.02) discard;

  // Light carried through pale hair fills its roots: white fur is not grey at the skin.
  float pale = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  float held = mix(tone, 1.0, pale * 0.22) * (1.0 + locks * mix(0.34, 0.24, pale));
  // In its own shadow a coat is richer, not greyer.
  diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.0 + (1.0 - held) * 0.35)) * held;
  vec3 tip = uFurTipOwn > 0.5 ? uFurTip : min(diffuseColor.rgb * 1.3 + 0.025, vec3(1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, tip, clamp(tips, 0.0, 1.0) * uFurTipMix);
  diffuseColor.a = cover;
}
`;

/**
 * The skin under fine fur, let down into it as far as the fur is long there:
 * it is drawn in fewer triangles, and a flat across a crease would otherwise
 * come out above the hair.
 */
export function underFur(skin: THREE.Material, fur: THREE.Material) {
  const { uFurLength } = fur.userData.fur as FineUniforms, marks = marksOf(fur);
  skin.onBeforeCompile = shader => {
    if (marks) markedShader(shader, marks);
    shader.uniforms.uFurLength = uFurLength;
    shader.vertexShader = `attribute float furKeep;\nattribute float furSize;\nuniform float uFurLength;\n${shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
transformed -= normalize(normal) * uFurLength * clamp(furSize * ${SIZE_SHARE.toFixed(3)} / uFurLength, 0.12, 2.2) * (0.16 + furKeep * 0.42);`).replace("#include <project_vertex>", `#include <project_vertex>
// And a little further from the reader than it is, where only its depth is asked: in a crease the hair is always in front of it.
vec4 furBehind = projectionMatrix * vec4(mvPosition.xyz * (1.0 + uFurLength * 0.45 * length(modelMatrix[0].xyz) / max(length(mvPosition.xyz), 1e-4)), 1.0);
gl_Position.z = furBehind.z / furBehind.w * gl_Position.w;`)}`;
  };
  skin.customProgramCacheKey = () => (marks ? "yumi-under-fur-3-marked-1" : "yumi-under-fur-3");
  skin.needsUpdate = true;
}

const marked = new WeakMap<THREE.Material, ReturnType<typeof faceUniforms>>();
const marksOf = (fur: THREE.Material) => marked.get(fur);

/** The same names fur.ts gives its uniforms, for what reads them early. */
type FineUniforms = Record<"uFurLength" | "uFurCell" | "uFurRadius" | "uFurLean" | "uFurRoot" | "uFurTipMix" | "uFurTipOwn" | "uFurClump", { value: number }> &
  { uFurFlow: { value: THREE.Vector3 }; uFurTip: { value: THREE.Color }; uFurKeepCount: { value: number } };

/** The hull's material for fine fur. `unit` is the whole animal's radius and `size` the part's own, in the part's frame. */
export function fineFurMaterial(coat: THREE.MeshStandardMaterial, unit: number, size: number, options: FurOptions) {
  const o = { ...FINE_DEFAULTS, ...options };
  const material = coat.clone();
  const uniforms: FineUniforms = {
    uFurLength: { value: Math.min(unit * o.length, size * SIZE_SHARE) }, uFurCell: { value: unit * o.length * o.spacing },
    uFurRadius: { value: o.thickness * 0.5 }, uFurLean: { value: o.lean }, uFurRoot: { value: o.root }, uFurClump: { value: o.clump },
    uFurTip: { value: new THREE.Color(o.tip ?? 0xffffff) }, uFurTipMix: { value: o.tipMix }, uFurTipOwn: { value: o.tip == null ? 0 : 1 },
    uFurFlow: { value: new THREE.Vector3(...o.flow).normalize() }, uFurKeepCount: { value: 0 },
  };
  const marks = options.marks ? faceUniforms(options.marks) : null;
  if (marks) marked.set(material, marks);
  material.userData = { ...coat.userData, fur: uniforms, coat };
  // Its soft edge over what is behind it; solid otherwise, and it still hides what comes after.
  material.blending = THREE.CustomBlending;
  material.blendSrc = THREE.SrcAlphaFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
  material.blendSrcAlpha = THREE.OneFactor;
  material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms, marks);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <begin_vertex>", VERTEX_BODY).replace("#include <project_vertex>", `#include <project_vertex>
// About where its strands are met, not at their tips: what sits in the coat is not covered by it.
vec4 furIn = projectionMatrix * vec4(mvPosition.xyz * (1.0 + furLong * 0.3 * vFurToZ.w / max(length(mvPosition.xyz), 1e-4)), 1.0);
gl_Position.z = furIn.z / furIn.w * gl_Position.w;`);
    shader.fragmentShader = (marks ? `#define FACE_MARKS\n${FACE_MARKS}` : "") + FRAGMENT_HEAD + shader.fragmentShader
      .replace("#include <color_fragment>", FRAGMENT_BODY)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal + furTilt * 0.55);\n// Never turned away from the reader: past the edge, sheen has no end and comes out white.\nnormal = normalize(normal + normalize(vViewPosition) * max(0.0, 0.16 - dot(normal, normalize(vViewPosition))));")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularF90 = min(material.specularF90, 0.22);\n#ifdef USE_SHEEN\nmaterial.sheenColor = mix(diffuseColor.rgb, vec3(1.0), 0.18) * max(material.sheenColor.r, max(material.sheenColor.g, material.sheenColor.b));\n#endif");
  };
  material.customProgramCacheKey = () => (marks ? "yumi-fur-fine-10-marked-1" : "yumi-fur-fine-10");
  return material;
}
