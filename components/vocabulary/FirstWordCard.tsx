"use client";

import { useId } from "react";
import { Camera, Search } from "lucide-react";

import { useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { warmTargetCamera } from "@/components/lexicon/LexiconImageMenu";
import type { LanguageCode } from "@/lib/languages";
import { insertValues } from "@/lib/utils";

import styles from "./FirstWordCard.module.css";

/* =========================================================
   The library before its first word

   Chi, 2026-12-05: 只留 Yumi 和一張起步卡. An empty library used to show
   every section it has with nothing in it — a Daily Focus reading "00 / 00,
   You're all caught up" to someone who had not started, a word-card slot
   saying "Start your first lesson", a search bar over four filters that all
   counted 0, and a third card at the bottom asking for the same first word.
   Three requests for one word, and two of their keys went nowhere: "Add
   word" linked to the page it was on, and "Capture" to a screen in front of
   the camera.

   Now there is Yumi, waiting, and this. Its two keys open the lookup — one
   with the keyboard, one straight onto the camera — and the six words under
   them are a first word that needs no thinking of: each opens the lookup on
   itself, where it is saved like any other. The rest of the library appears
   with the word.

   The review page shows the same card when there is nothing to review yet,
   in its own words (`eyebrow`, `title`, `description`).
   ========================================================= */

/**
 * Six everyday words to try, in the language a reader is learning (Chi,
 * 2026-12-05: 起步卡放 6 個生活常用字，點一下就查).
 *
 * Things in reach of anyone holding a phone — a drink, the weather, a room,
 * a meal, a person, a day — so the first word is one tap rather than a word
 * the reader has to think of. Each opens the ordinary lookup, which saves it
 * like any other. Kept in this file because the library's graph is counted
 * (tests/routeImportWeight.test.ts) and nothing else reads it.
 */
export const STARTER_WORDS: Record<LanguageCode, readonly string[]> = {
  en: ["coffee", "umbrella", "window", "breakfast", "friend", "weekend"],
  "zh-TW": ["咖啡", "雨傘", "窗戶", "早餐", "朋友", "週末"],
  es: ["café", "paraguas", "ventana", "desayuno", "amigo", "fin de semana"],
  fr: ["café", "parapluie", "fenêtre", "petit-déjeuner", "ami", "week-end"],
  it: ["caffè", "ombrello", "finestra", "colazione", "amico", "fine settimana"],
  ja: ["コーヒー", "傘", "窓", "朝ごはん", "友だち", "週末"],
  ko: ["커피", "우산", "창문", "아침", "친구", "주말"],
};

type FirstWordCardProps = {
  eyebrow?: string;
  title?: string;
  description?: string;
  className?: string;
};

export default function FirstWordCard({
  eyebrow,
  title,
  description,
  className,
}: FirstWordCardProps = {}) {
  const { t } = useTranslation();
  const copy = t.vocabulary.search;
  const { openSearch } = useLexiconSearchSheet();
  const { learningLanguage } = useDisplayLanguages();
  const starters = STARTER_WORDS[learningLanguage] ?? STARTER_WORDS.en;
  const titleId = useId();
  const tryId = useId();

  return (
    <section
      className={className ? `${styles.card} ${className}` : styles.card}
      aria-labelledby={titleId}
      data-first-word=""
    >
      <p className={styles.eyebrow}>{eyebrow ?? copy.firstWordEyebrow}</p>
      <h2 id={titleId} className={styles.title}>
        {title ?? copy.firstWordHeading}
      </h2>
      <p className={styles.description}>{description ?? copy.firstWordBody}</p>

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => openSearch()}>
          <Search size={15} strokeWidth={2} aria-hidden="true" />
          {copy.firstWordSearch}
        </button>
        <button
          type="button"
          className={styles.secondary}
          onPointerDown={warmTargetCamera}
          onFocus={warmTargetCamera}
          onClick={() => openSearch({ camera: true })}
        >
          <Camera size={15} strokeWidth={2} aria-hidden="true" />
          {copy.firstWordCamera}
        </button>
      </div>

      <div className={styles.try}>
        <p className={styles.tryLabel} id={tryId}>
          {copy.firstWordTry}
        </p>
        <ul className={styles.chips} aria-labelledby={tryId}>
          {starters.map((word) => (
            <li key={word}>
              <button
                type="button"
                lang={learningLanguage}
                className={styles.chip}
                aria-label={insertValues(copy.firstWordTryAriaLabel, { word })}
                onClick={() => openSearch({ query: word, autoSubmit: true })}
              >
                {word}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
