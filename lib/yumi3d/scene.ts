import * as THREE from "three";
import type { MouthBeat } from "@/lib/shop/petMouth";

import type { ShopSlot, YumiOutfit } from "@/lib/shop/catalog";
import { isLittleOne } from "@/lib/shop/companionCollection";

import { EYE_RADIUS, SHELL_RADIUS, TUBE_RADIUS } from "./anatomy";
import { ARM_ROOT, EYE_REST, buildYumiActor } from "./actor";
import { only, onlyDrawn } from "./drawTogether";
import { drawOnceEach, inTurn, neverDrawn, oneOfEach, rememberDrawn } from "./evolution/warm";
import { nextTask } from "./prepareWhenIdle";
import { createDressScan, type DressScanPhase } from "./dressScan";
import { createYumiGround, type YumiGround } from "./ground";
import { ALL_AT_ONCE, buildEarmuffsPiece, createOutfitRig, LITTLE_ONES_NEXT } from "./outfit";
import type { PieceSound } from "./livingPieces";
import { ROTATION_CRUISE_SPEED, createYumiRotation } from "./rotation";
import { skinsFor } from "./skin/baked";
import { loadSouls, loadTogether } from "./souls/registry";
import { soulWorld } from "./souls/world";
import { createPace } from "./pace";
import { coating } from "./realism";
import { patiently, type Making } from "./realism/making";
import { picturesFor } from "./realism/woollens";
import { IN_MIRROR, ON_FLOOR, programByProgram } from "./realism/layers";
import type { Room } from "./realism/light";
import { spinning } from "./realism/yarn";
import type { Ripe } from "./ripe";
import type { Mood, PetMove } from "./souls/moves";
import type { Show } from "./souls/shows";
import { createSpinBlur, likeTheCanvas } from "./spinBlur";
import { drawFormShadow } from "./formShadow";

/* =========================================================
   Yumi, in three dimensions

   One scene, three consumers: the opening film, the Standard Mode home
   stage, and the landing hero. They differ only in which of the setters
   below they drive each frame, which is why the geometry, the materials,
   the rubber-band spring and the blink live here rather than in any of
   them.

   Nothing in this file imports React, touches the DOM beyond the canvas it
   is handed, or knows what a route is. `three` is imported statically here
   and this module is only ever reached through a dynamic import, so the
   engine stays in its own chunk and off the first load.
   ========================================================= */

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const REST_LENGTH = EYE_REST.clone().sub(ARM_ROOT).length();

/**
 * How far the eye can be pulled, as a multiple of the arm at rest.
 *
 * Past this the band does not stretch further — it resists. A rubber band
 * that extends without limit reads as a bug the first time somebody drags
 * to the edge of the screen and keeps going.
 */
const MAX_STRETCH = 1.85;
const MAX_PULL = REST_LENGTH * MAX_STRETCH;

/** Where the model sits when nothing is happening. */
export const MODEL_REST_Y = 0.45;

/** Critically-ish damped: it returns fast and overshoots once, barely. */
const STIFFNESS = 380;
const DAMPING = 20;

/** One frame of the opening film. Every field is 0..1 unless noted. */
export type YumiFilmFrame = {
  /** Shell/arm/seam opacity. The eye is deliberately not included. */
  actor: number;
  /** Vertical offset in world units, for the arrival's damped overshoot. */
  actorY: number;
  actorScale: number;
  /** Drives the lights and the eye's own glow. */
  light: number;
  glow: number;
  /** 0 open, 1 shut — the film's own sense, inverted from `blink` below. */
  blink: number;
  /** Null once the lockup has landed and she should hold still. */
  look: { x: number; y: number } | null;
};

/* How long she may be dressed for before the page gets a frame in (setOutfit). */
const DRESSING_SLICE_MS = 6;
/* The page's own time after each pipeline the driver made for something new on her (drawnFirst). */
const FIRST_DRAW_REST_MS = 20;
/* A phone slower than this at them meets the rest as it is shown. */
const FIRST_DRAWS_MS = 6000;
/* How long after she is there, and then how often, it is asked whether anything of hers is still being made (readyToTurn). */
const TURN_AFTER_MS = 500;

export type YumiSceneOptions = {
  /** Called once the eye has been pulled past the opening threshold. */
  onPullOpen?: () => void;
  /** Called on a tap that was not a drag, with the piece of hers under it: null for her shell, her eye, what her eye wears, or beside her. */
  onTap?: (piece?: string | null) => void;
  /** A finger has come onto a piece she wears: the sound it makes (livingPieces.ts). */
  onPieceTouch?: (sound: PieceSound) => void;
  /** Two of her pieces that know each other have begun what they do together (souls/friends.ts). Without this they never do: it is for where she is drawn large. */
  onFriends?: (id: string) => void;
  /**
   * Called at the far end of a lunge, when the eye has reached the cookie.
   * This is the moment the bite happens; the snap back is the follow through.
   */
  onLungeArrive?: () => void;
  /** Called once the eye is home again and the band is at rest. */
  onLungeEnd?: () => void;
  /** Skips the idle blink and damps the spring hard. */
  reducedMotion?: boolean;
  /** Home: free 360-degree turns that settle into a continuous slow orbit. */
  continuousRotation?: boolean;
  /**
   * The shop's stand: every drag turns her, nothing pulls her eye, and a
   * flick comes to rest instead of settling into an orbit — she is being
   * looked at, not played with.
   */
  inspect?: boolean;
  /** Cap on device pixels per CSS pixel. The shop's large stand draws at 1.5. */
  maxPixelRatio?: number;
  /**
   * The homes, where she is drawn on every frame with all she owns on her: a
   * device that cannot keep up gives a little of her sharpness, not her
   * frames (pace.ts).
   */
  keepUp?: boolean;
  /**
   * The canvas sits in the page and its caller reports size changes (by
   * resize()). Its bounds are then read on resize and on input, not on every
   * frame: a layout read per frame is a forced layout per frame whenever
   * anything else on the page has just changed.
   */
  embedded?: boolean;
  /**
   * Put her exactly where setScreenAnchor says, every frame, rather than
   * easing toward it. For a caller that already moves her on a timeline of
   * its own (the landing page's film): easing on top of eased motion leaves
   * her trailing the scenery she is meant to be part of.
   */
  exactAnchor?: boolean;
  /**
   * The shop's stand: a piece put on comes on under a ring of light that
   * passes over it, the old one cut away where the ring is (dressScan.ts;
   * Chi, 2026-12-07). Not under reduced motion. `onDressScan` hears each
   * phase: the ring fired from the pad, its sweep (and for how long), the
   * piece on, the ring home in the pad.
   */
  dressScan?: boolean;
  onDressScan?: (phase: DressScanPhase, seconds: number) => void;
};

/** The stand's set views. */
/** Where a show is to be seen, in the canvas's px: its middle, and half the room there is. */
export type ShowRoom = { x: number; y: number; w: number; h: number };
type At = { x: number; y: number };
/** A show as the page's light sees it (components/family/show/), in the window's CSS px. */
export type ShowSight = {
  show: Show;
  /** Seconds into it (souls/shows.ts, TIMES). */
  s: number;
  /** How far the camera has come for it, 0..1. */
  on: number;
  waiting: boolean;
  /** Seconds it has waited for the reader, and when in that they came, or -1. */
  waited: number;
  touchedAt: number;
  touching: boolean;
  /** At rest in its place: its middle, and half of it across and up. */
  middle: At;
  w: number;
  h: number;
  /** Where its middle and its feet are this moment. */
  now: At;
  foot: At;
  /** The end of what it holds out, and the other; null for one with nothing to hold out. */
  hand: At | null;
  far: At | null;
  /** Its head and how big that is; its mouth. */
  head: At & { r: number };
  mouth: At;
  /** Her ring: its middle, its radius, and how far round it is turned (1 from the front). */
  her: At & { r: number; squeeze: number };
};

export type YumiView = "front" | "three-quarter" | "side" | "back";

/** The set views, as turns of the whole of her. */
const VIEW_EULER: Record<YumiView, THREE.Euler> = {
  front: new THREE.Euler(0, 0, 0),
  "three-quarter": new THREE.Euler(0.12, -0.42, 0, "YXZ"),
  side: new THREE.Euler(0, -Math.PI / 2, 0),
  back: new THREE.Euler(0, Math.PI, 0),
};

/** Where one of Yumi's two halves is, relative to where it sits in her. */
export type YumiPartPose = {
  /** World units, in the plane of the shell. */
  x: number;
  y: number;
  /** Radians, about the axis facing the camera. */
  rotation: number;
};

/**
 * YU and MI, posed apart: the landing page's origin story.
 *
 * Yumi is two things that met at exactly the right angle. YU is the shell —
 * the open C, which turned a quarter is a U — and MI is the band and the
 * eye, which stood upright is an i with its dot. Apart, each takes its own
 * pose; with both at zero they are Yumi, and the scene is exactly what it
 * is without this.
 */
export type YumiParts = { yu: YumiPartPose; mi: YumiPartPose };

export type { YumiGround } from "./ground";

