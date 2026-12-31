"use client";

import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type Ref, type RefObject } from "react";

import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import PronunciationBlock from "@/components/pronunciation/PronunciationBlock";
import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { getLanguage } from "@/lib/languages";
import { canAnimate } from "@/lib/motion/canAnimate";
import { flightOf, followed, leanOf, letGo, PLACES, risen, speedOf, transformOf, turnOf, wayOut, type Size } from "@/lib/review/cardLean";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import type { SortedAs, VocabularyItem } from "@/lib/types/app";
import { insertValues } from "@/lib/utils";
import { unbrokenEms, wordSize } from "@/lib/vocabulary/cardBook";
import { getVocabularyCardSides } from "@/lib/vocabulary/cardSides";
import { normalizePartOfSpeech } from "@/lib/vocabulary/partOfSpeech";

import styles from "./QuickSort.module.css";

/* =========================================================
   The cards being sorted, and the finger on the first of them
   (Chi, 2026-12-31: 快速分類)

   Three are drawn: the one in hand, the next under it, and an empty one
   under that. The one in hand follows the finger, turning about it; what it
   would be sorted as is stamped on it more and more plainly, its key at the
   foot swells with it, and the next card comes up to meet it. Let go far
   enough, or thrown, it leaves from where it was; otherwise it springs back.

   While a finger is down everything is written straight to the elements,
   transforms and opacities only, and React hears of it once: when a card is
   sorted, and is already on its way. Told first, it dealt the next card, and
   the browser set its words, before the one let go moved at all: a tenth of
   a second on a slow phone, at every card. The cards are in the page back to
   front, so that sorting one moves no element in the document and nothing
   that is moving starts over.
   ========================================================= */

/** A finger that has gone this far is dragging; before that it is a press. */
const SLOP = 9;
export const CHOICES: readonly SortedAs[] = ["learn", "later", "known"];
const EASE_OUT = "cubic-bezier(0.22, 0.72, 0.36, 1)";

export type Leaving = { item: VocabularyItem; as: SortedAs; /** As it was let go, pixels a millisecond. */ speed: number };

/** For the keys below the cards. */
export type Deck = { /** Sorts the card on top. */ send: (as: SortedAs) => void };

type SortDeckProps = {
  deck: Ref<Deck>;
  /** What is left to sort, the first on top. */
  cards: readonly VocabularyItem[];
  /** Sorted, and still on their way out. */
  leaving: readonly Leaving[];
  /** Taken back just now: it comes in again from where it went. */
  back: { id: string; as: SortedAs } | null;
  /** Sways once, to show what a finger can do, until one has. */
  teach: boolean;
  /** The words are in several languages, and each says which. */
  mixed: boolean;
  keys: RefObject<HTMLDivElement | null>;
  onSort: (id: string, as: SortedAs, speed: number) => void;
  onGone: (id: string) => void;
};

type Held = {
  id: string;
  pointer: number;
  card: HTMLElement;
  behind: readonly HTMLElement[];
  size: Size;
  /** Where the finger was as it became a drag, and where the card stood then. */
  from: { x: number; y: number };
  at: { x: number; y: number };
  x: number;
  y: number;
  grip: 1 | -1;
  moving: boolean;
  sorts: boolean;
  trail: { x: number; y: number; t: number }[];
};

const part = (card: HTMLElement, name: string) => card.querySelector<HTMLElement>(`[data-stamp="${name}"]`);

/** What a drag wrote on a card, wiped off: the stylesheet has it again. */
function clearMarks(card: HTMLElement, kept = false) {
  card.removeAttribute("data-sorts");
  for (const name of ["edge", "kind", ...CHOICES]) {
    const mark = part(card, name);
    if (!mark) continue;
    mark.style.opacity = "";
    if (!kept) mark.style.translate = "";
  }
}

/** Where a card stands this moment: one caught on its way back is taken from there. */
function whereIs(card: HTMLElement): { x: number; y: number } {
  if (typeof DOMMatrixReadOnly !== "function") return { x: 0, y: 0 };
  const { m41, m42 } = new DOMMatrixReadOnly(getComputedStyle(card).transform);
  return { x: m41, y: m42 };
}

