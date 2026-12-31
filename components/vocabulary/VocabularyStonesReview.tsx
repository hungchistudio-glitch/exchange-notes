"use client";

import { useEffect, useState } from "react";

import DailyFocusCard from "@/components/dashboard/DailyFocusCard";
import PageTitle from "@/components/foundation/layout/PageTitle";
import RouteStage from "@/components/foundation/layout/RouteStage";
import BookOpenStage from "@/components/motion/BookOpenStage";
import WordCardBook from "@/components/vocabulary/WordCardBook";
import AppPage from "@/components/ui/AppPage";
import VocabularyList from "@/components/vocabulary/VocabularyList";
import FirstWordCard from "@/components/vocabulary/FirstWordCard";
import LibraryTidySheet, { DEFAULT_SORT_MODE, type SortMode } from "@/components/vocabulary/LibraryTidySheet";
import YumiCompanion from "@/components/vocabulary/pet/YumiCompanion";
import VocabularySearchSection from "@/components/vocabulary/sections/VocabularySearchSection";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";
import { LexiconSearchProvider, useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import { VocabularyProvider } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { setLaunching } from "@/lib/launchState";
import { wearForPreview } from "@/lib/shop/wornOutfit";
import type { VocabularyItem, VocabularyStatus } from "@/lib/types/app";
import type { VocabularyViewMode } from "@/lib/vocabulary/viewMode";
import type { VocabularyQuickFilter as QuickFilter } from "@/hooks/useVocabularyStats";

/* Her own Yumi has no account to come from here: the games' review beret,
   in memory only, put on before anything renders (as /news-wind-review). */
if (typeof window !== "undefined") wearForPreview({ head: "beret" });

/* Fixture words, in the shapes the library stores. */
const WORDS: Array<[string, string, string]> = [
  ["coordinate", "協調", "We coordinate the schedule every Monday."],
  ["revelation", "啟示", "The letter was a revelation to her."],
  ["harbour", "港口", "The boats came back to the harbour at dusk."],
  ["gentle", "溫柔的", "A gentle wind moved the curtains."],
  ["threshold", "門檻", "She paused at the threshold before going in."],
  ["luminous", "發光的", "A luminous sky hung over the bay."],
  ["cascade", "瀑布", "Water fell in a slow cascade behind the house."],
  ["meridian", "子午線", "The sun crossed the meridian at noon."],
];

const ITEMS = WORDS.map(([word, translation, example], index) => ({
  id: `stone-${index}`,
  user_id: "review",
  word,
  translation,
  language: "en",
  word_language: "en",
  translation_language: "zh-TW",
  texts: { en: word, "zh-TW": translation },
  examples: {},
  category: "other",
  favorite: false,
  part_of_speech: "noun",
  example_sentence: example,
  translated_example: "這是一個例句。",
  image_url: null,
  confidence: "high",
  status: index % 3 === 0 ? "mastered" : index % 3 === 1 ? "learning" : "new",
  created_at: new Date(Date.UTC(2026, 10, 1) + index * 3_600_000).toISOString(),
  updated_at: "2026-11-28T08:00:00.000Z",
})) as unknown as VocabularyItem[];

const noop = () => {};

/** The library as the signed-in page lays it out, every section marked as the real one is. */
function Library({ empty, due }: { empty: boolean; due: number }) {
  const { t } = useTranslation();
  const { openSearch } = useLexiconSearchSheet();
  const items = empty ? [] : ITEMS;
  // The words arrive a moment after the page, as they do from the device's copy.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 350);
    return () => window.clearTimeout(timer);
  }, []);
  // Organize, in memory (the real page keeps these in useVocabularyPage).
  const [tidyOpen, setTidyOpen] = useState(false);
  const [quickFilter, setQuickFilter] = useState<"all" | VocabularyStatus>("all");
  const [sortMode, setSortMode] = useState<SortMode>(DEFAULT_SORT_MODE);
  const [viewMode, setViewMode] = useState<VocabularyViewMode>("compact");
  const quickFilters: QuickFilter[] = [
    { value: "all", label: t.vocabulary.search.statuses.all, count: items.length },
    { value: "new", label: t.vocabulary.search.statuses.new, count: 2 },
    { value: "learning", label: t.vocabulary.search.statuses.learning, count: 3 },
    { value: "mastered", label: t.vocabulary.search.statuses.mastered, count: 3 },
  ];
  const shown = quickFilter === "all" ? items : items.filter((item) => item.status === quickFilter);

  const yumi = (
    <YumiCompanion
      items={items}
      dailyGoal={5}
      dailyProgress={0}
      searchHasNoResults={false}
      cardGlancePulse={0}
      onStartReview={noop}
      onAddWord={() => openSearch()}
      onOpenCamera={() => openSearch({ camera: true })}
      onOpenPronunciation={noop}
      onOpenCollections={noop}
      onPrefetchFeatures={noop}
      needsFirstWord={empty}
    />
  );

  return (
    <AppPage width="default">
      <div className="px-[21px]">
        <PageTitle flush eyebrow={t.navigation.vocabulary} title={t.vocabulary.hero.library} />
      </div>
      <BookOpenStage ready={ready}>
        {yumi}
        {empty ? (
          /* As VocabularyMainContent lays out a library with no words. */
          <div className="px-[21px]">
            <div className="mt-1" data-stone="heavy">
              <FirstWordCard />
            </div>
          </div>
        ) : (
          <div className="px-[21px]">
            <div data-stone="heavy">
              <DailyFocusCard
                due={due}
                clearedToday={5}
                retention={82}
                accuracy={76}
                reviewed={40}
                reviewHref="#"
                slimWhenClear
              />
            </div>
            <div className="mt-5" data-stone="heavy">
              <WordCardBook
                items={ITEMS.slice(0, 4)}
                copy={t.home.todayWord}
                vocabularyCopy={t.vocabulary}
                learningLanguage="en"
                supportLanguage="zh-TW"
              />
            </div>
            <div className="mt-5">
              <VocabularySearchSection
                totalWords={items.length}
                learningWords={3}
                masteredWords={3}
                query=""
                quickFilter={quickFilter}
                quickFilters={quickFilters}
                visibleCount={shown.length}
                sortMode={sortMode}
                languageFilter={[]}
                onQueryChange={noop}
                onClear={noop}
                onOpenTidy={() => setTidyOpen(true)}
              />
            </div>
            <VocabularyList
              loading={false}
              totalItemCount={items.length}
              items={shown}
              query=""
              updatingId={null}
              expandedItemId={null}
              viewMode={viewMode}
              languageFilter={[]}
              onLookUpQuery={noop}
              onChangeStatus={noop}
              onDeleteItem={noop}
              onOpenDetail={noop}
              onToggleExpanded={noop}
              onOpenCollections={noop}
              onSendToPartner={noop}
              onInteract={noop}
            />
          </div>
        )}
      </BookOpenStage>
      {tidyOpen ? (
        <LibraryTidySheet
          sortMode={sortMode}
          onSortChange={setSortMode}
          quickFilter={quickFilter}
          quickFilters={quickFilters}
          onQuickFilterChange={setQuickFilter}
          viewMode={viewMode}
          onToggleView={() => setViewMode((mode) => (mode === "compact" ? "cards" : "compact"))}
          languageCount={2}
          languageFilter={[]}
          onOpenLanguageFilter={noop}
          onOpenCollections={noop}
          unsorted={12}
          onOpenQuickSort={noop}
          onClose={() => setTidyOpen(false)}
        />
      ) : null}
    </AppPage>
  );
}

