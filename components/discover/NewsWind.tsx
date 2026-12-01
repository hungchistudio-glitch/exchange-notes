"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import {
  createNewsWind,
  glyphPool,
  letterTargets,
  timeAtFront,
  type FrontPlan,
  type NewsWind as Wind,
  type WindTarget,
} from "@/lib/discover/newsWind";
import { reducedMotion } from "@/lib/discover/newsWindDay";
import { holdIdleWork } from "@/lib/yumi3d/prepareWhenIdle";
import { interfaceSounds, type RadioSearch } from "@/lib/sound/interfaceSounds";

/* =========================================================
   The news page's arrival (Chi, 2026-11-28): a wind of today's letters
   while the stories load, then a gust front that blows the page into place,
   and the Yumi logo dropped in last like a ball that bounces three times.

   The front (Chi, the second pass: 風前線掃過，介面被吹成形; 陣陣風, 慣性與
   重量, 落地滑行, 餘風; about 1.2 seconds; the title keeps its own decode):
   - a line leaning forward at the top sweeps left to right in two surges
     (lib/discover/newsWind.ts draws it). Ahead of it the page is not there
     yet (a clip-path follows the line); behind it, it is.
   - Every piece of the page marked data-wind-piece or data-wind-part is
     blown in as the front reaches its top-left corner: from upwind, lifted
     a little, tilted, landing and sliding to a stop along its line with a
     small rebound. Its weight decides how: a heavy card is moved less and
     later, a light label further, sooner and with more tilt.
   - Copies of its letters are shaken loose as it lands and fly on
     downwind, dissolving.
   - An after-gust follows: each piece leans with it and rights itself,
     light ones lifting off their line a moment.
   It has to be smooth to be believed (Chi: 卡卡的), so (measured on a
   production build, real GPU): letters are stamped from a glyph atlas, not
   drawn as text; the content's box is read once, not every frame; the
   page's stage carries data-own-arrival, so RouteStage's warp or lamp does
   not play over it; and the key's Yumi is made only after the front has
   passed (holdIdleWork), then dropped once she is drawn.
   All of it is planned when the front sets off, as animations with delays
   (the compositor runs them whatever the main thread does), from the same
   function that moves the front, so a card arrives exactly when the line
   reaches it.

   The stage (DailyNews's outer element) carries the phase in
   data-news-wind; app/globals.css hides the page's content while the wind
   blows and clips it to the front while it sweeps. Everything here ends in
   the page shown: a finish on every path (done, hidden tab, a stalled frame
   loop, unmount), and CSS fail-safes for a script that never ran.

   Full once a day; after that, a short gust and a quicker front with no
   after-gust. A refresh from the logo does the short one too. Reduced
   motion: none of it.

   It is heard as well, where the interface's sounds are on (Chi, the same
   day: 舊式收音台找訊號的雜音): a shortwave set searching for as long as
   the stories load, then, as the front sets off, the static falls away
   under a clear tone and the wind takes over; Yumi lands with a soft thud
   at each bounce (lib/sound/interfaceSounds.ts).
   ========================================================= */

type Timing = { minGustMs: number; sweepMs: number; afterMs: number; scale: number; budget: number };

function timingFor(full: boolean, brisk = false): Timing {
  const phone = typeof window !== "undefined" && window.innerWidth < 768;
  const slow = typeof navigator !== "undefined" && (navigator.hardwareConcurrency ?? 8) <= 4;
  const budget = Math.round((full ? (phone ? 460 : 800) : phone ? 170 : 260) * (slow ? 0.7 : 1));
  /* The landing (brisk): nothing is loading, so the gust before the front
     is only long enough to be seen. */
  if (brisk) {
    return full
      ? { minGustMs: 520, sweepMs: 760, afterMs: 360, scale: 1, budget }
      : { minGustMs: 260, sweepMs: 480, afterMs: 0, scale: 0.62, budget };
  }
  return full
    ? { minGustMs: 950, sweepMs: 740, afterMs: 360, scale: 1, budget }
    : { minGustMs: 420, sweepMs: 430, afterMs: 0, scale: 0.62, budget };
}

