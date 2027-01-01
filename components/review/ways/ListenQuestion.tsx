"use client";

import { useEffect, useRef, useState } from "react";

import { SpeakGlyph, useSpokenRun } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import { getLanguage } from "@/lib/languages";
import { canAnimate } from "@/lib/motion/canAnimate";
import type { ReviewWord } from "@/lib/review/getTodaysReview";
import type { Answered, Choice } from "@/lib/review/question";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { playSpoken, stopSpoken } from "@/lib/spokenWords";

import useUnderThumb from "./useUnderThumb";
import styles from "./ReviewWays.module.css";

/* Long enough to see which was right; longer when it was another. */
const RIGHT_MS = 520;
const WRONG_MS = 1_300;

/**
 * The word said, and which of four meanings it has. It is said once by itself
 * when the card is there, as the sound is the question, and again for as long
 * as the reader wants. One choice: a second would be a guess among three.
 */
export default function ListenQuestion({ word, choices, sayAfter, onAnswered }: {
  word: ReviewWord;
  choices: readonly Choice[];
  sayAfter: number;
  onAnswered: (how: Answered) => void;
}) {
  const { t } = useTranslation();
  const copy = t.review.ways;
  const run = `review-listen:${word.id}`;
  const playing = useSpokenRun(run);
  const [picked, setPicked] = useState<Choice | null>(null);
  const [silent, setSilent] = useState(false);
  const timer = useRef(0);
  const list = useUnderThumb<HTMLDivElement>();

  const lang = getLanguage(word.termLanguage).speechTag;
  const say = useRef(() => {});
  useEffect(() => {
    say.current = () => playSpoken({ run, text: word.term, lang, onStart: () => setSilent(false), onError: () => setSilent(true) });
  });
  useEffect(() => {
    // Without motion there is no arrival to wait for.
    timer.current = window.setTimeout(() => say.current(), canAnimate() ? sayAfter : Math.min(sayAfter, 400));
    return () => {
      window.clearTimeout(timer.current);
      stopSpoken();
    };
  }, [sayAfter]);

  const pick = (choice: Choice) => {
    if (picked) return;
    window.clearTimeout(timer.current);
    setPicked(choice);
    if (choice.right) interfaceSounds.formed(false);
    else interfaceSounds.thud(0.5);
    timer.current = window.setTimeout(() => onAnswered(choice.right ? "first" : "wrong"), choice.right ? RIGHT_MS : WRONG_MS);
  };

  return (
    <>
      <button
        type="button"
        className={styles.sound}
        data-playing={playing ? "" : undefined}
        data-speak-key=""
        aria-label={playing ? t.common.stop : copy.hear}
        onClick={() => {
          window.clearTimeout(timer.current);
          if (playing) stopSpoken();
          else say.current();
        }}
      >
        <SpeakGlyph playing={playing} size={30} />
      </button>
      {silent && !playing ? <p className={styles.silent} role="status">{t.hello.playFailed}</p> : null}
      <div ref={list} className={styles.choices} role="group" aria-label={copy.ask.listen}>
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            className={styles.choice}
            lang={getLanguage(word.translationLanguage).htmlLang}
            data-review-choice={picked ? (choice.right ? "right" : choice === picked ? "wrong" : "other") : ""}
            aria-disabled={picked ? true : undefined}
            onClick={() => pick(choice)}
          >
            {choice.text}
          </button>
        ))}
      </div>
    </>
  );
}
