"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Check, ListFilter, Orbit, RotateCcw, RotateCw, Volume2, VolumeX, Play, Square } from "lucide-react";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

import { SpokenReading, SpokenText, useSpokenRun, useSpokenSegment } from "@/components/speech/Spoken";
import { useReadingDisplay } from "@/components/speech/Furigana";
import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useMenuKeys from "@/hooks/useMenuKeys";
import usePhonetics, { askForPhonetics } from "@/hooks/usePhonetics";
import { deviceTilt, onDeviceTilt, watchDeviceMotion } from "@/lib/home/deviceMotion";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { getLanguage, type LanguageCode, type SpeechTag } from "@/lib/languages";
import { saveReviewResult } from "@/lib/review/saveReviewResult";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { getSpoken, playSpoken, scopedSpokenKey, stopSpoken } from "@/lib/spokenWords";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import type { VocabularyCollection, VocabularyItem } from "@/lib/types/app";
import {
  BOOK_PAGES,
  BOOK_RADIUS,
  FRONT_BOARD,
  SEGMENTS,
  boardAt,
  bookKeyframes,
  cardColour,
  cardLayout,
  unbrokenEms,
  flashAt,
  openAt,
  openDelay,
  isDue,
  landingAt,
  nextOfKind,
  orderBook,
  pageAngle,
  pageBend,
  pageCast,
  pageGloss,
  pageLight,
  pageShade,
  pageTransform,
  poolAt,
  riffleSettleStep,
  runTransforms,
  type TransformJob,
  splitWord,
  wordSize,
  type BookOrder,
  type CardLayout,
} from "@/lib/vocabulary/cardBook";
import { getVocabularyCardSides, type VocabularyCardSide } from "@/lib/vocabulary/cardSides";
import { listCollections, readCollectionScope } from "@/lib/vocabulary/collections";
import type { ReviewGrade } from "@/types/vocabulary";

import BookWheel from "./BookWheel";
import styles from "./WordCardBook.module.css";

const CollectionPickerSheet = dynamic(() => import("./CollectionPickerSheet"), { ssr: false });

type TodayWordCopy = TranslationDictionary["home"]["todayWord"];
type VocabularyCopy = TranslationDictionary["vocabulary"];
type KindsCopy = TranslationDictionary["wordYumi"]["kinds"];

/* =========================================================
   The library's word cards, a fanned book (Chi, 2026-11-29)

   Every card is a page hung on one spine (lib/vocabulary/cardBook.ts):
   the current one lies flat, those to come fan out behind it, those
   turned stand open on the left. A finger turns them over the spine.

   The second pass (Chi: 可以做的更好), all of it Chi's choices:
   - the book comes together as the page arrives, its pages flying in
     from every side once the stones have landed;
   - paper that curls as it turns (three strips per page near the middle
     of the book), its shadow on the page under it and a sheen as it
     catches the light;
   - a book's body: hard covers, the stacked edges of the pages left on
     each side, a stitched spine and a ribbon;
   - a page that comes down rebounds a little, and the pages beside it
     shiver;
   - a thumb's riffle down the right edge, index tabs by kind, the whole
     book spread round its spine as a wheel (two fingers apart), and the
     order it is read in;
   - on a card's back, "again" and "got it", saved to the reviews; each
     word said as the book stops on it, if asked; a long press to put the
     card in a collection;
   - posters of five layouts, chosen by each word.

   How it stays smooth: the gesture is a native scroller's, so its
   momentum and its snap are the browser's own, and every page's turn,
   curl, shadow and sheen are scroll-driven animations on that scroller's
   timeline, run by the compositor with no script during a swipe. The book
   sits in a sticky stage inside the scroller, so a finger on a card
   scrolls it and a tap reaches it. Script runs when the deck settles, for
   the riffle and the wheel, for the sounds, and for the phone's tilt where
   the reader has allowed it. A browser without scroll-driven animations
   gets the same turn from a frame loop on scroll.
   ========================================================= */

const KEYFRAMES = bookKeyframes();
const ORDER_KEY = "word-book-order-v1";
const SPEAK_KEY = "word-book-speak-v1";
const LONG_PRESS_MS = 520;

function wrapIndex(index: number, count: number) {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

function scrollTimelines() {
  return typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("animation-timeline: scroll()");
}

/*
 * WebKit (Safari, and every browser on an iPhone) sorts the book's light
 * layers wrongly in its 3D. Each page's shadow, made a layer of its own (by
 * its animation or will-change), was drawn in front of the page being read:
 * the shadows of the pages still to come, four tenths dark and more each,
 * lay over its first strip (the other two strips are layers of their own
 * and sorted rightly), and over the page turned last. The page being read
 * came out most of the way dark while every shadow on it read 0 (Chi's
 * recording, iPhone, 2026-11-29; the same in Safari on a Mac, where hiding
 * only the other pages' shadows brought it back). There the lights
 * (shadow, light, band, sheen) are painted with their page, never layers of
 * their own: written from the scroll by script, with no will-change, and
 * only the turns and curls run on the timeline. GestureEvent is WebKit's own.
 */
function lightsByScript() {
  return scrollTimelines() && typeof window !== "undefined" && "GestureEvent" in window;
}

const subscribeNothing = () => () => undefined;
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/* A device's choice kept in localStorage, read without an effect. */
function storedChoice<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const listeners = new Set<() => void>();
  const read = (): T => {
    try {
      const value = window.localStorage.getItem(key) as T | null;
      return value && allowed.includes(value) ? value : fallback;
    } catch {
      return fallback;
    }
  };
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    read,
    server: () => fallback,
    write(value: T) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Private mode: the choice lasts for this page.
      }
      listeners.forEach((listener) => listener());
    },
  };
}
const ORDER = storedChoice<BookOrder>(ORDER_KEY, "newest", ["newest", "due", "oldest", "shuffle"]);
const SPEAK = storedChoice<"on" | "off">(SPEAK_KEY, "off", ["on", "off"]);

/* ---------------------------------------------------------------
   One card's two designs
   --------------------------------------------------------------- */

type Reading = { script: "zhuyin" | "pinyin" | "ipa"; text: string };

/*
 * Text that lights word by word as it is said (SpokenText, SpokenReading)
 * only where it can be said: the current card, in every one of its strips
 * (2026-12-01: only the first strip used to light, so the right 48% of a
 * card, a long word's end or a sentence's right half, never lit). Every
 * other page shows the same words plain. Each
 * spoken text subscribes to the interface language and to what is being
 * said, with effects of its own. When this was written it also read the
 * language cookie on every render, and three strips of nine pages of them
 * made a riffle's every page cost a tenth of a second on a slowed phone
 * (2026-11-29). PR #291 made that a read once per task, but a copy that
 * cannot be said still gains nothing from being spoken text.
 */
/*
 * The book's own scope for what it says (2026-12-01): a word said on a page
 * lights that page only, not the same word in the list below, which pulled
 * the screen down to it while the reader was turning pages.
 */
const BOOK = "word-book";

function Said({ text, lang, rich }: { text: string; lang: SpeechTag; rich: boolean }) {
  return rich ? <SpokenText text={text} lang={lang} scope={BOOK} /> : <>{text}</>;
}

/**
 * The split poster's word, set in parts for its layout: lit whole while it
 * is said, as a word on its own always is (it was plain text and never lit).
 */
function SaidParts({ text, lang, rich }: { text: string; lang: SpeechTag; rich: boolean }) {
  const segment = useSpokenSegment(rich ? scopedSpokenKey(BOOK, text, lang) : "");
  const lit = rich && segment !== null && segment >= 0;
  return (
    <>
      {splitWord(text).map((part, index) =>
        lit ? (
          <mark key={index} className="spoken-now" data-spoken-now="" aria-hidden="true">{part}</mark>
        ) : (
          <span key={index} aria-hidden="true">{part}</span>
        ),
      )}
    </>
  );
}

