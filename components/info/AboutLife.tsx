"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { breakGroups, mayBreakBetween, titleUnits } from "@/components/landing/HeroJourney";
import { isLand } from "@/components/landing/globe/landMask";
import { Pen } from "@/components/notes/NotesPenArrival";
import Yumi3DFigure from "@/components/yumi3d/Yumi3DFigure";

import styles from "./InfoPage.module.css";

/* =========================================================
   The About page, told (Chi, 2026-12-01: 關於我們頁也要有新的動畫)

   - Opening, Yumi tells it: she springs up, and her greeting comes out a
     word at a time as if she were saying it, each word lit as it comes,
     then the tagline comes into focus. Hidden before the first paint by
     aboutLifeScript (with a fail-safe), as the page is drawn on the server.
   - The story: a small Yumi sits beside it, sticky, and looks at the
     paragraph being read; a fibre of light draws down its edge as the page
     scrolls, a node lighting at each paragraph; each paragraph develops
     like a photograph as it comes up, and a reading marker runs along its
     lines once it is the one being read.
   - The features (with the landing's SectionsLife: they rise, and lean
     toward the pointer with a sheen) each act out their icon: the camera
     scans, the voice is a sound wave, the news turns its pages.
   - The AI note: its spark twinkles, and "they can be wrong" is underlined
     with a wavy line, drawn as it comes into view.
   - The closing line is written by the pen of light (the notes page's),
     and the planet line's globe is a small Earth of fibres, turning.
   Reduced motion: none of it, nothing hidden.
   ========================================================= */

const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

function reduced() {
  return typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Hides the opening before the first paint (it runs from inside <main>). */
export const aboutLifeScript = `(function(){try{var s=document.currentScript&&document.currentScript.parentElement;if(!s||matchMedia("(prefers-reduced-motion: reduce)").matches)return;s.setAttribute("data-about-life","waiting")}catch(e){}})()`;

/** Text cut into words (characters where there are no spaces) to be said or focused. */
export function SaidWords({ text, mark }: { text: string; mark: "say" | "focus" }) {
  // A Japanese phrase is held together (breakGroups): each unit is a box of
  // its own, and a line began 「ってみましょう」 between two of them.
  const groups = useMemo(() => breakGroups(titleUnits(text, undefined)), [text]);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {groups.map((group, index) => {
          const units = group.map((unit, part) => (
            <span key={part} data-about-unit={mark} style={{ display: "inline-block", whiteSpace: "pre-wrap" }}>
              {unit.text}
            </span>
          ));
          const before = index > 0 ? groups[index - 1][groups[index - 1].length - 1] : undefined;
          return (
            <span key={index}>
              {/* Where a line may break with no space to break at (mayBreakBetween says why). */}
              {before && mayBreakBetween(before, group[0]) ? <wbr /> : null}
              {group.length > 1 ? <span style={{ whiteSpace: "nowrap" }}>{units}</span> : units}
              {group[group.length - 1].space ? " " : null}
            </span>
          );
        })}
      </span>
    </>
  );
}

/** The opening: Yumi springs up and says her greeting; the tagline focuses. */
export function AboutOpening() {
  useEffect(() => {
    const main = document.querySelector<HTMLElement>("[data-about-life]");
    if (!main) return;
    if (reduced() || typeof main.animate !== "function") {
      main.removeAttribute("data-about-life");
      return;
    }
    const animations: Animation[] = [];
    const play = (element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      if (element) animations.push((element as HTMLElement).animate(frames, { fill: "backwards", easing: OUT, ...options }));
    };
    main.setAttribute("data-about-life", "on");

    play(main.querySelector("[data-about-yumi]"), [
      { opacity: 0, transform: "translateY(40px) scale(0.55)" },
      { opacity: 1, transform: "translateY(-8px) scale(1.08)", offset: 0.6 },
      { opacity: 1, transform: "none" },
    ], { duration: 760, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });

    const said = Array.from(main.querySelectorAll<HTMLElement>("[data-about-unit='say']"));
    const per = Math.min(70, 2_200 / Math.max(1, said.length));
    said.forEach((unit, i) => {
      const at = 520 + i * per;
      play(unit, [
        { opacity: 0, transform: "translateY(0.4em)", color: "var(--about-lit)" },
        { opacity: 1, transform: "none", color: "var(--about-lit)", offset: 0.35 },
        { opacity: 1, transform: "none", color: "inherit" },
      ], { duration: 900, delay: at });
    });
    const sayEnd = 520 + said.length * per;

    Array.from(main.querySelectorAll<HTMLElement>("[data-about-unit='focus']")).forEach((unit, i) => {
      play(unit, [
        { opacity: 0, filter: "blur(8px)", transform: "scale(1.06)" },
        { opacity: 1, filter: "blur(0)", transform: "none" },
      ], { duration: 620, delay: 180 + i * 45 });
    });

    const timer = window.setTimeout(() => main.removeAttribute("data-about-life"), Math.max(sayEnd, 1_200) + 900);
    return () => {
      window.clearTimeout(timer);
      animations.forEach((animation) => animation.cancel());
      main.setAttribute("data-about-life", "waiting");
    };
  }, []);
  return null;
}

