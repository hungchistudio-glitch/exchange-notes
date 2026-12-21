"use client";

import { useId, useState } from "react";

import StatusMessage from "@/components/foundation/feedback/StatusMessage";
import useTranslation from "@/hooks/i18n/useTranslation";
import { REPORT_LIMITS, type ReportSurface } from "@/lib/reports";

type Phase = "idle" | "sending" | "sent" | "failed" | "limited";

type ReportFormProps = {
  surface: ReportSurface;
  itemKey: string;
  quoted: string;
  language?: string | null;
};

/** The inside of a report: what it is about, a note, and Send. Shared by a word's flag and a person's (PersonSafety). */
export default function ReportForm({ surface, itemKey, quoted, language = null }: ReportFormProps) {
  const { t } = useTranslation();
  const copy = t.reports;
  const noteId = useId();
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");

  async function send() {
    setPhase("sending");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ surface, itemKey, language, quoted, note, page: window.location.pathname }),
      });
      setPhase(response.ok ? "sent" : response.status === 429 ? "limited" : "failed");
      if (response.ok) setNote("");
    } catch {
      setPhase("failed");
    }
  }

  return (
    <div className="space-y-4 pb-1">
      {quoted ? (
        <div className="rounded-2xl border border-black/[0.06] bg-surface px-4 py-3">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-ink-faint">{copy.quotedLabel}</p>
          <p className="font-cjk mt-1 break-words text-sm text-ink-strong" lang={language ?? undefined}>
            {quoted}
          </p>
        </div>
      ) : null}

      {phase === "sent" ? (
        <StatusMessage tone="success">{copy.sent}</StatusMessage>
      ) : (
        <>
          <label htmlFor={noteId} className="block text-[0.8125rem] font-semibold text-ink-soft">
            {surface === "person" ? copy.personLabel : copy.noteLabel}
          </label>
          <textarea
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={REPORT_LIMITS.note}
            rows={3}
            placeholder={surface === "person" ? copy.personPlaceholder : copy.notePlaceholder}
            className="font-cjk w-full resize-none rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink-strong outline-none focus:border-black"
          />
          {phase === "failed" ? <StatusMessage tone="danger">{copy.failed}</StatusMessage> : null}
          {phase === "limited" ? <StatusMessage tone="info">{copy.limited}</StatusMessage> : null}
          <button
            type="button"
            onClick={() => void send()}
            disabled={phase === "sending" || phase === "limited"}
            className="ob-key inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-black px-5 text-sm font-semibold text-white transition-opacity disabled:opacity-50"
          >
            {phase === "sending" ? copy.sending : copy.send}
          </button>
        </>
      )}
    </div>
  );
}
