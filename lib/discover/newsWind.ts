/* =========================================================
   The news arriving on a wind of its own letters (Chi, 2026-11-28: 吹來一陣
   充滿各種小小細微的文字風並組成現在的ui)

   While today's stories are on their way, a wind of tiny letters blows
   across the screen in puffs: the letters of the headlines themselves once
   they are known, and the scripts of all seven languages before. The wind
   is the loading state, not decoration over it: it blows for as long as the
   request takes.

   When the stories are on the page, a gust front sweeps across it (Chi,
   the second pass: 風前線掃過，介面被吹成形): a band of denser air leaning
   forward at the top, with streaks, haze and the letters it has picked up.
   Behind it the page's own cards and lines are blown into place (moved by
   components/discover/NewsWind.tsx), and copies of their letters are shaken
   loose and fly on downwind, dissolving (`shed`). The air ahead of the
   front is still: what the loading wind was carrying slows there until the
   front picks it up. After it, a weaker after-gust (`afterwind`).

   This file is the physics and the drawing, on one canvas, with no React.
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
   - gusts: never one speed: puffs while it loads, the front coming in two
     surges, and an after-gust (Chi: 陣陣風).
   Wisps of the air itself drift through it, so the wind is seen as well as
   what it carries.
   ========================================================= */

type Particle = {
  /** Its centre. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  char: string;
  size: number;
  /** Its weight, by its area: drag over weight is how quickly it takes the wind. */
  mass: number;
  rot: number;
  /** How fast it turns (rad/s), and which way it tumbles when the air is fast. */
  spin: number;
  tumble: number;
  flip: number;
  flipRate: number;
  alpha: number;
  /** The alpha it fades in to: nothing pops into the air. */
  opacity: number;
  tint: number;
  /** Picked up by the front: it rides it, and fades once left behind. */
  swept: boolean;
  /** A letter shaken loose from the page: its own face (at raster size `px`) and colour. */
  font: string;
  px: number;
  color: string;
  sprite: Sprite | null;
  generation: number;
  /** Seconds it has left, for what the front carries and sheds. */
  life: number;
  leaving: boolean;
};

type Mote = { x: number; y: number; vx: number; vy: number; size: number; alpha: number; opacity: number; life: number };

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
 * Puffs (陣陣風): the loading wind's strength over time. A gust rises
 * quickly and dies away slowly (wind records show rise and lapse as separate
 * times, the lapse the longer), and two unrelated rhythms keep it from ever
 * falling into a beat; the first seconds grow a little stronger. Pure, for
 * the tests.
 */
export function puffAt(t: number) {
  const shape = (phase: number) => {
    const s = phase - Math.floor(phase);
    return s < 0.22 ? (s / 0.22) ** 2 * (3 - (2 * s) / 0.22) : Math.exp(-(s - 0.22) * 3.6);
  };
  const growing = 0.8 + Math.min(0.35, t * 0.12);
  const gust = Math.max(shape(t * 0.83), 0.75 * shape(t * 0.83 * 1.618 + 0.37));
  return Math.max(0.35, growing * (0.42 + 0.78 * gust) + 0.08 * Math.sin(8.1 * t + 1.3));
}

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
  const strength = envelope * reach * puffAt(t);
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

/* ---------------------------------------------------------------
   The front: a line x + tilt·y = F sweeping from `from` to `to`
   --------------------------------------------------------------- */

export type FrontPlan = {
  /** When it sets off (ms, on the page's clock). */
  start: number;
  duration: number;
  /** How far forward it leans at the top: the line is x + tilt·y = F. */
  tilt: number;
  from: number;
  to: number;
};

/** How far across the front is, 0–1, at `tau` of its time: two surges with a lull between. */
export function frontProgress(tau: number) {
  const t = Math.min(1, Math.max(0, tau));
  return t - (0.55 / (4 * Math.PI)) * Math.sin(4 * Math.PI * t);
}

/** F at `now`, or null before the front sets off or after it has gone. */
export function frontAt(plan: FrontPlan, now: number): number | null {
  const tau = (now - plan.start) / plan.duration;
  if (tau < 0 || tau > 1) return null;
  return plan.from + (plan.to - plan.from) * frontProgress(tau);
}

