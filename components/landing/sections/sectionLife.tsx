"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { titleUnits } from "@/components/landing/HeroJourney";

/* =========================================================
   The landing's sections, alive (Chi, 2026-12-01: 這幾頁應該也要充滿互動
   及生命感). Shared pieces; each section's own life is in its showcase.

   - FocusWords: a heading cut into words (characters where the language
     has no spaces), read whole by a screen reader, for SectionsLife to
     bring into focus.
   - scramble / useDecode: text that decodes into place, left to right,
     out of letters of its own script.
   - SectionsLife: for every [data-life-section] —
       · the first time it comes onto the screen, its heading's words come
         into focus one after another, its eyebrow's rule draws, and its
         demonstration card ([data-life-card]) rises, tilted back, and
         settles;
       · the card leans toward the pointer with a sheen across it (a
         computer's pointer only);
       · left untouched once it is in full view, a ghost finger comes in,
         presses the thing to try ([data-ghost-target]) and lets go: the
         section shows itself once. Any touch of the reader's sends it away.
   Reduced motion: none of it, and nothing is hidden.
   ========================================================= */

export function FocusWords({ text, second, secondClassName }: { text: string; second?: string; secondClassName?: string }) {
  const units = useMemo(() => titleUnits(text, undefined), [text]);
  const secondUnits = useMemo(() => (second ? titleUnits(second, undefined) : []), [second]);
  const render = (list: ReturnType<typeof titleUnits>) =>
    list.map((unit, index) => (
      <span key={index}>
        <span data-focus-unit="" style={{ display: "inline-block", whiteSpace: "nowrap" }}>
          {unit.text}
        </span>
        {unit.space ? " " : null}
      </span>
    ));
  return (
    <>
      <span className="sr-only">{second ? `${text} ${second}` : text}</span>
      <span aria-hidden="true">{render(units)}</span>
      {second ? (
        <span aria-hidden="true" className={secondClassName}>
          {render(secondUnits)}
        </span>
      ) : null}
    </>
  );
}

const SCRIPTS: Array<[RegExp, string]> = [
  [/[぀-ヿ]/, "あいうえおかきくけこさしすせそたちつてとなにぬねのアイウエオカキクケコ"],
  [/[가-힯]/, "가나다라마바사아자차카타파하거너더러머버서어저처"],
  [/[一-鿿]/, "的一是不了人我在有他這中大來上國個到說們為子和你地出道也時年"],
];
const LATIN = "abcdefghijklmnopqrstuvwxyzéèàñçò";

function noiseFor(char: string) {
  for (const [test, pool] of SCRIPTS) if (test.test(char)) return pool;
  return LATIN;
}

/** The text with what is not yet revealed (past `p` of it) as noise of its own script. */
export function scramble(text: string, p: number): string {
  if (p >= 1) return text;
  const chars = Array.from(text);
  const shown = Math.floor(chars.length * Math.max(0, p));
  return chars
    .map((char, i) => {
      if (i < shown || /[\s\p{P}\d$]/u.test(char)) return char;
      const pool = noiseFor(char);
      return pool[Math.floor(Math.random() * pool.length)];
    })
    .join("");
}

