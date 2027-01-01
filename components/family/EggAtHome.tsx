"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import useTranslation from "@/hooks/i18n/useTranslation";
import { announceHomeMoment } from "@/lib/home/homeMoments";
import { fill } from "@/lib/i18n/format";
import { seat, seatInTurn, seatsFor, type Seat } from "@/lib/shop/besideHer";
import { EGG_ID, HATCHLING_ITEMS, hatchlingItem } from "@/lib/shop/companionCollection";
import { EGG_POINT_EVENT, takePointing } from "@/lib/shop/eggMoment";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { familyForPreview, familyIsPreview, formOf, getFamily, tellFamily } from "@/lib/shop/family";
import { formName } from "@/lib/shop/formNames";
import { useOwnName } from "@/lib/shop/petCare";
import type { EggState, HatchResult } from "@/lib/shop/wallet";
import { getWornOutfit, setWornOutfit, wearForPreview } from "@/lib/shop/wornOutfit";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

import EggShade from "./EggShade";
import PiecePicture from "./PiecePicture";
import NameNew from "./NameNew";
import SeatChooser, { replacesNote } from "./SeatChooser";
import { useStandingEgg } from "./useStandingEgg";
import styles from "./Family.module.css";

/* 蛋會在首頁告訴你 (Chi, 2026-12-10). Once the egg has had all its words it
   stands beside Yumi on either home, rocking and lit from inside, and a tap
   hatches it there. The database counts the words and chooses who comes out
   (hatch_yumi_egg), exactly as in the shop; nothing on the page says who it
   is before the shell has opened.

   In 3D since 2026-12-11 (Chi: 按下蛋時不應該有沒做好質感的漸層陰影; she
   chose 3D 蛋站在 Yumi 旁): the egg she can wear, with its own life (the
   cracks a word longer each time, knocks from inside, the lid lifting to
   peek), stands on her floor in her scene, in her light and in her mirror.
   This button is only where a finger or the keyboard reaches it, laid over
   it each frame from where the scene drew it; pressed, the shell is squashed
   and springs back. Where her scene cannot draw it, the egg's picture stands
   there instead, as before, on a soft shadow. */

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

