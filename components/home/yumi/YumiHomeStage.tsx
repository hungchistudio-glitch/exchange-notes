"use client";

import Link from "next/link";
import { toWidgetLanguage } from "@/lib/widget/yumiWidgetBridge";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";

import YumiLoading from "@/components/yumi3d/YumiLoading";
import dynamic from "next/dynamic";
import useCapsuleQuestion, { type AskCapsule } from "@/components/pet/useCapsuleQuestion";
import CookieTray from "@/components/vocabulary/pet/CookieTray";
import YumiFeedingFace from "@/components/vocabulary/pet/YumiFeedingFace";
import { useLearningLanguageContext } from "@/contexts/LearningLanguageContext";
import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDailyGoalWords from "@/hooks/preferences/useDailyGoalWords";
import useCapsules from "@/hooks/pet/useCapsules";
import useFeedPersistence from "@/hooks/pet/useFeedPersistence";
import usePhonetics from "@/hooks/usePhonetics";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useYumiFeedingSequence from "@/hooks/pet/useYumiFeedingSequence";
import type { TranslationDictionary } from "@/lib/i18n/types";
import {
  computeHomeContext,
  computeSteadyHomeMood,
  cookieHomeReaction,
  type HomeMood,
  type HomeReactionMood,
} from "@/lib/pet/homeMoodEngine";
import { FLOATING } from "@/lib/pet/capsules";
import { announceHomeMoment } from "@/lib/home/homeMoments";
import { subscribeToWordSaved } from "@/lib/pet/wordSaved";
import {
  getServerYumiRingState,
  getYumiRingState,
  subscribeToYumiRing,
} from "@/lib/home/yumiRing";
import {
  getOrCreatePetState,
  shouldTouchOpened,
  touchOpened,
} from "@/lib/pet/repository";
import { noteLastOpened } from "@/lib/review/away";
import type { Cookie, PetState } from "@/lib/pet/types";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import type { VocabularyItem } from "@/lib/types/app";
import { getVocabularyCardSides } from "@/lib/vocabulary/cardSides";
import { postYumiWidgetUpdate } from "@/lib/widget/yumiWidgetBridge";

import styles from "./YumiHomeStage.module.css";

const FloatingCookieField = dynamic(() => import("./FloatingCookieField"));

/** The corner tray, where her scene is not drawn. */
const TRAY_PLACES = 3;
/** Without a library there is no row to give a new place to. */
const NO_ROW = () => undefined;

type YumiCopy = TranslationDictionary["home"]["yumi"];

export type YumiLines = {
  /** Her status — the mood line, or what she is saying mid-bite. */
  primary: string;
  /** The hint under it, empty while she is eating or reacting. */
  secondary: string;
};

type YumiHomeStageProps = {
  floatingStageRef?: React.RefObject<HTMLElement | null>;
  items: VocabularyItem[];
  onMoodChange?: (mood: HomeMood) => void;
  /**
   * Her voice, for a screen that is not painting this stage.
   *
   * Eleven moods' worth of lines are written here and translated into five
   * languages, and on the home screen the 3D scene hides the whole stage the
   * moment it goes live — so the lines were being computed and shown to
   * nobody. Rather than write a second set for the overlay to say, the
   * overlay asks for these.
   */
  onLinesChange?: (lines: YumiLines) => void;
};

const REACTION_DURATION_MS = 3900;

/*
 * A word arriving is a smaller event than a cookie being eaten, and its
 * reaction is shorter to match — long enough to be seen, short enough that a
 * reader saving three words in a row is not watching an animation queue.
 *
 * It also has to end before the reader's attention comes back to the screen:
 * the save happens inside a sheet that covers Yumi, so most of this plays
 * behind it and what is left when the sheet closes is the tail.
 */
