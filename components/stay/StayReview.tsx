"use client";

import { useEffect, useState } from "react";

import JourneySettingsRow from "@/components/settings/JourneySettingsRow";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LexiconSearchProvider } from "@/contexts/LexiconSearchContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { plural } from "@/lib/i18n/format";
import { heardJourney, localDate, resetJourneyForTests } from "@/lib/journey/journey";
import { JOURNEY_STEPS } from "@/lib/journey/steps";
import { setLaunching } from "@/lib/launchState";

import JourneyGift from "./JourneyGift";
import JourneyNotes from "./JourneyNotes";
import LandingPetNote from "./LandingPetNote";
import ReminderInvite from "./ReminderInvite";
import YumiNote, { NoteKey } from "./YumiNote";

export type StayShow = "invite" | "welcome" | "today" | "done" | "gift" | "reveal" | "row" | "pet";

const nothing = () => {};

/* The workshop's window onto components/stay (app/stay-review). */
export default function StayReview({ show, cosmic, day }: { show: StayShow; cosmic: boolean; day: number }) {
  const { t, locale } = useTranslation();
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    try { window.localStorage.removeItem("exchange-notes:journey-said"); window.localStorage.removeItem("exchange-notes:journey"); } catch { /* Shown as it is. */ }
    resetJourneyForTests();
    setLaunching(false);
    const done = show === "gift" ? 7 : day;
    heardJourney({ eligible: true, done, today: show === "today" || show === "row" ? JOURNEY_STEPS[done] : null, finished: show === "gift", opened: false, justDone: show === "done" || show === "gift" }, localDate());
    const timer = window.setTimeout(() => setReady(true), 0);
    return () => window.clearTimeout(timer);
  }, [show, day]);

  return (
    <InterfaceModeProvider initialMode={cosmic ? "yumi-cosmic" : "standard"}>
      <LexiconSearchProvider>
        <main className="min-h-dvh px-5 pt-20">
          <h1 className="text-2xl font-semibold">{show}</h1>
          {ready && show === "row" ? <div className="mt-6"><JourneySettingsRow /></div> : null}
          {ready && show === "invite" && !gone ? <ReminderInvite word="umbrella" here onOver={() => setGone(true)} /> : null}
          {ready && show === "welcome" ? (
            <YumiNote
              kind="welcome"
              title={t.stay.welcomeTitle}
              line={plural(3, locale, t.stay.welcomeOne, t.stay.welcomeOther, { count: "3" })}
              onGone={nothing}
              keys={(leave) => <NoteKey onClick={leave}>{t.stay.welcomeKey}</NoteKey>}
            />
          ) : null}
          {ready && (show === "today" || show === "done" || show === "gift") ? <JourneyNotes home quiet /> : null}
          {ready && show === "pet" && !gone ? <LandingPetNote id="hatch-axolotl" left={2} onOver={() => setGone(true)} /> : null}
          {ready && show === "reveal" && !gone ? <JourneyGift give={async () => {}} onOver={() => setGone(true)} /> : null}
        </main>
      </LexiconSearchProvider>
    </InterfaceModeProvider>
  );
}
