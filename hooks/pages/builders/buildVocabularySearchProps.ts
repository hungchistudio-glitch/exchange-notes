import type { ComponentProps } from "react";

import VocabularySearchSection from "@/components/vocabulary/sections/VocabularySearchSection";

type SearchProps = ComponentProps<typeof VocabularySearchSection>;

type BuildVocabularySearchPropsParams = Pick<
  SearchProps,
  | "totalWords"
  | "learningWords"
  | "masteredWords"
  | "query"
  | "quickFilter"
  | "quickFilters"
  | "visibleCount"
  | "sortMode"
  | "languageFilter"
> & {
  setQuery: (value: string) => void;
  /** Opens Organize, the sheet the sort used to have to itself. */
  setSortOpen: (open: boolean) => void;
};

export default function buildVocabularySearchProps({
  totalWords,
  learningWords,
  masteredWords,
  query,
  quickFilter,
  quickFilters,
  visibleCount,
  sortMode,
  languageFilter,
  setQuery,
  setSortOpen,
}: BuildVocabularySearchPropsParams): SearchProps {
  return {
    totalWords,
    learningWords,
    masteredWords,
    query,
    quickFilter,
    quickFilters,
    visibleCount,
    sortMode,
    languageFilter,

    onQueryChange: setQuery,

    onClear: () => setQuery(""),

    onOpenTidy: () => setSortOpen(true),
  };
}
