"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import type { Cookie } from "@/lib/pet/types";
import type { AnsweredWord, GradedCard } from "@/lib/review/saveReviewResult";
import type { VocabularyItem } from "@/lib/types/app";
import type { ReviewGrade } from "@/types/vocabulary";

/* =========================================================
   Feeding her a capsule is answering its word (Chi, 2026-12-30: 餵食就是複習
   · 嘴邊先問一次)

   A capsule given to Yumi, or tapped, goes to her mouth and waits there while
   she asks: the word alone, then its meaning, and whether it came back. It is
   a review like any other, saved the same way. Remembered, she eats it;
   forgotten, nothing is taken away and it floats back, to be asked again in
   ten minutes.

   Both homes and the library ask through this. The capsules are theirs to
   move, so they hand over what is to happen once she has her answer; the
   card and what it needs (CapsuleQuestion.tsx) come in a quiet moment, ahead
   of the first capsule.
   ========================================================= */

export type Point = { x: number; y: number };

/**
 * Asks the word of a capsule held at `mouth`, a point in the window. `done`
 * hears whether she eats it: once, whatever happens to the card, and in the
 * press itself, while the word is still a capsule on the page.
 */
export type AskCapsule = (cookie: Cookie, done: (eaten: boolean) => void, mouth?: Point | null) => void;

/** Where an answer goes: the database (gradeCard), or nowhere on a review screen without an account. */
export type SaveAnswer = (word: AnsweredWord, grade: ReviewGrade) => Promise<GradedCard>;

export type AskedCapsule = {
  turn: number;
  cookie: Cookie;
  /** The word as it was when she asked: answering it changes the row under the card. */
  item: VocabularyItem;
  mouth: Point | null;
  /** True for the first who says it, and only that one is heard: none is once the card is being put away. */
  done: (eaten: boolean) => boolean;
};

type Card = typeof import("./CapsuleQuestion").default;

let coming: Promise<Card> | null = null;
/** Asked for again if it did not come: the phone may have a signal by then. */
const fetchCard = () => (coming ??= import("./CapsuleQuestion").then(
  (module) => module.default,
  (error) => {
    coming = null;
    throw error;
  },
));

export default function useCapsuleQuestion({ items, updateItem, save }: {
  items: readonly VocabularyItem[];
  /** The library's row, with its new place in the schedule. */
  updateItem: (item: VocabularyItem) => void;
  save?: SaveAnswer;
}): { ask: AskCapsule; question: ReactNode } {
  const [Card, setCard] = useState<Card | null>(null);
  const [asked, setAsked] = useState<AskedCapsule | null>(null);
  const rows = useRef(items);
  useEffect(() => { rows.current = items; }, [items]);
  /* The one she is asking about, for the next press; the state is for drawing it. */
  const current = useRef<AskedCapsule | null>(null);
  const turns = useRef(0);
  /** Asked for with a key, not a finger. */
  const byKeyboard = useRef(false);

  const kept = items.length > 0;
  useEffect(() => {
    if (!kept) return;
    let here = true;
    // Fetched itself: the library makes no 3D Yumi, and had no other use for it.
    void import("@/lib/yumi3d/prepareWhenIdle").then(({ prepareWhenIdle }) => {
      if (here) prepareWhenIdle(async () => {
        if (!here) return;
        const card = await fetchCard();
        if (here) setCard(() => card);
      });
    }).catch(() => undefined);
    return () => { here = false; };
  }, [kept]);

  const put = useCallback((next: AskedCapsule | null) => {
    current.current = next;
    setAsked(next);
  }, []);

  const ask = useCallback<AskCapsule>((cookie, done, mouth = null) => {
    current.current?.done(false);
    const item = rows.current.find((row) => row.id === cookie.id);
    if (!item) {
      put(null);
      done(false);
      return;
    }
    byKeyboard.current = document.activeElement?.matches("[data-yumi-cookie]:focus-visible") ?? false;
    let heard = false;
    const next: AskedCapsule = {
      turn: turns.current += 1,
      cookie,
      item,
      mouth,
      done: (eaten) => {
        if (heard) return false;
        heard = true;
        done(eaten);
        return true;
      },
    };
    put(next);
    fetchCard().then((card) => setCard(() => card), () => {
      next.done(false);
      if (current.current === next) put(null);
    });
  }, [put]);

  const gone = useCallback((turn: number) => {
    if (current.current?.turn !== turn) return;
    // Told already, unless the card went before it had come.
    current.current.done(false);
    put(null);
    /* The capsule it was opened from has been eaten, and the focus would be
       nowhere: whoever answers by keyboard or screen reader has the next one. */
    if (byKeyboard.current) requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      document.querySelector<HTMLElement>("[data-yumi-cookie]:not([data-resting])")?.focus({ preventScroll: true });
    });
  }, [put]);

  return {
    ask,
    question: Card ? <Card asked={asked} rows={rows} updateItem={updateItem} save={save} onGone={gone} /> : null,
  };
}
