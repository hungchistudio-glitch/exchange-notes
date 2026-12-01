"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import styles from "./ScrollUnroll.module.css";

/* =========================================================
   Messages arrives as a hanging scroll unrolled (Chi, 2026-11-30: 捲軸拉
   下感 — 掛軸展開)

   A rod appears under the header and rolls down with weight; the paper comes
   off it, so everything above the rod is there and everything below is not
   yet (a clip that follows the rod). Each conversation it uncovers is still
   curled from the roll and flattens a moment later. At the bottom of the
   screen the rod lands with a small bounce and thins away to nothing.
   Celadon wood in Standard, obsidian with an ice rim in Cosmic.

   About 0.9s, on every visit, and nothing waits on it: the page underneath
   is live the whole time. Reduced motion, or a script that never runs, gets
   the page as it is (the CSS hides the paper only while data-unroll is
   "waiting", with a fail-safe after a few seconds).
   ========================================================= */

const MS = 880;
/* Weight: slow to start, quick through the middle, settling at the end. */
const ROLL = "cubic-bezier(0.55, 0.05, 0.35, 1)";

export default function ScrollUnroll({
  cosmic,
  children,
}: {
  cosmic: boolean;
  children: ReactNode;
}) {
  const paperRef = useRef<HTMLDivElement>(null);
  const rodRef = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<"waiting" | "rolling" | "done">("waiting");

  useEffect(() => {
    const paper = paperRef.current;
    const rod = rodRef.current;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!paper || !rod || reduced || typeof paper.animate !== "function") {
      setPhase("done");
      return;
    }

    const box = paper.getBoundingClientRect();
    // As far as the screen goes: below that, nobody sees it unroll.
    const travel = Math.max(80, Math.min(box.height, window.innerHeight - box.top));
    setPhase("rolling");

    const animations: Animation[] = [];
    animations.push(
      paper.animate(
        [
          { clipPath: `inset(0 0 ${box.height}px 0)` },
          { clipPath: `inset(0 0 ${Math.max(0, box.height - travel)}px 0)` },
        ],
        { duration: MS, easing: ROLL, fill: "forwards" },
      ),
    );
    /* The rod rides the paper's edge on the very same curve, so nothing
       shows below it; then it lands, bounces once and thins away. */
    rod.style.opacity = "1";
    animations.push(
      rod.animate(
        [{ transform: "translateY(0)" }, { transform: `translateY(${travel}px)` }],
        { duration: MS, easing: ROLL, fill: "forwards" },
      ),
    );
    animations.push(
      rod.animate(
        [
          { transform: `translateY(${travel}px) scaleY(1)`, opacity: 1 },
          { transform: `translateY(${travel - 6}px) scaleY(1)`, opacity: 1, offset: 0.4 },
          { transform: `translateY(${travel}px) scaleY(0.2)`, opacity: 0 },
        ],
        { duration: 260, delay: MS, easing: "ease-out", fill: "forwards" },
      ),
    );
    // Each row the rod uncovers is still curled from the roll, and flattens.
    const progressAt = (y: number) => {
      // Inverse of the rolling curve, near enough: linear in time.
      return Math.min(1, Math.max(0, y / travel));
    };
    for (const row of Array.from(paper.querySelectorAll<HTMLElement>("[data-unroll-row]"))) {
      const top = row.getBoundingClientRect().top - box.top;
      if (top > travel) break;
      animations.push(
        row.animate(
          [
            { transform: "perspective(700px) rotateX(-58deg)", opacity: 0.35, transformOrigin: "50% 0" },
            { transform: "perspective(700px) rotateX(6deg)", opacity: 1, offset: 0.6, transformOrigin: "50% 0" },
            { transform: "perspective(700px) rotateX(0)", opacity: 1, transformOrigin: "50% 0" },
          ],
          { duration: 420, delay: progressAt(top) * MS * 0.85, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
        ),
      );
    }

    const finish = () => {
      // The clip is let go of entirely, so content below the fold is there.
      animations.forEach((animation) => animation.cancel());
      rod.style.opacity = "0";
      setPhase("done");
    };
    const timer = window.setTimeout(finish, MS + 300);
    return () => {
      window.clearTimeout(timer);
      animations.forEach((animation) => animation.cancel());
    };
  }, []);

  return (
    <div className={styles.stage} data-unroll={phase} data-cosmic={cosmic || undefined}>
      <span ref={rodRef} className={styles.rod} aria-hidden="true" />
      <div ref={paperRef} className={styles.paper}>
        {children}
      </div>
    </div>
  );
}
