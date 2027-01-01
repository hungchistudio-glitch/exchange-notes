"use client";

import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from "react";

import { both, reachOf, standFor, type Reach, type Stand } from "@/lib/yumi3d/framing";
import { idleWorkHeld, prepareWhenIdle, whenQuiet } from "@/lib/yumi3d/prepareWhenIdle";
import type { YumiOutfit } from "@/lib/shop/catalog";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

import YumiLoading from "./YumiLoading";
import styles from "./Yumi3DFigure.module.css";

/* =========================================================
   A Yumi that drops into a box

   The home screen's ring and the opening film each drive the scene in their
   own way. This is for everywhere else — the landing page, the tutorial —
   where she is simply present: she can be turned, her eye can be pulled and
   let go, and she blinks on her own.

   Until the scene reports itself live the box holds YumiLoading, never the
   old flat mark: there is one Yumi, and a stranger on the landing page should
   not meet a different one first and watch her be swapped. The box keeps its
   size the whole time, so nothing around it moves when she arrives. A device
   that cannot start WebGL keeps the still ring rather than a substitute.
   ========================================================= */

/*
 * How long a scene that has neither started nor failed is given before the
 * loader stops running. The chunk is a few hundred kilobytes; a network that
 * has not delivered it by now is one where a spinning band would only be
 * saying "still nothing" forever. A late arrival still takes over.
 */
const FIGURE_GIVE_UP_MS = 15_000;

/* For a picture that is shared (cameraRef). It waits for her pets, which come
   one at a time after her, but not for ever; and for a turn to have died down
   (the stand's damping, scene.ts), so that she is shared as she is seen. */
const DRESSED_BY_MS = 12_000;
const TAKEN_PLACES_MS = 700;
const TURN_DIES_DOWN_MS = 800;
/** How many ways she is looked at for a picture of her whole turn. */
const WAYS_ROUND = 12;
/** Small enough, of the box's shorter side, for the tallest of them to be inside the first time she is looked at. */
const SMALL = 0.11;

export type Yumi3DFigureProps = {
  /** Turn her and pull her eye. Off where she is illustration, not subject. */
  interactive?: boolean;
  /** Fired on a pull past the threshold, for a tutorial step to advance on. */
  onPullOpen?: () => void;
  /** Her radius as a fraction of the box's shorter side. */
  fill?: number;
  /** Where she looks, -1..1 each way, or null to look where she likes. */
  gaze?: { x: number; y: number } | null;
  /**
   * Shoot her eye at an element and snap it back, once per change of key:
   * how she takes a cookie, and how she answers a word remembered.
   */
  reach?: { key: number; target: RefObject<HTMLElement | null> };
  /**
   * "idle" makes her in the quiet after the page loads, before anyone
   * scrolls to her (lib/yumi3d/prepareWhenIdle); "near" (the default) waits
   * until she is about a screen away.
   */
  prepare?: "near" | "idle";
  /** Every drag turns her and nothing pulls her eye, as on the shop's stand. */
  inspect?: boolean;
  /** What she wears; omitted, she wears nothing (the landing page). */
  outfit?: YumiOutfit;
  /**
   * Filled once she is live, for a caller that draws her elsewhere (the
   * weekly recap's share image and video; Chi, 2026-11-15): draw a frame
   * now and read the canvas in the same task, and turn her.
   */
  cameraRef?: MutableRefObject<YumiCamera | null>;
  /** Fired once she is live, and whenever she is given something else to wear: a card drawn with her can be drawn again. */
  onLive?: () => void;
  /** Lit as on the Cosmic deck rather than on paper (the news page's key). */
  cosmic?: boolean;
  /**
   * She is the reader's own Yumi or nobody (Chi, 2026-11-28: 自己的yumi，
   * 像是遊戲頁裡的yumi一樣): she stays the loading ring until `outfit` is
   * given, and her first frame waits for its pieces to compile, as the games
   * wait for the wallet. Never seen bare and then dressed.
   */
  dressedFirst?: boolean;
  className?: string;
};

