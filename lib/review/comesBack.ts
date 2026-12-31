import { plural } from "@/lib/i18n/format";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { nextReview, waitFor, type Scheduled } from "@/lib/review/schedule";
import type { ReviewGrade } from "@/types/vocabulary";

type Words = TranslationDictionary["review"]["comesBack"];

/** So many days from now, as a key or a line says it: "in 10 min", "in 6 days". */
export function waitSaid(days: number, words: Words, locale: string): string {
  const { count, unit } = waitFor(days);
  const said = { count: count.toLocaleString(locale) };
  if (unit === "minutes") return plural(count, locale, words.minutes, words.minutes, said);
  if (unit === "days") return plural(count, locale, words.day, words.days, said);
  if (unit === "months") return plural(count, locale, words.month, words.months, said);
  return plural(count, locale, words.year, words.years, said);
}

/** When a word comes back if it is answered so at `now`: under each key of an answer. */
export const comesBack = (word: Scheduled, grade: ReviewGrade, now: number, words: Words, locale: string) =>
  waitSaid(nextReview(word, grade, now).review_interval, words, locale);
