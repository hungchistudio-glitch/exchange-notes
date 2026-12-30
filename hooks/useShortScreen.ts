"use client";

import { useSyncExternalStore } from "react";

/** An iPhone in Safari shows 660 to 750 pixels, and 844 to 932 from the Home Screen. */
const SHORT = "(max-height: 860px)";

const query = () => (typeof window === "undefined" ? null : window.matchMedia?.(SHORT) ?? null);

function subscribe(listener: () => void) {
  const short = query();
  short?.addEventListener?.("change", listener);
  return () => short?.removeEventListener?.("change", listener);
}

const read = () => query()?.matches ?? false;
const onServer = () => false;

/** Whether the screen is too short for an answer and the tour's card at once. */
export default function useShortScreen(): boolean {
  return useSyncExternalStore(subscribe, read, onServer);
}
