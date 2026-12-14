"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import useTranslation from "@/hooks/i18n/useTranslation";
import useCosmicMode from "@/hooks/useCosmicMode";
import { fill } from "@/lib/i18n/format";
import { getInterfaceLanguageMeta } from "@/lib/languages";
import { shopItem } from "@/lib/shop/catalog";
import { littleName } from "@/lib/shop/companionCollection";
import { ELEMENT_ACCENT, elementOf, type PetElement } from "@/lib/shop/elements";
import { formName } from "@/lib/shop/formNames";
import { sayAsPet } from "@/lib/shop/petSpeech";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import type { Evolution, EvolutionCue } from "@/lib/yumi3d/evolution/studio";
import { changeSeconds, HOME_SECONDS, type EvolutionStage as Stage } from "@/lib/yumi3d/evolution/timeline";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

import styles from "./Family.module.css";

/* =========================================================
   One of Yumi's little ones evolves (Chi, 2026-12-13: 元素之繭 · 全螢幕攝影棚
   · 每次都播，越後面越盛大)

   The home's news that one has grown is played, the first time it is told,
   full screen in a seamless studio (lib/yumi3d/evolution/studio.ts): the old
   form breaks into grains, its element's matter wraps them, and they come
   down as the new form, which says its new name in its own voice and flies
   back onto Yumi as the studio fades. It can be skipped at any point.

   `onDone(false)` when it could not play (no WebGL, a form that would not
   build): the home tells the news as a note instead. Never under reduced
   motion: the home does not mount it then.
   ========================================================= */

type Part = "loading" | "change" | "name" | "home";

/** A phone or a slow machine: fewer grains, a lighter cocoon. */
const isLight = () =>
  typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || (navigator.hardwareConcurrency ?? 8) <= 4 || window.innerWidth < 700);

function soundFor(element: PetElement, cue: EvolutionCue, night: boolean, to: Stage) {
  const length = changeSeconds(to);
  switch (cue) {
    case "break": interfaceSounds.whirl(length * 0.3); break;
    case "churn":
      if (element === "fire" || element === "water") interfaceSounds.gust(length * 0.3);
      else if (element === "grass" || element === "wood") interfaceSounds.leaf(0.9);
      else if (element === "stone") interfaceSounds.stone(0.9);
      else interfaceSounds.scan();
      break;
    case "burst":
      if (element === "stone") interfaceSounds.quake();
      else if (element === "divine") interfaceSounds.warp();
      else if (element === "fire") interfaceSounds.gust(0.8);
      break;
    case "reveal": interfaceSounds.reward(); break;
    case "named": interfaceSounds.formed(night); break;
    default: break;
  }
}

