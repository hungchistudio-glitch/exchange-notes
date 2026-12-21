"use client";

import { X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import useTranslation from "@/hooks/i18n/useTranslation";
import { plural } from "@/lib/i18n/format";
import { COACH_FINISHED, getCoachStep, getShownTip } from "@/lib/home/tutorialCoach";
import { doneSpeaking, mayISpeak, screenIsFree, speakingNow, startSpeaking, stopWanting, want } from "@/lib/home/speaking";
import { EGG_ID } from "@/lib/shop/companionCollection";
import { eggMomentHeard, pointAtEgg, useEggMoment, whereTheCardStood, type EggMoment as Moment } from "@/lib/shop/eggMoment";
import { getFamily, useFamily } from "@/lib/shop/family";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { soulWorld } from "@/lib/yumi3d/souls/world";

import EggShade from "./EggShade";
import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/* 達到可以打開時的提示 (Chi, 2026-12-20; she chose 最後一個字飛進蛋裡 and
   最後 3 個字才倒數). On every signed-in page, the home and the shop too.

   The word that fills the egg is seen going into it: a light carrying the
   word leaves the cookie card that has just landed for it (or the foot of the
   screen) and flies into the egg in a note at the top; the egg's crack runs
   the rest of its length and lights up, it knocks three times, and then it
   says it can be opened (while the light flies, the note says it is the
   last word, and which). On the home its key points at the egg beside Yumi
   (EggAtHome.tsx); anywhere else it is opened there, so the key goes home
   and points at it on arrival. It stays nine seconds, comes after a note
   already up (lib/home/speaking.ts), never during the tour, a page's tip or
   a dialog, and is said once: after that the paw key carries a rocking egg
   until it is opened.

   Each of the two words before it gets a smaller note (還差 2, 還差 1): the
   light, the crack a little longer, one knock. It has nothing to press, so
   it shows over a sheet as the cookie card does, and it is let go if it
   cannot be shown within a few seconds of the word. */

/** The note is in place: the light leaves. */
const LANDS_MS = 480;
const FLIGHT_MS = 680;
/** After the light lands: the knocks, then (for a full egg) its words. */
const KNOCKS_AFTER = [140, 440, 740] as const;
const SAID_AFTER = 1_040;
const READY_STAYS_MS = 9_000;
const NEAR_STAYS_MS = 1_900;
const NEAR_WAITS_MS = 6_000;
const LEAVES_MS = 260;

/* Across the shell in the egg's own picture (public/shop-thumbs/egg-yumi.webp),
   in the picture's own box: drawn as far as the egg has come. */
const CRACK = "M37 56 L42 51 L46 57 L51 50 L55 56 L60 51 L63 55";

type Point = { x: number; y: number };
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * A light's way from one point to another along a curve, as keyframes: it
 * swings out on the side lower on the screen (from the cookie card at the
 * top, it dips and rises into the egg) and is drawn in as it arrives.
 */
export function flightKeyframes(from: Point, to: Point, size: { width: number; height: number }, steps = 12): Keyframe[] {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const bend = Math.max(56, length * 0.32);
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const one = { x: mid.x - (dy / length) * bend, y: mid.y + (dx / length) * bend };
  const other = { x: mid.x + (dy / length) * bend, y: mid.y - (dx / length) * bend };
  const control = other.y > one.y + 1 ? other : one;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = easeInOut(i / steps), u = 1 - t;
    const x = u * u * from.x + 2 * u * t * control.x + t * t * to.x;
    const y = u * u * from.y + 2 * u * t * control.y + t * t * to.y;
    const scale = i / steps < 0.7 ? 1 : 1 - ((i / steps - 0.7) / 0.3) * 0.75;
    return {
      transform: `translate3d(${(x - size.width / 2).toFixed(1)}px, ${(y - size.height / 2).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
      opacity: i === 0 ? 0 : i === steps ? 0 : 1,
    };
  });
}

const KNOCK: Keyframe[] = [
  { transform: "rotate(0deg)" },
  { transform: "rotate(-11deg) translateY(-2px)", offset: 0.22 },
  { transform: "rotate(8deg)", offset: 0.5 },
  { transform: "rotate(-4deg)", offset: 0.76 },
  { transform: "rotate(0deg)" },
];

function MomentNote({ moment, home, onGo, onGone }: {
  moment: Moment;
  /** On the home, where the egg stands beside her. */
  home: boolean;
  onGo: () => void;
  onGone: () => void;
}) {
  const { t, locale } = useTranslation();
  const copy = t.family;
  const ready = moment.kind === "ready";
  const left = moment.egg.needed - moment.egg.words;
  const [reduced] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const [landed, setLanded] = useState(reduced);
  const [said, setSaid] = useState(reduced || !ready);
  const [leaving, setLeaving] = useState(false);
  const [word] = useState(() => soulWorld().word);
  const eggRef = useRef<HTMLSpanElement>(null);
  const lightRef = useRef<HTMLSpanElement>(null);

  // The light, the crack, the knocks and (full) its words.
  useEffect(() => {
    if (reduced) {
      if (ready) interfaceSounds.egg(soulWorld().eggVoice);
      return;
    }
    const timers: number[] = [];
    const at = (ms: number, run: () => void) => { timers.push(window.setTimeout(run, ms)); };
    at(LANDS_MS, () => {
      const light = lightRef.current, egg = eggRef.current;
      if (!light || !egg) return;
      const card = document.querySelector("[data-energy-reward]")?.getBoundingClientRect();
      const box = egg.getBoundingClientRect();
      const from = card && card.width > 0
        ? { x: card.left + card.width / 2, y: card.top + card.height / 2 }
        : whereTheCardStood() ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.78 };
      const to = { x: box.left + box.width / 2, y: box.top + box.height * 0.55 };
      light.animate?.(flightKeyframes(from, to, { width: light.offsetWidth, height: light.offsetHeight }), { duration: FLIGHT_MS, easing: "linear", fill: "both" });
    });
    at(LANDS_MS + FLIGHT_MS, () => setLanded(true));
    const knocks = ready ? KNOCKS_AFTER : KNOCKS_AFTER.slice(0, 1);
    knocks.forEach((after, i) => at(LANDS_MS + FLIGHT_MS + after, () => {
      eggRef.current?.animate?.(KNOCK, { duration: 300, easing: "cubic-bezier(0.3, 0.7, 0.4, 1)" });
      interfaceSounds.knock(ready ? 0.5 + 0.25 * i : 0.4);
    }));
    if (ready) at(LANDS_MS + FLIGHT_MS + SAID_AFTER, () => { setSaid(true); interfaceSounds.egg(soulWorld().eggVoice); });
    return () => { for (const timer of timers) window.clearTimeout(timer); };
  }, [reduced, ready]);

  // Opened on another device meanwhile, or gone some other way: the note goes too.
  const stillThere = useFamily().egg?.id === moment.egg.id;
  const going = leaving || !stillThere;

  // Gone by itself: a full egg's note some time after it has said so, a countdown soon after its knock.
  useEffect(() => {
    if (going || (ready && !said)) return;
    const stays = ready ? READY_STAYS_MS : (reduced ? 0 : LANDS_MS + FLIGHT_MS) + NEAR_STAYS_MS;
    const timer = window.setTimeout(() => setLeaving(true), stays);
    return () => window.clearTimeout(timer);
  }, [going, ready, said, reduced]);
  useEffect(() => {
    if (!going) return;
    const timer = window.setTimeout(onGone, LEAVES_MS);
    return () => window.clearTimeout(timer);
  }, [going, onGone]);

  const shown = { ...moment.egg, words: landed ? moment.egg.words : moment.from };
  const crack = Math.max(0, Math.min(1, shown.words / moment.egg.needed));
  const title = ready ? copy.eggMoment : plural(left, locale, copy.eggLeftOne, copy.eggLeftOther, { count: left.toLocaleString(locale) });
  const line = ready ? (home ? copy.eggMomentHere : copy.eggCallLine) : copy.eggLeftLine;

  return (
    <>
      <aside
        className={styles.note}
        data-family-note="egg"
        data-moment={moment.kind}
        data-landed={landed || undefined}
        data-said={said || undefined}
        data-leaving={going ? "true" : undefined}
        data-over-sheets={ready ? undefined : ""}
      >
        <span className={styles.notePictures} aria-hidden="true">
          <span ref={eggRef} className={`${styles.noteEgg} ${styles.momentEgg}`}>
            <span className={styles.momentGlow} />
            {/* The picture drawn larger round the egg in it, its wire and nest cut off. */}
            <span className={styles.momentShell}><span className={styles.momentZoom}>
              <PiecePicture id={EGG_ID} />
              <EggShade egg={shown} />
              <svg className={styles.momentCrack} viewBox="0 0 100 100" style={{ "--crack": crack } as CSSProperties}>
                <path className={styles.momentCrackLight} d={CRACK} pathLength={1} />
                <path className={styles.momentCrackLine} d={CRACK} pathLength={1} />
              </svg>
            </span></span>
          </span>
        </span>
        <span key={said ? "said" : "flying"} className={styles.noteText} aria-hidden="true">
          <strong>{said ? title : copy.eggLastWord}</strong>
          {(said || word) && <span>{said ? line : word}</span>}
        </span>
        <span className="sr-only" role="status">{said ? `${title} ${line}` : ""}</span>
        {ready && said && (
          <>
            <button type="button" className={styles.noteGo} onClick={() => { setLeaving(true); onGo(); }}>
              {home ? copy.eggGoOpen : copy.eggGoHomeOpen}
            </button>
            <button type="button" className={styles.noteClose} aria-label={copy.dismiss} onClick={() => setLeaving(true)}>
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </>
        )}
      </aside>
      {!reduced && (
        <span ref={lightRef} className={styles.momentLight} data-word={word ? "" : undefined} aria-hidden="true" data-over-sheets="">
          {word}
        </span>
      )}
    </>
  );
}

/** `home`: drawn over a home that is not at /home (the home's review screen). */
export default function EggMoment({ home: overHome = false }: { home?: boolean }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const home = overHome || pathname === "/home" || pathname.startsWith("/home/");
  const moment = useEggMoment();
  const [shown, setShown] = useState<Moment | null>(null);
  const gone = useCallback(() => setShown(null), []);
  const go = useCallback(() => {
    pointAtEgg();
    if (!home) router.push("/home");
  }, [home, router]);

  useEffect(() => {
    if (!moment || shown) return;
    const near = moment.kind === "near";
    const giveUp = Date.now() + (near ? NEAR_WAITS_MS : Number.POSITIVE_INFINITY);
    const letGo = () => { stopWanting("egg-note"); eggMomentHeard(moment.key); };
    want("egg-note");
    let timer = 0;
    const look = () => {
      // Opened meanwhile (another device), or moved on: nothing to say.
      const egg = getFamily().egg;
      if (!egg || egg.id !== moment.egg.id || egg.words < moment.egg.words) { letGo(); return; }
      const coaching = getCoachStep() < COACH_FINISHED;
      // A countdown has nothing to press, so it may come over a sheet or beside a page's tip; a full egg's note waits.
      const free = near ? !coaching && !document.hidden : screenIsFree({ coaching, tip: !!getShownTip() });
      if (!free || !mayISpeak("egg-note")) {
        if (Date.now() > giveUp) { letGo(); return; }
        timer = window.setTimeout(look, 400);
        return;
      }
      startSpeaking("egg-note");
      eggMomentHeard(moment.key);
      setShown(moment);
    };
    timer = window.setTimeout(look, 150);
    return () => {
      window.clearTimeout(timer);
      if (speakingNow() !== "egg-note") stopWanting("egg-note");
    };
  }, [moment, shown]);

  // The turn goes with the note.
  useEffect(() => {
    if (!shown) return;
    return () => doneSpeaking("egg-note");
  }, [shown]);

  if (!shown || typeof document === "undefined") return null;
  return createPortal(
    <MomentNote
      key={shown.key}
      moment={shown}
      home={home}
      onGo={go}
      onGone={gone}
    />,
    document.body,
  );
}
