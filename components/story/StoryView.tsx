"use client";

import { ArrowLeft, ArrowRight, Check, ChevronDown, Search, X } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import Phrased from "@/components/foundation/text/Phrased";
import PronunciationBlock from "@/components/pronunciation/PronunciationBlock";
import EnergyCookie from "@/components/shop/EnergyCookie";
import { SpeakGlyph, SpeakKey, SpokenText, useSpeakToggle, useSpokenProgress } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fillLanguage, plural } from "@/lib/i18n/format";
import { getLanguage, getLanguageName } from "@/lib/languages";
import { canAnimate } from "@/lib/motion/canAnimate";
import { setInRound } from "@/lib/review/inRound";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { estimateWordMs, scopedSpokenKey, segmentWords } from "@/lib/spokenWords";
import type { DailyStory, StoryWord } from "@/lib/story/types";
import { insertValues } from "@/lib/utils";

import StoryLine from "./StoryLine";
import styles from "./Story.module.css";

/* =========================================================
   Today's short story, read (Chi, 2026-12-31: 點字可以查、可以聽，讀完就算
   複習過)

   The day's words are lit in it. Touching one tells its meaning, and then it
   was not remembered: it counts as Hard when the story is done, and so comes
   back sooner than the ones that were simply read. Any other word can be
   looked up from the same card, and that changes nothing.

   The keys stand at the foot where the dock does, as in a review.
   ========================================================= */

/** A tap this soon after the story appears was meant for what was there before it. */
const TOO_SOON_MS = 900;

export type Finish =
  | { is: "reading"; /** Words still due: what reading it answers, and pays. */ words: number; energy: number; failed?: boolean }
  | { is: "saving"; done: number; words: number }
  | { is: "done"; words: number; energy: number };

