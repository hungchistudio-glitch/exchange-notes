import type { ByLanguage, LanguageCode } from "@/lib/languages";
import type {
  LanguageMetadataSource,
  LanguagePairAtCreation,
} from "@/lib/vocabulary/languageIdentity";
import type { ReviewGrade } from "@/types/vocabulary";

export type VocabularyStatus = "new" | "learning" | "mastered";
/** What the reader said of a word before it was ever asked (lib/review/quickSort.ts). */
export type SortedAs = "known" | "learn" | "later";

export type VocabularyCategory = "people" | "objects" | "actions" | "other";

export type VocabularyCollection = {
  id: string;
  user_id: string;
  name: string;
  emoji: string;
  color: string;
  created_at: string;
  updated_at: string;
  word_count?: number;
};

export type VocabularyItem = {
  id: string;
  user_id: string;
  word: string;
  translation: string;
  /**
   * Legacy: the language of `word`, as stored. Superseded by the pair below,
   * which names both halves instead of leaving the second one implied by
   * there being only two languages.
   *
   * Typed as stored rather than as a union, because it is written by one
   * place now (the repository, from word_language) and read by none. It goes
   * when the column does.
   */
  language: string;
  /**
   * The pair, stated outright. Present on every row and returned by the
   * `select("*")` reads, so they are not optional — the database backfilled
   * them and holds them NOT NULL.
   */
  word_language: LanguageCode;
  translation_language: LanguageCode;
  /**
   * How those two languages were arrived at, and how sure the app was.
   *
   * Provenance, not content. Nothing renders a word differently because of
   * them — they exist so a guessed language can be told apart from a stated
   * one, and so the card can offer to be corrected instead of quietly
   * carrying a wrong answer forever.
   *
   * Optional because rows read back from a client that predates the columns,
   * and drafts written offline, may not carry them. Absent means "not
   * recorded", which readers treat as legacy rather than as a value.
   */
  language_source?: LanguageMetadataSource | null;
  language_confidence?: number | null;
  language_pair_at_creation?: LanguagePairAtCreation | null;
  needs_language_review?: boolean | null;
  /**
   * The word, and its example, in every language it is known in.
   *
   * This is what a saved word actually is now — one concept, not a pair. The
   * four fields above are the pair it was stored as before, kept while
   * readers migrate and derived from these afterwards. A language present in
   * `texts` but absent from `examples` simply has no example yet.
   */
  texts: ByLanguage;
  examples: ByLanguage;
  category: VocabularyCategory;
  favorite: boolean;
  part_of_speech: string | null;
  example_sentence: string | null;
  translated_example: string | null;
  image_url: string | null;
  /**
   * The two derivatives a visual capture produced, and the target rectangle
   * relating them. Null for every word saved before the media pipeline, and
   * for every word that never came from a picture — see lib/media/record.ts,
   * which is also the only thing that should parse this.
   */
  media?: unknown;
  confidence: "high" | "medium" | "low" | null;
  status: VocabularyStatus;
  created_at: string;
  updated_at: string;
  next_review_at?: string | null;
  last_reviewed_at?: string | null;
  review_interval?: number | null;
  review_ease?: number | null;
  review_count?: number | null;
  correct_count?: number | null;
  review_repetitions?: number | null;
  review_lapses?: number | null;
  retention_score?: number | null;
  /** What it was last answered with: the weak-spot radar's (lib/review/weakSpots.ts). */
  last_review_grade?: ReviewGrade | null;
  difficulty?: "easy" | "medium" | "hard" | null;
  /** Sorted before it was ever asked: known, to learn, or for later. Null for one not sorted, or taken back. */
  sorted_as?: SortedAs | null;
  sorted_at?: string | null;
};
