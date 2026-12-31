"use client";

import { memo, type CSSProperties } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import type { VocabularyItem } from "@/lib/types/app";
import { sidesOf } from "@/lib/vocabulary/wordSides";

import styles from "./WordSculpture.module.css";

/* =========================================================
   The words of Word Yumi as a list, under her or beside her: the keyboard's
   way through them, and the whole view where she cannot be drawn. Nothing
   in it changes while a slider is moved or a tour goes on, so it is drawn
   again only when its words are (memo).
   ========================================================= */

const LIST_LIMIT = 60;
/**
 * The rows the cyclone's wind lets go of: as many as the tallest screen shows.
 * What is not on the screen costs nothing (WordSculpture leaves it be), while a
 * row past these stood at the foot of an empty panel before the wind was over.
 */
const CONDENSED_ROWS = 28;
/** One after another, and the ones past the tenth closer together: a tall screen's list is no slower to come. */
const turnOf = (row: number) => (row < 10 ? row : 10 + (row - 10) * 0.35);

function WordYumiList({
  words,
  shown,
  current,
  pending,
  sought,
  learningLanguage,
  supportLanguage,
  firstPiece,
  onChoose,
}: {
  words: readonly VocabularyItem[];
  /** How many of them are on her. */
  shown: number;
  current: string | null;
  /** Not at the server yet. */
  pending: ReadonlySet<string>;
  /** What was looked for, when these are what was found. */
  sought: string;
  learningLanguage: LanguageCode;
  supportLanguage: LanguageCode;
  /** Its place among the pieces the wind lets go of. */
  firstPiece: number;
  onChoose: (id: string) => void;
}) {
  const { t, locale } = useTranslation();
  const copy = t.wordYumi;
  const piece = (order: number) => ({ "data-condense": "", style: { "--i": firstPiece + order } as CSSProperties });
  const number = (value: number) => value.toLocaleString(locale);
  const count = shown === words.length
    ? plural(words.length, locale, copy.countsOne, copy.countsAll, { total: number(words.length) })
    : fill(copy.counts, { shown: number(shown), total: number(words.length) });
  return (
    <div className={styles.list}>
      <p className={styles.counts} {...piece(0)}>
        {sought && words.length === 0 ? fill(copy.nothingFound, { query: sought }) : count}
      </p>
      <ul aria-label={copy.listLabel}>
        {words.slice(0, LIST_LIMIT).map((item, row) => {
          const sides = sidesOf(item, learningLanguage, supportLanguage);
          const scrambled = row < CONDENSED_ROWS ? "" : undefined;
          return (
            <li key={item.id} {...(row < CONDENSED_ROWS ? piece(turnOf(row) + 1) : {})}>
              <button type="button" className={styles.row} aria-current={current === item.id ? "true" : undefined} onClick={() => onChoose(item.id)}>
                <span className={styles.dot} data-status={item.status} aria-hidden="true" />
                <span className={styles.rowWord} lang={getLanguage(sides.wordLang).speechTag} data-scramble={scrambled}>{sides.word}</span>
                <span className={styles.rowGloss} lang={getLanguage(sides.answerLang).speechTag} data-scramble={scrambled}>{sides.answer}</span>
                {pending.has(item.id) ? <span className={styles.rowPending}>{copy.pending}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {words.length > LIST_LIMIT ? <p className={styles.note}>{fill(copy.more, { count: number(words.length - LIST_LIMIT) })}</p> : null}
    </div>
  );
}

export default memo(WordYumiList);
