"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { track } from "@/lib/analytics/track";

import { blinkYumi } from "./loginPrint";
import styles from "./LoginKey.module.css";

/* =========================================================
   The sign-in key, alive (Chi, 2026-12-02: 按鈕也要有互動感; all four):

   - Yumi looks at it: as the pointer comes near, her pupil turns toward
     it; a press, and she blinks.
   - Magnet and sheen: the key leans a little toward the finger and a light
     on its face follows the pointer; a press sinks it, with a ripple from
     where it was pressed.
   - An orbit while it loads: after a press, the gold star runs round the
     key's edge until Google answers, in place of a blank wait.
   - A breath: left alone a few seconds, a halo breathes round it once.

   The key itself is Google's, drawn in an iframe this page cannot reach
   into, so everything here is around it: the wrapper moves, the light and
   the orbit lie over it with pointer-events off. A press inside the iframe
   never reaches this document as a pointer event; the window losing focus
   to that iframe is how it is heard. Reduced motion: only the loading orbit,
   held still, and the blink.
   ========================================================= */

/** How near the pointer counts as near the key. */
const NEAR_PX = 110;
const LEAN_PX = 5;
/** The furthest the pupil moves, in the mark's own units. */
const LOOK_UNITS = 9;
const IDLE_MS = 4_000;

