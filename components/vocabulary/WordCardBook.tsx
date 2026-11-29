"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, RotateCw } from "lucide-react";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";

import { SpokenReading, SpokenText } from "@/components/speech/Spoken";
import usePhonetics from "@/hooks/usePhonetics";
import { deviceTilt, watchDeviceMotion } from "@/lib/home/deviceMotion";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { getSpoken, playSpoken, spokenKey, stopSpoken } from "@/lib/spokenWords";
import type { VocabularyItem } from "@/lib/types/app";
import { BOOK_PAGES, BOOK_RADIUS, bookKeyframes, cardColour, pageShade, pageTransform, wordSize } from "@/lib/vocabulary/cardBook";
import { getVocabularyCardSides, type VocabularyCardSide } from "@/lib/vocabulary/cardSides";

import styles from "./WordCardBook.module.css";

type TodayWordCopy = TranslationDictionary["home"]["todayWord"];
type VocabularyCopy = TranslationDictionary["vocabulary"];

/* =========================================================
   The library's word cards, a fanned book (Chi, 2026-11-29)

   Every card is a page hung on one spine (lib/vocabulary/cardBook.ts):
   the current one lies flat, those to come fan out behind it, those
   turned stand open on the left. A finger turns them over the spine.

   How it stays smooth: the gesture is a native scroller's, so its
   momentum and its snap to one page ("慣性＋吸附") are the browser's own,
   and every page's turn is a scroll-driven animation on that scroller's
   timeline, which the compositor runs with no script at all during a
   swipe. The pages sit in a sticky stage inside the scroller, so a finger
   on a card scrolls it and a tap on a card reaches it. Script runs only
   when the deck settles on a page (the counter, the window of nine pages
   re-pointed at other words), for the page's sound, and for the phone's
   tilt where the reader has allowed it. A browser without scroll-driven
   animations gets the same turn from a frame loop on scroll.

   A tap on the current card turns it over, to its meaning and example; a
   page turned past shows its back the same way, as a book's would.
   ========================================================= */

const KEYFRAMES = bookKeyframes();