type StoryViewProps = {
  story: DailyStory;
  finish: Finish;
  /** The ids of the words that were looked up on the way. */
  onFinish: (lookedUp: ReadonlySet<string>) => void;
  onLookUp?: (word: string) => void;
  back: { href: string; label: string };
};

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.round(ms / 1000) % 60).padStart(2, "0")}`;

export default function StoryView({ story, finish, onFinish, onLookUp, back }: StoryViewProps) {
  const { t, locale, language: interfaceLanguage } = useTranslation();
  const copy = t.story;
  const { language, meaningLanguage, sentences, words } = story;
  const { speechTag, htmlLang } = getLanguage(language);
  const [open, setOpen] = useState<{ word: StoryWord } | { other: string } | null>(null);
  const [lookedUp, setLookedUp] = useState<ReadonlySet<string>>(() => new Set());
  const [meaning, setMeaning] = useState(false);
  const shownAt = useRef(0);

  useLayoutEffect(() => {
    shownAt.current = performance.now();
    setInRound(true);
    return () => setInRound(false);
  }, []);

  const parts = useMemo(() => sentences.map(({ text }, index) => ({ text, lang: speechTag, key: scopedSpokenKey(`story-${index}`, text, speechTag) })), [sentences, speechTag]);
  const { playing, toggle, run } = useSpeakToggle({ run: `story:${story.day}`, parts });
  const progress = useSpokenProgress(run);
  const length = useMemo(
    () => sentences.reduce((all, { text }) => all + 350 + segmentWords(text, speechTag).reduce((sum, part) => sum + (part.word ? estimateWordMs(part.text) : 40), 0), 0),
    [sentences, speechTag],
  );

  /* Its card comes up from the foot: the word stays in sight over it. */
  const keepInSight = (at: HTMLElement) =>
    requestAnimationFrame(() => at.scrollIntoView?.({ block: "nearest", behavior: canAnimate() ? "smooth" : "instant" }));
  const openWord = (word: StoryWord, at: HTMLElement) => {
    interfaceSounds.tap();
    keepInSight(at);
    setOpen((now) => (now && "word" in now && now.word.id === word.id ? null : { word }));
    if (finish.is === "reading") setLookedUp((ids) => (ids.has(word.id) ? ids : new Set(ids).add(word.id)));
  };
  const openOther = (other: string, at: HTMLElement) => {
    interfaceSounds.tap();
    keepInSight(at);
    setOpen((now) => (now && "other" in now && now.other === other ? null : { other }));
  };
  const card = open === null ? null : "word" in open ? { text: open.word.term, meaning: open.word.meaning, mine: true } : { text: open.other, meaning: "", mine: false };
  const wordsUsed = plural(words.length, locale, copy.usedOne, copy.used);

  return (
    <div className={styles.page} data-story="">
      <header className={styles.head}>
        <Link href={back.href} aria-label={back.label} className={styles.back}><ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" /></Link>
        <div className={styles.names}>
          <h1 className={styles.name}>{copy.title}</h1>
          <p className={styles.used}>{wordsUsed}</p>
        </div>
      </header>

      <article className={styles.story} data-meaning={meaning ? "" : undefined}>
        <h2 className={styles.title} lang={htmlLang}><Phrased text={story.title} /></h2>
        {meaning && story.titleMeaning ? <p className={styles.titleMeaning} lang={getLanguage(meaningLanguage).htmlLang}>{story.titleMeaning}</p> : null}
        <button type="button" className={styles.show} aria-expanded={meaning} data-story-meaning="" onClick={() => setMeaning((now) => !now)}>
          {meaning ? copy.hide : fillLanguage(copy.show, getLanguageName(meaningLanguage, interfaceLanguage), interfaceLanguage)}
          <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        <div className={styles.lines}>
          {sentences.map((sentence, index) => (
            <StoryLine
              key={index}
              sentence={sentence}
              index={index}
              words={words}
              language={language}
              meaningLanguage={meaningLanguage}
              spoken={parts[index].key}
              open={open && "word" in open ? open.word.id : null}
              onWord={openWord}
              onOther={openOther}
            />
          ))}
        </div>
      </article>

      <div className={styles.foot}>
        {card ? (
          <section key={card.text} className={styles.card} aria-label={card.text} data-story-card={card.mine ? "mine" : "other"}>
            <div className={styles.cardWords}>
              <p className={styles.cardTerm} lang={htmlLang}><SpokenText text={card.text} lang={speechTag} scope="story-card" /></p>
              <PronunciationBlock entries={[{ text: card.text, language }]} />
              {card.meaning ? <p className={styles.cardMeaning} lang={getLanguage(meaningLanguage).htmlLang}>{card.meaning}</p> : null}
              {card.mine && finish.is === "reading" && finish.words > 0 ? (
                <p className={styles.cardNote}>{insertValues(copy.counts, { grade: t.review.grades.hard.label })}</p>
              ) : null}
              {!card.mine && onLookUp ? (
                <button type="button" className={styles.lookUp} onClick={() => onLookUp(card.text)}>
                  <Search size={15} strokeWidth={2.2} aria-hidden="true" />{copy.lookUp}
                </button>
              ) : null}
            </div>
            <SpeakKey text={card.text} lang={speechTag} parts={[{ text: card.text, lang: speechTag, key: scopedSpokenKey("story-card", card.text, speechTag) }]} run={`story-card:${card.text}`} className={styles.cardKey} />
            <button type="button" className={styles.cardKey} aria-label={t.common.close} onClick={() => setOpen(null)}><X size={17} strokeWidth={2} aria-hidden="true" /></button>
          </section>
        ) : null}

        <div className={styles.bar}>
          <div className={styles.player}>
            <button type="button" className={styles.play} aria-label={playing ? t.common.stop : copy.play} data-speak-key="" data-story-play="" onClick={toggle}>
              <SpeakGlyph playing={playing} size={16} />
            </button>
            <span className={styles.track} aria-hidden="true"><span style={{ transform: `scaleX(${playing ? Math.max(0.01, progress) : 0})` }} /></span>
            <span className={styles.time}>{clock(playing ? length * (1 - progress) : length)}</span>
          </div>

          {finish.is === "done" ? (
            <div className={styles.done} role="status">
              <p className={styles.doneWords}>
                <Check size={18} strokeWidth={2.4} aria-hidden="true" />
                <span>{finish.words > 0 ? plural(finish.words, locale, copy.doneOne, copy.done) : copy.doneAgain}</span>
                {finish.energy > 0 ? <span className={styles.pay} data-story-earned={finish.energy}><EnergyCookie className="h-4 w-4" />+{finish.energy}</span> : null}
              </p>
              <Link href={back.href} className={styles.finish} data-story-leave="">{back.label}<ArrowRight size={17} strokeWidth={2} aria-hidden="true" /></Link>
            </div>
          ) : (
            <>
              {finish.is === "reading" && finish.failed ? <p className={styles.failed} role="alert">{copy.saveFailed}</p> : null}
              <button
                type="button"
                className={styles.finish}
                data-story-finish=""
                disabled={finish.is === "saving"}
                aria-busy={finish.is === "saving"}
                onClick={() => {
                  if (performance.now() - shownAt.current < TOO_SOON_MS) return;
                  setOpen(null);
                  onFinish(lookedUp);
                }}
              >
                {finish.is === "saving" ? (
                  <span>{insertValues(copy.saving, { done: finish.done, count: finish.words })}</span>
                ) : (
                  <>
                    <span>{copy.finish}</span>
                    {finish.words > 0 ? (
                      <span className={styles.gains}>
                        {plural(finish.words, locale, copy.wordsOne, copy.words)}
                        {finish.energy > 0 ? <span className={styles.pay}><EnergyCookie className="h-4 w-4" />+{finish.energy}</span> : null}
                      </span>
                    ) : null}
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
