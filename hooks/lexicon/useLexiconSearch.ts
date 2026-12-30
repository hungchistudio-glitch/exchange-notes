"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useLearningLanguageContext } from "@/contexts/LearningLanguageContext";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useInterfaceLanguage from "@/hooks/preferences/useInterfaceLanguage";
import { reportNetworkFailure, reportNetworkSuccess } from "@/hooks/useOnline";
import { announceHomeMoment } from "@/lib/home/homeMoments";
import { primePhonetics } from "@/hooks/usePhonetics";
import { readCachedEntry, writeCachedEntry } from "@/lib/lexicon/cache";
import {
  ownLanguages,
  routeQuery,
  settleLanguages,
  type LanguageRoles,
} from "@/lib/lexicon/languageRouting";
import { orientToLearner } from "@/lib/lexicon/orientation";
import { normalizeQuery } from "@/lib/lexicon/normalize";
import { searchPersonal } from "@/lib/lexicon/personal";
import { classifyQueryKind } from "@/lib/lexicon/queryKind";
import { basicTranslationInBrowser } from "@/lib/translation/myMemory";
import { objectWordEntry, type ObjectWord } from "@/lib/vision/objectLexicon";
import type {
  LexiconEntry,
  LexiconInputMode,
  LexiconPreview,
  LexiconResult,
  LexiconStatus,
} from "@/lib/lexicon/types";
import { INTERFACE_LANGUAGE_CODE, type LanguageCode } from "@/lib/languages";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   One engine, every search surface

   Everything the inline home field, the app-wide sheet and the Cosmic
   OmniLexicon do to a query happens here. They differ in what they draw and
   in nothing else — the
   language that comes back, the meaning, the saved-or-not, the pronunciation
   and the duplicate state are one computation with two renderings, which is
   the only way "the same word gives the same answer in both modes" can be a
   property rather than a coincidence.

   ── What runs when ─────────────────────────────────────────────────────

   The reader's own words are searched on every keystroke, because that costs
   an array scan over something already in memory. The dictionary is asked
   once, on submit, because that costs a model call — typing "mow" would
   otherwise buy three of them, for "m", "mo" and "mow", and the first two
   are answers to questions nobody asked.
   ========================================================= */

/** How many of the reader's own words to offer. */
const MAX_SAVED_MATCHES = 6;

/*
 * One automatic second try, and only one.
 *
 * A lookup that comes back from the offline dictionary means every model the
 * server tried was busy — on this key, almost always Gemini's free-tier
 * request limit, which the server now reports as `retryAfterMs`: how long
 * until the soonest model it put away can be asked again. Waiting that long
 * and asking once more turns most of those into a real answer, where before
 * the reader was handed "no meaning yet" and a retry link to find.
 *
 * Bounded, because a wait the reader cannot see the end of is worse than an
 * honest failure: nothing past twenty seconds is waited for — a free-tier
 * refusal typically asks for about nineteen, and never less
 * than a second and a half, which is about how long a busy model takes to
 * become a different answer.
 */
/*
 * The headword's IPA, when the lookup brought it, straight into the
 * phonetics store — so the pronunciation row renders with the card instead
 * of asking a model for it afterwards.
 */
function primeFromEntry(entry: LexiconEntry | null) {
  const ipa = entry?.termIpa?.trim();
  if (!entry || !ipa || !entry.termLanguage) return;
  primePhonetics(entry.termLanguage, entry.term, { ipa });
}

/*
 * How long the AI may keep a reader waiting before the answer without it is
 * asked for as well (Chi, 2026-12-27: 8 秒後先給離線答案，AI 回來再換上).
 *
 * When every model is busy the server spends 12 to 18 seconds finding out
 * and then sends exactly this answer. Asked for at seven seconds, it is on
 * the card by about eight, and the AI's takes its place when it comes. Most
 * lookups answer in one to five seconds and never get here.
 */
