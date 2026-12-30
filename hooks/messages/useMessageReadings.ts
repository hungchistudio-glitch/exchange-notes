"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";

import type { ProfileLanguagePair } from "@/lib/languages";
import { agreedToAsk, agreeToAsk } from "@/lib/messages/askFirst";
import {
  listAnalysisForMessages,
  requestMessageAnalysis,
  saysSomething,
  type MessageAnalysis,
} from "@/lib/messages/decode";

/** The messages whose earlier readings are fetched with the conversation (§43). */
const WINDOW = 30;

/** What stands under the message that was asked about. */
export type ReadingStage =
  /** Where the words go, waiting for a yes. */
  | { kind: "explain" }
  | { kind: "reading" }
  | { kind: "failed"; until: number | null }
  | { kind: "ready"; analysis: MessageAnalysis };

type Asked = { id: number; at: "explain" | "reading" | "failed"; until: number | null };

/**
 * What Yumi has made of the messages in a conversation, and asking her.
 *
 * She reads a message when its reader presses "what did this mean?" (Chi,
 * 2026-12-29: 聊天的 AI 分析改成按了才做). Until then opening a conversation
 * sent its last thirty messages to the model one after another, whether or
 * not anyone looked at the cards. What was read before is still shown: it is
 * the reader's own, from the app's own database.
 *
 * The timeline never waits on any of this (§45).
 */
export default function useMessageReadings({
  supabase,
  userId,
  ready,
  messages,
  pair,
}: {
  supabase: SupabaseClient;
  userId: string | null;
  /** The conversation's messages have been read. */
  ready: boolean;
  messages: ReadonlyArray<{ id: number; sender_id: string | null }>;
  pair: ProfileLanguagePair;
}) {
  const [readings, setReadings] = useState<ReadonlyMap<number, MessageAnalysis>>(new Map());
  const [asked, setAsked] = useState<Asked | null>(null);

  /*
   * A meaning belongs to one directed language pair. The previous pair's are
   * dropped in the render that changes it, not in an effect after it, which
   * would show them for a frame beside a timeline that has already switched.
   * Compared by the two codes, so a pair rebuilt with the same two languages
   * does not throw usable cards away.
   */
  const pairKey = pair.join(">");
  const [shownPair, setShownPair] = useState(pairKey);
  if (shownPair !== pairKey) {
    setShownPair(pairKey);
    setReadings(new Map());
    setAsked(null);
  }

  /** The pair on screen, for an answer that arrives after it has changed. */
  const pairNow = useRef(pairKey);
  useEffect(() => {
    pairNow.current = pairKey;
  }, [pairKey]);

  /** Whichever card is wanted now, for an answer that arrives after another press. */
  const wanted = useRef<number | null>(null);
  const inFlight = useRef(new Set<string>());

  useEffect(() => {
    if (!userId || !ready) return;
    const ids = messages
      .slice(-WINDOW)
      .filter((message) => message.sender_id !== userId)
      .map((message) => message.id);
    if (ids.length === 0) return;

    let cancelled = false;
    void listAnalysisForMessages(supabase, userId, ids, pair)
      .then((stored) => {
        if (cancelled || stored.size === 0) return;
        setReadings((current) => new Map([...stored, ...current]));
      })
      .catch((error) => {
        // Not something to put on screen in the middle of a conversation.
        console.warn("Could not load language help:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [messages, pair, ready, supabase, userId]);

  const read = useCallback(
    async (id: number) => {
      const key = `${pairKey}:${id}`;
      setAsked({ id, at: "reading", until: null });
      if (inFlight.current.has(key)) return;

      inFlight.current.add(key);
      const outcome = await requestMessageAnalysis(id);
      inFlight.current.delete(key);
      if (pairNow.current !== pairKey) return;

      if (outcome.kind === "analysis") {
        setReadings((current) => new Map(current).set(id, outcome.analysis));
      } else if (wanted.current === id) {
        setAsked({ id, at: "failed", until: outcome.until });
      }
    },
    [pairKey],
  );

  /** The words under a message, a marked phrase in it, and "try again". */
  const open = useCallback(
    (id: number) => {
      if (!userId) return;
      wanted.current = id;
      if (saysSomething(readings.get(id))) setAsked({ id, at: "reading", until: null });
      else if (agreedToAsk(userId)) void read(id);
      else setAsked({ id, at: "explain", until: null });
    },
    [read, readings, userId],
  );

  /** Yes, to where the words go. */
  const agree = useCallback(() => {
    if (!userId || wanted.current === null) return;
    agreeToAsk(userId);
    void read(wanted.current);
  }, [read, userId]);

  const close = useCallback(() => {
    wanted.current = null;
    setAsked(null);
  }, []);

  /** The key in a bubble: a second press shuts what the first opened. */
  const toggle = useCallback(
    (id: number) => (wanted.current === id ? close() : open(id)),
    [close, open],
  );

  function stageOf(id: number): ReadingStage | null {
    if (asked?.id !== id) return null;
    const analysis = readings.get(id);
    if (saysSomething(analysis)) return { kind: "ready", analysis };
    return asked.at === "failed" ? { kind: "failed", until: asked.until } : { kind: asked.at };
  }

  return { readings, stageOf, open, toggle, agree, close };
}
