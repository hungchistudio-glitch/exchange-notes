"use client";

import { X } from "lucide-react";
import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";

import useMenuKeys from "@/hooks/useMenuKeys";
import type { TranslationDictionary } from "@/lib/i18n/types";
import type { LanguageCode } from "@/lib/languages";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import type { VocabularyItem } from "@/lib/types/app";
import { cardColour, wordSize } from "@/lib/vocabulary/cardBook";
import { getVocabularyCardSides } from "@/lib/vocabulary/cardSides";

import styles from "./WordCardBook.module.css";

type TodayWordCopy = TranslationDictionary["home"]["todayWord"];

/* =========================================================
   The book spread round its spine (Chi, 2026-11-29: 雙指展開 360° 卡片輪)

   As the reference has it: every card hung on one upright spine, all the
   way round, seen from a little above. A finger turns the wheel, with the
   way it was flung carrying it on; a tap on a card closes the wheel into
   the book, open at that card. Pinching in closes it as well.
   The wheel's turn is one transform on one element, written once a frame
   while it moves, and nothing at all while it is still.
   ========================================================= */

/** At most this many cards round the spine: more and they stand too close to read. */
export const WHEEL_MOST = 18;

const WheelCard = memo(function WheelCard({
  item,
  learningLanguage,
  supportLanguage,
  untitled,
}: {
  item: VocabularyItem;
  learningLanguage: LanguageCode;
  supportLanguage: LanguageCode;
  untitled: string;
}) {
  const sides = getVocabularyCardSides(item, learningLanguage, supportLanguage);
  const word = sides.primary.text || item.word?.trim() || untitled;
  const colour = cardColour(item.category, item.id);
  /* Its back is its meaning, so nothing round the wheel reads in a mirror. */
  return (
    <>
      <span className={styles.wheelFace} style={{ "--paper": colour.paper, "--ink": colour.ink } as CSSProperties}>
        <span className={styles.wheelWord} data-size={wordSize(word)} lang={sides.primary.language}>{word}</span>
      </span>
      <span className={styles.wheelFace} data-back="" style={{ "--paper": colour.paper, "--ink": colour.ink } as CSSProperties}>
        {sides.secondary.text ? <span className={styles.wheelWord} data-size={wordSize(sides.secondary.text)} lang={sides.secondary.language}>{sides.secondary.text}</span> : null}
        <span className={styles.wheelMeaning} lang={sides.primary.language}>{word}</span>
      </span>
    </>
  );
});

