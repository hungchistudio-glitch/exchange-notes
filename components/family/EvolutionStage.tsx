"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import useTranslation from "@/hooks/i18n/useTranslation";
import useCosmicMode from "@/hooks/useCosmicMode";
import { fill } from "@/lib/i18n/format";
import { getInterfaceLanguageMeta } from "@/lib/languages";
import { shopItem } from "@/lib/shop/catalog";
import { ELEMENT_ACCENT, elementOf, type PetElement } from "@/lib/shop/elements";
import { formName } from "@/lib/shop/formNames";
import { useCalled } from "@/lib/shop/petCare";
import { sayAsPet } from "@/lib/shop/petSpeech";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { glyphPath, seedsOf } from "@/lib/yumi3d/evolution/glyphs";
import type { Evolution, EvolutionCue } from "@/lib/yumi3d/evolution/studio";
import { changeSeconds, HOME_SECONDS, type EvolutionStage as Stage } from "@/lib/yumi3d/evolution/timeline";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

import { gatePoint } from "./evolutionGate";
import styles from "./Family.module.css";

/* =========================================================
   One of Yumi's little ones evolves (Chi, 2026-12-13: 元素之繭 · 全螢幕攝影棚
   · 每次都播，越後面越盛大)

   One that is ready to evolve, tapped on the home (HomeFamily.tsx), does it
   full screen in a seamless studio (lib/yumi3d/evolution/studio.ts): the old
   form breaks into grains, its element's matter wraps them, and they come
   down as the new form, which says its new name in its own voice and flies
   back onto Yumi as the studio fades. It can be skipped at any point.

   `onDone(false)` when it could not play (no WebGL, a form that would not
   build): the home tells the news as a note instead. Never under reduced
   motion: the home does not mount it then.

   The home is dressed in the new form once the studio hides it and before
   anything plays (`onCovered`), and is not drawn at all while it does
   (`setCovered`): a phone has the film alone to draw.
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
    case "lock": interfaceSounds.lock(); break;
    case "reveal": interfaceSounds.reward(); break;
    case "named": interfaceSounds.formed(night); break;
    default: break;
  }
}

/** The backdrop's own way in (Family.module.css, evolution-light): whole after this. */
const COVERED_AFTER = 720;
/** Long enough for a home at rest (every other frame) to have drawn it. */
const UNDER_COVER = 70;

/**
 * Its new name decoded out of the old script (Chi, 2026-12-19: 古文字編譯):
 * each character is first two glyphs of the script the studio's cocoon was
 * compiled from (lib/yumi3d/evolution/glyphs.ts), one after the other, then
 * itself, left to right. The words are the name's own, so it wraps and
 * reads as it did; the glyphs are pictures over them.
 */
function CompiledName({ text, salt }: { text: string; salt: number }) {
  const first = seedsOf(text, salt);
  const second = seedsOf(text, salt + 1);
  return (
    <>
      {Array.from(text).map((char, i) =>
        /\s/.test(char) ? char : (
          <span key={i} className={styles.compiled} style={{ "--i": i } as CSSProperties}>
            <span className={styles.compiledChar}>{char}</span>
            <svg className={styles.compiledGlyph} viewBox="0 0 10 10" aria-hidden="true"><path d={glyphPath(first[i])} /></svg>
            <svg className={styles.compiledGlyph} data-second="" viewBox="0 0 10 10" aria-hidden="true"><path d={glyphPath(second[i])} /></svg>
          </span>
        ),
      )}
    </>
  );
}

