"use client";


import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { getLanguage, getLanguageName, type LanguageCode } from "@/lib/languages";
import { fillLanguage } from "@/lib/i18n/format";
import { STORES, readRecord, writeRecord } from "@/lib/offline/db";
import { Headphones, Orbit, SlidersHorizontal } from "lucide-react";
import Link from "next/link";

import SignalControlSheet from "@/components/discover/SignalControlSheet";
import YumiRefreshKey from "@/components/discover/YumiRefreshKey";
import useCosmicMode from "@/hooks/useCosmicMode";
import { prepareNewsWind } from "@/lib/discover/newsWindDay";
import useSignalRadar from "@/hooks/discover/useSignalRadar";
import { track } from "@/lib/analytics/track";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";

import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import { SLOW_NETWORK_MS, reportSlowNetwork } from "@/hooks/useOnline";
import { createNote } from "@/lib/notes/clientRepository";
import { notifyPushEvent } from "@/lib/push/eventsClient";
import type { SpeechLanguage } from "@/lib/speech";
import { getSpoken, playSpoken, stopSpoken } from "@/lib/spokenWords";
import { useSpokenProgress, useSpokenRun } from "@/components/speech/Spoken";
import { encodeNewsCardMessage } from "@/lib/messages/newsCard";
import { listFriends, getOrCreateConversationWithFriend, type FriendProfile } from "@/lib/friends";
import PageTitle from "@/components/foundation/layout/PageTitle";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { createNoteContent, noteLabelsFor } from "@/lib/news/noteContent";

import CompactStoryRow from "@/components/discover/CompactStoryRow";
import FeaturedStoryCard from "@/components/discover/FeaturedStoryCard";
import StoryDetailSheet from "@/components/discover/StoryDetailSheet";
import useRetainedWhileClosing from "@/components/foundation/overlays/useRetainedWhileClosing";
import VocabularyDrawer from "@/components/discover/VocabularyDrawer";
import FriendPickerModal from "@/components/vocabulary/FriendPickerModal";
import {
  DISCOVER_COLORS,
  isImageFriendlyCategory,
  type AudioPlaybackMode,
  type DailyNewsCard,
  type SpeechRate,
} from "@/components/discover/types";

type DailyNewsResponse = {
  cards: DailyNewsCard[];
  generatedAt: string;
  /* True when the pool has nothing this reader has not already been shown. */
  exhausted?: boolean;
};

/**
 * Tells the server which cards this reader has now been shown.
 *
 * Fire-and-forget on purpose. It is bookkeeping that makes the *next*
 * refresh better, and a reader should never wait on it or see it fail — the
 * cost of losing one call is a card repeating later, which is smaller than
 * any error it could raise instead.
 */
function recordSeen(cards: DailyNewsCard[]) {
  const itemIds = cards
    .map((card) => card.itemId)
    .filter((id): id is string => typeof id === "string");

  if (itemIds.length === 0) return;

  void fetch("/api/daily-news/seen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ itemIds }),
    keepalive: true,
  }).catch(() => {
    // Deliberately silent — see above.
  });
}

/*
 * What went wrong, as a kind. The screen turns it into a sentence in the
 * reader's display language when it renders, so switching language while
 * the message is up switches the message too. The route's own `error` text
 * is English and stays in the logs.
 */
type DailyNewsError = "" | "not-generated" | "load-failed" | "save-failed";

class DailyNewsLoadFailure extends Error {
  constructor(readonly kind: "not-generated" | "load-failed") {
    super(`Daily news failed: ${kind}`);
  }
}

/*
 * Deliberately touches no state, so both the mount effect and the refresh
 * control can await it and apply the result on their own terms.
 */
async function fetchDailyNews(
  signal: AbortSignal
): Promise<DailyNewsResponse> {
  const response = await fetch("/api/daily-news", {
    method: "GET",
    cache: "no-store",
    signal,
    headers: { Accept: "application/json" },
  });

  const payload = (await response.json()) as
    | DailyNewsResponse
    | { error: string; code?: string };

  if (!response.ok || "error" in payload) {
    throw new DailyNewsLoadFailure(
      "error" in payload && payload.code === "not-generated"
        ? "not-generated"
        : "load-failed"
    );
  }

  return payload;
}

