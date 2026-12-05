"use client";

import dynamic from "next/dynamic";
import {
  ArrowRight,
  LoaderCircle,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import LexiconImageMenu from "@/components/lexicon/LexiconImageMenu";
import { VoiceMicButton } from "@/components/lexicon/VoiceCapture";

import type { SortMode } from "@/components/vocabulary/LibraryTidySheet";
import { DEFAULT_SORT_MODE } from "@/components/vocabulary/LibraryTidySheet";
import { useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import type { VocabularyStatus } from "@/lib/types/app";
import useTranslation from "@/hooks/i18n/useTranslation";
import { plural } from "@/lib/i18n/format";
import useLexiconImageLookup from "@/hooks/lexicon/useLexiconImageLookup";
import { useLearningLanguageContext } from "@/contexts/LearningLanguageContext";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import useVoiceInput from "@/hooks/useVoiceInput";

/* The listening sea is its own chunk: none of it is needed until a
   microphone opens (tests/routeImportWeight.test.ts). */
const VoiceSea = dynamic(() => import("@/components/voice/VoiceSea"), { ssr: false });

type QuickFilter = {
  value: "all" | VocabularyStatus;
  label: string;
  count: number;
};

type VocabularySearchProps = {
  query: string;
  quickFilter: "all" | VocabularyStatus;
  /** For the name of the status being shown. */
  quickFilters: QuickFilter[];
  visibleCount: number;
  sortMode: SortMode;
  onQueryChange: (value: string) => void;
  onClear: () => void;
  /** Opens Organize: status, sort, view, language and collections. */
  onOpenTidy: () => void;
  /** Empty means every language. */
  languageFilter: readonly LanguageCode[];
};

export default function VocabularySearch({
  query,
  quickFilter,
  quickFilters,
  visibleCount,
  sortMode,
  onQueryChange,
  onClear,
  onOpenTidy,
  languageFilter,
}: VocabularySearchProps) {
  const { t, locale } = useTranslation();
  const { learningLanguage } = useLearningLanguageContext();
  const { openSearch } = useLexiconSearchSheet();
  const search = t.vocabulary.search;

  const imageLookup = useLexiconImageLookup({
    onTerm: (term) => openSearch({ query: term, autoSubmit: true }),
    /* This hands the word to the search sheet, which asks for it itself. */
    onDevice: false,
  });

  // Dictate in the language being learned — that's what the user is
  // searching their vocabulary for. The words go into the field as they are
  // said, so the list narrows while the reader speaks (Chi, 2026-11-12).
  const {
    supported: voiceSupported,
    listening,
    toggle: toggleVoice,
    start: startVoice,
    stop: stopVoice,
    bindLevel: voiceLevelRef,
  } = useVoiceInput({
    // Dictation listens in the language being learned, whichever it is.
    lang: getLanguage(learningLanguage).speechTag,
    onResult: onQueryChange,
    onCaption: onQueryChange,
  });

  /*
   * 36px, and deliberately not the 44pt a standalone control would get.
   *
   * These two live *inside* the search field, which is 44 tall — so the
   * vertical dimension is at guidance and only the horizontal is short. Widen
   * them and the placeholder stops fitting: two 44px discs plus the field's
   * own padding and the search icon leave under 90px for the input on a 375px
   * phone, which is not enough to read the word you are typing. A control you
   * can hit but cannot see the result of is the worse trade, so the width
   * stays and the row's full height carries the target.
   */
  /*
   * What the field does when you press Enter, or the key beside the clear
   * button.
   *
   * Typing here filters the words you already have, live — which is right, and
   * is also why there was nothing to submit and no key to press. But the most
   * common thing to type is a word you have just met and do not have yet, and
   * that search ends at "0 words" with the answer one screen away and no way
   * to ask for it. This carries the term straight into the lexicon, which is
   * the same hand-off the camera key already makes.
   */
  function lookUpQuery() {
    const term = query.trim();
    if (!term) return;

    openSearch({ query: term, autoSubmit: true });
  }

  const lookupButtonClass =
    "cosmic-instrument flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition duration-200 hover:bg-black/[0.04] hover:text-black active:scale-90";

  const sortLabels: Record<SortMode, string> = {
    new: search.sortOptions.new,
    old: search.sortOptions.old,
    alphabetical: search.sortOptions.alphabetical,
    "reverse-alphabetical": search.sortOptions.reverseAlphabetical,
    "recently-reviewed": search.sortOptions.recentlyReviewed,
    "least-reviewed": search.sortOptions.leastReviewed,
  };

  const statusLabel =
    quickFilter === "all"
      ? null
      : (quickFilters.find((filter) => filter.value === quickFilter)?.label ?? null);
  const arranged =
    quickFilter !== "all" || sortMode !== DEFAULT_SORT_MODE || languageFilter.length > 0;

  return (
    <section className="mt-4">
      {/* While it listens, the sea at the bottom of the screen moves with the voice. */}
      <VoiceSea phase={listening ? "listening" : "idle"} />
      <form
        className="flex items-center"
        onSubmit={(event) => {
          event.preventDefault();
          lookUpQuery();
        }}
      >
        {/* cosmic-console turns the field into the brief's glass-tech control
            — cyan hairline, internal gradient, a glow that arrives on focus —
            and does nothing at all in Standard Mode. See app/cosmic.css. */}
        <label className="cosmic-console flex h-11 min-w-0 flex-1 items-center gap-3 rounded-full border border-[var(--accent-amber)]/[0.18] bg-white px-4 shadow-md transition-colors focus-within:border-[var(--accent-amber)]/45">
          <Search
            size={17}
            strokeWidth={1.8}
            className="shrink-0 text-ink-faint"
          />

          <input
            data-vocabulary-search-input
            type="text"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={search.searchPlaceholder}
            aria-label={search.searchAriaLabel}
            enterKeyHint="search"
            className="h-full min-w-0 flex-1 bg-transparent font-sans text-[0.875rem] font-normal tracking-[-0.01em] text-black outline-none placeholder:text-ink-faint"
          />

          {query && (
            <button
              type="button"
              onClick={onClear}
              aria-label={search.clearSearch}
              className="hit-44 relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-ink-soft transition-transform active:scale-95"
            >
              <X size={13} strokeWidth={2} />
            </button>
          )}

          {/* Same shape, same icon and the same label as the lexicon sheet's
              own submit, because it is the same action arriving from a
              different field. Present only with something to look up.

              No cosmic variant is needed: app/cosmic.css remaps --color-black
              and --color-white, so `bg-black text-white` becomes a pale key
              with deep navy on it and keeps its contrast in both modes. */}
          {query.trim() && (
            <button
              type="submit"
              aria-label={t.lexicon.search}
              title={t.lexicon.search}
              className="hit-44 relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black text-white transition-transform active:scale-95"
            >
              <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          )}

          {/* Recognition shortcuts live inside the field because they are
              alternative ways of asking about a word. The one camera key
              delegates source choice to iOS, then uses the same direct image
              recognition and lexicon result as every other search surface.
              There is deliberately no second photo key and no capture-page
              detour. Voice remains on-device through the Web Speech API. */}
          <span
            className="flex shrink-0 items-center gap-0.5 border-l border-black/[0.07] pl-1.5"
            role="toolbar"
            aria-label={search.lookupToolbarAriaLabel}
          >
            <LexiconImageMenu
              onFile={imageLookup.handleFile}
              onCapture={({ raster, targetRect }) =>
                imageLookup.handleCapture(raster, targetRect)
              }
              busy={imageLookup.reading}
              disabled={imageLookup.reading}
              buttonClassName={`${lookupButtonClass} disabled:opacity-50`}
            />

            {/* The same microphone as the home field's: its ring swells
                with the voice while it listens. A new dictation starts from
                an empty field (Chi, 2026-11-12: 再次按下收音…應該自動刪除
                原先上回收音的字), so the last one's words never linger
                in front of the new ones. */}
            {voiceSupported && (
              <VoiceMicButton
                listening={listening}
                levelRef={voiceLevelRef}
                onPress={() => {
                  if (!listening) onQueryChange("");
                  toggleVoice();
                }}
                hold={{
                  start: () => { onQueryChange(""); startVoice({ hold: true }); },
                  stop: stopVoice,
                }}
                labels={{ idle: search.voiceSearch, listening: search.voiceListening }}
                iconSize={16}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition duration-200 active:scale-90"
                idleClassName="cosmic-instrument text-ink-soft hover:bg-black/[0.04] hover:text-black"
                activeClassName="bg-[var(--accent-amber)] text-white"
              />
            )}
          </span>
        </label>
      </form>

      {imageLookup.reading ? (
        <p
          role="status"
          className="mt-2 flex items-center gap-2 px-2 text-[0.6875rem] text-ink-soft"
        >
          <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
          {t.capture.analysis.description}
        </p>
      ) : null}

      {imageLookup.error ? (
        <p role="alert" className="mt-2 px-2 text-[0.6875rem] text-red-600">
          {imageLookup.error}
        </p>
      ) : null}

      {/*
        One key where there were eight (Chi, 2026-12-05: 篩選、排序、收藏、
        檢視收成一顆鍵): four status chips, a language pill and three icon
        keys used to fill two rows under the field. They are in Organize now
        (LibraryTidySheet), and this line says what the list is showing — how
        many words, which status and languages if they are narrowed, and in
        what order — so nothing chosen there is out of sight here. The dot on
        the key says something is narrowed or reordered.
      */}
      <div className="mt-2.5 flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenTidy}
          aria-haspopup="dialog"
          className="cosmic-instrument relative flex h-11 shrink-0 items-center gap-2 rounded-full border border-black/[0.07] bg-white pl-3.5 pr-4 text-[0.8125rem] font-semibold text-black transition duration-200 hover:border-[var(--accent-amber)]/30 active:scale-95"
        >
          <SlidersHorizontal size={16} strokeWidth={1.8} aria-hidden="true" />
          {search.tidy}
          {arranged ? (
            <span
              className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent-amber)]"
              aria-hidden="true"
            />
          ) : null}
        </button>

        <p className="min-w-0 flex-1 truncate text-right font-sans text-[0.6875rem] font-medium tracking-[-0.01em] text-ink-faint">
          {visibleCount} {plural(visibleCount, locale, search.word, search.words)}
          {statusLabel ? (
            <>
              <span aria-hidden="true"> · </span>
              <span className="text-ink-soft">{statusLabel}</span>
            </>
          ) : null}
          {languageFilter.length > 0 ? (
            <>
              <span aria-hidden="true"> · </span>
              <span className="text-ink-soft">
                {languageFilter.map((code) => getLanguage(code).badge).join(" · ")}
              </span>
            </>
          ) : null}
          <span aria-hidden="true"> · </span>
          <span className="text-ink-soft">{sortLabels[sortMode]}</span>
        </p>
      </div>
    </section>
  );
}