const WORD_SAVED_REACTION_MS = 1100;
const DANCE_DURATION_MS = 4200;
const WELCOME_DURATION_MS = 3600;
const LONELY_TEAR_DURATION_MS = 2600;
const MAX_PUPIL_OFFSET = 9;
// Fallback durations, slightly longer than the CSS animations they back
// up: onAnimationEnd never fires when prefers-reduced-motion disables the
// animation entirely (or in any other edge case where the event is
// missed), which would otherwise leave Yumi frozen in the intro pose
// forever instead of returning to its always-on idle loop.
const WAKE_FALLBACK_MS = 1900;

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function localDateKey(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function newestWidgetWords(items: VocabularyItem[], limit = 12) {
  const sorted = [...items].sort((left, right) => {
    const leftTime = new Date(left.created_at).getTime();
    const rightTime = new Date(right.created_at).getTime();

    return (Number.isNaN(rightTime) ? 0 : rightTime)
      - (Number.isNaN(leftTime) ? 0 : leftTime);
  });

  const todayWords = sorted.filter(
    (item) => localDateKey(item.created_at) === todayKey(),
  );

  const ordered = [
    ...todayWords,
    ...sorted.filter(
      (item) => localDateKey(item.created_at) !== todayKey(),
    ),
  ];

  return ordered.slice(0, limit);
}

function readFlag(name: string) {
  if (typeof window === "undefined") return false;

  try {
    return window.localStorage.getItem(name) === todayKey();
  } catch {
    return false;
  }
}

function writeFlag(name: string) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(name, todayKey());
  } catch {
    // Storage unavailable (private mode etc.) — the intro will simply be
    // able to replay, which is harmless.
  }
}

function getStatusLines(mood: HomeMood, wordsToday: number, copy: YumiCopy) {
  switch (mood) {
    case "waiting":
      return { primary: copy.statusWaiting, secondary: copy.hintWaiting };
    case "curious":
      return { primary: copy.statusCurious, secondary: copy.hintOneWord };
    case "happy":
      return {
        primary: copy.statusHappy,
        secondary: copy.hintWordsToday.replace("{count}", String(wordsToday)),
      };
    case "dancing":
      return { primary: copy.statusDancing, secondary: copy.hintThreeWords };
    case "excited":
      return {
        primary: copy.statusExcited,
        secondary: copy.hintWordsCount.replace("{count}", String(wordsToday)),
      };
    case "hungry":
      return { primary: copy.statusHungry, secondary: copy.hintHungry };
    case "sad":
      return { primary: copy.statusSad, secondary: copy.hintSad };
    case "grumpy":
      return { primary: copy.statusGrumpy, secondary: copy.hintGrumpy };
    case "lonely":
      return { primary: copy.statusLonely, secondary: copy.hintLonely };
    case "sleeping":
      return { primary: copy.statusSleeping, secondary: copy.hintSleeping };
    case "welcomeBack":
      return { primary: copy.statusWelcomeBack, secondary: copy.hintWelcomeBack };
  }
}

function getReactionText(reaction: HomeReactionMood, copy: YumiCopy) {
  switch (reaction) {
    case "curious":
      return copy.reactionCurious;
    case "happy":
      return copy.reactionHappy;
  }
}

/*
 * Her status line is a key now, not a scroll.
 *
 * It used to jump to the home screen's daily-focus card. That card is gone
 * with the rest of the modules, so the scroll had nothing left to find — and
 * review, which the card was the way into, now lives on Yumi herself. This
 * line is the visible half of that on the 2D stage, exactly as the key under
 * the 3D one is on the ring's layer.
 */
const REVIEW_HREF = "/review";

