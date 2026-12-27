"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { Search } from "lucide-react";

import { useInterfaceMode } from "@/contexts/InterfaceModeContext";
import useInView from "@/hooks/useInView";
import useTranslation from "@/hooks/i18n/useTranslation";
import { plural } from "@/lib/i18n/format";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useFeedPersistence from "@/hooks/pet/useFeedPersistence";
import useYumiFeedingSequence from "@/hooks/pet/useYumiFeedingSequence";
import useYumiOrbitMenu from "@/hooks/pet/useYumiOrbitMenu";
import {
  buildAvailableCookies,
  computeGrowthStage,
  computeMood,
  computeWordStreak,
  cookieReactionMood,
  daysSince,
  hasCrown,
} from "@/lib/pet/moodEngine";
import {
  getOrCreatePetState,
  shouldTouchOpened,
  touchOpened,
} from "@/lib/pet/repository";
import { noteLastOpened } from "@/lib/review/away";
import type { Cookie, YumiMood, PetState } from "@/lib/pet/types";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import type { VocabularyItem } from "@/lib/types/app";

import CookieTray from "./CookieTray";
import YumiMark from "./YumiMark";
import YumiOrbitMenu from "./YumiOrbitMenu";

import styles from "./YumiCompanion.module.css";

type YumiCompanionProps = {
  items: VocabularyItem[];
  dailyGoal: number;
  dailyProgress: number;
  // True while the search box has text but the list came back empty — lets
  // Yumi read as aware of what's happening on the page instead of sitting
  // above it as a disconnected header.
  searchHasNoResults: boolean;
  // Bumped by the parent every time a vocabulary card is opened, so Yumi
  // can throw a quick curious glance without any deeper wiring.
  cardGlancePulse: number;
  onStartReview: () => void;
  onAddWord: () => void;
  onOpenCamera: () => void;
  onOpenPronunciation: () => void;
  onOpenCollections: () => void;
  /** Called as the halo opens, so its pages can be fetched ahead. */
  onPrefetchFeatures?: () => void;
  /**
   * The library has no words yet (and has finished loading): Review is
   * answered by Yumi herself, with a key to look a word up.
   */
  needsFirstWord?: boolean;
  /** The words are still being read, so what she can be fed is not known. */
  wordsLoading?: boolean;
};

/* How long Yumi's "feed me a word first" stays up. */
const NUDGE_MS = 5200;

const REACTION_DURATION_MS = 3900;
// Fallback duration, slightly longer than the CSS animation it backs up:
// onAnimationEnd never fires when prefers-reduced-motion disables it.
const WAKE_FALLBACK_MS = 2000;

/*
 * Lights one token inside a translated sentence.
 *
 * The brief asks for Yumi's name in cyan inside the greeting and the status
 * line, and for the numbers in the daily summary — but both are translated
 * strings, so neither can be split on position or reassembled from fragments
 * without giving a translator four half-sentences to make sense of. Finding
 * the token instead keeps every string whole and grammatical in both locales
 * ("Hello, Yumi." and "哈囉，Yumi。" both contain exactly one "Yumi"), and a
 * string that somehow does not contain it simply renders unhighlighted rather
 * than breaking.
 *
 * Standard Mode passes no class and gets the plain text back, so this costs
 * that shell nothing at all.
 */
function highlight(
  text: string,
  token: string,
  className?: string,
): ReactNode {
  if (!className) return text;

  const index = text.indexOf(token);
  if (index === -1) return text;

  return (
    <>
      {text.slice(0, index)}
      <span className={className}>{token}</span>
      {text.slice(index + token.length)}
    </>
  );
}

/*
 * How tall the capsule band stood when it was last seen on this device.
 *
 * What is on it is known only once her row and the words are read, and until
 * then the band was folded away; it opened a moment after the page had, and
 * pushed everything under it down by 152 px (the 2026-12-27 audit). So the
 * room it had last time is held for it while it is being read. Nothing is
 * held on a first visit, or when it was empty.
 */
const BAND_KEY = "exchange-notes:capsule-band";
/** Two rows at the largest text size; anything more was the tray opened out. */
const BAND_MOST = 260;

function lastBandHeight() {
  try {
    const height = Number(window.localStorage.getItem(BAND_KEY));
    return height > 0 && height <= BAND_MOST ? height : 0;
  } catch {
    return 0;
  }
}

const neverChanges = () => () => {};
const noBand = () => 0;

