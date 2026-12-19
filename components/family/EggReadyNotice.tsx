"use client";

import { X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import useTranslation from "@/hooks/i18n/useTranslation";
import { COACH_FINISHED, getCoachStep } from "@/lib/home/tutorialCoach";
import { doneSpeaking, mayISpeak, screenIsFree, SEEN_AFTER_MS, speakingNow, startSpeaking, stopWanting, want } from "@/lib/home/speaking";
import { EGG_ID } from "@/lib/shop/companionCollection";
import { readyEgg, useFamily } from "@/lib/shop/family";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { soulWorld } from "@/lib/yumi3d/souls/world";

import EggShade from "./EggShade";
import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/* 蛋滿了要提示回主頁孵蛋 (Chi, 2026-12-11). The egg hatches on the home,
   beside Yumi (EggAtHome.tsx); a word kept anywhere else may be the one it
   was waiting for, and nothing there said so. Away from the home and the
   shop (where the egg is in sight), a note at the top says it is rocking and
   takes the reader home: once for each egg each time the app is opened, a
   moment after the page has settled, and never over a dialog.

   2026-12-18 (the 2026-12-17 audit): not during the tour, and one note at a
   time (lib/home/speaking.ts), before the evolution capsule; told only once
   it has been in view a moment, or answered. */

/** Where the egg can already be seen. */
const IN_SIGHT = ["/home", "/shop"];
const AFTER_MS = 1_400;
const STAYS_MS = 9_000;
const TOLD = "yumi-egg-told:";

function told(id: string) {
  try { return sessionStorage.getItem(TOLD + id) === "1"; } catch { return false; }
}
function tell(id: string) {
  try { sessionStorage.setItem(TOLD + id, "1"); } catch { /* Private browsing: told for as long as the page is. */ }
}

export default function EggReadyNotice() {
  const { t } = useTranslation();
  const copy = t.family;
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const egg = readyEgg(useFamily().egg);
  const away = !IN_SIGHT.some(path => pathname === path || pathname.startsWith(`${path}/`));
  const [shown, setShown] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!egg || !away || shown || told(egg.id)) return;
    const id = egg.id;
    want("egg-note");
    let timer = 0;
    const look = () => {
      // Not over the tour or something being asked, and after a note already up: a moment later.
      if (!screenIsFree({ coaching: getCoachStep() < COACH_FINISHED, tip: false }) || !mayISpeak("egg-note")) { timer = window.setTimeout(look, 1_000); return; }
      startSpeaking("egg-note");
      setLeaving(false);
      setShown(id);
      interfaceSounds.egg(soulWorld().eggVoice);
    };
    timer = window.setTimeout(look, AFTER_MS);
    return () => {
      window.clearTimeout(timer);
      if (speakingNow() !== "egg-note") stopWanting("egg-note");
    };
  }, [egg, away, shown]);

  // Told once it has been in view a moment; the turn goes with it.
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => tell(shown), SEEN_AFTER_MS);
    return () => { window.clearTimeout(timer); doneSpeaking("egg-note"); };
  }, [shown]);

  // Gone by itself, as the home's notes are; and at once if the egg is (hatched on another device).
  useEffect(() => {
    if (!shown || leaving) return;
    const gone = egg?.id !== shown || !away;
    const timer = window.setTimeout(() => setLeaving(true), gone ? 0 : STAYS_MS);
    return () => window.clearTimeout(timer);
  }, [shown, leaving, egg, away]);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => { setShown(null); setLeaving(false); }, 260);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  if (!shown || typeof document === "undefined") return null;
  return createPortal(
    <aside className={styles.note} data-leaving={leaving ? "true" : undefined} data-family-note="egg">
      <span className={styles.notePictures} aria-hidden="true">
        <span className={styles.noteEgg}><PiecePicture id={EGG_ID} /><EggShade egg={egg} /></span>
      </span>
      <span className={styles.noteText} role="status">
        <strong>{copy.eggCall}</strong>
        <span>{copy.eggCallLine}</span>
      </span>
      <button type="button" className={styles.noteGo} onClick={() => { tell(shown); setLeaving(true); router.push("/home"); }}>{copy.eggGoHome}</button>
      <button type="button" className={styles.noteClose} aria-label={copy.dismiss} onClick={() => { tell(shown); setLeaving(true); }}>
        <X size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </aside>,
    document.body,
  );
}
