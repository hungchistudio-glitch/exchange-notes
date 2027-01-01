"use client";

import { useState, type CSSProperties } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import useChangedKeys from "@/hooks/useChangedKeys";
import { comesBack } from "@/lib/review/comesBack";
import type { Scheduled } from "@/lib/review/schedule";
import type { ReviewGrade } from "@/types/vocabulary";

import { GRADE_LOOK } from "./gradeLook";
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

const GRADES: readonly ReviewGrade[] = ["again", "hard", "good", "easy"];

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
  /** The card asks something itself (components/review/ways): the first key only gives up on it, and stands back. */
  quiet?: boolean;
  /** What the answer given on the card looks like: that key is marked, and still the reader's to press. */
  suggested?: ReviewGrade;
  onReveal: () => void;
  onGrade: (grade: ReviewGrade, key: HTMLElement) => void;
};

export default function ReviewKeys({ word, revealedAt, busy, error, note, quiet = false, suggested, onReveal, onGrade }: ReviewKeysProps) {
  const { t, locale } = useTranslation();
  const copy = t.review;
  /* The key pressed stays lit while its answer is saved; the others stand back. */
  const [picked, setPicked] = useState<ReviewGrade | null>(null);
  const revealed = revealedAt !== null;
  const changedKeys = useChangedKeys(revealed);

  return (
    <div className={styles.foot}>
      {error ? (
        <p role="alert" className={`${styles.said} text-red-600`}>{error}</p>
      ) : note ? (
        <p role="status" className={`${styles.said} text-ink-soft`}>{note}</p>
      ) : null}
      <div className={styles.bar} data-review-keys="" data-quiet={quiet && !revealed ? "" : undefined} {...changedKeys}>
        {revealed ? (
          <div className={styles.grades} role="group" aria-label={copy.gradesLabel} data-review-grades="">
            {GRADES.map((value, at) => (
              <button
                key={value}
                type="button"
                data-review-grade=""
                data-picked={busy && picked === value ? "" : undefined}
                data-suggested={suggested === value ? "" : undefined}
                style={{ "--key": at } as CSSProperties}
                disabled={busy}
                onClick={(event) => {
                  setPicked(value);
                  onGrade(value, event.currentTarget);
                }}
                className={`${styles.grade} ${GRADE_LOOK[value]}`}
              >
                <span className={styles.label}>{copy.grades[value].label}</span>{" "}
                {/* What the grade means, for a screen reader: there is no room for it on the key. */}
                <span className="sr-only">{copy.grades[value].description}{suggested === value ? ` · ${copy.ways.suggested}` : ""}</span>{" "}
                <span className={styles.back} data-comes-back="">{comesBack(word ?? {}, value, revealedAt ?? 0, copy.comesBack, locale)}</span>
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={onReveal}
            data-review-reveal=""
            data-coach-target="review-reveal"
            className={quiet ? `${styles.reveal} ${styles.giveUp}` : `${styles.reveal} bg-black text-white`}
          >
            {quiet ? copy.ways.show : copy.revealAnswer}
          </button>
        )}
      </div>
    </div>
  );
}