// Replaces the old data-dashboard at the top of the Vocabulary page: Yumi
// is fed one "cookie" per saved word and grows/reacts over time, so every
// word added reads as caring for a companion rather than a stat ticking up.
export default function YumiCompanion({
  items,
  dailyGoal,
  dailyProgress,
  searchHasNoResults,
  cardGlancePulse,
  onStartReview,
  onAddWord,
  onOpenCamera,
  onOpenPronunciation,
  onOpenCollections,
  onPrefetchFeatures,
  needsFirstWord = false,
  wordsLoading = false,
}: YumiCompanionProps) {
  const { t, locale } = useTranslation();
  const { isCosmic } = useInterfaceMode();
  const copy = t.vocabulary.mascot;

  /*
   * Review with no words (Chi, 2026-12-05: Yumi 原地說話). Bumped per press,
   * so pressing again restarts the bubble rather than leaving it to expire
   * on the first press's clock.
   */
  const [nudge, setNudge] = useState(0);
  useEffect(() => {
    if (nudge === 0) return;
    const timer = window.setTimeout(() => setNudge(0), NUDGE_MS);
    return () => window.clearTimeout(timer);
  }, [nudge]);
  const nudgeShown = nudge > 0 && needsFirstWord;

  const [petState, setPetState] = useState<PetState | null>(null);
  /* Which words she has already eaten is only known once her row is read.
     Until then there are no cookies: "nothing fed" would put a cookie on
     every saved word for a moment, then take them all away again. */
  const [petLoaded, setPetLoaded] = useState(false);
  // A Core is inside Yumi's attraction zone. Held here rather than inside the
  // tray because it is Yumi that has to answer it, and the tray has no way to
  // reach across.
  const [coreAttracted, setCoreAttracted] = useState(false);
  const [daysSinceLastOpen, setDaysSinceLastOpen] = useState(0);
  const [isWaking, setIsWaking] = useState(true);
  const [glanceDown, setGlanceDown] = useState(false);
  const [reactionMood, setReactionMood] = useState<YumiMood | null>(null);
  const [isTrackingFood, setIsTrackingFood] = useState(false);
  const orbit = useYumiOrbitMenu();

  const prefetchRef = useRef(onPrefetchFeatures);
  useEffect(() => {
    prefetchRef.current = onPrefetchFeatures;
  });
  useEffect(() => {
    if (orbit.isOpen) prefetchRef.current?.();
  }, [orbit.isOpen]);

  const yumiZoneRef = useRef<HTMLDivElement>(null);
  const feedTargetRef = useRef<HTMLSpanElement>(null);
  const reactionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const glanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wakeFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchGlanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isTrackingTouch, setIsTrackingTouch] = useState(false);
  // Baselines for the two "weak awareness" effects below — null on the very
  // first render so neither one fires just because the page loaded with
  // existing words or a pulse count of 0.
  const previousItemCountRef = useRef<number | null>(null);
  const previousGlancePulseRef = useRef(cardGlancePulse);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const supabase = createClient();
        const user = await getSessionUser(supabase);

        if (cancelled || !user) return;

        const initial = await getOrCreatePetState(supabase, user.id);
        if (cancelled) return;

        /* The row already says when she was last opened — that is the
           number "missed you" needs — so she is shown now and the new stamp
           is written behind her, only when the old one has gone stale. */
        const previousOpenedAt = initial.last_opened_at;
        noteLastOpened(previousOpenedAt);
        setDaysSinceLastOpen(previousOpenedAt ? daysSince(previousOpenedAt) : 0);
        setPetState(initial);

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
        // Not signed in yet, or yumi_pet_state hasn't been migrated on the
        // live database — Yumi still renders and reacts, it just won't
        // remember growth across visits until that resolves.
      } finally {
        if (!cancelled) setPetLoaded(true);
      }
    }

    void init();

    return () => {
      cancelled = true;
    };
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
      if (glanceTimeoutRef.current) clearTimeout(glanceTimeoutRef.current);
      if (touchGlanceTimeoutRef.current) {
        clearTimeout(touchGlanceTimeoutRef.current);
      }
    };
  }, []);

  // Right after Yumi wakes up, a brief downward glance toward the
  // vocabulary list — a small acknowledgment that it's part of the same
  // page, not just a header sitting above it.
  function handleWakeEnd() {
    if (wakeFallbackRef.current) clearTimeout(wakeFallbackRef.current);
    setIsWaking(false);
    setGlanceDown(true);
    glanceTimeoutRef.current = setTimeout(() => setGlanceDown(false), 1600);
  }

  // Shared by feeding, the card-glance reaction, and the new-word bump —
  // all three are the same shape: show a mood for a bit, then let the
  // steady/search-driven mood take back over.
  function triggerReaction(nextMood: YumiMood, durationMs: number) {
    setReactionMood(nextMood);
    if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current);
    reactionTimeoutRef.current = setTimeout(
      () => setReactionMood(null),
      durationMs,
    );
  }

  // Weak awareness #1: opening a vocabulary card throws Yumi a quick
  // curious glance — a small acknowledgment, not a full interruption.
  useEffect(() => {
    if (cardGlancePulse !== previousGlancePulseRef.current) {
      previousGlancePulseRef.current = cardGlancePulse;
      triggerReaction("curious", REACTION_DURATION_MS);
    }
  }, [cardGlancePulse]);

  // Weak awareness #2: any time the word count goes up — whether from this
  // page, AI lookup, or elsewhere — Yumi gets a happy bump. Tracking via a
  // ref means this works with zero cross-component event wiring.
  useEffect(() => {
    const previous = previousItemCountRef.current;
    previousItemCountRef.current = items.length;

    if (previous !== null && items.length > previous) {
      triggerReaction("happy", REACTION_DURATION_MS);
    }
  }, [items.length]);

  const streak = useMemo(() => computeWordStreak(items), [items]);

  /*
   * Memoised because the identity matters as much as the work.
   *
   * A fresh array every render is a fresh prop for the tray below, so the
   * tray re-rendered on every mood tick, blink and drag frame even when not
   * one cookie had changed.
   */
  const fedWordIds = petState?.fed_word_ids;
  /* With the languages the word cards show, so a cookie wears the start of
     a word its card has on it. */
  const { learningLanguage: cardLanguage, supportLanguage } = useDisplayLanguages();
  const cookies: Cookie[] = useMemo(
    () => petLoaded
      ? buildAvailableCookies(items, fedWordIds ?? [], {
        learningLanguage: cardLanguage,
        supportLanguage,
      })
      : [],
    [petLoaded, items, fedWordIds, cardLanguage, supportLanguage],
  );
  const growthStage = computeGrowthStage(petState?.total_cookies_fed ?? 0);
  const crownEarned = hasCrown(streak.currentStreak);
  const goalCompleted = dailyGoal > 0 && dailyProgress >= dailyGoal;

  const steadyMood = computeMood({
    wordsToday: dailyProgress,
    streakDays: streak.currentStreak,
    cookiesAvailable: cookies.length,
    daysSinceLastOpen,
    goalCompleted,
  });

  const mood = reactionMood ?? (searchHasNoResults ? "confused" : steadyMood);
  const greeting = dailyProgress === 0 ? copy.greetingWaiting : copy.greetingDefault;

  const persistFeed = useFeedPersistence(petState, setPetState);

  function handleCookieConsumed(cookie: Cookie) {
    triggerReaction(cookieReactionMood(cookie.type), REACTION_DURATION_MS);
    persistFeed(cookie);
  }

  const feeding = useYumiFeedingSequence({
    onConsume: handleCookieConsumed,
  });

  function handleFeedStart(cookie: Cookie) {
    orbit.close();
    feeding.beginApproach(cookie);
  }

  function handleYumiActivate() {
    if (feeding.isFeeding) return;
    orbit.toggle();
  }

  function handleYumiPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    const zone = yumiZoneRef.current;
    if (!zone || feeding.isFeeding) return;

    const rect = zone.getBoundingClientRect();
    const normalizedX = Math.max(
      -1,
      Math.min(
        1,
        (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2),
      ),
    );
    const normalizedY = Math.max(
      -1,
      Math.min(
        1,
        (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2),
      ),
    );

    zone.style.setProperty("--yumi-gaze-x", `${normalizedX * 9}px`);
    zone.style.setProperty("--yumi-gaze-y", `${normalizedY * 8}px`);
    setIsTrackingTouch(true);

    if (touchGlanceTimeoutRef.current) {
      clearTimeout(touchGlanceTimeoutRef.current);
    }
    touchGlanceTimeoutRef.current = setTimeout(
      () => setIsTrackingTouch(false),
      65,
    );
  }

  const handleCoreAttractChange = useCallback((attracted: boolean) => {
    setCoreAttracted(attracted);
  }, []);

  const handleCookieDragPoint = useCallback(
    (point: { x: number; y: number } | null) => {
      const zone = yumiZoneRef.current;

      if (!point || !zone) {
        zone?.style.removeProperty("--yumi-gaze-x");
        zone?.style.removeProperty("--yumi-gaze-y");
        setIsTrackingFood(false);
        return;
      }

      const rect = zone.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const normalizedX = Math.max(
        -1,
        Math.min(1, (point.x - centerX) / Math.max(rect.width / 2, 1)),
      );
      const normalizedY = Math.max(
        -1,
        Math.min(1, (point.y - centerY) / Math.max(rect.height / 2, 1)),
      );

      zone.style.setProperty("--yumi-gaze-x", `${normalizedX * 9}px`);
      zone.style.setProperty("--yumi-gaze-y", `${normalizedY * 8}px`);
      setIsTrackingFood(true);
    },
    [],
  );

  const totalCookiesFed = petState?.total_cookies_fed ?? 0;
  const wordsText = plural(
    dailyProgress,
    locale,
    copy.summaryWordSingular,
    copy.summaryWordPlural,
  );
  const cookiesText = plural(
    totalCookiesFed,
    locale,
    copy.summaryCookieSingular,
    copy.summaryCookiePlural,
  );
  const streakText = plural(
    streak.currentStreak,
    locale,
    copy.summaryStreakOne,
    copy.summaryStreak,
  );
  /*
   * The tray is empty once there is nothing left to feed and the last
   * mouthful has finished — not while a capsule is still in the air, or the
   * band would fold away under it.
   */
  const trayEmpty = cookies.length === 0 && feeding.phase === "idle";

  /* Until what is on the band is known, the room it had last time is kept. */
  const bandKnown = petLoaded && !wordsLoading;
  const bandBefore = useSyncExternalStore(neverChanges, lastBandHeight, noBand);
  const heldBand = !bandKnown && trayEmpty ? bandBefore : 0;
  const bandRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const band = bandRef.current;
    if (!band || !bandKnown || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const height = trayEmpty ? 0 : Math.round(entry.borderBoxSize?.[0]?.blockSize ?? 0);
      if (height > BAND_MOST) return;
      try {
        window.localStorage.setItem(BAND_KEY, String(height));
      } catch {
        // No storage: the band opens when it is ready, as it always did.
      }
    });
    observer.observe(band);
    return () => observer.disconnect();
  }, [bandKnown, trayEmpty]);

  /*
   * One line under Yumi, where there were two (Chi, 2026-12-05: 兩行狀態合成
   * 一行，只留有意義的數字).
   *
   * It used to say "0 words today · 0 letter capsules · 0 day streak ·
   * Hungry", and under it, on its own band, "Add a word to earn Yumi a
   * letter capsule." Now a fact is on it only when its number is not zero;
   * the mood is already the sentence above it; and the empty tray's sentence
   * takes the line when there are no facts to show, so a new reader still
   * learns what a word earns.
   *
   * Parts rather than one string, each paired with the number inside it, so
   * Cosmic Mode can light the figures and leave the labels quiet.
   */
  const summaryParts: Array<{ text: string; value?: string }> = [
    ...(dailyProgress > 0 ? [{ text: wordsText, value: String(dailyProgress) }] : []),
    ...(totalCookiesFed > 0 ? [{ text: cookiesText, value: String(totalCookiesFed) }] : []),
    ...(streak.currentStreak > 0
      ? [{ text: streakText, value: String(streak.currentStreak) }]
      : []),
  ];
  if (summaryParts.length === 0 && trayEmpty) {
    /* While the band's room is being held there are capsules on their way, so
       "add a word to earn one" would be wrong: the line is kept, empty. */
    summaryParts.push({ text: heldBand ? "\u00a0" : isCosmic ? copy.coreTrayEmpty : copy.cookieTrayEmpty });
  }
  const moodStatus = (() => {
    if (orbit.isOpen && feeding.phase === "idle") return copy.menuPrompt;

    switch (feeding.phase) {
      case "anticipating":
        return copy.feedingAnticipating;
      case "biting":
      case "chewing":
        return copy.feedingEating;
      case "swallowing":
        return copy.feedingSwallowing;
      case "satisfied":
        return copy.feedingSatisfied;
      case "idle":
        return copy.moodStatus[mood];
    }
  })();

  const { ref: sectionRef, inView } = useInView<HTMLElement>();

  return (
    <section
      ref={sectionRef}
      /* The mark pauses itself; the feeding face, the learning core and the
         cookie tray around it did not, and they scroll away together. */
      data-in-view={inView ? "true" : "false"}
      className={styles.section}
      data-menu-open={orbit.isVisible}
      data-speaking={nudgeShown || undefined}
      data-cosmic={isCosmic ? "true" : "false"}
    >
      <p className={styles.greeting} data-stone="light">
        {highlight(greeting, "Yumi", isCosmic ? styles.nameLit : undefined)}
      </p>

      {/* Yumi springs up as the book opens (BookOpenStage, data-stone="boulder"). */}
      <div ref={yumiZoneRef} className={styles.yumiZone} data-stone="boulder">
        <button
          type="button"
          className={styles.yumiButton}
          data-coach-target="vocabulary-yumi"
          onClick={handleYumiActivate}
          onPointerDown={handleYumiPointerDown}
          aria-label={
            orbit.isVisible
              ? copy.closeActionsAriaLabel
              : copy.openActionsAriaLabel
          }
          aria-expanded={orbit.isVisible}
          disabled={feeding.isFeeding}
        >
          <YumiMark
            mood={mood}
            isWaking={isWaking}
            isEating={feeding.isFeeding}
            feedingPhase={feeding.phase}
            chewBeat={feeding.chewBeat}
            feedTargetRef={feedTargetRef}
            growthStage={growthStage}
            crownEarned={crownEarned}
            glanceDown={glanceDown}
            orbitPhase={orbit.phase}
            lookTarget={
              isTrackingFood || isTrackingTouch ? "food" : orbit.lookTarget
            }
            onWakeAnimationEnd={handleWakeEnd}
            cosmic={isCosmic}
            attracted={coreAttracted}
          />
        </button>

        <YumiOrbitMenu
          phase={orbit.phase}
          copy={copy}
          surface="vocabulary"
          onClose={orbit.close}
          onLook={orbit.lookAt}
          onReview={onStartReview}
          onAddWord={onAddWord}
          onCamera={onOpenCamera}
          onSpeak={onOpenPronunciation}
          onCollect={onOpenCollections}
          onReviewEmpty={needsFirstWord ? () => setNudge((value) => value + 1) : undefined}
        />

        {nudgeShown ? (
          <div key={nudge} className={styles.nudge} role="status">
            <p className={styles.nudgeText}>{copy.reviewNeedsWord}</p>
            <button
              type="button"
              className={styles.nudgeKey}
              onClick={() => {
                setNudge(0);
                onAddWord();
              }}
            >
              <Search size={13} strokeWidth={2.2} aria-hidden="true" />
              {t.vocabulary.search.firstWordSearch}
            </button>
          </div>
        ) : null}
      </div>

      <p className={styles.moodStatus} data-stone="light">
        {highlight(moodStatus, "Yumi", isCosmic ? styles.nameLit : undefined)}
      </p>

      {summaryParts.length > 0 ? (
        <p className={styles.summaryLine} data-stone="light">
          {summaryParts.map((part, index) => (
            <span key={part.text}>
              {index > 0 ? <span aria-hidden="true"> · </span> : null}
              {part.value
                ? highlight(
                    part.text,
                    part.value,
                    isCosmic ? styles.metric : undefined,
                  )
                : part.text}
            </span>
          ))}
        </p>
      ) : null}

      {/* The band folds away when there is nothing on it; its sentence is
          the line above now. Kept mounted, so capsules can land in it. */}
      <div
        ref={bandRef}
        className={styles.foodZone}
        data-stone="medium"
        data-empty={trayEmpty && !heldBand ? "true" : undefined}
        style={heldBand ? { minHeight: heldBand } : undefined}
      >
        <CookieTray
          cookies={cookies}
          yumiZoneRef={yumiZoneRef}
          onFeed={feeding.consume}
          onFeedStart={handleFeedStart}
          feedTargetRef={feedTargetRef}
          /* Not disabled while Yumi is eating.
             A mouthful now runs ~1.6s, and gating the whole tray on it made
             feeding a queue: the tray went inert the moment a cookie left it
             and stayed inert until the chewing finished, so cookies had to be
             handed over one at a time. Yumi's sequence restarts cleanly on
             each bite, and each cookie flies on its own, so there is nothing
             left for the lock to protect. */
          disabled={!petState}
          copy={copy}
          onDragPoint={handleCookieDragPoint}
          cosmic={isCosmic}
          onAttractChange={handleCoreAttractChange}
          hideEmpty
        />
      </div>

    </section>
  );
}
