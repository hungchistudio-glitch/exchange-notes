"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/* =========================================================
   The notes page is written as it arrives (Chi, 2026-12-01: 落筆寫出)

   A note is something written down, so the page is, with only its own
   parts and a pen's point of light (celadon in Standard, ice in Cosmic):

   1. the title is written out; the search field's outline is drawn round
      in one stroke, and its icon and field appear inside it;
   2. the filter keys come up one after another, and the chosen one is
      circled in ink before it fills;
   3. each note card on the screen, as soon as the notes are there: the
      card settles, its words are written line by line, left to right, the
      pen's point running ahead of the ink; the reader's own meaning
      follows in a lighter hand; the tags are slapped on like stickers; the
      date is stamped; a note shared with the reader is handed in from the
      left. With no notes, the dashed box is drawn round and its words
      written.

   About a second for the page and the cards that fit on the screen; the
   ones below are simply there. The page is live throughout. It waits for
   the notes up to four seconds (the grey placeholders stand in until
   then); after that they appear as they are. Hidden before the first paint
   by its own attributes (app/arrivals.css, with a fail-safe). Reduced
   motion: none of it.
   ========================================================= */

const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const WAIT_FOR_NOTES_MS = 4_000;
const CARDS_FROM_MS = 420;
const CARD_GAP_MS = 110;
const MAX_CARDS = 6;

type Line = { left: number; right: number; top: number; bottom: number };

export default function NotesPenArrival({ ready, children }: { ready: boolean; children: ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const begun = useRef(0);
  const run = useRef<{ animations: Animation[]; timers: number[]; nodes: Element[] } | null>(null);
  const cardsDone = useRef(false);
  const [timedOut, setTimedOut] = useState(false);

  // 1 and 2: the title, the search field and the filter keys, at once.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const record = { animations: [] as Animation[], timers: [] as number[], nodes: [] as Element[] };
    run.current = record;
    cardsDone.current = false;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof stage.animate !== "function") {
      stage.removeAttribute("data-pen-stage");
      stage.removeAttribute("data-pen-cards");
      cardsDone.current = true;
      return;
    }
    begun.current = performance.now();
    const pen = new Pen(stage, record);

    const title = stage.querySelector<HTMLElement>("h1");
    if (title) pen.write(title, 0, 420);

    const search = stage.querySelector<HTMLElement>("[data-pen='search']");
    if (search) {
      pen.outline(search, 120, 460);
      for (const [i, child] of Array.from(search.children).entries()) {
        pen.play(child, [{ opacity: 0, transform: "translateX(-6px)" }, { opacity: 1, transform: "translateX(0)" }], { duration: 320, delay: 360 + i * 60 });
      }
    }

    Array.from(stage.querySelectorAll<HTMLElement>("[data-pen='chip']")).forEach((chip, i) => {
      const delay = 240 + i * 60;
      pen.play(chip, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 320, delay });
      if (chip.getAttribute("aria-pressed") === "true") pen.circle(chip, delay + 140, 420);
    });

    stage.removeAttribute("data-pen-stage");

    const timer = window.setTimeout(() => setTimedOut(true), WAIT_FOR_NOTES_MS);
    return () => {
      window.clearTimeout(timer);
      record.animations.forEach((animation) => animation.cancel());
      record.timers.forEach((id) => window.clearTimeout(id));
      record.nodes.forEach((node) => node.remove());
      run.current = null;
      // Undone before it is over (React's development double run): the
      // next run starts from the beginning.
      stage.setAttribute("data-pen-stage", "waiting");
      stage.setAttribute("data-pen-cards", "waiting");
    };
  }, []);

  // 3: the cards, once the notes are there.
  useEffect(() => {
    const stage = stageRef.current;
    const record = run.current;
    if (!stage || !record || cardsDone.current) return;
    if (timedOut && !ready) {
      cardsDone.current = true;
      stage.removeAttribute("data-pen-cards");
      return;
    }
    if (!ready) return;
    cardsDone.current = true;
    const pen = new Pen(stage, record);
    const from = Math.max(0, CARDS_FROM_MS - (performance.now() - begun.current));
    const viewport = window.innerHeight;
    const onScreen = (element: Element) => {
      const box = element.getBoundingClientRect();
      return box.top < viewport && box.bottom > 0;
    };

    const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-pen-card]")).filter(onScreen).slice(0, MAX_CARDS);
    cards.forEach((card, i) => pen.card(card, from + i * CARD_GAP_MS));

    const empty = stage.querySelector<HTMLElement>("[data-pen='empty']");
    if (empty && onScreen(empty)) {
      pen.outline(empty, from, 520, true);
      Array.from(empty.querySelectorAll<HTMLElement>("p")).forEach((line, i) => pen.write(line, from + 260 + i * 260, 320, i ? 0.6 : 1));
    }

    const retry = stage.querySelector<HTMLElement>("[data-pen='retry']");
    if (retry) pen.play(retry, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 320, delay: from });

    stage.removeAttribute("data-pen-cards");
  }, [ready, timedOut]);

  return (
    <div ref={stageRef} data-pen-stage="waiting" data-pen-cards="waiting" data-own-arrival="" suppressHydrationWarning>
      {children}
    </div>
  );
}

