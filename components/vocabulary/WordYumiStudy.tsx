"use client";

import { Pause, Play, SkipForward, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import useChangedKeys from "@/hooks/useChangedKeys";
import { fill, plural } from "@/lib/i18n/format";
import { getLanguage } from "@/lib/languages";
import { comesBack } from "@/lib/review/comesBack";
import type { Scheduled } from "@/lib/review/schedule";
import type { WordSides } from "@/lib/vocabulary/wordSides";
import type { ReviewGrade } from "@/types/vocabulary";

import styles from "./WordSculpture.module.css";

/* =========================================================
   Word Yumi's study tools (Chi, 2026-11-29: 給我更多更好真正能實用的點子;
   chose 待複習＋原地快問快答, 發音巡航, 成長時間軸, 圈選整理, the answers
   recorded and the schedule updated as on the review page)

   The panels only: what each shows and the keys it gives. What they do to
   the stage and the library is components/vocabulary/WordSculpture.tsx.
   ========================================================= */

const GRADES: ReviewGrade[] = ["again", "hard", "good", "easy"];

/**
 * One word of the quick quiz: the word alone, what it means only when asked
 * for, then a grade. The one key and the four stand on the same spot, so a
 * thumb never looks for them, and a second tap that was meant for the ones
 * before is let go (hooks/useChangedKeys.ts): it answered the word unread
 * (2026-12-31). Each grade says when the word comes back, as on the review
 * page (components/review/ReviewKeys.tsx).
 */
export function QuizPanel({
  item,
  sides,
  index,
  total,
  revealedAt,
  saving,
  error,
  onReveal,
  onGrade,
  onStop,
}: {
  /** Its place in the schedule: what each grade's "in 6 days" is worked out from. */
  item: Scheduled;
  sides: WordSides;
  index: number;
  total: number;
  revealedAt: number | null;
  /** The answer being saved. */
  saving: ReviewGrade | null;
  error: boolean;
  onReveal: () => void;
  onGrade: (grade: ReviewGrade) => void;
  onStop: () => void;
}) {
  const { t, locale } = useTranslation();
  const copy = t.wordYumi.quiz;
  const revealed = revealedAt !== null;
  const changedKeys = useChangedKeys(revealed);
  const word = { text: sides.word, tag: getLanguage(sides.wordLang).speechTag };
  const answer = { text: sides.answer, tag: getLanguage(sides.answerLang).speechTag };
  /* The key just pressed is gone: the focus goes to what took its place, not to
     the page. To the grades together, not to the first: Enter again is no answer. */
  const reveal = useRef<HTMLButtonElement | null>(null);
  const grades = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    (revealed ? grades.current : reveal.current)?.focus({ preventScroll: true });
  }, [revealed]);
  return (
    <div className={styles.quiz} data-quiz-panel="">
      <div className={styles.quizHead}>
        <p className={styles.quizProgress}>{fill(copy.progress, { n: String(index + 1), total: String(total) })}</p>
        <button type="button" className={styles.key} aria-label={copy.stop} onClick={onStop}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.cardHead}>
        <p className={`${styles.word} ${styles.quizWord}`} lang={word.tag} data-quiz-word="">
          {word.text}
        </p>
        <SpeakKey text={word.text} lang={word.tag} iconSize={14} className={styles.key} />
      </div>
      {revealed ? (
        <>
          <p className={styles.meaning} lang={answer.tag} data-quiz-meaning="">
            <SpokenText text={answer.text} lang={answer.tag} />
          </p>
          {sides.example ? (
            <p className={styles.example} lang={word.tag}>
              <SpokenText text={sides.example} lang={word.tag} />
            </p>
          ) : null}
        </>
      ) : (
        <p className={styles.note}>{copy.think}</p>
      )}
      {error ? <p className={styles.error} role="alert">{copy.saveError}</p> : null}
      <div {...changedKeys}>
        {revealed ? (
          <div ref={grades} tabIndex={-1} className={styles.grades} role="group" aria-label={t.review.gradesLabel}>
            {GRADES.map((grade) => (
              <button
                key={grade}
                type="button"
                className={styles.grade}
                data-grade={grade}
                data-picked={saving === grade ? "" : undefined}
                disabled={saving !== null}
                onClick={() => onGrade(grade)}
              >
                <span>{t.review.grades[grade].label}</span>{" "}
                <span className="sr-only">{t.review.grades[grade].description}</span>{" "}
                <small data-comes-back="">{comesBack(item, grade, revealedAt, t.review.comesBack, locale)}</small>
              </button>
            ))}
          </div>
        ) : (
          <button ref={reveal} type="button" className={`${styles.review} ${styles.reveal}`} data-quiz-reveal="" onClick={onReveal}>
            {copy.reveal}
          </button>
        )}
      </div>
    </div>
  );
}

/** The round is over: how many, how many it brought to mastered, and the next one when more are waiting. */
export function QuizDone({
  count,
  mastered,
  more,
  onMore,
  onFinish,
}: {
  count: number;
  mastered: number;
  /** The words of the next round. */
  more: number;
  onMore: () => void;
  onFinish: () => void;
}) {
  const { t, locale } = useTranslation();
  const copy = t.wordYumi.quiz;
  const main = useRef<HTMLButtonElement | null>(null);
  const changedKeys = useChangedKeys(true);
  useEffect(() => main.current?.focus({ preventScroll: true }), []);
  return (
    <div className={styles.quiz} data-quiz-done="" {...changedKeys}>
      <p className={styles.word} role="status">{plural(count, locale, copy.doneOne, copy.done)}</p>
      {mastered > 0 ? <p className={styles.links}>{fill(copy.mastered, { count: String(mastered) })}</p> : null}
      {more > 0 ? (
        <button ref={main} type="button" className={`${styles.review} ${styles.reveal}`} onClick={onMore}>
          {plural(more, locale, t.stay.restOne, t.stay.restOther)}
        </button>
      ) : null}
      <button ref={more > 0 ? undefined : main} type="button" className={more > 0 ? styles.open : `${styles.review} ${styles.reveal}`} onClick={onFinish}>
        {copy.finish}
      </button>
    </div>
  );
}