// The Home page's "little stage" for Yumi — same breathing eye-mark as
// everywhere else, but here it stands in the middle of a small ground,
// reacts to today's word count, and drifts into a quieter mood after a few days away. Shares
// the same yumi_pet_state row (and cookie tray) as the Vocabulary page's
// YumiCompanion, so it's the same pet remembering the same history.
export default function YumiHomeStage({
  items,
  onMoodChange,
  onLinesChange,
  floatingStageRef,
}: YumiHomeStageProps) {
  /*
   * Whether the 3D scene has taken over this stage.
   *
   * Read through the store the overlay already sets rather than through a
   * prop, because the overlay renders this component as its children — it
   * cannot pass anything down without the parent holding the state, and the
   * state is the scene's, not the parent's. "pending" and "failed" both mean
   * this stage is what the reader sees — the loader in her place, running
   * or still — and the corner tray is correct for both.
   */
  const ringState = useSyncExternalStore(
    subscribeToYumiRing,
    getYumiRingState,
    getServerYumiRingState,
  );
  const ringLive = ringState === "live";

  const { t, language } = useTranslation();
  const { learningLanguage } = useLearningLanguageContext();
  const { learningLanguage: cardLanguage, supportLanguage } = useDisplayLanguages();
  const copy = t.home.yumi;
  const cookieCopy = t.vocabulary.mascot;
  const dailyGoal = useDailyGoalWords();

  const [petState, setPetState] = useState<PetState | null>(null);
  const [isWaking, setIsWaking] = useState(true);
  const [introMood, setIntroMood] = useState<HomeMood | null>(null);
  const [reaction, setReaction] = useState<HomeReactionMood | null>(null);
  const [inView, setInView] = useState(true);
  const [pupilOffset, setPupilOffset] = useState<{ x: number; y: number } | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const yumiZoneRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<HTMLDivElement>(null);
  const feedTargetRef = useRef<HTMLSpanElement>(null);
  const reactionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const introTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wakeFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const feeding = useYumiFeedingSequence({
    onConsume: handleCookieConsumed,
  });

  const context = useMemo(() => computeHomeContext(items), [items]);
  const steadyMood = computeSteadyHomeMood(context);
  const displayMood: HomeMood = introMood ?? steadyMood;

  const widgetWords = useMemo(
    () => newestWidgetWords(items),
    [items],
  );

  const widgetCards = useMemo(
    () =>
      widgetWords.map((item) => ({
        item,
        sides: getVocabularyCardSides(
          item,
          learningLanguage,
          supportLanguage,
        ),
      })),
    [learningLanguage, supportLanguage, widgetWords],
  );

  /*
   * The readings the widget carries, looked up rather than computed.
   *
   * This used to derive them from pinyin-pro, which is what put 640KB of
   * dictionary on the home screen's critical path — for a payload that is
   * pushed to a native widget and never rendered here. It is a handful of
   * words, batched with everything else on the screen, and the push below
   * already re-runs whenever the payload changes.
   */
  const phoneticsFor = usePhonetics(
    widgetCards.flatMap(({ sides }) =>
      [sides.primary, sides.secondary]
        .filter((side) => side.text)
        .map((side) => ({
          text: side.text,
          language: side.language,
        })),
    ),
  );

  const widgetWordPayloads = useMemo(
    () =>
      widgetCards.map(({ item, sides }) => {
        const primaryReading = phoneticsFor({
          text: sides.primary.text,
          language: sides.primary.language,
        });
        const secondaryReading = phoneticsFor({
          text: sides.secondary.text,
          language: sides.secondary.language,
        });
        const pronunciation = (
          languageCode: typeof sides.primary.language,
          reading: typeof primaryReading,
        ) =>
          languageCode === "zh-TW"
            ? reading?.zhuyin ?? reading?.pinyin ?? reading?.ipa ?? ""
            : reading?.ipa ?? "";
        const textFor = (languageCode: typeof sides.primary.language) => {
          if (sides.primary.language === languageCode) return sides.primary.text;
          if (sides.secondary.language === languageCode) return sides.secondary.text;
          return "";
        };
        const chineseReading =
          sides.primary.language === "zh-TW"
            ? primaryReading
            : sides.secondary.language === "zh-TW"
              ? secondaryReading
              : undefined;

        return {
          id: item.id,
          primaryText: sides.primary.text,
          secondaryText: sides.secondary.text,
          primaryLanguage: sides.primary.language,
          secondaryLanguage: sides.secondary.language,
          primaryPronunciation: pronunciation(
            sides.primary.language,
            primaryReading,
          ),
          secondaryPronunciation: pronunciation(
            sides.secondary.language,
            secondaryReading,
          ),
          englishWord: textFor("en"),
          traditionalChineseWord: textFor("zh-TW"),
          pinyin: chineseReading?.pinyin ?? "",
          zhuyin: chineseReading?.zhuyin ?? "",
        };
      }),
    [widgetCards, phoneticsFor],
  );

  const widgetWord = widgetWordPayloads[0] ?? null;

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const supabase = createClient();
        const user = await getSessionUser(supabase);

        if (cancelled || !user) return;

        const initial = await getOrCreatePetState(supabase, user.id);
        if (cancelled) return;

        /* "Opened" is written behind the read, and only when it has gone
           stale, so going Home → Vocabulary → Home is one read, not two
           reads and two writes. Only the stamp is taken from the write's
           answer, so a cookie fed meanwhile is never overwritten by an
           older row. */
        setPetState(initial);
        noteLastOpened(initial.last_opened_at);

        if (shouldTouchOpened(initial)) {
          void touchOpened(supabase, initial).then(({ state }) => {
            if (cancelled) return;
            setPetState((current) =>
              current
                ? { ...current, last_opened_at: state.last_opened_at }
                : state,
            );
          });
        }
      } catch {
        // Not signed in yet, or yumi_pet_state hasn't been migrated on
        // the live database — Yumi still renders and reacts.
      }
    }

    void init();

    return () => {
      cancelled = true;
    };
  }, []);

  // Decide, once, whether to play a one-shot intro today: returning after
  // a gap wins over hitting today's 3-word milestone, which wins over the
  // quiet lonely-tear beat — each gated via a localStorage date-flag so it
  // only plays once per day. This genuinely needs to live in an effect
  // (not derived during render): "items" arrives async after mount, and
  // the flag read/write is an intentional one-time side effect, not state
  // that can be computed from props alone.
  useEffect(() => {
    if (context.justReturned && !readFlag("yumi-home-welcomed")) {
      writeFlag("yumi-home-welcomed");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIntroMood("welcomeBack");
      introTimeoutRef.current = setTimeout(
        () => setIntroMood(null),
        WELCOME_DURATION_MS,
      );
      return;
    }

    if (context.wordsToday >= 3 && !readFlag("yumi-home-danced")) {
      writeFlag("yumi-home-danced");
      setIntroMood("dancing");
      introTimeoutRef.current = setTimeout(
        () => setIntroMood(null),
        DANCE_DURATION_MS,
      );
      return;
    }

    if (steadyMood === "lonely" && !readFlag("yumi-home-lonely-tear")) {
      writeFlag("yumi-home-lonely-tear");
      setIntroMood("lonely");
      introTimeoutRef.current = setTimeout(
        () => setIntroMood(null),
        LONELY_TEAR_DURATION_MS,
      );
    }
  }, [context.justReturned, context.wordsToday, steadyMood]);

  useEffect(() => {
    onMoodChange?.(displayMood);
  }, [displayMood, onMoodChange]);

  /*
   * She no longer roams (Chi, 2026-12-19: 讓 Yumi 不再走動，全部置中). Every
   * 7–13 s she used to step up to 32px to either side, and the ring's column
   * (search, chips, her lines, Review) is placed from her figure each frame,
   * so the whole column went off centre with her. She still breathes, turns
   * and reaches for a cookie; she stays in the middle of the screen.
   */

  useEffect(() => {
    const node = stageRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.2 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Belt-and-suspenders: force Yumi out of the wake pose even if the CSS
  // animationend event never arrives.
  useEffect(() => {
    wakeFallbackRef.current = setTimeout(() => {
      setIsWaking((current) => (current ? false : current));
    }, WAKE_FALLBACK_MS);

    return () => {
      if (wakeFallbackRef.current) clearTimeout(wakeFallbackRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current);
      if (introTimeoutRef.current) clearTimeout(introTimeoutRef.current);
    };
  }, []);

  function handleWakeEnd() {
    if (wakeFallbackRef.current) clearTimeout(wakeFallbackRef.current);
    setIsWaking(false);
  }

  /* The words that are due, her row read or not. In the languages the
     question is asked in, so a capsule wears the start of a word it shows. */
  const floating = ringLive && !!floatingStageRef;
  const cookies = useCapsules(items, {
    places: floating ? FLOATING : TRAY_PLACES,
    learningLanguage: cardLanguage,
    supportLanguage,
  });
  const updateItem = useOptionalVocabulary()?.updateItem ?? NO_ROW;
  const { ask, question } = useCapsuleQuestion({ items, updateItem });
  /** Her mouth stays open while she asks. */
  const askHer: AskCapsule = (cookie, done, mouth) => {
    feeding.beginAsking(cookie);
    ask(cookie, (eaten) => {
      if (!eaten) feeding.letGo();
      done(eaten);
    }, mouth);
  };

  const persistFeed = useFeedPersistence(petState, setPetState);

  // Yumi's eyes glance toward whichever cookie is currently being
  // dragged, clamped to a small max offset so it reads as a glance rather
  // than the pupil detaching from the eye.
  const handleDragPoint = useCallback(
    (point: { x: number; y: number } | null) => {
      if (!point) {
        setPupilOffset(null);
        return;
      }

      const rect = figureRef.current?.getBoundingClientRect();
      if (!rect) {
        setPupilOffset(null);
        return;
      }

      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = point.x - centerX;
      const dy = point.y - centerY;
      const distance = Math.hypot(dx, dy);
      const next =
        distance === 0
          ? { x: 0, y: 0 }
          : (() => {
              const clamped = Math.min(distance, MAX_PUPIL_OFFSET);

              return {
                x: (dx / distance) * clamped,
                y: (dy / distance) * clamped,
              };
            })();

      /*
       * Bail out when the eyes are already there.
       *
       * A fresh object on every report is a fresh render on every report, and
       * this one is reported from a pointermove — so a drag that paused with
       * the finger still down kept re-rendering the whole stage for nothing.
       */
      setPupilOffset((prev) =>
        prev && prev.x === next.x && prev.y === next.y ? prev : next,
      );
    },
    [],
  );

  function handleCookieConsumed(cookie: Cookie) {
    setReaction(cookieHomeReaction(cookie.type));

    if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current);
    reactionTimeoutRef.current = setTimeout(
      () => setReaction(null),
      REACTION_DURATION_MS,
    );

    persistFeed(cookie);
  }

  /*
   * Yumi looks up when a word is saved, wherever it was saved from.
   *
   * A subscription rather than a prop: a word can now be kept from the search
   * sheet, the dock, the deck console or a photo, and threading a callback
   * from each of those down to whichever Yumi is mounted would put four
   * layouts in the business of knowing about a mascot. See lib/pet/wordSaved.
   *
   * setState inside the subscriber, never in the effect body — this is
   * synchronising with an external event, which is what the effect is for.
   */
  useEffect(() => {
    return subscribeToWordSaved(({ duplicate }) => {
      // Nothing was added, so there is nothing to be pleased about. A
      // celebration for a word the reader already had reads as a bug.
      if (duplicate) return;

      setReaction("happy");

      if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current);
      reactionTimeoutRef.current = setTimeout(
        () => setReaction(null),
        WORD_SAVED_REACTION_MS,
      );
    });
  }, []);

  const lines = getStatusLines(displayMood, context.wordsToday, copy);

  useEffect(() => {
    postYumiWidgetUpdate({
      /*
       * The goal the user set in Settings, not a constant. Yumi's tray was
       * fixed at three words while the setting stored minutes nothing read;
       * now the tray is what the setting visibly drives — pick ten and Yumi
       * wants ten.
       */
      cookieCount: Math.min(context.wordsToday, dailyGoal),
      cookieGoal: dailyGoal,
      primaryText: widgetWord?.primaryText ?? "",
      secondaryText: widgetWord?.secondaryText ?? "",
      primaryLanguage: learningLanguage,
      secondaryLanguage: supportLanguage,
      primaryPronunciation: widgetWord?.primaryPronunciation ?? "",
      secondaryPronunciation: widgetWord?.secondaryPronunciation ?? "",
      englishWord: widgetWord?.englishWord ?? "",
      traditionalChineseWord: widgetWord?.traditionalChineseWord ?? "",
      pinyin: widgetWord?.pinyin ?? "",
      zhuyin: widgetWord?.zhuyin ?? "",
      words: widgetWordPayloads,
      interfaceLanguage: language,
      learningLanguage: toWidgetLanguage(learningLanguage),
      moodKey: displayMood,
      localizedText: {
        headline: lines.primary,
        hint: lines.secondary,
        emptyWord: t.home.todayWord.emptyHeading,
        cookieUnit: "",
      },
    });
  }, [
    context.wordsToday,
    // Included so changing the goal in Settings pushes a fresh cookie target
    // to the widget instead of leaving the old one on the Home Screen.
    dailyGoal,
    displayMood,
    language,
    learningLanguage,
    supportLanguage,
    lines.primary,
    lines.secondary,
    t.home.todayWord.emptyHeading,
    widgetWord?.englishWord,
    widgetWord?.pinyin,
    widgetWord?.primaryPronunciation,
    widgetWord?.primaryText,
    widgetWord?.secondaryPronunciation,
    widgetWord?.secondaryText,
    widgetWord?.traditionalChineseWord,
    widgetWord?.zhuyin,
    widgetWordPayloads,
  ]);

  const feedingText = (() => {
    switch (feeding.phase) {
      case "anticipating":
        return cookieCopy.feedingAnticipating;
      case "biting":
      case "chewing":
        return cookieCopy.feedingEating;
      case "swallowing":
        return cookieCopy.feedingSwallowing;
      case "satisfied":
        return cookieCopy.feedingSatisfied;
      case "idle":
        return null;
    }
  })();
  const primaryText = feedingText
    ?? (reaction ? getReactionText(reaction, copy) : lines.primary);
  const secondaryText = feeding.isFeeding || reaction ? "" : lines.secondary;

  /* Kept in a ref so a caller passing an inline arrow does not re-fire this
     on every render of the screen above. The two strings are the dependency,
     which is what actually changed when there is something new to say. */
  const onLinesChangeRef = useRef(onLinesChange);
  useEffect(() => {
    onLinesChangeRef.current = onLinesChange;
  }, [onLinesChange]);

  useEffect(() => {
    onLinesChangeRef.current?.({
      primary: primaryText,
      secondary: secondaryText,
    });
  }, [primaryText, secondaryText]);

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      data-in-view={inView ? "true" : "false"}
    >
      {/* The floor where she stands (Chi, 2026-12-01: 高質感, replacing the
          pressed radar, whose sweep read as a flat plate): a soft pool of
          shade (Standard) or light (Cosmic) with no edge to it, one fine
          ring seen in perspective, and a glint gliding round it. Outside
          the ground, which clips: the live scene draws her a little below
          its foot. Its middle is the floor line (YumiRingOverlay reads it). */}
      <HomeFloor />
      {/* The paper is lacquered where she stands (Chi, 2026-11-21), so
          her scene draws her reflection under this gold horizon. */}
      <span className={styles.lacquer} aria-hidden="true" />
      <span className={styles.horizon} aria-hidden="true" />

      <div ref={yumiZoneRef} className={styles.ground}>
        <div className={styles.ambientLight} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <div className={styles.moverAnchor}>
          <div className={styles.mover}>
            {/*
              Only the 3D Yumi is ever drawn on this screen. The figure below
              stays as her anchor (the scene places her from its box) and
              keeps the moods and the feeding sequence running, but it no
              longer paints the old flat Yumi: until the scene's first frame
              the shared loader holds her place instead (Chi, 2026-10-15).
              Outside the figure, so her mood animations do not bounce it. A
              device that draws no 3D gets a photo of the 3D one (Chi,
              2026-12-29: lib/home/stillYumi.ts), and the loader's still ring
              only where that cannot be had either.
            */}
            <YumiLoading
              className={styles.loading}
              state={ringState === "failed" ? "unavailable" : "loading"}
            />

            <div
              ref={figureRef}
              /* Where the 3D Yumi sits while the ring is shut, so she rides
                 this screen's scroll instead of floating over it. */
              data-yumi-figure=""
              className={`${styles.figure} ${isWaking ? styles.waking : ""} ${
                pupilOffset ? styles.tracking : ""
              }`}
              data-mood={displayMood}
              data-feeding={feeding.phase}
              style={
                pupilOffset
                  ? ({
                      "--pupil-x": `${pupilOffset.x}px`,
                      "--pupil-y": `${pupilOffset.y}px`,
                    } as CSSProperties)
                  : undefined
              }
              onAnimationEnd={(event) => {
                if (event.animationName.startsWith("homeWake")) handleWakeEnd();
              }}
            >
              {/* The mouth's target is what a thrown cookie flies at, so it
                  stays measurable; the flat mouth itself is not drawn. */}
              <div className={styles.feedingAnchor}>
                <YumiFeedingFace
                  phase={feeding.phase}
                  targetRef={feedTargetRef}
                />
              </div>
            </div>
          </div>
        </div>

        {/*
          The corner is the small tray's alone. It carries a transform, and a
          transformed ancestor is what `position: fixed` is measured from: the
          floating field, laid over the window, would be shut into that corner.
        */}
        <div className={ringLive ? undefined : styles.trayCorner}>
          {ringLive && floatingStageRef ? <FloatingCookieField
            cookies={cookies} stageRef={floatingStageRef} ask={askHer}
            onFeed={cookie => { feeding.consume(cookie); announceHomeMoment("word-fed"); }}
          /> : <CookieTray
            ask={askHer}
            cookies={cookies}
            yumiZoneRef={yumiZoneRef}
            /* The bite, and the fact that it happened. `consume` is what
               the feeding sequence needs; the moment is what anything
               watching the screen needs, and today that is the tour. */
            onFeed={(cookie) => {
              feeding.consume(cookie);
              announceHomeMoment("word-fed");
            }}
            feedTargetRef={feedTargetRef}
            onDragPoint={handleDragPoint}
            copy={cookieCopy}
            emptyText={items.length ? cookieCopy.trayAllFed : cookieCopy.cookieTrayEmpty}
            maxVisible={TRAY_PLACES}
            hideHint
            /* The corner tray is three cookies wide and has a stage beside
               it; opening the full inventory in place would push Yumi off
               its own home screen. "+N more" stays a label here. */
            expandable={false}
          />}
        </div>
      </div>

      {question}

      <div className={styles.textBlock}>
        <p className={styles.primaryText}>{primaryText}</p>

        {/* Unsaid while she is fed or reacts, with its room kept: she stands
            in the middle of what this block leaves, and without it the whole
            of Home sank by half a line for as long as she asked (2026-12-30). */}
        {lines.secondary ? (
          <Link href={REVIEW_HREF} className={styles.secondaryText} data-unsaid={secondaryText ? undefined : ""}>
            {lines.secondary}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** The floor she stands on (its middle is the floor line); placed by Home's
    stage, or by a review page at its own height. */
export function HomeFloor({ style }: { style?: React.CSSProperties }) {
  return (
    <span className={styles.floorPad} style={style} data-yumi-floor="" aria-hidden="true">
      <span className={styles.floorRing} />
    </span>
  );
}