/** How far from where the front card lies the key is that puts a card aside. */
function keyFrom(card: HTMLElement, keys: HTMLElement | null): { x: number; y: number } {
  const key = keys?.querySelector('[data-disc="later"]')?.getBoundingClientRect();
  const stage = card.parentElement?.getBoundingClientRect();
  if (!key || !stage) return { x: 0, y: card.offsetHeight };
  return { x: key.left + key.width / 2 - (stage.left + stage.width / 2), y: key.top + key.height / 2 - (stage.top + card.offsetHeight / 2) };
}

const sizeOf = (card: HTMLElement): Size => ({ width: card.offsetWidth, height: card.offsetHeight });

/** Cards that left before React heard of it, and how: SortCard takes over from here. */
const sentOff = new WeakMap<HTMLElement, Animation>();

/** On its way, from where the finger left it or from where it lay. */
function sendOff(card: HTMLElement, as: SortedAs, speed: number, size: Size, keys: HTMLElement | null): Animation {
  const at = whereIs(card);
  const away = wayOut(as, size, window.innerWidth, keyFrom(card, keys));
  const to = { ...away, y: away.y + (as === "later" ? 0 : at.y) };
  return card.animate(
    [{ transform: getComputedStyle(card).transform, opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: transformOf(to), opacity: 0 }],
    { duration: flightOf(Math.hypot(to.x - at.x, to.y - at.y), speed), easing: EASE_OUT, fill: "forwards" },
  );
}

/** Does it once the next frame is on the screen, or soon if none comes; what it returns does it now. */
function oncePainted(run: () => void): () => void {
  let done = false;
  const now = () => {
    if (done) return;
    done = true;
    window.cancelAnimationFrame(frame);
    window.clearTimeout(limit);
    run();
  };
  const frame = window.requestAnimationFrame(() => { window.setTimeout(now); });
  const limit = window.setTimeout(now, 80);
  return now;
}

/** The key of the side a card leans to swells with it. */
function leanKey(keys: HTMLElement | null, as: SortedAs | null, reach: number) {
  for (const key of keys?.querySelectorAll<HTMLElement>("[data-disc]") ?? []) {
    key.style.scale = key.dataset.disc === as && reach > 0 ? (1 + 0.13 * reach).toFixed(3) : "";
  }
}

