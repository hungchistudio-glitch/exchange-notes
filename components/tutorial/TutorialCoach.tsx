"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { useInterfaceMode } from "@/contexts/InterfaceModeContext";
import { useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { InterfaceMode } from "@/lib/appPreferences";
import { subscribeToHomeMoments, type HomeMoment } from "@/lib/home/homeMoments";
import {
  COACH_EDITION,
  COACH_FINISHED,
  getCoachSeenEdition,
  getCoachStep,
  getCoachTrack,
  getServerCoachSeenEdition,
  getServerCoachStep,
  getServerCoachTrack,
  setCoachStep,
  subscribeToCoach,
} from "@/lib/home/tutorialCoach";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { subscribeToWordSaved } from "@/lib/pet/wordSaved";

import type { CoachTarget } from "./CoachLight";

import styles from "./TutorialCoach.module.css";

/*
 * The glow round the key, fetched when a step first needs it. Home's tab
 * loads this file, and most readers finished the tour long ago, so the light
 * and its stylesheet stay out of home's static graph
 * (tests/routeImportWeight.test.ts).
 */
const CoachLight = lazy(() => import("./CoachLight"));

/* A page's first-visit tip, once the tour is over: also kept out of home's
   static graph, fetched the first time the coach has nothing else to say. */
const PageTip = lazy(() => import("./PageTip"));

/* The first step's word cards and egg, for whoever is at that step. The
   onboarding's last page fetches them ahead (OnboardingFlow.tsx). */
const CoachWords = lazy(() => import("./CoachWords"));

/* =========================================================
   The tour you do — three steps and a choice (Chi, 2026-12-09: 三步核心;
   seventh edition, 2026-12-28: 導覽第一步直接給字卡)

   Chi asked how much each step of the fifth edition really mattered. Of its
   twelve, three are the app: look a word up, keep it, and review it — the
   loop that makes a kept word stay. The rest (feeding Yumi, the
   microphone, the library, the shop, the games, the switch to Cosmic) were
   a walk of nine more cards and two rests between chapters, and each is
   now said once, where it is first met (PageTip.tsx: 碰到時才提示).

     1. words   — six word cards, kept with a tap each; the third hatches
                  the reader's first egg, a gift (CoachWords.tsx). Before
                  this the tour opened by asking for a word to be thought of
                  and typed, and eight of the first twenty-one accounts
                  never kept one.
     2. ask     — a word of their own, in the search field on Home,
        keep    — and Save on the answer; the sheet goes away on the beat.
     3. review  — one card turned over and graded, on the review page.
     ✓ choose   — two pictures, Standard and Cosmic: a tap starts in that
                  look (結尾讓人自己選). Nobody is switched to Cosmic and
                  back to see it, as the fifth edition did.

   Each step names one thing to do on the screen the reader is looking at,
   lights it, and waits for it to actually happen.

   ── The review card ────────────────────────────────────────────────────

   A review card fills the screen, and its four grades sit at the foot,
   exactly where this card stood: the step asked for a grade and covered
   all four (Chi's tour, 2026-12-09). While a card is up the page marks
   itself `data-coach-tuck`, this card steps away, and the light rings the
   card's own key with the step's few words on it (CoachLight's tag).

   ── What's new, for readers who had finished ───────────────────────────

   Steps marked `since` newer than the edition a reader finished are shown
   to them, and only those (lib/home/tutorialCoach.ts). A reader of the
   fifth edition has nothing new here.

   ── What it leaves alone ───────────────────────────────────────────────

   Anything that is not one of the screens a step names, and the
   mode-switch animation itself.
   ========================================================= */

type StepKey = "words" | "ask" | "keep" | "review" | "choose";

type Step = {
  key: StepKey;
  /** Which of the three it is, in the label: looking a word up and keeping it are one. */
  part?: 1 | 2 | 3;
  /** The screen this step happens on. Absent: it can be said anywhere. */
  route?: string;
  /** The look this step is about. The reader is offered the switch if not. */
  mode?: InterfaceMode;
  /** The events that satisfy it. Absent on the choice. */
  awaits?: ReadonlyArray<HomeMoment | "word-saved">;
  /**
   * The edition this step is new in, or was rewritten in (1 when absent). A
   * reader who finished an earlier edition is shown the steps newer than it,
   * and only those (lib/home/tutorialCoach.ts).
   */
  since?: number;
  /**
   * The key the light rings (CoachLight), as selectors in order of
   * preference: the first with a visible element wins.
   */
  point?: readonly CoachTarget[];
};

/*
 * The targets, by the attributes the screens already carry where they had
 * one, and `data-coach-target` where they did not. While a dialog is open
 * only the targets inside it count (CoachLight.tsx), so a list can name a
 * key on the screen and the same key's place in the dialog over it.
 */
const POINT = {
  /* The egg beside Yumi, once it has its words (family/EggAtHome.tsx). */
  egg: ['[data-coach-target="egg"]'],
  /* The dial's Search key while it is out; the search field when it is not;
     the search sheet's field once it is open. */
  search: [
    '[data-dial-key="search"]',
    '[data-coach-target="search-field"]',
    '[data-coach-target="sheet-search"]',
  ],
  /* Save on the answer; with no answer up, the search, to get one. */
  save: [
    '[data-coach-target="save-word"]',
    '[data-coach-target="search-field"]',
    '[data-coach-target="sheet-search"]',
  ],
  /* The four grades once the card is turned; the key that turns it; on the
     review page before a card is up, the key that starts one. */
  review: [
    "[data-review-grades]",
    '[data-coach-target="review-reveal"]',
    '[data-coach-target="review-start"]',
  ],
} as const;

const STANDARD: InterfaceMode = "standard";
const COSMIC: InterfaceMode = "yumi-cosmic";

export const COACH_STEPS: readonly Step[] = [
  /* In either look: the egg stands beside her in both. With no first egg to
     hatch (a tour seen again), three words kept are the step. */
  {
    key: "words",
    part: 1,
    route: "/home",
    awaits: ["egg-hatched", "words-kept"],
    point: POINT.egg,
  },
  /*
   * A lookup that came back empty still counts as having asked. Waiting here
   * for a real answer would hold the whole tour hostage to Gemini being up;
   * the next step is where it matters, and that step knows how to say so.
   */
  {
    key: "ask",
    part: 2,
    route: "/home",
    mode: STANDARD,
    awaits: ["word-answered", "word-unavailable"],
    point: POINT.search,
  },
  {
    key: "keep",
    part: 2,
    route: "/home",
    mode: STANDARD,
    awaits: ["word-saved"],
    since: 2,
    point: POINT.save,
  },
  /* One card reviewed, in either look: the loop that makes a kept word stay. */
  {
    key: "review",
    part: 3,
    route: "/review",
    awaits: ["review-graded"],
    since: 5,
    point: POINT.review,
  },
  /* Which look to start in, from two pictures of them. */
  { key: "choose" },
];

/**
 * The steps a reader walks: the whole tour, or on the refresh track (`seen`,
 * the edition they had finished) only the steps newer than that.
 */
export function coachStepsFor(seen: number | null): readonly Step[] {
  return seen === null ? COACH_STEPS : COACH_STEPS.filter((step) => (step.since ?? 1) > seen);
}

/** What a reader who finished the last edition is shown, in tour order. */
export const REFRESH_STEPS: readonly Step[] = coachStepsFor(COACH_EDITION - 1);

/** The step after `index`. */
function nextStep(steps: readonly Step[], index: number) {
  const next = index + 1;
  return next >= steps.length ? COACH_FINISHED : next;
}

/**
 * The screens the coach speaks on. Everything else, it steps aside: the
 * choice, which has no screen of its own, is said on these.
 */
const MAIN_SCREENS = new Set(COACH_STEPS.map((step) => step.route).filter(Boolean) as string[]);

/** Long enough to read one word, short enough not to be a wait. */
const DONE_BEAT_MS = 900;

/** The two looks, as they are pictured on the choice (public/tour/). */
const LOOKS: readonly { mode: InterfaceMode; picture: string }[] = [
  { mode: STANDARD, picture: "/tour/look-standard.webp" },
  { mode: COSMIC, picture: "/tour/look-cosmic.webp" },
];

/** The names a step's copy may use, from the app's own dictionary. */
function fill(text: string, t: TranslationDictionary) {
  const names: Record<string, string> = {
    standard: t.settings.interfaceMode.standardTitle,
    cosmic: t.settings.interfaceMode.cosmicTitle,
  };

  return text.replace(/\{(\w+)\}/g, (match, key: string) => names[key] ?? match);
}

export type TutorialCoachProps = {
  pathname: string;
  interfaceMode: InterfaceMode;
  /** The switch animation is running; the card waits it out. */
  switching?: boolean;
  /** The search sheet is open, over the card. */
  searchOpen?: boolean;
  onSetMode: (mode: InterfaceMode) => void;
  onNavigate: (href: string) => void;
  /** Puts the search sheet away. */
  onCloseSearch?: () => void;
};

export default function TutorialCoach({
  pathname,
  interfaceMode,
  switching = false,
  searchOpen = false,
  onSetMode,
  onNavigate,
  onCloseSearch,
}: TutorialCoachProps) {
  const { t } = useTranslation();
  const copy = t.tutorial.coach;

  const stored = useSyncExternalStore(subscribeToCoach, getCoachStep, getServerCoachStep);
  const track = useSyncExternalStore(subscribeToCoach, getCoachTrack, getServerCoachTrack);
  const refreshing = track === "refresh";
  const seen = useSyncExternalStore(
    subscribeToCoach,
    getCoachSeenEdition,
    getServerCoachSeenEdition,
  );
  const steps = useMemo(() => coachStepsFor(refreshing ? seen : null), [refreshing, seen]);

  const index = stored >= 0 && stored < steps.length ? stored : COACH_FINISHED;
  const current = index === COACH_FINISHED ? undefined : steps[index];

  const [satisfied, setSatisfied] = useState(false);

  /* The light keeps off this, and hides while it is hidden. */
  const cardRef = useRef<HTMLDivElement>(null);

  /*
   * Whether the last lookup came back without a meaning.
   *
   * Listened for all the time rather than only while a step waits for it,
   * because the lookup that fails is usually the one that satisfied "ask" —
   * by the time "keep" is on screen, the event that says there is nothing to
   * keep has already happened.
   */
  const [lastLookupEmpty, setLastLookupEmpty] = useState(false);

  useEffect(() => {
    return subscribeToHomeMoments((moment) => {
      if (moment === "word-unavailable") setLastLookupEmpty(true);
      if (moment === "word-answered") setLastLookupEmpty(false);
    });
  }, []);

  /*
   * A returning reader is told what keeping does rather than asked to keep
   * one there and then: there is no answer on their screen to keep from,
   * and they know how to get one.
   */
  const awaiting = refreshing && current?.key === "keep" ? undefined : current?.awaits;
  const onRoute = current?.route ? pathname === current.route : true;
  const wrongMode = Boolean(current?.mode && current.mode !== interfaceMode);

  const advance = useCallback(() => {
    setSatisfied(false);
    setCoachStep(nextStep(steps, index));
  }, [index, steps]);

  /*
   * Watching the screen rather than the reader's patience.
   *
   * Both stores are listened to at once because "the reader kept a word" is
   * announced by the vocabulary side and the rest by the home side, and
   * which module owns an event is not something this component should make
   * the reader care about.
   */
  useEffect(() => {
    if (!awaiting) return;

    let cancelled = false;

    const satisfy = () => {
      if (cancelled) return;
      setSatisfied(true);
    };

    const stopMoments = subscribeToHomeMoments((moment) => {
      if (awaiting.includes(moment)) satisfy();
    });

    const stopSaves = awaiting.includes("word-saved")
      ? subscribeToWordSaved(({ duplicate }) => {
          /* A word they already had is not a word they just kept, and
             telling them "good" for it would be the tour lying to make
             itself progress. */
          if (!duplicate) satisfy();
        })
      : () => {};

    return () => {
      cancelled = true;
      stopMoments();
      stopSaves();
    };
  }, [awaiting]);

  const done = satisfied;

  /*
   * The beat between doing it and being asked for the next thing.
   *
   * A word kept in the search sheet puts the sheet away at the end of it:
   * the next step is somewhere else, and the sheet covers Home.
   */
  const closeSheet = done && current?.key === "keep" && searchOpen;

  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => {
      if (closeSheet) onCloseSearch?.();
      advance();
    }, DONE_BEAT_MS);
    return () => window.clearTimeout(timer);
  }, [advance, closeSheet, done, onCloseSearch]);

  /* The tour is over (or was skipped): a page's own one-time tip. */
  if (!current) {
    return (
      <Suspense fallback={null}>
        <PageTip
          pathname={pathname}
          interfaceMode={interfaceMode}
          hidden={switching || searchOpen}
        />
      </Suspense>
    );
  }

  /* A conversation, a note, a drill: not a place to stand a card. */
  if (!MAIN_SCREENS.has(pathname)) return null;

  /* The deck waking up, or standing down, is the thing to watch. */
  if (switching) return null;

  /* What's new waits for Standard rather than asking for a change of look. */
  if (refreshing && wrongMode) return null;

  const stepCopy = copy.steps[current.key];
  const choosing = current.key === "choose";

  /* The choice is the end of the tour, not a step of it. What's new is
     counted card by card; the tour in its three parts. */
  const counted = steps.filter((step) => step.key !== "choose");
  const label = choosing
    ? copy.allDone
    : refreshing
      ? copy.whatsNew
          .replace("{current}", String(counted.indexOf(current) + 1))
          .replace("{total}", String(counted.length))
      : copy.label.replace("{current}", String(current.part ?? 1)).replace("{total}", "3");

  /*
   * The keep step, when there is nothing to keep.
   *
   * Save is disabled on a card without a meaning, so a step waiting for a
   * save would wait forever — which is exactly where a new reader in Taiwan
   * was left on 2026-09-25, looking at step 3 of 7 with no way forward but
   * Skip. Say what happened, and let them either try another word or move on.
   */
  const keepBlocked =
    current.key === "keep" &&
    Boolean(awaiting) &&
    lastLookupEmpty &&
    !done &&
    onRoute &&
    !wrongMode;

  const body = done
    ? copy.done
    : wrongMode
      ? copy.needsStandard
      : keepBlocked
        ? copy.unavailable
        : stepCopy.body.replace("{count}", "3");

  /* The word cards, where they are the step: the card's own lines are theirs. */
  const cards = current.key === "words" && !done && onRoute;

  const door =
    !wrongMode && !onRoute && current.route
      ? {
          href: current.route,
          label: "action" in stepCopy && current.route !== "/home" ? stepCopy.action : copy.backHome,
        }
      : null;

  /* On Home every step stands at the foot, and stays there (Chi,
     2026-11-13: a card that moves reads as a fault); the ask step also
     stays readable with the dial out. Everywhere else it sits above the
     dock, clear of each screen's own header and back button. Cosmic's Home
     keeps it at the top: its foot is the core. Not the word cards, which
     covered Yumi there, whose egg they are about, nor the card after them,
     which only asks for Standard, where it goes on at the foot. On top is
     also the review step on
     the review page: the key that starts a review is the page's middle,
     and on a short phone the card above the dock covered its foot and put
     its light out (2026-12-09); the header has nothing the step needs. */
  const placement =
    (pathname === "/home" && interfaceMode === COSMIC && current.key !== "words" && !wrongMode) ||
    (pathname === "/review" && current.key === "review")
      ? ""
      : pathname !== "/home"
        ? ` ${styles.docked}`
        : current.key === "ask"
          ? ` ${styles.foot} ${styles.dialStep}`
          : ` ${styles.foot}`;

  const finish = (mode: InterfaceMode) => {
    setCoachStep(COACH_FINISHED);
    if (mode !== interfaceMode) onSetMode(mode);
    if (pathname !== "/home") onNavigate("/home");
  };

  let keys;

  if (done) {
    keys = null;
  } else if (wrongMode) {
    keys = (
      <button type="button" className={styles.next} onClick={() => onSetMode(STANDARD)}>
        {fill(copy.toStandard, t)}
      </button>
    );
  } else if (door) {
    /* Following the door does not advance: the step is done on the screen
       it names, and arriving there is what shows it. */
    keys = (
      <Link href={door.href} className={styles.door}>
        {door.label}
      </Link>
    );
  } else if (choosing) {
    keys = null;
  } else if (awaiting && !keepBlocked) {
    /*
     * A waiting step has no "Next", only "Skip this step".
     *
     * "Next" would read as the way on, and make every instruction optional.
     * But a step can be impossible right now — a lookup that will not come,
     * no card due — so a quieter key passes the one step; Skip still ends
     * the tour.
     */
    keys = (
      <>
        {cards ? null : (
          <span className={styles.waiting} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        <button type="button" className={styles.skipStep} onClick={advance}>
          {copy.skipStep}
        </button>
      </>
    );
  } else {
    keys = (
      <button type="button" className={styles.next} onClick={advance}>
        {copy.next}
      </button>
    );
  }

  /*
   * The light, while there is something to press and the reader can press it
   * here: not on the wrong screen or look, and not on a keep step with
   * nothing to keep. It stays through the "Good." beat, to flash its
   * confirmation and let go.
   *
   * Its tag, for when the card is out of the way (a dialog over it, or a
   * review card it stepped aside for), says the step's gist, then "Good."
   * on the beat.
   */
  const pointAt =
    current.point && onRoute && !wrongMode && !keepBlocked ? current.point : null;
  const tag = done ? copy.done : "tag" in stepCopy ? stepCopy.tag : undefined;

  return (
    <>
      <aside
        className={`${styles.coach}${placement}`}
        /* Announced as a live region rather than as a dialog: it interrupts
           nothing, takes no focus, and the reader is meant to keep using the
           screen while it is up. */
        role="status"
        aria-live="polite"
      >
        {/*
          Marked for the home screen's two other layers: the cookies float
          around it rather than under it (data-yumi-protected), and Yumi's
          answer position keeps clear of its bottom edge (data-coach-card).
        */}
        <div
          ref={cardRef}
          className={styles.card}
          data-coach-card=""
          data-coach-step={current.key}
          data-coach-done={done ? "" : undefined}
          data-yumi-protected=""
        >
          {cards ? (
            /* What it will say, at about its size, while it is fetched. */
            <Suspense
              fallback={
                <div className={styles.wordsRoom}>
                  <p className={styles.label}>{label}</p>
                  <p className={styles.body}>{body}</p>
                </div>
              }
            >
              <CoachWords label={label} />
            </Suspense>
          ) : (
            <>
              <p className={styles.label}>{label}</p>

              <p className={styles.body}>{fill(body, t)}</p>
            </>
          )}

          {choosing && !wrongMode && !door ? (
            <div className={styles.looks}>
              {LOOKS.map((look) => (
                <button
                  key={look.mode}
                  type="button"
                  className={styles.look}
                  data-look={look.mode === COSMIC ? "cosmic" : "standard"}
                  data-current={look.mode === interfaceMode ? "" : undefined}
                  onClick={() => finish(look.mode)}
                  /* The picture is named by the look alone; the key says
                     what a tap does. */
                  aria-label={fill(look.mode === COSMIC ? copy.useCosmic : copy.useStandard, t)}
                >
                  <Image
                    src={look.picture}
                    alt=""
                    width={240}
                    height={240}
                    unoptimized
                    className={styles.lookPicture}
                  />
                  <span className={styles.lookName}>
                    {look.mode === COSMIC
                      ? t.settings.interfaceMode.cosmicTitle
                      : t.settings.interfaceMode.standardTitle}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {keys || !choosing ? (
            <div className={styles.keys}>
              {keys}

              {choosing ? null : (
                <button
                  type="button"
                  className={styles.skip}
                  onClick={() => setCoachStep(COACH_FINISHED)}
                >
                  {copy.skip}
                </button>
              )}
            </div>
          ) : null}
        </div>
      </aside>

      {/* Beside the card rather than in it: the card's stacking context would
          keep the light under anything a screen layers above it. */}
      {pointAt ? (
        <Suspense fallback={null}>
          <CoachLight targets={pointAt} avoid={cardRef} done={done} tag={tag} />
        </Suspense>
      ) : null}
    </>
  );
}

/**
 * The coach as the protected layout mounts it: told where the reader is,
 * which look they are in, and given the two things it may do about either —
 * so the component itself stays a pure function of its props and its tests
 * need neither a router nor a provider.
 */
export function AppTutorialCoach() {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const { interfaceMode, setInterfaceMode, modeTransition } = useInterfaceMode();
  const { open: searchOpen, closeSearch } = useLexiconSearchSheet();

  const navigate = useCallback((href: string) => router.push(href), [router]);

  /* On Home, a switch the tour makes is the same crossing the switch makes
     (Chi, 2026-10-09: "統一新過場"); elsewhere it is Settings' sequence. */
  const setMode = useCallback(
    (mode: InterfaceMode) =>
      setInterfaceMode(mode, pathname === "/home" ? { home: true } : undefined),
    [pathname, setInterfaceMode],
  );

  return (
    <TutorialCoach
      pathname={pathname}
      interfaceMode={interfaceMode}
      switching={modeTransition !== null}
      searchOpen={searchOpen}
      onSetMode={setMode}
      onNavigate={navigate}
      onCloseSearch={closeSearch}
    />
  );
}
