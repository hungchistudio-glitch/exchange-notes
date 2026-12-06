/* =========================================================
   The water a dolphin throws (Chi, 2026-12-06: 出水水柱與拍水水花)

   The first screen's dolphins (dolphin.ts) leave the sea and go back into
   it; the card's top edge is its surface, seen edge on, and behind the
   card is under water. Drawn on a 2D canvas over the page:
   - leaving, a spray off it: water streaming off its body and flukes,
     thrown up after it and falling back by the leap's own gravity, and
     rings where it broke the surface;
   - going in head first, a small crown and rings; going in on its side (a
     spinner's landing), a wide sheet, more and higher, and foam;
   - in the word, rings in it and bubbles rising to the surface, where
     they burst.
   And the surface itself (Chi, 2026-12-06: 活的海面): a waterline along
   the card's top edge, across the whole screen, never still: a slow swell
   of three waves, glints on their crests, and a band of the water's blue
   just under it. Struck (a dolphin leaving or going in, a bubble
   bursting), it dips there and a ripple runs out both ways along it,
   fading as it goes.
   Every drop's place is worked out from when it was thrown, not stepped
   frame to frame, so it is the same at any frame rate (and in a film made
   a frame at a time). Each call takes the time it happens at, on the
   clock `frame` is given.
   ========================================================= */

export type Point = { x: number; y: number };

type Drop = { x: number; y: number; vx: number; vy: number; g: number; born: number; life: number; r: number; floor: number };
type Ring = { x: number; y: number; born: number; life: number; reach: number; flat: number; width: number };
type Foam = { x: number; y: number; born: number; life: number; r: number };
type Bubble = { x: number; y: number; top: number; born: number; rise: number; r: number; sway: number; phase: number };
export type Kick = { x: number; born: number; strength: number };

export type Splash = {
  /** It breaks the surface at `at`, flying at `velocity` px/s (screen y down); `size` its length, px. */
  leave(now: number, at: Point, velocity: Point, size: number, gravity: number): void;
  /** It goes in at `at` at `velocity`: head first, or on its side (a sheet). */
  enter(now: number, at: Point, velocity: Point, size: number, gravity: number, side: boolean): void;
  /** It is in the word at `at`: rings in it, and bubbles up to the surface. */
  sink(now: number, at: Point, surface: number, size: number): void;
  /** The sea's surface, seen edge on, at `y` (page px), and how much of it shows (0..1); null: none. */
  surface(y: number | null, on: number): void;
  /** The surface struck at `x`, as hard as `strength` (1: a dolphin going in head first). */
  kick(now: number, x: number, strength: number): void;
  /** Draws the water at `now` (ms). Whether any is left. */
  frame(now: number): boolean;
  resize(width: number, height: number, ratio: number): void;
  clear(): void;
};

