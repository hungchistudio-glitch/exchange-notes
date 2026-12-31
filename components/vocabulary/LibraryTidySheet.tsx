"use client";

import { Check, ChevronRight, FolderHeart, Languages, Layers, X } from "lucide-react";
import { useCallback, useRef } from "react";

import { Pill } from "@/components/foundation-legacy";
import useSheetMotion from "@/components/foundation/overlays/useSheetMotion";
import OverlayPortal from "@/components/foundation/overlays/OverlayPortal";
import useTranslation from "@/hooks/i18n/useTranslation";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import type { VocabularyStatus } from "@/lib/types/app";
import type { VocabularyViewMode } from "@/lib/vocabulary/viewMode";

/*
 * "For You" and "Trending" were here too, and neither ever worked on this
 * branch: both asked /api/vocabulary-rank, a route that does not exist in
 * this repository. Choosing one 404ed, logged an error, and left a grey
 * banner reading "AI ranking is temporarily unavailable" above a list
 * sorted by something else. Six sorts that work are better than eight of
 * which two are an apology.
 */
export type SortMode =
  | "new"
  | "old"
  | "alphabetical"
  | "reverse-alphabetical"
  | "recently-reviewed"
  | "least-reviewed";

/** The sort applied when the user has not chosen one. */
export const DEFAULT_SORT_MODE: SortMode = "new";

type QuickFilter = {
  value: "all" | VocabularyStatus;
  label: string;
  count: number;
};

/* Where the sheet hands over once it has closed: another sheet, or a page. */
type Then = "language" | "collections" | "quick-sort";

type LibraryTidySheetProps = {
  sortMode: SortMode;
  onSortChange: (mode: SortMode) => void;
  quickFilter: "all" | VocabularyStatus;
  quickFilters: QuickFilter[];
  onQuickFilterChange: (value: "all" | VocabularyStatus) => void;
  viewMode: VocabularyViewMode;
  onToggleView: () => void;
  /** How many languages the library holds; under two there is no row for it. */
  languageCount: number;
  /** Empty means every language. */
  languageFilter: readonly LanguageCode[];
  onOpenLanguageFilter: () => void;
  onOpenCollections: () => void;
  /** How many words have never been asked nor sorted; null when there is nothing to sort. */
  unsorted: number | null;
  onOpenQuickSort: () => void;
  onClose: () => void;
};

/* =========================================================
   Organize: every way to arrange the library, in one sheet

   Chi, 2026-12-05: 篩選、排序、收藏、檢視收成一顆鍵. Under the search field
   there used to be a row of four status chips, a language pill, and three
   icon keys — sort, collections, the view — eight controls before the first
   word. They are all here now, behind one key, each changing the list
   behind the sheet the moment it is chosen; the sheet stays until it is put
   away, so a status and a sort can be set together.

   The language filter, quick sort (Chi, 2026-12-31: 快速分類) and
   Collections are their own sheet and pages, so choosing one puts this away
   first and then opens it — one sheet at a time.
   ========================================================= */
