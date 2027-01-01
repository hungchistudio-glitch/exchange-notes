import { interfaceLanguageForCode } from "@/lib/languages";
import { formOf } from "@/lib/shop/family";
import { formPicture } from "@/lib/shop/pictures";
import { cardOf } from "@/lib/shop/postcards";

import styles from "./Postcards.module.css";

/** A postcard's front: the place, and whoever went, in front of it. On the home's note (`small`) and in the book. */
export default function PostcardFront({ card, by, small }: { card: string; by: string; small?: boolean }) {
  const one = cardOf(card);
  if (!one) return null;
  const name = one.place.names[interfaceLanguageForCode(one.place.speaks) ?? "english"];
  return (
    <span className={styles.front} data-light={one.light} data-small={small || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.view} src={one.picture} alt="" draggable={false} decoding="async" />
      <span className={styles.stands}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.who} src={formPicture(by, formOf(by))} alt="" draggable={false} decoding="async" />
      </span>
      {!small && <span className={styles.place} lang={one.place.speaks}>{name}</span>}
    </span>
  );
}
