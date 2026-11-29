"use client";

import { Pause, Play, SkipForward, Square, X } from "lucide-react";
import { useState } from "react";

import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import type { SpeechTag } from "@/lib/languages";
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

/** One word of the quick quiz: the word first, its meaning only when asked for, then a grade. */
export function QuizPanel({
  word,
  wordTag,
  meaning,
  meaningTag,
  example,
  index,
  total,
  revealed,
  saving,
  error,
  onReveal,
  onGrade,
  onStop,
}: {
  word: string;
  wordTag: SpeechTag;
  meaning: string;
  meaningTag: SpeechTag;
  example: string | null;
  index: number;
  total: number;
  revealed: boolean;
  saving: boolean;
  error: boolean;
  onReveal: () => void;
  onGrade: (grade: ReviewGrade) => void;
  onStop: () => void;
}) {
  const { t } = useTranslation();
  const copy = t.wordYumi.quiz;
  return (
    <div className={styles.quiz} data-quiz-panel="">
      <div className={styles.quizHead}>
        <p className={styles.quizProgress}>{fill(copy.progress, { n: String(index + 1), total: String(total) })}</p>
        <button type="button" className={styles.key} aria-label={copy.stop} onClick={onStop}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.cardHead}>
        <p className={`${styles.word} ${styles.quizWord}`} lang={wordTag} data-quiz-word="">
          {word}
        </p>
        <SpeakKey text={word} lang={wordTag} iconSize={14} className={styles.key} />
      </div>
      {revealed ? (
        <>
          <p className={styles.meaning} lang={meaningTag} data-quiz-meaning="">
            <SpokenText text={meaning} lang={meaningTag} />
          </p>
          {example ? (
            <p className={styles.example} lang={wordTag}>
              <SpokenText text={example} lang={wordTag} />
            </p>
          ) : null}
          <div className={styles.grades} role="group">
            {GRADES.map((grade) => (
              <button key={grade} type="button" className={styles.grade} data-grade={grade} disabled={saving} onClick={() => onGrade(grade)}>
                <span>{t.review.grades[grade].label}</span>
                <small>{t.review.grades[grade].description}</small>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className={styles.note}>{copy.think}</p>
          <button type="button" className={styles.review} onClick={onReveal}>
            {copy.reveal}
          </button>
        </>
      )}
      {error ? <p className={styles.error} role="alert">{copy.saveError}</p> : null}
    </div>
  );
}

/** The quiz is over: how many, and how many it brought to mastered. */
export function QuizDone({ count, mastered, onFinish }: { count: number; mastered: number; onFinish: () => void }) {
  const { t, locale } = useTranslation();
  const copy = t.wordYumi.quiz;
  return (
    <div className={styles.quiz} data-quiz-done="">
      <p className={styles.word}>{plural(count, locale, copy.doneOne, copy.done)}</p>
      {mastered > 0 ? <p className={styles.links}>{fill(copy.mastered, { count: String(mastered) })}</p> : null}
      <button type="button" className={styles.review} onClick={onFinish}>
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
