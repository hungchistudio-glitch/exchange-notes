"use client";

import WordCardBook from "@/components/vocabulary/WordCardBook";
import { useVocabulary } from "@/contexts/VocabularyContext";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useTranslation from "@/hooks/i18n/useTranslation";

import styles from "./TodayWordCard.module.css";

/*
 * The library's word cards: loading, or the book of them
 * (components/vocabulary/WordCardBook.tsx; Chi, 2026-11-29: 扇形翻頁書).
 *
 * The words are the app-wide library's, the same list every count on the
 * page reads. This card used to fetch its own copy once, on mount, so a word
 * saved from the search sheet changed the list and the counts and left the
 * cards where they were — the first word a reader saved did not appear here
 * until the page was opened again. (A grade given on a card already goes
 * back to that list: WordCardBook updates it itself.)
 *
 * Before there are any words the library shows FirstWordCard in this place,
 * so this draws nothing then.
 */

function LoadingCard() {
  return (
    <section className={styles.loading} aria-hidden="true">
      <div className={styles.skeletonLine} />
      <div className={styles.skeletonTitle} />
      <div className={styles.skeletonPanel} />
      <div className={styles.skeletonPanel} />
    </section>
  );
}

export default function TodayWordCard() {
  const { t } = useTranslation();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const { items, loading } = useVocabulary();

  if (loading) return <LoadingCard />;
  if (items.length === 0) return null;

  return (
    <WordCardBook
      items={items}
      kinds={t.wordYumi.kinds}
      copy={t.home.todayWord}
      vocabularyCopy={t.vocabulary}
      learningLanguage={learningLanguage}
      supportLanguage={supportLanguage}
    />
  );
}
