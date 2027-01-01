"use client";

import useTranslation from "@/hooks/i18n/useTranslation";
import { REVIEW_WAYS, type ReviewWay } from "@/lib/review/question";

import styles from "./ReviewWays.module.css";

/**
 * How to be asked, over the card (Chi, 2026-12-31: 翻牌｜聽音｜拼字｜填空). It
 * can be changed at any card: the one on the screen is asked again the new
 * way, unless it is already turned over.
 */
export default function WayChips({ way, onChoose }: { way: ReviewWay; onChoose: (way: ReviewWay) => void }) {
  const { t } = useTranslation();
  const copy = t.review.ways;
  return (
    <div className={styles.chips} role="group" aria-label={copy.label} data-review-ways="">
      {REVIEW_WAYS.map((each) => (
        <button key={each} type="button" className={styles.chip} aria-pressed={each === way} data-review-way={each} onClick={() => onChoose(each)}>
          {copy.names[each]}
        </button>
      ))}
    </div>
  );
}
