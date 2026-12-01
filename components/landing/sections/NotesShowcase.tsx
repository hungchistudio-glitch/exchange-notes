"use client";

import { Lock, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { ListenButton, Said, useSpeaker, type Speaker } from "@/components/landing/listen";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { NOTE_SAMPLES, noteOriginalFor } from "@/lib/landing/noteSamples";
import { LANGUAGE_CODES, getLanguage, type LanguageCode } from "@/lib/languages";
import { stopSpeech } from "@/lib/speech";

import styles from "./LandingSections.module.css";
import { scramble, useDecode } from "./sectionLife";

type NotesCopy = TranslationDictionary["landing"]["notes"];

/** The app's language code for a BCP-47 tag ("zh-Hant" → "zh-TW"). */
export function languageCodeFor(lang: string): LanguageCode {
  const primary = lang.toLowerCase().split("-")[0];
  return (
    LANGUAGE_CODES.find(code => getLanguage(code).htmlLang.toLowerCase().split("-")[0] === primary) ??
    "en"
  );
}

/*
 * A bilingual note, the way the app keeps one.
 *
 * Both lines are always there: the sentence as it was written, and under
 * it the same sentence in whichever of the five languages the reader picks
 * — the note's "view in" in the app (Chi, 2026-10-16: keep the pair, let
 * any of the five languages be chosen beside it, each one heard). Each line
 * has its own voice, and the word for the feeling in either line can be
 * opened where it stands for its reading, meaning and sound. It is the same
 * word the next two sections send to a friend and bring back for review.
 */
export default function NotesShowcase({ copy }: { copy: NotesCopy }) {
  /* The reader's pick, or else the dictionary's own note language, so a
     switch of interface language brings the note along with it. */
  const [picked, setShown] = useState<LanguageCode | null>(null);
  const shown = picked ?? languageCodeFor(copy.translationLang);
  const [open, setOpen] = useState<LanguageCode | null>(null);
  const speaker = useSpeaker();
  const lookupId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [touched, setTouched] = useState(false);
  // Only the note's own turning decodes; a language the reader picks is there at once.
  const [turns, setTurns] = useState(0);
  const decode = useDecode(turns);

  const written = noteOriginalFor(shown);

  function choose(code: LanguageCode) {
    stopSpeech();
    setShown(code);
    setOpen(null);
  }

  /* Left alone and on screen, the note turns through its languages every
     few seconds, each decoding into place (Chi, 2026-12-01: 七語解碼輪播).
     A touch of the reader's, or an open word, stops it. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root || touched || open || typeof IntersectionObserver !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let inView = false;
    const watch = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
    }, { threshold: 0.5 });
    watch.observe(root);
    const timer = window.setInterval(() => {
      if (!inView || document.visibilityState === "hidden") return;
      const order = LANGUAGE_CODES.filter((code) => code !== written);
      setTurns((n) => n + 1);
      setShown((current) => {
        const at = order.indexOf(current ?? languageCodeFor(copy.translationLang));
        return order[(at + 1) % order.length];
      });
    }, 3_200);
    return () => {
      watch.disconnect();
      window.clearInterval(timer);
    };
  }, [touched, open, written, copy.translationLang]);

  /* On a phone the chips are one scrolling row: the language turned to is
     brought into it (the row only, never the page). */
  useEffect(() => {
    const row = rootRef.current?.querySelector<HTMLElement>("[data-chip-row]");
    const chip = row?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return;
    const left = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
    row.scrollTo({ left, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [shown]);

  return (
    <div
      ref={rootRef}
      className={styles.note}
      role="group"
      aria-label={copy.previewAriaLabel}
      data-life-card=""
      onPointerDown={() => setTouched(true)}
      onKeyDown={() => setTouched(true)}
    >
      <div className={styles.noteTop}>
        <span className={styles.noteDate}>{copy.date}</span>
        <span className={styles.notePrivate}>
          <Lock size={12} aria-hidden="true" /> {copy.privateNote}
        </span>
      </div>

      <div className={styles.chips} role="group" aria-label={copy.viewLabel} data-chip-row="">
        {LANGUAGE_CODES.map(code => (
          <button
            key={code}
            type="button"
            lang={getLanguage(code).htmlLang}
            aria-pressed={shown === code}
            onClick={() => choose(code)}
          >
            {getLanguage(code).endonym}
          </button>
        ))}
      </div>

      <div ref={bodyRef} className={styles.noteBody}>
        <WordFibre bodyRef={bodyRef} shown={shown} settled={decode >= 1} />
        <NoteLine
          code={written}
          className={styles.noteOriginal}
          copy={copy}
          speaker={speaker}
          open={open}
          onLookup={setOpen}
          lookupId={lookupId}
        />
        <span className={styles.noteRule} aria-hidden="true" />
        <NoteLine
          key={shown}
          code={shown}
          decode={decode}
          className={styles.noteTranslation}
          copy={copy}
          speaker={speaker}
          open={open}
          onLookup={setOpen}
          lookupId={lookupId}
        />
      </div>

      {open ? (
        <Lookup code={open} copy={copy} speaker={speaker} id={lookupId} onClose={() => setOpen(null)} />
      ) : (
        <p className={styles.hint}>{copy.lookupHint}</p>
      )}
    </div>
  );
}

/** One line of the note, its key word a button, with a voice of its own. */
function NoteLine({
  code,
  decode = 1,
  className,
  copy,
  speaker,
  open,
  onLookup,
  lookupId,
}: {
  code: LanguageCode;
  /** 0..1: how far the line has decoded into place. */
  decode?: number;
  className: string;
  copy: NotesCopy;
  speaker: Speaker;
  open: LanguageCode | null;
  onLookup: (code: LanguageCode | null) => void;
  lookupId: string;
}) {
  const sample = NOTE_SAMPLES[code];
  const language = getLanguage(code);
  const at = sample.sentence.indexOf(sample.word);
  const isOpen = open === code;

  // Decoding: the line drawn as noise settling into place, while a screen
  // reader is given the sentence itself.
  if (decode < 1) {
    return (
      <div className={styles.noteLine}>
        <p className={className} lang={language.htmlLang}>
          <span className="sr-only">{sample.sentence}</span>
          <span aria-hidden="true">{scramble(sample.sentence, decode)}</span>
        </p>
      </div>
    );
  }
  const shownText = (text: string) => text;
  let body: ReactNode = shownText(sample.sentence);
  if (at >= 0) {
    body = (
      <>
        {shownText(sample.sentence.slice(0, at))}
        <button
          type="button"
          data-fibre-end=""
          className={styles.lookupWord}
          // The other line's word lights up with it: the same feeling.
          data-linked={(open !== null && !isOpen) || undefined}
          aria-expanded={isOpen}
          aria-controls={isOpen ? lookupId : undefined}
          onClick={() => onLookup(isOpen ? null : code)}
        >
          {shownText(sample.word)}
        </button>
        {shownText(sample.sentence.slice(at + sample.word.length))}
      </>
    );
  }

  return (
    <div className={styles.noteLine}>
      <p className={className} lang={language.htmlLang}>{body}</p>
      <ListenButton
        id={`sentence-${code}`}
        text={sample.sentence}
        speech={language.speechTag}
        speaker={speaker}
        play={copy.listen}
        playing={copy.playing}
        label={`${copy.listenSentence}: ${language.endonym}`}
        className={styles.iconButton}
        iconOnly
      />
    </div>
  );
}

function Lookup({
  code,
  copy,
  speaker,
  id,
  onClose,
}: {
  code: LanguageCode;
  copy: NotesCopy;
  speaker: Speaker;
  id: string;
  onClose: () => void;
}) {
  const sample = NOTE_SAMPLES[code];
  const language = getLanguage(code);
  return (
    <div id={id} className={styles.lookup}>
      <div className={styles.lookupHead}>
        <strong lang={language.htmlLang}><Said text={sample.word} speech={language.speechTag} /></strong>
        <span lang={language.htmlLang}>{sample.reading}</span>
      </div>
      {/* The feeling, said in the reader's own language: the same for every
          one of the five words. */}
      <p>{copy.meaning}</p>
      <div className={styles.lookupActions}>
        <ListenButton
          id={`word-${code}`}
          text={sample.word}
          speech={language.speechTag}
          speaker={speaker}
          play={copy.listen}
          playing={copy.playing}
          label={`${copy.listen}: ${sample.word}`}
          className={styles.pill}
        />
        <button type="button" className={styles.iconButton} aria-label={copy.close} onClick={onClose}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/*
 * A fibre of light between the word for the feeling in the two lines (Chi,
 * 2026-12-01: 兩個詞之間的光纖), light running down it and back: the same
 * thread as the first screen's Earth. Drawn once the line has decoded,
 * redrawn when the note changes size.
 */
function WordFibre({
  bodyRef,
  shown,
  settled,
}: {
  bodyRef: React.RefObject<HTMLDivElement | null>;
  shown: LanguageCode;
  settled: boolean;
}) {
  const [path, setPath] = useState<string | null>(null);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body || !settled) return;
    const draw = () => {
      const ends = body.querySelectorAll<HTMLElement>("[data-fibre-end]");
      if (ends.length < 2) {
        setPath(null);
        return;
      }
      const box = body.getBoundingClientRect();
      const a = ends[0].getBoundingClientRect();
      const b = ends[1].getBoundingClientRect();
      const x1 = a.left + a.width / 2 - box.left;
      const y1 = a.bottom - box.top + 2;
      const x2 = b.left + b.width / 2 - box.left;
      const y2 = b.top - box.top - 2;
      const bend = Math.max(18, (y2 - y1) * 0.55);
      setPath(`M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + bend).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - bend).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    };
    draw();
    if (typeof ResizeObserver !== "function") return;
    const resize = new ResizeObserver(draw);
    resize.observe(body);
    return () => resize.disconnect();
  }, [bodyRef, shown, settled]);

  if (!path || !settled) return null;
  return (
    <svg className={styles.wordFibre} aria-hidden="true">
      <path d={path} className={styles.wordFibreGlow} />
      <path d={path} className={styles.wordFibreCore} />
      <circle r="3" className={styles.wordFibreSpark} style={{ offsetPath: `path("${path}")` }} />
    </svg>
  );
}
