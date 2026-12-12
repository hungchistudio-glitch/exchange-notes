"use client";

import { BookOpen, ChevronDown, ChevronLeft, ChevronRight, PawPrint, Star, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type Ref } from "react";

import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useReducedMotion from "@/hooks/useReducedMotion";
import { fill, plural } from "@/lib/i18n/format";
import { getLanguage } from "@/lib/languages";
import { sentence } from "@/lib/shop/companionCollection";
import { findInLibrary, inLibrary, previewWords } from "@/lib/shop/companionWords";
import type { GrowthStage } from "@/lib/shop/growth";
import { petSpoken } from "@/lib/shop/petSpeech";
import { dayOf, fetchBrought, makeWish, usePetMemory, wishCameTrue, writeDiary, type DiaryKind, type DiaryLine } from "@/lib/shop/petWords";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";

import { keepBrought } from "./CompanionWord";
import styles from "./Family.module.css";
import LevelLabel from "./LevelLabel";

/* =========================================================
   牠今天想學 · 牠的單字日記 (Chi, 2026-12-11)

   On a companion's close-up, around the word it says (CompanionWord):
   the one word it wants to learn today, chosen from the dictionary at its
   size and the same all day (the day and its name are the seed, so a
   second phone wishes for the same word), learned together with one key;
   and its diary, what became of every word it said or brought, with the
   words it is keeping for the reader. Both remembered by
   lib/shop/petWords.ts.

   The same day, after seeing it (Chi chose A · C · D):
   - A: the wish is one slim row under the word it is asking, opened with a
     tap, and the diary is a book of its own over the close-up, so nothing
     ever pushes the word being asked out of sight.
   - C: the book is its handbook, a page a day: a paw stamped full for a
     word remembered, an empty one for a word it is keeping, a star for a
     word learned; a line from it on each page; a word tapped is heard
     again or asked again.
   - D: levels in plain words (LevelLabel), and a word learned says how far
     it still is from growing.
   Everything here is said in its own voice, without its call (petSpoken).
   ========================================================= */

