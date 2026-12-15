"use client";

import { useEffect, type RefObject } from "react";

import { isScrolling } from "@/lib/shop/scrollQuiet";

/* =========================================================
   The shelves laid out ahead of the reader (Chi, 2026-12-15: 主頁商店頁很卡)

   A shelf off the screen is not laid out until it comes near
   (content-visibility, YumiShop.module.css): that keeps the entrance
   smooth, with nine-tenths of the shop's elements on them. But then the
   first scroll down the shop did all of that work as it went, a shelf at a
   time under the reader's finger: 14 frames a second in Safari's engine.

   So once the entrance is over the shelves are laid out one by one, from
   the top, each in a quiet moment of its own and never while the page is
   being scrolled, and stay so.
   ========================================================= */

/** Between one shelf and the next: the page gets its frames. */
const REST_MS = 70;
/** After the entrance, before the first. */
const FIRST_MS = 500;

export default function useLaidShelves(rootRef: RefObject<HTMLElement | null>, selector: string, ready: boolean) {
  useEffect(() => {
    const root = rootRef.current;
    if (!ready || !root) return;
    let timer = 0, idle = 0;
    const quietly: (work: () => void) => number = typeof window.requestIdleCallback === "function"
      ? work => window.requestIdleCallback(work, { timeout: 800 })
      : work => window.requestAnimationFrame(work);
    const stop = () => {
      window.clearTimeout(timer);
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      else window.cancelAnimationFrame(idle);
    };
    const next = (after: number) => {
      stop();
      timer = window.setTimeout(() => {
        idle = quietly(() => {
          if (isScrolling(performance.now()) || document.hidden) { next(400); return; }
          const shelf = root.querySelector<HTMLElement>(`${selector}:not([data-laid])`);
          if (!shelf) return;
          shelf.dataset.laid = "true";
          next(REST_MS);
        });
      }, after);
    };
    next(FIRST_MS);
    // Filtering and switching collections put new shelves up.
    const changes = new MutationObserver(() => {
      if (root.querySelector(`${selector}:not([data-laid])`)) next(FIRST_MS);
    });
    changes.observe(root, { childList: true, subtree: true });
    return () => { stop(); changes.disconnect(); };
  }, [rootRef, selector, ready]);
}
