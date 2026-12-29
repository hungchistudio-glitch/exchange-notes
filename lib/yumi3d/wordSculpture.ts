import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { CopyShader } from "three/addons/shaders/CopyShader.js";

import { cjkSansFor } from "@/lib/fonts/cjkFaces";
import type { SculptureTile, YumiShape } from "@/lib/vocabulary/wordSculpture";

import { ARM_ROOT, EYE_REST } from "./actor";
import { ARM_RADIUS, EYE_RADIUS, GAP_HALF, SHELL_DEPTH, SHELL_RADIUS, TUBE_RADIUS } from "./anatomy";
import {
  BACKDROP_FRAGMENT,
  BACKDROP_VERTEX,
  CARD_FRAGMENT,
  CARD_VERTEX,
  CORE_FRAGMENT,
  CORE_VERTEX,
  FLOOR_FRAGMENT,
  LINK_FRAGMENT,
  LINK_VERTEX,
  RING_FRAGMENT,
  SCAN_FRAGMENT,
  SHEET_VERTEX,
  SPECK_FRAGMENT,
  SPECK_VERTEX,
} from "./wordSculptureShaders";

/* =========================================================
   Word Yumi's stage (Chi, 2026-11-28: 詞語雕塑): the reader's words as a
   mosaic of small cards over Yumi's own measurements

   One renderer, one instanced mesh of cards (a small box each, placed and
   turned by its instance matrix) and one atlas of their words, drawn once:
   no texture, light or DOM node per word. Everything a card does is the
   shader's (lib/yumi3d/wordSculptureShaders.ts), from a few numbers per
   card, so changing it is a write into a small buffer, never a new material.

   The second pass (Chi, 2026-11-29: 更酷更科幻; chose 旋風聚合, 選字鎖定,
   資料連線, 全像掃描, 複習回來的狀態波, 微呼吸後停, 有聲音):
   - the arrival is a cyclone of her own words round the stage, tightening
     and quickening, that condenses into her from the outside in, the eye
     last, with the air's own specks around it;
   - choosing a word locks onto it: the camera turns and closes in on it,
     its neighbours step aside, and lines grow out from it to the rest of
     its group;
   - a scan passes down her when she has formed and when a filter changes;
   - back from a review, the words it changed turn over to their new
     status in a wave from her eye, a ring running out ahead of it;
   - after anything moves she breathes for a few seconds, then is still.

   The third (Chi, the same day: 我覺得可以做的更好; chose 材質與光, 手機版面,
   進場更震撼, the eye following the finger and the phone's tilt, and every
   effect on phones too):
   - each card is a thin box whose edges catch a key light as she turns
     (gilt or ice, the better it is known), on a backdrop drawn here so the
     light can bloom (UnrealBloomPass: strong and cold in Cosmic, only the
     glints in Standard), with a shadow or a pool of light under her;
   - locked on, the rest fall out of focus with distance from the word;
   - the arrival first gathers into a core of light at her eye, bursts the
     cards out onto the cyclone, and when she has formed a shockwave runs
     out from the eye (the page shakes; WordSculpture.tsx);
   - her eye's cards turn to look at the reader's finger, or follow the
     phone's tilt where the reader allowed it;
   - each group's name floats beside her while she is seen whole;
   - an inset at the foot of the canvas (the phone's word sheet) moves her
     up so the chosen word stays in sight.
   It draws only while something moves; still, it does not draw at all.

   The words themselves stay in the DOM: the chosen word's card is real
   text (components/vocabulary/WordSculpture.tsx), and so are the reticle,
   the group names and the readouts, placed from onFrame.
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
/** How close the lock-on comes. */
const LOCK_ZOOM = 2.1;
/** How long she breathes after anything moves (Chi: 微呼吸後停). */
const BREATH_MS = 8000;
/** The most lines a chosen word draws to its group. */
const MAX_LINKS = 120;
/** A card's thickness, in her units (a card is about 0.3 wide). */
const THICKNESS = 0.024;
/** How far her eye turns to look (radians), across and up and down. */
const LOOK_YAW = 0.42;
const LOOK_PITCH = 0.32;

/**
 * How she arrives: the cyclone (once a day in full, then a short one);
 * a short settle (the way back from a review, where she should already
 * be standing); or not at all (reduced motion).
 */
export type Arrival = "cyclone" | "cyclone-short" | "settle" | "none";

export type FrameInfo = {
  view: SculptureView;
  /** The chosen card on the canvas (CSS px): its centre and long side; null when out of sight. */
  lock: { x: number; y: number; size: number } | null;
  /** A scan passing: how far down her (0 to 1) and how many cards it has passed. */
  scan: { progress: number; passed: number } | null;
  /** Where each group's name floats (CSS px), and how much it shows. */
  labels: Array<{ key: string; x: number; y: number; alpha: number }>;
};

export type SceneEvents = {
  /** Every drawn frame: for the reticle, the names and the readouts, written straight to the DOM. */
  onFrame?(info: FrameInfo): void;
  /** Cards that left the wind and landed this frame. */
  onLand?(count: number): void;
  /** The core bursts. */
  onBurst?(): void;
  /** The last card of the cyclone (her eye) has landed: the shockwave runs. */
  onFormed?(): void;
  /** Cards turned over by a status wave this frame. */
  onTurn?(count: number): void;
  onContextLost?(): void;
};

