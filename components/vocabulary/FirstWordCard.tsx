"use client";

import { useId } from "react";
import { Camera, Search } from "lucide-react";

import { useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { warmTargetCamera } from "@/components/lexicon/LexiconImageMenu";
import { insertValues } from "@/lib/utils";
import { starterWords } from "@/lib/vocabulary/starterWords";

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
  const starters = starterWords(learningLanguage);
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
