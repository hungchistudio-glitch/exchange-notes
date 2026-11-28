/* =========================================================
   Stones thrown into place (Chi, 2026-11-28: 單字庫…每個 ui 介面都像石頭般
   從四面八方到定位，一樣保持地心引力感)

   Chi chose: heavy stones thrown in from all four sides; flight on a
   parabola, an impact, the shock passed on to what has already landed, and
   coming to rest solidly; the real interface flying (its weight is in the
   motion, no stone texture); and Yumi the last boulder, landing after them.

   This file is the physics, pure where it can be: where a stone is thrown
   from, the arc gravity bends it along, its impact and settle, the shake it
   sends through its neighbours, and the dust and grit it kicks up (one
   canvas). components/motion/StoneArrival.tsx decides when.

   Everything a piece does is baked into keyframes here and played by the
   compositor (WAAPI), as the news page's wind does: a stone in flight never
   waits on the main thread. Only the dust is drawn frame by frame, and it is
   a few dozen stamped sprites.
   ========================================================= */

import { reducedMotion, takeFullArrival, type WindPlace } from "@/lib/discover/newsWindDay";

export type StoneWeight = "heavy" | "medium" | "light" | "boulder";
export type StoneFrom = "left" | "right" | "top" | "bottom";
export type Box = { left: number; top: number; width: number; height: number };
type Viewport = { width: number; height: number };

/** Gravity, in px/s²: strong, so a stone's fall reads as weight, not drift. */
export const GRAVITY = 3200;

/*
 * Each weight: its flight time (s), how far it turns in the air (deg), how
 * much it squashes on impact, how high it hops off the floor, how far it
 * rocks before it is still, its mass for the shake it sends, and how much
 * dust and grit it kicks up.
 */
export const STONE = {
  heavy: { flight: 0.62, spin: 7, squash: 0.07, bounce: 2, rock: 0.4, mass: 1, dust: 14, grit: 7 },
  medium: { flight: 0.55, spin: 14, squash: 0.05, bounce: 3.5, rock: 0.8, mass: 0.55, dust: 9, grit: 4 },
  light: { flight: 0.48, spin: 24, squash: 0.035, bounce: 5, rock: 1.5, mass: 0.25, dust: 5, grit: 2 },
  boulder: { flight: 0.58, spin: 4, squash: 0.09, bounce: 3, rock: 0.6, mass: 3, dust: 28, grit: 14 },
} as const;

/**
 * Which side a stone comes from. A wide card from one flank or the other in
 * turn, now and then dropped from above or tossed up from below; a narrow
 * one from the side it sits on, or from below; the boulder from above. An
 * element may name its own (data-stone-from).
 */
export function throwFrom(index: number, box: Box, viewport: Viewport, weight: StoneWeight, hint?: string): StoneFrom {
  if (hint === "left" || hint === "right" || hint === "top" || hint === "bottom") return hint;
  if (weight === "boulder") return "top";
  if (box.width > viewport.width * 0.7) return (["left", "right", "top", "right", "left", "bottom"] as const)[index % 6];
  const leftSide = box.left + box.width / 2 < viewport.width / 2;
  return index % 2 === 0 ? (leftSide ? "left" : "right") : "bottom";
}

/** Where it is thrown from, relative to its place: off the screen on that side; from a side, a little low, so it arcs up and over. */
export function throwStart(from: StoneFrom, box: Box, viewport: Viewport, jitter: number) {
  switch (from) {
    case "left":
      return { dx: -(box.left + box.width + 30 + jitter * 40), dy: 60 + jitter * 90 };
    case "right":
      return { dx: viewport.width - box.left + 30 + jitter * 40, dy: 60 + jitter * 90 };
    case "top":
      return { dx: (jitter - 0.5) * 80, dy: -(box.top + box.height + 60 + jitter * 60) };
    case "bottom":
      return { dx: (jitter - 0.5) * 80, dy: viewport.height - box.top + 40 + jitter * 60 };
  }
}

/**
 * How long it flies (s): its own time, or, thrown from below, long enough to
 * rise past its place and come down into it. Gravity must turn it before it
 * arrives: T > √(2·dy/g).
 */
export function flightTime(weight: StoneWeight, dy: number, scale: number, gravity = GRAVITY) {
  const own = STONE[weight].flight * scale;
  return dy > 0 ? Math.max(own, 1.25 * Math.sqrt((2 * dy) / gravity)) : own;
}

