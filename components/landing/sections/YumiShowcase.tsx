"use client";

import { Check, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ListenButton, Said, speechTagFor, useSpeaker } from "@/components/landing/listen";
import Yumi3DFigure from "@/components/yumi3d/Yumi3DFigure";
import type { TranslationDictionary } from "@/lib/i18n/types";

import styles from "./LandingSections.module.css";

type YumiCopy = TranslationDictionary["landing"]["yumi"];
type Phase = "idle" | "recall" | "answer" | "again" | "gotIt";

/* The words she keeps for you, circling her: the one feeling, in the
   app's seven languages (Chi, 2026-12-01: 字詞衛星環繞). */
const ORBIT: Array<[string, string]> = [
  ["苦樂參半", "zh-Hant"],
  ["bittersweet", "en"],
  ["ほろ苦い", "ja"],
  ["agridulce", "es"],
  ["달콤씁쓸", "ko"],
  ["doux-amer", "fr"],
  ["dolceamaro", "it"],
];

/*
 * Yumi, and the one thing she does that this page can show for real.
 *
 * She notices what you kept and brings it back when it is ready: the chip
 * under her message is that word (the same one the note kept and the
 * exchange passed on). Open it and she looks down at it; remember it and
 * she reaches for it, the way she takes a cookie in the app; and the line
 * under it says what the app's scheduler would do next. She can still be
 * turned and her eye pulled, as anywhere — the hint says so, because
 * nothing on her says it.
 */
