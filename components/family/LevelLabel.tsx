"use client";

import useTranslation from "@/hooks/i18n/useTranslation";
import type { WordLevel } from "@/lib/shop/petWordLevels";

import styles from "./Family.module.css";

/**
 * A word's level said in plain words, its CEFR code small beside it (Chi,
 * 2026-12-11: 程度說人話): 有點挑戰 A2, 挑戰 B1, 大挑戰 B2. `text` puts the
 * plain words into a sentence of its own ("New word · {level}").
 */
export default function LevelLabel({ level, text }: { level: WordLevel; text?: (plain: string) => string }) {
  const { t } = useTranslation();
  const plain = t.family.levels[level];
  return (
    <span className={styles.level}>
      {text ? text(plain) : plain}
      <small className={styles.levelCode}>{level}</small>
    </span>
  );
}
