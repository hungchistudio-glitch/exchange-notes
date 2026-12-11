"use client";

import { Egg, Globe2, Microscope, Orbit, Sparkles, X } from "lucide-react";

import type { TranslationDictionary } from "@/lib/i18n/types";
import type { ShopCollectionKey } from "@/lib/shop/browsing";
import type { ShopCollection } from "@/lib/shop/collection03Presentation";

import styles from "./YumiShop.module.css";

export const SHOP_COLLECTION_TILES = [
  { id: "companion", Icon: Egg },
  { id: "specimen", Icon: Microscope },
  { id: "original", Icon: Globe2 },
  { id: "station33", Icon: Orbit },
  { id: "collection03", Icon: Sparkles },
] as const satisfies readonly { id: ShopCollectionKey; Icon: unknown }[];

/**
 * The collections, always in view (Chi, 2026-10-24: they had been behind
 * the coin), since 2026-12-07 a filter in the quick row rather than tiles of
 * their own (Chi: 一條導航). Each chip wears its collection's colour, the
 * same one its pieces carry on their cards; choosing it again returns to
 * all of them.
 */
export function ShopCollectionChips({ collection, onChoose, copy, labels }: {
  collection: ShopCollection;
  onChoose: (collection: ShopCollection) => void;
  copy: TranslationDictionary["shop"]["boutique"];
  labels: Record<ShopCollection, string>;
}) {
  return (
    <span className={styles.collectionChips} role="group" aria-label={copy.map}>
      {SHOP_COLLECTION_TILES.map(({ id, Icon }) => (
        <button
          key={id}
          type="button"
          className={styles.quickChip}
          data-collection={id}
          aria-pressed={collection === id}
          aria-controls="shop-collection-story"
          onClick={() => onChoose(collection === id ? "all" : id)}
        >
          <Icon className={styles.quickChipMark} size={14} strokeWidth={1.8} aria-hidden="true" />
          {labels[id]}
        </button>
      ))}
    </span>
  );
}

/** The chosen collection's story, under the bar; a key back to all of them. */
export function CollectionStory({ collection, onClear, copy }: {
  collection: ShopCollection;
  onClear: () => void;
  copy: TranslationDictionary["shop"]["boutique"];
}) {
  const chosen = SHOP_COLLECTION_TILES.find(({ id }) => id === collection);
  return (
    <div className={styles.collectionStory} id="shop-collection-story" aria-live="polite" aria-atomic="true" data-collection={chosen?.id}>
      {chosen && (
        <>
          <p key={chosen.id}>{copy.stories[chosen.id]}</p>
          <button type="button" onClick={onClear}>
            {copy.all}
            <X size={13} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}
