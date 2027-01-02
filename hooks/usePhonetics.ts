"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { isAllKana } from "@/lib/japanese/kana";
import type { LanguageCode } from "@/lib/languages";
import { japaneseReadings, koreanReadings } from "@/lib/pronunciation/localReadings";
import { PHONETICS_STORE, hydrate, persist } from "@/lib/offline/annotations";
import { createAnnotationBackoff } from "@/lib/offline/annotationBackoff";
import { isOnline } from "@/hooks/useOnline";

/* =========================================================
   The phonetics for whatever is on screen

   Word cards render two languages each and a list renders many cards, so
   the naive shape — one request per card per language — turns a scroll into
   a few hundred requests. Everything here exists to make that one request
   per language per tick instead.

   The store is module-level on purpose. A transcription does not depend on
   which card is asking, the same word appears on the vocabulary page and in
   the news drawer, and a cache that lives inside a component is thrown away
   every time that component unmounts.
   ========================================================= */

/** How long to gather requests before sending. One frame, near enough. */
const BATCH_WINDOW_MS = 50;

/** The server takes forty at a time; ask in the same size it answers. */
const CHUNK = 40;


/*
 * Everything the route knows about one piece of text.
 *
 * It used to keep only the IPA and throw the rest away, so zhuyin and pinyin
 * were recomputed on the client from pinyin-pro — 640KB of dictionary on the
 * critical path of the home and vocabulary screens, to derive something the
 * server had already put in the same response.
 *
 * An absent field means "asked, and there is none"; an absent entry means
 * "not asked yet". That distinction is why misses are cached.
 */
export type WordPhonetics = {
  ipa?: string;
  pinyin?: string;
  zhuyin?: string;
  /** Japanese: the reading in hiragana, for furigana. */
  kana?: string;
  /** Japanese: the same reading in romaji. */
  romaji?: string;
  /** Korean: Revised Romanization. */
  rr?: string;
};

/**
 * Readings worked out on the spot, never asked of the server: Korean by
 * rule, and Japanese already written in kana. Memoised, since a card asks
 * on every render.
 */
const localMemo = new Map<string, WordPhonetics>();
function localReading(language: LanguageCode, text: string): WordPhonetics | null {
  if (language !== "ko" && !(language === "ja" && isAllKana(text))) return null;
  const id = `${language}:${text}`;
  let found = localMemo.get(id);
  if (!found) {
    found = language === "ko" ? koreanReadings(text) : japaneseReadings(text);
    if (localMemo.size > 2_000) localMemo.clear();
    localMemo.set(id, found);
  }
  return found;
}

const cache = new Map<string, WordPhonetics>();
const inFlight = new Set<string>();
const pending = new Map<LanguageCode, Set<string>>();
const listeners = new Set<() => void>();

let timer: ReturnType<typeof setTimeout> | null = null;

/*
 * The device's own copy, read once per session.
 *
 * Without it a reader with no signal sees unannotated cards even for words
 * they have looked at a hundred times. It is a few hundred short strings,
 * which is nothing next to being useful on a train.
 */
let hydrated: Promise<void> | null = null;

function hydrateOnce(): Promise<void> {
  hydrated ??= hydrate(PHONETICS_STORE).then((stored) => {
    for (const [id, value] of stored) {
      // Never over anything this session already learned: a fresh answer
      // outranks a remembered one.
      if (!cache.has(id)) cache.set(id, parseStored(value));
    }

    notify();
  });

  return hydrated;
}

/*
 * What subscribers read. Replaced rather than mutated on every resolved
 * batch, because useSyncExternalStore compares snapshots by identity — a map
 * that is only ever mutated in place looks unchanged forever, and callers
 * that memoise on it would render the rows they built before the data
 * existed.
 */
let snapshot: ReadonlyMap<string, WordPhonetics> = new Map();

/*
 * Chinese readings changed on 2026-10-19 to Taiwan's (lib/chinese/
 * taiwanReadings.ts): 銀行 had been cached as yín xíng on every device that
 * ever showed it. A new key for Chinese leaves those answers unread rather
 * than served; they are asked for once more and kept under it.
 */
const READINGS_EDITION: Partial<Record<LanguageCode, string>> = { "zh-TW": "tw" };

function key(language: LanguageCode, text: string): string {
  const edition = READINGS_EDITION[language];
  return edition ? `${language}~${edition}:${text}` : `${language}:${text}`;
}