function random(seed: number) {
  let s = Math.floor(seed) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const easeOut = (u: number) => 1 - (1 - u) ** 3;

/** How long a strike's ripple runs, ms, and how fast, px/s. */
const KICK_MS = 2600;
const KICK_SPEED = 240;

/**
 * The surface's height at `x` (px, up positive) at `now` (ms): the swell,
 * and every strike's ripple running out both ways from where it struck.
 * Worked out from when each happened, so it is the same at any frame rate.
 */
export function surfaceHeight(x: number, now: number, kicks: ReadonlyArray<Kick>): number {
  const t = now / 1000;
  let h = 1.1 * Math.sin(x * 0.034 + t * 1.05) + 0.7 * Math.sin(x * 0.071 - t * 1.55 + 1.3) + 0.35 * Math.sin(x * 0.13 + t * 2.4 + 4.1);
  for (const k of kicks) {
    const age = (now - k.born) / 1000;
    if (age < 0 || age * 1000 > KICK_MS) continue;
    const d = Math.abs(x - k.x);
    const fade = Math.exp(-age * 1.5) * k.strength;
    // Where it struck, a dip that fills again.
    h -= 7 * fade * Math.exp(-((d / 22) ** 2)) * Math.exp(-age * 5);
    // A ripple: a few crests, running out.
    const u = d - age * KICK_SPEED;
    h += 5 * fade * Math.sin(u * 0.1) * Math.exp(-((u / 46) ** 2));
  }
  return h;
}

/** The sea's colours over the paper and the card: water blue, and white where it catches the light. */
const WATER = "rgb(64 138 218)";
const SHINE = "rgb(255 255 255)";

export function createSplash(canvas: HTMLCanvasElement): Splash | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let drops: Drop[] = [];
  let rings: Ring[] = [];
  let foams: Foam[] = [];
  let bubbles: Bubble[] = [];
  let kicks: Kick[] = [];
  let sea: number | null = null;
  let seaOn = 0;
  let seed = 1;
  let ratio = 1;

  const ring = (now: number, x: number, y: number, reach: number, count: number, every: number, flat = 0.16) => {
    for (let k = 0; k < count; k += 1) {
      rings.push({ x, y, born: now + k * every, life: 900 + k * 160, reach: reach * (1 + k * 0.22), flat, width: 2.2 - k * 0.4 });
    }
  };

  return {
    leave(now, at, velocity, size, gravity) {
      const next = random((seed += 7919));
      const speed = Math.hypot(velocity.x, velocity.y);
      const heading = Math.atan2(velocity.y, velocity.x);
      const count = Math.round(22 + size * 0.1);
      for (let i = 0; i < count; i += 1) {
        // Off the body as it rises out, the last of it from the flukes:
        // thrown after it, slower, fanning a little.
        const late = next();
        const a = heading + (next() - 0.5) * 0.5;
        const v = speed * (0.22 + 0.5 * next()) * (1 - 0.4 * late);
        drops.push({
          x: at.x + (next() - 0.5) * size * 0.08,
          y: at.y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          g: gravity,
          born: now + late * 240,
          life: 1600,
          r: 1.2 + next() * 2.2,
          floor: at.y,
        });
      }
      ring(now, at.x, at.y, size * 0.26, 2, 140);
      foams.push({ x: at.x, y: at.y, born: now, life: 520, r: size * 0.07 });
      kicks.push({ x: at.x, born: now, strength: 0.8 });
    },
    enter(now, at, velocity, size, gravity, side) {
      const next = random((seed += 104729));
      const speed = Math.hypot(velocity.x, velocity.y);
      const along = Math.sign(velocity.x) || 1;
      const count = Math.round((side ? 46 : 18) + size * (side ? 0.12 : 0.05));
      for (let i = 0; i < count; i += 1) {
        // Head first, a crown: drops up and a little on the way it went.
        // On its side, a sheet: flat and wide both ways, and higher.
        const spread = side ? (next() - 0.5) * 2 : (next() - 0.3) * along;
        const up = speed * (side ? 0.28 + 0.38 * next() : 0.14 + 0.2 * next());
        drops.push({
          x: at.x + (next() - 0.5) * size * (side ? 0.45 : 0.1),
          y: at.y,
          vx: spread * speed * (side ? 0.32 : 0.16),
          vy: -up,
          g: gravity,
          born: now + next() * (side ? 90 : 60),
          life: 1500,
          r: 1.1 + next() * (side ? 2.8 : 2),
          floor: at.y,
        });
      }
      ring(now, at.x, at.y, size * (side ? 0.4 : 0.26), 3, 150);
      foams.push({ x: at.x, y: at.y, born: now, life: side ? 900 : 560, r: size * (side ? 0.2 : 0.08) });
      kicks.push({ x: at.x, born: now, strength: side ? 1.4 : 1 });
    },
    sink(now, at, surface, size) {
      const next = random((seed += 15485863));
      ring(now, at.x, at.y, size * 0.26, 2, 170, 0.36);
      const count = 9;
      for (let i = 0; i < count; i += 1) {
        const bubble = {
          x: at.x + (next() - 0.5) * size * 0.12,
          y: at.y + (next() - 0.5) * 8,
          top: surface,
          born: now + 60 + next() * 640,
          rise: 820 + next() * 620,
          r: 1.6 + next() * 3.2,
          sway: 2 + next() * 5,
          phase: next() * Math.PI * 2,
        };
        bubbles.push(bubble);
        // Bursting, it stirs the surface a little.
        kicks.push({ x: bubble.x, born: bubble.born + bubble.rise, strength: 0.12 });
      }
    },
    surface(y, on) {
      sea = y;
      seaOn = Math.max(0, Math.min(1, on));
    },
    kick(now, x, strength) {
      kicks.push({ x, born: now, strength });
    },
    frame(now) {
      const w = canvas.width / ratio;
      const h = canvas.height / ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = "round";

      kicks = kicks.filter((k) => now < k.born + KICK_MS);
      if (sea !== null && seaOn > 0 && sea > -20 && sea < h + 20) {
        const step = 4;
        const line: number[] = [];
        for (let x = 0; x <= w + step; x += step) line.push(sea - surfaceHeight(x, now, kicks));
        const trace = () => {
          ctx.beginPath();
          line.forEach((y, i) => (i ? ctx.lineTo(i * step, y) : ctx.moveTo(0, y)));
        };
        // The water's blue just under the line, fading down.
        const band = ctx.createLinearGradient(0, sea - 4, 0, sea + 14);
        band.addColorStop(0, "rgb(64 138 218 / 0.16)");
        band.addColorStop(1, "rgb(64 138 218 / 0)");
        ctx.globalAlpha = seaOn;
        trace();
        ctx.lineTo(w, sea + 16);
        ctx.lineTo(0, sea + 16);
        ctx.closePath();
        ctx.fillStyle = band;
        ctx.fill();
        // The line: the water's blue, and white along its top where it catches the light.
        trace();
        ctx.strokeStyle = WATER;
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.5 * seaOn;
        ctx.stroke();
        ctx.save();
        ctx.translate(0, -0.9);
        trace();
        ctx.strokeStyle = SHINE;
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.95 * seaOn;
        ctx.stroke();
        ctx.restore();
        // Glints on the crests, coming and going.
        ctx.fillStyle = SHINE;
        for (let i = 1; i < line.length - 1; i += 1) {
          const y = line[i];
          if (y > line[i - 1] || y > line[i + 1]) continue;
          const lift = sea - y;
          if (lift < 0.8) continue;
          const x = i * step;
          const flicker = 0.5 + 0.5 * Math.sin(now * 0.006 + x * 0.37);
          ctx.globalAlpha = Math.min(1, lift / 4) * flicker * seaOn;
          ctx.beginPath();
          ctx.ellipse(x, y - 1, 5 + lift, 1.1, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      rings = rings.filter((r) => now < r.born + r.life);
      for (const r of rings) {
        const u = (now - r.born) / r.life;
        if (u < 0) continue;
        const rx = r.reach * (0.18 + 0.82 * easeOut(u));
        ctx.globalAlpha = (1 - u) * (1 - u) * 0.9;
        ctx.strokeStyle = WATER;
        ctx.lineWidth = Math.max(0.6, r.width * (1 - u * 0.6));
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rx, Math.max(1, rx * r.flat), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha *= 0.7;
        ctx.strokeStyle = SHINE;
        ctx.lineWidth = Math.max(0.4, ctx.lineWidth * 0.45);
        ctx.beginPath();
        ctx.ellipse(r.x, r.y - 0.8, rx * 0.98, Math.max(0.8, rx * r.flat * 0.9), 0, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      }

      foams = foams.filter((f) => now < f.born + f.life);
      for (const f of foams) {
        const u = (now - f.born) / f.life;
        if (u < 0) continue;
        const r = f.r * (0.6 + 0.6 * easeOut(u));
        const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
        glow.addColorStop(0, "rgb(255 255 255 / 0.95)");
        glow.addColorStop(0.55, "rgb(214 236 252 / 0.7)");
        glow.addColorStop(1, "rgb(120 180 235 / 0)");
        ctx.globalAlpha = 1 - u;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, r, r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      drops = drops.filter((d) => now < d.born + d.life);
      const kept: Drop[] = [];
      for (const d of drops) {
        const t = (now - d.born) / 1000;
        if (t < 0) {
          kept.push(d);
          continue;
        }
        const x = d.x + d.vx * t;
        const y = d.y + d.vy * t + 0.5 * d.g * t * t;
        const vy = d.vy + d.g * t;
        // Back into the sea: gone.
        if (y > d.floor + 2 && vy > 0) continue;
        kept.push(d);
        const fade = Math.min(1, (d.life / 1000 - t) / 0.3);
        // A short streak along its way, longer the faster it goes.
        const back = 0.014;
        ctx.globalAlpha = 0.85 * fade;
        ctx.strokeStyle = WATER;
        ctx.lineWidth = d.r;
        ctx.beginPath();
        ctx.moveTo(x - d.vx * back, y - vy * back);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = 0.9 * fade;
        ctx.strokeStyle = SHINE;
        ctx.lineWidth = d.r * 0.4;
        ctx.beginPath();
        ctx.moveTo(x - d.vx * back * 0.5, y - vy * back * 0.5 - d.r * 0.2);
        ctx.lineTo(x, y - d.r * 0.2);
        ctx.stroke();
      }
      drops = kept;

      bubbles = bubbles.filter((b) => now < b.born + b.rise + 180);
      for (const b of bubbles) {
        const t = now - b.born;
        if (t < 0) continue;
        if (t > b.rise) {
          // Burst at the surface: a small ring, gone.
          const u = (t - b.rise) / 180;
          ctx.globalAlpha = (1 - u) * 0.8;
          ctx.strokeStyle = WATER;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.ellipse(b.x, b.top, b.r * (1 + u * 2.4), b.r * 0.5 * (1 + u), 0, 0, Math.PI * 2);
          ctx.stroke();
          continue;
        }
        // Quick off the bottom, slowing as it nears the top, swaying.
        const u = t / b.rise;
        const y = b.y + (b.top - b.y) * (1 - (1 - u) ** 1.6);
        const x = b.x + Math.sin(b.phase + t * 0.012) * b.sway * u;
        const r = b.r * (0.7 + 0.3 * u);
        ctx.globalAlpha = Math.min(1, u * 6) * 0.9;
        ctx.strokeStyle = WATER;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = SHINE;
        ctx.beginPath();
        ctx.arc(x - r * 0.35, y - r * 0.35, Math.max(0.6, r * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return drops.length + rings.length + foams.length + bubbles.length + kicks.length > 0;
    },
    resize(width, height, r) {
      ratio = r;
      canvas.width = Math.round(width * r);
      canvas.height = Math.round(height * r);
    },
    clear() {
      drops = [];
      rings = [];
      foams = [];
      bubbles = [];
      kicks = [];
      sea = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
