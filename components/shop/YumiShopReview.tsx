"use client";

import { useEffect, useMemo, useState } from "react";

import type { SceneChoice } from "@/lib/shop/atmosphere";
import { shopItem, type ShopItem } from "@/lib/shop/catalog";
import { EGG_ID, HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import { setSceneChoice } from "@/lib/shop/useShopWeather";
import { MYTHIC_ITEMS } from "@/lib/shop/mythicCollection";
import { NIGHTSCALE_ITEMS } from "@/lib/shop/nightscaleCollection";
import { STARWEAVER_ITEMS } from "@/lib/shop/starweaverCollection";
import { createPreviewWallet } from "@/lib/shop/wallet";

import YumiShop from "./YumiShop";

const NOTHING: readonly string[] = [];

/**
 * The shop on the review screen.
 *
 * The mode switch here repaints this page only, through the same attribute
 * the token layer keys on, and puts the original back on the way out (see
 * CosmicYumiReview for why a review page must not write the reader's real
 * mode).
 */
export default function YumiShopReview({ startCosmic, sky = null, collection03 = false, vault = 0, relics = 0, nightscale = 0, egg = null, hatched = 0, wear = NOTHING, entrance = true }: {
  startCosmic: boolean; sky?: SceneChoice | null; collection03?: boolean;
  /** How many of the Mythic Vault's pieces the preview starts with. */
  vault?: number;
  /** How many Starwoven Relics the preview starts with. */
  relics?: number;
  /** How many Nightscale pieces the preview starts with. */
  nightscale?: number;
  /** Words the preview's egg has had; null starts without one. */
  egg?: number | null;
  /** How many have hatched already. */
  hatched?: number;
  /** Pieces she already owns and has on, by id. */
  wear?: readonly string[];
  /** Play the shop's way in on this link too (a link is drawn by the server). */
  entrance?: boolean;
}) {
  const wallet = useMemo(() => {
    const worn = wear.map(shopItem).filter((item): item is ShopItem => !!item);
    return createPreviewWallet(collection03 ? 3300 : 240, [
      ...MYTHIC_ITEMS.slice(0, vault), ...STARWEAVER_ITEMS.slice(0, relics), ...NIGHTSCALE_ITEMS.slice(0, nightscale),
      ...HATCHLING_ITEMS.slice(0, hatched), ...worn,
    ].map(item => item.id).concat(egg === null ? [] : EGG_ID), egg ?? 33, Object.fromEntries(worn.map(item => [item.slot, item.id])));
  }, [collection03, vault, relics, nightscale, egg, hatched, wear]);
  const [isCosmic, setCosmic] = useState(startCosmic);

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.getAttribute("data-interface-mode");
    return () => {
      if (previous === null) root.removeAttribute("data-interface-mode");
      else root.setAttribute("data-interface-mode", previous);
    };
  }, []);

  useEffect(() => {
    const mode = isCosmic ? "yumi-cosmic" : "standard";
    if (document.documentElement.getAttribute("data-interface-mode") !== mode) document.documentElement.setAttribute("data-interface-mode", mode);
  }, [isCosmic]);

  // A sky asked for by link.
  useEffect(() => {
    if (sky) setSceneChoice(sky);
  }, [sky]);

  return (
    <YumiShop
      wallet={wallet}
      isCosmic={isCosmic}
      onToggleMode={() => setCosmic(value => !value)}
      preview
      startCollection={collection03 ? "collection03" : "all"}
      entrance={entrance}
    />
  );
}
