"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { EGG_ID } from "@/lib/shop/companionCollection";
import { careFor } from "@/lib/shop/petCare";
import type { EggState } from "@/lib/shop/wallet";
import { interfaceSounds, listenToEgg, wakeForPetVoice } from "@/lib/sound/interfaceSounds";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

import EggShade from "./EggShade";
import PiecePicture from "./PiecePicture";
import { useStandingEgg } from "./useStandingEgg";
import styles from "./Family.module.css";

/* 蛋也能照顧 (Chi, 2026-12-31): an egg that has not had all its words yet
   stands beside Yumi too, a little smaller than it will be, so that there is
   someone to look after from the very first day. A finger on it rocks it, and
   stroked it goes on rocking; whoever is inside answers, with a knock until
   two thirds of its words are in and in its own voice from then on, which is
   the clue the shop's egg shelf gives (companionCollection.ts, eggClue). How
   many words are left is said only then.

   Hatching is as it was: by words, and nothing else. What was done for the
   egg goes with whoever comes out of it (`*_yumi_pet_care.sql`). */

/** It answers after so long, and what it said stays for so long, ms. */
const ANSWERS_AFTER = 620, SAID_FOR = 3_200;
/** A finger going to and fro on it rocks it each so many px. */
const ROCKS_EVERY = 46;

/** Over the egg, but on the screen: the egg stands near its side, and a long answer ran off a narrow phone. */
function keepOnScreen(line: HTMLElement | null) {
  const egg = line?.parentElement?.getBoundingClientRect();
  if (!line || !egg) return;
  const over = egg.left + egg.width / 2 + line.offsetWidth / 2 + 8 - window.innerWidth;
  if (over > 0) line.style.marginLeft = `${-Math.ceil(over)}px`;
}

export default function EggInCare({ egg, shown, scene }: {
  egg: EggState | null;
  shown: boolean;
  scene?: () => YumiSceneHandle | null;
}) {
  const { t, locale } = useTranslation();
  const copy = t.petCare;
  const [said, setSaid] = useState<"left" | "answer" | null>(null);
  const timers = useRef<number[]>([]);
  const finger = useRef<{ x: number; y: number; far: number } | null>(null);
  const standing = !!egg;
  useEffect(() => { const all = timers; return () => { for (const timer of all.current.splice(0)) window.clearTimeout(timer); }; }, []);

  function touched() {
    if (!egg) return;
    scene?.()?.pressBeside?.(0.8);
    wakeForPetVoice();
    for (const timer of timers.current.splice(0)) window.clearTimeout(timer);
    careFor(EGG_ID, "stroke");
    setSaid("left");
    timers.current.push(
      window.setTimeout(() => {
        scene?.()?.pressBeside?.(0.45);
        if (egg.voice) listenToEgg(egg.voice); else interfaceSounds.knock(0.6);
        setSaid("answer");
      }, ANSWERS_AFTER),
      window.setTimeout(() => setSaid("left"), ANSWERS_AFTER + 1_500),
      window.setTimeout(() => setSaid(null), ANSWERS_AFTER + 1_500 + SAID_FOR),
    );
  }
  const { keyRef, inScene, noScene } = useStandingEgg({
    standing, shown, scene, size: 0.86,
    onPress: event => { finger.current = { x: event.clientX, y: event.clientY, far: 0 }; },
  });

  if (!egg) return null;
  const left = Math.max(1, egg.needed - egg.words);
  const count = fill(left === 1 ? t.family.eggLeftOne : t.family.eggLeftOther, { count: left.toLocaleString(locale) });
  const key = (
    <button
      ref={inScene ? keyRef : undefined}
      type="button"
      className={inScene ? styles.eggStanding : styles.egg}
      data-in-care=""
      data-no-hover=""
      data-yumi-protected=""
      data-shown={shown ? "true" : "false"}
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      aria-label={`${copy.eggTouch} · ${count}`}
      onPointerMove={event => {
        const at = finger.current;
        if (!at || !event.buttons) { finger.current = null; return; }
        at.far += Math.hypot(event.clientX - at.x, event.clientY - at.y);
        at.x = event.clientX;
        at.y = event.clientY;
        if (at.far > ROCKS_EVERY) { at.far = 0; scene?.()?.pressBeside?.(0.32); }
      }}
      onClick={touched}
    >
      {!inScene && <span className={styles.eggShell}><span className={styles.eggBody}><PiecePicture id={EGG_ID} /><EggShade egg={egg} /></span></span>}
      {said && <span key={said} ref={keepOnScreen} className={styles.eggLabel} data-yumi-protected="" role="status">{said === "answer" ? copy.eggAnswer : count}</span>}
    </button>
  );
  return inScene ? createPortal(key, inScene) : noScene ? key : null;
}