/** When (ms) the front reaches F: where a card's corner is, when it is blown in. */
export function timeAtFront(plan: FrontPlan, f: number) {
  const target = (f - plan.from) / (plan.to - plan.from);
  if (target <= 0) return plan.start;
  if (target >= 1) return plan.start + plan.duration;
  let low = 0;
  let high = 1;
  // frontProgress only rises, so halving the interval finds it.
  for (let i = 0; i < 24; i += 1) {
    const mid = (low + high) / 2;
    if (frontProgress(mid) < target) low = mid;
    else high = mid;
  }
  return plan.start + plan.duration * (low + high) / 2;
}

/** The front's speed (px/s across its own line) at `now`. */
function frontSpeed(plan: FrontPlan, now: number) {
  const tau = Math.min(1, Math.max(0, (now - plan.start) / plan.duration));
  const rate = 1 - 0.55 * Math.cos(4 * Math.PI * tau);
  return ((plan.to - plan.from) / (plan.duration / 1000)) * rate;
}

export type NewsWindOptions = {
  cosmic: boolean;
  /**
   * The landing's night (Chi, 2026-11-30): cream letters with amber among
   * them, lit like Cosmic's, on #070b12. Overrides `cosmic`'s colours.
   */
  night?: boolean;
  /**
   * The landing's celadon mist (Chi, 2026-11-30): celadon letters with deep
   * green ink among them, on #e8eeeb. Overrides `cosmic`'s and `night`'s.
   */
  celadon?: boolean;
  /** How many letters the wind may carry at once. */
  budget: number;
  /** Today's letters, updated as the stories arrive. */
  glyphs: () => string[];
  random?: () => number;
};

export type NewsWind = {
  /** Starts the loading wind (its own front sweeps in from the left), or keeps it blowing. */
  blow(): void;
  /**
   * The arrival: the gust front crosses the screen on `plan`. `paper` is the
   * page's own colour, laid just behind the line so the page is not seen
   * cut there.
   */
  sweep(plan: FrontPlan, paper?: string): void;
  /** A weaker gust after it: streaks only. */
  afterwind(plan: FrontPlan): void;
  /** Where the front is now (F), or null while there is none. */
  front(now: number): number | null;
  /**
   * Letters of the page shaken loose at `at` (ms): copies in the page's own
   * face and colour, starting `carry` px upwind of their place, flung on
   * downwind and dissolving.
   */
  shed(letters: readonly WindTarget[], at: number, carry: number): void;
  /** Everything in the air fades out and is gone. */
  clear(durationMs?: number): Promise<void>;
  /** A ring where something landed (the logo's bounce). */
  ripple(x: number, y: number): void;
  /** One frame; the caller's loop calls it (testable without rAF). */
  step(now: number): void;
  dispose(): void;
  /** For the tests: how many letters are in the air. */
  count(): number;
};

type Streak = { y: number; offset: number; length: number; alpha: number; phase: number; width: number };

const DEFAULT_FAMILY = '"Noto Sans", "Noto Sans TC", "Noto Sans JP", "Noto Sans KR", system-ui, sans-serif';
/** The blown letters are drawn from glyphs rasterised at this size (CSS px). */
const BLOWN_RASTER = 22;

/** A CSS rgb()/rgba() colour at another alpha; anything else is returned as it is. */
export function withAlpha(color: string, alpha: number) {
  const match = color.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  return match ? `rgba(${match[1]}, ${match[2]}, ${match[3]}, ${alpha})` : color;
}

/* =========================================================
   Why letters are drawn from an atlas (measured 2026-11-28)

   The first front drew every letter with fillText, at its own size and
   turn, twice where it smeared: about nine hundred text draws a frame. On
   a production build in Chrome on the real GPU a third of the frames
   during the arrival ran over 33ms, and the main thread's long tasks were
   almost all Commit, waiting on RasterCHROMIUM to serialise those glyphs
   (1.6s of it in five seconds). The wind's own JavaScript was under 2ms a
   frame. Text under an arbitrary transform is the slow path in every
   canvas; an image under one is the fast path. So each glyph is drawn
   once, into a small sheet, and every frame only stamps it: drawImage
   under the letter's transform.
   ========================================================= */

type Sprite = {
  sheet: HTMLCanvasElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** The glyph's centre in its cell (raster px). */
  ox: number;
  oy: number;
  /** From the pen's baseline-left to the glyph's centre (raster px). */
  cx: number;
  cy: number;
  /** The size it was rasterised at (raster px). */
  px: number;
};

const SHEET = 512;
const MAX_SHEETS = 8;

