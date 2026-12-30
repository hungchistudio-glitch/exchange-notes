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
import type { EggState, HatchResult } from "@/lib/shop/wallet";
import { getWornOutfit, setWornOutfit, wearForPreview } from "@/lib/shop/wornOutfit";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

import EggShade from "./EggShade";
import PiecePicture from "./PiecePicture";
import SeatChooser, { replacesNote } from "./SeatChooser";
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

/** Where it stands, to her right, and how tall it is: in her radii. */
const STANDS_AT = 1.55, STANDS_TALL = 1.2;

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
  const unopened = useRef<HatchResult | null>(null);
  const keyRef = useRef<HTMLButtonElement | null>(null);
  const standing = !!egg && !hatched;
  /* Whether her scene has it, and the layer her canvas is in: this key is
     laid over the egg there, beside the canvas, so it lines up whatever
     the homes' layers do (a transformed ring, a stage that is a container). */
  const [inScene, setInScene] = useState<HTMLElement | null>(null);
  /* No scene to stand it in (no WebGL, or none came): its picture stands
     there instead. Not before a moment has passed: her scene is made, or
     taken from where it was parked, only after this has mounted. */
  const [noScene, setNoScene] = useState(!scene);
  /* The scene it was last stood in: taken back from that one when the home
     goes, which may already have put her scene away (parked) by then. */
  const [placed] = useState<{ handle: YumiSceneHandle | null }>(() => ({ handle: null }));

  useEffect(() => {
    const want = standing ? { id: EGG_ID, x: STANDS_AT, size: STANDS_TALL, shown } : null;
    let frame = 0;
    /* No egg, and none stood anywhere: nothing to place or take away, and no
       frame to ask for (a scene without setBeside was asked every frame). */
    if (!want && !placed.handle) return;
    const until = performance.now() + 2_500;
    const step = () => {
      const handle = scene?.() ?? null;
      // Her scene is not here yet (the homes make it after their parts mount); not waited for past a moment.
      if (!handle?.setBeside) { if (performance.now() < until) frame = requestAnimationFrame(step); return; }
      placed.handle = handle;
      handle.setBeside(want);
      if (!want) { setInScene(null); return; }
      // Her photo has room for the egg and nothing to draw it with: its picture, at once.
      if (handle.still) { setNoScene(true); return; }
      if (!shown) return;
      // Its layer, once the scene draws it (it is compiled first).
      const found = handle.besideBox?.()?.canvas.parentElement ?? null;
      if (found) { setInScene(found); setNoScene(false); }
      else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const late = standing ? window.setTimeout(() => { if (!placed.handle) setNoScene(true); }, 2_500) : 0;
    return () => { cancelAnimationFrame(frame); window.clearTimeout(late); };
  }, [scene, standing, shown, placed]);
  // Gone with the home: nothing is left standing in a scene that is parked.
  useEffect(() => () => {
    try { placed.handle?.setBeside?.(null); } catch { /* A scene already disposed has nothing left to take. */ }
  }, [placed]);

  /* Laid over the egg wherever the scene drew it this frame: she floats, and
     the floor moves with her. */
  useEffect(() => {
    const key = keyRef.current;
    if (!inScene || !shown || !key) return;
    let frame = 0;
    let was = "";
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const box = scene?.()?.besideBox?.();
      const there = box && box.canvas.parentElement === inScene ? box : null;
      const left = there ? there.left + there.canvas.offsetLeft : 0, top = there ? there.top + there.canvas.offsetTop : 0;
      const now = there ? `${left.toFixed(1)},${top.toFixed(1)},${there.width.toFixed(1)},${there.height.toFixed(1)}` : "";
      if (now === was) return;
      was = now;
      if (!there) { key.style.visibility = "hidden"; return; }
      key.style.visibility = "visible";
      key.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      key.style.width = `${there.width}px`;
      key.style.height = `${there.height}px`;
    };
    follow();
    /* A finger on it is the egg's, not a turn of her: her layer takes her
       touches on Cosmic's home, and this key is inside it. */
    const press = (event: PointerEvent) => { event.stopPropagation(); scene?.()?.pressBeside?.(); };
    key.addEventListener("pointerdown", press);
    return () => { cancelAnimationFrame(frame); key.removeEventListener("pointerdown", press); };
  }, [inScene, shown, scene]);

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
    setHatched(null);
    announceHomeMoment("egg-hatched");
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
              wearNote: replacesNote(wearing(), item, { replaces: copy.replaces, slots: shop.browse.departments }, language),
            }}
            wear={wear}
            isWorn={wear === "worn"}
            onWear={askToWear}
            choose={choosing && (
              <SeatChooser
                seat={choosing}
                name={formName(item.id, formOf(item.id), language)}
                on="reveal"
                onPick={goingHome => void putOn({ seat: choosing, goingHome })}
                onKeepHome={() => void putOn({ seat: choosing, goingHome: null })}
                onBack={() => setChoosing(null)}
              />
            )}
            onHatched={tell}
            onCarryOn={letGo}
            onClose={letGo}
          />
        </Suspense>
      )}
    </>
  );
}
