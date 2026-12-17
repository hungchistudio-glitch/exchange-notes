"use client";

import { useState } from "react";

import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { BESIDE_HER, bringBeside, sendHome } from "@/lib/shop/besideHer";
import { formOf, useFamily } from "@/lib/shop/family";
import { formName } from "@/lib/shop/formNames";

import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/**
 * Who stays beside her on the homes, and who rests at home (BesideHer.tsx).
 * A tap on one resting brings it over, and with no room left the one beside
 * her longest goes home; a tap on one beside her sends it home. The one
 * waiting to evolve stays until it has. She is dressed again behind the
 * sheet as it is chosen.
 */
export default function BesideHerSheet({ beside, resting, ripe, onClose }: {
  beside: readonly string[];
  resting: readonly string[];
  ripe: readonly string[];
  onClose: () => void;
}) {
  const { t, language, locale } = useTranslation();
  const copy = t.family;
  // Read so that a name follows a form that has just changed.
  useFamily();
  const [open, setOpen] = useState(true);
  const all = [...beside, ...resting];
  return (
    <BottomSheet
      open={open}
      onClose={() => { setOpen(false); window.setTimeout(onClose, 420); }}
      title={copy.besideTitle}
      maxHeight="min(86dvh, 720px)"
      titleAction={<span className={styles.albumCount}>{fill(copy.count, { count: beside.length.toLocaleString(locale), total: BESIDE_HER.toLocaleString(locale) })}</span>}
    >
      <div className={styles.besideSheet}>
        <p>{copy.besideNote}</p>
        <ul>
          {all.map(id => {
            const here = beside.includes(id);
            const waiting = ripe.includes(id);
            const stage = formOf(id);
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={here}
                  aria-disabled={waiting && here ? true : undefined}
                  data-here={here}
                  onClick={() => {
                    if (waiting && here) return;
                    if (here) sendHome(id, beside, resting);
                    else bringBeside(id, beside, ripe);
                  }}
                >
                  <PiecePicture id={id} lazy />
                  <span className={styles.pairText}>
                    <strong>{formName(id, stage, language)}</strong>
                    <small>{copy.stages[stage]}</small>
                  </span>
                  <span className={styles.besideTag} data-ripe={waiting || undefined}>
                    {waiting ? copy.besideRipe : here ? copy.besideHere : copy.besideHome}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </BottomSheet>
  );
}
