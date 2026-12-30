"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { enableWebPush, getWebPushStatus } from "@/lib/push/client";
import { getDeviceTimeZone } from "@/lib/push/deviceTimeZone";
import { rememberAsked } from "@/lib/push/invited";

import useMoment from "./useMoment";
import YumiNote, { NoteKey } from "./YumiNote";

const PwaInstallOverlay = dynamic(() => import("@/components/pwa/PwaInstallOverlay"), { ssr: false });
const InstallPromptCard = dynamic(() => import("@/components/pwa/InstallPromptCard"), { ssr: false });

type Way = "ask" | "home-screen";
type Answer = "asking" | "done" | "blocked" | "failed";

/** Long phrases are kept too; the note shows the start of one. */
const inTitle = (word: string) => ([...word].length > 24 ? `${[...word].slice(0, 23).join("")}…` : word);

/** Whether there is anything to ask on this device: no push here, refused before, or on already. */
async function wayToAsk(): Promise<Way | null> {
  const status = await getWebPushStatus();
  if (status.code === "needs-home-screen") return "home-screen";
  if (!status.available || status.permission === "denied") return null;
  if (!status.subscribed) return "ask";
  const response = await fetch("/api/push/yumi-preferences", { credentials: "same-origin", cache: "no-store" });
  const body = (await response.json().catch(() => null)) as { enabled?: boolean } | null;
  if (!response.ok || !body) return null;
  if (body.enabled) { rememberAsked(); return null; }
  return "ask";
}

/**
 * 明天要我帶它回來嗎？ Asked once, when a word has just been kept: the one
 * moment a reminder has something to be about. On an iPhone outside the Home
 * Screen there is no push to turn on, so it shows how to put the app there;
 * inside it, being a place of its own, it is asked again.
 */
export default function ReminderInvite({ word, here, onOver }: { word: string; here: boolean; onOver: () => void }) {
  const { t } = useTranslation();
  const copy = t.stay;
  const [way, setWay] = useState<Way | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [teaching, setTeaching] = useState(false);

  useEffect(() => {
    let active = true;
    wayToAsk().then(
      (found) => { if (!active) return; if (found) setWay(found); else onOver(); },
      () => { if (active) onOver(); },
    );
    return () => { active = false; };
  }, [onOver]);

  /* Where it needs the Home Screen it asks for what the install sheet asks
     for, and the sheet goes first (lib/home/speaking.ts, Chi 2026-12-29). */
  const { up, finish } = useMoment(way === "home-screen" ? "home-screen-invite" : "reminder-invite", here && way !== null && !teaching, 1_200);
  // Seen is asked: closing it is an answer too.
  useEffect(() => { if (up) rememberAsked(); }, [up]);

  async function accept() {
    setAnswer("asking");
    // Asked for in the press itself: a browser gives no permission after a wait.
    const push = await enableWebPush();
    if (!push.ok) { setAnswer(push.code === "permission-denied" ? "blocked" : "failed"); return; }
    try {
      const response = await fetch("/api/push/yumi-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ enabled: true, timeZone: getDeviceTimeZone() }),
      });
      setAnswer(response.ok ? "done" : "failed");
    } catch {
      setAnswer("failed");
    }
  }

  if (teaching) {
    return (
      <PwaInstallOverlay open onClose={onOver}>
        <InstallPromptCard onDismiss={onOver} onInstalled={onOver} />
      </PwaInstallOverlay>
    );
  }
  if (!up) return null;

  const settled = answer !== null && answer !== "asking";
  const title = answer === "done" ? copy.inviteDone : fill(copy.inviteTitle, { word: inTitle(word) });
  const line = answer === "done" ? copy.inviteDoneLine
    : answer === "blocked" ? copy.inviteBlocked
    : answer === "failed" ? copy.inviteFailed
    : way === "home-screen" ? copy.inviteHomeLine
    : copy.inviteLine;
  return (
    <YumiNote
      kind="reminder-invite"
      title={title}
      line={line}
      stays={settled ? 6_000 : undefined}
      onGone={() => { finish(); onOver(); }}
      keys={settled ? undefined : (leave) => (
        <>
          {way === "home-screen"
            ? <NoteKey onClick={() => { finish(); setTeaching(true); }}>{copy.inviteHomeKey}</NoteKey>
            : <NoteKey busy={answer === "asking"} onClick={() => void accept()}>{answer === "asking" ? copy.inviteAsking : copy.inviteYes}</NoteKey>}
          <NoteKey quiet onClick={leave}>{copy.inviteNo}</NoteKey>
        </>
      )}
    />
  );
}
