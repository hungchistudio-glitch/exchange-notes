"use client";

import { Hand } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";

import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useCosmicMode from "@/hooks/useCosmicMode";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { cjkSansFor } from "@/lib/fonts/cjkFaces";
import { previewWords } from "@/lib/shop/companionWords";
import { constellationOf } from "@/lib/shop/constellations";
import type { Move } from "@/lib/shop/petCare";
import { songWords } from "@/lib/shop/songWords";
import { petShowSound } from "@/lib/sound/interfaceSounds";
import type { ShowSight } from "@/lib/yumi3d/scene";
import { BEATS, TIMES, WAITS } from "@/lib/yumi3d/souls/shows";

import { MOVE_MARK } from "../moveMarks";
import { toneOf } from "./art";
import { cuesOf } from "./cues";
import { dusk, SCENES, stillSight, type Frame, type SongWord } from "./scenes";
import styles from "./PetShow.module.css";

/* =========================================================
   One of the bond's seven, played out (Chi, 2027-01-01: 1A 2A 3B 4A 5A 6A 7A)

   The scene moves the little one, Yumi and the camera (souls/shows.ts,
   souls/stage.ts); this is the light round it, drawn on two canvases, one
   behind the two of them (`behind`, a layer under her own canvas) and one
   before, its sounds, and the reader's finger on the two that wait for one:
   the hand to take, and the actor to catch out. Where everything is on the
   screen is asked of the scene every frame (`sight`), and the show is over
   when it has nothing more to say.

   While it plays the card is out of the way and one strip says what it is,
   what the reader may do (a key too, for a keyboard or a hand that cannot
   reach) and how to be done with it.

   For a reader who asked for no motion, and on a phone that draws no 3D, it
   is one picture of the moment that says it all, faded in and out.
   ========================================================= */

/** A picture that does not move is looked at so long, ms. */
const STILL_MS = 2_800;
/** The scene has this long to begin, and a stopped one to come to rest, ms. */
const BEGINS_MS = 1_500, ENDS_MS = 460;
/** As sharp as it is drawn: what is behind is soft anyway. */
const SHARP = { behind: 1.5, before: 2 } as const;
/** How much its hand comes up, from the turn of one shake to the next, before that counts as one: of half its height. */
const A_SHAKE = 0.05;

