"use client";

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import useReducedMotion from "@/hooks/useReducedMotion";
import type { YumiOutfit } from "@/lib/shop/catalog";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";
import { speakingNow, stopWanting, want } from "@/lib/home/speaking";
import { COACH_FINISHED, getCoachStep } from "@/lib/home/tutorialCoach";
import { readyLazy } from "@/lib/readyLazy";
import { prepareEvolution } from "@/lib/yumi3d/evolution/prepare";
import { prepareWhenIdle } from "@/lib/yumi3d/prepareWhenIdle";
import { wakeForPetVoice } from "@/lib/sound/interfaceSounds";
import { ELEMENT_ACCENT, ELEMENT_DAY, elementOf } from "@/lib/shop/elements";
import { coverForm, familyNews, heardNews, readyEgg, ripePets, useFamily, type FamilyNews, type Grew } from "@/lib/shop/family";
import { EGG_ID, hatchlingItem } from "@/lib/shop/companionCollection";
import { useCare } from "@/lib/shop/petCare";
import { bringBeside, littleOnes, type Beside } from "@/lib/shop/besideHer";

import BesideHer from "./BesideHer";
import EggAtHome from "./EggAtHome";
import EggInCare from "./EggInCare";
import { callEvolution, onEvolveCalled, setEvolving as tellEvolving } from "./evolveCall";
import FamilyNotes from "./FamilyNotes";
import PieceCloseUp, { piecesToSee, type Lent } from "./PieceCloseUp";
import styles from "./Family.module.css";

/* What both homes have of Yumi's little ones (Chi, 2026-12-10), loaded once
   the home is drawn: the close-up of a piece she wears, what they have to
   say, and the egg when it is ready. Each home mounts it where she stands;
   everything but the egg is over the page. */

/* Its day's small thing, the postcards, their welcome (Chi, 2026-12-31). */
const HomeCare = lazy(() => import("./HomeCare"));
const FriendsAlbum = lazy(() => import("./FriendsAlbum"));
/* One that has had its words waits in the form it has, trembling, its
   element's light gathering at its feet (lib/yumi3d/ripe.ts), until it is
   tapped (Chi, 2026-12-15: 點牠才進化): then it evolves full screen in its
   element's studio (Chi, 2026-12-13). Its new form is on her only once that
   has been watched; where it cannot play, the note says it. */
const { Part: EvolutionStage, load: loadEvolutionStage } = readyLazy(() => import("./EvolutionStage"));
/* It comes home through a gate over its place and is entered in the
   registry (Chi, 2026-12-19: 天門降臨＋登錄卡); fetched as the film starts. */
const loadEvolutionArrival = () => import("./EvolutionArrival");
const EvolutionArrival = lazy(loadEvolutionArrival);
/** Puts her new one on her under the film's cover, before it plays; a slow phone is not waited for longer. */
const DRESS_PATIENCE = 1_800;

/** Once the home has settled, not as it arrives. */
const NEWS_AFTER = 2_200;

