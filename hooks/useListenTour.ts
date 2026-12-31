"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import useWakeLock from "@/hooks/useWakeLock";
import { playSpoken, stopSpoken, type SpokenPart } from "@/lib/spokenWords";
import { unlockSpeech } from "@/lib/speech";
import { lastTourWord, noteTourWord, tourStart } from "@/lib/vocabulary/wordYumiTour";

/* =========================================================
   Word Yumi's listen tour (Chi, 2026-11-29: 發音巡航; put right, 2026-12-31)

   Every word of what is shown, in the order they lie along her: each said,
   then its meaning, lit as it is said like any other text, and then the
   next. It starts after the last word heard (lib/vocabulary/wordYumiTour.ts)
   and not at the same first eighty, and the screen stays awake while it
   goes: a phone that locks stops speaking. Another speaker's key pressed
   meanwhile pauses it.
   ========================================================= */

export type ListenTour = { words: readonly string[]; index: number; paused: boolean };

const RUN = "word-yumi-tour";
/** A breath between two words. */
const GAP_MS = 700;
/** A device that has said nothing so many words running is not going to: the tour waits, rather than leaf through them all in silence. */
const MUTE_WORDS = 3;

export default function useListenTour({
  owner,
  say,
}: {
  owner: string | null;
  /** What is said of a word: itself, then its meaning; null when it is gone. */
  say: (id: string) => SpokenPart[] | null;
}) {
  const [tour, setTour] = useState<ListenTour | null>(null);
  const mute = useRef(0);
  const sayIt = useRef(say);
  useEffect(() => {
    sayIt.current = say;
  });

  const word = tour ? tour.words[tour.index] : null;
  const going = tour !== null && !tour.paused;
  useWakeLock(going);

  /** On from this word, heard or passed over; the last one ends it. */
  const next = useCallback(() => {
    if (word) noteTourWord(owner, word);
    setTour((now) => (!now ? now : now.index + 1 < now.words.length ? { ...now, index: now.index + 1, paused: false } : null));
  }, [owner, word]);
  const pause = useCallback(() => setTour((now) => (now ? { ...now, paused: true } : now)), []);

  useEffect(() => {
    if (!going || !word) return;
    let over = false;
    let timer = 0;
    const goOn = () => {
      if (!over) timer = window.setTimeout(next, GAP_MS);
    };
    const parts = sayIt.current(word);
    if (!parts) goOn();
    else {
      playSpoken({
        run: RUN,
        parts,
        wordByWord: false,
        onStart: () => {
          mute.current = 0;
        },
        onEnd: goOn,
        onError: () => {
          if (over) return;
          mute.current += 1;
          if (mute.current < MUTE_WORDS) return goOn();
          mute.current = 0;
          pause();
        },
        onCancel: () => over || pause(),
      });
    }
    return () => {
      over = true;
      window.clearTimeout(timer);
      stopSpoken();
    };
  }, [going, word, next, pause]);

  /** Through `words`, out of `all` in the order they lie along her. */
  const start = useCallback((words: readonly string[], all: readonly string[]) => {
    if (words.length === 0) return;
    // An iPhone speaks only if the first word of the session is asked for in the tap itself.
    unlockSpeech();
    mute.current = 0;
    setTour({ words, index: tourStart(words, all, lastTourWord(owner)), paused: false });
  }, [owner]);

  const toggle = useCallback(() => setTour((now) => (now ? { ...now, paused: !now.paused } : now)), []);
  const stop = useCallback(() => setTour(null), []);

  return { tour, start, next, toggle, stop };
}