/*
 * Reads both shapes the device may be holding.
 *
 * The store kept a bare IPA string before this; a record written by an older
 * build is that string and nothing else. Treating an unparseable value as the
 * IPA means nobody has to clear their cache, and the zhuyin simply arrives on
 * the next lookup.
 */
function parseStored(value: string): WordPhonetics {
  if (!value) return {};

  try {
    const parsed: unknown = JSON.parse(value);

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as WordPhonetics;
    }
  } catch {
    // Not JSON, so it is the old bare-IPA format.
  }

  return { ipa: value };
}

function trimmed(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function notify() {
  snapshot = new Map(cache);
  for (const listener of listeners) listener();
}

/* Why a failed lookup is not simply asked for again: see the module. */
const backoff = createAnnotationBackoff(notify);

async function flush() {
  timer = null;

  await hydrateOnce();

  const batches = [...pending];
  pending.clear();

  /*
   * Anything the local copy already answers is answered, and not asked
   * for. Offline that is the only answer there will be, and online it is
   * still a request saved.
   */
  for (const [language, texts] of batches) {
    for (const text of [...texts]) {
      if (cache.has(key(language, text))) {
        texts.delete(text);
        inFlight.delete(key(language, text));
      }
    }
  }

  if (!isOnline()) {
    /*
     * Held back for the same reason a failed request is, and it matters more
     * here: there is no network call to be slow about it. Without the hold
     * this branch is a pure loop — clear, notify, re-render, queue, flush —
     * spinning the tree twenty times a second on a device that is offline
     * and therefore probably also saving its battery.
     */
    for (const [language, texts] of batches) {
      for (const text of texts) {
        inFlight.delete(key(language, text));
        backoff.note(key(language, text));
      }
    }

    notify();
    backoff.scheduleWake();
    return;
  }

  await Promise.all(
    batches.map(async ([language, texts]) => {
      const list = [...texts];

      for (let start = 0; start < list.length; start += CHUNK) {
        const chunk = list.slice(start, start + CHUNK);

        try {
          const response = await fetch("/api/word-pronunciation", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ texts: chunk, language }),
          });

          if (response.ok) {
            const result = (await response.json()) as {
              phonetics?: Record<string, WordPhonetics>;
              unavailable?: string[];
            };

            /*
             * Words the server could not look up at all — a busy model, a
             * dropped upstream. Left out of the cache so a later render
             * asks again; caching them would turn one busy minute into a
             * word that is never annotated for the rest of the session.
             */
            const unreachable = new Set(result.unavailable ?? []);

            const learned: Array<[string, string]> = [];

            for (const text of chunk) {
              if (unreachable.has(text)) {
                backoff.note(key(language, text));
                continue;
              }

              backoff.clear(key(language, text));

              const answer = result.phonetics?.[text];
              /*
               * A genuine miss is cached as an empty record, not left absent.
               * The alternative is asking again for every word the sources
               * cannot transcribe, once per render, forever.
               *
               * Zhuyin and pinyin come back in the same response and are kept
               * with the IPA rather than discarded — see WordPhonetics.
               */
              const phonetics: WordPhonetics = {
                ipa: trimmed(answer?.ipa),
                pinyin: trimmed(answer?.pinyin),
                zhuyin: trimmed(answer?.zhuyin),
                ...(language === "ja" ? japaneseReadings(trimmed(answer?.kana)) : {}),
              };

              cache.set(key(language, text), phonetics);
              learned.push([key(language, text), JSON.stringify(phonetics)]);
            }

            // Kept on the device, so the next cold start with no signal
            // still has them.
            void persist(PHONETICS_STORE, learned);
          } else {
            // Answered, and the answer was no — an expired session, a
            // rate-limited upstream. Nothing to cache, so the backoff is the
            // only thing standing between this and asking again at once.
            for (const text of chunk) backoff.note(key(language, text));
          }
        } catch {
          // Leave these out of the cache so a later render may retry; a
          // dropped connection is not evidence the word has no IPA. It is
          // evidence that asking again this instant will fail the same way.
          for (const text of chunk) backoff.note(key(language, text));
        } finally {
          for (const text of chunk) inFlight.delete(key(language, text));
        }
      }
    }),
  );

  notify();
  backoff.scheduleWake();
}

/**
 * Hand the store a transcription that arrived some other way.
 *
 * The word lookup now brings the headword's IPA back in the same call, so a
 * French card no longer has to ask /api/word-pronunciation — and wait on a
 * second model — for the one thing it already has. Never over something
 * this session already knows.
 */