export type YumiSceneHandle = {
  /** Her photo, on a phone that draws no 3D (lib/home/stillYumi.ts): placed and tapped as she is, with nothing to build or compile. */
  still?: true;
  /**
   * Advance the simulation and draw. Call from one rAF loop. `draw: false`
   * advances her exactly as a drawn frame would (blinks, turns, a reach,
   * her place easing) and leaves the canvas as it is: for a frame in which
   * nothing of her can be seen (scrolled away, under an opaque sheet), so
   * that when she is seen again she is where she would have been.
   */
  frame(nowMs: number, draw?: boolean, resting?: boolean): void;
  /**
   * Whether nothing about her needs more than thirty frames a second (Chi,
   * 2026-12-20: 靜止時每秒畫 30 張): not held, flicked, reaching, flying,
   * easing to a new place or a set view, listening, nor a little one of
   * hers performing. Her breath, a blink, the slow cruise and the floor's
   * rings are all that move then; so they are while she is being dressed,
   * when what is made for her needs the time those frames would take
   * (2026-12-28). A caller that draws her less often while this is true says
   * so to `frame` (`resting`), so that the gaps are not taken for a device
   * that cannot keep up (pace.ts).
   */
  resting?(): boolean;
  /**
   * Whether the canvas is measured on resize() and on input only (as the
   * `embedded` option), or on every frame. For a caller that takes a parked
   * scene and knows its canvas only changes size with the window.
   */
  setEmbedded?(embedded: boolean): void;
  /**
   * Resolves once her shaders are compiled. Without it the first frame
   * compiles them all on the main thread, which on the landing page was a
   * stall of several hundred milliseconds in the middle of a scroll. Where
   * the browser can compile in parallel this does not block at all.
   */
  ready?(): Promise<void>;
  resize(): void;
  dispose(): void;

  /**
   * Hand the scene a film frame to obey, or null to return it to the live
   * interactive state. While a frame is set, pointer input is ignored.
   */
  setFilm(frame: YumiFilmFrame | null): void;

  /** 0 .. 1. Lifts and shrinks her so a panel can have the lower half. */
  setFocusLevel(level: number): void;

  /** Ease automatic rotation to rest during search, navigation or a sheet. */
  setRotationPaused?(paused: boolean): void;
  /**
   * Change the lighting without rebuilding the model or its orientation.
   * `immediate` lands it on this frame: a home taking her over behind the
   * mode veil must not be seen re-lighting her once the veil lifts.
   */
  setCosmicLevel?(level: number, immediate?: boolean): void;
  /** A cached scene has moved between viewport and deck coordinates. */
  resetScreenAnchor?(): void;

  /**
   * Put her at a point on screen, at a given on-screen radius.
   *
   * The canvas is one fixed full-viewport surface and she is placed within
   * it, rather than living in a canvas of her own inside the page. That is
   * what lets her sit small in the home stage, scroll with it, and then fly
   * out to the middle of the viewport at full size for the ring without a
   * second WebGL context or a handoff between two of her.
   *
   * Both values are CSS pixels relative to the canvas. `radiusPx` is the
   * radius of the shell, so the caller sizes her the way it would size an
   * avatar, with no knowledge of the camera.
   */
  setScreenAnchor(xPx: number, yPx: number, radiusPx: number): void;

  /** A gentle look toward a cookie, independent of the eye-pull gesture. */
  setGaze?(x: number, y: number): void;
  /**
   * The shop's stand, with a pupil or an iris on: she looks at the pointer
   * (a hovering mouse; a finger is followed through pointerMove), and back
   * at you once it has gone (null). Chi, 2026-12-09: 眼睛跟著你看.
   */
  lookAt?(clientX: number | null, clientY?: number): void;
  /**
   * While a microphone listens, its level (0–1); null when none does. Her
   * pupil opens with the voice and settles after it (Chi, 2026-11-27).
   */
  setListening?(level: number | null): void;
  /** Earmuffs on while the page has no microphone (lib/voice/signal.ts). */
  setEarmuffs?(on: boolean): void;
  setNavigationLean?(radians: number): void;

  /** What she has on (lib/shop/catalog.ts). An empty outfit is Yumi as she ships. */
  setOutfit?(outfit: YumiOutfit): void;
  /**
   * Resolves once every piece of the outfit last set has compiled and is
   * drawn. A piece is hidden while it compiles, so a picture taken before
   * this would show her half dressed (lib/hello/poster.ts).
   */
  outfitReady?(): Promise<void>;
  /**
   * Pose YU and MI apart, or null to make her one again. While parts are
   * set, pointer input is ignored and the outfit is hidden: a hat belongs on
   * Yumi, not on half of her.
   */
  setParts?(parts: YumiParts | null): void;
  /** Turn to a set view: eased, or at once. */
  setView?(view: YumiView, immediate?: boolean): void;
  /**
   * The floor under her (Chi, 2026-11-21): her shadow on the paper in
   * Standard, her reflection in the obsidian in Cosmic, or null for none.
   * Set once and again only when it changes; the scene keeps it. Not drawn
   * during the film or while YU and MI are apart.
   */
  setGround?(ground: YumiGround | null): void;
  /** A ripple across her floor from this point (canvas CSS px); a touch on
      her makes one of its own. */
  rippleAt?(xPx: number, strength?: number): void;
  /** The endless floor's height and slope under a point of her floor line
      (canvas CSS px), for a key that floats on it; null while it is still. */
  floorWaveAt?(xPx: number): { height: number; slope: number } | null;
  /**
   * A still stand that comes back to a view (the Cosmic home, Chi,
   * 2026-11-12: "停止操作後緩慢歸正"). No cruise between drags; once a
   * release has settled and nothing has touched her for `afterMs`, she
   * turns the shortest way back to `view` over `seconds`. A touch cancels a
   * return under way. null gives the cruise back, for the Standard home
   * that shares this scene.
   *
   * Those beside her are arranged for that view, not for the front; `room`,
   * how much of the canvas there is to either side of her in her shell's
   * radii, makes a crowd too wide for it smaller (crowd.ts).
   */
  setRest?(rest: { view: YumiView; afterMs: number; seconds: number; room?: number } | null): void;
  /** While held, no return starts and one under way stops where it is
      (the orbit of six is open, the search has the focus). */
  holdRest?(held: boolean): void;
  /** Turn her as a drag of that many pixels would, for the arrow keys. */
  rotateBy?(dxPx: number, dyPx: number): void;

  pointerDown(clientX: number, clientY: number): void;
  pointerMove(clientX: number, clientY: number): void;
  pointerUp(): void;
  /** Release a cancelled gesture without selecting or opening navigation. */
  pointerCancel?(): void;

  /**
   * Shoot the eye out at a point on screen and snap it back — the whole
   * reach, grab and return, on the same band the reader pulls.
   *
   * Ignored while the reader has hold of the eye, while the film is playing,
   * and while a lunge is already out: she reaches for one cookie at a time.
   * Returns whether the lunge was accepted.
   */
  lungeAt(clientX: number, clientY: number): boolean;

  /** True while a lunge is out or returning. */
  isLunging(): boolean;

  /** The eye's centre in CSS pixels within the canvas, for the ring. */
  eyeScreenPosition(): { x: number; y: number };

  /**
   * Come up close to one piece she wears (Chi, 2026-12-10: 首頁點一下飾品，
   * 鏡頭推近到牠面前), or back to all of her (null). `x`, `y` and `r` say
   * where the piece goes and how big half of it is, in canvas CSS px. The
   * anchor still says where she rests, and is where she returns to. False if
   * she does not wear it. `exact`: that size whatever its depth; without it
   * what hangs far in front of her comes out smaller.
   */
  lookClosely?(piece: { id: string; x: number; y: number; r: number; exact?: boolean } | null, immediate?: boolean): boolean;
  /** The piece under a point of the window, or just beside it; null on her body, her eye or nothing. */
  pieceUnder?(clientX: number, clientY: number): string | null;
  /**
   * One of her little ones (a companion or a hatchling) under exactly that
   * point, not beside it: what a capsule floating over it gives way to
   * (Chi, 2026-12-13: 點寵物時優先算點到寵物).
   */
  petUnder?(clientX: number, clientY: number): string | null;
  /** How close the camera is: 0 all of her .. 1 in front of the piece. */
  closeness?(): number;
  /** Turns the piece under a drag while the camera is close to it. */
  turnClose?(dxPx: number, dyPx: number): void;
  /** A piece touched by name: it wakes, and is glad of it. */
  stirPiece?(id: string, strength?: number): void;
  /** A syllable said by a piece she wears (lib/shop/petSpeech.ts): its body bounces, its mouth says it; null, the voice stopped. */
  speakPiece?(id: string, strength: number, mouth?: MouthBeat | null): void;
  /** The piece waiting for the reader's answer to its word: awake, no nap, until null. */
  attendPiece?(id: string | null): void;
  /**
   * A little one greets the reader before it talks (Chi, 2026-12-13): a hop,
   * and its form's own gesture (a knight salutes, a guardian opens its wings).
   */
  greetPiece?(id: string): void;
  /** One of her little ones does a move (souls/moves.ts), `after` so many seconds; false if she does not wear it (Chi, 2026-12-31: 默契). */
  performPiece?(id: string, move: PetMove, after?: number): boolean;
  /**
   * One of the bond's seven played out by the one the camera is close to
   * (souls/shows.ts; Chi, 2027-01-01): it comes to a place of its own in
   * front of her and the camera goes back until all of it is in `room`, in
   * the canvas's px. False if it cannot: asked for a hop instead, perhaps.
   */
  playShow?(id: string, show: Show, room: ShowRoom): boolean;
  /** The reader's hand in it, where a show waits for that (`lift` -1..1; null, let go), or the end of it. */
  guideShow?(id: string, what: { lift?: number | null; end?: boolean }): void;
  /** Where everything of a show is in the window this moment, for the light drawn round it; null when it is over. */
  showSight?(id: string): ShowSight | null;
  /** One of them is performing, all over the screen: nothing of the page under it need follow her. */
  performing?(): boolean;
  /** What each little one has until it is helped (今天的小狀況), by what it is. */
  setMoods?(moods: Readonly<Record<string, Mood>>): void;
  /** A hand on one of them (摸摸牠): how much it likes the place, 0 when the hand is gone, and where that is from the middle of its head, in its radius. */
  strokePiece?(id: string, k: number, u?: number, v?: number): void;
  /**
   * Those ready to evolve (ripe.ts; Chi, 2026-12-15: 點牠才進化): worn, each
   * trembles in the form it has, its element's light gathering at its feet.
   */
  setRipe?(ripe: readonly Ripe[]): void;
  /** Puts on at once whoever has grown since they were put on; resolved when they are whole and compiled. */
  catchUp?(): Promise<void>;
  /**
   * Every program made so far is kept for as long as she is. three.js lets
   * one go with the last material that used it, and Safari, which keeps none
   * of its own, then makes it again on the spot: a third of a second and
   * more each time a form is put back on (the landing, where all five are
   * tried one after another; Chi, 2026-12-26).
   */
  holdPrograms?(): void;
  /** Wholly under something else (an evolution's studio): she lives on and is not drawn. */
  setCovered?(covered: boolean): void;
  /** While she is covered: what she has put on is drawn once, a material at a time, so nothing waits for it when she is seen (evolution/warm.ts). */
  drawAhead?(): Promise<void>;
  /**
   * Has the driver compile the programs of a form she does not wear yet, a
   * material a task (evolution/prepare.ts). Nothing is drawn.
   */
  compileAhead?(form: THREE.Object3D): Promise<void>;
  /**
   * A form she does not wear, made ready to be put on in one go: its programs
   * compiled and each drawn once, out of sight, one at a time with the page's
   * own frames in between. For the landing, whose five forms are changed into
   * where it stands. `stop` ends it early (a finger, or one of them asked
   * for): resolved to false, and asked again it goes on from there.
   */
  meetForm?(form: THREE.Object3D, stop: () => boolean): Promise<boolean>;
  /**
   * A form of a little one as a shadow, a picture's URL, or null (Chi,
   * 2026-12-13: 下一形態剪影; formShadow.ts). Drawn with this renderer
   * between frames, once a visit for each.
   */
  formShadow?(id: string, stage: number): string | null;
  /**
   * Where a little one she wears speaks from, in the window's CSS px: its
   * mouth (`x`, `y`), or its top for one without, and its head's middle
   * and radius (`hx`, `hy`, `r`); null if she does not wear it (the
   * close-up's bubble, Chi 2026-12-13: 對話泡泡從嘴巴出來).
   */
  mouthOf?(id: string): { x: number; y: number; hx: number; hy: number; r: number } | null;
  /** True once a piece she has on is to be seen: one just put on is made ready first, out of sight. */
  pieceDrawn?(id: string): boolean;

  /**
   * A piece standing beside her on her floor (Chi, 2026-12-11: 3D 蛋站在 Yumi
   * 旁): the egg, once it has had its words. `x` is where its middle is, to
   * her right, and `size` how tall it is, both in her radii; it stands on the
   * floor line (setGround), upright however she is turned, in her light and
   * in her mirror. `shown` false keeps it built and hides it. null takes it
   * away.
   */
  setBeside?(beside: { id: string; x: number; size: number; shown: boolean } | null): void;
  /**
   * A finger on it: it is squashed and springs back, rings run out across
   * the floor from it, and it answers. Lighter than 0.8, a knock from
   * inside: squashed a little, in silence.
   */
  pressBeside?(strength?: number): void;
  /**
   * Where it is drawn now, in CSS px from her canvas's top left corner, and
   * the canvas (its tap target is laid over it, beside the canvas: the homes'
   * layers keep a fixed key from lining up); null while it is not drawn.
   */
  besideBox?(): { canvas: HTMLCanvasElement; left: number; top: number; width: number; height: number } | null;
  /** Where her little ones are this frame, in canvas CSS px: the letter capsules keep off them (lib/home/floorRipple.ts). */
  littleOnesAt?(): Array<{ x: number; y: number; halfWidth: number; halfHeight: number }>;

  getState(): {
    blink: number;
    stretch: number;
    pull: number;
    dragging: boolean;
    lunging: "out" | "hold" | "back" | null;
  };
};

export function makeStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  { softboxes = false }: { softboxes?: boolean } = {},
): THREE.Texture {
  /*
   * A painted environment rather than an HDR file: it is four gradients,
   * it costs no request, and the shell only ever shows a soft vertical
   * falloff and one key highlight anyway.
   *
   * `softboxes` hangs a photo studio's three panels in it as well (Chi,
   * 2026-11-22: 攝影棚軟箱光): a large key in front and up to her left, a
   * tall strip fill to her right, and a long rim panel behind and above
   * her, so lacquer and glass show the soft rectangles a product shot has
   * and her silhouette catches a rim. Roughness blurs their edges by itself
   * (PMREM). Her live scene uses it. The home's letter capsules keep the
   * plain studio: on beads that small the panels hardly show, and the larger
   * map cost them about a third more frame time (production A/B,
   * 2026-11-22). The shop's pictures, rendered once with the plain studio,
   * keep it plain until they are rendered again.
   */
  const width = softboxes ? 1024 : 512;
  const height = width / 2;
  const unit = width / 512;
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const ctx = source.getContext("2d")!;

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#ffffff");
  sky.addColorStop(0.55, "#e8e4db");
  sky.addColorStop(1, "#9a958c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const key = ctx.createRadialGradient(150 * unit, 70 * unit, 6 * unit, 150 * unit, 70 * unit, 110 * unit);
  key.addColorStop(0, "rgba(255,255,255,1)");
  key.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, width, height);

  if (softboxes) {
    /* An equirectangular map: x is the direction round her (0.75 of the
       width faces the camera, 0.25 is behind her), y is up to down. */
    const panel = (u: number, v: number, w: number, h: number, light: number) => {
      ctx.save();
      ctx.shadowColor = `rgba(255,255,255,${light})`;
      ctx.shadowBlur = 10 * unit;
      ctx.fillStyle = `rgba(255,255,255,${light})`;
      ctx.beginPath();
      const [x, y] = [(u * width) - (w * unit) / 2, (v * height) - (h * unit) / 2];
      if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w * unit, h * unit, 6 * unit);
      else ctx.rect(x, y, w * unit, h * unit);
      ctx.fill();
      ctx.restore();
    };
    panel(0.86, 0.29, 86, 56, 0.95);
    panel(0.59, 0.48, 22, 116, 0.6);
    panel(0.25, 0.22, 160, 22, 0.85);
  }

  const texture = new THREE.CanvasTexture(source);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const environment = pmrem.fromEquirectangular(texture).texture;
  pmrem.dispose();
  texture.dispose();

  return environment;
}

/**
 * The studio's light over `scene`, and how to take it down. It is a picture
 * in the graphics card's memory and nowhere else, so it is painted again when
 * the browser gives the canvas back: after the system had started the card
 * again, or a phone had taken back the memory of a page left in the
 * background, she stood there black (2026-12-27).
 */
export function hangStudioLight(renderer: THREE.WebGLRenderer, scene: THREE.Scene, options?: { softboxes?: boolean }): () => void {
  const paint = () => {
    scene.environment?.dispose();
    scene.environment = makeStudioEnvironment(renderer, options);
  };
  paint();
  // (After three.js's own listener, which has made its memory of the card new by then.)
  renderer.domElement.addEventListener("webglcontextrestored", paint);
  return () => {
    renderer.domElement.removeEventListener("webglcontextrestored", paint);
    scene.environment?.dispose();
  };
}

