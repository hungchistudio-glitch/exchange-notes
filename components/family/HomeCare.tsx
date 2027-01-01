"use client";

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";

import OverlayPortal from "@/components/foundation/overlays/OverlayPortal";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useReducedMotion from "@/hooks/useReducedMotion";
import { homeAgain, MISSED_DAYS } from "@/lib/home/lastHome";
import { fill } from "@/lib/i18n/format";
import { keepCarePictures } from "@/lib/shop/carePictures";
import { shopItem } from "@/lib/shop/catalog";
import { sentence } from "@/lib/shop/companionCollection";
import { useFamily } from "@/lib/shop/family";
import { careOf, movesOf, today, useCalled, useCare, type Move } from "@/lib/shop/petCare";
import { chooseDayThing, SITUATION, useDayThing } from "@/lib/shop/petSituations";
import { petVoice } from "@/lib/shop/petVoices";
import { collectPost } from "@/lib/shop/postcardPost";
import { petCall } from "@/lib/sound/interfaceSounds";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";
import { soulWorld } from "@/lib/yumi3d/souls/world";

import PostcardNote from "./PostcardNote";
import { throwHearts } from "./usePetting";
import care from "./PetCare.module.css";

/* =========================================================
   Looking after them, on a home (Chi, 2026-12-31)

   - 今天的小狀況: one of those beside her has a small thing today
     (lib/shop/petSituations.ts). It shows it, shivering or hiccupping, and
     over its head is the thing that would help. A tap goes up to it with that
     in hand. No note, and nothing said about it if it is left alone.
   - 好幾天沒來: they run up to whoever has been away two days or more
     (lib/home/lastHome.ts), with hearts, one after another.
   - 默契: what they have learned they do by themselves now and then.
   - 明信片: once a day, whoever was out is back (lib/shop/postcardPost.ts).

   Nothing here until the account has somewhere to keep it (petCare.ts).
   ========================================================= */

const PostcardBook = lazy(() => import("./PostcardBook"));

/** What they do unasked, when nobody is touching anything; the night watch only at night, the song never. */
const ALONE: readonly Move[] = ["spin", "flip", "doze", "watch"];
const FIRST_AFTER = 24_000, AGAIN_AFTER = 42_000, AND_UP_TO = 30_000;
/** The home has drawn itself and the reader is looking, ms. */
const SETTLED = 1_100;
/** How long whoever runs up is waited for, and how often it is looked at, ms: a slow phone takes its time to dress her. */
const WAITED_FOR = 20_000, LOOKED_AT_EVERY = 250;
/** To be seen beside her; a scene that cannot say has it there. */
const seen = (handle: YumiSceneHandle | null | undefined, id: string) => !!handle && handle.pieceDrawn?.(id) !== false;