export default function EvolutionStage({ id, from, to, scene, onStart, onDone, at }: {
  id: string;
  /** Once it is on the screen and playing. */
  onStart?: () => void;
  /** A review screen's still, seconds in. */
  at?: number;
  from: number;
  to: Stage;
  /** Her scene on the home, where the new form flies back to; none on a review screen. */
  scene?: () => YumiSceneHandle | null;
  onDone: (played: boolean) => void;
}) {
  const { t, language } = useTranslation();
  const copy = t.family;
  const night = useCosmicMode();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const studioRef = useRef<Evolution | null>(null);
  const [part, setPart] = useState<Part>("loading");
  const partRef = useRef<Part>("loading");
  const [flight, setFlight] = useState<CSSProperties | null>(null);
  // Drawn only on the client, after the page it is over has hydrated.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { queueMicrotask(() => setMounted(true)); }, []);
  const doneRef = useRef(onDone);
  const startRef = useRef(onStart);
  useEffect(() => { doneRef.current = onDone; startRef.current = onStart; });

  const element = elementOf(id) ?? "divine";
  const item = shopItem(id);
  const name = item ? littleName(item, language) : "";
  const newName = formName(id, to, language);
  const speech = getInterfaceLanguageMeta(language).speechTag;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!mounted || !canvas) return;
    let cancelled = false;
    let finished = false;
    const finish = (played: boolean) => {
      if (finished) return;
      finished = true;
      studioRef.current?.dispose();
      studioRef.current = null;
      doneRef.current(played);
    };
    const move = (next: Part) => {
      if (partRef.current === next) return;
      partRef.current = next;
      setPart(next);
    };
    const flyHome = () => {
      const studio = studioRef.current;
      const from = studio?.formPoint();
      const handle = scene?.();
      const home = handle?.mouthOf?.(id) ?? null;
      const to = home ? { x: home.hx, y: home.hy } : { x: window.innerWidth / 2, y: window.innerHeight * 0.72 };
      if (!from) return;
      setFlight({
        transformOrigin: `${from.x}px ${from.y}px`,
        transform: `translate3d(${to.x - from.x}px, ${to.y - from.y}px, 0) scale(0.1)`,
        opacity: 0,
        transition: `transform ${HOME_SECONDS}s cubic-bezier(0.55, 0, 0.2, 1), opacity ${HOME_SECONDS}s cubic-bezier(0.7, 0, 0.84, 0)`,
      });
    };

    void import("@/lib/yumi3d/evolution/studio").then(async ({ openEvolution }) => {
      if (cancelled) return;
      const studio = await openEvolution({
        canvas,
        id,
        from,
        to,
        night,
        light: isLight(),
        at,
        onMoment: m => {
          if (m.home > 0) {
            if (partRef.current !== "home") { move("home"); flyHome(); }
          } else if (m.name > 0) move("name");
        },
        onCue: cue => {
          soundFor(element, cue, night, to);
          if (cue === "named") sayAsPet(id, newName, speech, { call: true });
          if (cue === "done") finish(true);
        },
      }).catch(() => null);
      if (cancelled) { studio?.dispose(); return; }
      if (!studio) { finish(false); return; }
      studioRef.current = studio;
      move("change");
      studio.start();
      startRef.current?.();
    });
    const resize = () => studioRef.current?.resize();
    window.addEventListener("resize", resize);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", resize);
      studioRef.current?.dispose();
      studioRef.current = null;
    };
    // One evolution a mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  useEffect(() => { if (part === "change") skipRef.current?.focus({ preventScroll: true }); }, [part]);

  const skip = () => {
    if (partRef.current === "change") studioRef.current?.skip();
    else {
      studioRef.current?.dispose();
      studioRef.current = null;
      onDone(true);
    }
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") skip(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  if (!mounted) return null;
  const said = part === "name" || part === "home" ? fill(copy.evolved, { name, form: newName }) : fill(copy.evolving, { name });
  return createPortal(
    <div
      className={styles.evolution}
      role="dialog"
      aria-modal="true"
      aria-label={fill(copy.evolving, { name })}
      data-night={night ? "true" : undefined}
      data-part={part}
      data-element={element}
      style={{ "--element": ELEMENT_ACCENT[element] } as CSSProperties}
    >
      <div className={styles.evolutionBackdrop} aria-hidden="true" />
      <div className={styles.evolutionFlight} style={flight ?? undefined}>
        <canvas ref={canvasRef} className={styles.evolutionCanvas} aria-hidden="true" />
      </div>
      <p className={styles.evolutionCaption} role="status">
        <span className={styles.evolutionElement}>{copy.elements[element]}</span>
        <span>{fill(copy.evolving, { name })}</span>
      </p>
      <div className={styles.evolutionName} aria-hidden={part !== "name" && part !== "home"}>
        <span className={styles.evolutionStep}>{copy.elements[element]} · {copy.stages[to]}</span>
        <strong lang={language}>{newName}</strong>
        <span className="sr-only">{said}</span>
      </div>
      <button ref={skipRef} type="button" className={styles.evolutionSkip} onClick={skip}>{copy.skipEvolution}</button>
    </div>,
    document.body,
  );
}
