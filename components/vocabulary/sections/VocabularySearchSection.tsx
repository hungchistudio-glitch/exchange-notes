import useTranslation from "@/hooks/i18n/useTranslation";
import type { LanguageCode } from "@/lib/languages";
import type { VocabularyStatus } from "@/lib/types/app";

import type { SortMode } from "../LibraryTidySheet";
import VocabularySearch from "../VocabularySearch";

type QuickFilter = {
  value: "all" | VocabularyStatus;
  label: string;
  count: number;
};

type Props = {
  totalWords: number;
  learningWords: number;
  masteredWords: number;

  query: string;
  quickFilter: "all" | VocabularyStatus;
  quickFilters: QuickFilter[];
  visibleCount: number;
  sortMode: SortMode;

  /** Empty means every language. */
  languageFilter: readonly LanguageCode[];

  onQueryChange: (value: string) => void;
  onClear: () => void;
  /** Opens Organize (LibraryTidySheet). */
  onOpenTidy: () => void;
};

export default function VocabularySearchSection({
  totalWords,
  learningWords,
  masteredWords,
  query,
  quickFilter,
  quickFilters,
  visibleCount,
  sortMode,
  languageFilter,
  onQueryChange,
  onClear,
  onOpenTidy,
}: Props) {
  const { t } = useTranslation();
  const search = t.vocabulary.search;

  return (
    <section className="mt-4">
      <div className="mb-4 flex items-end justify-between gap-4" data-stone="medium">
        <div className="min-w-0">
          {/* hud-label is the app's shared Cosmic micro-label (app/cosmic.css)
              and is inert in every other shell, so the eyebrow becomes an
              instrument readout in deep space and stays a plain caption
              everywhere else — no branch, no second component. */}
          <p className="hud-label text-[0.6875rem] font-semibold uppercase tracking-[0.15em] text-ink-faint">
            {search.vocabulary}
          </p>

          <h2 className="mt-1 text-[1.625rem] font-semibold tracking-[-0.04em] text-black">
            {search.yourWords}
          </h2>

          {/* The three figures are lit in Cosmic Mode and left alone in
              Standard — see .cosmic-metric in app/cosmic.css. They were
              already separate expressions, so this costs a span each and no
              change to the sentence a translator sees. */}
          <p className="mt-1 text-[0.8125rem] text-ink-soft">
            <span className="cosmic-metric">{totalWords}</span> {search.saved} ·{" "}
            <span className="cosmic-metric">{learningWords}</span>{" "}
            {search.learning} ·{" "}
            <span className="cosmic-metric">{masteredWords}</span>{" "}
            {search.mastered}
          </p>
        </div>

        {/*
          The panel's own instrument mark: a small orbit diagram that pairs
          Mission Control below with the field above it. Hidden by default and
          revealed only by the Cosmic rule, which is one class rather than a
          mode check — see .cosmic-orbit-mark in app/cosmic.css.
        */}
        <span aria-hidden="true" className="hidden cosmic-orbit-mark" />
      </div>

      {/* The search bar unfolds into its place as the library opens (BookOpenStage). */}
      <div className="cosmic-panel rounded-[24px] bg-white p-3 shadow-md" data-stone="heavy" data-stone-from="top">
        <VocabularySearch
          query={query}
          quickFilter={quickFilter}
          quickFilters={quickFilters}
          visibleCount={visibleCount}
          sortMode={sortMode}
          onQueryChange={onQueryChange}
          onClear={onClear}
          onOpenTidy={onOpenTidy}
          languageFilter={languageFilter}
        />
      </div>

    </section>
  );
}
