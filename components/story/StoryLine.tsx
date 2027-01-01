"use client";

import { useEffect, useMemo, useRef } from "react";

import { useSpokenSegment } from "@/components/speech/Spoken";
import { RubyRange, useWordFurigana } from "@/components/speech/Furigana";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { canAnimate } from "@/lib/motion/canAnimate";
import { segmentSpoken } from "@/lib/spokenWords";
import { betweenSentences, sentenceRuns } from "@/lib/story/pieces";
import type { StorySentence, StoryWord } from "@/lib/story/types";

import styles from "./Story.module.css";

const NO_MARKS: { start: number; end: number; word: StoryWord }[] = [];

const onScreen = (element: Element | null | undefined) => {
  if (!element) return false;
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight * 0.72;
};

/**
 * One sentence of the story: lit word by word while it is read aloud, the
 * day's own words as keys, and any other word a tap away from its meaning.
 */
export default function StoryLine({ sentence, index, words, language, meaningLanguage, spoken, open, onWord, onOther }: {
  sentence: StorySentence;
  index: number;
  words: readonly StoryWord[];
  language: LanguageCode;
  meaningLanguage: LanguageCode;
  /** The key it is said under (lib/spokenWords.ts). */
  spoken: string;
  /** The day's word whose card is open. */
  open: string | null;
  onWord: (word: StoryWord, at: HTMLElement) => void;
  onOther: (text: string, at: HTMLElement) => void;
}) {
  const { text, meaning } = sentence;
  const { speechTag, htmlLang } = getLanguage(language);
  const ruby = useWordFurigana(text, language, "text");
  const segment = useSpokenSegment(spoken);
  const line = useRef<HTMLParagraphElement>(null);

  const marks = useMemo(() => {
    const found = words.flatMap((word) => word.at.filter((place) => place.sentence === index).map(({ start, end }) => ({ start, end, word })));
    return found.length ? found.sort((a, b) => a.start - b.start) : NO_MARKS;
  }, [words, index]);
  const lit = useMemo(() => (segment === null || segment < 0 ? null : segmentSpoken(text, speechTag)[segment] ?? null), [segment, text, speechTag]);
  const runs = useMemo(() => sentenceRuns(text, speechTag, marks, lit), [text, speechTag, marks, lit]);

  /* Followed down the page sentence by sentence, unless the reader has gone elsewhere in it. */
  const saying = lit !== null;
  useEffect(() => {
    const here = line.current;
    if (!saying || !here || onScreen(here)) return;
    if (!onScreen(here.previousElementSibling)) return;
    here.scrollIntoView?.({ block: "center", behavior: canAnimate() ? "smooth" : "instant" });
  }, [saying]);

  return (
    <p ref={line} className={styles.line} data-story-line={index} data-saying={saying ? "" : undefined}>
      <span
        lang={htmlLang}
        onClick={(event) => {
          const word = (event.target as Element).closest<HTMLElement>("[data-story-other]");
          if (word?.dataset.storyOther && window.getSelection?.()?.isCollapsed !== false) onOther(word.dataset.storyOther, word);
        }}
      >
        {runs.map((run) => {
          const drawn = run.pieces.map((piece) => {
            const letters = ruby?.length ? <RubyRange segments={ruby} start={piece.start} end={piece.end} /> : piece.text;
            if (piece.lit) return <mark key={piece.start} className="spoken-now" data-spoken-now="" data-story-other={run.mark === null && piece.word ? piece.text : undefined}>{letters}</mark>;
            return run.mark === null && piece.word ? <span key={piece.start} data-story-other={piece.text}>{letters}</span> : <span key={piece.start}>{letters}</span>;
          });
          if (run.mark === null) return <span key={run.start}>{drawn}</span>;
          const { word } = marks[run.mark];
          return (
            /* Not a <button>: one is a box of its own, and a phrase could not be broken over two lines. */
            <span
              key={run.start}
              role="button"
              tabIndex={0}
              className={styles.word}
              data-story-word={word.id}
              aria-expanded={open === word.id}
              onClick={(event) => onWord(word, event.currentTarget)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                onWord(word, event.currentTarget);
              }}
            >
              {drawn}
            </span>
          );
        })}
      </span>
      {betweenSentences(language)}
      <span className={styles.meaning} lang={getLanguage(meaningLanguage).htmlLang}>{meaning}</span>
    </p>
  );
}
