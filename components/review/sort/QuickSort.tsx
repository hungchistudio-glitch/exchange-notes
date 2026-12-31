"use client";

import { ArrowDown, ArrowLeft, ArrowRight, Undo2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import MissionCompleteStage from "@/components/cosmic/MissionCompleteStage";
import { TitleText } from "@/components/foundation/layout/PageTitle";
import Screen from "@/components/foundation/layout/Screen";
import Phrased from "@/components/foundation/text/Phrased";
import ReviewCelebration, { riseClassName } from "@/components/review/ReviewCelebration";
import FirstWordCard from "@/components/vocabulary/FirstWordCard";
import { useInterfaceMode } from "@/contexts/InterfaceModeContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useOnline from "@/hooks/useOnline";
import usePhonetics from "@/hooks/usePhonetics";
import { DEFAULT_LEARNING_PAIR, isLanguageCode, type LanguageCode } from "@/lib/languages";
import { setInRound } from "@/lib/review/inRound";
import { isUnsorted, putAside, sortedAs, toSort, withSorts, type Sorts } from "@/lib/review/quickSort";
import { cardsLeft, deal, lookAgain, openSession, sortCard, takeBack, tally } from "@/lib/review/sortSession";
import { NEW_A_DAY } from "@/lib/review/today";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import type { SortedAs, VocabularyItem } from "@/lib/types/app";
import { insertValues } from "@/lib/utils";
import { getVocabularyCardSides } from "@/lib/vocabulary/cardSides";

import styles from "./QuickSort.module.css";
import SortDeck, { BlankDeck, CHOICES, type Deck, type Leaving } from "./SortDeck";

/* =========================================================
   Quick sort (Chi, 2026-12-31: 快速分類 · 還沒看過的字，一張張滑過去。右邊
   「會了」：一個月後再確認。左邊「要學」：明天先出來。)

   The page: which card is up, the three keys, taking one back, and the end.
   What each choice does to a word is lib/review/quickSort.ts; which cards
   are dealt, lib/review/sortSession.ts; the finger, SortDeck.tsx.

   Given the library and a way to save, so that the app and the page that
   shows it without an account (app/quick-sort-review) are the same page.
   The library itself is told once, as the page is left: until then what was
   said here is laid over it, and nothing else on the screen reads it.
   ========================================================= */

/** A press this soon after a card came up was meant for the one before it. */
const TOO_SOON = 300;
/** Readings are asked for this many cards at a time, two of these ahead. */
const BLOCK = 10;

const ICONS = { learn: ArrowLeft, later: ArrowDown, known: ArrowRight };
const KEYS: Record<string, SortedAs> = { ArrowLeft: "learn", ArrowDown: "later", ArrowRight: "known" };

const languageOf = (row: VocabularyItem): LanguageCode => (isLanguageCode(row.word_language) ? row.word_language : DEFAULT_LEARNING_PAIR[0]);

type QuickSortProps = {
  items: VocabularyItem[];
  loading: boolean;
  /** The library could not be read, and there is no copy of it here. */
  failed: boolean;
  onRetry: () => void;
  /** Only the words of this language; null for every one. */
  language: LanguageCode | null;
  /** Where every language is sorted, offered when this one is done. */
  allHref: string;
  back: { href: string; label: string };
  /** Saves one, or takes it back; false if it could be neither kept nor sent. */
  save: (id: string, as: SortedAs | null, at: number) => Promise<boolean>;
  /** The page is being left, with what was said on it. */
  onLeave: (sorts: Sorts) => void;
};

export default function QuickSort({ items, loading, failed, onRetry, language, allHref, back, save, onLeave }: QuickSortProps) {
  const { t, locale } = useTranslation();
  const copy = t.quickSort;
  const { isCosmic } = useInterfaceMode();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const online = useOnline();

  const [session, setSession] = useState(openSession);
  const [leaving, setLeaving] = useState<readonly Leaving[]>([]);
  const [said, setSaid] = useState("");
  const [unsaved, setUnsaved] = useState(false);
  const deck = useRef<Deck>(null);
  const keys = useRef<HTMLDivElement>(null);
  const cameUp = useRef(0);

  const everywhere = useMemo(() => withSorts(items, session.sorts), [items, session.sorts]);
  const rows = useMemo(() => (language ? everywhere.filter((row) => languageOf(row) === language) : everywhere), [everywhere, language]);
  /* Words read while the reader sorts join at the end. */
  const dealt = deal(session, rows);
  if (dealt !== session) setSession(dealt);

  const cards = useMemo(() => cardsLeft(session, rows), [session, rows]);
  const front = cards[0] as VocabularyItem | undefined;
  const wordOf = (item: VocabularyItem) => getVocabularyCardSides(item, learningLanguage, supportLanguage).primary;

  /* So many ahead, in blocks: one request every few cards, never one for each. */
  const ahead = (Math.floor(session.done.length / BLOCK) + 3) * BLOCK - session.done.length;
  usePhonetics(cards.slice(0, ahead).map((item) => {
    const { text, language: spoken } = wordOf(item);
    return { text, language: spoken };
  }));

  const dealing = cards.length > 0 || leaving.length > 0;
  const waiting = !dealing && loading && items.length === 0;
  const onDeck = dealing || waiting;

  /* The dock steps aside for the keys, as in a review (lib/review/inRound.ts). */
  useLayoutEffect(() => {
    if (!onDeck) return;
    setInRound(true);
    return () => setInRound(false);
  }, [onDeck]);

  const frontId = front?.id;
  useLayoutEffect(() => {
    cameUp.current = performance.now();
  }, [frontId]);

  /* Told as the page goes, with what was said by then. */
  const leave = useRef(() => {});
  useLayoutEffect(() => {
    leave.current = () => { if (session.sorts.size > 0) onLeave(session.sorts); };
  });
  useLayoutEffect(() => () => leave.current(), []);

  const undo = () => {
    const last = session.done.at(-1);
    if (!last || performance.now() - cameUp.current < TOO_SOON) return;
    const next = takeBack(session, Date.now());
    setSession(next);
    setLeaving((cards) => cards.filter(({ item }) => item.id !== last.id));
    setUnsaved(false);
    const card = rows.find(({ id }) => id === last.id);
    if (card) setSaid(insertValues(copy.next, { choice: copy.undo, word: wordOf(card).text }));
    interfaceSounds.page();
    void save(last.id, last.was, next.at);
  };

  const sort = useCallback((id: string, as: SortedAs, speed: number) => {
    const card = cards.find((each) => each.id === id);
    if (!card) return;
    const next = sortCard(session, card, as, Date.now());
    if (next === session) return;
    setSession(next);
    setLeaving((others) => [...others.filter(({ item }) => item.id !== id), { item: card, as, speed }]);
    setUnsaved(false);
    const following = cards.find((each) => each.id !== id);
    const choice = copy.choices[as].label;
    setSaid(following ? insertValues(copy.next, { choice, word: getVocabularyCardSides(following, learningLanguage, supportLanguage).primary.text }) : choice);
    interfaceSounds.leaf(0.75);
    void save(id, as, next.at).then((kept) => {
      if (kept) return;
      // Neither on the phone nor sent: the card is in the reader's hands again.
      setSession((now) => takeBack(now, Date.now(), id));
      setLeaving((others) => others.filter(({ item }) => item.id !== id));
      setUnsaved(true);
    });
  }, [cards, session, save, copy, learningLanguage, supportLanguage]);

  const press = (as: SortedAs) => {
    if (front && performance.now() - cameUp.current >= TOO_SOON) deck.current?.send(as);
  };

  const gone = useCallback((id: string) => setLeaving((cards) => cards.filter(({ item }) => item.id !== id)), []);

  /* The arrow keys, on a computer; and the usual way to take something back. */
  const typed = useRef({ press, undo });
  useLayoutEffect(() => {
    typed.current = { press, undo };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if ((event.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]") || document.querySelector('[aria-modal="true"]')) return;
      const command = event.metaKey || event.ctrlKey;
      if (command && !event.shiftKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        typed.current.undo();
        return;
      }
      const as = KEYS[event.key];
      if (!as || command || event.altKey || event.shiftKey) return;
      event.preventDefault();
      typed.current.press(as);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const inOrder = useMemo(() => new Set(session.order), [session.order]);
  const mixed = useMemo(() => new Set(rows.filter(({ id }) => inOrder.has(id)).map(languageOf)).size > 1, [rows, inOrder]);
  const last = session.done.at(-1);
  const lastWord = last && rows.find(({ id }) => id === last.id);

  if (onDeck) {
    /* How many of the words never asked are sorted; in the second pass, of that pass. */
    const all = session.pass === "fresh" ? rows.filter((row) => isUnsorted(row) || sortedAs(row)).length : session.done.length + cards.length;
    const share = all > 0 ? 1 - cards.length / all : 0;
    return (
      <Screen className={styles.page} contentClassName="flex flex-col pb-0!" data-coach-tuck="" data-quick-sort="" aria-busy={waiting}>
        <header>
          <div className={styles.head}>
            <Link href={back.href} aria-label={back.label} className="hit-44 relative inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-black/[0.04]" data-act="back">
              <ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" data-act-icon="" />
            </Link>
            <h1 className={styles.title}><TitleText text={copy.title} /></h1>
            {waiting ? null : <p className={styles.left} data-sort-left="">{insertValues(t.review.remaining, { count: cards.length.toLocaleString(locale) })}</p>}
          </div>
          <div
            className={styles.bar}
            role="progressbar"
            aria-label={copy.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(share * 100)}
          >
            <div className={styles.fill} style={{ transform: `translateX(${(share - 1) * 100}%)` }} />
          </div>
        </header>

        <div className={styles.table}>
          {waiting ? <BlankDeck /> : <SortDeck
            deck={deck}
            cards={cards}
            leaving={leaving}
            back={session.back}
            teach={!last && session.pass === "fresh" && !rows.some((row) => row.sorted_at)}
            mixed={mixed}
            keys={keys}
            onSort={sort}
            onGone={gone}
          />}

          <div className={styles.line}>
            {unsaved ? (
              <p role="alert" className="text-red-600">{copy.saveError}</p>
            ) : !online && !last ? (
              <p role="status">{t.review.keptOnPhone}</p>
            ) : last && lastWord ? (
              <>
                <p className={styles.last} data-lean={last.as} data-sort-last="">
                  <b>{copy.choices[last.as].label}</b>
                  <span lang={wordOf(lastWord).language}>{wordOf(lastWord).text}</span>
                </p>
                <button type="button" className={styles.undo} onClick={undo} data-sort-undo="">
                  <Undo2 size={15} strokeWidth={2} aria-hidden="true" />
                  {copy.undo}
                </button>
              </>
            ) : waiting ? null : (
              <p>{copy.hint}</p>
            )}
          </div>

          <div ref={keys} className={styles.keys} role="group" aria-label={copy.title}>
            {CHOICES.map((as) => {
              const Icon = ICONS[as];
              return (
                <button key={as} type="button" className={styles.key} disabled={!front} onClick={() => press(as)} data-sort-key={as}>
                  <span className={styles.disc} data-disc={as} data-press-face=""><Icon size={24} strokeWidth={2.1} aria-hidden="true" /></span>
                  <span className={styles.label}>{copy.choices[as].label}</span>{" "}
                  <span className={styles.then}>{copy.choices[as].then}</span>
                </button>
              );
            })}
          </div>
        </div>
        <p className="sr-only" role="status" aria-live="polite">{said}</p>
      </Screen>
    );
  }

  const unread = failed && items.length === 0;
  const aside = putAside(rows).length;
  const elsewhere = language ? toSort(everywhere).length : 0;
  const counts = tally(session);
  const sorted = counts.known + counts.learn + counts.later > 0;

  const again = () => {
    setSession(lookAgain);
    setSaid("");
  };

  return (
    <Ending
      title={unread ? t.vocabulary.detail.libraryLoadError : sorted ? copy.doneTitle : copy.nothingTitle}
      celebrate={sorted}
      cosmic={isCosmic}
      empty={items.length === 0 && !failed}
      eyebrow={copy.title}
      text={unread ? "" : sorted ? insertValues(copy.done, { perDay: NEW_A_DAY }) : copy.nothing}
      back={back}
      retry={unread ? { label: t.wordYumi.retry, press: onRetry } : undefined}
      figures={sorted ? (
        <dl className={styles.tally} data-sort-tally="">
          {CHOICES.map((as) => (
            <div key={as} data-lean={as} className="flex flex-col-reverse">
              <dt>{copy.choices[as].label}</dt>
              <dd>{counts[as].toLocaleString(locale)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    >
      {aside > 0 ? (
        <button type="button" onClick={again} data-sort-aside="" className={SIDE_KEY}>
          {insertValues(copy.asideAgain, { count: aside.toLocaleString(locale) })}
        </button>
      ) : null}
      {elsewhere > 0 ? (
        <Link href={allHref} data-sort-elsewhere="" className={SIDE_KEY}>
          {insertValues(copy.otherLanguages, { count: elsewhere.toLocaleString(locale) })}
        </Link>
      ) : null}
      {last ? (
        <button type="button" onClick={undo} data-sort-undo="" className={`${styles.undo} mt-3 text-sm`}>
          <Undo2 size={15} strokeWidth={2} aria-hidden="true" />
          {copy.undo}
        </button>
      ) : null}
    </Ending>
  );
}

type EndingProps = {
  title: string;
  eyebrow: string;
  text: string;
  celebrate: boolean;
  cosmic: boolean;
  /** Not one word kept yet. */
  empty: boolean;
  back: { href: string; label: string };
  retry?: { label: string; press: () => void };
  figures: ReactNode;
  children: ReactNode;
};

const MAIN_KEY = "flex h-12 items-center justify-center rounded-full bg-black px-6 text-sm font-semibold text-white";
const SIDE_KEY = "mt-3 flex min-h-12 items-center justify-center rounded-full border border-line px-6 py-2 text-sm font-semibold";

/** When there is nothing left to sort: what was said, what happens now, and the ways on. */
function Ending({ title, eyebrow, text, celebrate, cosmic, empty, back, retry, figures, children }: EndingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  /* The key that was pressed last is gone with the cards. */
  useEffect(() => {
    if (celebrate) heading.current?.focus({ preventScroll: true });
  }, [celebrate]);

  const rise = (order: number, className: string) => ({
    className: cosmic || !celebrate ? className : `${className} ${riseClassName}`,
    style: { "--rise-index": order } as CSSProperties,
  });

  const body = (
    <>
      {celebrate && !cosmic ? <ReviewCelebration /> : null}
      <p {...rise(0, "mt-5 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint")}>{eyebrow}</p>
      <h1 ref={heading} tabIndex={-1} {...rise(1, "mt-1 text-balance text-2xl font-bold outline-none")}><Phrased text={title} /></h1>
      {text ? <p {...rise(2, "mt-2 max-w-xs whitespace-pre-line text-pretty text-ink-soft")}>{text}</p> : null}
      {figures ? <div {...rise(3, "")}>{figures}</div> : null}
      {retry ? <button type="button" onClick={retry.press} data-sort-retry="" className={`mt-6 ${MAIN_KEY}`}>{retry.label}</button> : null}
      <Link href={back.href} {...rise(4, retry ? SIDE_KEY : `mt-6 ${MAIN_KEY}`)}>
        {back.label}
      </Link>
      <div {...rise(5, "flex flex-col items-center")}>{children}</div>
    </>
  );

  if (empty) {
    return (
      <Screen className={styles.page} data-quick-sort="">
        <div className="px-4 sm:px-6" style={{ paddingTop: "calc(env(safe-area-inset-top) + 1.25rem)" }}>
          <Link href={back.href} aria-label={back.label} className="-ml-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-soft" data-act="back">
            <ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" data-act-icon="" />
          </Link>
          <FirstWordCard className="mt-4" eyebrow={eyebrow} title={title} description={text} />
        </div>
      </Screen>
    );
  }

  return (
    <Screen className={styles.page} data-quick-sort="">
      <div className="flex min-h-[80dvh] flex-col items-center justify-center px-4 text-center" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        {celebrate && cosmic ? (
          <MissionCompleteStage>
            <div className="flex flex-col items-center">{body}</div>
          </MissionCompleteStage>
        ) : body}
      </div>
    </Screen>
  );
}
