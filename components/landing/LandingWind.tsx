"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef } from "react";

import { timeAtFront, type FrontPlan } from "@/lib/discover/newsWind";

import styles from "./LandingWind.module.css";

/* =========================================================
   The landing's arrival: a wind of seven languages (Chi, 2026-11-30)

   The same gust as the news page (components/discover/NewsWind.tsx) — a
   front leaning forward sweeps the hero into place, heavy pieces late and
   short, light ones sooner and further, letters shaken loose — but the
   letters in the air are every script the app teaches, and the title
   *exchanges* on its way in: each character runs through the seven
   languages (交換 → ことば → 교환 → exchange → intercambio → échange →
   scambio) and comes to rest on the reader's own, in reading order, as the
   front passes it. "Exchange a phrase", said by the page itself.

   Hidden before the first paint by a tiny inline script in the hero
   (`landingWindScript`), because the landing is rendered on the server and
   painted before any of this loads. Full once a day, a short gust after;
   reduced motion and a client-side visit to "/" get none of it, and every
   path ends with the hero shown (NewsWind's own finish, and the CSS
   fail-safes in app/globals.css).
   ========================================================= */

/** The air: a few words from each of the seven languages. */
const AIR =
  "交換一句話世界看見留下海豚 ことばを交わす世界イルカ 말을바꾸다세계돌고래 " +
  "exchange phrase world dolphin intercambio frase mundo delfín " +
  "échange phrase monde dauphin scambio frase mondo delfino";

/** What a character runs through before it settles, one language a beat. */
const EXCHANGE: readonly string[] = [
  "交換話語世界",
  "ことばかわす",
  "말교환세계바꿈",
  "exchange",
  "intercambio",
  "échange",
  "scambio",
];

const BEAT_MS = 72;

const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/*
 * After hydration, never in the server's HTML: its canvas is a portal the
 * server cannot draw, and the hero is already hidden by the inline script,
 * so a chunk loaded a moment later costs nothing.
 */
const NewsWind = dynamic(() => import("@/components/discover/NewsWind"), { ssr: false });

/**
 * Runs before the first paint, from inside the hero: hides it for the wind
 * and says whether today's is the full arrival. Written out by hand rather
 * than imported, since it runs before any bundle does.
 */
export const landingWindScript = `(function(){try{var s=document.currentScript&&document.currentScript.parentElement;if(!s||matchMedia("(prefers-reduced-motion: reduce)").matches)return;s.setAttribute("data-news-wind","gust");var d=new Date(),t=d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate(),k="landing-wind-day-v1";if(localStorage.getItem(k)!==t){localStorage.setItem(k,t);s.setAttribute("data-news-wind-logo","waiting")}}catch(e){}})()`;

/** The title, one span a character, so each can exchange on its own. */
export function ExchangedTitle({ text, id }: { text: string; id: string }) {
  /*
   * Words in Latin script are kept whole so the line still breaks between
   * words; CJK breaks anywhere it did before.
   */
  const words = text.split(/(\s+)/);
  let index = 0;
  return (
    <h1 id={id} aria-label={text} data-wind-piece="heavy" data-wind-text="">
      {words.map((word, w) => {
        if (/^\s+$/.test(word)) return word;
        const chars = Array.from(word).map((char) => (
          <span key={index} className={styles.char} data-exchange-char={index++}>
            {char}
          </span>
        ));
        return /[A-Za-zÀ-ÿ]/.test(word) ? (
          <span key={`w${w}`} className={styles.word} aria-hidden="true">
            {chars}
          </span>
        ) : (
          <span key={`w${w}`} aria-hidden="true">
            {chars}
          </span>
        );
      })}
    </h1>
  );
}

/** Each character, exchanging until the front has passed it. */
function exchangeTitle(stage: HTMLElement, plan: FrontPlan) {
  const chars = Array.from(stage.querySelectorAll<HTMLElement>("[data-exchange-char]"));
  if (!chars.length) return () => {};
  const settles = chars.map((char, i) => {
    const rect = char.getBoundingClientRect();
    return timeAtFront(plan, rect.left + plan.tilt * rect.top) + 300 + i * 14;
  });
  let frame = 0;
  const loop = (now: number) => {
    let running = false;
    chars.forEach((char, i) => {
      if (now >= settles[i]) {
        if (char.hasAttribute("data-swap")) {
          char.removeAttribute("data-swap");
          char.removeAttribute("data-wide");
        }
        return;
      }
      running = true;
      const beat = Math.floor((now - plan.start) / BEAT_MS);
      if (beat < 0) return;
      const language = EXCHANGE[(beat + Math.floor(i / 3)) % EXCHANGE.length];
      const glyph = Array.from(language)[(i + beat) % Array.from(language).length];
      if (char.dataset.swap !== glyph) {
        char.dataset.swap = glyph;
        /* A full-width glyph passing over a narrow letter is drawn smaller,
           so it does not spill into its neighbours. */
        const wide = WIDE.test(glyph) && !WIDE.test(char.textContent ?? "");
        if (wide !== char.hasAttribute("data-wide")) char.toggleAttribute("data-wide", wide);
      }
    });
    frame = running ? requestAnimationFrame(loop) : 0;
  };
  // Swapping from the moment the front sets off, before the title is seen.
  chars.forEach((char) => { char.dataset.swap = char.textContent ?? ""; });
  frame = requestAnimationFrame(loop);
  return () => {
    if (frame) cancelAnimationFrame(frame);
    chars.forEach((char) => {
      char.removeAttribute("data-swap");
      char.removeAttribute("data-wide");
    });
  };
}

export default function LandingWind({
  stageRef,
}: {
  stageRef: React.RefObject<HTMLElement | null>;
}) {
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const onSweep = useCallback(
    (plan: FrontPlan) => {
      const stage = stageRef.current;
      if (!stage) return;
      stop.current();
      stop.current = exchangeTitle(stage, plan);
    },
    [stageRef],
  );

  return (
    <NewsWind
      stageRef={stageRef}
      ready
      glyphs={AIR}
      gustKey={0}
      cosmic={false}
      celadon
      brisk
      onSweep={onSweep}
    />
  );
}