export default function PetShow({ move, pet, name, still, at, behind, sight, guide, onBeat, onEnd }: {
  move: Move;
  pet: string;
  name: string;
  /** One picture: no motion is wanted, or there is no scene to move. */
  still: boolean;
  /** Where the little one is on the screen, and half its size, where it does not move. */
  at: { x: number; y: number; r: number };
  behind: HTMLElement | null;
  sight: () => ShowSight | null;
  guide: (what: { lift?: number | null; end?: boolean }) => void;
  /** It sings a note, so loud; 0 when the song is over. */
  onBeat: (strength: number) => void;
  /** Over: seen to its end, or not. */
  onEnd: (whole: boolean) => void;
}) {
  const { t } = useTranslation();
  const copy = t.petCare;
  const night = useCosmicMode();
  const vocabulary = useOptionalVocabulary();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const [words] = useState<SongWord[]>(() => move === "sing" ? songWords(previewWords() ?? vocabulary?.items ?? [], learningLanguage, supportLanguage, BEATS) : []);
  const [asks, setAsks] = useState(false);
  const [ending, setEnding] = useState(false);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const now = useRef<ShowSight | null>(null);
  const tapped = useRef<{ x: number; y: number } | null>(null);
  const over = useRef(false);
  const latest = useRef({ sight, guide, onBeat, onEnd, night });
  useEffect(() => { latest.current = { sight, guide, onBeat, onEnd, night }; });

  const end = useCallback((whole: boolean) => {
    if (over.current) return;
    over.current = true;
    latest.current.onBeat(0);
    if (whole) { latest.current.onEnd(true); return; }
    // Stopped: it gets up, and the light goes, before the card is back.
    setEnding(true);
    latest.current.guide({ end: true });
    window.setTimeout(() => latest.current.onEnd(false), ENDS_MS);
  }, []);

  /* Its faces are fetched by the letters they hold, and a canvas asks for none by itself. */
  useEffect(() => {
    for (const { text, lang } of words) void document.fonts?.load?.(`700 18px "Noto Sans", ${cjkSansFor(text, lang)}`, text).catch(() => {});
  }, [words]);

  useEffect(() => {
    skipRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      end(false);
    };
    // Before the close-up's own, which would go a step further back.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [end]);

  useLayoutEffect(() => {
    const back = backRef.current, front = frontRef.current;
    const c = back?.getContext("2d") ?? null, d = front?.getContext("2d") ?? null;
    const tone = toneOf(pet), sign = constellationOf(pet), scene = SCENES[move], cues = still ? [] : cuesOf(move, pet);
    let W = 0, H = 0, wide = 1, sharp = 1;
    const measure = () => {
      W = window.innerWidth; H = window.innerHeight;
      const ratio = window.devicePixelRatio || 1;
      wide = Math.min(ratio, SHARP.behind); sharp = Math.min(ratio, SHARP.before);
      for (const [canvas, k] of [[back, wide], [front, sharp]] as const) if (canvas) { canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); }
    };
    const draw = (one: ShowSight, more: Pick<Frame, "held" | "took" | "shakes" | "caught">) => {
      if (!c || !d) return;
      // As big as it is: one that is long and low is measured across.
      const u = Math.max(0.55, Math.min(1.7, Math.max(one.h, one.w * 0.8) / 130));
      const f: Frame = { W, H, T: one.s + one.waited, s: one.s, sight: one, u, pet, tone, night: latest.current.night, dark: 0, still, words, sign, ...more };
      const veil = scene.veil?.(f) ?? 0;
      f.dark = f.night ? 1 : veil;
      c.setTransform(wide, 0, 0, wide, 0, 0);
      d.setTransform(sharp, 0, 0, sharp, 0, 0);
      c.clearRect(0, 0, W, H);
      d.clearRect(0, 0, W, H);
      dusk(c, f, veil);
      scene.behind(c, f);
      scene.before(d, f);
    };
    measure();
    window.addEventListener("resize", measure);

    if (still) {
      const one = stillSight(move, at.x, at.y, at.r), T = one.s + one.waited;
      const picture = () => draw(one, { held: move === "hand" ? 1 : 0, took: move === "hand" ? T - 0.45 : -1, shakes: [], caught: null });
      picture();
      window.addEventListener("resize", picture);
      // Once more, as its words' own faces are in.
      const again = window.setTimeout(picture, 350), done = window.setTimeout(() => end(true), STILL_MS);
      return () => { window.clearTimeout(again); window.clearTimeout(done); window.removeEventListener("resize", measure); window.removeEventListener("resize", picture); };
    }

    let frame = 0, last = performance.now(), held = 0, took = -1, heard = 0, sung = 0, asking = false, lowered = false;
    let caught: Frame["caught"] = null, turn = 0, way = 0;
    const shakes: number[] = [], began = last;
    const step = (time: number) => {
      const dt = Math.min(0.1, (time - last) / 1000);
      last = time;
      const one = latest.current.sight();
      if (!one) {
        if (now.current || time - began > BEGINS_MS) { end(!over.current && !!now.current); return; }
        frame = requestAnimationFrame(step);
        return;
      }
      now.current = one;
      const T = one.s + one.waited;
      if (!over.current) {
        for (; heard < cues.length && one.s >= cues[heard][0]; heard += 1) petShowSound(cues[heard][1], cues[heard][2]);
        if (move === "sing") for (; sung < BEATS && one.s >= TIMES.sing.from + sung * TIMES.sing.beat; sung += 1) latest.current.onBeat(sung % 2 ? 0.22 : 0.34);
        const wants = one.waiting && one.touchedAt < 0;
        if (wants !== asking) { asking = wants; setAsks(wants); }
      }
      if (move === "hand") {
        const inHand = one.touchedAt >= 0 && (one.waiting || one.s < TIMES.hand.down);
        held += ((inHand ? 1 : 0) - held) * (1 - Math.exp(-dt * 9));
        if (one.touchedAt >= 0 && took < 0) {
          took = T;
          petShowSound("bell", 880);
          petShowSound("bell", 1320);
          turn = one.hand?.y ?? 0;
        }
        // Up and down it goes: each turn of it is a shake.
        if (inHand && one.hand) {
          const gone = one.hand.y - turn, far = one.h * A_SHAKE + 3;
          if (way === 0 ? Math.abs(gone) > far : gone * way < 0 && Math.abs(gone) > far) {
            if (way !== 0) { shakes.push(T); petShowSound("tick"); }
            way = Math.sign(gone);
            turn = one.hand.y;
          } else if (gone * way > 0) turn = one.hand.y;
        }
        if (!lowered && took >= 0 && one.s >= TIMES.hand.lowered) { lowered = true; if (!over.current) petShowSound("bell", 1175); }
      }
      if (move === "doze" && !caught && one.touchedAt >= 0) caught = { ...(tapped.current ?? one.head), at: T };
      draw(one, { held, took, shakes, caught });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", measure); };
    // One show from its beginning to its end: a new one is a new PetShow (its key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ------------------------------------------------ the reader's finger
  const finger = useRef<{ id: number; y: number } | null>(null);
  /** Near enough to what it holds out, or to the whole of it where it only wants a touch. */
  const near = (x: number, y: number) => {
    const one = now.current;
    if (!one) return false;
    if (move === "hand") { const hand = one.hand ?? one.now; return Math.hypot(x - hand.x, y - hand.y) < Math.max(88, one.h * 0.75) || Math.hypot(x - one.now.x, y - one.now.y) < Math.max(one.w, one.h); }
    return Math.hypot(x - one.now.x, y - one.now.y) < Math.max(80, one.w * 1.15, one.h * 1.15) || Math.hypot(x - one.head.x, y - one.head.y) < one.head.r * 1.5;
  };
  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (finger.current || event.button !== 0 || still || !(move in WAITS) || !near(event.clientX, event.clientY)) return;
    if (move === "doze") { if (now.current?.waiting) { tapped.current = { x: event.clientX, y: event.clientY }; guide({ lift: 0 }); guide({ lift: null }); } return; }
    finger.current = { id: event.pointerId, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    guide({ lift: 0 });
  };
  const moved = (event: ReactPointerEvent<HTMLDivElement>) => {
    const held = finger.current;
    if (!held || held.id !== event.pointerId) return;
    guide({ lift: (held.y - event.clientY) / Math.max(30, (now.current?.h ?? 120) * 0.35) });
  };
  const up = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (finger.current?.id !== event.pointerId) return;
    finger.current = null;
    guide({ lift: null });
  };
  /* The same with no finger on it: the hand is taken and shaken twice. */
  const shaking = useRef<number[]>([]);
  useEffect(() => { const timers = shaking; return () => { for (const timer of timers.current.splice(0)) window.clearTimeout(timer); }; }, []);
  const byKey = () => {
    guide({ lift: 0 });
    if (move === "doze") { guide({ lift: null }); skipRef.current?.focus({ preventScroll: true }); return; }
    [0.8, -0.6, 0.8, -0.5, null].forEach((lift, i) => shaking.current.push(window.setTimeout(() => latest.current.guide({ lift }), 160 + i * 190)));
    skipRef.current?.focus({ preventScroll: true });
  };

  const Mark = MOVE_MARK[move], hint = move === "hand" ? copy.showHand : move === "doze" ? copy.showDoze : null;
  return (
    <>
      {behind && createPortal(<canvas ref={backRef} className={styles.light} data-ending={ending || undefined} data-still={still || undefined} />, behind)}
      <canvas ref={frontRef} className={styles.light} data-ending={ending || undefined} data-still={still || undefined} aria-hidden="true" />
      <div className={styles.touch} data-waits={asks || undefined} onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up} />
      <div className={styles.strip} data-pet-show={move} data-ending={ending || undefined} role="group" aria-label={`${name} · ${copy.moves[move]}`}>
        <Mark size={18} strokeWidth={2} aria-hidden="true" />
        {asks && hint
          ? <button type="button" className={styles.hint} onClick={byKey}><Hand size={16} strokeWidth={2} aria-hidden="true" />{hint}</button>
          : <span className={styles.what} role="status">{copy.moves[move]}</span>}
        <button ref={skipRef} type="button" className={styles.skip} onClick={() => end(false)}>{copy.showSkip}</button>
      </div>
    </>
  );
}
