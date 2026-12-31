import { isNewWord } from "@/lib/review/today";
import type { SortedAs, VocabularyItem } from "@/lib/types/app";

/* =========================================================
   Quick sort (Chi, 2026-12-31: 快速分類 · 還沒看過的字，一張張滑過去。右邊
   「會了」：一個月後再確認。左邊「要學」：明天先出來。)

   At ten new words a day a library of a thousand takes three months to go
   through once, most of it spent on words the reader knows already. Here
   they say which is which, one card after another:

   - known: checked once, a month on, with the reviews. Right then, and it is
     mastered; forgotten, and it is learned from the start.
   - learn: still a new word, but it comes out from the next day, before the
     new ones nobody has sorted (dueInOrder, lib/review/today.ts).
   - later: put aside until the reader looks at it again, here or in a group
     of words they open themself.

   Only a word that has never been asked can be sorted: an answer says more
   than a sort does. Sorting pays nothing.

   The database decides (private.sort_words, *_quick_sort.sql). `sortedRow`
   is the same rule on the phone, for its own copy until the database has
   answered. One thing only the database knows: at most ten checks fall on
   one day, so a known word's day may turn out to be a later one.
   ========================================================= */

const DAY = 86_400_000;
/** A known word is checked at the start of the thirtieth day from the one it was sorted on. */
export const KNOWN_DAYS = 30;
/** As good as never: what reads a due date reads "not now". */
export const LATER_DAYS = 3650;
/** One step short of mastered: the check is the last one (lib/review/schedule.ts). */
const KNOWN_STEPS = 4;

const time = (value: string | null | undefined) => Date.parse(value ?? "") || 0;
const unasked = (row: Pick<VocabularyItem, "review_count">) => !((row.review_count ?? 0) > 0);

/** Never asked, and nothing said of it: a card to sort. */
export const isUnsorted = (row: VocabularyItem) => isNewWord(row) && !row.sorted_as;

/** What was said of a word that has not been asked since; null once it has. */
export const sortedAs = (row: Pick<VocabularyItem, "review_count" | "sorted_as">): SortedAs | null => (unasked(row) ? row.sorted_as ?? null : null);

/** The cards to sort, newest kept first, as new words are asked. */
export const toSort = (rows: readonly VocabularyItem[]): VocabularyItem[] =>
  rows.filter(isUnsorted).sort((a, b) => time(b.created_at) - time(a.created_at));

/** The words put aside, the ones put aside longest ago first. */
export const putAside = (rows: readonly VocabularyItem[]): VocabularyItem[] =>
  rows.filter((row) => sortedAs(row) === "later").sort((a, b) => time(a.sorted_at) - time(b.sorted_at));

/** How many cards there are to sort; null when there is not even one put aside to look at again. */
export function leftToSort(rows: readonly VocabularyItem[]): number | null {
  const left = rows.filter(isUnsorted).length;
  return left > 0 || rows.some((row) => sortedAs(row) === "later") ? left : null;
}

/** When the reader's next day begins. */
export function nextDay(now: number): number {
  const day = new Date(now);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
}

/**
 * A word's row once it is sorted as `as` at `at`, or taken back (null). One
 * asked since stays as it is, and so does one sorted later, or at that very
 * moment: that is this sort, back from the database with the day it gave.
 */
export function sortedRow(row: VocabularyItem, as: SortedAs | null, at: number, tomorrow = nextDay(at)): VocabularyItem {
  if (!unasked(row) || time(row.sorted_at) >= at) return row;
  const known = as === "known";
  const due =
    known ? tomorrow + (KNOWN_DAYS - 1) * DAY
    : as === "learn" ? tomorrow
    : as === "later" ? at + LATER_DAYS * DAY
    : Math.min(time(row.created_at) || at, at);
  return {
    ...row,
    sorted_as: as,
    sorted_at: new Date(at).toISOString(),
    next_review_at: new Date(due).toISOString(),
    last_reviewed_at: known ? new Date(at).toISOString() : null,
    review_interval: known ? Math.round(((due - at) / DAY) * 1000) / 1000 : 0,
    review_repetitions: known ? KNOWN_STEPS : 0,
    // What the reader set by hand stays, unless it was this that moved it.
    status:
      known && row.status === "new" ? "learning"
      : !known && row.sorted_as === "known" && row.status === "learning" ? "new"
      : row.status,
  };
}

/** What has been said of words on this page, by id, and when. */
export type Sorts = ReadonlyMap<string, { as: SortedAs | null; at: number }>;

/** The library with those sorts in it: itself, if they are in it already. */
export function withSorts(rows: VocabularyItem[], sorts: Sorts): VocabularyItem[] {
  let changed = false;
  const next = rows.map((row) => {
    const sort = sorts.get(row.id);
    const now = sort ? sortedRow(row, sort.as, sort.at) : row;
    changed ||= now !== row;
    return now;
  });
  return changed ? next : rows;
}

/** Where the database says a sorted word now stands: the part of its row that sorting or an answer changes. */
export type SortedReply = Pick<
  VocabularyItem,
  | "id" | "sorted_as" | "sorted_at" | "status" | "next_review_at" | "last_reviewed_at" | "review_interval" | "review_ease" | "review_count"
  | "correct_count" | "review_repetitions" | "review_lapses" | "retention_score" | "last_review_grade"
>;

export function sortedReplies(data: unknown): SortedReply[] {
  return Array.isArray(data)
    ? data.filter((row): row is SortedReply => Boolean(row) && typeof row === "object" && typeof (row as SortedReply).id === "string" && "next_review_at" in (row as object))
    : [];
}
