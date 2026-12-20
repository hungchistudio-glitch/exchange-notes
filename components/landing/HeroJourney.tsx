"use client";

import { useEffect, useMemo } from "react";

import type { InterfaceLanguage } from "@/lib/appPreferences";
import { characterBreaks } from "@/lib/i18n/phrases";
import { holdIdleWork } from "@/lib/yumi3d/prepareWhenIdle";

import { startHeroLife } from "./heroLife";
import { AFTER_WORD, DOLPHIN_GRACE_MS, DOLPHIN_WAIT_MS, HERO_PRINT_MS, WORD_FACE_WAIT_MS, WORD_PREPARE_WAIT_MS } from "./heroPrintClock";
import { fontSheetsIn, playHeroPrint, wordFacesReady } from "./heroPrint";
import { TITLE_WORDS } from "./heroWords";
import styles from "./LandingPage.module.css";

/* =========================================================
   The first screen acts out what the app is for (Chi, 2026-12-01:
   一句話的旅程 — 給使用者的第一眼, and 更有生命感)

   The plain line under the title says it: 看到 → 留下 → 讀懂 → 分享. The
   first screen arrives by doing those four, and each word of the line
   lights as it is done, sending a sonar ping across the school of fish
   behind the page (Chi, 2026-12-05: 步驟聲納):

   | step   | what happens                                            |
   |--------|---------------------------------------------------------|
   | 看到   | the whole first screen is printed, a head running down  |
   |        |   it, every row through halftone, contour layers and    |
   |        |   liquid glass into ink (heroPrintClock.ts, heroPrint.ts;|
   |        |   Chi, 2026-12-05: 整個首屏掃描列印)                      |
   |        | the school gathers off the screen's edge as a dolphin,  |
   |        |   leaps over the title and dives into the card's word   |
   |        |   (school/FishSchool.tsx; 魚群化成海豚)                   |
   |        | the word is cut through the three materials into ink    |
   | 留下   | the card's keep key presses itself and the notebook     |
   |        |   pill answers (nothing is kept)                        |
   | 讀懂   | the word's reading floats up out of it, lit             |
   | 分享   | the trial is handed over from the right, its tabs       |
   |        |   lighting one after another                            |

   The print begins with the first paint, from the stylesheet, so the
   screen is never blank while the script loads (it was, for about 0.9 s,
   when the journey waited for the script); this joins it wherever it has
   got to. The word waits for the dolphin's dive, when the school says
   one is coming (data-dolphin, data-dolphin-due), and is cut to as the
   print ends when it says none will (no WebGL 2). The whole of
   it on every visit (Chi, 2026-12-05: 每次都完整). The page is live
   throughout. Then the screen stays alive (heroLife.ts). Reduced motion:
   none of it, the first screen as it is, and no life after.
   ========================================================= */

const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";

/**
 * Runs before the first paint, from inside <main>: starts the print (the
 * stylesheet's head and cover run while <main> says "print"). Written out
 * by hand because it runs before any bundle does.
 */
export const heroJourneyScript = `(function(){try{var s=document.currentScript&&document.currentScript.parentElement;if(!s||matchMedia("(prefers-reduced-motion: reduce)").matches)return;s.setAttribute("data-hero-journey","print")}catch(e){}})()`;

// Closing marks that must stay with what they close (no line may start with them).
const CLOSING = /^[，。、！？：；）」』》〉,.!?:;)\]]+$/u;

export type Unit = { text: string; space: boolean; word?: boolean; held?: boolean };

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

/**
 * Units in the groups a line may not break inside: a mark held to the word
 * before it, and in Japanese or Chinese what `characterBreaks` keeps
 * together (a Japanese phrase, Chinese's last two characters). Each unit is
 * a box of its own, and a browser breaks between any two boxes, so the
 * landing's titles split 「続けら／れる」 and About's greeting began a line
 * with 「っ」 (the 2026-12-17 audit).
 */
