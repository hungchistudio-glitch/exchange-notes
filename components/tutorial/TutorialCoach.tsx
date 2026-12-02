"use client";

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
import {
  returnHomeFromSearch,
  subscribeToHomeMoments,
  type HomeMoment,
} from "@/lib/home/homeMoments";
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
  setCoachBreak,
  getCoachBreak,
  getServerCoachBreak,
  subscribeToCoach,
} from "@/lib/home/tutorialCoach";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { subscribeToWordSaved } from "@/lib/pet/wordSaved";
import { insideIphoneApp } from "@/lib/pocket/device";

import type { CoachTarget } from "./CoachLight";
import HtmlMarker from "@/components/foundation/HtmlMarker";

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

/* =========================================================
   The tour you do — in three chapters (fifth edition, Chi, 2026-12-01:
   教學應該重做 · 三章精簡)

   The old one was seven pages of description, and the page about navigation
   described a dock that no longer exists. This one asks: each step names one
   thing to do on the screen the reader is already looking at, and waits for
   that thing to actually happen.

     1. Home            — straight from the search field (no dial first):
                          look a word up, keep it, feed Yumi, and end the
                          chapter by saying a word into the microphone.
     2. Coming back     — the library's Daily Focus, then one card reviewed.
     3. Extras          — optional: the shop, the games, the other look,
                          and which look to start in.

   Everything the earlier editions walked through page by page (the dial,
   the halo, the Lab, Messages, Notes, Discover, Settings, the readings, the
   pocket lookup) is now that page's own first-visit tip, shown once after
   the tour is over or skipped (PageTip.tsx).

   Chapters rather than one count, because sixteen steps in a row is a tour
   people skip at step four. "Chapter 2 · 3/7" is a short thing to finish;
   "7 of 16" is not.

   ── One word, two things ───────────────────────────────────────────────

   A saved word earns two different cookies, and the tour says so at the
   moment it happens (Chi, 2026-10-18: "一個字，兩種用途"). One is on Home,
   with the word's first letter on it, for feeding Yumi. The other is an
   energy cookie in the shop's wallet. Feeding her never spends the wallet,
   which is what the old copy left a reader to guess.

   ── What's new, for readers who had finished ───────────────────────────

   Steps marked `refresh` are the ones the current edition added
   (lib/home/tutorialCoach.ts). A reader who finished an earlier edition gets
   only those, labelled as new, and only in Standard: the refresh track keeps
   quiet in Cosmic rather than asking someone to change looks for it.

   ── Dialogs over the screen ────────────────────────────────────────────

   Some steps are done in a dialog that stands above the card: the dial's
   Search key opens the search as a full-screen sheet, and a tapped cookie
   opens its card. So a step's targets name the keys in those dialogs too,
   and while one is open the light lights the key inside it, from over it,
   with a short tag saying what the card would (Chi, 2026-10-18: "這裡教學
   應該要亮 save to vocabulary 燈", "feed yumi 應該要亮底光"; CoachLight.tsx).
   A word saved in the sheet closes it after the "Good." beat, so feeding
   follows on Home. A reader who closes it without saving finds Home's
   search lit.

   ── What it leaves alone ───────────────────────────────────────────────

   Anything that is not one of the main screens a step names, and the mode-switch
   animation itself: a card over a message composer, or over the deck
   waking up, is in the way of the very thing it wants the reader to see.
   ========================================================= */

type Chapter = "home" | "review" | "extras";

type StepKey =
  | "meet"
  | "ask"
  | "keep"
  | "feed"
  | "voice"
  | "library"
  | "halo"
  | "review"
  | "pronunciation"
  | "share"
  | "notes"
  | "discover"
  | "settings"
  | "readings"
  | "pocket"
  | "cookies"
  | "tryOn"
  | "games"
  | "modeSwitch"
  | "deck"
  | "choose";

