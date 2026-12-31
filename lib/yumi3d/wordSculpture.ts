import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

import { MAX_TILES, type SculpturePlace, type SculptureTile, type WordSculpture, type YumiShape } from "@/lib/vocabulary/wordSculpture";
import { STATUS_COLOURS } from "@/lib/vocabulary/wordYumiColours";

import { ARM_ROOT, EYE_REST } from "./actor";
import { ARM_RADIUS, EYE_RADIUS, GAP_HALF, SHELL_DEPTH, SHELL_RADIUS, TUBE_RADIUS } from "./anatomy";
import { stepAside } from "./stepAside";
import { CELL_H, CELL_W, createWordAtlas } from "./wordAtlas";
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
  SCREEN_FRAGMENT,
  SCREEN_VERTEX,
  SHEET_VERTEX,
  SPECK_FRAGMENT,
  SPECK_VERTEX,
} from "./wordSculptureShaders";

/* =========================================================
   Word Yumi's stage (Chi, 2026-11-28: 詞語雕塑): the reader's words as a
   mosaic of small cards over Yumi's own measurements

   One renderer, one instanced mesh of cards (a small box each, placed and
   turned by its instance matrix) and one atlas of the words that can be
   read (lib/yumi3d/wordAtlas.ts): no texture, light or DOM node per word.
   Everything a card does is the shader's (lib/yumi3d/wordSculptureShaders.ts),
   from a few numbers per card, so changing it is a write into a small
   buffer, never a new material.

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
   - an inset at the foot of the canvas (the phone's word sheet, its
     keyboard) moves her up so the chosen word stays in sight.
   It draws only while something moves; still, it does not draw at all.

   The fourth (Chi, 2026-12-31: 第一個字就有完整的 Yumi, 亮度就是記憶, 所有的字
   都在她身上):
   - the places no word has yet are cards too, faint ones, after the words
     in the same mesh: a word saved lights one of them;
   - a card's light is how well its word is remembered now
     (lib/vocabulary/wordLight.ts), and it brightens on the spot when the
     word is answered here;
   - from afar the cards are a fine mosaic; near enough to read, they carry
     their words. So she can be come up to until a card is READ_WIDTH wide,
     however many there are, by the fingers or the cursor, and moved along
     once near;
   - laid anew, the cards go from where they stood to where they belong;
   - the picture goes out as the screen reads it: the colours are the ones
     picked, and the dark is navy, not black.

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

/** Where she is looked at from; `at` is the point of her looked at, when the reader has come up to one. */
export type SculptureView = { yaw: number; pitch: number; zoom: number; at?: [number, number, number] };
export const HOME_VIEW: SculptureView = { yaw: -0.22, pitch: 0.12, zoom: 1 };
const YAW_LIMIT = 1.15;
const PITCH_LIMIT = 0.55;
const ZOOM_MIN = 1;
/** She can always be come this close to, and closer when her cards are small. */
const ZOOM_MAX = 3.4;
const ZOOM_MOST = 14;
/** Come no closer by moving the camera than this; from there on it is a longer lens, or it would be inside her. */
const CLOSEST = 2.2;
/** How wide a card can be made on the screen (CSS px), and how wide the lock-on makes one: on a phone, on a computer. */
const READ_WIDTH = [110, 150];
const LOCK_WIDTH = [66, 104];
/** From this close, a drag moves along her rather than turning her. */
const PAN_ZOOM = 1.7;
/** The lock-on comes at least this close. */
const LOCK_ZOOM = 2.1;
/** A card's word is drawn from this width on (CSS px). */
const LEGIBLE = 10;
/** How long she breathes after anything moves (Chi: 微呼吸後停). */
const BREATH_MS = 8000;
/** The most lines a chosen word draws: to the words of its collection, and to its kind's, which may be most of the library. */
const MAX_LINKS = 120;
const MAX_KIND_LINKS = 16;
/** A new light comes up, or goes down, over this long. */
const LIGHT_MS = 900;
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
  /**
   * Her cards (an index anywhere here is one of `tiles`) and the places no
   * word has yet. The same places again change nothing but their words and
   * statuses; new ones, and each card goes to its own from where it stood.
   * True when she was laid anew: what was set on the cards must be set again.
   */
  setTiles(sculpture: Pick<WordSculpture, "tiles" | "blanks" | "banded">): boolean;
  /** How well each word is remembered (0 to 1): set as she is laid, and gone over to from then on. */
  setLights(lights: ArrayLike<number>): void;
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
  /** CSS px at the foot of the canvas covered by something (the phone's word sheet, its keyboard). */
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
  /** Turned by a drag of so many CSS px. */
  rotateBy(dx: number, dy: number): void;
  /** Moved along by a drag, once near her: as far as she reaches. */
  panBy(dx: number, dy: number): void;
  /** Closer or further, about a point of the canvas (CSS px), or its middle. */
  zoomBy(factor: number, about?: { x: number; y: number }): void;
  /** Whether a drag moves along her rather than turning her: near, and not locked on. */
  near(): boolean;
  view(): SculptureView;
  /** A view to go to; it lets go of the lock-on's close look. */
  setView(view: SculptureView, immediately?: boolean): void;
  resize(): void;
  dispose(): void;
};

export const STATUS_NUMBER = { new: 0, learning: 1, mastered: 2 } as const;
const PART_NUMBER = { U: 0, I: 1, O: 2 } as const;

/* The edges' colours, and the frame of a word due today, are the ones the
   keys and the list use too (lib/vocabulary/wordYumiColours.ts). */
