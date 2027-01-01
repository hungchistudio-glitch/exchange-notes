"use client";

import { X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import Phrased from "@/components/foundation/text/Phrased";
import useTranslation from "@/hooks/i18n/useTranslation";
import { doneSpeaking, mayISpeak, onSpeaking, screenIsFree, SEEN_AFTER_MS, speakingNow, startSpeaking, stopWanting, want } from "@/lib/home/speaking";
import { COACH_FINISHED, getCoachStep, getServerCoachStep, getShownTip, subscribeToCoach } from "@/lib/home/tutorialCoach";
import { fill } from "@/lib/i18n/format";
import { getInRound, getServerInRound, subscribeToRound } from "@/lib/review/inRound";
import { shopItem } from "@/lib/shop/catalog";
import { sentence } from "@/lib/shop/companionCollection";
import { ELEMENT_ACCENT, ELEMENT_DAY, elementOf } from "@/lib/shop/elements";
import { ripePets, useFamily, type Grew } from "@/lib/shop/family";
import { useCalled } from "@/lib/shop/petCare";
import { petShadow } from "@/lib/shop/petShadows";
import { useKeptOutfit } from "@/lib/shop/wornOutfit";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { glyphPath } from "@/lib/yumi3d/evolution/glyphs";

import { callEvolution, evolvingNow, onEvolving } from "./evolveCall";
import styles from "./EvolutionCapsule.module.css";

/* =========================================================
   進化膠囊 (Chi, 2026-12-15: 當收藏單字達到寵物進化時，應該要有像增加單字
   膠囊的動畫顯示，請返回主頁去進化之類提示)

   A word kept anywhere may be the one a pet was waiting for. Once the
   word's own capsule has opened (components/shop/EnergyReward.tsx) a big one
   drops in, in the colour of the pet's element: its shadow inside trembles
   harder and harder, the shell cracks, and light comes through. It says who
   is ready, and its key goes home, where the pet itself waits to be tapped
   (HomeFamily.tsx). Left alone it shrinks to a small capsule half out of the
   right edge, which waits there, on every page, until the pet has evolved;
   on the home that one starts the evolution too, for a pet she is not
   wearing.

   Once for each form on a device the big one comes; the small one is there
   for as long as someone is ready. Never over a dialog, in the middle of the
   tour, or where the whole screen is one thing (a game, the camera, a chat).

   2026-12-18 (the 2026-12-17 audit; Chi chose all of it): neither one while
   the tour is on; the big one never over a first-time tip, after a pet's
   anniversary or the egg's note (lib/home/speaking.ts), and out of the way
   as soon as a dialog opens; told only once it has been in view a moment;
   its shadow loaded before it opens, so it is never empty.

   Pictures and CSS only, transforms and opacity: the shadow is made ahead
   (lib/shop/petShadows.ts) and nothing of the 3D is loaded for it.
   ========================================================= */

/** The reward card for the word itself goes first (2.6 s from when the word landed; the family is asked 1.5 s after it). */
const AFTER_MS = 1_200;
const STAYS_MS = 10_000;
const SHRINK_MS = 380;
/** When the shell cracks, ms from when it lands. */
const CRACKS = [1_150, 1_750, 2_300];
/** A call that ends on a full-width mark (！。？) needs no space before what follows. */
const FULL_WIDTH_END = /[\u3000-\u303f\uff01-\uff0f\uff1a-\uff1f]$/u;

const seedOf = (id: string) => Array.from(id).reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 100_000, 7);

/* =========================================================
   封印解除 · 神獸星圖 (Chi, 2026-12-19: 科技神話感)

   The capsule is a sealed pod: a ring of an old script round its seam,
   turning, with three seals on it that break one by one as the shell
   cracks (CRACKS), then a stamp, 進化許可. Behind it, the pet's five forms
   as a constellation: the ones it has had lit, the line drawn on to the
   next, which lights as the last seal breaks. Pictures only, CSS only.
   ========================================================= */

/** Where the five forms' stars stand on the stage, in %: an arch over the capsule. */
const STARS: ReadonlyArray<readonly [number, number]> = [[6, 64], [16, 26], [50, 5], [84, 26], [94, 64]];