type MeetTask = keyof TranslationDictionary["tutorial"]["coach"]["steps"]["meet"]["tasks"];

type Step = {
  key: StepKey;
  chapter: Chapter;
  /** The screen this step happens on. Absent: it can be said anywhere. */
  route?: string;
  /** The look this step is about. The reader is offered the switch if not. */
  mode?: InterfaceMode;
  /** The events that satisfy it. Absent on the steps that only show. */
  awaits?: ReadonlyArray<HomeMoment | "word-saved">;
  /** Take the reader to `route` without asking — used right after a switch. */
  autoGo?: boolean;
  /**
   * The screen whose opening does this step: the key it lights leads there,
   * and a reader who is already there — however they got there — has done
   * it.
   */
  enters?: string;
  /**
   * The edition this step is new in, or was rewritten in (1 when absent). A
   * reader who finished an earlier edition is shown the steps newer than it,
   * and only those (lib/home/tutorialCoach.ts).
   */
  since?: number;
  /** Only inside the iPhone app: it is about the phone's own Home Screen. */
  iphoneApp?: boolean;
  /**
   * A step of several small moves, ticked off one by one as each happens
   * (Chi, 2026-11-13, from a first reader who could not tell what the
   * opening card wanted of him). Each names the moment that ticks it and the
   * line of the step's `tasks` copy it ticks; a later moment ticks the
   * earlier lines too, since it could not have happened without them.
   */
  checklist?: readonly { moment: HomeMoment; task: MeetTask }[];
  /**
   * The key the LED glow rings (CoachLight), as selectors in
   * order of preference: the first with a visible element wins. Absent on
   * steps that only show.
   */
  point?: readonly CoachTarget[];
};

/*
 * The targets, by the attributes the screens already carry where they had
 * one, and `data-coach-target` where they did not. While a dialog is open
 * only the targets inside it count (CoachLight.tsx), so a list can name a
 * key on the screen and the same key's place in the dialog over it.
 */
/* Where she stands, not what draws her: hidden once the WebGL scene is live. */
const YUMI = { selector: "[data-yumi-figure]", anchor: true } as const;
const POINT = {
  /* The key under the gold mark while the dial is out; her, to open it. */
  dial: ['[data-dial-item][data-selected="true"]', YUMI],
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
  /* The cookie Home is already nudging, else any cookie; "Feed Yumi" once a
     cookie's card is open over them. */
  cookie: [
    '[data-floating-cookie][data-hint="feed"]',
    "[data-floating-cookie]",
    '[data-coach-target="feed-yumi"]',
  ],
  /* The bag and the switch's track, not their buttons: both buttons are
     bigger than what they draw, for the finger, and the light belongs round
     the shape the reader can see. */
  shopKey: ["[data-home-shop-key] > svg", "[data-home-shop-key]"],
  item: ['[data-coach-target="shop-item"]'],
  modeSwitch: ["[data-home-mode-portal] > span", "[data-home-mode-portal]"],
  omni: ['[data-coach-target="cosmic-omni"]'],
  /* The home field's microphone; the field itself if it has none here. */
  voice: ['[data-coach-target="voice-key"]', '[data-coach-target="search-field"]'],
  focus: ['[data-coach-target="daily-focus"]'],
  /* The library's Yumi, whose tap opens her halo. */
  halo: ['[data-coach-target="vocabulary-yumi"]'],
  /* The games key beside the shop's, by what it draws, as the bag's is. */
  gamesKey: ["[data-home-hangyumi-key] > svg", "[data-home-hangyumi-key]"],
  /* The Cosmic home's orbit key, where its six features fold away (Chi,
     2026-11-12); the search under Yumi if the key is not there. */
  orbit: ['[data-coach-target="cosmic-orbit-key"]', '[data-coach-target="cosmic-omni"]'],
} as const;

const STANDARD: InterfaceMode = "standard";
const COSMIC: InterfaceMode = "yumi-cosmic";

