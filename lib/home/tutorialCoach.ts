"use client";

/* =========================================================
   How far into the doing-tour this reader has got

   Per device rather than per account, for the same reason the ring's gesture
   hint is: the tour teaches a pair of hands where things are, and a phone
   that has never been shown the ring needs showing even if the account has
   seen it on a tablet.

   A store rather than an effect that reads localStorage on mount, because
   the coach sits on the home screen and an effect calling setState there is
   a second render of the whole screen to answer a question the browser could
   have answered during the first one. The server says "finished", so nobody
   who has done this watches step one flash past on a cold load.

   ── Two tracks ─────────────────────────────────────────────────────────

   "full" is the whole tour, for a reader who has just arrived. "refresh" is
   only the steps newer editions of the tour added, for a reader who had
   already finished an earlier one (Chi, 2026-10-18: "只看新增部分"). Which
   steps those are is the coach's business (`since` on a step); this file
   remembers which track is running, how far along it is, and which edition
   the reader had finished, so a reader two editions behind sees both.

   A reader is moved onto the refresh track once, the first time this device
   reads the store after the edition changes, and only if it had finished the
   tour before — not merely never started one. Finishing either track, or
   skipping it, records the current edition, so it does not come back.
   ========================================================= */

const KEY = "yumi-coach-step";

/** Set when the stepped overlay hands over, so the coach starts armed. */
const ARMED = "yumi-coach-armed";

/** Which list the stored step counts through. */
const TRACK = "yumi-coach-track";

/** The edition of the tour this device has finished. */
const EDITION = "yumi-coach-edition";

/** The edition finished before the refresh track began: what is new is newer. */
const SEEN = "yumi-coach-seen";

/*
 * A rest between chapters (Chi, 2026-11-30: "給用戶留一點空間，自己去探索").
 *
 * "rest" — a chapter has just ended and the card asks whether to go on or
 * look around first. "paused" — they chose to look around; the card is put
 * away and a small bookmark keeps their place until they tap it. The step
 * already points at the next chapter in both, so a reload resumes the same.
 */
const BREAK = "yumi-coach-break";

export type CoachBreak = "rest" | "paused" | null;

/**
 * The tour's current edition.
 *
 * 2 (2026-10-18): the dial, the two things a saved word earns, the
 * pronunciation lab and the shop's energy supply.
 * 3 (2026-11-13, Chi: 重新更新實際教學介紹): speaking a word, the library's
 * Daily Focus and Yumi's halo there, the games, and on an iPhone the pocket
 * lookup.
 * 4 (2026-11-16, Chi: 七種語言): Japanese and Korean, and 讀音顯示 in
 * Settings.
 * 5 (2026-12-01, Chi: 教學應該重做 · 三章精簡): three chapters — ask, keep,
 * feed and say a word on Home; the library's Daily Focus and one card
 * reviewed; then the optional extras. Everything else became a page's own
 * first-visit tip. New to readers of 4: speaking a word, reviewing a card.
 * A tour left mid-way under an earlier edition starts again, since its
 * stored step counted through a different list.
 *
 * Bump it when steps are marked `since` the new number, and readers who
 * finished an earlier edition are shown the steps newer than theirs.
 */
export const COACH_EDITION = 5;

/** Past the last step. Stored as the number so one key carries both. */
export const COACH_FINISHED = 99;

export type CoachTrack = "full" | "refresh";

let cached: number | null = null;
let cachedTrack: CoachTrack = "full";
let cachedSeen = COACH_EDITION;
let cachedBreak: CoachBreak = null;
const listeners = new Set<() => void>();

export function subscribeToCoach(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify() {
  for (const listener of listeners) listener();
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* It simply starts again next time, which is the recoverable half. */
  }
}

