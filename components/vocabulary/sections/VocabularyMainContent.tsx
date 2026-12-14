"use client";

import type { ComponentProps } from "react";

import DailyFocusCard from "@/components/dashboard/DailyFocusCard";
import TodayWordCard from "@/components/pronunciation/TodayWordCard";
import FirstWordCard from "@/components/vocabulary/FirstWordCard";
import VocabularyList from "@/components/vocabulary/VocabularyList";
import VocabularySearchSection from "@/components/vocabulary/sections/VocabularySearchSection";
import {
  useVocabulary,
  type VocabularyError,
} from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { FEATURE_PAGES } from "@/hooks/pages/useVocabularyPage";
import useVocabularyStats from "@/hooks/useVocabularyStats";

type VocabularyMainContentProps = {
  error: VocabularyError;
  searchProps: ComponentProps<typeof VocabularySearchSection>;
  listProps: ComponentProps<typeof VocabularyList>;
};

export default function VocabularyMainContent({
  error,
  searchProps,
  listProps,
}: VocabularyMainContentProps) {
  /* The app-wide library, the same one the home screen reads: a word saved
     from the search sheet has to change these counts without a reload. */
  const { items, loading: itemsLoading } = useVocabulary();
  const { reviewStats } = useVocabularyStats(items);
  const { t } = useTranslation();
  const detail = t.vocabulary.detail;
  const errorMessage = {
    "": "",
    "load-failed": detail.libraryLoadError,
    "update-failed": detail.updateError,
    "delete-failed": detail.deleteError,
  }[error];

  /*
   * Before the first word, Yumi and one card (Chi, 2026-12-05: 只留 Yumi 和
   * 一張起步卡): Daily Focus, the word cards, the search bar and its filters
   * and the empty list all wait for a word to be about. Not while the words
   * are loading, and not when they failed to load — that is not a new
   * reader, and the list below says what went wrong.
   */
  const firstWord = !itemsLoading && items.length === 0 && error !== "load-failed";

  if (firstWord) {
    return (
      <div className="px-[21px]">
        <div className="mt-1" data-stone="heavy">
          <FirstWordCard />
        </div>

        {errorMessage && (
          <p
            role="alert"
            data-stone="light"
            className="mt-5 rounded-[20px] bg-red-50 p-4 text-sm font-bold text-red-700"
          >
            {errorMessage}
          </p>
        )}
      </div>
    );
  }

  return (
    // AppPage itself has no horizontal padding by design (each page manages
    // its own insets), and neither VocabularySearchSection nor
    // VocabularyList add any — so this is the one place that gives the
    // search bar, filter chips, and word list some breathing room from the
    // screen edge. 21px matches YumiCompanion's own section padding above,
    // so the page reads as one consistent column, not two different insets.
    <div className="px-[21px]">
      {/*
        Today's focus and today's word, which used to open the home screen.

        The home is only Yumi now, and these two went with the other eight
        modules — which left them rendered by nobody: both were zero-import
        files sitting in the tree. They belong here rather than nowhere. This
        is the screen about the words you have, they are about the words you
        have today, and a reader who came to look at their vocabulary is the
        reader they were written for.

        Above the search field on purpose: what is due is the thing to act on
        first, and searching is what you do when it is not.
      */}
      {/* Each block unfolds into place as the library opens (BookOpenStage reads data-stone). */}
      <div data-stone="heavy">
      <DailyFocusCard
        due={itemsLoading ? 0 : reviewStats.due}
        clearedToday={itemsLoading ? 0 : reviewStats.clearedToday}
        reviewHref={FEATURE_PAGES.review}
        retention={reviewStats.retention}
        accuracy={reviewStats.accuracy}
        reviewed={reviewStats.reviewed}
        loading={itemsLoading}
        slimWhenClear
      />
      </div>

      <div className="mt-5" data-stone="heavy">
        <TodayWordCard />
      </div>

      <div className="mt-5">
        <VocabularySearchSection {...searchProps} />
      </div>

      {errorMessage && !listProps.loading && (
        <p
          role="alert"
          data-stone="light"
          className="mt-5 rounded-[20px] bg-red-50 p-4 text-sm font-bold text-red-700"
        >
          {errorMessage}
        </p>
      )}

      <VocabularyList {...listProps} />
    </div>
  );
}
