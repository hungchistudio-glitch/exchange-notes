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
 * The edition the tour was started under on this device (armCoach). The
 * one-time tips that took over what the sixth edition stopped walking
 * through (PageTip.tsx) are for readers who started at it or later: a
 * reader who took an earlier tour was already shown those things.
 */
const ARMED_EDITION = "yumi-coach-armed-edition";

/*
 * The fifth edition's rest between chapters and its bookmark. The sixth has
 * one chapter, so a rest left in storage is only cleared.
 */
const BREAK = "yumi-coach-break";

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
 * 6 (2026-12-09, Chi: 三步核心, 碰到時才提示, 結尾讓人自己選): look a
 * word up, keep it, review it, then pick a look from two pictures. Feeding,
 * the microphone, the library, the shop and the games are one-time tips
 * where each is first met; the switch to Cosmic is no longer made for the
 * reader. Nothing in it is new to a reader of 5.
 *
 * 7 (2026-12-28, Chi: 導覽第一步直接給字卡 · 存滿 3 個字當場孵化): the tour
 * opens with six words to keep with a tap, and the reader's first egg, a
 * gift now, hatches on the third. A reader who had finished is not walked
 * back through it: one whose first egg still waits is told on Home
 * (PageTip.tsx, `egg`).
 *
 * Bump it when steps are marked `since` the new number, and readers who
 * finished an earlier edition are shown the steps newer than theirs.
 */
export const COACH_EDITION = 7;

/**
 * The newest edition any step is marked `since`. A reader who finished it,
 * or later, has nothing new to be shown when the edition goes up, and is
 * simply recorded as having finished this one.
 */
export const COACH_NEWS_EDITION = 5;

/*
 * Where a tour left mid-way under an earlier edition goes on in this one, by
 * the index of the step it was at. The sixth's were ask, keep, review and the
 * choice: one still at its first step starts with the words, and the rest go
 * on where they were. The fifth's twelve: keep is the same step; feed, voice,
 * the library and review all lead to review; the extras to the choice.
 */
const GOES_ON: Readonly<Record<number, readonly number[]>> = {
  5: [0, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4],
  6: [0, 2, 3, 4],
};

/** Past the last step. Stored as the number so one key carries both. */
export const COACH_FINISHED = 99;

export type CoachTrack = "full" | "refresh";

let cached: number | null = null;
let cachedTrack: CoachTrack = "full";
let cachedSeen = COACH_EDITION;
let cachedArmed = 0;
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
    cachedArmed = Number(window.localStorage.getItem(ARMED_EDITION) ?? 0) || 0;

    if (window.localStorage.getItem(BREAK) !== null) window.localStorage.removeItem(BREAK);

    /*
     * Finished an earlier edition: show what is new. `stored` being present
     * is what tells a reader who finished apart from one who never began —
     * both read as finished, but only one of them has seen the old tour.
     * A reader of the newest edition with new steps has nothing to see.
     */
    if (stored !== null && step === COACH_FINISHED && edition < COACH_EDITION && edition >= COACH_NEWS_EDITION) {
      write(EDITION, String(COACH_EDITION));
    } else if (stored !== null && step === COACH_FINISHED && edition < COACH_EDITION) {
      step = 0;
      cachedTrack = "refresh";
      cachedSeen = edition;
      write(KEY, "0");
      write(TRACK, "refresh");
      write(SEEN, String(edition));
      write(EDITION, String(COACH_EDITION));
    } else if (stored !== null && step !== COACH_FINISHED && edition < COACH_EDITION) {
      /* Mid-way through an earlier edition's list: its step number means
         something else now. A whole tour of the last two editions goes on
         at the same point; anything else starts again from its top. */
      step = cachedTrack === "full" ? (GOES_ON[edition]?.[step] ?? 0) : 0;
      if (cachedTrack === "refresh") {
        const seen = window.localStorage.getItem(SEEN);
        cachedSeen = seen === null ? edition - 1 : Number(seen) || 0;
      }
      write(KEY, String(step));
      write(EDITION, String(COACH_EDITION));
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

/** The edition the tour was started under here; 0 when it never was. */
export function getCoachArmedEdition(): number {
  if (cached === null) read();
  return cachedArmed;
}

export const getServerCoachArmedEdition = () => 0;

export const getServerCoachStep = () => COACH_FINISHED;
export const getServerCoachTrack = (): CoachTrack => "full";
export const getServerCoachSeenEdition = () => COACH_EDITION;

export function setCoachStep(step: number) {
  if (cached === step) return;
  cached = step;
  write(KEY, String(step));

  /* Done with whichever track it was: this edition has now been seen. */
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
  if (cached === null) read();
  write(ARMED, "1");
  write(ARMED_EDITION, String(COACH_EDITION));
  cachedArmed = COACH_EDITION;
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
  cachedArmed = 0;
  shownTip = null;
}

/*
 * The one-time tip on screen now (PageTip.tsx), for whatever on the page
 * acts it out: Home's capsules show the feed tip by nudging one of
 * themselves (FloatingCookieField), as the fifth edition's feed step did.
 * Kept here rather than in PageTip, which is loaded only when needed.
 */
let shownTip: string | null = null;

export function setShownTip(key: string | null) {
  if (shownTip === key) return;
  shownTip = key;
  notify();
}

export function getShownTip(): string | null {
  return shownTip;
}

export const getServerShownTip = (): string | null => null;
