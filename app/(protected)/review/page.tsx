"use client";

import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import { Headphones } from "lucide-react";
import { useSearchParams } from "next/navigation";

import MissionCompleteStage from "@/components/cosmic/MissionCompleteStage";
import MissionLaunchStage from "@/components/cosmic/MissionLaunchStage";
import PageTitle, { PAGE_TITLE_CLASS, TitleText } from "@/components/foundation/layout/PageTitle";
import Screen from "@/components/foundation/layout/Screen";
import ReviewCelebration, { riseClassName } from "@/components/review/ReviewCelebration";
import { EarnedCount, flyCapsule, NOTHING_EARNED, RoundEarned, withAnswer, type Earned } from "@/components/review/ReviewEarned";
import ReviewKeys from "@/components/review/ReviewKeys";
import useCardMotion, { NEXT_CARD, TURN_OVER } from "@/components/review/useCardMotion";
import { useInterfaceMode } from "@/contexts/InterfaceModeContext";
import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import FirstWordCard from "@/components/vocabulary/FirstWordCard";
import {
  getReviewWords,
  reviewWordsOf,
  type ReviewWord,
  type ReviewWords,
} from "@/lib/review/getTodaysReview";
import { beginReviewRound, gradeCard } from "@/lib/review/saveReviewResult";
import { setInRound } from "@/lib/review/inRound";
import { NEW_A_DAY, planToday, ROUND_CARDS } from "@/lib/review/today";
import type { ReviewGrade } from "@/types/vocabulary";
import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import MilestoneBanner from "@/components/review/MilestoneBanner";
import { isWordYumiDoor, recapFromReview, reviewDoor, reviewExitHref } from "@/lib/navigation/cameFrom";
import { forgetAway, useAway } from "@/lib/review/away";
import { EASY_CARDS, easiestDue, parseReviewScope, scopedReviewWords, startsItself } from "@/lib/review/scope";
import { readCollectionScope } from "@/lib/vocabulary/collections";
import { createClient } from "@/lib/supabase/client";
import { canAnimate } from "@/lib/motion/canAnimate";
import WeakSpotRadar from "@/components/review/WeakSpotRadar";
import FlipArrival from "@/components/motion/FlipArrival";
import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import PronunciationBlock from "@/components/pronunciation/PronunciationBlock";
import { getLanguage, isLanguageCode, type LanguageCode } from "@/lib/languages";
import FeatureMark from "@/components/features/FeatureMark";
import { insertValues } from "@/lib/utils";
import useTranslation from "@/hooks/i18n/useTranslation";
import useOnline from "@/hooks/useOnline";
import useWaitingAnswers from "@/hooks/useWaitingAnswers";
import { announceHomeMoment } from "@/lib/home/homeMoments";
import EnergyCookie from "@/components/shop/EnergyCookie";
import { tellReviewEnergyHere } from "@/lib/shop/energy";
import { getFamily } from "@/lib/shop/family";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { plural } from "@/lib/i18n/format";

/* Both are extras on a page that opens with no signal: a file that cannot
   be fetched then leaves its part out, and never the review. */
const nothing = { default: () => null };

/* The deck dealt under a lamp as a review begins; loaded with the session. */
const ReviewOpening = lazy(() => import("@/components/review/ReviewOpening").catch(() => nothing));

/* Who the round fed: with the shop's names, for readers who have someone. */
const loadRoundPet = () => import("@/components/review/RoundPet").catch(() => nothing);
const RoundPet = lazy(loadRoundPet);

type Phase = "landing" | "session" | "complete";

/** How many of today's due words the slab names before "+N more". */
const DUE_WORDS_SHOWN = 6;
/* "weak": only the words the weak-spot radar names (Chi, 2026-11-15).
   "scope": one collection or one kind, from Word Yumi's card (2026-11-28). */
type Mode = "due" | "all" | "weak" | "scope";

const NO_WORDS: ReviewWords = { due: [], all: [], met: 0 };
const isFresh = (word: ReviewWord) => Boolean(word.fresh);
/** Free practice: never asked first (newest kept first), then what was asked longest ago. What the reader put aside is left alone. */
const practiceOf = (words: readonly ReviewWord[]) =>
  words.filter((word) => word.sorted !== "later").sort((a, b) => (a.lastAsked ?? 0) - (b.lastAsked ?? 0));

/** A collection read for a scoped review: found, gone, or not readable right now. */
type CollectionScope = {
  id: string;
  found: { name: string; emoji: string; members: ReadonlySet<string> } | null;
  failed?: boolean;
};

function BackIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M5 12h13M13 7l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function InfinityIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path
        d="M6.5 9.5a3 3 0 100 6 3 3 0 002.2-1l6.6-7a3 3 0 112.2 5 3 3 0 01-2.2-1l-6.6-7a3 3 0 10-2.2 5z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const noSubscription = () => () => undefined;
/** Sunday or Monday on the reader's clock: the week's card is fresh. */
const isRecapDay = () => [0, 1].includes(new Date().getDay());