export function primePhonetics(
  language: LanguageCode,
  text: string,
  phonetics: WordPhonetics,
) {
  const id = key(language, text);
  if (!text.trim() || cache.has(id)) return;
  if (!phonetics.ipa && !phonetics.pinyin && !phonetics.zhuyin && !phonetics.kana) return;

  cache.set(id, language === "ja" ? { ...phonetics, ...japaneseReadings(phonetics.kana) } : phonetics);
  void persist(PHONETICS_STORE, [[id, JSON.stringify(phonetics)]]);
  notify();
}

function request(language: LanguageCode, text: string) {
  const id = key(language, text);
  if (cache.has(id) || inFlight.has(id)) return;

  /*
   * Recently failed, and not yet due. Returning without scheduling a timer
   * is the whole point: an unscheduled flush is a flush that does not
   * notify, and a notify that does not happen is the render that does not
   * ask again a fiftieth of a second later.
   */
  if (backoff.held(id)) return;

  inFlight.add(id);

  const queue = pending.get(language) ?? new Set<string>();
  queue.add(text);
  pending.set(language, queue);

  timer ??= setTimeout(() => void flush(), BATCH_WINDOW_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ReadonlyMap<string, WordPhonetics> {
  return snapshot;
}

/*
 * What the server rendered with: nothing, always. The server has no device
 * copy and asks no one, so every card left it without readings.
 *
 * Hydration has to start from that, not from the client's store. The two
 * used to be the same function, on the reasoning that the store starts
 * empty in both places, and on the first card it does. But hydration is not
 * one moment: a part of the page behind a lazy chunk or a Suspense boundary
 * hydrates later, after the cards above it have already asked and the
 * device's copy has come back. Those later cards then drew their readings
 * where the server's HTML had none, React threw the mismatch away and built
 * the whole page again on the client (the library review screen, 2026-12-05,
 * which also re-created the root layout's <script> and warned about it).
 * React reads this while hydrating and renders again with the live store
 * straight after, so the readings still arrive in the same moment.
 */
const SERVER_SNAPSHOT: ReadonlyMap<string, WordPhonetics> = new Map();

function getServerSnapshot(): ReadonlyMap<string, WordPhonetics> {
  return SERVER_SNAPSHOT;
}

export type PhoneticRequest = {
  text: string | null | undefined;
  language: LanguageCode;
};

/**
 * Asks for these now, for cards about to be drawn one after another: what is
 * asked for within a moment goes in one request, and a request is at worst a
 * model's answer (the library's book, whose pages are drawn in turn).
 */
export function askForPhonetics(entries: PhoneticRequest[]) {
  for (const { text, language } of entries) {
    const asked = text?.trim();
    if (asked && !localReading(language, asked)) request(language, asked);
  }
}

/**
 * The phonetics for each entry, once they arrive.
 *
 * Returns what is known now and re-renders when more lands, so a card draws
 * immediately with its text and gains its annotations a moment later rather
 * than waiting on the network to show anything at all.
 *
 * An absent field means "asked, and there is none" — render nothing. An
 * undefined result means "not known yet".
 */
export default function usePhonetics(
  entries: PhoneticRequest[],
): (entry: PhoneticRequest) => WordPhonetics | undefined {
  /*
   * The snapshot is what the returned lookup closes over, and that is the
   * whole point of it.
   *
   * This used to subscribe for re-renders but return a lookup built with an
   * empty dependency list, so its identity never changed. Callers memoise
   * their rows on it — quite reasonably — and that memo therefore never
   * recomputed: the transcription arrived, the store notified, the component
   * re-rendered, and it rendered the same cached rows from before the data
   * existed. The annotation only ever appeared if something unrelated
   * happened to change a prop.
   *
   * While hydrating it is the server's empty snapshot (getServerSnapshot).
   */
  const phonetics = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const wanted = useMemo(
    () =>
      entries.flatMap((entry) => {
        const text = entry.text?.trim();
        return text ? [{ text, language: entry.language }] : [];
      }),
    [entries],
  );

  for (const entry of wanted) {
    if (!localReading(entry.language, entry.text)) request(entry.language, entry.text);
  }

  return useCallback(
    (entry: PhoneticRequest) => {
      const text = entry.text?.trim();
      if (!text) return undefined;
      return localReading(entry.language, text) ?? phonetics.get(key(entry.language, text));
    },
    [phonetics],
  );
}
