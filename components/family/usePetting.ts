"use client";

import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";

import { likedSpots, spotAt, SPOTS, type Spot } from "@/lib/shop/petCare";
import { petVoice } from "@/lib/shop/petVoices";
import { petPurr } from "@/lib/sound/interfaceSounds";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

/* =========================================================
   摸摸牠 (Chi, 2026-12-31): a finger going to and fro on a little one, up
   close. Its eyes close, it leans into the finger and hums in its own voice
   (souls/soul.ts, stroke; interfaceSounds.ts, petPurr), and a small heart
   goes up from under the finger every so often. Each has three places it
   likes best (lib/shop/petCare.ts, likedSpots), to be found over time: there
   it hums longer and leans further, and after a few strokes it is found.

   Where the finger is on it comes from where its head is on the screen now
   (scene.ts, mouthOf), so it goes with it as it moves. Everything here is
   written to the scene and to a layer of its own as the finger moves:
   nothing is rendered.

   The same with no finger (`byItself`): the key for a keyboard, a screen
   reader, or a hand that cannot drag.
   ========================================================= */

/** How far a finger goes, in px, between one hum and the next; before the day's stroke counts; and on one place before it is found. */
const A_HUM = 120, A_STROKE = 170, FOUND = 210;
/** A finger resting on it: it stays leaned in, less. */
const RESTS_AFTER = 420;
const HEART = "M12 20.6C5.2 15.9 2.6 12.3 2.6 8.7 2.6 5.9 4.7 4 7.2 4c1.9 0 3.6 1 4.8 2.9C13.2 5 14.9 4 16.8 4c2.5 0 4.6 1.9 4.6 4.7 0 3.6-2.6 7.2-9.4 11.9Z";
/** The middle of each place, from the head's middle in its radius: where the key goes. */
const MIDDLE: Readonly<Record<Spot, readonly [number, number]>> = {
  crown: [0, -0.66], ear: [0.72, -0.62], nose: [0, 0.06], cheek: [0.66, 0.08], chin: [0, 0.72], chest: [0, 1.3],
};

const STAR = "M12 1.5 14.2 9.8 22.5 12 14.2 14.2 12 22.5 9.8 14.2 1.5 12 9.8 9.8Z";
const drawn = (d: string) => {
  const one = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  one.setAttribute("viewBox", "0 0 24 24");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  one.append(path);
  return one;
};
/** The last move the bond teaches: stars thrown out from the whole of it, falling slowly. */
export function scatterStars(into: HTMLElement | null, x: number, y: number, r: number, still: boolean) {
  if (!into?.animate) return;
  for (let i = 0; i < 26; i += 1) {
    const one = drawn(STAR), size = 9 + ((i * 7) % 15), a = -Math.PI / 2 + ((i + 0.5) / 26 - 0.5) * 4.6, far = r * (1.1 + ((i * 13) % 10) / 9);
    one.dataset.star = "";
    one.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    into.append(one);
    const toX = Math.cos(a) * far * 1.25, toY = Math.sin(a) * far;
    const flight = still
      ? one.animate([{ transform: `translate(${toX}px, ${toY}px)`, opacity: 0 }, { transform: `translate(${toX}px, ${toY}px)`, opacity: 1, offset: 0.3 }, { transform: `translate(${toX}px, ${toY}px)`, opacity: 0 }], { duration: 1400 })
      : one.animate([
        { transform: "translate(0, 0) scale(0.2) rotate(0deg)", opacity: 0 },
        { transform: `translate(${toX * 0.8}px, ${toY * 0.85}px) scale(1.1) rotate(70deg)`, opacity: 1, offset: 0.24 },
        { transform: `translate(${toX}px, ${toY}px) scale(0.9) rotate(110deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${toX * 1.06}px, ${toY + r * 0.9}px) scale(0.3) rotate(190deg)`, opacity: 0 },
      ], { duration: 1900 + ((i * 97) % 700), easing: "cubic-bezier(0.16, 0.8, 0.4, 1)", fill: "backwards" });
    flight.onfinish = flight.oncancel = () => one.remove();
  }
}

/** Glad to see someone: a handful of hearts from over it. */
export function throwHearts(into: HTMLElement | null, x: number, y: number, r: number, still: boolean) {
  if (!into?.animate) return;
  for (let i = 0; i < 7; i += 1) {
    const one = drawn(HEART), size = 13 + ((i * 5) % 11), toX = (i - 3) * r * 0.5, toY = -r * (1.3 + ((i * 7) % 5) * 0.28);
    if (i % 2) one.dataset.love = "";
    one.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    into.append(one);
    const flight = one.animate(still
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }]
      : [
        { transform: "translate(0, 0) scale(0.3)", opacity: 0 },
        { transform: `translate(${toX * 0.7}px, ${toY * 0.6}px) scale(1.1) rotate(${(i - 3) * 6}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${toX}px, ${toY}px) scale(0.9) rotate(${(i - 3) * 9}deg)`, opacity: 0 },
      ], { duration: 1500 + ((i * 83) % 400), delay: still ? 0 : i * 40, easing: "cubic-bezier(0.16, 0.8, 0.4, 1)", fill: "backwards" });
    flight.onfinish = flight.oncancel = () => one.remove();
  }
}