function LoadingHero() {
  return (
    <section className="mt-8">
      <div className="mb-6">
        <div className="h-9 w-40 animate-pulse rounded-lg bg-black/[0.06]" />

        <div className="mt-2 h-4 w-64 animate-pulse rounded bg-black/[0.05]" />
      </div>

      <div className="space-y-3">
        <div
          className="h-64 animate-pulse rounded-[24px]"
          style={{ backgroundColor: DISCOVER_COLORS.card }}
        />

        <div
          className="h-40 animate-pulse rounded-[24px]"
          style={{ backgroundColor: DISCOVER_COLORS.card }}
        />
      </div>
    </section>
  );
}


function formatPublishedTime(
  value: string,
  copy: TranslationDictionary["discover"],
  locale: string
) {
  const publishedDate = new Date(value);

  if (Number.isNaN(publishedDate.getTime())) {
    return copy.recently;
  }

  const difference = Date.now() - publishedDate.getTime();
  const minutes = Math.max(0, Math.floor(difference / 60_000));

  if (minutes < 1) {
    return copy.justNow;
  }

  if (minutes < 60) {
    return copy.minutesAgo.replace("{count}", String(minutes));
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return copy.hoursAgo.replace("{count}", String(hours));
  }

  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
  }).format(publishedDate);
}

function categoryLabel(
  category: string,
  copy: TranslationDictionary["discover"]
) {
  const key = category
    .trim()
    .toLowerCase() as keyof TranslationDictionary["discover"]["categories"];

  return copy.categories[key] ?? category;
}

function createPartnerMessage(card: DailyNewsCard) {
  return encodeNewsCardMessage({
    titles: card.titles,
    summaries: card.summaries,
    vocabulary: card.vocabulary.map((item) => ({
      texts: item.texts,
      partOfSpeech: item.partOfSpeech,
      examples: item.examples,
    })),
    sourceName: card.sourceName,
    sourceUrl: card.sourceUrl,
  });
}

/** Where the last batch that arrived is kept, for a reader with no signal. */
const NEWS_CACHE_KEY = "news:lastBatch";

/** The name of a story's full play, which its audio rail watches. */
function storyRun(id: string) {
  return `story:${id}`;
}

/* The arrival's wind and its canvas: a chunk of their own, fetched with
   the page; the page is already hidden under it (prepareNewsWind). */
const NewsWind = dynamic(() => import("@/components/discover/NewsWind"), { ssr: false });
/* The laser scan's beam and hologram tag, for a word held in a story. */
const LaserScanHost = dynamic(() => import("@/components/discover/LaserScanHost"), { ssr: false });
/* Today's signal map, fetched when first opened. */
const SignalStarMap = dynamic(() => import("@/components/discover/SignalStarMap"), { ssr: false });

