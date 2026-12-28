import * as THREE from "three";

import { FLOOR_TILT } from "../floorWater";
import { ON_FLOOR } from "./layers";
import { PET_LIGHT, roomOf, type Lit } from "./light";

/* =========================================================
   A little one's shade on the floor (Chi, 2026-12-27: 地上有影子)

   Her floor is drawn as if seen from fifteen degrees above while everything
   on it is seen straight on (ground.ts), so a real plane under it would be a
   line. This is a patch laid on that floor instead: at each of its points,
   how much of the room and of the lamps the animal stands in the way of,
   from the balls it is filled with (light.ts), and pressed as the floor is.
   So it is soft where it is high, lies away from the lamp, goes with every
   hop, and is dark only right under a paw.

   It is behind everything that stands on the floor, whatever that is made
   of, and only her own camera sees it (`ON_FLOOR`): the floor's mirror looks
   from below. By night her floor is black and there is none to be seen, so
   none is drawn.
   ========================================================= */

/** Where it stands. `level`: the floor is right there; without, the floor's own height that far back. */
export type Stand = { frame: THREE.Object3D; at: THREE.Vector3; tall: number; wide: number; level: boolean };

const PAWS = 4;
const INK = new THREE.Color("#12233c").convertLinearToSRGB();

const VERTEX = /* glsl */ `
#include <common>
${PET_LIGHT}
uniform vec3 uAt;
uniform vec4 uReach;
float bright(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
varying float vShade;
varying vec2 vOn;
// How open the floor is there to the room, and to a lamp that way, past the animal.
float petOpen(vec3 P, vec3 N) {
  float open = 1.0 - 0.25 * exp(-24.0 * max(dot(P, PET_FLOOR.xyz) - PET_FLOOR.w, 0.0) / PET_BIG);
  for (int k = 0; k < PET_BALLS; k++) {
    vec4 ball = uPetOf[k];
    vec3 to = ball.xyz - P;
    float l2 = max(dot(to, to), 1e-8);
    open *= 1.0 - 0.9 * clamp((dot(to, N) * inversesqrt(l2) + 0.08) / 1.08, 0.0, 1.0) * min(ball.w * ball.w / l2, 1.0) * PET_THERE(k);
  }
  return open;
}
float petShade(vec3 P, vec3 L) {
  float past = 1.0;
  for (int k = 0; k < PET_BALLS; k++) {
    vec4 ball = uPetOf[k];
    vec3 to = ball.xyz - P;
    float t = dot(to, L);
    past *= 1.0 - petHides(ball.w, t, dot(to, to) - t * t) * PET_THERE(k);
  }
  return mix(past, 1.0, PET_DARKEST);
}
void main() {
  // On the floor: across, and toward the reader.
  vec3 on = vec3(uReach.x + position.x * uReach.z, 0.0, uReach.y + position.y * uReach.w);
  vec3 P = (viewMatrix * vec4(uAt + on, 1.0)).xyz, up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float bare = bright(PET_SKY), lit = bare * petOpen(P, up);
  #if PET_LAMPS > 0
  for (int i = 0; i < PET_LAMPS; i++) {
    // As from a lamp higher up: its shade lies by its feet, not away up the page behind it.
    vec3 l = normalize(PET_LAMP_WAY(i) + up * 1.2);
    float gives = max(dot(up, l), 0.0) * bright(PET_LAMP(i)) * RECIPROCAL_PI;
    bare += gives;
    lit += gives * petShade(P, l);
  }
  #endif
  // Gone by its own edge.
  vShade = (1.0 - lit / bare) * (1.0 - smoothstep(0.5, 1.0, length(position.xy)));
  vOn = on.xz;
  vec4 at = projectionMatrix * viewMatrix * vec4(uAt.x + on.x, uAt.y - ${FLOOR_TILT.toFixed(3)} * on.z, uAt.z, 1.0);
  // Behind all that stands there.
  gl_Position = vec4(at.xy, at.w * 0.99995, at.w);
}
`;
const FRAGMENT = /* glsl */ `
uniform vec3 uInk;
uniform float uStrength;
uniform vec4 uPaw[${PAWS}];
varying float vShade;
varying vec2 vOn;
void main() {
  float under = 0.0;
  for (int i = 0; i < ${PAWS}; i++) under = max(under, uPaw[i].w * (1.0 - smoothstep(0.45, 1.75, length(vOn - uPaw[i].xy) / max(uPaw[i].z, 1e-4))));
  float shade = 1.0 - (1.0 - vShade) * (1.0 - under);
  gl_FragColor = vec4(uInk, shade * uStrength);
}
`;

/** A paw: where it meets the floor, as it was built, and the bone it goes with. */
type Paw = { skin: THREE.SkinnedMesh; bone: number; at: THREE.Vector3; r: number };