export default function ReviewPage() {
  const { t, locale } = useTranslation();
  const copy = t.review;
  const { isCosmic } = useInterfaceMode();
  const searchParams = useSearchParams();

  /**
   * Where leaving this page goes back to.
   *
   * Both back affordances used to be a hard-coded "/", which sent every entry
   * from the vocabulary page — the Yumi Command Halo's Practice node and the
   * hero's own review button, both of which have always passed
   * ?from=vocabulary — to the home screen instead of the list the session was
   * started from. The parameter was being sent and never read.
   *
   * Matched against a fixed set rather than used as a path, on the same
   * reading as the capture page's Cancel: the value comes from the query
   * string, and treating it as a destination would be an open redirect.
   */
  const door = reviewDoor(searchParams.get("from"));
  const cameFromVocabulary = door === "vocabulary";
  const away = useAway();
  const recapDay = useSyncExternalStore(noSubscription, isRecapDay, () => false);
  /* Settings' "Continue review" says ?from=settings (Chi, 2026-11-20). */
  const exitHref = reviewExitHref(door);
  const exitLabel = cameFromVocabulary
    ? copy.backToVocabulary
    : door === "settings"
      ? copy.backToSettings
      : isWordYumiDoor(door)
        ? copy.backToWordYumi
        : copy.backToHome;

  /*
   * A review of one collection or one kind (lib/review/scope.ts). A scope
   * that was asked for and does not hold is an empty state on this page,
   * never the whole library instead: the reader chose a group, and quietly
   * reviewing everything would be a different session from the one they
   * started.
   */
  const scopeText = searchParams.get("scope");
  const scopeRequested = scopeText !== null;
  const scope = parseReviewScope(scopeText);
  const scopeCollectionId = scope?.kind === "collection" ? scope.id : null;
  const langText = searchParams.get("lang");
  const scopeLanguage = isLanguageCode(langText) ? langText : null;
  const [collectionScope, setCollectionScope] = useState<CollectionScope | null>(null);
  const recapHref = `/recap?from=${recapFromReview(door)}`;

  const [phase, setPhase] = useState<Phase>("landing");
  const [mode, setMode] = useState<Mode>("due");
  // Bumped on every session start so the launch sequence replays for a second
  // review without the component needing to be torn down and remounted.
  const [launchToken, setLaunchToken] = useState(0);

  /* What the server says of the reader's words. Until it has, and wherever it
     cannot (Chi, 2026-12-29: 沒訊號也能複習), the ones on this phone: the
     library the whole app shows, with the answers it still owes laid over it.
     `metToday`: only so many new words come out a day (lib/review/today.ts). */
  const [read, setRead] = useState<ReviewWords | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const vocabulary = useOptionalVocabulary();
  const library = vocabulary?.items;
  const onPhone = useMemo(() => (read || !library?.length ? null : reviewWordsOf(library)), [read, library]);
  const { due: dueWords, all: allWords, met: metToday } = read ?? onPhone ?? NO_WORDS;
  const loading = !read && !onPhone && (!readFailed || Boolean(vocabulary?.loading));

  /**
   * Which language to review, or null for every one of them.
   *
   * A mixed-language library makes an all-languages session a session that
   * changes language every card, which is a different and much harder
   * exercise than the one the reader thought they were starting. This does
   * not touch a single row — it decides what goes into the queue, and the
   * words keep their own languages either way.
   */
  const [reviewLanguage, setReviewLanguage] = useState<LanguageCode | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState("");
  const loadError = !loading && readFailed && !read && !onPhone ? copy.loadError : "";
  /* Bumped to read the queue again; see `noWords` below. */
  const [loadRound, setLoadRound] = useState(0);

  /* This round, at most ROUND_CARDS, and what the next ones are dealt from. */
  const [queue, setQueue] = useState<ReviewWord[]>([]);
  const [later, setLater] = useState<ReviewWord[]>([]);
  const [index, setIndex] = useState(0);
  /* When the card on screen was turned over, or null while it is face down. */
  const [revealedAt, setRevealedAt] = useState<number | null>(null);
  const revealed = revealedAt !== null;
  const roundRef = useRef<string | undefined>(undefined);
  const startingRef = useRef(false);
  /* The card on screen, which turns over to show its answer and slides
     away once graded (Chi, 2026-10-24). One movement at a time. */
  const cardRef = useRef<HTMLDivElement>(null);
  const moveCard = useCardMotion(cardRef);
  /* The keys are at the foot of the screen, away from what they turn over,
     so a screen reader is taken to what has just changed. */
  const promptRef = useRef<HTMLParagraphElement>(null);
  const answerRef = useRef<HTMLParagraphElement>(null);
  const [starting, setStarting] = useState(false);
  const [grading, setGrading] = useState(false);

  /* What the round has paid so far (Chi, 2026-12-28: 每答一個字都有能量，忘記
     也有), said here beside the cards: the reward card waits meanwhile, and
     leaves out what was shown. */
  const [earned, setEarned] = useState<Earned>(NOTHING_EARNED);
  const earnedRef = useRef<HTMLSpanElement>(null);
  /* The same, read as the round ends: the last answer's part arrives in the
     very render that ends it. */
  const tally = useRef<Earned>(NOTHING_EARNED);
  const count = (next: Earned) => { tally.current = next; setEarned(next); };
  const inSession = phase === "session";
  /* The dock steps aside for the keys at the foot of the screen, before the first card is painted. */
  useLayoutEffect(() => {
    if (!inSession) return;
    setInRound(true);
    return () => setInRound(false);
  }, [inSession]);
  useEffect(() => {
    if (!inSession) return;
    const words = (revealed ? answerRef : promptRef).current;
    words?.focus({ preventScroll: true });
    // On a short screen, or a phone on its side, the answer opens under the keys.
    if (revealed) words?.scrollIntoView?.({ block: "nearest", behavior: canAnimate() ? "smooth" : "instant" });
  }, [inSession, index, revealed]);
  useEffect(() => {
    if (!inSession) return;
    const over = tellReviewEnergyHere();
    return () => over(tally.current.capsules + tally.current.bonus);
  }, [inSession, launchToken]);
  /* Yumi's little ones as the round ended, before it was counted into them. */
  const [companions, setCompanions] = useState(getFamily().companions);

  useEffect(() => {
    let active = true;

    // One request for all of it; see getReviewWords.
    getReviewWords().then(
      (words) => {
        if (active) setRead(words);
      },
      (error) => {
        console.error(error);
        if (active) setReadFailed(true);
      },
    );

    return () => {
      active = false;
    };
    // On mount, and again when a first word is saved from the empty page or a
    // round is left (readAgain).
  }, [loadRound]);
  const readAgain = () => {
    setRead(null);
    setReadFailed(false);
    setErrorMessage("");
    setLoadRound((round) => round + 1);
  };

  /*
   * Nothing saved yet (Chi, 2026-12-05). The page used to open on a slab
   * reading "0 cards ready" with its key greyed out, a free-practice key
   * counting 0, a radar with nothing on it and a table of zeros. Now it says
   * there is nothing to review yet and offers the way to the first word —
   * the library's own first-word card, the lookup opening over this page.
   *
   * A word saved there shows up in the app-wide library; the queue is read
   * again then, so the page fills in under the closing sheet.
   */
  const noWords = !loading && !loadError && !errorMessage && allWords.length === 0;
  const savedCount = library?.length ?? 0;
  const [seenSaved, setSeenSaved] = useState(savedCount);
  if (savedCount !== seenSaved) {
    setSeenSaved(savedCount);
    if (noWords && savedCount > seenSaved) readAgain();
  }

  /*
   * Which languages the queue actually holds, and how many of each. Taken
   * from the whole library rather than from what is due, so the control does
   * not appear and vanish as words come up for review.
   */
  const languageCounts = allWords.reduce((counts, word) => {
    counts.set(word.termLanguage, (counts.get(word.termLanguage) ?? 0) + 1);
    return counts;
  }, new Map<LanguageCode, number>());

  const inReviewLanguage = (word: ReviewWord) =>
    !reviewLanguage || word.termLanguage === reviewLanguage;

  /* What is due, told apart: to review, and the day's few new words. */
  const today = planToday(dueWords.filter(inReviewLanguage), isFresh, metToday);
  const dueInLanguage = today.cards;
  const practice = practiceOf(allWords.filter(inReviewLanguage));
  /* Never asked, and nothing said of them yet (Chi, 2026-12-31: 快速分類). */
  const unsorted = allWords.filter((word) => word.fresh && !word.sorted && inReviewLanguage(word)).length;

  /* The collection behind a collection scope: its name, and which words are in it. */
  useEffect(() => {
    if (!scopeCollectionId) return;
    let active = true;
    readCollectionScope(createClient(), scopeCollectionId)
      .then((found) => {
        if (!active) return;
        setCollectionScope({
          id: scopeCollectionId,
          found: found ? { name: found.name, emoji: found.emoji, members: new Set(found.itemIds) } : null,
        });
      })
      .catch((error) => {
        console.error(error);
        if (active) setCollectionScope({ id: scopeCollectionId, found: null, failed: true });
      });
    return () => {
      active = false;
    };
  }, [scopeCollectionId]);

  /* A reminder's word, or the easiest few after days away: these begin by
     themselves, and with nothing in them this is the ordinary review page. */
  const itself = startsItself(scope) ? scope : null;
  const itselfWords = itself && !loading
    ? scopedReviewWords(itself.kind === "easy" ? dueWords : allWords, itself, null, null)
    : [];

  const scopeView: { state: "loading" | "gone" | "error" } | { state: "ready"; name: string; emoji?: string; words: ReviewWord[] } | null =
    !scopeRequested
      ? null
      : startsItself(scope)
      ? loading
        ? { state: "loading" }
        : itselfWords.length > 0
          ? { state: "ready", name: scope.kind === "word" ? itselfWords[0].term : t.stay.welcomeTitle, words: itselfWords }
          : null
      : !scope
        ? { state: "gone" }
        : scope.kind === "category"
          ? loading
            ? { state: "loading" }
            : { state: "ready", name: t.wordYumi.kinds[scope.category], words: scopedReviewWords(allWords, scope, null, scopeLanguage) }
          : collectionScope?.id !== scope.id || loading
            ? { state: "loading" }
            : collectionScope.failed
              ? { state: "error" }
              : !collectionScope.found
                ? { state: "gone" }
                : {
                    state: "ready",
                    name: collectionScope.found.name,
                    emoji: collectionScope.found.emoji,
                    words: scopedReviewWords(allWords, scope, collectionScope.found.members, scopeLanguage),
                  };

  const startSession = useCallback(
    async (selectedMode: Mode, only?: readonly string[]) => {
      if (startingRef.current) return;
      const inLanguage = (words: readonly ReviewWord[]) =>
        words.filter((word) => !reviewLanguage || word.termLanguage === reviewLanguage);
      const chosen = only ? new Set(only) : null;
      /* Free practice asks what has gone unasked longest first, so its
         rounds move through the library instead of dealing one twenty again. */
      const source = chosen
        ? inLanguage(selectedMode === "due" ? dueWords : selectedMode === "all" ? practiceOf(allWords) : allWords)
            .filter((word) => chosen.has(word.id))
        : selectedMode === "due"
          ? planToday(inLanguage(dueWords), isFresh, metToday).cards
          : practiceOf(inLanguage(allWords));
      /* One round, whatever it is a round of (Chi, 2026-12-27: 每輪最多 20 張). */
      const round = source.slice(0, ROUND_CARDS);

      if (source.length === 0) {
        return;
      }

      /* The round is opened on the server before the first card, so that one
         finished can add its own to what each answer paid. If it cannot be
         opened, the review still goes ahead, just without the round. */
      startingRef.current = true;
      setStarting(true);
      setErrorMessage("");
      const roundId = crypto.randomUUID();
      try {
        await beginReviewRound(round.map(word => word.id), roundId);
        roundRef.current = roundId;
      } catch (error) {
        console.error(error);
        roundRef.current = undefined;
      } finally {
        startingRef.current = false;
        setStarting(false);
      }
      setMode(selectedMode);
      tally.current = NOTHING_EARNED;
      setEarned(NOTHING_EARNED);
      if (Object.keys(getFamily().companions).length > 0) void loadRoundPet().catch(() => undefined);
      setQueue(round);
      setLater(source.slice(ROUND_CARDS));
      setIndex(0);
      setRevealedAt(null);
      setPhase("session");
      setLaunchToken((token) => token + 1);
    },
    [dueWords, allWords, metToday, reviewLanguage],
  );

  /* Started once for each address: coming back to it from the finished
     review, or pressing Back out of the cards, does not deal them again. */
  const startedItself = useRef<string | null>(null);
  const itselfIds = itselfWords.map((word) => word.id).join(" ");
  useEffect(() => {
    if (!itselfIds || phase !== "landing" || startedItself.current === scopeText) return;
    const timer = window.setTimeout(() => {
      startedItself.current = scopeText;
      void startSession("scope", itselfIds.split(" "));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [itselfIds, phase, scopeText, startSession]);

  /* With no signal, said over the keys and on the last screen: the answers are safe, and where. */
  const online = useOnline();
  const waitingAnswers = useWaitingAnswers();

  /** What a finished round offers next: the rest of its own cards, or, after
      one that began by itself, the rest of today's. */
  const next: { mode: Mode; words: ReviewWord[] } =
    later.length > 0
      ? { mode, words: later }
      : itself && mode === "scope"
        ? {
            mode: "due",
            words: planToday(
              dueWords.filter((word) => !queue.some((asked) => asked.id === word.id)),
              isFresh,
              metToday + queue.filter(isFresh).length,
            ).cards,
          }
        : { mode, words: [] };

  const currentWord = queue[index] as ReviewWord | undefined;
  /* The library's row, when it has heard of a later answer than the queue. */
  const row = currentWord ? library?.find((item) => item.id === currentWord.id) : undefined;
  const schedule =
    row && (row.review_count ?? 0) >= (currentWord?.schedule?.review_count ?? 0) ? row : currentWord?.schedule;

  async function handleGrade(grade: ReviewGrade, key: HTMLElement) {

    if (!currentWord || grading) {
      return;
    }

    setGrading(true);
    setErrorMessage("");

    try {
      const { update, ...paid } = await gradeCard({ ...schedule, id: currentWord.id }, grade, roundRef.current);
      count(withAnswer(tally.current, paid));
      if (paid.energy) {
        flyCapsule(key.getBoundingClientRect(), earnedRef.current?.getBoundingClientRect());
        interfaceSounds.capsule();
      }
      /*
       * The app-wide library learns the new schedule at once, as the card
       * book's grades do: Home's due count, the Daily Focus card and the
       * library read it, and they still said 12 after twelve cards were
       * reviewed until the app was opened again (the 2026-12-17 audit).
       */
      const known = vocabulary?.items.find((item) => item.id === currentWord.id);
      if (known) vocabulary?.updateItem({ ...known, ...update });
      // The tour's second chapter waits for one card reviewed.
      announceHomeMoment("review-graded");
    } catch (error) {
      console.error(error);
      setErrorMessage(copy.saveError);
      setGrading(false);
      // Do not tell the reader a grade was recorded by moving on when it was
      // not. The same card remains available for an explicit retry.
      return;
    }

    if (index + 1 >= queue.length) {
      setGrading(false);
      // The few cards after days away are done: nothing more is said about it.
      forgetAway();
      setCompanions(getFamily().companions);
      setPhase("complete");
      return;
    }

    // Still "grading" while the card slides, so it cannot be graded twice.
    await moveCard(NEXT_CARD, () => {
      setIndex((current) => current + 1);
      setRevealedAt(null);
    });
    setGrading(false);
  }

  /** Turns the card over to its answer. */
  function reveal() {
    if (!revealed) void moveCard(TURN_OVER, () => setRevealedAt(Date.now()));
  }

  if (phase === "session" && currentWord) {
    const remaining = queue.length - index;
    const progress = Math.round((index / queue.length) * 100);

    return (
      <Screen contentClassName="flex flex-col pb-0!" data-coach-tuck="">
        {isCosmic && <MissionLaunchStage key={launchToken} />}
        {/* The deck dealt under a lamp (components/review/ReviewOpening.tsx). */}
        <Suspense fallback={null}>
          {canAnimate() ? <ReviewOpening key={launchToken} cardRef={cardRef} total={queue.length} cosmic={isCosmic} /> : null}
        </Suspense>

        <div
          className="px-4 pb-4"
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 1.5rem)" }}
        >
          <button
            type="button"
            onClick={() => {
              // The queue is read again, so the cards just graded are not
              // dealt a second time (graded twice in a minute, a new word
              // went from one day to six).
              readAgain();
              setPhase("landing");
            }}
            aria-label={t.common.back}
            className="hit-44 relative inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition hover:bg-black/[0.04]"
          >
            <BackIcon />
          </button>

          <div className="mt-3 flex items-start justify-between gap-3">
            <div>
              {/* The title every page wears, here for the session (Chi,
                  2026-11-15). */}
              <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-ink-faint">
                <span className="hud-led" aria-hidden="true" />
                {copy.sessionEyebrow}
              </p>
              <h1 className={`mt-1 ${PAGE_TITLE_CLASS}`}>
                <TitleText text={copy.sessionTitle} />
              </h1>
            </div>

            <p className="shrink-0 pt-1 text-sm font-bold text-black" data-review-count="">
              {index + 1} / {queue.length}
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-ink-soft">
            <span>{copy.remaining.replace("{count}", String(remaining))}</span>
            <EarnedCount ref={earnedRef} earned={earned} />
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]" data-review-bar="">
            <div
              className="h-full w-full rounded-full bg-black transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(${progress - 100}%)` }}
            />
          </div>

          <div ref={cardRef} className="mt-6 rounded-[28px] border border-line bg-white p-6 will-change-transform">
            <div className="flex items-center justify-between">
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                {copy.vocabulary}
              </p>
              <div className="flex items-center gap-2">
                <LanguageOriginBadge
                  language={currentWord.translationLanguage}
                  size="sm"
                />

                <SpeakKey
                  text={currentWord.translation}
                  lang={getLanguage(currentWord.translationLanguage).speechTag}
                  label={insertValues(
                    t.vocabulary.detail.listenAriaLabel,
                    { text: currentWord.translation },
                  )}
                  iconSize={13}
                  className="hit-44 relative flex h-9 w-9 items-center justify-center rounded-full border border-line"
                />
              </div>
            </div>

            <p ref={promptRef} tabIndex={-1} className="mt-4 text-[2.25rem] font-bold tracking-[-0.02em]" data-review-word="">
              <SpokenText
                text={currentWord.translation}
                lang={getLanguage(currentWord.translationLanguage).speechTag}
              />
            </p>

            {/*
              How to say it, written down.

              This screen had a speaker key and no reading at all — 686 lines
              of the one surface where somebody is actively trying to recall a
              word, and nothing on it said how the word sounds unless they
              could play audio. On a train, in a lecture, next to a sleeping
              child, the card was mute and silent both.

              PronunciationBlock is the rule already written down elsewhere in
              the app: IPA for en, es, fr and it, and zhuyin *and* pinyin for
              Traditional Chinese — both, not whichever came back first. It
              fetches its own, batched into one request per language per tick,
              so a review session of forty cards is a request rather than
              forty.
            */}
            <PronunciationBlock
              className="mt-2"
              entries={[
                {
                  text: currentWord.translation,
                  language: currentWord.translationLanguage,
                },
              ]}
            />

            {revealed && (
              <>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-5">
                  <div className="min-w-0">
                    <p ref={answerRef} tabIndex={-1} className="scroll-mb-44 break-words text-2xl font-bold">
                      <SpokenText
                        text={currentWord.term}
                        lang={getLanguage(currentWord.termLanguage).speechTag}
                      />
                    </p>

                    <PronunciationBlock
                      className="mt-1.5"
                      entries={[
                        {
                          text: currentWord.term,
                          language: currentWord.termLanguage,
                        },
                      ]}
                    />
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <LanguageOriginBadge
                      language={currentWord.termLanguage}
                      size="sm"
                    />

                    <SpeakKey
                      text={currentWord.term}
                      lang={getLanguage(currentWord.termLanguage).speechTag}
                      label={insertValues(
                        t.vocabulary.detail.listenAriaLabel,
                        { text: currentWord.term },
                      )}
                      iconSize={13}
                      className="hit-44 relative flex h-9 w-9 items-center justify-center rounded-full border border-line"
                    />
                  </div>
                </div>

                {/*
                  Each example in the voice of the language it is written in,
                  read off the word rather than assumed. The two used to be
                  hard-coded en-US and zh-TW, so a French card's example was
                  read aloud in Mandarin.
                */}
                {(
                  [
                    [currentWord.termExample, currentWord.termLanguage],
                    [
                      currentWord.translationExample,
                      currentWord.translationLanguage,
                    ],
                  ] as const
                ).map(([example, language]) =>
                  example ? (
                    <div
                      key={language}
                      className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3"
                    >
                      <p className="min-w-0 text-sm leading-6">
                        <SpokenText text={example} lang={getLanguage(language).speechTag} tapToStart />
                      </p>
                      <SpeakKey
                        text={example}
                        lang={getLanguage(language).speechTag}
                        label={insertValues(
                          t.vocabulary.detail.listenAriaLabel,
                          { text: example },
                        )}
                        iconSize={13}
                        className="flex h-9 w-9 shrink-0 items-center justify-center"
                      />
                    </div>
                  ) : null,
                )}
              </>
            )}
          </div>
        </div>

        {/* Its keys stand where the dock does and the tour's card would: both
            step aside while a card is up, and the tour's light rings them
            (data-coach-tuck above; TutorialCoach). */}
        <ReviewKeys
          word={schedule}
          revealedAt={revealedAt}
          busy={grading}
          error={errorMessage}
          note={online ? undefined : copy.keptOnPhone}
          onReveal={reveal}
          onGrade={(grade, key) => void handleGrade(grade, key)}
        />
      </Screen>
    );
  }

  if (phase === "complete") {
    /*
     * The same result in both modes. Cosmic Mode reframes it as a mission and
     * gives it a moment of orbital alignment around it, but the count is the
     * count: no score, and the capsules under it are the ones the database
     * answered with, card by card.
     */
    /* In Standard, the lines rise in one after another under Yumi. */
    const rise = (order: number, className: string) => ({
      className: isCosmic ? className : `${className} ${riseClassName}`,
      style: { "--rise-index": order } as CSSProperties,
    });
    const nextRound = Math.min(ROUND_CARDS, next.words.length);
    const summary = (
      <>
        {isCosmic ? (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black text-2xl text-white">
            ✓
          </div>
        ) : (
          <ReviewCelebration />
        )}
        <p {...rise(0, "mt-5 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint")}>
          {isCosmic
            ? t.cosmic.mission.completeEyebrow
            : mode === "due"
              ? copy.today
              : mode === "weak"
                ? t.weakSpots.title
                : mode === "scope" && scopeView?.state === "ready"
                  ? scopeView.name
                  : copy.freePractice}
        </p>
        <h1 {...rise(1, "mt-1 text-2xl font-bold")}>{copy.completeTitle}</h1>
        <p {...rise(2, "mt-2 max-w-xs text-ink-soft")}>
          {plural(
            queue.length,
            locale,
            copy.completedReviewsOne,
            copy.completedReviews,
          )}
          {" "}
          {itself?.kind === "easy" ? t.stay.enough : copy.completeDescription}
        </p>

        {/* What it paid, and who it fed (Chi, 2026-12-28). */}
        <RoundEarned earned={earned} round={launchToken} {...rise(3, "")} />
        {waitingAnswers > 0 ? (
          <p {...rise(3, "mt-4 max-w-xs text-[0.8125rem] leading-5 text-ink-soft")} role="status" data-review-kept="">
            {plural(waitingAnswers, locale, copy.keptUntilSignalOne, copy.keptUntilSignal, { count: waitingAnswers.toLocaleString(locale) })}
          </p>
        ) : null}
        {earned.counted > 0 && Object.keys(companions).length > 0 ? (
          <Suspense fallback={null}>
            <RoundPet companions={companions} counted={earned.counted} {...rise(4, "")} />
          </Suspense>
        ) : null}

        <Link
          href={exitHref}
          {...rise(5, "mt-6 flex h-12 items-center justify-center gap-2 rounded-full bg-black px-6 text-sm font-semibold text-white")}
        >
          {exitLabel}
        </Link>

        {/* The next round is offered, never pushed: after one word from a
            reminder or the easy few, and between rounds of a longer day. */}
        {nextRound > 0 ? (
          <button
            type="button"
            aria-busy={starting}
            disabled={starting}
            onClick={() => void startSession(next.mode, next.words.map((word) => word.id))}
            data-review-rest=""
            {...rise(6, "mt-3 flex min-h-12 items-center justify-center rounded-full border border-line px-6 py-2 text-sm font-semibold disabled:opacity-50")}
          >
            {plural(nextRound, locale, t.stay.restOne, t.stay.restOther, { count: nextRound.toLocaleString(locale) })}
          </button>
        ) : null}
        {next.words.length > nextRound ? (
          <p {...rise(7, "mt-2 text-xs text-ink-soft")} data-review-later="">
            {insertValues(copy.remaining, { count: next.words.length.toLocaleString(locale) })}
          </p>
        ) : null}
      </>
    );

    return (
      <Screen>
        <div
          className="flex min-h-[70dvh] flex-col items-center justify-center px-4 text-center"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          {isCosmic ? (
            <MissionCompleteStage>
              <div className="flex flex-col items-center">{summary}</div>
            </MissionCompleteStage>
          ) : (
            summary
          )}
        </div>
      </Screen>
    );
  }

  /** "20 at a time", beside a key that starts more than one round of cards. */
  const roundSize = (className: string) => (
    <span className={`text-xs font-semibold ${className}`} data-review-round-size="">
      {insertValues(copy.roundSize, { count: ROUND_CARDS })}
    </span>
  );

  if (scopeView) {
    const ready = scopeView.state === "ready" ? scopeView : null;
    const count = ready?.words.length ?? 0;
    return (
      <Screen>
        <PageTitle
          back={{ href: exitHref, label: exitLabel }}
          eyebrow={copy.eyebrow}
          title={copy.title}
          mark={<FeatureMark feature="review" />}
        />
        <div className="px-4 sm:px-6">
          {(errorMessage || loadError) && <p className="mt-4 text-sm font-semibold text-red-600">{errorMessage || loadError}</p>}
          <section
            data-review-scope={scopeView.state}
            aria-busy={scopeView.state === "loading"}
            className="ob-slab ob-edge mt-6 rounded-[28px] bg-black p-6 text-white"
          >
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-invert-faint">
              {scopeLanguage ? getLanguage(scopeLanguage).endonym : t.vocabulary.language.allLanguages}
            </p>
            {scopeView.state === "loading" ? (
              <p className="hud-figure mt-3 text-[2.5rem] font-bold leading-none">…</p>
            ) : ready ? (
              <>
                <h2 className="mt-2 text-xl font-bold">
                  {ready.emoji ? <span aria-hidden="true">{ready.emoji} </span> : null}
                  {insertValues(copy.scope.title, { name: ready.name })}
                </h2>
                {count > 0 ? (
                  <>
                    <p className="hud-figure mt-4 text-[2.5rem] font-bold leading-none">{count}</p>
                    <p className="mt-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-invert-faint">
                      {plural(count, locale, copy.scope.countOne, copy.scope.count)}
                    </p>
                    <span role="list" aria-label={copy.dueWordsLabel} className="mt-4 flex flex-wrap gap-1.5">
                      {ready.words.slice(0, DUE_WORDS_SHOWN).map((word) => (
                        <span
                          key={word.id}
                          role="listitem"
                          className="max-w-full truncate rounded-full bg-[color-mix(in_oklab,currentColor_14%,transparent)] px-3 py-1 text-[0.8125rem] font-semibold"
                        >
                          {word.term}
                        </span>
                      ))}
                      {count > DUE_WORDS_SHOWN ? (
                        <span role="listitem" className="rounded-full px-2 py-1 text-[0.8125rem] font-semibold text-ink-invert-faint">
                          {insertValues(copy.moreWords, { count: count - DUE_WORDS_SHOWN })}
                        </span>
                      ) : null}
                    </span>
                    <button
                      type="button"
                      aria-busy={starting}
                      disabled={starting}
                      onClick={() => void startSession("scope", ready.words.map((word) => word.id))}
                      className="mt-5 flex w-full items-center justify-between border-t border-white/10 pt-4 text-left text-sm font-semibold disabled:opacity-50"
                    >
                      <span>{copy.scope.start}</span>
                      <span className="flex items-center gap-2">
                        {count > ROUND_CARDS ? roundSize("text-ink-invert-faint") : null}
                        <ArrowRightIcon />
                      </span>
                    </button>
                  </>
                ) : (
                  <p className="mt-3 text-sm text-ink-invert-faint">{copy.scope.empty}</p>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-ink-invert-faint">
                {scopeView.state === "error" ? copy.loadError : copy.scope.gone}
              </p>
            )}
          </section>
          {scopeView.state !== "loading" && count === 0 ? (
            <Link
              href={exitHref}
              className="ob-key mt-4 flex h-12 items-center justify-center rounded-full border border-line px-5 text-sm font-semibold"
            >
              {exitLabel}
            </Link>
          ) : null}
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <PageTitle
        back={{
          href: exitHref,
          label: exitLabel,
        }}
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        /* Practice's key lands here from Yumi's halo (Chi, 2026-11-12). */
        mark={<FeatureMark feature="review" />}
        /* Today's words read aloud, for a walk or a ride (Chi, 2026-11-15).
           Nothing to read aloud before the first word. */
        action={noWords ? undefined : (
          <Link
            href="/listen"
            className="listen-entry flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[0.75rem] font-semibold"
          >
            <Headphones size={14} strokeWidth={1.9} aria-hidden="true" />
            {t.listen.open}
          </Link>
        )}
      />
      {/* Its cards turn over as the page opens (FlipArrival; Chi, 2026-11-30). */}
      <FlipArrival ready={!loading} className="px-4 sm:px-6">

        {(errorMessage || loadError) && (
          <p className="mt-4 text-sm font-semibold text-red-600">
            {errorMessage || loadError}
          </p>
        )}

        {noWords ? (
          <div className="mt-5" data-flip="lead">
            <FirstWordCard
              eyebrow={copy.eyebrow}
              title={copy.emptyTitle}
              description={copy.emptyDescription}
            />
          </div>
        ) : (
          <>
            {/* After days away, the easiest few before the whole pile (Chi, 2026-12-21: 久沒來的人的歡迎回來). */}
            {away !== null && dueWords.length > EASY_CARDS ? (
              <button
                type="button"
                data-flip=""
                data-review-welcome=""
                aria-busy={starting}
                disabled={starting}
                onClick={() => void startSession("scope", easiestDue(dueWords).map((word) => word.id))}
                className="hud-panel mt-4 flex w-full items-center justify-between gap-3 rounded-[22px] border border-line bg-white px-5 py-4 text-left disabled:opacity-50"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{t.stay.welcomeTitle}</span>
                  <span className="mt-0.5 block text-[0.8125rem] text-ink-soft">
                    {insertValues(t.stay.welcomeOther, { count: EASY_CARDS })}
                  </span>
                </span>
                <ArrowRightIcon />
              </button>
            ) : null}

            {/* A milestone worth sharing, offered once (Chi, 2026-11-15). */}
            <MilestoneBanner from={recapFromReview(door)} />

            {/* On Sundays and Mondays, the week's card is ready (Chi, 2026-11-15:
                每週回顧卡). Read from the reader's own clock, after hydration. */}
            {recapDay ? (
              <Link
                href={recapHref}
                data-flip=""
                className="hud-panel recap-banner mt-4 flex items-center justify-between gap-3 rounded-[22px] border border-line bg-white px-5 py-4"
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span className="hud-led" data-state="alert" aria-hidden="true" />
                  {t.recap.banner}
                </span>
                <span className="text-[0.8125rem] font-semibold text-ink-soft">{t.recap.open} →</span>
              </Link>
            ) : null}

            {/*
              Which language this session is in — shown only once there is more
              than one to choose between, because a control with a single option
              is a statement, not a choice.

              Chips rather than a sheet: there are at most five, the row is the
              first thing above the queue it governs, and seeing the counts side
              by side is the point.
            */}
            {languageCounts.size > 1 ? (
              <div
                className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="group"
                aria-label={t.vocabulary.language.filterAriaLabel}
              >
                {[null, ...languageCounts.keys()].map((code) => {
                  const selected = reviewLanguage === code;
                  const count = code
                    ? (languageCounts.get(code) ?? 0)
                    : allWords.length;

                  return (
                    <button
                      key={code ?? "all"}
                      type="button"
                      onClick={() => setReviewLanguage(code)}
                      aria-pressed={selected}
                      className={`flex h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[0.8125rem] font-semibold transition ${
                        selected
                          ? "border-black bg-black text-white"
                          : "border-line bg-white text-ink-soft"
                      }`}
                    >
                      {code ? (
                        <LanguageOriginBadge
                          language={code}
                          size="sm"
                          className={
                            selected ? "!border-white/25 !bg-white/15" : ""
                          }
                        />
                      ) : null}

                      <span>
                        {code
                          ? getLanguage(code).endonym
                          : t.vocabulary.language.allLanguages}
                      </span>

                      <span
                        className={
                          selected ? "text-white/70" : "text-ink-faint"
                        }
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <button
              type="button"
              aria-busy={starting}
              onClick={() => void startSession("due")}
              disabled={loading || starting || dueInLanguage.length === 0}
              data-flip="lead"
              /* The tour's review step starts here, or at free practice
                 when nothing is due (TutorialCoach). */
              data-coach-target={dueInLanguage.length > 0 ? "review-start" : undefined}
              className="ob-slab ob-edge mt-6 block w-full overflow-clip rounded-[28px] bg-black p-6 text-left text-white transition active:scale-[0.99] disabled:opacity-50"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-invert-faint">
                  {copy.today}
                </p>
                <p className="text-xs text-ink-invert-faint">{copy.introLineOne}</p>
              </div>

              <p className="hud-figure mt-3 text-[2.5rem] font-bold leading-none" data-flip-count="">
                {loading ? "…" : dueInLanguage.length}
              </p>
              <p className="mt-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-invert-faint">
                {!loading && dueInLanguage.length === 1 ? copy.cardReady : copy.cardsReady}
              </p>
              {/* What they are, and what is kept for another day (Chi, 2026-12-27). */}
              {!loading && today.review > 0 && today.fresh > 0 ? (
                <p className="mt-2 text-[0.8125rem] font-semibold" data-review-plan="">
                  {insertValues(copy.plan, { review: today.review.toLocaleString(locale), fresh: today.fresh.toLocaleString(locale) })}
                </p>
              ) : null}
              {!loading && today.waiting > 0 ? (
                <p className="mt-1.5 text-[0.8125rem] leading-5 text-ink-invert-faint" data-review-waiting="">
                  {insertValues(copy.newWaiting, { count: today.waiting.toLocaleString(locale), perDay: NEW_A_DAY })}
                </p>
              ) : null}

              {/*
                Which words they are (Chi, 2026-11-13). A first reader was told
                one card was ready and could not tell which: a number alone asks
                to be trusted, and a reader deciding whether to start wants to
                know what they are starting on. The first few, in the order the
                round will ask them, and how many more. Spans with list roles,
                since this is all inside the slab's one button.
              */}
              {!loading && dueInLanguage.length > 0 ? (
                <span
                  role="list"
                  aria-label={copy.dueWordsLabel}
                  data-review-due-words=""
                  className="mt-4 flex flex-wrap gap-1.5"
                >
                  {dueInLanguage.slice(0, DUE_WORDS_SHOWN).map((word) => (
                    <span
                      key={word.id}
                      role="listitem"
                      className="max-w-full truncate rounded-full bg-[color-mix(in_oklab,currentColor_14%,transparent)] px-3 py-1 text-[0.8125rem] font-semibold"
                    >
                      {word.term}
                    </span>
                  ))}
                  {dueInLanguage.length > DUE_WORDS_SHOWN ? (
                    <span
                      role="listitem"
                      className="rounded-full px-2 py-1 text-[0.8125rem] font-semibold text-ink-invert-faint"
                    >
                      {insertValues(copy.moreWords, {
                        count: dueInLanguage.length - DUE_WORDS_SHOWN,
                      })}
                    </span>
                  ) : null}
                </span>
              ) : null}

              {/* What answering pays, before the first card. */}
              {!loading && dueInLanguage.length > 0 ? (
                <p className="mt-4 flex items-start gap-2 text-[0.8125rem] leading-5 text-ink-invert-faint" data-review-pays="">
                  <EnergyCookie className="mt-0.5 h-4 w-4 shrink-0" />
                  {copy.pays}
                </p>
              ) : null}

              {/* In view however short the screen and however much stands above it (app/globals.css). */}
              <div className="slab-foot mt-5 flex items-center justify-between gap-3 pt-4 text-sm font-semibold" data-review-start-line="">
                <span>{copy.startReview}</span>
                <span className="flex items-center gap-2">
                  {dueInLanguage.length > ROUND_CARDS ? roundSize("text-ink-invert-faint") : null}
                  <ArrowRightIcon />
                </span>
              </div>
            </button>

            {/* More new words than a day brings out: the reader may know many of them already. */}
            {!loading && unsorted > NEW_A_DAY ? (
              <Link
                href={`/review/sort?from=${recapFromReview(door)}${reviewLanguage ? `&lang=${reviewLanguage}` : ""}`}
                data-flip=""
                data-review-sort=""
                className="hud-panel mt-4 flex items-center justify-between gap-4 rounded-[22px] border border-line bg-white px-5 py-4"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{t.quickSort.title}</span>{" "}
                  <span className="mt-0.5 block text-pretty text-[0.8125rem] leading-5 text-ink-soft">
                    {insertValues(t.quickSort.intro, { count: unsorted.toLocaleString(locale) })}
                  </span>
                </span>
                <span className="shrink-0"><ArrowRightIcon /></span>
              </Link>
            ) : null}

            <div className="hud-panel mt-4 rounded-[28px] border border-line bg-white p-6" data-flip="">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-white">
                  <InfinityIcon />
                </div>
                <p className="text-lg font-bold">{copy.freePractice}</p>
              </div>

              <p className="mt-2 text-sm text-ink-soft">
                {copy.freePracticeDescription}
              </p>

              <button
                type="button"
                aria-busy={starting}
                onClick={() => void startSession("all")}
                disabled={loading || starting || practice.length === 0}
                data-coach-target={dueInLanguage.length === 0 ? "review-start" : undefined}
                className="ob-key mt-4 flex h-14 w-full items-center justify-between rounded-2xl bg-black px-5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
              >
                {copy.practiceAllWords}
                <span>{loading ? "…" : practice.length}</span>
              </button>
              {practice.length > ROUND_CARDS ? <p className="mt-2 text-right">{roundSize("text-ink-soft")}</p> : null}
            </div>

            {/* Where the reader is weakest, and a key for just those words. */}
            <div data-flip="" data-flip-radar="">
              <WeakSpotRadar
                onPractice={(ids) => void startSession("weak", ids)}
                disabled={loading || starting}
              />
            </div>

            <div className="mt-7" data-flip="">
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                {copy.queueData}
              </p>

              <div className="mt-2 divide-y divide-line border-y border-line">
                <div className="flex items-center justify-between py-3 text-sm">
                  <span className="text-ink-soft">{copy.ready}</span>
                  <span className="font-bold">
                    {loading ? "…" : dueInLanguage.length}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3 text-sm">
                  <span className="text-ink-soft">{copy.freePractice}</span>
                  <span className="font-bold">
                    {loading ? "…" : practice.length}
                  </span>
                </div>
                <Link href={recapHref} className="flex items-center justify-between py-3 text-sm">
                  <span className="text-ink-soft">{t.recap.open}</span>
                  <span className="font-bold">→</span>
                </Link>
              </div>
            </div>
          </>
        )}
      </FlipArrival>
    </Screen>
  );
}
