import { sortedAs } from "@/lib/review/quickSort";
import { todaysCards } from "@/lib/review/today";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   How well a word is remembered now, as light (Chi, 2026-12-31: 亮度就是記憶)

   Word Yumi's cards shine by it: a word just answered is the brightest, and
   it dims as the days go by, the way memory does, down to DUE_LIGHT of its
   best by the day it is due again and on from there while it waits. Worked
   out from the review dates every word already has; nothing new is kept.

   How bright it starts is how it was answered: "again" is a word that was
   forgotten, and hard is less sure than good or easy. A word never answered
   has a light of its own, neither bright nor dim: nobody has been asked it.
   One the reader has sorted as known (lib/review/quickSort.ts) shines by
   what they said of it, until its check says more.
   ========================================================= */

/** Never answered. */
export const NEW_LIGHT = 0.45;
/** What is left of a word's light on the day it is due again. */
export const DUE_LIGHT = 0.45;
/** The least a word shines, however long ago it was. */
export const LEAST_LIGHT = 0.14;

const BEST: Record<string, number> = { again: 0.35, hard: 0.75, good: 1, easy: 1 };
/** Said to be known, never asked. */
const KNOWN_BEST = 0.9;
const DAY = 86_400_000;

type Reviewed = Pick<VocabularyItem, "last_reviewed_at" | "next_review_at" | "review_count" | "correct_count" | "last_review_grade" | "sorted_as">;

export function wordLight(word: Reviewed, now: number): number {
  const answered = Date.parse(word.last_reviewed_at ?? "");
  if (!Number.isFinite(answered)) return NEW_LIGHT;
  // Rows from before grades were kept: right at least once, or not.
  const best = sortedAs(word) === "known" ? KNOWN_BEST : BEST[word.last_review_grade ?? ""] ?? ((word.correct_count ?? 0) > 0 ? 1 : 0.6);
  const due = Date.parse(word.next_review_at ?? "");
  // At least half a day: a word asked again in ten minutes is not forgotten in twenty.
  const until = Math.max(DAY / 2, Number.isFinite(due) ? due - answered : DAY);
  const gone = Math.max(0, now - answered) / until;
  return Math.max(LEAST_LIGHT, best * Math.pow(DUE_LIGHT, gone));
}

const WEEK = 7 * DAY;

/**
 * Everything about these words that goes by the clock, read once: how each
 * shines, today's cards (as every other screen counts them), and how many
 * are remembered well or were saved this week. Well is answered, and still
 * brighter than a word is on the day it is due again.
 */
export function memoryOf(words: readonly VocabularyItem[], canBeAsked: (word: VocabularyItem) => boolean, now = Date.now()) {
  const lights = new Map(words.map((word) => [word.id, wordLight(word, now)]));
  return {
    now,
    lights,
    today: todaysCards(words.filter(canBeAsked), now),
    strong: words.filter((word) => word.last_reviewed_at && (lights.get(word.id) ?? 0) > DUE_LIGHT).length,
    week: words.filter((word) => now - (Date.parse(word.created_at) || 0) < WEEK).length,
  };
}
