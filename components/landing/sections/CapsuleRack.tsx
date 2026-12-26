"use client";

import { useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";

import { fill } from "@/lib/i18n/format";
import type { PetWord } from "@/lib/landing/petWords";
import { getLanguage } from "@/lib/languages";

import styles from "./PetShowcase.module.css";

/* =========================================================
   Three letter capsules to throw to it (Chi, 2026-12-26: 丟字母膠囊把牠養大)

   The homes' glass capsules, one half tinted, the letter sealed inside. One
   is dragged and let go, or only tapped: either way it flies to the mouth in
   an arc, turning over, and the pet's eyes follow it. Let go where it was
   picked up, it falls back into the rack.

   The one that moves is moved by its transform alone, never by a render.
   ========================================================= */

const FLIGHT_MS = 620;
/** Moved less than this, it was a tap. */
const TAP = 10;
/** Let go nearer to the rack than this, and not flung, it goes back. */
const LEFT_RACK = 46;

type Point = { x: number; y: number };

export default function CapsuleRack({ words, gone, worth, label, still, target, onThrow, onPath, onLanded }: {
  words: readonly PetWord[];
  /** Which of the three it has had. */
  gone: readonly boolean[];
  /** How many words one stands for. */
  worth: number;
  /** "Throw the capsule: {word}". */
  label: string;
  /** Reduced motion: it is simply eaten. */
  still: boolean;
  /** Where its mouth is, in the window's px. */
  target: () => Point | null;
  /** In the tap or as it is let go: what needs a finger, sound above all. */
  onThrow: (index: number) => void;
  /** Where the capsule is now, for its eyes; null once it has landed. */
  onPath: (at: Point | null) => void;
  onLanded: (index: number) => void;
}) {
  const held = useRef<{ id: number; index: number; from: Point; at: Point; last: Point; time: number; speed: number; far: number } | null>(null);
  const flying = useRef(new Map<number, () => void>());
  const swallowClick = useRef(false);
  const calls = useRef({ onPath, onLanded });
  useEffect(() => { calls.current = { onPath, onLanded }; });
  useEffect(() => {
    const flights = flying.current;
    return () => { for (const stop of flights.values()) stop(); flights.clear(); };
  }, []);

  function fly(index: number, button: HTMLElement, offset: Point) {
    if (gone[index] || flying.current.has(index)) return;
    const pill = button.firstElementChild as HTMLElement | null;
    onThrow(index);
    const box = button.getBoundingClientRect();
    const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const mouth = target();
    if (!pill || still || !mouth || typeof pill.animate !== "function") { calls.current.onLanded(index); return; }
    const end = { x: mouth.x - middle.x, y: mouth.y - middle.y };
    const lift = Math.max(50, Math.abs(end.y - offset.y) * 0.22);
    const side = index === 1 ? 1 : index - 1;
    const at = (t: number): Point => ({
      x: offset.x + (end.x - offset.x) * t,
      y: offset.y + (end.y - offset.y) * t - lift * 4 * t * (1 - t),
    });
    const steps = 16;
    const flight = pill.animate(Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps, { x, y } = at(t);
      return {
        transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(side * 400 * t).toFixed(0)}deg) scale(${(1.06 - 0.7 * t ** 2.4).toFixed(3)})`,
        opacity: t > 0.94 ? 0 : 1,
      };
    }), { duration: FLIGHT_MS, easing: "linear", fill: "forwards" });
    let frame = 0;
    const follow = () => {
      const t = Math.min(1, Number(flight.currentTime ?? 0) / FLIGHT_MS), { x, y } = at(t);
      calls.current.onPath({ x: middle.x + x, y: middle.y + y });
      frame = t < 1 ? requestAnimationFrame(follow) : 0;
    };
    frame = requestAnimationFrame(follow);
    const stop = () => { cancelAnimationFrame(frame); flight.onfinish = null; flight.cancel(); };
    flying.current.set(index, stop);
    flight.onfinish = () => {
      cancelAnimationFrame(frame);
      flying.current.delete(index);
      pill.style.transform = "";
      calls.current.onPath(null);
      calls.current.onLanded(index);
      // Held out of sight until its place in the rack is drawn empty.
      requestAnimationFrame(() => flight.cancel());
    };
  }

  const down = (event: ReactPointerEvent<HTMLButtonElement>, index: number) => {
    if (event.button !== 0 || held.current || gone[index] || still) return;
    const from = { x: event.clientX, y: event.clientY };
    held.current = { id: event.pointerId, index, from, at: from, last: from, time: event.timeStamp, speed: 0, far: 0 };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const one = held.current;
    if (!one || one.id !== event.pointerId) return;
    const next = { x: event.clientX, y: event.clientY };
    const dt = Math.max(1, event.timeStamp - one.time);
    one.speed = one.speed * 0.5 + (Math.hypot(next.x - one.last.x, next.y - one.last.y) / dt) * 0.5;
    one.last = one.at = next;
    one.time = event.timeStamp;
    one.far = Math.max(one.far, Math.hypot(next.x - one.from.x, next.y - one.from.y));
    if (one.far <= TAP) return;
    const pill = event.currentTarget.firstElementChild as HTMLElement;
    pill.style.transform = `translate3d(${next.x - one.from.x}px, ${next.y - one.from.y}px, 0) scale(1.06)`;
    onPath(next);
  };
  const up = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const one = held.current;
    if (!one || one.id !== event.pointerId) return;
    held.current = null;
    // A tap is the click that follows it, as a key press is.
    if (one.far <= TAP) return;
    swallowClick.current = true;
    window.setTimeout(() => { swallowClick.current = false; }, 0);
    const offset = { x: one.at.x - one.from.x, y: one.at.y - one.from.y };
    const rising = offset.y < 0;
    if (event.type === "pointerup" && rising && (-offset.y > LEFT_RACK || one.speed > 0.35)) {
      fly(one.index, event.currentTarget, offset);
      return;
    }
    onPath(null);
    const pill = event.currentTarget.firstElementChild as HTMLElement;
    pill.style.transform = "";
    pill.animate?.([{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(1.06)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.34, 1.4, 0.64, 1)" });
  };

  return (
    <div className={styles.rack}>
      {words.map((word, index) => (
        <button
          key={word.text}
          type="button"
          className={styles.capsule}
          data-tone={index}
          disabled={gone[index]}
          aria-label={fill(label, { word: word.text })}
          onPointerDown={event => down(event, index)}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onClick={event => { if (!swallowClick.current) fly(index, event.currentTarget, { x: 0, y: 0 }); }}
        >
          <span className={styles.pill} style={{ "--i": index } as CSSProperties} aria-hidden="true">
            <b lang={getLanguage(word.language).htmlLang}>{Array.from(word.text)[0]}</b>
          </span>
          <span className={styles.worth} aria-hidden="true">+{worth}</span>
        </button>
      ))}
    </div>
  );
}
