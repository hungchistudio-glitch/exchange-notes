"use client";

import Link from "next/link";
import { Camera, Plus } from "lucide-react";
import { useEffect, useState } from "react";

import WordCardBook from "@/components/vocabulary/WordCardBook";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { VocabularyItem } from "@/lib/types/app";
import {
  fetchVocabulary,
  getCurrentUser,
} from "@/lib/vocabulary/repository";

import styles from "./TodayWordCard.module.css";

/*
 * The library's word cards: loading, empty, or the book of them
 * (components/vocabulary/WordCardBook.tsx; Chi, 2026-11-29: 扇形翻頁書).
 * The horizontal deck it replaced lived here.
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

function EmptyCard({
  title,
  heading,
  description,
  addWordLabel,
  captureLabel,
}: {
  title: string;
  heading: string;
  description: string;
  addWordLabel: string;
  captureLabel: string;
}) {
  return (
    <section className={styles.empty}>
      <p className={styles.emptyEyebrow}>{title}</p>
      <h2 className={styles.emptyTitle}>{heading}</h2>
      <p className={styles.emptyDescription}>{description}</p>

      <div className={styles.emptyActions}>
        <Link href="/vocabulary" className={styles.emptyPrimary}>
          <Plus size={15} />
          {addWordLabel}
        </Link>
        <Link href="/capture" className={styles.emptySecondary}>
          <Camera size={15} />
          {captureLabel}
        </Link>
      </div>
    </section>
  );
}

export default function TodayWordCard() {
  const { t } = useTranslation();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const [items, setItems] = useState<VocabularyItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      const { user } = await getCurrentUser();

      if (!user || !active) {
        if (active) setLoading(false);
        return;
      }

      const vocabulary = await fetchVocabulary(user.id);

      if (active) {
        setItems((vocabulary ?? []) as VocabularyItem[]);
        setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingCard />;

  if (items.length === 0) {
    return (
      <EmptyCard
        title={t.home.todayWord.title}
        heading={t.home.todayWord.emptyHeading}
        description={t.home.todayWord.emptyDescription}
        addWordLabel={t.vocabulary.search.addWord}
        captureLabel={t.home.quickStart.capture}
      />
    );
  }

  return (
    <WordCardBook
      items={items}
      kinds={t.wordYumi.kinds}
      onItemUpdate={(next) => setItems((list) => list.map((item) => (item.id === next.id ? next : item)))}
      copy={t.home.todayWord}
      vocabularyCopy={t.vocabulary}
      learningLanguage={learningLanguage}
      supportLanguage={supportLanguage}
    />
  );
}
