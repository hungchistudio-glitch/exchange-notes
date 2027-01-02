"use client";

import { Check, Egg, Lock } from "lucide-react";
import { memo, type PointerEvent as ReactPointerEvent } from "react";

import type { TranslationDictionary } from "@/lib/i18n";
import { JOURNEY_GIFT } from "@/lib/journey/gift";
import { collectionOf, isNewArrival } from "@/lib/shop/browsing";
import type { ShopItem } from "@/lib/shop/catalog";
import { EGG_ID, isHatchling } from "@/lib/shop/companionCollection";
import { movesPlainly } from "@/lib/shop/livingPieces";
import { LIVING_FAMILY_MARKS, livingSkinCode, livingSkinFamily } from "@/lib/shop/livingSkinCollection";
import { isMythic } from "@/lib/shop/mythicCollection";
import { isNightscale } from "@/lib/shop/nightscaleCollection";
import { hasSoul } from "@/lib/shop/soulPieces";
import { isStarweaver } from "@/lib/shop/starweaverCollection";

import EnergyCookie from "./EnergyCookie";
import ShopThumb from "./ShopThumb";
import styles from "./YumiShop.module.css";

/* =========================================================
   A card on the shop's shelves, drawn again only when it changes

   The shop is one component with a good deal of state (the doors, the
   notes, what she tries on, the light outside), and every change of any of
   it drew all of its two hundred cards again, in one piece of work nothing
   can come between. The doors being over is such a change, and the finger
   that begins to scroll is what ends them: the page stood still under it
   (Chi, 2027-01-01: 檢查卡頓的原因). So a card takes only what it shows, and
   what it does when touched never changes identity (`CardActs`).
   ========================================================= */

/** What the cards do when touched: one object for as long as the shop is open. */
export type CardActs = {
  click(item: ShopItem): void;
  down(item: ShopItem, event: ReactPointerEvent<HTMLButtonElement>): void;
  move(event: ReactPointerEvent<HTMLButtonElement>): void;
  end(): void;
  /** A long press has just been answered: no menu for it. */
  held(): boolean;
  say(notice: string): void;
};

/** One piece: its picture on its collection's light, the new mark, what
 * it costs or that it is owned. Tapping tries it on, or takes it off. */