function read() {
  try {
    const stored = window.localStorage.getItem(KEY);
    const armed = window.localStorage.getItem(ARMED) === "1";
    /* The first edition recorded none: a tour finished then is edition 1. */
    const edition = Number(window.localStorage.getItem(EDITION) ?? 1) || 1;

    let step = stored === null ? (armed ? 0 : COACH_FINISHED) : Number(stored);
    if (!Number.isFinite(step)) step = COACH_FINISHED;

    cachedTrack = window.localStorage.getItem(TRACK) === "refresh" ? "refresh" : "full";

    const pause = window.localStorage.getItem(BREAK);
    cachedBreak = pause === "rest" || pause === "paused" ? pause : null;

    /*
     * Finished an earlier edition: show what is new. `stored` being present
     * is what tells a reader who finished apart from one who never began —
     * both read as finished, but only one of them has seen the old tour.
     */
    if (stored !== null && step === COACH_FINISHED && edition < COACH_EDITION) {
      step = 0;
      cachedTrack = "refresh";
      cachedSeen = edition;
      write(KEY, "0");
      write(TRACK, "refresh");
      write(SEEN, String(edition));
      write(EDITION, String(COACH_EDITION));
    } else if (stored !== null && step !== COACH_FINISHED && edition < COACH_EDITION) {
      /* Mid-way through an earlier edition's list: its step number means
         something else now, so that track starts again from its top. */
      step = 0;
      cachedBreak = null;
      if (cachedTrack === "refresh") {
        const seen = window.localStorage.getItem(SEEN);
        cachedSeen = seen === null ? edition - 1 : Number(seen) || 0;
      }
      write(KEY, "0");
      write(EDITION, String(COACH_EDITION));
      window.localStorage.removeItem(BREAK);
    } else if (cachedTrack === "refresh") {
      /* Mid-way through what's new, on a later visit. A device moved onto
         this track before the edition was remembered saw the one before. */
      const seen = window.localStorage.getItem(SEEN);
      cachedSeen = seen === null ? COACH_EDITION - 1 : Number(seen) || 0;
    }

    cached = step;
  } catch {
    /* A private window or blocked site data. Staying out of the way is the
       safe way to be wrong about this: a tour nobody asked for, on a
       screen they are already using, is worse than no tour. */
    cached = COACH_FINISHED;
    cachedTrack = "full";
  }
}

export function getCoachStep(): number {
  if (cached === null) read();
  return cached ?? COACH_FINISHED;
}

export function getCoachTrack(): CoachTrack {
  if (cached === null) read();
  return cachedTrack;
}

/** On the refresh track: the edition the reader had finished. */
export function getCoachSeenEdition(): number {
  if (cached === null) read();
  return cachedSeen;
}

/** The server has no localStorage and nobody is mid-tour on it. */
export function getCoachBreak(): CoachBreak {
  if (cached === null) read();
  return cachedBreak;
}

export function setCoachBreak(next: CoachBreak) {
  if (cached === null) read();
  if (cachedBreak === next) return;
  cachedBreak = next;
  try {
    if (next) window.localStorage.setItem(BREAK, next);
    else window.localStorage.removeItem(BREAK);
  } catch {
    /* Private mode: the rest lasts as long as the page does. */
  }
  notify();
}

export const getServerCoachBreak = (): CoachBreak => null;

export const getServerCoachStep = () => COACH_FINISHED;
export const getServerCoachTrack = (): CoachTrack => "full";
export const getServerCoachSeenEdition = () => COACH_EDITION;

export function setCoachStep(step: number) {
  if (cached === step) return;
  cached = step;
  write(KEY, String(step));

  /* Done with whichever track it was: this edition has now been seen. */
  /* Any move of the step ends a rest; the coach starts one again, after
     the move, when the move crosses into a new chapter. */
  if (cachedBreak) {
    cachedBreak = null;
    try {
      window.localStorage.removeItem(BREAK);
    } catch {
      /* nothing to clear */
    }
  }

  if (step === COACH_FINISHED) {
    write(EDITION, String(COACH_EDITION));
    if (cachedTrack !== "full") {
      cachedTrack = "full";
      write(TRACK, "full");
    }
  }

  notify();
}

/**
 * Hand over from the stepped overlay.
 *
 * Called when the welcome and the language setup are done, which is the
 * point the rest of the tour stops being something to read and becomes
 * something to do. Always the full tour, in the current edition — including
 * for a reader replaying it from Settings.
 */
export function armCoach() {
  write(ARMED, "1");
  cachedBreak = null;
  try {
    window.localStorage.removeItem(BREAK);
  } catch {
    /* nothing to clear */
  }
  write(EDITION, String(COACH_EDITION));
  write(TRACK, "full");
  cachedTrack = "full";

  /* Already at step 0 (a replay from Settings mid-refresh, say): the track
     still changed, so the coach has to hear about it. */
  if (cached === 0) notify();
  else setCoachStep(0);
}

/** Tests only: forget what was read, so the next read sees localStorage. */
export function resetCoachCacheForTests() {
  cached = null;
  cachedTrack = "full";
  cachedSeen = COACH_EDITION;
  cachedBreak = null;
}