export default function YumiShowcase({
  copy,
  interfaceLang,
}: {
  copy: YumiCopy;
  interfaceLang: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [reachKey, setReachKey] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const orbitRef = useRef<HTMLDivElement>(null);
  const burst = useRef(0);
  const [look, setLook] = useState<{ x: number; y: number } | null>(null);
  const speaker = useSpeaker();
  const speech = speechTagFor(copy.reviewLang);

  /* Alive (Chi, 2026-12-01): her eye follows the pointer anywhere in her
     section, and her words circle her, nearer ones in front of her. */
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const orbit = orbitRef.current;
    const section = root?.closest<HTMLElement>("[data-life-section]") ?? root;
    if (!root || !stage || !orbit || !section || typeof IntersectionObserver !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let pending: { x: number; y: number } | null = null;
    let lookFrame = 0;
    const onMove = (event: PointerEvent) => {
      // Her own drags and pulls are hers to answer.
      if (stage.contains(event.target as Node)) return;
      const box = stage.getBoundingClientRect();
      const x = (event.clientX - (box.left + box.width / 2)) / 420;
      const y = (event.clientY - (box.top + box.height / 2)) / 320;
      pending = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
      if (!lookFrame) {
        lookFrame = requestAnimationFrame(() => {
          lookFrame = 0;
          setLook(pending);
        });
      }
    };
    const onLeave = () => setLook(null);
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);

    const words = Array.from(orbit.children) as HTMLElement[];
    let frame = 0;
    let inView = false;
    const begun = performance.now();
    const spin = (now: number) => {
      frame = 0;
      const t = (now - begun) / 1000;
      const box = stage.getBoundingClientRect();
      const since = (now - burst.current) / 700;
      const swell = burst.current && since < 1 ? 1 + 0.55 * Math.sin(Math.PI * since) : 1;
      // Wide round her, but inside the card, whatever its width.
      const rx = Math.min(box.width * 0.78, root.clientWidth * 0.36) * swell;
      const ry = box.width * 0.2 * swell;
      words.forEach((word, i) => {
        const a = t * 0.38 + (i / words.length) * Math.PI * 2;
        const z = Math.sin(a);
        const x = Math.cos(a) * rx;
        const y = z * ry - box.height * 0.06;
        const scale = 0.78 + 0.22 * (z * 0.5 + 0.5);
        word.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`;
        word.style.opacity = (0.35 + 0.65 * (z * 0.5 + 0.5)).toFixed(2);
        word.style.zIndex = z > 0 ? "3" : "0";
      });
      if (inView && document.visibilityState !== "hidden") frame = requestAnimationFrame(spin);
    };
    const watch = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView && !frame) frame = requestAnimationFrame(spin);
    });
    watch.observe(stage);

    return () => {
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      watch.disconnect();
      if (frame) cancelAnimationFrame(frame);
      if (lookFrame) cancelAnimationFrame(lookFrame);
    };
  }, []);

  /* The word she brought back, opened: she jumps for joy, and her words
     swing wide and come back (Chi, 2026-12-01: 點複習鍵她慶祝). */
  function open() {
    setPhase("recall");
    burst.current = performance.now();
    const stage = stageRef.current;
    if (!stage || typeof stage.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    stage.animate(
      [
        { transform: "translateY(0) scale(1, 1) rotate(0deg)" },
        { transform: "translateY(4px) scale(1.08, 0.9) rotate(0deg)", offset: 0.15 },
        { transform: "translateY(-34px) scale(0.95, 1.06) rotate(-8deg)", offset: 0.45 },
        { transform: "translateY(-30px) scale(1, 1) rotate(8deg)", offset: 0.6 },
        { transform: "translateY(3px) scale(1.06, 0.94) rotate(0deg)", offset: 0.85 },
        { transform: "translateY(0) scale(1, 1) rotate(0deg)" },
      ],
      { duration: 820, easing: "cubic-bezier(0.34, 1.3, 0.64, 1)" },
    );
  }

  function grade(result: "again" | "gotIt") {
    setPhase(result);
    if (result === "gotIt") setReachKey(key => key + 1);
  }

  return (
    <div ref={rootRef} className={styles.yumi} role="group" aria-label={copy.previewAriaLabel} data-life-card="">
      <div className={styles.yumiOrbit}>
        <div ref={stageRef} className={styles.yumiStage} data-life-pop="">
          <Yumi3DFigure
            prepare="idle"
            gaze={phase === "idle" ? look : { x: 0, y: 0.9 }}
            reach={{ key: reachKey, target: cardRef }}
          />
        </div>
        <div ref={orbitRef} className={styles.orbitWords} aria-hidden="true">
          {ORBIT.map(([word, lang]) => (
            <span key={word} lang={lang}>{word}</span>
          ))}
        </div>
      </div>
      <p className={styles.touchHint}>{copy.touchHint}</p>

      <div className={styles.bubble}>
        <p lang={interfaceLang}>{copy.message}</p>
        <span lang={interfaceLang === "en" ? "zh-Hant" : "en"}>{copy.translation}</span>
      </div>

      <div ref={cardRef} className={styles.reviewCard} data-phase={phase}>
        {phase === "idle" ? (
          <button type="button" className={styles.reviewChip} onClick={open} data-ghost-target="">
            <strong lang={copy.reviewLang}>{copy.reviewWord}</strong>
            <span>{copy.reviewHint}</span>
          </button>
        ) : (
          <div className={styles.reviewOpen}>
            <div className={styles.wordCardHead}>
              <strong lang={copy.reviewLang}><Said text={copy.reviewWord} speech={speech} /></strong>
              {speech ? (
                <ListenButton
                  id="review"
                  text={copy.reviewWord}
                  speech={speech}
                  speaker={speaker}
                  play={copy.listen}
                  playing={copy.playing}
                  label={`${copy.listen}: ${copy.reviewWord}`}
                  className={styles.iconButton}
                  iconOnly
                />
              ) : null}
            </div>
            <span lang={copy.reviewLang}>{copy.reviewReading}</span>
            {phase === "recall" ? (
              <button type="button" className={styles.primary} onClick={() => setPhase("answer")}>
                {copy.reveal}
              </button>
            ) : (
              <p className={styles.reviewMeaning}>{copy.reviewMeaning}</p>
            )}
            {phase === "answer" ? (
              <div className={styles.actions}>
                <button type="button" className={styles.secondary} onClick={() => grade("again")}>
                  <RotateCcw size={15} aria-hidden="true" /> {copy.again}
                </button>
                <button type="button" className={styles.primary} onClick={() => grade("gotIt")}>
                  <Check size={15} aria-hidden="true" /> {copy.gotIt}
                </button>
              </div>
            ) : null}
            <p className={styles.small} role="status">
              {phase === "gotIt" ? copy.gotItReaction : phase === "again" ? copy.againReaction : ""}
            </p>
            {phase === "gotIt" || phase === "again" ? (
              <button type="button" className={styles.textButton} onClick={() => setPhase("recall")}>
                <RotateCcw size={14} aria-hidden="true" /> {copy.restart}
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