export default function HomeCare({ beside, resting, scene, shown, onHelp }: {
  beside: readonly string[];
  resting: readonly string[];
  scene?: () => YumiSceneHandle | null;
  /** The home is at rest and nothing is up close. */
  shown: boolean;
  /** Up to this one, with a hand for its small thing. */
  onHelp: (id: string) => void;
}) {
  const { t, language } = useTranslation();
  const { learningLanguage } = useDisplayLanguages();
  const reducedMotion = useReducedMotion();
  const keeps = useCare(), family = useFamily(), called = useCalled(), thing = useDayThing();
  const [reading, setReading] = useState<string | null>(null);
  const heartsRef = useRef<HTMLDivElement>(null);
  const thoughtRef = useRef<HTMLButtonElement>(null);
  const names = beside.join();
  // Whose card can hold it: one the account does not say the days of has nothing but a name there.
  const theirs = beside.filter(id => family.companions[id]).join();
  const { known } = keeps;

  /* The day's small thing. */
  useEffect(() => {
    if (!known || !shown || !theirs) return;
    const timer = window.setTimeout(() => {
      const { rain, snow } = soulWorld();
      chooseDayThing(theirs.split(","), { hour: new Date().getHours(), rain, snow });
      keepCarePictures();
    }, SETTLED);
    return () => window.clearTimeout(timer);
  }, [known, shown, theirs]);
  const day = today();
  const waiting = known && thing && thing.day === day && beside.includes(thing.id) && family.companions[thing.id] && careOf(keeps, thing.id).helped !== day ? thing : null;
  const who = waiting?.id ?? "", mood = waiting ? SITUATION[waiting.kind].mood : undefined;
  useEffect(() => {
    scene?.()?.setMoods?.(who && mood ? { [who]: mood } : {});
    return () => { scene?.()?.setMoods?.({}); };
    // Dressed again, the one it was is another: told anew with who is beside her.
  }, [who, mood, scene, names]);

  /* Over its head, wherever the scene has it this frame: a third of the
     frames are enough for a thing that floats. */
  useEffect(() => {
    const one = thoughtRef.current;
    if (!one || !who || !shown) return;
    let frame = 0, count = 0, was = "", side: -1 | 1 | 0 = 0;
    const others = names.split(",").filter(id => id !== who);
    const follow = () => {
      frame = requestAnimationFrame(follow);
      count += 1;
      if (count % 2) return;
      const handle = scene?.(), head = seen(handle, who) ? handle?.mouthOf?.(who) : null;
      const inSight = !!head && head.r > 4 && head.hy > 70 && head.hy < window.innerHeight - 90;
      if (!inSight) { if (was) { was = ""; one.style.visibility = "hidden"; } return; }
      const at = (to: -1 | 1) => Math.max(8, Math.min(window.innerWidth - 54, to < 0 ? head.hx - head.r * 0.7 - 46 : head.hx + head.r * 0.7));
      const y = Math.max(64, head.hy - head.r * 1.25 - 46);
      /* On the side away from Yumi: between the two it was over her eye. But
         not over one of the others: then on the other side, if there is more
         room there. Settled once, so that it never hops about. */
      if (!side) {
        const away = head.hx < window.innerWidth / 2 ? -1 : 1;
        const near = others.flatMap(id => { const one = seen(handle, id) ? handle?.mouthOf?.(id) : null; return one ? [one] : []; });
        const room = (to: -1 | 1) => Math.min(60, ...near.map(one => Math.hypot(at(to) + 23 - one.hx, y + 23 - one.hy) - one.r * 1.3 - 23));
        side = room(away) < 0 && room(away === -1 ? 1 : -1) > room(away) ? (away === -1 ? 1 : -1) : away;
      }
      const left = side < 0, x = at(side);
      const now = `${x.toFixed(1)},${y.toFixed(1)},${left}`;
      if (now === was) return;
      was = now;
      one.dataset.side = left ? "left" : "right";
      one.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      one.style.visibility = "visible";
    };
    follow();
    return () => { cancelAnimationFrame(frame); one.style.visibility = "hidden"; };
  }, [who, shown, scene, names]);

  /* Days away: they run up, one after another. */
  const greeted = useRef(false);
  useEffect(() => {
    if (!shown || greeted.current || !names) return;
    const timers: number[] = [], all = names.split(",");
    const until = performance.now() + WAITED_FOR;
    const run = () => {
      // Not before they are there to be seen: the hearts came up round nobody.
      if (!all.every(id => seen(scene?.(), id)) && performance.now() < until) { timers.push(window.setTimeout(run, LOOKED_AT_EVERY)); return; }
      greeted.current = true;
      if (homeAgain() < MISSED_DAYS) return;
      all.filter(id => seen(scene?.(), id)).forEach((id, i) => {
        scene?.()?.performPiece?.(id, "leap", i * 0.28);
        timers.push(window.setTimeout(() => {
          const voice = petVoice(id);
          if (voice) petCall(voice.call);
          const head = scene?.()?.mouthOf?.(id);
          if (head) throwHearts(heartsRef.current, head.hx, head.hy - head.r, Math.max(16, head.r), reducedMotion);
        }, 640 + i * 280));
      });
    };
    timers.push(window.setTimeout(run, SETTLED));
    return () => { for (const timer of timers) window.clearTimeout(timer); };
  }, [shown, names, scene, reducedMotion]);

  /* What they have learned, unasked. */
  const able = useMemo(() => (known ? names.split(",").filter(Boolean).flatMap(id => movesOf(careOf(keeps, id).bond).filter(move => ALONE.includes(move)).map(move => ({ id, move }))) : []), [known, names, keeps]);
  useEffect(() => {
    if (!shown || reducedMotion || !able.length) return;
    let timer = 0;
    const next = (after: number) => {
      timer = window.setTimeout(() => {
        const { hour } = soulWorld(), night = hour >= 20 || hour < 6;
        // A shivering one is not asked to dance.
        const now = able.filter(one => one.id !== who && (one.move !== "watch" || night));
        const one = now[Math.floor(Math.random() * now.length)];
        if (one && document.visibilityState === "visible") scene?.()?.performPiece?.(one.id, one.move);
        next(AGAIN_AFTER + Math.random() * AND_UP_TO);
      }, after);
    };
    next(FIRST_AFTER);
    return () => window.clearTimeout(timer);
  }, [shown, reducedMotion, able, who, scene]);

  /* The post, once a day. */
  const house = useRef({ beside, resting, family });
  useEffect(() => { house.current = { beside, resting, family }; });
  useEffect(() => {
    if (!known || !shown) return;
    const timer = window.setTimeout(() => {
      const { beside, resting, family } = house.current;
      void collectPost({ beside, resting, since: id => family.companions[id]?.since, learning: learningLanguage });
    }, SETTLED * 2);
    return () => window.clearTimeout(timer);
  }, [known, shown, learningLanguage]);

  if (!known) return null;
  const item = waiting && shopItem(waiting.id);
  return (
    <>
      <OverlayPortal>
        <div ref={heartsRef} className={`${care.leapHearts} ${care.hearts}`} aria-hidden="true" />
        {waiting && item && shown && (
          <button
            ref={thoughtRef}
            type="button"
            className={care.thought}
            data-yumi-protected=""
            data-no-hover=""
            data-thought={waiting.kind}
            aria-label={sentence(fill("{name} · {line}", { name: called(item, language), line: t.petCare.situations[waiting.kind].is }))}
            onClick={() => onHelp(waiting.id)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/pet-care/${SITUATION[waiting.kind].tool}.webp`} alt="" draggable={false} decoding="async" />
          </button>
        )}
      </OverlayPortal>
      <PostcardNote shown={shown && !reading} onRead={setReading} />
      {reading && (
        <Suspense fallback={null}>
          <PostcardBook from={reading} onClose={() => setReading(null)} onCloser={id => { scene?.()?.performPiece?.(id, "hop"); }} />
        </Suspense>
      )}
    </>
  );
}
