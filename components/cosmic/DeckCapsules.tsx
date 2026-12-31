"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import useCapsuleQuestion, { type AskCapsule, type SaveAnswer } from "@/components/pet/useCapsuleQuestion";
import CookieTray from "@/components/vocabulary/pet/CookieTray";
import useTranslation from "@/hooks/i18n/useTranslation";
import useCapsules from "@/hooks/pet/useCapsules";
import useFeedPersistence from "@/hooks/pet/useFeedPersistence";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { standsFor, type Box, type HerStage, type Stand } from "@/lib/cosmic/coresRound";
import { announceHomeMoment } from "@/lib/home/homeMoments";
import { getOrCreatePetState } from "@/lib/pet/repository";
import type { PetState } from "@/lib/pet/types";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import type { VocabularyItem } from "@/lib/types/app";

import styles from "./DeckCapsules.module.css";

/* =========================================================
   Feeding her on the bridge (Chi, 2026-12-30: 餵食就是複習, 一般版和星際版
   都做)

   Cosmic's Home had nothing to give her: the learning cores were in the
   library only. Up to three of them stand on her orbit now, the words the
   day asks for first, and each is given to her as everywhere: dragged onto
   her or tapped, asked at her mouth, eaten when it is remembered
   (components/pet/useCapsuleQuestion.tsx).

   Where they stand is lib/cosmic/coresRound.ts, asked again twice a second:
   an egg comes, a little one grows, the tour's card opens, and a core that is
   in the way moves over. They step aside for the six rooms and while the
   console is at work. It is fetched once there is a word to feed her
   (CommandDeck).
   ========================================================= */

/** How many stand round her: the stage is half as tall as Standard's sky. */
const CORES = 3;
const LOOK_AGAIN_MS = 500;
/** Sooner while she has not said where she is. */
const LOOK_SOON_MS = 60;

/** The words she is fed, and where an answer goes. */
export type DeckLibrary = {
  items: readonly VocabularyItem[];
  updateItem: (item: VocabularyItem) => void;
  /** A review screen's own; the app's is the database's. */
  save?: SaveAnswer;
};

/** What stands or lies over the stage and may not be covered, in its own px. */
function thingsOn(stage: HTMLElement): Box[] {
  const { left, top, right, bottom } = stage.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement>("[data-yumi-protected]")].flatMap((thing) => {
    const box = thing.getBoundingClientRect();
    if (!box.width || box.right < left || box.left > right || box.bottom < top || box.top > bottom) return [];
    const { opacity, visibility } = getComputedStyle(thing);
    if (opacity === "0" || visibility === "hidden") return [];
    return [{ left: box.left - left, top: box.top - top, right: box.right - left, bottom: box.bottom - top }];
  });
}

const alike = (a: readonly (Stand | null)[], b: readonly (Stand | null)[]) =>
  a.length === b.length && a.every((one, nth) => one?.deg === b[nth]?.deg && Math.abs((one?.x ?? 0) - (b[nth]?.x ?? 0)) < 1 && Math.abs((one?.y ?? 0) - (b[nth]?.y ?? 0)) < 1);

export default function DeckCapsules({ library, stageRef, stageNow, aside }: {
  library: DeckLibrary;
  /** The stage she stands on, which hears where her eye is to go (CosmicHomeYumi listens on it). */
  stageRef: RefObject<HTMLElement | null>;
  /** Who is on it, and where; null while she is being turned. */
  stageNow: RefObject<(() => HerStage | null) | null>;
  /** The six rooms are out, or the console is at work. */
  aside: boolean;
}) {
  const { t } = useTranslation();
  const { items, updateItem, save } = library;
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const cookies = useCapsules(items, { places: CORES, learningLanguage, supportLanguage }).slice(0, CORES);
  const { ask, question } = useCapsuleQuestion({ items, updateItem, save });

  const zoneRef = useRef<HTMLDivElement>(null);
  const mouthRef = useRef<HTMLSpanElement>(null);

  const say = useCallback((what: "gaze" | "bite", detail: { x: number; y: number } | null = null) => {
    stageRef.current?.dispatchEvent(new CustomEvent(`yumi-cookie-${what}`, { detail }));
  }, [stageRef]);

  /* Her row, read once she is given something: she can be fed before it has
     come (useFeedPersistence), and most visits feed her nothing. */
  const [petState, setPetState] = useState<PetState | null>(null);
  const feed = useFeedPersistence(petState, setPetState);
  const reading = useRef(false);
  const readHerRow = () => {
    // A review screen's answers are kept nowhere, and what she ate there neither.
    if (reading.current || save) return;
    reading.current = true;
    void (async () => {
      const supabase = createClient();
      const user = await getSessionUser(supabase);
      if (user) setPetState(await getOrCreatePetState(supabase, user.id));
    })().catch(() => { reading.current = false; });
  };

  const askHer: AskCapsule = (cookie, done, mouth) => {
    readHerRow();
    ask(cookie, (eaten) => {
      if (eaten) say("bite");
      done(eaten);
    }, mouth);
  };

  /* Where they stand. Not while one is in the hand or at her mouth: its place
     is where it goes back to. */
  const [stands, setStands] = useState<readonly (Stand | null)[]>([]);
  const away = useRef(false);
  useEffect(() => {
    if (aside) return;
    let timer = 0;
    const look = () => {
      const stage = stageRef.current, now = stageNow.current?.();
      timer = window.setTimeout(look, stage && now ? LOOK_AGAIN_MS : LOOK_SOON_MS);
      if (!stage || !now || away.current || document.hidden) return;
      const things = thingsOn(stage);
      setStands((before) => {
        const next = standsFor({ ...now, things }, CORES, before);
        return alike(before, next) ? before : next;
      });
    };
    look();
    return () => window.clearTimeout(timer);
  }, [stageRef, stageNow, aside]);

  return (
    <>
      <div className={styles.cores} data-arrive="text" data-deck-capsules="" data-aside={aside ? "" : undefined} inert={aside}>
        {/* Her pull, and her mouth: measured, not seen. */}
        <div ref={zoneRef} className={styles.zone} aria-hidden="true" />
        <span ref={mouthRef} className={styles.mouth} aria-hidden="true" />
        <CookieTray
          cosmic
          cookies={cookies}
          places={stands}
          maxVisible={CORES}
          expandable={false}
          hideHint
          yumiZoneRef={zoneRef}
          feedTargetRef={mouthRef}
          copy={t.vocabulary.mascot}
          ask={askHer}
          onFeed={(cookie) => {
            feed(cookie);
            announceHomeMoment("word-fed");
          }}
          onDragPoint={(point) => {
            away.current = point !== null;
            say("gaze", point);
          }}
        />
      </div>
      {question}
    </>
  );
}