export function breakGroups(units: Unit[]): Unit[][] {
  const allowed = characterBreaks(units.map((unit) => unit.text).join(""));
  const groups: Unit[][] = [];
  let at = 0;
  for (const unit of units) {
    const start = at;
    at += unit.text.length;
    const previous = groups[groups.length - 1];
    const last = previous?.[previous.length - 1];
    const together = previous && !last.space && (unit.held || (allowed !== null && !allowed.has(start)));
    if (together) previous.push(unit);
    else groups.push([unit]);
  }
  return groups;
}

// Never at the end of a line: an opening mark. Never at the start of one:
// a closing mark, a small kana, the long-vowel mark, an iteration mark.
const OPENING_END = /[（「『《〈【〔［｛“‘(\[{¿¡]$/u;
const NO_START = /^[ー々ゝゞヽヾぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶ・，。、！？：；）」』》〉】〕］｝”’…,.!?:;)\]}]/u;
const CJK_CHAR = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const LETTER = /[\p{L}\p{N}]/u;

/**
 * Whether a line may break between two units the language set side by
 * side without a space (Chinese and Japanese, cut into characters).
 *
 * Each unit is an inline-block, and WebKit (Safari, every iPhone browser)
 * finds no break between two of them when it measures the narrowest the
 * text can be: a Chinese or Japanese title measured as one unbreakable
 * line, and the first screen's one-column grid widened to fit it, with
 * the title, the intro, the Google key and the trial cut off at the right
 * (Chi's recording, 2026-12-09: 繁體中文及日文版排版有誤). Chrome breaks
 * there anyway. So the break is written out (<wbr>), wherever the rules
 * of the script allow one, and not inside a Latin word set in the title.
 */
