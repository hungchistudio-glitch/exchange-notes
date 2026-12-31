"use client";

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import type { InterfaceMode } from "@/lib/appPreferences";
import { subscribeToHomeMoments } from "@/lib/home/homeMoments";
import {
  getCoachArmedEdition,
  getServerCoachArmedEdition,
  setShownTip,
  subscribeToCoach,
} from "@/lib/home/tutorialCoach";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { insideIphoneApp } from "@/lib/pocket/device";
import { eggNeeds } from "@/lib/shop/companionCollection";
import { useFamily } from "@/lib/shop/family";

import type { CoachTarget } from "./CoachLight";
import styles from "./TutorialCoach.module.css";

const CoachLight = lazy(() => import("./CoachLight"));
const CoachWords = lazy(() => import("./CoachWords"));

/* =========================================================
   A one-time tip, said where a thing is first met

   Chi, 2026-12-01 (教學應該重做 · 三章精簡): what the old tour walked
   through page by page — the dial, the halo, the Lab, Messages, Notes,
   Discover, Settings — is said here instead, once, the first time the
   reader opens that page after the tour is over or skipped.

   Chi, 2026-12-09 (三步核心 · 碰到時才提示): the tour is now three steps,
   and what the fifth edition still walked through — feeding Yumi, the
   microphone, the library, the shop and the games — joined these. Those
   five (`newcomer`) are for readers who started the tour at the sixth
   edition or later: anyone who took an earlier one was walked through them
   already. A tip can wait for its thing to be on the screen (`present`:
   the feed tip, for a capsule to feed) and light it (`point`).

   Chi, 2026-12-28 (沒拿過蛋的舊帳號也補送): a reader whose tour was over
   before first eggs were given finds theirs on Home (`egg`), with the
   tour's own word cards to hatch it. It comes before everything else, stays
   until the egg is opened or put off, and is the one tip that is not only a
   line and a key.

   One small card, one key to put it away, nothing waited for. One tip a
   visit: a page with two says the second the next time it is opened (Chi:
   一次只出現一個).

   Per device, like the tour (lib/home/tutorialCoach.ts).
   ========================================================= */

type LineKey = keyof Pick<
  TranslationDictionary["tutorial"]["coach"]["steps"],
  | "meet"
  | "feed"
  | "voice"
  | "library"
  | "halo"
  | "shop"
  | "games"
  | "pronunciation"
  | "share"
  | "notes"
  | "discover"
  | "settings"
  | "readings"
  | "pocket"
>;
type TipKey = "egg" | LineKey;

type Tip = {
  key: TipKey;
  route: string;
  /** Only in this look: the tip names something only it has. */
  mode?: InterfaceMode;
  /** Only inside the iPhone app. */
  iphoneApp?: boolean;
  /** Only for a reader who started the tour at the sixth edition or later. */
  newcomer?: boolean;
  /** Only while the reader's first egg waits for its words, or to be opened. */
  firstEgg?: boolean;
  /** Said only once something matching this is on the page. */
  present?: string;
  /** What it names, lit while it is up (CoachLight). */
  point?: readonly CoachTarget[];
};

/** The edition whose readers are told the `newcomer` tips. */
const NEWCOMER_EDITION = 6;

/** In order: on a page with two, the second waits for the next visit. */
export const PAGE_TIPS: readonly Tip[] = [
  { key: "egg", route: "/home", firstEgg: true, point: ['[data-coach-target="egg"]'] },
  { key: "meet", route: "/home", mode: "standard" },
  {
    key: "feed",
    route: "/home",
    mode: "standard",
    newcomer: true,
    present: "[data-floating-cookie]",
    /* The keys of what she asks, once a capsule is at her mouth (only a
       dialog's own targets count then), else the capsule the nudge leans. */
    point: [
      '[data-coach-target="feed-yumi"]',
      '[data-floating-cookie][data-hint="feed"]',
      "[data-floating-cookie]",
    ],
  },
  /* The same words on the bridge, once, for whoever has not had them: it had
     nothing to feed her until 2026-12-30 (components/cosmic/DeckCapsules.tsx). */
  {
    key: "feed",
    route: "/home",
    mode: "yumi-cosmic",
    present: "[data-yumi-cookie]",
    point: ['[data-coach-target="feed-yumi"]', "[data-yumi-cookie]"],
  },
  { key: "voice", route: "/home", newcomer: true, point: ['[data-coach-target="voice-key"]'] },
  { key: "pocket", route: "/home", iphoneApp: true },
  {
    key: "library",
    route: "/vocabulary",
    newcomer: true,
    point: ['[data-coach-target="daily-focus"]'],
  },
  { key: "halo", route: "/vocabulary", mode: "standard" },
  { key: "shop", route: "/shop", newcomer: true, point: ['[data-coach-target="shop-item"]'] },
  { key: "games", route: "/games", newcomer: true },
  { key: "pronunciation", route: "/pronunciation" },
  { key: "share", route: "/messages" },
  { key: "notes", route: "/notes" },
  { key: "discover", route: "/discover" },
  { key: "settings", route: "/profile" },
  { key: "readings", route: "/profile" },
];

const SEEN_KEY = "yumi-tips-seen";

let seenCache: readonly string[] | null = null;
const listeners = new Set<() => void>();

function readSeen(): readonly string[] {
  if (seenCache) return seenCache;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
    seenCache = Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    /* Blocked storage: every tip counts as seen, rather than one that never goes away. */
    seenCache = PAGE_TIPS.map((tip) => tip.key);
  }
  return seenCache;
}

const ALL: readonly string[] = PAGE_TIPS.map((tip) => tip.key);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function markTipSeen(key: string) {
  const next = [...readSeen().filter((seen) => seen !== key), key];
  seenCache = next;
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {
    /* Gone for this page's life, which is the most it can be. */
  }
  for (const listener of listeners) listener();
}

