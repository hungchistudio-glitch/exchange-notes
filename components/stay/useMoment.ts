import { useCallback, useEffect, useRef, useState } from "react";

import { anotherWasAsked, doneSpeaking, mayISpeak, screenIsFree, speakingNow, startSpeaking, stopWanting, want, type Speaker } from "@/lib/home/speaking";
import { COACH_FINISHED, getCoachStep, getShownTip } from "@/lib/home/tutorialCoach";
import { isLaunching } from "@/lib/launchState";
import { coveredWhole } from "@/lib/yumi3d/prepareWhenIdle";

/**
 * A moment for a note: up once `wanted`, the screen is free (no opening, no
 * tour, no tip, no dialog, nothing over the whole page) and it is `who`'s
 * turn (lib/home/speaking.ts). Once up it stays up until `finish`, whatever
 * opens over it. `after` lets the page settle first. `atRest`, for what
 * takes the whole screen, says whether the reader is in the middle of
 * something on the page itself; it has to be the same function each render.
 */
export default function useMoment(who: Speaker, wanted: boolean, after = 600, atRest?: () => boolean): { up: boolean; finish: () => void } {
  const [up, setUp] = useState(false);
  const upRef = useRef(false);

  useEffect(() => {
    if (!wanted || up) return;
    want(who);
    let timer = 0;
    const look = () => {
      // Not in this visit any more: nothing to look out for.
      if (anotherWasAsked(who)) { stopWanting(who); return; }
      const free = !isLaunching() && !coveredWhole() && screenIsFree({ coaching: getCoachStep() < COACH_FINISHED, tip: !!getShownTip() }) && (atRest?.() ?? true);
      if (!free || !mayISpeak(who)) { timer = window.setTimeout(look, 500); return; }
      startSpeaking(who);
      upRef.current = true;
      setUp(true);
    };
    timer = window.setTimeout(look, after);
    return () => {
      window.clearTimeout(timer);
      if (speakingNow() !== who) stopWanting(who);
    };
  }, [who, wanted, up, after, atRest]);

  const finish = useCallback(() => {
    upRef.current = false;
    setUp(false);
    doneSpeaking(who);
  }, [who]);
  useEffect(() => () => { if (upRef.current) doneSpeaking(who); }, [who]);

  return { up, finish };
}
