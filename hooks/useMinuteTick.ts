"use client";

import { useEffect, useState } from "react";

/**
 * A number that goes up once a minute and whenever the app comes back to
 * the front, for a memo whose answer depends on the time as well as its
 * inputs.
 *
 * Home's due count was worked out from the words alone, so with the app
 * left open the words that fell due meanwhile were never added (the
 * 2026-12-17 audit, words #16). It starts at 0 on the server and the
 * client alike, so nothing differs at hydration.
 */
export default function useMinuteTick(): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const step = () => setTick((value) => value + 1);
    const timer = window.setInterval(step, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") step();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return tick;
}
