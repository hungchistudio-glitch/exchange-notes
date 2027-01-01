import { useSyncExternalStore } from "react";

import { REVIEW_WAYS, type ReviewWay } from "./question";

/* The way the reader last chose to be asked, kept on this device: the next
   round begins with it. A card turned over, until they choose. */
const KEY = "exchange-notes:review-way";

const isWay = (value: unknown): value is ReviewWay => (REVIEW_WAYS as readonly unknown[]).includes(value);

let chosen: ReviewWay | null = null;
const listeners = new Set<() => void>();

export function chosenWay(): ReviewWay {
  if (chosen === null) {
    try {
      const kept = window.localStorage.getItem(KEY);
      chosen = isWay(kept) ? kept : "flip";
    } catch {
      chosen = "flip";
    }
  }
  return chosen;
}

export function chooseWay(way: ReviewWay) {
  if (way === chosenWay()) return;
  chosen = way;
  try {
    window.localStorage.setItem(KEY, way);
  } catch {
    /* Storage refused: it lasts as long as the page. */
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useReviewWay = () => useSyncExternalStore(subscribe, chosenWay, () => "flip" as const);

export function forgetWayForTests() {
  chosen = null;
}
