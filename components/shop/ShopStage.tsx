"use client";

import { Check, Minus, Plus, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type WheelEvent } from "react";

import YumiLoading from "@/components/yumi3d/YumiLoading";
import type { Scene } from "@/lib/shop/atmosphere";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { LIVING_FAMILY_MARKS, type LivingFamilyKey } from "@/lib/shop/livingSkinCollection";
import type { YumiSceneHandle, YumiView } from "@/lib/yumi3d/scene";
import { isScrolling } from "@/lib/shop/scrollQuiet";
import { loadYumiScene } from "@/lib/yumi3d/prepareWhenIdle";
import { pauseThumbnails } from "@/lib/shop/thumbnailQueue";
import type { DressScanPhase } from "@/lib/yumi3d/dressScan";
import { metFriends } from "@/lib/shop/family";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { soulWorld } from "@/lib/yumi3d/souls/world";

import OrbitalBackdrop from "./OrbitalBackdrop";
import StationDock from "./StationDock";
import styles from "./YumiShop.module.css";

/* =========================================================
   The try-on stand

   Yumi's own scene (lib/yumi3d/scene.ts) in its inspect mode: any drag
   turns her freely in every direction, two fingers or the buttons zoom, and
   the set views turn her to face, side or back. A turn eases out and stays
   where it was left; changing a piece, the language or the mode never
   resets the camera.

   One canvas, drawn only while it is on screen and the page is visible.
   Gestures are taken only on the stand itself (touch-action: none there),
   so the catalogue under it scrolls normally.

   Side by side (Chi, 2026-12-07: 左右對照試穿): a second Yumi on a second
   canvas over the first, for as long as two looks are compared. Both stand
   on the one pad, drawn in the same frame from the same clock, and every
   drag, pinch and view goes to both, so they turn as one. The second scene
   exists only while comparing; each Yumi is drawn smaller, so the two cost
   about what one did, and neither draws a reflection.

   Under a Living Specimen the stand changes its light to the texture's
   (Chi, 2026-12-07: 舞台跟著質感換光): a light box for the X-ray glass, a
   scanner's grid for the point scan, a black macro field for the iris, a
   grey microscope studio for the fur. CSS only, one layer, under her.
   ========================================================= */

export type StageComparison = {
  left: YumiOutfit;
  right: YumiOutfit;
  leftLabel: string;
  rightLabel: string;
  onChoose: (side: "left" | "right") => void;
  onEnd: () => void;
  labels: { choose: string; end: string; comparing: string };
};

export type ShopStageLabels = {
  stage: string;
  hint: string;
  views: string;
  front: string;
  side: string;
  back: string;
  resetView: string;
  zoomIn: string;
  zoomOut: string;
  unavailable: string;
};

/** Full frame rate for a while: she is being handled, or easing after it. */
function wake(until: { current: number }, ms = 1600) {
  until.current = performance.now() + ms;
}

const ZOOM_MIN = 0.7;
const ZOOM_MAX = 1.8;

/* Yumi's way onto the stand (Chi, 2026-11-12: "光柱傳送降落"): a beam
   drops onto the pad, points of light pour down it, she comes down into
   place out of them, and the pad's rim and its three lights pulse as she
   lands. The first time she is drawn, a beat after the page opens so the
   shop's scan has reached the stand; about a second and a half; a touch
   on the stand ends it. Not under reduced motion. */
const BEAM_AFTER_MS = 240;
const BEAM_MS = 1600;
/* Where in the beam she sets down: yumi-beam-in's 78%, after its delay. */
const BEAM_LANDS_MS = 990;

function reducedMotion() {
  return typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
}
const MOTES = Array.from({ length: 16 }, (_, i) => ({
  x: `${Math.round(((i * 37) % 17 - 8) * 5.5)}px`,
  delay: `${80 + ((i * 53) % 11) * 55}ms`,
}));

