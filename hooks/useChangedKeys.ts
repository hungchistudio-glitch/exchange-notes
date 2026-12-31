"use client";

import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent } from "react";

/**
 * The key that turns a card over gives way to those that answer it, on the
 * same spot, and a second tap on it would have answered the word unread. A
 * finger that comes down this soon after the keys changed was meant for the
 * ones before them.
 */
const TOO_SOON_MS = 320;

/** For what holds the keys. `shown` says which ones are there, and changes with them. */
export default function useChangedKeys(shown: unknown) {
  const changedAt = useRef(0);
  const tooSoon = useRef(false);

  useLayoutEffect(() => {
    changedAt.current = performance.now();
  }, [shown]);

  return {
    onPointerDownCapture: (event: PointerEvent) => {
      tooSoon.current = event.timeStamp - changedAt.current < TOO_SOON_MS;
    },
    onClickCapture: (event: MouseEvent) => {
      if (!tooSoon.current) return;
      tooSoon.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