function Constellation({ from, to }: { from: number; to: number }) {
  const state = (i: number) => (i <= from ? "walked" : i === to ? "next" : "ahead");
  return (
    <span className={styles.sky}>
      {/* In the stage's own px (percentages), so a dash is measured along the line as drawn. */}
      <svg className={styles.skyLines} fill="none">
        {STARS.slice(1).map(([x, y], index) => {
          const [px, py] = STARS[index];
          return <line key={index} x1={`${px}%`} y1={`${py}%`} x2={`${x}%`} y2={`${y}%`} pathLength={1} data-state={state(index + 1)} />;
        })}
      </svg>
      {STARS.map(([x, y], i) => (
        <i key={i} className={styles.star} data-state={state(i)} style={{ "--x": `${x}%`, "--y": `${y}%` } as CSSProperties} />
      ))}
    </span>
  );
}

/** Three seals on the ring, where they can be seen: left, in front, right (degrees round from the left, through the front). */
const SEALS = [0, 270, 180] as const;

function SealRing({ half, seed }: { half: "back" | "front"; seed: number }) {
  return (
    <span className={styles.ring} data-half={half}>
      <span className={styles.ringPlane}>
        <svg className={styles.ringTurn} viewBox="-100 -100 200 200" fill="none">
          <circle r={97} className={styles.ringLine} />
          <circle r={73} className={styles.ringFine} />
          {Array.from({ length: 36 }, (_, i) => (
            <path key={i} d={i % 3 === 0 ? "M0 -97V-91" : "M0 -97V-94"} transform={`rotate(${i * 10})`} className={styles.ringLine} />
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={glyphPath(seed + i * 37, 15)} transform={`rotate(${i * 30 + 15}) translate(-7.5 -89.5)`} className={styles.ringGlyph} />
          ))}
        </svg>
        <svg className={styles.seals} viewBox="-100 -100 200 200" fill="none">
          {SEALS.map((angle, i) => (
            <g key={angle} transform={`rotate(${angle - 90}) translate(0 -85)`} style={{ "--at": `${CRACKS[i]}ms` } as CSSProperties}>
              <path d="M0 -12L12 0L0 12L-12 0Z" className={styles.seal} />
              <g transform="translate(-6 -6)"><path d={glyphPath(seed + 500 + i, 12)} className={styles.sealGlyph} /></g>
              <circle r={12} className={styles.sealBurst} />
            </g>
          ))}
        </svg>
      </span>
    </span>
  );
}
const TOLD = "exchange-notes:evolution-told";
/** Where the whole screen is one thing: the capsule waits for the next page. A review round is one too (inRound.ts). */
const ELSEWHERE = ["/capture", "/scanner", "/hangyumi", "/wordvault", "/starweaver", "/lookup", "/messages/"];

const keyOf = (one: Grew) => `${one.id}@${one.stage}`;
function toldAlready(key: string): boolean {
  try { return (JSON.parse(localStorage.getItem(TOLD) ?? "[]") as string[]).includes(key); } catch { return false; }
}
function tell(key: string) {
  try {
    const told = JSON.parse(localStorage.getItem(TOLD) ?? "[]") as string[];
    localStorage.setItem(TOLD, JSON.stringify([...told.filter(one => one !== key), key].slice(-40)));
  } catch { /* Private browsing: once for as long as the page is. */ }
}

const nobody = () => null;
const nobodySpeaking = () => null;