export default function EvolutionStage({ id, from, to, scene, onCovered, onSeen, onLeft, onHome, onDone, at }: {
  id: string;
  /** It is flying home: up into the gate over its place (EvolutionArrival), which opens now. */
  onHome?: () => void;
  /** The page is out of sight and the film has not begun: what has to be changed behind it. Waited for. */
  onCovered?: () => Promise<unknown>;
  /** Its new name has been said. */
  onSeen?: () => void;
  /** Gone before that, by a page turned. */
  onLeft?: () => void;
  /** A review screen's still, seconds in. */
  at?: number;
  from: number;
  to: Stage;
  /** Her scene on the home, where the new form flies back to; none on a review screen. */
  scene?: () => YumiSceneHandle | null;
  onDone: (played: boolean) => void;
}) {
  const { t, language } = useTranslation();
  const called = useCalled();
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
  const calls = useRef({ onCovered, onSeen, onLeft, onHome, onDone });
  useEffect(() => { calls.current = { onCovered, onSeen, onLeft, onHome, onDone }; });
  const seenRef = useRef(false);

  const element = elementOf(id) ?? "divine";
  const item = shopItem(id);
  const name = item ? called(item, language) : "";
  const newName = formName(id, to, language);
  const { speechTag: speech, htmlLang } = getInterfaceLanguageMeta(language);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!mounted || !canvas) return;
    let cancelled = false;
    let finished = false;
    const opened = performance.now();
    const finish = (played: boolean) => {
      if (finished) return;
      finished = true;
      seenRef.current = true;
      scene?.()?.setCovered?.(false);
      studioRef.current?.dispose();
      studioRef.current = null;
      calls.current.onDone(played);
    };
    const move = (next: Part) => {
      if (partRef.current === next) return;
      partRef.current = next;
      setPart(next);
      if (next === "name" && !seenRef.current) {
        seenRef.current = true;
        calls.current.onSeen?.();
      }
    };
    const flyHome = () => {
      calls.current.onHome?.();
      const studio = studioRef.current;
      const from = studio?.formPoint();
      const handle = scene?.();
      const home = handle?.mouthOf?.(id) ?? null;
      // Up into the gate that opens over its place (gatePoint), and down from it in light.
      const to = gatePoint(home);
      if (!from) return;
      setFlight({
        transformOrigin: `${from.x}px ${from.y}px`,
        transform: `translate3d(${to.x - from.x}px, ${to.y - from.y}px, 0) scale(0.1)`,
        opacity: 0,
        transition: `transform ${HOME_SECONDS}s cubic-bezier(0.55, 0, 0.2, 1), opacity ${HOME_SECONDS}s cubic-bezier(0.7, 0, 0.84, 0)`,
      });
    };

    /* The backdrop and its element's light on the screen before anything is
       built: the studio's setup ran in the same task as the tap, so the
       page stood still most of a second and only then went dark (the
       2026-12-19 check). The light then breathes on the compositor while
       the studio is made. A hidden tab has no frames: a timer instead. */
    const painted = new Promise<void>(resolve => {
      const late = window.setTimeout(resolve, 160);
      requestAnimationFrame(() => window.setTimeout(() => { window.clearTimeout(late); resolve(); }, 0));
    });
    void painted.then(() => import("@/lib/yumi3d/evolution/studio")).then(async ({ openEvolution }) => {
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
            if (partRef.current !== "home") { scene?.()?.setCovered?.(false); move("home"); flyHome(); }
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
      await new Promise(resolve => window.setTimeout(resolve, Math.max(0, COVERED_AFTER - (performance.now() - opened))));
      if (cancelled) return;
      scene?.()?.setCovered?.(true);
      // Behind the light: the page changed, and everything the film draws drawn once (warm.ts).
      await calls.current.onCovered?.().catch(() => undefined);
      // After the studio's, not beside them: they are the same materials, and the driver then knows them.
      await studio.warmed;
      if (cancelled) return;
      // Her new one drawn a few times under the cover, or it holds the page up as it flies home to her.
      await scene?.()?.drawAhead?.().catch(() => undefined);
      if (cancelled) return;
      scene?.()?.setCovered?.(false);
      await new Promise(resolve => window.setTimeout(resolve, UNDER_COVER));
      if (cancelled) return;
      scene?.()?.setCovered?.(true);
      move("change");
      studio.start();
    });
    const resize = () => studioRef.current?.resize();
    window.addEventListener("resize", resize);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", resize);
      scene?.()?.setCovered?.(false);
      studioRef.current?.dispose();
      studioRef.current = null;
      if (!seenRef.current) calls.current.onLeft?.();
    };
    // One evolution a mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  useEffect(() => { if (part === "change") skipRef.current?.focus({ preventScroll: true }); }, [part]);

  const skip = () => {
    if (partRef.current === "change") { studioRef.current?.skip(); return; }
    // Or before it has begun: it is in its new form without the film.
    seenRef.current = true;
    scene?.()?.setCovered?.(false);
    studioRef.current?.dispose();
    studioRef.current = null;
    onDone(true);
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
      // Whole over the page: what is under it stops drawing (coveredWhole, lib/yumi3d/prepareWhenIdle.ts).
      data-covers-all={part === "change" || part === "name" ? "" : undefined}
      style={{ "--element": ELEMENT_ACCENT[element] } as CSSProperties}
    >
      <div className={styles.evolutionBackdrop} aria-hidden="true" />
      {/* Its element's light gathering while the studio opens: never an empty screen (the 2026-12-17 audit). */}
      <div className={styles.evolutionGather} aria-hidden="true" />
      <div className={styles.evolutionFlight} style={flight ?? undefined}>
        <canvas ref={canvasRef} className={styles.evolutionCanvas} aria-hidden="true" />
      </div>
      <p className={styles.evolutionCaption} role="status">
        <span className={styles.evolutionElement}>{copy.elements[element]}</span>
        <span>{fill(copy.evolving, { name })}</span>
      </p>
      <div className={styles.evolutionName} aria-hidden={part !== "name" && part !== "home"}>
        <span className={styles.evolutionStep}>{copy.elements[element]} · {copy.stages[to]}</span>
        <strong lang={htmlLang}>{part === "name" || part === "home" ? <CompiledName text={newName} salt={to} /> : newName}</strong>
        <span className="sr-only">{said}</span>
      </div>
      <button ref={skipRef} type="button" className={styles.evolutionSkip} onClick={skip}>{copy.skipEvolution}</button>
    </div>,
    document.body,
  );
}