export default function SortDeck({ deck, cards, leaving, back, teach, mixed, keys, onSort, onGone }: SortDeckProps) {
  const stage = useRef<HTMLDivElement>(null);
  /** A card on its way that React has not heard of: called, it hears now. */
  const untold = useRef<(() => void) | null>(null);
  const tell = useRef(onSort);
  const held = useRef<Held | null>(null);
  const dragged = useRef(false);
  const lesson = useRef<Animation[]>([]);

  const gone = new Set(leaving.map(({ item }) => item.id));
  const shown = cards.filter((item) => !gone.has(item.id)).slice(0, PLACES.length);
  const front = shown[0]?.id;

  const stopLesson = useCallback(() => {
    for (const animation of lesson.current) animation.cancel();
    lesson.current = [];
  }, []);

  /** The finger's hold is over, whatever the finger still does. */
  const release = useCallback(() => {
    const hold = held.current;
    if (!hold) return;
    held.current = null;
    dragged.current = hold.moving;
    stage.current?.removeAttribute("data-held");
    leanKey(keys.current, null, 0);
  }, [keys]);

  useLayoutEffect(() => {
    tell.current = onSort;
  });
  // The page is left with one in the air: it is sorted all the same.
  useLayoutEffect(() => () => untold.current?.(), []);

  /* A card that came back onto the top (it could not be saved) takes the place of the one in hand. */
  useLayoutEffect(() => {
    const hold = held.current;
    if (!hold || hold.id === front) return;
    release();
    clearMarks(hold.card);
  }, [front, release]);

  /* The first card of a reader who has sorted nothing yet sways right and left, and shows what each would say. */
  useEffect(() => {
    if (!teach || !front || !canAnimate()) return;
    const timer = window.setTimeout(() => {
      const card = stage.current?.querySelector<HTMLElement>('[data-place="0"]');
      if (!card || held.current) return;
      const sway = { duration: 2_300, easing: "cubic-bezier(0.45, 0, 0.3, 1)" };
      const [known, learn, kind] = [part(card, "known"), part(card, "learn"), part(card, "kind")];
      const [right, left] = ["translate3d(30px, 0, 0) rotate(3.4deg)", "translate3d(-30px, 0, 0) rotate(-3.4deg)"];
      lesson.current = [
        card.animate(
          [{ transform: "none" }, { transform: right, offset: 0.24 }, { transform: right, offset: 0.38 }, { transform: left, offset: 0.66 }, { transform: left, offset: 0.8 }, { transform: "none" }],
          sway,
        ),
        ...(known ? [known.animate([{ opacity: 0 }, { opacity: 1, offset: 0.22 }, { opacity: 1, offset: 0.38 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], sway)] : []),
        ...(learn ? [learn.animate([{ opacity: 0 }, { opacity: 0, offset: 0.52 }, { opacity: 1, offset: 0.64 }, { opacity: 1, offset: 0.78 }, { opacity: 0, offset: 0.88 }, { opacity: 0 }], sway)] : []),
        ...(kind ? [kind.animate([{ opacity: 1 }, { opacity: 1, offset: 0.42 }, { opacity: 0, offset: 0.52 }, { opacity: 0, offset: 0.88 }, { opacity: 1 }], sway)] : []),
      ];
    }, 1_300);
    return () => {
      window.clearTimeout(timer);
      stopLesson();
    };
  }, [teach, front, stopLesson]);

  function draw(hold: Held) {
    const { card, size, x, y } = hold;
    const { as, reach } = leanOf(x, y, size);
    const most = Math.min(1, reach);
    card.style.transform = transformOf({ x, y, turn: turnOf(x, size.width, hold.grip) });
    card.dataset.lean = as;
    const edge = part(card, "edge");
    if (edge) edge.style.opacity = most.toFixed(3);
    const from = (start: number, over: number) => Math.max(0, Math.min(1, (reach - start) / over));
    const printed = from(0.18, 0.57);
    // "To learn" is printed where the part of speech stands, which is gone by then.
    const kind = part(card, "kind");
    if (kind) kind.style.opacity = as === "learn" ? (1 - from(0.04, 0.18)).toFixed(3) : "";
    for (const each of CHOICES) {
      const stamp = part(card, each);
      if (!stamp) continue;
      stamp.style.opacity = each === as ? printed.toFixed(3) : "0";
      // It keeps its place on the screen while the card goes from under it.
      if (each === as && as !== "later") stamp.style.translate = `${(-x * 0.78).toFixed(1)}px 0`;
    }
    hold.behind.forEach((other, at) => {
      const place = risen(at + 1, most);
      other.style.transform = transformOf(place);
      other.style.opacity = place.seen.toFixed(3);
    });
    leanKey(keys.current, as, most);
    const sorts = reach >= 1;
    if (sorts === hold.sorts) return;
    hold.sorts = sorts;
    card.toggleAttribute("data-sorts", sorts);
    if (sorts) interfaceSounds.tap();
  }

  /** Each in its place, the first of them on top. */
  function put(cards: readonly HTMLElement[]) {
    cards.forEach((each, at) => {
      each.style.transform = transformOf(PLACES[at]);
      each.style.opacity = String(PLACES[at].seen);
    });
  }

  /** Everything as the page draws it, for a card that goes back. */
  function settle({ card, behind }: Held) {
    put([card, ...behind]);
    clearMarks(card);
  }

  const cardsBehind = () => ["1", "2"].flatMap((place) => stage.current?.querySelector<HTMLElement>(`[data-place="${place}"]`) ?? []);

  /** Sorted: the card goes, the ones under it come up, and then React is told. */
  function goes(card: HTMLElement, as: SortedAs, speed: number, size: Size, behind: readonly HTMLElement[]) {
    const id = card.dataset.sortCard;
    if (!id || untold.current) return;
    if (!canAnimate()) {
      onSort(id, as, speed);
      return;
    }
    sentOff.set(card, sendOff(card, as, speed, size, keys.current));
    // As React will have it, a moment from now.
    card.dataset.place = "out";
    card.dataset.lean = as;
    clearMarks(card, true);
    put(behind);
    untold.current = oncePainted(() => {
      untold.current = null;
      tell.current(id, as, speed);
    });
  }

  useImperativeHandle(deck, () => ({
    send(as) {
      const card = stage.current?.querySelector<HTMLElement>('[data-place="0"]');
      if (!card) return;
      release();
      goes(card, as, 0, sizeOf(card), cardsBehind());
      stopLesson();
    },
  }));

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    dragged.current = false;
    if (held.current || !event.isPrimary || event.button !== 0) return;
    const card = (event.target as Element).closest<HTMLElement>("[data-sort-card]");
    if (!card || card.dataset.place !== "0" || !card.dataset.sortCard) return;
    stopLesson();
    const box = card.getBoundingClientRect();
    held.current = {
      id: card.dataset.sortCard,
      pointer: event.pointerId,
      card,
      behind: cardsBehind(),
      size: sizeOf(card),
      from: { x: event.clientX, y: event.clientY },
      at: { x: 0, y: 0 },
      x: 0,
      y: 0,
      grip: event.clientY < box.top + box.height / 2 ? 1 : -1,
      moving: false,
      sorts: false,
      trail: [],
    };
  }

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const hold = held.current;
    if (!hold || hold.pointer !== event.pointerId) return;
    if (!hold.moving) {
      if (Math.hypot(event.clientX - hold.from.x, event.clientY - hold.from.y) < SLOP) return;
      hold.moving = true;
      hold.from = { x: event.clientX, y: event.clientY };
      hold.at = whereIs(hold.card);
      stage.current?.setAttribute("data-held", "");
      stage.current?.setPointerCapture?.(hold.pointer);
    }
    hold.trail = [...hold.trail.slice(-7), { x: event.clientX, y: event.clientY, t: event.timeStamp }];
    hold.x = hold.at.x + event.clientX - hold.from.x;
    hold.y = followed(hold.at.y + event.clientY - hold.from.y);
    draw(hold);
  }

  function up(event: ReactPointerEvent<HTMLDivElement>) {
    const hold = held.current;
    if (!hold || hold.pointer !== event.pointerId) return;
    release();
    if (!hold.moving) return;
    const { vx, vy } = speedOf(hold.trail, event.timeStamp);
    const as = event.type === "pointerup" ? letGo(hold.x, hold.y, vx, vy, hold.size) : null;
    if (as) goes(hold.card, as, Math.hypot(vx, vy), hold.size, hold.behind);
    else settle(hold);
  }

  return (
    <div
      ref={stage}
      className={styles.stage}
      data-sort-stage=""
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClickCapture={(event) => {
        // The click that ends a drag is not a press on what was under it; one from the keyboard never is.
        if (!dragged.current || event.detail === 0) return;
        dragged.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {[
        ...shown.map((item, place) => <SortCard key={item.id} item={item} place={place} mixed={mixed} back={back?.id === item.id ? back.as : null} keys={keys} onGone={onGone} />).reverse(),
        ...leaving.map(({ item, as, speed }) => <SortCard key={item.id} item={item} place={0} mixed={mixed} out={as} speed={speed} back={null} keys={keys} onGone={onGone} />),
      ]}
    </div>
  );
}

/** The stack while the words are on their way: their edges only. */
export function BlankDeck() {
  return (
    <div className={styles.stage} aria-hidden="true">
      {[...PLACES].reverse().map((place) => (
        <div key={place.y} className={`${styles.card} rounded-[28px] border border-line bg-white`} style={{ transform: transformOf(place), opacity: place.seen }} />
      ))}
    </div>
  );
}

type SortCardProps = {
  item: VocabularyItem;
  place: number;
  mixed: boolean;
  /** Sorted, and on its way out. */
  out?: SortedAs;
  speed?: number;
  back: SortedAs | null;
  keys: RefObject<HTMLDivElement | null>;
  onGone: (id: string) => void;
};

const SortCard = memo(function SortCard({ item, place, mixed, out, speed = 0, back, keys, onGone }: SortCardProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const flight = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const card = ref.current;
    if (!card || (!out && !back)) return;
    if (!canAnimate()) {
      if (out) onGone(item.id);
      return;
    }
    if (out) {
      // The stamp stays where it was read.
      flight.current = sentOff.get(card) ?? sendOff(card, out, speed, sizeOf(card), keys.current);
      sentOff.delete(card);
      clearMarks(card, true);
      flight.current.finished.then(() => onGone(item.id), () => undefined);
      return;
    }

    // Taken back: in again from where it went, or from as far as it had got.
    const from = flight.current ? getComputedStyle(card).transform : transformOf(wayOut(back!, sizeOf(card), window.innerWidth, keyFrom(card, keys.current)));
    flight.current?.cancel();
    flight.current = null;
    clearMarks(card);
    card.style.transform = transformOf(PLACES[0]);
    card.animate([{ transform: from, opacity: 0.4 }, { opacity: 1, offset: 0.4 }, { transform: transformOf(PLACES[0]), opacity: 1 }], { duration: 380, easing: EASE_OUT });
  }, [out, back, speed, item.id, keys, onGone]);

  const first = place === 0 && !out;
  return (
    <div
      ref={ref}
      data-sort-card={item.id}
      data-place={out ? "out" : place}
      data-lean={out}
      aria-hidden={first ? undefined : true}
      inert={!first}
      style={{ transform: transformOf(PLACES[place]), opacity: PLACES[place].seen }}
      className={`${styles.card} rounded-[28px] border border-line bg-white`}
    >
      {/* Of the last of the three only the edge is ever seen. */}
      {place < 2 ? <SortFace item={item} mixed={mixed} /> : null}
      <span className={styles.edge} data-stamp="edge" aria-hidden="true" />
      {CHOICES.map((as) => (
        <span key={as} className={styles.stamp} data-stamp={as} aria-hidden="true">
          {t.quickSort.choices[as].label}
        </span>
      ))}
    </div>
  );
});