/** Where a skin is lowest, in up to four places. */
export function pawsOf(skin: THREE.SkinnedMesh): Paw[] {
  const g = skin.geometry as THREE.BufferGeometry, P = g.getAttribute("position").array, B = g.getAttribute("skinIndex").array, W = g.getAttribute("skinWeight").array, n = P.length / 3;
  let low = Infinity, high = -Infinity;
  for (let i = 1; i < P.length; i += 3) { low = Math.min(low, P[i]); high = Math.max(high, P[i]); }
  const tall = high - low, far = tall * 0.085;
  const found: Array<{ x: number; z: number; n: number; points: number[]; low: number }> = [];
  for (let i = 0; i < n; i += 1) {
    const y = P[i * 3 + 1];
    if (y > low + tall * 0.03) continue;
    const x = P[i * 3], z = P[i * 3 + 2];
    let into = found.find(one => Math.hypot(one.x / one.n - x, one.z / one.n - z) < far);
    if (!into) { into = { x: 0, z: 0, n: 0, points: [], low: i }; found.push(into); }
    into.x += x; into.z += z; into.n += 1; into.points.push(i);
    if (y < P[into.low * 3 + 1]) into.low = i;
  }
  return found.sort((a, b) => b.n - a.n).slice(0, PAWS).map(one => {
    const x = one.x / one.n, z = one.z / one.n, i = one.low;
    let bone = 0;
    for (let k = 1; k < 4; k += 1) if (W[i * 4 + k] > W[i * 4 + bone]) bone = k;
    const r = Math.sqrt(one.points.reduce((sum, p) => sum + (P[p * 3] - x) ** 2 + (P[p * 3 + 2] - z) ** 2, 0) / one.n);
    return { skin, bone: B[i * 4 + bone], at: new THREE.Vector3(x, P[i * 3 + 1], z), r: Math.max(r * 1.4, tall * 0.02) };
  });
}

/** The patch: put anywhere in the piece it is the shade of, and goes with it. `stands` says where it stands now, or null for one that lies on her. */
export function floorShade(lit: Lit, stands: () => Stand | null): THREE.Mesh {
  const patch = new THREE.PlaneGeometry(2, 2, 26, 16);
  // Closer together in the middle, where it changes.
  const p = patch.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 1) p.setXY(i, Math.sign(p.getX(i)) * Math.abs(p.getX(i)) ** 1.35, Math.sign(p.getY(i)) * Math.abs(p.getY(i)) ** 1.35);
  patch.deleteAttribute("uv");
  patch.deleteAttribute("normal");
  // Nothing that measures the piece is to count it.
  patch.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3());
  patch.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
  const paws = lit.skins.flatMap(pawsOf).slice(0, PAWS);
  const own = {
    uAt: { value: new THREE.Vector3() },
    /** Where its middle is from there, and how far it goes out from that: across, and back. */
    uReach: { value: new THREE.Vector4() },
    uInk: { value: INK },
    uStrength: { value: 0 },
    uPaw: { value: Array.from({ length: PAWS }, () => new THREE.Vector4(0, 0, 1, 0)) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...lit.light, ...own },
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const mesh = new THREE.Mesh(patch, material);
  mesh.name = "life-floor-shade";
  mesh.layers.set(ON_FLOOR);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.raycast = () => {};
  /* Where there is nothing of it to see it is not drawn at all: a thing drawn costs as much again for being one more. */
  const { layers } = mesh, seenBy = layers.test.bind(layers);
  let stand: Stand | null = null;
  layers.test = of => {
    // (Another camera sees it only to have it drawn once ahead of time, evolution/warm.ts.)
    if (!of.isEnabled(ON_FLOOR)) return seenBy(of);
    let top: THREE.Object3D = mesh;
    while (top.parent) top = top.parent;
    const room = roomOf(top);
    own.uStrength.value = room.floor === undefined ? 0 : (room.ground ?? 0) * (1 - (room.night ?? 0)) * 0.62;
    stand = own.uStrength.value > 0.004 ? stands() : null;
    return !!stand;
  };
  const at = new THREE.Vector3(), scale = new THREE.Vector3(), carried = new THREE.Matrix4();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (!stand) return;
    lit.set(renderer, scene, camera);
    material.uniformsNeedUpdate = true;
    const size = scale.setFromMatrixScale(stand.frame.matrixWorld).x, tall = stand.tall * size, wide = stand.wide * size;
    own.uAt.value.copy(stand.at).applyMatrix4(stand.frame.matrixWorld);
    // Further back, her floor is higher up the screen.
    if (!stand.level) own.uAt.value.y = (roomOf(scene).floor ?? 0) - FLOOR_TILT * own.uAt.value.z;
    const side = Math.max(wide * 0.75, tall * 0.55);
    own.uReach.value.set(-tall * 0.08, -tall * 0.08, (side + tall * 0.3) * 0.8, (side * 0.8 + tall * 0.4) * 0.8);
    own.uPaw.value.forEach((slot, i) => {
      const paw = paws[i];
      if (!paw) { slot.set(0, 0, 1, 0); return; }
      carried.fromArray(paw.skin.skeleton.boneMatrices as Float32Array, paw.bone * 16).multiply(paw.skin.bindMatrix);
      const r = paw.r * scale.setFromMatrixScale(carried).x;
      at.copy(paw.at).applyMatrix4(carried).sub(own.uAt.value);
      slot.set(at.x, at.z, r, 0.75 * Math.exp(-Math.max(0, at.y) / r));
    });
  };
  return mesh;
}
