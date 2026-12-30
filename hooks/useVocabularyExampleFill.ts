"use client";

import { useEffect, useRef } from "react";

import { aiOffHereOnDevice } from "@/lib/ai/regionClient";
import type { VocabularyItem } from "@/lib/types/app";
import type { LanguageFill } from "@/lib/vocabulary/applyLanguageFill";
import { EXAMPLE_BATCH, lacksExample } from "@/lib/vocabulary/missingExample";

/* =========================================================
   Asking for the examples that words were kept without
   (Chi, 2026-12-30: AI 有空時，替沒有例句的字補上例句)

   Nobody is waiting for these, so nothing about them may be felt. They are
   asked for a while after the page has arrived, when a reader who opened the
   app to look a word up has had their answer, and then not again for hours:
   an iPhone keeps an app from the Home Screen alive for days.

   A library where every word has its example asks for nothing at all.
   Whether the models have room to spare is the server's to say
   (app/api/vocabulary/examples), and one "not now" is enough for a visit.
   ========================================================= */

const AFTER_ARRIVING_MS = 10_000;
const BETWEEN_RUNS_MS = 3 * 60 * 60_000;
const BATCHES_A_RUN = 3;

/*
 * The words the model had no usable sentence for, and when it was asked.
 *
 * Asked again after a week and not before: the newest words go first, and a
 * few that never get an answer would stand in front of all the others.
 */
const ASKED_KEY = "exchange-notes:examples-asked";
const ASK_AGAIN_MS = 7 * 24 * 60 * 60_000;

function readAsked(): Record<string, number> {
  try {
    const kept = JSON.parse(window.localStorage.getItem(ASKED_KEY) ?? "{}") as Record<string, number>;
    const since = Date.now() - ASK_AGAIN_MS;
    return Object.fromEntries(Object.entries(kept).filter(([, at]) => at > since));
  } catch {
    return {};
  }
}

function remember(ids: string[]) {
  try {
    const now = Date.now();
    const asked = { ...readAsked(), ...Object.fromEntries(ids.map((id) => [id, now])) };
    window.localStorage.setItem(ASKED_KEY, JSON.stringify(asked));
  } catch {
    // No room to remember it: they are asked about once more.
  }
}

type Answer = { updated: LanguageFill[]; unanswered: string[]; later?: boolean };

async function ask(ids: string[]): Promise<Answer | null> {
  try {
    const response = await fetch("/api/vocabulary/examples", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });

    return response.ok ? ((await response.json()) as Answer) : null;
  } catch {
    return null;
  }
}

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

      const asked = readAsked();
      const waiting = latest.current.items
        .filter((item) => lacksExample(item) && !(item.id in asked))
        .slice(0, EXAMPLE_BATCH * BATCHES_A_RUN)
        .map((item) => item.id);

      while (waiting.length > 0 && !stopped) {
        const answer = await ask(waiting.splice(0, EXAMPLE_BATCH));
        if (!answer) return;

        // Written already, so they are shown even if this has been stopped since.
        latest.current.onFilled(answer.updated);
        // Not for an account that has signed out meanwhile (lib/offline/forgetDevice.ts).
        if (answer.unanswered.length > 0 && !stopped) remember(answer.unanswered);
        if (answer.later) return;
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
