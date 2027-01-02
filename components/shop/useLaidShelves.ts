"use client";

import { useEffect, useRef, type RefObject } from "react";

import { isScrolling } from "@/lib/shop/scrollQuiet";

/* =========================================================
   The shelves laid out ahead of the reader (Chi, 2026-12-15: 主頁商店頁很卡)

   A shelf off the screen is not laid out until it comes near
   (content-visibility, YumiShop.module.css): that keeps the entrance
   smooth, with nine-tenths of the shop's elements on them. But then the
   first scroll down the shop did all of that work as it went, a shelf at a
   time under the reader's finger: 14 frames a second in Safari's engine.

   So they are laid out from the top, a few at a time and never while the
   page is being scrolled. Since 2027-01-01 by asking where a shelf's first
   piece is, and nothing more: the browser lays the shelf out to answer, keeps
   what it found, and goes on leaving it unpainted until it comes near. Made
   visible for good instead, as they were, all seventeen were the browser's to
   carry at every scroll (34 to 40 frames a second against 47).

   And from the moment the shop has its pieces, behind the doors, not once
   they are open: the reader who goes straight down got there first, with
   three or four of the seventeen done. It went unseen because the doors' own
   long way in, once a day, laid them all out at a stroke; every later visit
   of the day scrolled at 24.
   ========================================================= */

/** How long a turn goes on laying out. Behind the doors it may be long: they
    are the compositor's, and every turn has the page drawn again, which costs
    more than the shelves do (all of them in one or two turns on a quick phone,
    a few at a time on a slow one). In sight of the reader, one or two shelves. */
const BEHIND_DOORS_MS = 100;
const IN_SIGHT_MS = 8;
/** Between one turn and the next: the page gets its frames. */
const REST_MS = 50;
/** Once there are shelves, before the first. */
const FIRST_MS = 120;

export default function useLaidShelves(rootRef: RefObject<HTMLElement | null>, selector: string, ready: boolean, behindDoors: boolean) {
  const turnMs = useRef(IN_SIGHT_MS);
  useEffect(() => { turnMs.current = behindDoors ? BEHIND_DOORS_MS : IN_SIGHT_MS; }, [behindDoors]);
  useEffect(() => {
    const root = rootRef.current;
    if (!ready || !root) return;
    const laid = new WeakSet<Element>();
    const waiting = () => Array.from(root.querySelectorAll(selector)).find(shelf => !laid.has(shelf));
    let timer = 0;
    const next = (after: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (isScrolling(performance.now()) || document.hidden) { next(300); return; }
        const began = performance.now();
        do {
          const shelf = waiting();
          if (!shelf) { timer = 0; return; }
          laid.add(shelf);
          shelf.querySelector("li")?.getBoundingClientRect();
        } while (performance.now() - began < turnMs.current);
        next(REST_MS);
      }, after);
    };
    next(FIRST_MS);
    // Filtering and switching collections put new shelves up. A turn already due is not put off.
    const changes = new MutationObserver(() => { if (!timer && waiting()) next(FIRST_MS); });
    changes.observe(root, { childList: true, subtree: true });
    return () => { window.clearTimeout(timer); changes.disconnect(); };
  }, [rootRef, selector, ready]);
}
