"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useOptionalInterfaceMode } from "@/contexts/InterfaceModeContext";
import { callEvolution } from "@/components/family/evolveCall";
import { metFriends } from "@/lib/shop/family";
import { useBesideHer } from "@/lib/shop/besideHer";
import { coveredWhole, makeHomeYumi, onRestingBeat, RESTLESS_EVENTS, RESTLESS_FOR_MS, sendAheadFor } from "@/lib/yumi3d/prepareWhenIdle";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";
import { parkYumiScene, relayedOptions, takeParkedYumiScene, type YumiSceneRelay } from "@/lib/yumi3d/sceneCache";
import { openMicGuide, voiceSignal, voiceStage } from "@/lib/voice/signal";
import type { YumiFeeling } from "@/lib/home/yumiFeel";
import { createFloorFloat, YUMI_FLOOR_RIPPLE, type FloorRippleDetail } from "@/lib/home/floorRipple";
import type { HerStage } from "@/lib/cosmic/coresRound";

const CALM: YumiFeeling = { gaze: null, lean: 0, dizzy: false };
import YumiLoading from "@/components/yumi3d/YumiLoading";
import styles from "./CosmicHomeYumi.module.css";

/* Up close, the notes of her little ones, and the egg (Chi, 2026-12-10):
   after the deck is drawn, never with it. Its code is sent for beside her
   scene's, when the deck mounts (Chi, 2026-12-19: 程式一次載完); only drawing
   it waits for her first frame. */
const loadFamily = () => import("@/components/family/HomeFamily");
const HomeFamily = lazy(loadFamily);

/** How far she draws in while the orbit of six is open around her. */
const SHRUNK = 0.92;

/*
 * How she behaves on the obsidian bridge (Chi, 2026-11-12), in order of
 * precedence: the mode crossing or a sheet over her; the reader's hand on
 * her; the search or the voice; coming back to rest; floating quietly.
 *
 * - Quiet: a float of about 2.5px every six seconds or so and a lean of
 *   under two degrees, never a turn of her own.
 * - Dragged: the full turn and its momentum, as everywhere. Once that has
 *   settled and she has been left alone for three seconds, she turns the
 *   shortest way back to three quarters over 1.4s (scene.ts setRest); not
 *   while the orbit is open or the search has the focus.
 * - The search: while its field has the focus, she looks down at it.
 * - The voice: the level the microphone's own meter already reads
 *   (lib/voice/signal.ts), smoothed, lifts her eye a little and lights a
 *   faint ring (the page's glow element). Nothing is drawn without it.
 * - Reading a picture: she faces the reader and waits.
 * - A core in the reader's hand, or at her mouth while she asks its word: she
 *   looks at it, and reaches for the one she eats (DeckCapsules says both, on
 *   the stage, with the events the Standard home's capsules do).
 */
const REST = { view: "three-quarter", afterMs: 3000, seconds: 1.4 } as const;
/** From letting go of her until she is back at rest. */
const BACK_AT_REST_MS = REST.afterMs + REST.seconds * 1000 + 300;
/** How far she reaches for what she eats, in her radii: into the opening of her C. */
const REACH = 0.58;
const FLOAT_PX = 2.5;
const FLOAT_MS = 6200;
const LEAN_RAD = 0.028;
const LEAN_MS = 7300;

export type YumiAttention = "idle" | "search" | "listening" | "scanning";

/*
 * Where she stands in her canvas, and how big.
 * - "square": the old deck's square core; her shell fills 44% of it.
 * - "stage": the obsidian bridge's whole stage. Her shell is about half the
 *   stage's width, a little above its middle, and never so tall that a hat
 *   above her or a charm below leaves the frame.
 */
function anchorFor(fit: "square" | "stage", width: number, height: number) {
  if (fit === "square") return { x: width / 2, y: height / 2, r: Math.min(width, height) * 0.44 };
  return { x: width / 2, y: height * 0.47, r: Math.min(width * 0.25, height * 0.29) };
}

