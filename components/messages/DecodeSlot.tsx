"use client";

import { RotateCw, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import useRevealMotion from "@/components/foundation/overlays/useRevealMotion";
import AskFirst from "@/components/messages/AskFirst";
import YumiDecodeCard from "@/components/messages/YumiDecodeCard";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { ReadingStage } from "@/hooks/messages/useMessageReadings";
import { fill } from "@/lib/i18n/format";
import type { DetectedPhrase } from "@/lib/messages/decode";
import type { SpeechLanguage } from "@/lib/speech";

import styles from "./DecodeReveal.module.css";

type DecodeSlotProps = {
  /** What stands under this message now; null while it is shut. */
  stage: ReadingStage | null;
  /** Offered in words while it is shut: the newest message that can be asked about. */
  offered: boolean;
  conversationId: string;
  userId: string;
  speechLanguage: SpeechLanguage;
  isSaved: (phrase: DetectedPhrase) => boolean;
  savingPhraseId: string | null;
  onOpen: () => void;
  onAgree: () => void;
  onClose: () => void;
  onSavePhrase: (phrase: DetectedPhrase) => void;
  onInsertReply: (text: string) => void;
};

const PANEL = "mt-2 w-full max-w-[560px] rounded-[24px] border p-4 sm:p-5";
const panelStyle = {
  background: "var(--msg-surface)",
  borderColor: "var(--msg-line)",
  boxShadow: "var(--msg-glow)",
};

const same = (a: ReadingStage | null, b: ReadingStage | null) =>
  a?.kind === b?.kind &&
  (a?.kind !== "ready" || b?.kind !== "ready" || a.analysis === b.analysis) &&
  (a?.kind !== "failed" || b?.kind !== "failed" || a.until === b.until);

/**
 * What unfolds under a friend's message when its reader asks what it means:
 * first where the words go, once; then Yumi reading; then her answer, or that
 * she could not (Chi, 2026-12-29: 聊天的 AI 分析改成按了才做).
 *
 * A component of its own for one reason: the reveal needs a hook, and this
 * lives inside the map over messages, where a hook cannot go. The card
 * outlives its flag long enough to fold away from the message that offered
 * it; swapped in a ternary, it was simply gone on the next frame, which in a
 * scrolling conversation reads as a mis-tap.
 */
export default function DecodeSlot({
  stage,
  offered,
  conversationId,
  userId,
  speechLanguage,
  isSaved,
  savingPhraseId,
  onOpen,
  onAgree,
  onClose,
  onSavePhrase,
  onInsertReply,
}: DecodeSlotProps) {
  const { t, locale } = useTranslation();
  const copy = t.messages.decode;
  const reveal = useRevealMotion(stage !== null);
  const panel = useRef<HTMLDivElement>(null);

  /** What it folds away with, once `stage` has gone. */
  const [shown, setShown] = useState(stage);
  if (stage !== null && !same(stage, shown)) setShown(stage);

  /*
   * Asked about at the foot of the screen, as the newest message is, all of
   * this opens below the fold: each step comes into view as it stands there.
   * The words that offered it are gone by then, so the panel takes the focus
   * they held.
   */
  const kind = shown?.kind;
  useEffect(() => {
    if (!reveal.visible) return;
    if (document.activeElement === document.body) panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView?.({
      block: "nearest",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [kind, reveal.visible]);

  /*
   * Shut, the offer is one quiet line, and only under the newest message: the
   * key in each bubble says the same without words. §18 asks for a
   * conversation that still reads as a conversation.
   */
  if (!reveal.rendered || !shown) {
    if (!offered) return null;
    return (
      <div className="mb-4 flex justify-start">
        <button
          type="button"
          onClick={onOpen}
          className="hit-44 relative flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.75rem] font-medium"
          style={{
            borderColor: "var(--msg-line)",
            color: "var(--msg-accent)",
            background: "var(--msg-accent-soft)",
          }}
        >
          <Sparkles size={13} strokeWidth={1.9} aria-hidden="true" />
          {copy.open}
        </button>
      </div>
    );
  }

  return (
    <div className="mb-4 flex justify-start">
      <div
        ref={panel}
        tabIndex={-1}
        data-decode={shown.kind}
        // Clear of "Jump to latest", which floats over the conversation's foot.
        className={`${styles.reveal} w-full scroll-mb-16 scroll-mt-3 outline-none`}
        data-visible={reveal.visible ? "true" : "false"}
      >
        {shown.kind === "explain" && (
          <div className={PANEL} style={panelStyle}>
            <AskFirst onAgree={onAgree} onNotNow={onClose} />
          </div>
        )}

        {shown.kind === "reading" && (
          <p
            role="status"
            className="flex items-center gap-1.5 px-1 py-1.5 text-[0.8125rem]"
            style={{ color: "var(--msg-ink-soft)" }}
          >
            <Sparkles size={13} strokeWidth={1.9} aria-hidden="true" className="animate-pulse motion-reduce:animate-none" />
            {copy.reading}
          </p>
        )}

        {shown.kind === "failed" && (
          <div className={`${PANEL} flex items-center gap-3`} style={panelStyle}>
            <p role="status" className="flex-1 text-[0.8125rem] leading-[1.6]" style={{ color: "var(--msg-ink-soft)" }}>
              {shown.until === null
                ? copy.failed
                : fill(copy.resting, {
                    time: new Intl.DateTimeFormat(locale, {
                      weekday: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    }).format(shown.until),
                  })}
            </p>
            {shown.until === null && (
              <button
                type="button"
                onClick={onOpen}
                className="hit-44 relative flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.75rem] font-semibold"
                style={{ borderColor: "var(--msg-line)", color: "var(--msg-accent)" }}
              >
                <RotateCw size={13} strokeWidth={2} aria-hidden="true" />
                {t.messages.coach.retry}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={copy.close}
              className="hit-44 relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
              style={{ color: "var(--msg-ink-faint)" }}
            >
              <X size={16} strokeWidth={2} />
            </button>
          </div>
        )}

        {shown.kind === "ready" && (
          <YumiDecodeCard
            analysis={shown.analysis}
            conversationId={conversationId}
            userId={userId}
            speechLanguage={speechLanguage}
            isSaved={isSaved}
            savingPhraseId={savingPhraseId}
            onSavePhrase={onSavePhrase}
            onInsertReply={onInsertReply}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
}
