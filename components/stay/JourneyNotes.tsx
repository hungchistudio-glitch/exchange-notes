"use client";

import { useRouter } from "next/navigation";
import { lazy, Suspense, useEffect, useState } from "react";

import { useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { doneWasShown, localDate, useJourney } from "@/lib/journey/journey";
import { JOURNEY_HREF, type JourneyStep } from "@/lib/journey/steps";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";

import JourneyDays from "./JourneyDays";
import useMoment from "./useMoment";
import YumiNote, { NoteKey } from "./YumiNote";

const JourneyGift = lazy(() => import("./JourneyGift"));

/** The day this device last said what today's thing is, or offered the gift. */
const SAID = "exchange-notes:journey-said";
const saidToday = () => { try { return window.localStorage.getItem(SAID) === localDate(); } catch { return true; } };
const sayToday = () => { try { window.localStorage.setItem(SAID, localDate()); } catch { /* Said again next time. */ } };

type Say = { kind: "today"; day: number; step: JourneyStep } | { kind: "done"; day: number } | { kind: "gift" };

/**
 * The first seven days, said in small notes: on the home once a day what
 * today's thing is, anywhere quiet that it is done, and at the end the gift,
 * offered each day until it is opened.
 *
 * `home`: on a home. `quiet`: not in the middle of a review or a game.
 */
export default function JourneyNotes({ home, quiet }: { home: boolean; quiet: boolean }) {
  const { t } = useTranslation();
  const copy = t.stay.journey;
  const router = useRouter();
  const { openSearch } = useLexiconSearchSheet();
  const { journey, justDone } = useJourney();
  const [said, setSaid] = useState(saidToday);
  const [opening, setOpening] = useState(false);

  const next: Say | null = !journey || journey.opened ? null
    : justDone !== null && quiet ? (journey.finished ? { kind: "gift" } : { kind: "done", day: justDone })
    : home && !said ? (
      journey.finished ? { kind: "gift" }
        : journey.today ? { kind: "today", day: journey.done + 1, step: journey.today }
        : null)
    : null;

  // What it says is fixed as it comes up: the day may be completed behind it.
  const [now, setNow] = useState<Say | null>(null);
  const { up, finish } = useMoment("journey-note", next !== null && !opening, next?.kind === "today" ? 2_600 : 900);
  if (up && !now && next) setNow(next);
  if (!up && now) setNow(null);

  const kind = now?.kind;
  useEffect(() => {
    if (!kind) return;
    // Today's thing is said once a day; the day done says so itself.
    if (kind !== "today") interfaceSounds.reward();
    sayToday();
  }, [kind]);

  if (opening) {
    return <Suspense fallback={null}><JourneyGift onOver={() => { setOpening(false); setSaid(true); }} /></Suspense>;
  }
  if (!up || !now || !journey) return null;

  const gone = () => { setSaid(true); if (now.kind !== "today") doneWasShown(); finish(); };
  if (now.kind === "gift") {
    return (
      <YumiNote
        kind="journey-gift"
        title={copy.lastTitle}
        line={copy.lastLine}
        foot={<JourneyDays done={7} today={false} fresh />}
        onGone={gone}
        keys={() => <NoteKey onClick={() => { gone(); setOpening(true); }}>{copy.openGift}</NoteKey>}
      />
    );
  }
  if (now.kind === "done") {
    return (
      <YumiNote
        kind="journey-done"
        title={fill(copy.doneTitle, { day: now.day })}
        line={copy.doneLine}
        foot={<JourneyDays done={now.day} today={false} fresh />}
        stays={5_000}
        onGone={gone}
      />
    );
  }
  const step = now.step;
  return (
    <YumiNote
      kind="journey-today"
      title={fill(copy.today, { day: now.day, step: copy.steps[step].title })}
      line={copy.steps[step].line}
      foot={<JourneyDays done={now.day - 1} today />}
      stays={12_000}
      onGone={gone}
      // Feeding her is done right here: nothing to go to.
      keys={step === "feed" && home ? undefined : (leave) => (
        <NoteKey onClick={() => { leave(); if (step === "save") openSearch(); else router.push(JOURNEY_HREF[step]); }}>{copy.go}</NoteKey>
      )}
    />
  );
}
