"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { useVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { isLanguageCode } from "@/lib/languages";
import { sortBackHref } from "@/lib/navigation/cameFrom";
import { withSorts, type Sorts } from "@/lib/review/quickSort";
import { saveSort, sendSorts } from "@/lib/review/saveSort";

import QuickSort from "./QuickSort";

/** Quick sort over the reader's own library (Chi, 2026-12-31: 快速分類). `?from=` is the way back, `?lang=` the language chosen on the review page. */
export default function QuickSortPage() {
  const { t } = useTranslation();
  const { items, setItems, loading, error, refresh } = useVocabulary();
  const [again, setAgain] = useState(false);
  const params = useSearchParams();
  const from = params.get("from");
  const lang = params.get("lang");

  const leave = useCallback((sorts: Sorts) => {
    setItems((rows) => withSorts(rows, sorts));
    sendSorts();
  }, [setItems]);

  /* Put away mid-sort, a phone may not run the timer that sends them. */
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") sendSorts(); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  const retry = () => {
    setAgain(true);
    void refresh().finally(() => setAgain(false));
  };

  return (
    <QuickSort
      key={lang ?? "all"}
      items={items}
      loading={loading || again}
      failed={error === "load-failed"}
      onRetry={retry}
      language={isLanguageCode(lang) ? lang : null}
      allHref={`/review/sort${from ? `?from=${encodeURIComponent(from)}` : ""}`}
      back={{ href: sortBackHref(from), label: from === "vocabulary" ? t.review.backToVocabulary : from === "home" ? t.review.backToHome : t.quickSort.backToReview }}
      save={saveSort}
      onLeave={leave}
    />
  );
}