export default function LoginKey({ children }: { children: ReactNode }) {
  const keyRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const key = keyRef.current;
    if (!key) return;
    const card = key.closest("section") ?? document;
    const yumi = card.querySelector<HTMLElement>("[data-login-yumi]");
    const eye = yumi?.querySelector("svg");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    /* Where the key's face is inside the wrapper: Google's iframe once it is
       drawn, the fallback's button, or the placeholder before either. The
       light, the halo and the orbit are laid over exactly that. */
    const measure = () => {
      const face =
        key.querySelector<HTMLElement>("iframe") ??
        key.querySelector<HTMLElement>("button") ??
        key.querySelector<HTMLElement>("[class*='placeholder']");
      const outer = key.getBoundingClientRect();
      const box = face?.getBoundingClientRect();
      if (!face || !box || box.width === 0 || key.offsetWidth === 0) return;
      /* Layout sizes, not painted ones: the card may still be floating in,
         scaled, and the overlays must fit the key at rest. */
      const scale = outer.width / key.offsetWidth || 1;
      const width = face.offsetWidth || box.width / scale;
      const height = face.offsetHeight || box.height / scale;
      key.style.setProperty("--face-left", `${(box.left - outer.left) / scale}px`);
      key.style.setProperty("--face-top", `${(box.top - outer.top) / scale}px`);
      key.style.setProperty("--face-width", `${width}px`);
      key.style.setProperty("--face-height", `${height}px`);
      setSize({ width: Math.round(width), height: Math.round(height) });
    };
    measure();
    const resized = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    resized?.observe(key);
    const changed = typeof MutationObserver === "function" ? new MutationObserver(measure) : null;
    changed?.observe(key, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-status"] });

    const faceBox = () => {
      const outer = key.getBoundingClientRect();
      const left = outer.left + (parseFloat(key.style.getPropertyValue("--face-left")) || 0);
      const top = outer.top + (parseFloat(key.style.getPropertyValue("--face-top")) || 0);
      const width = parseFloat(key.style.getPropertyValue("--face-width")) || outer.width;
      const height = parseFloat(key.style.getPropertyValue("--face-height")) || outer.height;
      return { left, top, width, height, right: left + width, bottom: top + height };
    };

    let last = { x: 0, y: 0, known: false };
    let idleTimer = 0;
    const armIdle = () => {
      window.clearTimeout(idleTimer);
      if (reduced) return;
      idleTimer = window.setTimeout(() => {
        // Only once the card has lit and while nothing is loading.
        if (key.closest('[data-print="wait"], [data-print="play"]') || key.hasAttribute("data-loading")) {
          armIdle();
          return;
        }
        key.removeAttribute("data-hint");
        void key.offsetWidth;
        key.setAttribute("data-hint", "");
        armIdle();
      }, IDLE_MS);
    };
    armIdle();

    const rest = () => {
      key.style.setProperty("--lean-x", "0px");
      key.style.setProperty("--lean-y", "0px");
      key.removeAttribute("data-near");
      yumi?.removeAttribute("data-look");
    };

    const onMove = (event: PointerEvent) => {
      last = { x: event.clientX, y: event.clientY, known: true };
      armIdle();
      const box = faceBox();
      const cx = Math.max(box.left, Math.min(box.right, event.clientX));
      const cy = Math.max(box.top, Math.min(box.bottom, event.clientY));
      const away = Math.hypot(event.clientX - cx, event.clientY - cy);
      if (away > NEAR_PX) {
        rest();
        return;
      }
      const pull = 1 - away / NEAR_PX;
      key.setAttribute("data-near", "");
      key.style.setProperty("--sheen-x", `${((event.clientX - box.left) / box.width) * 100}%`);
      key.style.setProperty("--sheen-y", `${((event.clientY - box.top) / box.height) * 100}%`);
      key.style.setProperty("--near", pull.toFixed(3));
      if (!reduced) {
        const dx = (event.clientX - (box.left + box.width / 2)) / (box.width / 2);
        const dy = (event.clientY - (box.top + box.height / 2)) / (box.height * 2);
        key.style.setProperty("--lean-x", `${(Math.max(-1, Math.min(1, dx)) * LEAN_PX * pull).toFixed(2)}px`);
        key.style.setProperty("--lean-y", `${(Math.max(-1, Math.min(1, dy)) * LEAN_PX * pull).toFixed(2)}px`);
      }
      // Her eye turns toward the pointer.
      if (yumi && eye) {
        const at = eye.getBoundingClientRect();
        const ex = at.left + at.width * 0.71;
        const ey = at.top + at.height * 0.45;
        const angle = Math.atan2(event.clientY - ey, event.clientX - ex);
        yumi.style.setProperty("--look-x", `${(Math.cos(angle) * LOOK_UNITS).toFixed(2)}px`);
        yumi.style.setProperty("--look-y", `${(Math.sin(angle) * LOOK_UNITS).toFixed(2)}px`);
        yumi.setAttribute("data-look", "");
      }
    };

    const press = (x: number, y: number) => {
      track("google_pressed");
      armIdle();
      key.removeAttribute("data-hint");
      if (yumi) blinkYumi(yumi);
      key.setAttribute("data-loading", "");
      if (reduced) return;
      const box = faceBox();
      const px = x - box.left;
      const py = y - box.top;
      key.animate?.(
        [{ scale: "1" }, { scale: "0.965", offset: 0.3 }, { scale: "1.01", offset: 0.7 }, { scale: "1" }],
        { duration: 460, easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
      );
      const ripple = document.createElement("span");
      ripple.className = styles.ripple;
      ripple.style.left = `${px}px`;
      ripple.style.top = `${py}px`;
      key.querySelector(`.${styles.face}`)?.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove());
    };

    // A press inside Google's iframe: the window loses focus to it.
    const onBlur = () => {
      const active = document.activeElement;
      if (active instanceof HTMLIFrameElement && key.contains(active)) {
        const box = faceBox();
        const inside = last.known && last.x >= box.left && last.x <= box.right && last.y >= box.top && last.y <= box.bottom;
        press(inside ? last.x : box.left + box.width / 2, inside ? last.y : box.top + box.height / 2);
      }
    };
    // The fallback key is this page's own button.
    const onDown = (event: PointerEvent) => {
      if ((event.target as Element | null)?.closest("button")) press(event.clientX, event.clientY);
    };
    // Back from Google's window without an answer: the orbit stops, unless
    // the key now says it is signing in (which keeps it, by CSS).
    const onFocus = () => window.setTimeout(() => key.removeAttribute("data-loading"), 400);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    key.addEventListener("pointerdown", onDown);
    document.documentElement.addEventListener("pointerleave", rest);

    return () => {
      window.clearTimeout(idleTimer);
      resized?.disconnect();
      changed?.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      key.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", rest);
      yumi?.removeAttribute("data-look");
    };
  }, []);

  const { width, height } = size;
  const radius = height / 2;

  return (
    <div ref={keyRef} className={styles.key}>
      {children}
      {/* The light, the ripples and the orbit, over the key's own face. */}
      <span className={styles.face} aria-hidden="true">
        <span className={styles.sheen} />
        <span className={styles.sweep} />
      </span>
      <span className={styles.halo} aria-hidden="true" />
      {width > 0 && height > 0 ? (
        <svg
          className={styles.orbit}
          width={width + 12}
          height={height + 12}
          viewBox={`-6 -6 ${width + 12} ${height + 12}`}
          aria-hidden="true"
        >
          <rect className={styles.track} x="-3" y="-3" width={width + 6} height={height + 6} rx={radius + 3} pathLength={100} />
          <rect className={styles.star} x="-3" y="-3" width={width + 6} height={height + 6} rx={radius + 3} pathLength={100} />
        </svg>
      ) : null}
    </div>
  );
}
