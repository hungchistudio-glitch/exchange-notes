"use client";

import { useEffect, useState } from "react";

import { CULTURAL_ITEMS } from "@/lib/shop/culturalCollection";
import { RELEASED_ITEMS, RETIRED_ITEMS, SHOP_ITEMS, shopItem, type ShopItem } from "@/lib/shop/catalog";
import { JOURNEY_GIFT_PIECE } from "@/lib/journey/gift";
import { COMPANION_ITEMS, HATCHLING_ITEMS, isCompanion } from "@/lib/shop/companionCollection";
import { isLivingSkinItem, LIVING_SKIN_ITEMS } from "@/lib/shop/livingSkinCollection";
import { MYTHIC_ITEMS } from "@/lib/shop/mythicCollection";
import { NIGHTSCALE_ITEMS } from "@/lib/shop/nightscaleCollection";
import { STARWEAVER_ITEMS } from "@/lib/shop/starweaverCollection";

/**
 * Renders every piece's picture with the same code the shop falls back on,
 * then hands them to the capture script on window.__shopThumbs and shows
 * them, so a person running it can see what is about to be written.
 */
export default function ShopThumbnailsReview() {
  const [pictures, setPictures] = useState<Record<string, string> | null>(null);

  const [progress, setProgress] = useState("Preparing…");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import("@/lib/yumi3d/thumbnails")
      .then(({ renderThumbnailSet }) => {
        const asked = new URLSearchParams(window.location.search);
        const collection = asked.get("collection");
        const some = asked.get("ids")?.split(",").map(shopItem).filter((item): item is ShopItem => !!item);
        const items = some ?? (collection === "earrings" ? CULTURAL_ITEMS.filter(item => item.slot === "earrings")
          : collection === "cultural" ? CULTURAL_ITEMS
            : collection === "station33" ? RELEASED_ITEMS.filter(item => item.id.startsWith("s33-"))
              : collection === "collection03" ? RELEASED_ITEMS.filter(item => item.id.startsWith("s33v3-"))
                : collection === "collection04" ? RELEASED_ITEMS.filter(item => item.id.startsWith("s33v4-"))
                  : collection === "living" ? LIVING_SKIN_ITEMS
                    : collection === "mythic" ? MYTHIC_ITEMS
                      : collection === "starweaver" ? STARWEAVER_ITEMS
                        : collection === "nightscale" ? NIGHTSCALE_ITEMS
                          : collection === "companions" ? [...COMPANION_ITEMS, ...HATCHLING_ITEMS]
                            : [...SHOP_ITEMS, ...RETIRED_ITEMS, ...MYTHIC_ITEMS, ...STARWEAVER_ITEMS, ...NIGHTSCALE_ITEMS, ...HATCHLING_ITEMS, JOURNEY_GIFT_PIECE]);
        /* The Living Specimens and the companions at 384: their detail is what they are sold for,
           and a phone shows a card at three device pixels a point. */
        const fine = (item: ShopItem) => isLivingSkinItem(item.id) || isCompanion(item.id);
        const living = items.filter(fine).map(item => item.id);
        const rest = items.filter(item => !fine(item)).map(item => item.id);
        const progress = (offset: number) => (done: number) => { if (!cancelled) setProgress(`${offset + done} / ${items.length}`); };
        return renderThumbnailSet(rest, 256, "image/webp", .9, () => cancelled, progress(0))
          .then(async pictures => ({ ...pictures, ...await renderThumbnailSet(living, 384, "image/webp", .9, () => cancelled, progress(rest.length)) }));
      })
      .then(rendered => {
        if (cancelled) return;
        (window as unknown as { __shopThumbs?: Record<string, string> }).__shopThumbs = rendered;
        setPictures(rendered);
      }).catch(reason => { if (!cancelled) setError(String(reason)); });
    return () => { cancelled = true; };
  }, []);

  return (
    <main data-shop-thumbnails={pictures ? "ready" : "rendering"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, 128px)", gap: 8, padding: 16 }}>
      {pictures
        ? Object.entries(pictures).map(([id, url]) => (
            <figure key={id} style={{ margin: 0, fontSize: 10, textAlign: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL rendered on this page */}
              <img src={url} alt={id} width={128} height={128} />
              <figcaption>{id}</figcaption>
            </figure>
          ))
        : <p>{error ?? `Rendering ${progress}`}</p>}
    </main>
  );
}
