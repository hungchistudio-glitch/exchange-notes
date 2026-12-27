"use client";

import { useEffect, useRef, useState } from "react";

import type { PetWord } from "@/lib/landing/petWords";
import { getLanguage } from "@/lib/languages";

import styles from "./PetShowcase.module.css";

/* =========================================================
   A word kept is a mouthful (Chi, 2026-12-26: 單字變膠囊)

   Three capsules to throw said nothing of what a capsule is, or why it
   raised anybody. So it is made here, in front of whoever keeps the word: a
   word and what it means, one key, and the word folds up into one of the
   homes' glass capsules, its first letter sealed inside, and flies to the
   mouth that has opened for it, turning over, the pet's eyes on it all the
   way. That is the app itself: a word kept, and it grows a little.

   What moves is moved by its transform alone, never by a render.
   ========================================================= */

const FOLD_MS = 340;
const FLIGHT_MS = 640;
/** How long its mouth is open before the capsule leaves: the first time, long enough to see why. */
const WAITS_MS = 90, FIRST_WAITS_MS = 620;

type Point = { x: number; y: number };

export default function WordFeeder({ word, index, first, still, keep, keepLabel, target, onKeep, onWait, onPath, onLanded }: {
  word: PetWord;
  /** Which of this form's words it is: the capsule's tint. */
  index: number;
  /** Nobody has fed it yet. */
  first: boolean;
  /** Reduced motion: it is simply eaten. */
  still: boolean;
  keep: string;
  /** The key's whole name: "Keep “{word}”". */
  keepLabel: string;
  /** Where its mouth is, in the window's px. */
  target: () => Point | null;
  /** In the tap: what needs a finger, sound above all. What it returns is waited for. */
  onKeep: () => Promise<unknown> | void;
  /** The capsule is made and about to leave: its mouth opens, for that long. */
  onWait: (ms: number) => void;
  /** Where the capsule is now, for its eyes; null once it has landed. */
  onPath: (at: Point | null) => void;
  onLanded: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const going = useRef(false);
  const card = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const calls = useRef({ target, onWait, onPath, onLanded });
  useEffect(() => { calls.current = { target, onWait, onPath, onLanded }; });
  const left = useRef(false);
  const stop = useRef<Array<() => void>>([]);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
      for (const one of stop.current.splice(0)) one();
      // Left with a capsule on its way: nothing is coming any more, and it looks back at the reader.
      if (going.current) calls.current.onPath(null);
      going.current = false;
    };
  }, []);

  const pause = (ms: number) => new Promise<void>(done => {
    const timer = window.setTimeout(done, ms);
    stop.current.push(() => window.clearTimeout(timer));
  });

  async function feed() {
    if (going.current) return;
    going.current = true;
    const started = onKeep();
    const paper = card.current, glass = pill.current;
    if (still || !paper || !glass || typeof glass.animate !== "function") {
      going.current = false;
      calls.current.onLanded();
      return;
    }
    setBusy(true);
    // The word folds up, and is a capsule.
    paper.animate([
      { transform: "none", opacity: 1 },
      { transform: "scale(0.5, 0.92)", opacity: 1, offset: 0.55 },
      { transform: "scale(0.3, 0.7)", opacity: 0 },
    ], { duration: FOLD_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" });
    glass.animate([
      { transform: "scale(1.5, 0.7)", opacity: 0, offset: 0 },
      { transform: "scale(1.5, 0.7)", opacity: 0, offset: 0.45 },
      { transform: "scale(0.94, 1.1)", opacity: 1, offset: 0.8 },
      { transform: "none", opacity: 1, offset: 1 },
    ], { duration: FOLD_MS + 80, easing: "ease-out", fill: "forwards" });
    const box = glass.getBoundingClientRect();
    calls.current.onPath({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    await Promise.all([pause(FOLD_MS + 80), started]);
    if (left.current) return;
    const waits = first ? FIRST_WAITS_MS : WAITS_MS;
    calls.current.onWait(waits + FLIGHT_MS);
    await pause(waits);
    if (left.current) return;
    fly(glass);
  }

  /* After its mouth, not to where it was: some of them swing. */
  function fly(glass: HTMLElement) {
    const box = glass.getBoundingClientRect();
    const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const aim = () => calls.current.target() ?? { x: middle.x, y: middle.y - 220 };
    const first = aim();
    const lift = Math.max(46, (middle.y - first.y) * 0.2), side = first.x < middle.x ? -1 : 1;
    // Its own shape is let go of: from here on it is moved by hand.
    glass.getAnimations?.().forEach(one => one.cancel());
    glass.style.opacity = "1";
    let frame = 0, began = 0;
    const step = (now: number) => {
      began ||= now;
      const t = Math.min(1, (now - began) / FLIGHT_MS), mouth = aim();
      const x = (mouth.x - middle.x) * t, y = (mouth.y - middle.y) * t - lift * 4 * t * (1 - t);
      glass.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(side * 380 * t).toFixed(1)}deg) scale(${(1 - 0.7 * t ** 2.4).toFixed(3)})`;
      if (t < 1) {
        calls.current.onPath({ x: middle.x + x, y: middle.y + y });
        frame = requestAnimationFrame(step);
        return;
      }
      glass.style.opacity = "0";
      stop.current = [];
      going.current = false;
      setBusy(false);
      calls.current.onPath(null);
      calls.current.onLanded();
    };
    frame = requestAnimationFrame(step);
    stop.current.push(() => cancelAnimationFrame(frame));
  }

  const { htmlLang } = getLanguage(word.language);
  return (
    <div className={styles.feeder}>
      {/* A card and a capsule of its own for each word. */}
      <div key={word.text} className={styles.holds}>
        <div ref={card} className={styles.kept}>
          <strong lang={htmlLang}>{word.text}</strong>
          <span>{word.meaning}</span>
        </div>
        <span ref={pill} className={styles.pill} data-tone={index} aria-hidden="true">
          <b lang={htmlLang}>{Array.from(word.text)[0]}</b>
        </span>
      </div>
      <button type="button" className={styles.primary} aria-label={keepLabel} aria-disabled={busy || undefined} onClick={() => void feed()}>{keep}</button>
    </div>
  );
}
