"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/* =========================================================
   The Pronunciation Lab arrives on a sound wave (Chi, 2026-11-30: 聲波成形)

   Yumi the coach gives one pulse and the page's own parts carry it as a
   wave: each part marked data-wave rises and falls as the wave reaches it,
   across by column and down by row, settling (no line is drawn: the
   page is the wave). Figures marked data-wave-bar rise
   from the floor like an equaliser's bars, one after another, and the card
   marked data-wave-lit is lit by a sweep as the wave reaches it. Celadon in
   Standard, ice in Cosmic (app/arrivals.css).

   About 0.9s on every visit; the page is live throughout. Reduced motion:
   none of it.
   ========================================================= */

const SWEEP_MS = 760;
const POP_MS = 520;
const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

export default function WaveArrival({ className, children }: { className?: string; children: ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"waiting" | "sounding" | "done">("waiting");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || typeof stage.animate !== "function") {
      setPhase("done");
      return;
    }
    setPhase("sounding");

    const animations: Animation[] = [];
    const timers: number[] = [];
    const width = window.innerWidth;
    const viewport = window.innerHeight;

    /*
     * No line is drawn (Chi, 2026-11-30: 結合現有的 UI): Yumi the coach at
     * the top (data-wave-origin) gives one pulse, and the page's own parts
     * carry the wave out from her, each rising and falling twice, less each
     * time, as the wave reaches it: across by column, down by row.
     */
    const origin = stage.querySelector<HTMLElement>("[data-wave-origin]");
    const top = origin ? origin.getBoundingClientRect().bottom : stage.getBoundingClientRect().top;
    if (origin) {
      animations.push(
        origin.animate(
          [{ transform: "scale(1)" }, { transform: "scale(1.1)", offset: 0.35 }, { transform: "scale(0.97)", offset: 0.7 }, { transform: "scale(1)" }],
          { duration: 420, easing: "ease-out" },
        ),
      );
    }
    const headAt = (x: number, y: number) =>
      140 + (Math.min(width, Math.max(0, x)) / width) * SWEEP_MS * 0.5 + Math.max(0, y - top) * 0.55;

    for (const part of Array.from(stage.querySelectorAll<HTMLElement>("[data-wave]"))) {
      const box = part.getBoundingClientRect();
      if (box.top > viewport) continue;
      const delay = headAt(box.left + box.width / 2, box.top);
      animations.push(
        part.animate(
          [
            { transform: "translateY(26px) scale(0.92)", opacity: 0 },
            { transform: "translateY(-12px) scale(1.02)", opacity: 1, offset: 0.32 },
            { transform: "translateY(6px) scale(1)", offset: 0.58 },
            { transform: "translateY(-2px)", offset: 0.8 },
            { transform: "translateY(0)", opacity: 1 },
          ],
          { duration: POP_MS + 160, delay, easing: "ease-out", fill: "backwards" },
        ),
      );
      if (part.matches("[data-wave-lit]")) {
        if (getComputedStyle(part).position === "static") part.style.position = "relative";
        const lit = document.createElement("span");
        lit.className = "wave-lit";
        lit.setAttribute("aria-hidden", "true");
        part.appendChild(lit);
        const swept = lit.animate(
          [{ transform: "translateX(-70%)", opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: "translateX(170%)", opacity: 0 }],
          { duration: 700, delay: delay + 120, easing: OUT, fill: "backwards" },
        );
        const remove = () => lit.remove();
        swept.finished.then(remove, remove);
      }
    }

    // The figures, rising like an equaliser's bars.
    Array.from(stage.querySelectorAll<HTMLElement>("[data-wave-bar]")).forEach((bar, i) => {
      const box = bar.getBoundingClientRect();
      if (box.top > viewport) return;
      bar.style.transformOrigin = "50% 100%";
      animations.push(
        bar.animate(
          [
            { transform: "scaleY(0.12)", opacity: 0.3 },
            { transform: "scaleY(1.18)", opacity: 1, offset: 0.45 },
            { transform: "scaleY(0.92)", offset: 0.7 },
            { transform: "scaleY(1)", opacity: 1 },
          ],
          { duration: 560, delay: headAt(box.left + box.width / 2, box.top) + 160 + i * 40, easing: "ease-out", fill: "backwards" },
        ),
      );
    });

    timers.push(window.setTimeout(() => setPhase("done"), SWEEP_MS + POP_MS + 900));

    return () => {
      animations.forEach((animation) => animation.cancel());
      timers.forEach((id) => window.clearTimeout(id));
      stage.querySelectorAll(".wave-lit").forEach((node) => node.remove());
    };
  }, []);

  return (
    <div ref={stageRef} className={className} data-wave-stage={phase} data-own-arrival="">
      {children}
    </div>
  );
}
