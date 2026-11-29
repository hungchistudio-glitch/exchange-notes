import type { LanguageCode } from "@/lib/languages";
import { cleanReviewWords, type ReviewWord } from "@/lib/review/getTodaysReview";
import type { VocabularyCategory } from "@/lib/types/app";

/* =========================================================
   A review of one collection, or of one kind (Word Yumi's 複習此分類;
   Chi, 2026-11-28)

   The review page reviewed what was due, everything, or the weak-spot
   radar's words. Word Yumi's card starts a review of the group a word is
   in: one of its collections, or its kind when it has none. A scope is a
   kind and an id in the query (`?scope=collection:<uuid>` or
   `?scope=category:people`), validated here and never trusted further:
   it only chooses among the reader's own words, which the page has already
   read as theirs. A scope that does not parse, a collection that is gone,
   or a scope with nothing in it is an empty state, never a quiet fall back
   to the whole library.

   Counted the same way on both sides: the card's "N to review" and the
   queue the page builds come from scopedReviewWords over the same reading
   of the same rows (mapReviewWord).
   ========================================================= */

export type ReviewScope =
  | { kind: "collection"; id: string }
  | { kind: "category"; category: VocabularyCategory };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATEGORIES: readonly VocabularyCategory[] = ["people", "objects", "actions", "other"];

export function parseReviewScope(value: string | null | undefined): ReviewScope | null {
  if (!value) return null;
  const [kind, id, ...rest] = value.split(":");
  if (rest.length > 0 || !id) return null;
  if (kind === "collection" && UUID.test(id)) return { kind: "collection", id: id.toLowerCase() };
  if (kind === "category" && (CATEGORIES as readonly string[]).includes(id)) return { kind: "category", category: id as VocabularyCategory };
  return null;
}

export function scopeParam(scope: ReviewScope) {
  return scope.kind === "collection" ? `collection:${scope.id}` : `category:${scope.category}`;
}

/**
 * The words a scope reviews: in it, reviewable (a term and a translation),
 * and in `language` when one is chosen. `members` is the collection's
 * word ids (null for a kind).
 */
export function scopedReviewWords(
  words: readonly ReviewWord[],
  scope: ReviewScope,
  members: ReadonlySet<string> | null,
  language: LanguageCode | null,
): ReviewWord[] {
  return words.filter((word) => {
    if (language && word.termLanguage !== language) return false;
    if (scope.kind === "collection") return Boolean(members?.has(word.id));
    // A kind the app does not know (or none) is "other", as Word Yumi groups it.
    const kind = (CATEGORIES as readonly (string | undefined)[]).includes(word.category) ? word.category : "other";
    return kind === scope.category;
  });
}

/** The same count from library rows, for a card that has not opened the review page. */
export function scopedReviewCount(
  rows: readonly Record<string, unknown>[],
  scope: ReviewScope,
  members: ReadonlySet<string> | null,
  language: LanguageCode | null,
) {
  return scopedReviewWords(cleanReviewWords(rows as Record<string, unknown>[]), scope, members, language).length;
}