/** Glyph sheets, filled as letters are first needed. Small sheets, so a new glyph re-uploads one, not all. */
function createAtlas() {
  const sheets: Array<{ canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; x: number; y: number; row: number }> = [];
  const sprites = new Map<string, Sprite | null>();
  let generation = 0;
  const sheetFor = (w: number, h: number) => {
    for (const sheet of sheets) {
      if (sheet.x + w > SHEET) { sheet.x = 0; sheet.y += sheet.row; sheet.row = 0; }
      if (sheet.y + h <= SHEET) return sheet;
    }
    if (sheets.length >= MAX_SHEETS) {
      // Full: start again. What is in the air asks for its glyph again.
      for (const sheet of sheets) { sheet.context.clearRect(0, 0, SHEET, SHEET); sheet.x = 0; sheet.y = 0; sheet.row = 0; }
      sprites.clear();
      generation += 1;
      return sheets[0];
    }
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = SHEET;
    canvas.height = SHEET;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const sheet = { canvas, context, x: 0, y: 0, row: 0 };
    sheets.push(sheet);
    return sheet;
  };
  return {
    generation: () => generation,
    /** The sprite for `char` in `font` (whose size is `px`, raster px) and `color`. */
    get(char: string, font: string, px: number, color: string): Sprite | null {
      const key = `${font}|${color}|${char}`;
      const known = sprites.get(key);
      if (known !== undefined) return known;
      const probe = sheets[0]?.context ?? sheetFor(1, 1)?.context;
      if (!probe) { sprites.set(key, null); return null; }
      probe.font = font;
      const metrics = probe.measureText(char);
      const left = metrics.actualBoundingBoxLeft || 0;
      const right = metrics.actualBoundingBoxRight || metrics.width || px * 0.6;
      const ascent = metrics.actualBoundingBoxAscent || px * 0.75;
      const descent = metrics.actualBoundingBoxDescent || px * 0.2;
      const pad = 2;
      const w = Math.ceil(left + right) + pad * 2;
      const h = Math.ceil(ascent + descent) + pad * 2;
      const sheet = sheetFor(w, h);
      if (!sheet || w > SHEET || h > SHEET) { sprites.set(key, null); return null; }
      const x = sheet.x;
      const y = sheet.y;
      sheet.x += w;
      sheet.row = Math.max(sheet.row, h);
      sheet.context.font = font;
      sheet.context.fillStyle = color;
      sheet.context.textBaseline = "alphabetic";
      sheet.context.textAlign = "left";
      sheet.context.fillText(char, x + pad + left, y + pad + ascent);
      const sprite: Sprite = {
        sheet: sheet.canvas, sx: x, sy: y, sw: w, sh: h,
        ox: w / 2, oy: h / 2,
        cx: (right - left) / 2, cy: -(ascent - descent) / 2,
        px,
      };
      sprites.set(key, sprite);
      return sprite;
    },
  };
}