/*
 * Her reflection on the bridge (Chi, 2026-11-21): the obsidian is a mirror
 * a little under her, where the pool of light lies. The floor line is that
 * far below her shell's foot, in her own radii, and her canvas reaches past
 * the stage's foot far enough for the reflection to fade out (the console
 * under the stage is glass enough to show it; CommandDeck.module.css).
 */
const FLOOR_BELOW = 1.14;
const REFLECTION_ROOM = 1.6;
/*
 * And above the stage, behind the readings, in her radii: a little one grown
 * into a guardian stands behind her, and its crown and wings rise past the
 * stage's top. They were cut flat along it (Chi, 2026-12-13: 寵物不應該被上面的
 * UI 擋到); now they show through the readings' frosted glass
 * (CommandDeck.module.css) and fade out into the night above it.
 */
const SKY_ROOM = 1.5;
/*
 * And to either side, over the page's own margin to the screen's edge, as
 * the horizon and the sheen reach (1rem, CommandDeck.module.css): a grown
 * one's tail or wing was cut along a line just short of it.
 */
const sideRoom = () => Math.round(parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
/** How much of that room, from its top, the fade takes. */
const SKY_FADE = 0.5;

/** The floor line under her stand, in the stage's px. */
export function cosmicFloorFor(width: number, height: number) {
  const anchor = anchorFor("stage", width, height);
  return anchor.y + anchor.r * FLOOR_BELOW;
}

/** Where her eye goes for what the page is doing; x and y in -1..1. */
function gazeFor(attention: YumiAttention, voice: number, now: number) {
  /* Down at the field, about fifteen degrees: plainly looking, the pupil
     still well inside the eye. */
  if (attention === "search") return { x: 0, y: 0.85 };
  if (attention === "listening") return { x: 0.06 * Math.sin(now / 480) * voice, y: -0.06 - 0.14 * voice };
  return { x: 0, y: 0 };
}

/**
 * Both homes borrow the same scene. Until it draws the shared loader holds her
 * place; no flat Yumi stands in. On a device that draws no 3D it is her photo
 * that comes (Chi, 2026-12-29: lib/home/stillYumi.ts), and the still ring stays
 * only where neither can be had.
 */
export default function CosmicHomeYumi({
  paused,
  fit = "square",
  shrink = false,
  attention = "idle",
  holdRest = false,
  glowRef,
  stageNow,
}: {
  paused: boolean;
  fit?: "square" | "stage";
  /** Draw in a little, for the orbit of six around her. */
  shrink?: boolean;
  /** What the page is doing, for where she looks. */
  attention?: YumiAttention;
  /** No coming back to rest just now: the orbit is open, or the search has the focus. */
  holdRest?: boolean;
  /** Given the voice's level as --voice-level while she listens, for a faint ring. */
  glowRef?: RefObject<HTMLElement | null>;
  /** Filled in with who is on the stage and where, for the cores that stand round her; null while she is being turned. */
  stageNow?: RefObject<(() => HerStage | null) | null>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mode = useOptionalInterfaceMode();
  /* At most three of her little ones here, the rest at home (lib/shop/besideHer.ts). */
  const home = useBesideHer();
  const outfit = home.outfit;
  const stateRef = useRef({ paused, mode, outfit, shrink, fit, attention, holdRest, glowRef, stageNow });
  const [live, setLive] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  /* The camera close to one piece she wears (components/family/PieceCloseUp.tsx):
     her canvas is that layer's meanwhile, as big as the window, and she
     stands in it where the stage stands on the screen. */
  const [closePiece, setClosePiece] = useState<string | null>(null);
  const lendRef = useRef<((slot: HTMLElement) => { handle: YumiSceneHandle; giveBack: () => void } | null) | null>(null);
  const lendCanvas = useCallback((slot: HTMLElement) => lendRef.current?.(slot) ?? null, []);
  /* Her scene, for the egg that stands beside her (components/family/EggAtHome.tsx). */
  const sceneRef = useRef<YumiSceneHandle | null>(null);
  const sceneNow = useCallback(() => sceneRef.current, []);
  useEffect(() => {
    stateRef.current = { paused, mode, outfit, shrink, fit, attention, holdRest, glowRef, stageNow };
  }, [paused, mode, outfit, shrink, fit, attention, holdRest, glowRef, stageNow]);
  /* The souls of what she wears, and what friends do together, before she is dressed (sendAheadFor). */
  useEffect(() => { sendAheadFor(outfit); }, [outfit]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let frameId = 0;
    let visible = true;
    let pointer: number | null = null;
    const parked = takeParkedYumiScene();
    const canvas = parked?.canvas ?? document.createElement("canvas");
    canvas.className = styles.canvas;
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    const relay: YumiSceneRelay = parked?.relay ?? { current: {} };
    /* A tap on her in her earmuffs is the way to turn the microphone on
       (Chi, 2026-11-27); otherwise a tap is only her eye's pull. */
    relay.current = {
      onFriends: id => { metFriends(id); },
      onTap: piece => {
        if (voiceStage.deaf) { openMicGuide(); return; }
        /* On something she wears, the camera goes up to it (Chi,
           2026-12-10: 首頁靠近看); the old square core has no room for it. */
        const state = stateRef.current;
        if (piece && state.fit === "stage" && state.attention === "idle" && !state.shrink && handle?.lookClosely && !callEvolution(piece)) setClosePiece(piece);
      },
    };
    let handle: YumiSceneHandle | null = parked?.handle ?? null;
    sceneRef.current = handle;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* A sheet over her, from what the page does rather than a query every
       frame: looked for again only when the page's tree changes. */
    const hasModal = () => !!document.querySelector('[aria-modal="true"]');
    let modalOpen = hasModal();
    const modalWatch = new MutationObserver(() => { modalOpen = hasModal(); });
    modalWatch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-modal"] });

    const blocked = () => stateRef.current.paused || !!stateRef.current.mode?.modeTransition || modalOpen;
    /* The canvas reaches below the stage for her reflection, over the
       console; only the stage itself takes a touch, so the host (the
       stage's own box) listens and the canvas lets every touch through. */
    const surface = host;
    let letGoAt = Number.NEGATIVE_INFINITY;
    const down = (event: PointerEvent) => {
      if (!handle || blocked() || !event.isPrimary || event.button !== 0 || pointer !== null) return;
      pointer = event.pointerId;
      surface.setPointerCapture?.(pointer);
      handle.pointerDown(event.clientX, event.clientY);
    };
    const move = (event: PointerEvent) => {
      if (pointer === event.pointerId) handle?.pointerMove(event.clientX, event.clientY);
    };
    const finish = (event: PointerEvent) => {
      if (pointer !== event.pointerId) return;
      pointer = null;
      letGoAt = performance.now();
      if (event.type === "pointerup") handle?.pointerUp();
      else handle?.pointerCancel?.();
      if (surface.hasPointerCapture?.(event.pointerId)) surface.releasePointerCapture(event.pointerId);
    };
    const cancel = () => {
      if (pointer === null) return;
      const id = pointer;
      pointer = null;
      handle?.pointerCancel?.();
      if (surface.hasPointerCapture?.(id)) surface.releasePointerCapture(id);
    };
    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", finish);
    surface.addEventListener("pointercancel", finish);
    surface.addEventListener("lostpointercapture", finish);

    /* Measured on resize only, never in the frame. */
    let box = { width: 0, height: 0 };
    /* Where the stage's corner is in her canvas: the window's, while it is lent. */
    let lent: HTMLElement | null = null;
    let corner = { x: 0, y: 0 };
    let scale = stateRef.current.shrink ? SHRUNK : 1;
    let floatY = 0;
    const place = () => {
      if (!handle || !box.width) return;
      const anchor = anchorFor(stateRef.current.fit, box.width, box.height);
      handle.setScreenAnchor(corner.x + anchor.x, corner.y + anchor.y + floatY, anchor.r * scale);
    };
    let floorTold: number | null = null;
    let roomTold = 0;
    const resize = () => {
      if (!handle) return;
      /* The stage's own size, before any arrival transform on it. */
      const width = host.clientWidth;
      const height = host.clientHeight;
      box = { width, height };
      const reflecting = stateRef.current.fit === "stage" && width > 0 && height > 0;
      if (reflecting) {
        const anchor = anchorFor("stage", width, height);
        const floor = Math.round(cosmicFloorFor(width, height) * 2) / 2;
        const below = Math.max(0, Math.ceil(floor + anchor.r * REFLECTION_ROOM - height));
        const above = lent ? 0 : Math.ceil(anchor.r * SKY_ROOM);
        const aside = sideRoom();
        canvas.style.width = lent ? "" : `${width + aside * 2}px`;
        canvas.style.marginLeft = lent ? "" : `${-aside}px`;
        canvas.style.height = (below || above) && !lent ? `${height + below + above}px` : "";
        canvas.style.marginTop = above ? `${-above}px` : "";
        const fade = above ? `linear-gradient(to bottom, transparent, #000 ${Math.round(above * SKY_FADE)}px)` : "";
        canvas.style.maskImage = fade;
        canvas.style.setProperty("-webkit-mask-image", fade);
        // The stage's corner, in her canvas: as far into it as the canvas reaches past the stage.
        if (!lent) corner = { x: aside, y: above };
        // Those beside her are arranged for how she rests here, and to fit.
        const room = Math.round(((width / 2 + aside) / anchor.r) * 20) / 20;
        if (room !== roomTold) {
          roomTold = room;
          handle.setRest?.({ ...REST, room });
        }
        stateRef.current.glowRef?.current?.style.setProperty("--yumi-floor", `${floor}px`);
        const figure = host.parentElement;
        figure?.style.setProperty("--her-floor", `${floor}px`);
        figure?.style.setProperty("--her-radius", `${anchor.r.toFixed(1)}px`);
        if (floor + corner.y !== floorTold) {
          floorTold = floor + corner.y;
          /* Its rings run on across the whole obsidian, back to a horizon at
             her eye and off the screen, ice on their crests (Chi,
             2026-12-07: 透視無邊地面; lib/yumi3d/floorWater.ts). */
          handle.setGround?.({
            kind: "reflection",
            floorY: floor + corner.y,
            endless: { horizon: anchor.y + corner.y, crest: 0xd8fbff, trough: 0x010407, light: 0.75, shade: 0.4 },
            breathing: !reduced,
          });
        }
      }
      handle.resize();
      place();
    };
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(host);
    /* Who is on the stage, as she stands at rest: turned by hand she sweeps
       everyone beside her round, and she comes back to it by herself. */
    const onStage = () => {
      const width = host.clientWidth, height = host.clientHeight;
      if (!width || !height || lent || pointer !== null || performance.now() - letGoAt < BACK_AT_REST_MS) return null;
      return {
        width,
        height,
        her: anchorFor("stage", width, height),
        littleOnes: (handle?.littleOnesAt?.() ?? []).map(({ x, y, halfWidth, halfHeight }) => ({
          left: x - halfWidth - corner.x,
          top: y - halfHeight - corner.y,
          right: x + halfWidth - corner.x,
          bottom: y + halfHeight - corner.y,
        })),
      };
    };
    const { stageNow: told } = stateRef.current;
    if (told) told.current = onStage;
    /* From one canvas box to the other she does not move on the screen: the
       new place is taken at once, not flown to, and drawn before the paint. */
    const settle = () => {
      if (!handle) return;
      handle.resetScreenAnchor?.();
      resize();
      handle.frame(performance.now());
    };
    lendRef.current = slot => {
      if (!handle?.lookClosely || cancelled) return null;
      cancel();
      const stage = host.getBoundingClientRect(), there = slot.getBoundingClientRect();
      lent = slot;
      corner = { x: stage.left - there.left, y: stage.top - there.top };
      slot.appendChild(canvas);
      settle();
      return {
        handle,
        giveBack: () => {
          if (lent !== slot) return;
          lent = null;
          corner = { x: 0, y: 0 };
          // The screen has gone meanwhile: the canvas is parked or gone with it.
          if (cancelled) return;
          host.appendChild(canvas);
          settle();
        },
      };
    };

    /*
     * One loop, and only while she can be seen: it stops scheduling itself
     * when she leaves the screen or the page is hidden, and is woken again
     * when she comes back. The scene caps a frame's step, so a return from
     * the background is never one large jump.
     */
    let first = true;
    let dressed: unknown = null;
    let heldRest: boolean | null = null;
    let voice = 0;
    let lastNow = 0;
    let lean = 0;
    /* The phone's tilt and shake (lib/home/yumiFeel.ts), loaded with her
       scene rather than with the page. */
    let feel: ReturnType<typeof import("@/lib/home/yumiFeel").createYumiFeel> | null = null;
    void import("@/lib/home/yumiFeel").then(module => {
      if (cancelled) return;
      feel = module.createYumiFeel(reduced);
    }).catch(() => {});
    const running = () => visible && document.visibilityState === "visible" && !cancelled;
    /* A ring on her floor from a point of the window (a room's key tapped:
       Chi, 2026-12-07, 點功能按鍵時), and the six rooms riding on the rings
       while the orbit is open (周圍按鍵跟著浮起), as on the Standard home. */
    const floorFloat = createFloorFloat();
    const onFloorRipple = (event: Event) => {
      const detail = (event as CustomEvent<FloorRippleDetail>).detail;
      if (!handle || !detail) return;
      handle.rippleAt?.(detail.x - canvas.getBoundingClientRect().left, detail.strength);
      wake();
    };
    window.addEventListener(YUMI_FLOOR_RIPPLE, onFloorRipple);
    /** Her eye, in the window. */
    const eyeNow = () => {
      if (!handle) return null;
      const { left, top } = canvas.getBoundingClientRect(), { x, y } = handle.eyeScreenPosition();
      return { x: left + x, y: top + y };
    };
    let watched: { x: number; y: number } | null = null;
    const onWatch = (event: Event) => { watched = (event as CustomEvent<{ x: number; y: number } | null>).detail; };
    const onBite = () => {
      const eye = eyeNow();
      if (eye) handle?.lungeAt(eye.x + anchorFor(stateRef.current.fit, box.width, box.height).r * REACH, eye.y);
    };
    const stage = stateRef.current.glowRef?.current;
    stage?.addEventListener("yumi-cookie-gaze", onWatch);
    stage?.addEventListener("yumi-cookie-bite", onBite);
    /* The last touch, scroll, wheel or key on the page (prepareWhenIdle.ts). */
    let lastInput = Number.NEGATIVE_INFINITY;
    const onInput = () => { lastInput = performance.now(); };
    for (const type of RESTLESS_EVENTS) window.addEventListener(type, onInput, { capture: true, passive: true });
    const frame = (now: number) => {
      frameId = 0;
      if (!handle || !running()) return;
      const state = stateRef.current;
      /* Thirty frames a second while nothing is going on, as on the
         Standard home (Chi, 2026-12-20: 靜止時每秒畫 30 張): untouched for a
         moment, not held, the orbit in, nothing asked or listened to, and
         she and her little ones resting. The frame between is skipped whole. */
      const resting =
        now - lastInput > RESTLESS_FOR_MS && pointer === null && !state.shrink &&
        state.attention === "idle" && voiceStage.phase !== "listening" &&
        (handle.resting?.() ?? false);
      if (resting && lastNow && !onRestingBeat(now)) {
        frameId = requestAnimationFrame(frame);
        return;
      }
      const dt = lastNow ? Math.max(0, Math.min(0.05, (now - lastNow) / 1000)) : 1 / 60;
      lastNow = now;
      // What she bought in the shop, put on before the frame that shows her.
      if (dressed !== state.outfit) {
        dressed = state.outfit;
        handle.setOutfit?.(state.outfit);
      }
      // Lit for the deck from her first frame here, not eased into it.
      handle.setCosmicLevel?.(1, first);
      first = false;

      const quiet = blocked();
      handle.setRotationPaused?.(state.paused || modalOpen);
      const hold = state.holdRest || quiet;
      if (hold !== heldRest) {
        heldRest = hold;
        handle.holdRest?.(hold);
      }

      /* The voice's level, quick to rise and slow to fall. */
      const level = state.attention === "listening" ? voiceSignal.level : 0;
      voice += (level - voice) * (1 - Math.exp(-dt * (level > voice ? 16 : 4)));
      const glow = state.glowRef?.current;
      if (glow && (voice > 0.002 || glow.style.getPropertyValue("--voice-level") !== "0")) {
        glow.style.setProperty("--voice-level", voice > 0.002 ? voice.toFixed(3) : "0");
      }
      const feeling = feel?.step(now, dt) ?? CALM;
      const felt = state.attention === "idle" && !quiet ? feeling.gaze : null;
      /* At the key that was pressed while it listens, the pupil opening
         with the voice; earmuffs with no microphone (Chi, 2026-11-27). Else
         at the core that is given to her. */
      const hearing = voiceStage.phase === "listening";
      handle.setListening?.(hearing ? voiceSignal.level : null);
      handle.setEarmuffs?.(voiceStage.deaf);
      const lookAt = reduced ? null : hearing ? voiceStage.mic : watched;
      const eye = lookAt && eyeNow();
      const gaze = lookAt && eye
        ? { x: (lookAt.x - eye.x) / 180 + 0.05 * Math.sin(now / 480) * voice, y: (lookAt.y - eye.y) / 180 }
        : felt ?? gazeFor(state.attention, voice, now);
      handle.setGaze?.(gaze.x, gaze.y);

      /* Floating quietly; still under the reader's hand, and under reduced motion. */
      const floating = !reduced && pointer === null && !quiet;
      const wantedFloat = floating ? Math.sin((now / FLOAT_MS) * Math.PI * 2) * FLOAT_PX : 0;
      const wantedLean = floating
        ? Math.sin((now / LEAN_MS) * Math.PI * 2 + 1.1) * LEAN_RAD + (state.attention === "idle" ? feeling.lean : 0)
        : 0;
      lean += (wantedLean - lean) * Math.min(1, dt * 3);
      handle.setNavigationLean?.(lean);
      /* Drawn in for the orbit, or out again; placed when anything moved. */
      const wantedScale = state.shrink ? SHRUNK : 1;
      const nextScale = reduced || Math.abs(wantedScale - scale) < 0.002 ? wantedScale : scale + (wantedScale - scale) * 0.2;
      if (nextScale !== scale || Math.abs(wantedFloat - floatY) > 0.01) {
        scale = nextScale;
        floatY = wantedFloat;
        place();
      }

      // Under a reveal over the whole screen she is stepped, not drawn (coveredWhole, lib/yumi3d/prepareWhenIdle.ts).
      handle.frame(now, !coveredWhole(), resting);
      if (state.shrink && !reduced) {
        floorFloat.step(state.glowRef?.current ?? null, handle.floorWaveAt, canvas.getBoundingClientRect().left);
      } else floorFloat.settle();
      frameId = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!frameId && handle && running()) {
        lastNow = 0;
        frameId = requestAnimationFrame(frame);
      }
    };
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    visibilityObserver.observe(host);
    const onVisibility = () => {
      if (document.visibilityState !== "visible") cancel();
      wake();
    };
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", onVisibility);

    const ready = handle ? Promise.resolve(handle) : makeHomeYumi(canvas, relayedOptions(relay, reduced), "yumi-cosmic", () => !cancelled);
    void loadFamily().catch(() => {});
    void ready.then(created => {
      // Nothing comes only to a home already left.
      if (cancelled || !created) { if (!parked) created?.dispose(); return; }
      handle = created;
      sceneRef.current = created;
      handle.pointerCancel?.();
      handle.setFocusLevel(0);
      handle.resetScreenAnchor?.();
      /* A still stand here: three quarters from her first frame, and back
         to it after a turn (the Standard home gets its cruise back as she
         leaves, below). */
      handle.setView?.(REST.view, true);
      handle.setRest?.(REST);
      resize();
      // A first frame now, so the canvas is never shown empty.
      frame(performance.now());
      // Reported once the canvas is shown (the effect below), not here: the
      // frame is drawn, but the class that makes it visible is not committed.
      setLive(true);
    }).catch(() => {
      /* Neither her scene nor her photo: the still ring stays, and as the
         deck around her is drawn the crossing may lift. */
      if (!cancelled) setUnavailable(true);
      stateRef.current.mode?.markHomeModeReady?.("yumi-cosmic", "scene");
    });
    return () => {
      cancelled = true;
      lendRef.current = null;
      sceneRef.current?.setBeside?.(null);
      sceneRef.current = null;
      cancelAnimationFrame(frameId);
      frameId = 0;
      sizeObserver.disconnect();
      visibilityObserver.disconnect();
      modalWatch.disconnect();
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(YUMI_FLOOR_RIPPLE, onFloorRipple);
      stage?.removeEventListener("yumi-cookie-gaze", onWatch);
      stage?.removeEventListener("yumi-cookie-bite", onBite);
      if (told) told.current = null;
      for (const type of RESTLESS_EVENTS) window.removeEventListener(type, onInput, { capture: true });
      floorFloat.settle();
      cancel();
      feel?.dispose();
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", finish);
      surface.removeEventListener("pointercancel", finish);
      surface.removeEventListener("lostpointercapture", finish);
      stateRef.current.glowRef?.current?.style.setProperty("--voice-level", "0");
      /* The scene is shared: no reflection, and its own height, for the next. */
      canvas.style.height = "";
      canvas.style.width = "";
      canvas.style.marginTop = "";
      canvas.style.marginLeft = "";
      canvas.style.maskImage = "";
      canvas.style.removeProperty("-webkit-mask-image");
      if (handle) {
        handle.setGround?.(null);
        handle.pointerCancel?.();
        /* The scene is shared: hand it back as the Standard home expects it. */
        handle.setRest?.(null);
        handle.holdRest?.(false);
        handle.setNavigationLean?.(0);
        handle.setGaze?.(0, 0);
        parkYumiScene({ canvas, handle, relay });
      }
      canvas.remove();
    };
  }, []);

  const markHomeModeReady = mode?.markHomeModeReady;
  const waiting = mode?.homeModeTransition?.step === "waiting";
  useEffect(() => {
    if (live && waiting) markHomeModeReady?.("yumi-cosmic", "scene");
  }, [live, waiting, markHomeModeReady]);

  return <div className={styles.figure} data-fit={fit} data-cosmic-yumi-live={live ? "true" : "false"}>
    <YumiLoading state={live ? "done" : unavailable ? "unavailable" : "loading"} />
    <div ref={hostRef} className={styles.host} />
    {live && fit === "stage" && (
      <Suspense fallback={null}>
        <HomeFamily
          outfit={outfit}
          home={home}
          piece={closePiece}
          onPiece={setClosePiece}
          lend={lendCanvas}
          scene={sceneNow}
          calm={!paused && !shrink && attention === "idle" && !holdRest && !mode?.modeTransition}
        />
      </Suspense>
    )}
  </div>;
}
