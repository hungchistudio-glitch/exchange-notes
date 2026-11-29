import * as THREE from "three";

import { cjkSansFor } from "@/lib/fonts/cjkFaces";
import type { SculptureTile, YumiShape } from "@/lib/vocabulary/wordSculpture";

import { ARM_ROOT, EYE_REST } from "./actor";
import { ARM_RADIUS, EYE_RADIUS, GAP_HALF, SHELL_DEPTH, SHELL_RADIUS, TUBE_RADIUS } from "./anatomy";

/* =========================================================
   Word Yumi's stage (Chi, 2026-11-28: 詞語雕塑): the reader's words as a
   mosaic of small cards over Yumi's own measurements

   One renderer, one instanced mesh of cards (a quad each, placed and turned
   by its instance matrix) and one atlas of their words, drawn once: no
   texture, light or DOM node per word. A card's paper, its border when it
   is chosen, its dimming when a filter leaves it out and its arrival are
   all the shader's, from a few numbers per card, so changing them is a
   write into a small buffer, never a new material.

   It draws only when something changes: a drag, a zoom, the short arrival,
   a card settling. Still, it does not draw at all (no idle spin).

   The words themselves stay in the DOM: the chosen word's card is real
   text (WordSculpture.tsx). The atlas only has to be legible close up.
   ========================================================= */

/** Her measurements, from the same numbers her 3D body is built from. */
export const YUMI_SHAPE: YumiShape = {
  shellRadius: SHELL_RADIUS,
  tubeRadius: TUBE_RADIUS,
  shellDepth: SHELL_DEPTH,
  gapHalf: GAP_HALF,
  eyeRadius: EYE_RADIUS,
  armRadius: ARM_RADIUS,
  armRoot: [ARM_ROOT.x, ARM_ROOT.y, ARM_ROOT.z],
  eyeCentre: [EYE_REST.x, EYE_REST.y, EYE_REST.z],
};

export type SculptureView = { yaw: number; pitch: number; zoom: number };
export const HOME_VIEW: SculptureView = { yaw: -0.22, pitch: 0.12, zoom: 1 };
const YAW_LIMIT = 1.15;
const PITCH_LIMIT = 0.55;
const ZOOM_MIN = 1;
const ZOOM_MAX = 3.4;

export type SculptureScene = {
  /** The cards, in this order (indices are this array's). */
  setTiles(tiles: readonly SculptureTile[]): void;
  /** Her outline, as points: decoration only, never a word. */
  setSkeleton(points: ReadonlyArray<readonly [number, number, number]>): void;
  /** Which cards the filter keeps lit (1) or dims (0). */
  setMatch(match: ArrayLike<number>): void;
  setSelected(index: number | null): void;
  /** A card's status changed (a review): new 0, learning 1, mastered 2. */
  setStatus(index: number, status: number): void;
  /** Cards still waiting to reach the server (1) or there (0). */
  setPending(pending: ArrayLike<number>): void;
  /** A card that has just joined: it settles into place, once. */
  settle(index: number): void;
  /** The short arrival: the outline first, the cards a short way into place. */
  arrive(): void;
  /** The card under a point of the canvas (CSS px), or null. */
  pick(x: number, y: number): number | null;
  /** Where a card is on the canvas now (CSS px), for the chosen card's frame. */
  project(index: number): { x: number; y: number } | null;
  rotateBy(dx: number, dy: number): void;
  zoomBy(factor: number): void;
  view(): SculptureView;
  setView(view: SculptureView, immediately?: boolean): void;
  resize(): void;
  dispose(): void;
};

const STATUS = { new: 0, learning: 1, mastered: 2 } as const;

/* ---------------------------------------------------------------
   The atlas: each word once, white on clear, in its script's face
   --------------------------------------------------------------- */

const CELL_W = 192;
const CELL_H = 56;
const ATLAS = 2048;
const PER_ROW = Math.floor(ATLAS / CELL_W);

