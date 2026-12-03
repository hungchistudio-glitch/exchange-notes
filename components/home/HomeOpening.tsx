"use client";

import { useEffect, useRef } from "react";

import type { VocabularyItem } from "@/lib/types/app";

import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import { useOptionalLearningLanguageContext } from "@/contexts/LearningLanguageContext";
import { readSignInArrival } from "@/lib/auth/signInArrival";
import { hasWebAnimations } from "@/lib/motion/canAnimate";
import { hasOpeningPending, isLaunching, subscribeToLaunching, takeOpeningPlayed } from "@/lib/launchState";

const NO_ITEMS: VocabularyItem[] = [];

/** One of the reader's own words, short enough to write in the field. */
function pickWord(items: VocabularyItem[], learningLanguage: string): string | null {
  const own = items.filter((item) => item.word_language === learningLanguage && item.word.trim());
  const pool = own.length ? own : items.filter((item) => item.word.trim());
  const pick = pool.length ? pool[Math.floor(Math.random() * pool.length)].word.trim() : null;
  if (pick && Array.from(pick).length <= 24) return pick;
  // No library yet (or the review screen): a capsule's word, if any floats.
  const capsules = Array.from(document.querySelectorAll<HTMLElement>("[data-floating-cookie]"));
  const label = capsules[Math.floor(Math.random() * capsules.length)]?.getAttribute("aria-label")?.trim();
  return label && Array.from(label).length <= 24 ? label : null;
}

/**
 * Home's own arrival, once, after the opening (lib/home/homeOpening.ts).
 *
 * The opening may end here or on another page; either way the first Home
 * after it takes the arrival. The code is loaded while the opening is still
 * up, and the keys and capsules are held dark (`data-home-arriving`,
 * app/globals.css) for the moment it might still be on its way.
 *
 * `review`: the development screen plays it on mount and on `window.__homeOpening()`.
 */
export default function HomeOpening({ review = false }: { review?: boolean }) {
  const items = useOptionalVocabulary()?.items ?? NO_ITEMS;
  const learningLanguage = useOptionalLearningLanguageContext()?.learningLanguage ?? "";
  const wordRef = useRef<() => string | null>(() => null);

  useEffect(() => {
    wordRef.current = () => pickWord(items, learningLanguage);
  }, [items, learningLanguage]);

  useEffect(() => {
    const root = document.documentElement;
    let stop: (() => void) | null = null;
    let cancelled = false;
    // Nothing to fetch where nothing could play (a test runner).
    if (!hasWebAnimations()) return;
    const load = () => import("@/lib/home/homeOpening");

    /* Spent only once it plays, so React's development double mount, which
       cancels the first, does not lose it. */
    const run = (spend: boolean) => {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        if (spend) takeOpeningPlayed();
        return;
      }
      root.setAttribute("data-home-arriving", "");
      void load()
        .then(({ playHomeOpening }) => {
          if (cancelled) return;
          if (spend && !takeOpeningPlayed()) return;
          stop?.();
          stop = playHomeOpening({ word: wordRef.current(), afterRelay: readSignInArrival() !== null });
        })
        .finally(() => root.removeAttribute("data-home-arriving"));
    };

    if (review) {
      const timer = window.setTimeout(() => run(false), 700);
      (window as unknown as { __homeOpening?: () => void }).__homeOpening = () => run(false);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
        stop?.();
      };
    }

    const check = () => {
      if (isLaunching()) {
        if (hasOpeningPending()) void load();
        return;
      }
      if (hasOpeningPending()) run(true);
    };
    check();
    const unsubscribe = subscribeToLaunching(check);
    return () => {
      cancelled = true;
      unsubscribe();
      root.removeAttribute("data-home-arriving");
      stop?.();
    };
  }, [review]);

  return null;
}
