"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import ShopThumb from "@/components/shop/ShopThumb";
import useReducedMotion from "@/hooks/useReducedMotion";
import type { InterfaceLanguage } from "@/lib/appPreferences";
import type { ShopItem } from "@/lib/shop/catalog";
import { keptSizes } from "@/lib/shop/family";
import { formPicture } from "@/lib/shop/pictures";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import type { RevealPalette } from "@/lib/starweaver/relicShowcase";
import { COVERS_ALL } from "@/lib/yumi3d/prepareWhenIdle";
import { skinsFor } from "@/lib/yumi3d/skin/baked";

import styles from "@/components/hangyumi/Hangyumi.module.css";

/** Any piece a game unlocks, with the line the reveal says about it. */
export type RevealPiece = ShopItem & { intro: ShopItem["names"] };

/** Whose piece: each collection in its own light. */
export type RevealCollection = "starweaver" | "nightscale" | "mythic" | "chest" | "companion";

const PALETTE: Record<RevealCollection, RevealPalette> = { starweaver: "ice", nightscale: "gold", mythic: "gilt", chest: "gilt", companion: "dawn" };

type Props = {
  item: RevealPiece;
  collection: RevealCollection;
  language: InterfaceLanguage;
  labels: {
    title: string;
    seal: string;
    wear: string;
    wearing: string;
    worn: string;
    wearFailed: string;
    carryOn: string;
    close: string;
    /** What the dialog is called until the egg has opened. */
    waiting?: string;
    /** Under Wear it: what it takes off (Chi, 2026-12-19: 按鈕先說清楚). */
    wearNote?: string | null;
  };
  /** How putting it on is going, for this round. */
  wear: "wearing" | "worn" | "failed" | null;
  isWorn: boolean;
  /** Absent where the page cannot dress her (the review screens). */
  onWear?: () => void;
  onCarryOn: () => void;
  onClose: () => void;
  /** The egg has opened: from now on the page behind may say who it is. */
  onHatched?: () => void;
  /** In place of the keys, once Wear it is pressed with every seat beside her taken: who goes home (components/family/SeatChooser.tsx). Or, before it goes home, what it will be called (NameNew.tsx). */
  choose?: ReactNode;
};

const subscribeNothing = () => () => {};

/**
 * A piece a game unlocks, shown whole. First Starweaver's relics (Chi,
 * 2026-11-11: the gate sends it out, then a full-screen showing); then, the
 * same day, every game's (Chi: "三款遊戲當解開神秘物品時都要做顯示神秘物品
 * 的畫面動畫"): Hangyumi's Nightscale piece, lowered on the empty line, and
 * Wordvault's Mythic Vault piece, flown out of the chest. Each studio has
 * just sent it towards us; here the screen goes dark round it, it turns in
 * its collection's light (lib/starweaver/relicShowcase.ts), and its number
 * or origin, its name and a line about it come up in turn, then the way to
 * wear it or carry on. Its shop picture stands in until the 3D one is
 * drawn, and for good where WebGL cannot be had.
 *
 * A companion (Chi, 2026-12-10) comes out of the reader's egg here
 * (lib/starweaver/hatching.ts): its name and the keys wait until it has.
 *
 * Nothing here awards anything: the server put the relic in the wardrobe
 * before the page heard of it.
 *
 * Put on from here, it is shown worn for a moment and then the reveal goes
 * as Close does, back to the page it came up over (Chi, 2026-12-11: 按下
 * 穿上後就應該返回原先頁面，而不是停在跳出的商品頁): in a game that is the
 * round's result and its relic card, not the next word, which Carry on
 * would deal (Chi chose 回到這一題的結果卡).
 */
