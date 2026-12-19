"use client";

import { lazy, Suspense, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";

import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/* The "+N" key on the homes (Chi, 2026-12-17: 身邊最多 3 隻，其他在家；點旁
   邊的「+5」可以換人). At most three of Yumi's little ones stand beside her
   there (lib/shop/besideHer.ts); this key, at her feet on the side away from
   the egg, says how many are resting at home and opens the sheet that
   brings one over or sends one home. Pictures and CSS only: nothing of the
   3D is made for it. */

const BesideHerSheet = lazy(() => import("./BesideHerSheet"));

export default function BesideHer({ beside, resting, ripe, shown }: {
  beside: readonly string[];
  resting: readonly string[];
  /** The one waiting to evolve, which stays beside her until it has. */
  ripe: readonly string[];
  /** The home is at rest and nothing is up close. */
  shown: boolean;
}) {
  const { t, locale } = useTranslation();
  const copy = t.family;
  const [open, setOpen] = useState(false);
  if (!resting.length && !open) return null;
  const count = resting.length.toLocaleString(locale);
  return (
    <>
      {resting.length > 0 && (
        <button
          type="button"
          className={styles.besideKey}
          data-shown={shown && !open}
          aria-label={fill(copy.besideKey, { count })}
          aria-haspopup="dialog"
          tabIndex={shown ? undefined : -1}
          onClick={() => setOpen(true)}
        >
          <span className={styles.besideFaces} aria-hidden="true">
            {resting.slice(0, 2).map(id => <PiecePicture key={id} id={id} />)}
          </span>
          <span className={styles.besideCount} aria-hidden="true">{fill(copy.besideMore, { count })}</span>
        </button>
      )}
      {open && (
        <Suspense fallback={null}>
          <BesideHerSheet beside={beside} resting={resting} ripe={ripe} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
