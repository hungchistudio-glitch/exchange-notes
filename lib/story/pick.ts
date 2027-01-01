import type { LanguageCode } from "@/lib/languages";
import type { ReviewWord, ReviewWords } from "@/lib/review/getTodaysReview";
import { planToday } from "@/lib/review/today";

import { FEWEST_WORDS, MOST_WORDS } from "./types";

/* =========================================================
   Which of today's words the story is made of

   Those the review would ask first, in its order; and, for somebody who has
   done their reviews already, the ones they answered today, so that there is
   still a story to read. All in one pair of languages: the one being learned
   where it has enough, or else the pair that has the most.
   ========================================================= */

/** Too long to sit inside an easy sentence. */
const LONGEST = 40;
const sameDay = (time: number, now: number) => time > 0 && new Date(time).toDateString() === new Date(now).toDateString();

export function storyWords({ due, all, met }: ReviewWords, learning: LanguageCode | undefined, now = Date.now()): ReviewWord[] {
  const today = planToday(due, (word) => Boolean(word.fresh), met).cards;
  const chosen = new Set(today.map((word) => word.id));
  const done = all.filter((word) => !chosen.has(word.id) && sameDay(word.lastAsked ?? 0, now)).sort((a, b) => (b.lastAsked ?? 0) - (a.lastAsked ?? 0));
  const pairs = new Map<string, ReviewWord[]>();
  for (const word of [...today, ...done]) {
    if (word.term.length > LONGEST) continue;
    const pair = `${word.termLanguage} ${word.translationLanguage}`;
    pairs.set(pair, [...(pairs.get(pair) ?? []), word]);
  }
  const enough = [...pairs.values()].filter((words) => words.length >= FEWEST_WORDS).sort((a, b) => b.length - a.length);
  return (enough.find(([word]) => word.termLanguage === learning) ?? enough[0] ?? []).slice(0, MOST_WORDS);
}
