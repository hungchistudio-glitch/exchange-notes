"use client";

import { useMemo, useSyncExternalStore } from "react";

import { useOptionalLearningLanguageContext } from "@/contexts/LearningLanguageContext";
import useMinuteTick from "@/hooks/useMinuteTick";
import { aiOffHereOnDevice } from "@/lib/ai/regionClient";
import { COACH_FINISHED, getCoachStep, getServerCoachStep, subscribeToCoach } from "@/lib/home/tutorialCoach";
import type { LanguageCode } from "@/lib/languages";
import { cleanReviewWords } from "@/lib/review/getTodaysReview";
import { isUnsorted } from "@/lib/review/quickSort";
import { metToday, NEW_A_DAY, todaysCards } from "@/lib/review/today";
import { storyWords } from "@/lib/story/pick";
import { keptStory } from "@/lib/story/todaysStory";
import { FEWEST_WORDS } from "@/lib/story/types";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   What else today's words are good for, on both homes
   (Chi, 2027-01-01: 做首頁的快速分類和今日故事)

   The story and the quick sort had one door each, on the review page, and
   most readers never open that page. Each is offered here when there is
   something in it, by the rule its door on the review page has:

   - the story while it waits to be read, or while there are words enough to
     write one. Once it is read, Home has nothing more to say of it today;
     the review page still has it, to read again.
   - the sort while more new words wait than a day brings out.

   Nothing while the tour is on: its card stands there, and it asks one thing
   at a time.
   ========================================================= */

export type TodaysWays = {
  /** `words` is how many it would be written with; `ready`, that it is written and on this device. */
  story: { ready: boolean; words: number } | null;
  /** How many words have never been asked nor sorted. */
  sort: number | null;
};

const askedToday = ({ last_reviewed_at: at }: VocabularyItem, now: number) => Boolean(at) && new Date(at!).toDateString() === new Date(now).toDateString();

/** Null when there is neither. Reads the device's own copy of the story, so it must not be called on the server. */
export function todaysWays(rows: readonly VocabularyItem[], learning: LanguageCode | undefined, now = Date.now()): TodaysWays | null {
  const kept = keptStory(now);
  /* Only today's cards and those answered today can be in it (lib/story/pick.ts):
     a library of two thousand is not read through on Home for six words. */
  const words = kept || aiOffHereOnDevice() ? 0 : storyWords({
    due: cleanReviewWords(todaysCards(rows, now).cards),
    all: cleanReviewWords(rows.filter((row) => askedToday(row, now))),
    met: metToday(rows, now),
  }, learning, now).length;
  const story = kept ? (kept.readAt ? null : { ready: true, words: kept.words.length }) : words >= FEWEST_WORDS ? { ready: false, words } : null;
  const unsorted = rows.filter(isUnsorted).length;
  const sort = unsorted > NEW_A_DAY ? unsorted : null;
  return story || sort ? { story, sort } : null;
}

export default function useTodaysWays(items: readonly VocabularyItem[], loading: boolean): TodaysWays | null {
  const learning = useOptionalLearningLanguageContext()?.learningLanguage;
  const coaching = useSyncExternalStore(subscribeToCoach, getCoachStep, getServerCoachStep) !== COACH_FINISHED;
  /* Words fall due, and the day ends, while the app stays open. */
  const minute = useMinuteTick();
  return useMemo(
    () => (loading || coaching ? null : todaysWays(items, learning)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, learning, loading, coaching, minute],
  );
}
