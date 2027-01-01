"use client";

import { lazy, Suspense, useRef, useState } from "react";

import OverlayPortal from "@/components/foundation/overlays/OverlayPortal";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { pointAtEgg } from "@/lib/shop/eggMoment";
import { formOf, readyEgg, ripePets, useFamily } from "@/lib/shop/family";
import { formName } from "@/lib/shop/formNames";
import { useOwnName } from "@/lib/shop/petCare";
import { pawNews, useLookedAtHome } from "@/lib/shop/pawNews";

import type { FanOrigin } from "./BesideHerFan";
import PawMark from "./PawMark";
import styles from "./Family.module.css";

/* The paw key (Chi, 2026-12-17: 身邊最多 3 隻，其他在家; 2026-12-19:
   寵物佩戴按鈕重新設計 icon、放左下角, the paw of the four drawn for her;
   2026-12-20: 無框腳印＋三點 · 平常不提示，有新消息才亮 · 角落扇形展開).
   At most three of Yumi's little ones stand beside her, on the homes and
   on the shop's stand (lib/shop/besideHer.ts). The key is a paw with no
   frame, like the capsules' pause key across from it, and three dots under
   it, one lit for each beside her. It says nothing else until there is
   news (lib/shop/pawNews.ts): a dot for one that came lately and is
   resting at home, a spark for one at home ready to evolve. A tap opens
   the fan out of the corner (BesideHerFan.tsx), where those beside her
   and those at home are, and how far each is from its next form. On the
   homes it sits in the screen's bottom left; in the shop, on the stand
   (`place`). Shown whenever she wears a little one. Pictures and CSS only:
   nothing of the 3D is made for it.

   While an egg can be opened, a small egg rocks on the key until it is
   (Chi, 2026-12-20: 左下角爪印鍵加一顆會搖的小蛋 · 不跳通知，不打擾), on the
   homes even before she wears anyone (the first egg); there, with nobody to
   show, a tap points at the egg beside her instead of opening the fan, and
   the fan's line points at it too. On the shop's stand the key rocks it
   too, but the egg is opened from its own shelf there. */

const BesideHerFan = lazy(() => import("./BesideHerFan"));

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
  const { t, language, locale } = useTranslation();
  const ownName = useOwnName();
  const copy = t.family;
  const family = useFamily();
  const egg = !!readyEgg(family.egg);
  const looked = useLookedAtHome();
  const [origin, setOrigin] = useState<FanOrigin | null>(null);
  // Something comes up close, or she evolves: the fan folds away with the key.
  const [wasShown, setWasShown] = useState(shown);
  if (wasShown !== shown) {
    setWasShown(shown);
    if (!shown) setOrigin(null);
  }
  const keyRef = useRef<HTMLButtonElement>(null);
  const worn = beside.length + resting.length;
  const keyShown = worn > 0 || (egg && place === "home");
  if (!keyShown && !origin) return null;

  const all = [...beside, ...resting];
  const ready = ripePets(family, all).map(one => one.id).filter(id => all.includes(id));
  const news = pawNews(resting, ready, id => family.companions[id]?.since, looked);
  const label = [
    resting.length
      ? fill(copy.besideKey, { here: beside.length.toLocaleString(locale), home: resting.length.toLocaleString(locale) })
      : copy.besideTitle,
    news && fill(news.kind === "ripe" ? copy.besideNewsRipe : copy.besideNewsNew, { name: ownName(news.id) ?? formName(news.id, formOf(news.id), language) }),
    egg && copy.eggOnPaw,
  ].filter(Boolean).join(" · ");

  /* To the egg beside her (EggAtHome.tsx): it knocks and a ring goes out round it. */
  const toEgg = place === "home" ? pointAtEgg : undefined;

  const open = () => {
    if (!worn) { toEgg?.(); return; }
    const box = keyRef.current?.getBoundingClientRect();
    if (!box) return;
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    // Room for the fan: above the key (under the status bar) and to its right.
    setOrigin({ x, y, up: y - 44, right: window.innerWidth - x });
  };
  const close = () => {
    setOrigin(null);
    keyRef.current?.focus({ preventScroll: true });
  };

  const button = (
    <button
      ref={keyRef}
      type="button"
      className={`${styles.petKey}${className ? ` ${className}` : ""}`}
      data-place={place}
      data-shown={shown && !origin}
      /* On Home the letter capsules drift round it, as round the rest. */
      data-yumi-protected={place === "home" ? "" : undefined}
      aria-label={label}
      aria-haspopup={worn ? "dialog" : undefined}
      aria-expanded={worn ? !!origin : undefined}
      tabIndex={shown ? undefined : -1}
      onClick={open}
    >
      <PawMark beside={beside.length} news={news} egg={egg} />
    </button>
  );
  return (
    <>
      {keyShown && (place === "home" ? <OverlayPortal>{button}</OverlayPortal> : button)}
      {origin && (
        <Suspense fallback={null}>
          <BesideHerFan beside={beside} resting={resting} ripe={ripe} ready={ready} origin={origin} onClose={close} onEgg={egg ? toEgg : undefined} />
        </Suspense>
      )}
    </>
  );
}