/** Plays a side's words as the book's own. */
function sayInBook(text: string, lang: SpeechTag) {
  const key = scopedSpokenKey(BOOK, text, lang);
  playSpoken({ text, lang, key, run: key });
}

/*
 * A side's sound (Chi, 2026-12-01: 發音設計做簡單一點): one round key, ▶ and
 * ■ while it plays, with the word's reading beside it as plain text that
 * lights as it is said. It used to be a framed box holding the language's
 * name and every reading, which read as three things in one button.
 */
function SoundKey({
  side,
  readings,
  interactive,
  focusable,
}: {
  side: VocabularyCardSide;
  readings: Reading[];
  interactive: boolean;
  focusable: boolean;
}) {
  const language = getLanguage(side.language);
  const rich = interactive && focusable;
  const run = scopedSpokenKey(BOOK, side.text, language.speechTag);
  const playing = useSpokenRun(run);
  return (
    <div className={styles.say}>
      <button
        type="button"
        disabled={!interactive}
        tabIndex={interactive && focusable ? 0 : -1}
        onClick={() => (getSpoken()?.run === run ? stopSpoken() : sayInBook(side.text, language.speechTag))}
        aria-label={`${language.endonym}: ${side.text}`}
        aria-pressed={playing}
        className={styles.sayKey}
      >
        {playing ? <Square size={12} strokeWidth={0} fill="currentColor" aria-hidden="true" /> : <Play size={14} strokeWidth={0} fill="currentColor" aria-hidden="true" />}
      </button>
      {readings.length ? (
        <span className={styles.sayReadings}>
          {readings.map((reading) => (
            <span
              key={`${reading.script}-${reading.text}`}
              className={`${styles.soundValue} ${reading.script === "zhuyin" ? "font-zhuyin" : "font-phonetic"}`}
              data-script={reading.script}
              lang={reading.script === "pinyin" ? "zh-Latn" : reading.script === "zhuyin" ? side.language : undefined}
            >
              {rich ? <SpokenReading reading={reading.text} text={side.text} lang={language.speechTag} scope={BOOK} /> : reading.text}
            </span>
          ))}
        </span>
      ) : null}
    </div>
  );
}

type CardView = {
  item: VocabularyItem;
  word: string;
  meaning: string;
  sides: ReturnType<typeof getVocabularyCardSides>;
  readings: { primary: Reading[]; secondary: Reading[] };
  status: string;
  kind: string;
  serial: string;
  layout: CardLayout;
  detailHref: string;
};

/** The word, as a poster (Chi, 2026-11-29: 海報式多版型). */
function FrontDesign({ view, interactive, focusable, rich }: { view: CardView; interactive: boolean; focusable: boolean; rich: boolean }) {
  const language = getLanguage(view.sides.primary.language);
  const size = wordSize(view.word);
  const room = { "--ems": unbrokenEms(view.word, view.layout).toFixed(2) } as CSSProperties;
  const spoken = <Said text={view.word} lang={language.speechTag} rich={rich} />;
  const key = view.sides.primary.text ? (
    <SoundKey side={view.sides.primary} readings={view.readings.primary} interactive={interactive} focusable={focusable} />
  ) : <span />;
  let body: ReactNode;
  switch (view.layout) {
    case "vertical":
      body = (
        <div className={styles.posterVertical}>
          <h3 className={styles.word} data-size={size} style={room} lang={view.sides.primary.language}>{spoken}</h3>
          <ul className={styles.posterNotes} aria-hidden="true">
            <li>{view.kind}</li>
            <li>{language.endonym}</li>
            <li>→ {view.serial.split(" / ")[0]}</li>
          </ul>
        </div>
      );
      break;
    case "split":
      body = (
        <div className={styles.posterSplit}>
          <span className={styles.rule} aria-hidden="true" />
          <h3 className={styles.word} data-size={size} style={room} lang={view.sides.primary.language} aria-label={view.word}>
            <SaidParts text={view.word} lang={language.speechTag} rich={rich} />
          </h3>
        </div>
      );
      break;
    case "grid":
      body = (
        <div className={styles.posterGrid}>
          <span className={styles.posterNumber} aria-hidden="true">{view.serial.split(" / ")[0]}</span>
          <div className={styles.posterBand}>
            <h3 className={styles.word} data-size={size} style={room} lang={view.sides.primary.language}>{spoken}</h3>
          </div>
          <span className={styles.posterKind} aria-hidden="true">{view.kind} ●</span>
        </div>
      );
      break;
    case "orbit":
      body = (
        <div className={styles.posterOrbit}>
          <span className={styles.posterDisc} aria-hidden="true" />
          <span className={styles.posterArrow} aria-hidden="true">{view.kind} ⟶</span>
          <h3 className={styles.word} data-size={size} style={room} lang={view.sides.primary.language}>{spoken}</h3>
        </div>
      );
      break;
    default:
      body = (
        <div className={styles.wordBlock}>
          <span className={styles.rule} aria-hidden="true" />
          <h3 className={styles.word} data-size={size} style={room} lang={view.sides.primary.language}>{spoken}</h3>
        </div>
      );
  }
  return (
    <div className={styles.design} data-layout={view.layout}>
      <div className={styles.grain} aria-hidden="true" />
      <header className={styles.top}>
        <span className={styles.status} data-status={view.item.status}>{view.status}</span>
        <span className={styles.serial}>{view.serial}</span>
      </header>
      <span className={styles.edgeLabel} aria-hidden="true">{language.endonym}</span>
      {body}
      <footer className={styles.bottom}>
        {key}
        <span className={styles.turnHint} aria-hidden="true"><RotateCw size={13} strokeWidth={2.2} /></span>
      </footer>
    </div>
  );
}

/*
 * A page far down either fan shows little more than its edge: its paper
 * and its word (or, turned, its meaning) are all that is drawn there, so a
 * page entering the window costs almost nothing.
 */
function GhostDesign({ view, back }: { view: CardView; back: boolean }) {
  const text = back ? view.meaning || view.word : view.word;
  return (
    <div className={styles.design} data-side={back ? "back" : undefined} data-ghost="">
      <div className={styles.wordBlock}>
        <span className={styles.rule} aria-hidden="true" />
        <p className={back ? styles.meaning : styles.word} data-size={wordSize(text)} style={{ "--ems": unbrokenEms(text).toFixed(2) } as CSSProperties} lang={back ? view.sides.secondary.language : view.sides.primary.language}>{text}</p>
      </div>
    </div>
  );
}

type GradeState = { id: string; state: "saving" | "saved" | "failed"; grade?: ReviewGrade } | null;

