"use client";

import type { RefObject } from "react";

import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { ReviewWord } from "@/lib/review/getTodaysReview";
import type { Answered, Asking } from "@/lib/review/question";

import ListenQuestion from "./ListenQuestion";
import SpellQuestion from "./SpellQuestion";
import styles from "./ReviewWays.module.css";

/**
 * A card that asks something (lib/review/question.ts), in the place of its
 * face until it is answered; then the card turns over to the same answer and
 * the same four keys as any other. The word itself is nowhere on it, not in a
 * label either.
 */
export default function ReviewQuestion({ word, asking, headingRef, sayAfter, onAnswered }: {
  word: ReviewWord;
  asking: Asking;
  /** Where a screen reader is taken when the card arrives. */
  headingRef: RefObject<HTMLParagraphElement | null>;
  /** How long after it arrives a word to be heard is said, in milliseconds. */
  sayAfter: number;
  onAnswered: (how: Answered) => void;
}) {
  const { t } = useTranslation();
  const copy = t.review.ways;
  const { question, instead } = asking;
  if (question.way === "flip") return null;

  return (
    <div className={styles.question} data-review-question={question.way}>
      {instead ? <p className={styles.instead} data-review-instead={instead}>{copy.instead[instead]}</p> : null}
      <div className={styles.asked}>
        <p ref={headingRef} tabIndex={-1} className={styles.heading}>{copy.ask[question.way]}</p>
        <LanguageOriginBadge language={word.termLanguage} size="sm" />
      </div>
      {question.way === "listen" ? (
        <ListenQuestion word={word} choices={question.choices} sayAfter={sayAfter} onAnswered={onAnswered} />
      ) : (
        <SpellQuestion word={word} spelling={question.spelling} sentence={question.way === "blank" ? question.sentence : null} onAnswered={onAnswered} />
      )}
    </div>
  );
}
