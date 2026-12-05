"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { afterFontsSettle } from "@/lib/motion/fontsSettled";

/* =========================================================
   The library opens like the book it is (Chi, 2026-12-01: 書本翻開)

   It replaces the thrown stones. The word book is the centre of it: it lies
   shut and opens, its left-hand pages turned over the spine one after
   another down to today's (WordCardBook, openAt — the book starts the
   moment this stage lets go of the page, by data-stones going away, as it
   did after the stones). Around it, with only the page's own parts (each
   still marked data-stone):

   - the text and panels above unfold from their top edges, top to bottom;
   - Yumi (data-stone="boulder") springs up as the book opens;
   - the word cards of the list slide in from the right one after another,
     like books shelved, and the list below the screen is left as it is.

   About a second; the page is live throughout; it waits for the words
   (`ready`) up to a second, then for the faces they are set in up to a
   third of one (lib/motion/fontsSettled.ts). The pre-paint hiding is the
   stones' own ([data-stones="waiting"] in app/globals.css, with its
   fail-safe).
   Reduced motion: none of it.
   ========================================================= */

const WAIT_FOR_DATA_MS = 1_000;
/** Never held longer than this for the words' faces once they are in. */
const WAIT_FOR_FONTS_MS = 350;
const STEP_MS = 70;
const STEP_CAP_MS = 560;
const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";

export default function BookOpenStage({
  ready,
  className,
  children,
}: {
  ready: boolean;
  className?: string;
  children: ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [timedOut, setTimedOut] = useState(false);
  const started = useRef(false);
  const undo = useRef<(() => void) | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), WAIT_FOR_DATA_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => () => {
    undo.current?.();
    undo.current = null;
    started.current = false;
  }, []);

  useEffect(() => {
    if (started.current || (!ready && !timedOut)) return;
    const stage = stageRef.current;
    if (!stage) return;
    started.current = true;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof stage.animate !== "function") {
      stage.removeAttribute("data-stones");
      return;
    }

    /* With the words in, it waits for their faces too, still hidden
       (lib/motion/fontsSettled.ts); a page whose words never came opens
       at once. */
    let stopOpening: (() => void) | null = null;
    const stopWaiting = afterFontsSettle(
      stage,
      () => { stopOpening = openBook(stage); },
      ready ? WAIT_FOR_FONTS_MS : 0,
    );
    undo.current = () => {
      stopWaiting();
      stopOpening?.();
    };
  }, [ready, timedOut]);

  return (
    <div ref={stageRef} className={className} data-stones="waiting" data-own-arrival="" suppressHydrationWarning>
      {children}
    </div>
  );
}

/** Plays the opening over the page's parts in view; returns its undo. */
function openBook(stage: HTMLElement): () => void {
  const viewport = window.innerHeight;
  const parts = Array.from(stage.querySelectorAll<HTMLElement>("[data-stone]"))
    .map((part) => ({ part, box: part.getBoundingClientRect() }))
    .filter(({ box }) => box.top < viewport && box.bottom > 0)
    .sort((a, b) => a.box.top - b.box.top)
    .map(({ part }) => part);
  const animations: Animation[] = [];

  let unfold = 0;
  let shelf = 0;
  for (const part of parts) {
    if (part.dataset.stone === "boulder") {
      // Yumi, as the book opens.
      animations.push(
        part.animate(
          [
            { transform: "translateY(28px) scale(0.88)", opacity: 0 },
            { transform: "translateY(-6px) scale(1.03)", opacity: 1, offset: 0.6 },
            { transform: "translateY(0) scale(1)", opacity: 1 },
          ],
          { duration: 560, delay: 380, easing: SPRING, fill: "backwards" },
        ),
      );
    } else if (part.closest("[data-vocabulary-list]") || part.id.startsWith("vocabulary-card-")) {
      // A word card of the list, shelved from the right.
      animations.push(
        part.animate(
          [
            { transform: "translateX(28px) rotate(1.5deg)", opacity: 0 },
            { transform: "translateX(-3px) rotate(0deg)", opacity: 1, offset: 0.7 },
            { transform: "translateX(0) rotate(0deg)", opacity: 1 },
          ],
          { duration: 460, delay: 520 + Math.min(shelf * STEP_MS, STEP_CAP_MS), easing: OUT, fill: "backwards" },
        ),
      );
      shelf += 1;
    } else {
      // Everything else unfolds from its top edge, in reading order.
      animations.push(
        part.animate(
          [
            { clipPath: "inset(0 0 100% 0)", transform: "translateY(-10px)", opacity: 0 },
            { clipPath: "inset(0 0 0% 0)", transform: "translateY(1px)", opacity: 1, offset: 0.7 },
            { clipPath: "inset(0 0 0% 0)", transform: "translateY(0)", opacity: 1 },
          ],
          { duration: 480, delay: Math.min(unfold * STEP_MS, STEP_CAP_MS), easing: OUT, fill: "backwards" },
        ),
      );
      unfold += 1;
    }
  }

  // Let go of the page: the stones' hiding ends and the book opens.
  stage.removeAttribute("data-stones");

  return () => animations.forEach((animation) => animation.cancel());
}
