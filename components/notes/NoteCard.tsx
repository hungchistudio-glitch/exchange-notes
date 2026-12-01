"use client";

import Link from "next/link";
import { Languages, LockKeyhole, Users } from "lucide-react";
import { useSyncExternalStore } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { getLanguageName } from "@/lib/languages";
import type { Note } from "@/lib/notes/repository";

const subscribeNever = () => () => {};
const serverDate = () => "";

export default function NoteCard({
  note,
  className = "",
}: {
  note: Note;
  /** A surface that draws the card in its own proportions (the Cosmic home's notes panel). */
  className?: string;
}) {
  const { t, language: interfaceLanguage, locale } = useTranslation();
  const href = `/notes/${note.id}`;
  // Dates follow the display language and the reader's time zone. The server
  // cannot know the time zone; defer this small label until hydration instead
  // of rebuilding the entire card when the two disagree about the day.
  const date = useSyncExternalStore(subscribeNever, () => {
    const parsedDate = new Date(note.createdAt);
    return Number.isNaN(parsedDate.getTime())
      ? ""
      : new Intl.DateTimeFormat(locale, {
          month: "short",
          day: "numeric",
        }).format(parsedDate);
  }, serverDate);

  return (
    <Link
      href={href}
      /* Fetched as the finger lands, so the click can start the cut at once. */
      onPointerDown={() => void import("@/lib/motion/sceneCuts").catch(() => {})}
      onClick={event => {
        /* The card opens into its note (lib/motion/sceneCuts.ts; Chi,
           2026-11-22). The cut's code comes on the press, not with the page. */
        const card = event.currentTarget;
        if (card.dataset.cutPassing === "true") {
          delete card.dataset.cutPassing;
          return;
        }
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const follow = () => {
          card.dataset.cutPassing = "true";
          card.click();
        };
        void import("@/lib/motion/sceneCuts")
          .then(({ playCardPush }) => playCardPush(card, follow))
          .catch(follow);
      }}
      /* The parts the notes page writes as it arrives (NotesPenArrival). */
      data-pen-card=""
      className={`cosmic-note-card ob-edge block min-w-0 rounded-[24px] border border-black/[0.06] bg-white p-4 shadow-sm transition-transform active:scale-[0.99] ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span data-pen-lang="" className="inline-flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
          <Languages size={13} />
          {getLanguageName(note.originalLanguage, interfaceLanguage)}
        </span>
        <span data-pen-date="" className="inline-flex items-center gap-1 text-[0.6875rem] text-ink-faint">
          {note.isSharedWithMe ? <Users size={12} /> : <LockKeyhole size={11} />}
          {date}
        </span>
      </div>

      {/*
        `anywhere`, not `break-word`: a long link in the note (often past
        the three lines shown) must not set the card's narrowest width.
        break-word wraps it on screen but still counts it whole when a grid
        or flex row sizes the card, which pushed the home's card past its
        panel (Chi, 2026-11-12).
      */}
      <p data-pen-text="" className="tactile-serif mt-3 line-clamp-3 whitespace-pre-wrap text-[0.9375rem] font-semibold leading-6 text-ink-strong [overflow-wrap:anywhere]">
        {note.originalText}
      </p>

      {note.personalMeaning ? (
        <p data-pen-meaning="" className="mt-2 line-clamp-2 text-xs leading-5 text-ink-soft [overflow-wrap:anywhere]">{note.personalMeaning}</p>
      ) : null}

      {note.tags.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {note.tags.slice(0, 3).map((tag) => (
            <span key={tag} data-pen-tag="" className="inline-block rounded-full bg-surface px-2.5 py-1 text-[0.6875rem] font-medium text-ink-soft">
              #{tag}
            </span>
          ))}
        </div>
      ) : null}

      {note.isSharedWithMe ? (
        <p data-pen-shared="" className="mt-3 text-[0.6875rem] font-semibold text-ink-soft">
          {t.home.notes.sharedBy.replace("{name}", note.sourceOwnerName || note.sourceName || t.home.notes.sharedWithMe)}
        </p>
      ) : null}
    </Link>
  );
}
