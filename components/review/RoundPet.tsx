"use client";

import type { CSSProperties } from "react";

import PiecePicture from "@/components/family/PiecePicture";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { littleOnes } from "@/lib/shop/besideHer";
import { shopItem } from "@/lib/shop/catalog";
import { sentence } from "@/lib/shop/companionCollection";
import { formOf } from "@/lib/shop/family";
import { useCalled } from "@/lib/shop/petCare";
import { growthOf, GROWS_AT, LAST_STAGE, REVIEWS_A_WORD, stageFrom, stageOf, wordsToGrow, type Companionship } from "@/lib/shop/growth";
import { getWornOutfit } from "@/lib/shop/wornOutfit";

import styles from "./ReviewEarned.module.css";

/**
 * Who a finished round fed (Chi, 2026-12-28: 複習也讓寵物長大): the first one
 * beside Yumi that is still growing, else one at home, how far it is from its
 * next form now, and the way there filling by what the round gave it. One
 * that has had enough is ready to evolve, on the home.
 *
 * `companions` as they were when the round ended, before the account's own
 * answer counted it too. With the shop's names, so only fetched for a reader
 * who has someone (app/(protected)/review/page.tsx).
 */
export default function RoundPet({ companions, counted, className = "", style }: {
  companions: Readonly<Record<string, Companionship>>;
  /** The answers of this round that count today. */
  counted: number;
  className?: string;
  style?: CSSProperties;
}) {
  const { t, language, locale } = useTranslation();
  const called = useCalled();
  const worn = littleOnes(getWornOutfit());
  const id = [...worn, ...Object.keys(companions).filter(one => !worn.includes(one))].find(one => companions[one] && shopItem(one) && formOf(one) < LAST_STAGE);
  const item = shopItem(id);
  if (!id || !item || counted <= 0) return null;

  const { words, reviewed = 0 } = companions[id], form = formOf(id);
  const start = stageFrom(form), way = GROWS_AT[form as 0 | 1 | 2 | 3] - start;
  // In thirds of a word, so every answer moves it.
  const along = (answers: number) => Math.max(0, Math.min(1, (words + answers / REVIEWS_A_WORD - start) / way));
  const now = growthOf({ words, reviewed: reviewed + counted }), left = wordsToGrow(now), ripe = stageOf(now) > form || left === null;
  const name = called(item, language);
  const line = ripe
    ? `${sentence(fill(t.family.ripeCall, { name }))} ${t.family.ripeLine}`
    : sentence(plural(left, locale, t.review.petGrewOne, t.review.petGrewOther, { name, count: left.toLocaleString(locale) }));
  return (
    <div className={`mt-4 ${styles.pet} ${className}`} style={style} data-review-pet={id}>
      <PiecePicture id={id} />
      <div>
        <p className="text-ink-soft">{line}</p>
        <span className={styles.track} aria-hidden="true"><i style={{ "--from": along(reviewed), "--to": ripe ? 1 : along(reviewed + counted) } as CSSProperties} /></span>
      </div>
    </div>
  );
}
