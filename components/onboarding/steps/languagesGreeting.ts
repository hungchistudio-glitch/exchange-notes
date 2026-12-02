import { scramble } from "@/lib/motion/scramble";
import type { LanguageCode } from "@/lib/languages";

/* =========================================================
   The languages page says hello in seven languages (Chi, 2026-12-01:
   七語打招呼 — 利用現有的文字 UI 去發想)

   Made of the page's own text, nothing added:
     1. The title asks "Which language do you want to learn?" in each of the
        seven languages in turn, each decoding out of noise, and lands on
        the reader's own.
     2. The chips pop in one by one, each name decoding into itself.
     3. Continue floats up last.

   About two seconds. Once per page load (coming back from the name page
   does not replay it). Reduced motion, or no matchMedia: nothing plays and
   the page is shown as it is.
   ========================================================= */

/** The question, in every language the app teaches, with its lang tag. */
export const GREETING_TITLES: Record<LanguageCode, { text: string; lang: string }> = {
  en: { text: "Which language do you want to learn?", lang: "en" },
  "zh-TW": { text: "你想學習哪一種語言？", lang: "zh-Hant" },
  es: { text: "¿Qué idioma quieres aprender?", lang: "es" },
  fr: { text: "Quelle langue voulez-vous apprendre ?", lang: "fr" },
  it: { text: "Quale lingua vuoi imparare?", lang: "it" },
  ja: { text: "どの言語を学びたいですか？", lang: "ja" },
  ko: { text: "어떤 언어를 배우고 싶나요?", lang: "ko" },
};

const HOLD_MS = 250;
const DECODE_MS = 170;
const LAST_DECODE_MS = 460;
const CHIPS_AT_MS = 900;
const CHIP_STEP_MS = 55;
const CHIP_DECODE_MS = 380;

let played = false;

/** Tests only. */
export function resetGreetingForTests() {
  played = false;
}

/** The order the question is asked in: the others, then the reader's own. */
export function greetingOrder(own: LanguageCode, all: readonly LanguageCode[]): LanguageCode[] {
  return [...all.filter((code) => code !== own), own];
}

/**
 * Plays the greeting on a stage marked `data-greet="wait"`. Returns a stop
 * that, called before the end, puts the page back to waiting for a replay.
 */
export function playGreeting(
  stage: HTMLElement,
  title: HTMLElement,
  order: readonly LanguageCode[],
): () => void {
  const show = () => stage.setAttribute("data-greet", "done");
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
  if (played || reduced || typeof requestAnimationFrame !== "function") {
    show();
    return () => {};
  }
  /* React owns the title's text node; it is rewritten in place and put back,
     never replaced, so a later change of language still reaches it. */
  const titleNode = title.firstChild?.nodeType === Node.TEXT_NODE ? title.firstChild : null;
  if (!titleNode) {
    show();
    return () => {};
  }
  const finalText = titleNode.nodeValue ?? "";
  const finalLang = title.lang;
  // Each chip's name, as a text node the script may rewrite and put back.
  const chips = Array.from(stage.querySelectorAll<HTMLElement>("[data-greet-chip]")).map((chip, i) => {
    chip.style.setProperty("--greet-at", String(CHIPS_AT_MS + i * CHIP_STEP_MS));
    const node = chip.querySelector("[data-greet-label]")?.firstChild ?? null;
    return { node: node?.nodeType === Node.TEXT_NODE ? node : null, text: node?.nodeValue ?? "", at: CHIPS_AT_MS + i * CHIP_STEP_MS };
  });
  const keys = Array.from(stage.querySelectorAll<HTMLElement>("[data-greet-key]"));
  const keyAt = CHIPS_AT_MS + chips.length * CHIP_STEP_MS + 120;
  for (const key of keys) key.style.setProperty("--greet-at", String(keyAt));

  stage.setAttribute("data-greet", "play");

  // The question's timeline: each language held a moment, the last longer.
  const steps = order.map((code, i) => ({ code, at: i * HOLD_MS, decode: i === order.length - 1 ? LAST_DECODE_MS : DECODE_MS }));
  const titleEnd = steps[steps.length - 1].at + LAST_DECODE_MS;
  const end = Math.max(titleEnd, ...chips.map((chip) => chip.at + CHIP_DECODE_MS), keyAt + 640);

  const start = performance.now();
  let frame = 0;
  let shownCode: LanguageCode | null = null;
  let lastText = "";

  const restore = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    titleNode.nodeValue = finalText;
    title.lang = finalLang;
    for (const chip of chips) if (chip.node) chip.node.nodeValue = chip.text;
    for (const key of keys) key.style.removeProperty("--greet-at");
  };
  const finish = () => {
    restore();
    played = true;
    show();
  };
  /* Stopped before its end (an unmount, or React's development double
     mount): put everything back as it was and do not count it as played,
     so the next mount plays it whole. */
  const stop = () => {
    if (!frame) return;
    restore();
    stage.setAttribute("data-greet", "wait");
  };

  const tick = (now: number) => {
    const t = now - start;
    // The title.
    let step = steps[0];
    for (const candidate of steps) if (candidate.at <= t) step = candidate;
    const entry = GREETING_TITLES[step.code];
    if (shownCode !== step.code) {
      shownCode = step.code;
      title.lang = entry.lang;
    }
    const p = Math.min(1, (t - step.at) / step.decode);
    const text = scramble(entry.text, p);
    if (text !== lastText) {
      titleNode.nodeValue = text;
      lastText = text;
    }
    // The chips' names.
    for (const chip of chips) {
      if (!chip.node) continue;
      const q = (t - chip.at) / CHIP_DECODE_MS;
      const next = q <= 0 ? chip.node.nodeValue ?? "" : scramble(chip.text, q);
      if (q > 0 && chip.node.nodeValue !== next) chip.node.nodeValue = next;
    }
    if (t >= end) {
      finish();
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return stop;
}
