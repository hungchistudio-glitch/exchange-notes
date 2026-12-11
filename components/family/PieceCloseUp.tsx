"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";

import useTranslation from "@/hooks/i18n/useTranslation";
import useReducedMotion from "@/hooks/useReducedMotion";
import { fill, plural } from "@/lib/i18n/format";
import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { isLittleOne, littleName, sentence } from "@/lib/shop/companionCollection";
import { useFamily } from "@/lib/shop/family";
import { daysTogether, GROWS_AT, stageOf, wordsToGrow } from "@/lib/shop/growth";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

import CompanionWord, { type CompanionWordHandle } from "./CompanionWord";
import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/* =========================================================
   首頁靠近看 (Chi, 2026-12-10)

   A tap on a piece she wears on either home brings the camera up to it: the
   jellyfish, the hummingbird and the locket's letters are a fingertip wide
   on her. Her own canvas is lent to this layer while it is open (`lend`),
   so it is the same Yumi and the same creature in the middle of what it was
   doing, and the scene flies the camera there and back
   (lib/yumi3d/scene.ts, lookClosely).

   A drag turns it, a tap on it wakes it. A companion or a hatchling also
   says how long it has been here, how it is growing, and, touched, a word
   that is due (CompanionWord).
   ========================================================= */

export type Lent = {
  handle: YumiSceneHandle;
  /** Puts her canvas back where it was. */
  giveBack: () => void;
};

const SLOTS = ["head", "brow", "eyewear", "iris", "pupil", "earrings", "mouth", "pin", "neck", "necklace", "charm"] as const;

/** Pieces that can be come up to, from her head down: not her skin, which is all of her. */
export const piecesToSee = (outfit: YumiOutfit): string[] => SLOTS.map(slot => outfit[slot]).filter((id): id is string => !!id && !!shopItem(id));

/** Where the piece goes on the screen, and how big half of it is. */
function place(width: number, height: number) {
  const r = Math.min(width * 0.27, height * 0.155, 190);
  return { x: width / 2, y: Math.max(r + 92, height * 0.35), r };
}

