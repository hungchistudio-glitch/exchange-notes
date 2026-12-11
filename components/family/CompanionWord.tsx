"use client";

import { Volume2 } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { fill } from "@/lib/i18n/format";
import { getLanguage } from "@/lib/languages";
import { saveReviewResult } from "@/lib/review/saveReviewResult";
import { sentence } from "@/lib/shop/companionCollection";
import { previewWords, wordToSay, type CompanionWord as Word } from "@/lib/shop/companionWords";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { playSpoken, stopSpoken } from "@/lib/spokenWords";
import type { VocabularyItem } from "@/lib/types/app";

import styles from "./Family.module.css";

export type CompanionWordHandle = { say(): void };

/**
 * 摸一下，牠說單字 (Chi, 2026-12-10). Touched, a companion says a word that is
 * waiting to be reviewed. The reader thinks of its meaning, looks, and says
 * whether it came back: a review like any other, saved the same way. One
 * remembered makes it glad. One forgotten costs nothing: it will come round
 * again, and it never looks sad.
 */
export default function CompanionWord({ name, onSay, onGlad, onKind, ref }: {
  name: string;
  /** It is saying a word: nobody talks in their sleep. */
  onSay?: () => void;
  onGlad: () => void;
  onKind: () => void;
  ref?: Ref<CompanionWordHandle>;
}) {
  const { t } = useTranslation();
  const copy = t.family;
  const vocabulary = useOptionalVocabulary();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const [word, setWord] = useState<Word | null>(null);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"asking" | "saving" | "glad" | "kind" | "failed">("asking");
  const [none, setNone] = useState(false);
  const said = useRef(new Set<string>());
  useEffect(() => () => stopSpoken(), []);

  const speak = (next: Word) => {
    onSay?.();
    playSpoken({ text: next.sides.primary.text, lang: getLanguage(next.sides.primary.language).speechTag });
  };

  function another() {
    const next = wordToSay(previewWords() ?? vocabulary?.items ?? [], learningLanguage, supportLanguage, said.current);
    setNone(!next);
    setWord(next);
    setOpen(false);
    setState("asking");
    if (!next) return;
    said.current.add(next.item.id);
    speak(next);
  }
  function say() {
    // Touched again while it waits for an answer: the same word, once more.
    if (word && (state === "asking" || state === "failed")) speak(word);
    else if (state !== "saving") another();
  }
  useImperativeHandle(ref, () => ({ say }));

  async function answer(remembered: boolean) {
    if (!word || state === "saving") return;
    setState("saving");
    try {
      if (!previewWords()) {
        const update = await saveReviewResult(word.item.id, remembered ? "good" : "again");
        vocabulary?.updateItem({ ...word.item, ...update } as VocabularyItem);
      }
      setState(remembered ? "glad" : "kind");
      if (remembered) { interfaceSounds.reward(); onGlad(); }
      else onKind();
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
  const { primary, secondary } = word.sides;
  const answered = state === "glad" || state === "kind";
  return (
    <div className={styles.word}>
      <p className={styles.said}>
        <SpokenText text={primary.text} lang={getLanguage(primary.language).speechTag} />
        <SpeakKey text={primary.text} lang={getLanguage(primary.language).speechTag} className={styles.sayAgain} />
      </p>
      {open && <p className={styles.meaning} lang={secondary.language}>{secondary.text}</p>}
      <p className={styles.wordLine} role="status" aria-live="polite">
        {state === "glad" ? sentence(fill(copy.glad, { name }))
          : state === "kind" ? sentence(fill(copy.kind, { name }))
            : state === "failed" ? copy.saveFailed
              : open ? "" : copy.recall}
      </p>
      <div className={styles.wordKeys}>
        {answered
          ? <button type="button" className={styles.wordKey} onClick={another}>{copy.another}</button>
          : open
            ? <>
              <button type="button" className={styles.wordKey} data-quiet="true" disabled={state === "saving"} onClick={() => void answer(false)}>{copy.forgot}</button>
              <button type="button" className={styles.wordKey} disabled={state === "saving"} onClick={() => void answer(true)}>{copy.remembered}</button>
            </>
            : <button type="button" className={styles.wordKey} onClick={() => setOpen(true)}>{copy.reveal}</button>}
      </div>
    </div>
  );
}
