"use client";

import { Volume2 } from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { fill } from "@/lib/i18n/format";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { saveReviewResult } from "@/lib/review/saveReviewResult";
import { sentence } from "@/lib/shop/companionCollection";
import { findInLibrary, inLibrary, previewWords, wordToSay } from "@/lib/shop/companionWords";
import type { GrowthStage } from "@/lib/shop/growth";
import { fetchBrought, heldToAsk, holdWord, letGo, wishCameTrue, wishFor, writeDiary, type DiaryLine } from "@/lib/shop/petWords";
import { petSpoken, sayAsPet, type OnSyllable } from "@/lib/shop/petSpeech";
import type { BroughtWord } from "@/lib/shop/petWordLevels";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { stopSpoken } from "@/lib/spokenWords";
import type { VocabularyItem } from "@/lib/types/app";
import { getVocabularyCardSides, type VocabularyCardSides } from "@/lib/vocabulary/cardSides";

import styles from "./Family.module.css";
import LevelLabel from "./LevelLabel";

export type CompanionWordHandle = {
  say(): void;
  /** One from its diary, asked again now (再問一次): false if it is no longer in the library. */
  ask(line: Pick<DiaryLine, "text" | "lang">): boolean;
};

/** One side of what it says, in its language. */
type Side = { text: string; language: LanguageCode };
type Said =
  /** One of the reader's own, due: a review like any other. `held`: one it kept for them. */
  | { kind: "own"; item: VocabularyItem; sides: VocabularyCardSides; held: boolean }
  /** One it brought from the dictionary (寵物帶新字來): kept, or not. */
  | { kind: "new"; word: BroughtWord };

/** Every third word it says is one it brought, when it has one. */
const NEW_EVERY = 3;

const sidesOf = (said: Said): { primary: Side; secondary: Side } => said.kind === "own"
  ? { primary: said.sides.primary, secondary: said.sides.secondary }
  : { primary: { text: said.word.term, language: said.word.termLanguage }, secondary: { text: said.word.translation, language: said.word.translationLanguage } };

/**
 * 摸一下，牠說單字 (Chi, 2026-12-10). Touched, a companion says a word that is
 * waiting to be reviewed. The reader thinks of its meaning, looks, and says
 * whether it came back: a review like any other, saved the same way. One
 * remembered makes it glad. One forgotten costs nothing: it will come round
 * again, and it never looks sad.
 *
 * 2026-12-11 (Chi): the words get harder as it grows, from the start
 * (companionWords.ts); every third word, and whenever none of the reader's
 * own is waiting, it brings a new one of its size from the dictionary,
 * kept with one key (寵物帶新字來); a word not remembered it keeps for the
 * reader and asks first next time (忘記的字牠幫你收著); and every word goes
 * in its diary (lib/shop/petWords.ts). The same day (Chi: A · C · D): the card
 * is never pushed out of sight, a level is said in plain words, and a word
 * kept says how far it still is from growing (`growth`). And it says it in
 * its own voice (Chi approved the audition, 2026-12-11): its call before a
 * word said anew, none when the same word is heard again; its body on each
 * syllable (`onSyllable`); awake and looking at the reader until answered
 * (`onAttend`); a word not remembered handed over to be kept (`onKind`).
 */