export function PetWish({ pet, stage, name, growth, onSyllable, onGlad, onKept }: {
  pet: string;
  /** Its body as it says its wish in its voice. */
  onSyllable?: (strength: number) => void;
  stage: GrowthStage;
  name: string;
  /** How many words it still needs to grow, said once the wish is learned. */
  growth?: string | null;
  onGlad: () => void;
  onKept?: () => void;
}) {
  const { t } = useTranslation();
  const copy = t.family;
  const vocabulary = useOptionalVocabulary();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const memory = usePetMemory(pet);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [learnedHere, setLearnedHere] = useState(false);
  const bodyId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const library = previewWords() ?? vocabulary?.items ?? [];
  const libraryRef = useRef(library);
  useEffect(() => { libraryRef.current = library; });

  const today = dayOf();
  const wish = memory.wish && memory.wish.day === today && memory.wish.word.termLanguage === learningLanguage ? memory.wish : null;

  useEffect(() => {
    if (wish || !supportLanguage || supportLanguage === learningLanguage) return;
    let live = true;
    void fetchBrought({ learning: learningLanguage, support: supportLanguage, stage, count: 8, seed: `${today}:${pet}:${learningLanguage}` }).then(words => {
      const word = words.find(one => !inLibrary(libraryRef.current, one.term, one.termLanguage));
      if (live && word) makeWish(pet, word);
    });
    return () => { live = false; };
  }, [wish, pet, stage, today, learningLanguage, supportLanguage]);

  if (!wish) return null;
  const { word } = wish;
  const toggle = () => {
    setOpen(value => !value);
    // Opened, its key comes into sight on a panel that scrolls.
    if (!open) requestAnimationFrame(() => bodyRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }));
  };
  // Kept on another screen today is a wish come true all the same.
  const cameTrue = wish.kept || inLibrary(library, word.term, word.termLanguage);

  async function learn() {
    if (saving || !wish) return;
    setSaving(true);
    setFailed(false);
    try {
      if (!previewWords()) await keepBrought(word, vocabulary?.items);
      writeDiary(pet, { kind: "wish", text: word.term, meaning: word.translation, lang: word.termLanguage, meaningLang: word.translationLanguage, level: word.level });
      wishCameTrue(pet);
      setLearnedHere(true);
      interfaceSounds.reward();
      onKept?.();
      onGlad();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const speech = getLanguage(word.termLanguage).speechTag;
  return (
    <section className={styles.wish} data-open={open ? "true" : undefined} data-came-true={cameTrue ? "true" : undefined} aria-label={copy.wishTitle}>
      <button type="button" className={styles.wishStrip} aria-expanded={open} aria-controls={bodyId} onClick={toggle}>
        <Star size={14} strokeWidth={2.2} aria-hidden="true" className={styles.wishStar} />
        <span className={styles.wishTitle}>{copy.wishTitle}</span>
        <span className={styles.wishLine}>
          <span className={styles.wishTerm}><SpokenText text={word.term} lang={speech} /></span>
          <LanguageOriginBadge language={word.termLanguage} size="sm" showLabel />
        </span>
        <ChevronDown size={16} strokeWidth={2} aria-hidden="true" className={styles.wishChevron} />
      </button>
      {open && (
        <div ref={bodyRef} id={bodyId} className={styles.wishBody}>
          <p className={styles.wishMeaning}>
            <span lang={word.translationLanguage}>{word.translation}</span>
            <SpeakKey {...petSpoken(pet, word.term, speech, { call: false, onSyllable })} className={styles.sayAgain} />
          </p>
          <span className={styles.wordTag}><LevelLabel level={word.level} /></span>
          {cameTrue
            ? <>
              <p className={styles.wordLine} role="status">{sentence(fill(copy.wishDone, { name }))}</p>
              {learnedHere && growth && <p className={styles.growLine}>{growth}</p>}
            </>
            : <>
              {failed && <p className={styles.wordLine} role="status">{copy.saveFailed}</p>}
              <button type="button" className={styles.wordKey} disabled={saving} onClick={() => void learn()}>{copy.wishKeep}</button>
            </>}
        </div>
      )}
    </section>
  );
}

const MARKS: Readonly<Record<DiaryKind, "diaryRemembered" | "diaryForgot" | "diaryKept" | "diaryWish">> = {
  remembered: "diaryRemembered",
  forgot: "diaryForgot",
  kept: "diaryKept",
  wish: "diaryWish",
};

/** The key that opens its handbook, with how much is written in it. */
export function DiaryKey({ pet, open, onOpen, ref }: { pet: string; open: boolean; onOpen: () => void; ref?: Ref<HTMLButtonElement> }) {
  const { t, locale } = useTranslation();
  const copy = t.family;
  const memory = usePetMemory(pet);
  return (
    <button ref={ref} type="button" className={styles.diaryKey} aria-haspopup="dialog" aria-expanded={open} onClick={onOpen}>
      <BookOpen size={16} strokeWidth={2} aria-hidden="true" />
      {copy.diary}
      {memory.diary.length > 0 && <span className={styles.diaryCount}>{memory.diary.length.toLocaleString(locale)}</span>}
    </button>
  );
}

type Page = { day: string; at: number; lines: DiaryLine[] };

/** Newest first: a page for each day something was written. */
export function diaryPages(diary: readonly DiaryLine[]): Page[] {
  const pages: Page[] = [];
  for (const line of diary) {
    const day = dayOf(line.at);
    const last = pages[pages.length - 1];
    if (last?.day === day) last.lines.push(line);
    else pages.push({ day, at: line.at, lines: [line] });
  }
  return pages;
}

/** What it says about a day, counted: never a sad word about one. */
function pageNote(lines: readonly DiaryLine[]) {
  let remembered = 0, kept = 0, held = 0;
  for (const line of lines) {
    if (line.kind === "remembered") remembered += 1;
    else if (line.kind === "forgot") held += 1;
    else kept += 1;
  }
  return { remembered, kept, held };
}

/**
 * 牠的手帳 (Chi, 2026-12-11): its diary, a book of its own over the close-up.
 * A page a day, newest open first, turned with the arrows or a swipe; a word
 * tapped is heard again, or asked again by the word card (`onAsk`), which
 * closes the book.
 */
export function PetHandbook({ pet, name, onClose, onAsk, onSyllable }: {
  pet: string;
  name: string;
  /** Its body as it says a word of its diary again, in its voice. */
  onSyllable?: (strength: number) => void;
  onClose: () => void;
  /** Asks this word again on the close-up; false if it could not be. */
  onAsk: (line: DiaryLine) => boolean;
}) {
  const { t, locale } = useTranslation();
  const copy = t.family;
  const memory = usePetMemory(pet);
  const vocabulary = useOptionalVocabulary();
  const reducedMotion = useReducedMotion();
  const library = previewWords() ?? vocabulary?.items ?? [];
  const pages = diaryPages(memory.diary);
  const [at, setAt] = useState(0);
  const [turn, setTurn] = useState<"back" | "forward" | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const titleId = useId();
  const held = memory.held.length;
  const index = Math.min(at, Math.max(0, pages.length - 1));
  const page = pages[index];

  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);

  // Older is back, as in any book: the page before is the day before.
  const go = (to: number) => {
    if (to < 0 || to >= pages.length || to === index) return;
    setTurn(to > index ? "back" : "forward");
    setChosen(null);
    setAt(to);
    interfaceSounds.leaf(0.6);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // The book closes first; the close-up behind it stays (PieceCloseUp checks defaultPrevented).
    if (event.key === "Escape") { event.preventDefault(); onClose(); }
    else if (event.key === "ArrowLeft") go(index + 1);
    else if (event.key === "ArrowRight") go(index - 1);
  };
  const down = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse") return;
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const up = (event: ReactPointerEvent<HTMLElement>) => {
    const from = swipe.current;
    swipe.current = null;
    if (!from || from.id !== event.pointerId) return;
    const dx = event.clientX - from.x, dy = event.clientY - from.y;
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    // A page pulled to the right shows the one before.
    go(dx > 0 ? index + 1 : index - 1);
  };

  const note = page ? pageNote(page.lines) : null;
  const count = (value: number) => value.toLocaleString(locale);
  return (
    <div className={styles.book} role="dialog" aria-modal="true" aria-labelledby={titleId} data-book="" onKeyDown={onKeyDown}>
      <header className={styles.bookHead}>
        <BookOpen size={17} strokeWidth={2} aria-hidden="true" />
        <h2 id={titleId}>{copy.diary}</h2>
        <button ref={closeRef} type="button" className={styles.bookClose} aria-label={copy.bookClose} onClick={onClose}>
          <X size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>
      {held > 0 && <p className={styles.bookHeld}>{sentence(plural(held, locale, copy.heldOne, copy.heldOther, { count: count(held), name }))}</p>}

      {!page
        ? <p className={styles.bookEmpty}>{copy.diaryEmpty}</p>
        : (
          <article
            key={page.day}
            className={styles.bookPage}
            data-turn={turn && !reducedMotion ? turn : undefined}
            onPointerDown={down}
            onPointerUp={up}
            onPointerCancel={() => { swipe.current = null; }}
          >
            <h3 className={styles.bookDate}>{new Date(page.at).toLocaleDateString(locale, { month: "long", day: "numeric", weekday: "short" })}</h3>
            {note && (
              <p className={styles.bookNote}>
                {note.remembered > 0 && <span>{plural(note.remembered, locale, copy.pageRememberedOne, copy.pageRememberedOther, { count: count(note.remembered) })}</span>}
                {note.kept > 0 && <span>{plural(note.kept, locale, copy.pageKeptOne, copy.pageKeptOther, { count: count(note.kept) })}</span>}
                {note.held > 0 && <span>{plural(note.held, locale, copy.pageHeldOne, copy.pageHeldOther, { count: count(note.held) })}</span>}
                <span className={styles.bookSign}>{fill(copy.pageSign, { name })}</span>
              </p>
            )}
            <ul className={styles.bookLines}>
              {page.lines.map(line => {
                const key = `${line.at}:${line.text}`;
                const open = chosen === key;
                const speech = getLanguage(line.lang).speechTag;
                const canAsk = !!findInLibrary(library, line.text, line.lang);
                return (
                  <li key={key} data-kind={line.kind} data-open={open ? "true" : undefined}>
                    <button type="button" className={styles.bookLine} aria-expanded={open} onClick={() => setChosen(open ? null : key)}>
                      <Stamp kind={line.kind} at={line.at} />
                      <span className={styles.bookWord}>
                        <SpokenText text={line.text} lang={speech} />
                        <LanguageOriginBadge language={line.lang} size="sm" showLabel />
                      </span>
                      <span className={styles.bookMeaning} lang={line.meaningLang}>{line.meaning}</span>
                      <span className={styles.bookMark}>
                        {copy[MARKS[line.kind]]}
                        {line.level && <LevelLabel level={line.level} />}
                      </span>
                    </button>
                    {open && (
                      <div className={styles.bookActions}>
                        <SpeakKey {...petSpoken(pet, line.text, speech, { call: false, onSyllable })} label={copy.hearAgain} caption={copy.hearAgain} className={styles.wordKey} />
                        {canAsk && (
                          <button type="button" className={styles.wordKey} data-quiet="true" onClick={() => { if (onAsk(line)) onClose(); }}>{copy.askAgain}</button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </article>
        )}

      {pages.length > 1 && (
        <nav className={styles.bookTurns} aria-label={copy.diary}>
          <button type="button" className={styles.bookTurn} aria-label={copy.older} disabled={index >= pages.length - 1} onClick={() => go(index + 1)}>
            <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <span className={styles.bookFolio}>{fill(copy.count, { count: count(pages.length - index), total: count(pages.length) })}</span>
          <button type="button" className={styles.bookTurn} aria-label={copy.newer} disabled={index <= 0} onClick={() => go(index - 1)}>
            <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}

/** A paw stamped full (remembered), an empty one (kept for the reader), a star (learned). */
function Stamp({ kind, at }: { kind: DiaryKind; at: number }) {
  // Each pressed a little askew, the same way every time it is seen.
  const tilt = (Math.floor(at / 997) % 19) - 9;
  return (
    <span className={styles.stamp} data-kind={kind} style={{ rotate: `${tilt}deg` }} aria-hidden="true">
      {kind === "remembered" || kind === "forgot"
        ? <PawPrint size={18} strokeWidth={kind === "forgot" ? 1.8 : 1.2} fill={kind === "remembered" ? "currentColor" : "none"} />
        : <Star size={18} strokeWidth={1.4} fill="currentColor" />}
    </span>
  );
}
