"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/* =========================================================
   The review page turns its cards over (Chi, 2026-11-30: 翻卡揭曉)

   What review is: a card face down, turned over to see what is on it. The
   page arrives the same way, with only its own parts:

   1. today's card (data-flip="lead") lies face down — the card itself,
      nothing on it — lifts a little, and turns over top to bottom to show
      how many words are due, the count rolling up to its number
      (data-flip-count);
   2. then the rest of the page (data-flip) turns face up one after
      another, like cards on a table, top to bottom; the weak-spot radar
      (data-flip-radar) sweeps once when it is up.

   About a second, once per visit; the page is live throughout. It waits for
   the page's own numbers (`ready`) up to a second, so the count is revealed
   with its number rather than "…". Reduced motion: none of it.
   It replaced a deal from a deck (same day), which was the less telling of
   the two: review is turning over, not shuffling.
   ========================================================= */

const LEAD_MS = 640;
const FLIP_MS = 460;
const FLIP_GAP_MS = 110;
const WAIT_FOR_DATA_MS = 1_000;
const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

export default function FlipArrival({
  ready,
  className,
  children,
}: {
  ready: boolean;
  className?: string;
  children: ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"waiting" | "flipping" | "done">("waiting");
  const [timedOut, setTimedOut] = useState(false);
  const started = useRef(false);
  /* What to undo if the page goes before the turn is over. Kept apart from
     the effect that starts it, so the numbers arriving (a change of `ready`)
     never cancels a turn already under way. */
  const undo = useRef<(() => void) | null>(null);

  useEffect(() => () => {
    undo.current?.();
    undo.current = null;
    started.current = false;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), WAIT_FOR_DATA_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (started.current || (!ready && !timedOut)) return;
    const stage = stageRef.current;
    if (!stage) return;
    started.current = true;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || typeof stage.animate !== "function") {
      setPhase("done");
      return;
    }
    setPhase("flipping");

    const animations: Animation[] = [];
    const timers: number[] = [];
    const lead = stage.querySelector<HTMLElement>('[data-flip="lead"]');
    const rest = Array.from(stage.querySelectorAll<HTMLElement>("[data-flip]")).filter((part) => part !== lead);

    // 1. Today's card, face down, lifted and turned over.
    if (lead) {
      animations.push(
        lead.animate(
          [
            { transform: "perspective(1000px) rotateX(0deg) translateY(10px) scale(0.96)", opacity: 0 },
            { transform: "perspective(1000px) rotateX(0deg) translateY(0) scale(0.98)", opacity: 1, offset: 0.18 },
            { transform: "perspective(1000px) rotateX(0deg) translateY(-8px) scale(1.03)", offset: 0.32 },
            { transform: "perspective(1000px) rotateX(-90deg) translateY(-8px) scale(1.03)", offset: 0.6 },
            { transform: "perspective(1000px) rotateX(6deg) translateY(0) scale(1.01)", offset: 0.85 },
            { transform: "perspective(1000px) rotateX(0deg) translateY(0) scale(1)", opacity: 1 },
          ],
          { duration: LEAD_MS, easing: "ease-in-out", fill: "backwards" },
        ),
      );
      // Its face is blank until it has turned past edge-on.
      for (const child of Array.from(lead.children) as HTMLElement[]) {
        animations.push(
          child.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1, offset: 0.66 }, { opacity: 1 }], {
            duration: LEAD_MS,
            fill: "backwards",
          }),
        );
      }
      for (const count of Array.from(lead.querySelectorAll<HTMLElement>("[data-flip-count]"))) {
        rollUp(count, LEAD_MS * 0.62);
      }
    }

    // 2. The rest, turned face up one after another.
    const after = lead ? LEAD_MS * 0.7 : 0;
    rest.forEach((part, i) => {
      const delay = after + i * FLIP_GAP_MS;
      animations.push(
        part.animate(
          [
            { transform: "perspective(1000px) rotateY(88deg) translateX(-12px)", opacity: 0 },
            { transform: "perspective(1000px) rotateY(88deg) translateX(-12px)", opacity: 1, offset: 0.05 },
            { transform: "perspective(1000px) rotateY(-8deg) translateX(0)", opacity: 1, offset: 0.7 },
            { transform: "perspective(1000px) rotateY(0deg) translateX(0)", opacity: 1 },
          ],
          { duration: FLIP_MS, delay, easing: OUT, fill: "backwards" },
        ),
      );
      for (const count of Array.from(part.querySelectorAll<HTMLElement>("[data-flip-count]"))) {
        rollUp(count, delay + FLIP_MS * 0.4);
      }
      if (part.matches("[data-flip-radar]")) {
        timers.push(window.setTimeout(() => {
          const sweep = document.createElement("span");
          sweep.className = "deal-radar-sweep";
          sweep.setAttribute("aria-hidden", "true");
          if (getComputedStyle(part).position === "static") part.style.position = "relative";
          part.appendChild(sweep);
          const swept = sweep.animate([{ transform: "rotate(0deg)", opacity: 1 }, { transform: "rotate(360deg)", opacity: 0 }], { duration: 900, easing: "ease-in-out" });
          const remove = () => sweep.remove();
          swept.finished.then(remove, remove);
        }, delay + FLIP_MS));
      }
    });

    timers.push(window.setTimeout(() => setPhase("done"), after + rest.length * FLIP_GAP_MS + FLIP_MS + 200));

    undo.current = () => {
      animations.forEach((animation) => animation.cancel());
      timers.forEach((id) => window.clearTimeout(id));
      stage.querySelectorAll(".deal-radar-sweep").forEach((node) => node.remove());
      stage.querySelectorAll<HTMLElement>("[data-deal-shown]").forEach((node) => delete node.dataset.dealShown);
    };
  }, [ready, timedOut]);

  return (
    <div ref={stageRef} className={className} data-flip-stage={phase} data-own-arrival="">
      {children}
    </div>
  );
}

/** A count rolling up from nothing to its number, starting `after` ms from now. */
function rollUp(count: HTMLElement, after: number) {
  const target = Number(count.textContent?.trim());
  if (!Number.isFinite(target) || target <= 0) return;
  const begin = performance.now() + after;
  const span = 520;
  count.dataset.dealShown = "0";
  const tick = (now: number) => {
    if (!count.isConnected) return;
    const t = Math.min(1, Math.max(0, (now - begin) / span));
    count.dataset.dealShown = String(Math.round(target * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(tick);
    else delete count.dataset.dealShown;
  };
  requestAnimationFrame(tick);
}