/** The pen: what it writes, draws and stamps, kept so it can be undone. */
export class Pen {
  constructor(
    private stage: HTMLElement,
    private record: { animations: Animation[]; timers: number[]; nodes: Element[] },
  ) {}

  play(element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) {
    if (!element || typeof (element as HTMLElement).animate !== "function") return null;
    const animation = (element as HTMLElement).animate(frames, { easing: OUT, fill: "backwards", ...options });
    this.record.animations.push(animation);
    return animation;
  }

  /** A node of the pen's own, gone when its animation is. */
  private own<T extends Element>(node: T, host: HTMLElement, life: number) {
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.appendChild(node);
    this.record.nodes.push(node);
    this.record.timers.push(window.setTimeout(() => node.remove(), life));
    return node;
  }

  /** Text written line by line, left to right, the pen's point ahead of it. */
  write(element: HTMLElement, delay: number, duration: number, ink = 1) {
    const lines = linesOf(element);
    const box = element.getBoundingClientRect();
    if (!lines.length || !box.width) {
      this.play(element, [{ opacity: 0 }, { opacity: ink }], { duration, delay });
      return delay + duration;
    }
    const W = box.width;
    const total = lines.reduce((sum, line) => sum + Math.max(1, line.right - line.left), 0);
    const time = Math.min(760, duration + 70 * (lines.length - 1));
    const clip: Keyframe[] = [];
    const point: Keyframe[] = [];
    let offset = 0;
    lines.forEach((line, i) => {
      const share = Math.max(1, line.right - line.left) / total;
      const start = i === 0 ? 0 : Math.min(1, offset + 0.001);
      const end = Math.min(1, offset + share);
      const shape = (x: number) =>
        `polygon(0 0, ${W}px 0, ${W}px ${line.top}px, ${x}px ${line.top}px, ${x}px ${line.bottom}px, 0 ${line.bottom}px)`;
      const middle = (line.top + line.bottom) / 2;
      clip.push({ clipPath: shape(line.left), offset: start, easing: "cubic-bezier(0.45, 0, 0.55, 1)" });
      clip.push({ clipPath: shape(line.right), offset: end });
      point.push({ transform: `translate(${line.left}px, ${middle}px)`, offset: start, easing: "cubic-bezier(0.45, 0, 0.55, 1)" });
      point.push({ transform: `translate(${line.right}px, ${middle}px)`, offset: end });
      offset = end;
    });
    clip[clip.length - 1].offset = 1;
    point[point.length - 1].offset = 1;
    this.play(element, clip, { duration: time, delay, easing: "linear" });

    // The point, placed over the element in its parent's frame.
    const host = element.offsetParent instanceof HTMLElement ? element.offsetParent : this.stage;
    const hostBox = host.getBoundingClientRect();
    const tip = document.createElement("span");
    tip.className = "pen-tip";
    tip.setAttribute("aria-hidden", "true");
    tip.style.left = `${box.left - hostBox.left}px`;
    tip.style.top = `${box.top - hostBox.top}px`;
    if (ink < 1) tip.style.setProperty("--ink", String(ink));
    const dot = document.createElement("i");
    tip.appendChild(dot);
    this.own(tip, host, delay + time + 300);
    this.play(tip, point, { duration: time, delay, easing: "linear", fill: "both" });
    this.play(dot, [{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: time, delay, easing: "linear", fill: "both" });
    return delay + time;
  }

  /** A rounded outline drawn round the element in one stroke. */
  outline(element: HTMLElement, delay: number, duration: number, dashed = false) {
    const { width, height } = element.getBoundingClientRect();
    if (!width) return;
    const look = getComputedStyle(element);
    const radius = Math.min(height / 2, parseFloat(look.borderTopLeftRadius) || 0);
    const svg = this.svg(element, width, height, 0);
    const length = 2 * (width + height) - (8 - 2 * Math.PI) * radius;
    const mask = `pen-mask-${Math.random().toString(36).slice(2)}`;
    svg.innerHTML = dashed
      ? `<defs><mask id="${mask}"><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="none" stroke="#fff" stroke-width="4" pathLength="${length}" stroke-dasharray="${length}" stroke-dashoffset="${length}" /></mask></defs><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="none" stroke="var(--arrive)" stroke-width="1.5" stroke-dasharray="6 5" mask="url(#${mask})" />`
      : `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="none" stroke="var(--arrive)" stroke-width="2" stroke-linecap="round" pathLength="${length}" stroke-dasharray="${length}" stroke-dashoffset="${length}" />`;
    const stroke = svg.querySelector(dashed ? "mask rect" : "rect");
    this.play(stroke, [{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration, delay, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "both" });
    this.play(svg, [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: duration + 360, delay, fill: "both" });
    this.play(element, [{ borderColor: "transparent", boxShadow: "none" }, { borderColor: "transparent", boxShadow: "none", offset: 0.75 }, {}], { duration: duration + 240, delay: 0, easing: "linear" });
    this.record.timers.push(window.setTimeout(() => svg.remove(), delay + duration + 420));
  }

  /** The chosen key circled in ink, as a hand would, a little loose. */
  circle(element: HTMLElement, delay: number, duration: number) {
    const { width, height } = element.getBoundingClientRect();
    if (!width) return;
    const pad = 5;
    const svg = this.svg(element, width + pad * 2, height + pad * 2, -pad);
    const w = width + pad * 2;
    const h = height + pad * 2;
    // A loop that overshoots where it began, the way a quick circle does.
    const d = `M ${w * 0.62} ${2} C ${w * 1.02} ${0}, ${w + 1} ${h - 1}, ${w * 0.5} ${h - 1.5} C ${-1} ${h}, ${-1} ${1.5}, ${w * 0.5} ${2.5} L ${w * 0.72} ${4}`;
    svg.innerHTML = `<path d="${d}" fill="none" stroke="var(--arrive)" stroke-width="2" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" />`;
    this.play(svg.querySelector("path"), [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration, delay, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "both" });
    this.play(svg, [{ opacity: 1 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }], { duration: duration + 500, delay, fill: "both" });
    this.record.timers.push(window.setTimeout(() => svg.remove(), delay + duration + 560));
  }

  private svg(host: HTMLElement, width: number, height: number, inset: number) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "pen-stroke");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.style.left = `${inset}px`;
    svg.style.top = `${inset}px`;
    return this.own(svg, host, 10_000);
  }

