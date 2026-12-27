import * as THREE from "three";

/* =========================================================
   A face's own markings, drawn hair by hair (Chi, 2026-12-26: 將小鹿的臉特徵做的
   更像 Honey, their dog). A pet's skin carries its colours in its points, and
   a whole deer is two to five thousand triangles: a white line a few hairs
   wide came out as dashes, and an almond over an eye as a square. So the
   skin's points keep the one colour of the coat, with the shade that lies in
   its folds, and where the markings are is worked out for every pixel, from
   where on its head that pixel's hair grows (fineFur.ts).

   A head asks for them (`faceMarked`); its skin finds them as it is dressed
   (skin/index.ts) and hands them on, in plain numbers: three writes a
   material's userData out whole when it copies one.
   ========================================================= */

export type FaceLook = {
  /** Where its eye is, in its head's own units, and the eye's radius. */
  eye: readonly [x: number, y: number, r: number];
  /** How far forward its muzzle begins. */
  muzzle: number;
  /** Its coat; what is white; round its eyes; over them; its cheeks; dusted over its nose. */
  fur: number; pale: number; dark: number; brow: number; tan: number; dust: number;
};
/** The same, the way from the skin's frame to its head's, and the pale rounds in its coat: (x, y, z, r) after (x, y, z, r), in the skin's frame. */
export type FaceMarks = FaceLook & { frame: readonly number[]; spots: readonly number[] };
/** The most rounds one coat may have. */
export const SPOTS = 20;

/** Marks a head whose face is drawn so. */
export function faceMarked<T extends THREE.Object3D>(head: T, look: FaceLook): T { head.userData.faceMarks = look; return head; }

/** A pale round in its coat, `r` across from its middle, where this stands. */
export function coatSpot(at: readonly [number, number, number], r: number): THREE.Object3D {
  const one = new THREE.Object3D();
  one.position.set(...at);
  one.userData.coatSpot = r;
  return one;
}

/** The markings of the head in `root`, for a skin in `root`'s frame. */
export function faceMarksIn(root: THREE.Object3D): FaceMarks | null {
  let head: THREE.Object3D | null = null;
  const rounds: THREE.Object3D[] = [];
  root.traverse(object => { if (!head && object.userData.faceMarks) head = object; if (object.userData.coatSpot) rounds.push(object); });
  if (!head) return null;
  const at = head as THREE.Object3D;
  const home = root.matrixWorld.clone().invert(), local = new THREE.Matrix4(), p = new THREE.Vector3();
  const spots = rounds.slice(0, SPOTS).flatMap(one => {
    local.multiplyMatrices(home, one.matrixWorld);
    return [...p.setFromMatrixPosition(local).toArray(), (one.userData.coatSpot as number) * local.getMaxScaleOnAxis()];
  });
  return { ...(at.userData.faceMarks as FaceLook), frame: at.matrixWorld.clone().invert().multiply(root.matrixWorld).elements.slice(), spots };
}

export function faceUniforms(marks: FaceMarks) {
  const colour = (hex: number) => ({ value: new THREE.Color(hex) });
  return {
    uMarkTo: { value: new THREE.Matrix4().fromArray(marks.frame as number[]) }, uMarkEye: { value: new THREE.Vector4(...marks.eye, marks.muzzle) },
    uMarkSpots: { value: Array.from({ length: SPOTS }, (_, i) => new THREE.Vector4(...(i * 4 < marks.spots.length ? marks.spots.slice(i * 4, i * 4 + 4) : [0, 0, 0, 0]))) },
    uMarkFur: colour(marks.fur), uMarkPale: colour(marks.pale), uMarkDark: colour(marks.dark), uMarkBrow: colour(marks.brow), uMarkTan: colour(marks.tan), uMarkDust: colour(marks.dust),
  };
}