/*
 * One point each (Chi, 2026-10-18: "更簡潔重點帶過"): sixteen steps then,
 * twenty in the third edition (2026-11-13), twenty-one since the fourth
 * (2026-11-16), the iPhone's one only in the iPhone app. What
 * used to be separate steps is said together where it happens together:
 * opening the dial and turning it; saving a word and what it earns; trying
 * a piece on, buying, and the balance; the whole of the deck in one card.
 * The page walk stays one screen at a time, in a line each.
 */
export const COACH_STEPS: readonly Step[] = [
  /*
   * The fifth edition (Chi, 2026-12-01: 教學應該重做 — 三章精簡, 直接從搜尋列
   * 開始, 以語音查字作為第一章結尾). The tour teaches the loop the app is
   * for, in the order it is lived, and leaves the rest to the page it
   * belongs to (first-visit tips, PageTips below):
   *
   *   1. Home   — look a word up in the field already on the screen, keep
   *               it, feed her its capsule, and end on saying a word instead
   *               of typing it.
   *   2. Review — today's Daily Focus in the library, and one card reviewed:
   *               the reason to come back tomorrow.
   *   3. Extras — the shop, the games and the other look; worth a look, not
   *               needed to learn, said so on the rest card before it.
   *
   * The dial, the library's halo, the Lab, Messages, Notes, Discover and
   * Settings were a walk of nine cards that asked nothing of the reader:
   * each is now a one-line tip the first time its page is opened.
   */

  /*
   * A lookup that came back empty still counts as having asked. Waiting here
   * for a real answer would hold the whole tour hostage to Gemini being up;
   * the next step is where it matters, and that step knows how to say so.
   */
  {
    key: "ask",
    chapter: "home",
    route: "/home",
    mode: STANDARD,
    awaits: ["word-answered", "word-unavailable"],
    point: POINT.search,
  },
  /* Saving, and the two things a new word earns (one word, two uses). */
  {
    key: "keep",
    chapter: "home",
    route: "/home",
    mode: STANDARD,
    awaits: ["word-saved"],
    since: 2,
    point: POINT.save,
  },
  {
    key: "feed",
    chapter: "home",
    route: "/home",
    mode: STANDARD,
    awaits: ["word-fed"],
    point: POINT.cookie,
  },
  /*
   * The chapter ends on saying a word instead of typing it (Chi,
   * 2026-12-01): the microphone in the same field, and the sea that rises
   * with the voice. Done, now, rather than shown — with the step's own skip
   * for anyone who cannot speak to their phone where they are.
   */
  {
    key: "voice",
    chapter: "home",
    route: "/home",
    mode: STANDARD,
    awaits: ["word-spoken"],
    since: 5,
    point: POINT.voice,
  },

  /* The library, lighting its Daily Focus: a cell for each word due today. */
  {
    key: "library",
    chapter: "review",
    route: "/vocabulary",
    mode: STANDARD,
    since: 3,
    point: POINT.focus,
  },
  /* One card reviewed: the loop that makes a kept word stay. */
  {
    key: "review",
    chapter: "review",
    route: "/review",
    mode: STANDARD,
    awaits: ["review-graded"],
    since: 5,
  },

  /*
   * The extras, which the rest before them says are optional. The shop:
   * where capsules come from is said on Home, with the shop key lit, and
   * the reader goes in by it; then they try something on and are told in
   * the same breath how buying works, rather than made to spend.
   */
  {
    key: "cookies",
    chapter: "extras",
    route: "/home",
    mode: STANDARD,
    since: 2,
    point: POINT.shopKey,
    enters: "/shop",
  },
  {
    key: "tryOn",
    chapter: "extras",
    route: "/shop",
    mode: STANDARD,
    awaits: ["shop-tried"],
    point: POINT.item,
  },
  /* The games, behind the key beside the shop's. Going in is the step. */
  {
    key: "games",
    chapter: "extras",
    route: "/home",
    mode: STANDARD,
    since: 3,
    point: POINT.gamesKey,
    enters: "/games",
  },
  /* The other look: the reader makes the switch with the real control. */
  { key: "modeSwitch", chapter: "extras", route: "/home", point: POINT.modeSwitch },
  {
    key: "deck",
    chapter: "extras",
    route: "/home",
    mode: COSMIC,
    autoGo: true,
    point: POINT.orbit,
  },
  { key: "choose", chapter: "extras" },
];