export default function CompanionWord({ pet, stage = 0, name, growth, onSay, onSyllable, onAttend, onGlad, onKind, onKept, ref }: {
  /** Whose words these are: its diary, what it keeps. */
  pet: string;
  /** How big it is: how hard its words are. */
  stage?: GrowthStage;
  name: string;
  /** How many words it still needs to grow, said once a word is kept; null when grown. */
  growth?: string | null;
  /** It is saying a word: nobody talks in their sleep. `call`: a new one, its call first (and its greeting). */
  onSay?: (call: boolean) => void;
  /** A syllable of it said (or its call): how much its body moves, 0..1. */
  onSyllable?: OnSyllable;
  /** True while a word waits for the reader's answer. */
  onAttend?: (waiting: boolean) => void;
  onGlad: () => void;
  /** Not remembered: the word, and where it was on the screen, to be kept by it. */
  onKind: (word?: { text: string; lang: LanguageCode; from: DOMRect }) => void;
  /** A word went into the library: one nearer to growing. */
  onKept?: () => void;
  ref?: Ref<CompanionWordHandle>;
}) {
  const { t } = useTranslation();
  const copy = t.family;
  const vocabulary = useOptionalVocabulary();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const [word, setWord] = useState<Said | null>(null);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"asking" | "saving" | "glad" | "kind" | "kept" | "failed">("asking");
  const [none, setNone] = useState(false);
  const said = useRef(new Set<string>());
  const turns = useRef(0);
  const brought = useRef<BroughtWord[]>([]);
  const cardRef = useRef<HTMLDivElement>(null);
  const saidRef = useRef<HTMLParagraphElement>(null);
  const refilling = useRef(false);
  useEffect(() => () => stopSpoken(), []);

  const items = useCallback(() => previewWords() ?? vocabulary?.items ?? [], [vocabulary]);

  /* Its words are fetched before they are needed: a word is said in the tap,
     and an iPhone speaks only there. */
  const refill = useCallback(() => {
    if (refilling.current || !supportLanguage || supportLanguage === learningLanguage) return;
    refilling.current = true;
    void fetchBrought({ learning: learningLanguage, support: supportLanguage, stage, count: 12 })
      .then(words => { brought.current = [...brought.current, ...words]; })
      .finally(() => { refilling.current = false; });
  }, [learningLanguage, supportLanguage, stage]);
  useEffect(() => { refill(); }, [refill]);

  function pickBrought(): BroughtWord | null {
    const library = items();
    // Today's wish stands above it already.
    const wished = wishFor(pet)?.word.term;
    let found: BroughtWord | null = null;
    while (!found && brought.current.length) {
      const next = brought.current.shift()!;
      if (next.term !== wished && !said.current.has(`new:${next.term}`) && !inLibrary(library, next.term, next.termLanguage)) found = next;
    }
    if (brought.current.length < 3) refill();
    return found;
  }

  /* In its voice, and its call first only for a word said anew (Chi: 說新字前叫，
     重聽同一字不叫). */
  const speak = (next: Said, call: boolean) => {
    onSay?.(call);
    const { primary } = sidesOf(next);
    sayAsPet(pet, primary.text, getLanguage(primary.language).speechTag, { call, onSyllable });
  };

  function another() {
    const library = items();
    const held = heldToAsk(pet);
    const own = (easier: boolean) => wordToSay(library, learningLanguage, supportLanguage, said.current, Date.now(), Math.random, { stage, held, easier });
    turns.current += 1;
    const first = own(false);
    const isHeld = !!first && held.includes(first.item.id);
    let next: Said | null = null;
    if (first && (isHeld || turns.current % NEW_EVERY !== 0)) next = { kind: "own", ...first, held: isHeld };
    else {
      const fresh = pickBrought();
      if (fresh) next = { kind: "new", word: fresh };
      else {
        // Nothing new to hand: the reader's own, an easier one if that is all there is.
        const mine = first ?? own(true);
        if (mine) next = { kind: "own", ...mine, held: false };
      }
    }
    setNone(!next);
    setWord(next);
    setOpen(false);
    setState("asking");
    if (!next) return;
    said.current.add(next.kind === "own" ? next.item.id : `new:${next.word.term}`);
    speak(next, true);
  }
  function say() {
    // Touched again while it waits for an answer: the same word, once more.
    if (word && (state === "asking" || state === "failed")) speak(word, false);
    else if (state !== "saving") another();
  }
  function ask(line: Pick<DiaryLine, "text" | "lang">): boolean {
    if (state === "saving") return false;
    const item = findInLibrary(items(), line.text, line.lang);
    if (!item) return false;
    const sides = getVocabularyCardSides(item, learningLanguage, supportLanguage);
    if (!sides.primary.text || !sides.secondary.text) return false;
    const next: Said = { kind: "own", item, sides, held: heldToAsk(pet).includes(item.id) };
    setNone(false);
    setWord(next);
    setOpen(false);
    setState("asking");
    said.current.add(item.id);
    speak(next, true);
    return true;
  }
  useImperativeHandle(ref, () => ({ say, ask }));

  /* The word it is asking stays in sight: the panel scrolls on a short
     screen, and what is under the card may have pushed it (Chi, 2026-12-11). */
  useEffect(() => {
    if (word) cardRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [word, open, state]);

  // Awake and looking at the reader for as long as its word waits for them.
  const waiting = !!word && (state === "asking" || state === "saving" || state === "failed");
  const attend = useRef(onAttend);
  useEffect(() => { attend.current = onAttend; });
  useEffect(() => { attend.current?.(waiting); }, [waiting]);
  useEffect(() => () => attend.current?.(false), []);

  async function answer(remembered: boolean) {
    if (word?.kind !== "own" || state === "saving") return;
    setState("saving");
    try {
      if (!previewWords()) {
        const update = await saveReviewResult(word.item.id, remembered ? "good" : "again");
        vocabulary?.updateItem({ ...word.item, ...update } as VocabularyItem);
      }
      const { primary, secondary } = word.sides;
      writeDiary(pet, { kind: remembered ? "remembered" : "forgot", text: primary.text, meaning: secondary.text, lang: primary.language, meaningLang: secondary.language });
      if (remembered) letGo(pet, word.item.id);
      else holdWord(pet, word.item.id);
      const from = saidRef.current?.getBoundingClientRect();
      setState(remembered ? "glad" : "kind");
      if (remembered) { interfaceSounds.reward(); onGlad(); }
      else onKind(from ? { text: primary.text, lang: primary.language, from } : undefined);
    } catch {
      setState("failed");
    }
  }

  async function keep() {
    if (word?.kind !== "new" || state === "saving") return;
    const fresh = word.word;
    setState("saving");
    try {
      if (!previewWords()) await keepBrought(fresh, vocabulary?.items);
      writeDiary(pet, { kind: "kept", text: fresh.term, meaning: fresh.translation, lang: fresh.termLanguage, meaningLang: fresh.translationLanguage, level: fresh.level });
      if (wishFor(pet)?.word.term === fresh.term) wishCameTrue(pet);
      setState("kept");
      interfaceSounds.reward();
      onKept?.();
      onGlad();
    } catch {
      setState("failed");
    }
  }

  if (!word) {
    return (
      <div className={styles.word} data-empty="true">
        {none
          ? <p className={styles.wordLine} role="status">{copy.none}</p>
          : <button type="button" className={styles.wordKey} onClick={say}><Volume2 size={16} strokeWidth={2} aria-hidden="true" />{copy.listen}</button>}
      </div>
    );
  }
  const { primary, secondary } = sidesOf(word);
  const answered = state === "glad" || state === "kind" || state === "kept";
  const tag = word.kind === "new"
    ? <LevelLabel level={word.word.level} text={plain => fill(copy.newWord, { level: plain })} />
    : word.held ? copy.heldBack : null;
  return (
    <div ref={cardRef} className={styles.word} data-said={word.kind}>
      {tag && <span className={styles.wordTag}>{tag}</span>}
      <p className={styles.said}>
        <LanguageOriginBadge language={primary.language} size="sm" showLabel />
        <span ref={saidRef} className={styles.saidWord}><SpokenText text={primary.text} lang={getLanguage(primary.language).speechTag} /></span>
        <SpeakKey {...petSpoken(pet, primary.text, getLanguage(primary.language).speechTag, { call: false, onSyllable })} className={styles.sayAgain} />
      </p>
      {(open || word.kind === "new" && answered) && <p className={styles.meaning} lang={secondary.language}>{secondary.text}</p>}
      <p className={styles.wordLine} role="status" aria-live="polite">
        {state === "glad" ? sentence(fill(copy.glad, { name }))
          : state === "kind" ? sentence(fill(copy.kind, { name }))
            : state === "kept" ? sentence(fill(copy.keptNew, { name }))
              : state === "failed" ? copy.saveFailed
                : open ? "" : copy.recall}
      </p>
      {state === "kept" && growth && <p className={styles.growLine}>{growth}</p>}
      <div className={styles.wordKeys}>
        {answered
          ? <button type="button" className={styles.wordKey} onClick={another}>{copy.another}</button>
          : !open
            ? <button type="button" className={styles.wordKey} onClick={() => setOpen(true)}>{copy.reveal}</button>
            : word.kind === "new"
              ? <>
                <button type="button" className={styles.wordKey} data-quiet="true" disabled={state === "saving"} onClick={another}>{copy.another}</button>
                <button type="button" className={styles.wordKey} disabled={state === "saving"} onClick={() => void keep()}>{copy.keep}</button>
              </>
              : <>
                <button type="button" className={styles.wordKey} data-quiet="true" disabled={state === "saving"} onClick={() => void answer(false)}>{copy.forgot}</button>
                <button type="button" className={styles.wordKey} disabled={state === "saving"} onClick={() => void answer(true)}>{copy.remembered}</button>
              </>}
      </div>
    </div>
  );
}

/**
 * A word it brought, into the library through the one door every save uses
 * (lib/vocabulary/createEntry.ts): the same duplicate check, the same cookies
 * for a first save, and a `save` in the ledger, so it counts toward its
 * growing up. Already there is as good as kept.
 */
export async function keepBrought(word: BroughtWord, knownItems?: readonly VocabularyItem[]): Promise<void> {
  const [{ createVocabularyEntry, DuplicateVocabularyError }, { createClient }] = await Promise.all([
    import("@/lib/vocabulary/createEntry"),
    import("@/lib/supabase/client"),
  ]);
  const { data: { user } } = await createClient().auth.getUser();
  if (!user) throw new Error("Not signed in.");
  try {
    await createVocabularyEntry({
      userId: user.id,
      term: word.term,
      translation: word.translation,
      partOfSpeech: word.partOfSpeech,
      confidence: "medium",
      category: word.category,
      status: "new",
      language: {
        pair: [word.termLanguage, word.translationLanguage],
        stated: { term: word.termLanguage, translation: word.translationLanguage },
      },
      knownItems,
    });
  } catch (error) {
    if (!(error instanceof DuplicateVocabularyError)) throw error;
  }
}