export default function PieceCloseUp({ piece, outfit, lend, onGone }: {
  piece: string;
  outfit: YumiOutfit;
  /** Hands her canvas to `slot` for as long as this is open; null if she is gone. */
  lend: (slot: HTMLElement) => Lent | null;
  /** All the way back: her canvas is home again. */
  onGone: () => void;
}) {
  const { t, language, locale } = useTranslation();
  const copy = t.family;
  const family = useFamily();
  const reducedMotion = useReducedMotion();
  const [shown, setShown] = useState(piece);
  const [leaving, setLeaving] = useState(false);
  const [joy, setJoy] = useState(0);
  const pieces = useMemo(() => piecesToSee(outfit), [outfit]);
  const slotRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lentRef = useRef<Lent | null>(null);
  const wordRef = useRef<CompanionWordHandle>(null);
  const shownKeyRef = useRef<HTMLButtonElement>(null);
  const nameId = useId();
  const latest = useRef({ lend, onGone });
  useEffect(() => { latest.current = { lend, onGone }; });

  const look = useCallback((id: string) => {
    const slot = slotRef.current;
    if (!slot) return false;
    return lentRef.current?.handle.lookClosely?.({ id, ...place(slot.clientWidth, slot.clientHeight) }) ?? false;
  }, []);

  /* Her canvas comes here before the first paint, so she is never in two
     places or none, and goes home once the camera is all the way back. */
  useLayoutEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const lent = latest.current.lend(slot);
    if (!lent) { latest.current.onGone(); return; }
    lentRef.current = lent;
    return () => {
      lentRef.current = null;
      lent.handle.lookAt?.(null);
      lent.handle.lookClosely?.(null, true);
      lent.giveBack();
    };
  }, []);

  // Its picture in the row, where it can be seen.
  useEffect(() => { shownKeyRef.current?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: reducedMotion ? "auto" : "smooth" }); }, [shown, reducedMotion]);

  useEffect(() => {
    if (leaving) return;
    if (!look(shown)) queueMicrotask(() => setLeaving(true));
    const resized = () => look(shown);
    window.addEventListener("resize", resized);
    return () => window.removeEventListener("resize", resized);
  }, [shown, leaving, look]);

  useEffect(() => {
    if (!leaving) return;
    lentRef.current?.handle.lookAt?.(null);
    lentRef.current?.handle.lookClosely?.(null);
    let frame = 0;
    const started = performance.now();
    const wait = () => {
      const handle = lentRef.current?.handle;
      // However the scene is doing, the reader is not kept here.
      if (!handle || (handle.closeness?.() ?? 0) <= 0 || performance.now() - started > 1_600) { latest.current.onGone(); return; }
      frame = requestAnimationFrame(wait);
    };
    frame = requestAnimationFrame(wait);
    return () => cancelAnimationFrame(frame);
  }, [leaving]);

  /* A dialog: the focus comes in, stays in, and goes back. */
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setLeaving(true); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const stops = [...dialogRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")];
      if (!stops.length) return;
      const first = stops[0], last = stops[stops.length - 1];
      const inside = dialogRef.current.contains(document.activeElement);
      if (event.shiftKey ? !inside || document.activeElement === first : !inside || document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  // ------------------------------------------------ a finger on it
  const drag = useRef<{ id: number; x: number; y: number; moved: number } | null>(null);
  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (leaving || drag.current || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0 };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const handle = lentRef.current?.handle;
    // Its eyes follow a finger, or a mouse that is only passing.
    if (!leaving) handle?.lookAt?.(event.clientX, event.clientY);
    const held = drag.current;
    if (!held || held.id !== event.pointerId) return;
    const dx = event.clientX - held.x, dy = event.clientY - held.y;
    held.moved += Math.abs(dx) + Math.abs(dy);
    held.x = event.clientX;
    held.y = event.clientY;
    if (held.moved > 8) handle?.turnClose?.(dx, dy);
  };
  const up = (event: ReactPointerEvent<HTMLDivElement>) => {
    const held = drag.current;
    if (!held || held.id !== event.pointerId) return;
    drag.current = null;
    lentRef.current?.handle.lookAt?.(null);
    if (event.type !== "pointerup" || held.moved > 8 || leaving) return;
    const box = event.currentTarget.getBoundingClientRect();
    const at = place(box.width, box.height);
    // Beside it is the way out, as beside any sheet.
    if (Math.hypot(event.clientX - box.left - at.x, event.clientY - box.top - at.y) > at.r * 1.75) { setLeaving(true); return; }
    lentRef.current?.handle.stirPiece?.(shown, 1);
    wordRef.current?.say();
  };

  const item = shopItem(shown);
  if (!item) return null;
  const one = isLittleOne(item.id) ? family.companions[item.id] : undefined;
  const days = one ? daysTogether(one.since) : 0;
  const left = one ? wordsToGrow(one.words) : null;
  const stage = one ? stageOf(one.words) : 0;
  const from = stage === 0 ? 0 : GROWS_AT[0];
  const number = (value: number) => value.toLocaleString(locale);
  const called = littleName(item, language);

  return createPortal(
    <div
      ref={dialogRef}
      className={styles.closeUp}
      role="dialog"
      aria-modal="true"
      aria-labelledby={nameId}
      data-leaving={leaving ? "true" : undefined}
      data-piece-close-up={item.id}
    >
      <div className={styles.ground} aria-hidden="true" />
      <div ref={slotRef} className={styles.canvasSlot} aria-hidden="true" />
      <div className={styles.surface} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { if (!drag.current) lentRef.current?.handle.lookAt?.(null); }} />
      {joy > 0 && !reducedMotion && (
        <span key={joy} className={styles.joy} aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}
        </span>
      )}
      <button ref={closeRef} type="button" className={styles.leave} aria-label={copy.back} onClick={() => setLeaving(true)}>
        <X size={20} strokeWidth={2} aria-hidden="true" />
      </button>

      <div className={styles.panel}>
        <h2 id={nameId} className={styles.name} key={item.id}>{item.names[language]}</h2>
        {one ? (
          <>
            <p className={styles.days}>
              <span>{days === 1 ? copy.dayOne : fill(copy.day, { count: number(days) })}</span>
              <span>{plural(one.words, locale, copy.wordsOne, copy.wordsOther, { count: number(one.words) })}</span>
            </p>
            <div className={styles.growth}>
              <span className={styles.growthBar} aria-hidden="true">
                {GROWS_AT.map((at, i) => (
                  <i key={at} style={{ "--full": stage > i ? 1 : stage === i ? (one.words - from) / (at - from) : 0 } as CSSProperties} />
                ))}
              </span>
              <span>{left === null ? copy.grown : plural(left, locale, copy.growOne, copy.growOther, { count: number(left) })}</span>
            </div>
            <CompanionWord
              key={item.id}
              ref={wordRef}
              name={called}
              onSay={() => lentRef.current?.handle.stirPiece?.(item.id, 0.5)}
              onGlad={() => { lentRef.current?.handle.stirPiece?.(item.id, 1); setJoy(count => count + 1); }}
              onKind={() => lentRef.current?.handle.stirPiece?.(item.id, 0.3)}
            />
          </>
        ) : <p className={styles.hint}>{sentence(copy.lookHint)}</p>}
        {pieces.length > 1 && (
          <ul className={styles.pieces} aria-label={copy.pieces}>
            {pieces.map(id => (
              <li key={id}>
                <button ref={id === shown ? shownKeyRef : undefined} type="button" aria-pressed={id === shown} aria-label={shopItem(id)!.names[language]} onClick={() => setShown(id)}>
                  <PiecePicture id={id} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>,
    document.body,
  );
}