/** The front leans forward this much at the top: x + TILT·y = F. */
const TILT = 0.35;

/*
 * How each weight is blown in: how far upwind it starts (px), how high it
 * is lifted, how far it tilts (deg), how long it takes, how far it slides
 * past before it settles, how much later than the line it starts (ms;
 * heavy things lag, light ones are carried ahead), how far it leans in the
 * after-gust and lifts in it, and how many of its letters are shaken loose.
 */
const WEIGHTS = {
  heavy: { carry: 34, lift: 3, turn: 0.55, ms: 560, back: 2, lag: 28, lean: 0.45, rise: 0, loose: 5 },
  medium: { carry: 58, lift: 6, turn: 1.3, ms: 520, back: 3, lag: 0, lean: 0.9, rise: 1.5, loose: 6 },
  light: { carry: 86, lift: 10, turn: 2.6, ms: 480, back: 4.5, lag: -16, lean: 2.2, rise: 4, loose: 3 },
} as const;
type Weight = keyof typeof WEIGHTS;

type Mover = { element: HTMLElement; weight: Weight; key: number; texts: HTMLElement[] };

const MOVERS = "[data-wind-piece], [data-wind-part]";
const TEXTS = "[data-spoken-text], [data-wind-text]";

/** The pieces of the page in view, each with the front's F at its top-left corner. */
function moversIn(root: HTMLElement, viewport: number): Mover[] {
  const movers: Mover[] = [];
  const byElement = new Map<Element, Mover>();
  for (const element of Array.from(root.querySelectorAll<HTMLElement>(MOVERS))) {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.bottom < 0 || rect.top > viewport) continue;
    const named = element.dataset.windPiece || element.dataset.windPart || "";
    const weight: Weight = named in WEIGHTS ? (named as Weight) : "medium";
    const mover = { element, weight, key: rect.left + TILT * rect.top, texts: [] as HTMLElement[] };
    movers.push(mover);
    byElement.set(element, mover);
  }
  // Each run of text sheds from the innermost piece that carries it.
  for (const text of Array.from(root.querySelectorAll<HTMLElement>(TEXTS))) {
    const owner = text.closest(MOVERS);
    const mover = owner ? byElement.get(owner) : undefined;
    if (mover) mover.texts.push(text);
  }
  return movers;
}

/** The colour the page is drawn on: the first background behind the content that is not clear. */
function paperOf(element: HTMLElement) {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor;
    if (color && !/rgba\(.*,\s*0\)$/.test(color) && color !== "transparent") return color;
  }
  return "";
}

/*
 * A piece blown in and landing, baked from a little physics into keyframes
 * (Chi: 落地滑行, 慣性與重量; how things really come down in wind):
 * - across: an under-damped spring from upwind, still moving with the gust
 *   when it arrives, so it slides to a stop and steps back a touch;
 * - down: a light piece comes down in hops, each arc lower, the way wind
 *   moves light things over the ground (saltation); a medium one hops
 *   once; a heavy one only settles and slides (creep);
 * - turn: tilted as it flies, then rocking about lying flat as it settles,
 *   less each time, as falling leaves and cards do.
 * Sampled every twentieth of its time and joined in straight lines, so the
 * compositor plays the motion exactly as computed.
 */
const LANDING = {
  heavy: { hops: [] as Array<[number, number, number]>, damping: 0.86, rock: 0.35 },
  medium: { hops: [[0, 0.3, 1]] as Array<[number, number, number]>, damping: 0.78, rock: 0.45 },
  light: { hops: [[0, 0.24, 1], [0.24, 0.4, 0.38]] as Array<[number, number, number]>, damping: 0.7, rock: 0.55 },
};

