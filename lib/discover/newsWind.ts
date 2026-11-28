/* =========================================================
   The news arriving on a wind of its own letters (Chi, 2026-11-28: 吹來一陣
   充滿各種小小細微的文字風並組成現在的ui)

   While today's stories are on their way, a wind of tiny letters blows
   across the screen: the letters of the headlines themselves once they are
   known, and the scripts of all seven languages before. When the stories
   are on the page, every letter flies to where it is drawn in a headline or
   a summary and the page condenses out of them. The wind is the loading
   state, not decoration over it: it blows for as long as the request takes.

   This file is the physics and the drawing, on one canvas, with no React:
   components/discover/NewsWind.tsx decides when, and reveals the page.
   ========================================================= */

export type WindTarget = {
  x: number;
  y: number;
  char: string;
  /** The CSS font the letter is drawn in on the page, at its own size. */
  font: string;
  size: number;
  color: string;
};

/* =========================================================
   A gust, not a conveyor (Chi, 2026-11-28: 一陣風吹來的感受不夠真實)

   What makes wind read as wind:
   - a front: the air ahead of the gust is still, and a wall of it sweeps
     in from the left, picking letters up as it passes;
   - eddies: turbulence carried along with the flow (a stream function, so
     the swirls are real swirls and not noise), and the gust coming in
     puffs, never at one speed;
   - weight: a small letter is snatched up and flung, a large one lags;
     each flips like a card and spins in the eddies' curl, and a fast one
     smears;
   - being set down: as the gust dies, the letters are laid into the page
     in a wave that follows the wind, left to right as a line is read, each
     overshooting a little and rocking still, not pulled along a path.
   Wisps of the air itself drift through it, so the wind is seen as well as
   what it carries.
   ========================================================= */

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  char: string;
  size: number;
  rot: number;
  /** Its own spin and which way it turns over. */
  spin: number;
  flip: number;
  flipRate: number;
  /** How quickly it takes the wind's speed: small letters, quickly. */
  response: number;
  alpha: number;
  /** The alpha it fades in to: nothing pops into the air. */
  opacity: number;
  tint: number;
  target: WindTarget | null;
  /** When the dying gust started to lay it down (ms), or 0 while it rides. */
  catchAt: number;
  /** How close to its place the wind carries it before setting it down. */
  lead: number;
  /** By when it is set down wherever it has got to. */
  latest: number;
  leaving: boolean;
  locked: boolean;
  /** Landed and now fading where it is, under the page's own letter. */
  settled: boolean;
};

type Wisp = { points: Array<{ x: number; y: number }>; life: number };

/** Before the headlines are known: every script the app teaches. */
export const SEED_GLYPHS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzáéíóúñçàèùâêôœ" +
  "あいうえおかきくけこさしすせそアイウエオカキクケコ가나다라마바사아자차카한국어" +
  "新聞今日世界語言字學讀寫日本台灣故事0123456789";

/** The letters worth blowing: no spaces, no punctuation, at most a few thousand. */
export function glyphPool(text: string): string[] {
  const letters = Array.from(text).filter((char) => /[\p{L}\p{N}]/u.test(char));
  return letters.length >= 24 ? letters.slice(0, 4000) : Array.from(SEED_GLYPHS);
}

const TAU = Math.PI * 2;

/** The gust's mean speed for a screen: it crosses a phone in about 0.7s. */
export function gustSpeed(width: number) {
  return Math.min(760, Math.max(380, width * 1.35));
}

/* Three scales of eddy: [kx, ky, angular speed, share of the gust's speed]. */
const EDDIES = [
  [0.012, 0.017, 0.9, 0.34],
  [0.027, 0.021, 1.7, 0.22],
  [0.05, 0.043, 2.9, 0.12],
] as const;

/**
 * The wind at a point, `t` seconds after the gust began, at `envelope`
 * (0–1) of its strength: velocity, the curl that spins letters, and how
 * much of the gust is here (0 ahead of its front). Pure, for the tests.
 */