type Palette = {
  /** By how far a word has come (new, learning, mastered): its card remembered best, and all but forgotten. */
  paper: string[];
  faint: string[];
  /** Its word on a dark card, and on a light one. */
  ink: string[];
  inkOnLight: string[];
  /** A place no word has yet. */
  blank: string;
  blankEdge: string;
  ground: string;
  frame: string;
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
   means better remembered now, and only that (Chi, 2026-12-31); how far a
   word has come is its colour. */
const PALETTES: Record<"standard" | "cosmic", Palette> = {
  standard: {
    /* By how well it is known (Chi, 2026-12-01: 顏色依熟練度): new is ice,
       learning is gold, mastered is white — the sculpture shows the
       reader's progress at a glance. */
    paper: ["#d3effc", "#f8d88e", "#ffffff"],
    faint: ["#e4e9e8", "#e9dfc9", "#e9e6de"],
    ink: ["#245f7c", "#5a4218", "#1c2a26"],
    inkOnLight: ["#245f7c", "#5a4218", "#1c2a26"],
    blank: "#efe7d8",
    blankEdge: "#dacdb3",
    ground: "#f6f1e7",
    frame: "#c9962e",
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
    /* New ice, learning gold, mastered white (as in Standard): a white under
       the bloom's threshold, or the light burnt the words off them
       (2026-12-28). Only their edges glow. */
    paper: ["#1f5a78", "#c08c2c", "#c9d8dd"],
    faint: ["#0a1a25", "#1b140a", "#2a353a"],
    ink: ["#a5e2ff", "#f6d793", "#e4ecee"],
    inkOnLight: ["#05121a", "#1a1103", "#0b1218"],
    blank: "#172631",
    blankEdge: "#40657a",
    ground: "#0b1218",
    frame: "#7ed6ff",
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

  const started = performance.now();
  const clock = () => (performance.now() - started) / 1000;
  const cosmic = options.cosmic;
  const palette = PALETTES[cosmic ? "cosmic" : "standard"];
  const statusColours = STATUS_COLOURS[cosmic ? "cosmic" : "standard"];
  renderer.setClearColor(palette.backdrop[1], 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const group = new THREE.Group();
  // The whole of her, centred: the C is wider to the left of her eye.
  group.position.set(0.18, 0, 0);
  scene.add(group);

  /* The light can bloom: the scene is drawn into a target (antialiased
     there), its bright parts spread, then written to the canvas as a screen reads it. */
  const target0 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target0);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), palette.bloom.strength, palette.bloom.radius, palette.bloom.threshold);
  composer.addPass(bloom);
  composer.addPass(new ShaderPass({ name: "WordYumiScreen", uniforms: { tDiffuse: { value: null } }, vertexShader: SCREEN_VERTEX, fragmentShader: SCREEN_FRAGMENT }));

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

  /* ---- the cards ---- */
  const cardBox = new THREE.BoxGeometry(1, 1, 1);
  const eyeCentre = new THREE.Vector3(...YUMI_SHAPE.eyeCentre);
  /* The words that can be read. A computer shows her larger, so more of them at once. */
  const atlasWidth = Math.min(renderer.capabilities.maxTextureSize, phone ? 2048 : 4096);
  const atlas = createWordAtlas(renderer, { width: atlasWidth, height: Math.min(renderer.capabilities.maxTextureSize, 4096) }, (card, corner) => {
    const attribute = attributes.aUv;
    if (!attribute) return;
    if (corner) attribute.setXYZ(card, corner.u, corner.v, options.reducedMotion ? 0 : clock());
    else attribute.setZ(card, -1);
    attribute.needsUpdate = true;
  });
  const colours = (list: readonly string[]) => list.map((colour) => new THREE.Color(colour));
  const uniforms = {
    uAtlas: { value: atlas.texture },
    uCell: { value: atlas.cell },
    uCellRatio: { value: CELL_W / CELL_H },
    uPixels: { value: 1 },
    uNear: { value: 1 },
    uPaper: { value: colours(palette.paper) },
    uFaint: { value: colours(palette.faint) },
    uInk: { value: colours(palette.ink) },
    uInkOnLight: { value: colours(palette.inkOnLight) },
    uEdge: { value: colours([statusColours.new, statusColours.learning, statusColours.mastered]) },
    uBlank: { value: new THREE.Color(palette.blank) },
    uBlankEdge: { value: new THREE.Color(palette.blankEdge) },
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
    uWas: { value: -1 },
    uWasPos: { value: new THREE.Vector3(99, 99, 99) },
    uWasPart: { value: 0 },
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
    uDue: { value: new THREE.Color(statusColours.due) },
  };
  const material = new THREE.ShaderMaterial({ vertexShader: CARD_VERTEX, fragmentShader: CARD_FRAGMENT, uniforms });
  let mesh: THREE.InstancedMesh | null = null;
  let tiles: readonly SculptureTile[] = [];
  let empties: readonly SculpturePlace[] = [];
  const attributes: Record<string, THREE.InstancedBufferAttribute> = {};
  /* Each word's card as numbers: where, facing which way, along which way, how
     wide and high, and whether it is on her eye. A thousand are gone through in
     every frame that asks which can be read, without making a thing for each. */
  const FACTS = 12;
  let facts = new Float32Array(0);
  /** How wide a card is here, in her units: what is near, and how close she can be come to, go by it. */
  let cardWidth = 0.3;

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
  /** Where she was looked at from before a word was locked onto. */
  let lockedFrom: { view: SculptureView; focus: THREE.Vector3 } | null = null;
  let selected: number | null = null;
  /** The canvas, in CSS px, and how many of them one of her units is at zoom 1. */
  let wide = 1;
  let high = 1;
  let unit = 75;
  /** The view has moved: which words can be read has to be asked again. */
  let asked = 0;
  let toAsk = true;
  /** Coming up to a word, or going back from it, from a long way off. */
  let flying = false;
  const moved = new THREE.Vector3();
  const turnedBack = new THREE.Euler();
  /** From the way the reader looks to the way she stands, as she is being turned to. */
  const facingBack = () => turnedBack.set(-target.pitch, -target.yaw, 0, "XYZ");
  /** Cards whose light is going over to a new one. */
  const lighting = new Map<number, { from: number; to: number; at: number }>();
  let freshLights = true;
  let partTarget = 0;
  let filterTarget = 0;
  /** CSS px covered at the foot of the canvas, and how many of them she has made way for so far. */
  let inset = 0;
  let given = 0;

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
  /** Nothing moves but her breathing: thirty frames a second are enough. */
  let resting = false;
  let lastActive = performance.now();
  let breathEnd = 0;
  /* The search listening: how loud (0–1), and where her eye looks meanwhile. */
  let voiceTarget = 0;
  let voiceLook: { x: number; y: number } | null = null;
  let arrival: { from: number; coreMs: number; ms: number; burst: boolean; formed: boolean; landed: number } | null = null;
  let landings: number[] = [];
  let scanning: { from: number; ms: number } | null = null;
  let waving: { at: number; turns: number[]; turned: number } | null = null;
  let shockAt: number | null = null;

  /** How many CSS px one of her units is at zoom 1 with so many px covered: her whole width (about 4.3 of her units) and height (4) in what is left, with room. */
  const unitWith = (covered: number) => Math.min(Math.max(80, high - covered) / 4.5, wide / 4.9);

  const fit = () => {
    // With something over the foot of the canvas, the picture is centred on what is left, and she fits in it.
    const full = high + given;
    camera.aspect = wide / full;
    if (given > 0) camera.setViewOffset(wide, full, 0, given, wide, high);
    else camera.clearViewOffset();
    unit = unitWith(given);
    const distance = full / 2 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * unit);
    focusWorld.copy(focus).applyMatrix4(group.matrixWorld);
    // Nearer by moving up to her, then by a longer lens: she is never gone into.
    const moved = Math.min(view.zoom, CLOSEST);
    camera.position.set(focusWorld.x, focusWorld.y, focusWorld.z + distance / moved);
    camera.lookAt(focusWorld);
    camera.zoom = view.zoom / moved;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    uniforms.uPixels.value = (camera.projectionMatrix.elements[5] * high) / 2;
    backdropUniforms.uAspect.value = wide / high;
  };

  /** The most she can be zoomed: until a card is as wide as READ_WIDTH says. */
  const zoomMost = () => THREE.MathUtils.clamp(READ_WIDTH[phone ? 0 : 1] / (cardWidth * unitWith(inset)), ZOOM_MAX, ZOOM_MOST);

  /** What is looked at stays on her: the closer, the further from her middle it may be. */
  const keepOnHer = (point: THREE.Vector3, zoom: number) => {
    const reach = 1 - 1 / Math.max(1, zoom);
    point.set(
      THREE.MathUtils.clamp(point.x, -2.3 * reach, 2 * reach),
      THREE.MathUtils.clamp(point.y, -2.1 * reach, 2.1 * reach),
      THREE.MathUtils.clamp(point.z, -0.9 * reach, 0.9 * reach),
    );
  };

  const screenOf = (point: THREE.Vector3) => {
    point.project(camera);
    return { x: ((point.x + 1) / 2) * wide, y: ((1 - point.y) / 2) * high };
  };

  const toCamera = new THREE.Matrix4();
  /** Before going through her cards with `see`: how she and the camera stand now. */
  const lookOver = () => {
    group.updateMatrixWorld();
    camera.updateMatrixWorld();
    toCamera.multiplyMatrices(camera.matrixWorldInverse, group.matrixWorld);
  };
  /** Where the card last asked about is on the canvas (CSS px); how far it faces the reader (1: straight at them); how many px a unit is there; and half its width and its height there, as ways to go from its middle. */
  const seen = { x: 0, y: 0, facing: 0, unit: 0, ax: 0, ay: 0, bx: 0, by: 0 };
  const room = { x: 0, y: 0, z: 0 };
  /** Asks about card `i`, `lift` of her units off her: the answer is in `seen`. */
  const see = (i: number, lift = 0) => {
    const o = i * FACTS;
    let x = facts[o], y = facts[o + 1], z = facts[o + 2];
    let nx = facts[o + 3], ny = facts[o + 4], nz = facts[o + 5];
    let sx = facts[o + 6], sy = facts[o + 7], sz = facts[o + 8];
    if (facts[o + 11] > 0) {
      // On her eye: it turns with her look.
      const t = eyeTurn.elements;
      const dx = x - eyeCentre.x, dy = y - eyeCentre.y, dz = z - eyeCentre.z;
      x = eyeCentre.x + t[0] * dx + t[4] * dy + t[8] * dz;
      y = eyeCentre.y + t[1] * dx + t[5] * dy + t[9] * dz;
      z = eyeCentre.z + t[2] * dx + t[6] * dy + t[10] * dz;
      [nx, ny, nz] = [t[0] * nx + t[4] * ny + t[8] * nz, t[1] * nx + t[5] * ny + t[9] * nz, t[2] * nx + t[6] * ny + t[10] * nz];
      [sx, sy, sz] = [t[0] * sx + t[4] * sy + t[8] * sz, t[1] * sx + t[5] * sy + t[9] * sz, t[2] * sx + t[6] * sy + t[10] * sz];
    }
    if (selected !== null && i !== selected) {
      // The words round the chosen one have stepped aside for it.
      stepAside(x, y, z, nx, ny, nz, uniforms.uSelPos.value, uniforms.uNear.value, room);
      x += room.x * uniforms.uPart.value;
      y += room.y * uniforms.uPart.value;
      z += room.z * uniforms.uPart.value;
    }
    x += nx * lift;
    y += ny * lift;
    z += nz * lift;
    const m = toCamera.elements;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cz = m[2] * x + m[6] * y + m[10] * z + m[14];
    const ux = m[0] * nx + m[4] * ny + m[8] * nz, uy = m[1] * nx + m[5] * ny + m[9] * nz, uz = m[2] * nx + m[6] * ny + m[10] * nz;
    const vx = m[0] * sx + m[4] * sy + m[8] * sz, vy = m[1] * sx + m[5] * sy + m[9] * sz, vz = m[2] * sx + m[6] * sy + m[10] * sz;
    const p = camera.projectionMatrix.elements;
    const depth = Math.max(0.05, -cz);
    seen.x = ((p[0] * cx + p[8] * cz) / depth + 1) * (wide / 2);
    seen.y = (1 - (p[5] * cy + p[9] * cz) / depth) * (high / 2);
    seen.unit = (p[5] * high) / 2 / depth;
    seen.facing = -(ux * cx + uy * cy + uz * cz) / (Math.hypot(cx, cy, cz) || 1);
    const across = (facts[o + 9] / 2) * seen.unit, down = (facts[o + 10] / 2) * seen.unit;
    seen.ax = vx * across;
    seen.ay = -vy * across;
    // Up the card: its way out crossed with its way along.
    seen.bx = (uy * vz - uz * vy) * down;
    seen.by = -(uz * vx - ux * vz) * down;
    return seen;
  };

  const distances = new Float64Array(MAX_TILES + 1);
  /** Asks for the words that can be read from here, those nearest the middle (or the chosen one) first. */
  const askForWords = () => {
    toAsk = false;
    lookOver();
    let x = wide / 2, y = high / 2;
    if (selected !== null) {
      see(selected);
      x = seen.x;
      y = seen.y;
    }
    const wanted: number[] = [];
    for (let i = 0; i < tiles.length; i += 1) {
      see(i);
      const across = facts[i * FACTS + 9] * seen.unit;
      if (i !== selected && (seen.facing < 0.12 || across < LEGIBLE)) continue;
      if (seen.x < -across || seen.x > wide + across || seen.y < -across || seen.y > high + across) continue;
      distances[i] = Math.hypot(seen.x - x, seen.y - y);
      wanted.push(i);
    }
    wanted.sort((a, b) => distances[a] - distances[b]);
    atlas.want(wanted);
  };

  /** The chosen card's box on the canvas, or null when it faces away. */
  const lockBox = () => {
    if (selected === null || !tiles[selected]) return null;
    lookOver();
    see(selected, 0.16 * uniforms.uNear.value);
    if (seen.facing < 0.05) return null;
    return { x: seen.x, y: seen.y, size: Math.max(18, Math.hypot(seen.ax, seen.ay) * 2) };
  };

  /** Where each group's name floats now, and how much it shows. */
  const labelsNow = (formed: boolean): FrameInfo["labels"] => {
    if (!formed || anchors.length === 0) return [];
    const rotation = new THREE.Matrix3().setFromMatrix4(group.matrixWorld);
    const zoomFade = 1 - THREE.MathUtils.smoothstep(view.zoom, 1.3, 1.75);
    const lockFade = 1 - Math.min(1, uniforms.uPart.value + uniforms.uWasPart.value);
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
    if (resting && now - lastFrame < 30) {
      frame = requestAnimationFrame(draw);
      return;
    }
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const k = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 16);
    /* Coming up to her a long way, or going back, takes a little longer than a turn. */
    const far = Math.abs(Math.log(target.zoom / view.zoom)) > 0.9 || flying;
    flying = far && Math.abs(Math.log(target.zoom / view.zoom)) > 0.02;
    const pace = options.reducedMotion ? 1 : flying ? 1 - Math.exp(-dt * 8) : k;
    view = {
      yaw: view.yaw + (target.yaw - view.yaw) * pace,
      pitch: view.pitch + (target.pitch - view.pitch) * pace,
      // By how many times closer, not by how much: as quick near her as far off.
      zoom: view.zoom * Math.pow(target.zoom / view.zoom, pace),
    };
    focus.lerp(focusTarget, pace);
    const settled =
      Math.abs(view.yaw - target.yaw) + Math.abs(view.pitch - target.pitch) + Math.abs(view.zoom / target.zoom - 1) < 0.0015 &&
      focus.distanceTo(focusTarget) * view.zoom < 0.002;
    if (!settled) toAsk = true;
    if (settled) {
      view = { ...target };
      focus.copy(focusTarget);
    }
    for (const [index, { from, to, at }] of lighting) {
      const t = Math.min(1, (now - at) / LIGHT_MS);
      write("light", index, from + (to - from) * t * (2 - t));
      if (t >= 1) lighting.delete(index);
    }
    const soft = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 9);
    const giving = Math.abs(inset - given) > 0.5;
    given = giving ? given + (inset - given) * soft : inset;
    if (giving) toAsk = true;
    uniforms.uPart.value += (partTarget - uniforms.uPart.value) * soft;
    uniforms.uWasPart.value = uniforms.uWasPart.value < 0.002 ? 0 : uniforms.uWasPart.value * (1 - soft);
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
    if (looking) toAsk = true;

    const tweening = Math.abs(partTarget - uniforms.uPart.value) + uniforms.uWasPart.value + Math.abs(filterTarget - uniforms.uFilter.value) > 0.002 || looking || giving;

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
        if (progress >= 1) {
          arrival = null;
          formed = true;
          uniforms.uCyclone.value = 1;
          specks.visible = false;
        } else spinning = true;
      }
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
    if (scanning) {
      const progress = Math.min(1, (now - scanning.from) / scanning.ms);
      const y = 2.35 - 4.7 * easeInOut(progress);
      uniforms.uScanY.value = y;
      scanSheet.position.y = y;
      scanSheet.visible = progress < 1;
      scanUniforms.uOpacity.value = Math.sin(Math.PI * progress) * (cosmic ? 0.4 : 0.24);
      if (progress >= 1) {
        scanning = null;
        uniforms.uScanY.value = -99;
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

    // The words: which can be read from here, asked now and then while she moves; and some of them drawn.
    if (formed && toAsk && (settled || now - asked > 110)) {
      askForWords();
      asked = now;
      toAsk = !settled;
    }
    const writing = atlas.draw(tiles, settled && !arrival ? 5 : 3);

    composer.render();
    options.onFrame?.({ view: { ...view }, lock: lockBox(), labels: labelsNow(formed) });
    const moving = !settled || tweening || spinning || scanning !== null || waving !== null || shockAt !== null || now < animateUntil || hearing || writing || lighting.size > 0;
    const breathing = !options.reducedMotion && now < breathEnd;
    resting = !moving;
    if (moving || breathing) frame = requestAnimationFrame(draw);
  };

  /** A movement that begins, begins now: the time since she was last drawn is no part of it. */
  const wake = () => {
    if (resting || !frame) lastFrame = performance.now();
    resting = false;
    if (!frame) frame = requestAnimationFrame(draw);
  };
  /** Something moves for `forMs`: draw until then, and breathe after it. */
  const invalidate = (forMs = 0) => {
    const now = performance.now();
    animateUntil = Math.max(animateUntil, now + forMs);
    lastActive = Math.max(lastActive, now + forMs);
    breathEnd = lastActive + BREATH_MS;
    wake();
  };
  /* A glance (the eye, the tilt) draws without starting her breathing again. */
  const glance = wake;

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
    light: ["aExtra", 3],
  } as const;
  const write = (field: keyof typeof FIELD, index: number, value: number) => {
    const [name, component] = FIELD[field];
    const attribute = attributes[name];
    if (!attribute) return;
    attribute.setComponent(index, component, value);
    attribute.needsUpdate = true;
  };

  /** Puts a value on every word's card: all at once, and nothing is sent when none of them changed. */
  const writeAll = (field: keyof typeof FIELD, values: ArrayLike<number> | null, otherwise: number) => {
    const [name, component] = FIELD[field];
    const attribute = attributes[name];
    if (!attribute) return;
    let changed = false;
    for (let i = 0; i < tiles.length; i += 1) {
      const value = Math.fround(values?.[i] ?? otherwise);
      if (attribute.getComponent(i, component) === value) continue;
      attribute.setComponent(i, component, value);
      changed = true;
    }
    if (changed) attribute.needsUpdate = true;
  };

  /** The chosen card is let go: it and the words round it go back to their places while the next one's make room. */
  const letGo = () => {
    if (selected === null) return;
    uniforms.uWas.value = selected;
    uniforms.uWasPos.value.copy(uniforms.uSelPos.value);
    uniforms.uWasPart.value = uniforms.uPart.value;
    uniforms.uPart.value = 0;
    uniforms.uSelected.value = -1;
    partTarget = 0;
    selected = null;
  };
  const clearLinks = () => {
    links.visible = false;
    uniforms.uLinkOn.value = 0;
  };

  const handle: SculptureScene = {
    setTiles({ tiles: next, blanks, banded }) {
      const stands = (a: SculpturePlace, b: SculpturePlace | undefined) =>
        b !== undefined && a.width === b.width && a.position[0] === b.position[0] && a.position[1] === b.position[1] && a.position[2] === b.position[2];
      if (mesh && next.length === tiles.length && blanks.length === empties.length && next.every((tile, i) => tile.id === tiles[i].id && stands(tile, tiles[i])) && blanks.every((place, i) => stands(place, empties[i]))) {
        // The same places: a word may have been corrected, or answered somewhere else.
        const were = tiles;
        tiles = next;
        next.forEach((tile, i) => {
          if (tile.label !== were[i].label) {
            atlas.forget(i);
            toAsk = true;
          }
          if (tile.status !== were[i].status) write("status", i, STATUS_NUMBER[tile.status] ?? 0);
        });
        invalidate();
        return false;
      }

      /* Each card goes to its new place from where it stood; a word that was not on her comes up in its own. */
      const stood = new Map(!options.reducedMotion && !arrival && mesh ? tiles.map((tile) => [tile.id, tile.position] as const) : []);
      const moves = next.map((tile) => stood.get(tile.id)).map((from, i) => (from && from.some((v, axis) => Math.abs(v - next[i].position[axis]) > 0.001) ? from : null));
      const at = clock();
      tiles = next;
      empties = blanks;
      atlas.clear();
      lighting.clear();
      freshLights = true;
      toAsk = true;
      if (mesh) {
        group.remove(mesh);
        mesh.dispose();
        cardBox.dispose();
      }
      const places: readonly SculpturePlace[] = [...next, ...blanks];
      cardWidth = places.length > 0 ? places.reduce((sum, place) => sum + place.width, 0) / places.length : 0.3;
      uniforms.uNear.value = THREE.MathUtils.clamp(cardWidth / 0.3, 0.25, 1.1);
      const count = Math.max(1, places.length);
      mesh = new THREE.InstancedMesh(cardBox, material, count);
      mesh.count = places.length;
      mesh.frustumCulled = false;
      facts = new Float32Array(next.length * FACTS);
      const matrix = new THREE.Matrix4();
      const side = new THREE.Vector3();
      const up = new THREE.Vector3();
      const normal = new THREE.Vector3();
      places.forEach((place, index) => {
        normal.fromArray(place.normal).normalize();
        side.fromArray(place.tangent).normalize();
        up.crossVectors(normal, side).normalize();
        side.crossVectors(up, normal).normalize();
        if (index < next.length) facts.set([...place.position, normal.x, normal.y, normal.z, side.x, side.y, side.z, place.width, place.height, place.part === "O" ? 1 : 0], index * FACTS);
        matrix.makeBasis(side.multiplyScalar(place.width), up.multiplyScalar(place.height), normal);
        matrix.setPosition(place.position[0], place.position[1], place.position[2]);
        mesh!.setMatrixAt(index, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      const make = (name: string, fillWith: (index: number) => readonly number[]) => {
        const data = new Float32Array(count * 4);
        for (let i = 0; i < places.length; i += 1) data.set(fillWith(i), i * 4);
        const attribute = new THREE.InstancedBufferAttribute(data, 4);
        cardBox.setAttribute(name, attribute);
        attributes[name] = attribute;
      };
      const isWord = (i: number) => i < next.length;
      const status = (i: number) => (isWord(i) ? STATUS_NUMBER[next[i].status] ?? 0 : 0);
      const eyeDistance = (i: number) => Math.min(1, Math.hypot(places[i].position[0] - eyeCentre.x, places[i].position[1] - eyeCentre.y) / 2.1);
      // Its word: none drawn yet; and the places no word has are after the words.
      make("aUv", (i) => [0, 0, -1, isWord(i) ? 0 : 1]);
      make("aState", (i) => [status(i), status(i), 1, 0]);
      make("aTimes", () => [-1, -1, -1, 0]);
      make("aFrom", (i) => (moves[i] ? [...moves[i], at] : [0, 0, 0, -1]));
      // The cyclone: where each card rides, and when it leaves the wind (the outside of her first, the eye last).
      make("aOrbit", (i) => [noise(i, 1) * Math.PI * 2, noise(i, 2), (noise(i, 3) - 0.5) * 1.5, (noise(i, 4) < 0.5 ? -1 : 1) * (2 + noise(i, 5) * 4)]);
      const condense = next.map((_, i) => 0.3 + (1 - eyeDistance(i)) * 0.42 + noise(i, 6) * 0.06);
      // Its index; its distance from the eye; when it leaves the cyclone; which part of her it is.
      make("aMeta", (i) => [i, eyeDistance(i), condense[i] ?? 0, PART_NUMBER[places[i].part]]);
      // When it was saved (0 the first, 1 the last: the growth timeline), due today, drawn round, how well it is remembered.
      make("aExtra", () => [0, 0, 0, 0]);
      landings = condense.map((value) => value + 0.2).sort((a, b) => a - b);

      // Where the words of a group lie together, its name floats outside the middle of its run on her body.
      const runs = new Map<string, { round: number; normal: THREE.Vector3; count: number }>();
      if (banded) {
        for (const tile of next) {
          if (tile.part !== "U") continue;
          const run = runs.get(tile.group) ?? { round: 0, normal: new THREE.Vector3(), count: 0 };
          // How far round the C, from the middle of its opening.
          run.round += (Math.atan2(tile.position[1], tile.position[0]) + Math.PI * 2) % (Math.PI * 2);
          run.normal.add(new THREE.Vector3().fromArray(tile.normal));
          run.count += 1;
          runs.set(tile.group, run);
        }
      }
      anchors = [...runs.entries()]
        .filter(([, run]) => run.count >= 4)
        .map(([key, run]) => {
          const round = run.round / run.count;
          const off = SHELL_RADIUS + 0.62;
          return { key, position: new THREE.Vector3(Math.cos(round) * off, Math.sin(round) * off, 0.35), normal: run.normal.normalize() };
        });

      group.add(mesh);
      clearLinks();
      // Re-laid under a lock-on: back to the wide view, so locking on again starts from it.
      if (selected !== null && lockedFrom) {
        target = { ...lockedFrom.view };
        focusTarget.copy(lockedFrom.focus);
        lockedFrom = null;
      }
      letGo();
      // Another card may have its number now.
      uniforms.uWas.value = -1;
      invalidate(moves.some(Boolean) ? 950 : 0);
      return true;
    },
    setLights(lights) {
      const attribute = attributes.aExtra;
      if (!attribute) return;
      if (freshLights || options.reducedMotion) {
        freshLights = false;
        writeAll("light", lights, 0);
        return invalidate();
      }
      const now = performance.now();
      for (let i = 0; i < tiles.length; i += 1) {
        const from = attribute.getComponent(i, 3);
        const to = lights[i] ?? 0;
        if (Math.abs((lighting.get(i)?.to ?? from) - to) < 0.004) continue;
        lighting.set(i, { from, to, at: now });
      }
      if (lighting.size > 0) invalidate();
    },
    setMatch(match, filtering) {
      writeAll("match", match, 1);
      filterTarget = filtering ? 1 : 0;
      invalidate(400);
    },
    setSelected(index) {
      const tile = index === null ? null : tiles[index];
      // Whatever else is moving: the page was busy showing the word's card, and a third of the way went in one frame.
      lastFrame = performance.now();
      if (!tile || index === null) {
        if (selected !== null) {
          // Let go: back to where the reader was looking from before the lock.
          if (lockedFrom) {
            target = { ...lockedFrom.view };
            focusTarget.copy(lockedFrom.focus);
          }
          lockedFrom = null;
        }
        letGo();
        writeAll("link", null, 0);
        clearLinks();
        invalidate(500);
        return;
      }
      if (selected === null) lockedFrom = { view: { ...target }, focus: focusTarget.clone() };
      if (selected !== index) letGo();
      selected = index;
      toAsk = true;
      uniforms.uSelected.value = index;
      uniforms.uSelectAt.value = clock();
      uniforms.uSelPos.value.fromArray(tile.position);
      partTarget = 1;

      // Turn her so the card faces the viewer (most of the way), and close in on it.
      const n = new THREE.Vector3().fromArray(tile.normal).normalize();
      const pitch = Math.atan2(n.y, n.z);
      const yaw = Math.atan2(-n.x, Math.hypot(n.y, n.z));
      const base = lockedFrom?.view ?? target;
      const lift = 0.16 * uniforms.uNear.value;
      target = {
        yaw: THREE.MathUtils.clamp(base.yaw + (THREE.MathUtils.clamp(yaw, -YAW_LIMIT, YAW_LIMIT) - base.yaw) * 0.8, -YAW_LIMIT, YAW_LIMIT),
        pitch: THREE.MathUtils.clamp(base.pitch + (THREE.MathUtils.clamp(pitch, -PITCH_LIMIT, PITCH_LIMIT) - base.pitch) * 0.8, -PITCH_LIMIT, PITCH_LIMIT),
        // As close as its word is easily read, and no further away than the reader had come.
        zoom: Math.min(zoomMost(), Math.max(base.zoom, LOCK_ZOOM, LOCK_WIDTH[phone ? 0 : 1] / (tile.width * unitWith(inset)))),
      };
      focusTarget.fromArray(tile.position).addScaledVector(n, lift);
      if (options.reducedMotion) {
        view = { ...target };
        focus.copy(focusTarget);
      }

      // Lines to the rest of its group, nearest first.
      const from = new THREE.Vector3().fromArray(tile.position).addScaledVector(n, lift);
      const others = tiles
        .map((other, i) => ({ i, d: i === index || other.group !== tile.group ? Infinity : Math.hypot(other.position[0] - tile.position[0], other.position[1] - tile.position[1], other.position[2] - tile.position[2]) }))
        .filter((entry) => Number.isFinite(entry.d))
        .sort((a, b) => a.d - b.d)
        .slice(0, tile.group.startsWith("c:") ? MAX_LINKS : MAX_KIND_LINKS);
      // Each from the edge of its card: from its middle, they crossed its face, and hid the word (2026-12-31).
      const side = new THREE.Vector3().fromArray(tile.tangent).normalize();
      const up = n.clone().cross(side);
      const linked = new Float32Array(tiles.length);
      const lines = others.flatMap((entry) => {
        const other = tiles[entry.i];
        linked[entry.i] = 1;
        const facing = new THREE.Vector3().fromArray(other.normal);
        const end = new THREE.Vector3().fromArray(other.position);
        // Where it stands now: it has made room, too.
        const moved = stepAside(end.x, end.y, end.z, facing.x, facing.y, facing.z, uniforms.uSelPos.value, uniforms.uNear.value, room);
        end.add(moved).addScaledVector(facing, 0.03);
        const way = end.clone().sub(from);
        const across = way.dot(side);
        const over = way.dot(up);
        const reach = Math.max(Math.abs(across) / (tile.width * 0.55), Math.abs(over) / (tile.height * 0.6));
        // Straight behind it: no line of that one can be seen.
        if (reach <= 1) return [];
        return [{ start: from.clone().addScaledVector(side, across / reach).addScaledVector(up, over / reach), end, delay: Math.min(0.6, entry.d * 0.14) }];
      });
      const positions = new Float32Array(lines.flatMap(({ start, end }) => [...start.toArray(), ...end.toArray()]));
      const along = new Float32Array(lines.flatMap(() => [0, 1]));
      const delays = new Float32Array(lines.flatMap(({ delay }) => [delay, delay]));
      writeAll("link", linked, 0);
      linkGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      linkGeometry.setAttribute("aT", new THREE.BufferAttribute(along, 1));
      linkGeometry.setAttribute("aDelay", new THREE.BufferAttribute(delays, 1));
      linkGeometry.computeBoundingSphere();
      linkUniforms.uLinkAt.value = clock() + (options.reducedMotion ? -10 : 0.22);
      links.visible = lines.length > 0;
      uniforms.uLinkOn.value = 1;
      invalidate(options.reducedMotion ? 0 : 3800);
    },
    setPending(pending) {
      writeAll("pending", pending, 0);
      invalidate();
    },
    settle(index) {
      if (!tiles[index] || options.reducedMotion) return;
      write("born", index, clock());
      invalidate(750);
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
      group.rotation.set(view.pitch, view.yaw, 0, "YXZ");
      group.updateMatrixWorld();
      fit();
      composer.render();
      // The words that will be read are drawn while the core gathers: it is her own words the wind carries.
      askForWords();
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
        return Math.hypot(tile.position[0] - eyeCentre.x, tile.position[1] - eyeCentre.y) * 0.45;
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
        x: THREE.MathUtils.clamp((point.x - eye.x) / (wide * 0.45), -1, 1),
        y: THREE.MathUtils.clamp((point.y - eye.y) / (high * 0.45), -1, 1),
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
          x: THREE.MathUtils.clamp((mic.x - eye.x) / (wide * 0.45), -1, 1),
          y: THREE.MathUtils.clamp((mic.y - eye.y) / (high * 0.45), -1, 1),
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
      // The word locked onto stays the size it is.
      if (selected !== null) target = { ...target, zoom: THREE.MathUtils.clamp((target.zoom * unitWith(inset)) / unitWith(next), ZOOM_MIN, ZOOM_MOST) };
      inset = next;
      toAsk = true;
      invalidate(300);
    },
    setExtras(due, rank) {
      writeAll("due", due, 0);
      writeAll("rank", rank, 0);
      invalidate();
    },
    setGrowth(value) {
      uniforms.uGrowth.value = THREE.MathUtils.clamp(value, 0, 1);
      glance();
    },
    setLassoed(flags) {
      writeAll("lassoed", flags, 0);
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
      lookOver();
      return tiles.map((_, i) => {
        see(i);
        return { x: seen.x, y: seen.y, facing: seen.facing > 0.05 };
      });
    },
    pick(x, y) {
      lookOver();
      /* The card the finger is on: how far outside each it is, sideways and up and down
         the card itself, so the end of a wide one is still that one. Between two, the nearer. */
      let best: number | null = null;
      let least = 22;
      for (let i = 0; i < tiles.length; i += 1) {
        see(i, i === selected ? 0.16 * uniforms.uNear.value : 0);
        if (seen.facing < 0.08) continue;
        const dx = x - seen.x, dy = y - seen.y;
        const across = Math.hypot(seen.ax, seen.ay) || 0.001, down = Math.hypot(seen.bx, seen.by) || 0.001;
        const along = Math.abs(dx * seen.ax + dy * seen.ay) / across, up = Math.abs(dx * seen.bx + dy * seen.by) / down;
        const outside = Math.hypot(Math.max(0, along - across), Math.max(0, up - down));
        // On two at once (one behind the other): the one whose middle is nearer.
        const distance = outside + Math.hypot(dx, dy) * 0.02;
        if (distance < least) {
          least = distance;
          best = i;
        }
      }
      return best;
    },
    project(index) {
      if (!tiles[index]) return null;
      lookOver();
      see(index);
      return { x: seen.x, y: seen.y };
    },
    rotateBy(dx, dy) {
      // Close up, the same drag turns her less: what is under the finger keeps up with it.
      const slower = Math.pow(target.zoom, 0.75);
      target = {
        ...target,
        yaw: THREE.MathUtils.clamp(target.yaw + (dx * 0.0085) / slower, -YAW_LIMIT, YAW_LIMIT),
        pitch: THREE.MathUtils.clamp(target.pitch + (dy * 0.0065) / slower, -PITCH_LIMIT, PITCH_LIMIT),
      };
      invalidate();
    },
    panBy(dx, dy) {
      if (selected !== null) return;
      const pixels = unit * target.zoom;
      moved.set(-dx / pixels, dy / pixels, 0).applyEuler(facingBack());
      focusTarget.add(moved);
      keepOnHer(focusTarget, target.zoom);
      invalidate();
    },
    zoomBy(factor, about) {
      const zoom = THREE.MathUtils.clamp(target.zoom * factor, ZOOM_MIN, zoomMost());
      if (selected === null) {
        // What is under the fingers stays under them.
        if (about && zoom > ZOOM_MIN) {
          const pixels = unit * target.zoom;
          const kept = 1 - target.zoom / zoom;
          moved.set(((about.x - wide / 2) / pixels) * kept, (-(about.y - (high - given) / 2) / pixels) * kept, 0).applyEuler(facingBack());
          focusTarget.add(moved);
        }
        keepOnHer(focusTarget, zoom);
      }
      target = { ...target, zoom };
      invalidate();
    },
    near: () => selected === null && target.zoom >= PAN_ZOOM,
    view() {
      const at = lockedFrom?.focus ?? focusTarget;
      return { ...(lockedFrom?.view ?? target), ...(at.lengthSq() > 0.0001 ? { at: [at.x, at.y, at.z] as [number, number, number] } : {}) };
    },
    setView(next, immediately = false) {
      target = {
        yaw: THREE.MathUtils.clamp(next.yaw, -YAW_LIMIT, YAW_LIMIT),
        pitch: THREE.MathUtils.clamp(next.pitch, -PITCH_LIMIT, PITCH_LIMIT),
        zoom: THREE.MathUtils.clamp(next.zoom, ZOOM_MIN, zoomMost()),
      };
      lockedFrom = null;
      focusTarget.set(...(next.at ?? [0, 0, 0]));
      keepOnHer(focusTarget, target.zoom);
      if (immediately) {
        view = { ...target };
        focus.copy(focusTarget);
      }
      toAsk = true;
      invalidate();
    },
    resize() {
      wide = canvas.clientWidth || 1;
      high = canvas.clientHeight || 1;
      renderer.setSize(wide, high, false);
      composer.setSize(wide, high);
      bloom.resolution.set(wide, high);
      toAsk = true;
      invalidate();
    },
    dispose() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      canvas.removeEventListener("webglcontextlost", onLost);
      mesh?.dispose();
      cardBox.dispose();
      material.dispose();
      atlas.dispose();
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
