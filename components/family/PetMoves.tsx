"use client";

import { ChevronLeft, Hand } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { constellationIds, constellationOf, foundConstellations } from "@/lib/shop/constellations";
import { bondLevel, MOVES, movesOf, nextMove, useCare, type Move, type PetCare } from "@/lib/shop/petCare";

import { MOVE_MARK } from "./moveMarks";
import styles from "./PetCare.module.css";

/* 默契 (Chi, 2026-12-31): what the two can do together. The bond as one line
   and how far the next move is; the seven moves, a learned one done at a tap
   and the others saying when; and the key that strokes it without a finger.
   It takes the whole card while it is open, one thing at a time; a move
   tapped plays over all of the screen (show/PetShow.tsx) and the card comes
   back after it. Under the moves, the constellations found so far, one for
   each pet that has learned the last of them (2027-01-01). */

export default function PetMoves({ pet, care, onPerform, onStroke, onBack }: {
  pet: string;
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
  const { pets } = useCare(), found = foundConstellations(Object.fromEntries(Object.entries(pets).map(([id, one]) => [id, one.bond])));
  // This one's first: it is the one just seen.
  const skies = found.includes(pet) ? [pet, ...found.filter(id => id !== pet)] : found;
  return (
    <section className={styles.sheet} aria-label={copy.movesKey}>
      <header className={styles.head}>
        <button ref={backRef} type="button" className={styles.back} aria-label={copy.back} onClick={onBack}><ChevronLeft size={20} strokeWidth={2} aria-hidden="true" /></button>
        <h3>{fill(copy.level, { level: number(level) })}</h3>
      </header>
      <div className={styles.bond} role="img" aria-label={fill(copy.level, { level: number(level) })} style={{ "--reach": next ? Math.max(0.06, next.reach) : 1 } as CSSProperties}><i /></div>
      <p className={styles.line}>{next ? plural(next.left, locale, copy.nextOne, copy.nextOther, { count: number(next.left), move: copy.moves[next.move] }) : copy.allLearned}</p>
      <ul className={styles.moves}>
        {MOVES.map((move, i) => {
          const Mark = MOVE_MARK[move], knows = learned.includes(move);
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
      {skies.length > 0 && (
        <div className={styles.skies}>
          <p className={styles.small}>{fill(copy.skies, { found: number(skies.length), total: number(constellationIds().length) })}</p>
          <div aria-hidden="true">{skies.map(id => <Sky key={id} id={id} lit={id === pet} />)}</div>
        </div>
      )}
      <p className={styles.small}>{fill(copy.spots, { found: number(care.spots.length) })}</p>
      {next && <p className={styles.small}>{copy.bondHow}</p>}
    </section>
  );
}

/** One constellation, small: its lines, its stars, and the brightest of them. */
function Sky({ id, lit }: { id: string; lit: boolean }) {
  const sign = constellationOf(id);
  if (!sign) return null;
  return (
    <svg viewBox="-1.25 -1.25 2.5 2.5" data-lit={lit || undefined}>
      {sign.lines.map((run, i) => <polyline key={i} points={run.map(at => sign.stars[at].join(",")).join(" ")} />)}
      {sign.stars.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === sign.bright ? 0.13 : 0.075} />)}
    </svg>
  );
}
