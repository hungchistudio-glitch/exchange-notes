"use client";

import useTranslation from "@/hooks/i18n/useTranslation";
import type { InterfaceLanguage } from "@/lib/appPreferences";
import type { Seat } from "@/lib/shop/besideHer";
import type { ShopItem, YumiOutfit } from "@/lib/shop/catalog";
import { formOf, useFamily } from "@/lib/shop/family";
import { formName } from "@/lib/shop/formNames";
import { fill } from "@/lib/i18n/format";
import { useOwnName } from "@/lib/shop/petCare";

import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/**
 * Who goes home so a new little one can stay beside Yumi (Chi, 2026-12-19:
 * 新蛋打開按 Wear it 時，如果已佩戴三個寵物在身邊，應該要有選擇替換掉哪個
 * 寵物; chosen: on the reveal card, and the same in the shop's Put on). The
 * three beside her, as faces: a tap sends that one home and brings the new
 * one beside her. Or the new one stays at home for now. The one waiting to
 * evolve stays until it has.
 */
export default function SeatChooser({ seat, name, on, busy = false, onPick, onKeepHome, onBack }: {
  seat: Seat;
  /** The new one's name, as the page shows it. */
  name: string;
  /** Over the dark reveal, or in a light sheet. */
  on: "reveal" | "sheet";
  busy?: boolean;
  onPick: (goingHome: string) => void;
  onKeepHome: () => void;
  onBack?: () => void;
}) {
  const { t, language } = useTranslation();
  const copy = t.family;
  // Read so that a name follows a form that has just changed.
  useFamily();
  const ownName = useOwnName();
  const ask = fill(copy.roomAsk, { name });
  return (
    <div className={styles.seats} data-on={on} data-seats="" role="group" aria-label={ask} aria-busy={busy || undefined}>
      <p className={styles.seatsAsk}>{ask}</p>
      <ul className={styles.seatsFaces}>
        {seat.others.map(id => {
          const waiting = seat.ripe.includes(id);
          const stage = formOf(id);
          return (
            <li key={id}>
              <button
                type="button"
                disabled={busy || waiting}
                data-ripe={waiting || undefined}
                onClick={() => onPick(id)}
              >
                <PiecePicture id={id} />
                <strong>{ownName(id) ?? formName(id, stage, language)}</strong>
                {waiting && <small>{copy.besideRipe}</small>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className={styles.seatsMore}>
        <button type="button" disabled={busy} onClick={onKeepHome}>{fill(copy.roomKeep, { name })}</button>
        {onBack && <button type="button" disabled={busy} onClick={onBack}>{copy.roomBack}</button>}
      </div>
    </div>
  );
}

/**
 * What putting `item` on takes off, said on its key (Chi chose 按鈕先說清楚):
 * its slot is fixed, so whatever is there now comes off and stays in the
 * wardrobe. Null when the slot is empty.
 */
export function replacesNote(before: YumiOutfit, item: Pick<ShopItem, "id" | "slot">, words: { replaces: string; slots: Record<string, string> }, language: InterfaceLanguage, ownName: (id: string) => string | null = () => null): string | null {
  const there = before[item.slot];
  if (!there || there === item.id) return null;
  return fill(words.replaces, { name: ownName(there) ?? formName(there, formOf(there), language), slot: words.slots[item.slot] ?? "" });
}