export default function BookWheel({
  items,
  start,
  copy,
  learningLanguage,
  supportLanguage,
  onChoose,
  onClose,
}: {
  /** The book's words in its order. */
  items: VocabularyItem[];
  /** The card the book is open at: the wheel starts with it facing the reader. */
  start: number;
  copy: TodayWordCopy;
  learningLanguage: LanguageCode;
  supportLanguage: LanguageCode;
  onChoose: (index: number) => void;
  onClose: () => void;
}) {
  /* A full wheel whatever the library's size: a few words go round more than once. */
  const count = items.length >= 6 ? Math.min(items.length, WHEEL_MOST) : Math.min(12, items.length * Math.ceil(12 / items.length));
  const cards = Array.from({ length: count }, (_, i) => ({ i, index: (start + i) % items.length }));
  const step = 360 / Math.max(1, count);
  const spinRef = useRef<HTMLDivElement>(null);
  const angle = useRef(0);
  const velocity = useRef(0);
  const drag = useRef<{ x: number; at: number; moved: number; id: number } | null>(null);
  const pinch = useRef<{ distance: number } | null>(null);
  const frame = useRef(0);
  /* Opened folded, then spread on the next frame, so it fans out from the book. */
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState<number | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
    interfaceSounds.whirl(0.8);
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const write = () => {
    if (spinRef.current) spinRef.current.style.transform = `rotateY(${angle.current.toFixed(2)}deg)`;
  };
  /* Flung: the wheel carries on, slowing as a heavy wheel does. */
  const coast = () => {
    cancelAnimationFrame(frame.current);
    let last = performance.now();
    const run = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      velocity.current *= Math.exp(-dt * 2.6);
      angle.current += velocity.current * dt;
      write();
      if (Math.abs(velocity.current) > 4) frame.current = requestAnimationFrame(run);
    };
    frame.current = requestAnimationFrame(run);
  };

  /* Closed: the cards fold back to the spine, then the book takes over at `index`. */
  const close = (index: number | null) => {
    if (closing !== null) return;
    setClosing(index ?? -1);
    setOpen(false);
    window.setTimeout(() => (index === null ? onClose() : onChoose(index)), 460);
  };

  const wheelRef = useRef<HTMLDivElement>(null);
  useMenuKeys(wheelRef, true, () => close(null));
  /* A card the arrows have reached comes round to the front, by the shorter way. */
  const face = (i: number) => {
    if (drag.current) return;
    cancelAnimationFrame(frame.current);
    velocity.current = 0;
    const front = -i * step;
    angle.current = front + Math.round((angle.current - front) / 360) * 360;
    write();
  };

  const onPointerDown = (event: ReactPointerEvent) => {
    cancelAnimationFrame(frame.current);
    velocity.current = 0;
    drag.current = { x: event.clientX, at: performance.now(), moved: 0, id: event.pointerId };
  };
  const onPointerMove = (event: ReactPointerEvent) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId || pinch.current) return;
    const now = performance.now();
    const dx = event.clientX - current.x;
    angle.current += dx * 0.42;
    velocity.current = (dx * 0.42) / Math.max(0.008, (now - current.at) / 1000);
    current.moved += Math.abs(dx);
    current.x = event.clientX;
    current.at = now;
    write();
  };
  const onPointerUp = (event: ReactPointerEvent) => {
    const current = drag.current;
    drag.current = null;
    if (!current || current.id !== event.pointerId) return;
    if (current.moved < 8) {
      const card = (event.target as HTMLElement).closest<HTMLElement>("[data-wheel-index]");
      if (card) close(Number(card.dataset.wheelIndex));
      return;
    }
    if (performance.now() - current.at < 90) coast();
  };

  /* Two fingers drawn together close the wheel. */
  const onTouchStart = (event: React.TouchEvent) => {
    if (event.touches.length === 2) {
      const [a, b] = [event.touches[0], event.touches[1]];
      pinch.current = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
    }
  };
  const onTouchMove = (event: React.TouchEvent) => {
    if (!pinch.current || event.touches.length !== 2) return;
    const [a, b] = [event.touches[0], event.touches[1]];
    if (Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.current.distance < 0.72) {
      pinch.current = null;
      close(null);
    }
  };
  const onTouchEnd = () => {
    pinch.current = null;
  };

  return (
    <div
      ref={wheelRef}
      tabIndex={-1}
      className={styles.wheel}
      data-open={open ? "true" : "false"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { drag.current = null; }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      role="listbox"
      aria-label={copy.wheelHint}
    >
      <div className={styles.wheelTilt}>
        <div ref={spinRef} className={styles.wheelSpin}>
          <span className={styles.wheelSpine} aria-hidden="true" />
          {cards.map(({ i, index }) => (
            <button
              key={i}
              type="button"
              role="option"
              aria-selected={i === 0}
              data-wheel-index={index}
              className={styles.wheelCard}
              style={{
                transform: `rotateY(${open ? (i * step).toFixed(2) : (i * 2).toFixed(2)}deg)`,
                transitionDelay: `${open ? i * 22 : (count - i) * 12}ms`,
              } as CSSProperties}
              onFocus={() => face(i)}
              onClick={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  close(index);
                }
              }}
            >
              <WheelCard item={items[index]} learningLanguage={learningLanguage} supportLanguage={supportLanguage} untitled={copy.untitledWord} />
            </button>
          ))}
        </div>
      </div>
      <p className={styles.wheelHintLine}>{copy.wheelHint}</p>
      <button type="button" className={styles.wheelClose} aria-label={copy.wheelClose} onClick={() => close(null)}>
        <X size={16} />
      </button>
    </div>
  );
}
