"use client";

import { useEffect } from "react";

import { getInterfaceLanguages } from "@/lib/languages";

/* =========================================================
   The landing's first screen unfolds from its language chip (Chi,
   2026-11-30: 語言膠囊展開 — made of the page's own UI, nothing added)

   It replaces a wind of letters that blew across the hero: the letters were
   not part of the page. Now the one control that says "seven languages" is
   where the page begins:

   1. only the language chip is there; it pops in, and its name runs
      through the seven languages the app speaks, landing on the reader's;
   2. the page unfolds downward from it, the way a menu opens from its
      button: each part marked data-unfold is uncovered from its top edge
      and settles, in reading order.

   About 1.2s, once per day (a shorter unfold after that), and the page is
   live throughout. The hero is hidden before the first paint by an inline
   script on <main> (heroUnfoldScript), because the landing is drawn on the
   server and painted before this loads; a script that never runs still
   shows it (app/globals.css fail-safe). Reduced motion: none of it.
   ========================================================= */

const CYCLE_MS = 90;
const UNFOLD_GAP_MS = 85;
const UNFOLD_MS = 520;
const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * Runs before the first paint, from inside <main>: hides the hero for the
 * unfold and says whether today's is the full one. Written out by hand
 * because it runs before any bundle does.
 */
export const heroUnfoldScript = `(function(){try{var s=document.currentScript&&document.currentScript.parentElement;if(!s||matchMedia("(prefers-reduced-motion: reduce)").matches)return;s.setAttribute("data-hero-unfold","waiting");var d=new Date(),t=d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate(),k="landing-unfold-day-v1";if(localStorage.getItem(k)!==t){localStorage.setItem(k,t);s.setAttribute("data-hero-full","")}}catch(e){}})()`;

export default function HeroUnfold({ stageRef }: { stageRef: React.RefObject<HTMLElement | null> }) {
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || stage.getAttribute("data-hero-unfold") !== "waiting") return;
    if (typeof stage.animate !== "function") {
      stage.removeAttribute("data-hero-unfold");
      return;
    }
    const full = stage.hasAttribute("data-hero-full");
    const animations: Animation[] = [];
    const timers: number[] = [];
    let frame = 0;

    stage.setAttribute("data-hero-unfold", "on");

    // 1. The chip pops in and runs through the seven languages.
    const origin = stage.querySelector<HTMLElement>("[data-unfold-origin]");
    const name = origin?.querySelector<HTMLElement>("[data-unfold-name]");
    const names = getInterfaceLanguages().map((language) => language.endonym);
    const cycleMs = full ? names.length * CYCLE_MS : 0;
    if (origin) {
      animations.push(
        origin.animate(
          [
            { transform: "scale(0.6)", opacity: 0 },
            { transform: "scale(1.08)", opacity: 1, offset: 0.55 },
            { transform: "scale(1)", opacity: 1 },
          ],
          { duration: 380, easing: OUT, fill: "backwards" },
        ),
      );
    }
    if (name && full) {
      const start = performance.now() + 220;
      const step = (now: number) => {
        const i = Math.floor((now - start) / CYCLE_MS);
        if (i >= names.length) {
          name.removeAttribute("data-unfold-show");
          frame = 0;
          return;
        }
        if (i >= 0) name.dataset.unfoldShow = names[i];
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }

    // 2. The page unfolds downward from the chip, part by part.
    const parts = Array.from(stage.querySelectorAll<HTMLElement>("[data-unfold]"));
    const begin = 220 + cycleMs + (full ? 80 : 0);
    parts.forEach((part, i) => {
      animations.push(
        part.animate(
          [
            { clipPath: "inset(0 0 100% 0)", transform: "translateY(-14px)", opacity: 0 },
            { clipPath: "inset(0 0 0% 0)", transform: "translateY(2px)", opacity: 1, offset: 0.7 },
            { clipPath: "inset(0 0 0% 0)", transform: "translateY(0)", opacity: 1 },
          ],
          { duration: UNFOLD_MS, delay: begin + i * UNFOLD_GAP_MS, easing: OUT, fill: "backwards" },
        ),
      );
    });

    let finished = false;
    timers.push(window.setTimeout(() => {
      finished = true;
      stage.removeAttribute("data-hero-unfold");
    }, begin + parts.length * UNFOLD_GAP_MS + UNFOLD_MS + 100));

    return () => {
      animations.forEach((animation) => animation.cancel());
      timers.forEach((id) => window.clearTimeout(id));
      if (frame) cancelAnimationFrame(frame);
      name?.removeAttribute("data-unfold-show");
      // Undone before it finished (React's development double run): the
      // next run unfolds from the start.
      if (finished) stage.removeAttribute("data-hero-unfold");
      else stage.setAttribute("data-hero-unfold", "waiting");
    };
  }, [stageRef]);

  return null;
}