/** Tests only. */
export function resetTipsForTests() {
  seenCache = null;
}

const subscribeNothing = () => () => {};

/**
 * Whether something matching `selector` is on the page, as it comes and
 * goes. Watches the page only while asked to (a tip is waiting on it).
 */
function usePresent(selector: string | undefined) {
  const watch = useCallback(
    (notify: () => void) => {
      if (!selector) return () => {};
      const observer = new MutationObserver(notify);
      observer.observe(document.body, { childList: true, subtree: true });
      return () => observer.disconnect();
    },
    [selector],
  );
  return useSyncExternalStore(
    watch,
    () => (selector ? document.querySelector(selector) !== null : false),
    () => false,
  );
}

export default function PageTip({
  pathname,
  interfaceMode,
  hidden = false,
}: {
  pathname: string;
  interfaceMode: InterfaceMode;
  /** Something stands over the page (a mode switch, the search sheet). */
  hidden?: boolean;
}) {
  const { t } = useTranslation();
  const copy = t.tutorial.coach;
  /* The server has no storage: it says every tip was seen, so nothing flashes. */
  const seen = useSyncExternalStore(subscribe, readSeen, () => ALL);
  const iphoneApp = useSyncExternalStore(subscribeNothing, insideIphoneApp, () => false);
  const armed = useSyncExternalStore(
    subscribeToCoach,
    getCoachArmedEdition,
    getServerCoachArmedEdition,
  );
  const cardRef = useRef<HTMLDivElement>(null);
  /* Only once the account has answered: none known of is not none. */
  const { egg, told } = useFamily();
  const firstEgg = told && egg?.needed === eggNeeds(0);

  /* A tip put away on this visit: the page is left alone until the next. */
  const [quietOn, setQuietOn] = useState<string | null>(null);
  /* The egg is enough for one visit: nothing comes up after it, not even
     under the reveal of who was in it, when it is gone and not yet seen. */
  const [eggOn, setEggOn] = useState<string | null>(null);
  const [visit, setVisit] = useState(pathname);
  if (visit !== pathname) {
    setVisit(pathname);
    setQuietOn(null);
    setEggOn(null);
  }

  /* Opened: what the tip was for. */
  useEffect(
    () =>
      subscribeToHomeMoments((moment) => {
        if (moment === "egg-hatched") markTipSeen("egg");
      }),
    [],
  );
  const candidates = PAGE_TIPS.filter(
    (candidate) =>
      candidate.route === pathname &&
      (!candidate.mode || candidate.mode === interfaceMode) &&
      (!candidate.iphoneApp || iphoneApp) &&
      (!candidate.newcomer || armed >= NEWCOMER_EDITION) &&
      (!candidate.firstEgg || firstEgg) &&
      (candidate.firstEgg || eggOn !== pathname) &&
      !seen.includes(candidate.key),
  );
  /* The one tip on this page that waits for something, watched while it is
     next in line; a tip after it is said in the meantime. */
  const waitingFor = candidates.find((candidate) => candidate.present)?.present;
  const present = usePresent(waitingFor);
  const tip =
    hidden || quietOn === pathname
      ? undefined
      : candidates.find((candidate) => !candidate.present || present);

  if (tip?.firstEgg && eggOn !== pathname) setEggOn(pathname);

  const shown = tip?.key ?? null;
  useEffect(() => {
    setShownTip(shown);
    return () => setShownTip(null);
  }, [shown]);

  if (!tip) return null;

  const putAway = () => {
    markTipSeen(tip.key);
    setQuietOn(pathname);
  };
  const stepCopy = tip.key === "egg" ? null : copy.steps[tip.key];
  const tasks = tip.key === "meet" ? Object.values(copy.steps.meet.tasks) : null;
  /* Where the tour's own card stands on each page: the foot of Home, the
     top of Cosmic's Home (whose foot is the core; the egg's word cards
     leave Yumi in view) and of the shop (whose own bar is where the dock
     would be), above the dock elsewhere. */
  const placement =
    pathname === "/shop" || (pathname === "/home" && interfaceMode === "yumi-cosmic" && tip.key !== "egg")
      ? ""
      : pathname === "/home"
        ? ` ${styles.foot}`
        : ` ${styles.docked}`;

  return (
    <>
      <aside className={`${styles.coach}${placement}`} role="status" aria-live="polite">
        <div
          ref={cardRef}
          className={styles.card}
          data-coach-card=""
          data-page-tip={tip.key}
          data-yumi-protected=""
        >
          {stepCopy ? (
            <p className={styles.body}>{stepCopy.body}</p>
          ) : (
            <Suspense fallback={<div className={styles.wordsRoom} />}>
              <CoachWords
                keys={
                  <button type="button" className={styles.skipStep} onClick={putAway}>
                    {copy.steps.words.later}
                  </button>
                }
              />
            </Suspense>
          )}
          {tasks ? (
            <ol className={styles.tasks}>
              {tasks.map((task, at) => (
                <li key={task} data-state="later">
                  <span className={styles.tick} aria-hidden="true">
                    {at + 1}
                  </span>
                  <span>{task}</span>
                </li>
              ))}
            </ol>
          ) : null}
          {stepCopy ? (
            <div className={styles.keys}>
              <button type="button" className={styles.next} onClick={putAway}>
                {copy.tipDismiss}
              </button>
            </div>
          ) : null}
        </div>
      </aside>

      {tip.point ? (
        <Suspense fallback={null}>
          <CoachLight targets={tip.point} avoid={cardRef} />
        </Suspense>
      ) : null}
    </>
  );
}