export function mayBreakBetween(before: Unit, after: Unit): boolean {
  if (before.space || after.held) return false;
  if (OPENING_END.test(before.text) || NO_START.test(after.text)) return false;
  const last = Array.from(before.text).pop() ?? "";
  const first = Array.from(after.text)[0] ?? "";
  const latin = (char: string) => LETTER.test(char) && !CJK_CHAR.test(char);
  return !(latin(last) && latin(first));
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
            {index > 0 && mayBreakBetween(groups[index - 1][groups[index - 1].length - 1], group[0]) ? <wbr /> : null}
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

    if (stage.getAttribute("data-hero-journey") !== "print" || typeof stage.animate !== "function") {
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
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, Math.max(0, ms)));
    const play = (element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      if (!element || typeof (element as HTMLElement).animate !== "function") return;
      animations.push((element as HTMLElement).animate(frames, { fill: "backwards", ...options }));
    };

    // The stylesheet's holds on the word and its reading, taken over: the
    // script lets them go, not its fail-safe.
    const word = stage.querySelector<HTMLElement>("[data-journey-word]");
    const reading = stage.querySelector<HTMLElement>("[data-journey-reading]");
    const held = [word, reading].filter((part): part is HTMLElement => !!part);
    held.forEach((part) => {
      part.style.animation = "none";
      part.style.opacity = "0";
    });
    const show = (part: HTMLElement | null) => {
      if (part) part.style.opacity = "1";
    };

    // A ping from a step as it lights: a ring on the page and a wave through the school.
    const ping = (part: HTMLElement | null) => {
      if (!part || !onScreen(part)) return;
      const box = part.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      window.dispatchEvent(new CustomEvent("landing-sonar", { detail: { x, y } }));
      const ring = document.createElement("span");
      ring.className = styles.sonar;
      ring.setAttribute("aria-hidden", "true");
      ring.style.left = `${x}px`;
      ring.style.top = `${y}px`;
      stage.appendChild(ring);
      const run = ring.animate?.(
        [
          { transform: "scale(0.06)", opacity: 0.95 },
          { opacity: 0.6, offset: 0.35 },
          { transform: "scale(1)", opacity: 0 },
        ],
        { duration: 1100, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
      );
      const remove = () => ring.remove();
      if (run) run.finished.then(remove, remove);
      else remove();
      timers.push(window.setTimeout(remove, 1300));
    };

    const light = (index: number) => {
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
      ping(step);
    };

    // Nothing heavy while the opening plays: the landing's Yumis are made
    // in the quiet after it (lib/yumi3d/prepareWhenIdle). Made during it,
    // the film's froze the dolphin mid-leap for 0.1–0.7 s (2026-12-05).
    const releaseIdle = holdIdleWork(12000);

    // 看到: the print, from wherever the stylesheet has got to.
    const print = playHeroPrint(stage);
    // The word's field, worked out while the school is still gathering, in
    // the word's own face: once its stylesheet is in (on a first visit, from
    // `load`) and its faces have come.
    if (print && word) {
      const until = performance.now() + WORD_PREPARE_WAIT_MS;
      void print.done
        .then(() => fontSheetsIn(Math.max(0, until - performance.now())))
        .then(() => wordFacesReady(word, Math.max(0, until - performance.now())))
        .then(() => {
          if (cut) return;
          const prepare = () => print.prepareWord(word);
          if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(prepare, { timeout: 500 });
          else later(0, prepare);
        });
    }
    const clock = stage.querySelector<HTMLElement>("[data-hero-head]")?.getAnimations?.()[0];
    const elapsed = typeof clock?.currentTime === "number" ? clock.currentTime : HERO_PRINT_MS;
    const printLeft = Math.max(0, HERO_PRINT_MS - elapsed);
    later(printLeft, () => light(0));

    let finished = false;
    let inked = false;
    let cut = false;
    // 留下 → 讀懂 → 分享, once the word is in ink.
    const afterInk = () => {
      if (inked) return;
      inked = true;
      show(word);
      const card = stage.querySelector("[data-journey='keep']");
      const key = card?.querySelector<HTMLElement>("[data-journey-key]");
      if (key && key.getAttribute("aria-pressed") !== "true" && onScreen(key)) {
        play(key, [
          { transform: "scale(1)" },
          { transform: "scale(0.9)", offset: 0.35 },
          { transform: "scale(1.04)", offset: 0.7 },
          { transform: "scale(1)" },
        ], { duration: 380, delay: AFTER_WORD.keep, easing: "ease-out", fill: "none" });
        play(key.querySelector("[data-act-icon]"), [
          { transform: "translateY(0)" },
          { transform: "translateY(3px)", offset: 0.4 },
          { transform: "translateY(-2px)", offset: 0.75 },
          { transform: "translateY(0)" },
        ], { duration: 380, delay: AFTER_WORD.keep, easing: "ease-out", fill: "none" });
      }
      play(card?.querySelector("[data-journey-pill]") ?? null, [
        { transform: "scale(1)", boxShadow: "0 0 0 0 color-mix(in oklab, var(--landing-amber) 40%, transparent)" },
        { transform: "scale(1.08)", boxShadow: "0 0 0 6px color-mix(in oklab, var(--landing-amber) 0%, transparent)" },
        { transform: "scale(1)", boxShadow: "0 0 0 0 transparent" },
      ], { duration: 420, delay: AFTER_WORD.keep + 200, easing: OUT, fill: "none" });
      later(AFTER_WORD.keep + 20, () => light(1));

      // 讀懂: the reading floats up out of the word, and a light reads it.
      later(AFTER_WORD.read, () => {
        show(reading);
        play(reading, [
          { transform: "translateY(10px)", opacity: 0, filter: "blur(4px)" },
          { transform: "translateY(0)", opacity: 1, filter: "blur(0)" },
        ], { duration: 480, easing: OUT });
        const phrase = stage.querySelector<HTMLElement>("[data-journey-phrase]");
        if (phrase) {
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
        }
        light(2);
      });

      // 分享: the trial handed over from the right, its tabs lighting in turn.
      later(AFTER_WORD.share, () => {
        const trial = stage.querySelector("[data-journey='share']");
        if (onScreen(trial)) {
          play(trial, [
            { transform: "translateX(48px) rotate(2.5deg)", opacity: 0 },
            { transform: "translateX(-4px) rotate(-0.4deg)", opacity: 1, offset: 0.7 },
            { transform: "translateX(0) rotate(0deg)", opacity: 1 },
          ], { duration: 640, easing: OUT });
          Array.from(trial.querySelectorAll<HTMLElement>("[role='tab']")).forEach((tab, i) => {
            play(tab, [
              { transform: "scale(1)", boxShadow: "0 0 0 0 transparent" },
              { transform: "scale(1.06)", boxShadow: "0 0 0 3px color-mix(in oklab, var(--landing-amber) 35%, transparent)", offset: 0.4 },
              { transform: "scale(1)", boxShadow: "0 0 0 0 transparent" },
            ], { duration: 420, delay: 360 + i * 110, easing: OUT, fill: "none" });
          });
        }
        light(3);
      });

      later(AFTER_WORD.share + 1200, () => {
        finished = true;
        releaseIdle();
        stage.removeAttribute("data-hero-journey");
        held.forEach((part) => {
          part.style.animation = "";
          part.style.opacity = "";
        });
        live();
      });
    };

    // The word: cut through the three materials when the dolphin dives into it.
    const cutWord = () => {
      if (cut) return;
      cut = true;
      window.removeEventListener("landing-dolphin", onDolphin);
      const go = () => {
        if (!word || !print || !print.cutWord(word, afterInk)) afterInk();
      };
      // Never before the print has finished drawing its bands on the same
      // canvas, and in the word's own face: a moment's wait if it is still
      // coming (2026-12-20: in Chrome it never came, and the word was
      // inked plainly on every visit).
      if (print && word) print.done.then(() => wordFacesReady(word, WORD_FACE_WAIT_MS)).then(go);
      else go();
    };
    const onDolphin = (event: Event) => {
      if ((event as CustomEvent<{ phase: string }>).detail?.phase === "dive") cutWord();
    };
    window.addEventListener("landing-dolphin", onDolphin);
    // The school's script may start before or after this one, so what it
    // says is read as it says it (FishSchool.tsx): "swim" with the time
    // the dolphin is due in the word, "none" when no dolphin will come.
    // No word from it at all (a script that never loads): at most
    // DOLPHIN_WAIT_MS.
    let printOver = false;
    let due = 0;
    const follow = () => {
      if (cut) return;
      const state = stage.getAttribute("data-dolphin");
      if (state === "swim") {
        const at = Number(stage.getAttribute("data-dolphin-due"));
        if (Number.isFinite(at) && at > 0 && at !== due) {
          due = at;
          // Its dive is the cue; this only stands in for frames that stopped.
          later(at - performance.now() + DOLPHIN_GRACE_MS, cutWord);
        }
        return;
      }
      if (printOver && state !== null) cutWord();
    };
    const dolphinWatch = typeof MutationObserver === "function" ? new MutationObserver(follow) : null;
    dolphinWatch?.observe(stage, { attributes: true, attributeFilter: ["data-dolphin", "data-dolphin-due"] });
    follow();
    later(printLeft + 120, () => {
      printOver = true;
      follow();
    });
    later(Math.max(printLeft, DOLPHIN_WAIT_MS), () => {
      if (!due) cutWord();
    });

    return () => {
      releaseIdle();
      window.removeEventListener("landing-dolphin", onDolphin);
      dolphinWatch?.disconnect();
      print?.stop();
      animations.forEach((animation) => animation.cancel());
      timers.forEach((id) => window.clearTimeout(id));
      stage.querySelectorAll(`.wave-lit, .${styles.sonar}`).forEach((node) => node.remove());
      stage.querySelectorAll<HTMLElement>("[data-journey-step], [data-journey-arrow]").forEach((part) => delete part.dataset.lit);
      held.forEach((part) => {
        part.style.animation = "";
        part.style.opacity = "";
      });
      stopLife?.();
      // Undone before it finished (React's development double run): the
      // next run picks the stylesheet's print up again where it is.
      if (finished) stage.removeAttribute("data-hero-journey");
      else stage.setAttribute("data-hero-journey", "print");
    };
  }, [stageRef]);

  return null;
}
