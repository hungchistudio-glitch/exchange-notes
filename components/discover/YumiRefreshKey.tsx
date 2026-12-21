"use client";

import { useEffect, useRef } from "react";

import type { SignalRadarController } from "@/hooks/discover/useSignalRadar";
import type { TranslationDictionary } from "@/lib/i18n/types";

import styles from "./YumiRefreshKey.module.css";

type DiscoverCopy = TranslationDictionary["discover"];

/*
 * Discover's refresh key: Yumi drawn flat, her own body the arrow (Chi,
 * 2026-12-20: 單純做一個有設計版的yumi icon做簡單的重新整理按鈕，按下時也要有動畫;
 * she chose A, the body is the arrow, and 壓扁、彈起、眨眼 on a press).
 *
 * It replaced the reader's 3D Yumi in a ring of radar (2026-11-28), which
 * wore everything she owns, dragon and pets included, inside a 48px key.
 *
 * The brand mark's geometry (components/ui/ExchangeNotesMark.tsx): the open
 * body from 300,70 round to 300,320, the bar across its middle and the eye
 * at its end. An arrowhead carries on from the body's upper end, the way the
 * stroke runs, so the whole of her reads as "again".
 *
 * What it does, each from a fact of the feed (lib/discover/signalRadar.ts):
 *   pressed     squashes, springs up past its size and back, then blinks;
 *   loading     turns, slowly, her eye kept level (the gaze turns back), and
 *               finishes its turn when the feed answers rather than jumping;
 *   arrived     blinks once;
 *   failed      a small shake;
 *   offline     dimmed, eye half shut.
 * Transforms and opacity only. Reduced motion: no squash, turn or shake.
 */

/** The square the drawing sits in: the body, the arrowhead's tip and a margin. */
const VIEW = "41 10 344 344";
/** Where it turns: the middle of that square. */
const PIVOT = "213px 182px";
/** Her eye's middle: the blink closes on it and the gaze turns about it. */
const EYE = "285px 180px";
const TURN_MS = 1400;

const reduced = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function YumiRefreshKey({
  controller,
  copy,
}: {
  controller: SignalRadarController;
  copy: DiscoverCopy;
}) {
  const { state, scan, pressHandlers } = controller;
  const busy = state === "scanning" || state === "syncing";

  const iconRef = useRef<SVGSVGElement>(null);
  const turnRef = useRef<SVGGElement>(null);
  const eyeRef = useRef<SVGGElement>(null);
  const gazeRef = useRef<SVGGElement>(null);

  const blink = (delay = 0) => {
    const eye = eyeRef.current;
    if (!eye || typeof eye.animate !== "function") return;
    eye.animate(
      [{ transform: "scaleY(1)" }, { transform: "scaleY(0.08)", offset: 0.45 }, { transform: "scaleY(1)" }],
      { duration: 240, delay, easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
    );
  };

  const press = () => {
    const icon = iconRef.current;
    if (icon && typeof icon.animate === "function" && !reduced()) {
      // A soft key pressed: squashed wide, up past its size, a small settle.
      // Each leg eases on its own (the whole run is linear), so the squash
      // is held long enough to be seen rather than eased away in 40 ms.
      icon.animate(
        [
          { transform: "scale(1, 1)", easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
          { transform: "scale(1.16, 0.74)", offset: 0.18, easing: "cubic-bezier(0.4, 0, 0.3, 1)" },
          { transform: "scale(0.9, 1.14)", offset: 0.44, easing: "cubic-bezier(0.4, 0, 0.4, 1)" },
          { transform: "scale(1.04, 0.97)", offset: 0.68, easing: "cubic-bezier(0.4, 0, 0.4, 1)" },
          { transform: "scale(0.99, 1.01)", offset: 0.85, easing: "ease-out" },
          { transform: "scale(1, 1)" },
        ],
        { duration: 580, easing: "linear" },
      );
    }
    blink(reduced() ? 0 : 260);
  };

  /* Turning while the feed is asked; the last turn finished, not cut. */
  useEffect(() => {
    const turn = turnRef.current;
    const gaze = gazeRef.current;
    if (!busy || !turn || !gaze || typeof turn.animate !== "function" || reduced()) return;
    const spin = turn.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: TURN_MS, iterations: Infinity, easing: "linear" });
    const level = gaze.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-360deg)" }], { duration: TURN_MS, iterations: Infinity, easing: "linear" });
    return () => {
      const at = ((Number(spin.currentTime) || 0) % TURN_MS) / TURN_MS;
      spin.cancel();
      level.cancel();
      const rest = { duration: Math.max(260, (1 - at) * 900), easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" };
      turn.animate([{ transform: `rotate(${at * 360}deg)` }, { transform: "rotate(360deg)" }], rest);
      gaze.animate([{ transform: `rotate(${-at * 360}deg)` }, { transform: "rotate(-360deg)" }], rest);
    };
  }, [busy]);

  /* News arrived: she blinks. A failure: a small shake. */
  useEffect(() => {
    if (state === "success") blink(120);
    if (state === "error" && !reduced()) {
      iconRef.current?.animate?.(
        [{ transform: "translateX(0)" }, { transform: "translateX(-3px)" }, { transform: "translateX(3px)" }, { transform: "translateX(-2px)" }, { transform: "translateX(0)" }],
        { duration: 320, easing: "ease-out" },
      );
    }
  }, [state]);

  const stateLabel: string = {
    offline: copy.radarOffline,
    error: copy.radarError,
    syncing: copy.radarSyncing,
    scanning: copy.radarScanning,
    success: copy.radarSuccess,
    idle: copy.radarIdle,
  }[state];

  return (
    <button
      type="button"
      onClick={() => {
        press();
        scan();
      }}
      {...pressHandlers}
      /* Never disabled mid-refresh: the hook absorbs a second tap, and a
         disabled key would leave the accessibility tree and its state. */
      aria-busy={busy}
      aria-label={`${copy.radarLabel} ${stateLabel} ${copy.refreshAction}`}
      title={stateLabel}
      className={styles.key}
      data-state={state}
      /* The news page's arrival drops it in last, like a ball (NewsWind).
         Nothing here is made later, so it is ready to drop at once. */
      data-wind-logo=""
      data-yumi-live=""
    >
      <svg ref={iconRef} className={styles.icon} viewBox={VIEW} aria-hidden="true" focusable="false">
        <g ref={turnRef} style={{ transformOrigin: PIVOT }}>
          <path className={styles.ink} d="M 300,70 Q 110,70 100,180 Q 110,320 300,320" fill="none" strokeWidth="36" strokeLinecap="round" />
          <path className={styles.ink} d="M 288,40 L 338,70 L 288,100 Z" strokeWidth="10" strokeLinejoin="round" />
          <path className={styles.ink} d="M 100,180 L 240,180" fill="none" strokeWidth="30" strokeLinecap="round" />
          {/* Her eye, turned back as the body turns so it stays level, and
              blinking inside that, so a blink is always top to bottom. */}
          <g ref={gazeRef} style={{ transformOrigin: EYE }}>
            <g ref={eyeRef} className={styles.eye} style={{ transformOrigin: EYE }}>
              <circle className={styles.sclera} cx="285" cy="180" r="40" strokeWidth="13" />
              <circle className={styles.pupil} cx="294" cy="172" r="15" />
              <circle className={styles.glint} cx="300" cy="166" r="5" />
            </g>
          </g>
        </g>
      </svg>
    </button>
  );
}
