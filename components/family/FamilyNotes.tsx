"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import useTeaching from "@/hooks/home/useTeaching";
import useTranslation from "@/hooks/i18n/useTranslation";
import { SEEN_AFTER_MS, useTurn } from "@/lib/home/speaking";
import { fill, plural } from "@/lib/i18n/format";
import { shopItem } from "@/lib/shop/catalog";
import { sentence } from "@/lib/shop/companionCollection";
import { getFamily, heardNews, onFriendsFound, type FamilyNews } from "@/lib/shop/family";
import { useCalled } from "@/lib/shop/petCare";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { FRIENDSHIPS } from "@/lib/yumi3d/souls/friends";

import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/* One small note at the top of the screen (Chi, 2026-12-10: 等你發現; 記得你):
   a friendship seen for the first time, a companion that has grown, a day
   worth keeping with one. One at a time, gone by itself, and never over
   anything being asked. */

type Note = { kind: "found"; id: string } | FamilyNews;

const STAYS = 7_500;
/** A friendship is seen before it is named. */
const FOUND_AFTER = 1_500;

export default function FamilyNotes({ news = null, onHeard, onSee, canSee, onAlbum }: {
  news?: FamilyNews | null;
  onHeard?: () => void;
  /** Goes to the piece a note is about. */
  onSee?: (id: string) => void;
  canSee?: (id: string) => boolean;
  onAlbum: () => void;
}) {
  const { t, language, locale } = useTranslation();
  const called = useCalled();
  const copy = t.family;
  const [queue, setQueue] = useState<readonly string[]>([]);
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const timers = new Set<number>();
    const off = onFriendsFound(id => {
      const timer = window.setTimeout(() => { timers.delete(timer); setQueue(now => [...now, id]); }, FOUND_AFTER);
      timers.add(timer);
    });
    return () => { off(); timers.forEach(timer => window.clearTimeout(timer)); };
  }, []);

  const friendship = queue.length ? FRIENDSHIPS.find(one => one.id === queue[0]) ?? null : null;
  const waitingNote: Note | null = friendship ? { kind: "found", id: friendship.id } : news;
  /* One note at a time across the app, the anniversary first (lib/home/speaking.ts). */
  const teaching = useTeaching();
  const turn = useTurn("family-note", !!waitingNote && !teaching);
  const note = turn ? waitingNote : null;
  const key = note ? `${note.kind}:${note.id}` : null;

  /* News counts as told once it has been in view a moment, or answered:
     drawn under something else, a seventh day was never seen (the
     2026-12-17 audit). A page turned after that does not tell it again. */
  const heardRef = useRef<string | null>(null);
  const markHeard = useCallback(() => {
    if (!key || heardRef.current === key || !news || friendship) return;
    heardRef.current = key;
    heardNews(news);
  }, [key, news, friendship]);
  useEffect(() => {
    if (!key) return;
    if (friendship) interfaceSounds.reward();
    else if (news) interfaceSounds.formed(false);
    const timer = window.setTimeout(markHeard, SEEN_AFTER_MS);
    return () => window.clearTimeout(timer);
    // Once for each note.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const latest = useRef({ friendship, onHeard });
  useEffect(() => { latest.current = { friendship, onHeard }; });
  const gone = useCallback(() => {
    setLeaving(false);
    setHeld(false);
    if (latest.current.friendship) setQueue(now => now.slice(1));
    else latest.current.onHeard?.();
  }, []);
  useEffect(() => {
    if (!key || held || leaving) return;
    const timer = window.setTimeout(() => setLeaving(true), STAYS);
    return () => window.clearTimeout(timer);
  }, [key, held, leaving]);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(gone, 260);
    return () => window.clearTimeout(timer);
  }, [leaving, gone]);

  if (!note || typeof document === "undefined") return null;
  const number = (value: number) => value.toLocaleString(locale);
  let pictures: string[], title: string, line: string, go: (() => void) | null, goLabel: string, second: string | null = null;
  if (note.kind === "found") {
    const { a, b, does } = friendship!;
    pictures = [a, b];
    title = copy.found;
    second = sentence(copy.does[does]);
    line = `${shopItem(a)?.names[language] ?? ""} × ${shopItem(b)?.names[language] ?? ""}`;
    go = onAlbum;
    goLabel = fill(copy.count, { count: number(Math.max(1, getFamily().friends.length)), total: number(FRIENDSHIPS.length) });
  } else {
    const item = shopItem(note.id);
    if (!item) return null;
    pictures = [note.id];
    const name = called(item, language);
    if (note.kind === "grew") {
      title = sentence(fill(copy.grew, { name }));
      // Fed by reviewing alone, there are no words kept to speak of.
      const reviewed = getFamily().companions[note.id]?.reviewed ?? 0;
      line = note.words === 0 && reviewed > 0
        ? plural(reviewed, locale, copy.reviewedOne, copy.reviewedOther, { count: number(reviewed) })
        : plural(note.words, locale, copy.grewOne, copy.grewOther, { count: number(note.words) });
    } else {
      title = sentence(fill(copy.anniversary, { name, count: number(note.day) }));
      line = copy.anniversaryLine;
    }
    go = onSee && canSee?.(note.id) ? () => onSee(note.id) : null;
    goLabel = copy.visitKey;
  }

  return createPortal(
    <aside
      key={key}
      className={styles.note}
      data-leaving={leaving ? "true" : undefined}
      data-family-note={note.kind}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span className={styles.notePictures} aria-hidden="true">{pictures.map(id => <PiecePicture key={id} id={id} />)}</span>
      <span className={styles.noteText} role="status">
        <strong>{title}</strong>
        <span>{line}</span>
        {second && <span>{second}</span>}
      </span>
      {go && <button type="button" className={styles.noteGo} onClick={() => { markHeard(); setLeaving(true); go?.(); }}>{goLabel}</button>}
      <button type="button" className={styles.noteClose} aria-label={copy.dismiss} onClick={() => { markHeard(); setLeaving(true); }}>
        <X size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </aside>,
    document.body,
  );
}
