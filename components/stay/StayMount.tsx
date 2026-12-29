"use client";

import { usePathname } from "next/navigation";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";

import { subscribeToHomeMoments } from "@/lib/home/homeMoments";
import { askJourney, useJourney, worthAsking } from "@/lib/journey/journey";
import { seenOn } from "@/lib/journey/steps";
import { remindersAsked } from "@/lib/push/invited";
import { useAway } from "@/lib/review/away";
import { subscribeToSavedWords } from "@/lib/vocabulary/savedWords";

/* =========================================================
   What brings a reader back (Chi, 2026-12-21), on every signed-in page

   The audit: of seventeen readers who had earned anything, nine did it on
   one day only. Chi chose all four answers put to her: a reminder offered as
   the first word is kept, the reminder carrying one of the reader's own
   words (lib/push/dueWord.ts), seven small things over the first seven days,
   and a gentle start for whoever has been away. This only listens; each
   note's code comes when it has something to say.
   ========================================================= */

const ReminderInvite = lazy(() => import("./ReminderInvite"));
const WelcomeBack = lazy(() => import("./WelcomeBack"));
const JourneyNotes = lazy(() => import("./JourneyNotes"));

const under = (pathname: string, ...roots: string[]) => roots.some((root) => pathname === root || pathname.startsWith(`${root}/`));

/** A row is written behind the thing done; the database is asked a little after. */
const SETTLES_MS = 1_600;
/** The opening has the first seconds to itself. */
const FIRST_ASK_MS = 3_000;
/** Home and the library say it themselves as they open; the other pages are asked after. */
const NOTE_OPENING_MS = 4_500;

export default function StayMount() {
  const pathname = usePathname() ?? "";
  const home = under(pathname, "/home");
  /* Not over a card being graded, a round being played or a conversation. */
  const quiet = !under(pathname, "/review", "/hangyumi", "/wordvault", "/starweaver", "/messages", "/pronunciation", "/listen", "/scanner", "/capture");
  const away = useAway();
  const { journey, justDone } = useJourney();
  const [word, setWord] = useState<string | null>(null);
  const over = useCallback(() => setWord(null), []);

  useEffect(() => subscribeToSavedWords((item) => {
    if (!remindersAsked()) setWord((waiting) => waiting ?? item.word);
  }), []);

  /* That they were here, whichever page they opened (lib/pet/noteOpening.ts). */
  useEffect(() => {
    let timer = 0;
    const note = () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      timer = window.setTimeout(() => {
        void import("@/lib/pet/noteOpening").then(({ noteOpening }) => noteOpening()).catch(() => undefined);
      }, NOTE_OPENING_MS);
    };
    note();
    document.addEventListener("visibilitychange", note);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", note);
    };
  }, []);

  /* The journey is asked about as the app opens, on each page turned while
     today's thing is still to be done, and just after things that may be it. */
  useEffect(() => {
    let timer = 0;
    const soon = (after: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { if (worthAsking()) void askJourney(seenOn(window.location.pathname)); }, after);
    };
    soon(journey ? SETTLES_MS : FIRST_ASK_MS);
    const offWords = subscribeToSavedWords(() => soon(SETTLES_MS));
    const offMoments = subscribeToHomeMoments((moment) => {
      if (moment === "review-graded" || moment === "word-fed") soon(SETTLES_MS);
    });
    const back = () => { if (!document.hidden) soon(SETTLES_MS); };
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearTimeout(timer);
      offWords();
      offMoments();
      document.removeEventListener("visibilitychange", back);
    };
    // Asked anew for each page, not for each answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  /* Fetched the first time it has something to say, and kept from then on:
     the gift is opened after the note that offered it has gone, and it may be
     on any page. */
  const journeyHasSay = journey !== null && !journey.opened && (justDone !== null || home);
  const [journeySpeaks, setJourneySpeaks] = useState(false);
  if (journeyHasSay && !journeySpeaks) setJourneySpeaks(true);
  return (
    <Suspense fallback={null}>
      {word ? <ReminderInvite word={word} here={quiet} onOver={over} /> : null}
      {away !== null ? <WelcomeBack here={under(pathname, "/home", "/vocabulary")} /> : null}
      {journeySpeaks ? <JourneyNotes home={home && away === null} quiet={quiet} /> : null}
    </Suspense>
  );
}
