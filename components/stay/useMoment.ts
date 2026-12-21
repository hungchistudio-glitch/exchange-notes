import { useCallback, useEffect, useRef, useState } from "react";

import { doneSpeaking, mayISpeak, screenIsFree, speakingNow, startSpeaking, stopWanting, want, type Speaker } from "@/lib/home/speaking";
import { COACH_FINISHED, getCoachStep, getShownTip } from "@/lib/home/tutorialCoach";
import { isLaunching } from "@/lib/launchState";
import { coveredWhole } from "@/lib/yumi3d/prepareWhenIdle";

/**
 * A moment for a note: up once `wanted`, the screen is free (no opening, no
 * tour, no tip, no dialog, nothing over the whole page) and it is `who`'s
 * turn (lib/home/speaking.ts). Once up it stays up until `finish`, whatever
 * opens over it. `after` lets the page settle first.
 */
export default function useMoment(who: Speaker, wanted: boolean, after = 600): { up: boolean; finish: () => void } {
  const [up, setUp] = useState(false);
  const upRef = useRef(false);

  useEffect(() => {
    if (!wanted || up) return;
    want(who);
    let timer = 0;
    const look = () => {
      const free = !isLaunching() && !coveredWhole() && screenIsFree({ coaching: getCoachStep() < COACH_FINISHED, tip: !!getShownTip() });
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
  }, [who, wanted, up, after]);

  const finish = useCallback(() => {
    upRef.current = false;
    setUp(false);
    doneSpeaking(who);
  }, [who]);
  useEffect(() => () => { if (upRef.current) doneSpeaking(who); }, [who]);

  return { up, finish };
}
