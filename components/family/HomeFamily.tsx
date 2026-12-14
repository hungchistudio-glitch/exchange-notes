"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import useReducedMotion from "@/hooks/useReducedMotion";
import type { YumiOutfit } from "@/lib/shop/catalog";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";
import { COACH_FINISHED, getCoachStep } from "@/lib/home/tutorialCoach";
import { elementOf } from "@/lib/shop/elements";
import { familyNews, heardNews, readyEgg, useFamily, type FamilyNews } from "@/lib/shop/family";
import { hatchlingItem } from "@/lib/shop/companionCollection";

import EggAtHome from "./EggAtHome";
import FamilyNotes from "./FamilyNotes";
import PieceCloseUp, { piecesToSee, type Lent } from "./PieceCloseUp";
import styles from "./Family.module.css";

/* What both homes have of Yumi's little ones (Chi, 2026-12-10), loaded once
   the home is drawn: the close-up of a piece she wears, what they have to
   say, and the egg when it is ready. Each home mounts it where she stands;
   everything but the egg is over the page. */

const FriendsAlbum = lazy(() => import("./FriendsAlbum"));
/* One that has grown evolves full screen in its element's studio the first
   time it is told (Chi, 2026-12-13); where that cannot play, the note says it. */
const EvolutionStage = lazy(() => import("./EvolutionStage"));
type Grew = Extract<FamilyNews, { kind: "grew" }>;

/** Once the home has settled, not as it arrives. */
const NEWS_AFTER = 2_200;

export default function HomeFamily({ outfit, piece, onPiece, lend, scene, calm }: {
  outfit: YumiOutfit;
  piece: string | null;
  onPiece: (id: string | null) => void;
  lend: (slot: HTMLElement) => Lent | null;
  /** Her scene now, where the egg stands beside her (EggAtHome); null before she is drawn. */
  scene?: () => YumiSceneHandle | null;
  /** The home is at rest: no orbit, no answer, no crossing. */
  calm: boolean;
}) {
  const { t } = useTranslation();
  const family = useFamily();
  const [album, setAlbum] = useState(false);
  const [news, setNews] = useState<FamilyNews | null>(null);
  const [evolving, setEvolving] = useState<Grew | null>(null);
  const [couldNot, setCouldNot] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();
  const worn = piecesToSee(outfit);
  const wornRef = useRef(worn);
  useEffect(() => { wornRef.current = worn; });

  /* One thing at a time, when nobody is being taught or asked anything. */
  useEffect(() => {
    if (!calm || piece || album || news || evolving) return;
    const timer = window.setTimeout(() => {
      if (getCoachStep() < COACH_FINISHED || document.querySelector('[aria-modal="true"]')) return;
      const next = familyNews(wornRef.current);
      const key = next ? `${next.id}@${next.kind === "grew" ? next.stage : ""}` : null;
      if (next?.kind === "grew" && next.stage > 0 && !reducedMotion && elementOf(next.id) && couldNot !== key) setEvolving(next);
      else setNews(next);
    }, NEWS_AFTER);
    return () => window.clearTimeout(timer);
  }, [calm, piece, album, news, evolving, family, reducedMotion, couldNot]);

  const see = useCallback((id: string) => onPiece(id), [onPiece]);
  // What was being said when the reader went to look has been heard.
  useEffect(() => { if (piece) queueMicrotask(() => setNews(null)); }, [piece]);
  const egg = readyEgg(family.egg);
  return (
    <>
      {calm && !piece && worn.length > 0 && (
        <button type="button" className={styles.lookKey} onClick={() => onPiece(worn[0])}>{t.family.look}</button>
      )}
      <EggAtHome egg={egg} shown={calm && !piece} scene={scene} outfit={outfit} hatchlings={Object.keys(family.companions).filter(id => hatchlingItem(id)).length} />
      {piece && <PieceCloseUp piece={piece} outfit={outfit} lend={lend} onGone={() => onPiece(null)} />}
      <FamilyNotes
        news={calm && !piece ? news : null}
        onHeard={() => setNews(null)}
        onSee={id => { if (worn.includes(id)) see(id); }}
        canSee={id => worn.includes(id)}
        onAlbum={() => setAlbum(true)}
      />
      {album && <Suspense fallback={null}><FriendsAlbum onClose={() => setAlbum(false)} /></Suspense>}
      {evolving && (
        <Suspense fallback={null}>
          <EvolutionStage
            key={`${evolving.id}@${evolving.stage}`}
            id={evolving.id}
            from={evolving.from ?? evolving.stage - 1}
            to={evolving.stage as 1 | 2 | 3 | 4}
            scene={scene}
            // Told once it has begun, like a note on the screen: a page turned half way does not play it again.
            onStart={() => heardNews(evolving)}
            onDone={played => {
              const id = evolving.id;
              setEvolving(null);
              if (played) scene?.()?.greetPiece?.(id);
              else {
                // Said as a note instead.
                setCouldNot(`${id}@${evolving.stage}`);
                setNews(evolving);
              }
            }}
          />
        </Suspense>
      )}
    </>
  );
}
