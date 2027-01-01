"use client";

import { BookOpen, HeartHandshake, Mail } from "lucide-react";
import type { Ref } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { bondLevel, careOf, useCare } from "@/lib/shop/petCare";
import { SITUATION, type SituationKind } from "@/lib/shop/petSituations";
import { usePetMemory } from "@/lib/shop/petWords";
import { unreadCard } from "@/lib/shop/postcardPost";

import styles from "./PetCare.module.css";

/* On a little one's card (Chi, 2026-12-31): the day's small thing first, if it
   is this one's and not done; and, last, three doors in one row, what it can
   do, what it brought, what it wrote, where there was one line for its diary. */

export function Favor({ kind, onHelp }: { kind: SituationKind; onHelp: () => void }) {
  const { t } = useTranslation();
  const lines = t.petCare.situations[kind];
  return (
    <section className={styles.favor} aria-label={t.petCare.today} data-favor={kind}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/pet-care/${SITUATION[kind].tool}.webp`} alt="" draggable={false} decoding="async" />
      <p><small>{t.petCare.today}</small>{lines.is}</p>
      <button type="button" className={styles.main} onClick={onHelp}>{lines.ask}</button>
    </section>
  );
}

export function PetDoors({ pet, diaryOpen, diaryRef, movesRef, onMoves, onCards, onDiary }: {
  pet: string;
  diaryOpen: boolean;
  diaryRef: Ref<HTMLButtonElement>;
  movesRef: Ref<HTMLButtonElement>;
  onMoves: () => void;
  onCards: () => void;
  onDiary: () => void;
}) {
  const { t, locale } = useTranslation();
  const copy = t.petCare;
  const care = useCare(), memory = usePetMemory(pet);
  const number = (value: number) => value.toLocaleString(locale);
  return (
    <div className={styles.doors}>
      <button ref={movesRef} type="button" onClick={onMoves}>
        <HeartHandshake size={18} strokeWidth={2} aria-hidden="true" />
        <span>{copy.movesKey}</span>
        <small>{fill(copy.level, { level: number(bondLevel(careOf(care, pet).bond)) })}</small>
      </button>
      <button type="button" data-new={unreadCard(care.cards) ? "" : undefined} onClick={onCards}>
        <Mail size={18} strokeWidth={2} aria-hidden="true" />
        <span>{copy.cards}</span>
        <small>{number(care.cards.length)}</small>
      </button>
      <button ref={diaryRef} type="button" aria-haspopup="dialog" aria-expanded={diaryOpen} onClick={onDiary}>
        <BookOpen size={18} strokeWidth={2} aria-hidden="true" />
        <span>{t.family.diary}</span>
        <small>{number(memory.diary.length)}</small>
      </button>
    </div>
  );
}
