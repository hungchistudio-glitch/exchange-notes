"use client";

import { Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";

import type { Note } from "@/lib/notes/repository";

import NoteCard from "./NoteCard";
import NotesPenArrival from "./NotesPenArrival";

/* /arrivals-review?page=notes: the notes page's arrival over the page's own
   parts with made-up notes, openable without an account. ?count=0 shows the
   empty box. Development only. */

function note(id: number, text: string, language: Note["originalLanguage"], meaning: string, tags: string[], shared = false): Note {
  return {
    id: `review-${id}`,
    ownerId: "review",
    originalText: text,
    originalLanguage: language,
    personalMeaning: meaning,
    context: "",
    tags,
    privacy: "private",
    sourceKind: "manual",
    sourceName: shared ? "Adrian" : null,
    sourceUrl: null,
    sourceNoteId: null,
    sourceOwnerId: null,
    sourceOwnerName: shared ? "Adrian" : null,
    createdAt: new Date(Date.now() - id * 86_400_000).toISOString(),
    updatedAt: new Date().toISOString(),
    interpretations: [],
    isSharedWithMe: shared,
  } as Note;
}

const NOTES: Note[] = [
  note(1, "一期一会。この出会いは二度とないかもしれないから、大切にしよう。", "ja", "每一次相遇都只有一次。", ["旅行", "京都"]),
  note(2, "Chi va piano va sano e va lontano.", "it", "慢慢來比較快。", ["諺語"], true),
  note(3, "눈치가 빠르다 — reading the room before anyone says a word.", "ko", "很會看場合。", []),
  note(4, "Sobremesa: the time spent talking at the table after the meal is over.", "es", "", ["食物", "西班牙", "喜歡"]),
];

export default function NotesPenReview({ count, cosmic }: { count: number; cosmic: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.interfaceMode;
    root.dataset.interfaceMode = cosmic ? "yumi-cosmic" : "standard";
    const timer = window.setTimeout(() => setReady(true), 500);
    return () => {
      window.clearTimeout(timer);
      if (previous) root.dataset.interfaceMode = previous;
    };
  }, [cosmic]);
  const notes = NOTES.slice(0, count);
  return (
    <NotesPenArrival ready={ready}>
      <header className="flex items-end justify-between gap-4 px-4 pt-6">
        <div>
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">Notes</p>
          <h1 className="mt-1 text-3xl font-semibold">筆記本</h1>
          <p className="mt-1 text-sm text-ink-soft">你留下的句子，和朋友分享給你的。</p>
        </div>
        <button type="button" className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-white" aria-label="New note">
          <Plus size={18} />
        </button>
      </header>
      <div className="px-4 pb-5">
        <label data-pen="search" className="mt-5 flex h-13 items-center gap-3 rounded-full border border-line bg-white px-4 shadow-sm">
          <Search size={18} className="shrink-0 text-ink-faint" />
          <input placeholder="搜尋筆記" className="min-w-0 flex-1 bg-transparent text-[0.9375rem] outline-none placeholder:text-ink-faint" />
        </label>
        <div className="mt-3 flex gap-2 pb-1">
          {["全部", "我的", "分享給我"].map((label, i) => (
            <button key={label} type="button" data-pen="chip" aria-pressed={i === 0} className={`h-10 shrink-0 rounded-full border px-4 text-xs font-semibold ${i === 0 ? "border-black bg-black text-white" : "border-line bg-white text-ink-soft"}`}>
              {label}
            </button>
          ))}
        </div>
        {!ready ? (
          <div className="mt-5 grid gap-3">{[0, 1, 2].map((item) => <div key={item} className="h-32 animate-pulse rounded-[24px] bg-black/[0.04]" />)}</div>
        ) : notes.length ? (
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">{notes.map((item) => <NoteCard key={item.id} note={item} />)}</div>
        ) : (
          <div data-pen="empty" className="mt-5 rounded-[24px] border border-dashed border-line px-5 py-10 text-center">
            <p className="text-sm font-semibold">還沒有筆記</p>
            <p className="mt-1 text-xs leading-5 text-ink-soft">把今天遇見的一句話留下來。</p>
          </div>
        )}
      </div>
    </NotesPenArrival>
  );
}