/** The word, how it is said, what it means, and where it was met. */
const SortFace = memo(function SortFace({ item, mixed }: { item: VocabularyItem; mixed: boolean }) {
  const { t } = useTranslation();
  const detail = t.vocabulary.detail;
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const { primary, secondary } = getVocabularyCardSides(item, learningLanguage, supportLanguage);
  const { text, language } = primary;
  const entries = useMemo(() => [{ text, language }], [text, language]);
  const kind = item.part_of_speech?.trim() ? detail.partOfSpeech[normalizePartOfSpeech(item.part_of_speech)] : null;
  const tag = getLanguage(language).speechTag;

  return (
    <div className={styles.face}>
      <div className={styles.kind} data-stamp="kind">
        {mixed ? <LanguageOriginBadge language={language} size="sm" /> : null}
        {kind}
      </div>
      <span className={styles.air} aria-hidden="true" />
      <div className={styles.wordRow}>
        <p className={styles.word} data-size={wordSize(text)} style={{ "--ems": unbrokenEms(text).toFixed(2) } as CSSProperties} lang={language} data-sort-word="">
          <SpokenText text={text} lang={tag} />
        </p>
        <SpeakKey
          text={text}
          lang={tag}
          label={insertValues(detail.listenAriaLabel, { text })}
          iconSize={14}
          className={`${styles.speak} hit-44 relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line`}
        />
      </div>
      <PronunciationBlock entries={entries} className={styles.reading} />
      <span className={styles.rule} aria-hidden="true" />
      {secondary.text ? <p className={styles.meaning} lang={secondary.language}>{secondary.text}</p> : null}
      {primary.example ? <p className={styles.example} lang={language}>{primary.example}</p> : null}
    </div>
  );
});