export default function RelicReveal({ item, collection, language, labels, wear, isWorn, onWear, onCarryOn, onClose, onHatched, choose }: Props) {
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const reducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const [live, setLive] = useState(false);
  /* Faded in over the whole screen: the home behind stops drawing (coveredWhole, lib/yumi3d/prepareWhenIdle.ts). */
  const [covering, setCovering] = useState(false);
  useEffect(() => {
    if (!mounted) return;
    const faded = window.setTimeout(() => setCovering(true), 340);
    return () => window.clearTimeout(faded);
  }, [mounted]);
  const hatches = collection === "companion";
  const [waiting, setWaiting] = useState(hatches);
  const nameId = useId();
  const introId = useId();
  const closeRef = useRef(onClose);
  const hatchedRef = useRef(onHatched);
  useEffect(() => { closeRef.current = onClose; hatchedRef.current = onHatched; });

  /* Worn because the key here was pressed (not worn already when it came
     up): a beat to see it say so, then back to the page. */
  const woreHere = useRef(false);
  useEffect(() => {
    if (wear !== "worn" || !woreHere.current) return;
    woreHere.current = false;
    const back = window.setTimeout(() => closeRef.current(), reducedMotion ? 350 : 700);
    return () => window.clearTimeout(back);
  }, [wear, reducedMotion]);

  /* The 3D relic, loaded only now: three.js is already on its way for the stage. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!mounted || !canvas) return;
    let cancelled = false;
    let dispose: (() => void) | null = null;
    const hatched = () => { if (!cancelled) setWaiting(false); };
    /* However slow the phone, its name is never kept for long: twelve
       seconds to bring the egg in, then five for it to open. */
    let late = window.setTimeout(hatched, 12_000);
    // The wool or the feathers of it are painted off the page meanwhile (realism/elsewhere.ts).
    void import("@/lib/yumi3d/realism/woollens").then(({ picturesFor }) => { void picturesFor([item.id]); }, () => {});
    /* A little one's skin is read from the file made ahead, not worked out on
       the spot: that alone was a second and more of a screen standing still. */
    void Promise.all([import("@/lib/starweaver/relicShowcase"), skinsFor({ piece: item.id }, keptSizes())]).then(([{ createRelicShowcase }]) => {
      if (cancelled) return;
      const showcase = createRelicShowcase(canvas, item.id, {
        reducedMotion,
        palette: PALETTE[collection],
        hatch: hatches ? {
          onKnock: interfaceSounds.knock,
          onHatched: () => { if (!reducedMotion) interfaceSounds.hatched(); hatched(); },
        } : undefined,
      });
      if (!showcase) { hatched(); return; }
      dispose = () => showcase.dispose();
      void showcase.ready.then(drawn => {
        if (cancelled) return;
        if (!drawn) { hatched(); return; }
        setLive(true);
        window.clearTimeout(late);
        late = window.setTimeout(hatched, 5000);
      });
    }, hatched);
    return () => {
      window.clearTimeout(late);
      cancelled = true;
      dispose?.();
    };
  }, [mounted, item.id, reducedMotion, collection, hatches]);

  /* Focus comes in, stays in, and goes back where it was. Escape closes. */
  useEffect(() => {
    if (!mounted) return;
    const before = document.activeElement as HTMLElement | null;
    firstRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input")];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, [mounted]);

  /* The way on is there once it has hatched. */
  useEffect(() => {
    if (!hatches || waiting) return;
    hatchedRef.current?.();
    firstRef.current?.focus({ preventScroll: true });
  }, [hatches, waiting]);

  /* Asked who goes home: the first face has the focus; back from there, Wear it again. */
  const choosing = !!choose;
  const note = !isWorn && wear !== "worn" ? labels.wearNote : null;
  useEffect(() => {
    if (!mounted || waiting) return;
    if (!choosing) {
      firstRef.current?.focus({ preventScroll: true });
      return;
    }
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLElement>("[data-seats] button:not([disabled])")?.focus({ preventScroll: true });
    /* The creature shrinks to make room (data-choosing, 380 ms); on a short
       screen or in a long language the question, the faces and both keys
       may still run past the foot, so once it has, the whole chooser is
       brought into view (Chi, 2026-12-19: 選擇時縮小寶寶). Measured before
       the shrink, it scrolled by the room the shrink was about to give. */
    const bring = () => {
      const seats = dialog?.querySelector<HTMLElement>("[data-seats], [data-naming]");
      if (!seats || !dialog) return;
      const below = seats.getBoundingClientRect().bottom - dialog.getBoundingClientRect().bottom;
      if (below > 0) dialog.scrollBy({ top: below + 16, behavior: reducedMotion ? "auto" : "smooth" });
    };
    if (reducedMotion) {
      bring();
      return;
    }
    const timer = window.setTimeout(bring, 420);
    return () => window.clearTimeout(timer);
  }, [mounted, waiting, choosing, reducedMotion]);

  if (!mounted) return null;
  return createPortal(
    <div
      ref={dialogRef}
      className={styles.reveal}
      role="dialog"
      aria-modal="true"
      aria-label={waiting ? labels.waiting : undefined}
      aria-labelledby={waiting ? undefined : nameId}
      aria-describedby={waiting ? undefined : introId}
      data-reduced={reducedMotion ? "true" : "false"}
      data-collection={collection}
      data-waiting={waiting ? "true" : undefined}
      data-choosing={choosing ? "true" : undefined}
      {...(covering ? { [COVERS_ALL]: "" } : {})}
    >
      <div className={styles.revealBurst} aria-hidden="true" />
      <button type="button" className={styles.revealClose} onClick={onClose} aria-label={labels.close} title={labels.close}>
        <X size={18} strokeWidth={2} aria-hidden="true" />
      </button>
      <div className={styles.revealBody}>
        <div className={styles.revealStage} data-live={live ? "true" : "false"}>
          {/* Who is in the egg is not given away while it loads. */}
          {!waiting && (hatches
            /* All of it, as the scene would show it; the shop's is of it hung on her. */
            // eslint-disable-next-line @next/next/no-img-element -- a small static picture from public/landing-pets
            ? <span className={styles.revealThumb} aria-hidden="true"><img src={formPicture(item.id, 0)} alt="" draggable={false} decoding="async" /></span>
            : <ShopThumb item={item} className={styles.revealThumb} />)}
          <canvas ref={canvasRef} className={styles.revealCanvas} aria-hidden="true" />
        </div>
        <p className={styles.revealTitle}>{labels.title}</p>
        <p className={styles.revealSeal}>{labels.seal}</p>
        <h2 id={nameId} className={styles.revealName}>{item.names[language]}</h2>
        <p id={introId} className={styles.revealIntro}>{item.intro[language]}</p>
        {choose ?? <div className={styles.revealActions}>
          {onWear && (
            <button
              ref={firstRef}
              type="button"
              className={styles.revealPrimary}
              disabled={isWorn || wear === "wearing"}
              data-worn={isWorn ? "true" : undefined}
              data-note={note ? "true" : undefined}
              onClick={() => { woreHere.current = true; onWear(); }}
            >
              <span>{isWorn ? labels.worn : wear === "wearing" ? labels.wearing : labels.wear}</span>
              {note && <small className={styles.revealNote}>{note}</small>}
            </button>
          )}
          <button ref={onWear ? undefined : firstRef} type="button" className={styles.revealSecondary} onClick={onCarryOn}>
            {labels.carryOn}
          </button>
        </div>}
        {wear === "failed" && <p className={styles.revealError} role="alert">{labels.wearFailed}</p>}
      </div>
    </div>,
    document.body,
  );
}
