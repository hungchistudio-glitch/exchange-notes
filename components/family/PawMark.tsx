import { PawPrint } from "lucide-react";

import { BESIDE_HER } from "@/lib/shop/besideHer";
import type { PawNews } from "@/lib/shop/pawNews";

import styles from "./Family.module.css";

/**
 * The paw key's face (BesideHer.tsx; Chi, 2026-12-20: 無框腳印＋三點): a
 * paw with no frame, a dot under it for each of her three seats, lit for
 * each one beside her, and the news mark when there is news. The fan's own
 * key, which closes it, wears the same.
 */
export default function PawMark({ beside, news }: { beside: number; news?: PawNews | null }) {
  return (
    <>
      <PawPrint className={styles.pawIcon} size={22} strokeWidth={1.9} aria-hidden="true" />
      <span className={styles.pawSeats} aria-hidden="true">
        {Array.from({ length: BESIDE_HER }, (_, i) => <i key={i} data-on={i < beside} />)}
      </span>
      {news && <span className={styles.pawNews} data-kind={news.kind} aria-hidden="true" />}
    </>
  );
}
