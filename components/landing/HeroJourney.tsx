"use client";

import { useEffect, useMemo } from "react";

import type { InterfaceLanguage } from "@/lib/appPreferences";

import {
  HERO_INK_MS,
  createLogoOverlay,
  createWordOverlay,
  heroMarkAt,
  heroMarkColours,
  playMaterialFilm,
  type MaterialOverlay,
} from "./heroMaterial";
import { startHeroLife } from "./heroLife";
import { TITLE_WORDS } from "./heroWords";

/* =========================================================
   The first screen acts out what the app is for (Chi, 2026-12-01:
   一句話的旅程 — 給使用者的第一眼, and 更有生命感)

   The plain line under the title says it: 看到 → 留下 → 讀懂 → 分享. The
   first screen arrives by doing those four, with only its own parts, and
   each word of the line lights as it is done:

   | step   | what happens                                          | ms    |
   |--------|-------------------------------------------------------|-------|
   |        | the language chip and the eyebrow rise                | 0     |
   | 看到   | the title grows and turns into place, unit by unit;   | 120   |
   |        |   its word for "phrase" and the header logo cut       | 240   |
   |        |   through halftone, contour layers and liquid glass,  |       |
   |        |   then to ink together (heroMaterial.ts)              | 1140  |
   | 留下   | the three-tap card rises; its keep key presses itself | 1140  |
   |        |   and the notebook pill answers (nothing is kept)     |       |
   | 讀懂   | the phrase's reading floats up out of it, lit         | 1670  |
   |        | the intro, the Start key and the promise rise         | 1920  |
   | 分享   | the trial is handed over from the right, its three    | 1970  |
   |        |   tabs lighting one after another                     |       |

   About three seconds, the whole of it on every visit (Chi, 2026-12-05:
   每次都完整; it was full once a day and at half speed after). Parts below
   the screen are simply there. The page is live throughout. Hidden before
   the first paint by heroJourneyScript (an inline script on <main>, as the
   landing is drawn on the server), with a stylesheet fail-safe if no script
   runs. Then the screen stays alive (heroLife.ts). Reduced motion: none of
   it, the first screen as it is, and no life after.

   The title came into focus out of a blur until 2026-12-05. It now grows
   and turns into place on an exponential curve, the motion of the app's
   opening and of the reference it came from (brandnewschool's type loop).
   ========================================================= */

const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
/** Exponential out: fast, then a long settle with no overshoot. */
const EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";

/** When each step after the title begins: the card waits for the word's ink. */
const KEEP_AT = HERO_INK_MS;
const READ_AT = KEEP_AT + 530;
const REST_AT = KEEP_AT + 780;
const SHARE_AT = KEEP_AT + 830;

/** Grows and turns into place, as the opening's materials do. */
const GROW_AND_TURN: Keyframe[] = [
  { opacity: 0, transform: "translateY(0.12em) scale(0.82) rotate(-5deg)" },
  { opacity: 1, offset: 0.16 },
  { opacity: 1, transform: "translateY(0) scale(1) rotate(0deg)" },
];


/**
 * Runs before the first paint, from inside <main>: hides the first screen
 * for the journey. Written out by hand because it runs before any bundle
 * does.
 */
export const heroJourneyScript = `(function(){try{var s=document.currentScript&&document.currentScript.parentElement;if(!s||matchMedia("(prefers-reduced-motion: reduce)").matches)return;s.setAttribute("data-hero-journey","waiting")}catch(e){}})()`;

// Closing marks that must stay with what they close (no line may start with them).
const CLOSING = /^[，。、！？：；）」』》〉,.!?:;)\]]+$/u;

type Unit = { text: string; space: boolean; word?: boolean; held?: boolean };

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

/**
 * The title cut into the units it comes into focus by: words where the
 * language puts spaces, characters where it does not, a closing mark held
 * to what it closes, and the phrase word kept whole.
 */