const EARLY_ANSWER_MS = 7_000;

const AUTO_RETRY_MAX_WAIT_MS = 20_000;
const AUTO_RETRY_MIN_WAIT_MS = 1_500;

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

type LookupResponse = LexiconEntry & {
  degraded?: boolean;
  retryAfterMs?: number | null;
  quotaResetsAt?: number | null;
  dailyLimitReached?: boolean;
  error?: string;
  code?: string;
};

/**
 * Why a lookup failed, as a kind rather than a sentence.
 *
 * The server's own `error` text is English and meant for logs; the reader
 * sees the sentence for this kind in their display language
 * (components/lexicon/LexiconResults.tsx).
 */
export type LexiconLookupError = "" | "failed" | "sign-in" | "too-long";

class LookupFailure extends Error {
  constructor(readonly kind: Exclude<LexiconLookupError, "">) {
    super(`Lookup failed: ${kind}`);
  }
}

function lookupFailureKind(code: unknown): Exclude<LexiconLookupError, ""> {
  return code === "sign-in" || code === "too-long" ? code : "failed";
}

type UseLexiconSearchOptions = {
  /**
   * The reader's library, live.
   *
   * Passed in rather than fetched here so that saving a word updates the
   * "already in your vocabulary" state in the same render — this hook has no
   * store of its own and cannot go stale behind one.
   */
  items: readonly VocabularyItem[];
};

/**
 * How a camera answer enters the search.
 *
 * `onDeviceWord`: the phone's classifier named it (lib/vision). The card is
 * built on the spot from the built-in vocabulary — no request — and marked
 * as the phone's answer while the AI is asked.
 *
 * `upgrade`: the AI's answer for the same photograph, arriving after the
 * phone's. Looked up quietly: the phone's card stays on screen while it
 * loads, and stays for good if the lookup cannot do better.
 */
export type LexiconSubmitOptions = {
  onDeviceWord?: ObjectWord;
  upgrade?: boolean;
  /** The AI could not do better than the phone: keep its card, say so. */
  finalOnDevice?: boolean;
};

export type LexiconSearch = {
  query: string;
  setQuery: (value: string) => void;

  status: LexiconStatus;
  /** Null until a lookup has been submitted and something came back. */
  result: LexiconResult | null;
  /** The offline dictionary's early answer, while the real one is in flight. */
  preview: LexiconPreview | null;
  error: LexiconLookupError;
  /** Waiting out a busy model before asking once more. See AUTO_RETRY. */
  retrying: boolean;

  /** The reader's own matching words, live as they type. */
  savedMatches: readonly VocabularyItem[];

  /** How much text is in the field right now. */
  kind: LexiconResult["kind"];

  submit: (
    value?: string,
    mode?: LexiconInputMode,
    options?: LexiconSubmitOptions,
  ) => void;
  /**
   * Re-runs the current query with the card led in a language the reader
   * named. The gloss follows the language they read the app in.
   */
  chooseLanguage: (language: LanguageCode) => void;
  retry: () => void;
  reset: () => void;

  /** How the current query arrived. Recorded on a save. */
  inputMode: LexiconInputMode;
};

