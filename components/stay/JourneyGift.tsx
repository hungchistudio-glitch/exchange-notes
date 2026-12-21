"use client";

import { useCallback, useEffect, useState } from "react";

import RelicReveal from "@/components/starweaver/RelicReveal";
import useTranslation from "@/hooks/i18n/useTranslation";
import { giftOpened } from "@/lib/journey/journey";
import { JOURNEY_GIFT_PIECE } from "@/lib/journey/gift";
import { setWornOutfit } from "@/lib/shop/wornOutfit";

import YumiNote, { NoteKey } from "./YumiNote";

const open = async () => {
  const { createClient } = await import("@/lib/supabase/client");
  const { error } = await createClient().rpc("open_yumi_journey_gift");
  if (error) throw error;
};

/**
 * The gift at the end of the first seven days, shown whole as every piece a
 * reader wins is (RelicReveal). The database puts it in the wardrobe first;
 * if it cannot be asked, nothing is shown and the gift still waits.
 */
export default function JourneyGift({ onOver, give = open }: { onOver: () => void; give?: () => Promise<void> }) {
  const { t, language } = useTranslation();
  const copy = t.stay.journey, words = t.hangyumi.nightscale;
  const [state, setState] = useState<"opening" | "open" | "failed">("opening");
  const [wear, setWear] = useState<"wearing" | "worn" | "failed" | null>(null);

  const ask = useCallback(() => {
    give().then(() => { giftOpened(); setState("open"); }, () => setState("failed"));
  }, [give]);
  useEffect(() => { ask(); }, [ask]);

  async function putOn() {
    if (wear === "wearing") return;
    setWear("wearing");
    try {
      const [{ createSupabaseWallet }, { createClient }] = await Promise.all([import("@/lib/shop/wallet"), import("@/lib/supabase/client")]);
      const wallet = createSupabaseWallet(createClient());
      const { outfit } = await wallet.load();
      const saved = await wallet.wear({ ...outfit, [JOURNEY_GIFT_PIECE.slot]: JOURNEY_GIFT_PIECE.id });
      setWornOutfit(saved.outfit);
      setWear("worn");
    } catch {
      setWear("failed");
    }
  }

  if (state === "opening") return null;
  if (state === "failed") {
    return (
      <YumiNote
        kind="journey-gift-failed"
        title={copy.openFailed}
        onGone={onOver}
        keys={() => <NoteKey onClick={() => { setState("opening"); ask(); }}>{copy.openGift}</NoteKey>}
      />
    );
  }
  return (
    <RelicReveal
      item={JOURNEY_GIFT_PIECE}
      collection="starweaver"
      language={language}
      labels={{
        title: copy.giftTitle, seal: copy.giftSeal,
        wear: words.wear, wearing: words.wearing, worn: words.worn, wearFailed: words.wearFailed,
        carryOn: words.carryOn, close: t.common.close,
      }}
      wear={wear}
      isWorn={wear === "worn"}
      onWear={() => void putOn()}
      onCarryOn={onOver}
      onClose={onOver}
    />
  );
}