export type SculptureScene = {
  /** The cards, in this order (indices are this array's). */
  setTiles(tiles: readonly SculptureTile[]): void;
  /** Her outline, as points: decoration only, never a word. */
  setSkeleton(points: ReadonlyArray<readonly [number, number, number]>): void;
  /** Which cards the filter keeps lit (1) or dims (0); `filtering`, the kept ones rise a little. */
  setMatch(match: ArrayLike<number>, filtering: boolean): void;
  /** Locks onto a card (null lets go): the camera, its neighbours, its lines, the focus. */
  setSelected(index: number | null): void;
  /** Cards still waiting to reach the server (1) or there (0). */
  setPending(pending: ArrayLike<number>): void;
  /** A card that has just joined: it settles into place, once. */
  settle(index: number): void;
  arrive(kind: Arrival): void;
  /** A scan passing down her, over `ms`. */
  scan(ms?: number): void;
  /** Back from a review: these cards turn from `from` (0 new, 1 learning, 2 mastered) to theirs; these pulse. */
  wave(changes: ReadonlyArray<{ index: number; from: number }>, pulses: readonly number[]): void;
  /** Her eye looks at a point of the canvas (CSS px), or rests (null). */
  lookAt(point: { x: number; y: number } | null): void;
  /**
   * The search listening (Chi, 2026-11-29): the voice's level (0–1) rings
   * out over her cards, and her eye turns to the microphone (`mic`, canvas
   * CSS px). Null when it stops listening.
   */
  setVoice(level: number | null, mic?: { x: number; y: number } | null): void;
  /** The phone's tilt, -1 to 1 each way, relative to how it is held (lib/home/deviceMotion.ts). */
  tilt(x: number, y: number): void;
  /** CSS px at the foot of the canvas covered by something (the phone's word sheet). */
  setInset(bottom: number): void;
  /** Which cards are due today (1), and when each was saved (0 the first, 1 the last). */
  setExtras(due: ArrayLike<number>, rank: ArrayLike<number>): void;
  /** The growth timeline: only the cards saved up to `value` (0 to 1) are there; 1 is all of them. */
  setGrowth(value: number): void;
  /** Cards drawn round by the lasso (1). */
  setLassoed(flags: ArrayLike<number>): void;
  /** One card's status changed here (the quick quiz): it turns over from `from` to `to`. */
  setTileStatus(index: number, to: number, from: number): void;
  /** Every card's place on the canvas (CSS px), and whether it faces the viewer. */
  projectAll(): Array<{ x: number; y: number; facing: boolean }>;
  /** The card under a point of the canvas (CSS px), or null. */
  pick(x: number, y: number): number | null;
  /** Where a card is on the canvas now (CSS px). */
  project(index: number): { x: number; y: number } | null;
  rotateBy(dx: number, dy: number): void;
  zoomBy(factor: number): void;
  view(): SculptureView;
  /** A view to go to; it lets go of the lock-on's close look. */
  setView(view: SculptureView, immediately?: boolean): void;
  resize(): void;
  dispose(): void;
};

export const STATUS_NUMBER = { new: 0, learning: 1, mastered: 2 } as const;
const PART_NUMBER = { U: 0, I: 1, O: 2 } as const;

/* ---------------------------------------------------------------
   The atlas: each word once, white on clear, in its script's face
   --------------------------------------------------------------- */

/* Sharp on a phone (Chi, 2026-11-29: 單字卡在手機版解析度應該要更好): each
   word drawn at 256×80, kept as one channel (a quarter of the memory of
   colour), so 300 words fit a 2048×4096 atlas of 8 MB. */
const CELL_W = 256;
const CELL_H = 80;
const ATLAS = 2048;
const ATLAS_MAX_H = 4096;
const PER_ROW = Math.floor(ATLAS / CELL_W);

function buildAtlas(tiles: readonly SculptureTile[]) {
  const canvas = document.createElement("canvas");
  const rows = Math.max(1, Math.ceil(tiles.length / PER_ROW));
  canvas.width = ATLAS;
  canvas.height = Math.min(ATLAS_MAX_H, THREE.MathUtils.ceilPowerOfTwo(rows * CELL_H));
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
    let size = 44;
    context.font = `650 ${size}px ${face}`;
    while (size > 22 && context.measureText(tile.label).width > CELL_W - 24) {
      size -= 2;
      context.font = `650 ${size}px ${face}`;
    }
    let text = tile.label;
    while (text.length > 1 && context.measureText(text).width > CELL_W - 24) text = `${Array.from(text).slice(0, -2).join("")}…`;
    context.fillStyle = "#fff";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, x + CELL_W / 2, y + CELL_H / 2 + 1);
  });
  // One channel, its rows turned the way a canvas texture's are (so the rects above hold).
  const width = canvas.width;
  const height = canvas.height;
  const alpha = new Uint8Array(width * height);
  /* Only the rows drawn on are read back: the atlas is a power of two tall,
     and below the last row of words it is clear. On a slowed phone the
     whole read took 240 ms of one frame as Word Yumi opened (2026-11-29).
     A canvas on the CPU reads back faster but draws the words slower, and
     was slower in all. */
  const used = Math.min(height, Math.ceil(tiles.length / PER_ROW) * CELL_H);
  if (context && used > 0) {
    const pixels = context.getImageData(0, 0, width, used).data;
    // Four bytes a pixel read as one number: alpha is its top byte on a little-endian device, its last on a big one.
    const words = new Uint32Array(pixels.buffer, pixels.byteOffset, width * used);
    const little = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
    for (let row = 0; row < used; row += 1) {
      const from = row * width;
      const to = (height - 1 - row) * width;
      if (little) for (let column = 0; column < width; column += 1) alpha[to + column] = words[from + column] >>> 24;
      else for (let column = 0; column < width; column += 1) alpha[to + column] = words[from + column] & 0xff;
    }
  }
  const texture = new THREE.DataTexture(alpha, width, height, THREE.RedFormat, THREE.UnsignedByteType);
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return { texture, rects };
}

type Palette = {
  /** The frame of a word due for review today. */
  due: string;
  paper: string[];
  ink: string[];
  edge: string[];
  ground: string;
  frame: string;
  outline: string;
  glow: string;
  air: string;
  line: string;
  scan: string;
  core: string;
  light: string;
  gloss: [number, number];
  floor: string;
  floorOpacity: number;
  backdrop: [string, string];
  bloom: { strength: number; radius: number; threshold: number };
};

/* Standard: warm paper, its best-known words gilded, a warm key light, a
   soft shadow under her, and only the glints bloom. Cosmic: obsidian cards
   (app/cosmic.css: panel #101820, ink #e4ecee, ice #b8e8e5), the
   best-known lit ice, a cold light, and a strong cold bloom. Brighter
   means better known, and only that. */
const PALETTES: Record<"standard" | "cosmic", Palette> = {
  standard: {
    due: "#d9622b",
    /* By how well it is known (Chi, 2026-12-01: 顏色依熟練度): new is ice,
       learning is gold, mastered is white — the sculpture shows the
       reader's progress at a glance. */
    paper: ["#e6f4fb", "#f6e4bd", "#ffffff"],
    ink: ["#245f7c", "#5a4218", "#1c2a26"],
    edge: ["#8fcdea", "#d6a54e", "#cfdcd7"],
    ground: "#f6f1e7",
    frame: "#c9962e",
    outline: "#b8a888",
    glow: "#c98a1e",
    air: "#b59a6a",
    line: "#c9962e",
    scan: "#f0c46a",
    core: "#ffcf7a",
    light: "#fff0d2",
    gloss: [0.38, 26],
    floor: "#6b4a1f",
    floorOpacity: 0.2,
    backdrop: ["#fffaf0", "#efe5d3"],
    bloom: { strength: 0.32, radius: 0.35, threshold: 1.0 },
  },
  cosmic: {
    due: "#ffb35c",
    /* New ice, learning gold, mastered white (as in Standard): a white under
       the bloom's threshold, or the light burnt the words off them
       (2026-12-28). Only their edges glow. */
    paper: ["#0e2533", "#2b2312", "#becdd2"],
    ink: ["#8fdcff", "#f3cf86", "#0b1218"],
    edge: ["#3fb7ff", "#d9a441", "#ffffff"],
    ground: "#0b1218",
    frame: "#7ed6ff",
    outline: "#34444e",
    glow: "#7ed6ff",
    air: "#8fe3ff",
    line: "#7ed6ff",
    scan: "#7ed6ff",
    core: "#bff4ff",
    light: "#cdefff",
    gloss: [0.72, 48],
    floor: "#7ed6ff",
    floorOpacity: 0.2,
    backdrop: ["#142230", "#070b10"],
    bloom: { strength: 0.78, radius: 0.5, threshold: 0.6 },
  },
};

