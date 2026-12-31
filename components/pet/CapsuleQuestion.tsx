"use client";

import { ArrowUpRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";

import OverlayPortal from "@/components/foundation/overlays/OverlayPortal";
import useSheetMotion from "@/components/foundation/overlays/useSheetMotion";
import PronunciationBlock from "@/components/pronunciation/PronunciationBlock";
import { GRADE_LOOK } from "@/components/review/gradeLook";
import EnergyCookie from "@/components/shop/EnergyCookie";
import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import useChangedKeys from "@/hooks/useChangedKeys";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { announceHomeMoment } from "@/lib/home/homeMoments";
import { fill } from "@/lib/i18n/format";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { comesBack, waitSaid } from "@/lib/review/comesBack";
import { gradeCard } from "@/lib/review/saveReviewResult";
import { nextReview } from "@/lib/review/schedule";
import { tellReviewEnergyHere } from "@/lib/shop/energy";
import { stopSpoken } from "@/lib/spokenWords";
import type { VocabularyItem } from "@/lib/types/app";
import { getVocabularyCardSides, type VocabularyCardSides } from "@/lib/vocabulary/cardSides";

import styles from "./CapsuleQuestion.module.css";
import type { AskedCapsule, Point, SaveAnswer } from "./useCapsuleQuestion";

const DAY_MS = 86_400_000;
/** How long what it paid is seen, and how long a refusal is read. */
const PAID_MS = 1500;
const REFUSED_MS = 4200;

type Answer = "again" | "good";
const ANSWERS: readonly Answer[] = ["again", "good"];

/** What the word means, in the reader's language; in any other it is known in, where there is none in that. */
function meaningOf(item: VocabularyItem, { primary, secondary }: VocabularyCardSides): { text: string; language: LanguageCode } {
  if (secondary.text) return secondary;
  const other = Object.entries(item.texts ?? {}).find(([code, text]) => code !== primary.language && text?.trim());
  return other
    ? { text: other[1]!.trim(), language: other[0] as LanguageCode }
    : { text: item.translation?.trim() ?? "", language: item.translation_language ?? primary.language };
}

/**
 * What a capsule at her mouth asks, and what the answer comes to
 * (useCapsuleQuestion.tsx says when, and why).
 *
 * The answer takes at once, on the page: the capsule goes, or floats back,
 * and the word has its new place in the schedule, worked out here as with no
 * signal. The database's own place for it then replaces that one; if it
 * refuses, the word is put back as it was, which makes it a capsule again,
 * and the reader is told.
 */
export default function CapsuleQuestion({ asked, rows, updateItem, save = gradeCard, onGone }: {
  asked: AskedCapsule | null;
  /** The library as it is now. */
  rows: RefObject<readonly VocabularyItem[]>;
  updateItem: (item: VocabularyItem) => void;
  save?: SaveAnswer;
  /** The card of that turn is off the screen. */
  onGone: (turn: number) => void;
}) {
  const { t } = useTranslation();
  const [paid, setPaid] = useState<{ turn: number; amount: number; at: Point | null } | null>(null);
  const [refused, setRefused] = useState<number | null>(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);

  useEffect(() => {
    if (!paid) return;
    const timer = window.setTimeout(() => setPaid(null), PAID_MS);
    return () => window.clearTimeout(timer);
  }, [paid]);
  useEffect(() => {
    if (refused === null) return;
    const timer = window.setTimeout(() => setRefused(null), REFUSED_MS);
    return () => window.clearTimeout(timer);
  }, [refused]);

  async function answer({ turn, item, mouth, done }: AskedCapsule, grade: Answer) {
    const row = () => rows.current.find((one) => one.id === item.id) ?? item;
    const moved = nextReview(item, grade);
    const before = Object.fromEntries(Object.keys(moved).map((key) => [key, item[key as keyof VocabularyItem]]));

    /* One answer each. The card is there a moment longer as it leaves, and a
       second tap still finds its keys: the word would be answered twice, or
       eaten and forgotten at once. */
    if (!done(grade !== "again")) return;
    updateItem({ ...row(), ...moved });

    /* What it pays is said here, at her mouth, and not by the card at the top. */
    const letGo = tellReviewEnergyHere();
    let told = 0;
    try {
      const { update, energy } = await save(item, grade);
      updateItem({ ...row(), ...update });
      announceHomeMoment("review-graded");
      if (energy && here.current) {
        told = energy;
        setPaid({ turn, amount: energy, at: mouth });
      }
    } catch (error) {
      console.error(error);
      updateItem({ ...row(), ...before });
      setRefused(turn);
    } finally {
      letGo(told);
    }
  }

  return (
    <>
      {asked ? <Question key={asked.turn} asked={asked} onAnswer={(grade) => void answer(asked, grade)} onGone={() => onGone(asked.turn)} /> : null}
      {/* Over the card while it leaves, and never put out of reach with the page behind it. */}
      <OverlayPortal>
        <div className={styles.after} data-over-sheets="">
          <p className="sr-only" role="status">
            {refused !== null ? t.capsules.notSaved : paid ? `+${paid.amount} ${t.shop.energy.rewardReview}` : ""}
          </p>
          {paid ? (
            <span
              key={paid.turn}
              className={styles.paid}
              style={paid.at ? { left: paid.at.x, top: paid.at.y } : undefined}
              data-capsule-paid={paid.amount}
              aria-hidden="true"
            >
              <EnergyCookie />+{paid.amount}
            </span>
          ) : null}
          {refused !== null ? <span className={styles.refused} aria-hidden="true">{t.capsules.notSaved}</span> : null}
        </div>
      </OverlayPortal>
    </>
  );
}

function Question({ asked, onAnswer, onGone }: { asked: AskedCapsule; onAnswer: (grade: Answer) => void; onGone: () => void }) {
  const { item, cookie, mouth } = asked;
  const { t, language, locale } = useTranslation();
  const copy = t.capsules;
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const sides = useMemo(() => getVocabularyCardSides(item, learningLanguage, supportLanguage), [item, learningLanguage, supportLanguage]);
  const { primary } = sides;
  const meaning = meaningOf(item, sides);
  const [openedAt] = useState(() => Date.now());
  const [revealedAt, setRevealedAt] = useState<number | null>(null);
  const resting = cookie.restsUntil ? (Date.parse(cookie.restsUntil) - openedAt) / DAY_MS : null;
  /** The meaning is shown: asked for, or only to be read again. */
  const told = revealedAt !== null || resting !== null;
  const motion = useSheetMotion({ onClose: onGone });
  const changedKeys = useChangedKeys(told);
  /* Nor does the second tap of a double tap on the capsule put away what has
     just come up over it. */
  const justCome = useChangedKeys(true);
  const titleId = useId();
  const wordId = useId();
  const meaningRef = useRef<HTMLDivElement>(null);

  /* However it is put away (outside it, pulled down, Esc), unanswered she
     lets the capsule go, as the card begins to leave; and its voice stops
     then, or with the page. */
  const leaving = motion.panelProps["data-closing"] === "true";
  useEffect(() => {
    if (!leaving) return stopSpoken;
    asked.done(false);
  }, [leaving, asked]);

  /* The key that was pressed is gone: what it uncovered is read next. */
  useEffect(() => {
    if (revealedAt !== null) meaningRef.current?.focus({ preventScroll: true });
  }, [revealedAt]);

  const speaker = (text: string, code: LanguageCode, className: string) => (
    <SpeakKey
      text={text}
      lang={getLanguage(code).speechTag}
      label={fill(t.vocabulary.detail.listenAriaLabel, { text })}
      iconSize={14}
      className={`hit-44 ${className}`}
    />
  );

  return (
    <OverlayPortal>
      <div className={styles.modal} style={mouth ? { "--at-x": `${mouth.x}px`, "--at-y": `${mouth.y}px` } as CSSProperties : undefined} {...justCome}>
        <div className={`${styles.veil} ${motion.backdropClassName}`} {...motion.backdropProps} onClick={motion.requestClose} />
        <section
          className={`${styles.card} ${motion.panelClassName}`}
          {...motion.panelProps}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${titleId} ${wordId}`}
          data-capsule-question={told ? "told" : "asking"}
        >
          <header className={styles.head} {...motion.handleProps}>
            <span id={titleId} className="sr-only">{copy.title}</span>
            <span className={styles.language}>{getLanguage(primary.language).name[language]}</span>
            {told ? (
              <Link
                className={styles.open}
                href={`/vocabulary?widgetAction=open-word&widgetWordId=${encodeURIComponent(item.id)}&widgetNonce=${openedAt}`}
                onClick={motion.requestClose}
              >
                {copy.openWord}<ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            ) : null}
            <button type="button" className={`hit-44 ${styles.close}`} onClick={motion.requestClose} aria-label={t.common.close}>
              <X size={17} aria-hidden="true" />
            </button>
          </header>

          <div className={styles.body}>
            <p className={styles.word} lang={primary.language}>
              <span id={wordId}><SpokenText text={primary.text} lang={getLanguage(primary.language).speechTag} /></span>
              {speaker(primary.text, primary.language, styles.speaker)}
            </p>

            {/* The meaning opens where the question stood, and the card grows by what it needs more. */}
            <div className={styles.under} data-told={told || undefined}>
              <p className={styles.think} aria-hidden={told || undefined}>{copy.think}</p>
              <div className={styles.answer}>
                <div ref={meaningRef} className={styles.told} tabIndex={-1}>
                  {told ? (
                    <>
                      <PronunciationBlock entries={[{ text: primary.text, language: primary.language }]} className={styles.readings} />
                      {meaning.text ? (
                        <p className={styles.meaning} lang={meaning.language}>
                          <span><SpokenText text={meaning.text} lang={getLanguage(meaning.language).speechTag} /></span>
                          {speaker(meaning.text, meaning.language, styles.quietSpeaker)}
                        </p>
                      ) : null}
                      {primary.example ? <p className={styles.example} lang={primary.language}><SpokenText text={primary.example} lang={getLanguage(primary.language).speechTag} tapToStart /></p> : null}
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {resting !== null ? (
            <p className={styles.resting}>{fill(copy.resting, { when: waitSaid(Math.max(resting, 0), t.review.comesBack, locale) })}</p>
          ) : (
            <div className={styles.keys} {...changedKeys}>
              {/* Lit by the feed tip while this card covers the capsules. */}
              {revealedAt === null ? (
                <button type="button" className={`${styles.reveal} bg-black text-white`} data-coach-target="feed-yumi" data-capsule-reveal="" onClick={() => setRevealedAt(Date.now())}>
                  {copy.reveal}
                </button>
              ) : (
                <div className={styles.answers} role="group" aria-label={copy.answers} data-coach-target="feed-yumi">
                  {ANSWERS.map((grade, at) => (
                    <button
                      key={grade}
                      type="button"
                      className={`${styles.key} ${GRADE_LOOK[grade]}`}
                      style={{ "--key": at } as CSSProperties}
                      data-review-grade=""
                      data-capsule-answer={grade}
                      onClick={() => {
                        onAnswer(grade);
                        motion.requestClose();
                      }}
                    >
                      {grade === "again" ? copy.forgot : copy.remembered}
                      <span className={styles.back}>{comesBack(item, grade, revealedAt, t.review.comesBack, locale)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </OverlayPortal>
  );
}
