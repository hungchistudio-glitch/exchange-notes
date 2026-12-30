"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";

import type { LanguageCode } from "@/lib/languages";

import useTranslation from "@/hooks/i18n/useTranslation";
import useReducedMotion from "@/hooks/useReducedMotion";
import { fill, plural } from "@/lib/i18n/format";
import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { isLittleOne, littleName, sentence } from "@/lib/shop/companionCollection";
import { formOf, useFamily } from "@/lib/shop/family";
import { formName } from "@/lib/shop/formNames";
import { daysTogether, growthOf, GROWS_AT, LAST_STAGE, REVIEWS_A_WORD, stageFrom, stageOf, wordsToGrow } from "@/lib/shop/growth";
import { ELEMENT_ACCENT, ELEMENT_DAY, elementOf } from "@/lib/shop/elements";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";
import { loadSkin } from "@/lib/yumi3d/skin/baked";

import CompanionWord, { type CompanionWordHandle } from "./CompanionWord";
import { PetBubble } from "./PetBubble";
import PiecePicture from "./PiecePicture";
import { DiaryKey, PetHandbook, PetWish } from "./PetWords";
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
   that is due or one it brought (CompanionWord); the word it wants to
   learn today and its diary are around it (PetWords, 2026-12-11). The diary
   opens as a book over all of this (`book`): while it is open the rest is
   inert, the focus stays in the book, and Escape closes the book first.

   It says its words in its own voice (B, Chi approved the voices the same
   day): its call before a word said anew and its body on every syllable
   (petSpeech.ts, `speakPiece`); awake and looking at the reader while the
   word waits (`attendPiece`, `lookAt` its own middle); a hop when a word
   comes back or is kept; and a word not remembered flies into it, kept
   (`tuck`).
   ========================================================= */

export type Lent = {
  handle: YumiSceneHandle;
  /** Puts her canvas back where it was. */
  giveBack: () => void;
};

const SLOTS = ["head", "brow", "eyewear", "iris", "pupil", "earrings", "mouth", "pin", "neck", "necklace", "charm"] as const;

/** Pieces that can be come up to, from her head down: not her skin, which is all of her. */
export const piecesToSee = (outfit: YumiOutfit): string[] => SLOTS.map(slot => outfit[slot]).filter((id): id is string => !!id && !!shopItem(id));

/**
 * Where the piece goes on the screen, and how big half of it is: what the
 * stylesheet says (Family.module.css, `--piece-y`, `--piece-r`), read from
 * its probe, so the camera and the panel always agree. Without one (or a
 * page that lays nothing out), the same sum at the type's usual size.
 */
function place(width: number, height: number, probe?: HTMLElement | null) {
  const box = probe?.getBoundingClientRect();
  if (box && box.width > 0 && box.height > 0) return { x: width / 2, y: box.height, r: box.width };
  const room = Math.max(96, height - Math.min(28 * 16, height * 0.66) - 80);
  return { x: width / 2, y: 64 + room / 2, r: Math.min(width * 0.3, room * 0.46, 190) };
}

