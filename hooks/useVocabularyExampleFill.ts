"use client";

import { useEffect, useRef } from "react";

import { aiOffHereOnDevice } from "@/lib/ai/regionClient";
import type { VocabularyItem } from "@/lib/types/app";
import type { LanguageFill } from "@/lib/vocabulary/applyLanguageFill";

/* =========================================================
   When to ask for the examples that words were kept without
   (Chi, 2026-12-30: AI 有空時，替沒有例句的字補上例句)

   Nobody is waiting for these, so nothing about them may be felt. They are
   asked for a while after the page has arrived, when a reader who opened the
   app to look a word up has had their answer, and then not again for hours:
   an iPhone keeps an app from the Home Screen alive for days.

   Only the clock is here. Which words are asked for, and how, comes with
   lib/vocabulary/askForExamples.ts once it is time.
   ========================================================= */

const AFTER_ARRIVING_MS = 10_000;
const BETWEEN_RUNS_MS = 3 * 60 * 60_000;

export function useVocabularyExampleFill({
  items,
  ready,
  onFilled,
}: {
  items: VocabularyItem[];
  /** The library is here, and nothing else is being filled in. */
  ready: boolean;
  onFilled: (updated: LanguageFill[]) => void;
}) {
  // Read when it runs: a change to the library must neither start it nor stop it.
  const latest = useRef({ items, onFilled });

  useEffect(() => {
    latest.current = { items, onFilled };
  }, [items, onFilled]);

  const lastRun = useRef(-Infinity);

  useEffect(() => {
    if (!ready || aiOffHereOnDevice()) return;

    let stopped = false;
    let timer: number | undefined;

    async function run() {
      lastRun.current = Date.now();

      try {
        const { askForExamples } = await import("@/lib/vocabulary/askForExamples");

        await askForExamples(latest.current.items, {
          onFilled: (updated) => latest.current.onFilled(updated),
          stopped: () => stopped,
        });
      } catch {
        // No signal to fetch it with, or a newer version of the app is out: next time.
      }
    }

    /** On arriving, and on coming back to an app that was left open. */
    function arrive() {
      window.clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastRun.current < BETWEEN_RUNS_MS) return;
      timer = window.setTimeout(() => void run(), AFTER_ARRIVING_MS);
    }

    arrive();
    document.addEventListener("visibilitychange", arrive);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", arrive);
    };
  }, [ready]);
}