/** 0 → 1 over `ms` each time `key` changes (and starts), or 1 at once under reduced motion or while `off`. */
export function useDecode(key: unknown, ms = 560, off = false): number {
  const [state, setState] = useState<{ key: unknown; p: number }>({ key, p: 1 });
  // The first key is shown as it is, not decoded; any key after it decodes.
  const [initial] = useState(key);
  const moved = useRef(false);
  const p = state.key === key ? state.p : 0;
  useEffect(() => {
    if (key === initial && !moved.current) return;
    moved.current = true;
    if (off || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const done = window.setTimeout(() => setState({ key, p: 1 }), 0);
      return () => window.clearTimeout(done);
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setState({ key, p: t });
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [key, ms, off, initial]);
  return p;
}

const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Plays the sections' life (see the header). Mount once, after them. */
export function SectionsLife() {
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-life-section]"));
    if (!sections.length || typeof document.body.animate !== "function" || typeof IntersectionObserver !== "function") return;
    const cleanups: Array<() => void> = [];
    const viewport = window.innerHeight;

    // Sections not yet reached wait, hidden, for their entrance.
    const waiting = sections.filter((section) => section.getBoundingClientRect().top > viewport * 0.9);
    waiting.forEach((section) => section.setAttribute("data-life", "waiting"));
    cleanups.push(() => sections.forEach((section) => section.removeAttribute("data-life")));

    const enter = (section: HTMLElement) => {
      if (section.getAttribute("data-life") !== "waiting") return;
      section.setAttribute("data-life", "on");
      const units = Array.from(section.querySelectorAll<HTMLElement>("[data-focus-unit]"));
      const gap = Math.min(55, 700 / Math.max(1, units.length));
      units.forEach((unit, i) => {
        unit.animate(
          [
            { filter: "blur(9px)", opacity: 0, transform: "translateY(0.18em) scale(1.06)" },
            { filter: "blur(0)", opacity: 1, transform: "none" },
          ],
          { duration: 620, delay: 80 + i * gap, easing: OUT, fill: "backwards" },
        );
      });
      section.querySelectorAll<HTMLElement>("[data-life-rule]").forEach((rule) =>
        rule.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 520, easing: OUT, fill: "backwards" }),
      );
      section.querySelectorAll<HTMLElement>("[data-life-fade]").forEach((part, i) =>
        part.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 560, delay: 260 + i * 90, easing: OUT, fill: "backwards" }),
      );
      section.querySelectorAll<HTMLElement>("[data-life-card]").forEach((card) =>
        card.animate(
          [
            { opacity: 0, transform: "perspective(1200px) translateY(70px) rotateX(18deg) scale(0.94)" },
            { opacity: 1, transform: "perspective(1200px) translateY(-4px) rotateX(-1.5deg) scale(1.005)", offset: 0.72 },
            { opacity: 1, transform: "perspective(1200px) translateY(0) rotateX(0) scale(1)" },
          ],
          { duration: 900, delay: 160, easing: OUT, fill: "backwards" },
        ),
      );
      section.querySelectorAll<HTMLElement>("[data-life-pop]").forEach((part) =>
        part.animate(
          [
            { opacity: 0, transform: "translateY(60px) scale(0.6)" },
            { opacity: 1, transform: "translateY(-10px) scale(1.06)", offset: 0.6 },
            { opacity: 1, transform: "none" },
          ],
          { duration: 820, delay: 420, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)", fill: "backwards" },
        ),
      );
      section.dispatchEvent(new CustomEvent("life-enter"));
    };

    const seen = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && enter(entry.target as HTMLElement)),
      { threshold: 0.18 },
    );
    waiting.forEach((section) => seen.observe(section));
    cleanups.push(() => seen.disconnect());

    // The card leans toward the pointer, with a sheen.
    if (window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) {
      for (const card of Array.from(document.querySelectorAll<HTMLElement>("[data-life-section] [data-life-card]"))) {
        const glare = document.createElement("span");
        glare.className = "life-glare";
        glare.setAttribute("aria-hidden", "true");
        if (getComputedStyle(card).position === "static") card.style.position = "relative";
        card.appendChild(glare);
        let frame = 0;
        let last: PointerEvent | null = null;
        const apply = () => {
          frame = 0;
          if (!last) return;
          const box = card.getBoundingClientRect();
          const x = (last.clientX - box.left) / box.width;
          const y = (last.clientY - box.top) / box.height;
          card.style.setProperty("--tilt-x", `${((0.5 - y) * 7).toFixed(2)}deg`);
          card.style.setProperty("--tilt-y", `${((x - 0.5) * 9).toFixed(2)}deg`);
          card.style.setProperty("--glare-x", `${(x * 100).toFixed(1)}%`);
          card.style.setProperty("--glare-y", `${(y * 100).toFixed(1)}%`);
        };
        const move = (event: PointerEvent) => {
          last = event;
          card.setAttribute("data-tilting", "");
          if (!frame) frame = requestAnimationFrame(apply);
        };
        const leave = () => {
          last = null;
          card.removeAttribute("data-tilting");
          card.style.setProperty("--tilt-x", "0deg");
          card.style.setProperty("--tilt-y", "0deg");
        };
        card.addEventListener("pointermove", move);
        card.addEventListener("pointerleave", leave);
        cleanups.push(() => {
          card.removeEventListener("pointermove", move);
          card.removeEventListener("pointerleave", leave);
          if (frame) cancelAnimationFrame(frame);
          glare.remove();
        });
      }
    }

    // The ghost finger: each section shows itself once, if left alone.
    for (const section of sections) {
      const target = () => section.querySelector<HTMLElement>("[data-ghost-target]");
      if (!target()) continue;
      let touched = false;
      let timer = 0;
      let done = false;
      let finger: HTMLElement | null = null;
      const stop = () => {
        touched = true;
        window.clearTimeout(timer);
        finger?.remove();
      };
      section.addEventListener("pointerdown", stop, { once: true });
      section.addEventListener("keydown", stop, { once: true });
      const watch = new IntersectionObserver(
        ([entry]) => {
          window.clearTimeout(timer);
          if (!entry.isIntersecting || touched || done) return;
          timer = window.setTimeout(() => {
            const goal = target();
            if (!goal || touched || done) return;
            done = true;
            finger = ghostPress(goal, () => {
              if (!touched) goal.click();
            });
          }, 1_600);
        },
        { threshold: 0.6 },
      );
      watch.observe(section);
      cleanups.push(() => {
        watch.disconnect();
        window.clearTimeout(timer);
        section.removeEventListener("pointerdown", stop);
        section.removeEventListener("keydown", stop);
        finger?.remove();
      });
    }

    return () => cleanups.splice(0).forEach((cleanup) => cleanup());
  }, []);

  return null;
}

/** A translucent fingertip that glides to `goal`, presses, and lets go. */
function ghostPress(goal: HTMLElement, press: () => void): HTMLElement {
  const finger = document.createElement("span");
  finger.className = "life-ghost";
  finger.setAttribute("aria-hidden", "true");
  document.body.appendChild(finger);
  const box = goal.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const from = { x: x + 140, y: y + 120 };
  const glide = finger.animate(
    [
      { transform: `translate(${from.x}px, ${from.y}px) scale(1)`, opacity: 0 },
      { transform: `translate(${from.x - 20}px, ${from.y - 16}px) scale(1)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1, offset: 0.72 },
      { transform: `translate(${x}px, ${y}px) scale(0.78)`, opacity: 1, offset: 0.84 },
      { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1 },
    ],
    { duration: 1_250, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "forwards" },
  );
  window.setTimeout(() => {
    const ripple = document.createElement("span");
    ripple.className = "life-ghost-ripple";
    ripple.setAttribute("aria-hidden", "true");
    ripple.style.transform = `translate(${x}px, ${y}px)`;
    document.body.appendChild(ripple);
    ripple.animate([{ scale: 0.4, opacity: 0.7 }, { scale: 2.4, opacity: 0 }], { duration: 640, easing: "ease-out" }).finished.then(() => ripple.remove(), () => ripple.remove());
    press();
  }, 1_050);
  glide.finished.then(() => {
    finger.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 260, fill: "forwards" }).finished.then(() => finger.remove(), () => finger.remove());
  }, () => finger.remove());
  return finger;
}