export function titleUnits(title: string, word: string | undefined): Unit[] {
  const units: Unit[] = [];
  const at = word ? title.indexOf(word) : -1;
  const pieces = at < 0 || !word
    ? [{ text: title, word: false }]
    : [
        { text: title.slice(0, at), word: false },
        { text: word, word: true },
        { text: title.slice(at + word.length), word: false },
      ];
  // Words where the language puts spaces; characters where it mostly does
  // not, even with a Latin word in it ("我是 Yumi").
  const cjk = (title.match(/[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/g) ?? []).length;
  const spaced = /\s/.test(title) && cjk < Array.from(title).length * 0.3;
  for (const piece of pieces) {
    if (!piece.text) continue;
    if (piece.word) {
      units.push({ text: piece.text, space: false, word: true });
      continue;
    }
    const tokens = spaced ? piece.text.split(/(\s+)/) : graphemes(piece.text);
    for (const token of tokens) {
      if (!token) continue;
      if (/^\s+$/.test(token)) {
        if (units.length) units[units.length - 1].space = true;
        continue;
      }
      const last = units[units.length - 1];
      if (last && !last.space && !last.word && CLOSING.test(token)) last.text += token;
      // After the phrase word, which must stay whole to be traded: its own
      // unit, held to the word so no line starts with it.
      else if (last && !last.space && last.word && CLOSING.test(token)) units.push({ text: token, space: false, held: true });
      else units.push({ text: token, space: false });
    }
  }
  return units;
}

export function HeroTitle({ id, title, language }: { id: string; title: string; language: InterfaceLanguage }) {
  const word = TITLE_WORDS[language]?.word;
  const groups = useMemo(() => {
    const units = titleUnits(title, word);
    const out: Unit[][] = [];
    for (const unit of units) {
      if (unit.held && out.length) out[out.length - 1].push(unit);
      else out.push([unit]);
    }
    return out;
  }, [title, word]);
  return (
    <h1 id={id} data-journey-title="">
      <span className="sr-only">{title}</span>
      <span aria-hidden="true">
        {groups.map((group, index) => (
          <span key={index}>
            <span style={{ whiteSpace: "nowrap" }}>
              {group.map((unit, part) => (
                <span
                  // Keyed by its text, so a change of language makes a new
                  // span rather than updating one heroLife.ts has rewritten.
                  key={`${part}-${unit.text}`}
                  data-journey-unit=""
                  data-title-word={unit.word ? "" : undefined}
                  data-own-word={unit.word ? unit.text : undefined}
                  lang={unit.word ? TITLE_WORDS[language]?.lang : undefined}
                  style={{ display: "inline-block", whiteSpace: "nowrap" }}
                >
                  {unit.text}
                </span>
              ))}
            </span>
            {group[group.length - 1].space ? " " : null}
          </span>
        ))}
      </span>
    </h1>
  );
}

/** 看到 → 留下 → 讀懂 → 分享, each word a step that can light. */
export function HeroPlainLine({ text, className }: { text: string; className?: string }) {
  const steps = text.split(/\s*→\s*/);
  return (
    <p className={className} data-journey-line="">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {steps.map((step, index) => (
          <span key={index}>
            {index ? <span data-journey-arrow={index}> → </span> : null}
            <span data-journey-step={index}>{step}</span>
          </span>
        ))}
      </span>
      <span aria-hidden="true" data-line-track="">
        <span data-line-dot="" />
      </span>
    </p>
  );
}

export default function HeroJourney({ stageRef }: { stageRef: React.RefObject<HTMLElement | null> }) {
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    let stopLife: (() => void) | null = null;
    const live = () => {
      stopLife = startHeroLife(stage);
    };

    if (stage.getAttribute("data-hero-journey") !== "waiting" || typeof stage.animate !== "function") {
      stage.removeAttribute("data-hero-journey");
      live();
      return () => stopLife?.();
    }

    const animations: Animation[] = [];
    const timers: number[] = [];
    const viewport = window.innerHeight;
    const onScreen = (element: Element | null): element is HTMLElement => {
      if (!element) return false;
      const box = element.getBoundingClientRect();
      return box.top < viewport && box.bottom > 0 && box.height > 0;
    };
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const play = (element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      if (!element || typeof (element as HTMLElement).animate !== "function") return;
      animations.push((element as HTMLElement).animate(frames, { fill: "backwards", ...options }));
    };
    const rise = (element: Element | null, delay: number, distance = 14) =>
      play(element, [
        { transform: `translateY(${distance}px)`, opacity: 0 },
        { transform: "translateY(0)", opacity: 1 },
      ], { duration: 480, delay, easing: OUT });

    const light = (index: number, delay: number) =>
      later(delay, () => {
        const step = stage.querySelector<HTMLElement>(`[data-journey-step="${index}"]`);
        const arrow = stage.querySelector<HTMLElement>(`[data-journey-arrow="${index}"]`);
        for (const part of [arrow, step]) {
          if (!part) continue;
          part.dataset.lit = "";
          part.animate?.(
            [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-2px) scale(1.12)" }, { transform: "translateY(0) scale(1)" }],
            { duration: 360, easing: SPRING },
          );
        }
      });

    // The word and the logo in three materials, where they can be drawn.
    const colours = heroMarkColours(stage);
    const titleWord = stage.querySelector<HTMLElement>("[data-title-word]");
    const logoBox = stage.querySelector<HTMLElement>("[data-journey-logo]");
    const logoMark = logoBox?.querySelector<SVGElement>("svg") ?? null;
    let word = colours && titleWord ? createWordOverlay(titleWord, colours) : null;
    if (word && !word.capture()) {
      word.dispose();
      word = null;
    }
    const logo = colours && logoBox && onScreen(logoBox) ? createLogoOverlay(logoBox, colours) : null;
    const overlays = [word, logo].filter((overlay): overlay is MaterialOverlay => overlay !== null);
    const hidden = [word ? titleWord : null, logo ? logoMark : null].filter((part): part is HTMLElement | SVGElement => part !== null);
    hidden.forEach((part) => {
      part.style.opacity = "0";
    });
    const release = () => {
      hidden.splice(0).forEach((part) => {
        part.style.opacity = "";
      });
      overlays.splice(0).forEach((overlay) => overlay.dispose());
    };

    stage.setAttribute("data-hero-journey", "on");

    // Before: the chip and the eyebrow.
    rise(stage.querySelector("[data-journey='lead-chip']"), 0, 8);
    rise(stage.querySelector("[data-journey='lead-eyebrow']"), 60, 8);

    // 看到: the title grows and turns into place, unit by unit; its word,
    // and the logo, in three materials and then in ink.
    const units = Array.from(stage.querySelectorAll<HTMLElement>("[data-journey-unit]"));
    const gap = Math.min(42, 560 / Math.max(1, units.length));
    units.forEach((unit, i) => {
      if (word && unit === titleWord) return;
      play(unit, GROW_AND_TURN, { duration: 640, delay: 120 + i * gap, easing: EXPO });
    });
    if (!logo) play(logoMark, GROW_AND_TURN, { duration: 640, delay: 120, easing: EXPO });
    const stopFilm = overlays.length
      ? playMaterialFilm({ overlays, markAt: heroMarkAt, inkAt: HERO_INK_MS, onInk: release })
      : null;
    light(0, HERO_INK_MS);

    // 留下: the card rises and its keep key presses itself.
    const card = stage.querySelector("[data-journey='keep']");
    if (onScreen(card)) {
      play(card, [
        { transform: "translateY(26px) scale(0.97)", opacity: 0 },
        { transform: "translateY(-3px) scale(1.005)", opacity: 1, offset: 0.7 },
        { transform: "translateY(0) scale(1)", opacity: 1 },
      ], { duration: 560, delay: KEEP_AT, easing: OUT });
      const key = card.querySelector<HTMLElement>("[data-journey-key]");
      if (key && key.getAttribute("aria-pressed") !== "true") {
        play(key, [
          { transform: "scale(1)" },
          { transform: "scale(0.9)", offset: 0.35 },
          { transform: "scale(1.04)", offset: 0.7 },
          { transform: "scale(1)" },
        ], { duration: 380, delay: KEEP_AT + 420, easing: "ease-out", fill: "none" });
        play(key.querySelector("[data-act-icon]"), [
          { transform: "translateY(0)" },
          { transform: "translateY(3px)", offset: 0.4 },
          { transform: "translateY(-2px)", offset: 0.75 },
          { transform: "translateY(0)" },
        ], { duration: 380, delay: KEEP_AT + 420, easing: "ease-out", fill: "none" });
      }
      play(card.querySelector("[data-journey-pill]"), [
        { transform: "scale(1)", boxShadow: "0 0 0 0 color-mix(in oklab, var(--landing-amber) 40%, transparent)" },
        { transform: "scale(1.08)", boxShadow: "0 0 0 6px color-mix(in oklab, var(--landing-amber) 0%, transparent)" },
        { transform: "scale(1)", boxShadow: "0 0 0 0 transparent" },
      ], { duration: 420, delay: KEEP_AT + 620, easing: OUT, fill: "none" });
      light(1, KEEP_AT + 440);

      // 讀懂: the reading floats up out of the phrase, and a light reads it.
      play(card.querySelector("[data-journey-reading]"), [
        { transform: "translateY(10px)", opacity: 0, filter: "blur(4px)" },
        { transform: "translateY(0)", opacity: 1, filter: "blur(0)" },
      ], { duration: 480, delay: READ_AT, easing: OUT });
      const phrase = card.querySelector<HTMLElement>("[data-journey-phrase]");
      if (phrase) {
        later(READ_AT, () => {
          const sweep = document.createElement("span");
          sweep.className = "wave-lit";
          sweep.setAttribute("aria-hidden", "true");
          if (getComputedStyle(phrase).position === "static") phrase.style.position = "relative";
          phrase.appendChild(sweep);
          const run = sweep.animate?.(
            [{ transform: "translateX(-100%)", opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: "translateX(230%)", opacity: 0 }],
            { duration: 640, easing: "ease-in-out" },
          );
          const remove = () => sweep.remove();
          if (run) run.finished.then(remove, remove);
          else remove();
          timers.push(window.setTimeout(remove, 900));
        });
      }
      light(2, READ_AT);
    } else {
      light(1, KEEP_AT);
      light(2, KEEP_AT + 280);
    }

    // The rest of the copy, while the trial is handed over.
    const rest = Array.from(stage.querySelectorAll("[data-journey='rest']")).filter(onScreen);
    rest.forEach((part, i) => rise(part, REST_AT + i * 80));

    // 分享: the trial handed over from the right, its tabs lighting in turn.
    const trial = stage.querySelector("[data-journey='share']");
    if (onScreen(trial)) {
      play(trial, [
        { transform: "translateX(48px) rotate(2.5deg)", opacity: 0 },
        { transform: "translateX(-4px) rotate(-0.4deg)", opacity: 1, offset: 0.7 },
        { transform: "translateX(0) rotate(0deg)", opacity: 1 },
      ], { duration: 640, delay: SHARE_AT, easing: OUT });
      Array.from(trial.querySelectorAll<HTMLElement>("[role='tab']")).forEach((tab, i) => {
        play(tab, [
          { transform: "scale(1)", boxShadow: "0 0 0 0 transparent" },
          { transform: "scale(1.06)", boxShadow: "0 0 0 3px color-mix(in oklab, var(--landing-amber) 35%, transparent)", offset: 0.4 },
          { transform: "scale(1)", boxShadow: "0 0 0 0 transparent" },
        ], { duration: 420, delay: SHARE_AT + 360 + i * 110, easing: OUT, fill: "none" });
      });
    }
    light(3, SHARE_AT);

    const total = SHARE_AT + 360 + 3 * 110 + 420 + 80;
    let finished = false;
    later(total, () => {
      finished = true;
      stage.removeAttribute("data-hero-journey");
      live();
    });

    return () => {
      stopFilm?.();
      release();
      animations.forEach((animation) => animation.cancel());
      timers.forEach((id) => window.clearTimeout(id));
      stage.querySelectorAll(".wave-lit").forEach((node) => node.remove());
      stage.querySelectorAll<HTMLElement>("[data-journey-step], [data-journey-arrow]").forEach((part) => delete part.dataset.lit);
      stopLife?.();
      // Undone before it finished (React's development double run): the
      // next run starts from the beginning.
      if (finished) stage.removeAttribute("data-hero-journey");
      else stage.setAttribute("data-hero-journey", "waiting");
    };
  }, [stageRef]);

  return null;
}