export default function ShopStage({
  outfit,
  isCosmic,
  labels,
  corner,
  scene,
  celebrateKey,
  holdScene = false,
  arrival = "beam",
  light = null,
  compare = null,
  pets = null,
  onDressed,
}: {
  outfit: YumiOutfit;
  isCosmic: boolean;
  labels: ShopStageLabels;
  /** The weather on Earth below her window (lib/shop/atmosphere). */
  scene: Scene;
  /** Changes once per purchase, for the sky's celebration. */
  celebrateKey: number;
  /** What she wears is not known yet (the wardrobe is loading): her scene
      waits for it, so her first dress is her own and not an empty one with
      a try-on ring after it. Built behind the shop's doors since
      2026-12-19 (Chi: 門後先做好 Yumi): the doors are the compositor's. */
  holdScene?: boolean;
  /** How she comes onto the stand: her beam, or (the boutique way in) she is
      simply drawn under the velvet the shop's entrance lifts off her. */
  arrival?: "beam" | "velvet";
  /** A control for the stand's top right: the mode switch, which is its lighting. */
  corner?: ReactNode;
  /** The texture of the Living Specimen she wears, for the stand's light. */
  light?: LivingFamilyKey | null;
  /** Two looks side by side, or none. */
  compare?: StageComparison | null;
  /** The paw key, who of her little ones stands beside her: over the reset key. */
  pets?: ReactNode;
  /** Once, when she is drawn with all she wears (or would have been). */
  onDressed?: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<YumiSceneHandle | null>(null);
  const zoomRef = useRef(1);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);
  /* A drag's horizontal speed, handed to the sky as wind. */
  /* Until when she is being handled (or easing after it): full frame rate.
     At rest she only blinks, and every other frame is plenty. */
  const activeUntil = useRef(0);
  const [live, setLive] = useState(false);
  const arrivalRef = useRef(arrival);
  const [failed, setFailed] = useState(false);
  const [turned, setTurned] = useState(false);
  const [view, setView] = useState<YumiView | null>("three-quarter");
  const [beam, setBeam] = useState<"off" | "wait" | "in">("off");
  /* The try-on scan (lib/yumi3d/dressScan.ts; Chi, 2026-12-07: 掃描環切換,
     台座發射掃描光, 掃描音效): the pad's rim flares as it fires the ring and
     as the ring comes home, the stand runs at full rate while it passes, and
     the sound is the interface's own (on where Settings allow). */
  const [padPulse, setPadPulse] = useState(0);
  const onDressScan = (phase: DressScanPhase, seconds: number) => {
    if (phase === "launch") {
      setPadPulse(n => n + 1);
      wake(activeUntil, 2600);
    } else if (phase === "sweep") {
      interfaceSounds.dress(seconds);
    } else if (phase === "done" && seconds > 0) {
      interfaceSounds.dressed(isCosmic);
    } else if (phase === "home") {
      setPadPulse(n => n + 1);
    }
  };
  const onDressScanRef = useRef(onDressScan);
  useEffect(() => { onDressScanRef.current = onDressScan; });
  const onDressedRef = useRef(onDressed);
  useEffect(() => { onDressedRef.current = onDressed; });
  const mountedAt = useRef(0);
  /* Her scene's construction, waiting while the way in plays. */
  const holdRef = useRef(holdScene);
  const startRef = useRef<(() => void) | null>(null);

  /* The look on the main Yumi: the left of a comparison, else the one in hand. */
  const shown = compare ? compare.left : outfit;
  const outfitRef = useRef(shown);
  const cosmicRef = useRef(isCosmic);

  useEffect(() => {
    outfitRef.current = shown;
    handleRef.current?.setOutfit?.(shown);
    wake(activeUntil);
  }, [shown]);

  /* The second Yumi, while comparing. */
  const twinCanvasRef = useRef<HTMLCanvasElement>(null);
  const twinRef = useRef<YumiSceneHandle | null>(null);
  const [twinLive, setTwinLive] = useState(false);
  const comparing = compare !== null;
  const right = compare?.right;
  const rightRef = useRef(right);
  useEffect(() => {
    rightRef.current = right;
    if (right) twinRef.current?.setOutfit?.(right);
    wake(activeUntil);
  }, [right]);

  /*
   * Her reflection in the plinth's polished top, in both modes (Chi,
   * 2026-11-21: 全部統一像 cosmic 一樣倒影): ice light in Cosmic, warm gold
   * on the Standard stone. Kept to the top face. The plinth is
   * laid out by CSS, so its face is measured whenever the stand's size
   * changes, in the canvas's own pixels (the stand may be scaled while the
   * catalogue scrolls; its layout is not).
   */
  const plinthRef = useRef<{ floorY: number; clip: { x: number; y: number; rx: number; ry: number } } | null>(null);
  /* She floats a little over the pad, and a mirror that far under her
     would put her whole reflection past the top face's edge. So the
     polished top is taken to be just under her feet (followed through a
     zoom, in loopOnce). */
  const feetRef = useRef<number | null>(null);
  const applyGround = () => {
    const handle = handleRef.current;
    const plinth = plinthRef.current;
    if (!handle) return;
    handle.setGround?.(plinth && !twinRef.current
      ? {
          kind: "reflection",
          floorY: Math.min(plinth.floorY, feetRef.current ?? plinth.floorY),
          clip: plinth.clip,
          strength: cosmicRef.current ? 1.1 : 1,
          shade: cosmicRef.current ? 0.82 : 0.45,
          tint: cosmicRef.current ? 0xb8e8e5 : 0xe8c890,
          /* Water rings over the whole face, back and sides too (Chi,
             2026-12-07: 完整水環＋邊緣反彈): ice light on the obsidian; on
             the pale stone the trough's warm shade is what reads, with a
             white crest. */
          water: cosmicRef.current
            ? { crest: 0xd8fbff, trough: 0x010407, light: 0.85, shade: 0.4 }
            : { crest: 0xfffdf6, trough: 0x6a5238, light: 0.85, shade: 0.34 },
          breathing: !reducedMotion(),
        }
      : null);
  };
  const applyGroundRef = useRef(applyGround);
  useEffect(() => { applyGroundRef.current = applyGround; });

  useEffect(() => {
    cosmicRef.current = isCosmic;
    handleRef.current?.setCosmicLevel?.(isCosmic ? 1 : 0);
    twinRef.current?.setCosmicLevel?.(isCosmic ? 1 : 0);
    applyGroundRef.current();
    wake(activeUntil);
  }, [isCosmic]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;

    let handle: YumiSceneHandle | null = null;
    let raf = 0;
    let cancelled = false;
    mountedAt.current = performance.now();
    let onScreen = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const observer = typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(entries => { onScreen = entries.some(e => e.isIntersecting); });
    observer?.observe(box);

    /* The canvas's size, read when it changes rather than on every frame:
       a layout read per frame during a scroll forces layout per frame. */
    let size = { width: canvas.clientWidth, height: canvas.clientHeight };
    const loopOnce = (now: number) => {
      if (!handle) return;
      const rect = size;
      /* Sized by the shorter side, a little high of centre: a hat adds
         more above her than a charm hangs below. */
      const twin = twinRef.current;
      if (twin) {
        // Two on the pad: each a little smaller, either side of its middle,
        // and higher, clear of the bar with their names along the foot.
        const radius = Math.min(rect.width * 0.17, rect.height * 0.21) * zoomRef.current;
        handle.setScreenAnchor(rect.width * 0.29, rect.height * 0.41, radius);
        twin.setScreenAnchor(rect.width * 0.71, rect.height * 0.41, radius);
        handle.frame(now);
        twin.frame(now);
        return;
      }
      const radius = Math.min(rect.width * 0.27, rect.height * 0.25) * zoomRef.current;
      handle.setScreenAnchor(rect.width * 0.5, rect.height * 0.47, radius);
      const feet = Math.round(rect.height * 0.47 + radius + 3);
      if (feet !== feetRef.current) {
        feetRef.current = feet;
        applyGroundRef.current();
      }
      handle.frame(now);
    };


    let frame = 0;
    const loop = (now: number) => {
      if (cancelled || !handle) return;
      frame += 1;
      const busy = now < activeUntil.current;
      if (onScreen && !document.hidden && !isScrolling(now) && (busy || frame % 2 === 0)) loopOnce(now);
      raf = requestAnimationFrame(loop);
    };

    void loadYumiScene()
      .then(({ createYumiScene }) => {
        if (cancelled) return;
        /* Built behind the doors once what she wears is known. */
        if (holdRef.current) {
          startRef.current = () => { startRef.current = null; start(createYumiScene); };
          return;
        }
        start(createYumiScene);
      })
      .catch(() => setFailed(true));

    const surface = canvas;
    const start = (createYumiScene: typeof import("@/lib/yumi3d/scene").createYumiScene) => {
      {
        if (cancelled) return;
        /* Full sharpness again (Chi, 2026-10-13): the half-rate idle frames
           are what keep the stand smooth, not a softer image. */
        /* Embedded: the stand reports its own size changes (onResize below,
           a ResizeObserver and the window's resize), so the scene reads its
           bounds then and on input, never per frame. Read per frame, the
           layout read landed after the entrance's and the page's own writes
           and forced a style recalc of the whole catalogue each frame
           (2026-12-04: 74 forced recalcs in the entrance's first six
           seconds on a 4x-slowed phone). */
        handle = createYumiScene(surface, {
          inspect: true, embedded: true, reducedMotion: reduced,
          dressScan: true, onDressScan: (phase, seconds) => onDressScanRef.current(phase, seconds),
          // A finger on a piece she wears sounds it (Chi, 2026-12-09: 碰到會有聲音).
          onPieceTouch: sound => (sound === "egg" ? interfaceSounds.egg(soulWorld().eggVoice) : interfaceSounds.piece(sound)),
          // Two that know each other, on together for the first time (Chi, 2026-12-10: 等你發現).
          onFriends: id => { metFriends(id); },
        });
        if (!handle) {
          setFailed(true);
          return;
        }
        handleRef.current = handle;
        handle.setCosmicLevel?.(cosmicRef.current ? 1 : 0, true);
        handle.setOutfit?.(outfitRef.current);
        handle.setView?.("three-quarter", true);
        measurePlinth();
        applyGroundRef.current();
        /* Compiled first, off the frames where the browser can (ready), then
           shown and beamed in: drawn at once, her first two frames compiled
           her shaders on the spot, a quarter of a second each on a slowed
           phone, just as the beam began (2026-11-29). */
        const go = () => {
          if (cancelled || !handle) return;
          setLive(true);
          /* Held out of sight until her beam comes for her. */
          if (!reduced && arrivalRef.current === "beam") setBeam("wait");
          raf = requestAnimationFrame(loop);
          /* Her little ones come one by one after her: the shop's moving
             cards wait for the last, so their work never lands on hers. */
          let told = false;
          const tell = () => { if (!told && !cancelled) { told = true; onDressedRef.current?.(); } };
          void (handle.outfitReady?.() ?? Promise.resolve()).then(tell, tell);
          window.setTimeout(tell, 8_000);
        };
        const compiled = handle.ready?.();
        if (compiled) void compiled.then(go);
        else go();
        if (process.env.NODE_ENV === "development") {
          // For checking the stand from a script while the window is hidden.
          (window as unknown as { __yumiStand?: unknown }).__yumiStand = {
            handle,
            zoom(value: number) { zoomRef.current = value; },
            draw(times = 1) {
              for (let i = 0; i < times; i += 1) loopOnce(performance.now() + i * 16);
            },
          };
        }
      }
    };

    /*
     * The face in the canvas's own layout pixels, measured against the
     * stand (the box both are in), never against the canvas's on-screen
     * rect: the canvas has transforms of its own that the pad does not
     * share (it rises from scale 0.94 as she arrives, and her beam drops it
     * from 28px up), and this runs just as she starts, mid-rise. Divided by
     * the canvas's scale then, the face came out a few pixels too high and
     * too large, and stayed so until a resize: her reflection spilled over
     * the back rim onto the sky (Chi, 2026-12-09: 應該只限定反射在舞台上).
     * The stand's own scroll-driven shrink scales both alike, so it is
     * divided out by the box's scale; the canvas's place in the box is
     * read from layout (offsetLeft/Top), which no transform touches.
     */
    const measurePlinth = () => {
      const top = box.querySelector("[data-dock-top]");
      const foot = box.querySelector("[data-dock-floor]");
      if (!top || !foot || !canvas.clientWidth || !box.offsetWidth || !box.offsetHeight) { plinthRef.current = null; return; }
      const stage = box.getBoundingClientRect();
      const sx = stage.width / box.offsetWidth || 1;
      const sy = stage.height / box.offsetHeight || 1;
      const inBox = canvas.offsetParent === box;
      const left = inBox ? canvas.offsetLeft : 0;
      const topOffset = inBox ? canvas.offsetTop : 0;
      const face = top.getBoundingClientRect();
      const stand = foot.getBoundingClientRect();
      plinthRef.current = {
        floorY: (stand.top + stand.height / 2 - stage.top) / sy - topOffset,
        clip: {
          x: (face.left + face.width / 2 - stage.left) / sx - left,
          y: (face.top + face.height / 2 - stage.top) / sy - topOffset,
          rx: face.width / 2 / sx,
          ry: face.height / 2 / sy,
        },
      };
    };
    const onResize = () => {
      size = { width: canvas.clientWidth, height: canvas.clientHeight };
      handle?.resize();
      twinRef.current?.resize();
      measurePlinth();
      applyGroundRef.current();
    };
    window.addEventListener("resize", onResize);
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onResize);
    resizeObserver?.observe(canvas);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", onResize);
      handleRef.current = null;
      handle?.dispose();
      pauseThumbnails(false);
    };
  }, []);

  /* What she wears is known: build her now if she was waiting for it. */
  useEffect(() => {
    holdRef.current = holdScene;
    if (!holdScene) startRef.current?.();
  }, [holdScene]);

  /* The second Yumi: built when a comparison opens (once the first is
     drawn), compiled before she is shown, gone with the comparison. Both
     start facing the same way, so the same drags keep them together. */
  useEffect(() => {
    const canvas = twinCanvasRef.current;
    if (!comparing || !live || !canvas) return;
    let cancelled = false;
    let made: YumiSceneHandle | null = null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    void import("@/lib/yumi3d/scene").then(({ createYumiScene }) => {
      if (cancelled) return;
      made = createYumiScene(canvas, {
        inspect: true, embedded: true, reducedMotion: reduced,
        dressScan: true, onDressScan: (phase, seconds) => onDressScanRef.current(phase, seconds),
      });
      if (!made) return;
      made.setCosmicLevel?.(cosmicRef.current ? 1 : 0, true);
      if (rightRef.current) made.setOutfit?.(rightRef.current);
      made.setView?.("three-quarter", true);
      const show = () => {
        if (cancelled || !made) return;
        handleRef.current?.setView?.("three-quarter", true);
        setView("three-quarter");
        twinRef.current = made;
        applyGroundRef.current();
        setTwinLive(true);
        wake(activeUntil);
      };
      const compiled = made.ready?.();
      if (compiled) void compiled.then(show);
      else show();
    }).catch(() => {});
    return () => {
      cancelled = true;
      twinRef.current = null;
      made?.dispose();
      setTwinLive(false);
      applyGroundRef.current();
      wake(activeUntil);
    };
  }, [comparing, live]);

  /* The beam comes once she is drawn, a beat after the page opened. */
  useEffect(() => {
    if (beam === "wait") {
      const timer = window.setTimeout(() => setBeam("in"), Math.max(0, mountedAt.current + BEAM_AFTER_MS - performance.now()));
      return () => window.clearTimeout(timer);
    }
    if (beam === "in") {
      const timer = window.setTimeout(() => setBeam("off"), BEAM_MS);
      /* Her touchdown, as the pad's rim pulses (dock-land): a ring across the water. */
      const touchdown = window.setTimeout(() => {
        const canvas = canvasRef.current;
        if (canvas) handleRef.current?.rippleAt?.(canvas.clientWidth / 2, 1);
      }, BEAM_LANDS_MS);
      return () => { window.clearTimeout(timer); window.clearTimeout(touchdown); };
    }
  }, [beam]);

  function zoomBy(factor: number) {
    wake(activeUntil, 600);
    zoomRef.current = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomRef.current * factor));
  }

  function turnTo(next: YumiView) {
    wake(activeUntil);
    setView(next);
    handleRef.current?.setView?.(next);
    twinRef.current?.setView?.(next);
  }

  function resetView() {
    zoomRef.current = 1;
    turnTo("three-quarter");
  }

  function spread() {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    /* Taken in hand: she is simply there. */
    if (beam !== "off") setBeam("off");
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture?.(event.pointerId);
    // Her frames first while she is in hand; the catalogue's pictures wait.
    activeUntil.current = Number.POSITIVE_INFINITY;
    pauseThumbnails(true);
    if (pointers.current.size === 1) {
      handleRef.current?.pointerDown(event.clientX, event.clientY);
      twinRef.current?.pointerDown(event.clientX, event.clientY);
    } else {
      // A second finger turns a turn into a pinch.
      handleRef.current?.pointerCancel?.();
      twinRef.current?.pointerCancel?.();
      pinch.current = spread();
    }
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) {
      // A mouse over her: an eye piece looks at it (Chi, 2026-12-09: 眼睛跟著你看).
      if (event.pointerType === "mouse") handleRef.current?.lookAt?.(event.clientX, event.clientY);
      return;
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size >= 2) {
      const next = spread();
      if (pinch.current > 0 && next > 0) zoomBy(next / pinch.current);
      pinch.current = next;
      return;
    }
    handleRef.current?.pointerMove(event.clientX, event.clientY);
    twinRef.current?.pointerMove(event.clientX, event.clientY);
    if (!turned) setTurned(true);
    if (view) setView(null);
  }

  function onPointerEnd(event: PointerEvent<HTMLCanvasElement>) {
    const wasSingle = pointers.current.size === 1;
    pointers.current.delete(event.pointerId);
    if (wasSingle) {
      handleRef.current?.pointerUp();
      twinRef.current?.pointerUp();
    }
    if (pointers.current.size === 0) {
      wake(activeUntil, 1800); // the flick's inertia
      pauseThumbnails(false);
    }
    if (pointers.current.size < 2) pinch.current = 0;
  }

  function onWheel(event: WheelEvent<HTMLCanvasElement>) {
    // A trackpad pinch arrives as ctrl+wheel. A plain wheel scrolls the page.
    if (!event.ctrlKey) return;
    zoomBy(Math.exp(-event.deltaY * 0.01));
  }

  function onKeyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = 28;
    const turns: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
    };
    if (turns[event.key]) {
      event.preventDefault();
      wake(activeUntil);
      handleRef.current?.rotateBy?.(...turns[event.key]);
      twinRef.current?.rotateBy?.(...turns[event.key]);
      setView(null);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomBy(1.15);
    } else if (event.key === "-") {
      event.preventDefault();
      zoomBy(1 / 1.15);
    }
  }

  return (
    <div ref={boxRef} className={styles.stage} data-holo-frame="" data-shop-stage="" data-comparing={twinLive ? "true" : comparing ? "opening" : "false"}>
      <OrbitalBackdrop scene={scene} celebrateKey={celebrateKey} />
      <div className={styles.specimenLight} data-light={light ?? "off"} aria-hidden="true">
        {light && (
          <span className={styles.specimenReadout}>
            <b>{LIVING_FAMILY_MARKS[light].instrument}</b>
            {LIVING_FAMILY_MARKS[light].reading}
            {LIVING_FAMILY_MARKS[light].scale && <span className={styles.scaleBar}><i />{LIVING_FAMILY_MARKS[light].scale}</span>}
          </span>
        )}
      </div>
      {/* A boutique plinth: a spotlight from above, polished stone and a
          contact shadow under her (Chi, 2026-10-13). Her live reflection
          was dropped: copying each 3D frame back for it was the costliest
          thing an iPhone did here. */}
      <StationDock landing={beam === "in"} pulse={padPulse} />
      <div className={styles.astrolabe} aria-hidden="true">
        <svg viewBox="0 0 400 400" fill="none">
          <circle cx="200" cy="200" r="174" />
          <circle cx="200" cy="200" r="164" strokeDasharray="1 12" />
          <ellipse cx="200" cy="200" rx="174" ry="58" transform="rotate(-32 200 200)" />
          <path d="M200 17v18M17 200h18M365 200h18M200 365v18" />
          <path d="m77 65 3 9 9 3-9 3-3 9-3-9-9-3 9-3ZM323 311l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" />
        </svg>
      </div>

      {/* Only the 3D Yumi stands here. Until she draws the loader holds
          her place, and on a device without WebGL it stays, still, with the
          reason under it — never the old flat Yumi (Chi, 2026-10-15). */}
      <YumiLoading state={live ? "done" : failed ? "unavailable" : "loading"} />
      {failed && !live && (
        <p className={styles.stageNote}>{labels.unavailable}</p>
      )}

      {beam === "in" && (
        <div className={styles.beam} aria-hidden="true">
          <span className={styles.beamColumn} />
          <span className={styles.beamMotes}>
            {MOTES.map((mote, i) => (
              <i key={i} style={{ ["--mx" as string]: mote.x, animationDelay: mote.delay }} />
            ))}
          </span>
        </div>
      )}

      <canvas
        ref={canvasRef}
        className={styles.stageCanvas}
        data-live={live ? "true" : "false"}
        data-beam={beam}
        tabIndex={live ? 0 : -1}
        role="img"
        aria-label={labels.stage}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onPointerLeave={() => handleRef.current?.lookAt?.(null)}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
      />
      {comparing && <canvas ref={twinCanvasRef} className={styles.stageCanvas} data-twin="" data-live={twinLive ? "true" : "false"} aria-hidden="true" />}

      {compare && (
        <div className={styles.compareBar} role="group" aria-label={compare.labels.comparing}>
          {(["left", "right"] as const).map(side => (
            <button key={side} type="button" className={styles.compareSide} data-side={side} onClick={() => compare.onChoose(side)}>
              <span className={styles.compareName}>{side === "left" ? compare.leftLabel : compare.rightLabel}</span>
              <span className={styles.compareChoose}><Check size={13} strokeWidth={2.4} aria-hidden="true" />{compare.labels.choose}</span>
            </button>
          ))}
          <button type="button" className={`${styles.roundKey} ${styles.compareEnd}`} aria-label={compare.labels.end} onClick={compare.onEnd}>
            <X size={17} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}

      {corner && <div className={styles.corner}>{corner}</div>}

      {live && (
        <>
          <div className={styles.views} role="group" aria-label={labels.views}>
            {(["front", "side", "back"] as const).map(key => (
              <button
                key={key}
                type="button"
                className={styles.viewKey}
                aria-pressed={view === key}
                onClick={() => turnTo(key)}
              >
                {labels[key]}
              </button>
            ))}
          </div>

          <div className={styles.zoomKeys}>
            <button type="button" className={styles.roundKey} aria-label={labels.zoomIn} onClick={() => zoomBy(1.2)}>
              <Plus size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button type="button" className={styles.roundKey} aria-label={labels.zoomOut} onClick={() => zoomBy(1 / 1.2)}>
              <Minus size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>

          <button type="button" className={`${styles.roundKey} ${styles.resetKey}`} aria-label={labels.resetView} onClick={resetView}>
            <RotateCcw size={17} strokeWidth={1.8} aria-hidden="true" />
          </button>

          {pets && !compare && <div className={styles.petKeys}>{pets}</div>}

          <p className={styles.hint} data-hidden={turned ? "true" : "false"} aria-hidden="true">
            {labels.hint}
          </p>
        </>
      )}
    </div>
  );
}