/** A stable number in [0, 1) for a card and a channel: the cyclone's own randomness, the same every time. */
const noise = (index: number, channel: number) => {
  const x = Math.sin(index * 12.9898 + channel * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const sheetMaterial = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, additive: boolean, depthTest = true) =>
  new THREE.ShaderMaterial({
    vertexShader: SHEET_VERTEX,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });

export function createWordSculptureScene(
  canvas: HTMLCanvasElement,
  options: { cosmic: boolean; reducedMotion: boolean } & SceneEvents,
): SculptureScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const phone = typeof window !== "undefined" && window.innerWidth < 768;
  // Up to twice the density on a phone as well: the words must be sharp there (Chi).
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);

  const cosmic = options.cosmic;
  const palette = PALETTES[cosmic ? "cosmic" : "standard"];
  renderer.setClearColor(palette.backdrop[1], 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const group = new THREE.Group();
  // The whole of her, centred: the C is wider to the left of her eye.
  group.position.set(0.18, 0, 0);
  scene.add(group);

  /* The light can bloom: the scene is drawn into a target (antialiased
     there), its bright parts spread, then copied to the canvas as it is. */
  const target0 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target0);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), palette.bloom.strength, palette.bloom.radius, palette.bloom.threshold);
  composer.addPass(bloom);
  composer.addPass(new ShaderPass(CopyShader));

  /* The stage's backdrop, drawn first and everywhere. */
  const backdropUniforms = {
    uInner: { value: new THREE.Color(palette.backdrop[0]) },
    uOuter: { value: new THREE.Color(palette.backdrop[1]) },
    uAspect: { value: 1 },
  };
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({ vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT, uniforms: backdropUniforms, depthTest: false, depthWrite: false }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;
  scene.add(backdrop);

  /* Under her: a soft shadow (Standard) or a pool of cold light (Cosmic). */
  const floorUniforms = { uColor: { value: new THREE.Color(palette.floor) }, uOpacity: { value: palette.floorOpacity }, uCosmic: { value: cosmic ? 1 : 0 } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2), sheetMaterial(FLOOR_FRAGMENT, floorUniforms, cosmic));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(-0.1, -2.12, 0);
  floor.renderOrder = -1;
  group.add(floor);

  /* Her outline, as faint points: decoration, never a word. */
  const outlineGeometry = new THREE.BufferGeometry();
  const outlineMaterial = new THREE.PointsMaterial({ color: palette.outline, size: 0.035, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false });
  const outline = new THREE.Points(outlineGeometry, outlineMaterial);
  group.add(outline);

  /* ---- the cards ---- */
  const cardBox = new THREE.BoxGeometry(1, 1, 1);
  const eyeCentre = new THREE.Vector3(...YUMI_SHAPE.eyeCentre);
  const uniforms = {
    uAtlas: { value: null as THREE.Texture | null },
    uPaper: { value: palette.paper.map((c) => new THREE.Color(c)) },
    uInk: { value: palette.ink.map((c) => new THREE.Color(c)) },
    uEdge: { value: palette.edge.map((c) => new THREE.Color(c)) },
    uGround: { value: new THREE.Color(palette.ground) },
    uFrame: { value: new THREE.Color(palette.frame) },
    uGlow: { value: new THREE.Color(palette.glow) },
    uLightDir: { value: new THREE.Vector3(-0.5, 0.7, 0.55).normalize() },
    uLightColor: { value: new THREE.Color(palette.light) },
    uGloss: { value: new THREE.Vector2(...palette.gloss) },
    uCosmic: { value: cosmic ? 1 : 0 },
    uTime: { value: 0 },
    uArrive: { value: 1 },
    uCyclone: { value: 1 },
    uCycloneTime: { value: 0 },
    uBurst: { value: 1 },
    uCore: { value: eyeCentre.clone() },
    uSelected: { value: -1 },
    uSelectAt: { value: 0 },
    uSelPos: { value: new THREE.Vector3(99, 99, 99) },
    uPart: { value: 0 },
    uFilter: { value: 0 },
    uScanY: { value: -99 },
    uBreath: { value: 0 },
    uLinkOn: { value: 0 },
    uShockAt: { value: -1 },
    uThick: { value: THICKNESS },
    uEyeCentre: { value: eyeCentre.clone() },
    uEyeTurn: { value: new THREE.Matrix3() },
    uGrowth: { value: 1 },
    uVoice: { value: 0 },

    uDue: { value: new THREE.Color(palette.due) },
  };
  const material = new THREE.ShaderMaterial({ vertexShader: CARD_VERTEX, fragmentShader: CARD_FRAGMENT, uniforms });
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  let mesh: THREE.InstancedMesh | null = null;
  let atlas: THREE.Texture | null = null;
  let tiles: readonly SculptureTile[] = [];
  const attributes: Record<string, THREE.InstancedBufferAttribute> = {};

  /* ---- the arrival's air ---- */
  const speckCount = phone ? 560 : 1100;
  const speckGeometry = new THREE.BufferGeometry();
  {
    const orbit = new Float32Array(speckCount * 4);
    const size = new Float32Array(speckCount);
    for (let i = 0; i < speckCount; i += 1) {
      orbit.set([noise(i, 11) * Math.PI * 2, noise(i, 12), (noise(i, 13) - 0.5) * 1.7, noise(i, 14)], i * 4);
      size[i] = cosmic ? 1.1 + noise(i, 15) * 2.2 : 1.8 + noise(i, 15) * 2.8;
    }
    speckGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(speckCount * 3), 3));
    speckGeometry.setAttribute("aOrbit", new THREE.BufferAttribute(orbit, 4));
    speckGeometry.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  }
  const speckUniforms = {
    uCyclone: uniforms.uCyclone,
    uCycloneTime: uniforms.uCycloneTime,
    uBurst: uniforms.uBurst,
    uCore: uniforms.uCore,
    uPixel: { value: pixelRatio },
    uColor: { value: new THREE.Color(palette.air) },
    uCosmic: uniforms.uCosmic,
  };
  const speckMaterial = new THREE.ShaderMaterial({
    vertexShader: SPECK_VERTEX,
    fragmentShader: SPECK_FRAGMENT,
    uniforms: speckUniforms,
    transparent: true,
    depthWrite: false,
    blending: cosmic ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const specks = new THREE.Points(speckGeometry, speckMaterial);
  specks.frustumCulled = false;
  specks.visible = false;
  specks.renderOrder = 1;
  group.add(specks);

  /* ---- the core of light the arrival bursts out of ---- */
  const coreUniforms = { uColor: { value: new THREE.Color(palette.core) }, uOpacity: { value: 0 }, uSize: { value: 0.5 }, uTime: uniforms.uTime };
  const core = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: CORE_VERTEX,
      fragmentShader: CORE_FRAGMENT,
      uniforms: coreUniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: cosmic ? THREE.AdditiveBlending : THREE.NormalBlending,
    }),
  );
  core.position.copy(eyeCentre);
  core.frustumCulled = false;
  core.visible = false;
  core.renderOrder = 5;
  group.add(core);

  /* ---- the chosen word's lines ---- */
  const linkGeometry = new THREE.BufferGeometry();
  const linkUniforms = {
    uTime: uniforms.uTime,
    uLinkAt: { value: 0 },
    uColor: { value: new THREE.Color(palette.line) },
    uOpacity: { value: cosmic ? 0.85 : 0.6 },
  };
  const linkMaterial = new THREE.ShaderMaterial({
    vertexShader: LINK_VERTEX,
    fragmentShader: LINK_FRAGMENT,
    uniforms: linkUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: cosmic ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const links = new THREE.LineSegments(linkGeometry, linkMaterial);
  links.frustumCulled = false;
  links.visible = false;
  links.renderOrder = 2;
  group.add(links);

  /* ---- the scan's plane, lying through her ---- */
  const scanExtent = new THREE.Vector2(2.7, 1.5);
  const scanUniforms = { uColor: { value: new THREE.Color(palette.scan) }, uOpacity: { value: 0 }, uCosmic: uniforms.uCosmic, uExtent: { value: scanExtent } };
  const scanSheet = new THREE.Mesh(new THREE.PlaneGeometry(scanExtent.x * 2, scanExtent.y * 2), sheetMaterial(SCAN_FRAGMENT, scanUniforms, cosmic));
  scanSheet.rotation.x = -Math.PI / 2;
  scanSheet.visible = false;
  scanSheet.renderOrder = 3;
  group.add(scanSheet);

  /* ---- rings from her eye: the status wave's, and the shockwave's ---- */
  const makeRing = (width: number) => {
    const ringUniforms = {
      uColor: { value: new THREE.Color(palette.glow) },
      uOpacity: { value: 0 },
      uRadius: { value: 0 },
      uWidth: { value: width },
      uCentre: { value: new THREE.Vector2(YUMI_SHAPE.eyeCentre[0], YUMI_SHAPE.eyeCentre[1]) },
    };
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), sheetMaterial(RING_FRAGMENT, ringUniforms, cosmic, false));
    ring.position.z = YUMI_SHAPE.eyeCentre[2];
    ring.visible = false;
    ring.renderOrder = 4;
    group.add(ring);
    return { ring, uniforms: ringUniforms };
  };
  const waveRing = makeRing(0.05);
  const shockRing = makeRing(0.09);

  /* ---- where she is looked at from ---- */
  let view: SculptureView = { ...HOME_VIEW };
  let target: SculptureView = { ...HOME_VIEW };
  const focus = new THREE.Vector3();
  const focusTarget = new THREE.Vector3();
  const focusWorld = new THREE.Vector3();
  let lockedFrom: SculptureView | null = null;
  let selected: number | null = null;
  let partTarget = 0;
  let filterTarget = 0;
  let inset = 0;

  /* ---- where her eye looks ---- */
  const look = { x: 0, y: 0 };
  const lookTarget = { x: 0, y: 0 };
  let pointer: { x: number; y: number } | null = null;
  const tilted = { x: 0, y: 0 };
  const eyeTurn = new THREE.Matrix4();
  const eyeEuler = new THREE.Euler(0, 0, 0, "YXZ");

  /* ---- each group's name, beside her ---- */
  let anchors: Array<{ key: string; position: THREE.Vector3; normal: THREE.Vector3 }> = [];

  /* ---- what is moving ---- */
  let frame = 0;
  let animateUntil = 0;
  let lastFrame = performance.now();
  let lastActive = performance.now();
  let breathEnd = 0;
  /* The search listening: how loud (0–1), and where her eye looks meanwhile. */
  let voiceTarget = 0;
  let voiceLook: { x: number; y: number } | null = null;
  const started = performance.now();
  const clock = () => (performance.now() - started) / 1000;
  let arrival: { from: number; coreMs: number; ms: number; burst: boolean; formed: boolean; landed: number } | null = null;
  let landings: number[] = [];
  let scanning: { from: number; ms: number } | null = null;
  let tilesByHeight: number[] = [];
  let waving: { at: number; turns: number[]; turned: number } | null = null;
  let shockAt: number | null = null;

  const fit = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    // With something over the foot of the canvas, the picture is centred on what is left.
    const full = height + inset;
    camera.aspect = width / full;
    if (inset > 0) camera.setViewOffset(width, full, 0, inset, width, height);
    else camera.clearViewOffset();
    // Her whole width (about 4.3 of her units) and height (4) in view, with room.
    const halfWidth = 2.45;
    const halfHeight = 2.25;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(halfHeight / tan, halfWidth / (tan * (width / height)));
    focusWorld.copy(focus).applyMatrix4(group.matrixWorld);
    camera.position.set(focusWorld.x, focusWorld.y, focusWorld.z + distance / view.zoom);
    camera.lookAt(focusWorld);
    camera.updateProjectionMatrix();
    backdropUniforms.uAspect.value = width / height;
  };

  const screenOf = (point: THREE.Vector3) => {
    point.project(camera);
    return { x: ((point.x + 1) / 2) * canvas.clientWidth, y: ((1 - point.y) / 2) * canvas.clientHeight };
  };

  /** Where a card is now, in her own space: an eye card turns with her look. */
  const placed = (tile: SculptureTile) => {
    const position = new THREE.Vector3().fromArray(tile.position);
    const normal = new THREE.Vector3().fromArray(tile.normal);
    if (tile.part === "O") {
      position.sub(eyeCentre).applyMatrix4(eyeTurn).add(eyeCentre);
      normal.applyMatrix4(eyeTurn);
    }
    return { position, normal: normal.normalize() };
  };

  /** The chosen card's box on the canvas, or null when it faces away. */
  const lockBox = () => {
    if (selected === null) return null;
    const tile = tiles[selected];
    if (!tile) return null;
    const rotation = new THREE.Matrix3().setFromMatrix4(group.matrixWorld);
    const here = placed(tile);
    const centre = here.position.clone().addScaledVector(here.normal, 0.16).applyMatrix4(group.matrixWorld);
    const normal = here.normal.clone().applyMatrix3(rotation).normalize();
    if (normal.dot(camera.position.clone().sub(centre).normalize()) < 0.05) return null;
    const half = new THREE.Vector3().fromArray(tile.tangent).applyMatrix3(rotation).normalize().multiplyScalar(tile.width / 2);
    const a = screenOf(centre.clone().add(half));
    const b = screenOf(centre.clone().sub(half));
    const c = screenOf(centre.clone());
    return { x: c.x, y: c.y, size: Math.max(18, Math.hypot(a.x - b.x, a.y - b.y)) };
  };

  /** Where each group's name floats now, and how much it shows. */
  const labelsNow = (formed: boolean): FrameInfo["labels"] => {
    if (!formed || anchors.length === 0) return [];
    const rotation = new THREE.Matrix3().setFromMatrix4(group.matrixWorld);
    const zoomFade = 1 - THREE.MathUtils.smoothstep(view.zoom, 1.3, 1.75);
    const lockFade = 1 - uniforms.uPart.value;
    if (zoomFade * lockFade <= 0.01) return [];
    return anchors.map((anchor) => {
      const world = anchor.position.clone().applyMatrix4(group.matrixWorld);
      const normal = anchor.normal.clone().applyMatrix3(rotation).normalize();
      const facing = THREE.MathUtils.smoothstep(normal.dot(camera.position.clone().sub(world).normalize()), 0.05, 0.35);
      const at = screenOf(world);
      return { key: anchor.key, x: at.x, y: at.y, alpha: zoomFade * lockFade * facing };
    });
  };

  const draw = () => {
    frame = 0;
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const k = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 16);
    view = {
      yaw: view.yaw + (target.yaw - view.yaw) * k,
      pitch: view.pitch + (target.pitch - view.pitch) * k,
      zoom: view.zoom + (target.zoom - view.zoom) * k,
    };
    focus.lerp(focusTarget, k * 0.8);
    const settled =
      Math.abs(view.yaw - target.yaw) + Math.abs(view.pitch - target.pitch) + Math.abs(view.zoom - target.zoom) < 0.0015 &&
      focus.distanceTo(focusTarget) < 0.002;
    if (settled) {
      view = { ...target };
      focus.copy(focusTarget);
    }
    const soft = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 9);
    uniforms.uPart.value += (partTarget - uniforms.uPart.value) * soft;
    uniforms.uFilter.value += (filterTarget - uniforms.uFilter.value) * soft;

    // Her eye: toward the finger, else the microphone while it listens, else the phone's tilt, else ahead.
    const wanted = pointer ?? voiceLook ?? tilted;
    uniforms.uVoice.value += (voiceTarget - uniforms.uVoice.value) * (options.reducedMotion ? 1 : 1 - Math.exp(-dt * 14));
    if (uniforms.uVoice.value < 0.002 && voiceTarget === 0) uniforms.uVoice.value = 0;
    const hearing = voiceTarget > 0 || uniforms.uVoice.value > 0;
    lookTarget.x = wanted.x;
    lookTarget.y = wanted.y;
    const eyeSoft = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
    look.x += (lookTarget.x - look.x) * eyeSoft;
    look.y += (lookTarget.y - look.y) * eyeSoft;
    eyeEuler.set(look.y * LOOK_PITCH, look.x * LOOK_YAW, 0, "YXZ");
    eyeTurn.makeRotationFromEuler(eyeEuler);
    uniforms.uEyeTurn.value.setFromMatrix4(eyeTurn);
    const looking = Math.abs(lookTarget.x - look.x) + Math.abs(lookTarget.y - look.y) > 0.002;

    const tweening = Math.abs(partTarget - uniforms.uPart.value) + Math.abs(filterTarget - uniforms.uFilter.value) > 0.002 || looking;

    // Breathing: in after the last movement, out at the end of its few seconds.
    const breath = options.reducedMotion
      ? 0
      : THREE.MathUtils.clamp((now - lastActive) / 1200, 0, 1) * THREE.MathUtils.clamp((breathEnd - now) / 2200, 0, 1);
    uniforms.uBreath.value = breath;
    const sway = Math.sin((now / 1000) * 0.55) * 0.02 * breath;

    group.rotation.set(view.pitch + sway * 0.4, view.yaw + sway, 0, "YXZ");
    group.updateMatrixWorld();
    fit();
    const time = clock();
    uniforms.uTime.value = time;

    // The arrival: the core gathers, bursts, and the cyclone condenses into her.
    let spinning = false;
    let formed = !arrival;
    if (arrival) {
      const elapsed = now - arrival.from;
      if (elapsed < arrival.coreMs) {
        const b = elapsed / arrival.coreMs;
        uniforms.uBurst.value = b;
        uniforms.uCyclone.value = 0;
        uniforms.uCycloneTime.value = 0;
        if (!arrival.burst && b >= 0.62) {
          arrival.burst = true;
          options.onBurst?.();
        }
        // The core: gathering with a flicker, a flash as it bursts, then gone.
        const gather = THREE.MathUtils.smoothstep(b, 0, 0.62);
        const flash = Math.exp(-Math.pow((b - 0.66) / 0.06, 2));
        core.visible = true;
        coreUniforms.uSize.value = 0.18 + 0.5 * gather + 0.9 * flash + Math.sin(time * 40) * 0.015 * gather;
        coreUniforms.uOpacity.value = Math.min(1, b * 5) * (b < 0.66 ? 1 : 1 - THREE.MathUtils.smoothstep(b, 0.66, 1));
        bloom.strength = palette.bloom.strength + 1.4 * flash;
        outlineMaterial.opacity = 0;
        spinning = true;
      } else {
        core.visible = false;
        uniforms.uBurst.value = 1;
        const progress = Math.min(1, (elapsed - arrival.coreMs) / arrival.ms);
        uniforms.uCyclone.value = progress;
        uniforms.uCycloneTime.value = (elapsed - arrival.coreMs) / 1000;
        specks.visible = progress < 0.96;
        let landed = arrival.landed;
        while (landed < landings.length && landings[landed] <= progress) landed += 1;
        if (landed > arrival.landed) options.onLand?.(landed - arrival.landed);
        arrival.landed = landed;
        if (!arrival.formed && progress >= 0.985) {
          arrival.formed = true;
          shockAt = time;
          uniforms.uShockAt.value = time;
          options.onFormed?.();
        }
        outlineMaterial.opacity = THREE.MathUtils.smoothstep(progress, 0.55, 0.95) * (cosmic ? 0.55 : 0.6);
        if (progress >= 1) {
          arrival = null;
          formed = true;
          uniforms.uCyclone.value = 1;
          specks.visible = false;
        } else spinning = true;
      }
    } else {
      outlineMaterial.opacity = Math.min(1, uniforms.uArrive.value * 2.2) * (cosmic ? 0.55 : 0.6);
    }

    // The shockwave: a fast ring from her eye, and the light flaring with it.
    if (shockAt !== null) {
      const since = time - shockAt;
      const radius = since * 7;
      shockRing.ring.visible = radius < 6;
      shockRing.uniforms.uRadius.value = radius;
      shockRing.uniforms.uOpacity.value = (cosmic ? 1 : 0.7) * (1 - THREE.MathUtils.smoothstep(radius, 1.5, 6));
      bloom.strength = palette.bloom.strength + 1.1 * Math.exp(-Math.pow(since / 0.16, 2));
      if (since > 1.2) {
        shockAt = null;
        shockRing.ring.visible = false;
        uniforms.uShockAt.value = -1;
        bloom.strength = palette.bloom.strength;
      }
    } else if (!arrival || arrival.burst) {
      bloom.strength = palette.bloom.strength;
    }

    // The scan.
    let scanInfo: FrameInfo["scan"] = null;
    if (scanning) {
      const progress = Math.min(1, (now - scanning.from) / scanning.ms);
      const y = 2.35 - 4.7 * easeInOut(progress);
      uniforms.uScanY.value = y;
      scanSheet.position.y = y;
      scanSheet.visible = true;
      scanUniforms.uOpacity.value = Math.sin(Math.PI * progress) * (cosmic ? 0.55 : 0.28);
      let low = 0;
      let high = tilesByHeight.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (tilesByHeight[middle] > y) low = middle + 1;
        else high = middle;
      }
      scanInfo = { progress, passed: low };
      if (progress >= 1) {
        scanning = null;
        uniforms.uScanY.value = -99;
        scanSheet.visible = false;
        scanInfo = { progress: 1, passed: tilesByHeight.length };
      }
    }

    // The status wave, and its ring.
    if (waving) {
      const since = time - waving.at;
      let turned = waving.turned;
      while (turned < waving.turns.length && waving.turns[turned] <= time) turned += 1;
      if (turned > waving.turned) options.onTurn?.(turned - waving.turned);
      waving.turned = turned;
      const radius = since / 0.45;
      waveRing.ring.visible = since > 0 && radius < 3;
      waveRing.uniforms.uRadius.value = Math.max(0, radius);
      waveRing.uniforms.uOpacity.value = (cosmic ? 0.9 : 0.55) * (1 - THREE.MathUtils.smoothstep(radius, 1.6, 3));
      if (radius >= 3 && turned >= waving.turns.length) {
        waving = null;
        waveRing.ring.visible = false;
      }
    }

    composer.render();
    options.onFrame?.({ view: { ...view }, lock: lockBox(), scan: scanInfo, labels: labelsNow(formed) });
    const breathing = !options.reducedMotion && now < breathEnd;
    if (!settled || tweening || spinning || scanning || waving || shockAt !== null || now < animateUntil || breathing || hearing) frame = requestAnimationFrame(draw);
  };

  /** Something moves for `forMs`: draw until then, and breathe after it. */
  const invalidate = (forMs = 0) => {
    const now = performance.now();
    animateUntil = Math.max(animateUntil, now + forMs);
    lastActive = Math.max(lastActive, now + forMs);
    breathEnd = lastActive + BREATH_MS;
    if (!frame) {
      lastFrame = now;
      frame = requestAnimationFrame(draw);
    }
  };
  /* A glance (the eye, the tilt) draws without starting her breathing again. */
  const glance = () => {
    if (!frame) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(draw);
    }
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    options.onContextLost?.();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  /* The packed attributes (see wordSculptureShaders.ts): which of the four each number is. */
  const FIELD = {
    status: ["aState", 0],
    statusFrom: ["aState", 1],
    match: ["aState", 2],
    link: ["aState", 3],
    flipAt: ["aTimes", 0],
    pulseAt: ["aTimes", 1],
    born: ["aTimes", 2],
    pending: ["aTimes", 3],
    rank: ["aExtra", 0],
    due: ["aExtra", 1],
    lassoed: ["aExtra", 2],
  } as const;
  const write = (field: keyof typeof FIELD, index: number, value: number) => {
    const [name, component] = FIELD[field];
    const attribute = attributes[name];
    if (!attribute) return;
    attribute.setComponent(index, component, value);
    attribute.needsUpdate = true;
  };

  const clearLinks = () => {
    links.visible = false;
    uniforms.uLinkOn.value = 0;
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
      atlas.anisotropy = maxAnisotropy;
      uniforms.uAtlas.value = atlas;
      // Uploaded now, not on the first frame of the arrival.
      renderer.initTexture(atlas);
      const count = Math.max(1, next.length);
      mesh = new THREE.InstancedMesh(cardBox, material, count);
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
        cardBox.setAttribute(name, attribute);
        attributes[name] = attribute;
      };
      const eyeDistance = (i: number) =>
        Math.min(1, Math.hypot(next[i].position[0] - YUMI_SHAPE.eyeCentre[0], next[i].position[1] - YUMI_SHAPE.eyeCentre[1]) / 2.1);
      make("aUv", 4, (i) => built.rects[i]);
      make("aState", 4, (i) => [STATUS_NUMBER[next[i].status] ?? 0, STATUS_NUMBER[next[i].status] ?? 0, 1, 0]);
      make("aTimes", 4, () => [-1, -1, -1, 0]);
      // The cyclone: where each card rides, and when it leaves the wind (the outside of her first, the eye last).
      make("aOrbit", 4, (i) => [noise(i, 1) * Math.PI * 2, noise(i, 2), (noise(i, 3) - 0.5) * 1.5, (noise(i, 4) < 0.5 ? -1 : 1) * (2 + noise(i, 5) * 4)]);
      const condense = next.map((_, i) => 0.3 + (1 - eyeDistance(i)) * 0.42 + noise(i, 6) * 0.06);
      // Its index; its distance from the eye; when it leaves the cyclone; which part of her it is.
      make("aMeta", 4, (i) => [i, eyeDistance(i), condense[i], PART_NUMBER[next[i].part]]);
      // When it was saved (0 the first, 1 the last: the growth timeline), due today, drawn round.
      make("aExtra", 4, () => [0, 0, 0, 0]);
      landings = condense.map((value) => value + 0.2).sort((a, b) => a - b);
      tilesByHeight = next.map((tile) => tile.position[1]).sort((a, b) => b - a);

      // Each group's name floats outside the middle of its run on her body.
      const runs = new Map<string, { sum: THREE.Vector3; normal: THREE.Vector3; count: number }>();
      for (const tile of next) {
        if (tile.part !== "U") continue;
        const run = runs.get(tile.group) ?? { sum: new THREE.Vector3(), normal: new THREE.Vector3(), count: 0 };
        run.sum.add(new THREE.Vector3().fromArray(tile.position));
        run.normal.add(new THREE.Vector3().fromArray(tile.normal));
        run.count += 1;
        runs.set(tile.group, run);
      }
      anchors = [...runs.entries()]
        .filter(([, run]) => run.count >= 4)
        .map(([key, run]) => {
          const middle = run.sum.divideScalar(run.count);
          const outward = new THREE.Vector3(middle.x, middle.y, 0).normalize();
          return { key, position: middle.clone().addScaledVector(outward, 0.62).setZ(middle.z + 0.25), normal: run.normal.normalize() };
        });

      group.add(mesh);
      clearLinks();
      // Re-laid under a lock-on: back to the wide view, so locking on again starts from it.
      if (selected !== null && lockedFrom) {
        target = { ...lockedFrom };
        lockedFrom = null;
        focusTarget.set(0, 0, 0);
      }
      selected = null;
      uniforms.uSelected.value = -1;
      partTarget = 0;
      invalidate();
    },
    setSkeleton(points) {
      const data = new Float32Array(points.length * 3);
      points.forEach((point, index) => data.set(point, index * 3));
      outlineGeometry.setAttribute("position", new THREE.BufferAttribute(data, 3));
      outlineGeometry.computeBoundingSphere();
      invalidate();
    },
    setMatch(match, filtering) {
      for (let i = 0; i < tiles.length; i += 1) write("match", i, match[i] ?? 1);
      filterTarget = filtering ? 1 : 0;
      invalidate(400);
    },
    setSelected(index) {
      const tile = index === null ? null : tiles[index];
      if (!tile || index === null) {
        if (selected !== null) {
          // Let go: back to where the reader was looking from before the lock.
          if (lockedFrom) target = { ...lockedFrom };
          lockedFrom = null;
          focusTarget.set(0, 0, 0);
        }
        selected = null;
        uniforms.uSelected.value = -1;
        partTarget = 0;
        for (let i = 0; i < tiles.length; i += 1) write("link", i, 0);
        clearLinks();
        invalidate(500);
        return;
      }
      if (selected === null) lockedFrom = { ...target };
      selected = index;
      uniforms.uSelected.value = index;
      uniforms.uSelectAt.value = clock();
      uniforms.uSelPos.value.fromArray(tile.position);
      partTarget = 1;

      // Turn her so the card faces the viewer (most of the way), and close in on it.
      const n = new THREE.Vector3().fromArray(tile.normal).normalize();
      const pitch = Math.atan2(n.y, n.z);
      const yaw = Math.atan2(-n.x, Math.hypot(n.y, n.z));
      const base = lockedFrom ?? target;
      target = {
        yaw: THREE.MathUtils.clamp(base.yaw + (THREE.MathUtils.clamp(yaw, -YAW_LIMIT, YAW_LIMIT) - base.yaw) * 0.8, -YAW_LIMIT, YAW_LIMIT),
        pitch: THREE.MathUtils.clamp(base.pitch + (THREE.MathUtils.clamp(pitch, -PITCH_LIMIT, PITCH_LIMIT) - base.pitch) * 0.8, -PITCH_LIMIT, PITCH_LIMIT),
        zoom: Math.max(base.zoom, LOCK_ZOOM),
      };
      focusTarget.fromArray(tile.position).addScaledVector(n, 0.16);
      if (options.reducedMotion) {
        view = { ...target };
        focus.copy(focusTarget);
      }

      // Lines to the rest of its group, nearest first.
      const from = new THREE.Vector3().fromArray(tile.position).addScaledVector(n, 0.16);
      const others = tiles
        .map((other, i) => ({ i, d: i === index || other.group !== tile.group ? Infinity : Math.hypot(other.position[0] - tile.position[0], other.position[1] - tile.position[1], other.position[2] - tile.position[2]) }))
        .filter((entry) => Number.isFinite(entry.d))
        .sort((a, b) => a.d - b.d)
        .slice(0, MAX_LINKS);
      const positions = new Float32Array(others.length * 6);
      const along = new Float32Array(others.length * 2);
      const delays = new Float32Array(others.length * 2);
      const linked = new Set(others.map((entry) => entry.i));
      others.forEach((entry, line) => {
        const other = tiles[entry.i];
        const end = new THREE.Vector3().fromArray(other.position).addScaledVector(new THREE.Vector3().fromArray(other.normal), 0.03);
        positions.set([from.x, from.y, from.z, end.x, end.y, end.z], line * 6);
        along.set([0, 1], line * 2);
        const delay = Math.min(0.6, entry.d * 0.14);
        delays.set([delay, delay], line * 2);
      });
      for (let i = 0; i < tiles.length; i += 1) write("link", i, linked.has(i) ? 1 : 0);
      linkGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      linkGeometry.setAttribute("aT", new THREE.BufferAttribute(along, 1));
      linkGeometry.setAttribute("aDelay", new THREE.BufferAttribute(delays, 1));
      linkGeometry.computeBoundingSphere();
      linkUniforms.uLinkAt.value = clock() + (options.reducedMotion ? -10 : 0.22);
      links.visible = others.length > 0;
      uniforms.uLinkOn.value = 1;
      invalidate(options.reducedMotion ? 0 : 3800);
    },
    setPending(pending) {
      for (let i = 0; i < tiles.length; i += 1) write("pending", i, pending[i] ?? 0);
      invalidate();
    },
    settle(index) {
      write("born", index, clock());
      invalidate(500);
    },
    arrive(kind) {
      if (options.reducedMotion || kind === "none") {
        uniforms.uArrive.value = 1;
        uniforms.uCyclone.value = 1;
        uniforms.uBurst.value = 1;
        arrival = null;
        invalidate();
        return;
      }
      if (kind === "settle") {
        const from = performance.now();
        uniforms.uArrive.value = 0;
        uniforms.uCyclone.value = 1;
        uniforms.uBurst.value = 1;
        const step = () => {
          uniforms.uArrive.value = Math.min(1.4, ((performance.now() - from) / 700) * 1.4);
          if (uniforms.uArrive.value < 1.4) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        invalidate(1050);
        return;
      }
      const full = kind === "cyclone";
      const ms = full ? 2800 : 1500;
      const coreMs = full ? 750 : 360;
      uniforms.uArrive.value = 1;
      uniforms.uCyclone.value = 0;
      uniforms.uBurst.value = 0;
      speckGeometry.setDrawRange(0, full ? speckCount : Math.round(speckCount * 0.5));
      specks.visible = true;
      core.visible = true;
      coreUniforms.uOpacity.value = 0;
      // One frame drawn before her clock starts: every program compiled, so the first frame cannot eat into it.
      group.updateMatrixWorld();
      fit();
      composer.render();
      arrival = { from: performance.now(), coreMs, ms, burst: false, formed: false, landed: 0 };
      invalidate(coreMs + ms + 100);
    },
    scan(ms = 950) {
      if (options.reducedMotion || tiles.length === 0) return;
      scanning = { from: performance.now(), ms };
      invalidate(ms);
    },
    wave(changes, pulses) {
      if (changes.length === 0 && pulses.length === 0) return;
      const at = clock() + (options.reducedMotion ? 0 : 0.35);
      const delay = (index: number) => {
        const tile = tiles[index];
        if (!tile || options.reducedMotion) return 0;
        return Math.hypot(tile.position[0] - YUMI_SHAPE.eyeCentre[0], tile.position[1] - YUMI_SHAPE.eyeCentre[1]) * 0.45;
      };
      const turns: number[] = [];
      for (const change of changes) {
        if (!tiles[change.index]) continue;
        write("statusFrom", change.index, change.from);
        const when = at + delay(change.index);
        write("flipAt", change.index, options.reducedMotion ? -1 : when);
        turns.push(when + 0.12);
      }
      for (const index of pulses) {
        if (tiles[index]) write("pulseAt", index, at + delay(index));
      }
      if (options.reducedMotion) return invalidate();
      waving = { at, turns: turns.sort((a, b) => a - b), turned: 0 };
      invalidate(2400);
    },
    lookAt(point) {
      if (options.reducedMotion) return;
      if (!point) {
        pointer = null;
        glance();
        return;
      }
      group.updateMatrixWorld();
      const eye = screenOf(eyeCentre.clone().applyMatrix4(group.matrixWorld));
      pointer = {
        x: THREE.MathUtils.clamp((point.x - eye.x) / (canvas.clientWidth * 0.45), -1, 1),
        y: THREE.MathUtils.clamp((point.y - eye.y) / (canvas.clientHeight * 0.45), -1, 1),
      };
      glance();
    },
    setVoice(level, mic) {
      if (level === null) {
        voiceTarget = 0;
        voiceLook = null;
        glance();
        return;
      }
      // Under reduced motion the cards stay still; her eye still turns.
      voiceTarget = options.reducedMotion ? 0 : THREE.MathUtils.clamp(level, 0, 1);
      if (mic) {
        group.updateMatrixWorld();
        const eye = screenOf(eyeCentre.clone().applyMatrix4(group.matrixWorld));
        voiceLook = {
          x: THREE.MathUtils.clamp((mic.x - eye.x) / (canvas.clientWidth * 0.45), -1, 1),
          y: THREE.MathUtils.clamp((mic.y - eye.y) / (canvas.clientHeight * 0.45), -1, 1),
        };
      }
      glance();
    },
    tilt(x, y) {
      if (options.reducedMotion) return;
      if (Math.abs(x - tilted.x) + Math.abs(y - tilted.y) < 0.01) return;
      tilted.x = THREE.MathUtils.clamp(x * 1.6, -1, 1);
      tilted.y = THREE.MathUtils.clamp(y * 1.6, -1, 1);
      if (!pointer) glance();
    },
    setInset(bottom) {
      const next = Math.max(0, Math.round(bottom));
      if (next === inset) return;
      inset = next;
      invalidate(300);
    },
    setExtras(due, rank) {
      for (let i = 0; i < tiles.length; i += 1) {
        write("due", i, due[i] ?? 0);
        write("rank", i, rank[i] ?? 0);
      }
      invalidate();
    },
    setGrowth(value) {
      uniforms.uGrowth.value = THREE.MathUtils.clamp(value, 0, 1);
      glance();
    },
    setLassoed(flags) {
      for (let i = 0; i < tiles.length; i += 1) write("lassoed", i, flags[i] ?? 0);
      invalidate(300);
    },
    setTileStatus(index, to, from) {
      if (!tiles[index]) return;
      write("status", index, to);
      write("statusFrom", index, from);
      write("flipAt", index, options.reducedMotion ? -1 : clock());
      options.onTurn?.(1);
      invalidate(700);
    },
    projectAll() {
      group.updateMatrixWorld();
      const rotation = new THREE.Matrix3().setFromMatrix4(group.matrixWorld);
      return tiles.map((tile) => {
        const here = placed(tile);
        const point = here.position.applyMatrix4(group.matrixWorld);
        const facing = here.normal.applyMatrix3(rotation).normalize().dot(camera.position.clone().sub(point).normalize()) > 0.05;
        const at = screenOf(point);
        return { x: at.x, y: at.y, facing };
      });
    },
    pick(x, y) {
      if (!mesh || tiles.length === 0) return null;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      group.updateMatrixWorld();
      const toCamera = new THREE.Vector3();
      const rotation = new THREE.Matrix3().setFromMatrix4(group.matrixWorld);
      let best: number | null = null;
      let bestDistance = Infinity;
      const reach = 24 + 10 * (view.zoom - 1);
      tiles.forEach((tile, index) => {
        const here = placed(tile);
        const point = here.position.applyMatrix4(group.matrixWorld);
        const normal = here.normal.applyMatrix3(rotation).normalize();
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
      return screenOf(placed(tile).position.applyMatrix4(group.matrixWorld));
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
    view: () => ({ ...(lockedFrom ?? target) }),
    setView(next, immediately = false) {
      target = {
        yaw: THREE.MathUtils.clamp(next.yaw, -YAW_LIMIT, YAW_LIMIT),
        pitch: THREE.MathUtils.clamp(next.pitch, -PITCH_LIMIT, PITCH_LIMIT),
        zoom: THREE.MathUtils.clamp(next.zoom, ZOOM_MIN, ZOOM_MAX),
      };
      lockedFrom = null;
      focusTarget.set(0, 0, 0);
      if (immediately) {
        view = { ...target };
        focus.set(0, 0, 0);
      }
      invalidate();
    },
    resize() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
      bloom.resolution.set(width, height);
      invalidate();
    },
    dispose() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      canvas.removeEventListener("webglcontextlost", onLost);
      mesh?.dispose();
      cardBox.dispose();
      material.dispose();
      atlas?.dispose();
      outlineGeometry.dispose();
      outlineMaterial.dispose();
      speckGeometry.dispose();
      speckMaterial.dispose();
      linkGeometry.dispose();
      linkMaterial.dispose();
      for (const sheet of [scanSheet, waveRing.ring, shockRing.ring, floor, core, backdrop]) {
        sheet.geometry.dispose();
        (sheet.material as THREE.Material).dispose();
      }
      bloom.dispose();
      composer.dispose();
      target0.dispose();
      renderer.dispose();
    },
  };

  handle.resize();
  return handle;
}