/** The story, read with Yumi beside it. */
export function AboutStory({ title, paragraphs }: { title: string; paragraphs: string[] }) {
  const rootRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(-1);
  const [gaze, setGaze] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || reduced() || typeof IntersectionObserver !== "function") return;
    root.setAttribute("data-story-life", "");
    const paras = Array.from(root.querySelectorAll<HTMLElement>("[data-story-para]"));
    const yumi = root.querySelector<HTMLElement>("[data-story-yumi]");
    const fibre = root.querySelector<HTMLElement>("[data-story-fibre]");

    // Each paragraph develops the first time it comes up.
    const develop = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        develop.unobserve(entry.target);
        (entry.target as HTMLElement).animate(
          [
            { opacity: 0.08, filter: "blur(6px) sepia(0.6) contrast(0.6)", transform: "translateY(10px)" },
            { opacity: 0.7, filter: "blur(1.5px) sepia(0.3) contrast(0.85)", offset: 0.5 },
            { opacity: 1, filter: "none", transform: "none" },
          ],
          { duration: 1_200, easing: "ease-out", fill: "backwards" },
        );
        entry.target.setAttribute("data-developed", "");
      }
    }, { threshold: 0.25 });
    paras.forEach((para) => develop.observe(para));

    // The one being read: nearest the reading line, a third of the way down.
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = window.innerHeight * 0.38;
      let best = -1;
      let bestDistance = Infinity;
      paras.forEach((para, i) => {
        const box = para.getBoundingClientRect();
        const distance = box.top > line ? box.top - line : box.bottom < line ? line - box.bottom : 0;
        if (distance < bestDistance && box.bottom > 0 && box.top < window.innerHeight) {
          best = i;
          bestDistance = distance;
        }
      });
      setActive((current) => (best > current ? best : current === -1 ? best : current));
      // Yumi looks at it.
      if (yumi && best >= 0) {
        const y = yumi.getBoundingClientRect();
        const p = paras[best].getBoundingClientRect();
        setGaze({
          x: Math.max(-1, Math.min(1, (p.left + p.width * 0.3 - (y.left + y.width / 2)) / 360)),
          y: Math.max(-1, Math.min(1, (p.top + p.height / 2 - (y.top + y.height / 2)) / 320)),
        });
      }
      // The fibre draws down as far as has been read.
      if (fibre) {
        const box = root.getBoundingClientRect();
        const reached = Math.max(0, Math.min(1, (line - box.top) / box.height));
        fibre.style.setProperty("--drawn", reached.toFixed(3));
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      develop.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      root.removeAttribute("data-story-life");
    };
  }, []);

  return (
    <section ref={rootRef} className={`${styles.prose} ${styles.story}`}>
      <h2>{title}</h2>
      <div className={styles.storyBody}>
        <div className={styles.storyGutter} aria-hidden="true">
          <div className={styles.storyYumi} data-story-yumi="">
            <Yumi3DFigure interactive={false} fill={0.42} gaze={gaze} />
          </div>
        </div>
        <div className={styles.storyText}>
          <span className={styles.storyFibre} data-story-fibre="" aria-hidden="true" />
          {paragraphs.map((paragraph, i) => (
            <p key={paragraph} data-story-para="" data-reading={i <= active || undefined}>
              <span className={styles.storyNode} aria-hidden="true" />
              <span className={styles.readMark}>{paragraph}</span>
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

/* The words that say the AI can be wrong, in each language of the page. */
const CAN_BE_WRONG = ["可能有錯", "they can be wrong", "pueden equivocarse", "peuvent être erronées", "possono essere sbagliate", "間違うこともあります", "틀릴 수도 있고"];

/** The AI note's body, its "can be wrong" underlined with a wavy line. */
export function WarnedText({ text }: { text: string }): ReactNode {
  const phrase = CAN_BE_WRONG.find((candidate) => text.includes(candidate));
  if (!phrase) return text;
  const at = text.indexOf(phrase);
  return (
    <>
      {text.slice(0, at)}
      <span className={styles.wavy} data-wavy="">{phrase}</span>
      {text.slice(at + phrase.length)}
    </>
  );
}

/** Small things that wake as they come into view: the wavy line, the closing's pen. */
export function AboutDetails() {
  useEffect(() => {
    if (reduced() || typeof IntersectionObserver !== "function") return;
    const record = { animations: [] as Animation[], timers: [] as number[], nodes: [] as Element[] };
    const closing = document.querySelector<HTMLElement>("[data-about-closing]");
    const wavy = document.querySelector<HTMLElement>("[data-wavy]");
    closing?.setAttribute("data-waiting", "");
    wavy?.setAttribute("data-waiting", "");
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        watch.unobserve(entry.target);
        const element = entry.target as HTMLElement;
        element.removeAttribute("data-waiting");
        if (element === closing) {
          const host = closing.parentElement ?? closing;
          new Pen(host, record).write(closing, 0, 900);
        } else {
          element.setAttribute("data-drawn", "");
        }
      }
    }, { threshold: 0.8 });
    if (closing) watch.observe(closing);
    if (wavy) watch.observe(wavy);
    return () => {
      watch.disconnect();
      record.animations.forEach((animation) => animation.cancel());
      record.timers.forEach((id) => window.clearTimeout(id));
      record.nodes.forEach((node) => node.remove());
      closing?.removeAttribute("data-waiting");
      wavy?.removeAttribute("data-waiting");
    };
  }, []);
  return null;
}

/* A small Earth of fibres for the planet line (the landing's, in miniature). */
let landPoints: Array<[number, number]> | null = null;
function points() {
  if (!landPoints) {
    landPoints = [];
    for (let lat = -78; lat <= 80; lat += 6) {
      const step = 6 / Math.max(0.3, Math.cos((lat * Math.PI) / 180));
      for (let lon = -180; lon < 180; lon += step) if (isLand(lat, lon)) landPoints.push([lat, lon]);
    }
  }
  return landPoints;
}

export function MiniGlobe({ size = 18 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ink = canvas?.getContext("2d");
    if (!canvas || !ink) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = size * ratio;
    canvas.height = size * ratio;
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    const colour = getComputedStyle(canvas).color || "#2a5bd7";
    const r = size / 2 - 1;
    const draw = (turn: number) => {
      ink.clearRect(0, 0, size, size);
      ink.strokeStyle = colour;
      ink.globalAlpha = 0.5;
      ink.lineWidth = 0.8;
      ink.beginPath();
      ink.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ink.stroke();
      ink.lineCap = "round";
      for (const [lat, lon] of points()) {
        const la = (lat * Math.PI) / 180;
        const lo = (lon * Math.PI) / 180 - turn;
        const z = Math.cos(la) * Math.cos(lo);
        if (z < 0) continue;
        const x = size / 2 + Math.cos(la) * Math.sin(lo) * r;
        const y = size / 2 - Math.sin(la) * r;
        ink.globalAlpha = 0.35 + 0.65 * z;
        ink.lineWidth = 0.9;
        ink.beginPath();
        ink.moveTo(x - 0.9 * z, y);
        ink.lineTo(x + 0.9 * z, y);
        ink.stroke();
      }
    };
    const still = 2.1;
    if (reduced() || typeof IntersectionObserver !== "function") {
      draw(still);
      return;
    }
    let frame = 0;
    let last = 0;
    let visible = false;
    const begun = performance.now();
    const tick = (now: number) => {
      frame = 0;
      if (now - last > 1000 / 30) {
        last = now;
        draw(still + ((now - begun) / 1000) * 0.35);
      }
      if (visible) frame = requestAnimationFrame(tick);
    };
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    });
    watch.observe(canvas);
    draw(still);
    return () => {
      watch.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [size]);
  return <canvas ref={ref} className={styles.miniGlobe} style={{ width: size, height: size }} aria-hidden="true" />;
}
