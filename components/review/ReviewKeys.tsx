"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { plural } from "@/lib/i18n/format";
import { nextReview, waitFor, type Scheduled } from "@/lib/review/schedule";
import type { ReviewGrade } from "@/types/vocabulary";

import styles from "./ReviewKeys.module.css";

/* =========================================================
   The keys of a review, at the foot of the screen (Chi, 2026-12-29: 四個鍵
   變成一排固定在底部，每個鍵寫著這個字幾天後再回來)

   They stood in the card, two by two under the answer: on an iPhone in
   Safari the lower two were under the dock, and a long example pushed all
   four below the screen. Now the dock steps aside while a card is up
   (lib/review/inRound.ts) and the keys stand where it stood, in its own
   material, the key that turns the card over in the same place as the four
   that follow it, so a thumb never has to look for them.

   Each says how soon the word comes back if it is pressed: the database's
   own rule, worked out here (lib/review/schedule.ts).

   The bar is the last thing in the page's column and sticks to the bottom
   of the scroller, so whatever its height at the reader's text size, the
   card always ends above it.
   ========================================================= */

const GRADES: readonly { value: ReviewGrade; className: string }[] = [
  { value: "again", className: "border-red-100 bg-red-50 text-red-600" },
  { value: "hard", className: "border-orange-100 bg-orange-50 text-orange-700" },
  { value: "good", className: "border-emerald-100 bg-emerald-50 text-emerald-700" },
  { value: "easy", className: "border-blue-100 bg-blue-50 text-blue-700" },
];

/**
 * The key that turns the card over gives way to four on the same spot, and
 * a second tap on it would have graded the word unread. A finger that comes
 * down this soon after the keys changed was meant for the ones before them.
 */
const TOO_SOON_MS = 320;

type ReviewKeysProps = {
  /** The word's place in the schedule: what each key's "in 6 days" is worked out from. */
  word: Scheduled | undefined;
  /** When the card was turned over, in milliseconds; null while it is face down. */
  revealedAt: number | null;
  /** A grade is being saved, or the card is on its way out. */
  busy: boolean;
  /** Said above the keys, where it is seen however long the card is. */
  error?: string;
  /** Said there too, quietly: the answers are being kept on the phone. */
  note?: string;
  onReveal: () => void;
  onGrade: (grade: ReviewGrade, key: HTMLElement) => void;
};

export default function ReviewKeys({ word, revealedAt, busy, error, note, onReveal, onGrade }: ReviewKeysProps) {
  const { t, locale } = useTranslation();
  const copy = t.review;
  /* The key pressed stays lit while its answer is saved; the others stand back. */
  const [picked, setPicked] = useState<ReviewGrade | null>(null);
  const changedAt = useRef(0);
  const tooSoon = useRef(false);
  const revealed = revealedAt !== null;

  useLayoutEffect(() => {
    changedAt.current = performance.now();
  }, [revealed]);

  const comesBack = (grade: ReviewGrade) => {
    const { count, unit } = waitFor(nextReview(word ?? {}, grade, revealedAt ?? 0).review_interval);
    const said = { count: count.toLocaleString(locale) };
    const back = copy.comesBack;
    if (unit === "minutes") return plural(count, locale, back.minutes, back.minutes, said);
    if (unit === "days") return plural(count, locale, back.day, back.days, said);
    if (unit === "months") return plural(count, locale, back.month, back.months, said);
    return plural(count, locale, back.year, back.years, said);
  };

  return (
    <div className={styles.foot}>
      {error ? (
        <p role="alert" className={`${styles.said} text-red-600`}>{error}</p>
      ) : note ? (
        <p role="status" className={`${styles.said} text-ink-soft`}>{note}</p>
      ) : null}
      <div
        className={styles.bar}
        data-review-keys=""
        onPointerDownCapture={(event) => {
          tooSoon.current = event.timeStamp - changedAt.current < TOO_SOON_MS;
        }}
        onClickCapture={(event) => {
          if (!tooSoon.current) return;
          tooSoon.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        {revealed ? (
          <div className={styles.grades} role="group" aria-label={copy.gradesLabel} data-review-grades="">
            {GRADES.map(({ value, className }, at) => (
              <button
                key={value}
                type="button"
                data-review-grade=""
                data-picked={busy && picked === value ? "" : undefined}
                style={{ "--key": at } as CSSProperties}
                disabled={busy}
                onClick={(event) => {
                  setPicked(value);
                  onGrade(value, event.currentTarget);
                }}
                className={`${styles.grade} border ${className}`}
              >
                <span className={styles.label}>{copy.grades[value].label}</span>{" "}
                {/* What the grade means, for a screen reader: there is no room for it on the key. */}
                <span className="sr-only">{copy.grades[value].description}</span>{" "}
                <span className={styles.back} data-comes-back="">{comesBack(value)}</span>
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={onReveal}
            data-review-reveal=""
            data-coach-target="review-reveal"
            className={`${styles.reveal} bg-black text-white`}
          >
            {copy.revealAnswer}
          </button>
        )}
      </div>
    </div>
  );
}