export const ShopCard = memo(function ShopCard({
  item, name, trying, wearing, owned, compared, disabled, copy, newLabel, giftTitle, eggProgress, acts,
}: {
  item: ShopItem;
  name: string;
  trying: boolean;
  wearing: boolean;
  owned: boolean;
  compared: boolean;
  disabled: boolean;
  copy: TranslationDictionary["shop"];
  newLabel: string;
  giftTitle: string;
  /** Only for the egg, once there is one: how far it has come. */
  eggProgress?: string;
  acts: CardActs;
}) {
  const family = livingSkinFamily(item.id);
  return (
    <button
      type="button"
      className={styles.card}
      data-holo-frame=""
      data-collection={collectionOf(item)}
      data-mythic={isMythic(item.id) ? "owned" : undefined}
      data-relic={isStarweaver(item.id) ? "owned" : undefined}
      data-nightscale={isNightscale(item.id) ? "owned" : undefined}
      data-specimen={family}
      data-hatchling={isHatchling(item.id) ? "true" : undefined}
      data-alive={hasSoul(item.id) ? "soul" : movesPlainly(item.id) ? "true" : undefined}
      data-live-card={family || hasSoul(item.id) || movesPlainly(item.id) ? item.id : undefined}
      data-compared={compared ? "true" : undefined}
      data-coach-target="shop-item"
      aria-pressed={trying}
      disabled={disabled}
      onClick={() => acts.click(item)}
      onPointerDown={event => acts.down(item, event)}
      onPointerMove={acts.move}
      onPointerUp={acts.end}
      onPointerCancel={acts.end}
      onPointerLeave={acts.end}
      onContextMenu={event => { if (acts.held()) event.preventDefault(); }}
    >
      {family ? (
        /* A specimen's plate (Chi, 2026-12-07: 標本卡片): the skin under a
           lens with a reticle, its catalogue number, and a live light. */
        <span className={styles.specimenPlate} aria-hidden="true">
          <ShopThumb item={item} className={`${styles.thumb} ${styles.specimenLens}`} />
          <span className={styles.specimenCode}>{livingSkinCode(item.id)}</span>
          <span className={styles.specimenLive}><i />{copy.specimen.live}</span>
        </span>
      ) : <ShopThumb item={item} className={styles.thumb} />}
      {/* One that moves on her (Chi, 2026-12-08: 活), or that has a soul: it keeps
          its own hours and knows who it is worn with (2026-12-10: 有靈魂). */}
      {(hasSoul(item.id) || movesPlainly(item.id)) && (
        <span className={styles.aliveBadge}><i aria-hidden="true" />{hasSoul(item.id) ? copy.specimen.soul : copy.specimen.alive}</span>
      )}
      {isHatchling(item.id) && !trying && !wearing && <span className={styles.limitedBadge} data-hatchling="true">{copy.egg.limited}</span>}
      {isNewArrival(item) && !isHatchling(item.id) && !trying && !wearing && <span className={styles.newBadge}>{newLabel}</span>}
      {item.id === JOURNEY_GIFT && !trying && !wearing && <span className={styles.limitedBadge} data-relic="true">{giftTitle}</span>}
      {isMythic(item.id) && !trying && !wearing && <span className={styles.limitedBadge}>{copy.vault.limited}</span>}
      {isStarweaver(item.id) && !trying && !wearing && <span className={styles.limitedBadge} data-relic="true">{copy.relics.limited}</span>}
      {isNightscale(item.id) && !trying && !wearing && <span className={styles.limitedBadge} data-nightscale="true">{copy.nightscale.limited}</span>}
      {(trying || wearing) && (
        <span className={styles.tag} data-wearing={wearing ? "true" : "false"}>
          {wearing ? copy.wearing : copy.tryingOn}
        </span>
      )}
      <span className={styles.cardName}>{name}</span>
      {/* The instrument it was seen by; its texture is already in its name. */}
      {family && (
        <span className={styles.specimenData} aria-hidden="true">
          <span className={styles.specimenMarks}>{LIVING_FAMILY_MARKS[family].instrument} · {LIVING_FAMILY_MARKS[family].reading}</span>
        </span>
      )}
      <span className={styles.price}>
        {item.id === EGG_ID && eggProgress
          ? <><Egg size={13} strokeWidth={2} aria-hidden="true" />{eggProgress}</>
          : owned
          ? <><Check size={13} strokeWidth={2.2} aria-hidden="true" />{copy.ownedBadge}</>
          : <><EnergyCookie className={styles.priceCookie} />{item.price}</>}
      </span>
    </button>
  );
});

/** A piece not yet won, found, unlocked or hatched: its shadow on the shelf,
 * never its name, its colour or a try-on. Tapping says where it is found. */
export const SealedCard = memo(function SealedCard({ item, kind, title, label, state, hint, sealed = true, acts }: {
  item: ShopItem;
  kind: "mythic" | "relic" | "nightscale" | "hatchling";
  /** In its name's place: a seal number, or question marks. */
  title: string;
  /** Read out as a seal, not by name. */
  label: string;
  /** In its price's place. */
  state: string;
  hint: string;
  sealed?: true | "night";
  acts: CardActs;
}) {
  const Mark = kind === "hatchling" ? Egg : Lock;
  return (
    <button
      type="button"
      className={styles.card}
      data-holo-frame=""
      data-mythic={kind === "mythic" ? "sealed" : undefined}
      data-relic={kind === "relic" ? "sealed" : undefined}
      data-nightscale={kind === "nightscale" ? "sealed" : undefined}
      data-hatchling={kind === "hatchling" ? "sealed" : undefined}
      aria-label={label}
      onClick={() => acts.say(hint)}
    >
      <ShopThumb item={item} className={styles.thumb} sealed={sealed} />
      <span className={styles.cardName} aria-hidden="true">{title}</span>
      <span className={styles.price}><Mark size={12} strokeWidth={2.2} aria-hidden="true" />{state}</span>
    </button>
  );
});