export function windAt(x: number, y: number, t: number, width: number, height: number, envelope = 1) {
  const speed = gustSpeed(width);
  const front = -0.35 * width + 1.5 * speed * t;
  const ahead = x - front;
  const reach = ahead <= 0 ? 1 : Math.max(0, 1 - ahead / (0.22 * width)) ** 2;
  // Puffs: the gust is never one speed for long.
  const puff = Math.max(0.5, 1 + 0.28 * Math.sin(3.4 * t) + 0.16 * Math.sin(8.1 * t + 1.3));
  const strength = envelope * reach * puff;
  const along = x - 0.85 * speed * t;
  let u = speed;
  let v = speed * (0.12 + 0.08 * Math.sin(y * 0.006 + t * 0.7));
  let curl = 0;
  for (const [kx, ky, omega, share] of EDDIES) {
    const amplitude = (share * speed) / Math.hypot(kx, ky);
    const phase = kx * along + ky * y + omega * t;
    const c = Math.cos(phase);
    u += amplitude * ky * c;
    v -= amplitude * kx * c;
    curl += amplitude * (kx * kx + ky * ky) * Math.sin(phase);
  }
  void height;
  return { vx: u * strength, vy: v * strength, curl: curl * strength, strength };
}

export type NewsWindOptions = {
  cosmic: boolean;
  /** How many letters the wind may carry at once. */
  budget: number;
  /** Today's letters, updated as the stories arrive. */
  glyphs: () => string[];
  random?: () => number;
};

export type NewsWind = {
  /** Starts the gust (its front sweeps in from the left), or keeps it blowing. */
  blow(): void;
  /** The gust dies and lays every letter in its place; resolves when the last is down. */
  assemble(targets: WindTarget[], durationMs: number): Promise<void>;
  /** What has landed fades where it is; the rest blows on and away. */
  clear(durationMs?: number): Promise<void>;
  /** A ring where something landed (the logo's bounce). */
  ripple(x: number, y: number): void;
  /** One frame; the caller's loop calls it (testable without rAF). */
  step(now: number): void;
  dispose(): void;
  /** For the tests: how many letters are in the air. */
  count(): number;
};