export type YumiCamera = {
  canvas: HTMLCanvasElement;
  /** Settles once all she wears is on her and she has come to rest. */
  steady: () => Promise<void>;
  /**
   * Stands her as large as she can be with all she has on inside the square
   * the cards cut out (lib/yumi3d/framing.ts): as she is turned now, or, given
   * how many pixels are one turn, all the way round.
   */
  compose: (wholeTurnPx?: number) => void;
  /** Draws her now, so the canvas can be read before the next frame clears it. */
  draw: (nowMs?: number) => void;
  /** Draws her for `copy` to read, and then as the page has her, so that it does not jump. */
  shoot: (copy: () => void) => void;
  rotateBy: (dxPx: number, dyPx: number) => void;
};

export default function Yumi3DFigure({
  interactive = true,
  onPullOpen,
  fill = 0.42,
  gaze = null,
  reach,
  prepare = "near",
  inspect = false,
  outfit,
  cameraRef,
  onLive,
  cosmic = false,
  dressedFirst = false,
  className,
}: Yumi3DFigureProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<YumiSceneHandle | null>(null);
  const [status, setStatus] = useState<"loading" | "live" | "unavailable">(
    "loading",
  );
  const live = status === "live";

  const prepareRef = useRef(prepare);
  const inspectRef = useRef(inspect);
  const onPullOpenRef = useRef(onPullOpen);
  const fillRef = useRef(fill);
  const gazeRef = useRef(gaze);
  const outfitRef = useRef(outfit);
  const dressedFirstRef = useRef(dressedFirst);
  /* Made, and waiting for her outfit to be known (dressedFirst). */
  const awaitOutfitRef = useRef<((outfit: YumiOutfit) => void) | null>(null);
  /* What she was last given to wear, being put on; and when a finger last let go of her. */
  const dressingRef = useRef<Promise<void> | null>(null);
  const turnedAtRef = useRef(-Infinity);
  const cameraRefRef = useRef(cameraRef);
  const onLiveRef = useRef(onLive);
  useEffect(() => {
    onPullOpenRef.current = onPullOpen;
    fillRef.current = fill;
    gazeRef.current = gaze;
    cameraRefRef.current = cameraRef;
    onLiveRef.current = onLive;
  }, [fill, gaze, onPullOpen, cameraRef, onLive]);

  /* Dressed when she is live, and again whenever the outfit changes. */
  useEffect(() => {
    outfitRef.current = outfit;
    const scene = live ? sceneRef.current : null;
    if (outfit && live) scene?.setOutfit?.(outfit);
    else if (outfit) awaitOutfitRef.current?.(outfit);
    if (!outfit || !scene || !cameraRefRef.current) return;
    // (Each of her pets is put in its own place as the next comes.)
    dressingRef.current = (scene.outfitReady?.() ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => new Promise<void>(resolve => { window.setTimeout(resolve, TAKEN_PLACES_MS); }));
    onLiveRef.current?.();
  }, [outfit, live]);

  /* Lit for the mode she is shown in, from her first frame. */
  useEffect(() => {
    if (live) sceneRef.current?.setCosmicLevel?.(cosmic ? 1 : 0, true);
  }, [cosmic, live]);

  const reachKey = reach?.key ?? 0;
  const reachTarget = reach?.target;
  useEffect(() => {
    const element = reachTarget?.current;
    if (!reachKey || !element) return;
    const rect = element.getBoundingClientRect();
    sceneRef.current?.lungeAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }, [reachKey, reachTarget]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;

    let handle: YumiSceneHandle | null = null;
    let raf = 0;
    let cancelled = false;
    let visible = true;
    let requested = false;
    let giveUp = 0;
    let pending: YumiSceneHandle | null = null;
    /** Settles when she is live, unavailable, or no longer wanted. */
    let finished: () => void = () => {};
    const settled = new Promise<void>(resolve => { finished = resolve; });
    let lastDraw = -Infinity;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* The canvas's size, read when it changes rather than every frame: a
       layout read per frame forces a layout per frame while the page
       scrolls. */
    const size = { width: canvas.clientWidth, height: canvas.clientHeight };

    /* Where she stands: in the middle, at `fill`; moved and made smaller for a
       picture of all of her (compose). The page's own follows it in its time. */
    let reach: Reach | null = null;
    let shown: Stand | null = null;
    const wanted = () => standFor(reach, size, Math.min(size.width, size.height) * fillRef.current);
    const stand = (now: number, at: Stand) => {
      handle?.setScreenAnchor(at.x, at.y, at.r);
      handle?.frame(now);
    };

    /*
     * Nothing is drawn while she is scrolled away: the loop stops, rather
     * than spinning to skip frames. A WebGL loop running for a figure nobody
     * is looking at is a phone getting warm for no reason.
     */
    const loop = (now: number) => {
      raf = 0;
      if (cancelled || !handle || !visible) return;
      raf = requestAnimationFrame(loop);
      // 60 a second at most: a 120Hz screen gains nothing from twice the
      // draws of a figure that blinks and turns slowly.
      if (now - lastDraw < 1000 / 60 - 2) return;
      const to = wanted();
      if (shown && reach && !reduced) {
        const k = 1 - Math.exp(-Math.min(0.1, (now - lastDraw) / 1000) * 7);
        shown = { x: shown.x + (to.x - shown.x) * k, y: shown.y + (to.y - shown.y) * k, r: shown.r + (to.r - shown.r) * k };
      } else shown = to;
      lastDraw = now;
      // Eased inside the scene, so it is set every frame; null eases home.
      handle.setGaze?.(gazeRef.current?.x ?? 0, gazeRef.current?.y ?? 0);
      stand(now, shown);
    };

    /* All that is drawn of her, standing at `at`: read from the picture itself. */
    const glass = document.createElement("canvas");
    const look = (now: number, at: Stand): Reach | null => {
      const width = Math.round(size.width), height = Math.round(size.height);
      if (!width || !height) return null;
      if (glass.width !== width) glass.width = width;
      if (glass.height !== height) glass.height = height;
      const ctx = glass.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      stand(now, at);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(canvas, 0, 0, width, height);
      return reachOf(ctx.getImageData(0, 0, width, height).data, { width, height }, at);
    };
    const compose = (wholeTurnPx?: number) => {
      const now = performance.now();
      const round = (at: Stand) => {
        if (!wholeTurnPx) return look(now, at);
        let all: Reach | null = null;
        for (let way = 0; way < WAYS_ROUND; way++) {
          all = both(all, look(now, at));
          handle?.rotateBy?.(wholeTurnPx / WAYS_ROUND, 0);
        }
        return all;
      };
      try {
        // Small first, all of it in sight; then as she will stand, where what is near is larger than it was.
        reach = round({ x: size.width / 2, y: size.height / 2, r: Math.min(size.width, size.height) * SMALL }) ?? reach;
        reach = round(wanted()) ?? reach;
      } catch {
        /* A picture that cannot be read: she stands as she did. */
      }
    };
    const steady = async () => {
      const over = performance.now() + DRESSED_BY_MS;
      const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));
      for (let dressing = dressingRef.current; dressing; ) {
        await Promise.race([dressing, wait(Math.max(0, over - performance.now()))]);
        // Given something else meanwhile: that too.
        dressing = dressingRef.current !== dressing && performance.now() < over ? dressingRef.current : null;
      }
      const turning = turnedAtRef.current + TURN_DIES_DOWN_MS - performance.now();
      if (turning > 0) await wait(turning);
    };
    const run = () => {
      if (!raf && handle && visible && !cancelled) raf = requestAnimationFrame(loop);
    };

    /*
     * And she is not made until she is about to be seen: the engine chunk,
     * a WebGL context and her buffers wait until the box is within a
     * screen or so, so a page that has her far down does not pay for her
     * on arrival.
     */
    const whenIdle = (task: () => void) => {
      /* A hold that began while she waited for her moment (the library's
         stones thrown: her making landed in their dust, 2026-11-29) is
         waited out too. */
      const go = () => {
        if (idleWorkHeld()) void whenQuiet().then(() => whenIdle(task));
        else task();
      };
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(go, { timeout: 1200 });
      } else {
        window.setTimeout(go, 0);
      }
    };

    const request = () => {
      if (requested || cancelled) return;
      requested = true;
      giveUp = window.setTimeout(
        () => setStatus(current => (current === "loading" ? "unavailable" : current)),
        FIGURE_GIVE_UP_MS,
      );

      void import("@/lib/yumi3d/scene")
        .then(({ createYumiScene }) => {
          if (cancelled) return;
          /* Made when the browser has a moment rather than mid-scroll, and
             shown only once her shaders are compiled: her first frame used
             to compile them all on the main thread, a visible hitch in the
             middle of scrolling past her. Not while something holds the
             main thread's frames (holdIdleWork: the news page's wind). */
          void whenQuiet().then(() => whenIdle(() => {
            if (cancelled) { finished(); return; }
            const made = createYumiScene(canvas, {
              reducedMotion: reduced,
              embedded: true,
              // Stood where she is asked to be (the page eases her there itself), or the first look at her is at the size she had.
              exactAnchor: Boolean(cameraRefRef.current),
              inspect: inspectRef.current,
              onPullOpen: () => onPullOpenRef.current?.(),
            });
            if (!made) {
              window.clearTimeout(giveUp);
              setStatus("unavailable");
              finished();
              return;
            }
            pending = made;
            void (made.ready?.() ?? Promise.resolve()).then(() => {
              /* Still `pending` (the cleanup disposes it) until she goes live. */
              window.clearTimeout(giveUp);
              finished();
              if (cancelled) {
                made.dispose();
                return;
              }
              const goLive = () => {
                pending = null;
                if (cancelled) return;
                handle = made;
                sceneRef.current = made;
                const camera = cameraRefRef.current;
                if (camera) {
                  camera.current = {
                    canvas,
                    steady,
                    compose,
                    draw: (nowMs = performance.now()) => {
                      shown = wanted();
                      stand(nowMs, shown);
                    },
                    shoot: copy => {
                      const now = performance.now();
                      stand(now, wanted());
                      copy();
                      if (shown) stand(now, shown);
                    },
                    rotateBy: (dx, dy) => made.rotateBy?.(dx, dy),
                  };
                }
                setStatus("live");
                run();
                onLiveRef.current?.();
              };
              if (!dressedFirstRef.current) {
                if (outfitRef.current) made.setOutfit?.(outfitRef.current);
                goLive();
                return;
              }
              /* Dressed before she is seen: now if her outfit is known,
                 else as soon as it is. */
              const dress = (worn: YumiOutfit) => {
                awaitOutfitRef.current = null;
                made.setOutfit?.(worn);
                void (made.outfitReady?.() ?? Promise.resolve()).then(goLive, goLive);
              };
              if (outfitRef.current) dress(outfitRef.current);
              else awaitOutfitRef.current = dress;
            });
          }));
        })
        .catch(() => {
          window.clearTimeout(giveUp);
          finished();
          if (!cancelled) setStatus("unavailable");
        });
    };
    const cancelPrepare =
      prepareRef.current === "idle"
        ? prepareWhenIdle(() => {
            request();
            return settled;
          })
        : () => {};

    /* Guarded, because this also renders under a test renderer and on the
       odd browser without it — and "I cannot tell whether she is on screen"
       has to mean "draw her", not "never draw her". */
    const near =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            entries => { if (entries.some(entry => entry.isIntersecting)) request(); },
            { rootMargin: "600px 0px" },
          );
    near?.observe(box);
    if (!near) request();

    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            entries => {
              visible = entries.some(entry => entry.isIntersecting);
              run();
            },
            { rootMargin: "120px" },
          );
    observer?.observe(box);

    const onResize = () => {
      size.width = canvas.clientWidth;
      size.height = canvas.clientHeight;
      handle?.resize();
    };
    const resizer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onResize);
    resizer?.observe(canvas);
    if (!resizer) window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      cancelPrepare();
      finished();
      window.clearTimeout(giveUp);
      cancelAnimationFrame(raf);
      near?.disconnect();
      observer?.disconnect();
      resizer?.disconnect();
      if (!resizer) window.removeEventListener("resize", onResize);
      sceneRef.current = null;
      awaitOutfitRef.current = null;
      if (cameraRefRef.current) cameraRefRef.current.current = null;
      pending?.dispose();
      handle?.dispose();
    };
  }, []);

  return (
    <div ref={boxRef} className={`${styles.box} ${className ?? ""}`}>
      <YumiLoading state={live ? "done" : status} />

      <canvas
        ref={canvasRef}
        className={`${styles.canvas} ${live ? styles.live : ""} ${
          interactive ? styles.interactive : ""
        }`}
        aria-hidden="true"
        onPointerDown={event => {
          if (!interactive) return;
          sceneRef.current?.pointerDown(event.clientX, event.clientY);
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={event => {
          if (!interactive) return;
          sceneRef.current?.pointerMove(event.clientX, event.clientY);
        }}
        onPointerUp={() => {
          if (!interactive) return;
          turnedAtRef.current = performance.now();
          sceneRef.current?.pointerUp();
        }}
        onPointerCancel={() => interactive && sceneRef.current?.pointerUp()}
      />
    </div>
  );
}
