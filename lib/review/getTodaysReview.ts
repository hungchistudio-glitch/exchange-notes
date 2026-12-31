import { DEFAULT_LEARNING_PAIR, isLanguageCode, type LanguageCode } from "@/lib/languages";
import { applyPending, readOutbox } from "@/lib/offline/vocabulary";
import { hardness, type AskedWord } from "@/lib/review/hardness";
import { sortedAs } from "@/lib/review/quickSort";
import { scheduleOf, type Scheduled } from "@/lib/review/schedule";
import { dueInOrder, isNewWord, metToday } from "@/lib/review/today";
import { readAllRows } from "@/lib/supabase/allRows";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import { lastDeviceUser, noSessionOffline } from "@/lib/supabase/deviceUser";
import type { SortedAs, VocabularyItem } from "@/lib/types/app";

/* =========================================================
   Review words carry their own languages

   This used to hand the review screen `english` and `chinese`, and the
   screen believed it: the prompt was spoken with a zh-TW voice and the
   answer with an en-US one, hard-coded, for every card in the queue. A
   French word read aloud by a Mandarin voice is not an accent, it is a
   different word, and no amount of repetition teaches the right one.

   So a review word says what language each of its two sides is in, read off
   the row rather than assumed, and the screen speaks each side with the
   voice that side is actually in.
   ========================================================= */

export type ReviewWord = {
  id: string;
  /** The headword, in the language the row was saved in. */
  term: string;
  termLanguage: LanguageCode;
  /** Its gloss, in the language the row was glossed in. */
  translation: string;
  translationLanguage: LanguageCode;
  termExample?: string | null;
  translationExample?: string | null;
  /** The word's kind, for a review of one kind (lib/review/scope.ts). */
  category?: string;
  /** How hard it has been for this reader (lib/review/hardness.ts); higher is harder. */
  hard?: number;
  /** Never answered yet; only so many of these come out a day (lib/review/today.ts). */
  fresh?: boolean;
  /** When it was last answered, in milliseconds; 0 for never. */
  lastAsked?: number;
  /** What the reader said of it before it was ever asked (lib/review/quickSort.ts). */
  sorted?: SortedAs | null;
  /** Its place in the schedule: what each grade would make of it (lib/review/schedule.ts). */
  schedule?: Scheduled;
};

type VocabularyRow = Record<string, unknown>;
type ScheduledRow = Parameters<typeof isNewWord>[0];

function optionalString(
  value: unknown,
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();

  return normalized || null;
}

function requiredString(
  value: unknown,
): string {
  return optionalString(value) ?? "";
}

/**
 * A language code off a row, or the pair's own default.
 *
 * Every row in the table has carried both codes since the axis widening, so
 * the fallback is for a row read back mid-migration rather than for an
 * expected case — and it falls back to the pair the app has always taught
 * rather than to whatever the reader is studying now, which would be the
 * exact mistake this file exists to stop making.
 */
function languageOf(value: unknown, fallback: LanguageCode): LanguageCode {
  return isLanguageCode(value) ? value : fallback;
}

/**
 * A row as the review screen reads it. Exported for the scoped review's
 * counts (lib/review/scope.ts), so a count shown before a review and the
 * queue the review builds come from the same reading of the same row.
 */
export function mapReviewWord(
  row: VocabularyRow,
): ReviewWord {
  const termLanguage = languageOf(
    row.word_language,
    DEFAULT_LEARNING_PAIR[0],
  );

  const translationLanguage = languageOf(
    row.translation_language,
    DEFAULT_LEARNING_PAIR[1],
  );

  /*
   * The map first, the pair as the fallback — the same order the vocabulary
   * cards read in, so a word looks and sounds the same in review as it does
   * in the list it came from.
   */
  const texts = (row.texts ?? {}) as Partial<Record<LanguageCode, string>>;
  const examples = (row.examples ?? {}) as Partial<
    Record<LanguageCode, string>
  >;

  const term =
    optionalString(texts[termLanguage]) ?? requiredString(row.word);

  return {
    id: requiredString(row.id),

    term,
    termLanguage,

    translation:
      optionalString(texts[translationLanguage]) ??
      requiredString(row.translation),
    translationLanguage,

    termExample:
      optionalString(examples[termLanguage]) ??
      optionalString(row.example_sentence),

    translationExample:
      optionalString(examples[translationLanguage]) ??
      optionalString(row.translated_example),

    category: optionalString(row.category) ?? undefined,

    hard: hardness(row as AskedWord, term),
    fresh: isNewWord(row as ScheduledRow),
    lastAsked: Date.parse(optionalString(row.last_reviewed_at) ?? "") || 0,
    sorted: sortedAs(row as unknown as VocabularyItem),
    schedule: scheduleOf(row as Scheduled),
  };
}

