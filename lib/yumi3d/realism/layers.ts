import * as THREE from "three";

/* Everything is on layer 0, which every camera sees. Two more say what only one of them does. */

/** What only her own camera is to see: a little one's shade on her floor (floorShade.ts). The floor's mirror looks from below. */
export const ON_FLOOR = 5;

/**
 * Nothing is on this one but a camera: the one her floor's mirror is drawn
 * with (ground.ts), which is small and dim and soft. What is too fine to be
 * seen there is left out (hairs.ts), and a pet's own light is not worked out
 * (light.ts).
 */
export const IN_MIRROR = 6;

/**
 * When her own body is drawn: after all that is solid, before any coat. Hair,
 * wool and feathers are laid over whatever is behind them, so it has to be
 * there first. What is marked `transparent` three.js draws after everything
 * solid, coats among it, and she was, because her film fades her in: she was
 * painted over every hair that stood out past its animal, and a fox's cheek
 * was cut with scissors where it lay on her (2026-12-28).
 */
export const BODY_ORDER = 0.5;

/** When what ends softly is made whole (`wholeEdges`): after all that is solid, before her body, which may be fading. */
export const WHOLE_ORDER = 0.25;

/**
 * What ends by how many of a pixel's samples it covers (`alphaToCoverage`: a
 * feather, souls/birdShape.ts) says how many by its alpha, and that alpha is
 * written with each of them: a sample with nothing behind it was only half
 * there. The page showed through it, a pale line round every feather by day,
 * and her floor's mirror, which works a colour out by its alpha (ground.ts),
 * lit that line up in red, green and blue by night (2026-12-28).
 *
 * So once all that is solid is drawn, every sample something is on is made
 * whole: one square over the animal, behind everything, of which only the
 * alpha is kept. It reaches twice as far from its middle (`at`) as anything
 * soft of it does at rest (`far`): a small parrot's wing opens to half as far
 * again. (Over the whole picture it cost a home a sixth of a millisecond a
 * bird.) Its points lie in that middle, for whatever measures it; where it is
 * drawn is its shader's own.
 */
export function wholeEdges(at: THREE.Vector3, far: number): THREE.Mesh {
  const points = new Float32Array(12);
  for (let i = 0; i < 4; i += 1) at.toArray(points, i * 3);
  const square = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(points, 3)).setIndex([0, 1, 2, 2, 1, 3]);
  const whole = new THREE.Mesh(square, new THREE.ShaderMaterial({
    name: "whole-edges",
    uniforms: { uFar: { value: far * 2 } },
    vertexShader: /* glsl */ `
uniform float uFar;
void main() {
  vec4 middle = modelViewMatrix * vec4(position, 1.0);
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  gl_Position = projectionMatrix * vec4(middle.xy + corner * uFar * length(modelViewMatrix[0].xyz), middle.zw);
  gl_Position.z = gl_Position.w;
}`,
    fragmentShader: "void main() { gl_FragColor = vec4(1.0); }",
    side: THREE.DoubleSide,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.ZeroFactor,
  }));
  whole.name = "life-whole-edges";
  whole.renderOrder = WHOLE_ORDER;
  whole.frustumCulled = false;
  whole.raycast = () => {};
  return whole;
}

type Item = { material: THREE.Material; materialVariant: number; groupOrder: number; renderOrder: number; z: number; id: number };

/**
 * Has what is solid drawn a program at a time. three.js goes by the order the
 * materials were made in, so with three pets on a home it changed program
 * forty times for twenty-six of them, and each change is paid for: a tenth of
 * what that picture took (2026-12-28).
 */
export function programByProgram(renderer: THREE.WebGLRenderer) {
  const of = (material: THREE.Material) => (renderer.properties.get(material) as { currentProgram?: { id: number } }).currentProgram?.id ?? -1;
  renderer.setOpaqueSort((a: Item, b: Item) =>
    a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || of(a.material) - of(b.material) || a.material.id - b.material.id || a.materialVariant - b.materialVariant || a.z - b.z || a.id - b.id);
}

/** Solid but while it fades: drawn with what is solid, and laid on as what can be seen through is. */
export function solidThatFades<M extends THREE.Material>(material: M): M {
  material.transparent = false;
  material.blending = THREE.CustomBlending;
  material.blendSrc = THREE.SrcAlphaFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
  material.blendSrcAlpha = THREE.OneFactor;
  material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  return material;
}