export default function EggAtHome({ egg, shown, scene, outfit, hatchlings }: {
  egg: EggState | null;
  shown: boolean;
  /** Her scene now, which stands the egg beside her; without one, its picture does. */
  scene?: () => YumiSceneHandle | null;
  outfit: YumiOutfit;
  /** How many have hatched already. */
  hatchlings: number;
}) {
  const { t, language, locale } = useTranslation();
  const copy = t.family, shop = t.shop, words = t.hangyumi.nightscale;
  const [phase, setPhase] = useState<"waiting" | "opening" | "failed">("waiting");
  const [hatched, setHatched] = useState<{ id: string; count: number } | null>(null);
  const [wear, setWear] = useState<"wearing" | "worn" | "failed" | null>(null);
  /* Wear it pressed with every seat beside her taken: who goes home (Chi,
     2026-12-19: 如果已佩戴三個寵物在身邊，應該要有選擇替換掉哪個寵物). */
  const [choosing, setChoosing] = useState<Seat | null>(null);
  /* On its way home: what it will be called, asked once (Chi, 2026-12-31). */
  const [naming, setNaming] = useState(false);
  const ownName = useOwnName();
  const unopened = useRef<HatchResult | null>(null);
  const standing = !!egg && !hatched;
  const { keyRef, inScene, noScene } = useStandingEgg({ standing, shown, scene, onPress: () => scene?.()?.pressBeside?.() });

  /* Pointed at (Chi, 2026-12-20: 在首頁會直接指向 Yumi 旁的蛋): the egg's
     moment (EggMoment.tsx) or the paw key asked, here or before the home
     came. It knocks three times, harder each time, and a ring goes out round
     it; as soon as it stands where it can be seen. */
  const [pointed, setPointed] = useState(false);
  const there = standing && shown && phase === "waiting" && (!!inScene || noScene);
  useEffect(() => {
    if (!there) return;
    const timers: number[] = [];
    const point = () => {
      if (!takePointing()) return;
      for (const timer of timers.splice(0)) window.clearTimeout(timer);
      setPointed(true);
      [0, 300, 600].forEach((after, i) => timers.push(window.setTimeout(() => {
        scene?.()?.pressBeside?.(0.5 + 0.25 * i);
        interfaceSounds.knock(0.5 + 0.25 * i);
      }, after)));
      timers.push(window.setTimeout(() => setPointed(false), 1_900));
    };
    point();
    window.addEventListener(EGG_POINT_EVENT, point);
    return () => {
      window.removeEventListener(EGG_POINT_EVENT, point);
      for (const timer of timers) window.clearTimeout(timer);
      setPointed(false);
    };
  }, [there, scene]);

  /* While the shell is being opened, it is knocked on from inside. */
  useEffect(() => {
    if (!inScene || phase !== "opening") return;
    const knock = window.setInterval(() => scene?.()?.pressBeside?.(0.4), 320);
    return () => window.clearInterval(knock);
  }, [inScene, phase, scene]);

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
  /* What she wears now: all of it, the resting ones too (`outfit` has only those beside her). */
  const wearing = () => (familyIsPreview() ? outfit : getWornOutfit());
  function askToWear() {
    const item = hatchlingItem(hatched?.id);
    if (!item || wear === "wearing") return;
    tell();
    const before = wearing();
    const [first] = seatsFor(before, { ...before, [item.slot]: item.id });
    if (first?.full) { setChoosing(first); return; }
    void putOn(first ? { seat: first, goingHome: null } : null);
  }
  async function putOn(placed: { seat: Seat; goingHome: string | null } | null) {
    const item = hatchlingItem(hatched?.id);
    if (!item || wear === "wearing") return;
    tell();
    setChoosing(null);
    setWear("wearing");
    // Seated as she is dressed, so the home never shows it resting for a moment first.
    const place = () => { if (placed) seat(placed.seat, placed.goingHome); };
    try {
      if (familyIsPreview()) { place(); wearForPreview({ ...outfit, [item.slot]: item.id }); }
      else {
        const shop = await wallet();
        const { outfit: now } = await shop.load();
        const saved = await shop.wear({ ...now, [item.slot]: item.id });
        // Another device may have dressed her since: who is new is worked out from what was there.
        if (placed) place();
        else seatInTurn(seatsFor(now, saved.outfit));
        setWornOutfit(saved.outfit);
      }
      setWear("worn");
    } catch {
      setWear("failed");
    }
  }

  /** Seen: the tour's first step was waiting for this (tutorial/CoachWords.tsx). */
  function letGo() {
    tell();
    setNaming(false);
    setHatched(null);
    announceHomeMoment("egg-hatched");
  }
  function askName() {
    if (naming || (hatched && ownName(hatched.id))) { letGo(); return; }
    tell();
    setChoosing(null);
    setNaming(true);
  }

  const item = hatchlingItem(hatched?.id);
  const label = phase === "failed" ? copy.eggFailed : phase === "opening" ? shop.egg.hatching : copy.eggOpen;
  return (
    <>
      {egg && !hatched && inScene && createPortal(
        <button
          ref={keyRef}
          type="button"
          className={styles.eggStanding}
          data-no-hover=""
          data-yumi-protected=""
          data-shown={shown ? "true" : "false"}
          data-opening={phase === "opening" ? "true" : undefined}
          data-pointed={pointed || undefined}
          data-coach-target="egg"
          tabIndex={shown ? 0 : -1}
          aria-hidden={!shown}
          aria-busy={phase === "opening"}
          aria-label={phase === "waiting" ? `${copy.eggReady} · ${copy.eggOpen}` : undefined}
          onKeyDown={event => { if (event.key === "Enter" || event.key === " ") scene?.()?.pressBeside?.(); }}
          onClick={() => void hatch()}
        >
          {/* Kept clear by the letter capsules, which float over her layer
              (FloatingCookieField, data-yumi-protected): it stands above
              the egg, outside this key's own box. */}
          <span className={styles.eggLabel} data-yumi-protected="">{label}</span>
        </button>,
        inScene,
      )}
      {egg && !hatched && !inScene && noScene && (
        <button
          type="button"
          className={styles.egg}
          data-no-hover=""
          data-yumi-protected=""
          data-shown={shown ? "true" : "false"}
          data-opening={phase === "opening" ? "true" : undefined}
          data-pointed={pointed || undefined}
          data-coach-target="egg"
          tabIndex={shown ? 0 : -1}
          aria-hidden={!shown}
          aria-busy={phase === "opening"}
          aria-label={phase === "waiting" ? `${copy.eggReady} · ${copy.eggOpen}` : undefined}
          onClick={() => void hatch()}
        >
          <span className={styles.eggShell}><span className={styles.eggBody}><PiecePicture id={EGG_ID} /><EggShade egg={egg} /></span></span>
          <span className={styles.eggLabel} data-yumi-protected="">{label}</span>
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
              wearNote: replacesNote(wearing(), item, { replaces: copy.replaces, slots: shop.browse.departments }, language, ownName),
            }}
            wear={wear}
            isWorn={wear === "worn"}
            onWear={askToWear}
            choose={naming ? <NameNew pet={item.id} onDone={letGo} /> : choosing && (
              <SeatChooser
                seat={choosing}
                name={ownName(item.id) ?? formName(item.id, formOf(item.id), language)}
                on="reveal"
                onPick={goingHome => void putOn({ seat: choosing, goingHome })}
                onKeepHome={() => void putOn({ seat: choosing, goingHome: null })}
                onBack={() => setChoosing(null)}
              />
            )}
            onHatched={tell}
            onCarryOn={askName}
            // It goes by itself once it has been put on; closed before that, it is closed.
            onClose={wear === "worn" ? askName : letGo}
          />
        </Suspense>
      )}
    </>
  );
}
