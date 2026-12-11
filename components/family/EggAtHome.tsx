"use client";

import { lazy, Suspense, useRef, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { EGG_ID, HATCHLING_ITEMS, hatchlingItem } from "@/lib/shop/companionCollection";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { familyForPreview, familyIsPreview, getFamily, tellFamily } from "@/lib/shop/family";
import type { EggState, HatchResult } from "@/lib/shop/wallet";
import { setWornOutfit, wearForPreview } from "@/lib/shop/wornOutfit";

import EggShade from "./EggShade";
import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/* 蛋會在首頁告訴你 (Chi, 2026-12-10). Once the egg has had all its words it
   stands beside Yumi on either home, rocking and lit from inside, and a tap
   hatches it there. The database counts the words and chooses who comes out
   (hatch_yumi_egg), exactly as in the shop; nothing on the page says who it
   is before the shell has opened. */

const RelicReveal = lazy(() => import("@/components/starweaver/RelicReveal"));

const wallet = async () => {
  const [{ createSupabaseWallet }, { createClient }] = await Promise.all([import("@/lib/shop/wallet"), import("@/lib/supabase/client")]);
  return createSupabaseWallet(createClient());
};

/** A review screen's egg: someone who has not hatched yet, and nobody is asked. */
function hatchInPreview(): HatchResult {
  const { companions, friends } = getFamily();
  const next = HATCHLING_ITEMS.find(item => !companions[item.id]) ?? HATCHLING_ITEMS[0];
  const state = { companions: { ...companions, [next.id]: { since: Date.now(), words: 0 } }, friends: [...friends], egg: null, outfit: {} };
  return { item: next.id, state } as unknown as HatchResult;
}

export default function EggAtHome({ egg, shown, outfit, hatchlings }: {
  egg: EggState | null;
  shown: boolean;
  outfit: YumiOutfit;
  /** How many have hatched already. */
  hatchlings: number;
}) {
  const { t, language, locale } = useTranslation();
  const copy = t.family, shop = t.shop, words = t.hangyumi.nightscale;
  const [phase, setPhase] = useState<"waiting" | "opening" | "failed">("waiting");
  const [hatched, setHatched] = useState<{ id: string; count: number } | null>(null);
  const [wear, setWear] = useState<"wearing" | "worn" | "failed" | null>(null);
  const unopened = useRef<HatchResult | null>(null);

  async function hatch() {
    if (!egg || phase === "opening") return;
    setPhase("opening");
    try {
      const [result] = await Promise.all([
        familyIsPreview() ? hatchInPreview() : (await wallet()).hatch(egg.id),
        import("@/components/starweaver/RelicReveal"),
      ]);
      if (!result.item) {
        // Opened on another device, or a word short: what is true now.
        if (!familyIsPreview()) tellFamily(result.state);
        setPhase("failed");
        return;
      }
      unopened.current = result;
      setWear(null);
      setHatched({ id: result.item, count: hatchlings + 1 });
      setPhase("waiting");
    } catch {
      setPhase("failed");
    }
  }
  /* The shell is open: now the page behind, and she, may know. */
  function tell() {
    const result = unopened.current;
    if (!result) return;
    unopened.current = null;
    if (familyIsPreview()) familyForPreview(result.state);
    else { tellFamily(result.state); setWornOutfit(result.state.outfit); }
  }
  async function putOn() {
    const item = hatchlingItem(hatched?.id);
    if (!item || wear === "wearing") return;
    tell();
    setWear("wearing");
    try {
      if (familyIsPreview()) wearForPreview({ ...outfit, [item.slot]: item.id });
      else {
        const shop = await wallet();
        const { outfit: now } = await shop.load();
        setWornOutfit((await shop.wear({ ...now, [item.slot]: item.id })).outfit);
      }
      setWear("worn");
    } catch {
      setWear("failed");
    }
  }

  const item = hatchlingItem(hatched?.id);
  return (
    <>
      {egg && !hatched && (
        <button
          type="button"
          className={styles.egg}
          data-yumi-protected=""
          data-shown={shown ? "true" : "false"}
          data-opening={phase === "opening" ? "true" : undefined}
          tabIndex={shown ? 0 : -1}
          aria-hidden={!shown}
          aria-busy={phase === "opening"}
          aria-label={phase === "waiting" ? `${copy.eggReady} · ${copy.eggOpen}` : undefined}
          onClick={() => void hatch()}
        >
          <span className={styles.eggShell}><span className={styles.eggBody}><PiecePicture id={EGG_ID} /><EggShade egg={egg} /></span></span>
          <span className={styles.eggLabel}>{phase === "failed" ? copy.eggFailed : phase === "opening" ? shop.egg.hatching : copy.eggOpen}</span>
        </button>
      )}
      {hatched && item && (
        <Suspense fallback={null}>
          <RelicReveal
            item={item}
            collection="companion"
            language={language}
            labels={{
              waiting: shop.egg.hatching,
              title: shop.egg.revealTitle,
              seal: fill(shop.egg.revealSeal, { count: hatched.count.toLocaleString(locale), total: HATCHLING_ITEMS.length }),
              wear: words.wear, wearing: words.wearing, worn: words.worn, wearFailed: words.wearFailed, carryOn: words.carryOn,
              close: shop.egg.close,
            }}
            wear={wear}
            isWorn={wear === "worn"}
            onWear={() => void putOn()}
            onHatched={tell}
            onCarryOn={() => { tell(); setHatched(null); }}
            onClose={() => { tell(); setHatched(null); }}
          />
        </Suspense>
      )}
    </>
  );
}
