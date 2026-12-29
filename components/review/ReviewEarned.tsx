"use client";

import type { CSSProperties, RefObject } from "react";

import RollingNumber from "@/components/foundation/motion/RollingNumber";
import EnergyCookie from "@/components/shop/EnergyCookie";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { canAnimate } from "@/lib/motion/canAnimate";
import type { GradedCard } from "@/lib/review/saveReviewResult";

import styles from "./ReviewEarned.module.css";

/* =========================================================
   What a review pays, said where it is earned (Chi, 2026-12-28: 每答一個字都
   有能量，忘記也有 · 做完整輪再加碼)

   Most of the words kept were never reviewed, and reviewing paid three
   capsules a round, and only if nothing in it had been forgotten. Now every
   answer pays, and is seen paying: a capsule goes from the key pressed to the
   count beside the cards. Once the round is done, what it came to; and who it
   fed (RoundPet.tsx).

   Every number is the database's answer to the card just saved
   (gradeCard), never worked out here; the reward card stays away meanwhile
   (tellReviewEnergyHere, lib/shop/energy.ts).
   ========================================================= */

export type Earned = {
  /** Answers that counted today, paid or past the day's 333: what the little ones grow by. */
  counted: number;
  /** Words paid for, and with how much. */
  words: number;
  capsules: number;
  /** What the whole round added. */
  bonus: number;
  /** The day's 333 were full for one of them. */
  full: boolean;
  /** The database says what it pays at all. */
  told: boolean;
};

export const NOTHING_EARNED: Earned = { counted: 0, words: 0, capsules: 0, bonus: 0, full: false, told: false };

export function withAnswer(so: Earned, { energy, bonus = 0 }: Pick<GradedCard, "energy" | "bonus">): Earned {
  if (energy === undefined) return so;
  return {
    counted: so.counted + (energy === null ? 0 : 1),
    words: so.words + (energy ? 1 : 0),
    capsules: so.capsules + (energy ?? 0),
    bonus: so.bonus + bonus,
    full: so.full || energy === 0,
    told: true,
  };
}

/** The count beside the cards. */
export function EarnedCount({ earned, ref }: { earned: Earned; ref?: RefObject<HTMLSpanElement | null> }) {
  const amount = earned.capsules + earned.bonus;
  return (
    <span ref={ref} className={styles.count} data-review-earned={amount}>
      {/* Drawn again for each capsule that goes in, so it swells each time. */}
      <span key={amount} className={styles.capsule} data-fed={amount > 0 ? "" : undefined}><EnergyCookie /></span>
      <span>{amount > 0 ? `+${amount}` : 0}</span>
    </span>
  );
}

/** A capsule from the key pressed to the count, up and over in 0.42 s. */
export function flyCapsule(from: DOMRect | undefined, to: DOMRect | undefined) {
  if (!from?.width || !to?.width || !canAnimate()) return;
  const capsule = document.createElement("span");
  capsule.className = styles.flyer;
  capsule.setAttribute("aria-hidden", "true");
  const x = from.left + from.width / 2, y = from.top + from.height / 2;
  const dx = to.left + 9 - x, dy = to.top + to.height / 2 - y;
  const at = (across: number, up: number, turn: number, scale: number) =>
    `translate(${x + dx * across}px, ${y + dy * up}px) rotate(${turn}deg) scale(${scale})`;
  document.body.append(capsule);
  const flight = capsule.animate([
    { transform: at(0, 0, -20, 0.5), opacity: 0 },
    { transform: at(0.12, 0.3, 60, 1.25), opacity: 1, offset: 0.25 },
    { transform: at(0.55, 0.86, 200, 1.1), opacity: 1, offset: 0.65 },
    { transform: at(1, 1, 322, 0.7), opacity: 0.9 },
  ], { duration: 420, easing: "cubic-bezier(0.3, 0.1, 0.3, 1)" });
  const gone = () => capsule.remove();
  flight.finished.then(gone, gone);
}

/** What the round came to, on its last screen. `round` tells one round's number from the next one's. */
export function RoundEarned({ earned, round, className = "", style }: { earned: Earned; round: number; className?: string; style?: CSSProperties }) {
  const { t, locale } = useTranslation();
  const copy = t.review;
  const total = earned.capsules + earned.bonus;
  if (!earned.told) return null;
  if (total === 0) {
    return (
      <p className={`mt-4 max-w-xs text-[0.8125rem] leading-5 text-ink-soft ${className}`} style={style} data-review-paid="0">
        {earned.full ? copy.earnedFull : copy.earnedAlready}
      </p>
    );
  }
  return (
    <div className={`mt-5 ${styles.earned} ${className}`} style={style} data-review-paid={total}>
      <p className={styles.total}>
        <EnergyCookie />
        {/* Read whole; the wheels are only drawn. */}
        <span className="sr-only">+{total}</span>
        <span aria-hidden="true">+<RollingNumber value={total} locale={locale} remember={`review-round-${round}`} fromZero /></span>
      </p>
      <p className={`${styles.parts} text-ink-soft`}>
        <span>{plural(earned.words, locale, copy.earnedWordsOne, copy.earnedWordsOther, { count: earned.words.toLocaleString(locale), amount: earned.capsules.toLocaleString(locale) })}</span>
        {earned.bonus > 0 ? <span>{fill(copy.earnedRound, { amount: earned.bonus.toLocaleString(locale) })}</span> : null}
      </p>
    </div>
  );
}