export default function EvolutionCapsule() {
  const { t, language } = useTranslation();
  const called = useCalled();
  const copy = t.family;
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const family = useFamily();
  const outfit = useKeptOutfit();
  const worn = useMemo(() => Object.values(outfit).filter((id): id is string => !!id), [outfit]);
  const evolving = useSyncExternalStore(onEvolving, evolvingNow, nobody);
  const coaching = useSyncExternalStore(subscribeToCoach, getCoachStep, getServerCoachStep) < COACH_FINISHED;
  const speaking = useSyncExternalStore(onSpeaking, speakingNow, nobodySpeaking);
  const waiting = useMemo(() => ripePets(family, worn).filter(one => one.id !== evolving), [family, worn, evolving]);
  const home = pathname === "/home" || pathname.endsWith("/standard-home-review");
  const reviewing = useSyncExternalStore(subscribeToRound, getInRound, getServerInRound);
  const away = reviewing || ELSEWHERE.some(path => pathname === path || pathname.startsWith(path.endsWith("/") ? path : `${path}/`));
  const first = waiting[0] ?? null;
  const key = first ? keyOf(first) : null;

  /* The big one, for `big`; told here at once, and on the device for the next time. */
  const [big, setBig] = useState<string | null>(null);
  const [told, setTold] = useState<readonly string[]>([]);
  const [leaving, setLeaving] = useState(false);
  const [hint, setHint] = useState(false);
  const fresh = waiting.find(one => !told.includes(keyOf(one))) ?? null;
  const freshKey = fresh ? keyOf(fresh) : null;
  const freshShadow = fresh ? petShadow(fresh.id, fresh.from) : null;

  useEffect(() => {
    if (!freshKey || !freshShadow || away || big || evolving) return;
    // Told on another day: the small one is enough.
    if (toldAlready(freshKey)) { const timer = window.setTimeout(() => setTold(now => [...now, freshKey]), 0); return () => window.clearTimeout(timer); }
    want("evolution-capsule");
    let timer = 0;
    let gone = false;
    const look = () => {
      // Not over the tour, a tip or something being asked, and after the notes before it: a moment later.
      if (!screenIsFree({ coaching: getCoachStep() < COACH_FINISHED, tip: !!getShownTip() }) || !mayISpeak("evolution-capsule")) { timer = window.setTimeout(look, 1_000); return; }
      startSpeaking("evolution-capsule");
      // Its shadow first, so it never opens empty.
      const picture = new Image();
      picture.src = freshShadow;
      const loaded = typeof picture.decode === "function" ? picture.decode() : Promise.resolve();
      void loaded.catch(() => undefined).then(() => {
        if (gone) { doneSpeaking("evolution-capsule"); return; }
        setTold(now => [...now, freshKey]);
        setLeaving(false);
        setBig(freshKey);
      });
    };
    timer = window.setTimeout(look, AFTER_MS);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      if (speakingNow() !== "evolution-capsule") stopWanting("evolution-capsule");
    };
  }, [freshKey, freshShadow, away, big, evolving]);

  // Told on the device once it has been in view a moment; the turn goes with it.
  useEffect(() => {
    if (!big) return;
    const timer = window.setTimeout(() => tell(big), SEEN_AFTER_MS);
    return () => { window.clearTimeout(timer); doneSpeaking("evolution-capsule"); };
  }, [big]);

  // Out of the way of a dialog that opens over it (a close-up, a sheet).
  useEffect(() => {
    if (!big || leaving) return;
    const watch = new MutationObserver(() => {
      if (document.querySelector('[aria-modal="true"]')) setLeaving(true);
    });
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-modal"] });
    return () => watch.disconnect();
  }, [big, leaving]);

  const shown = big ? waiting.find(one => keyOf(one) === big) ?? null : null;
  const shrink = useCallback(() => setLeaving(true), []);
  /* Answered: told, whether or not it was in view for long. */
  const answer = useCallback(() => { if (big) tell(big); setLeaving(true); }, [big]);
  // By itself; and at once if it is evolving, or has on another page.
  const heldRef = useRef(false);
  useEffect(() => {
    if (!big || leaving) return;
    if (!shown || away) { const timer = window.setTimeout(() => { setBig(null); setLeaving(false); }, 0); return () => window.clearTimeout(timer); }
    const look = () => { if (heldRef.current) timer = window.setTimeout(look, 1_500); else setLeaving(true); };
    let timer = window.setTimeout(look, STAYS_MS);
    return () => window.clearTimeout(timer);
  }, [big, leaving, shown, away]);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => { setBig(null); setLeaving(false); setHint(true); }, SHRINK_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !event.defaultPrevented) shrink(); };
    if (!big) return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [big, shrink]);

  // It lands, and cracks.
  useEffect(() => {
    if (!big) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (still) return;
    const timers = [window.setTimeout(() => { interfaceSounds.thud(0.9); try { navigator.vibrate?.(18); } catch { /* Not allowed here. */ } }, 430)];
    CRACKS.forEach((at, i) => timers.push(window.setTimeout(() => interfaceSounds.cut(i), at)));
    timers.push(window.setTimeout(() => interfaceSounds.reward(), CRACKS[2] + 160));
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [big]);

  /* On the home the small one says what to do, for a while, each time the reader comes back to it, once nothing else is saying anything. */
  useEffect(() => {
    if (!home || big || !key || coaching || speaking) return;
    const show = window.setTimeout(() => setHint(true), 900);
    const hide = window.setTimeout(() => setHint(false), 9_000);
    return () => { window.clearTimeout(show); window.clearTimeout(hide); setHint(false); };
  }, [home, big, key, coaching, speaking]);

  // Not while the tour is on: it waits for the reader to have finished it.
  if (!first || away || evolving || coaching || typeof document === "undefined") return null;
  const one = shown ?? first;
  const item = shopItem(one.id);
  if (!item) return null;
  const element = elementOf(one.id) ?? "divine";
  const name = called(item, language);
  const call = sentence(fill(copy.ripeCall, { name }));
  const here = worn.includes(one.id) ? copy.ripeHere : copy.ripeHereOff;
  // 「…進化了！點牠一下…」: a full-width mark is its own space.
  const gap = FULL_WIDTH_END.test(call) ? "" : " ";
  const look = { "--element": ELEMENT_ACCENT[element], "--element-day": ELEMENT_DAY[element], "--shadow": `url(${petShadow(one.id, one.from)})` } as CSSProperties;
  const go = () => {
    if (home) { if (!callEvolution(one.id)) setHint(true); }
    else router.push("/home");
  };

  return createPortal(
    big && shown ? (
      <aside
        key="big"
        className={styles.big}
        style={look}
        data-element={element}
        data-leaving={leaving ? "true" : undefined}
        data-evolution-capsule="big"
        onPointerEnter={() => { heldRef.current = true; }}
        onPointerLeave={() => { heldRef.current = false; }}
        onFocus={() => { heldRef.current = true; }}
        onBlur={() => { heldRef.current = false; }}
      >
        <span className={styles.stage} aria-hidden="true">
          <Constellation from={one.from} to={one.stage} />
          <span className={styles.rays} />
          <span className={styles.halo} />
          <SealRing half="back" seed={seedOf(one.id)} />
          <span className={styles.motes}>{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</span>
          <span className={styles.drop}>
            <span className={styles.shell}>
              <span className={styles.inside}><i className={styles.pet} /></span>
              <svg className={styles.cracks} viewBox="0 0 100 160" fill="none">
                {["M50 2 44 22 55 34 46 52 53 66", "M98 74 80 70 70 82 58 76 50 88", "M4 112 22 104 30 118 45 108 52 124 47 142"].map((d, i) => (
                  <g key={d} style={{ "--at": `${CRACKS[i]}ms` } as CSSProperties}>
                    <path d={d} strokeWidth={7} opacity={0.35} />
                    <path d={d} strokeWidth={2.4} />
                  </g>
                ))}
              </svg>
              <span className={styles.seam} />
              <span className={styles.shine} />
            </span>
          </span>
          <SealRing half="front" seed={seedOf(one.id)} />
          <span className={styles.flash} />
          <span className={styles.stamp}><Phrased text={copy.sealStamp} /></span>
        </span>
        <span className={styles.words} role="status">
          <span className={styles.kind}>{copy.elements[element]} · {copy.stages[one.from]} → {copy.stages[one.stage]}</span>
          <strong><Phrased text={call} /></strong>
          <span><Phrased text={home ? here : copy.ripeLine} /></span>
        </span>
        {!home && <button type="button" className={styles.go} onClick={() => { answer(); go(); }}>{copy.ripeGo}</button>}
        {home && <button type="button" className={styles.go} onClick={() => { answer(); go(); }}>{copy.evolveKey}</button>}
        <button type="button" className={styles.close} aria-label={copy.dismiss} onClick={answer}>
          <X size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </aside>
    ) : (
      <div key="small" className={styles.waits} style={look} data-element={element} data-home={home ? "true" : undefined} data-evolution-capsule="small">
        {home && hint && <span className={styles.hint} role="status"><strong><Phrased text={call} /></strong>{gap}<Phrased text={here} /></span>}
        <button type="button" className={styles.small} aria-label={`${call}${gap}${home ? here : copy.ripeGo}`} onClick={go}>
          <span className={styles.pill} aria-hidden="true">
            <i className={styles.pet} />
            <span className={styles.shine} />
          </span>
          {waiting.length > 1 && <span className={styles.more} aria-hidden="true">{waiting.length}</span>}
        </button>
      </div>
    ),
    document.body,
  );
}
