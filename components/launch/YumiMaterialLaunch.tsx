"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { interfaceSounds, unlockInterfaceSounds, wakeInterfaceSoundsIfAllowed } from "@/lib/sound/interfaceSounds";
import type { LaunchRendererProps } from "./types";
import { createMaterialMark, readMarkColours, type MaterialMark } from "./materialMark";
import {
  YUMI_MATERIAL_CHECKPOINTS, YUMI_MATERIAL_DURATION_MS, YUMI_MATERIAL_HOLD_MS,
  YUMI_MATERIAL_REDUCED_DURATION_MS, buildYumiMaterialTracks, computeYumiMaterialFrame, cuesPassed, markAt, yumiMaterial3dFrame,
  type MarkState,
} from "./yumiMaterialTimeline";
import YumiPrismActor3D from "./YumiPrismActor3D";
import styles from "./YumiMaterialLaunch.module.css";

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(onChange: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
const readMotion = () => window.matchMedia(motionQuery).matches;
const serverMotion = () => false;

/** The reduced-motion film has no beats of its own; these name its three frames. */
const REDUCED_CHECKPOINTS = [[0, "開始"], [250, "定格"], [YUMI_MATERIAL_REDUCED_DURATION_MS, "App"]] as const;

/** How long the shader's shutter stays open: half a frame at 30fps. */
const SHUTTER_MS = 16;

/** The C's outer radius as a share of the symbol box: the radius YumiPrismActor3D gives her. */
const MARK_RADIUS = 0.46;

const isCosmic = () => document.documentElement.dataset.interfaceMode === "yumi-cosmic";

type Props = LaunchRendererProps & {
  forceReducedMotion?: boolean;
  showHandoffPreview?: boolean;
  showReviewControls?: boolean;
};

/**
 * Yumi Material: her mark cut through dot halftone, stacked contour layers
 * and liquid glass, then the 3D Yumi herself (yumiMaterialTimeline.ts).
 *
 * Built as Prism was: the film is composited transform and opacity
 * animations on a token-coloured page, scrubbed in review by painting the
 * same frame as CSS variables. Two things here run on the main thread
 * because they cannot be anything else, and both read one clock, the
 * film's own: the shader that draws the three materials, and the 3D Yumi.
 */
export default function YumiMaterialLaunch({
  launchId, reviewMode = false, onComplete, forceReducedMotion,
  showHandoffPreview = reviewMode, showReviewControls = reviewMode,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLCanvasElement>(null);
  const scrubberRef = useRef<HTMLInputElement>(null);
  const readoutRef = useRef<HTMLOutputElement>(null);
  const currentTime = useRef(0);
  const onCompleteRef = useRef(onComplete);
  const completed = useRef(false);
  const systemReduced = useSyncExternalStore(subscribeMotion, readMotion, serverMotion);
  const [override, setOverride] = useState<boolean | null>(null);
  const reduced = override ?? forceReducedMotion ?? systemReduced;
  const [playing, setPlaying] = useState(true);
  const [run, setRun] = useState(0);
  const [phone, setPhone] = useState(false);
  const duration = reduced ? YUMI_MATERIAL_REDUCED_DURATION_MS : YUMI_MATERIAL_DURATION_MS;

  /* The film's clock outside review: the compositor's own, read from one of
     its animations, so the shader and Yumi land on the frame its opacity
     cut does. Before the animations exist, or where they could not start,
     a start time stands in. */
  const filmAnimation = useRef<Animation | null>(null);
  const filmStart = useRef<number | null>(null);
  const yumiLive = useRef(false);
  const playingRef = useRef(playing);
  const reducedRef = useRef(reduced);
  const durationRef = useRef(duration);
  const reviewRef = useRef(reviewMode);

  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => {
    playingRef.current = playing;
    reducedRef.current = reduced;
    durationRef.current = duration;
    reviewRef.current = reviewMode;
  }, [duration, playing, reduced, reviewMode]);

  /* One object for the life of the film, so the shader made on it is made
     once: a canvas whose context has been let go cannot be given another. */
  const clock = useMemo(() => ({
    get current() {
      if (reviewRef.current) return currentTime.current;
      const at = filmAnimation.current?.currentTime;
      if (typeof at === "number" && Number.isFinite(at)) return Math.min(durationRef.current, at);
      if (filmStart.current === null) return 0;
      return Math.min(durationRef.current, performance.now() - filmStart.current);
    },
  }), []);

  const paint = useCallback((time: number) => {
    const root = rootRef.current;
    if (!root) return;
    for (const [key, value] of Object.entries(computeYumiMaterialFrame(time, reduced))) {
      root.style.setProperty(key, value);
    }
    if (readoutRef.current) readoutRef.current.textContent = `${(time / 1000).toFixed(2)}s / ${(duration / 1000).toFixed(2)}s`;
    if (scrubberRef.current) scrubberRef.current.value = `${time}`;
  }, [duration, reduced]);

  const finish = useCallback(() => {
    if (completed.current) return;
    completed.current = true;
    // Persist the last frame before cancelling fill:both animations.
    paint(duration);
    setPlaying(false);
    onCompleteRef.current?.();
  }, [duration, paint]);

  useEffect(() => {
    if (!reviewMode) return;
    currentTime.current = Math.min(currentTime.current, duration);
    paint(currentTime.current);
  }, [duration, paint, reviewMode]);

  useEffect(() => {
    if (reviewMode || !playing) return;
    const root = rootRef.current;
    if (!root) return;
    const animations: Animation[] = [];
    let disposed = false;
    let fallback: number | undefined;
    const complete = () => { if (!disposed) finish(); };
    const deadline = Date.now() + duration + 250;
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() >= deadline) complete();
    };
    document.addEventListener("visibilitychange", onVisible);
    // Both a stalled compositor and a backgrounded tab must eventually release.
    const ceiling = window.setTimeout(complete, duration + 250);
    filmStart.current = performance.now();
    // Before any tap the browser decides; on an iPhone the film is silent.
    wakeInterfaceSoundsIfAllowed();

    try {
      if (typeof root.animate !== "function") throw new Error("Animations unavailable");
      for (const [name, frames] of Object.entries(buildYumiMaterialTracks(reduced))) {
        for (const element of root.querySelectorAll<HTMLElement>(`[data-track="${name}"]`)) {
          const animation = element.animate(frames, { duration, easing: "linear", fill: "both" });
          animations.push(animation);
          // Attach rejection handling immediately, including partial setup failure.
          void animation.finished.catch(() => {});
        }
      }
      filmAnimation.current = animations[0] ?? null;
      void Promise.all(animations.map(animation => animation.finished)).then(complete).catch(complete);
    } catch {
      for (const animation of animations) animation.cancel();
      filmAnimation.current = null;
      // A readable static lockup, then an early handoff; never a blank film.
      const still = reduced ? 250 : YUMI_MATERIAL_HOLD_MS;
      paint(still);
      filmStart.current = performance.now() - still;
      fallback = window.setTimeout(complete, YUMI_MATERIAL_REDUCED_DURATION_MS);
    }

    return () => {
      disposed = true;
      window.clearTimeout(ceiling);
      window.clearTimeout(fallback);
      document.removeEventListener("visibilitychange", onVisible);
      for (const animation of animations) animation.cancel();
      filmAnimation.current = null;
    };
  }, [duration, finish, paint, playing, reduced, reviewMode]);

  /*
   * The three materials, and the film's sounds, on one loop.
   *
   * The shader is made once and reads the film's clock every frame. After
   * the last cut it draws nothing, unless the 3D Yumi has not arrived, when
   * it draws her mark solid in her place: the reader is never shown an
   * empty middle at the moment the film was building to.
   */
  useEffect(() => {
    const canvas = markRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const colours = readMarkColours(root);
    let mark: MaterialMark | null = colours ? createMaterialMark(canvas, colours) : null;
    let radius = 0;
    const measure = () => {
      radius = (canvas.parentElement?.clientWidth ?? 0) * MARK_RADIUS;
      mark?.resize();
    };
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(canvas);
    if (canvas.parentElement) observer?.observe(canvas.parentElement);

    let raf = 0;
    let heard = clock.current;
    let shown = "";
    const loop = () => {
      const t = clock.current;
      const isReduced = reducedRef.current;

      /* The cut to Yumi, here rather than on the compositor, so the frame
         her canvas appears in is the frame the glass goes in. */
      const actor = computeYumiMaterialFrame(t, isReduced)["--actor-opacity"];
      if (actor !== shown) {
        root.style.setProperty("--actor-opacity", actor);
        shown = actor;
      }

      if (playingRef.current) {
        for (const cue of cuesPassed(heard, t, isReduced)) {
          if (cue.sound === "cut") interfaceSounds.cut(cue.step);
          else interfaceSounds.settle(isCosmic());
        }
      }
      heard = t;

      if (mark && radius > 0) {
        let now: MarkState = markAt(t, isReduced);
        if (now.beat === 3 && yumiLive.current) now = { ...now, beat: -1 };
        const prev = now.beat >= 0 ? markAt(t - SHUTTER_MS, isReduced, now.beat as 0 | 1 | 2 | 3) : now;
        mark.draw(now, prev, t, radius);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      mark?.dispose();
      mark = null;
    };
  }, [clock]);

  /*
   * The only way out, and there is deliberately no button beside it.
   *
   * A skip control sat in the top-right corner of the films before this one
   * until it was taken out: it is the one piece of interface in a short
   * brand film, it has to be styled for two grounds, and it is the first
   * thing the eye goes to in a frame whose whole point is the mark. Nothing
   * depends on it either: this component's own ceiling and SplashGate's
   * grace release the page on their own. A film this short is under the 5
   * seconds at which WCAG 2.2.2 asks for a control at all, and reduced
   * motion cuts it shorter. Escape stays because it costs nothing and gives
   * a keyboard out.
   */
  useEffect(() => {
    if (reviewMode || !onComplete) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); finish(); }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [finish, onComplete, reviewMode]);

  useEffect(() => {
    if (!reviewMode || !playing) return;
    let frame = 0;
    let origin: number | undefined;
    const tick = (now: number) => {
      origin ??= now - currentTime.current;
      const time = Math.min(duration, now - origin);
      currentTime.current = time;
      paint(time);
      if (time >= duration) { setPlaying(false); return; }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, paint, playing, reviewMode, run]);

  const onYumiLive = useCallback(() => { yumiLive.current = true; }, []);

  const seek = (time: number) => {
    currentTime.current = Math.max(0, Math.min(duration, time));
    setPlaying(false);
    paint(currentTime.current);
  };
  const replay = () => {
    // A tap: the one moment every browser lets the sounds start.
    unlockInterfaceSounds();
    currentTime.current = 0;
    paint(0);
    setPlaying(true);
    setRun(value => value + 1);
  };

  return (
    <div ref={rootRef} className={styles.launch}
      style={computeYumiMaterialFrame(0, reduced) as CSSProperties}
      data-launch-id={launchId} data-review={reviewMode || undefined}
      data-phone={phone || undefined} data-reduced-motion={reduced || undefined}
      role={reviewMode ? "region" : undefined}
      aria-label={reviewMode ? "Yumi 材質開場預覽" : undefined}
      aria-hidden={reviewMode ? undefined : true}>
      <div className={styles.canvas}>
        <div data-track="sceneWash" className={styles.sceneWash} aria-hidden="true" />
        {showHandoffPreview && (
          <div data-track="handoffPreview" className={styles.handoffPreview} aria-hidden="true">
            <span className={styles.previewKicker}>EXCHANGE NOTES</span>
            <h2>A world in your words.</h2>
            <p>Every little exchange opens something new.</p>
            <span className={styles.previewLine} />
            <small>開場結束 · App 交接示意</small>
          </div>
        )}
        <div data-track="brandScene" className={styles.brandScene} aria-hidden="true">
          <div className={styles.ambient} />
          {/* The white the OS and <html> painted, lifting off the ground.
              Under the mark, not over it as Prism's is: the first cut is at
              60ms, inside the dissolve, and it should land sharp on a
              grading ground rather than come up through a white veil. */}
          <div data-track="dawn" className={styles.dawn} aria-hidden="true" />
          <div className={styles.composition}>
            <div className={styles.symbol}>
              {/* The three materials. Outside the actor, whose opacity is 0
                  until the cut, and larger than the symbol, so the contour
                  stack and the motion smear have room past its edge. */}
              <canvas ref={markRef} className={styles.mark} aria-hidden="true" />
              <div data-track="actor" className={styles.actor}>
                <YumiPrismActor3D
                  timeRef={clock}
                  reduced={reduced}
                  frame={yumiMaterial3dFrame}
                  onLive={onYumiLive}
                />
              </div>
            </div>
            <div className={styles.lockup}>
              <div data-track="wordmark" className={styles.wordmark}>Exchange Notes<span className={styles.brandDot}>.</span></div>
              <div className={styles.caption}>
                <span data-track="captionRule" className={styles.captionRule} />
                <span data-track="caption" className={styles.captionText}>A LITTLE EXCHANGE. A WIDER WORLD.</span>
                <span data-track="captionRule" className={styles.captionRule} />
              </div>
            </div>
          </div>
          <div className={styles.signature}>A WORLD IN YOUR WORDS</div>
        </div>
      </div>
      {showReviewControls && (
        <section className={styles.reviewControls} aria-label="開場動畫控制">
          <div className={styles.controlHeading}><span>YUMI / MATERIAL</span><output ref={readoutRef}>0.00s / {(duration / 1000).toFixed(2)}s</output></div>
          <input ref={scrubberRef} type="range" min="0" max={duration} step="1" defaultValue="0" onChange={event => seek(Number(event.target.value))} aria-label="動畫時間軸" />
          <div className={styles.controlButtons}>
            <button type="button" onClick={() => { unlockInterfaceSounds(); if (currentTime.current >= duration) replay(); else setPlaying(!playing); }}>{playing ? "暫停" : "播放"}</button>
            <button type="button" className={styles.primaryControl} onClick={replay}>重播開場 ↗</button>
            <button type="button" aria-pressed={reduced} onClick={() => { currentTime.current = 0; setOverride(!reduced); setPlaying(true); setRun(value => value + 1); }}>{reduced ? "完整動態" : "減少動態"}</button>
            <button type="button" aria-pressed={phone} onClick={() => setPhone(!phone)}>{phone ? "全螢幕" : "手機比例"}</button>
          </div>
          <div className={styles.checkpoints}>
            {(reduced ? REDUCED_CHECKPOINTS : YUMI_MATERIAL_CHECKPOINTS).map(([time, label]) => <button type="button" key={time} onClick={() => seek(time)}>{label}</button>)}
          </div>
        </section>
      )}
    </div>
  );
}