/** The wind on one canvas the size of the screen. Draws only when stepped. */
export function createNewsWind(canvas: HTMLCanvasElement, options: NewsWindOptions): NewsWind {
  const random = options.random ?? Math.random;
  const context = canvas.getContext("2d");
  const atlas = createAtlas();
  const particles: Particle[] = [];
  const motes: Mote[] = [];
  const wisps: Wisp[] = [];
  const ripples: Array<{ x: number; y: number; born: number }> = [];
  const pendingShed: Array<{ letters: readonly WindTarget[]; at: number; carry: number }> = [];
  let width = 0;
  let height = 0;
  let ratio = 1;
  let last = 0;
  let began = 0;
  let blowing = false;
  let envelope = 0;
  let spawnDebt = 0;
  let bandDebt = 0;
  let moteDebt = 0;
  let sweeping: { plan: FrontPlan; streaks: Streak[] } | null = null;
  let after: { plan: FrontPlan; streaks: Streak[] } | null = null;
  let clearing: { start: number; duration: number; done: () => void } | null = null;
  let paper = "";
  let streakSprite: HTMLCanvasElement | null = null;

  const measure = () => {
    ratio = Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
    width = canvas.clientWidth || (typeof window === "undefined" ? 0 : window.innerWidth);
    height = canvas.clientHeight || (typeof window === "undefined" ? 0 : window.innerHeight);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  };
  measure();

  const blownPx = Math.round(BLOWN_RASTER * ratio);
  const blownFont = `600 ${blownPx}px ${DEFAULT_FAMILY}`;
  const ink = (tint: number, alpha: number) => {
    if (options.celadon) return tint < 0.35 ? `rgba(47, 125, 107, ${alpha})` : `rgba(28, 42, 38, ${alpha})`;
    if (options.night) return tint < 0.2 ? `rgba(223, 173, 70, ${alpha})` : `rgba(245, 242, 232, ${alpha})`;
    if (options.cosmic) return tint < 0.18 ? `rgba(126, 214, 255, ${alpha})` : `rgba(184, 232, 229, ${alpha})`;
    return tint < 0.16 ? `rgba(176, 120, 38, ${alpha})` : `rgba(28, 25, 20, ${alpha})`;
  };

  /* One soft line, drawn once: every streak is this, stretched. */
  const streakImage = () => {
    if (streakSprite || typeof document === "undefined") return streakSprite;
    const sprite = document.createElement("canvas");
    sprite.width = 256;
    sprite.height = 8;
    const g = sprite.getContext("2d");
    if (!g) return null;
    const gradient = g.createLinearGradient(0, 0, 256, 0);
    gradient.addColorStop(0, ink(0.5, 0));
    gradient.addColorStop(0.8, ink(0.5, 0.75));
    gradient.addColorStop(1, ink(0.5, 1));
    g.fillStyle = gradient;
    g.beginPath();
    g.ellipse(128, 4, 128, 2.2, 0, 0, TAU);
    g.fill();
    streakSprite = sprite;
    return sprite;
  };

  const nowish = () => last || (typeof performance === "undefined" ? 0 : performance.now());
  const seconds = (now: number) => Math.max(0, (now - began) / 1000);
  const pick = () => {
    const pool = options.glyphs();
    return pool[Math.floor(random() * pool.length)] ?? "a";
  };

  const letter = (x: number, y: number, vx: number, vy: number, size: number): Particle => ({
    x,
    y,
    vx,
    vy,
    char: pick(),
    size,
    // Its weight goes with its area: a small letter is snatched up, a big one lags.
    mass: (size / 12) ** 2,
    rot: (random() - 0.5) * 1.2,
    spin: (random() - 0.5) * 4,
    tumble: random() < 0.5 ? -1 : 1,
    flip: random() * TAU,
    flipRate: (random() < 0.5 ? -1 : 1) * (0.8 + random() * 1.4),
    alpha: 0,
    opacity: 0.45 + random() * 0.5,
    tint: random(),
    swept: false,
    font: "",
    px: 0,
    color: "",
    sprite: null,
    generation: -1,
    life: Infinity,
    leaving: false,
  });

  /* A letter picked up behind the loading wind's front, already moving
     with the air. Once that front has crossed, new letters come in at the
     left edge, never out of nothing in the middle of the screen. */
  const spawn = (now: number): Particle => {
    const t = seconds(now);
    const front = -0.35 * width + 1.5 * gustSpeed(width) * t;
    const x = front < width * 0.25 ? front - random() * width * 0.45 - 20 : -20 - random() * width * 0.25;
    const y = random() * height * 1.1 - height * 0.05;
    const wind = windAt(x, y, t, width, height, Math.max(0.6, envelope));
    return letter(x, y, wind.vx * (0.7 + random() * 0.4), wind.vy, 7 + random() ** 1.5 * 11);
  };

  /* Dust: the air made visible. Specks too small to read, many of them,
     carried exactly by the wind (they weigh nothing). */
  const mote = (x: number, y: number, life: number): Mote => ({
    x, y, vx: 0, vy: 0, size: 0.8 + random() * 1.6, alpha: 0, opacity: 0.25 + random() * 0.45, life,
  });

  const spawnWisp = (now: number): Wisp => {
    const t = seconds(now);
    const front = -0.35 * width + 1.5 * gustSpeed(width) * t;
    const x = Math.min(front, width) - random() * width * 0.6;
    return { points: [{ x, y: random() * height }], life: 0 };
  };

  /* The front's streaks: where each runs across the screen, how far behind
     the line it trails, how long and how bright. Bunched, as the air is. */
  const streaksFor = (count: number, strength: number): Streak[] =>
    Array.from({ length: count }, () => ({
      y: random() * height,
      // Mostly at and just ahead of the line: behind it the page is back,
      // and a streak lying over a line of text reads as a strike-through.
      offset: -(random() ** 1.4) * 36 + random() * 30,
      length: 24 + random() * 60,
      alpha: (0.18 + random() * 0.4) * strength,
      phase: random() * TAU,
      width: 0.6 + random() * 1.3,
    }));

  /* The line wobbles: a real front is never straight. */
  const wobble = (y: number, now: number) => 9 * Math.sin(y * 0.011 + now * 0.004) + 5 * Math.sin(y * 0.029 - now * 0.007);

  const spriteOf = (particle: Particle) => {
    if (particle.sprite && particle.generation === atlas.generation()) return particle.sprite;
    const font = particle.font || blownFont;
    const px = particle.font ? particle.px : blownPx;
    const color = particle.color || ink(particle.tint, 1);
    particle.sprite = atlas.get(particle.char, font, px, color);
    particle.generation = atlas.generation();
    return particle.sprite;
  };

  const drawBand = (plan: FrontPlan, streaks: Streak[], now: number, strength: number) => {
    if (!context) return;
    const f = frontAt(plan, now);
    if (f === null) return;
    const k = plan.tilt;
    const n2 = 1 + k * k;
    /* A band between the lines x + k·y = from and = to, filled across the
       screen, its colour changing only across it. */
    const band = (from: number, to: number, stops: Array<[number, string]>) => {
      const gradient = context.createLinearGradient(from, 0, from + (to - from) / n2, (k * (to - from)) / n2);
      for (const [at, color] of stops) gradient.addColorStop(at, color);
      context.fillStyle = gradient;
      context.beginPath();
      context.moveTo(from + 10 * k, -10);
      context.lineTo(to + 10 * k, -10);
      context.lineTo(to - k * (height + 10), height + 10);
      context.lineTo(from - k * (height + 10), height + 10);
      context.closePath();
      context.fill();
    };
    const norm = Math.sqrt(n2);
    if (strength > 0.6) {
      // The page fades into the air just behind the line, so it is never seen cut.
      if (paper) band(f - 46 * norm, f + 2 * norm, [[0, withAlpha(paper, 0)], [0.7, withAlpha(paper, 0.6)], [1, withAlpha(paper, 1)]]);
      // The haze: brighter air along the front, as a gust lifts dust into the light.
      const tone = options.celadon ? "247, 249, 248" : options.night ? "240, 199, 116" : options.cosmic ? "126, 214, 255" : "255, 253, 247";
      const haze = options.night ? 0.12 : options.cosmic ? 0.14 : 0.55;
      band(f - 70 * norm, f + 26 * norm, [[0, `rgba(${tone}, 0)`], [0.72, `rgba(${tone}, ${haze})`], [1, `rgba(${tone}, 0)`]]);
    }
    // The streaks, running with it: one soft line, stretched.
    const image = streakImage();
    if (!image) return;
    for (const streak of streaks) {
      const head = f - k * streak.y + streak.offset + wobble(streak.y, now);
      if (head < -20 || head - streak.length > width + 20) continue;
      // Streaks only where the air is still moving: from just behind the line on.
      const from = Math.max(head - streak.length, f - 36 * norm - k * streak.y);
      if (from >= head) continue;
      const y = streak.y + Math.sin(now * 0.006 + streak.phase) * 2;
      context.globalAlpha = streak.alpha;
      context.drawImage(image, from, y - streak.width * 1.5, head - from, streak.width * 3);
    }
    context.globalAlpha = 1;
  };

  const draw = (now: number) => {
    if (!context) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    // The air itself: thin wisps along the flow, one line each.
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 1;
    for (const wisp of wisps) {
      const { points } = wisp;
      if (points.length < 3) continue;
      const a = Math.min(1, wisp.life * 3) * envelope * (options.cosmic || options.night ? 0.18 : 0.12);
      if (a < 0.01) continue;
      context.strokeStyle = ink(0.5, a);
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) context.lineTo(points[i].x, points[i].y);
      context.stroke();
    }
    if (sweeping) drawBand(sweeping.plan, sweeping.streaks, now, 1);
    if (after) drawBand(after.plan, after.streaks, now, 0.5);

    // Dust, in three shades: three fills, however many specks.
    const shades = [new Path2D(), new Path2D(), new Path2D()];
    for (const speck of motes) {
      if (speck.alpha <= 0.02) continue;
      shades[speck.alpha > 0.45 ? 2 : speck.alpha > 0.25 ? 1 : 0].rect(speck.x, speck.y, speck.size, speck.size);
    }
    [0.18, 0.34, 0.55].forEach((a, i) => {
      context.fillStyle = ink(0.5, a);
      context.fill(shades[i]);
    });

    if (options.cosmic || options.night) context.globalCompositeOperation = "lighter";
    for (const particle of particles) {
      if (particle.alpha <= 0.01) continue;
      const sprite = spriteOf(particle);
      if (!sprite) continue;
      // Turning over like a card: its width follows the flip.
      const across = Math.cos(particle.flip);
      const k = (particle.size * ratio) / sprite.px;
      const cos = Math.cos(particle.rot) * k;
      const sin = Math.sin(particle.rot) * k;
      const speed = Math.hypot(particle.vx, particle.vy);
      // A fast letter smears: a fainter copy where it was a moment ago.
      if (speed > 260) {
        context.globalAlpha = particle.alpha * 0.28;
        context.setTransform(cos * across, sin * across, -sin, cos, (particle.x - particle.vx * 0.024) * ratio, (particle.y - particle.vy * 0.024) * ratio);
        context.drawImage(sprite.sheet, sprite.sx, sprite.sy, sprite.sw, sprite.sh, -sprite.ox, -sprite.oy, sprite.sw, sprite.sh);
      }
      // Its back is a little dimmer than its face.
      context.globalAlpha = particle.alpha * (across < 0 ? 0.72 : 1);
      context.setTransform(cos * across, sin * across, -sin, cos, particle.x * ratio, particle.y * ratio);
      context.drawImage(sprite.sheet, sprite.sx, sprite.sy, sprite.sw, sprite.sh, -sprite.ox, -sprite.oy, sprite.sw, sprite.sh);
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

  /*
   * A letter in the wind (after the falling-paper literature, Andersen,
   * Pesavento & Wang 2005, and how leaves move):
   * - drag goes with the square of the air's speed past it, over its
   *   weight, so a small letter takes the gust at once and a large one is
   *   still catching up when the next puff comes;
   * - a letter turning over glides: lift across its path, in proportion to
   *   that speed times its spin, so tumbling ones curve and rise;
   * - fast, it tumbles end over end; slowed down, it rocks about lying
   *   flat, as a leaf does settling;
   * - gravity, a little, where the gust is thin.
   */
  const DRAG = 0.005;
  const LIFT = 0.07;
  const fly = (particle: Particle, wind: { vx: number; vy: number; curl: number; strength: number }, dt: number) => {
    const relx = wind.vx - particle.vx;
    const rely = wind.vy - particle.vy;
    const rel = Math.hypot(relx, rely);
    const drag = Math.min(0.9, (DRAG * rel * dt) / particle.mass);
    particle.vx += relx * drag;
    particle.vy += rely * drag;
    const lift = (LIFT * particle.spin * dt) / particle.mass;
    particle.vx += -rely * lift;
    particle.vy += relx * lift;
    particle.vy += 150 * (1 - 0.7 * Math.min(1, wind.strength)) * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    const speed = Math.hypot(particle.vx, particle.vy);
    const tumbling = Math.max(0, speed - 200) / 55;
    const rocking = (1 - Math.min(1, speed / 200)) * 11 * Math.sin(particle.rot);
    particle.spin += ((particle.tumble * tumbling + wind.curl * 0.004 - particle.spin) * 3 - rocking) * dt;
    particle.rot += particle.spin * dt;
    particle.flip += particle.flipRate * (0.4 + speed / 180) * dt;
  };

  const step = (now: number) => {
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 1 / 60;
    last = now;
    const t = seconds(now);
    const f = sweeping ? frontAt(sweeping.plan, now) : null;
    if (sweeping && now > sweeping.plan.start + sweeping.plan.duration) sweeping = null;
    if (after && now > after.plan.start + after.plan.duration) after = null;

    // The loading wind's strength: up as it arrives; calm once the front has come.
    if (clearing) envelope = Math.max(0, envelope - dt * 1.6);
    else if (blowing) envelope = Math.min(1, envelope + dt * 4);
    else envelope = Math.max(0.25, envelope - dt * 1.2);

    if (blowing && !clearing) {
      spawnDebt += options.budget * 1.2 * dt;
      while (spawnDebt >= 1 && particles.length < options.budget) {
        particles.push(spawn(now));
        spawnDebt -= 1;
      }
      while (wisps.length < 26) wisps.push(spawnWisp(now));
      moteDebt += options.budget * 0.9 * dt;
      while (moteDebt >= 1 && motes.length < options.budget * 0.8) {
        moteDebt -= 1;
        motes.push(mote(-10 - random() * width * 0.3, random() * height, Infinity));
      }
    }

    /* The front picks up letters and dust as it goes: a band thick with
       them, each already at the front's speed, gone a moment after it is
       left behind. */
    if (sweeping && f !== null && !clearing) {
      const { plan } = sweeping;
      const k = plan.tilt;
      const speed = frontSpeed(plan, now) / (1 + k * k);
      bandDebt += options.budget * 0.9 * dt;
      while (bandDebt >= 1) {
        bandDebt -= 1;
        const y = random() * height;
        const x = f - k * y - random() * 46 + wobble(y, now);
        if (x < -30 || x > width + 30) continue;
        const flung = letter(x, y, speed * (0.95 + random() * 0.4), speed * k * (0.6 + random() * 0.8), 7 + random() ** 1.4 * 12);
        flung.swept = true;
        flung.life = 0.32 + random() * 0.3;
        flung.opacity = 0.55 + random() * 0.4;
        particles.push(flung);
        // Dust kicked up with it.
        for (let i = 0; i < 2; i += 1) {
          const speck = mote(x + random() * 30, y + (random() - 0.5) * 24, 0.25 + random() * 0.3);
          speck.vx = speed * (1 + random() * 0.3);
          speck.vy = speed * k;
          motes.push(speck);
        }
      }
    }

    // Letters shaken loose from the page, at their moment.
    for (let i = pendingShed.length - 1; i >= 0; i -= 1) {
      const shed = pendingShed[i];
      if (now < shed.at) continue;
      pendingShed.splice(i, 1);
      const plan = sweeping?.plan;
      const speed = plan ? frontSpeed(plan, now) / (1 + plan.tilt * plan.tilt) : gustSpeed(width);
      for (const place of shed.letters) {
        const px = Math.max(8, Math.round(place.size * ratio));
        const font = place.font.replace(/[\d.]+px/, `${px}px`);
        const sprite = atlas.get(place.char, font, px, place.color);
        if (!sprite) continue;
        // Off at once and quickly, up and away, so it reads as the letter
        // shaking off a copy rather than a second letter over the first.
        const loose = letter(
          place.x + sprite.cx / ratio - shed.carry * (0.5 + random() * 0.4),
          place.y + sprite.cy / ratio - place.size * 0.22,
          speed * (0.8 + random() * 0.5),
          (random() - 0.8) * 170,
          place.size,
        );
        loose.char = place.char;
        loose.font = font;
        loose.px = px;
        loose.color = place.color;
        loose.sprite = sprite;
        loose.generation = atlas.generation();
        loose.rot = (random() - 0.5) * 0.4;
        loose.spin = loose.tumble * (2 + random() * 4);
        loose.flip = 0;
        loose.alpha = 0.5;
        loose.opacity = 0.5;
        loose.swept = true;
        loose.life = 0.26 + random() * 0.18;
        particles.push(loose);
      }
    }

    // Wisps follow the air exactly; their trail is where they have been.
    for (let i = wisps.length - 1; i >= 0; i -= 1) {
      const wisp = wisps[i];
      const head = wisp.points[wisp.points.length - 1];
      const wind = windAt(head.x, head.y, t, width, height, Math.max(envelope, 0.35));
      wisp.points.push({ x: head.x + wind.vx * dt * 1.05, y: head.y + wind.vy * dt * 1.05 });
      if (wisp.points.length > 14) wisp.points.shift();
      wisp.life += dt;
      const passed = f !== null && head.x + (sweeping?.plan.tilt ?? 0) * head.y < f - 40;
      if (head.x > width + 80 || head.y < -80 || head.y > height + 80 || passed) {
        if (blowing && !clearing && !passed) wisps[i] = spawnWisp(now);
        else wisps.splice(i, 1);
      }
    }

    // Dust has no weight: it is where the air takes it.
    for (let i = motes.length - 1; i >= 0; i -= 1) {
      const speck = motes[i];
      const wind = windAt(speck.x, speck.y, t, width, height, Math.max(envelope, 0.3));
      const take = 1 - Math.exp(-9 * dt);
      const riding = Number.isFinite(speck.life);
      if (!riding) {
        speck.vx += (wind.vx * 1.1 - speck.vx) * take;
        speck.vy += (wind.vy - speck.vy) * take;
      }
      speck.x += speck.vx * dt;
      speck.y += speck.vy * dt;
      if (riding) speck.life -= dt;
      const fading = clearing !== null || speck.life <= 0 || (f !== null && !riding && speck.x + (sweeping?.plan.tilt ?? 0) * speck.y < f - 30);
      speck.alpha = fading ? speck.alpha - dt * 3 : Math.min(speck.opacity, speck.alpha + dt * 4);
      if (speck.x > width + 20 || speck.y < -20 || speck.y > height + 20 || (fading && speck.alpha <= 0)) {
        if (blowing && !clearing && !riding) motes[i] = mote(-10 - random() * 40, random() * height, Infinity);
        else motes.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      const k = sweeping?.plan.tilt ?? 0;
      // The front reaches a letter the loading wind was carrying: it is picked up.
      if (!particle.swept && f !== null && particle.x + k * particle.y < f + 14) {
        particle.swept = true;
        particle.life = 0.3 + random() * 0.3;
      }
      let wind = windAt(particle.x, particle.y, t, width, height, envelope);
      if (particle.swept && sweeping) {
        // Riding the front: its speed along its line, the eddies still in it.
        const speed = frontSpeed(sweeping.plan, now) / (1 + k * k);
        wind = { vx: speed * 1.08 + wind.vx * 0.25, vy: speed * k + wind.vy * 0.25, curl: wind.curl, strength: 1 };
      } else if (f !== null) {
        /* Ahead of the front the air stirs before it arrives: a letter
           within reach starts to lift and turn a moment before it is taken. */
        const ahead = particle.x + k * particle.y - f;
        const near = Math.max(0, 1 - ahead / 120);
        if (near > 0) {
          wind = { ...wind, vx: wind.vx + 380 * near * near, vy: wind.vy - 90 * near, strength: Math.max(wind.strength, near) };
          particle.spin += particle.tumble * 9 * near * dt;
        }
      }
      fly(particle, wind, dt);
      if (particle.swept) particle.life -= dt;
      const dying = particle.leaving || clearing !== null || particle.life <= 0;
      if (dying) particle.alpha -= dt * (particle.life <= 0 ? 3.2 : 1.8);
      else particle.alpha = Math.min(particle.opacity, particle.alpha + dt * 6);
      const gone = particle.x > width + 70 || particle.y > height + 70 || particle.y < -90 || (particle.alpha <= 0 && dying);
      if (gone) {
        if (blowing && !clearing && !particle.swept && !particle.leaving) particles[i] = spawn(now);
        else particles.splice(i, 1);
      }
    }

    draw(now);

    if (clearing && (particles.length === 0 || now - clearing.start >= clearing.duration)) {
      particles.length = 0;
      motes.length = 0;
      wisps.length = 0;
      sweeping = null;
      after = null;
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
      began = nowish();
      envelope = 0.2;
    },

    sweep(plan, colour = "") {
      blowing = false;
      paper = colour;
      sweeping = { plan, streaks: streaksFor(Math.round(28 + width * 0.06), 1) };
    },

    afterwind(plan) {
      after = { plan, streaks: streaksFor(Math.round(14 + width * 0.03), 1) };
    },

    front(now) {
      return sweeping ? frontAt(sweeping.plan, now) : null;
    },

    shed(letters, at, carry) {
      if (letters.length) pendingShed.push({ letters, at, carry });
    },

    clear(durationMs = 420) {
      blowing = false;
      pendingShed.length = 0;
      for (const particle of particles) particle.leaving = true;
      return new Promise<void>((resolve) => {
        clearing = { start: nowish(), duration: durationMs, done: resolve };
      });
    },

    ripple(x, y) {
      ripples.push({ x, y, born: last || 0 });
    },

    step,

    dispose() {
      particles.length = 0;
      motes.length = 0;
      wisps.length = 0;
      ripples.length = 0;
      pendingShed.length = 0;
      sweeping = null;
      after = null;
      clearing?.done();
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
 * The places on screen of the letters in `elements`, one each, at most
 * `budget` of them spread evenly through the text: where the front shakes
 * letters loose from. Read while the page is laid out but not yet shown
 * (opacity does not change layout).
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
