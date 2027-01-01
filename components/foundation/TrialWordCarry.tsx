"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";

import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { forgetGift, saveGift, waitingGift } from "@/lib/hello/keptWord";
import { cameHome, forgetMetPet, metPet } from "@/lib/landing/metPet";
import { rememberTrialWord, trialWordIn, trialWordWaiting } from "@/lib/landing/trialCarry";

const LandingPetNote = lazy(() => import("@/components/stay/LandingPetNote"));
const GiftWordNote = lazy(() => import("@/components/stay/GiftWordNote"));

/** The words a first egg takes (private.yumi_egg_needs), should the answer not say. */
const FIRST_EGG = 3;

/**
 * Brings what a visitor did before they had an account into it, once, the
 * first time they are inside the app: on the landing page, or on the page of
 * a word a friend's Yumi brought them (lib/hello/keptWord.ts; Chi,
 * 2026-12-31: 收下這個字).
 *
 * Whoever they hatched there first (lib/landing/metPet.ts; Chi, 2026-12-25:
 * 孵出的夥伴等你回家): the reader's first egg is given with that one in it, so
 * that the word kept there (lib/landing/trialCarry.ts), saved just after,
 * already counts towards it. Then the word, through the same door as every
 * other save, so it is checked for a duplicate, earns what a first word
 * earns, and shows up in the list that is already open.
 *
 * It draws nothing itself but the notes: who came home, for a reader the
 * tour's first step has not told (tutorial/CoachWords.tsx), and that the
 * friend's word is in the library.
 */
export default function TrialWordCarry({ userId }: { userId: string }) {
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const started = useRef(false);
  const [home, setHome] = useState<{ id: string; left: number } | null>(null);
  const [given, setGiven] = useState<{ from: string; word: string } | null>(null);

  useEffect(() => {
    const pet = metPet();
    if (started.current || (!pet && !trialWordWaiting() && !waitingGift())) return;
    started.current = true;

    const bringPet = async () => {
      if (!pet) return null;
      const [{ claimLandingEgg }, { createClient }, { tellFamily }] = await Promise.all([
        import("@/lib/shop/wallet"),
        import("@/lib/supabase/client"),
        import("@/lib/shop/family"),
      ]);
      const { given, state } = await claimLandingEgg(createClient(), pet);
      tellFamily(state);
      forgetMetPet();
      if (given) cameHome(pet);
      return given ? { id: pet, needed: state.egg?.needed ?? FIRST_EGG } : null;
    };

    /** Whether it was saved now: a word already there earns nothing new. */
    const bringWord = async () => {
      if (!trialWordWaiting()) return false;
      const { createVocabularyEntry, DuplicateVocabularyError } = await import(
        "@/lib/vocabulary/createEntry"
      );
      let saved = true;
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
        saved = false;
      }
      rememberTrialWord(false);
      return saved;
    };

    /** The friend's word, saved now: nothing to say of one already there. */
    const bringGift = async () => {
      const gift = waitingGift();
      if (!gift) return null;
      const { outcome, word } = await saveGift({ gift, userId, learning: learningLanguage, support: supportLanguage });
      forgetGift();
      return outcome === "saved" ? { from: gift.from, word } : null;
    };

    void (async () => {
      /* An egg that could not be asked for stays for the next opening, and
         does not keep the word waiting with it. */
      const came = await bringPet().catch((error: unknown) => {
        console.error("Who was met on the landing page could not come home yet.", error);
        return null;
      });
      const saved = await bringWord().catch((error: unknown) => {
        console.error("The word kept on the landing page could not be saved yet.", error);
        return false;
      });
      const gift = await bringGift().catch((error: unknown) => {
        console.error("The word a friend sent could not be saved yet.", error);
        return null;
      });
      if (came) setHome({ id: came.id, left: Math.max(1, came.needed - (saved ? 1 : 0) - (gift ? 1 : 0)) });
      if (gift) setGiven(gift);
    })();
  }, [learningLanguage, supportLanguage, userId]);

  return home || given ? (
    <Suspense fallback={null}>
      {home ? <LandingPetNote id={home.id} left={home.left} onOver={() => setHome(null)} /> : null}
      {given ? <GiftWordNote from={given.from} word={given.word} onOver={() => setGiven(null)} /> : null}
    </Suspense>
  ) : null;
}
