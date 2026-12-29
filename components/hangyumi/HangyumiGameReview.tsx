"use client";

import { useMemo, useRef, useState } from "react";

import { OWN_PRACTICE_WORDS, createPreviewHangyumi, createPreviewSaveWord } from "@/lib/hangyumi/service";
import type { LanguageCode } from "@/lib/languages";
import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { tellSouls } from "@/lib/yumi3d/souls/world";

import HangyumiGame, { type GameKind } from "./HangyumiGame";

/** The game against the in-memory service and its practice words. */
export default function HangyumiGameReview({ learningLanguage, earnedToday, game = "hangyumi", streak = 0, voyages = 0, wins = 0, walletDelayMs = 0, wear = "beret", grown = 0, own = false }: {
  learningLanguage: LanguageCode;
  earnedToday: number;
  game?: GameKind;
  /** Wordvault: words already won in a row, to reach a chest by link. */
  streak?: number;
  /** Starweaver: voyages already made, so ?voyages=6 plays the seventh. */
  voyages?: number;
  /** Hangyumi: words already won, so ?wins=2 plays the third (Nightscale). */
  wins?: number;
  /** How late the wallet answers, as a slow network would. */
  walletDelayMs?: number;
  /** What she has on, by its ids, and how far whoever lives with her has grown. */
  wear?: string;
  grown?: number;
  /** With a few words of the reader's own due today, which come first. */
  own?: boolean;
}) {
  const service = useMemo(
    () => createPreviewHangyumi({ earnedToday, streak, voyages, wins, own: own ? OWN_PRACTICE_WORDS : [] }),
    [earnedToday, streak, voyages, wins, own],
  );
  /* The preview's wardrobe, in memory: what she wears, and what a relic changes. */
  const [first] = useState(() => {
    const ids = wear.split(",").filter(id => shopItem(id));
    tellSouls({ grown: Object.fromEntries(ids.map(id => [id, grown])) });
    return Object.fromEntries(ids.map(id => [shopItem(id)!.slot, id])) as YumiOutfit;
  });
  const worn = useRef(first);
  const loadWallet = useMemo(() => async () => {
    if (walletDelayMs) await new Promise(resolve => setTimeout(resolve, walletDelayMs));
    return { outfit: worn.current, balance: 240 };
  }, [walletDelayMs]);
  const wearPiece = useMemo(() => async (itemId: string) => {
    await new Promise(resolve => setTimeout(resolve, 300));
    const piece = shopItem(itemId);
    if (!piece) throw new Error("Unknown piece.");
    worn.current = { ...worn.current, [piece.slot]: itemId };
    return worn.current;
  }, []);
  const saveWord = useMemo(() => createPreviewSaveWord(), []);
  return (
    <HangyumiGame
      service={service}
      defaultLanguage={learningLanguage}
      loadWallet={loadWallet}
      saveWord={saveWord}
      backHref="/games-review"
      game={game}
      wearPiece={wearPiece}
    />
  );
}
