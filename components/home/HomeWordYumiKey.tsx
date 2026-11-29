"use client";

import Link from "next/link";
import { useRef } from "react";

import WordYumiGlyph from "@/components/vocabulary/WordYumiGlyph";
import { useInterfaceMode } from "@/contexts/InterfaceModeContext";
import useTuckOnScroll from "@/hooks/home/useTuckOnScroll";
import useTranslation from "@/hooks/i18n/useTranslation";

import styles from "./HomeShopKey.module.css";

/**
 * Word Yumi's one way in, in the Cosmic home's top-right corner beside the
 * games, the shop and the mode switch (Chi, 2026-11-29: 刪掉一般模式下的 word
 * yumi，只保留 cosmic 模式下的；按鈕改到 cosmic 主頁最右上角，與遊戲商店並排).
 * Cosmic only: in Standard there is no Word Yumi. The shop key's twin in
 * every way but its mark and its slot; a link and a drawing, no renderer.
 */
export default function HomeWordYumiKey() {
  const { isCosmic } = useInterfaceMode();
  const { t } = useTranslation();
  const linkRef = useRef<HTMLAnchorElement>(null);
  useTuckOnScroll(linkRef);
  if (!isCosmic) return null;

  return (
    <Link
      ref={linkRef}
      href="/vocabulary?view=word-yumi&from=home"
      className={styles.key}
      data-home-word-yumi-key=""
      data-word-yumi-entry=""
      data-slot="word-yumi"
      data-cosmic="true"
      aria-label={t.wordYumi.entryLabel}
      title={t.wordYumi.entry}
    >
      <WordYumiGlyph className={styles.wordYumi} />
    </Link>
  );
}
