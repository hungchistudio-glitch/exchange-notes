"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

import useTeaching from "@/hooks/home/useTeaching";
import useTranslation from "@/hooks/i18n/useTranslation";
import { SEEN_AFTER_MS, useTurn } from "@/lib/home/speaking";
import { fill } from "@/lib/i18n/format";
import { shopItem } from "@/lib/shop/catalog";
import { sentence } from "@/lib/shop/companionCollection";
import { carePreview, useCalled, useCare } from "@/lib/shop/petCare";
import { cardOf } from "@/lib/shop/postcards";
import { unreadCard } from "@/lib/shop/postcardPost";

import PostcardFront from "./PostcardFront";
import styles from "./Family.module.css";
import cards from "./Postcards.module.css";

/* Back from a trip (Chi, 2026-12-31: 出門帶明信片): said once for each card, at
   the top of a home, in its turn among the notes (lib/home/speaking.ts). A
   card not opened then waits in the book on the close-up, with a dot. */

const TOLD = "exchange-notes:postcard-told";
const lastTold = () => { try { return window.localStorage.getItem(TOLD); } catch { return null; } };
const STAYS = 11_000;
const keepTold = (card: string) => { if (!carePreview()) try { window.localStorage.setItem(TOLD, card); } catch { /* Said again next time. */ } };

export default function PostcardNote({ shown, onRead }: { shown: boolean; onRead: (card: string) => void }) {
  const { t, language } = useTranslation();
  const copy = t.petCare;
  const care = useCare(), called = useCalled();
  const [gone, setGone] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const newest = unreadCard(care.cards), id = newest?.card ?? null;
  const teaching = useTeaching();
  const wanted = shown && !teaching && !!id && gone !== id && (carePreview() || lastTold() !== id);
  const mine = useTurn("postcard", wanted);
  const close = useCallback((card: string) => {
    keepTold(card);
    setLeaving(true);
    window.setTimeout(() => { setLeaving(false); setGone(card); }, 240);
  }, []);
  useEffect(() => {
    if (!mine || !id) return;
    const seen = window.setTimeout(() => keepTold(id), SEEN_AFTER_MS), over = window.setTimeout(() => close(id), STAYS);
    return () => { window.clearTimeout(seen); window.clearTimeout(over); };
  }, [mine, id, close]);

  const card = id && cardOf(id), item = newest && shopItem(newest.item);
  if (!mine || !card || !item) return null;
  return createPortal(
    <aside className={styles.note} data-leaving={leaving ? "true" : undefined} data-postcard-note="">
      <span className={cards.mini} aria-hidden="true"><PostcardFront card={card.id} by={item.id} small /></span>
      <span className={styles.noteText} role="status">
        <strong>{sentence(fill(copy.cardNote, { name: called(item, language), place: card.place.names[language] }))}</strong>
        <span>{copy.cardNoteLine}</span>
      </span>
      <button type="button" className={styles.noteGo} onClick={() => { close(card.id); onRead(card.id); }}>{copy.cardSee}</button>
      <button type="button" className={styles.noteClose} aria-label={t.family.dismiss} onClick={() => close(card.id)}><X size={16} strokeWidth={2} aria-hidden="true" /></button>
    </aside>,
    document.body,
  );
}
