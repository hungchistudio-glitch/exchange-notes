"use client";

import { useSyncExternalStore } from "react";

import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { getVocabularyCardSides } from "@/lib/vocabulary/cardSides";
import VocabularyExampleBlock from "@/components/vocabulary/ui/VocabularyExampleBlock";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { VocabularyItem } from "@/lib/types/app";

type Props = {
  item: VocabularyItem;
};

/* LocalText's pattern (components/foundation/LocalText.tsx), written out
   here: importing it would add a module to vocabulary's static graph, which
   tests/routeImportWeight.test.ts holds at its ceiling. */
const subscribeNever = () => () => {};
const onServer = () => "";

/* One formatter per locale, made once. Making one is slow, and every card
   in the list asked for four to eight on each render (getSnapshot runs more
   than once a render): 113 ms of a 4x-slowed phone's library arrival went
   to building formatters (2026-12-04). */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(locale: string) {
  let formatter = formatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    formatters.set(locale, formatter);
  }
  return formatter;
}

function dateOf(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value: string | null | undefined, locale: string) {
  const date = dateOf(value);
  return date ? formatterFor(locale).format(date) : null;
}

export default function VocabularyCardDetails({ item }: Props) {
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const sides = getVocabularyCardSides(item, learningLanguage, supportLanguage);

  const { t, locale } = useTranslation();
  const detail = t.vocabulary.detail;
  /* The reader's own day, which the server cannot know
     (components/foundation/LocalText): empty while hydrating, so whether a
     row shows is decided by the data, never by that empty text. */
  const added = useSyncExternalStore(subscribeNever, () => formatDate(item.created_at, locale) ?? "", onServer);
  const reviewed = useSyncExternalStore(subscribeNever, () => formatDate(item.last_reviewed_at, locale) ?? "", onServer);
  const hasAdded = dateOf(item.created_at) !== null;
  // One sorted as known (lib/review/quickSort.ts) has a date and no review.
  const hasReviewed = (item.review_count ?? 0) > 0 && dateOf(item.last_reviewed_at) !== null;

  return (
    <div className="border-t border-black/[0.055] px-5 pb-5 pt-1">
      <VocabularyExampleBlock
        primary={{ text: sides.primary.example, language: sides.primary.language }}
        secondary={{
          text: sides.secondary.example,
          language: sides.secondary.language,
        }}
        className="mt-4"
      />

      <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 rounded-[18px] bg-black/[0.025] px-4 py-3.5 text-[0.6875rem]">
        <div className="min-w-0">
          <dt className="text-ink-faint">{detail.reviews}</dt>
          <dd className="mt-0.5 font-semibold text-ink-soft">
            {item.review_count ?? 0}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-ink-faint">
            {detail.reviewDetails.lastReviewed}
          </dt>
          <dd className="mt-0.5 break-words font-semibold text-ink-soft">
            {hasReviewed ? reviewed : detail.reviewDetails.never}
          </dd>
        </div>
        {hasAdded ? (
          <div className="col-span-2 min-w-0 border-t border-black/[0.05] pt-3">
            <dt className="sr-only">{detail.vocabulary}</dt>
            <dd className="text-ink-faint">
              {detail.addedLabel.replace("{date}", added)}
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}