export default function LibraryTidySheet({
  sortMode,
  onSortChange,
  quickFilter,
  quickFilters,
  onQuickFilterChange,
  viewMode,
  onToggleView,
  languageCount,
  languageFilter,
  onOpenLanguageFilter,
  onOpenCollections,
  unsorted,
  onOpenQuickSort,
  onClose,
}: LibraryTidySheetProps) {
  const { t, locale } = useTranslation();
  const search = t.vocabulary.search;
  const language = t.vocabulary.language;
  const thenRef = useRef<Then | null>(null);

  const handleClosed = useCallback(() => {
    const then = thenRef.current;
    thenRef.current = null;
    onClose();
    if (then === "language") onOpenLanguageFilter();
    if (then === "collections") onOpenCollections();
    if (then === "quick-sort") onOpenQuickSort();
  }, [onClose, onOpenCollections, onOpenLanguageFilter, onOpenQuickSort]);

  const motion = useSheetMotion({ onClose: handleClosed });

  const closeThen = (then: Then) => {
    thenRef.current = then;
    motion.requestClose();
  };

  const sortLabels: Record<SortMode, string> = {
    new: search.sortOptions.new,
    old: search.sortOptions.old,
    alphabetical: search.sortOptions.alphabetical,
    "reverse-alphabetical": search.sortOptions.reverseAlphabetical,
    "recently-reviewed": search.sortOptions.recentlyReviewed,
    "least-reviewed": search.sortOptions.leastReviewed,
  };

  const languageValue =
    languageFilter.length === 0
      ? language.allLanguages
      : languageFilter.map((code) => getLanguage(code).endonym).join(" · ");

  const heading = "text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint";
  const row =
    "flex min-h-12 w-full items-center justify-between gap-3 border-b border-black/[0.07] text-left text-[0.9375rem] last:border-b-0";

  return (
    <OverlayPortal>
      <div className="fixed inset-0 z-[300] flex items-end overflow-hidden overscroll-none">
      <button
        type="button"
        aria-label={search.closeSortMenu}
        onClick={motion.requestClose}
        /* The thinnest veil there is, by day and by night: the list behind it changes with every choice. */
        className={`absolute inset-0 bg-black/20 backdrop-blur-[2px] [--night-veil:0.5] ${motion.backdropClassName}`}
        {...motion.backdropProps}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label={search.tidy}
        {...motion.panelProps}
        className={`${motion.panelClassName} relative z-10 max-h-[88dvh] w-full overflow-y-auto overscroll-contain rounded-t-[24px] bg-white px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-black shadow-2xl`}
      >
        <div
          className={`${motion.handleClassName} -mx-5 flex h-8 items-center justify-center`}
          {...motion.handleProps}
        >
          <span className="h-1 w-9 rounded-full bg-black/15" />
        </div>

        <div className="flex items-center justify-between pb-2">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">{search.tidy}</h2>

          <button
            type="button"
            onClick={motion.requestClose}
            aria-label={search.closeSortMenu}
            className="hit-44 relative flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-black/5"
          >
            <X size={16} />
          </button>
        </div>

        {/* Which words: the four statuses, with how many each holds. */}
        <p className={`${heading} mt-3`} id="tidy-show">{search.show}</p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="tidy-show">
          {quickFilters.map((filter) => {
            const selected = quickFilter === filter.value;
            return (
              <Pill
                key={filter.value}
                selected={selected}
                className="cosmic-chip"
                aria-pressed={selected}
                onClick={() => onQuickFilterChange(filter.value)}
              >
                <span>{filter.label}</span>
                <span
                  className={`cosmic-chip-count ${
                    selected ? "text-[var(--accent-amber-ink)]" : "text-ink-faint"
                  }`}
                >
                  {filter.count}
                </span>
              </Pill>
            );
          })}
        </div>

        <p className={`${heading} mt-6`} id="tidy-sort">{search.sort}</p>
        <div className="mt-1" role="radiogroup" aria-labelledby="tidy-sort">
          {(Object.keys(sortLabels) as SortMode[]).map((mode) => {
            const selected = sortMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onSortChange(mode)}
                className={`${row} ${selected ? "font-semibold" : "text-ink-soft"}`}
              >
                <span>{sortLabels[mode]}</span>
                {selected ? <Check size={17} strokeWidth={2.2} aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>

        {/* The list as compact rows or as cards. */}
        <div className="mt-6 flex items-center justify-between gap-4">
          <p className={heading} id="tidy-view">{search.view}</p>
          <div
            role="radiogroup"
            aria-labelledby="tidy-view"
            className="flex rounded-full border border-black/[0.08] bg-black/[0.04] p-0.5"
          >
            {(["compact", "cards"] as const).map((mode) => {
              const selected = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    if (!selected) onToggleView();
                  }}
                  className={`h-9 min-w-[4.5rem] rounded-full px-4 text-[0.8125rem] font-semibold transition-colors ${
                    selected ? "bg-white text-black shadow-sm" : "text-ink-soft"
                  }`}
                >
                  {mode === "compact" ? search.viewList : search.viewCards}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 border-t border-black/[0.07]">
          {languageCount > 1 ? (
            <button type="button" onClick={() => closeThen("language")} className={row}>
              <span className="flex items-center gap-3">
                <Languages size={17} strokeWidth={1.8} aria-hidden="true" />
                {language.title}
              </span>
              <span className="flex min-w-0 items-center gap-1 text-[0.8125rem] text-ink-soft">
                <span className="truncate">{languageValue}</span>
                <ChevronRight size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
              </span>
            </button>
          ) : null}

          {unsorted !== null ? (
            <button type="button" onClick={() => closeThen("quick-sort")} className={row} data-tidy-sort="">
              <span className="flex items-center gap-3">
                <Layers size={17} strokeWidth={1.8} aria-hidden="true" />
                {t.quickSort.title}
              </span>{" "}
              <span className="flex min-w-0 items-center gap-1 text-[0.8125rem] text-ink-soft">
                {unsorted > 0 ? <span>{unsorted.toLocaleString(locale)}</span> : null}
                <ChevronRight size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
              </span>
            </button>
          ) : null}

          <button type="button" onClick={() => closeThen("collections")} className={row}>
            <span className="flex items-center gap-3">
              <FolderHeart size={17} strokeWidth={1.8} aria-hidden="true" />
              {t.vocabulary.collections.title}
            </span>
            <ChevronRight size={16} strokeWidth={1.8} aria-hidden="true" className="text-ink-soft" />
          </button>
        </div>
      </section>
      </div>
    </OverlayPortal>
  );
}