export function cleanReviewWords(
  rows: VocabularyRow[],
): ReviewWord[] {
  return rows
    .map(mapReviewWord)
    .filter(
      (word) =>
        Boolean(
          word.id &&
            word.term &&
            word.translation,
        ),
    );
}

async function getCurrentUserId() {
  const supabase = createClient();

  const user = await getSessionUser(supabase);

  return {
    supabase,
    userId: user?.id ?? null,
  };
}

export async function getTodaysReview(): Promise<
  ReviewWord[]
> {
  const { supabase, userId } =
    await getCurrentUserId();

  if (!userId) {
    // An account on this device but no session: offline, not empty.
    if (lastDeviceUser()) throw noSessionOffline();
    return [];
  }

  const now = new Date().toISOString();

  const rows = await readAllRows<VocabularyRow>(
    (from, to) => supabase
      .from("vocabulary_items")
      .select("*")
      .eq("user_id", userId)
      // Rows created while the review column was nullable must not disappear
      // from every queue during a rolling migration.
      .or(`next_review_at.is.null,next_review_at.lte.${now}`)
      .order("next_review_at", {
        ascending: true,
        nullsFirst: true,
      })
      .order("id")
      .range(from, to),
    (row) => String(row.id),
  );

  return cleanReviewWords(rows);
}

/** Every word the reader has, newest first. */
function readLibrary(supabase: ReturnType<typeof createClient>, userId: string) {
  return readAllRows<VocabularyRow>(
    (from, to) => supabase
      .from("vocabulary_items")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to),
    (row) => String(row.id),
  );
}

export type ReviewWords = {
  due: ReviewWord[];
  all: ReviewWord[];
  met: number;
};

/** The same three, out of any rows: the server's, or the ones on this phone (Chi, 2026-12-29: 沒訊號也能複習). */
export function reviewWordsOf(rows: readonly VocabularyItem[], now = Date.now()): ReviewWords {
  return {
    due: cleanReviewWords(dueInOrder(rows, now)),
    all: cleanReviewWords([...rows]),
    met: metToday(rows, now),
  };
}

/**
 * What is due and the whole library, from one read.
 *
 * The review screen asked for both at once, as two queries over the same
 * table — the second a `select *` of every word the reader owns, which the
 * first is a subset of. On 2026-09-28 that was two round trips (after two
 * auth checks) before the screen could show a card. What is due is now worked
 * out here from the library: no schedule yet, or due by now, in the order
 * lib/review/today.ts asks it in.
 *
 * `due` is everything due, new words included; how many of those come out
 * today is the screen's to work out (planToday), for the language chosen
 * there, from `met`: how many new words have been met today already.
 */
export async function getReviewWords(): Promise<ReviewWords> {
  const { supabase, userId } = await getCurrentUserId();

  if (!userId) {
    // An account on this device but no session: offline, not empty.
    if (lastDeviceUser()) throw noSessionOffline();
    return { due: [], all: [], met: 0 };
  }

  /* Answers still on their way are laid over what the server says, or the
     cards just answered would be dealt again. Read before it is asked: one
     that arrives meanwhile is in its rows, and is not counted twice. */
  const waiting = await readOutbox().catch(() => []);
  const rows = await readLibrary(supabase, userId);
  return reviewWordsOf(applyPending(rows as unknown as VocabularyItem[], waiting));
}
