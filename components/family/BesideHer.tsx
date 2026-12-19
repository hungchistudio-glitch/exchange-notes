"use client";

import { PawPrint } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import OverlayPortal from "@/components/foundation/overlays/OverlayPortal";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";

import styles from "./Family.module.css";

/* The paw key (Chi, 2026-12-17: 身邊最多 3 隻，其他在家; 2026-12-19:
   寵物佩戴按鈕重新設計 icon、放左下角, the paw of the four drawn for her).
   At most three of Yumi's little ones stand beside her, on the homes and
   on the shop's stand (lib/shop/besideHer.ts); this key opens the sheet
   that brings one over or sends one home, and its badge says how many are
   resting. On the homes it sits in the screen's bottom left, across from
   the capsules' pause key; in the shop, on the stand (`place`). Shown
   whenever she wears a little one. Pictures and CSS only: nothing of the
   3D is made for it. */

const BesideHerSheet = lazy(() => import("./BesideHerSheet"));

export default function BesideHer({ beside, resting, ripe, shown, place = "home", className }: {
  beside: readonly string[];
  resting: readonly string[];
  /** The one waiting to evolve, which stays beside her until it has. */
  ripe: readonly string[];
  /** The home is at rest and nothing is up close (or the stand is drawn). */
  shown: boolean;
  /** The screen's bottom left on the homes; in its place on the shop's stand. */
  place?: "home" | "stand";
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const copy = t.family;
  const [open, setOpen] = useState(false);
  const worn = beside.length + resting.length;
  if (!worn && !open) return null;
  const count = resting.length.toLocaleString(locale);
  const key = (
    <button
      type="button"
      className={`${styles.petKey}${className ? ` ${className}` : ""}`}
      data-place={place}
      data-shown={shown && !open}
      aria-label={resting.length ? fill(copy.besideKey, { count }) : copy.besideTitle}
      aria-haspopup="dialog"
      tabIndex={shown ? undefined : -1}
      onClick={() => setOpen(true)}
    >
      <PawPrint size={22} strokeWidth={1.9} aria-hidden="true" />
      {resting.length > 0 && <span className={styles.petCount} aria-hidden="true">{fill(copy.besideMore, { count })}</span>}
    </button>
  );
  return (
    <>
      {worn > 0 && (place === "home" ? <OverlayPortal>{key}</OverlayPortal> : key)}
      {open && (
        <Suspense fallback={null}>
          <BesideHerSheet beside={beside} resting={resting} ripe={ripe} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