  /** A note card: settled, written, tagged, stamped. */
  card(card: HTMLElement, at: number) {
    const shared = card.querySelector("[data-pen-shared]") !== null;
    this.play(card, shared
      ? [{ opacity: 0, transform: "translateX(-28px) rotate(-1.2deg)" }, { opacity: 1, transform: "translateX(2px) rotate(0.2deg)", offset: 0.7 }, { opacity: 1, transform: "none" }]
      : [{ opacity: 0, transform: "translateY(10px) scale(0.985)" }, { opacity: 1, transform: "none" }],
    { duration: shared ? 460 : 340, delay: at });

    this.play(card.querySelector("[data-pen-lang]"), [{ opacity: 0, transform: "translateX(-6px)" }, { opacity: 1, transform: "none" }], { duration: 280, delay: at + 80 });

    let next = at + 140;
    const text = card.querySelector<HTMLElement>("[data-pen-text]");
    if (text) next = this.write(text, next, 300);
    const meaning = card.querySelector<HTMLElement>("[data-pen-meaning]");
    if (meaning) next = this.write(meaning, next - 60, 240, 0.6);

    this.play(card.querySelector("[data-pen-date]"), [
      { opacity: 0, transform: "scale(1.8) rotate(-10deg)" },
      { opacity: 1, transform: "scale(0.92) rotate(-2deg)", offset: 0.6 },
      { opacity: 1, transform: "none" },
    ], { duration: 320, delay: at + 220, easing: "cubic-bezier(0.5, 0, 0.75, 0)" });

    Array.from(card.querySelectorAll("[data-pen-tag]")).forEach((tag, i) => {
      this.play(tag, [
        { opacity: 0, transform: "scale(1.4) rotate(-8deg)" },
        { opacity: 1, transform: "scale(0.94) rotate(2deg)", offset: 0.55 },
        { opacity: 1, transform: "none" },
      ], { duration: 300, delay: next - 40 + i * 70, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
    });

    this.play(card.querySelector("[data-pen-shared]"), [{ opacity: 0, transform: "translateX(-10px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: next });
  }
}

/** The element's lines as drawn, in its own frame, clamped lines left out. */
function linesOf(element: HTMLElement): Line[] {
  const box = element.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(element);
  const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.bottom <= box.bottom + 1 && rect.top >= box.top - 1);
  range.detach?.();
  const lines: Line[] = [];
  for (const rect of rects.sort((a, b) => a.top - b.top || a.left - b.left)) {
    const top = rect.top - box.top;
    const bottom = rect.bottom - box.top;
    const last = lines[lines.length - 1];
    if (last && top < last.bottom - 2) {
      last.left = Math.min(last.left, rect.left - box.left);
      last.right = Math.max(last.right, rect.right - box.left);
      last.bottom = Math.max(last.bottom, bottom);
    } else {
      lines.push({ left: rect.left - box.left, right: rect.right - box.left, top, bottom });
    }
  }
  // Each line reaches the next, so nothing between them is cut off.
  lines.forEach((line, i) => {
    if (i === 0) line.top = 0;
    const next = lines[i + 1];
    line.bottom = next ? next.top : Math.max(line.bottom, box.height);
  });
  return lines;
}