/** The wind on one canvas the size of the screen. Draws only when stepped. */
export function createNewsWind(canvas: HTMLCanvasElement, options: NewsWindOptions): NewsWind {
  const random = options.random ?? Math.random;
  const context = canvas.getContext("2d");
  const particles: Particle[] = [];
  const wisps: Wisp[] = [];
  const ripples: Array<{ x: number; y: number; born: number }> = [];
  let width = 0;
  let height = 0;
  let ratio = 1;
  let last = 0;
  let began = 0;
  let blowing = false;
  let envelope = 0;
  let spawnDebt = 0;
  let assembly: { start: number; duration: number; done: () => void } | null = null;
  let clearing: { start: number; duration: number; done: () => void } | null = null;

  const measure = () => {
    ratio = Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
    width = canvas.clientWidth || (typeof window === "undefined" ? 0 : window.innerWidth);
    height = canvas.clientHeight || (typeof window === "undefined" ? 0 : window.innerHeight);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  };
  measure();

  const seconds = (now: number) => Math.max(0, (now - began) / 1000);
  const pick = () => {
    const pool = options.glyphs();
    return pool[Math.floor(random() * pool.length)] ?? "a";
  };

  /* A letter picked up behind the front, already moving with the air. Once
     the front has crossed, new letters come in at the left edge, never out
     of nothing in the middle of the screen. */
  const spawn = (now: number): Particle => {
    const t = seconds(now);
    const front = -0.35 * width + 1.5 * gustSpeed(width) * t;
    const x = front < width * 0.25 ? front - random() * width * 0.45 - 20 : -20 - random() * width * 0.25;
    const y = random() * height * 1.1 - height * 0.05;
    const wind = windAt(x, y, t, width, height, Math.max(0.6, envelope));
    const size = 6 + random() ** 1.6 * 9;
    return {
      x,
      y,
      vx: wind.vx * (0.7 + random() * 0.4),
      vy: wind.vy,
      char: pick(),
      size,
      rot: random() * TAU,
      spin: (random() - 0.5) * 2,
      flip: random() * TAU,
      flipRate: (random() < 0.5 ? -1 : 1) * (0.8 + random() * 1.4),
      // Small and light: snatched up; large: lags behind the gust.
      response: 1.6 + (15 - size) * 0.32 + random() * 0.6,
      alpha: 0,
      opacity: 0.28 + random() * 0.6,
      tint: random(),
      target: null,
      catchAt: 0,
      lead: 0,
      latest: 0,
      leaving: false,
      locked: false,
      settled: false,
    };
  };

  const spawnWisp = (now: number): Wisp => {
    const t = seconds(now);
    const front = -0.35 * width + 1.5 * gustSpeed(width) * t;
    const x = Math.min(front, width) - random() * width * 0.6;
    return { points: [{ x, y: random() * height }], life: 0 };
  };

  const ink = (tint: number, alpha: number) => {
    if (options.cosmic) return tint < 0.18 ? `rgba(126, 214, 255, ${alpha})` : `rgba(184, 232, 229, ${alpha})`;
    return tint < 0.16 ? `rgba(176, 120, 38, ${alpha})` : `rgba(28, 25, 20, ${alpha})`;
  };

  const draw = (now: number) => {
    if (!context) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);

    // The air itself: thin wisps along the flow, their tails fading.
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineCap = "round";
    for (const wisp of wisps) {
      const { points } = wisp;
      if (points.length < 3) continue;
      const fade = Math.min(1, wisp.life * 3) * envelope;
      for (let i = 1; i < points.length; i += 1) {
        const a = (i / points.length) * fade * (options.cosmic ? 0.22 : 0.14);
        if (a < 0.01) continue;
        context.strokeStyle = ink(0.5, a);
        context.lineWidth = 0.6 + (i / points.length) * 0.9;
        context.beginPath();
        context.moveTo(points[i - 1].x, points[i - 1].y);
        context.lineTo(points[i].x, points[i].y);
        context.stroke();
      }
    }

    context.textAlign = "left";
    context.textBaseline = "alphabetic";
    if (options.cosmic) context.globalCompositeOperation = "lighter";
    let font = "";
    for (const particle of particles) {
      if (particle.alpha <= 0.01) continue;
      const home = particle.target && (!particle.leaving || particle.settled);
      const landedFont = home && particle.char === particle.target!.char ? particle.target!.font : "";
      const wanted = landedFont || "600 20px ui-sans-serif, system-ui, sans-serif";
      if (wanted !== font) {
        context.font = wanted;
        font = wanted;
      }
      const base = landedFont ? particle.target!.size : 20;
      const scale = (particle.size / base) * ratio;
      // Turning over like a card: its width follows the flip.
      const across = Math.cos(particle.flip);
      const cos = Math.cos(particle.rot) * scale;
      const sin = Math.sin(particle.rot) * scale;
      const color = home && particle.char === particle.target!.char ? particle.target!.color : ink(particle.tint, 1);
      context.fillStyle = color;
      const speed = Math.hypot(particle.vx, particle.vy);
      // A fast letter smears: a fainter copy where it was a moment ago.
      if (speed > 260 && !particle.locked) {
        context.globalAlpha = particle.alpha * 0.28;
        context.setTransform(cos * across, sin * across, -sin, cos, (particle.x - particle.vx * 0.024) * ratio, (particle.y - particle.vy * 0.024) * ratio);
        context.fillText(particle.char, 0, 0);
      }
      // Its back is a little dimmer than its face.
      context.globalAlpha = particle.alpha * (across < 0 ? 0.72 : 1);
      context.setTransform(cos * across, sin * across, -sin, cos, particle.x * ratio, particle.y * ratio);
      context.fillText(particle.char, 0, 0);
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const age = (now - ripples[i].born) / 700;
      if (age >= 1) { ripples.splice(i, 1); continue; }
      // A ring on the floor it landed on: wide and flat, as a puddle's is.
      const radius = 12 + age * 44;
      context.beginPath();
      context.ellipse(ripples[i].x, ripples[i].y, radius, radius * 0.3, 0, 0, TAU);
      context.strokeStyle = ink(0.1, 0.55 * (1 - age));
      context.lineWidth = 1.5 * (1 - age) + 0.5;
      context.stroke();
    }
  };

  const step = (now: number) => {
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 1 / 60;
    last = now;
    const t = seconds(now);

    // The gust's strength: up quickly as it arrives, down as it is laid to rest.
    if (assembly) {
      const p = Math.min(1, (now - assembly.start) / assembly.duration);
      // It carries the letters home first, then dies away.
      envelope = Math.max(0.2, 1 - Math.max(0, p - 0.25) * 1.1);
    } else if (clearing) {
      envelope = Math.max(0, envelope - dt * 1.6);
    } else if (blowing) {
      envelope = Math.min(1, envelope + dt * 4);
    }

    if (blowing && !assembly && !clearing) {
      spawnDebt += options.budget * 1.2 * dt;
      while (spawnDebt >= 1 && particles.length < options.budget) {
        particles.push(spawn(now));
        spawnDebt -= 1;
      }
      while (wisps.length < 22) wisps.push(spawnWisp(now));
    }

    // Wisps follow the air exactly; their trail is where they have been.
    for (let i = wisps.length - 1; i >= 0; i -= 1) {
      const wisp = wisps[i];
      const head = wisp.points[wisp.points.length - 1];
      const wind = windAt(head.x, head.y, t, width, height, Math.max(envelope, 0.35));
      wisp.points.push({ x: head.x + wind.vx * dt * 1.05, y: head.y + wind.vy * dt * 1.05 });
      if (wisp.points.length > 14) wisp.points.shift();
      wisp.life += dt;
      if (head.x > width + 80 || head.y < -80 || head.y > height + 80) {
        if (blowing && !assembly && !clearing) wisps[i] = spawnWisp(now);
        else wisps.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      if (particle.settled) {
        particle.alpha -= dt * 4.5;
        if (particle.alpha <= 0) particles.splice(i, 1);
        continue;
      }
      if (particle.locked) continue;
      const target = particle.target;
      if (target && !particle.leaving && assembly && !particle.catchAt) {
        // Set down as the wind brings it to its place, or wherever it is by its time.
        if (particle.x >= target.x - particle.lead || now >= particle.latest) particle.catchAt = now;
      }
      const caught = target && !particle.leaving && assembly && particle.catchAt > 0;
      const wind = windAt(particle.x, particle.y, t, width, height, envelope);

      if (caught && target && assembly) {
        /* Laid down: a spring toward its place, stiffening as the gust lets
           go of it, under-damped so it overshoots a touch and rocks still. */
        const r = Math.min(1, (now - particle.catchAt) / (assembly.duration * 0.24));
        const k = 430 * r * r;
        const damping = 2 * 0.52 * Math.sqrt(k);
        const keep = (1 - r) * particle.response;
        particle.vx += (k * (target.x - particle.x) - damping * particle.vx + keep * (wind.vx - particle.vx)) * dt;
        particle.vy += (k * (target.y - particle.y) - damping * particle.vy + keep * (wind.vy - particle.vy)) * dt;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        const settle = 1 - Math.exp(-9 * r * dt);
        particle.rot += (Math.round(particle.rot / TAU) * TAU - particle.rot) * settle + particle.spin * (1 - r) * dt;
        particle.flip += (Math.round(particle.flip / TAU) * TAU - particle.flip) * settle;
        particle.size += (target.size - particle.size) * Math.min(1, r * 6 * dt + 0.02);
        particle.alpha = Math.min(1, particle.alpha + dt * 2.5);
        const distance = Math.hypot(target.x - particle.x, target.y - particle.y);
        if (distance < 90) particle.char = target.char;
        // Close enough and slow enough, or out of time: down for good.
        const late = now - assembly.start > assembly.duration * 0.9;
        if ((distance < 0.6 && Math.hypot(particle.vx, particle.vy) < 20) || late) {
          if (late && distance > 0.6) {
            particle.x += (target.x - particle.x) * Math.min(1, dt * 22);
            particle.y += (target.y - particle.y) * Math.min(1, dt * 22);
            if (now - assembly.start < assembly.duration) continue;
          }
          particle.x = target.x;
          particle.y = target.y;
          particle.rot = 0;
          particle.flip = 0;
          particle.size = target.size;
          particle.char = target.char;
          particle.alpha = 1;
          particle.locked = true;
        }
        continue;
      }

      /* In the air: drag toward the wind's speed (light letters quicker),
         a little fall where the gust is thin, spin in the curl, turn over. */
      const take = 1 - Math.exp(-particle.response * dt);
      particle.vx += (wind.vx - particle.vx) * take;
      particle.vy += (wind.vy - particle.vy) * take + (1 - Math.min(1, wind.strength)) * 70 * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      const speed = Math.hypot(particle.vx, particle.vy);
      particle.rot += (wind.curl * 0.0042 + particle.spin * (0.3 + speed / 520)) * dt;
      particle.flip += particle.flipRate * (0.6 + speed / 160) * dt;
      if (particle.leaving || clearing) particle.alpha -= dt * 1.8;
      else particle.alpha = Math.min(particle.opacity, particle.alpha + dt * 5);
      if (particle.target && !particle.leaving) continue;
      const gone = particle.x > width + 70 || particle.y > height + 70 || particle.y < -90 || (particle.alpha <= 0 && (particle.leaving || clearing !== null));
      if (gone) {
        if (blowing && !assembly && !clearing && !particle.leaving) particles[i] = spawn(now);
        else particles.splice(i, 1);
      }
    }

    draw(now);

    if (assembly && now - assembly.start >= assembly.duration) {
      for (const particle of particles) {
        if (particle.target && !particle.leaving && !particle.locked) {
          particle.x = particle.target.x;
          particle.y = particle.target.y;
          particle.rot = 0;
          particle.flip = 0;
          particle.size = particle.target.size;
          particle.char = particle.target.char;
          particle.locked = true;
        }
      }
      const done = assembly.done;
      assembly = null;
      done();
    }
    if (clearing && (particles.length === 0 || now - clearing.start >= clearing.duration)) {
      particles.length = 0;
      wisps.length = 0;
      const done = clearing.done;
      clearing = null;
      draw(now);
      done();
    }
  };

  return {
    blow() {
      if (blowing) return;
      blowing = true;
      began = last || (typeof performance === "undefined" ? 0 : performance.now());
      envelope = 0.2;
    },

    assemble(targets, durationMs) {
      blowing = false;
      const now = last || (typeof performance === "undefined" ? 0 : performance.now());
      /* Every place gets a letter upwind of it, one the gust is already
         carrying when there is one near its line, so the wind brings each
         letter to its place rather than a letter being pulled back to it. */
      const free = particles.filter((particle) => !particle.leaving && !particle.target);
      const places = [...targets].sort((a, b) => a.x - b.x || a.y - b.y);
      for (const target of places) {
        let best = -1;
        let bestScore = Infinity;
        for (let i = 0; i < free.length; i += 1) {
          const candidate = free[i];
          if (candidate.target || candidate.x > target.x - 10) continue;
          const score = Math.abs(candidate.y - target.y) + (target.x - candidate.x) * 0.25;
          if (score < bestScore && Math.abs(candidate.y - target.y) < 220) { bestScore = score; best = i; }
        }
        let particle = best >= 0 ? free[best] : null;
        if (!particle) {
          // Nothing upwind: one more, swept in from the left edge.
          particle = spawn(now);
          particle.x = -20 - random() * width * 0.3;
          particle.y = target.y + (random() - 0.5) * 160;
          particles.push(particle);
        }
        particle.target = target;
        particle.catchAt = 0;
        particle.lead = 28 + random() * 60;
        // Left of a line first, as the wind reads it; everything by 60%.
        particle.latest = now + durationMs * (0.3 + 0.3 * Math.min(1, Math.max(0, target.x / Math.max(1, width))));
      }
      for (const particle of particles) if (!particle.target) particle.leaving = true;
      return new Promise<void>((resolve) => {
        assembly = { start: now, duration: durationMs, done: resolve };
      });
    },

    clear(durationMs = 420) {
      blowing = false;
      const now = last || (typeof performance === "undefined" ? 0 : performance.now());
      for (const particle of particles) {
        if (particle.target && particle.locked) particle.settled = true;
        else particle.leaving = true;
      }
      return new Promise<void>((resolve) => {
        clearing = { start: now, duration: durationMs, done: resolve };
      });
    },

    ripple(x, y) {
      ripples.push({ x, y, born: last || 0 });
    },

    step,

    dispose() {
      particles.length = 0;
      wisps.length = 0;
      ripples.length = 0;
      assembly?.done();
      clearing?.done();
      assembly = null;
      clearing = null;
      context?.clearRect(0, 0, canvas.width, canvas.height);
    },

    count: () => particles.length,
  };
}