export default function HomeFamily({ outfit, home: given, piece, onPiece, lend, scene, calm }: {
  outfit: YumiOutfit;
  /** Who is beside her here and who rests at home (lib/shop/besideHer.ts); `outfit` has only those beside her. Left out: all she wears. */
  home?: Omit<Beside, "outfit"> & { ripe: readonly string[] };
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
  const [arriving, setArriving] = useState<Grew | null>(null);
  const arrivingRef = useRef(false);
  useEffect(() => { if (evolving) void loadEvolutionArrival(); }, [evolving]);
  const [couldNot, setCouldNot] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();
  const worn = useMemo(() => piecesToSee(outfit), [outfit]);
  const home = useMemo(() => given ?? { beside: littleOnes(outfit), resting: [], ripe: [] }, [given, outfit]);
  const ripe = useMemo(() => ripePets(family, worn), [family, worn]);
  const wornRef = useRef(worn);
  useEffect(() => { wornRef.current = worn; });

  /* A day worth keeping says so before anything else comes by itself (the
     evolution capsule, the egg's note): lib/home/speaking.ts. */
  // familyNews reads what useFamily gives: read again whenever that changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const due = useMemo(() => (calm ? familyNews(worn) : null), [calm, worn, family]);
  const dueKey = due ? `${due.kind}:${due.id}` : "";
  useEffect(() => {
    if (!dueKey) return;
    want("family-note");
    return () => { if (speakingNow() !== "family-note") stopWanting("family-note"); };
  }, [dueKey]);

  /* The first one waiting that she wears: both its forms made while the home
     is idle, so its film starts at once when it is tapped (prepare.ts). */
  const nextUp = ripe.find(one => worn.includes(one.id) && elementOf(one.id));
  const nextKey = nextUp && !reducedMotion ? `${nextUp.id}|${nextUp.from}|${nextUp.stage}` : "";
  useEffect(() => {
    if (!nextKey) return;
    const [id, from, to] = nextKey.split("|");
    const forms = prepareEvolution(id, Number(from), Number(to), scene);
    /* And the film's own code: fetched and run after the tap, it was most of
       a second's stop before anything showed (2026-12-19). Neither where she
       is a photo (lib/home/stillYumi.ts): no film is played there. */
    const code = prepareWhenIdle(async () => { if (!scene?.()?.still) await loadEvolutionStage(); });
    return () => { forms(); code(); };
  }, [nextKey, scene]);

  /* One thing at a time, when nobody is being taught or asked anything. */
  useEffect(() => {
    if (!calm || piece || album || news || evolving) return;
    const timer = window.setTimeout(() => {
      if (getCoachStep() < COACH_FINISHED || document.querySelector('[aria-modal="true"]')) return;
      setNews(familyNews(wornRef.current));
    }, NEWS_AFTER);
    return () => window.clearTimeout(timer);
  }, [calm, piece, album, news, evolving, family]);

  const homeRef = useRef(home);
  useEffect(() => { homeRef.current = home; });
  const evolve = useCallback((one: Grew) => {
    /* Beside her once it has evolved, so its new form is seen there: only the
       first one waiting goes ahead of the reader's choice, and its new form
       must not send it home. One resting comes over under the film's cover. */
    const { beside, resting, ripe } = homeRef.current;
    if (beside.includes(one.id) || resting.includes(one.id)) bringBeside(one.id, beside, ripe);
    if (!reducedMotion && !scene?.()?.still && elementOf(one.id) && couldNot !== `${one.id}@${one.stage}`) {
      // In the tap: it says its new name in its own voice at the end.
      wakeForPetVoice();
      setEvolving(one);
    }
    // Said as a note instead, which puts its new form on her: asked for, so watched now.
    else { heardNews(one); setNews(one); }
  }, [reducedMotion, couldNot, scene]);

  /* Those she wears tremble where they are; a film playing is one of them already. */
  const waiting = useMemo(() => ripe.filter(one => worn.includes(one.id) && one.id !== evolving?.id).map(one => one.id).join(), [ripe, worn, evolving]);
  useEffect(() => {
    const handle = scene?.();
    handle?.setRipe?.(waiting.split(",").filter(Boolean).map(id => {
      const element = elementOf(id) ?? "divine";
      return { id, day: ELEMENT_DAY[element], night: ELEMENT_ACCENT[element] };
    }));
  }, [waiting, scene]);
  useEffect(() => () => { scene?.()?.setRipe?.([]); }, [scene]);

  /* A tap on one that is waiting starts its evolution, not the close-up (the
     homes ask here first); so does its capsule (EvolutionCapsule), for one
     she is not wearing too, and its key in the close-up. */
  const latest = useRef({ ripe, evolve, busy: false });
  useEffect(() => { latest.current = { ripe, evolve, busy: !!evolving }; });
  useEffect(() => onEvolveCalled(id => {
    const one = latest.current.ripe.find(ripe => ripe.id === id);
    if (!one) return false;
    if (!latest.current.busy) { onPiece(null); latest.current.evolve(one); }
    return true;
  }), [onPiece]);
  useEffect(() => {
    tellEvolving(evolving?.id ?? null);
    return () => tellEvolving(null);
  }, [evolving]);

  const see = useCallback((id: string) => onPiece(id), [onPiece]);
  // What was being said when the reader went to look has been heard.
  useEffect(() => { if (piece) queueMicrotask(() => setNews(null)); }, [piece]);
  const egg = readyEgg(family.egg);
  /* One that is still short of words stands there too, to be looked after
     (Chi, 2026-12-31: 蛋也能照顧), unless she wears it. */
  const { known: cares } = useCare();
  const eggInCare = cares && !egg && !Object.values(outfit).includes(EGG_ID) ? family.egg : null;
  /* Gone up to for its small thing: with that in hand (HomeCare.tsx). */
  const [helping, setHelping] = useState<string | null>(null);
  return (
    <>
      {calm && !piece && worn.length > 0 && (
        <button type="button" className={styles.lookKey} onClick={() => onPiece(worn[0])}>{t.family.look}</button>
      )}
      <BesideHer beside={home.beside} resting={home.resting} ripe={home.ripe} shown={calm && !piece && !evolving} />
      <EggAtHome egg={egg} shown={calm && !piece} scene={scene} outfit={outfit} hatchlings={Object.keys(family.companions).filter(id => hatchlingItem(id)).length} />
      <EggInCare egg={eggInCare} shown={calm && !piece} scene={scene} />
      {cares && (
        <Suspense fallback={null}>
          <HomeCare beside={home.beside} resting={home.resting} scene={scene} shown={calm && !piece && !evolving && !arriving} onHelp={id => { setHelping(id); onPiece(id); }} />
        </Suspense>
      )}
      {piece && <PieceCloseUp piece={piece} helping={helping === piece} outfit={outfit} lend={lend} onGone={() => { setHelping(null); onPiece(null); }} onEvolve={callEvolution} />}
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
            from={evolving.from}
            to={evolving.stage}
            scene={scene}
            /* The studio is over the whole page and not yet playing: she is
               dressed in the new form now, out of sight, so it is there when
               the film lets go of her and nothing is built while it plays. */
            onCovered={async () => {
              coverForm(evolving.id, evolving.stage);
              await Promise.race([scene?.()?.catchUp?.(), new Promise(resolve => window.setTimeout(resolve, DRESS_PATIENCE))]);
            }}
            // Seen: its name has been said. Left before that, it is as it was, and can be tapped again.
            onSeen={() => heardNews(evolving)}
            onLeft={() => coverForm(evolving.id, null)}
            onHome={() => { arrivingRef.current = true; setArriving(evolving); }}
            onDone={played => {
              const id = evolving.id;
              setEvolving(null);
              // Come down through the gate, it greets as it lands (EvolutionArrival); else at once.
              if (played) { heardNews(evolving); if (!arrivingRef.current) scene?.()?.greetPiece?.(id); }
              else {
                // Said as a note instead: asked for, so watched now.
                setCouldNot(`${id}@${evolving.stage}`);
                heardNews(evolving);
                setNews(evolving);
              }
            }}
          />
        </Suspense>
      )}
      {arriving && (
        <Suspense fallback={null}>
          <EvolutionArrival
            key={`${arriving.id}@${arriving.stage}`}
            id={arriving.id}
            to={arriving.stage}
            scene={scene}
            onLanded={() => scene?.()?.greetPiece?.(arriving.id)}
            onGone={() => { arrivingRef.current = false; setArriving(null); }}
          />
        </Suspense>
      )}
    </>
  );
}