/** The meaning and its example; on the book, "again" and "got it". */
function BackDesign({
  view,
  interactive,
  focusable,
  rich,
  copy,
  onGrade,
  grade,
}: {
  view: CardView;
  interactive: boolean;
  focusable: boolean;
  rich: boolean;
  copy: TodayWordCopy;
  onGrade?: (grade: ReviewGrade) => void;
  grade: GradeState;
}) {
  const language = getLanguage(view.sides.primary.language);
  const mine = grade && grade.id === view.item.id ? grade : null;
  return (
    <div className={styles.design} data-side="back">
      <div className={styles.grain} aria-hidden="true" />
      <header className={styles.top}>
        <span className={styles.status}>{copy.meaning}</span>
        <span className={styles.serial} lang={view.sides.primary.language}>{view.word}</span>
      </header>
      <div className={styles.meaningBlock}>
        {view.meaning ? (
          <p className={styles.meaning} data-size={wordSize(view.meaning)} style={{ "--ems": unbrokenEms(view.meaning).toFixed(2) } as CSSProperties} lang={view.sides.secondary.language}>
            <Said text={view.meaning} lang={getLanguage(view.sides.secondary.language).speechTag} rich={rich} />
          </p>
        ) : null}
        {view.sides.primary.example ? (
          <figure className={styles.example}>
            <figcaption className={styles.exampleLabel}>{copy.example}</figcaption>
            <blockquote lang={view.sides.primary.language}>
              <Said text={view.sides.primary.example} lang={language.speechTag} rich={rich} />
            </blockquote>
            {view.sides.secondary.example ? (
              <p lang={view.sides.secondary.language}>
                <Said text={view.sides.secondary.example} lang={getLanguage(view.sides.secondary.language).speechTag} rich={rich} />
              </p>
            ) : null}
          </figure>
        ) : null}
      </div>
      {onGrade ? (
        <div className={styles.grades}>
          <button type="button" className={styles.grade} data-grade="again" disabled={!interactive || mine?.state === "saving"} tabIndex={interactive && focusable ? 0 : -1} onClick={() => onGrade("again")}>
            <RotateCcw size={13} aria-hidden="true" /> {copy.gradeAgain}
          </button>
          <button type="button" className={styles.grade} data-grade="good" disabled={!interactive || mine?.state === "saving"} tabIndex={interactive && focusable ? 0 : -1} onClick={() => onGrade("good")}>
            <Check size={13} aria-hidden="true" /> {copy.gradeGood}
          </button>
        </div>
      ) : null}
      <footer className={styles.bottom}>
        {view.meaning ? <SoundKey side={view.sides.secondary} readings={view.readings.secondary} interactive={interactive} focusable={focusable} /> : <span />}
        {interactive ? (
          <Link href={view.detailHref} className={styles.open} aria-label={copy.continueLearning} title={copy.continueLearning} tabIndex={focusable ? 0 : -1}>
            <BookOpen size={14} />
          </Link>
        ) : null}
      </footer>
      {mine?.state === "saved" ? (
        <span className={styles.stamp} data-grade={mine.grade} aria-hidden="true">{mine.grade === "again" ? copy.gradeAgain : copy.gradeGood}</span>
      ) : null}
      {mine?.state === "failed" ? <p className={styles.gradeError} role="alert">{copy.gradeFailed}</p> : null}
    </div>
  );
}

/* ---------------------------------------------------------------
   One page: its strips, each showing its slice of both designs
   --------------------------------------------------------------- */

/** A strip's face, showing the part [start, end) of a design (the back's mirrored). */
function Slice({ start, end, back, children, primary }: {
  start: number;
  end: number;
  back: boolean;
  children: ReactNode;
  primary: boolean;
}) {
  const from = back ? 1 - end : start;
  return (
    <div className={styles.face} data-face={back ? "back" : "front"} aria-hidden={primary ? undefined : true}>
      <div className={styles.slice} style={{ left: `calc(var(--page-w) * ${(-from).toFixed(4)})` }}>
        {children}
        {/* The stage light on this page (pageLight), page-wide in the slice so
            it runs whole across the strips; its glint moves with the phone. */}
        <span className={styles.lit} aria-hidden="true"><span className={styles.glint} /></span>
      </div>
      <span className={styles.shade} aria-hidden="true" />
      {!back && start === 0 ? <span className={styles.cast} aria-hidden="true" /> : null}
      <span className={styles.gloss} aria-hidden="true" />
    </div>
  );
}

export const BookWordCard = memo(function BookWordCard({
  item,
  index,
  total,
  interactive,
  flipped,
  curls = false,
  ghost = false,
  copy,
  vocabularyCopy,
  kinds,
  learningLanguage,
  supportLanguage,
  onGrade,
  grade = null,
}: {
  item: VocabularyItem;
  index: number;
  total: number;
  interactive: boolean;
  flipped: boolean;
  /**
   * Turned as paper, in three strips: in the book, the current page and the
   * one before it, the two a swipe turns. Its turn, curl, shadow and sheen
   * are named by its place in the window on the page around it
   * (--page-shade and the rest), not here, so a page that keeps its look as
   * the window moves past it is not drawn again.
   */
  curls?: boolean;
  /** Far down a fan: its paper and its word only (GhostDesign). */
  ghost?: boolean;
  copy: TodayWordCopy;
  vocabularyCopy: VocabularyCopy;
  kinds?: KindsCopy;
  learningLanguage: LanguageCode;
  supportLanguage: LanguageCode;
  onGrade?: (grade: ReviewGrade) => void;
  grade?: GradeState;
}) {
  const sides = getVocabularyCardSides(item, learningLanguage, supportLanguage);
  const phoneticsFor = usePhonetics([
    { text: sides.primary.text, language: sides.primary.language },
    { text: sides.secondary.text, language: sides.secondary.language },
  ]);
  /* Chinese readings as Settings' 讀音顯示 has them (zhuyin, pinyin). */
  const display = useReadingDisplay();
  const readingsOf = (side: VocabularyCardSide): Reading[] => {
    const phonetics = phoneticsFor({ text: side.text, language: side.language });
    return ([
      ["zhuyin", display.zhuyin ? phonetics?.zhuyin : undefined],
      ["pinyin", display.pinyin ? phonetics?.pinyin : undefined],
      ["ipa", phonetics?.ipa],
    ] as const).flatMap(([script, text]) => (text ? [{ script, text }] : []));
  };
  const word = sides.primary.text || item.word?.trim() || copy.untitledWord;
  const view: CardView = {
    item,
    word,
    meaning: sides.secondary.text,
    sides,
    readings: { primary: readingsOf(sides.primary), secondary: readingsOf(sides.secondary) },
    status:
      item.status === "new"
        ? vocabularyCopy.detail.levels.new
        : item.status === "learning"
          ? vocabularyCopy.detail.levels.learning
          : vocabularyCopy.detail.levels.mastered,
    kind: kinds?.[(item.category ?? "other") as keyof KindsCopy] ?? "",
    serial: `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
    layout: cardLayout(item.id, word),
    detailHref:
      `/vocabulary?widgetAction=open-word&widgetWordId=${encodeURIComponent(item.id)}`
      + `&widgetNonce=book-${encodeURIComponent(item.id)}`,
  };
  const colour = cardColour(item.category, item.id);
  const frontLive = interactive && !flipped;
  const backLive = interactive && flipped;
  const front = (focusable: boolean) => ghost
    ? <GhostDesign view={view} back={false} />
    : <FrontDesign view={view} interactive={frontLive} focusable={focusable} rich={interactive} />;
  const back = (focusable: boolean) => ghost
    ? <GhostDesign view={view} back />
    : <BackDesign view={view} interactive={backLive} focusable={focusable} rich={interactive} copy={copy} onGrade={onGrade} grade={grade} />;

  /* The strips, nested so each turns on the one before it. */
  const strips: readonly number[] = curls ? SEGMENTS : [1];
  const bounds = strips.map((_, level) => {
    const start = strips.slice(0, level).reduce((sum, width) => sum + width, 0);
    return { start, end: start + strips[level] };
  });
  const strip = (level: number): ReactNode => {
    const { start, end } = bounds[level];
    const primary = level === 0;
    const width = strips[level] / (level === 0 ? 1 : strips[level - 1]);
    return (
      <div
        className={styles.strip}
        data-strip={level}
        data-first={level === 0 ? "" : undefined}
        data-last={level === strips.length - 1 ? "" : undefined}
        style={{ width: `${(width * 100).toFixed(3)}%`, left: level === 0 ? 0 : "100%" }}
      >
        <Slice start={start} end={end} back={false} primary={primary}>{front(primary)}</Slice>
        <Slice start={start} end={end} back primary={primary}>{back(primary)}</Slice>
        {level + 1 < strips.length ? strip(level + 1) : null}
      </div>
    );
  };

  return (
    <div className={styles.leaf} data-flipped={flipped ? "true" : "false"} style={{ "--paper": colour.paper, "--ink": colour.ink, "--accent": colour.accent } as CSSProperties}>
      {strip(0)}
    </div>
  );
});

/* ---------------------------------------------------------------
   The book
   --------------------------------------------------------------- */

/*
 * Each page's shadow, light, band and sheen for a position of the deck. A
 * value is written only when it has moved by a fiftieth, so the far pages,
 * whose shadow hardly moves in a turn, are not drawn again every frame (in
 * WebKit these layers are painted with their page; see lightsByScript).
 */
const writtenOpacity = new WeakMap<HTMLElement, string>();
function writeOpacity(element: HTMLElement, value: number) {
  const next = (Math.round(value * 50) / 50).toFixed(2);
  // The style reads back normalised ("0.4"), so the last write is remembered as written.
  if (writtenOpacity.get(element) === next && element.style.opacity !== "") return;
  writtenOpacity.set(element, next);
  element.style.opacity = next;
}

function drawLights(pages: Array<HTMLDivElement | null>, position: number) {
  pages.forEach((page, k) => {
    if (!page) return;
    const a = k - position;
    page.querySelectorAll<HTMLElement>(`.${styles.shade}`).forEach((shade) => writeOpacity(shade, pageShade(a)));
    page.querySelectorAll<HTMLElement>(`.${styles.gloss}`).forEach((gloss) => writeOpacity(gloss, pageGloss(a)));
    page.querySelectorAll<HTMLElement>(`.${styles.lit}`).forEach((lit) => writeOpacity(lit, pageLight(a)));
    page.querySelectorAll<HTMLElement>(`.${styles.cast}`).forEach((cast) => writeOpacity(cast, pageCast(a)));
  });
}

/* All of the book for a position of the deck, where the timeline cannot draw it. */
function drawPages(pages: Array<HTMLDivElement | null>, ground: HTMLElement | null, position: number) {
  drawLights(pages, position);
  pages.forEach((page, k) => {
    if (!page) return;
    const a = k - position;
    page.style.transform = pageTransform(a);
    const [first, second] = pageBend(a);
    page.querySelectorAll<HTMLElement>(`[data-strip="1"]`).forEach((strip) => { strip.style.transform = `rotateY(${first.toFixed(2)}deg)`; });
    page.querySelectorAll<HTMLElement>(`[data-strip="2"]`).forEach((strip) => { strip.style.transform = `rotateY(${second.toFixed(2)}deg)`; });
  });
  if (ground) {
    const { scaleX, scaleY } = poolAt(position);
    ground.style.transform = `scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
  }
}

/** How long the page is still before the shut book on it opens. */
const STILL_MS = 140;
/** About how long the library's own arrival is (BookOpenStage): no page of a book nobody has reached is drawn meanwhile. */
const ARRIVING_MS = 1_100;
/** Between two pages drawn in the shut book: unhurried, or with its reader waiting for it to open. */
const PAGE_EVERY_MS = 120;
const PAGE_SOON_MS = 16;
/** A page's turn to be drawn: the one the book opens on, then outward. */
const turnToBeDrawn = (k: number) => 2 * Math.abs(k - BOOK_RADIUS) - (k < BOOK_RADIUS ? 1 : 0);

/** Where the page's arrival is: the stones' stage, while it still holds the page. */
function arrivalStage(element: HTMLElement | null) {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    if (node.hasAttribute("data-stones")) return node;
  }
  return null;
}