function wrapIndex(index: number, count: number) {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

/** Whether this browser can tie the pages to the scroller's own timeline. */
function scrollTimelines() {
  return typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("animation-timeline: scroll()");
}

const subscribeNothing = () => () => undefined;

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * One language of the card: its name and every reading it has, which is also
 * the key that says the word (zhuyin and pinyin together for Traditional
 * Chinese, IPA for the others, the word itself while a reading loads).
 */
function SoundKey({
  side,
  readings,
  interactive,
}: {
  side: VocabularyCardSide;
  readings: Array<{ script: "zhuyin" | "pinyin" | "ipa"; text: string }>;
  interactive: boolean;
}) {
  const language = getLanguage(side.language);
  return (
    <button
      type="button"
      disabled={!interactive}
      tabIndex={interactive ? 0 : -1}
      onClick={() =>
        getSpoken()?.run === spokenKey(side.text, language.speechTag)
          ? stopSpoken()
          : playSpoken({ text: side.text, lang: language.speechTag })
      }
      aria-label={`${language.endonym}: ${side.text}`}
      className={styles.sound}
    >
      <span className={styles.soundLabel}>{language.endonym}</span>
      {readings.length ? (
        readings.map((reading) => (
          <span
            key={`${reading.script}-${reading.text}`}
            className={`${styles.soundValue} ${reading.script === "zhuyin" ? "font-zhuyin" : "font-phonetic"}`}
            data-script={reading.script}
            lang={reading.script === "pinyin" ? "zh-Latn" : reading.script === "zhuyin" ? side.language : undefined}
          >
            <SpokenReading reading={reading.text} text={side.text} lang={language.speechTag} />
          </span>
        ))
      ) : (
        <span className={styles.soundValue} data-script="word" lang={side.language}>
          <SpokenText text={side.text} lang={language.speechTag} />
        </span>
      )}
    </button>
  );
}

/**
 * One card, both faces: the word on the front, its meaning and example on
 * the back. `interactive` is the current card's: the others take no focus.
 * Memoised: when the book settles on another page, only the page new to
 * its window is drawn again.
 */
export const BookWordCard = memo(function BookWordCard({
  item,
  index,
  total,
  interactive,
  flipped,
  shade,
  copy,
  vocabularyCopy,
  learningLanguage,
  supportLanguage,
}: {
  item: VocabularyItem;
  index: number;
  total: number;
  interactive: boolean;
  flipped: boolean;
  /** The page's shadow: the scroll-driven animation's name, or its opacity where the script draws it. */
  shade?: string | number;
  copy: TodayWordCopy;
  vocabularyCopy: VocabularyCopy;
  learningLanguage: LanguageCode;
  supportLanguage: LanguageCode;
}) {
  const sides = getVocabularyCardSides(item, learningLanguage, supportLanguage);
  const phoneticsFor = usePhonetics([
    { text: sides.primary.text, language: sides.primary.language },
    { text: sides.secondary.text, language: sides.secondary.language },
  ]);
  const readingsOf = (side: VocabularyCardSide) => {
    const phonetics = phoneticsFor({ text: side.text, language: side.language });
    return ([
      ["zhuyin", phonetics?.zhuyin],
      ["pinyin", phonetics?.pinyin],
      ["ipa", phonetics?.ipa],
    ] as const).flatMap(([script, text]) => (text ? [{ script, text }] : []));
  };
  const word = sides.primary.text || item.word?.trim() || copy.untitledWord;
  const meaning = sides.secondary.text;
  const colour = cardColour(item.category, item.id);
  const status =
    item.status === "new"
      ? vocabularyCopy.detail.levels.new
      : item.status === "learning"
        ? vocabularyCopy.detail.levels.learning
        : vocabularyCopy.detail.levels.mastered;
  const serial = `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const detailHref =
    `/vocabulary?widgetAction=open-word&widgetWordId=${encodeURIComponent(item.id)}`
    + `&widgetNonce=book-${encodeURIComponent(item.id)}`;
  const frontLive = interactive && !flipped;
  const backLive = interactive && flipped;
  const primaryLanguage = getLanguage(sides.primary.language);
  const shadeStyle: CSSProperties | undefined =
    typeof shade === "string" ? { animationName: shade } : typeof shade === "number" ? { opacity: shade } : undefined;

  return (
    <div className={styles.leaf} data-flipped={flipped ? "true" : "false"} style={{ "--paper": colour.paper, "--ink": colour.ink, "--accent": colour.accent } as CSSProperties}>
      <article className={styles.face} data-face="front" aria-hidden={interactive ? undefined : true}>
        <div className={styles.grain} aria-hidden="true" />
        <header className={styles.top}>
          <span className={styles.status} data-status={item.status}>{status}</span>
          <span className={styles.serial}>{serial}</span>
        </header>
        <span className={styles.edgeLabel} aria-hidden="true">{primaryLanguage.endonym}</span>
        <div className={styles.wordBlock}>
          <span className={styles.rule} aria-hidden="true" />
          <h3 className={styles.word} data-size={wordSize(word)} lang={sides.primary.language}>
            <SpokenText text={word} lang={primaryLanguage.speechTag} />
          </h3>
        </div>
        <footer className={styles.bottom}>
          {sides.primary.text ? <SoundKey side={sides.primary} readings={readingsOf(sides.primary)} interactive={frontLive} /> : <span />}
          <span className={styles.turnHint} aria-hidden="true">
            <RotateCw size={13} strokeWidth={2.2} />
          </span>
        </footer>
        <span className={styles.shade} style={shadeStyle} aria-hidden="true" />
      </article>

      <article className={styles.face} data-face="back" aria-hidden={interactive ? undefined : true}>
        <div className={styles.grain} aria-hidden="true" />
        <header className={styles.top}>
          <span className={styles.status}>{copy.meaning}</span>
          <span className={styles.serial} lang={sides.primary.language}>{word}</span>
        </header>
        <div className={styles.meaningBlock}>
          {meaning ? (
            <p className={styles.meaning} data-size={wordSize(meaning)} lang={sides.secondary.language}>{meaning}</p>
          ) : null}
          {sides.primary.example ? (
            <figure className={styles.example}>
              <figcaption className={styles.exampleLabel}>{copy.example}</figcaption>
              <blockquote lang={sides.primary.language}>
                <SpokenText text={sides.primary.example} lang={primaryLanguage.speechTag} />
              </blockquote>
              {sides.secondary.example ? <p lang={sides.secondary.language}>{sides.secondary.example}</p> : null}
            </figure>
          ) : null}
        </div>
        <footer className={styles.bottom}>
          {meaning ? <SoundKey side={sides.secondary} readings={readingsOf(sides.secondary)} interactive={backLive} /> : <span />}
          {interactive ? (
            <Link href={detailHref} className={styles.open} aria-label={copy.continueLearning} title={copy.continueLearning} tabIndex={backLive ? 0 : -1}>
              <BookOpen size={14} />
            </Link>
          ) : null}
        </footer>
        <span className={styles.shade} style={shadeStyle} aria-hidden="true" />
      </article>
    </div>
  );
});

export default function WordCardBook({
  items,
  copy,
  vocabularyCopy,
  learningLanguage,
  supportLanguage,
}: {
  items: VocabularyItem[];
  copy: TodayWordCopy;
  vocabularyCopy: VocabularyCopy;
  learningLanguage: LanguageCode;
  supportLanguage: LanguageCode;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<Array<HTMLDivElement | null>>([]);
  const lastRound = useRef(BOOK_RADIUS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  /* Known after hydration: the server draws the book at rest either way. */
  const timelines = useSyncExternalStore(subscribeNothing, scrollTimelines, () => false);

  const pages = useMemo(
    () => Array.from({ length: BOOK_PAGES }, (_, k) => {
      /* Keyed by its place in the whole deck, so a page keeps its element
         (and its drawn card) as the window moves past it. */
      const at = activeIndex + k - BOOK_RADIUS;
      const index = wrapIndex(at, items.length);
      return { k, at, index, item: items[index] };
    }),
    [items, activeIndex],
  );

  const slotWidth = () => scrollerRef.current?.clientWidth ?? 0;

  /* Without scroll-driven animations, the same turn drawn on each scroll frame. */
  const drawAt = (position: number) => {
    pagesRef.current.forEach((page, k) => {
      if (!page) return;
      const a = k - position;
      page.style.transform = pageTransform(a);
      page.querySelectorAll<HTMLElement>(`.${styles.shade}`).forEach((shade) => {
        shade.style.opacity = pageShade(a).toFixed(3);
      });
    });
  };

  /* The middle slot under the snap point, in the same paint as the window
     re-pointed at the new words (as the deck before it did). */
  useIsomorphicLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || items.length === 0) return;
    const centre = () => {
      const width = slotWidth();
      if (!width) return false;
      lastRound.current = BOOK_RADIUS;
      scroller.scrollLeft = width * BOOK_RADIUS;
      if (!timelines) drawAt(BOOK_RADIUS);
      return true;
    };
    if (centre()) return;
    const frame = requestAnimationFrame(centre);
    return () => cancelAnimationFrame(frame);
  }, [activeIndex, items.length, timelines]);

  /* Where the deck comes to rest, its sound as each page goes over, and the
     turn itself where the browser cannot draw it from the timeline. */
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || items.length === 0) return;
    let settleTimer = 0;
    let frame = 0;
    let lastAt = performance.now();
    let lastPosition = BOOK_RADIUS;
    const hasScrollEnd: boolean = "onscrollend" in window;

    const settle = () => {
      const width = slotWidth();
      if (!width) return;
      const moved = Math.round(scroller.scrollLeft / width) - BOOK_RADIUS;
      if (moved === 0) return;
      setFlipped(false);
      setActiveIndex((current) => wrapIndex(current + moved, items.length));
    };
    const onScroll = () => {
      const width = slotWidth();
      if (!width) return;
      const position = scroller.scrollLeft / width;
      const now = performance.now();
      const round = Math.round(position);
      if (round !== lastRound.current) {
        lastRound.current = round;
        const speed = Math.abs(position - lastPosition) / Math.max(8, now - lastAt);
        interfaceSounds.leaf(Math.min(1, 0.35 + speed * 30));
      }
      lastAt = now;
      lastPosition = position;
      if (!timelines && !frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          drawAt(scroller.scrollLeft / Math.max(1, slotWidth()));
        });
      }
      if (!hasScrollEnd) {
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(settle, 140);
      }
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("scrollend", settle, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("scrollend", settle);
      window.clearTimeout(settleTimer);
      cancelAnimationFrame(frame);
    };
  }, [items.length, timelines]);

  /* The phone's tilt turns the whole book a little (Chi: 手機傾斜微轉), where
     the reader has let the app feel it (Settings; never asked from here). */
  useEffect(() => {
    const tilt = tiltRef.current;
    if (!tilt || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const stopWatching = watchDeviceMotion();
    let frame = 0;
    let x = 0;
    let y = 0;
    let visible = true;
    const observer = typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver((entries) => { visible = entries.some((entry) => entry.isIntersecting); });
    observer?.observe(tilt);
    const loop = () => {
      frame = requestAnimationFrame(loop);
      if (!visible || !deviceTilt.live) return;
      const nx = x + (deviceTilt.x - x) * 0.12;
      const ny = y + (deviceTilt.y - y) * 0.12;
      if (Math.abs(nx - x) + Math.abs(ny - y) < 0.0015) return;
      x = nx;
      y = ny;
      tilt.style.transform = `rotateX(${(11 - y * 7).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`;
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      stopWatching();
    };
  }, []);

  useEffect(() => () => stopSpoken(), []);

  const step = (direction: -1 | 1) => {
    const scroller = scrollerRef.current;
    const width = slotWidth();
    if (!scroller || !width) return;
    scroller.scrollBy({ left: direction * width, behavior: "smooth" });
  };

  /* A tap on the current card turns it over; on its keys, they do their own work. */
  const onCardClick = (event: MouseEvent) => {
    if ((event.target as HTMLElement).closest("button, a")) return;
    interfaceSounds.page();
    setFlipped((current) => !current);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") { event.preventDefault(); step(1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); }
  };

  if (items.length === 0) return null;

  return (
    <section
      className={styles.book}
      data-timeline={timelines ? "" : undefined}
      aria-roledescription={copy.carouselRole}
      aria-label={copy.title}
      onKeyDown={onKeyDown}
    >
      <style>{KEYFRAMES}</style>
      <div ref={scrollerRef} className={styles.scroller}>
        <div className={styles.stage}>
          <div ref={tiltRef} className={styles.tilt}>
            <span className={styles.spine} aria-hidden="true" />
            {pages.map(({ k, at, index, item }) => {
              const current = k === BOOK_RADIUS;
              return (
                <div
                  key={at}
                  ref={(node) => { pagesRef.current[k] = node; }}
                  className={styles.page}
                  data-current={current ? "true" : undefined}
                  style={{ animationName: timelines ? `word-book-page-${k}` : "none", transform: timelines ? undefined : pageTransform(k - BOOK_RADIUS) }}
                  inert={!current}
                  onClick={current ? onCardClick : undefined}
                >
                  <BookWordCard
                    item={item}
                    index={index}
                    total={items.length}
                    interactive={current}
                    flipped={current && flipped}
                    shade={timelines ? `word-book-shade-${k}` : Number(pageShade(k - BOOK_RADIUS).toFixed(3))}
                    copy={copy}
                    vocabularyCopy={vocabularyCopy}
                    learningLanguage={learningLanguage}
                    supportLanguage={supportLanguage}
                  />
                </div>
              );
            })}
          </div>
          <span className={styles.ground} aria-hidden="true" />
        </div>
        {pages.map(({ k }) => <div key={k} className={styles.slot} aria-hidden="true" />)}
      </div>

      {items.length > 1 ? (
        <nav className={styles.meta} aria-label={copy.title}>
          <button type="button" aria-label={copy.previousWord} className={styles.nav} onClick={() => step(-1)}>
            <ArrowLeft size={15} />
          </button>
          <p className={styles.counter} aria-live="polite">
            {String(activeIndex + 1).padStart(2, "0")}
            <span aria-hidden="true"> / </span>
            {String(items.length).padStart(2, "0")}
          </p>
          <button type="button" aria-label={copy.nextWord} className={styles.nav} onClick={() => step(1)}>
            <ArrowRight size={15} />
          </button>
        </nav>
      ) : null}
      <p className={styles.hint}>{copy.bookHint}</p>
    </section>
  );
}