export function landingKeyframes(weight: Weight, scale: number, jitter: number): Keyframe[] {
  const w = WEIGHTS[weight];
  const shape = LANDING[weight];
  const carry = w.carry * scale * jitter;
  const lift = w.lift * scale * jitter;
  const turn = w.turn * scale * jitter;
  const omega = 10;
  const zeta = shape.damping;
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  const v0 = carry * 3;
  const b = (v0 - zeta * omega * carry) / wd;
  const across = (u: number) => Math.exp(-zeta * omega * u) * (-carry * Math.cos(wd * u) + b * Math.sin(wd * u));
  const landed = shape.hops.length ? shape.hops[shape.hops.length - 1][1] : 0.22;
  const up = (u: number) => {
    if (!shape.hops.length) return u >= landed ? 0 : -lift * (1 - u / landed) ** 2;
    for (const [from, to, height] of shape.hops) {
      if (u < from || u > to) continue;
      const s = (u - from) / (to - from);
      // The first comes down from where the gust dropped it; the rest are arcs.
      return from === 0 ? -lift * height * (1 - s * s) : -lift * height * 4 * s * (1 - s);
    }
    return 0;
  };
  const tilt = (u: number) => {
    if (u < landed) return -turn * (1 - u / landed);
    const since = u - landed;
    return turn * shape.rock * Math.exp(-since * 7) * Math.sin(TAU * 2.4 * since);
  };
  const frames: Keyframe[] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const done = i === steps;
    frames.push({
      offset: u,
      transform: done ? "translate(0px, 0px) rotate(0deg)" : `translate(${across(u).toFixed(1)}px, ${up(u).toFixed(1)}px) rotate(${tilt(u).toFixed(2)}deg)`,
      opacity: Math.min(1, u / 0.1),
    });
  }
  return frames;
}

const TAU = Math.PI * 2;