function buildAtlas(tiles: readonly SculptureTile[]) {
  const canvas = document.createElement("canvas");
  const rows = Math.max(1, Math.ceil(tiles.length / PER_ROW));
  canvas.width = ATLAS;
  canvas.height = Math.min(ATLAS, THREE.MathUtils.ceilPowerOfTwo(rows * CELL_H));
  const context = canvas.getContext("2d");
  const rects: Array<[number, number, number, number]> = [];
  tiles.forEach((tile, index) => {
    const column = index % PER_ROW;
    const row = Math.floor(index / PER_ROW);
    const x = column * CELL_W;
    const y = row * CELL_H;
    rects.push([x / canvas.width, 1 - (y + CELL_H) / canvas.height, CELL_W / canvas.width, CELL_H / canvas.height]);
    if (!context || y + CELL_H > canvas.height) return;
    // Its whole word, never split into code units; shrunk to fit, then cut.
    const face = `${cjkSansFor(tile.label, tile.lang)}, ui-sans-serif, system-ui, sans-serif`;
    let size = 30;
    context.font = `600 ${size}px ${face}`;
    while (size > 15 && context.measureText(tile.label).width > CELL_W - 18) {
      size -= 2;
      context.font = `600 ${size}px ${face}`;
    }
    let text = tile.label;
    while (text.length > 1 && context.measureText(text).width > CELL_W - 18) text = `${Array.from(text).slice(0, -2).join("")}…`;
    context.fillStyle = "#fff";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, x + CELL_W / 2, y + CELL_H / 2 + 1);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture, rects };
}

/* ---------------------------------------------------------------
   The cards' shader
   --------------------------------------------------------------- */

const vertexShader = /* glsl */ `
  attribute vec4 aUv;
  attribute float aIndex;
  attribute float aStatus;
  attribute float aMatch;
  attribute float aBorn;
  attribute float aSeed;
  attribute float aPending;
  uniform float uTime;
  uniform float uArrive;
  uniform float uSelected;
  uniform float uSelectAt;
  varying vec2 vUv;
  varying vec4 vAtlas;
  varying float vStatus;
  varying float vMatch;
  varying float vSelect;
  varying float vFacing;
  varying float vPending;
  varying vec2 vAspect;

  float easeOut(float t) { return 1.0 - pow(1.0 - t, 3.0); }
  float easeBack(float t) { float c = 1.7; return 1.0 + (c + 1.0) * pow(t - 1.0, 3.0) + c * pow(t - 1.0, 2.0); }

  void main() {
    vUv = uv;
    vAtlas = aUv;
    vStatus = aStatus;
    vMatch = aMatch;
    vPending = aPending;
    vec3 side = vec3(instanceMatrix[0].xyz);
    vec3 up = vec3(instanceMatrix[1].xyz);
    vAspect = vec2(length(side), length(up));
    vec3 normal = normalize(cross(side, up));
    // The arrival: a short way out along its normal, then into place, each a little apart.
    float arrive = easeOut(clamp((uArrive - aSeed * 0.4) / 0.6, 0.0, 1.0));
    // A card that has just joined settles once, with one soft give.
    float born = aBorn < 0.0 ? 1.0 : clamp((uTime - aBorn) / 0.45, 0.0, 1.0);
    float chosen = abs(aIndex - uSelected) < 0.5 ? clamp((uTime - uSelectAt) / 0.2, 0.0, 1.0) : 0.0;
    vSelect = chosen;
    float lift = (1.0 - arrive) * 0.32 + (1.0 - easeBack(born)) * 0.22 + easeOut(chosen) * 0.06;
    vec4 local = instanceMatrix * vec4(position, 1.0);
    local.xyz += normal * lift;
    vec4 world = modelMatrix * local;
    vec3 worldNormal = normalize(mat3(modelMatrix) * normal);
    vFacing = dot(worldNormal, normalize(cameraPosition - world.xyz));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uPaper[3];
  uniform vec3 uInk[3];
  uniform vec3 uGround;
  uniform vec3 uFrame;
  uniform float uArrive;
  varying vec2 vUv;
  varying vec4 vAtlas;
  varying float vStatus;
  varying float vMatch;
  varying float vSelect;
  varying float vFacing;
  varying float vPending;
  varying vec2 vAspect;

  float box(vec2 p, vec2 extent, float r) {
    vec2 q = abs(p) - extent + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    // A card with round corners, in its own proportions.
    vec2 size = vAspect / max(vAspect.x, vAspect.y);
    vec2 p = (vUv - 0.5) * size;
    float d = box(p, size * 0.5, 0.18 * size.y);
    if (d > 0.0) discard;
    int s = int(vStatus + 0.5);
    vec3 paper = s == 2 ? uPaper[2] : s == 1 ? uPaper[1] : uPaper[0];
    vec3 ink = s == 2 ? uInk[2] : s == 1 ? uInk[1] : uInk[0];
    float text = texture2D(uAtlas, vAtlas.xy + vUv * vAtlas.zw).a;
    vec3 color = gl_FrontFacing ? mix(paper, ink, text) : paper * 0.82;
    // Lit by how much it faces the viewer: the mosaic keeps its form.
    color *= 0.72 + 0.28 * clamp(vFacing, 0.0, 1.0);
    // The edge: a hairline, dashed while the word waits to reach the server.
    float edge = smoothstep(-0.05 * size.y, 0.0, d);
    float dash = vPending > 0.5 ? step(0.5, fract((vUv.x + vUv.y) * 7.0)) : 1.0;
    color = mix(color, ink * 0.7, edge * 0.5 * dash);
    // Chosen: a fine frame in the mode's light.
    float frame = smoothstep(-0.11 * size.y, -0.07 * size.y, d) * vSelect;
    color = mix(color, uFrame, frame);
    // Left out by the filter: sunk toward the ground, in its place.
    color = mix(uGround, color, mix(0.22, 1.0, vMatch));
    // Waiting for the server: paler, never as settled as a saved word.
    color = mix(color, uGround, vPending * 0.35);
    gl_FragColor = vec4(color, 1.0);
  }
`;

