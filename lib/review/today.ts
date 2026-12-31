/* =========================================================
   Today's cards (Chi, 2026-12-27: 每輪最多 20 張，新字每天最多 10 個，先複習舊的)

   A kept word is due the moment it is kept, so whoever kept hundreds had
   hundreds due, and a review dealt them all as one round: eight rounds of
   over 200 cards were begun and not one was finished, 2.3 answers in on
   average. So what is due is told apart:

   - to review: answered before, and its day has come. All of these, the
     longest waiting first.
   - new: never answered. Those the reader has sorted to be learned
     (lib/review/quickSort.ts; Chi, 2026-12-31: 明天先出來), the first sorted
     first; then the newest kept first, while where it came from is still
     fresh; and at most NEW_A_DAY of them a day. The rest wait, and the review
     page says how many.

   And a round is at most ROUND_CARDS, whatever it is a round of; the next
   one is offered when it is done.

   "Met today" is read off the rows: answered today, for the first time. A
   row does not say when its first answer was, only how many there have
   been, so one answered again the same day would look like an old word and
   free its place for another new one. This device remembers the first
   answers it saved today (noteFirstAnswer), which covers that. A word the
   reader had sorted as known is only being checked, and is no new word.
   ========================================================= */

export const ROUND_CARDS = 20;
export const NEW_A_DAY = 10;

type Scheduled = {
  id: string;
  created_at?: string | null;
  next_review_at?: string | null;
  last_reviewed_at?: string | null;
  review_count?: number | null;
  sorted_as?: string | null;
  sorted_at?: string | null;
};

const at = (value: string | null | undefined) => Date.parse(value ?? "") || 0;
const localDay = (time: number) => new Date(time).toDateString();

export const isDueAt = (row: Scheduled, now: number) => !row.next_review_at || at(row.next_review_at) <= now;

/** Never answered yet. */
export const isNewWord = (row: Scheduled) => !row.last_reviewed_at && !((row.review_count ?? 0) > 0);

/* ---- the first answers saved on this device today ---- */

const KEY = "exchange-notes:first-answers";
let memory: { day: string; ids: string[] } | null = null;

function firstAnswers(now: number): ReadonlySet<string> {
  const day = localDay(now);
  if (memory?.day !== day) {
    memory = { day, ids: [] };
    try {
      const kept = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as typeof memory;
      if (kept?.day === day && Array.isArray(kept.ids)) memory.ids = kept.ids.filter((id) => typeof id === "string");
    } catch { /* Nothing kept, or nowhere to keep it: this visit's memory is enough. */ }
  }
  return new Set(memory.ids);
}

/** A word was answered for the first time just now. */
export function noteFirstAnswer(id: string, now = Date.now()) {
  if (firstAnswers(now).has(id) || !memory) return;
  memory.ids.push(id);
  try { window.localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* Kept for this visit. */ }
}

export function resetFirstAnswersForTests() {
  memory = null;
}

/** How many of these words were met for the first time today. */
export function metToday(rows: readonly Scheduled[], now: number): number {
  const day = localDay(now);
  const first = firstAnswers(now);
  return rows.filter((row) =>
    Boolean(row.last_reviewed_at)
    && row.sorted_as !== "known"
    && localDay(at(row.last_reviewed_at)) === day
    && (row.review_count === 1 || first.has(row.id)),
  ).length;
}

/* ---- the day's cards ---- */

/** What is due, in the order it is asked: to review, longest waiting first; then new, those sorted to be learned before the newest kept. */
export function dueInOrder<Row extends Scheduled>(rows: readonly Row[], now: number): Row[] {
  const due = rows.filter((row) => isDueAt(row, now));
  const fresh = due.filter(isNewWord);
  return [
    ...due.filter((row) => !isNewWord(row)).sort((a, b) => at(a.next_review_at) - at(b.next_review_at)),
    ...fresh.filter((row) => row.sorted_as === "learn").sort((a, b) => at(a.sorted_at) - at(b.sorted_at)),
    ...fresh.filter((row) => row.sorted_as !== "learn").sort((a, b) => at(b.created_at) - at(a.created_at)),
  ];
}

export type Today<Word> = {
  /** Today's cards: what is to be reviewed, then the day's new words. */
  cards: Word[];
  review: number;
  fresh: number;
  /** New words left for another day. */
  waiting: number;
};

/** Today's cards out of what is due (in order), `met` new words having been met today already. */
export function planToday<Word>(due: readonly Word[], isNew: (word: Word) => boolean, met: number): Today<Word> {
  const review = due.filter((word) => !isNew(word));
  const all = due.filter(isNew);
  const fresh = all.slice(0, Math.max(0, NEW_A_DAY - met));
  return { cards: [...review, ...fresh], review: review.length, fresh: fresh.length, waiting: all.length - fresh.length };
}

/** The same, straight from library rows: what both homes, the library and Word Yumi count. */
export function todaysCards<Row extends Scheduled>(rows: readonly Row[], now: number): Today<Row> {
  return planToday(dueInOrder(rows, now), isNewWord, metToday(rows, now));
}