/** The after-gust: it leans downwind, a light one lifts, and rights itself. */
function leanKeyframes(weight: Weight): Keyframe[] {
  const w = WEIGHTS[weight];
  const at = (y: number, r: number) => `translate(0px, ${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg)`;
  return [
    { offset: 0, transform: at(0, 0), easing: "cubic-bezier(0.3, 0.7, 0.4, 1)" },
    { offset: 0.35, transform: at(-w.rise, w.lean), easing: "cubic-bezier(0.45, 0, 0.55, 1)" },
    { offset: 0.72, transform: at(0, -w.lean * 0.3), easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
    { offset: 1, transform: at(0, 0) },
  ];
}

/** Three bounces, each lower and quicker, squashing on the floor. */
function dropKeyframes(height: number): Keyframe[] {
  const fall = "cubic-bezier(0.55, 0, 1, 0.45)";
  const rise = "cubic-bezier(0, 0.55, 0.45, 1)";
  const at = (offset: number, y: number, sx: number, sy: number, easing: string) => ({
    offset,
    transform: `translateY(${y.toFixed(1)}px) scale(${sx}, ${sy})`,
    easing,
  });
  return [
    { ...at(0, -height, 0.9, 1.12, fall), opacity: 1 },
    at(0.4, 0, 1.24, 0.76, rise),
    at(0.44, -6, 0.98, 1.03, rise),
    at(0.6, -54, 0.97, 1.04, fall),
    at(0.75, 0, 1.13, 0.87, rise),
    at(0.78, -3, 1, 1, rise),
    at(0.87, -17, 0.99, 1.01, fall),
    at(0.94, 0, 1.06, 0.94, rise),
    at(1, 0, 1, 1, "linear"),
  ];
}

export default function NewsWind({
  stageRef,
  ready,
  glyphs,
  gustKey,
  cosmic,
  night = false,
  celadon = false,
  brisk = false,
  onSweep,
}: {
  /** The element whose data-news-wind the page's CSS follows. */
  stageRef: React.RefObject<HTMLElement | null>;
  /** The stories are on the page (not loading, not refreshing). */
  ready: boolean;
  /** Today's headlines and summaries, as one string. */
  glyphs: string;
  /** Goes up when a refresh starts: a short gust over the page. */
  gustKey: number;
  cosmic: boolean;
  /** The landing's colours (lib/discover/newsWind.ts). */
  night?: boolean;
  celadon?: boolean;
  /** A shorter wait before the front: nothing on the page is loading. */
  brisk?: boolean;
  /** The front has set off, at `plan.start`, for `plan.duration`. */
  onSweep?: (plan: FrontPlan) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const run = useRef<{
    wind: Wind;
    full: boolean;
    startedAt: number;
    frame: number;
    assembling: boolean;
    finish: () => void;
  } | null>(null);
  const glyphsRef = useRef<string[]>(glyphPool(glyphs));
  const readyRef = useRef(ready);
  const lastGust = useRef(gustKey);
  useEffect(() => { glyphsRef.current = glyphPool(glyphs); }, [glyphs]);
  useEffect(() => { readyRef.current = ready; }, [ready]);

  const begin = (full: boolean) => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas || reducedMotion()) {
      stage?.removeAttribute("data-news-wind");
      stage?.removeAttribute("data-news-wind-logo");
      return;
    }
    run.current?.finish();
    const timing = timingFor(full, brisk);
    const wind = createNewsWind(canvas, { cosmic, night, celadon, budget: timing.budget, glyphs: () => glyphsRef.current });
    stage.setAttribute("data-news-wind", "gust");
    if (full) stage.setAttribute("data-news-wind-logo", "waiting");
    canvas.style.display = "block";
    // Searching is loading: the radio runs until the front sets off.
    const radio: RadioSearch = interfaceSounds.radio(!full);
    /* Nothing heavy while the wind is in the air: the key's Yumi is made
       once the front has passed (measured: made mid-front, she froze the
       canvas for 93ms). */
    const releaseIdle = holdIdleWork(8_000);

    let done = false;
    const timers: number[] = [];
    const animations: Animation[] = [];
    const origins: Array<[HTMLElement, string]> = [];
    let content: HTMLElement | null = null;
    /* Where the content is, in the document, read once when the front sets
       off: read every frame after its clip had changed, it forced a style
       and layout pass each frame (measured). Scrolling moves it by scrollY. */
    let box: { left: number; top: number; height: number } | null = null;
    let plan: FrontPlan | null = null;
    const finish = () => {
      if (done) return;
      done = true;
      timers.forEach((timer) => window.clearTimeout(timer));
      if (current.frame) cancelAnimationFrame(current.frame);
      // Whatever has not landed is put in its place at once.
      animations.forEach((animation) => animation.cancel());
      origins.forEach(([element, origin]) => { element.style.transformOrigin = origin; });
      content?.style.removeProperty("--wind-clip");
      releaseIdle();
      wind.dispose();
      radio.stop();
      canvas.style.display = "none";
      stage.removeAttribute("data-news-wind");
      stage.removeAttribute("data-news-wind-logo");
      document.removeEventListener("visibilitychange", onHidden);
      if (run.current === current) run.current = null;
    };
    const onHidden = () => { if (document.hidden) finish(); };
    document.addEventListener("visibilitychange", onHidden);

    const current = { wind, full, startedAt: performance.now(), frame: 0, assembling: false, finish };
    run.current = current;
    wind.blow();

    /* A frame loop that has stopped (a hidden pane, a throttled tab) must
       not keep the page hidden: whatever happens, it is shown by then. */
    timers.push(window.setTimeout(finish, 14_000));

    /* The front: ahead of the line the page is clipped away, behind it the
       page is there. In the content's own coordinates, reaching well past
       its box, so a piece blown in from beyond the margin is not cut. */
    const clipTo = (f: number | null) => {
      if (!content || !box) return;
      if (f === null) {
        content.style.setProperty("--wind-clip", "none");
        return;
      }
      const c = f - (box.left - window.scrollX) - TILT * (box.top - window.scrollY);
      const reach = 600;
      const top = -reach;
      const bottom = box.height + reach;
      content.style.setProperty(
        "--wind-clip",
        `polygon(${-reach}px ${top}px, ${(c - TILT * top).toFixed(1)}px ${top}px, ${(c - TILT * bottom).toFixed(1)}px ${bottom}px, ${-reach}px ${bottom}px)`,
      );
    };

    const settle = () => {
      current.assembling = true;
      content = stage.querySelector<HTMLElement>("[data-wind-content]");
      const width = window.innerWidth;
      const height = window.innerHeight;
      const start = performance.now() + 16;
      plan = { start, duration: timing.sweepMs, tilt: TILT, from: -40, to: width + TILT * height + 40 };
      const random = Math.random;
      // Found: the static falls away and the wind blows the page in.
      radio.lock();
      interfaceSounds.gust((timing.sweepMs + timing.afterMs + 300) / 1000);

      const movers = content ? moversIn(content, height) : [];
      if (content) {
        const rect = content.getBoundingClientRect();
        box = { left: rect.left + window.scrollX, top: rect.top + window.scrollY, height: rect.height };
      }
      clipTo(plan.from);
      stage.setAttribute("data-news-wind", "sweep");
      wind.sweep(plan, content ? paperOf(content) : "");
      onSweep?.(plan);

      const after: FrontPlan | null = timing.afterMs
        ? { start: start + timing.sweepMs * 0.9, duration: timing.afterMs, tilt: TILT, from: plan.from, to: plan.to }
        : null;
      if (after) wind.afterwind(after);

      let last = start + timing.sweepMs;
      for (const mover of movers) {
        const w = WEIGHTS[mover.weight];
        const arrives = timeAtFront(plan, mover.key) + w.lag * timing.scale;
        const lasts = w.ms * (0.75 + 0.25 * timing.scale);
        const { element } = mover;
        if (typeof element.animate !== "function") continue;
        origins.push([element, element.style.transformOrigin]);
        element.style.transformOrigin = "30% 100%";
        animations.push(element.animate(landingKeyframes(mover.weight, timing.scale, 0.85 + random() * 0.3), {
          duration: lasts,
          delay: Math.max(0, arrives - performance.now()),
          fill: "backwards",
        }));
        last = Math.max(last, arrives + lasts);
        // Its letters shaken loose as it lands, and flung on downwind.
        if (mover.texts.length) {
          const loose: WindTarget[] = letterTargets(mover.texts, Math.round(w.loose * (full ? 1 : 0.5)), height);
          wind.shed(loose, arrives + lasts * 0.12, w.carry * timing.scale);
        }
        if (after) {
          const leans = Math.max(timeAtFront(after, mover.key), arrives + lasts + 10);
          animations.push(element.animate(leanKeyframes(mover.weight), {
            duration: timing.afterMs,
            delay: Math.max(0, leans - performance.now()),
          }));
          last = Math.max(last, leans + timing.afterMs);
        }
      }

      /* Heavy work may go once everything has come to rest: made while the
         last dust was still in the air, Yumi still froze it for 70ms. */
      timers.push(window.setTimeout(releaseIdle, Math.max(0, last - performance.now())));
      /* The ball falls while the front is still crossing if Yumi is ready
         (a second visit), else as soon as she is drawn: the last beat,
         never a key that is still a loading ring. */
      const dropped = full
        ? new Promise<void>((resolve) => {
            timers.push(window.setTimeout(() => {
              void logoReady(stage).then(() => (done ? resolve() : void dropLogo(stage, wind).then(resolve)));
            }, timing.sweepMs * 0.3));
          })
        : Promise.resolve();
      const settled = new Promise<void>((resolve) => {
        timers.push(window.setTimeout(resolve, Math.max(0, last - performance.now()) + 40));
      });
      void Promise.all([settled, dropped]).then(async () => {
        if (done) return;
        await wind.clear(220);
        finish();
      });
    };

    const loop = (now: number) => {
      if (done) return;
      wind.step(now);
      if (plan) clipTo(now >= plan.start + plan.duration ? null : (wind.front(now) ?? plan.from));
      if (!current.assembling && readyRef.current && now - current.startedAt >= timing.minGustMs) settle();
      current.frame = requestAnimationFrame(loop);
    };
    current.frame = requestAnimationFrame(loop);
  };

  /* The first arrival. DailyNews hid the page before its first paint
     (prepareNewsWind) and said whether today's is the full one; a page it
     did not hide (reduced motion) gets no wind at all. */
  /* What DailyNews asked for, read once: a mount that is undone and done
     again (React's development check, a remount) starts the same arrival
     rather than finding the attributes its own cleanup removed.
     A passive effect, not a layout one: once this chunk is loaded (a second
     visit to the page in a session), this mounts in the same commit as
     DailyNews, and a child's layout effect runs before its parent's. It
     then found no stage (the ref is attached after it) and no attribute
     (prepareNewsWind had not run), and the page stayed hidden until the
     stylesheet's fail-safe. By a passive effect both have happened; the
     page is already hidden, so starting a frame later costs nothing. */
  const asked = useRef<{ active: boolean; full: boolean } | null>(null);
  useEffect(() => {
    const stage = stageRef.current;
    asked.current ??= {
      active: Boolean(stage?.hasAttribute("data-news-wind")),
      full: stage?.getAttribute("data-news-wind-logo") === "waiting",
    };
    if (asked.current.active) begin(asked.current.full);
    return () => run.current?.finish();
    // Once, on mount: later gusts come from gustKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* A refresh from the logo: a short gust while the new batch is fetched. */
  useEffect(() => {
    if (gustKey === lastGust.current) return;
    lastGust.current = gustKey;
    if (run.current) return;
    begin(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gustKey]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-news-wind-canvas=""
      style={{ position: "fixed", inset: 0, width: "100vw", height: "100dvh", pointerEvents: "none", zIndex: 30, display: "none" }}
    />,
    document.body,
  );
}

/**
 * When the logo's Yumi is drawn (YumiSignalRadar sets data-yumi-live), and
 * three frames after, so her first, slowest frames are behind her. A key
 * that never comes alive (no WebGL) drops anyway after a while.
 */
function logoReady(stage: HTMLElement): Promise<void> {
  const logo = stage.querySelector<HTMLElement>("[data-wind-logo]");
  if (!logo || logo.hasAttribute("data-yumi-live")) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let settled = false;
    const go = () => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      window.clearTimeout(giveUp);
      let frames = 3;
      const wait = () => (frames-- > 0 ? requestAnimationFrame(wait) : resolve());
      requestAnimationFrame(wait);
    };
    const observer = new MutationObserver(() => { if (logo.hasAttribute("data-yumi-live")) go(); });
    observer.observe(logo, { attributes: true, attributeFilter: ["data-yumi-live"] });
    const giveUp = window.setTimeout(go, 2_600);
  });
}