export default function WordCardBook({
  items: given,
  copy,
  vocabularyCopy,
  kinds,
  learningLanguage,
  supportLanguage,
  onItemUpdate,
}: {
  items: VocabularyItem[];
  copy: TodayWordCopy;
  vocabularyCopy: VocabularyCopy;
  kinds?: KindsCopy;
  learningLanguage: LanguageCode;
  supportLanguage: LanguageCode;
  /** A word reviewed from the book's back (its new schedule). */
  onItemUpdate?: (item: VocabularyItem) => void;
}) {
  const vocabulary = useOptionalVocabulary();
  const bookRef = useRef<HTMLElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLSpanElement>(null);
  const groundRef = useRef<HTMLSpanElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<Array<HTMLDivElement | null>>([]);
  const lastRound = useRef(BOOK_RADIUS);
  const riffling = useRef(false);
  const landing = useRef<{ forward: boolean } | null>(null);
  /* The settle or the arrival running now, to be stopped by the next. */
  const stopSettle = useRef<(() => void) | null>(null);
  const press = useRef<{ x: number; y: number; at: number; timer: number; long: boolean; id: number } | null>(null);
  const pinch = useRef<{ distance: number } | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  /*
   * A page is cut into strips for its curl only while the book is turning
   * (2026-12-01). Always cut, every key and grade on the page was three
   * buttons, one per strip, with seams where the strips met ("三個按點"),
   * and only the first strip's words lit.
   */
  const [turning, setTurning] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [grade, setGrade] = useState<GradeState>(null);
  const [wheel, setWheel] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useMenuKeys(menuRef, menu, () => setMenu(false));
  const [collections, setCollections] = useState<VocabularyCollection[] | null>(null);
  const [collection, setCollection] = useState<{ id: string; name: string; emoji: string; ids: Set<string> } | null>(null);
  const [collecting, setCollecting] = useState<VocabularyItem | null>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 1e6));
  const [now] = useState(() => Date.now());
  const order = useSyncExternalStore(ORDER.subscribe, ORDER.read, ORDER.server);
  const speakOn = useSyncExternalStore(SPEAK.subscribe, SPEAK.read, SPEAK.server) === "on";
  const timelines = useSyncExternalStore(subscribeNothing, scrollTimelines, () => false);
  const scriptLights = useSyncExternalStore(subscribeNothing, lightsByScript, () => false);

  const items = useMemo(() => {
    const inCollection = collection ? given.filter((item) => collection.ids.has(item.id)) : given;
    return orderBook(inCollection, order, now, seed);
  }, [given, collection, order, now, seed]);
  const count = items.length;
  const current = count ? items[wrapIndex(activeIndex, count)] : null;

  const pages = useMemo(
    () => Array.from({ length: BOOK_PAGES }, (_, k) => {
      /* Keyed by its place in the whole deck, so a page keeps its element
         (and its drawn card) as the window moves past it. */
      const at = activeIndex + k - BOOK_RADIUS;
      const index = wrapIndex(at, count);
      return { k, at, index, item: items[index] };
    }),
    [items, activeIndex, count],
  );
  /* What is left each side, for the thickness of the pages' edges. */
  const ahead = Math.max(0, count - 1 - wrapIndex(activeIndex, count));
  const behind = wrapIndex(activeIndex, count);

  const slotWidth = () => scrollerRef.current?.clientWidth ?? 0;

  /* The middle slot under the snap point, in the same paint as the window
     re-pointed at the new words. Not while a riffle moves it itself. */
  useIsomorphicLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || count === 0 || riffling.current) return;
    const centre = () => {
      const width = slotWidth();
      if (!width) return false;
      lastRound.current = BOOK_RADIUS;
      scroller.scrollLeft = width * BOOK_RADIUS;
      if (!timelines) drawPages(pagesRef.current, groundRef.current, BOOK_RADIUS);
      else if (scriptLights) drawLights(pagesRef.current, BOOK_RADIUS);
      return true;
    };
    if (centre()) return;
    const frame = requestAnimationFrame(centre);
    return () => cancelAnimationFrame(frame);
  }, [activeIndex, count, timelines, scriptLights, wheel]);

  /* A page come down: it rebounds off the stack, the pages beside it shiver
     (Chi: 落定彈性＋餘波). Inside each page's place, so the turn is untouched. */
  useEffect(() => {
    const landed = landing.current;
    landing.current = null;
    if (!landed) return;
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const turned = landed.forward ? BOOK_RADIUS - 1 : BOOK_RADIUS;
      const jobs: TransformJob[] = [];
      pagesRef.current.forEach((page, k) => {
        const wobble = page?.querySelector<HTMLElement>(`.${styles.wobble}`);
        const offset = k - turned;
        if (!wobble || Math.abs(offset) > 2) return;
        jobs.push({
          element: wobble,
          delay: Math.abs(offset) * 40,
          duration: offset === 0 ? 680 : 560,
          at: (t) => landingAt(offset, landed.forward, t),
        });
      });
      /* The light catches the page come to rest in it (Chi: 落定時光一亮). */
      if (flashRef.current) {
        jobs.push({ element: flashRef.current, property: "opacity", delay: 30, duration: 620, at: (t) => flashAt(t).toFixed(3) });
      }
      stopSettle.current?.();
      stopSettle.current = runTransforms(jobs);
    }
    /* Each word said as the book stops on it, if asked (Chi: 停下自動唸). */
    if (speakOn && current) {
      const sides = getVocabularyCardSides(current, learningLanguage, supportLanguage);
      if (sides.primary.text) sayInBook(sides.primary.text, getLanguage(sides.primary.language).speechTag);
    }
    // Once per page come to rest: what it reads of the rest is as it stands then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  /* Where the deck comes to rest, and its sound as each page goes over. */
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || count === 0 || wheel) return;
    let settleTimer = 0;
    let frame = 0;
    let lastAt = performance.now();
    let lastPosition = BOOK_RADIUS;
    const hasScrollEnd: boolean = "onscrollend" in window;

    let turningTimer = 0;
    const rest = () => {
      window.clearTimeout(turningTimer);
      setTurning(false);
    };
    const settle = () => {
      // Snapped to a page: flat again, whole again.
      turningTimer = window.setTimeout(rest, 60);
      if (riffling.current) return;
      const width = slotWidth();
      if (!width) return;
      const moved = Math.round(scroller.scrollLeft / width) - BOOK_RADIUS;
      if (moved === 0) return;
      landing.current = { forward: moved > 0 };
      setFlipped(false);
      setGrade(null);
      setActiveIndex((index) => wrapIndex(index + moved, count));
    };
    const onScroll = () => {
      setTurning(true);
      window.clearTimeout(turningTimer);
      // A browser without scrollend, or a scroll that never settles on a page.
      turningTimer = window.setTimeout(rest, 400);
      const width = slotWidth();
      if (!width) return;
      const position = scroller.scrollLeft / width;
      const time = performance.now();
      const round = Math.round(position);
      if (round !== lastRound.current && !riffling.current) {
        lastRound.current = round;
        const speed = Math.abs(position - lastPosition) / Math.max(8, time - lastAt);
        interfaceSounds.leaf(Math.min(1, 0.35 + speed * 30));
      }
      lastAt = time;
      lastPosition = position;
      if (!timelines && !frame && !riffling.current) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          drawPages(pagesRef.current, groundRef.current, scroller.scrollLeft / Math.max(1, slotWidth()));
        });
      }
      /* In the same frame as the scroll the turns follow, so a page and its light move together. */
      if (scriptLights && !riffling.current) drawLights(pagesRef.current, position);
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
      window.clearTimeout(turningTimer);
      cancelAnimationFrame(frame);
    };
  }, [count, timelines, scriptLights, wheel]);

  /* The book lies shut until the page has arrived and it is seen; then it
     opens (Chi, 2026-12-01: 書本翻開): the front board and the left-hand
     pages turned over the spine one after another, the current page
     uncovered last (openAt).

     It opens once the page is still. The library is longer than a phone,
     so the book was reached by scrolling: its nine pages were hidden till a
     third of it was in view, then drawn and turned all in that moment,
     under the finger still moving the page, which stopped for up to four
     tenths of a second on a slow phone (2026-12-31). Shut, it is drawn long
     before it is reached, and moves with the page like everything else.

     Drawn a page at a time: nine in one go were half of what held the library
     as it came in, for a book mostly below the foot of the screen (Chi,
     2027-01-01: 檢查卡頓的原因). The one it opens on comes with the page; the
     others, out of sight under the front board, once the library has arrived
     and while nobody is scrolling, or at once if it is to open. Their
     readings are asked for together, as they always were. */
  const [assembling, setAssembling] = useState(true);
  const [drawn, setDrawn] = useState(1);
  useEffect(() => {
    askForPhonetics(pages.flatMap(({ item }) => {
      if (!item) return [];
      const { primary, secondary } = getVocabularyCardSides(item, learningLanguage, supportLanguage);
      return [{ text: primary.text, language: primary.language }, { text: secondary.text, language: secondary.language }];
    }));
  }, [pages, learningLanguage, supportLanguage]);
  /* A page drawn after the book was set out takes its turn, its shade and its
     light then, where a script gives them: it came in lit like the one read. */
  useIsomorphicLayoutEffect(() => {
    if (count === 0 || riffling.current) return;
    const width = slotWidth();
    const position = width ? (scrollerRef.current?.scrollLeft ?? 0) / width : BOOK_RADIUS;
    if (!timelines) drawPages(pagesRef.current, groundRef.current, position);
    else if (scriptLights) drawLights(pagesRef.current, position);
  }, [drawn, assembling, count, timelines, scriptLights]);
  useIsomorphicLayoutEffect(() => {
    const book = bookRef.current;
    if (!book) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined" || typeof book.animate !== "function") {
      setAssembling(false);
      return;
    }
    let cancelled = false;
    let seen = false;
    let still = 0;
    let patience = 0;
    let observer: IntersectionObserver | null = null;
    let watcher: MutationObserver | null = null;
    /* The pages drawn, the timer of the next, and whether the book waits for the last to open. */
    let count = 1;
    let next = 0;
    let wanted = false;
    let arrived = 0;
    const drawNext = () => {
      if (count < BOOK_PAGES) setDrawn(count += 1);
      if (count < BOOK_PAGES) drawOn();
      // A frame for the last one, and it opens.
      else if (wanted) next = window.setTimeout(open, PAGE_SOON_MS);
    };
    const drawOn = () => {
      window.clearTimeout(next);
      next = window.setTimeout(drawNext, wanted ? PAGE_SOON_MS : Math.max(PAGE_EVERY_MS, arrived + ARRIVING_MS - performance.now()));
    };
    const open = () => {
      if (cancelled) return;
      if (count < BOOK_PAGES) {
        wanted = true;
        drawOn();
        return;
      }
      stopWaiting();
      const jobs: TransformJob[] = [];
      if (boardRef.current) jobs.push({ element: boardRef.current, delay: 0, duration: 640, at: boardAt });
      pagesRef.current.forEach((page, k) => {
        const wobble = page?.querySelector<HTMLElement>(`.${styles.wobble}`);
        if (wobble) jobs.push({
          element: wobble,
          delay: openDelay(k),
          duration: k < BOOK_RADIUS ? 560 : 420,
          at: (t) => openAt(k, t),
        });
      });
      flushSync(() => setAssembling(false));
      // Shut still as it is first drawn: the jobs write where each page starts at once.
      stopSettle.current = runTransforms(jobs);
      // A leaf for each page turned over the spine.
      Array.from({ length: BOOK_RADIUS }, (_, n) => n).forEach((n) => window.setTimeout(() => interfaceSounds.leaf(0.5 - n * 0.06), openDelay(n) + 260));
    };
    const whenStill = () => {
      window.clearTimeout(still);
      window.clearTimeout(next);
      wanted = false;
      still = window.setTimeout(() => (seen ? open() : drawOn()), STILL_MS);
    };
    /* Any scroller's scroll but the book's own, which is a page being turned. */
    const onScroll = (event: Event) => { if (event.target !== scrollerRef.current) whenStill(); };
    const whenSeen = () => {
      window.clearTimeout(patience);
      watcher?.disconnect();
      if (cancelled || observer) return;
      arrived = performance.now();
      observer = new IntersectionObserver((entries) => {
        seen = entries[entries.length - 1].isIntersecting;
        whenStill();
      }, { threshold: 0.3 });
      observer.observe(book);
      document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    };
    // An arrival that never says it is over is waited for no longer than this.
    patience = window.setTimeout(whenSeen, 9000);
    const stopWaiting = () => {
      window.clearTimeout(patience);
      window.clearTimeout(still);
      window.clearTimeout(next);
      observer?.disconnect();
      watcher?.disconnect();
      document.removeEventListener("scroll", onScroll, true);
    };
    const stage = arrivalStage(book);
    if (stage) {
      watcher = new MutationObserver(() => {
        if (!stage.hasAttribute("data-stones")) whenSeen();
      });
      watcher.observe(stage, { attributes: true, attributeFilter: ["data-stones"] });
    } else {
      whenSeen();
    }
    return () => {
      cancelled = true;
      stopWaiting();
    };
  }, []);

  /* The phone's tilt turns the whole book a little (Chi: 手機傾斜微轉), where
     the reader has let the app feel it (Settings; never asked from here).
     It runs only while there is somewhere to go: a reading that has moved
     away from where the book leans, or a new page under the light. Settled,
     it asks for no frames until the next reading (2026-12-04: it used to
     ask every frame, motion on or off, and the library never rested). */
  useEffect(() => {
    const tilt = tiltRef.current;
    if (!tilt || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const stopWatching = watchDeviceMotion();
    let frame = 0;
    let x = 0;
    let y = 0;
    let visible = true;
    /* The light stays where it is, so as the book tilts its glint slides
       the other way across the page in the light (Chi: 傾斜時反光移動). */
    let glintPage: HTMLDivElement | null = null;
    /** Below this the lean has arrived: a frame's step would be under 0.0015. */
    const ARRIVED = 0.0015 / 0.12;
    const restless = () =>
      Math.abs(deviceTilt.x - x) + Math.abs(deviceTilt.y - y) >= ARRIVED ||
      (pagesRef.current[BOOK_RADIUS] ?? null) !== glintPage;
    const loop = () => {
      frame = 0;
      if (!visible || !deviceTilt.live) return;
      const nx = x + (deviceTilt.x - x) * 0.12;
      const ny = y + (deviceTilt.y - y) * 0.12;
      const moved = Math.abs(nx - x) + Math.abs(ny - y) >= 0.0015;
      const page = pagesRef.current[BOOK_RADIUS] ?? null;
      if (!moved && page === glintPage) return;
      if (moved) {
        x = nx;
        y = ny;
        tilt.style.transform = `rotateX(${(11 - y * 7).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`;
      }
      if (page !== glintPage) bookRef.current?.setAttribute("data-tilting", "");
      glintPage = page;
      const glint = `translate3d(${(-x * 42).toFixed(1)}px, ${(-y * 30).toFixed(1)}px, 0)`;
      page?.querySelectorAll<HTMLElement>(`.${styles.glint}`).forEach((element) => { element.style.transform = glint; });
      frame = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (!frame && visible && deviceTilt.live && restless()) frame = requestAnimationFrame(loop);
    };
    const observer = typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver((entries) => {
          visible = entries.some((entry) => entry.isIntersecting);
          wake();
        });
    observer?.observe(tilt);
    const stopListening = onDeviceTilt(wake);
    wake();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      stopListening();
      stopWatching();
    };
  }, [wheel]);

  useEffect(() => () => {
    stopSpoken();
    stopSettle.current?.();
  }, []);

  /* While the card shows its back, an up or down swipe is a grade, so the
     page under it does not scroll with it. */
  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.style.touchAction = flipped ? "pan-x" : "";
  }, [flipped]);

  const step = (direction: -1 | 1) => {
    const scroller = scrollerRef.current;
    const width = slotWidth();
    if (!scroller || !width) return;
    scroller.scrollBy({ left: direction * width, behavior: "smooth" });
  };

  /* ---------------------------------------------- the thumb's riffle
     (Chi: 拇指快速翻閱): held on the right edge and drawn down, pages flick
     past as fast as the thumb is drawn; let go, and the book stops on the
     nearest. The riffle is its own light stack of pages, laid out once as
     it starts (the words either side, each its paper and word) and moved
     on the page's frames by one transform per page near where it is: no
     page is drawn again and the book's window does not move until the
     thumb lets go, when the book opens where the riffle stopped. A tab
     further than three pages away is riffled to the same way. */
  const RIFFLE_REACH = Math.min(30, Math.max(0, count - 1));
  const [riffleAt, setRiffleAt] = useState<number | null>(null);
  const riffle = useRef<{ y: number; speed: number; position: number; last: number; frame: number; target: number | null; sound: number } | null>(null);
  const riffleStackRef = useRef<HTMLDivElement>(null);
  const drawRiffle = (position: number) => {
    const stack = riffleStackRef.current;
    if (!stack) return;
    for (const child of Array.from(stack.children) as HTMLElement[]) {
      const offset = Number(child.dataset.offset);
      const a = offset - position;
      if (a > BOOK_RADIUS + 0.5 || a < -(BOOK_RADIUS + 1.5)) {
        if (child.style.visibility !== "hidden") child.style.visibility = "hidden";
        continue;
      }
      if (child.style.visibility === "hidden") child.style.visibility = "";
      child.style.transform = pageTransform(a);
      const shade = pageShade(a).toFixed(3);
      for (const face of Array.from(child.children) as HTMLElement[]) {
        const overlay = face.lastElementChild as HTMLElement | null;
        if (overlay) overlay.style.opacity = shade;
      }
    }
  };
  const endRiffle = (landed: number) => {
    const state = riffle.current;
    if (state) cancelAnimationFrame(state.frame);
    riffle.current = null;
    riffling.current = false;
    // The book opens where the riffle stopped, in the same frame the riffle goes.
    flushSync(() => {
      if (landed !== 0) {
        landing.current = { forward: landed > 0 };
        setActiveIndex((index) => wrapIndex(index + landed, count));
      }
      setRiffleAt(null);
    });
  };
  const startRiffle = (y: number, target: number | null = null) => {
    if (count < 2 || riffle.current) return;
    riffling.current = true;
    flushSync(() => {
      setFlipped(false);
      setRiffleAt(wrapIndex(activeIndex, count));
    });
    drawRiffle(0);
    const state = { y, speed: 0, position: 0, last: performance.now(), frame: 0, target, sound: 0 };
    riffle.current = state;
    const loop = (time: number) => {
      const live = riffle.current;
      if (!live) return;
      const dt = Math.min(0.05, (time - live.last) / 1000);
      live.last = time;
      if (live.target !== null) {
        const step = riffleSettleStep(live.position, live.target, dt);
        if (step.landed) {
          drawRiffle(live.target);
          endRiffle(Math.round(live.target));
          return;
        }
        live.speed = step.speed;
      }
      const before = live.position;
      live.position = Math.max(-RIFFLE_REACH, Math.min(RIFFLE_REACH, live.position + live.speed * dt));
      if (Math.round(live.position) !== Math.round(before) && time - live.sound > 40) {
        live.sound = time;
        interfaceSounds.leaf(0.45 + Math.min(0.4, Math.abs(live.speed) / 30));
      }
      drawRiffle(live.position);
      live.frame = requestAnimationFrame(loop);
    };
    state.frame = requestAnimationFrame(loop);
  };
  /* Let go: it settles on the nearest page, the way it was going. */
  const releaseRiffle = () => {
    const state = riffle.current;
    if (!state || state.target !== null) return;
    const ahead = state.position + Math.sign(state.speed) * Math.min(0.45, Math.abs(state.speed) * 0.03);
    state.target = Math.max(-RIFFLE_REACH, Math.min(RIFFLE_REACH, Math.round(ahead)));
  };
  const onGripDown = (event: ReactPointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    startRiffle(event.clientY);
  };
  const onGripMove = (event: ReactPointerEvent) => {
    const state = riffle.current;
    if (!state || state.target !== null) return;
    state.speed = Math.max(-16, Math.min(16, (event.clientY - state.y) / 12));
  };
  const onGripUp = () => releaseRiffle();
  const riffleStack = riffleAt === null ? null : Array.from({ length: RIFFLE_REACH * 2 + 1 }, (_, n) => {
    const offset = n - RIFFLE_REACH;
    const index = wrapIndex(riffleAt + offset, count);
    return { offset, item: items[index] };
  });

  /* The index tabs (Chi: 側邊索引標籤): the next word of a kind, or the next one due. */
  const jumpTo = (index: number | null) => {
    if (index === null || count < 2) return;
    let delta = index - wrapIndex(activeIndex, count);
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;
    if (delta === 0) return;
    const scroller = scrollerRef.current;
    const width = slotWidth();
    if (!scroller || !width) return;
    interfaceSounds.tap();
    if (Math.abs(delta) <= 3) {
      scroller.scrollTo({ left: (BOOK_RADIUS + delta) * width, behavior: "smooth" });
      return;
    }
    startRiffle(0, Math.max(-RIFFLE_REACH, Math.min(RIFFLE_REACH, delta)));
  };
  const kindsPresent = useMemo(() => {
    const seen = new Set(items.map((item) => item.category ?? "other"));
    return (["people", "objects", "actions", "other"] as const).filter((kind) => seen.has(kind));
  }, [items]);
  const anyDue = useMemo(() => items.some((item) => isDue(item, now)), [items, now]);

  /* A grade from the back, saved as the review page saves it; then on to the next page. */
  const gradeCurrent = async (value: ReviewGrade) => {
    if (!current || grade?.state === "saving") return;
    const item = current;
    setGrade({ id: item.id, state: "saving", grade: value });
    try {
      const update = await saveReviewResult(item, value);
      const next = { ...item, ...update } as VocabularyItem;
      onItemUpdate?.(next);
      vocabulary?.updateItem(next);
      if (update.status === "mastered" && item.status !== "mastered") interfaceSounds.reward();
      else interfaceSounds.capsule();
      setGrade({ id: item.id, state: "saved", grade: value });
      window.setTimeout(() => {
        setFlipped(false);
        window.setTimeout(() => step(1), 260);
      }, 620);
    } catch (error) {
      console.error(error);
      setGrade({ id: item.id, state: "failed", grade: value });
    }
  };

  /* --------------------------------------------- touches on the card */
  const onCardPointerDown = (event: ReactPointerEvent) => {
    if ((event.target as HTMLElement).closest("button, a")) return;
    const id = event.pointerId;
    const timer = window.setTimeout(() => {
      // Held still: into a collection (Chi: 長按加入收藏夾).
      if (!press.current || press.current.id !== id || !current) return;
      press.current.long = true;
      interfaceSounds.tap();
      setCollecting(current);
    }, LONG_PRESS_MS);
    press.current = { x: event.clientX, y: event.clientY, at: performance.now(), timer, long: false, id };
  };
  const onCardPointerMove = (event: ReactPointerEvent) => {
    const state = press.current;
    if (!state || state.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - state.x, event.clientY - state.y) > 10) window.clearTimeout(state.timer);
  };
  const onCardPointerUp = (event: ReactPointerEvent) => {
    const state = press.current;
    press.current = null;
    if (!state || state.id !== event.pointerId) return;
    window.clearTimeout(state.timer);
    if (state.long) return;
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    // On its back, a swipe up is "got it", down is "again" (Chi: 翻背面後自評).
    if (flipped && Math.abs(dy) > 56 && Math.abs(dy) > Math.abs(dx) * 1.4) {
      void gradeCurrent(dy < 0 ? "good" : "again");
      return;
    }
    if (Math.hypot(dx, dy) > 10 || (event.target as HTMLElement).closest("button, a")) return;
    interfaceSounds.page();
    setFlipped((value) => !value);
  };

  /* Two fingers drawn apart spread the book into its wheel (Chi: 雙指展開 360° 卡片輪). */
  const onTouchStart = (event: React.TouchEvent) => {
    if (event.touches.length !== 2) return;
    const [a, b] = [event.touches[0], event.touches[1]];
    pinch.current = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
  };
  const onTouchMove = (event: React.TouchEvent) => {
    if (!pinch.current || event.touches.length !== 2) return;
    const [a, b] = [event.touches[0], event.touches[1]];
    if (Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.current.distance > 1.35) {
      pinch.current = null;
      setWheel(true);
    }
  };

  /* ------------------------------------------------------ the order */
  const openMenu = async () => {
    const opening = !menu;
    setMenu(opening);
    if (!opening || collections) return;
    try {
      const supabase = createClient();
      const user = await getSessionUser(supabase);
      setCollections(user ? await listCollections(supabase, user.id) : []);
    } catch {
      setCollections([]);
    }
  };
  const chooseOrder = (next: BookOrder) => {
    ORDER.write(next);
    setCollection(null);
    setActiveIndex(0);
    setFlipped(false);
    setMenu(false);
  };
  const chooseCollection = async (chosen: VocabularyCollection) => {
    setMenu(false);
    try {
      const scope = await readCollectionScope(createClient(), chosen.id);
      if (!scope) return;
      setCollection({ id: chosen.id, name: scope.name, emoji: scope.emoji, ids: new Set(scope.itemIds) });
      setActiveIndex(0);
      setFlipped(false);
    } catch (error) {
      console.error(error);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.target as HTMLElement).closest("[role=menu], [role=listbox]")) return;
    if (event.key === "ArrowRight") { event.preventDefault(); step(1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); }
  };

  if (given.length === 0) return null;

  const orderLabels: Record<BookOrder, string> = { newest: copy.orderNewest, due: copy.orderDue, oldest: copy.orderOldest, shuffle: copy.orderShuffle };
  const ghosts = (n: number) => Math.min(6, Math.max(0, Math.round(Math.log2(1 + n) * 1.6)));

  return (
    <section
      ref={bookRef}
      className={styles.book}
      data-timeline={timelines ? "" : undefined}
      data-script-lights={scriptLights ? "" : undefined}
      data-assembling={assembling ? "" : undefined}
      data-riffling={riffleAt !== null ? "" : undefined}
      aria-roledescription={copy.carouselRole}
      aria-label={copy.title}
      onKeyDown={onKeyDown}
    >
      <style>{KEYFRAMES}</style>

      <div className={styles.toolbar}>
        <button type="button" className={`${styles.tool} hit-44`} aria-haspopup="menu" aria-expanded={menu} onClick={() => void openMenu()}>
          <ListFilter size={14} aria-hidden="true" />
          <span>{collection ? `${collection.emoji} ${collection.name}` : orderLabels[order]}</span>
        </button>
        <span className={styles.toolSpacer} />
        <button
          type="button"
          className={`${styles.toolRound} hit-44`}
          aria-pressed={speakOn}
          aria-label={copy.autoSpeak}
          title={copy.autoSpeak}
          onClick={() => SPEAK.write(speakOn ? "off" : "on")}
        >
          {speakOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
        <button type="button" className={`${styles.toolRound} hit-44`} aria-pressed={wheel} aria-label={wheel ? copy.wheelClose : copy.wheelOpen} title={copy.wheelOpen} onClick={() => setWheel((value) => !value)}>
          <Orbit size={15} />
        </button>
        {menu ? (
          <div ref={menuRef} className={styles.menu} role="menu" tabIndex={-1} aria-label={copy.orderLabel}>
            <p className={styles.menuLabel}>{copy.orderLabel}</p>
            {(["newest", "due", "oldest", "shuffle"] as const).map((value) => (
              <button key={value} type="button" role="menuitemradio" aria-checked={!collection && order === value} className={styles.menuItem} onClick={() => chooseOrder(value)}>
                {orderLabels[value]}
              </button>
            ))}
            {collections && collections.length > 0 ? (
              <>
                <p className={styles.menuLabel}>{copy.orderCollections}</p>
                {collections.map((entry) => (
                  <button key={entry.id} type="button" role="menuitemradio" aria-checked={collection?.id === entry.id} className={styles.menuItem} onClick={() => void chooseCollection(entry)}>
                    {entry.emoji} {entry.name}
                  </button>
                ))}
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {count === 0 ? (
        <p className={styles.emptyOrder}>{copy.emptyDescription}</p>
      ) : wheel ? (
        <BookWheel
          items={items}
          start={wrapIndex(activeIndex, count)}
          copy={copy}
          learningLanguage={learningLanguage}
          supportLanguage={supportLanguage}
          onChoose={(index) => { setWheel(false); setFlipped(false); setActiveIndex(index); }}
          onClose={() => setWheel(false)}
        />
      ) : (
        <div ref={scrollerRef} className={styles.scroller} onTouchStart={onTouchStart} onTouchMove={onTouchMove}>
          <div className={styles.stage}>
            {/* The stage light (Chi: 舞台頂光): its glow on the dark behind the
                reading place, the beam falling onto it in front, and the pool it
                makes on the floor (the ground, below). */}
            <span className={styles.spot} aria-hidden="true" />
            <div ref={tiltRef} className={styles.tilt}>
              {/* The book's body (Chi: 書的厚度與書背): boards behind each side, the
                  stacked edges of what is left to read and what has been read,
                  the stitched spine, and its ribbon. */}
              <span className={styles.cover} data-side="right" style={{ transform: `rotateY(${(pageAngle(BOOK_RADIUS + 0.5) + 6).toFixed(1)}deg)` }} aria-hidden="true" />
              <div ref={boardRef} className={styles.board} style={assembling ? { transform: boardAt(0) } : undefined} aria-hidden="true">
                <span className={styles.cover} data-side="left" style={{ transform: FRONT_BOARD }} />
              </div>
              {Array.from({ length: ghosts(ahead) }, (_, n) => (
                <span key={`r${n}`} className={styles.edgeSheet} style={{ transform: `rotateY(${(pageAngle(BOOK_RADIUS + 0.5) + 1 + n * 0.8).toFixed(2)}deg)` }} aria-hidden="true" />
              ))}
              {Array.from({ length: ghosts(behind) }, (_, n) => (
                <span key={`l${n}`} className={styles.edgeSheet} data-side="left" style={{ transform: `rotateY(${(pageAngle(-(BOOK_RADIUS + 1.5)) - 1 - n * 0.8).toFixed(2)}deg)` }} aria-hidden="true" />
              ))}
              <span className={styles.spine} aria-hidden="true" />
              <span className={styles.ribbon} aria-hidden="true" />
              {riffleStack ? (
                <div ref={riffleStackRef} className={styles.riffleStack} aria-hidden="true">
                  {riffleStack.map(({ offset, item }) => {
                    const colour = cardColour(item.category, item.id);
                    const sides = getVocabularyCardSides(item, learningLanguage, supportLanguage);
                    const word = sides.primary.text || item.word || copy.untitledWord;
                    const meaning = sides.secondary.text || word;
                    return (
                      <div key={offset} className={styles.rifflePage} data-offset={offset} style={{ "--paper": colour.paper, "--ink": colour.ink, visibility: "hidden" } as CSSProperties}>
                        <span className={styles.riffleFace}><span className={styles.word} data-size={wordSize(word)}>{word}</span><span className={styles.riffleShade} /></span>
                        <span className={styles.riffleFace} data-back=""><span className={styles.meaning} data-size={wordSize(meaning)}>{meaning}</span><span className={styles.riffleShade} /></span>
                      </div>
                    );
                  })}
                </div>
              ) : null}
              {pages.map(({ k, at, index, item }) => {
                const isCurrent = k === BOOK_RADIUS;
                const away = Math.abs(k - BOOK_RADIUS);
                return (
                  <div
                    key={at}
                    ref={(node) => { pagesRef.current[k] = node; }}
                    className={styles.page}
                    data-current={isCurrent ? "true" : undefined}
                    data-near={away <= 1 ? "" : undefined}
                    style={{
                      animationName: timelines ? `word-book-page-${k}` : "none",
                      transform: timelines ? undefined : pageTransform(k - BOOK_RADIUS),
                      "--page-shade": `word-book-shade-${k}`,
                      "--page-gloss": `word-book-gloss-${k}`,
                      "--page-light": `word-book-light-${k}`,
                      "--page-cast": `word-book-cast-${k}`,
                      "--page-bend1": `word-book-bend1-${k}`,
                      "--page-bend2": `word-book-bend2-${k}`,
                    } as CSSProperties}
                    inert={!isCurrent}
                    onPointerDown={isCurrent ? onCardPointerDown : undefined}
                    onPointerMove={isCurrent ? onCardPointerMove : undefined}
                    onPointerUp={isCurrent ? onCardPointerUp : undefined}
                    onPointerCancel={isCurrent ? () => { if (press.current) window.clearTimeout(press.current.timer); press.current = null; } : undefined}
                    onContextMenu={isCurrent ? (event) => event.preventDefault() : undefined}
                  >
                    <div className={styles.wobble} style={assembling ? { transform: openAt(k, 0) } : undefined}>
                      {!assembling || turnToBeDrawn(k) < drawn ? (
                        <BookWordCard
                          item={item}
                          index={index}
                          total={count}
                          interactive={isCurrent}
                          flipped={isCurrent && flipped}
                          curls={turning && (k === BOOK_RADIUS || k === BOOK_RADIUS - 1)}
                          ghost={away >= 3}
                          copy={copy}
                          vocabularyCopy={vocabularyCopy}
                          kinds={kinds}
                          learningLanguage={learningLanguage}
                          supportLanguage={supportLanguage}
                          onGrade={isCurrent ? gradeCurrent : undefined}
                          grade={isCurrent ? grade : null}
                        />
                      ) : null}
                    </div>
                  </div>
                );
              })}
              {/* In the plane of the reading place, so it lies on the page there. */}
              <span ref={flashRef} className={styles.flash} aria-hidden="true" />
            </div>
            <span className={styles.beam} aria-hidden="true" />
            <span ref={groundRef} className={styles.ground} aria-hidden="true" />
            {count > 1 ? (
              <nav className={styles.tabs} aria-label={copy.indexLabel}>
                {anyDue ? (
                  <button type="button" className={styles.tab} data-kind="due" onClick={() => jumpTo(nextOfKind(items, wrapIndex(activeIndex, count), (item) => isDue(item, now)))}>
                    {copy.indexDue}
                  </button>
                ) : null}
                {kindsPresent.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className={styles.tab}
                    data-kind={kind}
                    style={{ "--tab": cardColour(kind, kind).accent } as CSSProperties}
                    onClick={() => jumpTo(nextOfKind(items, wrapIndex(activeIndex, count), (item) => (item.category ?? "other") === kind))}
                  >
                    {kinds?.[kind] ?? kind}
                  </button>
                ))}
              </nav>
            ) : null}
            {count > 1 ? (
              <span
                className={styles.grip}
                role="button"
                tabIndex={-1}
                aria-label={copy.riffle}
                title={copy.riffle}
                onPointerDown={onGripDown}
                onPointerMove={onGripMove}
                onPointerUp={onGripUp}
                onPointerCancel={onGripUp}
              />
            ) : null}
          </div>
          {pages.map(({ k }) => <div key={k} className={styles.slot} aria-hidden="true" />)}
        </div>
      )}

      {count > 1 && !wheel ? (
        <nav className={styles.meta} aria-label={copy.title}>
          <button type="button" aria-label={copy.previousWord} className={styles.nav} onClick={() => step(-1)}>
            <ArrowLeft size={15} />
          </button>
          <p className={styles.counter} aria-live="polite">
            {String(wrapIndex(activeIndex, count) + 1).padStart(2, "0")}
            <span aria-hidden="true"> / </span>
            {String(count).padStart(2, "0")}
          </p>
          <button type="button" aria-label={copy.nextWord} className={styles.nav} onClick={() => step(1)}>
            <ArrowRight size={15} />
          </button>
        </nav>
      ) : null}
      {wheel ? null : <p className={styles.hint}>{copy.bookHint}</p>}
      {collecting ? <CollectionPickerSheet item={collecting} onClose={() => setCollecting(null)} /> : null}
    </section>
  );
}