/* ---------------------------------------------------------------
   Where the letters go: every letter of the page's text in view
   --------------------------------------------------------------- */

/**
 * The places on screen of the letters in `elements`, one target each, at
 * most `budget` of them spread evenly through the text. Read while the page
 * is laid out but not yet shown (opacity does not change layout).
 */
export function letterTargets(elements: readonly HTMLElement[], budget: number, viewportHeight: number): WindTarget[] {
  type Found = { node: Text; index: number; char: string; element: HTMLElement };
  const found: Found[] = [];
  for (const element of elements) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      const text = node.data;
      for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        if (/\s/.test(char)) continue;
        // A surrogate pair is one letter: take it whole.
        const code = text.codePointAt(index) ?? 0;
        const whole = code > 0xffff ? text.slice(index, index + 2) : char;
        found.push({ node, index, char: whole, element });
        if (code > 0xffff) index += 1;
      }
    }
  }
  if (found.length === 0) return [];
  const every = Math.max(1, found.length / Math.max(1, budget));
  const range = document.createRange();
  const styles = new Map<HTMLElement, { font: string; size: number; color: string }>();
  /* The box a letter can be seen in: the nearest block around it that
     clips (a line clamp, an ellipsis, overflow hidden). The text's own
     inline box runs on past the clamp, so it is not the one to ask. A
     letter past that box is not drawn, and gets no place. */
  const clips = new Map<HTMLElement, DOMRect>();
  const clipOf = (element: HTMLElement) => {
    let clip = clips.get(element);
    if (clip) return clip;
    let node: HTMLElement | null = element;
    for (let depth = 0; node && depth < 5 && !clip; depth += 1, node = node.parentElement) {
      const computed = getComputedStyle(node);
      const clamp = computed.getPropertyValue("-webkit-line-clamp");
      if (computed.overflowY !== "visible" || computed.overflowX !== "visible" || (clamp && clamp !== "none")) {
        clip = node.getBoundingClientRect();
      }
    }
    clip ??= element.getBoundingClientRect();
    clips.set(element, clip);
    return clip;
  };
  const targets: WindTarget[] = [];
  for (let i = 0; i < found.length && targets.length < budget; i += every) {
    const letter = found[Math.floor(i)];
    range.setStart(letter.node, letter.index);
    range.setEnd(letter.node, letter.index + letter.char.length);
    const rect = range.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.bottom < 0 || rect.top > viewportHeight) continue;
    const clip = clipOf(letter.element);
    const midY = rect.top + rect.height / 2;
    if (midY > clip.bottom || midY < clip.top || rect.left + rect.width / 2 > clip.right) continue;
    const parent = letter.node.parentElement ?? letter.element;
    let style = styles.get(parent);
    if (!style) {
      const computed = getComputedStyle(parent);
      const size = parseFloat(computed.fontSize) || 16;
      style = {
        font: `${computed.fontStyle === "italic" ? "italic " : ""}${computed.fontWeight} ${size}px ${computed.fontFamily}`,
        size,
        color: computed.color,
      };
      styles.set(parent, style);
    }
    // A letter's baseline is about four fifths of the way down its line box.
    targets.push({ x: rect.left, y: rect.top + rect.height * 0.8, char: letter.char, ...style });
  }
  return targets;
}