/**
 * The logo, dropped from above the screen into its place: three bounces,
 * squashing on each landing, a ring where it first lands and the radar's
 * rings switching on (data-powering, YumiSignalRadar.module.css).
 */
function dropLogo(stage: HTMLElement, wind: Wind): Promise<void> {
  const logo = stage.querySelector<HTMLElement>("[data-wind-logo]");
  stage.removeAttribute("data-news-wind-logo");
  if (!logo || typeof logo.animate !== "function") return Promise.resolve();
  const box = logo.getBoundingClientRect();
  const height = box.bottom + 40;
  const duration = 950;
  const animation = logo.animate(dropKeyframes(height), { duration, fill: "backwards" });
  logo.style.transformOrigin = "50% 100%";
  const centre = { x: box.left + box.width / 2, y: box.bottom - 2 };
  window.setTimeout(() => {
    wind.ripple(centre.x, centre.y);
    interfaceSounds.thud(1);
    logo.setAttribute("data-powering", "");
    window.setTimeout(() => logo.removeAttribute("data-powering"), 900);
  }, duration * 0.4);
  window.setTimeout(() => {
    wind.ripple(centre.x, centre.y);
    interfaceSounds.thud(0.45);
  }, duration * 0.75);
  // The last, smallest bounce (0.94 of the way, dropKeyframes).
  window.setTimeout(() => interfaceSounds.thud(0.18), duration * 0.94);
  return animation.finished.then(() => {
    logo.style.transformOrigin = "";
  }, () => undefined);
}
