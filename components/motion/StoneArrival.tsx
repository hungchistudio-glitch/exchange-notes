"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { reducedMotion } from "@/lib/discover/newsWindDay";
import {
  STONE,
  createStoneDust,
  shakeAmplitude,
  shakeKeyframes,
  stoneKeyframes,
  throwFrom,
  type Box,
  type StoneWeight,
} from "@/lib/motion/stoneArrival";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { holdIdleWork } from "@/lib/yumi3d/prepareWhenIdle";

/* =========================================================
   The library arriving as thrown stones (Chi, 2026-11-28: 像石頭般從四面八方
   到定位，一樣保持地心引力感; chose: 從四方拋入的重石 · 拋物線飛行, 落地衝擊,
   震動傳遞, 沉穩靜止 · 只靠動作表現 · Yumi 最後的巨石)

   The stage (StoneStage) hid its stones before its first paint. Once the
   page's words are in (or after a moment, whatever happens), every stone in
   view is planned at once, from lib/motion/stoneArrival.ts:
   - one after another down the page, each thrown in from a side, from
     above or from below, along the arc gravity bends it to, and set down
     hard: squashed against its floor, a small hop, rocking still;
   - as each lands, dust and grit fly out from under it, it is heard where
     the interface's sounds are on, and what has already landed nearby is
     jolted, less the further away;
   - last, Yumi comes down from above the screen, the heaviest of them: the
     floor shakes everything already there, a ring of dust spreads under her
     and her halo is lit once.
   Each motion is a compositor animation with a delay, planned up front; the
   dust is one canvas over the page. A short arrival after the day's first:
   quicker, less dust and no grit, and Yumi stays where she is.
   Every path ends with the page shown: a finish once the last dust has
   settled, a hidden tab, an unmount, and a CSS fail-safe.
   ========================================================= */

/** The longest the stones wait for the library's words before they are thrown anyway. */
const MOST_WAIT_MS = 900;
/*
 * And for Yumi: her 3D figure is made while the page is still hidden and
 * nothing moves (making her costs ~90ms of main thread, invisible then),
 * so she is ready to be the last stone. Not for long: a slow first load
 * throws the stones without her, and she drops once she is drawn.
 */
const YUMI_WAIT_MS = 1_000;
const YUMI_LATE_MS = 2_600;

/** Whether the boulder holds a 3D Yumi still being made. */
function yumiPending(stage: HTMLElement) {
  const boulder = stage.querySelector<HTMLElement>('[data-stone="boulder"]');
  const own = boulder?.querySelector<HTMLElement>("[data-own-yumi]");
  return Boolean(own && !own.hasAttribute("data-yumi-live"));
}

/** Resolves once the boulder's Yumi is drawn and three frames on, or after a while. */
function whenYumiLive(stage: HTMLElement): Promise<void> {
  const own = stage.querySelector<HTMLElement>('[data-stone="boulder"] [data-own-yumi]');
  if (!own || own.hasAttribute("data-yumi-live")) return Promise.resolve();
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
    const observer = new MutationObserver(() => { if (own.hasAttribute("data-yumi-live")) go(); });
    observer.observe(own, { attributes: true, attributeFilter: ["data-yumi-live"] });
    const giveUp = window.setTimeout(go, YUMI_LATE_MS);
  });
}
const SHAKE_MS = 220;

type Found = { element: HTMLElement; weight: StoneWeight; rect: DOMRect; hint?: string };

const boxOf = (rect: DOMRect): Box => ({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });

function throwStones(stage: HTMLElement, canvas: HTMLCanvasElement | null, full: boolean, cosmic: boolean): () => void {
  const clear = () => {
    stage.removeAttribute("data-stones");
    stage.removeAttribute("data-stones-full");
  };
  if (!canvas || reducedMotion()) {
    clear();
    return () => {};
  }
  // Nothing heavy is made while stones are in the air.
  const release = holdIdleWork(6_000);
  const scale = full ? 1 : 0.65;
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const scroller = stage.closest<HTMLElement>("[data-app-scroll-viewport]");
  const scrollTop = () => (scroller ? scroller.scrollTop : window.scrollY);
  const top0 = scrollTop();
  const random = Math.random;

  // The stones in view, read once. One inside another moves with it.
  const found: Found[] = Array.from(stage.querySelectorAll<HTMLElement>("[data-stone]"))
    .map((element) => {
      const named = element.dataset.stone ?? "medium";
      return {
        element,
        weight: (named in STONE ? named : "medium") as StoneWeight,
        rect: element.getBoundingClientRect(),
        hint: element.dataset.stoneFrom,
      };
    })
    // In view, and animatable (a browser without Web Animations simply shows the page).
    .filter(({ element, rect }) => typeof element.animate === "function" && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < viewport.height);
  const stones = found.filter((stone) => !found.some((other) => other !== stone && other.element.contains(stone.element)));
  const boulder = full ? stones.find((stone) => stone.weight === "boulder") : undefined;
  const thrown = stones
    .filter((stone) => stone.weight !== "boulder")
    .sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);

  const dust = createStoneDust(canvas, { cosmic });
  canvas.style.display = "block";
  const animations: Animation[] = [];
  const origins: Array<[HTMLElement, string]> = [];
  const timers: number[] = [];
  const landings: Array<{ at: number; x: number; y: number; mass: number; element: HTMLElement }> = [];
  const rests = new Map<HTMLElement, { at: number; x: number; y: number }>();
  const now = performance.now();
  const t0 = now + 40;
  const stagger = full ? 55 : 32;
  let lastLand = t0;
  let end = t0;

  /* Heard as it lands, but never two knocks on top of each other. */
  let lastKnock = 0;
  const knock = (at: number, mass: number, boulderLanding = false) => {
    timers.push(window.setTimeout(() => {
      if (boulderLanding) {
        interfaceSounds.quake();
        return;
      }
      const t = performance.now();
      if (t - lastKnock < 45) return;
      lastKnock = t;
      interfaceSounds.stone(mass * (full ? 1 : 0.6));
    }, Math.max(0, at - performance.now())));
  };

  const plan = (stone: Found, from: ReturnType<typeof throwFrom>, start: number, weight: StoneWeight) => {
    const motion = stoneKeyframes(weight, from, boxOf(stone.rect), viewport, weight === "boulder" ? 1 : scale, random());
    origins.push([stone.element, stone.element.style.transformOrigin]);
    stone.element.style.transformOrigin = "50% 100%";
    animations.push(stone.element.animate(motion.keyframes, {
      duration: motion.duration,
      delay: Math.max(0, start - performance.now()),
      // Held where it is thrown from (off the screen) until its turn.
      fill: "backwards",
    }));
    const lands = start + motion.flight;
    const x = stone.rect.left + stone.rect.width / 2;
    const y = stone.rect.top + stone.rect.height / 2;
    landings.push({ at: lands, x, y, mass: STONE[weight].mass, element: stone.element });
    rests.set(stone.element, { at: start + motion.duration, x, y });
    end = Math.max(end, start + motion.duration);
    return lands;
  };

  thrown.forEach((stone, index) => {
    const from = throwFrom(index, boxOf(stone.rect), viewport, stone.weight, stone.hint);
    const lands = plan(stone, from, t0 + index * stagger, stone.weight);
    const { rect } = stone;
    dust.impact(lands, rect.left + rect.width / 2, rect.bottom + top0, rect.width, stone.weight, scale);
    knock(lands, STONE[stone.weight].mass);
    lastLand = Math.max(lastLand, lands);
  });

  /* The shock passed on: each landing jolts what is already at rest,
     less the further away, never what is still in the air. */
  const shake = (hits: typeof landings) => {
    for (const hit of hits) {
      for (const [element, rest] of rests) {
        if (element === hit.element || rest.at > hit.at) continue;
        const amplitude = shakeAmplitude(hit.mass, Math.hypot(rest.x - hit.x, rest.y - hit.y)) * (full ? 1 : 0.5);
        if (amplitude < 0.6) continue;
        animations.push(element.animate(shakeKeyframes(amplitude, rest.x < hit.x ? -1 : 1), {
          duration: SHAKE_MS,
          delay: Math.max(0, hit.at - performance.now()),
        }));
        end = Math.max(end, hit.at + SHAKE_MS);
      }
    }
  };

  /* Yumi, last: dropped from above while the last stones are landing, and
     the floor answers for all of them. If her figure is still being made,
     she is held up there (off the screen) and dropped once she is drawn. */
  const dropBoulder = (start: number) => {
    if (!boulder) return;
    const before = landings.length;
    const lands = plan(boulder, "top", start, "boulder");
    const { rect } = boulder;
    const x = rect.left + rect.width / 2;
    dust.quake(lands, x, rect.bottom + top0, rect.width, {
      x,
      y: rect.top + rect.height / 2 + top0,
      r: Math.min(rect.width, rect.height) * 0.42,
    });
    knock(lands, STONE.boulder.mass, true);
    shake(landings.slice(before));
  };
  shake(landings);
  let waitingForYumi = false;
  if (boulder && yumiPending(stage)) {
    waitingForYumi = true;
    // Off the screen until then: the first keyframe of her drop, held.
    const held = boulder.element.animate([{ transform: `translate(0px, ${-(boulder.rect.bottom + 80)}px)` }], { duration: 1, fill: "forwards" });
    animations.push(held);
    void whenYumiLive(stage).then(() => {
      if (done) return;
      dropBoulder(performance.now() + 16);
      held.cancel();
      waitingForYumi = false;
    });
  } else {
    dropBoulder(lastLand - 140);
  }

  // The stones are held by their animations now; nothing need be hidden.
  stage.setAttribute("data-stones", "falling");

  let done = false;
  let frame = 0;
  const finish = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    timers.forEach((timer) => window.clearTimeout(timer));
    // Whatever has not landed is put in its place at once.
    animations.forEach((animation) => animation.cancel());
    origins.forEach(([element, origin]) => { element.style.transformOrigin = origin; });
    dust.dispose();
    canvas.style.display = "none";
    clear();
    release();
    document.removeEventListener("visibilitychange", onHidden);
  };
  const onHidden = () => { if (document.hidden) finish(); };
  document.addEventListener("visibilitychange", onHidden);
  // Heavy work may go once the last stone is at rest.
  timers.push(window.setTimeout(release, Math.max(0, end - performance.now())));
  timers.push(window.setTimeout(finish, Math.max(0, end - performance.now()) + 4_000));

  const loop = (t: number) => {
    if (done) return;
    dust.step(t, scrollTop() - top0);
    if (t > end && !waitingForYumi && !dust.busy()) {
      finish();
      return;
    }
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  return finish;
}

