"use client";

import { X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import useTranslation from "@/hooks/i18n/useTranslation";
import { COACH_FINISHED, getCoachStep } from "@/lib/home/tutorialCoach";
import { fill } from "@/lib/i18n/format";
import { shopItem } from "@/lib/shop/catalog";
import { littleName, sentence } from "@/lib/shop/companionCollection";
import { ELEMENT_ACCENT, ELEMENT_DAY, elementOf } from "@/lib/shop/elements";
import { ripePets, useFamily, type Grew } from "@/lib/shop/family";
import { petShadow } from "@/lib/shop/petShadows";
import { useKeptOutfit } from "@/lib/shop/wornOutfit";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";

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

   Pictures and CSS only, transforms and opacity: the shadow is made ahead
   (lib/shop/petShadows.ts) and nothing of the 3D is loaded for it.
   ========================================================= */

/** The reward card for the word itself goes first (2.6 s from when the word landed; the family is asked 1.5 s after it). */
const AFTER_MS = 1_200;
const STAYS_MS = 10_000;
const SHRINK_MS = 380;
/** When the shell cracks, ms from when it lands. */
const CRACKS = [1_150, 1_750, 2_300];
const TOLD = "exchange-notes:evolution-told";
/** Where the whole screen is one thing: the capsule waits for the next page. */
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

export default function EvolutionCapsule() {
  const { t, language } = useTranslation();
  const copy = t.family;
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const family = useFamily();
  const outfit = useKeptOutfit();
  const worn = useMemo(() => Object.values(outfit).filter((id): id is string => !!id), [outfit]);
  const evolving = useSyncExternalStore(onEvolving, evolvingNow, nobody);
  const waiting = useMemo(() => ripePets(family, worn).filter(one => one.id !== evolving), [family, worn, evolving]);
  const home = pathname === "/home" || pathname.endsWith("/standard-home-review");
  const away = ELSEWHERE.some(path => pathname === path || pathname.startsWith(path.endsWith("/") ? path : `${path}/`));
  const first = waiting[0] ?? null;
  const key = first ? keyOf(first) : null;

  /* The big one, for `big`; told here at once, and on the device for the next time. */
  const [big, setBig] = useState<string | null>(null);
  const [told, setTold] = useState<readonly string[]>([]);
  const [leaving, setLeaving] = useState(false);
  const [hint, setHint] = useState(false);
  const fresh = waiting.find(one => !told.includes(keyOf(one))) ?? null;
  const freshKey = fresh ? keyOf(fresh) : null;

  useEffect(() => {
    if (!freshKey || away || big || evolving) return;
    let timer = 0;
    const look = () => {
      // Not over something being asked or taught: a moment later.
      if (document.hidden || getCoachStep() < COACH_FINISHED || document.querySelector('[aria-modal="true"]')) { timer = window.setTimeout(look, 3_000); return; }
      setTold(now => [...now, freshKey]);
      // Told on another day: the small one is enough.
      if (toldAlready(freshKey)) return;
      tell(freshKey);
      setLeaving(false);
      setBig(freshKey);
    };
    timer = window.setTimeout(look, AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [freshKey, away, big, evolving]);

  const shown = big ? waiting.find(one => keyOf(one) === big) ?? null : null;
  const shrink = useCallback(() => setLeaving(true), []);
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

  /* On the home the small one says what to do, for a while, each time the reader comes back to it. */
  useEffect(() => {
    if (!home || big || !key) return;
    const show = window.setTimeout(() => setHint(true), 900);
    const hide = window.setTimeout(() => setHint(false), 9_000);
    return () => { window.clearTimeout(show); window.clearTimeout(hide); setHint(false); };
  }, [home, big, key]);

  if (!first || away || evolving || typeof document === "undefined") return null;
  const one = shown ?? first;
  const item = shopItem(one.id);
  if (!item) return null;
  const element = elementOf(one.id) ?? "divine";
  const name = littleName(item, language);
  const call = sentence(fill(copy.ripeCall, { name }));
  const here = worn.includes(one.id) ? copy.ripeHere : copy.ripeHereOff;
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
          <span className={styles.rays} />
          <span className={styles.halo} />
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
          <span className={styles.flash} />
        </span>
        <span className={styles.words} role="status">
          <span className={styles.kind}>{copy.elements[element]} · {copy.stages[one.from]} → {copy.stages[one.stage]}</span>
          <strong>{call}</strong>
          <span>{home ? here : copy.ripeLine}</span>
        </span>
        {!home && <button type="button" className={styles.go} onClick={() => { shrink(); go(); }}>{copy.ripeGo}</button>}
        {home && <button type="button" className={styles.go} onClick={() => { shrink(); go(); }}>{copy.evolveKey}</button>}
        <button type="button" className={styles.close} aria-label={copy.dismiss} onClick={shrink}>
          <X size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </aside>
    ) : (
      <div key="small" className={styles.waits} style={look} data-element={element} data-home={home ? "true" : undefined} data-evolution-capsule="small">
        {home && hint && <span className={styles.hint} role="status"><strong>{call}</strong> {here}</span>}
        <button type="button" className={styles.small} aria-label={home ? `${call} ${here}` : `${call} ${copy.ripeGo}`} onClick={go}>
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
