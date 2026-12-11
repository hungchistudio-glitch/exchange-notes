"use client";

import { useMemo, useState } from "react";

import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { shopItem } from "@/lib/shop/catalog";
import { useFamily } from "@/lib/shop/family";
import { FRIENDSHIPS } from "@/lib/yumi3d/souls/friends";

import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/**
 * 專屬友誼 (Chi, 2026-12-10: 60 組，一起戴才會發生，等你發現): the ones the
 * reader has seen, by name and by what they do, and the shadows of the rest.
 * A shadow is the only hint; it says nothing aloud but that it is there.
 */
export default function FriendsAlbum({ onClose }: { onClose: () => void }) {
  const { t, language, locale } = useTranslation();
  const copy = t.family;
  const { friends } = useFamily();
  const [open, setOpen] = useState(true);
  const met = useMemo(() => new Set(friends), [friends]);
  const inOrder = useMemo(() => {
    const found = friends.map(id => FRIENDSHIPS.find(one => one.id === id)).filter(one => one !== undefined).reverse();
    return [...found, ...FRIENDSHIPS.filter(one => !met.has(one.id))];
  }, [friends, met]);
  const found = FRIENDSHIPS.filter(one => met.has(one.id)).length;
  const name = (id: string) => shopItem(id)?.names[language] ?? "";
  return (
    <BottomSheet
      open={open}
      onClose={() => { setOpen(false); window.setTimeout(onClose, 420); }}
      title={copy.album}
      maxHeight="min(86dvh, 720px)"
      titleAction={<span className={styles.albumCount}>{fill(copy.count, { count: found.toLocaleString(locale), total: FRIENDSHIPS.length.toLocaleString(locale) })}</span>}
    >
      <div className={styles.album}>
        <p>{found === FRIENDSHIPS.length ? copy.metAll : copy.albumNote}</p>
        <ul>
          {inOrder.map(({ id, a, b, does }) => {
            const known = met.has(id);
            return (
              <li key={id} data-met={known ? "true" : undefined}>
                <span className={styles.pair} aria-hidden="true"><PiecePicture id={a} lazy /><i /><PiecePicture id={b} lazy /></span>
                {known
                  ? <span className={styles.pairText}><strong>{name(a)} × {name(b)}</strong><small>{copy.does[does]}</small></span>
                  : <span className={styles.pairText}><small>{copy.unmet}</small></span>}
              </li>
            );
          })}
        </ul>
      </div>
    </BottomSheet>
  );
}