export default function PieceCloseUp({ piece, outfit, lend, onGone, onEvolve }: {
  piece: string;
  outfit: YumiOutfit;
  /** Hands her canvas to `slot` for as long as this is open; null if she is gone. */
  lend: (slot: HTMLElement) => Lent | null;
  /** All the way back: her canvas is home again. */
  onGone: () => void;
  /** One in here that is ready to evolve is asked to (Chi, 2026-12-15): it goes home and does. */
  onEvolve?: (id: string) => void;
}) {
  const { t, language, locale } = useTranslation();
  const copy = t.family;
  const family = useFamily();
  const reducedMotion = useReducedMotion();
  const [shown, setShown] = useState(piece);
  const [leaving, setLeaving] = useState(false);
  const [joy, setJoy] = useState(0);
  const [book, setBook] = useState(false);
  /* Words kept here, before the database's count has come back: the bar
     and "N more words" move with the key (Chi, 2026-12-11: 也連到成長). */
  const [keptHere, setKeptHere] = useState<{ id: string; base: number; count: number } | null>(null);
  const diaryKeyRef = useRef<HTMLButtonElement>(null);
  /* A word not remembered, flying from the card into it (忘記的字牠幫你收著). */
  const [tuck, setTuck] = useState<{ text: string; lang: LanguageCode; from: DOMRect; to: { x: number; y: number }; n: number } | null>(null);
  /* Its word waits for an answer: its eyes rest on the reader, not on nothing. */
  const attending = useRef(false);
  const pieces = useMemo(() => piecesToSee(outfit), [outfit]);
  const slotRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lentRef = useRef<Lent | null>(null);
  const wordRef = useRef<CompanionWordHandle>(null);
  const shownKeyRef = useRef<HTMLButtonElement>(null);
  const nameId = useId();
  const latest = useRef({ lend, onGone });
  useEffect(() => { latest.current = { lend, onGone }; });

  /** Its own middle on the screen: what it looks at to look at the reader. */
  const middle = useCallback(() => {
    const slot = slotRef.current;
    if (!slot) return null;
    const box = slot.getBoundingClientRect(), at = place(slot.clientWidth, slot.clientHeight, probeRef.current);
    return { x: box.left + at.x, y: box.top + at.y };
  }, []);
  const restLook = useCallback(() => {
    const at = attending.current ? middle() : null;
    lentRef.current?.handle.lookAt?.(at ? at.x : null, at?.y);
  }, [middle]);

  const look = useCallback((id: string) => {
    const slot = slotRef.current;
    if (!slot) return false;
    return lentRef.current?.handle.lookClosely?.({ id, ...place(slot.clientWidth, slot.clientHeight, probeRef.current) }) ?? false;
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

  // The book closed: back to the key that opened it, once the panel is no longer inert.
  const hadBook = useRef(false);
  useEffect(() => {
    if (hadBook.current && !book) diaryKeyRef.current?.focus({ preventScroll: true });
    hadBook.current = book;
  }, [book]);

  // Its picture in the row, where it can be seen.
  useEffect(() => { shownKeyRef.current?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: reducedMotion ? "auto" : "smooth" }); }, [shown, reducedMotion]);

  useEffect(() => {
    if (leaving) return;
    if (!look(shown)) queueMicrotask(() => setLeaving(true));
    const resized = () => look(shown);
    window.addEventListener("resize", resized);
    return () => window.removeEventListener("resize", resized);
  }, [shown, leaving, look]);

  /* Come up to, a little one greets the reader once the camera is there
     (Chi, 2026-12-13: 說話前先有反應): a hop and its form's own gesture, a
     knight's salute, a guardian's wings (scene.ts, greetPiece). */
  useEffect(() => {
    if (leaving || !isLittleOne(shown)) return;
    let frame = 0;
    const started = performance.now();
    const wait = () => {
      const handle = lentRef.current?.handle;
      if (!handle) return;
      if ((handle.closeness?.() ?? 1) >= 0.85) { handle.greetPiece?.(shown); return; }
      if (performance.now() - started < 2_000) frame = requestAnimationFrame(wait);
    };
    frame = requestAnimationFrame(wait);
    return () => cancelAnimationFrame(frame);
  }, [shown, leaving]);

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
      // The diary's book took it first.
      if (event.defaultPrevented) return;
      if (event.key === "Escape") { event.preventDefault(); setLeaving(true); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const within = dialogRef.current.querySelector<HTMLElement>("[data-book]") ?? dialogRef.current;
      const stops = [...within.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")];
      if (!stops.length) return;
      const first = stops[0], last = stops[stops.length - 1];
      const inside = within.contains(document.activeElement);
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
    restLook();
    if (event.type !== "pointerup" || held.moved > 8 || leaving) return;
    const box = event.currentTarget.getBoundingClientRect();
    const at = place(box.width, box.height, probeRef.current);
    // Beside it is the way out, as beside any sheet.
    if (Math.hypot(event.clientX - box.left - at.x, event.clientY - box.top - at.y) > at.r * 1.75) { setLeaving(true); return; }
    // A little one answers with a word, its call first; anything else is stirred.
    if (wordRef.current) wordRef.current.say();
    else lentRef.current?.handle.stirPiece?.(shown, 1);
  };

  /* The shadow of what it grows into next (Chi, 2026-12-13: 下一形態剪影),
     drawn by her scene once the camera has come and its greeting is under
     way, in a quiet moment, and kept for the visit (formShadow.ts). */
  const keptCount = (id: string, base: number) => Math.max(base, keptHere?.id === id ? keptHere.base + keptHere.count : 0);
  // It keeps the form it has until its evolution has been watched (lib/shop/family.ts, formOf), however many words it has had.
  const ahead = isLittleOne(shown) && family.companions[shown] ? formOf(shown) : LAST_STAGE;
  const nextKey = ahead < LAST_STAGE ? `${shown}@${ahead + 1}` : null;
  const [shadow, setShadow] = useState<{ key: string; url: string | null } | null>(null);
  useEffect(() => {
    // No scene to draw it in (lib/home/stillYumi.ts): its skin is not fetched for nothing.
    if (!nextKey || leaving || lentRef.current?.handle.still) return;
    const [id, at] = nextKey.split("@");
    // An idle callback's number and a timer's are counted apart: each is cancelled by its own kind,
    // or clearing one could stop somebody else's timer of the same number (the 2026-12-17 audit).
    let idle = 0;
    let soon = 0;
    void loadSkin(id, Number(at));
    const draw = () => setShadow({ key: nextKey, url: lentRef.current?.handle.formShadow?.(id, Number(at)) ?? null });
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(draw, { timeout: 1500 });
      else soon = window.setTimeout(draw, 0);
    }, 1600);
    return () => {
      window.clearTimeout(timer);
      if (idle && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      if (soon) window.clearTimeout(soon);
    };
  }, [nextKey, leaving]);
  const shadowUrl = shadow?.key === nextKey ? shadow.url : null;

  const item = shopItem(shown);
  if (!item) return null;
  const one = isLittleOne(item.id) ? family.companions[item.id] : undefined;
  const days = one ? daysTogether(one.since) : 0;
  // Its size is the database's; the count may run ahead of it by what was kept here.
  const stage = one ? formOf(item.id) : 0;
  const grownBy = one ? keptCount(item.id, growthOf(one)) : 0;
  const shownStage = stage;
  // Its words are in: ready, and waiting to be asked.
  const ready = !!one && stageOf(grownBy) > stage;
  const left = one && !ready ? wordsToGrow(grownBy) : null;
  const element = elementOf(item.id) ?? "divine";
  const from = stageFrom(shownStage);
  const number = (value: number) => value.toLocaleString(locale);
  const called = littleName(item, language);
  const growLine = ready ? copy.ripe : left === null ? null : plural(left, locale, copy.growOne, copy.growOther, { count: number(left) });
  const glad = () => {
    const handle = lentRef.current?.handle;
    handle?.stirPiece?.(item.id, 1);
    // A hop, and a smaller one after it.
    handle?.speakPiece?.(item.id, 1);
    window.setTimeout(() => lentRef.current?.handle.speakPiece?.(item.id, 0.6), 240);
    setJoy(count => count + 1);
  };
  const kind = (word?: { text: string; lang: LanguageCode; from: DOMRect }) => {
    const to = middle();
    if (!word || !to || reducedMotion) { tucked(); return; }
    setTuck(now => ({ ...word, to, n: (now?.n ?? 0) + 1 }));
  };
  // The word is in: a gulp, and the touch it makes.
  const tucked = () => {
    setTuck(null);
    lentRef.current?.handle.stirPiece?.(item.id, 0.3);
    lentRef.current?.handle.speakPiece?.(item.id, 0.35);
  };
  const attend = (waiting: boolean) => {
    attending.current = waiting;
    lentRef.current?.handle.attendPiece?.(waiting ? item.id : null);
    restLook();
  };
  const kept = () => {
    if (!one) return;
    setKeptHere(now => now?.id === item.id ? { ...now, count: now.count + 1 } : { id: item.id, base: growthOf(one), count: 1 });
  };
  const closeBook = () => setBook(false);

  return createPortal(
    <div
      ref={dialogRef}
      className={styles.closeUp}
      role="dialog"
      aria-modal="true"
      aria-labelledby={nameId}
      data-leaving={leaving ? "true" : undefined}
      data-book-open={book ? "true" : undefined}
      data-piece-close-up={item.id}
    >
      <div className={styles.ground} aria-hidden="true" />
      <div ref={slotRef} className={styles.canvasSlot} aria-hidden="true" />
      <div ref={probeRef} className={styles.probe} aria-hidden="true" />
      <div className={styles.surface} inert={book} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { if (!drag.current) restLook(); }} />
      {joy > 0 && !reducedMotion && (
        <span key={joy} className={styles.joy} aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}
        </span>
      )}
      <button ref={closeRef} type="button" className={styles.leave} inert={book} aria-label={copy.back} onClick={() => setLeaving(true)}>
        <X size={20} strokeWidth={2} aria-hidden="true" />
      </button>

      <div className={styles.panel} inert={book}>
        {/* A little one is called what its form is (Chi, 2026-12-13: 形態名稱). */}
        <h2 id={nameId} className={styles.name} key={`${item.id}@${one ? shownStage : 0}`}>{one ? formName(item.id, shownStage, language) : item.names[language]}</h2>
        {one ? (
          <>
            <p className={styles.days}>
              <span>{days === 1 ? copy.dayOne : fill(copy.day, { count: number(days) })}</span>
              <span>{plural(one.words, locale, copy.wordsOne, copy.wordsOther, { count: number(one.words) })}</span>
              {one.reviewed ? <span>{plural(one.reviewed, locale, copy.reviewedOne, copy.reviewedOther, { count: number(one.reviewed) })}</span> : null}
            </p>
            {/* Its five forms, the way to the next filling as it grows, and
                the next one a shadow of what it becomes (Chi, 2026-12-13). */}
            <div className={styles.growth}>
              <ol className={styles.ladder} aria-label={copy.formsLabel}>
                {copy.stages.map((label, i) => {
                  const step = i < shownStage ? "past" : i === shownStage ? "now" : i === shownStage + 1 ? "next" : "later";
                  const reach = i <= shownStage ? 1 : step === "next" ? Math.min(1, (grownBy - from) / (GROWS_AT[shownStage as 0 | 1 | 2 | 3] - from)) : 0;
                  return (
                    <li key={label} data-step={step} aria-current={step === "now" ? "step" : undefined} style={{ "--reach": reach } as CSSProperties}>
                      <span className={styles.rung} aria-hidden="true">
                        {step === "next" && shadowUrl && <i className={styles.shadow} style={{ maskImage: `url(${shadowUrl})`, WebkitMaskImage: `url(${shadowUrl})` }} />}
                      </span>
                      <span className={styles.rungName}>{label}</span>
                      {step === "next" && <span className="sr-only">{copy.nextForm}</span>}
                    </li>
                  );
                })}
              </ol>
              <span>{growLine ?? copy.grown}</span>
              {/* Reviewing feeds it too (Chi, 2026-12-28). */}
              {left !== null && <small className={styles.growsBy}>{fill(copy.growsByReview, { count: number(REVIEWS_A_WORD) })}</small>}
              {/* The database has counted them too: it may evolve now. */}
              {ready && onEvolve && stageOf(growthOf(one)) > stage && (
                <button type="button" className={styles.evolveKey} style={{ "--element": ELEMENT_ACCENT[element], "--element-day": ELEMENT_DAY[element] } as CSSProperties} onClick={() => onEvolve(item.id)}>{copy.evolveKey}</button>
              )}
            </div>
            {/* The word it is asking first, under it the wish in one row and the
                way into its diary (Chi, 2026-12-11: A). */}
            <CompanionWord
              key={item.id}
              ref={wordRef}
              pet={item.id}
              stage={stage}
              name={called}
              growth={growLine}
              onSay={call => {
                lentRef.current?.handle.attendPiece?.(item.id);
                // A new word: it greets the reader first, as its call plays.
                if (call) lentRef.current?.handle.greetPiece?.(item.id);
              }}
              onSyllable={(strength, mouth) => lentRef.current?.handle.speakPiece?.(item.id, strength, mouth)}
              onAttend={attend}
              onGlad={glad}
              onKind={kind}
              onKept={kept}
            />
            <PetWish key={`wish:${item.id}`} pet={item.id} stage={stage} name={called} growth={growLine} onSyllable={(strength, mouth) => lentRef.current?.handle.speakPiece?.(item.id, strength, mouth)} onGlad={glad} onKept={kept} />
            <DiaryKey ref={diaryKeyRef} key={`diary:${item.id}`} pet={item.id} open={book} onOpen={() => setBook(true)} />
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
      {one && (
        <PetBubble
          id={item.id}
          stage={shownStage}
          mouthOf={id => lentRef.current?.handle.mouthOf?.(id) ?? null}
          hidden={book || leaving}
        />
      )}
      {tuck && <TuckedWord key={tuck.n} {...tuck} onDone={tucked} />}
      {book && one && (
        <PetHandbook
          key={`book:${item.id}`}
          pet={item.id}
          name={called}
          onClose={closeBook}
          onSyllable={(strength, mouth) => lentRef.current?.handle.speakPiece?.(item.id, strength, mouth)}
          onAsk={line => {
            lentRef.current?.handle.stirPiece?.(item.id, 1);
            return wordRef.current?.ask(line) ?? false;
          }}
        />
      )}
    </div>,
    document.body,
  );
}

/** A word not remembered, flying from the card in a small arc into the one keeping it. */
function TuckedWord({ text, lang, from, to, onDone }: { text: string; lang: LanguageCode; from: DOMRect; to: { x: number; y: number }; onDone: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useLayoutEffect(() => {
    const word = ref.current;
    if (!word?.animate) { done.current(); return; }
    const dx = to.x - (from.left + from.width / 2), dy = to.y - (from.top + from.height / 2);
    const flight = word.animate([
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 46}px) scale(0.74)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.16)`, opacity: 0 },
    ], { duration: 660, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" });
    flight.onfinish = () => done.current();
    return () => flight.cancel();
  }, [from, to]);
  return (
    <span ref={ref} className={styles.tucked} lang={lang} aria-hidden="true" style={{ left: from.left, top: from.top, minWidth: from.width, height: from.height }}>
      {text}
    </span>
  );
}
