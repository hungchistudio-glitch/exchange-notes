"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { mapReviewWord } from "@/lib/review/getTodaysReview";
import { beginReviewRound, saveReviewResult } from "@/lib/review/saveReviewResult";
import { nextReview } from "@/lib/review/schedule";
import type { ReviewUpdate } from "@/lib/review/sm2";
import { ROUND_CARDS } from "@/lib/review/today";
import { tellReviewEnergyHere } from "@/lib/shop/energy";
import type { VocabularyItem } from "@/lib/types/app";
import type { ReviewGrade } from "@/types/vocabulary";

/* =========================================================
   Word Yumi's quick quiz: rounds of words asked where they stand
   (Chi, 2026-11-29: 原地快問快答; put right, 2026-12-31)

   A round is at most ROUND_CARDS, like any other, and the end of one offers
   the next. Its first card is there at the tap: the round is opened behind
   it, and the first answer waits for that, not the reader.

   An answer is a review like any other. At the tap the word takes the place
   the device works out for it (lib/review/schedule.ts), so she lights up
   under the finger; then what was saved replaces that, or, where it could
   not be, the word goes back to how it was. Each one is kept in the library
   the moment it is saved, whether the quiz, or the whole room, is still
   open: until 2026-12-31 they were kept when the quiz was finished, and a
   room closed half way had Home ask the same words again.
   ========================================================= */

/** How long an answered card stays, so its word is seen to light up. */
const SEEN_MS = 420;

export type QuickQuiz = {
  /** This round's own id, the one the database has it under. */
  id: string;
  /** The round's words, and those that wait for the next one. */
  words: readonly string[];
  rest: readonly string[];
  index: number;
  /** When the card was turned over, in milliseconds; null while only its word is shown. */
  revealedAt: number | null;
  /** The answer being saved. */
  saving: ReviewGrade | null;
  error: boolean;
  /** Its last card is answered: what it came to. */
  done: boolean;
  answered: number;
  mastered: number;
};

/** A word the review can ask: it has a word and a meaning (as the review page reads them). */
export const reviewable = (item: VocabularyItem) => {
  let can = askable.get(item);
  if (can === undefined) {
    const word = mapReviewWord(item as unknown as Parameters<typeof mapReviewWord>[0]);
    can = Boolean(word.term && word.translation);
    askable.set(item, can);
  }
  return can;
};
/** Worked out once for each row: every answer asks it of the whole library again. */
const askable = new WeakMap<VocabularyItem, boolean>();

const later = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export default function useQuickQuiz({
  items,
  keep,
  onAnswer,
}: {
  /** The view's words, as the library has them. */
  items: readonly VocabularyItem[];
  /** An answer is saved: the library's row has its new place. */
  keep: (item: VocabularyItem) => void;
  /** A word is answered, at the tap: as it was, and as it stands now. */
  onAnswer?: (to: VocabularyItem, from: VocabularyItem) => void;
}) {
  const [quiz, setQuiz] = useState<QuickQuiz | null>(null);
  /* This visit's answers: on each word until the library's row says the same, or later. */
  const [answers, setAnswers] = useState<ReadonlyMap<string, ReviewUpdate>>(new Map());
  const words = useMemo(() => (answers.size === 0 ? items : items.map((item) => withAnswer(item, answers.get(item.id)))), [items, answers]);
  const byId = useMemo(() => new Map(words.map((item) => [item.id, item])), [words]);
  const round = useRef<Promise<string | undefined>>(Promise.resolve(undefined));
  const latest = useRef({ quiz, byId, keep, onAnswer });
  useEffect(() => {
    latest.current = { quiz, byId, keep, onAnswer };
  });

  /* What the answers pay is said once, when the quiz is over, rather than in
     a card over every answer (lib/shop/energy.ts). */
  const asking = quiz !== null && !quiz.done;
  useEffect(() => {
    if (!asking) return;
    const over = tellReviewEnergyHere();
    return () => over(0);
  }, [asking]);

  const start = useCallback((ids: readonly string[]) => {
    const queue = ids.filter((id) => {
      const item = latest.current.byId.get(id);
      return item !== undefined && reviewable(item);
    });
    if (queue.length === 0) return false;
    const asked = queue.slice(0, ROUND_CARDS);
    const id = crypto.randomUUID();
    // Without its round an answer still counts; only what the whole round adds is lost.
    round.current = beginReviewRound(asked, id).then(() => id, (error) => {
      console.error(error);
      return undefined;
    });
    setQuiz({ id, words: asked, rest: queue.slice(ROUND_CARDS), index: 0, revealedAt: null, saving: null, error: false, done: false, answered: 0, mastered: 0 });
    return true;
  }, []);

  const reveal = useCallback(() => {
    setQuiz((now) => (now && !now.done && now.revealedAt === null ? { ...now, revealedAt: Date.now() } : now));
  }, []);

  const grade = useCallback(async (given: ReviewGrade) => {
    const { quiz: asked, byId: known, keep: keepWord, onAnswer: tell } = latest.current;
    if (!asked || asked.done || asked.saving || asked.revealedAt === null) return;
    const word = known.get(asked.words[asked.index]);
    if (!word) return;
    // One answer a card: a second tap before the next render finds it saving.
    latest.current = { ...latest.current, quiz: { ...asked, saving: given } };
    /** On this card, unless the quiz has gone on, or gone, meanwhile. */
    const here = (change: (now: QuickQuiz) => QuickQuiz) =>
      setQuiz((now) => (now && now.id === asked.id && now.index === asked.index ? change(now) : now));
    const put = (update: ReviewUpdate | null) =>
      setAnswers((now) => {
        const next = new Map(now);
        if (update) next.set(word.id, update);
        else next.delete(word.id);
        return next;
      });

    const guess = nextReview(word, given);
    here((now) => ({ ...now, saving: given, error: false }));
    put(guess);
    tell?.({ ...word, ...guess } as VocabularyItem, word);
    const seen = later(SEEN_MS);
    try {
      const update = await saveReviewResult(word, given, await round.current);
      put(update);
      keepWord({ ...word, ...update } as VocabularyItem);
      await seen;
      here((now) => {
        const next = {
          ...now,
          saving: null,
          answered: now.answered + 1,
          mastered: now.mastered + (update.status === "mastered" && word.status !== "mastered" ? 1 : 0),
        };
        return now.index + 1 < now.words.length ? { ...next, index: now.index + 1, revealedAt: null } : { ...next, done: true };
      });
    } catch (error) {
      console.error(error);
      put(null);
      here((now) => ({ ...now, saving: null, error: true }));
    }
  }, []);

  /** Ends it, wherever it is; what was answered is saved already. */
  const close = useCallback(() => setQuiz(null), []);

  return {
    quiz,
    /** The view's words as they stand now, with this visit's answers on them; and each by its id. */
    words,
    byId,
    start,
    reveal,
    grade,
    close,
  };
}

/** A word with this visit's answer on it, until the library's own row has caught up. */
export function withAnswer(item: VocabularyItem, answer: ReviewUpdate | undefined): VocabularyItem {
  if (!answer) return item;
  const own = Date.parse(item.last_reviewed_at ?? "") || 0;
  return own >= (Date.parse(answer.last_reviewed_at ?? "") || 0) ? item : ({ ...item, ...answer } as VocabularyItem);
}