/** Its path: from (dx, dy) to its place in T seconds, under gravity, without drag. */
export function ballistic(dx: number, dy: number, T: number, gravity = GRAVITY) {
  const vy = (-dy - 0.5 * gravity * T * T) / T;
  return {
    at: (t: number) => ({ x: dx * (1 - t / T), y: dy + vy * t + 0.5 * gravity * t * t }),
    /** Its speed down as it lands (px/s): what the impact is made of. */
    landing: vy + gravity * T,
  };
}

/**
 * One stone's motion as keyframes: the flight, sampled along its arc; then
 * the impact (squashed against the floor), a small hop, and rocking still.
 * Pivoted at its bottom middle (transform-origin 50% 100%), as a stone lands
 * on its base.
 */
export function stoneKeyframes(weight: StoneWeight, from: StoneFrom, box: Box, viewport: Viewport, scale: number, jitter: number) {
  const s = STONE[weight];
  // A quicker world for the short arrival: time scales, so gravity by its square.
  const gravity = GRAVITY / (scale * scale);
  const { dx, dy } = throwStart(from, box, viewport, jitter);
  const T = flightTime(weight, dy, scale, gravity);
  const path = ballistic(dx, dy, T, gravity);
  const sign = from === "left" ? 1 : from === "right" ? -1 : jitter < 0.5 ? -1 : 1;
  const turn = -sign * s.spin * (0.7 + 0.6 * jitter);
  const settle = 0.34 * (0.7 + 0.3 * scale);
  const total = T + settle;
  const frames: Keyframe[] = [];
  const at = (x: number, y: number, r: number, sx = 1, sy = 1) =>
    `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
  const steps = 16;
  for (let k = 0; k < steps; k += 1) {
    const t = (T * k) / steps;
    const p = path.at(t);
    frames.push({ offset: t / total, transform: at(p.x, p.y, turn * (1 - t / T)) });
  }
  // The impact: flattened against the floor, then a small hop, a rock, still.
  const q = s.squash;
  const hop = s.bounce * scale;
  const rock = s.rock;
  const settleFrames: Array<[number, number, number, number, number]> = [
    // [u, y, rotate, scaleX, scaleY]
    [0, 0, 0, 1 + q * 0.6, 1 - q],
    [0.16, -hop, rock * 0.5, 1 - q * 0.15, 1 + q * 0.25],
    [0.34, 0, rock, 1 + q * 0.12, 1 - q * 0.2],
    [0.56, 0, -rock * 0.45, 1, 1],
    [0.78, 0, rock * 0.15, 1, 1],
    [1, 0, 0, 1, 1],
  ];
  for (const [u, y, r, sx, sy] of settleFrames) {
    frames.push({ offset: (T + u * settle) / total, transform: at(0, y, r, sx, sy) });
  }
  return { keyframes: frames, duration: total * 1000, flight: T * 1000, landing: path.landing };
}

/** How far a landing shakes something already down (px): its mass, less with distance. */
export function shakeAmplitude(mass: number, distance: number) {
  return Math.min(6, mass * 4.5 * Math.exp(-distance / 260));
}

/** A jolt passed through the floor: down, back, and still. */
export function shakeKeyframes(amplitude: number, sign: number): Keyframe[] {
  const at = (y: number, r: number) => `translate(0px, ${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg)`;
  return [
    { offset: 0, transform: at(0, 0) },
    { offset: 0.18, transform: at(amplitude, sign * amplitude * 0.06) },
    { offset: 0.42, transform: at(-amplitude * 0.45, -sign * amplitude * 0.03) },
    { offset: 0.7, transform: at(amplitude * 0.15, 0) },
    { offset: 1, transform: at(0, 0) },
  ];
}

/* ---------------------------------------------------------------
   Dust and grit: a canvas over the page
   --------------------------------------------------------------- */

type Puff = { x: number; y: number; vx: number; vy: number; r: number; grow: number; alpha: number; life: number; age: number };
type Grit = { x: number; y: number; vx: number; vy: number; size: number; rot: number; spin: number; floor: number; bounced: boolean; life: number; age: number };
type Ring = { x: number; y: number; width: number; age: number; life: number };
type Spark = { x: number; y: number; r: number; age: number; life: number };
type Impact = { at: number; x: number; y: number; width: number; weight: StoneWeight; scale: number };

export type StoneDust = {
  /** Something lands at `at` (ms): its bottom middle (x, y, page px from the top of the scroller) and width. */
  impact(at: number, x: number, y: number, width: number, weight: StoneWeight, scale: number): void;
  /** The boulder's landing: a wave of dust along the floor, and her halo lit once around her (cx, cy, r). */
  quake(at: number, x: number, y: number, width: number, halo: { x: number; y: number; r: number }): void;
  /** One frame; `scrolled` is how far the page has moved since the stones were measured. */
  step(now: number, scrolled: number): void;
  /** Whether anything is still in the air. */
  busy(): boolean;
  dispose(): void;
};

export function createStoneDust(canvas: HTMLCanvasElement, options: { cosmic: boolean; random?: () => number }): StoneDust {
  const random = options.random ?? Math.random;
  const context = canvas.getContext("2d");
  const ratio = Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
  const width = canvas.clientWidth || (typeof window === "undefined" ? 0 : window.innerWidth);
  const height = canvas.clientHeight || (typeof window === "undefined" ? 0 : window.innerHeight);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const tone = options.cosmic ? { dust: "150, 190, 200", grit: "#8ba3ad", halo: "126, 214, 255" } : { dust: "124, 108, 86", grit: "#5d544a", halo: "201, 150, 46" };
  const pending: Impact[] = [];
  const quakes: Array<{ at: number; x: number; y: number; width: number; halo: { x: number; y: number; r: number } }> = [];
  const puffs: Puff[] = [];
  const grit: Grit[] = [];
  const rings: Ring[] = [];
  const halos: Spark[] = [];
  let last = 0;

  /* One soft puff, drawn once: every bit of dust is this, stamped. */
  let puffImage: HTMLCanvasElement | null = null;
  const puff = () => {
    if (puffImage || typeof document === "undefined") return puffImage;
    const sprite = document.createElement("canvas");
    sprite.width = 64;
    sprite.height = 64;
    const g = sprite.getContext("2d");
    if (!g) return null;
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, `rgba(${tone.dust}, 0.9)`);
    gradient.addColorStop(0.5, `rgba(${tone.dust}, 0.35)`);
    gradient.addColorStop(1, `rgba(${tone.dust}, 0)`);
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
    puffImage = sprite;
    return sprite;
  };

  const kick = (impact: Impact, strength: number) => {
    const s = STONE[impact.weight];
    const count = Math.round(s.dust * strength);
    for (let i = 0; i < count; i += 1) {
      // Out from under it, along the floor, both ways, a little up.
      const side = random() < 0.5 ? -1 : 1;
      const along = (random() - 0.5) * impact.width * 0.9;
      puffs.push({
        x: impact.x + along,
        y: impact.y - random() * 4,
        vx: side * (60 + random() * 180) * (0.6 + Math.abs(along) / Math.max(1, impact.width)),
        vy: -(15 + random() * 60),
        r: 5 + random() * 6,
        grow: 26 + random() * 30,
        // Lighter in Yumi Cosmic: ice-blue dust on the dark reads twice as strong.
        alpha: (0.22 + random() * 0.22) * Math.min(1, 0.6 + s.mass * 0.4) * (options.cosmic ? 0.55 : 1),
        life: 0.55 + random() * 0.4,
        age: 0,
      });
    }
    const pieces = Math.round(s.grit * strength * (impact.scale < 1 ? 0 : 1));
    for (let i = 0; i < pieces; i += 1) {
      grit.push({
        x: impact.x + (random() - 0.5) * impact.width * 0.8,
        y: impact.y - 2,
        vx: (random() - 0.5) * 380,
        vy: -(120 + random() * 260),
        size: 1.6 + random() * 2.6,
        rot: random() * Math.PI,
        spin: (random() - 0.5) * 16,
        floor: impact.y,
        bounced: false,
        life: 0.7 + random() * 0.3,
        age: 0,
      });
    }
  };

  return {
    impact(at, x, y, width, weight, scale) {
      pending.push({ at, x, y, width, weight, scale });
    },
    quake(at, x, y, width, halo) {
      quakes.push({ at, x, y, width, halo });
    },
    busy() {
      return pending.length + quakes.length + puffs.length + grit.length + rings.length + halos.length > 0;
    },
    step(now, scrolled) {
      const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 1 / 60;
      last = now;
      for (let i = pending.length - 1; i >= 0; i -= 1) {
        if (now < pending[i].at) continue;
        const [impact] = pending.splice(i, 1);
        kick(impact, impact.scale < 1 ? 0.5 : 1);
      }
      for (let i = quakes.length - 1; i >= 0; i -= 1) {
        if (now < quakes[i].at) continue;
        const [quake] = quakes.splice(i, 1);
        kick({ at: quake.at, x: quake.x, y: quake.y, width: quake.width * 1.6, weight: "boulder", scale: 1 }, 1);
        rings.push({ x: quake.x, y: quake.y, width: quake.width, age: 0, life: 0.7 });
        halos.push({ x: quake.halo.x, y: quake.halo.y, r: quake.halo.r, age: 0, life: 0.75 });
      }
      for (let i = puffs.length - 1; i >= 0; i -= 1) {
        const p = puffs[i];
        p.age += dt;
        // Dust is slowed by the air at once and drifts up a little.
        const drag = Math.exp(-4.2 * dt);
        p.vx *= drag;
        p.vy = p.vy * drag - 12 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.age >= p.life) puffs.splice(i, 1);
      }
      for (let i = grit.length - 1; i >= 0; i -= 1) {
        const g = grit[i];
        g.age += dt;
        g.vy += 1800 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.rot += g.spin * dt;
        // It hits the floor it was thrown from once, and skids.
        if (g.y > g.floor && g.vy > 0) {
          g.y = g.floor;
          g.vy = g.bounced ? 0 : -g.vy * 0.32;
          g.vx *= 0.55;
          g.spin *= 0.5;
          g.bounced = true;
        }
        if (g.age >= g.life) grit.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i -= 1) {
        rings[i].age += dt;
        if (rings[i].age >= rings[i].life) rings.splice(i, 1);
      }
      for (let i = halos.length - 1; i >= 0; i -= 1) {
        halos[i].age += dt;
        if (halos[i].age >= halos[i].life) halos.splice(i, 1);
      }

      if (!context) return;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.setTransform(ratio, 0, 0, ratio, 0, -scrolled * ratio);
      // The floor's shock: a flat ring spreading from under the boulder.
      for (const ring of rings) {
        const u = ring.age / ring.life;
        context.strokeStyle = `rgba(${tone.dust}, ${(0.34 * (1 - u) * (1 - u)).toFixed(3)})`;
        context.lineWidth = 1.6 * (1 - u) + 0.5;
        context.beginPath();
        context.ellipse(ring.x, ring.y, ring.width * (0.35 + u * 0.6), 8 + u * 14, 0, 0, Math.PI * 2);
        context.stroke();
      }
      const image = puff();
      if (image) {
        for (const p of puffs) {
          const u = p.age / p.life;
          const r = p.r + p.grow * (1 - (1 - u) * (1 - u));
          context.globalAlpha = p.alpha * (1 - u) * Math.min(1, p.age * 12);
          context.drawImage(image, p.x - r, p.y - r, r * 2, r * 2);
        }
        context.globalAlpha = 1;
      }
      context.fillStyle = tone.grit;
      for (const g of grit) {
        const fade = Math.min(1, (g.life - g.age) * 4);
        context.globalAlpha = fade;
        const c = Math.cos(g.rot);
        const s = Math.sin(g.rot);
        context.setTransform(c * ratio, s * ratio, -s * ratio, c * ratio, g.x * ratio, (g.y - scrolled) * ratio);
        context.fillRect(-g.size / 2, -g.size / 2, g.size, g.size * 0.7);
      }
      context.globalAlpha = 1;
      context.setTransform(ratio, 0, 0, ratio, 0, -scrolled * ratio);
      // Her halo lit once as she lands: a ring brightening, a spark down each flank.
      for (const halo of halos) {
        const u = halo.age / halo.life;
        const glow = Math.sin(Math.min(1, u * 1.6) * Math.PI);
        context.strokeStyle = `rgba(${tone.halo}, ${(0.7 * glow).toFixed(3)})`;
        context.lineWidth = 1.6;
        context.beginPath();
        context.arc(halo.x, halo.y, halo.r * (0.96 + u * 0.08), 0, Math.PI * 2);
        context.stroke();
        const travel = Math.min(1, u / 0.6);
        for (const side of [-1, 1]) {
          const angle = -Math.PI / 2 + side * travel * Math.PI;
          const x = halo.x + Math.cos(angle) * halo.r;
          const y = halo.y + Math.sin(angle) * halo.r;
          context.fillStyle = `rgba(${tone.halo}, ${(0.95 * (1 - u)).toFixed(3)})`;
          context.beginPath();
          context.arc(x, y, 2.6, 0, Math.PI * 2);
          context.fill();
        }
      }
    },
    dispose() {
      pending.length = 0;
      quakes.length = 0;
      puffs.length = 0;
      grit.length = 0;
      rings.length = 0;
      halos.length = 0;
      context?.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}

/**
 * Before the page's first paint (the stage is rendered hidden, data-stones
 * in app/globals.css): today's full arrival is noted, or a short one after.
 * Under reduced motion it is shown at once: the page is simply there.
 */
export function prepareStones(stage: HTMLElement, place: WindPlace) {
  if (reducedMotion()) {
    stage.removeAttribute("data-stones");
    return;
  }
  stage.setAttribute("data-stones", "waiting");
  if (takeFullArrival(new Date(), place)) stage.setAttribute("data-stones-full", "");
}