/** `furMarks(colour, at, by)`: the coat's colour at a point of the skin, as it was built; `by`, how far its hair carries it. */
export const FACE_MARKS = /* glsl */ `
uniform mat4 uMarkTo;
uniform vec4 uMarkEye;
uniform vec4 uMarkSpots[${SPOTS}];
uniform vec3 uMarkFur;
uniform vec3 uMarkPale;
uniform vec3 uMarkDark;
uniform vec3 uMarkBrow;
uniform vec3 uMarkTan;
uniform vec3 uMarkDust;
vec3 furMarks(vec3 colour, vec3 at, vec3 by) {
  vec3 p = (uMarkTo * vec4(at + by, 1.0)).xyz;
  if (abs(p.x) > 0.46 || p.y < -0.5 || p.y > 0.56 || p.z < -0.34) {
    // Off its head: the plum blossoms in its coat, each a little out of round.
    float round = 0.0;
    for (int i = 0; i < ${SPOTS}; i++) {
      vec4 spot = uMarkSpots[i];
      if (spot.w <= 0.0) break;
      vec3 d = (at + by * 0.4 - spot.xyz) / spot.w;
      float far = dot(d, d);
      if (far < 2.2) round = max(round, 1.0 - smoothstep(0.62, 1.06, sqrt(far) + 0.07 * sin(d.x * 5.0 + spot.z * 40.0) * sin(d.y * 4.0 + spot.x * 30.0)));
    }
    return mix(colour, uMarkPale * clamp(colour.r / uMarkFur.r, 0.62, 1.0), round * 0.94);
  }
  float ax = abs(p.x), ex = uMarkEye.x, ey = uMarkEye.y, s = uMarkEye.z, muzzle = uMarkEye.w;
  // The unevenness of a coat's edges.
  float n = sin(p.x * 61.0 + p.y * 17.0) * sin(p.y * 47.0 - p.z * 23.0 + 1.3) * 0.6 + sin(p.x * 133.0 - p.z * 71.0 + p.y * 29.0) * 0.4;
  vec3 own = vec3(0.0);
  float on = 0.0;
  #define MARK(c, k) { float m = clamp(k, 0.0, 1.0); own = mix(own, c, m); on = on + m - on * m; }
  // Tan, from the corner of its mouth up and back behind its eye; paler toward its throat.
  float run = clamp((ax - 0.09) / 0.26, 0.0, 1.0), middle = -0.178 + 0.21 * pow(run, 1.7), wide = 0.056 + 0.034 * run, off = (p.y - middle) / wide + n * 0.16;
  float cheek = (1.0 - smoothstep(0.55, 1.2, abs(off))) * smoothstep(0.06, 0.12, ax) * smoothstep(-0.24, -0.08, p.z);
  MARK(mix(uMarkTan, uMarkBrow, (1.0 - smoothstep(-0.8, 0.4, off)) * 0.7), cheek * 0.97)
  // The darker patch left round its eye, running down to the side of its muzzle.
  float patchAt = length(vec2((ax - ex + s * 0.1) / (s * 1.5), (p.y - ey + s * 0.3) / (s * 1.32))) + n * 0.05, fore = smoothstep(-0.05, 0.1, p.z);
  MARK(uMarkFur, (1.0 - smoothstep(0.86, 1.14, patchAt)) * fore * step(0.001, on))
  MARK(uMarkDark, 0.66 * (1.0 - smoothstep(0.5, 1.05, patchAt)) * fore)
  // White under its jaw.
  MARK(uMarkPale, (1.0 - smoothstep(-0.24, -0.185, p.y + 0.42 * max(0.0, ax - 0.1) + n * 0.012)) * smoothstep(-0.14, 0.02, p.z) * smoothstep(-0.4, -0.31, p.y + n * 0.02))
  // An almond of cream over the inner half of each eye, its inner end a little the higher.
  vec2 b = vec2(ax - (ex - s * 0.36), p.y - (ey + s * 1.2));
  b = vec2(b.x * 0.92 - b.y * 0.39, b.x * 0.39 + b.y * 0.92);
  MARK(uMarkBrow, (1.0 - smoothstep(0.62, 1.16, length(b / vec2(0.058, 0.032)) + n * 0.1)) * smoothstep(0.0, 0.08, p.z) * 0.96)
  // The line down its brow, a few hairs wide, opening down the bridge of its nose.
  float open = smoothstep(muzzle - 0.16, muzzle + 0.17, p.z) * (1.0 - smoothstep(ey - 0.06, ey + 0.06, p.y));
  float line = 0.0085 + 0.007 * smoothstep(0.16, 0.36, p.y) + 0.084 * pow(open, 2.4);
  MARK(uMarkPale, (0.88 + 0.12 * open) * (1.0 - smoothstep(line * 0.45, line * 1.35 + 0.004, ax + n * (0.0022 + 0.014 * open))) * smoothstep(-0.16, 0.06, p.z) * smoothstep(-0.4, 0.0, p.y))
  // And its muzzle, white all round; the chocolate comes a little way down either side of the line.
  MARK(uMarkPale, smoothstep(-0.065, 0.065, p.z - muzzle - 0.1 - 1.5 * max(0.0, p.y + 0.07) - 0.4 * max(0.0, ax - 0.09) + n * 0.018))
  // Dusted over its nose.
  own = mix(own, uMarkDust, 0.34 * smoothstep(0.13, 0.18, p.z - muzzle) * smoothstep(-0.07, -0.01, p.y) * (0.7 + n * 0.3));
  // In the folds of its skin, the shade that is there.
  return mix(colour, own * clamp(colour.r / uMarkFur.r, 0.62, 1.0), on);
}
`;

/** A skin with no fur over it, or the skin under its fur: marked where its hair would be. */
export function markSkin(material: THREE.Material, marks: FaceMarks) {
  const uniforms = faceUniforms(marks);
  material.onBeforeCompile = shader => markedShader(shader, uniforms);
  material.customProgramCacheKey = () => "yumi-marked-skin-1";
}

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
export function markedShader(shader: Shader, uniforms: ReturnType<typeof faceUniforms>) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = `varying vec3 vMarkAt;\n${shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvMarkAt = position;")}`;
  shader.fragmentShader = `varying vec3 vMarkAt;\n${FACE_MARKS}${shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = furMarks(diffuseColor.rgb, vMarkAt, vec3(0.0));")}`;
}
