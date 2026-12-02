"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { isKeptPage } from "@/hooks/useOnline";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import type { LanguageCode } from "@/lib/languages";
import { toLearningPair } from "@/lib/profile/languagePair";

type LearningLanguageContextType = {
  learningLanguage: LanguageCode;
  nativeLanguage: LanguageCode;
  /**
   * Both, in the order everything else uses: learning first, native second.
   *
   * Anything saving a word needs both — which language the word is in and
   * which the translation is in — and deriving the second from the first
   * only works while exactly two languages exist.
   */
  languagePair: readonly [LanguageCode, LanguageCode];
  /**
   * Applies a change the caller already knows about, without asking anyone.
   *
   * Settings used to save and then call refresh(), which is three round
   * trips — the update, getUser(), and the profile read — before a single
   * card on screen changed. The value the reader just picked is not a thing
   * that has to be fetched; it is a thing that has to be persisted, and
   * those are different jobs with different latencies.
   *
   * Persist afterwards, and call this again with the old pair if the write
   * fails. Reconciliation with the server still happens on focus and on
   * visibility change, so a value that somehow diverges is corrected the
   * next time the tab is looked at.
   */
  apply: (learning: LanguageCode, native: LanguageCode) => void;
  loading: boolean;
  refresh: () => Promise<void>;
};

const LearningLanguageContext =
  createContext<LearningLanguageContextType | null>(null);

/**
 * App-wide source of truth for "which language is the user learning"
 * (profiles.learning_language) — distinct from the interface/display
 * language (see hooks/i18n/useTranslation). Word cards across the app use
 * this (not interface language) to decide which language is the visual
 * hero vs the supporting translation.
 *
 * Seeded from a server-rendered initial value (see
 * app/(protected)/layout.tsx) so there's no fetch-on-mount waterfall, and
 * refetched on window focus / tab visibility change / explicit refresh()
 * (call refresh() after saving a learning-language change in Settings so
 * every mounted card updates without a full reload). Mounted once here so a
 * screen full of cards costs one Supabase query rather than one per card.
 *
 * This is now the only way to read the learning language. A parallel
 * useLearningLanguage hook used to exist alongside it with the same query and
 * the same focus/visibility refresh; the difference was that it began at
 * English and corrected itself after the fetch, so anything choosing a
 * default from it showed the wrong one first.
 */
export function LearningLanguageProvider({
  children,
  initialLearningLanguage,
  initialNativeLanguage,
  refreshOnMount = false,
}: {
  children: ReactNode;
  initialLearningLanguage: unknown;
  initialNativeLanguage?: unknown;
  /** The server could not read the profile: the defaults stand in until it is read here. */
  refreshOnMount?: boolean;
}) {
  const [pair, setPair] = useState<readonly [LanguageCode, LanguageCode]>(() =>
    toLearningPair(initialLearningLanguage, initialNativeLanguage),
  );

  const [learningLanguage, nativeLanguage] = pair;
  const [loading, setLoading] = useState(false);

  const apply = useCallback((learning: LanguageCode, native: LanguageCode) => {
    setPair(toLearningPair(learning, native));
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);

    try {
      const supabase = createClient();

      const user = await getSessionUser(supabase);

      if (!user) return;

      const { data, error } = await supabase
        .from("profiles")
        .select("learning_language, native_language")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Unable to refresh learning language:", error);
        return;
      }

      const row = data as {
        learning_language: unknown;
        native_language: unknown;
      } | null;

      setPair(toLearningPair(row?.learning_language, row?.native_language));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // A kept page's pair is as old as the page (hooks/useOnline, isKeptPage).
    if (!refreshOnMount && !isKeptPage()) return;
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void refresh(); });
    return () => { cancelled = true; };
  }, [refreshOnMount, refresh]);

  useEffect(() => {
    function handleFocus() {
      void refresh();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };
  }, [refresh]);

  const value = useMemo<LearningLanguageContextType>(
    () => ({
      learningLanguage,
      nativeLanguage,
      languagePair: pair,
      loading,
      apply,
      refresh,
    }),
    [learningLanguage, nativeLanguage, pair, loading, apply, refresh],
  );

  return (
    <LearningLanguageContext.Provider value={value}>
      {children}
    </LearningLanguageContext.Provider>
  );
}

/** The pair if there is one here, or null (Home's arrival, drawn in tests without it). */
export function useOptionalLearningLanguageContext() {
  return useContext(LearningLanguageContext);
}

export function useLearningLanguageContext() {
  const context = useContext(LearningLanguageContext);

  if (!context) {
    throw new Error(
      "useLearningLanguageContext must be used inside LearningLanguageProvider.",
    );
  }

  return context;
}

/**
 * A pair for one screen only: Yumi Pocket Lookup lets a lookup use another
 * pair without changing what the account studies (Chi, 2026-11-12).
 * Everything under it that reads the learning language reads this pair;
 * `apply` changes it here and writes nothing.
 */
export function LocalLearningLanguageProvider({
  children,
  pair,
  onPair,
}: {
  children: ReactNode;
  pair: readonly [LanguageCode, LanguageCode];
  onPair: (learning: LanguageCode, native: LanguageCode) => void;
}) {
  const value = useMemo(
    () => ({
      learningLanguage: pair[0],
      nativeLanguage: pair[1],
      languagePair: pair,
      apply: onPair,
      loading: false,
      refresh: async () => {},
    }),
    [pair, onPair],
  );
  return <LearningLanguageContext.Provider value={value}>{children}</LearningLanguageContext.Provider>;
}
