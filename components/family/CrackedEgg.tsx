import { type CSSProperties, type Ref } from "react";

import { EGG_ID } from "@/lib/shop/companionCollection";
import type { EggState } from "@/lib/shop/wallet";

import EggShade from "./EggShade";
import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/* The egg as far as its words have brought it, small: the crack across its
   shell drawn that far, the colour of who is inside coming through. In the
   egg's moment (EggMoment.tsx) and on the tour's word cards (CoachWords.tsx),
   each of which sends the word into it as a light. */

/* Across the shell in the egg's own picture (public/shop-thumbs/egg-yumi.webp),
   in the picture's own box. */
const CRACK = "M37 56 L42 51 L46 57 L51 50 L55 56 L60 51 L63 55";

export default function CrackedEgg({ egg, landed = false, full = false, ref }: {
  egg: EggState;
  /** A word has gone in: a flash, and its crack is lit from inside. */
  landed?: boolean;
  /** It has all its words: it stays lit. */
  full?: boolean;
  ref?: Ref<HTMLSpanElement>;
}) {
  const crack = Math.max(0, Math.min(1, egg.words / egg.needed));
  return (
    <span ref={ref} className={`${styles.noteEgg} ${styles.momentEgg}`} data-landed={landed || undefined} data-full={full || undefined}>
      {/* A new one for every word, so that each flashes. */}
      <span key={egg.words} className={styles.momentGlow} />
      {/* The picture drawn larger round the egg in it, its wire and nest cut off. */}
      <span className={styles.momentShell}><span className={styles.momentZoom}>
        <PiecePicture id={EGG_ID} />
        <EggShade egg={egg} />
        <svg className={styles.momentCrack} viewBox="0 0 100 100" style={{ "--crack": crack } as CSSProperties}>
          <path className={styles.momentCrackLight} d={CRACK} pathLength={1} />
          <path className={styles.momentCrackLine} d={CRACK} pathLength={1} />
        </svg>
      </span></span>
    </span>
  );
}

type Point = { x: number; y: number };
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * A light's way from one point to another along a curve, as keyframes: it
 * swings out on the side lower on the screen (from the cookie card at the
 * top, it dips and rises into the egg) and is drawn in as it arrives.
 */
export function flightKeyframes(from: Point, to: Point, size: { width: number; height: number }, steps = 12): Keyframe[] {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const bend = Math.max(56, length * 0.32);
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const one = { x: mid.x - (dy / length) * bend, y: mid.y + (dx / length) * bend };
  const other = { x: mid.x + (dy / length) * bend, y: mid.y - (dx / length) * bend };
  const control = other.y > one.y + 1 ? other : one;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = easeInOut(i / steps), u = 1 - t;
    const x = u * u * from.x + 2 * u * t * control.x + t * t * to.x;
    const y = u * u * from.y + 2 * u * t * control.y + t * t * to.y;
    const scale = i / steps < 0.7 ? 1 : 1 - ((i / steps - 0.7) / 0.3) * 0.75;
    return {
      transform: `translate3d(${(x - size.width / 2).toFixed(1)}px, ${(y - size.height / 2).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
      opacity: i === 0 ? 0 : i === steps ? 0 : 1,
    };
  });
}

/** Knocked on from inside. */
const KNOCK: Keyframe[] = [
  { transform: "rotate(0deg)" },
  { transform: "rotate(-11deg) translateY(-2px)", offset: 0.22 },
  { transform: "rotate(8deg)", offset: 0.5 },
  { transform: "rotate(-4deg)", offset: 0.76 },
  { transform: "rotate(0deg)" },
];
export const knockOn = (egg: HTMLElement | null) => egg?.animate?.(KNOCK, { duration: 300, easing: "cubic-bezier(0.3, 0.7, 0.4, 1)" });