/** The library's stones, signed out, with the full and the short arrival to replay. */
export default function VocabularyStonesReview({ cosmic, empty = false, due = 16 }: { cosmic: boolean; empty?: boolean; due?: number }) {
  const [round, setRound] = useState(0);
  useEffect(() => setLaunching(false), []);
  const replay = (full: boolean) => {
    try {
      if (full) window.localStorage.removeItem("vocabulary-wind-day-v1");
      else {
        const now = new Date();
        window.localStorage.setItem("vocabulary-wind-day-v1", `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`);
      }
    } catch { /* Private mode. */ }
    setRound((value) => value + 1);
  };
  return (
    <InterfaceModeProvider initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <LearningLanguageProvider initialLearningLanguage="en" initialNativeLanguage="zh-TW">
        <VocabularyProvider>
          <LexiconSearchProvider>
          <div className="fixed right-2 top-2 z-[99999] flex gap-1.5">
            <button type="button" data-review="full" onClick={() => replay(true)} className="rounded-lg border border-black bg-white px-3 py-1 text-sm">full</button>
            <button type="button" data-review="short" onClick={() => replay(false)} className="rounded-lg border border-black bg-white px-3 py-1 text-sm">short</button>
          </div>
          <div className="min-h-[100dvh] bg-surface">
            <RouteStage>
              <Library key={round} empty={empty} due={due} />
            </RouteStage>
          </div>
          </LexiconSearchProvider>
        </VocabularyProvider>
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}
