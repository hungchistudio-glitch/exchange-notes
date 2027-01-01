import { useEffect, useSyncExternalStore } from "react";

/* =========================================================
   One thing said at a time (2026-12-18)

   The notes that come by themselves each chose their own moment: the big
   evolution capsule, a pet's anniversary or a new friendship, the egg that
   is ready. They checked different things (the tour, a dialog) and none
   checked the others, so they came at the same spot at once, the capsule on
   top: a seventh-day note, said once in a pet's life, was counted as told
   under it and never seen (the 2026-12-17 audit, pets #1–#4, #6).

   Chi chose (2026-12-18): one at a time, the anniversary and the egg first,
   nothing while the tour is on or a first-time tip is up, and a note counts
   as seen only once it has actually been seen.

   Each says it has something (`want`), waits for `mayISpeak`, holds the
   turn while it is on the screen (`startSpeaking`) and lets it go
   (`doneSpeaking`). A turn is never taken from whoever holds it; the next
   goes to the most important of those waiting, and the first to ask among
   equals.

   Three of them ask the reader to set something up: the reminder, the app
   on the Home Screen, and the reminder that needs the Home Screen first. A
   newcomer met two in one visit, so only one of the three comes in a visit
   (the 2026-12-29 audit); the others wait for the next.
   ========================================================= */

export type Speaker = "family-note" | "egg-note" | "landing-pet" | "gift-word" | "welcome-back" | "postcard" | "reminder-invite" | "journey-note" | "install" | "home-screen-invite" | "evolution-capsule";

/** Lower first: what is said once in a pet's life before what waits. */
const ORDER: Record<Speaker, number> = {
  "family-note": 0, "egg-note": 1,
  // Whoever was met on the landing page came home (2026-12-25).
  "landing-pet": 1,
  // The word a friend's Yumi brought is in the library (2026-12-31).
  "gift-word": 1,
  // What brings a reader back (components/stay, 2026-12-21).
  "welcome-back": 2,
  // One of them is back from a trip with a postcard (2026-12-31).
  postcard: 2,
  "reminder-invite": 3, "journey-note": 4,
  // The app on the Home Screen, and the reminder that needs it there (2026-12-29).
  install: 5, "home-screen-invite": 6,
  "evolution-capsule": 7,
};

/** What asks for something to be set up: one of these a visit. */
const ASKS: ReadonlySet<Speaker> = new Set<Speaker>(["reminder-invite", "install", "home-screen-invite"]);
let askedInVisit: Speaker | null = null;

/** Another of the asks has been made since the page was opened: this one waits for the next visit. */
export const anotherWasAsked = (who: Speaker): boolean => ASKS.has(who) && askedInVisit !== null && askedInVisit !== who;

/** How long a note must be in view before it counts as seen. */
export const SEEN_AFTER_MS = 2_500;

let holder: Speaker | null = null;
const waiting = new Map<Speaker, number>();
let asked = 0;
let version = 0;
const listeners = new Set<() => void>();

function changed() {
  version += 1;
  for (const listener of listeners) listener();
}

/** Says it has something to say (again, it keeps its place). */
export function want(who: Speaker) {
  if (waiting.has(who)) return;
  waiting.set(who, ++asked);
  changed();
}

/** Has nothing to say any more. */
export function stopWanting(who: Speaker) {
  if (!waiting.delete(who)) return;
  changed();
}

/** Whether `who` may come now: it holds the turn, or nobody does and nobody before it waits. */
export function mayISpeak(who: Speaker): boolean {
  if (holder) return holder === who;
  if (!waiting.has(who) || anotherWasAsked(who)) return false;
  for (const [other, at] of waiting) {
    // One that may not come any more this visit holds nobody up.
    if (other === who || anotherWasAsked(other)) continue;
    if (ORDER[other] < ORDER[who] || (ORDER[other] === ORDER[who] && at < waiting.get(who)!)) return false;
  }
  return true;
}

/** On the screen now. */
export function startSpeaking(who: Speaker) {
  holder = who;
  if (ASKS.has(who)) askedInVisit = who;
  waiting.delete(who);
  changed();
}

/** Gone from the screen: the next may come. */
export function doneSpeaking(who: Speaker) {
  const wanted = waiting.delete(who);
  const held = holder === who;
  if (held) holder = null;
  if (wanted || held) changed();
}

export const speakingNow = () => holder;

export function onSpeaking(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/**
 * Whether the screen is free for a note at all: no tour step, no first-time
 * tip, no dialog, and the page in view. The tour's and the tip's state are
 * passed in by the caller, which already reads them.
 */
export function screenIsFree({ coaching, tip }: { coaching: boolean; tip: boolean }): boolean {
  if (typeof document === "undefined") return false;
  return !coaching && !tip && !document.hidden && !document.querySelector('[aria-modal="true"]');
}

const speakingVersion = () => version;
const noVersion = () => 0;

/**
 * For a note drawn by React: true while it is `who`'s turn. Says it wants
 * one while `wanted`, takes it when it comes, and lets it go when `wanted`
 * goes false or the note unmounts.
 */
export function useTurn(who: Speaker, wanted: boolean): boolean {
  useSyncExternalStore(onSpeaking, speakingVersion, noVersion);
  const may = wanted && mayISpeak(who);
  useEffect(() => {
    if (wanted) want(who);
    else doneSpeaking(who);
  }, [who, wanted]);
  useEffect(() => {
    if (may && holder !== who) startSpeaking(who);
  }, [who, may]);
  useEffect(() => () => doneSpeaking(who), [who]);
  return may;
}

export function resetSpeakingForTests() {
  holder = null;
  askedInVisit = null;
  waiting.clear();
  asked = 0;
  version = 0;
  listeners.clear();
}
