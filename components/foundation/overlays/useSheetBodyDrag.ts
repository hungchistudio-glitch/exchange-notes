"use client";

import { useEffect, useRef } from "react";

/* =========================================================
   A sheet moved by dragging the sheet itself (Chi, 2026-11-29: 應該只要拉
   該視窗就可以展開，目前一定要點到那個 bar 才可以使用; chose 像 iPhone 一樣)

   Anywhere on the sheet, not only its bar:
   - a vertical drag decides itself after a few pixels; a sideways one (a
     row of chips) is left alone;
   - down, while its content is scrolled to the top: the sheet follows the
     finger, and on release it steps down (full → half, or half → closed);
   - up, while it is not at its tallest: the sheet follows (with some
     resistance) and on release steps up; at its tallest, the content
     scrolls as it always did;
   - otherwise the content scrolls;
   - a drag that began on a button is a drag, not a press: the click it
     would have made is swallowed. A tap is still a tap.

   Touch events, not pointer events, for the finger: only a non-passive
   touchmove can stop the page scrolling at the moment the sheet takes the
   gesture, and pointer events are cancelled the moment the browser scrolls.
   A mouse uses pointer events, with the same rules.

   The sheet is moved by a transform written to the node, never by state;
   `onRelease` is told which way it went.
   ========================================================= */

export type SheetStep = "up" | "down" | "stay";

const DECIDE_PX = 8;
const STEP_PX = 64;
const FLICK = 0.55; // px per ms

export default function useSheetBodyDrag(
  /** The sheet (its node, not a ref: a sheet that remounts is listened to again). */
  sheet: HTMLElement | null,
  options: {
    enabled: boolean;
    /** Whether the sheet can still grow (half open, or a word card's short state). */
    canGrow: boolean;
    /** A part of the sheet that scrolls (the sheet itself when not given). */
    scroller?: React.RefObject<HTMLElement | null>;
    onRelease: (step: SheetStep) => void;
    /** Each move, for a sheet that wants to fade its backdrop with it. */
    onDrag?: (y: number) => void;
  },
) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    if (!sheet || !options.enabled) return;
    let gesture: {
      x: number;
      y: number;
      at: number;
      lastY: number;
      lastAt: number;
      velocity: number;
      mode: "undecided" | "sheet" | "content" | "sideways";
      dy: number;
    } | null = null;
    let swallowClick = false;

    const scrollTop = () => (latest.current.scroller?.current ?? sheet).scrollTop;
    const place = (dy: number) => {
      // Down follows the finger; up gives a little, the sheet's way of saying "pull, and I grow".
      const y = dy > 0 ? dy : latest.current.canGrow ? dy * 0.35 : -Math.min(Math.abs(dy) * 0.12, 14);
      sheet.style.transition = "none";
      sheet.style.transform = `translate3d(0, ${y}px, 0)`;
      latest.current.onDrag?.(y);
    };
    const settle = () => {
      sheet.style.transition = "";
      sheet.style.transform = "";
      latest.current.onDrag?.(0);
    };

    const begin = (x: number, y: number) => {
      const now = performance.now();
      gesture = { x, y, at: now, lastY: y, lastAt: now, velocity: 0, mode: "undecided", dy: 0 };
    };
    /** Returns true when the sheet has the gesture (the caller stops the page from scrolling). */
    const move = (x: number, y: number) => {
      const g = gesture;
      if (!g) return false;
      const now = performance.now();
      const dy = y - g.y;
      const dx = x - g.x;
      g.velocity = g.velocity * 0.6 + ((y - g.lastY) / Math.max(1, now - g.lastAt)) * 0.4;
      g.lastY = y;
      g.lastAt = now;
      if (g.mode === "undecided") {
        if (Math.abs(dy) < DECIDE_PX && Math.abs(dx) < DECIDE_PX) return false;
        if (Math.abs(dx) > Math.abs(dy)) g.mode = "sideways";
        else if (dy > 0 ? scrollTop() <= 0 : latest.current.canGrow) g.mode = "sheet";
        else g.mode = "content";
        // Measured from where it was decided, so the sheet does not jump.
        g.y = y;
      }
      if (g.mode !== "sheet") return false;
      g.dy = y - g.y;
      place(g.dy);
      return true;
    };
    const end = () => {
      const g = gesture;
      gesture = null;
      if (!g || g.mode !== "sheet") return;
      swallowClick = true;
      window.setTimeout(() => {
        swallowClick = false;
      }, 0);
      settle();
      const step: SheetStep =
        g.dy > STEP_PX || g.velocity > FLICK ? "down" : g.dy < -STEP_PX * 0.6 || g.velocity < -FLICK ? "up" : "stay";
      latest.current.onRelease(step);
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        gesture = null;
        return;
      }
      const touch = event.touches[0];
      begin(touch.clientX, touch.clientY);
    };
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      if (move(touch.clientX, touch.clientY) && event.cancelable) event.preventDefault();
    };
    const onTouchEnd = () => end();

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      begin(event.clientX, event.clientY);
      const onMove = (moveEvent: PointerEvent) => {
        if (move(moveEvent.clientX, moveEvent.clientY)) moveEvent.preventDefault();
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        end();
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    };
    // The press that ended a drag is not a click on whatever it began over.
    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return;
      event.preventDefault();
      event.stopPropagation();
      swallowClick = false;
    };

    sheet.addEventListener("touchstart", onTouchStart, { passive: true });
    sheet.addEventListener("touchmove", onTouchMove, { passive: false });
    sheet.addEventListener("touchend", onTouchEnd);
    sheet.addEventListener("touchcancel", onTouchEnd);
    sheet.addEventListener("pointerdown", onPointerDown);
    sheet.addEventListener("click", onClick, true);
    return () => {
      sheet.removeEventListener("touchstart", onTouchStart);
      sheet.removeEventListener("touchmove", onTouchMove);
      sheet.removeEventListener("touchend", onTouchEnd);
      sheet.removeEventListener("touchcancel", onTouchEnd);
      sheet.removeEventListener("pointerdown", onPointerDown);
      sheet.removeEventListener("click", onClick, true);
      settle();
    };
  }, [sheet, options.enabled]);
}