/** The listen tour's bar: where it is, and its three keys. */
export function TourBar({
  index,
  total,
  paused,
  onToggle,
  onNext,
  onStop,
}: {
  index: number;
  total: number;
  paused: boolean;
  onToggle: () => void;
  onNext: () => void;
  onStop: () => void;
}) {
  const { t } = useTranslation();
  const copy = t.wordYumi.tour;
  return (
    <div className={styles.toolBar} role="group" aria-label={copy.start} data-tour-bar="">
      <p className={styles.toolStatus} aria-live="polite">
        {fill(copy.progress, { n: String(index + 1), total: String(total) })}
      </p>
      <button type="button" className={styles.key} aria-label={paused ? copy.resume : copy.pause} onClick={onToggle}>
        {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
      </button>
      <button type="button" className={styles.key} aria-label={copy.next} onClick={onNext}>
        <SkipForward size={15} aria-hidden="true" />
      </button>
      <button type="button" className={styles.key} aria-label={copy.stop} onClick={onStop}>
        <Square size={13} aria-hidden="true" />
      </button>
    </div>
  );
}

/** The growth timeline: a slider through time, its date and count, and the week's numbers. */
export function GrowthBar({
  value,
  label,
  week,
  mastered,
  playing,
  onChange,
  onTogglePlay,
  onClose,
}: {
  value: number;
  label: string;
  week: number;
  mastered: number;
  playing: boolean;
  onChange: (value: number) => void;
  onTogglePlay: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const copy = t.wordYumi.growth;
  return (
    <div className={styles.growth} role="group" aria-label={copy.open} data-growth-bar="">
      <div className={styles.toolBar}>
        <button type="button" className={styles.key} aria-label={playing ? copy.pause : copy.play} onClick={onTogglePlay}>
          {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
        </button>
        <input
          type="range"
          className={styles.growthRange}
          min={0}
          max={1000}
          value={Math.round(value * 1000)}
          aria-label={copy.label}
          aria-valuetext={label}
          onChange={(event) => onChange(Number(event.target.value) / 1000)}
        />
        <button type="button" className={styles.key} aria-label={copy.close} onClick={onClose}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <p className={styles.toolStatus}>{label}</p>
      <p className={styles.growthStats}>
        <span>{fill(copy.week, { count: String(week) })}</span>
        <span>{fill(copy.mastered, { count: String(mastered) })}</span>
      </p>
    </div>
  );
}

/** What the lasso caught: how many, and what to do with them. */
export function LassoBar({
  count,
  collections,
  busy,
  error,
  done,
  onAdd,
  onCreate,
  onQuiz,
  onCancel,
}: {
  count: number;
  collections: Array<{ id: string; name: string; emoji: string | null }>;
  busy: boolean;
  error: boolean;
  done: string | null;
  onAdd: (collectionId: string) => void;
  onCreate: (name: string) => void;
  onQuiz: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const copy = t.wordYumi.lasso;
  const [picking, setPicking] = useState(false);
  const [name, setName] = useState("");
  if (count === 0) {
    return (
      <div className={styles.toolBar} data-lasso-bar="">
        <p className={styles.toolStatus}>{copy.hint}</p>
        <button type="button" className={styles.key} aria-label={copy.cancel} onClick={onCancel}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    );
  }
  return (
    <div className={styles.lasso} data-lasso-bar="">
      <div className={styles.toolBar}>
        <p className={styles.toolStatus}>{fill(copy.selected, { count: String(count) })}</p>
        <button type="button" className={styles.key} aria-label={copy.cancel} onClick={onCancel}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.lassoActions}>
        <button type="button" className={styles.chip} aria-expanded={picking} onClick={() => setPicking(!picking)} disabled={busy}>
          {copy.addTo}
        </button>
        <button type="button" className={styles.chip} onClick={onQuiz} disabled={busy}>
          {fill(t.wordYumi.quiz.quizThese, { count: String(count) })}
        </button>
      </div>
      {picking ? (
        <div className={styles.lassoPick}>
          {collections.map((collection) => (
            <button key={collection.id} type="button" className={styles.chip} disabled={busy} onClick={() => onAdd(collection.id)}>
              {collection.emoji ? `${collection.emoji} ` : ""}
              {collection.name}
            </button>
          ))}
          <form
            className={styles.lassoNew}
            onSubmit={(event) => {
              event.preventDefault();
              if (name.trim()) onCreate(name.trim());
            }}
          >
            <input
              className={styles.search}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={copy.namePlaceholder}
              aria-label={copy.newCollection}
              maxLength={60}
            />
            <button type="submit" className={styles.chip} disabled={busy || !name.trim()}>
              {copy.create}
            </button>
          </form>
        </div>
      ) : null}
      {done ? <p className={styles.links} role="status">{done}</p> : null}
      {error ? <p className={styles.error} role="alert">{copy.error}</p> : null}
    </div>
  );
}
