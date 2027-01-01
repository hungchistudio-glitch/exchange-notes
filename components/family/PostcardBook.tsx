"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";

import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useReducedMotion from "@/hooks/useReducedMotion";
import { fill } from "@/lib/i18n/format";
import { getLanguage, interfaceLanguageForCode } from "@/lib/languages";
import { asBrought } from "@/lib/shop/careWords";
import { shopItem } from "@/lib/shop/catalog";
import { inLibrary, previewWords } from "@/lib/shop/companionWords";
import { formOf } from "@/lib/shop/family";
import { careFor, useCalled, useCare, type KeptCard } from "@/lib/shop/petCare";
import { petSpoken } from "@/lib/shop/petSpeech";
import { formPicture } from "@/lib/shop/pictures";
import { cardOf, HOW_MANY_CARDS } from "@/lib/shop/postcards";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { keepBrought } from "@/lib/vocabulary/keepBrought";

import styles from "./Postcards.module.css";

/* =========================================================
   明信片 (Chi, 2026-12-31): what the little ones brought home, newest first,
   one card to a page. The front is the place, photographed from a small
   model of it (scripts/pet-care/postcards.py), with whoever went standing in
   front of it in the form it has; turned over, what it wrote, signed with the
   name the reader gave it. Under the card its word: in the language being
   learned, to be heard and kept, and as they say it there.

   A card that has been looked at is read, and the two are closer for it
   (lib/shop/petCare.ts), once. Over the whole page, from a home's note or
   from the close-up: a dialog of its own.
   ========================================================= */

/** Looked at so long, it has been read. */
const READ_AFTER = 1_100;

/** The front, by itself: the note on the home uses it too. */
export function PostcardFront({ card, by, small }: { card: string; by: string; small?: boolean }) {
  const one = cardOf(card);
  if (!one) return null;
  const name = one.place.names[interfaceLanguageForCode(one.place.speaks) ?? "english"];
  return (
    <span className={styles.front} data-light={one.light} data-small={small || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.view} src={one.picture} alt="" draggable={false} decoding="async" />
      <span className={styles.stands}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.who} src={formPicture(by, formOf(by))} alt="" draggable={false} decoding="async" />
      </span>
      {!small && <span className={styles.place} lang={one.place.speaks}>{name}</span>}
    </span>
  );
}