/**
 * A studio at night, for the games' stages in Yumi Cosmic (Chi, 2026-11-12:
 * Hangyumi and Wordvault, after Starweaver): the same painted environment
 * as by day, dark and tinted, with one soft lamp for her lacquer to catch.
 */
export function makeNightEnvironment(
  renderer: THREE.WebGLRenderer,
  tones: { top: string; middle: string; bottom: string; lamp: string },
): THREE.Texture {
  const source = document.createElement("canvas");
  source.width = 512;
  source.height = 256;
  const ctx = source.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, tones.top);
  sky.addColorStop(0.55, tones.middle);
  sky.addColorStop(1, tones.bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);
  const lamp = ctx.createRadialGradient(150, 70, 4, 150, 70, 100);
  lamp.addColorStop(0, tones.lamp);
  lamp.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, 512, 256);
  const texture = new THREE.CanvasTexture(source);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const environment = pmrem.fromEquirectangular(texture).texture;
  pmrem.dispose();
  texture.dispose();
  return environment;
}

/** A round soft glow, bright in the middle and gone at the edge: for light
    laid on a dark floor with additive blending. */
export function makeHaloTexture(): THREE.CanvasTexture {
  const paper = document.createElement("canvas");
  paper.width = paper.height = 256;
  const ctx = paper.getContext("2d")!;
  const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.35, "rgba(255,255,255,0.45)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(paper);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createYumiScene(
  canvas: HTMLCanvasElement,
  options: YumiSceneOptions = {},
): YumiSceneHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    // An old device, a blocked context, a headless harness. The caller keeps
    // whatever it was showing instead.
    return null;
  }

  const fullRatio = Math.min(window.devicePixelRatio || 1, options.maxPixelRatio ?? 2);
  renderer.setPixelRatio(fullRatio);
  /* A little less of it, only while a device cannot keep up (pace.ts). */
  const pace = createPace();
  /** Just before a draw, so a canvas made again is never seen empty. */
  const keepPace = () => {
    const ratio = pace.share === 1 ? fullRatio : Math.max(1, fullRatio * pace.share);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  };
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  programByProgram(renderer);
  /* Checking each shader's compile and link status asks the GPU and waits
     for the answer: a stall on every first draw. three.js advises turning it
     off in production; development keeps it, where a shader error matters. */
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 0.46, 0.1, 100);
  camera.position.set(0, 0, 19.5);
  camera.lookAt(0, 0, 0);

  const takeDownLight = hangStudioLight(renderer, scene, { softboxes: true });

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(3.4, 4.2, 5.0);
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.45);
  fillLight.position.set(-4.0, -1.4, 2.6);
  const rimLight = new THREE.DirectionalLight(0xffffff, 0.9);
  rimLight.position.set(-2.4, 2.0, -4.5);
  const ambient = new THREE.HemisphereLight(0xffffff, 0x6b6a64, 0.5);
  scene.add(keyLight, fillLight, rimLight, ambient);
  const LIGHT_REST = { key: 1.5, fill: 0.45, rim: 0.9, ambient: 0.5 };
  /* What her little ones' own light is worked out from (realism/light.ts), and the one camera that sees their shade on her floor. */
  const room: Room = scene.userData.room = {};
  camera.layers.enable(ON_FLOOR);

  // ------------------------------------------------- the character itself
  /* Built in actor.ts, which Hangyumi shares (its studio hangs the same
     three parts). Every name below is the one this file has always used. */
  const {
    model, yuGroup, miGroup, arm, eyeGroup, eyeBall, eyeHit, blinkPivot,
    lookGroup, pupil, shellMaterial, silverMaterial, eyeMaterial,
    pupilMaterial, bezelMaterial, highlightMaterial, accentMaterial, fadeMaterials,
  } = buildYumiActor();
  model.position.y = MODEL_REST_Y;
  scene.add(model);
  const ground = createYumiGround(renderer, scene, camera, model);
  /* A fast turn is drawn with a film camera's motion blur (spinBlur.ts). */
  const spinBlur = createSpinBlur(renderer);
  const lastTurn = model.quaternion.clone();

  /*
   * Something new on her, compiled and then drawn once out of sight, before
   * it is seen (evolution/warm.ts). A compiled program still has a pipeline
   * made for it in the driver at its first draw, 40 to 190 ms each, and a pet
   * brings a dozen: all in its first frame, they held the whole screen for
   * 1.4 to 2.9 s, the first time a device ever drew it (2026-12-26). One at a
   * time, with the page's own frames in between. A pipeline is made for what
   * is drawn into: a small copy of the screen, and one of her reflection's.
   */
  const corner = likeTheCanvas(8, 8);
  // `keepUp`: a home, whose floor is laid with its first frame.
  const places = (): readonly (readonly [string, THREE.WebGLRenderTarget])[] =>
    groundNow || options.keepUp ? [["screen", corner], ["floor", ground.corner]] : [["screen", corner]];
  /* Her floor's mirror leaves some of a little one out (realism/layers.ts): that is never drawn there, so not ahead of time either. */
  const mirrored = new THREE.Layers();
  mirrored.enable(IN_MIRROR);
  const newAt = (place: string, objects: readonly THREE.Object3D[]) => neverDrawn(place === "floor" ? objects.filter(one => one.layers.test(mirrored)) : objects, place);
  const anyNew = (objects: readonly THREE.Object3D[]) => places().some(([place]) => newAt(place, objects).length > 0);
  const drawnFirst = async (objects: readonly THREE.Object3D[], patience = FIRST_DRAWS_MS, stop = () => false, only?: string) => {
    for (const [place, into] of places()) {
      if (only && place !== only) continue;
      const drawn = await drawOnceEach({
        renderer, scene, camera, objects: newAt(place, objects), patience, rest: covered ? 0 : FIRST_DRAW_REST_MS, gone: () => disposed || stop(),
        paint: eye => {
          const before = renderer.getRenderTarget();
          renderer.setRenderTarget(into);
          // Given back whatever happens: left here, every frame after it was drawn out of sight and she stood still for good (2026-12-27).
          try { renderer.render(scene, eye); } finally { renderer.setRenderTarget(before); }
        },
      });
      rememberDrawn(drawn, place);
    }
  };
  /*
   * One of her little ones at a time, compiled and drawn before the next is
   * begun; what else is waiting goes together. Whoever has been taken off
   * again by its turn is passed over, and what this device has drawn before
   * waits for nobody.
   *
   * Her floor's mirror is another target, so every look's pipeline is made
   * for it all over again, which took as long as the first. A little one put
   * on her is there without its image meanwhile, and the images come after
   * the last of them (2026-12-28: three grown ones on a device that had never
   * drawn them, each two to four seconds sooner).
   */
  const compiled = (piece: THREE.Object3D) => renderer.compileAsync(onlyDrawn(piece), camera, scene).catch(() => {});
  const waitingNew: Array<{ piece: THREE.Object3D; alone: boolean; done: () => void }> = [];
  /** On her, and not in her floor's mirror yet (ground.ts, `without`). */
  const unmirrored = new Set<THREE.Object3D>();
  /** Still here, not taken off again meanwhile. */
  const onHer = (piece: THREE.Object3D) => { let top = piece; while (top.parent) top = top.parent; return top === scene; };
  let making = false;
  const makeNew = async () => {
    while (waitingNew.length || unmirrored.size) {
      if (!waitingNew.length) {
        const [piece] = unmirrored;
        const enough = () => waitingNew.length > 0 || !onHer(piece);
        if (!disposed && !enough()) await inTurn(() => drawnFirst(oneOfEach(piece), FIRST_DRAWS_MS, enough, "floor")).catch(() => {});
        // (Left off for something new: gone on with after it.)
        if (!waitingNew.length) unmirrored.delete(piece);
        continue;
      }
      const { alone } = waitingNew[0], taken = alone ? waitingNew.slice(0, 1) : waitingNew.filter(one => !one.alone);
      for (const one of taken) waitingNew.splice(waitingNew.indexOf(one), 1);
      await inTurn(async () => {
        const here = taken.map(one => one.piece).filter(onHer);
        if (disposed || !here.length) return;
        await Promise.all(here.map(compiled));
        await drawnFirst(here.flatMap(piece => oneOfEach(piece)), FIRST_DRAWS_MS, () => !here.some(onHer), alone ? "screen" : undefined);
        if (alone) for (const piece of here) if (onHer(piece) && anyNew(oneOfEach(piece))) unmirrored.add(piece);
      }).catch(() => {});
      for (const one of taken) one.done();
    }
    making = false;
  };
  const compileNew = (piece: THREE.Object3D, alone = false): Promise<unknown> => {
    if (!anyNew(oneOfEach(piece))) return compiled(piece);
    return new Promise<void>(done => {
      waitingNew.push({ piece, alone, done });
      // Not before the rest of what is put on with it has come.
      if (!making) { making = true; queueMicrotask(() => void makeNew()); }
    });
  };

  /* Each piece's shader compile, while it runs (setOutfit below). */
  const compiles = new Map<THREE.Object3D, Promise<unknown>>();
  /* What a fast turn needs of its own (spinBlur.ts), after all she is put into:
     the driver takes one thing after another, and ahead of her little ones it
     kept each of them a second longer off her (2026-12-28). */
  const readyToTurn = () => {
    if (disposed) return;
    if (endDressing || making || compiles.size) window.setTimeout(readyToTurn, TURN_AFTER_MS);
    else void spinBlur.ready();
  };
  /* Only once she has been drawn: the outfit she arrives in is simply on. */
  let drawnOnce = false;
  let covered = false;
  const scan = options.dressScan && !options.reducedMotion
    ? createDressScan({
      model, camera, shellMaterial,
      cosmic: () => cosmicNow,
      onPhase: (phase, seconds) => {
        /* The piece is on: a ring across the water under her. */
        if (phase === "done" && seconds > 0) ground.ripple(anchorNow.x, 0.6);
        options.onDressScan?.(phase, seconds);
      },
    })
    : null;
  if (scan) {
    /* Every material the scan may cut carries one plane from the start, so
       a scan never changes a program (dressScan.ts). */
    renderer.localClippingEnabled = true;
    shellMaterial.clippingPlanes = scan.parkedPlanes;
  }
  const outfit = createOutfitRig({
    model, eyeGroup, lookGroup, pupil, shellMaterial,
    // Its own compile, and those of what its soul has brought to it.
    settling: piece => {
      const waits: Promise<unknown>[] = [];
      for (const [object, compile] of compiles) for (let up: THREE.Object3D | null = object; up; up = up.parent) if (up === piece) { waits.push(compile); break; }
      return waits.length ? Promise.all(waits) : undefined;
    },
    soulsAfter: true,
    leaving: scan ? object => scan.leave(object) : undefined,
    shellChanging: scan ? (shell, before) => scan.shellChanging(shell, before) : undefined,
    onPieceTouch: sound => options.onPieceTouch?.(sound),
    onFriends: options.onFriends ? id => options.onFriends?.(id) : undefined,
  });
  /* Pieces just put on, hidden until their shaders are compiled, so trying
     one on never stalls a frame compiling it (where the browser can compile
     in parallel; elsewhere it costs the same, just not mid-frame). */
  const compiling = new Set<THREE.Object3D>();
  let disposed = false;

  /* What stands beside her (setBeside): in a holder of its own, outside her,
     so it never turns with her. The inner group stands it on its foot. */
  const besideHolder = new THREE.Group();
  const besideInner = new THREE.Group();
  besideHolder.add(besideInner);
  besideHolder.visible = false;
  scene.add(besideHolder);
  let besideId: string | null = null;
  let besideWanted: { id: string; x: number; size: number; shown: boolean } | null = null;
  /* Its height in its own units, and its width over its height. */
  let besideHeight = 0, besideAspect = 0.7;
  /* Squashed by a finger: a spring, 0 at rest. */
  let besideSquash = 0, besideSquashV = 0;
  let besideNow: { cx: number; floor: number; w: number; h: number } | null = null;
  let groundNow: YumiGround | null = null;
  /* While she is being dressed, a piece at a time (setOutfit): resolved when
     the last is on, and how to leave off. */
  let dressing: Promise<void> | null = null;
  let endDressing: (() => void) | null = null;

  /* Their souls come after them (souls/registry.ts): a piece is on at once,
     and starts to live when its code is here and what its soul brought is
     compiled. One in each of the page's frames: a small animal is as much
     to build as a hat. */
  let giving = 0;
  function giveSouls() {
    const mine = giving += 1;
    const current = () => !disposed && giving === mine;
    const compileFor = ({ brought, begin }: { brought: readonly THREE.Object3D[]; begin(): void }) => {
      // Its small animals' coats first, a few milliseconds of each of the page's frames (realism/, `coating`).
      const coats = coating(brought);
      const dress = () => {
        // (Or taken off her again meanwhile, and let go of.)
        if (disposed || !brought.every(onHer)) return;
        const until = performance.now() + DRESSING_SLICE_MS;
        for (let step = patiently(() => coats.next()); !step.done; step = patiently(() => coats.next())) {
          if (step.value) { void step.value.then(dress); return; }
          if (performance.now() >= until) { window.setTimeout(dress, 0); return; }
        }
        compile(brought, begin);
      };
      dress();
    };
    const compile = (brought: readonly THREE.Object3D[], begin: () => void) => {
      void Promise.all(brought.map(object => {
        const compile = compileNew(object).finally(() => { compiles.delete(object); });
        compiles.set(object, compile);
        return compile;
      })).then(begin, () => {});
    };
    const oneByOne = (take: () => Parameters<typeof compileFor>[0][]) => {
      if (!current()) return;
      const taken = take();
      taken.forEach(compileFor);
      if (taken.length) window.setTimeout(oneByOne, 0, take);
    };
    const soulless = outfit.soulless();
    if (soulless.length) void loadSouls(soulless).then(() => oneByOne(() => outfit.takeSouls(1)));
    /* And what two of them do together, after that. */
    if (outfit.friendless()) void loadTogether(outfit.travellers()).then(made => { if (made) oneByOne(() => outfit.takeFriends(made, 1)); });
  }

  /* The reader's pointer in the world, a little in front of her: the eyes
     and small animals among her pieces look at it (souls/). */
  const pointerPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.2);
  const pointerPoint = new THREE.Vector3();
  function tellPieces(clientX: number, clientY: number) {
    raycaster.setFromCamera(toNdc(clientX, clientY), camera);
    outfit.setLook(raycaster.ray.intersectPlane(pointerPlane, pointerPoint));
  }

  /* Listening and her earmuffs (setListening, setEarmuffs). */
  let listenLevel: number | null = null;
  let dilationNow = 1;
  let earmuffsWanted = false;
  let earmuffs: THREE.Object3D | null = null;
  /** The pair being made: their fluff takes some tens of milliseconds, so a few of them each frame, and then they go on. */
  let earmuffsMaking: { piece: THREE.Object3D; work: Making<void>; waits: boolean } | null = null;
  let earmuffsScale = 0;
  let earmuffsVelocity = 0;
  function stepEarmuffs(dt: number, shown: boolean) {
    if (earmuffsWanted && !earmuffs && !earmuffsMaking) {
      const piece = buildEarmuffsPiece();
      earmuffsMaking = { piece, work: spinning([piece]), waits: false };
    }
    for (const until = performance.now() + 4; earmuffsMaking && !earmuffsMaking.waits && !earmuffs && performance.now() < until;) {
      const mine: NonNullable<typeof earmuffsMaking> = earmuffsMaking, step = patiently(() => mine.work.next());
      if (!step.done) {
        if (step.value) { mine.waits = true; void step.value.then(() => { mine.waits = false; }); }
        continue;
      }
      earmuffs = mine.piece;
      earmuffsMaking = null;
      earmuffs.scale.setScalar(0);
      model.add(earmuffs);
      const piece = earmuffs;
      piece.visible = true;
      compiling.add(piece);
      const compile = compileNew(piece)
        .finally(() => { compiling.delete(piece); compiles.delete(piece); });
      compiles.set(piece, compile);
    }
    if (!earmuffs) { outfit.setHeadHidden(false); return; }
    const target = earmuffsWanted ? 1 : 0;
    if (options.reducedMotion || dt === 0) {
      earmuffsScale = target;
      earmuffsVelocity = 0;
    } else {
      /* On with a little bounce; off a touch quicker, without one. */
      earmuffsVelocity += ((target - earmuffsScale) * 220 - earmuffsVelocity * (target ? 15 : 30)) * dt;
      earmuffsScale = Math.max(0, earmuffsScale + earmuffsVelocity * dt);
      if (Math.abs(target - earmuffsScale) < 0.002 && Math.abs(earmuffsVelocity) < 0.01) {
        earmuffsScale = target;
        earmuffsVelocity = 0;
      }
    }
    earmuffs.scale.setScalar(1.2 * earmuffsScale);
    earmuffs.visible = shown && earmuffsScale > 0.01;
    /* Her own hat goes while the earmuffs are over her head. */
    outfit.setHeadHidden(earmuffsWanted || earmuffsScale > 0.35);
  }

  // ----------------------------------------------------------- behaviour
  const eyePosition = EYE_REST.clone();
  const eyeVelocity = new THREE.Vector3();
  const dragTarget = EYE_REST.clone();
  let stretchRatio = 1;

  let film: YumiFilmFrame | null = null;
  let parts: YumiParts | null = null;
  let focusLevel = 0;
  let rotationPaused = false;
  let cosmicWanted = 0;
  let cosmicNow = 0;
  const neutralLight = new THREE.Color(0xffffff);
  const cosmicKey = new THREE.Color(0xd8ece8);
  const cosmicRim = new THREE.Color(0xc7a8dc);
  const neutralShell = new THREE.Color(0x040507);
  const cosmicShell = new THREE.Color(0x18272b);
  const rotation = options.inspect
    ? createYumiRotation(model.quaternion, options.reducedMotion, { cruise: 0, damping: 6 })
    : options.continuousRotation
      ? createYumiRotation(model.quaternion, options.reducedMotion)
      : null;
  /* A set view the stand is easing toward; any touch lets go of it. */
  let viewTarget: THREE.Quaternion | null = null;
  /* The still stand's way back (setRest): where to, from where, since when. */
  let rest: { to: THREE.Quaternion; afterMs: number; seconds: number } | null = null;
  let restFrom: THREE.Quaternion | null = null;
  let restStartedAt = 0;
  let restHeld = false;
  let lastTouchedAt = performance.now();

  /* Where she is asked to be, and where she actually is. The gap between
     them is the flight out to the middle and back. */
  const anchorWanted = { x: 0, y: 0, r: 48 };
  const anchorNow = { x: 0, y: 0, r: 48, started: false };

  let dragging = false;
  let orbiting = false;
  let moved = 0;
  let pitch = 0;
  const lastPointer = { x: 0, y: 0 };
  const dragPlane = new THREE.Plane();
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  let blink = 1;
  let blinkClock = 0;
  let nextBlinkAt = 4.5;
  const BLINK_TIME = 0.22;
  let idleSince = performance.now();
  let previous = performance.now();
  /* A flight away from where she rests, until she is back (她回到地板時). */
  let flying = false;

  const OPEN_THRESHOLD = 0.5;
  const worldScratch = new THREE.Vector3();

  /*
   * The lunge.
   *
   * A chameleon does not pull its tongue back the instant it lands — it
   * holds, then returns loaded. The hold is what makes the reach read as
   * deliberate rather than as a twitch, and it is also where the bite is
   * reported, so the cookie leaves the tray at the moment she reaches it
   * rather than at the moment she started moving.
   */
  type LungePhase = "out" | "hold" | "back";
  let lungePhase: LungePhase | null = null;
  let lungeUntil = 0;
  const LUNGE_HOLD_MS = 170;
  /* Out is faster than a pull and back is faster still. Reaching is an
     intention; returning is a release. */
  const LUNGE_OUT_STIFFNESS = 520;
  const LUNGE_BACK_STIFFNESS = 300;

  let embedded = Boolean(options.embedded);
  // One layout read per rendered frame, shared by projection and pose math.
  // Reading again after renderer/style writes forces layout on iOS.
  let measuredRect = canvas.getBoundingClientRect();
  /* The canvas's own size, before any transform on its ancestors. The shop
     scales its whole stand as the catalogue scrolls (Chi, 2026-10-13); the
     on-screen rect shrinks with it, but the drawing buffer and Yumi's place
     in it must not, or every frame of the scale would resize the renderer.
     The stand, and a canvas embedded in a page, whose callers give her place
     in its own px: About springs its Yumi up from half her size, and made
     while it did she stayed that small, cut off (2026-12-30). On the homes
     the anchors arrive in on-screen pixels.
     Untransformed, the two agree and the rect's fractions are kept. */
  let layoutSize: { width: number; height: number } = measuredRect;
  const settleLayout = () => {
    if (!options.inspect && !options.embedded) { layoutSize = measuredRect; return; }
    const width = canvas.offsetWidth;
    const height = canvas.offsetHeight;
    layoutSize = Math.abs(measuredRect.width - width) < 1 && Math.abs(measuredRect.height - height) < 1
      ? measuredRect
      : { width, height };
  };
  settleLayout();
  /** On screen: for mapping a pointer. */
  const canvasRect = () => measuredRect;
  /** In layout: for sizes, anchors and the renderer. */
  const canvasSize = () => layoutSize;
  const measureCanvas = () => { measuredRect = canvas.getBoundingClientRect(); settleLayout(); };
  /* What of the canvas is on screen, in its own CSS px, and which of its
     sides are the screen's edges: where the endless floor's rings leave
     their light, rather than the canvas ending first. */
  /* The window's size from its own events: asked for inside a frame, after
     the frame's style writes, it made the browser work every style on the
     page out again, sixty times a second (2026-12-11: 8% of a dressed
     home's main thread). */
  let viewW = window.innerWidth, viewH = window.innerHeight;
  const readView = () => { viewW = window.innerWidth; viewH = window.innerHeight; };
  window.addEventListener("resize", readView);
  const onScreen = (size: { width: number; height: number }) => {
    const rect = measuredRect;
    const sx = rect.width > 0 ? size.width / rect.width : 1;
    const sy = rect.height > 0 ? size.height / rect.height : 1;
    return {
      x0: Math.max(0, -rect.left * sx),
      y0: Math.max(0, -rect.top * sy),
      x1: Math.min(size.width, (viewW - rect.left) * sx),
      y1: Math.min(size.height, (viewH - rect.top) * sy),
      screen: [rect.left <= 0.5, rect.top <= 0.5, rect.right >= viewW - 0.5, rect.bottom >= viewH - 0.5] as [boolean, boolean, boolean, boolean],
    };
  };

  /* A tap on a piece is for that piece (lookClosely), but most are no bigger
     than a fingertip: just beside one, with nothing of hers nearer, counts.
     Her eye comes before what hangs near it. */
  const herBody: THREE.Object3D[] = [];
  function pieceUnder(clientX: number, clientY: number, near = true): string | null {
    herBody.length = 0;
    model.traverse(object => { if (object.visible && (object as THREE.Mesh).isMesh && ((object as THREE.Mesh).material === shellMaterial || (object as THREE.Mesh).material === eyeMaterial)) herBody.push(object); });
    const at = (dx: number, dy: number) => {
      raycaster.setFromCamera(toNdc(clientX + dx, clientY + dy), camera);
      const piece = outfit.pieceAt(raycaster);
      const body = raycaster.intersectObjects(herBody, false)[0];
      return { piece: piece && (!body || piece.distance < body.distance) ? piece.id : null, eye: (body?.object as THREE.Mesh | undefined)?.material === eyeMaterial };
    };
    const there = at(0, 0);
    if (there.piece || there.eye || !near) return there.piece;
    for (const r of [6, 12]) for (let i = 0; i < 8; i += 1) {
      const { piece } = at(Math.cos((i / 8) * Math.PI * 2) * r, Math.sin((i / 8) * Math.PI * 2) * r);
      if (piece) return piece;
    }
    return null;
  }

  function toNdc(clientX: number, clientY: number) {
    const rect = canvasRect();
    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    return pointerNdc;
  }

  function pullProgress() {
    const distance = eyePosition.distanceTo(EYE_REST);
    return Math.min(1, distance / (MAX_PULL - REST_LENGTH));
  }

  function updateIdleBlink(nowMs: number) {
    if (options.reducedMotion) { blink = 1; return; }
    if (!blinkClock) blinkClock = nowMs;
    const since = (nowMs - blinkClock) / 1000;
    if (since < nextBlinkAt) { blink = 1; return; }
    const phase = (since - nextBlinkAt) / BLINK_TIME;
    if (phase >= 1) {
      blink = 1;
      blinkClock = nowMs;
      nextBlinkAt = 4.5 + Math.random() * 3.5;
      return;
    }
    blink = Math.max(0.04, 1 - Math.sin(phase * Math.PI));
  }

  /**
   * The band.
   *
   * Hooke plus viscous damping, integrated in fixed substeps so a dropped
   * frame cannot hand the integrator a step large enough to explode it —
   * which is what a single `dt` of 200ms does to a spring this stiff.
   */
  /* Up and out of the middle of her, for whoever comes through it (souls/shows.ts, flip). */
  const EYE_ASIDE = new THREE.Vector3(-1.78, 1.86, 0.3), eyeAside = new THREE.Vector3();
  let asideNow = 0;
  function integrateSpring(dt: number) {
    const reaching = lungePhase === "out" || lungePhase === "hold";
    const target = dragging || reaching ? dragTarget : asideNow > 0 ? eyeAside.lerpVectors(EYE_REST, EYE_ASIDE, asideNow) : EYE_REST;
    const stiffness = lungePhase === "out" ? LUNGE_OUT_STIFFNESS
      : lungePhase === "back" ? LUNGE_BACK_STIFFNESS
      : STIFFNESS;

    const steps = 3;
    const step = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      const toTarget = springScratch.copy(target).sub(eyePosition);
      const acceleration = toTarget.multiplyScalar(stiffness)
        .sub(dampingScratch.copy(eyeVelocity).multiplyScalar(DAMPING));
      eyeVelocity.addScaledVector(acceleration, step);
      eyePosition.addScaledVector(eyeVelocity, step);
    }
  }

  /** Advances the reach. Called once a frame, before the spring integrates. */
  function stepLunge(nowMs: number) {
    if (!lungePhase) return;

    /* The reader always wins the band. Taking hold of the eye mid-reach
       cancels the lunge rather than fighting it for the same target. */
    if (dragging || film) { lungePhase = null; return; }

    if (lungePhase === "out") {
      const reached = eyePosition.distanceTo(dragTarget) < EYE_RADIUS * 0.5;
      if (reached || nowMs > lungeUntil) {
        lungePhase = "hold";
        lungeUntil = nowMs + LUNGE_HOLD_MS;
        options.onLungeArrive?.();
      }
      return;
    }

    if (lungePhase === "hold") {
      if (nowMs > lungeUntil) lungePhase = "back";
      return;
    }

    /* Home when it is both near rest and no longer moving — distance alone
       ends it at the top of the overshoot, mid-wobble. */
    if (eyePosition.distanceTo(EYE_REST) < 0.05 && eyeVelocity.length() < 0.35) {
      lungePhase = null;
      options.onLungeEnd?.();
    }
  }

  /**
   * Point the arm at the eye, stretch it to reach, and squash the eye along
   * the band so it thins as it is pulled — the whole rubber-band read.
   */
  /* Scratch for the per-frame pose: nothing below allocates, so a minute
     of animation is not a minute of garbage for the collector to stop for. */
  const springScratch = new THREE.Vector3();
  const dampingScratch = new THREE.Vector3();
  const rigFromRoot = new THREE.Vector3();
  const rigDirection = new THREE.Vector3();
  const irisView = new THREE.Vector3();

  function poseRig() {
    const fromRoot = rigFromRoot.copy(eyePosition).sub(ARM_ROOT);
    const length = Math.min(fromRoot.length(), MAX_PULL);
    const direction = rigDirection.copy(fromRoot).normalize();

    eyeGroup.position.copy(ARM_ROOT).addScaledVector(direction, length);
    arm.quaternion.setFromUnitVectors(UP, direction);
    arm.scale.set(1, Math.max(0.001, length), 1);

    stretchRatio = length / REST_LENGTH;

    /* Volume-preserving-ish: what it gains along the band it loses across
       it, which is why it reads as rubber rather than as a growing ball. */
    const along = Math.min(1.5, 0.72 + 0.28 * stretchRatio);
    const across = 1 / Math.sqrt(along);

    eyeGroup.quaternion.setFromUnitVectors(FORWARD, direction);
    eyeBall.scale.set(across, across, along);
  }

  /**
   * Keep the iris on the surface of the eye, whatever shape the stretch has
   * left it in, by solving the ellipsoid rather than approximating it. An
   * approximation here is a bezel that sinks into the eyeball at full pull.
   */
  const gaze = new THREE.Vector2();
  /* Where an eye piece looks on the shop's stand (lookAt): toward the
     pointer while there is one, back to you a moment after it goes. */
  const lookTarget = new THREE.Vector2();
  const lookNdc = new THREE.Vector3();
  let looking = false;
  let lookBackAt = 0;
  function aimLook(clientX: number, clientY: number) {
    if (!options.inspect || !outfit.wantsLook()) return;
    const pointer = toNdc(clientX, clientY);
    eyeGroup.getWorldPosition(lookNdc).project(camera);
    lookTarget.set(
      THREE.MathUtils.clamp((pointer.x - lookNdc.x) * 1.7, -1, 1),
      THREE.MathUtils.clamp(-(pointer.y - lookNdc.y) * 1.7, -1, 1),
    );
    looking = true;
    lookBackAt = 0;
  }
  function stepLook(dt: number, nowMs: number) {
    if (!options.inspect) return;
    if (lookBackAt && nowMs >= lookBackAt) { looking = false; lookBackAt = 0; }
    const following = looking && outfit.wantsLook() && !options.reducedMotion;
    const tx = following ? lookTarget.x : 0;
    const ty = following ? lookTarget.y : 0;
    // Quick to look, slow to come back (放開後慢慢回正).
    const k = Math.min(1, dt * (following ? 7 : 1.8));
    gaze.x += (tx - gaze.x) * k;
    gaze.y += (ty - gaze.y) * k;
  }
  let navigationLean = 0;
  let navigationLeanTarget = 0;
  function poseIris() {
    const semiSide = EYE_RADIUS * eyeBall.scale.x;
    const semiBand = EYE_RADIUS * eyeBall.scale.z;

    const view = irisView;
    camera.getWorldPosition(view);
    view.x += gaze.x * 6;
    view.y -= gaze.y * 6;
    eyeBall.worldToLocal(view);
    view.normalize();

    const surface = 1 / Math.sqrt(
      (view.x * view.x + view.y * view.y) / (semiSide * semiSide) +
      (view.z * view.z) / (semiBand * semiBand),
    );

    lookGroup.quaternion.setFromUnitVectors(FORWARD, view);
    lookGroup.scale.setScalar(surface / EYE_RADIUS);
  }

  function project(point: THREE.Vector3) {
    const rect = canvasSize();
    worldScratch.copy(point);
    model.localToWorld(worldScratch);
    worldScratch.project(camera);
    return {
      x: (worldScratch.x * 0.5 + 0.5) * rect.width,
      y: (-worldScratch.y * 0.5 + 0.5) * rect.height,
    };
  }

  /** World units per CSS pixel on the z = 0 plane the model sits in. */
  function unitsPerPixel() {
    const rect = canvasSize();
    if (rect.height === 0) return 0.01;
    const visibleHeight = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    return visibleHeight / rect.height;
  }

  /* The shell's own radius in world units, including the tube, so a caller
     asking for a 48px Yumi gets a 96px-wide Yumi. */
  const SHELL_OUTER = SHELL_RADIUS + TUBE_RADIUS;
  const shellScale = new THREE.Vector3();

  function applyAnchor() {
    const rect = canvasSize();
    const upp = unitsPerPixel();
    model.position.x = (anchorNow.x - rect.width / 2) * upp;
    model.position.y = -(anchorNow.y - rect.height / 2) * upp;
    const scale = (anchorNow.r * upp) / SHELL_OUTER;
    if (closeNow <= 0 || !closeTo) return scale;

    /* Coming up to a piece: from where it is on screen as she rests, to where
       it is wanted, growing evenly as it comes (by the ratio, not the
       difference, or the last of the way would seem to crawl). What is nearer
       the camera looks bigger and further out, so both are reckoned at the
       piece's own depth. */
    const away = camera.position.z;
    closeAt.copy(closeMiddle).applyQuaternion(model.quaternion);
    const depth = (s: number) => away / Math.max(1, away - closeAt.z * s);
    const e = closeNow * closeNow * (3 - 2 * closeNow);
    /* While it performs the camera goes back, and is where it performs (souls/stage.ts). */
    const on = staged.on;
    if (on > 0) closeAt.copy(closeMiddle).lerp(staged.middle, on).applyQuaternion(model.quaternion);
    const wanted = (closeWanted.r * upp / closeHalf) * (on > 0 ? (staged.scale * upp * closeHalf / (closeWanted.r * upp)) ** on : 1);
    const atX = closeWanted.x + (staged.x - closeWanted.x) * on, atY = closeWanted.y + (staged.y - closeWanted.y) * on;
    // Exactly that size on the screen, or near it: what hangs far forward comes out smaller, as the homes have always shown it.
    const full = closeWanted.exact ? (wanted * away) / Math.max(1, away + closeAt.z * wanted) : wanted / depth(wanted);
    const s = scale * (full / scale) ** e;
    const restX = model.position.x * depth(scale) + closeAt.x * scale * depth(scale);
    const restY = model.position.y * depth(scale) + closeAt.y * scale * depth(scale);
    const toX = (atX - rect.width / 2) * upp, toY = -(atY - rect.height / 2) * upp;
    // The middle of the picture is reached a little before the size is.
    const m = 1 - (1 - e) * (1 - e);
    model.position.x = (restX + (toX - restX) * m) / depth(s) - closeAt.x * s;
    model.position.y = (restY + (toY - restY) * m) / depth(s) - closeAt.y * s;
    return s;
  }

  /* The piece beside her, on her floor this frame (setBeside). */
  function placeBeside(dt: number, shown: boolean) {
    const want = besideWanted;
    if (!want || besideHeight <= 0) { besideHolder.visible = false; besideNow = null; return; }
    // A stiff, half-damped spring, stepped semi-implicitly (stable at 30 Hz).
    besideSquashV += (-besideSquash * 260 - besideSquashV * 16) * dt;
    besideSquash += besideSquashV * dt;
    const rect = canvasSize(), upp = unitsPerPixel(), r = anchorNow.r;
    /* Where it is asked to stand, unless the canvas ends first: then it
       comes in toward her, and is made smaller once it would touch her. */
    const herRight = anchorNow.x + r * 1.08, edge = rect.width - 6;
    const fits = Math.min(1, Math.max(0.6, (edge - herRight) / (want.size * r * besideAspect)));
    const tall = want.size * r * fits, wide = tall * besideAspect;
    const cx = Math.max(herRight + wide / 2, Math.min(anchorNow.x + want.x * r, edge - wide / 2));
    // On the floor she is mirrored in; without one, where her own foot would be.
    const floor = groundNow?.floorY ?? anchorNow.y + r * 1.05;
    const k = (tall * upp) / besideHeight, q = besideSquash;
    besideHolder.position.set((cx - rect.width / 2) * upp, -(floor - rect.height / 2) * upp, 0);
    besideHolder.scale.set(k * (1 + 0.08 * q), k * (1 - 0.14 * q), k * (1 + 0.08 * q));
    besideHolder.visible = shown && want.shown && closeNow < 0.02;
    besideNow = besideHolder.visible ? { cx, floor, w: wide, h: tall } : null;
  }

  /* Puts on again what she has on, for a companion that has grown meanwhile
     (Chi, 2026-12-10: 會長大). */
  let dressAgain: (() => void) | null = null;
  const heldPrograms = new WeakSet<object>();

  const mouthPoint = new THREE.Vector3(), headPoint = new THREE.Vector3();
  const headEdge = new THREE.Vector3(), headRight = new THREE.Vector3();

  /* The camera close to one piece (lookClosely). */
  const OVER_YAW = 0.55, OVER_PITCH = 0.2;
  let closeTo: NonNullable<ReturnType<typeof outfit.closeOn>> | null = null;
  let closeId: string | null = null;
  let closeWanted = { x: 0, y: 0, r: 60, exact: false };
  let closeNow = 0;
  let closeHalf = 1;
  let leavingClose = false;
  const closeMiddle = new THREE.Vector3();
  const closeAt = new THREE.Vector3();
  const closeTurn = { yaw: 0, pitch: 0 };
  const closeEuler = new THREE.Euler(0, 0, 0, "YXZ");
  const closeQuat = new THREE.Quaternion();
  /* A show of the one the camera is close to: how far the camera has gone for
     it, what it looks at then (her frame) and where that is to be (px), and
     how many px one of her units is there. */
  const staged = { on: 0, yaw: 0, x: 0, y: 0, scale: 1, middle: new THREE.Vector3(), room: { x: 0, y: 0, w: 100, h: 100 } as ShowRoom };
  const SHOW_YAW = 0.06, HER_YAW = 0.42;
  function stepStage() {
    const sight = closeId ? outfit.sight(closeId) : null;
    asideNow = sight?.standing.hole ?? 0;
    if (!sight) { staged.on = 0; return; }
    const { standing, limbs } = sight, { room } = staged, { her, face } = standing;
    staged.on = standing.on;
    staged.middle.copy(standing.middle).multiplyScalar(1 - her);
    let x = room.w / standing.half.x, y = room.h / standing.half.y;
    // All of her, and whoever goes round and through her.
    if (her > 0) { x = THREE.MathUtils.lerp(x, room.w / 2.45, her); y = THREE.MathUtils.lerp(y, room.h / 2.35, her); }
    staged.scale = Math.min(x, y);
    staged.x = room.x; staged.y = room.y;
    staged.yaw = THREE.MathUtils.lerp(SHOW_YAW, HER_YAW, her);
    if (face > 0) {
      const r = limbs.headOf(closeAt);
      if (r > 0) {
        model.worldToLocal(closeAt);
        staged.middle.lerp(closeAt, face);
        staged.scale *= THREE.MathUtils.lerp(1, 1.75, face);
      }
    }
  }
  function stepClose(dt: number) {
    stepStage();
    if (!closeTo) return;
    if (!outfit.wears(closeId!)) leavingClose = true;
    const speed = options.reducedMotion ? 99 : leavingClose ? 1.9 : 1.35;
    closeNow = Math.max(0, Math.min(1, closeNow + (leavingClose ? -dt : dt) * speed));
    if (leavingClose && closeNow <= 0) {
      closeTo = null; closeId = null; leavingClose = false;
      idleSince = lastTouchedAt = performance.now();
      return;
    }
    /* Its own swing and steps stay in the picture: only where it has really gone is followed, and a move (souls/moves.ts) is not gone anywhere. */
    const follow = options.reducedMotion ? 1 : Math.min(1, dt * 2.6);
    if (!outfit.moving(closeId!)) { closeTo.read(closeAt); closeMiddle.lerp(closeAt, follow); }
    closeHalf *= (closeTo.half / closeHalf) ** Math.min(1, follow * 1.4);
    if (!leavingClose) {
      /* A guardian behind her is seen over her shoulder (Chi, 2026-12-13):
         she turns aside, away from its face, so her shell is a dark edge
         in the corner rather than across its chest, and the camera looks a
         little down past her. Anything else, a quarter turn to the side. */
      const behind = closeMiddle.z < -0.25;
      const away = closeMiddle.x <= 0 ? 1 : -1;
      const on = staged.on;
      closeEuler.set(THREE.MathUtils.lerp(behind ? OVER_PITCH : 0.07, 0.1, on) + closeTurn.pitch, THREE.MathUtils.lerp(behind ? OVER_YAW * away : -0.2, staged.yaw, on) + closeTurn.yaw, 0);
      model.quaternion.slerp(closeQuat.setFromEuler(closeEuler), options.reducedMotion ? 1 : Math.min(1, dt * 5.5));
    }
  }

  /* The still stand: start the way back once she has been left alone long
     enough, and ease along it, slow at both ends. */
  function stepRest(nowMs: number) {
    if (!rest || !rotation) return;
    if (restHeld || dragging || orbiting || lungePhase || rotation.isMoving()) {
      restFrom = null;
      lastTouchedAt = nowMs;
      return;
    }
    if (!restFrom) {
      if (nowMs - lastTouchedAt < rest.afterMs || model.quaternion.angleTo(rest.to) < 0.004) return;
      restFrom = model.quaternion.clone();
      restStartedAt = nowMs;
    }
    const t = options.reducedMotion ? 1 : Math.min(1, (nowMs - restStartedAt) / (rest.seconds * 1000));
    const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    model.quaternion.slerpQuaternions(restFrom, rest.to, eased);
    if (t >= 1) {
      model.quaternion.copy(rest.to);
      restFrom = null;
      lastTouchedAt = nowMs;
    }
  }

  let renderedWidth = 0;
  let renderedHeight = 0;
  function resize() {
    measureCanvas();
    readView();
    const rect = canvasSize();
    if (rect.width === 0 || rect.height === 0) return;
    if (rect.width === renderedWidth && rect.height === renderedHeight) return;
    renderedWidth = rect.width;
    renderedHeight = rect.height;
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.position.z = rect.width < 360 ? 21 : 19.5;
    camera.updateProjectionMatrix();
  }

  resize();

  let readyPromise: Promise<void> | null = null;
  /** This frame is one of thirty a second, the caller having found her resting. */
  let slowed = false;
  const settled = (a: number, b: number, by: number) => Math.abs(a - b) <= by;

  return {
    frame(nowMs: number, draw = true, resting = false) {
      slowed = resting;
      if (!embedded) measureCanvas();
      const dt = Math.min((nowMs - previous) / 1000, 1 / 30);
      previous = nowMs;

      /*
       * Snap on the first frame — easing in from (0,0) would show her
       * sliding in from the corner on load — and ease every time after,
       * which is the flight out to the ring and back.
       */
      if (!anchorNow.started || options.exactAnchor) {
        anchorNow.x = anchorWanted.x;
        anchorNow.y = anchorWanted.y;
        anchorNow.r = anchorWanted.r;
        anchorNow.started = true;
      } else {
        const k = Math.min(1, dt * 7);
        anchorNow.x += (anchorWanted.x - anchorNow.x) * k;
        anchorNow.y += (anchorWanted.y - anchorNow.y) * k;
        anchorNow.r += (anchorWanted.r - anchorNow.r) * k;
        /* Back down from a flight: a ring on the floor where she lands. */
        const gap = Math.hypot(anchorWanted.x - anchorNow.x, anchorWanted.y - anchorNow.y);
        if (gap > anchorNow.r * 0.6) flying = true;
        else if (flying && gap < 1.5) {
          flying = false;
          if (!film && !parts) ground.landed(anchorNow);
        }
      }
      if (dressAgain && !film && !parts && !compiling.size && outfit.outgrown()) dressAgain();
      stepClose(dt);
      const anchorScale = applyAnchor();

      /* A glass finish is see-through on its own account; the film's fade
         multiplies it rather than replacing it. */
      const finishOpacity = (shellMaterial.userData.finishOpacity as number | undefined) ?? 1;
      const dressedShown = (!film || film.actor > 0.98) && !parts;
      /* Her pupil opens with the voice, quickly, and settles slowly after. */
      const dilationWanted = listenLevel === null ? 1 : 1.08 + 0.34 * listenLevel;
      dilationNow += (dilationWanted - dilationNow) * Math.min(1, dt * (dilationWanted > dilationNow ? 14 : 5));
      outfit.setDilation(dilationNow);
      stepEarmuffs(dt, dressedShown);
      outfit.setVisible(dressedShown);
      placeBeside(dt, dressedShown);
      for (const piece of compiling) piece.visible = false;
      outfit.lendPupil();

      if (film) {
        for (const material of fadeMaterials) material.opacity = film.actor;
        shellMaterial.opacity = film.actor * finishOpacity;
        keyLight.intensity = LIGHT_REST.key * film.light;
        fillLight.intensity = LIGHT_REST.fill * film.light;
        rimLight.intensity = LIGHT_REST.rim * film.light;
        ambient.intensity = LIGHT_REST.ambient * film.light;
        eyeMaterial.emissiveIntensity = film.glow;
        model.position.y += film.actorY;
        model.scale.setScalar(anchorScale * film.actorScale);
        blink = Math.max(0.03, 1 - film.blink);
        if (film.look) {
          model.rotation.y = film.look.x * 0.02;
          model.rotation.x = film.look.y * 0.01;
        } else {
          model.rotation.y += (0 - model.rotation.y) * Math.min(1, dt * 6);
          model.rotation.x += (0 - model.rotation.x) * Math.min(1, dt * 6);
        }
        eyePosition.copy(EYE_REST);
        eyeVelocity.set(0, 0, 0);
      } else {
        for (const material of fadeMaterials) material.opacity = 1;
        shellMaterial.opacity = finishOpacity;
        keyLight.intensity = LIGHT_REST.key;
        fillLight.intensity = LIGHT_REST.fill;
        cosmicNow += (cosmicWanted - cosmicNow) * (options.reducedMotion ? 1 : Math.min(1, dt * 8));
        keyLight.color.copy(neutralLight).lerp(cosmicKey, cosmicNow);
        rimLight.color.copy(neutralLight).lerp(cosmicRim, cosmicNow);
        /* Cosmic lifts her own obsidian to a deep teal. A finish from the shop
           is left alone — jade is jade in either mode — and only the light on
           it changes. */
        if (!outfit.hasShellFinish()) {
          shellMaterial.color.copy(neutralShell).lerp(cosmicShell, cosmicNow);
          shellMaterial.envMapIntensity = 0.38 + cosmicNow * 0.42;
        }
        rimLight.intensity = LIGHT_REST.rim + cosmicNow * 1.1;
        ambient.intensity = LIGHT_REST.ambient;
        eyeMaterial.emissiveIntensity = 0;

        if (closeTo) {
          // Turned to the piece by stepClose, and held for it.
          viewTarget = null;
        } else if (viewTarget) {
          const k = options.reducedMotion ? 1 : Math.min(1, dt * 9);
          model.quaternion.slerp(viewTarget, k);
          if (model.quaternion.angleTo(viewTarget) < 0.002) {
            model.quaternion.copy(viewTarget);
            viewTarget = null;
          }
        } else if (rotation) {
          rotation.step(dt, rotationPaused || !!lungePhase || focusLevel > 0);
          if (rest) stepRest(nowMs);
        } else if (!dragging && !orbiting && nowMs - idleSince > 3200) {
          /* Drifts back to facing you, so a reader who spun her and left
             does not come back to the inside of the shell. */
          model.rotation.y += (0 - model.rotation.y) * Math.min(1, dt * 1.6);
          pitch += (0 - pitch) * Math.min(1, dt * 1.6);
          model.rotation.x = pitch;
        }

        /* Not while the reader has her, and not mid-reach: an eye that
           blinks while it is flying at a cookie has lost the plot. */
        if (!dragging && !lungePhase) updateIdleBlink(nowMs);
        else blink = 1;

        /* focusLevel shrinks her a little further so an open panel has the
           lower half of the screen; the anchor has already placed her. */
        model.scale.setScalar(anchorScale * (1 - 0.18 * focusLevel));
      }

      stepLunge(nowMs);
      integrateSpring(dt);
      poseRig();
      stepLook(dt, nowMs);
      poseIris();
      /* Her C's outer radius in device pixels: a living skin draws only the
         detail that will show at her size (livingSkins.ts, livingDetail). */
      const shellPx = (SHELL_OUTER * model.getWorldScale(shellScale).x / unitsPerPixel()) * renderer.getPixelRatio();
      outfit.setNight(cosmicNow);
      outfit.sync(dt, options.reducedMotion, shellPx);
      scan?.step(dt, shellPx);

      navigationLean += (navigationLeanTarget - navigationLean) * Math.min(1, dt * 10);
      yuGroup.position.set(parts?.yu.x ?? 0, parts?.yu.y ?? 0, 0);
      yuGroup.rotation.z = (parts?.yu.rotation ?? 0) + navigationLean;
      miGroup.position.set(parts?.mi.x ?? 0, parts?.mi.y ?? 0, 0);
      miGroup.rotation.z = (parts?.mi.rotation ?? 0) + navigationLean;

      /* Along the screen's vertical, after the look rotation, so a blink is
         a blink from every angle rather than only from the front. */
      blinkPivot.scale.set(1, Math.max(0.02, blink), 1);

      if (!draw || covered) {
        if (covered) pace.wait();
        // Kept, so the next drawn frame's spin is measured from this pose.
        lastTurn.copy(model.quaternion);
        return;
      }

      if (!options.keepUp || film || parts || compiling.size || options.reducedMotion || slowed) pace.wait();
      else pace.frame(nowMs);
      keepPace();

      /* Where everything is, worked out once: she is drawn twice a frame, on
         the floor and on the screen, and three works it out again for each
         (a pet is hundreds of parts). */
      scene.updateMatrixWorld();
      scene.matrixWorldAutoUpdate = false;

      room.night = cosmicNow;
      room.time = options.reducedMotion ? 0 : nowMs / 1000;
      /* On the homes' floor, not on the shop's plinth, whose face is a mirror pressed to its rim. */
      const under = groundNow && !groundNow.clip && !film && !parts ? groundNow : null;
      room.floor = under ? (canvasSize().height / 2 - under.floorY) * unitsPerPixel() : undefined;
      // Gone once she is well above it, or the reader comes close.
      room.ground = under ? THREE.MathUtils.clamp(1.12 - (under.floorY - anchorNow.y - anchorNow.r) / Math.max(1, anchorNow.r), 0, 1) * Math.max(0, 1 - closeNow * 2) : 0;

      /* Her shadow or her reflection, from the pose just set. */
      if (film || parts) ground.skip();
      else {
        const size = canvasSize();
        if (closeNow >= 0.5) ground.skip();
        else ground.render({
          width: size.width, height: size.height, anchor: anchorNow, unitsPerPixel: unitsPerPixel(), view: onScreen(size),
          // Its mirror too, fading out a little past its far side.
          reachRight: besideNow ? ((besideNow.cx + besideNow.w / 2 - anchorNow.x) / anchorNow.r) * 1.33 : undefined,
        }, 1 - closeNow * 2, unmirrored);
      }

      const blurred = !options.reducedMotion && !film && !closeTo && spinBlur.render(scene, camera, model, lastTurn);
      lastTurn.copy(model.quaternion);
      if (!blurred) renderer.render(scene, camera);
      scene.matrixWorldAutoUpdate = true;
      drawnOnce = true;
    },

    setEmbedded(next) {
      embedded = next;
      if (!next) measureCanvas();
    },

    ready() {
      /* Compiled where the browser can do it in parallel, drawn a material at
         a time (`drawnFirst`), her floor's too, then drawn once whole:
         the first draw is also where textures and buffers go up to the GPU
         and the driver finishes linking, and the caller keeps the canvas
         hidden until this resolves, so that cost is never a frozen frame
         anyone sees. */
      const her = oneOfEach(scene);
      readyPromise ??= (anyNew(her) ? inTurn(async () => {
        if (disposed) return;
        await compiled(scene);
        await drawnFirst(her);
      }) : compiled(scene))
        .catch(() => undefined)
        .then(() => {
          // Every part, wherever she happens to be: one culled now would
          // pay all of this on its first real frame instead.
          const culled: THREE.Object3D[] = [];
          scene.traverse(object => {
            if (!object.frustumCulled) return;
            object.frustumCulled = false;
            culled.push(object);
          });
          renderer.render(scene, camera);
          for (const object of culled) object.frustumCulled = true;
          if (!options.reducedMotion) window.setTimeout(readyToTurn, TURN_AFTER_MS);
        });
      return readyPromise;
    },

    resize,

    dispose() {
      disposed = true;
      endDressing?.();
      window.removeEventListener("resize", readView);
      ground.dispose();
      corner.dispose();
      spinBlur.dispose();
      scan?.dispose();
      outfit.dispose();
      earmuffs?.traverse(object => {
        const material = (object as THREE.Mesh).material;
        for (const one of Array.isArray(material) ? material : material ? [material] : []) one.dispose();
      });
      scene.traverse(object => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      for (const material of [
        shellMaterial, silverMaterial, eyeMaterial, pupilMaterial,
        bezelMaterial, highlightMaterial, accentMaterial,
      ]) material.dispose();
      takeDownLight();
      renderer.dispose();
    },

    setFilm(next) {
      film = next;
    },

    setGround(next) {
      groundNow = next;
      ground.set(next);
    },

    rippleAt(xPx, strength) {
      ground.ripple(xPx, strength);
    },

    floorWaveAt(xPx) {
      return ground.floorLine(xPx);
    },

    setRotationPaused(paused) {
      rotationPaused = paused;
    },
    setParts(next) {
      parts = next;
      if (next) {
        dragging = false;
        orbiting = false;
        lungePhase = null;
      }
    },
    setOutfit(next) {
      pace.afresh();
      dressAgain = () => { this.setOutfit?.(next); };
      endDressing?.();
      /* The shop's try-on ring, which shows what comes at once behind it.
         Her first dress is never one: it is put on as on the homes. */
      const ringing = !!scan && drawnOnce;
      // (Under the ring what she has on stays, a ring still going over it too, until the new is made.)
      if (!ringing) scan?.begin(false);
      // Her little ones' skins, made ahead: sent for before anything is put on (skin/baked.ts).
      const skins = skinsFor(next, soulWorld().grown);
      let skinsIn = !skins;
      void skins?.then(() => { skinsIn = true; });
      // And the pictures of wool, felt and feathers they are covered with, painted off the page meanwhile.
      void picturesFor(Object.values(next));
      const steps = outfit.dress(next, ringing);
      const pieces: THREE.Object3D[] = [];
      const waits: Promise<unknown>[] = [];
      let over = () => {};
      const dressed = new Promise<void>(resolve => { over = resolve; });
      dressing = dressed;
      /* Everything put on this time is seen at the same moment, once the
         last of it is compiled, not a pin now and a hat a frame later. Her
         little ones are the exception (Chi, 2026-12-17: 好一隻就先出現一隻):
         each is a creature of its own and comes the moment it is ready, so
         the first is there long before the last, and she is never held
         back for them. In the shop too, when she is first dressed (Chi,
         2026-12-19: 寵物一隻隻出現); not under its try-on ring, which shows
         what comes at once, behind it. */
      let together = () => {};
      const shown = new Promise<void>(resolve => { together = resolve; });
      const put = (added: readonly THREE.Object3D[]) => {
        scan?.adopt([...added]);
        for (const piece of added) {
          piece.visible = true;
          compiling.add(piece);
          pieces.push(piece);
          // compileAsync gathers what it needs now, while the piece is visible;
          // her reflection draws it with the same programs (ground.ts).
          const slot = piece.userData.shopSlot as ShopSlot | undefined;
          const littleOne = !!slot && slot !== "material" && isLittleOne(next[slot] ?? "");
          // (Behind the shop's ring all of it is waited for, its image in the plinth too: they are shown together.)
          const alone = !ringing && littleOne;
          const made = compileNew(piece, alone);
          waits.push(made);
          // A piece still painting a texture elsewhere (an X-ray skin's veins,
          // livingSkins.ts) says so in userData.ready, and is waited for too.
          const compile = Promise.all([made, alone ? null : shown, (piece.userData.ready as Promise<unknown> | undefined)?.catch(() => {})])
            .finally(() => { compiling.delete(piece); compiles.delete(piece); });
          compiles.set(piece, compile);
          piece.visible = false;
        }
      };
      const finish = () => {
        endDressing = null;
        if (closeId) closeTo = outfit.closeOn(closeId) ?? closeTo;
        void Promise.all(waits).then(together, together);
        const ready = pieces.map(piece => compiles.get(piece)).filter(Boolean) as Promise<unknown>[];
        /* The shell's new look, compiled before the ring shows it. */
        const shell = scan?.shellToCompile();
        if (shell) ready.push(renderer.compileAsync(shell, camera, scene).catch(() => {}));
        /* The seam's overlays are drawn with programs of their own for each
           kind of part they lie on, so they are compiled before the ring
           comes too: made as it started, one froze the shop for six seconds
           on a slowed phone, waiting behind her little ones' programs. */
        scan?.arm(Promise.all(ready), overlays => Promise.all(overlays.map(overlay => renderer.compileAsync(overlay, camera, scene).catch(() => {}))));
        over();
        // What their souls bring is out of sight: it comes once all of these are seen, and holds none of them up.
        void Promise.all(ready).then(() => { if (!disposed) giveSouls(); });
      };
      /* Changed while she is being dressed, or gone: what is on already is shown. */
      endDressing = () => { endDressing = null; steps.return(); together(); over(); };
      const own = endDressing;
      /*
       * A piece at a time, with the page's frames in between (Chi,
       * 2026-12-11: 打開 App 不再定格). Ten pieces made in one go, before her
       * first frame, stopped the whole screen for a second on a phone; now
       * she is there at once and is dressed over the next few frames. The
       * shop's scan needs what comes and what goes in one piece of work: there
       * all of it is made first, behind what she has on, and only the change
       * itself is done at once (ALL_AT_ONCE).
       */
      let atOnce = false, begun = false;
      const work = () => {
        if (disposed || endDressing !== own) return;
        const until = performance.now() + DRESSING_SLICE_MS;
        do {
          const step = patiently(() => steps.next());
          if (step.done) { finish(); return; }
          // Something is being worked out elsewhere: the page has all of its time meanwhile.
          if (step.value instanceof Promise) { void step.value.then(() => window.setTimeout(work, 0)); return; }
          if (step.value === ALL_AT_ONCE) { atOnce = true; scan?.begin(true); }
          if (step.value === LITTLE_ONES_NEXT) {
            // Her own pieces are all put on: they are seen together once they are compiled, not after the last of her little ones.
            if (!ringing) void Promise.all(waits).then(together, together);
            // Her little ones wait for their skins, which may still be coming.
            if (!skinsIn) { void skins!.then(() => window.setTimeout(work, 0)); return; }
          }
          if (step.value.length) put(step.value);
          // (She is drawn as she is before any of it.)
          else if (!begun && !atOnce) { begun = true; break; }
        } while (atOnce || performance.now() < until);
        window.setTimeout(work, 0);
      };
      work();
    },
    outfitReady() {
      return Promise.resolve(dressing).then(() => Promise.all([...compiles.values()])).then(() => undefined);
    },
    setRest(next) {
      outfit.setStage(next ? { turn: VIEW_EULER[next.view].y, room: next.room ? next.room * SHELL_OUTER : Infinity } : null);
      restFrom = null;
      lastTouchedAt = performance.now();
      rotation?.setCruise(next ? 0 : ROTATION_CRUISE_SPEED);
      rest = next
        ? { to: new THREE.Quaternion().setFromEuler(VIEW_EULER[next.view]), afterMs: next.afterMs, seconds: next.seconds }
        : null;
    },
    holdRest(held) {
      restHeld = held;
      if (held) restFrom = null;
      lastTouchedAt = performance.now();
    },
    setView(view, immediate = false) {
      const euler = VIEW_EULER[view];
      rotation?.stop();
      const target = new THREE.Quaternion().setFromEuler(euler);
      if (immediate || options.reducedMotion) {
        model.quaternion.copy(target);
        viewTarget = null;
      } else {
        viewTarget = target;
      }
    },
    rotateBy(dxPx, dyPx) {
      viewTarget = null;
      if (rotation) rotation.nudge(dxPx, dyPx);
      else model.rotation.y += dxPx * 0.012;
    },
    setCosmicLevel(level, immediate = false) {
      cosmicWanted = Math.max(0, Math.min(1, level));
      if (immediate) cosmicNow = cosmicWanted;
    },
    resetScreenAnchor() {
      anchorNow.started = false;
      // A cookie reach belongs to the old screen, unlike the shell's spin.
      lungePhase = null;
      eyePosition.copy(EYE_REST);
      eyeVelocity.set(0, 0, 0);
    },

    setFocusLevel(level) {
      focusLevel = level;
    },

    setScreenAnchor(xPx, yPx, radiusPx) {
      anchorWanted.x = xPx;
      anchorWanted.y = yPx;
      anchorWanted.r = radiusPx;
    },

    pointerDown(clientX, clientY) {
      if (film || parts) return;
      measureCanvas();
      /* Touching her stirs the floor she stands on (Chi, 2026-11-22). */
      ground.ripple(anchorNow.x, 0.8);
      idleSince = performance.now();
      /* A touch lets go of a return under way, where it is. */
      restFrom = null;
      lastTouchedAt = idleSince;
      moved = 0;
      viewTarget = null;
      rotation?.begin(performance.now());
      lastPointer.x = clientX;
      lastPointer.y = clientY;

      raycaster.setFromCamera(toNdc(clientX, clientY), camera);
      /* A furred skin parts under the finger (Chi, 2026-12-08: 摸到絨毛會被撥開). */
      outfit.touch(raycaster.ray);
      const hit = options.inspect ? [] : raycaster.intersectObject(eyeHit, false);
      if (hit.length > 0) {
        dragging = true;
        /* Drag in the plane facing the camera that passes through the eye,
           so the pull follows the finger instead of sliding away in depth. */
        const normal = new THREE.Vector3();
        camera.getWorldDirection(normal);
        dragPlane.setFromNormalAndCoplanarPoint(normal, hit[0].point);
        return;
      }
      orbiting = true;
    },

    pointerMove(clientX, clientY) {
      if (film || parts) return;
      measureCanvas();
      const dx = clientX - lastPointer.x;
      const dy = clientY - lastPointer.y;
      moved += Math.abs(dx) + Math.abs(dy);
      lastPointer.x = clientX;
      lastPointer.y = clientY;
      idleSince = performance.now();
      if (dragging || orbiting) {
        raycaster.setFromCamera(toNdc(clientX, clientY), camera);
        outfit.touch(raycaster.ray);
        tellPieces(clientX, clientY);
        aimLook(clientX, clientY);
      }

      if (dragging) {
        const point = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(dragPlane, point)) {
          model.worldToLocal(point);
          const fromRoot = point.sub(ARM_ROOT);
          if (fromRoot.length() > MAX_PULL) fromRoot.setLength(MAX_PULL);
          dragTarget.copy(ARM_ROOT).add(fromRoot);
        }
        return;
      }

      if (orbiting && rotation) {
        rotation.drag(dx, dy, performance.now());
      } else if (orbiting) {
        model.rotation.y += dx * 0.012;
        /* Clamped, because past a right angle there is nothing to look at:
           the shell's gap faces away and the eye is behind it. */
        pitch = THREE.MathUtils.clamp(pitch + dy * 0.008, -0.55, 0.55);
        model.rotation.x = pitch;
      }
    },

    setNavigationLean(radians) {
      navigationLeanTarget = options.reducedMotion ? 0 : THREE.MathUtils.clamp(radians, -0.04, 0.04);
    },

    setListening(level) {
      listenLevel = level === null ? null : THREE.MathUtils.clamp(level, 0, 1);
    },

    setEarmuffs(on) {
      earmuffsWanted = on;
    },

    lookAt(clientX, clientY) {
      if (clientX === null || clientY === undefined) {
        if (looking && !lookBackAt) lookBackAt = performance.now() + 700;
        outfit.setLook(null);
        return;
      }
      measureCanvas();
      tellPieces(clientX, clientY);
      aimLook(clientX, clientY);
    },

    setGaze(x, y) {
      gaze.x += (THREE.MathUtils.clamp(x, -1, 1) - gaze.x) * 0.09;
      gaze.y += (THREE.MathUtils.clamp(y, -1, 1) - gaze.y) * 0.09;
    },

    pointerCancel() {
      outfit.touch(null);
      outfit.setLook(null);
      if (looking) lookBackAt = performance.now() + 700;
      if (dragging || orbiting) rotation?.cancel();
      dragging = false;
      orbiting = false;
      eyeVelocity.set(0, 0, 0);
      idleSince = performance.now();
    },

    pointerUp() {
      outfit.touch(null);
      outfit.setLook(null);
      if (looking) lookBackAt = performance.now() + 700;
      if (film || parts) return;
      rotation?.release(performance.now(), orbiting && moved >= 6);
      if (dragging) {
        const progress = pullProgress();
        dragging = false;
        eyeVelocity.set(0, 0, 0);
        if (progress > OPEN_THRESHOLD) options.onPullOpen?.();
        else if (moved < 6) {
          // Everyone she wears hops with her (crowd.ts).
          if (!options.inspect) outfit.cheer?.();
          options.onTap?.(null);
        }
      } else if (orbiting && moved < 6) {
        options.onTap?.(options.inspect ? null : pieceUnder(lastPointer.x, lastPointer.y));
      }
      orbiting = false;
      idleSince = performance.now();
    },

    lungeAt(clientX, clientY) {
      if (film || parts || dragging || orbiting || lungePhase) return false;
      // An embedded canvas is not measured per frame; this is input, so now.
      if (embedded) measureCanvas();

      /* The cookie is a DOM element on the page, so its point is unprojected
         onto the same camera-facing plane through the eye that a finger drags
         in. That keeps a reach and a pull the same motion in the same space. */
      raycaster.setFromCamera(toNdc(clientX, clientY), camera);
      const normal = new THREE.Vector3();
      camera.getWorldDirection(normal);
      const eyeWorld = new THREE.Vector3();
      eyeGroup.getWorldPosition(eyeWorld);
      dragPlane.setFromNormalAndCoplanarPoint(normal, eyeWorld);

      const point = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(dragPlane, point)) return false;

      model.worldToLocal(point);
      const fromRoot = point.sub(ARM_ROOT);
      if (fromRoot.length() > MAX_PULL) fromRoot.setLength(MAX_PULL);
      dragTarget.copy(ARM_ROOT).add(fromRoot);

      lungePhase = "out";
      /* A ceiling, not a duration: the spring normally arrives well inside
         it, and this only catches a cookie it cannot physically reach. */
      lungeUntil = performance.now() + 700;
      idleSince = performance.now();
      return true;
    },

    isLunging() {
      return lungePhase !== null;
    },

    eyeScreenPosition() {
      return project(eyeGroup.position);
    },

    lookClosely(piece, immediate = false) {
      if (!piece) {
        if (!closeTo) return true;
        leavingClose = true;
        if (immediate) closeNow = 0;
        return true;
      }
      closeWanted = { x: piece.x, y: piece.y, r: piece.r, exact: piece.exact ?? false };
      if (piece.id === closeId && closeTo && !immediate) { leavingClose = false; return true; }
      const next = outfit.closeOn(piece.id);
      if (!next) return false;
      // From one piece to the next the camera glides across; from afar it starts on the piece.
      const near = closeNow > 0.2;
      closeTo = next; closeId = piece.id; leavingClose = false;
      if (!near) { next.read(closeMiddle); closeHalf = next.half; }
      closeTurn.yaw = closeTurn.pitch = 0;
      rotation?.stop();
      restFrom = null;
      if (immediate) { closeNow = 1; next.read(closeMiddle); closeHalf = next.half; }
      return true;
    },

    closeness() {
      return closeNow;
    },

    setBeside(next) {
      const id = next?.id ?? null;
      if (id !== besideId) {
        besideId = id;
        besideHeight = 0;
        besideSquash = besideSquashV = 0;
        const built = outfit.setBeside(id, besideInner);
        if (built.length) {
          /* Measured as built, then stood on its foot, its middle over the point. */
          besideHolder.position.set(0, 0, 0);
          besideHolder.scale.setScalar(1);
          besideInner.position.set(0, 0, 0);
          besideHolder.updateMatrixWorld(true);
          // The piece's own size, without the halo its life adds (outfit.ts).
          const box = (built[0].userData.besideBox as THREE.Box3 | undefined) ?? new THREE.Box3().setFromObject(besideInner);
          besideInner.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
          besideHeight = Math.max(1e-3, box.max.y - box.min.y);
          besideAspect = (box.max.x - box.min.x) / besideHeight;
          /* Compiled before it is seen, as a piece she puts on is. */
          const was = besideHolder.visible;
          besideHolder.visible = true;
          for (const piece of built) {
            compiling.add(piece);
            const compile = compileNew(piece)
              .finally(() => { compiling.delete(piece); compiles.delete(piece); piece.visible = true; });
            compiles.set(piece, compile);
            piece.visible = false;
          }
          besideHolder.visible = was;
          giveSouls();
        }
      }
      besideWanted = next && besideHeight > 0 ? { ...next } : null;
    },

    pressBeside(strength = 1) {
      if (!besideWanted) return;
      besideSquashV += 9 * strength;
      if (strength >= 0.8) {
        outfit.pressBeside();
        if (besideNow) ground.ripple(besideNow.cx, 0.45);
      }
    },

    besideBox() {
      if (!besideNow) return null;
      return { canvas, left: besideNow.cx - besideNow.w / 2, top: besideNow.floor - besideNow.h, width: besideNow.w, height: besideNow.h };
    },

    littleOnesAt() {
      const { width } = canvasSize();
      if (!width) return [];
      const size = model.getWorldScale(shellScale).x / unitsPerPixel();
      return outfit.littleOnes().map(({ middle, half }) => {
        const { x, y } = project(middle);
        // Nearer the camera, bigger.
        const near = size * (camera.position.z / Math.max(1, camera.position.z - model.localToWorld(middle).z));
        return { x, y, halfWidth: half.x * near, halfHeight: half.y * near };
      });
    },

    pieceUnder(clientX, clientY) {
      if (embedded) measureCanvas();
      return pieceUnder(clientX, clientY);
    },

    petUnder(clientX, clientY) {
      if (embedded) measureCanvas();
      const id = pieceUnder(clientX, clientY, false);
      return id && isLittleOne(id) ? id : null;
    },

    turnClose(dxPx, dyPx) {
      closeTurn.yaw = THREE.MathUtils.clamp(closeTurn.yaw + dxPx * 0.009, -1.5, 1.5);
      closeTurn.pitch = THREE.MathUtils.clamp(closeTurn.pitch + dyPx * 0.007, -0.6, 0.6);
    },

    stirPiece(id, strength = 1) {
      outfit.stir(id, strength);
    },

    speakPiece(id, strength, mouth) {
      outfit.speak(id, strength, mouth);
    },

    attendPiece(id) {
      outfit.attend(id);
    },

    greetPiece(id) {
      outfit.greet(id);
    },

    performPiece(id, move, after) {
      return outfit.perform(id, move, after);
    },

    playShow(id, show, room) {
      if (options.reducedMotion || closeId !== id || leavingClose) return false;
      staged.room = { ...room };
      closeTurn.yaw = closeTurn.pitch = 0;
      measureCanvas();
      return outfit.play(id, show);
    },

    performing() {
      return staged.on > 0;
    },

    guideShow(id, what) {
      outfit.guide(id, what);
    },

    showSight(id) {
      const sight = outfit.sight(id);
      if (!sight) return null;
      // Where the canvas is was read as the show began (and is again when the window changes): asked here, in the middle of a frame, it had every style on the page worked out once more.
      const rect = canvasRect(), size = canvasSize();
      const sx = rect.width / (size.width || 1), sy = rect.height / (size.height || 1);
      const { standing, limbs } = sight;
      const at = (point: THREE.Vector3) => { const p = project(point); return { x: rect.left + p.x * sx, y: rect.top + p.y * sy }; };
      const world = (point: THREE.Vector3) => at(model.worldToLocal(point));
      const middle = at(mouthPoint.copy(standing.middle));
      const edge = at(mouthPoint.copy(standing.middle).add(headPoint.set(standing.half.x, standing.half.y, 0)));
      const tip = (of: "hand" | "far" | "wing" | "wingFar") => limbs.tipOf(of, mouthPoint) ? world(mouthPoint) : null;
      const now = at(mouthPoint.copy(standing.now)), foot = at(mouthPoint.copy(standing.foot));
      const r = limbs.headOf(headPoint);
      let head = { x: now.x, y: now.y + (foot.y - now.y) * -0.5, r: Math.abs(foot.y - now.y) * 0.4 };
      if (r > 0) {
        headEdge.copy(headPoint).addScaledVector(headRight.setFromMatrixColumn(camera.matrixWorld, 0), r);
        const middleOf = world(headPoint), edgeOf = world(headEdge);
        head = { ...middleOf, r: Math.hypot(edgeOf.x - middleOf.x, edgeOf.y - middleOf.y) };
      }
      const mouth = limbs.mouthAt(mouthPoint) ? world(mouthPoint) : { x: head.x, y: head.y + head.r * 0.4 };
      const ring = at(mouthPoint.set(0, 0, 0)), top = at(mouthPoint.set(0, SHELL_RADIUS, 0));
      return {
        show: standing.show, s: standing.s, on: standing.on,
        waiting: sight.waiting, waited: sight.waited, touchedAt: sight.touchedAt, touching: sight.touching,
        middle, w: Math.abs(edge.x - middle.x), h: Math.abs(edge.y - middle.y), now, foot,
        hand: tip("hand") ?? tip("wing"), far: tip("far") ?? tip("wingFar"), head, mouth,
        her: { ...ring, r: Math.hypot(top.x - ring.x, top.y - ring.y), squeeze: headEdge.set(0, 0, 1).applyQuaternion(model.quaternion).z },
      };
    },

    setMoods(next) {
      outfit.setMoods(next);
    },

    strokePiece(id, k, u, v) {
      outfit.stroke(id, k, u, v);
    },

    setRipe(next) {
      for (const light of outfit.setRipe(next)) {
        compiling.add(light);
        light.visible = true;
        void compileNew(light).finally(() => { compiling.delete(light); });
      }
    },

    catchUp() {
      if (dressAgain && outfit.outgrown()) dressAgain();
      return this.outfitReady?.() ?? Promise.resolve();
    },

    holdPrograms() {
      for (const program of renderer.info.programs ?? []) {
        if (heldPrograms.has(program)) continue;
        heldPrograms.add(program);
        // One more user than its materials: never let go of before the context itself is.
        (program as unknown as { usedTimes: number }).usedTimes += 1;
      }
    },

    setCovered(next) {
      covered = next;
    },

    async compileAhead(form) {
      for (const object of oneOfEach(form)) {
        await nextTask();
        if (disposed) return;
        renderer.compile(only(object), camera, scene);
      }
    },

    async meetForm(form, stop) {
      const over = () => disposed || stop();
      const each = oneOfEach(form);
      form.visible = false;
      scene.add(form);
      try {
        await inTurn(async () => {
          for (const object of each) {
            await nextTask();
            if (over()) return;
            await renderer.compileAsync(only(object), camera, scene).catch(() => {});
          }
          if (!over()) await drawnFirst(each, FIRST_DRAWS_MS, stop);
        });
        // It is let go of now, and what was made for it is to be there when it is put on.
        if (!disposed) this.holdPrograms?.();
      } finally {
        scene.remove(form);
      }
      return !over() || !anyNew(each);
    },

    async drawAhead() {
      if (!disposed && covered) await drawnFirst(oneOfEach(scene), 1000);
    },

    pieceDrawn: id => outfit.drawn(id),

    mouthOf(id) {
      const r = outfit.mouthOf(id, mouthPoint, headPoint);
      if (r < 0) return null;
      if (embedded) measureCanvas();
      // On screen the canvas may be drawn scaled from its layout size.
      const rect = canvasRect(), size = canvasSize();
      const sx = rect.width / (size.width || 1), sy = rect.height / (size.height || 1);
      const mouth = project(mouthPoint), head = project(headPoint);
      // The head's radius across the screen: a point that far to the camera's right of its middle.
      model.localToWorld(headEdge.copy(headPoint));
      headEdge.addScaledVector(headRight.setFromMatrixColumn(camera.matrixWorld, 0), r * model.matrixWorld.getMaxScaleOnAxis());
      model.worldToLocal(headEdge);
      const edge = project(headEdge);
      return {
        x: rect.left + mouth.x * sx, y: rect.top + mouth.y * sy,
        hx: rect.left + head.x * sx, hy: rect.top + head.y * sy,
        r: Math.hypot((edge.x - head.x) * sx, (edge.y - head.y) * sy),
      };
    },

    formShadow(id, stage) {
      // What she is drawn with now is never let go of.
      const keep = new Set<THREE.BufferGeometry>();
      scene.traverse(child => {
        const geometry = (child as THREE.Mesh).geometry;
        if (geometry) keep.add(geometry);
      });
      try {
        return drawFormShadow(renderer, id, stage, keep);
      } catch {
        return null;
      }
    },

    resting() {
      if (film || parts || scan?.busy) return false;
      if (dragging || orbiting || lungePhase || flying || viewTarget || restFrom || closeTo) return false;
      if (rotation && !rotation.isCalm()) return false;
      if (listenLevel !== null || !settled(dilationNow, 1, 0.01)) return false;
      // Easing to a new place: a flight, the dial, a scroll. Her figure's own slow float lags it by under a pixel.
      if (!settled(anchorNow.x, anchorWanted.x, 1.5) || !settled(anchorNow.y, anchorWanted.y, 1.5) || !settled(anchorNow.r, anchorWanted.r, 0.5)) return false;
      // The eye's spring, still swinging back from a pull or a reach.
      if (eyeVelocity.lengthSq() > 1e-4 || eyePosition.distanceToSquared(EYE_REST) > 1e-4) return false;
      if (!settled(earmuffsScale, earmuffsWanted ? 1 : 0, 0.01) || !settled(cosmicNow, cosmicWanted, 0.01)) return false;
      // A lean on its way (the dial's); the Cosmic home's slow sway lags by less.
      if (!settled(navigationLean, navigationLeanTarget, 0.006)) return false;
      return !outfit.performing?.();
    },

    getState() {
      return {
        blink,
        stretch: stretchRatio,
        pull: pullProgress(),
        dragging,
        lunging: lungePhase,
      };
    },
  };
}

export { EYE_REST, MAX_STRETCH, REST_LENGTH };
