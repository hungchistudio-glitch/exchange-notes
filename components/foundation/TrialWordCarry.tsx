"use client";

import { useEffect, useRef } from "react";

import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { rememberTrialWord, trialWordIn, trialWordWaiting } from "@/lib/landing/trialCarry";

/**
 * Puts the word a visitor kept on the landing page into their library, once,
 * the first time they are inside the app (lib/landing/trialCarry.ts).
 *
 * Through the same door as every other save, so it is checked for a
 * duplicate, earns what a first word earns, and shows up in the list that is
 * already open. It draws nothing itself.
 */
export default function TrialWordCarry({ userId }: { userId: string }) {
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !trialWordWaiting()) return;
    started.current = true;

    void (async () => {
      const { createVocabularyEntry, DuplicateVocabularyError } = await import(
        "@/lib/vocabulary/createEntry"
      );
      try {
        await createVocabularyEntry({
          userId,
          ...trialWordIn(learningLanguage, supportLanguage),
          partOfSpeech: "noun",
          confidence: "high",
          category: "objects",
          status: "new",
          language: {
            pair: [learningLanguage, supportLanguage],
            stated: { term: learningLanguage, translation: supportLanguage },
          },
        });
      } catch (error) {
        /* Not saved is tried again on the next opening; already there is done. */
        if (!(error instanceof DuplicateVocabularyError)) throw error;
      }
      rememberTrialWord(false);
    })().catch((error: unknown) => {
      console.error("The word kept on the landing page could not be saved yet.", error);
    });
  }, [learningLanguage, supportLanguage, userId]);

  return null;
}
