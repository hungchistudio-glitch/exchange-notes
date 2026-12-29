"use client";

import { useEffect, useState } from "react";

import { readOutbox, subscribeToOutbox } from "@/lib/offline/vocabulary";

/** How many cards answered on this phone are still waiting for a signal. */
export default function useWaitingAnswers(): number {
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    let active = true;
    const count = () =>
      void readOutbox()
        .then((queued) => {
          if (active) setWaiting(queued.filter(({ kind }) => kind === "review").length);
        })
        .catch(() => undefined);
    count();
    const stop = subscribeToOutbox(count);
    return () => {
      active = false;
      stop();
    };
  }, []);

  return waiting;
}
