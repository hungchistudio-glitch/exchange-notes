"use client";

import { useLayoutEffect, useRef } from "react";

import { interfaceSounds } from "@/lib/sound/interfaceSounds";

import styles from "./BoutiqueEntrance.module.css";

/* =========================================================
   The shop's way in: a boutique opening for the evening (Chi, 2026-12-03:
   打開商店動畫也應該可以更好; 精品店玻璃門, 絲絨布幕揭開, 櫥窗燈光逐排點亮,
   in place of the holographic scan)

     精品店玻璃門 — the page opens behind a pair of frosted glass doors,
       the shop's name etched across them and brass pulls at the meeting
       edge. Coming from Home's bag key, the bag flies to the doors and
       becomes the emblem on them. The doors slide apart, a light passing
       across the glass, warm light pouring from the gap, and the door's
       bell rings.
     櫥窗燈光逐排點亮 — inside it is dim until the lights come on: the
       room lightens from the top down, and over each row of pieces a small
       spot comes on in turn, a glint crossing every piece it lights.
     絲絨布幕揭開 — Yumi's stand waits under a velvet cloth (her 3D scene is
       built behind the doors and under it, so nothing hitches in sight);
       once she is drawn the cloth is lifted away, with its weight and the
       sheen in its folds, and she is there in a spotlight with dust
       turning in it.

   The whole of it the first visit of a day; after that a short way in,
   about 0.6 s (Chi, 2026-12-19: 一天第一次完整，之後短版): the doors part
   quickly, the room lightens in one sweep with no spot over each row, and
   the cloth comes off as soon as she is drawn.

   Drawn with the page (the server's too), so the doors are there from the
   first paint; it begins once the page is alive. A tap, a scroll or a key
   ends it at once. Transforms and opacity only, the lights included, so
   the compositor carries it. Under reduced motion it is never
   rendered (YumiShop).
   ========================================================= */

const NOTE = "exchange-notes:shop-from-key";
const NOTE_LIFE_MS = 4_000;
/** Velvet lifted no later than this after the doors, whether she is drawn or not. */
const MOST_WAIT_FOR_YUMI_MS = 2_000;
const MOST_WAIT_SHORT_MS = 1_400;
const DAY = "exchange-notes:shop-doors-day";

type Box = { x: number; y: number; w: number; h: number };

/* The note, once taken, for a moment: React's development double mount
   runs the entrance's effect a second time a little later, and that run is
   the one kept, so it must find the same note. */
let lastTaken: { box: Box; at: number } | null = null;

function takeFromKey(): Box | null {
  try {
    const raw = window.sessionStorage.getItem(NOTE);
    if (raw) {
      window.sessionStorage.removeItem(NOTE);
      const note = JSON.parse(raw) as Box & { at: number };
      if (!(Date.now() - note.at < NOTE_LIFE_MS)) return null;
      lastTaken = { box: note, at: performance.now() };
      return note;
    }
  } catch {
    return null;
  }
  return lastTaken && performance.now() - lastTaken.at < 1000 ? lastTaken.box : null;
}

/* The day's first visit gets the whole way in. Decided once a mount, and
   for a moment after, for the development double mount as above. */
let lastDecided: { full: boolean; at: number } | null = null;

function firstVisitToday(): boolean {
  if (lastDecided && performance.now() - lastDecided.at < 1000) return lastDecided.full;
  const now = new Date();
  const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  let full = true;
  try {
    full = window.localStorage.getItem(DAY) !== today;
    window.localStorage.setItem(DAY, today);
  } catch {
    full = true;
  }
  lastDecided = { full, at: performance.now() };
  return full;
}

/*
 * The catalogue's pieces on the shelves that are on the screen, measured.
 * Only those shelves: one off the screen is not laid out until it comes near
 * (content-visibility, YumiShop.module.css), and asking where one of its
 * pieces is lays it out on the spot. Asked of every piece, all seventeen
 * were, one after another, in the task the doors start to open in: seven
 * tenths of a second on a slow phone, for two rows of lights (Chi, 2027-01-01).
 */
function piecesInSight(page: HTMLElement, height: number) {
  const inSight = new Map<Element, boolean>();
  const seen = (shelf: Element) => {
    let is = inSight.get(shelf);
    if (is === undefined) {
      const { top, bottom } = shelf.getBoundingClientRect();
      inSight.set(shelf, is = top < height && bottom > 0);
    }
    return is;
  };
  return Array.from(page.querySelectorAll<HTMLElement>("[data-shop-catalog] li"))
    .filter((el) => seen(el.closest("section") ?? el))
    .map((el) => ({ el, box: el.getBoundingClientRect() }));
}

