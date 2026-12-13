"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { GrowthStage } from "@/lib/shop/growth";
import { watchPetSaying } from "@/lib/shop/petSpeech";

import styles from "./Family.module.css";

/* =========================================================
   Its words in a bubble from its mouth (Chi, 2026-12-13: 對話泡泡從嘴巴
   出來，每個形態不同樣式)

   Whatever a little one says on its close-up (petSpeech.ts, every word,
   wish and diary line) comes out of its mouth in a bubble while it says
   it, and stays a moment after. As in a comic, the bubble stands beside
   its head, level with its eyes, on whichever side has room (above it when
   neither has), never over its face, and its tail runs down to just short
   of its mouth. Both follow it however it moves: the scene's `mouthOf`,
   read every frame and written as a transform and four properties, never
   a render.

   Each form speaks its own way (`data-form`): a baby's soft round bubble,
   a young one's with a spark, a grown one's cut crystal, a knight's
   banner, the ultimate form's ring of light.

   The panel shows the same words, so this is hidden from screen readers.
   ========================================================= */

/** How long it stays after the last syllable. */
const LINGER_MS = 1400;
/** How long it takes to go. */
const OUT_MS = 200;
/** Kept off the screen's edges. */
const EDGE = 12;
/** How far into the head's side the bubble may come, in its radius. */
const BESIDE = 0.78;
/** How high beside the head it stands: its middle, above the head's, in its radius. */
const EYE_LEVEL = 0.35;
/** Where the tail leaves the bubble, from its nearer end. */
const TAIL_ROOT = 26;
/** The tail stops short of the mouth, so the mouth is seen. */
const SHORT = 7;
/** However small its head on the screen, so much room between the bubble and it: a tail to see. */
const CLEAR_X = 12, CLEAR_Y = 20;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));

type Said = { text: string; lang: string; n: number };
type Mouth = (id: string) => { x: number; y: number; hx: number; hy: number; r: number } | null;

export function PetBubble({ id, stage, mouthOf, hidden = false }: { id: string; stage: GrowthStage; mouthOf: Mouth; hidden?: boolean }) {
  const [said, setSaid] = useState<Said | null>(null);
  const [going, setGoing] = useState(false);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const mouthRef = useRef(mouthOf);
  useEffect(() => { mouthRef.current = mouthOf; });

  useEffect(() => {
    let linger = 0, out = 0, n = 0;
    const stop = watchPetSaying(now => {
      if (now && now.id !== id) return;
      window.clearTimeout(linger);
      window.clearTimeout(out);
      if (now) {
        n += 1;
        setGoing(false);
        setSaid({ text: now.text, lang: now.lang, n });
        return;
      }
      linger = window.setTimeout(() => {
        setGoing(true);
        out = window.setTimeout(() => { setSaid(null); setGoing(false); }, OUT_MS);
      }, LINGER_MS);
    });
    return () => {
      stop();
      window.clearTimeout(linger);
      window.clearTimeout(out);
    };
  }, [id]);

  /* Following its mouth, from before the first paint, every frame while it shows. */
  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    if (!said || !bubble) return;
    const width = bubble.offsetWidth, height = bubble.offsetHeight;
    let frame = 0;
    // The side it took, kept while it is said: as the head moves, the bubble does not hop across.
    let side: "right" | "left" | "above" | null = null;
    const follow = () => {
      const at = mouthRef.current(id);
      if (!at) {
        bubble.style.visibility = "hidden";
      } else {
        bubble.style.visibility = "";
        const { x, y, hx, hy, r } = at;
        const room = window.innerWidth;
        const aside = Math.max(r * BESIDE, r * 0.55 + CLEAR_X);
        const rightRoom = room - EDGE - (hx + aside), leftRoom = hx - aside - EDGE;
        let left: number, top: number, rootX: number, toX = x, toY = y;
        const fits = (space: number) => space >= width * 0.85;
        if (!side || (side === "above" ? fits(rightRoom) || fits(leftRoom) : !fits(side === "right" ? rightRoom : leftRoom))) {
          side = fits(rightRoom) && rightRoom >= leftRoom ? "right" : fits(leftRoom) ? "left" : fits(rightRoom) ? "right" : "above";
        }
        if (side !== "above") {
          const right = side === "right";
          left = clamp(right ? hx + aside : hx - aside - width, EDGE, room - width - EDGE);
          top = Math.max(EDGE, Math.min(hy - r * EYE_LEVEL - height / 2, y - CLEAR_Y - height));
          rootX = right ? Math.min(TAIL_ROOT, width / 2) : width - Math.min(TAIL_ROOT, width / 2);
        } else {
          // No room beside it: over its head, the tail to the top of it.
          left = clamp(hx - width / 2, EDGE, room - width - EDGE);
          top = Math.max(EDGE, hy - r - height - 14);
          rootX = clamp(hx - left, 16, width - 16);
          toX = hx;
          toY = hy - r * 0.92;
        }
        const rootY = height - 6;
        const dx = toX - (left + rootX), dy = toY - (top + rootY);
        const length = Math.max(12, Math.hypot(dx, dy) - SHORT);
        bubble.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
        bubble.style.setProperty("--tail-x", `${rootX.toFixed(1)}px`);
        bubble.style.setProperty("--tail-y", `${rootY.toFixed(1)}px`);
        bubble.style.setProperty("--tail-length", `${length.toFixed(1)}px`);
        bubble.style.setProperty("--tail-turn", `${Math.atan2(-dx, dy).toFixed(3)}rad`);
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [said, id]);

  if (!said) return null;
  return (
    <span
      ref={bubbleRef}
      key={said.n}
      className={styles.bubble}
      data-form={stage}
      data-going={going ? "true" : undefined}
      hidden={hidden}
      aria-hidden="true"
    >
      <i className={styles.bubbleTail} />
      <span className={styles.bubbleBody} lang={said.lang}>{said.text}</span>
    </span>
  );
}
