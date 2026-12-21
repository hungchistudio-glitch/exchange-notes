"use client";

import { Layers, NotebookPen, Table2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import StatusMessage from "@/components/foundation/feedback/StatusMessage";
import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import useTranslation from "@/hooks/i18n/useTranslation";
import { ankiText, notesCsv, wordsCsv } from "@/lib/export/files";
import { INTERFACE_LANGUAGE_CODE, type LanguageCode } from "@/lib/languages";
import { fetchOwnNotes } from "@/lib/notes/repository";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import { fetchVocabulary } from "@/lib/vocabulary/repository";

type Kind = "words" | "anki" | "notes";
type Outcome = { tone: "success" | "info" | "danger"; text: string };

/**
 * The three files a reader can take away. Made on the device from the
 * reader's own rows; nothing is written to a server on the way.
 */
export default function ExportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, language } = useTranslation();
  const copy = t.settings.exportWords;
  const [busy, setBusy] = useState<Kind | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  /* A ready file waits on a link the reader presses: Safari may refuse a
     download started after the wait, because the press is long over. */
  const [ready, setReady] = useState<{ url: string; name: string } | null>(null);
  useEffect(() => () => { if (ready) URL.revokeObjectURL(ready.url); }, [ready]);

  async function make(kind: Kind) {
    setBusy(kind);
    setOutcome(null);
    setReady(null);
    try {
      const supabase = createClient();
      const user = await getSessionUser(supabase);
      if (!user) throw new Error("Signed out");
      const names = new Intl.DisplayNames([INTERFACE_LANGUAGE_CODE[language]], { type: "language" });
      const languageName = (code: LanguageCode) => names.of(code) ?? code;

      let text = "";
      if (kind === "notes") {
        const notes = await fetchOwnNotes(supabase, user.id);
        if (notes.length) text = notesCsv(notes, copy.noteColumns, languageName);
      } else {
        const items = await fetchVocabulary(user.id);
        if (items.length) text = kind === "anki" ? ankiText(items) : wordsCsv(items, copy.wordColumns, languageName);
      }
      if (!text) {
        setOutcome({ tone: "info", text: kind === "notes" ? copy.noNotes : copy.noWords });
        return;
      }

      const date = new Date().toISOString().slice(0, 10);
      const name = kind === "anki" ? `exchange-notes-anki-${date}.txt` : `exchange-notes-${kind}-${date}.csv`;
      const blob = new Blob([text], { type: kind === "anki" ? "text/plain;charset=utf-8" : "text/csv;charset=utf-8" });
      setReady({ url: URL.createObjectURL(blob), name });
      setOutcome({ tone: "success", text: copy.ready });
    } catch (error) {
      console.error("Could not make the file:", error);
      setOutcome({ tone: "danger", text: copy.failed });
    } finally {
      setBusy(null);
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={copy.rowTitle} description={copy.description} maxHeight="min(38rem, 88dvh)">
      <div className="space-y-3 pb-1">
        <FileKey icon={<Table2 size={18} strokeWidth={1.8} />} title={copy.words} detail={busy === "words" ? copy.making : copy.wordsDetail} disabled={busy !== null} onClick={() => void make("words")} />
        <FileKey icon={<Layers size={18} strokeWidth={1.8} />} title={copy.anki} detail={busy === "anki" ? copy.making : copy.ankiDetail} disabled={busy !== null} onClick={() => void make("anki")} />
        <FileKey icon={<NotebookPen size={18} strokeWidth={1.8} />} title={copy.notes} detail={busy === "notes" ? copy.making : copy.notesDetail} disabled={busy !== null} onClick={() => void make("notes")} />
        {outcome ? <StatusMessage tone={outcome.tone}>{outcome.text}</StatusMessage> : null}
        {ready ? (
          <a
            href={ready.url}
            download={ready.name}
            className="ob-key flex min-h-[48px] w-full items-center justify-center rounded-full bg-black px-5 text-sm font-semibold text-white"
          >
            {copy.save}
          </a>
        ) : null}
      </div>
    </BottomSheet>
  );
}

function FileKey({ icon, title, detail, disabled, onClick }: {
  icon: ReactNode; title: string; detail: string; disabled: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded-2xl border border-line bg-white p-4 text-left disabled:opacity-60"
    >
      <span aria-hidden="true" className="mt-0.5 shrink-0 text-ink-soft">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[0.9375rem] font-semibold text-ink-strong">{title}</span>
        <span className="mt-0.5 block text-[0.8125rem] leading-6 text-ink-soft">{detail}</span>
      </span>
    </button>
  );
}
