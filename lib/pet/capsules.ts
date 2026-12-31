import { dueInOrder, isNewWord, metToday, planToday } from "@/lib/review/today";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   Which words are letter capsules (Chi, 2026-12-30: 餵食就是複習 · 到期的字
   會變回膠囊，首頁永遠有東西可餵)

   A capsule was a kept word that Yumi had not eaten: fed once it was gone for
   good, and nothing was asked on the way. Of the 1,045 words fed by that day,
   924 had never been reviewed, and whoever had fed them all had nothing left
   on Home to do.

   Now a capsule is a word that is waiting to be asked, and feeding it is the
   answer (components/pet/useCapsuleQuestion.tsx). Whether she has had it
   before makes no difference: it is a capsule again when its day comes.

   In this order:

   - today's cards, as every other screen counts them (todaysCards): to
     review, the longest waiting first, then the day's new words;
   - a word forgotten a moment ago, on its way back. The reader was told that
     it floats back, so it is still seen, resting; it is asked again when its
     ten minutes are over;
   - every other word that is due: new ones beyond the day's ten. No number
     counts them and nobody is told to do them, but whoever goes on feeding
     may (what a reader starts themself has no daily limit).
   ========================================================= */

/** How many float round her on Standard's Home. */
export const FLOATING = 12;

type CapsuleWord = Pick<
  VocabularyItem,
  "id" | "created_at" | "next_review_at" | "last_reviewed_at" | "review_count" | "last_review_grade"
>;

/** Forgotten a few minutes ago, and not to be asked again until they are over. */
export const isResting = (word: CapsuleWord, now: number) =>
  word.last_review_grade === "again" && Date.parse(word.next_review_at ?? "") > now;

export type CapsuleQueue<Word> = {
  /** Every word that is a capsule now, the first to be asked first. */
  words: Word[];
  /** How many of them the day asks for: today's cards, and those resting. They come first. */
  today: number;
};

export function capsuleQueue<Word extends CapsuleWord>(words: readonly Word[], now: number): CapsuleQueue<Word> {
  const due = dueInOrder(words, now);
  const { cards } = planToday(due, isNewWord, metToday(words, now));
  const asked = new Set(cards.map((word) => word.id));
  const resting = words
    .filter((word) => isResting(word, now))
    .sort((a, b) => Date.parse(a.next_review_at!) - Date.parse(b.next_review_at!));
  return {
    words: [...cards, ...resting, ...due.filter((word) => !asked.has(word.id))],
    today: cards.length + resting.length,
  };
}

/** While others wait to be asked, no more than one place in this many holds a resting one. */
const RESTING_SHARE = 3;
const NONE_RESTING: ReadonlySet<string> = new Set();

/**
 * Which capsules stand on the screen, and in which place.
 *
 * One keeps its place for as long as it is a capsule: nothing on the screen
 * moves because another was eaten or fell due, and the place left free goes
 * to the first in the queue without one.
 *
 * Resting ones may hold a third of the places and no more. A reader who has
 * just forgotten a dozen words would otherwise look at a dozen that cannot
 * be fed, with others waiting; the ones back soonest give up their places,
 * so that the one forgotten last is still seen floating back.
 */
export function keepPlaces(
  before: readonly string[],
  queue: readonly string[],
  limit: number,
  resting: ReadonlySet<string> = NONE_RESTING,
): string[] {
  const waiting = new Set(queue);
  const places = Array.from({ length: limit }, (_, at) => {
    const id = before[at];
    return id !== undefined && waiting.delete(id) ? id : null;
  });

  const most = Math.max(1, Math.floor(limit / RESTING_SHARE));
  const free = () => places.filter((id) => id === null).length;
  let rest = places.filter((id) => id !== null && resting.has(id)).length;
  let toAsk = 0;
  for (const id of waiting) if (!resting.has(id)) toAsk += 1;

  for (const id of queue) {
    if (rest <= most || toAsk <= free()) break;
    const at = resting.has(id) ? places.indexOf(id) : -1;
    if (at < 0) continue;
    places[at] = null;
    waiting.add(id);
    rest -= 1;
  }

  /* The queue's own order, resting ones only up to their share; then, where
     nobody else is waiting, the rest of them. */
  const put = (id: string) => {
    const at = places.indexOf(null);
    if (at < 0) return;
    places[at] = id;
    waiting.delete(id);
    if (resting.has(id)) rest += 1;
  };
  for (const id of queue) if (waiting.has(id) && (!resting.has(id) || rest < most)) put(id);
  for (const id of queue) if (waiting.has(id)) put(id);

  return places.filter((id) => id !== null);
}