export default function PostcardBook({ from, onClose, onCloser }: {
  /** The card it opens at; else the newest not read, else the newest. */
  from?: string;
  onClose: () => void;
  /** One has been read: who brought it, and whether the two are closer for it. */
  onCloser?: (pet: string) => void;
}) {
  const { t, language, locale } = useTranslation();
  const copy = t.petCare;
  const care = useCare(), called = useCalled();
  const reducedMotion = useReducedMotion();
  const vocabulary = useOptionalVocabulary();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const library = previewWords() ?? vocabulary?.items ?? [];
  const cards = care.cards.filter(one => cardOf(one.card) && shopItem(one.item)).sort((a, b) => (a.on < b.on ? 1 : -1));
  const [at, setAt] = useState(() => Math.max(0, from ? cards.findIndex(one => one.card === from) : cards.findIndex(one => !one.read)));
  const [turned, setTurned] = useState(false);
  const [saved, setSaved] = useState<Record<string, "saving" | "yes" | "failed">>({});
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const titleId = useId();
  const index = Math.min(at, Math.max(0, cards.length - 1));
  const kept: KeptCard | undefined = cards[index];
  const card = kept && cardOf(kept.card);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  const closer = useRef(onCloser);
  useEffect(() => { closer.current = onCloser; });
  const unread = kept && !kept.read ? kept : null, unreadCard = unread?.card, by = unread?.item;
  useEffect(() => {
    if (!unreadCard || !by) return;
    const timer = window.setTimeout(() => { if (careFor(by, "card", unreadCard)) closer.current?.(by); }, READ_AFTER);
    return () => window.clearTimeout(timer);
  }, [unreadCard, by]);

  const go = (to: number) => {
    if (to < 0 || to >= cards.length || to === index) return;
    setAt(to);
    setTurned(false);
    interfaceSounds.leaf(0.5);
  };
  const turn = () => { setTurned(now => !now); interfaceSounds.leaf(0.8); };
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
    if (event.key === "ArrowLeft") { go(index - 1); return; }
    if (event.key === "ArrowRight") { go(index + 1); return; }
    if (event.key !== "Tab" || !dialogRef.current) return;
    event.preventDefault();
    const stops = [...dialogRef.current.querySelectorAll<HTMLElement>("button:not(:disabled)")];
    const now = stops.indexOf(document.activeElement as HTMLElement);
    stops[(now + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
  };
  const down = (event: ReactPointerEvent<HTMLElement>) => { swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY }; };
  const up = (event: ReactPointerEvent<HTMLElement>) => {
    const was = swipe.current;
    swipe.current = null;
    if (!was || was.id !== event.pointerId) return;
    const dx = event.clientX - was.x, dy = event.clientY - was.y;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx > 0 ? index - 1 : index + 1);
  };

  const number = (value: number) => value.toLocaleString(locale);
  const item = kept && shopItem(kept.item), name = item ? called(item, language) : "";
  const brought = card && asBrought(card.word, learningLanguage, supportLanguage);
  const there = card && card.place.speaks !== learningLanguage && card.place.speaks !== supportLanguage ? card.place.speaks : null;
  const has = !!brought && (saved[card.id] === "yes" || inLibrary(library, brought.term, brought.termLanguage));
  async function keep() {
    if (!brought || !card || saved[card.id] === "saving") return;
    const { id } = card;
    setSaved(now => ({ ...now, [id]: "saving" }));
    try {
      if (!previewWords()) await keepBrought(brought, vocabulary?.items);
      setSaved(now => ({ ...now, [id]: "yes" }));
      interfaceSounds.reward();
    } catch { setSaved(now => ({ ...now, [id]: "failed" })); }
  }

  return createPortal(
    <div ref={dialogRef} className={styles.cards} role="dialog" aria-modal="true" aria-labelledby={titleId} data-postcards="" onKeyDown={onKeyDown}>
      <header className={styles.top}>
        <h2 id={titleId}>{copy.cards}</h2>
        <span>{fill(copy.cardsCount, { count: number(cards.length), total: number(HOW_MANY_CARDS) })}</span>
        <button ref={closeRef} type="button" className={styles.round} aria-label={copy.cardsClose} onClick={onClose}><X size={20} strokeWidth={2} aria-hidden="true" /></button>
      </header>

      {!card || !kept || !brought ? <p className={styles.none}>{copy.cardsEmpty}</p> : (
        <div className={styles.page} key={card.id}>
          <button type="button" className={styles.card} data-turned={turned || undefined} data-still={reducedMotion || undefined} aria-label={`${card.place.names[language]} · ${copy.cardTurn}`} aria-pressed={turned} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { swipe.current = null; }} onClick={turn}>
            <span className={styles.turning}>
            <span className={styles.face}><PostcardFront card={card.id} by={kept.item} /></span>
            <span className={`${styles.face} ${styles.back}`} aria-hidden={!turned}>
              <span className={styles.wrote}>{copy.messages[card.light]}</span>
              <span className={styles.signed}>{fill(t.family.pageSign, { name })}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className={styles.stamp}><img src={card.picture} alt="" draggable={false} decoding="async" /></span>
              <span className={styles.mark}><b>{card.place.names[language]}</b>{new Date(`${kept.on}T12:00:00`).toLocaleDateString(locale, { month: "short", day: "numeric" })}</span>
            </span>
            </span>
          </button>
          <p className={styles.from}>{card.place.names[language]} · {name}</p>

          <section className={styles.word}>
            <p className={styles.term}>
              <SpokenText text={brought.term} lang={getLanguage(learningLanguage).speechTag} />
              <LanguageOriginBadge language={learningLanguage} size="sm" showLabel />
              <SpeakKey {...petSpoken(kept.item, brought.term, getLanguage(learningLanguage).speechTag, { call: false })} className={styles.round} />
            </p>
            <p className={styles.meaning} lang={supportLanguage}>{brought.translation}</p>
            {there && (
              <p className={styles.there}>
                <span>{copy.cardThere}</span>
                <b lang={there}>{card.word[there]}</b>
                <LanguageOriginBadge language={there} size="sm" showLabel />
                <SpeakKey {...petSpoken(kept.item, card.word[there], getLanguage(there).speechTag, { call: false })} className={styles.round} />
              </p>
            )}
            {saved[card.id] === "failed" && <p className={styles.meaning} role="status">{t.family.saveFailed}</p>}
            {has ? <p className={styles.meaning} role="status">{t.family.diaryKept}</p>
              : <button type="button" className={styles.keep} disabled={saved[card.id] === "saving"} onClick={() => void keep()}>{t.family.keep}</button>}
          </section>
        </div>
      )}

      {cards.length > 1 && (
        <nav className={styles.turns} aria-label={copy.cards} style={{ "--many": cards.length } as CSSProperties}>
          <button type="button" className={styles.round} aria-label={t.family.newer} disabled={index <= 0} onClick={() => go(index - 1)}><ChevronLeft size={22} strokeWidth={2} aria-hidden="true" /></button>
          <span>{fill(t.family.count, { count: number(index + 1), total: number(cards.length) })}</span>
          <button type="button" className={styles.round} aria-label={t.family.older} disabled={index >= cards.length - 1} onClick={() => go(index + 1)}><ChevronRight size={22} strokeWidth={2} aria-hidden="true" /></button>
        </nav>
      )}
    </div>,
    document.body,
  );
}