const CHAPTER_NUMBER: Record<Chapter, number> = { home: 1, review: 2, extras: 3 };

/**
 * The steps a reader walks: the whole tour, or on the refresh track (`seen`,
 * the edition they had finished) only the steps newer than that.
 *
 * The iPhone's step stays in the list everywhere, so a stored step number
 * means the same step in the app and in a browser; outside the app it is
 * passed over on the way (`nextStep`) and left out of the count (`counted`).
 */
export function coachStepsFor(seen: number | null): readonly Step[] {
  return seen === null ? COACH_STEPS : COACH_STEPS.filter((step) => (step.since ?? 1) > seen);
}

/** What a reader who finished the last edition is shown, in tour order. */
export const REFRESH_STEPS: readonly Step[] = coachStepsFor(COACH_EDITION - 1);

/** The step after `index`, past the iPhone's step anywhere but the iPhone app. */
function nextStep(steps: readonly Step[], index: number) {
  let next = index + 1;
  while (steps[next]?.iphoneApp && !insideIphoneApp()) next += 1;
  return next >= steps.length ? COACH_FINISHED : next;
}

/** The steps a reader is shown a count of, here. */
function counted(steps: readonly Step[], iphoneApp: boolean) {
  return iphoneApp ? steps : steps.filter((step) => !step.iphoneApp);
}

/**
 * The screens the coach speaks on. Everything else, it steps aside. A step
 * done by going somewhere counts its destination, so the next step can show
 * the way back from it.
 */
const MAIN_SCREENS = new Set(
  COACH_STEPS.flatMap((step) => [step.route, step.enters]).filter(Boolean) as string[],
);

const subscribeNothing = () => () => {};

/** Long enough to read one word, short enough not to be a wait. */
const DONE_BEAT_MS = 900;

/** After the keep step's "good", before the answer is put away. */
const FEED_CLEAR_MS = 1_200;

/**
 * Every name the chapter-three copy may use, from the app's own dictionary,
 * so the tour calls a thing exactly what the screen in front of the reader
 * calls it — including after someone renames a room.
 */