type Palette = { paper: string[]; ink: string[]; ground: string; frame: string; outline: string };

/* Standard: warm paper, its best-known words gilded. Cosmic: obsidian cards
   (app/cosmic.css: panel #101820, ink #e4ecee, ice #b8e8e5), the best-known
   lit ice. Brighter means better known, and only that. */
const PALETTES: Record<"standard" | "cosmic", Palette> = {
  standard: {
    paper: ["#fbf6ea", "#f3e0b4", "#e2b55e"],
    ink: ["#6b5b45", "#4a3b25", "#2b2112"],
    ground: "#f6f1e7",
    frame: "#c9962e",
    outline: "#b8a888",
  },
  cosmic: {
    paper: ["#101820", "#1b2c35", "#b8e8e5"],
    ink: ["#8fb3b3", "#e4ecee", "#0b1218"],
    ground: "#0b1218",
    frame: "#7ed6ff",
    outline: "#34444e",
  },
};

export function createWordSculptureScene(
  canvas: HTMLCanvasElement,
  options: { cosmic: boolean; reducedMotion: boolean; onContextLost?: () => void },
): SculptureScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    return null;
  }
  const phone = typeof window !== "undefined" && window.innerWidth < 768;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);

  const palette = PALETTES[options.cosmic ? "cosmic" : "standard"];
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const group = new THREE.Group();
  // The whole of her, centred: the C is wider to the left of her eye.
  group.position.set(0.18, 0, 0);
  scene.add(group);

  /* Her outline, as faint points: decoration, never a word. */
  const outlineGeometry = new THREE.BufferGeometry();
  const outlineMaterial = new THREE.PointsMaterial({ color: palette.outline, size: 0.035, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false });
  const outline = new THREE.Points(outlineGeometry, outlineMaterial);
  group.add(outline);

  const quad = new THREE.PlaneGeometry(1, 1);
  const uniforms = {
    uAtlas: { value: null as THREE.Texture | null },
    uPaper: { value: palette.paper.map((c) => new THREE.Color(c)) },
    uInk: { value: palette.ink.map((c) => new THREE.Color(c)) },
    uGround: { value: new THREE.Color(palette.ground) },
    uFrame: { value: new THREE.Color(palette.frame) },
    uTime: { value: 0 },
    uArrive: { value: 1 },
    uSelected: { value: -1 },
    uSelectAt: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: THREE.DoubleSide });
  let mesh: THREE.InstancedMesh | null = null;
  let atlas: THREE.Texture | null = null;
  let tiles: readonly SculptureTile[] = [];
  const attributes: Record<string, THREE.InstancedBufferAttribute> = {};

  let view: SculptureView = { ...HOME_VIEW };
  let target: SculptureView = { ...HOME_VIEW };
  let frame = 0;
  let animateUntil = 0;
  const started = performance.now();
  const clock = () => (performance.now() - started) / 1000;

  const fit = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    camera.aspect = width / height;
    // Her whole width (about 4.3 of her units) and height (4) in view, with room.
    const halfWidth = 2.45;
    const halfHeight = 2.25;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(halfHeight / tan, halfWidth / (tan * camera.aspect));
    camera.position.set(0, 0, distance / view.zoom);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };

  const draw = () => {
    frame = 0;
    const now = performance.now();
    // Ease toward the wanted view: a short settle, never a long spin.
    const ease = options.reducedMotion ? 1 : 0.28;
    view = {
      yaw: view.yaw + (target.yaw - view.yaw) * ease,
      pitch: view.pitch + (target.pitch - view.pitch) * ease,
      zoom: view.zoom + (target.zoom - view.zoom) * ease,
    };
    const settled = Math.abs(view.yaw - target.yaw) + Math.abs(view.pitch - target.pitch) + Math.abs(view.zoom - target.zoom) < 0.0015;
    if (settled) view = { ...target };
    group.rotation.set(view.pitch, view.yaw, 0, "YXZ");
    fit();
    uniforms.uTime.value = clock();
    outlineMaterial.opacity = Math.min(1, uniforms.uArrive.value * 2.2) * (options.cosmic ? 0.55 : 0.6);
    renderer.render(scene, camera);
    if (!settled || now < animateUntil) frame = requestAnimationFrame(draw);
  };
  const invalidate = (forMs = 0) => {
    animateUntil = Math.max(animateUntil, performance.now() + forMs);
    if (!frame) frame = requestAnimationFrame(draw);
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    options.onContextLost?.();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const write = (name: string, index: number, value: number) => {
    const attribute = attributes[name];
    if (!attribute) return;
    attribute.setX(index, value);
    attribute.needsUpdate = true;
  };

  const handle: SculptureScene = {
    setTiles(next) {
      tiles = next;
      if (mesh) {
        group.remove(mesh);
        mesh.dispose();
      }
      atlas?.dispose();
      const built = buildAtlas(next);
      atlas = built.texture;
      uniforms.uAtlas.value = atlas;
      const count = Math.max(1, next.length);
      mesh = new THREE.InstancedMesh(quad, material, count);
      mesh.count = next.length;
      mesh.frustumCulled = false;
      const matrix = new THREE.Matrix4();
      const side = new THREE.Vector3();
      const up = new THREE.Vector3();
      const normal = new THREE.Vector3();
      next.forEach((tile, index) => {
        normal.fromArray(tile.normal).normalize();
        side.fromArray(tile.tangent).normalize();
        up.crossVectors(normal, side).normalize();
        side.crossVectors(up, normal).normalize();
        matrix.makeBasis(side.multiplyScalar(tile.width), up.multiplyScalar(tile.height), normal);
        matrix.setPosition(tile.position[0], tile.position[1], tile.position[2]);
        mesh!.setMatrixAt(index, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      const make = (name: string, size: number, fillWith: (index: number) => number[]) => {
        const data = new Float32Array(count * size);
        for (let i = 0; i < next.length; i += 1) data.set(fillWith(i), i * size);
        const attribute = new THREE.InstancedBufferAttribute(data, size);
        quad.setAttribute(name, attribute);
        attributes[name] = attribute;
      };
      make("aUv", 4, (i) => built.rects[i]);
      make("aIndex", 1, (i) => [i]);
      make("aStatus", 1, (i) => [STATUS[next[i].status] ?? 0]);
      make("aMatch", 1, () => [1]);
      make("aBorn", 1, () => [-1]);
      // Each card's moment in the arrival: from the eye outward, by place.
      make("aSeed", 1, (i) => [Math.min(1, Math.hypot(next[i].position[0] - YUMI_SHAPE.eyeCentre[0], next[i].position[1]) / 2.2)]);
      make("aPending", 1, () => [0]);
      group.add(mesh);
      invalidate();
    },
    setSkeleton(points) {
      const data = new Float32Array(points.length * 3);
      points.forEach((point, index) => data.set(point, index * 3));
      outlineGeometry.setAttribute("position", new THREE.BufferAttribute(data, 3));
      outlineGeometry.computeBoundingSphere();
      invalidate();
    },
    setMatch(match) {
      for (let i = 0; i < tiles.length; i += 1) write("aMatch", i, match[i] ?? 1);
      invalidate();
    },
    setSelected(index) {
      uniforms.uSelected.value = index ?? -1;
      uniforms.uSelectAt.value = clock();
      invalidate(260);
    },
    setStatus(index, status) {
      write("aStatus", index, status);
      invalidate(320);
    },
    setPending(pending) {
      for (let i = 0; i < tiles.length; i += 1) write("aPending", i, pending[i] ?? 0);
      invalidate();
    },
    settle(index) {
      write("aBorn", index, clock());
      invalidate(500);
    },
    arrive() {
      if (options.reducedMotion) {
        uniforms.uArrive.value = 1;
        invalidate();
        return;
      }
      const from = performance.now();
      uniforms.uArrive.value = 0;
      const step = () => {
        uniforms.uArrive.value = Math.min(1.4, (performance.now() - from) / 700 * 1.4);
        if (uniforms.uArrive.value < 1.4) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      invalidate(1050);
    },
    pick(x, y) {
      if (!mesh || tiles.length === 0) return null;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      group.updateMatrixWorld();
      const point = new THREE.Vector3();
      const normal = new THREE.Vector3();
      const toCamera = new THREE.Vector3();
      const rotation = new THREE.Matrix3().setFromMatrix4(group.matrixWorld);
      let best: number | null = null;
      let bestDistance = Infinity;
      const reach = 24 + 10 * (view.zoom - 1);
      tiles.forEach((tile, index) => {
        point.fromArray(tile.position).applyMatrix4(group.matrixWorld);
        normal.fromArray(tile.normal).applyMatrix3(rotation).normalize();
        toCamera.copy(camera.position).sub(point).normalize();
        if (normal.dot(toCamera) < 0.08) return;
        point.project(camera);
        const sx = ((point.x + 1) / 2) * width;
        const sy = ((1 - point.y) / 2) * height;
        const distance = Math.hypot(sx - x, sy - y);
        if (distance < reach && distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      });
      return best;
    },
    project(index) {
      const tile = tiles[index];
      if (!tile) return null;
      group.updateMatrixWorld();
      const point = new THREE.Vector3().fromArray(tile.position).applyMatrix4(group.matrixWorld).project(camera);
      return { x: ((point.x + 1) / 2) * canvas.clientWidth, y: ((1 - point.y) / 2) * canvas.clientHeight };
    },
    rotateBy(dx, dy) {
      target = {
        ...target,
        yaw: THREE.MathUtils.clamp(target.yaw + dx * 0.0085, -YAW_LIMIT, YAW_LIMIT),
        pitch: THREE.MathUtils.clamp(target.pitch + dy * 0.0065, -PITCH_LIMIT, PITCH_LIMIT),
      };
      invalidate();
    },
    zoomBy(factor) {
      target = { ...target, zoom: THREE.MathUtils.clamp(target.zoom * factor, ZOOM_MIN, ZOOM_MAX) };
      invalidate();
    },
    view: () => ({ ...target }),
    setView(next, immediately = false) {
      target = {
        yaw: THREE.MathUtils.clamp(next.yaw, -YAW_LIMIT, YAW_LIMIT),
        pitch: THREE.MathUtils.clamp(next.pitch, -PITCH_LIMIT, PITCH_LIMIT),
        zoom: THREE.MathUtils.clamp(next.zoom, ZOOM_MIN, ZOOM_MAX),
      };
      if (immediately) view = { ...target };
      invalidate();
    },
    resize() {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      invalidate();
    },
    dispose() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      canvas.removeEventListener("webglcontextlost", onLost);
      mesh?.dispose();
      quad.dispose();
      material.dispose();
      atlas?.dispose();
      outlineGeometry.dispose();
      outlineMaterial.dispose();
      renderer.dispose();
    },
  };

  handle.resize();
  return handle;
}
