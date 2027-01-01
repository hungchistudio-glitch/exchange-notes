"use client";

import { ChevronLeft, Hand, Handshake, Moon, Music2, RefreshCw, Rotate3d, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { bondLevel, MOVES, movesOf, nextMove, type Move, type PetCare } from "@/lib/shop/petCare";

import styles from "./PetCare.module.css";

/* 默契 (Chi, 2026-12-31): what the two can do together. The bond as one line
   and how far the next move is; the seven moves, a learned one done at a tap
   and the others saying when; and the key that strokes it without a finger.
   It takes the whole card while it is open, one thing at a time, and the pet
   is right above it, doing what was tapped. */

const MARK: Readonly<Record<Move, LucideIcon>> = { hand: Handshake, spin: RefreshCw, flip: Rotate3d, doze: Moon, sing: Music2, watch: ShieldCheck, stars: Sparkles };

export default function PetMoves({ care, onPerform, onStroke, onBack }: {
  care: PetCare;
  onPerform: (move: Move) => void;
  onStroke: () => void;
  onBack: () => void;
}) {
  const { t, locale } = useTranslation();
  const copy = t.petCare;
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { backRef.current?.focus({ preventScroll: true }); }, []);
  const number = (value: number) => value.toLocaleString(locale);
  const level = bondLevel(care.bond), learned = movesOf(care.bond), next = nextMove(care.bond);
  return (
    <section className={styles.sheet} aria-label={copy.movesKey}>
      <header className={styles.head}>
        <button ref={backRef} type="button" className={styles.back} aria-label={copy.back} onClick={onBack}><ChevronLeft size={20} strokeWidth={2} aria-hidden="true" /></button>
        <h3>{fill(copy.level, { level: number(level) })}</h3>
      </header>
      <div className={styles.bond} role="img" aria-label={fill(copy.level, { level: number(level) })} style={{ "--reach": next ? next.reach : 1 } as CSSProperties}><i /></div>
      <p className={styles.line}>{next ? plural(next.left, locale, copy.nextOne, copy.nextOther, { count: number(next.left), move: copy.moves[next.move] }) : copy.allLearned}</p>
      <ul className={styles.moves}>
        {MOVES.map((move, i) => {
          const Mark = MARK[move], knows = learned.includes(move);
          return (
            <li key={move}>
              <button type="button" disabled={!knows} onClick={() => onPerform(move)}>
                <Mark size={20} strokeWidth={1.9} aria-hidden="true" />
                <span>{copy.moves[move]}</span>
                {!knows && <small>{fill(copy.lockedAt, { level: number(i + 1) })}</small>}
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" data-touch="" onClick={onStroke}>
            <Hand size={20} strokeWidth={1.9} aria-hidden="true" />
            <span>{copy.strokeKey}</span>
          </button>
        </li>
      </ul>
      <p className={styles.small}>{fill(copy.spots, { found: number(care.spots.length) })}</p>
      <p className={styles.small}>{copy.bondHow}</p>
    </section>
  );
}
