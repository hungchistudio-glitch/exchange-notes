import type { SupabaseClient } from "@supabase/supabase-js";

/* =========================================================
   The word a reminder brings back (Chi, 2026-12-21: 提醒帶著自己的字)

   "Yumi misses you" asked for a visit and gave no reason for one. The
   reminder now names one word the reader saved themselves that is due, and
   opens the review of that one card (`/review?scope=word:<id>`).

   One small query for each reader who is about to be sent one, after every
   cheaper test has passed. Which of the due words it is turns with the
   reader's own date, so a reader who has not been back is not shown the
   same word every evening.
   ========================================================= */

/** The most recently due are looked at; one of them is chosen. */
const LOOKED_AT = 14;
/** A notification's title has room for about this much. */
const LONGEST = 40;

export type DueWord = { id: string; term: string };

type Row = {
  id: string;
  word: string | null;
  translation: string | null;
  word_language: string | null;
  texts: Record<string, string> | null;
};

/** Days since the epoch of a local date, "2026-12-21". */
const dayNumber = (localDate: string) => Math.floor(Date.parse(`${localDate}T00:00:00Z`) / 86_400_000) || 0;

/** The one of `rows` for this date, or null when none can stand in a title. */
export function chooseDueWord(rows: readonly Row[], localDate: string): DueWord | null {
  const words = rows
    .map((row) => ({ id: row.id, term: (row.texts?.[row.word_language ?? ""] ?? row.word ?? "").trim(), gloss: (row.translation ?? "").trim() }))
    .filter(({ term, gloss }) => term && gloss && [...term].length <= LONGEST);
  if (!words.length) return null;
  const { id, term } = words[dayNumber(localDate) % words.length];
  return { id, term };
}

/** Never throws: without a word the reminder goes out as it always did. */
export async function dueWordFor(
  supabase: SupabaseClient,
  userId: string,
  localDate: string,
  now: Date,
): Promise<DueWord | null> {
  const { data, error } = await supabase
    .from("vocabulary_items")
    .select("id, word, translation, word_language, texts")
    .eq("user_id", userId)
    .or(`next_review_at.is.null,next_review_at.lte.${now.toISOString()}`)
    .order("next_review_at", { ascending: false, nullsFirst: false })
    .limit(LOOKED_AT);

  if (error) {
    console.warn("A due word for a reminder could not be read:", { code: error.code });
    return null;
  }
  return chooseDueWord((data ?? []) as Row[], localDate);
}

/** Where a reminder opens: that card, or the library as before. */
export const reminderUrl = (word: DueWord | null) =>
  word ? `/review?scope=word:${word.id}` : "/vocabulary";