export type Petting = {
  /** The finger came down on it: true if this is a stroke and not a turn. */
  begin: (x: number, y: number) => void;
  move: (x: number, y: number) => void;
  end: () => void;
  /** Strokes it by itself, one place at each press. */
  byItself: () => void;
};

export function usePetting({ pet, scene, layer, reducedMotion, onStroked, onFound }: {
  pet: string;
  scene: () => YumiSceneHandle | null;
  /** Where the hearts go up: a layer over the whole screen. */
  layer: RefObject<HTMLElement | null>;
  reducedMotion: boolean;
  /** Stroked enough to be a care (once a day is the account's to say). */
  onStroked: () => void;
  onFound: (spot: Spot) => void;
}): Petting {
  const latest = useRef({ scene, reducedMotion, onStroked, onFound });
  useEffect(() => { latest.current = { scene, reducedMotion, onStroked, onFound }; });
  const now = useRef({ x: 0, y: 0, going: 0, sinceHum: 0, told: false, on: {} as Partial<Record<Spot, number>>, found: new Set<Spot>(), rest: 0, frame: 0, next: 0 });

  const heart = useCallback((x: number, y: number, love: boolean) => {
    const into = layer.current;
    if (!into?.animate) return;
    const one = drawn(HEART);
    if (love) one.dataset.love = "";
    const size = love ? 26 : 17, lean = (Math.random() - 0.5) * 46;
    one.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    into.append(one);
    const rise = latest.current.reducedMotion
      ? one.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 900 })
      : one.animate([
        { transform: "translate(0, 0) scale(0.3)", opacity: 0 },
        { transform: `translate(${lean * 0.4}px, -34px) scale(1)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${lean}px, ${love ? -118 : -84}px) scale(0.85)`, opacity: 0 },
      ], { duration: love ? 1500 : 1150, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" });
    rise.onfinish = rise.oncancel = () => one.remove();
  }, [layer]);

  const end = useCallback(() => {
    const at = now.current;
    window.clearTimeout(at.rest);
    cancelAnimationFrame(at.frame);
    latest.current.scene()?.strokePiece?.(pet, 0);
  }, [pet]);

  /** The finger went `far` px, and is here now. */
  const stroke = useCallback((x: number, y: number, far: number) => {
    const at = now.current, handle = latest.current.scene(), head = handle?.mouthOf?.(pet);
    if (!handle || !head) return;
    const u = (x - head.hx) / head.r, v = (y - head.hy) / head.r;
    const spot = spotAt(u, v), liked = likedSpots(pet).includes(spot);
    at.going += far;
    at.sinceHum += far;
    handle.strokePiece?.(pet, liked ? 1 : 0.68, u, v);
    window.clearTimeout(at.rest);
    at.rest = window.setTimeout(() => latest.current.scene()?.strokePiece?.(pet, 0.3, u, v), RESTS_AFTER);
    if (at.sinceHum >= A_HUM) {
      at.sinceHum = 0;
      petPurr(petVoice(pet)?.pitch ?? 1.2, liked);
      heart(x, y, liked);
    }
    if (!at.told && at.going >= A_STROKE) { at.told = true; latest.current.onStroked(); }
    if (liked && !at.found.has(spot)) {
      const on = at.on[spot] = (at.on[spot] ?? 0) + far;
      if (on >= FOUND) { at.found.add(spot); latest.current.onFound(spot); }
    }
  }, [pet, heart]);

  const begin = useCallback((x: number, y: number) => {
    const at = now.current;
    cancelAnimationFrame(at.frame);
    // How far it has gone is kept from one touch to the next: many short strokes are a stroke too.
    Object.assign(at, { x, y, sinceHum: A_HUM * 0.5 });
  }, []);
  const move = useCallback((x: number, y: number) => {
    const at = now.current, far = Math.hypot(x - at.x, y - at.y);
    if (far < 2) return;
    at.x = x;
    at.y = y;
    stroke(x, y, far);
  }, [stroke]);

  const byItself = useCallback(() => {
    const at = now.current, head = latest.current.scene()?.mouthOf?.(pet);
    if (!head) { latest.current.onStroked(); return; }
    const spot = SPOTS[at.next % SPOTS.length];
    at.next += 1;
    begin(head.hx, head.hy);
    const started = performance.now();
    let last = started;
    const step = (time: number) => {
      const gone = (time - started) / 1000, here = latest.current.scene()?.mouthOf?.(pet);
      if (gone > 2.2 || !here) { end(); return; }
      at.frame = requestAnimationFrame(step);
      const [u, v] = MIDDLE[spot], to = Math.sin(gone * 9) * 0.14;
      const far = Math.min(40, (Math.max(0, time - last) / 1000) * 190);
      last = time;
      stroke(here.hx + (u + to) * here.r, here.hy + v * here.r, far);
    };
    at.frame = requestAnimationFrame(step);
  }, [pet, begin, end, stroke]);

  // Another one comes up, or all of it goes: no hand is left on this one.
  useEffect(() => {
    const at = now.current;
    return () => { Object.assign(at, { going: 0, told: false, on: {}, next: 0 }); at.found.clear(); end(); };
  }, [pet, end]);
  return useMemo(() => ({ begin, move, end, byItself }), [begin, move, end, byItself]);
}