export default function DailyNews() {
  const { t, locale, language: interfaceLanguage } = useTranslation();
  const copy = t.discover;

  const { learningLanguage, pair } = useDisplayLanguages();
  const [primaryLanguage, secondaryLanguage] = pair;

  const [cards, setCards] = useState<DailyNewsCard[]>([]);


  /** Which language the batch on screen was fetched for. */
  const loadedLanguageRef = useRef<LanguageCode | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  /* The arrival (Chi, 2026-11-28): the page waits under a wind of today's
     letters and condenses out of it; a refresh from the logo blows a gust. */
  const windStage = useRef<HTMLDivElement | null>(null);
  const [starMapOpen, setStarMapOpen] = useState(false);
  const [starMapBuilt, setStarMapBuilt] = useState(false);
  const [gustKey, setGustKey] = useState(0);
  const cosmic = useCosmicMode();
  useLayoutEffect(() => {
    if (windStage.current) prepareNewsWind(windStage.current);
  }, []);
  const [error, setError] = useState<DailyNewsError>("");

  /*
   * The last batch that arrived, kept on the device.
   *
   * Discover is the screen a reader opens on a train, and it used to be
   * the emptiest one there: the pool lives on the server and the service
   * worker deliberately does not cache API calls, so no signal meant no
   * stories at all. Yesterday's are worth far more than an error message.
   *
   * Only for the language they were fetched in — a cached French feed is
   * not an answer for someone now learning Italian, and showing it would
   * be the same fallback this whole change removed from everywhere else.
   * The language is passed rather than closed over so this stays stable
   * and the mount effect is not torn down by a change it handles itself.
   */
  const feedOwner = useRef<string | null>(null);
  const loadFromDevice = useCallback(async (language: LanguageCode, signal: AbortSignal, freshOnly = false) => {
    const { data: { session } } = await createClient().auth.getSession().catch(() => ({ data: { session: null } }));
    if (signal.aborted || !session?.user.id) return false;
    feedOwner.current = session.user.id;
    const stored = await readRecord<{
      cards: DailyNewsCard[]; language: string; day: string; generatedAt: string;
    }>(STORES.kv, `${NEWS_CACHE_KEY}:${session.user.id}:${language}`);
    if (signal.aborted || !stored?.cards?.length || stored.language !== language) return false;
    if (freshOnly && stored.day !== new Date().toLocaleDateString("en-CA")) return false;
    setCards(stored.cards);
    setLoading(false);
    return true;
  }, []);
  const [notice, setNotice] = useState("");

  const [savedCardIds, setSavedCardIds] = useState<Set<string>>(new Set());
  const [savingCardId, setSavingCardId] = useState<string | null>(null);
  const [speechRate, setSpeechRate] = useState<SpeechRate>(1);

  // "Hide story" is a lightweight, session-only affordance — there's no
  // backend column for it, so it simply filters the current view rather
  // than persisting a dismissal.
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());

  /*
   * The Signal Controls surface, and the one filter it carries that is real.
   *
   * Topics are a view over the cards already loaded rather than a request
   * parameter — the feed is a single daily batch, so filtering it locally is
   * both instant and honest. An empty set means no filter at all, which is why
   * everything downstream tests for size rather than membership.
   */
  const [controlsOpen, setControlsOpen] = useState(false);
  const [selectedTopics, setSelectedTopics] = useState<Set<string>>(new Set());

  const [detailCardId, setDetailCardId] = useState<string | null>(null);
  useEffect(() => {
    const opened = cards.find(card => card.id === detailCardId);
    if (opened) recordSeen([opened]);
  }, [detailCardId, cards]);

  // Decoupled from detailCardId so the featured card's "Explore this
  // image" action can open the vocabulary drawer directly, without also
  // opening the full detail sheet.
  const [vocabDrawerCardId, setVocabDrawerCardId] = useState<string | null>(
    null
  );

  // Unified "send to partner" flow — a friend-picker modal shared with the
  // Vocabulary page (components/vocabulary/FriendPickerModal.tsx) rather
  // than the old sessionStorage-draft + navigate-to-/messages detour.
  const [sendModalCardId, setSendModalCardId] = useState<string | null>(null);
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsError, setFriendsError] = useState("");
  const [sendingFriendId, setSendingFriendId] = useState<string | null>(null);
  const friendsLoadedRef = useRef(false);

  // Featured-story "audio rail" playback (Play full story / language
  // toggle / progress). The run is named for its story, and the shared
  // speech state (lib/spokenWords.ts) says whether it plays and how far it
  // has got, as it does for every other speaker on the page.
  const [audioMode, setAudioMode] =
    useState<AudioPlaybackMode>("primary");

  const requestControllerRef = useRef<AbortController | null>(null);

  /*
   * Reached only from the refresh control, never from an effect body, so it
   * is free to clear the notice and raise the spinner eagerly. The mount path
   * in the effect below repeats the request and apply steps instead of
   * calling this, because set-state-in-effect is a reachability check: an
   * effect may not call anything that writes state anywhere in its body,
   * however deep past an await it happens.
   */
  const loadNews = useCallback(
    async (isRefresh = false) => {
      requestControllerRef.current?.abort();

      const controller = new AbortController();

      requestControllerRef.current = controller;

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");
      setNotice("");

      try {
        const payload = await fetchDailyNews(controller.signal);

        /*
         * The feed used to compare generatedAt against the last batch to
         * decide whether anything had changed, because there was only ever
         * one batch a day to compare. The pool answers the question directly
         * now: `exhausted` means this reader has been shown everything it
         * holds, which is the only case where a refresh genuinely cannot
         * produce something new.
         */
        if (isRefresh && payload.exhausted) {
          setNotice(copy.sameBatchNotice);
        }

        if (controller.signal.aborted) return;

        setCards(payload.cards);

        void writeRecord(STORES.kv, {
          key: `${NEWS_CACHE_KEY}:${feedOwner.current}:${learningLanguage}`,
          cards: payload.cards,
          language: learningLanguage,
          day: new Date().toLocaleDateString("en-CA"),
          generatedAt: payload.generatedAt,
        });
      } catch (requestError) {
        if (
          requestError instanceof DOMException &&
          requestError.name === "AbortError"
        ) {
          return;
        }

        // The device's own copy first: an error belongs on screen only
        // when there is genuinely nothing to read.
        if (await loadFromDevice(learningLanguage, controller.signal)) return;

        setError(
          requestError instanceof DailyNewsLoadFailure
            ? requestError.kind
            : "load-failed"
        );
      } finally {
        if (!controller.signal.aborted) { setLoading(false); setRefreshing(false); }
      }
    },
    [copy, learningLanguage, loadFromDevice]
  );

  /*
   * The radar is a reader of this component's state, not a participant in it.
   *
   * It is handed the same three facts the refresh button already used —
   * refreshing, loading, error — plus the function that starts a scan, and it
   * cannot delay, retry or swallow a request. Everything it needs that the
   * feed has no reason to know (connection, reduced motion, the short windows
   * after a scan lands) lives in the hook. See §39 of the brief: animation
   * state must not become business state.
   */
  const radar = useSignalRadar({
    refreshing,
    loading,
    error: Boolean(error),
    onScan: () => {
      setGustKey((key) => key + 1);
      void loadNews(true);
    },
    onOpenControls: () => {
      track("radar.controls_opened");
      setControlsOpen(true);
    },
  });

  /*
   * Reloaded when the language changes, not only when the screen is.
   *
   * The pool is filtered server-side to cards that can lead in the language
   * being learned, so the batch already on screen belongs to the language it
   * was fetched under. Without this dependency, switching to Italian left a
   * feed of French stories sitting there until something happened to remount
   * the component — which, on a client-side navigation, may be never.
   *
   * `copy` covers the interface language for the same reason.
   */
  useEffect(() => {
    const controller = new AbortController();

    requestControllerRef.current = controller;

    /*
     * Cleared first on a reload, kept on the first pass.
     *
     * On mount the component is already empty and loading, which is what
     * made the eager half of loadNews unnecessary. On a language change it
     * is neither — and leaving the old batch up while the new one is
     * fetched shows the reader stories in the language they just left,
     * which is the exact thing they changed the setting to stop seeing.
     */
    if (loadedLanguageRef.current && loadedLanguageRef.current !== learningLanguage) {
      setCards([]);
      setLoading(true);
    }

    loadedLanguageRef.current = learningLanguage;

    async function loadOnMount() {
      /*
       * On a weak signal, the last batch while today's is on its way
       * (2026-11-10). A new day has no batch on the device yet, and the
       * request for it had no time limit: on a train the section spun for
       * as long as the signal took, with yesterday's stories right here.
       * After the same five seconds as every other read, they are shown,
       * and today's replace them if and when they come.
       */
      let showingCopy = false;
      let slowTimer: number | undefined;
      try {
        if (await loadFromDevice(learningLanguage, controller.signal, true)) return;
        if (controller.signal.aborted) return;
        slowTimer = window.setTimeout(() => {
          if (controller.signal.aborted) return;
          reportSlowNetwork();
          void loadFromDevice(learningLanguage, controller.signal).then((shown) => {
            if (shown) showingCopy = true;
          });
        }, SLOW_NETWORK_MS);
        const payload = await fetchDailyNews(controller.signal);

        if (controller.signal.aborted) return;

        setCards(payload.cards);

        void writeRecord(STORES.kv, {
          key: `${NEWS_CACHE_KEY}:${feedOwner.current}:${learningLanguage}`,
          cards: payload.cards,
          language: learningLanguage,
          day: new Date().toLocaleDateString("en-CA"),
          generatedAt: payload.generatedAt,
        });
      } catch (requestError) {
        if (
          requestError instanceof DOMException &&
          requestError.name === "AbortError"
        ) {
          return;
        }

        // The device's own copy first: an error belongs on screen only
        // when there is genuinely nothing to read.
        if (showingCopy || (await loadFromDevice(learningLanguage, controller.signal))) return;

        setError(
          requestError instanceof DailyNewsLoadFailure
            ? requestError.kind
            : "load-failed"
        );
      } finally {
        window.clearTimeout(slowTimer);
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadOnMount();

    return () => {
      // Via the ref, not the local controller: a refresh started after mount
      // replaces it, and that newer request is the one still in flight and
      // worth cancelling.
      requestControllerRef.current?.abort();
      stopSpoken();
    };
  }, [copy, learningLanguage, loadFromDevice]);

  /*
   * The news's own pace: its Slow/Natural/Fast, and Chinese a step slower
   * again, because Chinese voices read noticeably more rushed than English
   * at the same rate.
   */
  const newsRate = useCallback(
    (language: SpeechLanguage) => speechRate * (language === "zh-TW" ? 0.8 : 1),
    [speechRate],
  );

  /*
   * "Play full story": the title and then the summary, in one of the pair's
   * two languages, each word lit on the featured card (and in the story's
   * sheet, if it is open) as it is said (Chi, 2026-11-14). The mode names
   * refer to the two positions in the reader's current pair, so every
   * pairing uses the same path without being mislabelled.
   */
  function toggleFullStoryPlayback(card: DailyNewsCard) {
    const run = storyRun(card.id);
    if (getSpoken()?.run === run) {
      stopSpoken();
      return;
    }

    const language = audioMode === "primary" ? primaryLanguage : secondaryLanguage;
    const lang = getLanguage(language).speechTag;

    playSpoken({
      run,
      parts: [
        { text: card.titles[language] ?? "", lang },
        { text: card.summaries[language] ?? "", lang },
      ],
      rate: newsRate,
    });
  }

  async function saveToNotes(card: DailyNewsCard) {
    if (savingCardId) {
      return;
    }

    setSavingCardId(card.id);
    setError("");

    try {
      const noteContent = createNoteContent(
        card,
        pair,
        await Promise.all([
          noteLabelsFor(pair[0], t),
          noteLabelsFor(pair[1], t),
        ]),
      );

      const supabase = createClient();

      const user = await getSessionUser(supabase);

      if (!user) {
        setError("save-failed");
        return;
      }

      const saved = await createNote(supabase, user.id, {
        originalText: noteContent.primary,
        originalLanguage: pair[0],
        personalMeaning: noteContent.secondary,
        sourceKind: "news",
        sourceName: card.sourceName,
        sourceUrl: card.sourceUrl,
      });

      // No local fallback any more. The old one masked a save that could
      // never succeed — the table had a different shape and no RLS policy —
      // so notes silently lived on one device. Surfacing the failure is the
      // point.
      if (!saved) {
        setError("save-failed");
        return;
      }

      setSavedCardIds((currentIds) => {
        const nextIds = new Set(currentIds);
        nextIds.add(card.id);
        return nextIds;
      });

      window.dispatchEvent(
        new CustomEvent("exchange-notes-notes-updated")
      );
    } catch (saveError) {
      console.error("Save note error:", saveError);
      setError("save-failed");
    } finally {
      setSavingCardId(null);
    }
  }

  async function loadFriends() {
    setFriendsLoading(true);
    setFriendsError("");

    try {
      const supabase = createClient();

      const user = await getSessionUser(supabase);

      if (!user) {
        setFriendsError(copy.loginRequiredError);
        return;
      }

      const list = await listFriends(supabase, user.id);
      setFriends(list);
      friendsLoadedRef.current = true;
    } catch (loadError) {
      /*
       * The reader's own words, not the error's. A Supabase or network
       * message is English whatever the app is set to, and says nothing a
       * reader can act on beyond "try again".
       */
      console.error("Failed to load friends:", loadError);
      setFriendsError(copy.loadFriendsError);
    } finally {
      setFriendsLoading(false);
    }
  }

  function sendToPartner(card: DailyNewsCard) {
    setSendModalCardId(card.id);

    if (!friendsLoadedRef.current) {
      void loadFriends();
    }
  }

  async function handlePickFriend(friendId: string) {
    const card = visibleCards.find((item) => item.id === sendModalCardId);

    if (!card || sendingFriendId) {
      return;
    }

    setSendingFriendId(friendId);
    setFriendsError("");

    try {
      const supabase = createClient();

      const user = await getSessionUser(supabase);

      if (!user) {
        setFriendsError(copy.loginRequiredError);
        return;
      }

      const conversationId = await getOrCreateConversationWithFriend(
        supabase,
        friendId
      );

      const {
        data: insertedMessage,
        error: insertError,
      } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          sender_id: user.id,
          body: createPartnerMessage(card),
        })
        .select("id")
        .single();

      if (insertError || !insertedMessage) {
        throw (
          insertError ??
          new Error(
            "The shared news message was not returned.",
          )
        );
      }

      void notifyPushEvent({
        kind: "message",
        messageId: insertedMessage.id,
      });

      setSendModalCardId(null);
      setNotice(copy.sentToPartner);
    } catch (sendError) {
      // Said as a send that failed, in the reader's language: this used to
      // show the raw error, or "couldn't load your friends" when there was
      // none, under a list of friends that had loaded fine.
      console.error("Failed to send the story:", sendError);
      setFriendsError(copy.sendToPartnerError);
    } finally {
      setSendingFriendId(null);
    }
  }

  async function shareStory(card: DailyNewsCard) {
    const shareData = {
      title: (card.titles[primaryLanguage] ?? ""),
      text: (card.titles[secondaryLanguage] ?? ""),
      url: card.sourceUrl,
    };

    if (
      typeof navigator !== "undefined" &&
      "share" in navigator
    ) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fall through to clipboard fallback (also covers the user
        // cancelling the native share sheet).
      }
    }

    try {
      await navigator.clipboard.writeText(card.sourceUrl);
      setNotice(copy.shareCopied);
    } catch {
      // Clipboard access can fail silently in unsupported contexts; the
      // source link is still reachable from the detail sheet's overflow
      // menu, so there's nothing further to recover here.
    }
  }

  function hideStory(cardId: string) {
    setHiddenIds((current) => {
      const next = new Set(current);
      next.add(cardId);
      return next;
    });

    setDetailCardId((current) => (current === cardId ? null : current));
  }

  const visibleCards = cards.filter(
    (card) =>
      !hiddenIds.has(card.id) &&
      (selectedTopics.size === 0 || selectedTopics.has(card.category.trim())),
  );
  const openDetailCard =
    visibleCards.find((card) => card.id === detailCardId) ?? null;
  /*
   * Held through the sheet's exit. Everything the detail sheet is given is
   * derived from this one story — its title, its category, its time, whether
   * it is saved — so letting it go the moment the reader closes the sheet
   * emptied all of it at once and the story slid away as a blank panel.
   *
   * Above the loading return, with the list it reads from, because it is a
   * hook: behind that return it would not run on the renders where the feed
   * is still arriving, and the hook order would differ between them.
   */
  const detailCard = useRetainedWhileClosing(openDetailCard);

  /* The featured story's full play, read from the shared speech state; hooks,
     so above the loading return for the same reason. */
  const featuredRun = visibleCards[0] ? storyRun(visibleCards[0].id) : "";
  /* The letters the wind carries: today's headlines and summaries. */
  const windGlyphs = useMemo(
    () => visibleCards.slice(0, 8).map((card) => `${card.titles[primaryLanguage] ?? ""} ${card.summaries[primaryLanguage] ?? ""}`).join(" "),
    [visibleCards, primaryLanguage],
  );
  const featuredPlaying = useSpokenRun(featuredRun);
  const featuredProgress = useSpokenProgress(featuredRun);

  /* One stage around both the skeleton and the page, so the wind and the
     attributes it sets live through the switch from one to the other. */
  const windLayer = (
    <NewsWind
      stageRef={windStage}
      ready={!loading && !refreshing}
      glyphs={windGlyphs}
      gustKey={gustKey}
      cosmic={cosmic}
    />
  );

  if (loading) {
    return (
      <div ref={windStage} data-news-stage="" data-own-arrival="">
        {windLayer}
        <div data-wind-content="">
          <LoadingHero />
        </div>
      </div>
    );
  }

  /*
   * Every topic the current batch actually contains, in the order it first
   * appears. Derived rather than a fixed list, so a category the feed stops
   * publishing stops being offered instead of becoming a filter that returns
   * nothing.
   */
  const topics = Array.from(
    new Set(
      cards
        .filter((card) => !hiddenIds.has(card.id))
        .map((card) => card.category.trim())
        .filter(Boolean),
    ),
  );

  const featuredCard = visibleCards[0] ?? null;
  const latestCards = visibleCards.slice(1);
  const vocabDrawerCard =
    visibleCards.find((card) => card.id === vocabDrawerCardId) ?? null;

  // Selective thumbnails: only a handful of the latest-story rows get a
  // photo (world/science/culture, up to 3), so the list keeps an
  // image/text/image rhythm rather than every row looking identical.
  // Written as a pure reduce (rather than mutating a counter across a
  // .map()) so nothing about this derivation depends on render order.
  const latestCardsWithThumbnail = latestCards.reduce<
    { items: { card: DailyNewsCard; showThumbnail: boolean }[]; budget: number }
  >(
    (accumulator, card) => {
      const eligible =
        Boolean(card.imageUrl) && isImageFriendlyCategory(card.category);
      const showThumbnail = eligible && accumulator.budget > 0;

      return {
        items: [...accumulator.items, { card, showThumbnail }],
        budget: showThumbnail ? accumulator.budget - 1 : accumulator.budget,
      };
    },
    { items: [], budget: 3 }
  ).items;

  return (
    <div ref={windStage} data-news-stage="" data-own-arrival="">
    {windLayer}
    <section>
      {/* One heading (Chi, 2026-11-13: 統一成大標題): the page used to say
          "Discover" in a bar and "Daily News" again under it. */}
      <div className="mb-7">
        <PageTitle
          flush
          eyebrow={t.navigation.discover}
          title={copy.dailyNewsTitle}
          subtitle={fillLanguage(copy.subtitle, getLanguageName(learningLanguage, interfaceLanguage), interfaceLanguage)}
          action={
          <div className="flex items-center gap-1">
            <YumiRefreshKey controller={radar} copy={copy} />

            {/* Where today's signals come from (Chi, 2026-11-28: 訊號來源星圖). */}
            <button
              type="button"
              onClick={() => {
                setStarMapBuilt(true);
                setStarMapOpen(true);
              }}
              aria-label={copy.starMap.open}
              title={copy.starMap.open}
              className="hit-44 relative flex h-9 w-9 items-center justify-center rounded-full"
              style={{ color: DISCOVER_COLORS.textSecondary }}
            >
              <Orbit size={15} strokeWidth={1.9} aria-hidden="true" />
            </button>

            {/* Today's stories read aloud, one after another (Chi, 2026-11-15). */}
            <Link
              href="/listen?from=news"
              aria-label={t.listen.title}
              title={t.listen.title}
              className="hit-44 relative flex h-9 w-9 items-center justify-center rounded-full"
              style={{ color: DISCOVER_COLORS.textSecondary }}
            >
              <Headphones size={15} strokeWidth={1.9} aria-hidden="true" />
            </Link>

            {/*
              The same sheet the long press opens, reachable without a gesture.
              A press-and-hold is undiscoverable and unavailable to anyone driving
              the page from a keyboard or a switch, so the controls get an
              ordinary button as well — §43's accessible alternative, not a
              duplicate feature.
            */}
            <button
              type="button"
              onClick={() => {
                track("radar.controls_opened");
                setControlsOpen(true);
              }}
              aria-label={copy.signalControlsOpen}
              title={copy.signalControlsOpen}
              className="hit-44 relative flex h-9 w-9 items-center justify-center rounded-full transition-opacity"
              style={{ color: DISCOVER_COLORS.textSecondary }}
            >
              <SlidersHorizontal size={15} strokeWidth={1.9} />
            </button>
          </div>
          }
        />
      </div>

      {/*
        Speech speed used to sit here as a labelled row under the title.
        
        It moved into the Signal Controls sheet rather than being duplicated
        there: it is a preference, not a piece of the page, and a preference
        that is always on screen costs a row of vertical space on every visit
        to serve the handful where it is actually changed. The header is what
        the radar and the controls button are for.
      */}
      <SignalControlSheet
        open={controlsOpen}
        onClose={() => setControlsOpen(false)}
        copy={copy}
        speechRate={speechRate}
        onSpeechRateChange={setSpeechRate}
        topics={topics}
        selectedTopics={selectedTopics}
        onToggleTopic={(topic) =>
          setSelectedTopics((current) => {
            const next = new Set(current);
            if (next.has(topic)) next.delete(topic);
            else next.add(topic);
            return next;
          })
        }
        onClearTopics={() => setSelectedTopics(new Set())}
      />

      <div data-wind-content="">
      {notice && !error && (
        <div
          role="status"
          data-wind-piece="light"
          className="mb-4 rounded-2xl px-4 py-3 text-sm leading-6"
          style={{
            backgroundColor: DISCOVER_COLORS.accentSoft,
            color: DISCOVER_COLORS.accent,
          }}
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          data-wind-piece="medium"
          className="mb-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700"
        >
          <p>
            {error === "save-failed"
              ? copy.saveError
              : error === "not-generated"
                ? copy.notGeneratedError
                : copy.loadFallbackError}
          </p>

          <button
            type="button"
            onClick={() => void loadNews(true)}
            className="mt-2 font-semibold underline underline-offset-4"
          >
            {copy.tryAgain}
          </button>
        </div>
      )}

      {!error && visibleCards.length === 0 && (
        <div data-wind-piece="medium" className="rounded-[24px] border border-dashed border-black/[0.1] px-5 py-10 text-center">
          <p className="text-sm font-semibold">{copy.emptyTitle}</p>

          <p className="mt-1 text-sm leading-6 text-ink-soft">
            {copy.emptyDescription}
          </p>
        </div>
      )}

      {featuredCard ? (
        <FeaturedStoryCard
          card={featuredCard}
          copy={copy}
          categoryText={categoryLabel(featuredCard.category, copy)}
          formattedTime={formatPublishedTime(
            featuredCard.publishedAt,
            copy,
            locale
          )}
          onOpen={() => setDetailCardId(featuredCard.id)}
          isAudioPlaying={featuredPlaying}
          audioProgress={featuredProgress}
          audioMode={audioMode}
          onAudioModeChange={setAudioMode}
          onToggleAudio={() => toggleFullStoryPlayback(featuredCard)}
          onExploreImage={() => setVocabDrawerCardId(featuredCard.id)}
        />
      ) : null}

      {latestCardsWithThumbnail.length > 0 ? (
        <div className="mt-9">
          <p
            data-wind-piece="light"
            className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em]"
            style={{ color: DISCOVER_COLORS.textSecondary }}
          >
            {copy.latestStoriesLabel}
          </p>

          <div
            data-wind-piece="heavy"
            className="rounded-[21px] px-5"
            style={{ backgroundColor: DISCOVER_COLORS.card }}
          >
            {latestCardsWithThumbnail.map(({ card, showThumbnail }, index) => (
              <CompactStoryRow
                key={card.id}
                card={card}
                categoryText={categoryLabel(card.category, copy)}
                formattedTime={formatPublishedTime(card.publishedAt, copy, locale)}
                isLast={index === latestCardsWithThumbnail.length - 1}
                showThumbnail={showThumbnail}
                onOpen={() => setDetailCardId(card.id)}
              />
            ))}
          </div>
        </div>
      ) : null}
      </div>

      <LaserScanHost />

      {starMapBuilt ? (
        <SignalStarMap
          open={starMapOpen}
          onClose={() => setStarMapOpen(false)}
          cards={visibleCards}
          language={primaryLanguage}
          copy={copy.starMap}
          onOpenStory={(id) => setDetailCardId(id)}
        />
      ) : null}

      <StoryDetailSheet
        card={detailCard}
        open={detailCardId !== null && openDetailCard !== null}
        onClose={() => setDetailCardId(null)}
        copy={copy}
        isSaved={detailCard ? savedCardIds.has(detailCard.id) : false}
        isSaving={detailCard ? savingCardId === detailCard.id : false}
        speechRate={newsRate}
        categoryText={
          detailCard ? categoryLabel(detailCard.category, copy) : ""
        }
        formattedTime={
          detailCard ? formatPublishedTime(detailCard.publishedAt, copy, locale) : ""
        }
        onSave={() => detailCard && void saveToNotes(detailCard)}
        onSend={() => detailCard && sendToPartner(detailCard)}
        onOpenVocabulary={() =>
          detailCard && setVocabDrawerCardId(detailCard.id)
        }
        onOpenSource={() =>
          detailCard &&
          window.open(detailCard.sourceUrl, "_blank", "noopener,noreferrer")
        }
        onShare={() => detailCard && void shareStory(detailCard)}
        onHide={() => detailCard && hideStory(detailCard.id)}
      />

      <VocabularyDrawer
        card={vocabDrawerCard}
        open={vocabDrawerCardId !== null}
        onClose={() => setVocabDrawerCardId(null)}
        copy={copy}
        speechRate={newsRate}
      />

      {sendModalCardId !== null ? (
        <FriendPickerModal
          friends={friends}
          loading={friendsLoading}
          errorMessage={friendsError}
          sendingFriendId={sendingFriendId}
          onClose={() => setSendModalCardId(null)}
          onPick={(friendId) => void handlePickFriend(friendId)}
          onRetry={() => void loadFriends()}
        />
      ) : null}
    </section>
    </div>
  );
}