export default function BoutiqueEntrance({ title, cosmic, onDone }: {
  /** The shop's name, etched on the glass. */
  title: string;
  cosmic: boolean;
  /** It is over, or was cut short. */
  onDone: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const page = root?.parentElement;
    if (!root || !page) return;
    root.setAttribute("data-go", "");
    /* Without Web Animations (a test runner), it simply opens. */
    if (typeof root.animate !== "function") {
      onDone();
      return;
    }
    const full = firstVisitToday();
    root.setAttribute("data-length", full ? "full" : "short");

    const animations: Animation[] = [];
    const timers: number[] = [];
    let ended = false;
    const play = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const a = el.animate(frames, options);
      animations.push(a);
      return a;
    };
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const add = (parent: HTMLElement, className: string, style: Partial<CSSStyleDeclaration> = {}) => {
      const el = document.createElement("i");
      el.className = className;
      Object.assign(el.style, style);
      parent.appendChild(el);
      return el;
    };
    const H = window.innerHeight;

    const left = root.querySelector<HTMLElement>("[data-door='left']")!;
    const right = root.querySelector<HTMLElement>("[data-door='right']")!;
    const emblem = root.querySelector<HTMLElement>("[data-emblem]")!;
    const gap = root.querySelector<HTMLElement>("[data-gap]")!;
    const dim = root.querySelector<HTMLElement>("[data-dim]")!;

    /* ── everything measured, before anything is written ──────────
       Every box and corner the entrance needs is read here in one pass.
       A read after a write makes the browser restyle and lay out the page
       on the spot, and the shop is a catalogue of seventy-odd cards: the
       lights used to read each row's corner just after adding the row
       before it its cone and glint, which laid the whole page out again
       once a row, in the same task as the doors starting to open
       (2026-12-04: 0.3 s of a 4x-slowed phone). */
    const from = takeFromKey();
    const emblemBox = from ? emblem.getBoundingClientRect() : null;
    // The short way in lights no row by row: nothing of the catalogue is measured.
    const pieces = (full ? piecesInSight(page, H) : [])
      .filter(({ box }) => box.width > 20 && box.height > 20 && box.top < H && box.bottom > 0)
      .slice(0, 24);
    const rowsByTop = new Map<number, { el: HTMLElement; box: DOMRect }[]>();
    for (const piece of pieces) {
      const key = Math.round(piece.box.top / 24);
      rowsByTop.set(key, [...(rowsByTop.get(key) ?? []), piece]);
    }
    const rows = [...rowsByTop.entries()]
      .sort(([a], [b]) => a - b)
      .map(([, row]) => ({
        row,
        radius: getComputedStyle(row[0].el.firstElementChild ?? row[0].el).borderRadius || "18px",
      }));
    const stage = page.querySelector<HTMLElement>("[data-shop-stage]");
    const stageBox = stage?.getBoundingClientRect();

    /* ── the bag, from Home's key, becomes the emblem on the doors ── */
    const BAG = from ? (full ? 420 : 260) : 0;
    if (from && emblemBox) {
      const box = emblemBox;
      const dx = from.x + from.w / 2 - (box.left + box.width / 2);
      const dy = from.y + from.h / 2 - (box.top + box.height / 2);
      const s = Math.max(0.3, from.w / Math.max(1, box.width));
      play(
        emblem,
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(-8deg)`, opacity: 1 },
          { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 30}px) scale(${(s + 1) / 2}) rotate(6deg)`, opacity: 1, offset: 0.55 },
          { transform: "translate(0px, 0px) scale(1) rotate(0deg)", opacity: 1 },
        ],
        { duration: BAG, easing: "cubic-bezier(0.45, 0, 0.25, 1)", fill: "both" },
      );
      // It settles into the glass with a little flash of light round it.
      const flash = add(emblem, styles.emblemFlash);
      play(flash, [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "scale(1.2)", offset: 0.35 }, { opacity: 0, transform: "scale(1.7)" }], {
        duration: 420,
        delay: BAG - 80,
        easing: "ease-out",
        fill: "both",
      });
    }

    /* ── the doors slide apart ───────────────────────────────── */
    const OPEN = BAG + (full ? (from ? 140 : 220) : 60);
    const OPEN_MS = full ? 900 : 480;
    const glide = "cubic-bezier(0.65, 0, 0.25, 1)";
    play(left, [{ transform: "perspective(1400px) translateX(0) rotateY(0deg)" }, { transform: "perspective(1400px) translateX(-102%) rotateY(14deg)" }], {
      duration: OPEN_MS,
      delay: OPEN,
      easing: glide,
      fill: "both",
    });
    play(right, [{ transform: "perspective(1400px) translateX(0) rotateY(0deg)" }, { transform: "perspective(1400px) translateX(102%) rotateY(-14deg)" }], {
      duration: OPEN_MS,
      delay: OPEN,
      easing: glide,
      fill: "both",
    });
    // A light passing across the glass as they move.
    root.querySelectorAll<HTMLElement>("[data-sheen]").forEach((sheen, i) =>
      play(sheen, [{ transform: "translateX(-120%)", opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: "translateX(160%)", opacity: 0 }], {
        duration: full ? 820 : 440,
        delay: OPEN - 120 + i * 60,
        easing: "cubic-bezier(0.4, 0, 0.3, 1)",
        fill: "both",
      }),
    );
    // Warm light pouring from the gap, then the room behind it.
    play(gap, [{ opacity: 0, transform: "scaleX(0.2)" }, { opacity: 1, transform: "scaleX(1)", offset: 0.25 }, { opacity: 0, transform: "scaleX(5)" }], {
      duration: OPEN_MS + 200,
      delay: OPEN - 80,
      easing: "ease-out",
      fill: "both",
    });
    play(emblem, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: OPEN, fill: "forwards" });
    later(OPEN, () => interfaceSounds.reward());

    /* ── the lights come on, from the top, row by row ────────── */
    const LIGHTS = OPEN + (full ? 420 : 120);
    const LIGHTS_MS = full ? 1100 : 480;
    /* The shade's clear top edge runs from just above the room to just
       below it (BoutiqueEntrance.module.css, .dim): by transform, so the
       compositor moves it. */
    play(dim, [{ transform: "translateY(-140px)" }, { transform: `translateY(${H + 140}px)` }], {
      duration: LIGHTS_MS,
      delay: LIGHTS,
      easing: "cubic-bezier(0.45, 0, 0.35, 1)",
      fill: "both",
    });
    rows.forEach(({ row, radius }, r) => {
      const rowTop = Math.min(...row.map(({ box }) => box.top));
      const when = LIGHTS + Math.max(0, (rowTop / H) * LIGHTS_MS * 0.85);
      later(when, () => interfaceSounds.tap());
      row.forEach(({ box }, i) => {
        // A spot from the ceiling, a soft cone down onto the piece.
        const cone = add(root, styles.cone, {
          left: `${box.left + box.width / 2 - box.width * 0.5}px`,
          top: `${box.top - 18}px`,
          width: `${box.width}px`,
          height: `${box.height * 0.62 + 18}px`,
        });
        play(cone, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0.7, offset: 0.6 }, { opacity: 0 }], {
          duration: 1400,
          delay: when + i * 40,
          easing: "ease-out",
          fill: "both",
        });
        // And the glint it makes crossing the piece.
        const glint = add(root, styles.glint, {
          left: `${box.left}px`,
          top: `${box.top}px`,
          width: `${box.width}px`,
          height: `${box.height}px`,
          borderRadius: radius,
        });
        play(glint.appendChild(document.createElement("b")), [{ transform: "translateX(-130%) skewX(-18deg)" }, { transform: "translateX(230%) skewX(-18deg)" }], {
          duration: 700,
          delay: when + 80 + i * 60 + r * 10,
          easing: "cubic-bezier(0.4, 0, 0.2, 1)",
          fill: "both",
        });
      });
    });

    /* ── the velvet, lifted off Yumi once she is drawn ───────── */
    const velvet = root.querySelector<HTMLElement>("[data-velvet]")!;
    let lifted = false;
    let watch: MutationObserver | null = null;
    if (stageBox && stageBox.width > 0) {
      Object.assign(velvet.style, {
        left: `${stageBox.left}px`,
        top: `${stageBox.top}px`,
        width: `${stageBox.width}px`,
        height: `${stageBox.height}px`,
        display: "block",
      });
      const lift = () => {
        if (lifted || ended) return;
        lifted = true;
        watch?.disconnect();
        const LIFT_MS = full ? 1050 : 620;
        interfaceSounds.page();
        play(
          velvet,
          [
            { transform: "translateY(0) scaleX(1) scaleY(1)", opacity: 1, offset: 0 },
            // Taken up from the middle: a moment's tension, then it goes.
            { transform: "translateY(-3%) scaleX(0.985) scaleY(1.015)", opacity: 1, offset: 0.16 },
            { transform: "translateY(-46%) scaleX(0.9) scaleY(0.72)", opacity: 1, offset: 0.55 },
            { transform: "translateY(-118%) scaleX(0.78) scaleY(0.42)", opacity: 0 },
          ],
          { duration: LIFT_MS, easing: "cubic-bezier(0.55, 0, 0.3, 1)", fill: "both" },
        );
        // Its folds gather and catch the light as it rises.
        velvet.querySelectorAll<HTMLElement>("[data-folds], [data-velvet-light]").forEach((layer) =>
          play(layer, [{ transform: "scaleX(1)", opacity: layer.hasAttribute("data-folds") ? 1 : 0 }, { transform: "scaleX(0.62)", opacity: 1, offset: 0.6 }, { transform: "scaleX(0.5)", opacity: layer.hasAttribute("data-folds") ? 1 : 0.4 }], {
            duration: LIFT_MS,
            easing: "cubic-bezier(0.55, 0, 0.3, 1)",
            fill: "both",
          }),
        );
        // The spot on her, and dust turning in it: the whole way in only.
        if (full) {
          const spot = root.querySelector<HTMLElement>("[data-spot]")!;
          const coneTop = Math.max(0, stageBox.top - 40);
          Object.assign(spot.style, {
            left: `${stageBox.left + stageBox.width * 0.15}px`,
            top: `${coneTop}px`,
            width: `${stageBox.width * 0.7}px`,
            height: `${stageBox.bottom - coneTop}px`,
            display: "block",
          });
          play(spot, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0.8, offset: 0.7 }, { opacity: 0 }], {
            duration: 2000,
            delay: 160,
            easing: "ease-in-out",
            fill: "both",
          });
          for (let i = 0; i < 16; i++) {
            const mote = add(spot, styles.mote, {
              left: `${12 + ((i * 37) % 76)}%`,
              top: `${20 + ((i * 53) % 70)}%`,
            });
            play(mote, [
              { opacity: 0, transform: "translate(0, 0)" },
              { opacity: 0.9, offset: 0.4 },
              { opacity: 0, transform: `translate(${((i * 29) % 21) - 10}px, ${-14 - ((i * 17) % 20)}px)` },
            ], { duration: 1500 + ((i * 41) % 600), delay: 300 + ((i * 61) % 500), easing: "ease-out", fill: "both" });
          }
        }
        later(LIFT_MS + (full ? 1500 : 200), end);
      };
      // She is drawn: the stand's canvas says live.
      const canvas = stage?.querySelector("canvas");
      const live = () => canvas?.getAttribute("data-live") === "true";
      const tryLift = () => {
        if (live()) later(180, lift);
      };
      later(OPEN + OPEN_MS, () => {
        if (live()) lift();
        else if (canvas) {
          watch = new MutationObserver(tryLift);
          watch.observe(canvas, { attributes: true, attributeFilter: ["data-live"] });
        }
      });
      later(OPEN + OPEN_MS + (full ? MOST_WAIT_FOR_YUMI_MS : MOST_WAIT_SHORT_MS), lift);
    } else {
      later(LIGHTS + LIGHTS_MS + (full ? 300 : 0), () => end());
    }

    function end() {
      if (ended) return;
      ended = true;
      watch?.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      animations.forEach((a) => a.cancel());
      events.forEach((name) => window.removeEventListener(name, cut, { capture: true }));
      onDone();
    }
    const cut = () => end();
    const events = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    events.forEach((name) => window.addEventListener(name, cut, { once: true, capture: true, passive: true }));

    return () => {
      ended = true;
      watch?.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      animations.forEach((a) => a.cancel());
      events.forEach((name) => window.removeEventListener(name, cut, { capture: true }));
    };
    // Once, as the page comes alive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={rootRef} className={styles.entrance} data-holo-overlay="" data-look={cosmic ? "cosmic" : "standard"} aria-hidden="true">
      {/* The room, dim until its lights come on. */}
      <div className={styles.dim} data-dim="" />
      {/* Yumi's stand, under its cloth (placed over the stand once measured). */}
      <div className={styles.velvet} data-velvet="">
        <span className={styles.folds} data-folds="" />
        <span className={styles.velvetLight} data-velvet-light="" />
        <span className={styles.hem} />
      </div>
      <div className={styles.spot} data-spot="" />
      {/* The doors, closed from the first paint. */}
      <div className={styles.doors}>
        <span className={styles.gap} data-gap="" />
        <div className={styles.door} data-door="left">
          <span className={styles.sheen} data-sheen="" />
          {/* The name runs across both panes, cut at the seam as glass is. */}
          <span className={styles.etch} data-side="left">{title}</span>
          <span className={styles.pull} />
        </div>
        <div className={styles.door} data-door="right">
          <span className={styles.sheen} data-sheen="" />
          <span className={styles.etch} data-side="right">{title}</span>
          <span className={styles.pull} />
        </div>
        <span className={styles.emblem} data-emblem="">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M5.2 8.4h13.6l-1.1 11.2a1.6 1.6 0 0 1-1.6 1.4H7.9a1.6 1.6 0 0 1-1.6-1.4Z" />
            <path d="M8.7 8.4V7a3.3 3.3 0 0 1 6.6 0v1.4" fill="none" />
            <path d="M13.7 13.1a2.2 2.2 0 1 0 0 2.6" fill="none" />
          </svg>
        </span>
      </div>
    </div>
  );
}
