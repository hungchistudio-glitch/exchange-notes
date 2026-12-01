"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import styles from "./ScrollUnroll.module.css";

/* =========================================================
   Messages arrives as a hanging scroll unrolled (Chi, 2026-11-30: 捲軸拉
   下感 — 掛軸展開; then 不夠科幻高質感 → 全息投影軸: the rod is a projector)

   A rod appears under the header and rolls down with weight; the paper comes
   off it, so everything above the rod is there and everything below is not
   yet (a clip that follows the rod). The rod is a light: a white-hot
   emitter between two metal clamps, casting a lined curtain of light up
   over what it has drawn and shedding sparks, and each conversation it
   passes comes in as a flickering projection before it holds solid. At the
   bottom of the screen it lands with a small bounce and thins away.
   Celadon light in Standard, ice in Cosmic.

   About 0.9s, on every visit, and nothing waits on it: the page underneath
   is live the whole time. Reduced motion, or a script that never runs, gets
   the page as it is (the CSS hides the paper only while data-unroll is
   "waiting", with a fail-safe after a few seconds).
   ========================================================= */

const MS = 880;
/* Weight: slow to start, quick through the middle, settling at the end. */
const ROLL_CURVE = [0.55, 0.05, 0.35, 1] as const;
const ROLL = `cubic-bezier(${ROLL_CURVE.join(", ")})`;

/**
 * When, as a share of the roll, the rod has come `share` of the way down:
 * the roll's curve read backwards, so a row lights up as the rod reaches it.
 */
export function rollTimeAt(share: number) {
  const [x1, y1, x2, y2] = ROLL_CURVE;
  const at = (s: number, a: number, b: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (low + high) / 2;
    if (at(mid, y1, y2) < share) low = mid;
    else high = mid;
  }
  return at((low + high) / 2, x1, x2);
}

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
    /* Each row it passes comes in as a projection: flickering, split in
       colour, lined (data-holo-in, the stylesheet's scan), then solid. */
    const timers: number[] = [];
    const progressAt = (y: number) => rollTimeAt(Math.min(1, Math.max(0, y / travel)));
    for (const row of Array.from(paper.querySelectorAll<HTMLElement>("[data-unroll-row]"))) {
      const top = row.getBoundingClientRect().top - box.top;
      if (top > travel) break;
      const delay = progressAt(top + 8) * MS;
      animations.push(
        row.animate(
          [
            { opacity: 0, transform: "translateY(-3px) scaleY(0.94)", filter: "brightness(1.9) drop-shadow(-3px 0 0 #ff2f6e99) drop-shadow(3px 0 0 #2fd8ff99)" },
            { opacity: 0.85, offset: 0.18, filter: "brightness(1.6) drop-shadow(-2px 0 0 #ff2f6e80) drop-shadow(2px 0 0 #2fd8ff80)" },
            { opacity: 0.35, offset: 0.3 },
            { opacity: 1, offset: 0.45, transform: "translateY(0) scaleY(1)", filter: "brightness(1.25) drop-shadow(-1px 0 0 #ff2f6e4d) drop-shadow(1px 0 0 #2fd8ff4d)" },
            { opacity: 1, transform: "translateY(0) scaleY(1)", filter: "brightness(1) drop-shadow(0 0 0 #ff2f6e00) drop-shadow(0 0 0 #2fd8ff00)" },
          ],
          { duration: 560, delay, easing: "ease-out", fill: "backwards" },
        ),
      );
      timers.push(window.setTimeout(() => {
        row.setAttribute("data-holo-in", "");
        timers.push(window.setTimeout(() => row.removeAttribute("data-holo-in"), 560));
      }, delay));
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
      timers.forEach((id) => window.clearTimeout(id));
      paper.querySelectorAll("[data-holo-in]").forEach((row) => row.removeAttribute("data-holo-in"));
      animations.forEach((animation) => animation.cancel());
    };
  }, []);

  return (
    <div className={styles.stage} data-unroll={phase} data-cosmic={cosmic || undefined}>
      <span ref={rodRef} className={styles.rod} aria-hidden="true">
        <span className={styles.curtain} />
        <span className={styles.core} />
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={styles.spark} />
        ))}
      </span>
      <div ref={paperRef} className={styles.paper}>
        {children}
      </div>
    </div>
  );
}
