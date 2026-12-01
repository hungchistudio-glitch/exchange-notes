"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/* =========================================================
   The review page arrives dealt from a deck (Chi, 2026-11-30: 洗牌發牌)

   The page's own parts are the deck: each part marked data-deal starts
   gathered small at the middle of the screen in one askew stack, the stack
   is riffled twice, and each is dealt back to its place, turning face up
   as it lands (Chi, the same day: 結合現有的 UI, nothing added). A
   count marked data-deal-count rolls up to its number; the weak-spot radar
   (data-deal-radar) sweeps once when it lands.

   About a second, once per visit; the page is live throughout. It waits for
   the page's own data (`ready`) up to a second, so a count is dealt with
   its number rather than "…". Reduced motion: none of it.
   ========================================================= */

const RIFFLE_MS = 340;
const DEAL_GAP_MS = 90;
const FLY_MS = 520;
const WAIT_FOR_DATA_MS = 1_000;


export default function DealArrival({
  ready,
  className,
  children,
}: {
  /** The page's numbers are in. */
  ready: boolean;
  className?: string;
  children: ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"waiting" | "dealing" | "done">("waiting");
  const [timedOut, setTimedOut] = useState(false);
  const started = useRef(false);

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

    const animations: Animation[] = [];
    const timers: number[] = [];

    setPhase("dealing");

    /*
     * The page's own parts are the deck (Chi, 2026-11-30: 結合現有的 UI).
     * Each starts gathered small at the middle of the screen, stacked a
     * little askew; the stack is riffled twice, its halves splitting left
     * and right; then each is dealt back to its own place, in reading
     * order, turning face up as it lands. One animation per part, planned
     * up front, with the phases as offsets of its own timeline.
     */
    const parts = Array.from(stage.querySelectorAll<HTMLElement>("[data-deal]"));
    const centreX = window.innerWidth / 2;
    const centreY = window.innerHeight * 0.46;
    const GATHER = 120;
    const riffleEnd = GATHER + RIFFLE_MS;
    const dealAt = riffleEnd + 30;

    parts.forEach((part, i) => {
      const box = part.getBoundingClientRect();
      const dx = centreX - (box.left + box.width / 2);
      const dy = centreY - (box.top + box.height / 2) - i * 3;
      const tilt = (i % 2 === 0 ? -1 : 1) * (2 + i);
      const side = i % 2 === 0 ? -1 : 1;
      const scale = Math.min(0.42, 150 / Math.max(1, box.width));
      const stacked = (x = 0, r = tilt) => `translate(${dx + x}px, ${dy}px) scale(${scale}) rotate(${r}deg)`;
      const dealt = dealAt + i * DEAL_GAP_MS;
      const total = dealt + FLY_MS;
      const at = (ms: number) => Math.min(1, ms / total);
      part.style.zIndex = String(10 + parts.length - i);
      animations.push(
        part.animate(
          [
            { offset: 0, transform: stacked(), opacity: 0 },
            { offset: at(GATHER), transform: stacked(), opacity: 1 },
            { offset: at(GATHER + RIFFLE_MS * 0.25), transform: stacked(side * 70, tilt + side * 8), opacity: 1 },
            { offset: at(GATHER + RIFFLE_MS * 0.5), transform: stacked(), opacity: 1 },
            { offset: at(GATHER + RIFFLE_MS * 0.75), transform: stacked(side * 60, tilt - side * 6), opacity: 1 },
            { offset: at(riffleEnd), transform: stacked(0, tilt / 2), opacity: 1 },
            { offset: at(dealt), transform: `${stacked(0, tilt / 2)} perspective(900px) rotateY(0deg)`, opacity: 1, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
            { offset: at(dealt + FLY_MS * 0.45), transform: `translate(${dx * 0.3}px, ${dy * 0.3}px) scale(${0.6 + scale * 0.4}) rotate(0deg) perspective(900px) rotateY(80deg)`, opacity: 1 },
            { offset: at(dealt + FLY_MS * 0.8), transform: "translate(0, 0) scale(1.02) rotate(0deg) perspective(900px) rotateY(-6deg)", opacity: 1 },
            { offset: 1, transform: "translate(0, 0) scale(1) rotate(0deg) perspective(900px) rotateY(0deg)", opacity: 1 },
          ],
          { duration: total, easing: "linear", fill: "backwards" },
        ),
      );
      timers.push(window.setTimeout(() => { part.style.zIndex = ""; }, total + 20));

      // A count rolls up to its number as it lands.
      for (const count of Array.from(part.querySelectorAll<HTMLElement>("[data-deal-count]"))) {
        const target = Number(count.textContent?.trim());
        if (!Number.isFinite(target) || target <= 0) continue;
        const begin = performance.now() + dealt + FLY_MS * 0.5;
        const span = 520;
        count.dataset.dealShown = "0";
        const tick = (now: number) => {
          const t = Math.min(1, Math.max(0, (now - begin) / span));
          count.dataset.dealShown = String(Math.round(target * (1 - (1 - t) ** 3)));
          if (t < 1) requestAnimationFrame(tick);
          else delete count.dataset.dealShown;
        };
        requestAnimationFrame(tick);
      }

      // The radar, once landed, sweeps once.
      if (part.matches("[data-deal-radar]")) {
        timers.push(window.setTimeout(() => {
          const sweep = document.createElement("span");
          sweep.className = "deal-radar-sweep";
          sweep.setAttribute("aria-hidden", "true");
          if (getComputedStyle(part).position === "static") part.style.position = "relative";
          part.appendChild(sweep);
          const swept = sweep.animate([{ transform: "rotate(0deg)", opacity: 1 }, { transform: "rotate(360deg)", opacity: 0 }], { duration: 900, easing: "ease-in-out" });
          const remove = () => sweep.remove();
          swept.finished.then(remove, remove);
        }, total));
      }
    });

    timers.push(window.setTimeout(() => setPhase("done"), dealAt + parts.length * DEAL_GAP_MS + FLY_MS + 200));

    return () => {
      // Undone before it finished (React's development double run, or a
      // fast leave): the next run deals again from the start.
      started.current = false;
      animations.forEach((animation) => animation.cancel());
      timers.forEach((id) => window.clearTimeout(id));
      parts.forEach((part) => { part.style.zIndex = ""; });
      stage.querySelectorAll(".deal-radar-sweep").forEach((node) => node.remove());
    };
  }, [ready, timedOut]);

  return (
    <div ref={stageRef} className={className} data-deal-stage={phase} data-own-arrival="">
      {children}
    </div>
  );
}
