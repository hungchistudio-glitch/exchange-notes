"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { Cookie } from "@/lib/pet/types";

export type YumiFeedingPhase =
  | "idle"
  | "anticipating"
  | "biting"
  | "chewing"
  | "swallowing"
  | "satisfied";

type YumiFeedingSequenceOptions = {
  onConsume: (cookie: Cookie) => void;
};

/*
 * One mouthful, and it has to be over before the next one arrives.
 *
 * The old timeline ran 4.2 seconds end to end, of which the last 2.3 were the
 * "satisfied" hold — a smile, looping, with nothing else happening. That is a
 * long time to be told to wait, and the tray was disabled for every
 * millisecond of it, which is what made feeding feel like a queue rather than
 * a hand.
 *
 * The beats are unchanged in shape — bite, four chews, swallow, a beat of
 * satisfaction — and roughly 2.5× faster, which lands the whole mouthful
 * inside the ~1.5s a person will keep watching before reaching for the next
 * cookie. The chew beats are ~150ms apart against ~170ms CSS animations, so
 * each chew is still cut off by the next: that overlap is what reads as
 * chewing rather than as four separate jaw movements.
 */
const STANDARD_TIMELINE = {
  chewOne: 130,
  chewTwo: 290,
  chewThree: 440,
  chewFour: 580,
  swallow: 730,
  satisfied: 1_060,
  end: 1_620,
} as const;

const REDUCED_TIMELINE = {
  chewOne: 60,
  chewTwo: 90,
  chewThree: 120,
  chewFour: 150,
  swallow: 180,
  satisfied: 280,
  end: 620,
} as const;

export default function useYumiFeedingSequence({
  onConsume,
}: YumiFeedingSequenceOptions) {
  const [phase, setPhase] =
    useState<YumiFeedingPhase>("idle");
  const [activeCookieId, setActiveCookieId] =
    useState<string | null>(null);
  const [chewBeat, setChewBeat] = useState(0);

  const onConsumeRef = useRef(onConsume);
  const timersRef = useRef<
    Array<ReturnType<typeof setTimeout>>
  >([]);

  useEffect(() => {
    onConsumeRef.current = onConsume;
  }, [onConsume]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((timer) => {
      clearTimeout(timer);
    });
    timersRef.current = [];
  }, []);

  const schedulePhase = useCallback(
    (nextPhase: YumiFeedingPhase, delayMs: number) => {
      const timer = setTimeout(() => {
        setPhase(nextPhase);

        if (nextPhase === "idle") {
          setActiveCookieId(null);
          setChewBeat(0);
        }
      }, delayMs);

      timersRef.current.push(timer);
    },
    [],
  );

  const scheduleChewBeat = useCallback(
    (beat: number, delayMs: number) => {
      const timer = setTimeout(() => {
        setPhase("chewing");
        setChewBeat(beat);
      }, delayMs);
      timersRef.current.push(timer);
    },
    [],
  );

  /*
   * Mouth open for as long as she asks about the one in front of it (Chi,
   * 2026-12-30: 嘴邊先問一次). A reader may think for a minute, so no timer
   * ends this one: `consume` does, or `letGo` where she is not given it.
   */
  const beginAsking = useCallback(
    (cookie: Cookie) => {
      clearTimers();
      setActiveCookieId(cookie.id);
      setChewBeat(0);
      setPhase("anticipating");
    },
    [clearTimers],
  );

  const letGo = useCallback(() => {
    clearTimers();
    setPhase("idle");
    setActiveCookieId(null);
    setChewBeat(0);
  }, [clearTimers]);

  const consume = useCallback(
    (cookie: Cookie) => {
      clearTimers();
      setActiveCookieId(cookie.id);
      setChewBeat(0);
      setPhase("biting");

      /*
       * Recorded on the bite, not on the swallow.
       *
       * It used to be a timer at the swallow mark, which `clearTimers()` above
       * then cancelled the moment a second cookie was released — so feeding
       * quickly silently threw feeds away. It also meant the cookie sat back
       * in its slot, draggable again, for the whole 1.3s between arriving in
       * Yumi's mouth and being recorded.
       *
       * By the time `consume` is called the cookie has already flown into the
       * mouth and the tray ghost is gone, so this *is* the moment it stopped
       * existing. No timer, nothing to cancel, nothing to lose.
       */
      onConsumeRef.current(cookie);

      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const timeline = reducedMotion ? REDUCED_TIMELINE : STANDARD_TIMELINE;

      scheduleChewBeat(1, timeline.chewOne);
      scheduleChewBeat(2, timeline.chewTwo);
      scheduleChewBeat(3, timeline.chewThree);
      scheduleChewBeat(4, timeline.chewFour);
      schedulePhase("swallowing", timeline.swallow);
      schedulePhase("satisfied", timeline.satisfied);
      schedulePhase("idle", timeline.end);
    },
    [clearTimers, scheduleChewBeat, schedulePhase],
  );

  useEffect(() => clearTimers, [clearTimers]);

  return {
    phase,
    activeCookieId,
    chewBeat,
    isFeeding: phase !== "idle",
    beginAsking,
    letGo,
    consume,
  };
}