export default function StoneArrival({
  stageRef,
  ready,
  cosmic,
}: {
  /** The element whose data-stones the page's CSS follows. */
  stageRef: React.RefObject<HTMLElement | null>;
  /** The page's words are in: the stones may be thrown. */
  ready: boolean;
  cosmic: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readyRef = useRef(ready);
  useEffect(() => { readyRef.current = ready; }, [ready]);
  const cosmicRef = useRef(cosmic);
  useEffect(() => { cosmicRef.current = cosmic; }, [cosmic]);

  /* What the stage asked for, read once (React's development check mounts
     twice), and from a passive effect: mounted in the same commit as its
     page, a layout effect here would run before the stage's own
     (NewsWind's lesson, 2026-11-28). */
  const asked = useRef<{ active: boolean; full: boolean } | null>(null);
  useEffect(() => {
    const stage = stageRef.current;
    asked.current ??= {
      active: stage?.getAttribute("data-stones") === "waiting",
      full: Boolean(stage?.hasAttribute("data-stones-full")),
    };
    if (!stage || !asked.current.active) return;
    const { full } = asked.current;
    stage.setAttribute("data-stones", "waiting");
    let finish: (() => void) | null = null;
    let cancelled = false;
    const mountedAt = performance.now();
    let frame = 0;
    const wait = () => {
      if (cancelled) return;
      const waited = performance.now() - mountedAt;
      const wordsIn = readyRef.current || waited > MOST_WAIT_MS;
      // In the short arrival too: she stays put then, but should be there, not a loading ring.
      const yumiIn = !yumiPending(stage) || waited > YUMI_WAIT_MS;
      if (wordsIn && yumiIn) {
        finish = throwStones(stage, canvasRef.current, full, cosmicRef.current);
        return;
      }
      frame = requestAnimationFrame(wait);
    };
    frame = requestAnimationFrame(wait);
    /* A frame loop that never runs (a hidden tab, a throttled pane) must not
       keep the page hidden. */
    const safety = window.setTimeout(() => {
      if (finish) return;
      stage.removeAttribute("data-stones");
      stage.removeAttribute("data-stones-full");
    }, 4_000);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(safety);
      finish?.();
    };
    // Once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (typeof document === "undefined") return null;
  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-stone-dust=""
      style={{ position: "fixed", inset: 0, width: "100vw", height: "100dvh", pointerEvents: "none", zIndex: 30, display: "none" }}
    />,
    document.body,
  );
}