function fill(text: string, t: TranslationDictionary) {
  const names: Record<string, string> = {
    standard: t.settings.interfaceMode.standardTitle,
    cosmic: t.settings.interfaceMode.cosmicTitle,
    omni: t.cosmic.omni.label,
    lexicon: t.cosmic.rooms.lexicon.name,
    mission: t.cosmic.rooms.mission.name,
    scanner: t.cosmic.rooms.scanner.name,
    comms: t.cosmic.rooms.comms.name,
    earth: t.cosmic.rooms.earth.name,
    memory: t.cosmic.rooms.memory.name,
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

  const stored = useSyncExternalStore(
    subscribeToCoach,
    getCoachStep,
    getServerCoachStep,
  );
  const track = useSyncExternalStore(
    subscribeToCoach,
    getCoachTrack,
    getServerCoachTrack,
  );
  const refreshing = track === "refresh";
  const seen = useSyncExternalStore(
    subscribeToCoach,
    getCoachSeenEdition,
    getServerCoachSeenEdition,
  );
  const pause = useSyncExternalStore(subscribeToCoach, getCoachBreak, getServerCoachBreak);
  /* Between chapters nothing is asked of the reader: no step waits, routes
     or counts as done until they choose to go on. */
  const resting = pause !== null && !refreshing;
  const iphoneApp = useSyncExternalStore(subscribeNothing, insideIphoneApp, () => false);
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
   * How many of a checklist step's lines are ticked, kept with the step it
   * was counted on so that moving to another step starts it at none without
   * an effect to reset it.
   */
  const [ticked, setTicked] = useState({ step: -1, count: 0 });
  const checklist = current?.checklist;

  useEffect(() => {
    if (!checklist) return;
    return subscribeToHomeMoments((moment) => {
      const at = checklist.findIndex((item) => item.moment === moment);
      if (at < 0) return;
      setTicked((previous) => ({
        step: index,
        count: Math.max(previous.step === index ? previous.count : 0, at + 1),
      }));
    });
  }, [checklist, index]);

  /*
   * A returning reader is told what a kept word earns rather than asked to
   * keep one there and then: there is no answer on their screen to keep
   * from, and they know how to get one.
   */
  const awaiting =
    resting || (refreshing && current?.key === "keep") ? undefined : current?.awaits;
  const onRoute = current?.route ? pathname === current.route : true;
  const wrongMode = Boolean(current?.mode && current.mode !== interfaceMode);

  const advance = useCallback(() => {
    setSatisfied(false);
    const next = nextStep(steps, index);
    /*
     * The end of a chapter is a rest, not a turn of the page (Chi,
     * 2026-11-30: a reader finished chapter one and was straight into two).
     * The step moves on now so a reload keeps the place; the card asks
     * whether to go on or look around first.
     */
    setCoachStep(next);
    if (
      !refreshing &&
      next !== COACH_FINISHED &&
      steps[index] &&
      steps[next] &&
      steps[next].chapter !== steps[index].chapter
    ) {
      setCoachBreak("rest");
    }
  }, [index, refreshing, steps]);

  /*
   * Past a step the reader cannot do now. The switch is the exception:
   * passing it means not changing looks, so the Cosmic steps that follow
   * would only ask for the switch again — it goes straight to the choice.
   */
  const skipStep = useCallback(() => {
    if (steps[index]?.key === "modeSwitch") {
      setSatisfied(false);
      setCoachStep(steps.findIndex((step) => step.key === "choose"));
      return;
    }
    advance();
  }, [advance, index, steps]);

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

  /*
   * The switch step is satisfied by the switch — once the deck has finished
   * waking, not the moment the control is pressed, so the "good" is not said
   * over the top of the animation.
   */
  const switched =
    !resting && current?.key === "modeSwitch" && interfaceMode === COSMIC && !switching;

  /* A step done by going somewhere is done on arrival, by whatever way. */
  const arrived = Boolean(
    !resting && current?.enters && pathname === current.enters && !wrongMode,
  );

  /* Derived rather than stored: the switch and the arrival are facts about
     the props. */
  const done = satisfied || switched || arrived;

  /*
   * The beat between doing it and being asked for the next thing.
   *
   * A word kept in the search sheet puts the sheet away at the end of it:
   * the next step is feeding, on Home, and the sheet covers Home.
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

  /*
   * Straight to the deck after the switch. The reader has just done the one
   * thing they were asked; making them find Home as well would be a second
   * errand nobody explained.
   */
  const autoRoute =
    !resting && current?.autoGo && current.route && !onRoute && !wrongMode && !switching
      ? current.route
      : null;

  useEffect(() => {
    if (autoRoute) onNavigate(autoRoute);
  }, [autoRoute, onNavigate]);

  /*
   * The feed step needs the cookies within reach.
   *
   * It follows the keep step, which is done on a search answer — and while
   * an answer is up the cookies are faded and cannot be touched. So the
   * answer is put away for the reader, after a beat long enough to see the
   * word they just kept go into the library (Chi, 2026-10-03) — the same
   * way home a tap on Yumi takes, card fading and her gliding back.
   */
  const feeding = !resting && current?.key === "feed" && pathname === "/home" && !wrongMode;

  useEffect(() => {
    if (!feeding) return;
    const timer = window.setTimeout(returnHomeFromSearch, FEED_CLEAR_MS);
    return () => window.clearTimeout(timer);
  }, [feeding]);

  /* The tour is over (or was skipped): a page's own first-visit tip. */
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
  if (switching || autoRoute) return null;

  /* What's new waits for Standard rather than asking for a change of look. */
  if (refreshing && wrongMode) return null;

  if (resting) {
    const chapterCount = new Set(counted(steps, iphoneApp).map((step) => step.chapter)).size;
    const nextNumber = CHAPTER_NUMBER[current.chapter];
    const finished = (Object.keys(CHAPTER_NUMBER) as Chapter[]).find(
      (chapter) => CHAPTER_NUMBER[chapter] === nextNumber - 1,
    );
    const nameOf = (chapter: Chapter) => fill(copy.chapters[chapter], t);
    const resume = () => setCoachBreak(null);

    /* Put away: only a bookmark on Home, where the reader comes back to. */
    if (pause === "paused") {
      if (pathname !== "/home") return null;

      return (
        <aside className={styles.bookmarkDock} data-coach-bookmark="">
          <HtmlMarker name="coachBookmark" />
          <button
            type="button"
            className={styles.bookmark}
            onClick={resume}
            aria-label={copy.bookmarkAria
              .replace("{chapter}", String(nextNumber))
              .replace("{name}", nameOf(current.chapter))}
          >
            <span aria-hidden="true">◆</span>
            {copy.bookmark
              .replace("{chapter}", String(nextNumber))
              .replace("{total}", String(chapterCount))}
          </button>
        </aside>
      );
    }

    const restPlacement =
      pathname === "/shop" || (pathname === "/home" && interfaceMode === COSMIC)
        ? ""
        : pathname !== "/home"
          ? ` ${styles.docked}`
          : ` ${styles.foot}`;

    return (
      <aside className={`${styles.coach}${restPlacement}`} role="status" aria-live="polite">
        <div
          ref={cardRef}
          className={styles.card}
          data-coach-card=""
          data-coach-step="rest"
          data-yumi-protected=""
        >
          <p className={styles.label}>
            {finished
              ? copy.chapterDone
                  .replace("{chapter}", String(nextNumber - 1))
                  .replace("{name}", nameOf(finished))
              : null}
          </p>
          <p className={styles.body}>
            {copy.restBody.replace("{next}", nameOf(current.chapter))}
          </p>
          <div className={styles.keys}>
            <button type="button" className={styles.next} onClick={resume}>
              {copy.restNext
                .replace("{chapter}", String(nextNumber))
                .replace("{name}", nameOf(current.chapter))}
            </button>
            <button
              type="button"
              className={styles.skipStep}
              onClick={() => setCoachBreak("paused")}
            >
              {copy.restExplore}
            </button>
          </div>
        </div>
      </aside>
    );
  }

  const stepCopy = copy.steps[current.key];

  const chapterSteps = counted(
    refreshing ? steps : steps.filter((step) => step.chapter === current.chapter),
    iphoneApp,
  );
  const position = chapterSteps.indexOf(current) + 1;

  const label = (refreshing ? copy.whatsNew : copy.label)
    .replace("{chapter}", String(CHAPTER_NUMBER[current.chapter]))
    .replace("{name}", copy.chapters[current.chapter])
    .replace("{current}", String(position))
    .replace("{total}", String(chapterSteps.length));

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
      ? current.mode === COSMIC
        ? copy.needsCosmic
        : copy.needsStandard
      : keepBlocked
        ? copy.unavailable
        : stepCopy.body;

  const door =
    !wrongMode && !onRoute && current.route
      ? {
          href: current.route,
          label:
            "action" in stepCopy && current.route !== "/home"
              ? stepCopy.action
              : copy.backHome,
        }
      : null;

  /* On Home every step stands at the foot, and stays there (Chi,
     2026-11-13): a first reader saw the card leap from the foot to the top
     between the dial and the save, and read it as something gone wrong. The
     dial's two steps also stay readable with the dial out. Everywhere else
     it sits above the dock, clear of each screen's own header and back
     button. The shop keeps it at the top: its own bar stands where the dock
     would, and so does Cosmic's Home, whose foot is the core the deck step
     points at. */
  const placement =
    pathname === "/shop" || (pathname === "/home" && interfaceMode === COSMIC)
      ? ""
      : pathname !== "/home"
        ? ` ${styles.docked}`
        : current.key === "meet" || current.key === "ask"
          ? ` ${styles.foot} ${styles.dialStep}`
          : ` ${styles.foot}`;

  /* A checklist step's lines, ticked as far as the reader has got; all of
     them on the "Good." beat. */
  const tasks =
    checklist && "tasks" in stepCopy && onRoute && !wrongMode
      ? checklist.map((item, at) => ({
          text: stepCopy.tasks[item.task],
          ticked: done || at < (ticked.step === index ? ticked.count : 0),
        }))
      : null;
  const nextTask = tasks ? tasks.findIndex((task) => !task.ticked) : -1;

  const finish = (mode: InterfaceMode) => {
    setCoachStep(COACH_FINISHED);
    onSetMode(mode);
    if (pathname !== "/home") onNavigate("/home");
  };

  let keys;

  if (done) {
    keys = null;
  } else if (wrongMode && current.mode) {
    const mode = current.mode;
    keys = (
      <button type="button" className={styles.next} onClick={() => onSetMode(mode)}>
        {fill(mode === COSMIC ? copy.toCosmic : copy.toStandard, t)}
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
  } else if (current.key === "choose") {
    keys = (
      <>
        <button type="button" className={styles.next} onClick={() => finish(STANDARD)}>
          {fill(copy.useStandard, t)}
        </button>
        <button type="button" className={styles.next} onClick={() => finish(COSMIC)}>
          {fill(copy.useCosmic, t)}
        </button>
      </>
    );
  } else if ((awaiting && !keepBlocked) || current.key === "modeSwitch" || current.enters) {
    /*
     * A waiting step has no "Next", only "Skip this step".
     *
     * "Next" would read as the way on, and make every instruction optional.
     * But a step can be impossible right now — no cookie on Home to feed, a
     * lookup that will not come — and the reader stuck on it used to have
     * only Skip, which ends the whole tour (Chi, 2026-10-18). So a quieter
     * key passes the one step; Skip still ends the tour.
     */
    keys = (
      <>
        <span className={styles.waiting} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <button type="button" className={styles.skipStep} onClick={skipStep}>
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
   * Its tag, for when a dialog hides the card, says the step's gist, then
   * "Good." on the beat.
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
          /* The home switch reads this: it stays hidden under every other
             step, and is the thing pointed at under this one — until it has
             been used, when the "Good." beat should not still be pointing. */
          data-coach-step={current.key}
          data-coach-done={done ? "" : undefined}
          data-yumi-protected=""
        >
          <p className={styles.label}>{label}</p>

          <p className={styles.body}>{fill(body, t)}</p>

          {tasks ? (
            <ol className={styles.tasks}>
              {tasks.map((task, at) => (
                <li
                  key={task.text}
                  data-state={task.ticked ? "done" : at === nextTask ? "now" : "later"}
                >
                  <span className={styles.tick} aria-hidden="true">
                    {task.ticked ? "✓" : at + 1}
                  </span>
                  <span>{task.text}</span>
                </li>
              ))}
            </ol>
          ) : null}

          <div className={styles.keys}>
            {keys}

            {current.key === "choose" ? null : (
              <button
                type="button"
                className={styles.skip}
                onClick={() => setCoachStep(COACH_FINISHED)}
              >
                {copy.skip}
              </button>
            )}
          </div>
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