export default function useLexiconSearch({
  items,
}: UseLexiconSearchOptions): LexiconSearch {
  const { pair } = useDisplayLanguages();
  const { nativeLanguage } = useLearningLanguageContext();
  const explainLanguage = INTERFACE_LANGUAGE_CODE[useInterfaceLanguage()];

  /*
   * All three roles, not just the pair.
   *
   * The native language decides which of two opposite questions a lookup is:
   * a word typed in a language the reader already reads is a request for the
   * language they study, and a word typed in one they do not read is a
   * request for its meaning. See resolveCardLanguages.
   */
  const roles = useMemo<LanguageRoles>(
    () => ({ learning: pair[0], support: pair[1], native: nativeLanguage }),
    [nativeLanguage, pair],
  );
  // 学校 from someone who learns Japanese is a Japanese word, left as typed.
  const reader = useMemo(() => ownLanguages(roles), [roles]);

  const [query, setQueryState] = useState("");
  const [status, setStatus] = useState<LexiconStatus>("idle");
  const [result, setResult] = useState<LexiconResult | null>(null);

  /*
   * The card on screen, for the camera's quiet upgrade. Read through a ref
   * because the upgrade is submitted from a closure made when the photo was
   * taken — before the phone's card existed.
   */
  const resultRef = useRef<LexiconResult | null>(null);
  useEffect(() => {
    resultRef.current = result;
  }, [result]);
  const [preview, setPreview] = useState<LexiconPreview | null>(null);
  const [error, setError] = useState<LexiconLookupError>("");
  const [retrying, setRetrying] = useState(false);
  const [inputMode, setInputMode] = useState<LexiconInputMode>("type");

  /*
   * Every lookup takes a ticket, and only the newest one may write.
   *
   * Two lookups in flight is the ordinary case, not the exotic one: a reader
   * submits, sees the wrong language, and picks the right one before the
   * first answer lands. Without this the slower request wins by arriving
   * last, and the correction the reader just made is undone in front of them.
   */
  const ticketRef = useRef(0);

  /*
   * The query the last submitted lookup was for.
   *
   * State rather than a ref, because the render reads it: the saved-words
   * list under a result has to keep matching the query that result answered,
   * not whatever the field has been edited to since. It is also what
   * chooseLanguage and retry re-run — a lookup that failed still has a query
   * worth retrying, and there is no result object to read it off.
   */
  const [submittedQuery, setSubmittedQuery] = useState("");

  /*
   * Keeps typing responsive without inventing a timer.
   *
   * A debounce would put a fixed delay between the last keystroke and the
   * first match, on every device, whether or not it needed one. Deferring
   * asks React to keep the field ahead of the list instead, so a fast phone
   * shows matches on the same frame and a slow one degrades by dropping
   * intermediate renders rather than by waiting.
   */
  const deferredQuery = useDeferredValue(query);

  /*
   * The words being matched against are whichever the reader is looking at:
   * what they are typing now, or — once a lookup has come back — the query
   * that lookup answered. Otherwise the saved list under a result would keep
   * following the field the reader has since edited.
   */
  const matchAgainst =
    status === "idle" || status === "typing" ? deferredQuery : submittedQuery;

  const savedMatches = useMemo(
    () => searchPersonal(items, matchAgainst, MAX_SAVED_MATCHES),
    [items, matchAgainst],
  );

  const kind = useMemo(() => classifyQueryKind(query), [query]);

  const setQuery = useCallback((value: string) => {
    setQueryState(value);

    /*
     * Editing the field puts the console back to a typing state rather than
     * leaving the previous answer sitting under a query it no longer
     * answers. The answer itself is kept until something replaces it, so
     * adding one letter to a word does not blank the card underneath.
     */
    setStatus((current) =>
      current === "searching" ? current : value.trim() ? "typing" : "idle",
    );

    if (!value.trim()) {
      ticketRef.current += 1;
      setSubmittedQuery("");
      setResult(null);
      setPreview(null);
      setError("");
    }
  }, []);

  const reset = useCallback(() => {
    ticketRef.current += 1;
    setSubmittedQuery("");
    setQueryState("");
    setStatus("idle");
    setResult(null);
    setPreview(null);
    setError("");
    setRetrying(false);
    setInputMode("type");
  }, []);

  const run = useCallback(
    async (
      rawQuery: string,
      chosenHead: LanguageCode | null,
      options: LexiconSubmitOptions = {},
    ) => {
      const text = normalizeQuery(rawQuery, reader);

      if (!text) return;

      const ticket = ticketRef.current + 1;
      ticketRef.current = ticket;
      setSubmittedQuery(text);

      const isCurrent = () => ticketRef.current === ticket;
      const quiet = Boolean(options.upgrade);

      /*
       * The phone's answer is kept when the AI's cannot do better: a quiet
       * lookup that comes back degraded or not at all leaves the card as it
       * is and only says that no better answer is coming.
       */
      const settleOnDevice = () =>
        setResult((current) =>
          current?.onDevice ? { ...current, onDevice: "final" } : current,
        );

      if (!quiet) {
        setStatus("searching");
        setError("");
        setPreview(null);
        setRetrying(false);
      }

      const routing = routeQuery(text, roles, chosenHead);
      const queryKind = classifyQueryKind(text);
      const cacheParts = {
        query: text,
        pair,
        native: roles.native,
        head: chosenHead,
        // A sentence's card carries Yumi's reading, in the display language.
        explain: queryKind === "sentence" ? explainLanguage : null,
      };

      const settle = (
        raw: LexiconEntry | null,
        flags: {
          degraded: boolean;
          offline: boolean;
          quotaResetsAt?: number | null;
  dailyLimitReached?: boolean;
        },
      ): LexiconResult => {
        const settled = settleLanguages(routing, raw);

        /*
         * The prompt already asks for the language being studied on the
         * headword side, and this is the guarantee behind it: a model that
         * put the two the wrong way round is turned back rather than shown.
         * Display and save read the same object, so a card shown as *papa*
         * is filed as *papa*.
         */
        const oriented = orientToLearner(raw, settled, roles.learning);

        return {
          query: text,
          kind: raw?.kind ?? queryKind,
          languages: oriented?.languages ?? settled,
          // Filled at render from the live library rather than frozen here,
          // so saving a word updates "already in your vocabulary" at once.
          saved: [],
          entry: oriented?.entry ?? raw,
          degraded: flags.degraded,
          offline: flags.offline,
          quotaResetsAt: flags.quotaResetsAt ?? null,
          dailyLimitReached: flags.dailyLimitReached ?? false,
        };
      };

      if (options.onDeviceWord) {
        const entry = objectWordEntry(options.onDeviceWord, pair[0], pair[1]);

        setResult({
          ...settle(entry, { degraded: false, offline: false }),
          onDevice: "pending",
        });
        setStatus("ready");
        announceHomeMoment("word-answered");
        return;
      }

      const cached = readCachedEntry(cacheParts);

      if (cached) {
        if (!isCurrent()) return;

        primeFromEntry(cached);
        setResult(settle(cached, { degraded: false, offline: false }));
        setStatus("ready");
        announceHomeMoment("word-answered");
        return;
      }

      /*
       * Runs alongside the real lookup rather than before it, so it can only
       * ever fill dead time. Any failure just means no preview.
       *
       * Skipped entirely once the reader has named a language. The preview
       * comes from an index that speaks English and Chinese and knows nothing
       * of the request, so during a switch it would show the card the reader
       * is switching *away* from — the old headword and the old example,
       * sitting there looking like the answer while the real one loads.
       * A skeleton says "coming" honestly; a stale card does not.
       */
      if (!chosenHead && !quiet) {
        void fetch("/api/classify-text/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        })
          .then((response) => (response.ok ? response.json() : null))
          .then((data) => {
            if (!isCurrent() || !data || "error" in data) return;
            setPreview(data as LexiconPreview);
          })
          .catch(() => undefined);
      }

      const ask = async (): Promise<LookupResponse> => {
        const response = await fetch("/api/classify-text", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            headLanguage: chosenHead ?? undefined,
            // Yumi reads a sentence in the language this screen is in; the
            // server cannot always tell (app/api/classify-text/route.ts).
            explainLanguage:
              queryKind === "sentence" ? explainLanguage : undefined,
          }),
        });

        reportNetworkSuccess();
        const data = (await response.json()) as LookupResponse;

        if (!response.ok || data.error) {
          throw new LookupFailure(lookupFailureKind(data.code));
        }

        return data;
      };

      /*
       * The answer without the AI, on the card while the AI is still being
       * asked. Its examples are left out: they are templates, and the real
       * ones may be seconds away.
       */
      let early = false;
      const showEarly = (entry: LexiconEntry) => {
        if (early || !isCurrent() || entry.translationUnavailable) return;
        early = true;
        setPreview(null);
        setResult({
          ...settle({ ...entry, kind: queryKind, termExample: "", translationExample: "" }, { degraded: false, offline: false }),
          early: true,
        });
        setStatus("ready");
        announceHomeMoment("word-answered");
      };
      /* A card already being read stays put if the field has moved on. */
      const settleStatus = () =>
        setStatus((current) => (early && current === "typing" ? current : "ready"));

      let waiting = true;
      const earlyTimer = quiet
        ? undefined
        : window.setTimeout(async () => {
            try {
              const response = await fetch("/api/classify-text/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text, full: true, headLanguage: chosenHead ?? undefined }),
              });
              if (!response.ok) return;
              const entry = (await response.json()) as LexiconEntry;
              const basic = waiting && entry.translationUnavailable
                ? await basicTranslationInBrowser(entry, roles.learning)
                : null;
              if (!waiting) return;
              showEarly(basic ? { ...entry, ...basic, translationUnavailable: false, basicTranslation: true } : entry);
            } catch {
              /* Nothing sooner to show: the lookup itself still answers. */
            }
          }, EARLY_ANSWER_MS);

      try {
        let data = await ask();

        /*
         * Every model busy and the server's own fallback empty-handed too:
         * ask the basic translation service from here, on the reader's own
         * address (see basicTranslationInBrowser). A basic translation is an
         * answer, so it is not then waited out and asked for again.
         */
        if (data.degraded && data.translationUnavailable) {
          const basic = await basicTranslationInBrowser(data, roles.learning);
          if (basic) {
            data = {
              ...data,
              translation: basic.translation,
              termLanguage: basic.termLanguage,
              translationUnavailable: false,
              basicTranslation: true,
            };
          }
        }

        if (
          data.degraded &&
          !data.basicTranslation &&
          typeof data.retryAfterMs === "number" &&
          data.retryAfterMs <= AUTO_RETRY_MAX_WAIT_MS
        ) {
          if (!isCurrent()) return;
          if (!quiet) {
            setRetrying(true);
            // An answer is in hand: read it while the AI is asked once more.
            showEarly(data);
          }

          await wait(Math.max(AUTO_RETRY_MIN_WAIT_MS, data.retryAfterMs));
          if (!isCurrent()) return;

          try {
            data = await ask();
          } catch {
            /* The first answer is still an answer. Keep it. */
          }
        }

        const {
          degraded,
          error: _unused,
          retryAfterMs: _hint,
          quotaResetsAt,
          dailyLimitReached,
          ...entry
        } = data;
        void _unused;
        void _hint;

        // Caching a degraded result would keep the canned example sentences
        // in front of this reader long after the model recovered.
        if (!degraded) writeCachedEntry(cacheParts, entry);

        if (!isCurrent()) return;

        /*
         * A degraded answer replaces the phone's only when it names
         * something else and can translate it — the AI saw a "mug" where the
         * phone saw a "cup". The same word without example sentences is not
         * an upgrade.
         */
        if (
          quiet &&
          degraded &&
          (entry.translationUnavailable ||
            normalizeQuery(entry.term).toLocaleLowerCase() ===
              normalizeQuery(resultRef.current?.entry?.term ?? "").toLocaleLowerCase())
        ) {
          settleOnDevice();
          return;
        }

        setRetrying(false);
        setPreview(null);
        if (!degraded) primeFromEntry(entry);
        setResult(
          settle(entry, {
            degraded: Boolean(degraded),
            offline: false,
            quotaResetsAt: degraded ? quotaResetsAt : null,
            dailyLimitReached,
          }),
        );
        settleStatus();

        /*
         * Announced here, once, for every surface that searches — the home
         * field, the app-wide sheet and the Cosmic console alike — so the
         * tour hears about a lookup in either interface mode.
         */
        announceHomeMoment(
          entry.translationUnavailable ? "word-unavailable" : "word-answered",
        );
      } catch (lookupError) {
        /*
         * No connection: answer from the words the reader already has.
         *
         * Nothing here pretends this will find something new. But a reader
         * standing in front of a menu abroad is usually reaching for a word
         * they have met before, and that word is on the device. Finding it is
         * the whole difference between an app that stops at the border and
         * one that comes along.
         */
        if (!isCurrent()) return;
        const offline = lookupError instanceof TypeError;
        if (offline) reportNetworkFailure();

        if (quiet) {
          settleOnDevice();
          return;
        }

        setRetrying(false);
        setPreview(null);

        // The AI never answered, but the reader has an answer: it stays, as
        // the basic one it is.
        if (early) {
          setResult((current) =>
            current?.early && current.entry
              ? { ...current, early: undefined, degraded: true, entry: { ...current.entry, basicTranslation: true } }
              : current,
          );
          settleStatus();
          return;
        }

        announceHomeMoment("word-unavailable");

        const [local] = searchPersonal(items, text, 1);

        if (local) {
          setResult(settle(null, { degraded: true, offline }));
          setStatus("ready");
          return;
        }

        setResult(settle(null, { degraded: true, offline }));
        setError(
          lookupError instanceof LookupFailure ? lookupError.kind : "failed",
        );
        setStatus("error");
      } finally {
        waiting = false;
        window.clearTimeout(earlyTimer);
      }
    },
    [explainLanguage, items, pair, reader, roles],
  );

  const submit = useCallback(
    (
      value?: string,
      mode: LexiconInputMode = "type",
      options?: LexiconSubmitOptions,
    ) => {
      const text = normalizeQuery(value ?? query, reader);

      if (!text) return;

      if (options?.finalOnDevice) {
        setResult((current) =>
          current?.onDevice ? { ...current, onDevice: "final" } : current,
        );
        return;
      }

      // Voice and camera arrive with text the field does not hold yet.
      if (text !== query) setQueryState(text);
      setInputMode(mode);

      void run(text, null, options);
    },
    [query, reader, run],
  );

  const chooseLanguage = useCallback(
    (language: LanguageCode) => {
      const text = submittedQuery || normalizeQuery(query, reader);

      if (!text) return;

      void run(text, language);
    },
    [query, reader, run, submittedQuery],
  );

  const retry = useCallback(() => {
    const text = submittedQuery || normalizeQuery(query, reader);

    if (!text) return;

    /*
     * A retry repeats the question that was asked, pin included. Dropping a
     * language the reader chose by hand because the first attempt failed
     * would quietly undo their correction at the worst possible moment.
     *
     * The pin is the *query's* language, never the headword's. Those are the
     * same thing until a result is turned to put the language being studied
     * first — after which re-pinning the headword would answer a question the
     * reader did not ask, and would drop the correction this branch exists to
     * preserve.
     */
    void run(
      text,
      result?.languages.chosen ? result.languages.queryLanguage : null,
    );
  }, [query, reader, result, run, submittedQuery]);

  /*
   * The saved list is attached at the last moment, from the library as it is
   * right now. A result object built during the lookup would carry the
   * library as it was before the reader saved the word they were looking at.
   */
  const resultWithSaved = useMemo<LexiconResult | null>(
    () => (result ? { ...result, saved: savedMatches } : null),
    [result, savedMatches],
  );

  return {
    query,
    setQuery,
    status,
    result: resultWithSaved,
    preview,
    error,
    retrying,
    savedMatches,
    kind,
    submit,
    chooseLanguage,
    retry,
    reset,
    inputMode,
  };
}
