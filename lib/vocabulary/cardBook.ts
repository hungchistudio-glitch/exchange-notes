/* =========================================================
   The library's word cards as a fanned book (Chi, 2026-11-29)

   "單字卡翻閱那個ui是否可以做成像影片哪種順暢及翻閱設計感": every card is
   a page hung on one spine, fanned open like a book stood on its end, and
   a finger turns them over the spine one by one. Chi chose:
   - 扇形翻頁書
   - 彩色卡＋大字排版
   - 慣性＋吸附, 點卡翻到背面, 翻頁聲, 手機傾斜微轉

   This file is the shape of it, with no DOM: where each page stands for a
   position of the deck, and the keyframes that draw it. The page itself is
   components/vocabulary/WordCardBook.tsx.

   Angles are CSS rotateY about the spine (the page's left edge), so 0 is
   the page lying flat to the right of the spine, facing the reader, and a
   larger angle swings its free edge away, behind the spine.
   - The current page lies flat (0°).
   - The pages still to come fan out behind it, a step further back each.
   - The pages already turned stand open on the left, the last one at the
     book's opening angle and earlier ones a step further back each.
   - The page being turned is lifted toward the reader and swept over the
     spine in front of the book, as a hand turns a page, landing at the
     opening angle on the left: the long way round, 0° down to the opening
     angle less a whole turn. Swung the short way, behind, it fell back
     under the next page, which then seemed simply to cover it.
     Lifted a little off the stack as it goes, and out of the light as it
     leaves the reading place (pageShade).
   ========================================================= */

/** Pages either side of the current one: nine in all, whatever the library's size. */
export const BOOK_RADIUS = 4;
export const BOOK_PAGES = BOOK_RADIUS * 2 + 1;

/** How far each page still to come stands behind the one before it. */
const FAN_RIGHT = 9;
/** The angle the book stands open at: the last page turned, against the current one. */
export const BOOK_OPEN = 128;
/** How far each page turned earlier stands behind the one after it. */
const FAN_LEFT = 9;
/** How thick a page is in the shut book, in px. */
const SHEET = 0.7;
/** The most a turning page lifts off the stack, in px. */
const LIFT = 16;

/** The turn's sweep: from flat on the right, over the front, to the opening angle on the left. */
const SWEEP = 360 - BOOK_OPEN;

/**
 * Where a page stands `a` pages from the current one (a < 0: already
 * turned). The turned pages are given as negative angles (−232° is the
 * opening angle, 128°) so that a page's keyframes run one way round.
 */
export function pageAngle(a: number): number {
  if (a >= 0) return Math.min(a, BOOK_RADIUS + 0.5) * FAN_RIGHT;
  if (a >= -1) return a * SWEEP;
  return -SWEEP - (Math.min(-a, BOOK_RADIUS + 1.5) - 1) * FAN_LEFT;
}

/** How far a page is lifted off the stack: only while it is being turned. */
export function pageLift(a: number): number {
  return a < 0 && a > -1 ? LIFT * Math.sin(Math.PI * -a) : 0;
}

/*
 * The light (Chi, 2026-11-29: 卡片翻到的頁面應該要有spotlight在該頁面，而不是被
 * 陰影蓋上). One stage light from above falls on the reading place, the page
 * lying flat to the right of the spine: whichever page is there is lit, and
 * the rest of the book stands out of it. Chi chose 舞台頂光, 下一頁一路亮起 and
 * 明顯但看得見. So the page coming into the light brightens all the way in, and
 * the page turned over it casts only a soft band by the spine (pageCast),
 * never a shadow over the whole page it is uncovering. Until then the page
 * under a turning one darkened by a third as it was uncovered, and the
 * reader's next word came up out of the dark.
 */

/** How dark a page stands out of the light: about four tenths (明顯但看得見). */
export const OUT_OF_LIGHT = 0.4;

const smooth = (t: number) => t * t * (3 - 2 * t);

/*
 * How far out of the light a page is (0–1). The next page lies under the
 * one being read, 9° back: once that one lifts off it, the light reaches it
 * almost at once, so it comes into the light fast as it is uncovered (by
 * the time the turning page stands over the spine it is nearly lit). A page
 * turned away leaves the light evenly as it goes over.
 */
function outOfLight(a: number): number {
  if (a >= 0) return Math.min(1, a) ** 3;
  return smooth(Math.min(1, -a));
}

/**
 * How much of the page is in shadow (0–1): none at the reading place, out
 * of the light a page either side of it, a little deeper still down the fan.
 */
export function pageShade(a: number): number {
  const deeper = Math.max(0, Math.abs(a) - 1) * 0.035;
  return Math.min(0.52, OUT_OF_LIGHT * outOfLight(a) + deeper);
}

/** How much of the stage light a page catches (0–1): all of it at the reading place. */
export function pageLight(a: number): number {
  return 1 - outOfLight(a);
}

/**
 * The soft band a page being turned casts by the spine of the page it
 * uncovers (0–1), deepest as it stands over the spine. Only on that page.
 */
export function pageCast(a: number): number {
  return a > 0 && a < 1 ? 0.5 * Math.sin(Math.PI * a) : 0;
}

/**
 * The pool of light on the floor under the reading place, at deck position
 * `position`: whole while a page lies in the light, narrowing a little as
 * one stands edge-on in a turn (Chi: 地面光圈).
 */
export function poolAt(position: number): { scaleX: number; scaleY: number } {
  const edgeOn = Math.sin(Math.PI * (position - Math.floor(position)));
  return { scaleX: 1 - 0.16 * edgeOn, scaleY: 1 - 0.08 * edgeOn };
}

/** The light catching a page as it comes to rest (Chi: 落定時光一亮), 0–1 over the flash. */
export function flashAt(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  const rise = 0.16;
  return t < rise ? t / rise : (1 - (t - rise) / (1 - rise)) ** 2;
}

/**
 * One frame of a riffle settling on `target` once the thumb lets go: where
 * it is after `dt` seconds, at what speed, and whether it has landed. It
 * lands as soon as a frame's step would reach the target. It used to stop
 * only within a hundredth of a page, and at its slowest a 60 Hz phone
 * steps a fortieth of a page a frame, so from some places it stepped past
 * the target and back every frame for good: the riffle never ended, and
 * the book stayed as its plain riffle stack (Chi's recording, 2026-11-29).
 */
export function riffleSettleStep(position: number, target: number, dt: number): { position: number; speed: number; landed: boolean } {
  const left = target - position;
  const speed = Math.sign(left) * Math.min(18, Math.max(1.5, Math.abs(left) * 8));
  if (Math.abs(left) < 0.01 || Math.abs(speed * dt) >= Math.abs(left)) return { position: target, speed: 0, landed: true };
  return { position: position + speed * dt, speed, landed: false };
}

/** A sheen crossing the page as it turns toward the light (0–1). */
export function pageGloss(a: number): number {
  if (a >= 0 || a <= -1) return 0;
  return 0.55 * Math.sin(Math.PI * -a) ** 2;
}

/*
 * Paper, not board (Chi, 2026-11-29: 紙張彎曲翻頁): a page is three strips
 * hinged one on the next, the outer two lagging as it turns, so it curls
 * from its free edge over the spine and lies flat again as it lands. Only
 * the strips' own turns are added: at rest every page is flat.
 */
export const SEGMENTS = [0.52, 0.28, 0.2] as const;

/** How far each outer strip lags the one before it, in degrees, at `a`. */
export function pageBend(a: number): [number, number] {
  if (a >= 0 || a <= -1) return [0, 0];
  const t = -a;
  const curl = Math.sin(Math.PI * t);
  // A little more lag early in the turn than late: the page is pulled from its hinge.
  const early = 1 + 0.35 * Math.cos(Math.PI * t);
  return [20 * curl * early, 28 * curl * early];
}

/** The page's transform for a position `a` pages from the current one. */
export function pageTransform(a: number): string {
  return `rotateY(${pageAngle(a).toFixed(2)}deg) translateZ(${pageLift(a).toFixed(2)}px)`;
}

/*
 * The keyframes of page `k` (0 to BOOK_PAGES - 1) over the scroller's whole
 * travel. At its start the deck rests on the first slot, so page k stands k
 * pages after the current one; at its end on the last, so k - (BOOK_PAGES -
 * 1). Stops every quarter page draw the turn's lift and shadow as curves,
 * however the timeline interpolates between them.
 */
const STOPS_PER_PAGE = 4;

export function bookKeyframes(prefix = "word-book"): string {
  const travel = BOOK_PAGES - 1;
  const rules: string[] = [];
  for (let k = 0; k < BOOK_PAGES; k += 1) {
    const turn: string[] = [];
    const shade: string[] = [];
    const gloss: string[] = [];
    const light: string[] = [];
    const cast: string[] = [];
    const bend1: string[] = [];
    const bend2: string[] = [];
    for (let stop = 0; stop <= travel * STOPS_PER_PAGE; stop += 1) {
      const position = stop / STOPS_PER_PAGE;
      const at = `${((position / travel) * 100).toFixed(3)}%`;
      const a = k - position;
      turn.push(`${at}{transform:${pageTransform(a)}}`);
      shade.push(`${at}{opacity:${pageShade(a).toFixed(3)}}`);
      gloss.push(`${at}{opacity:${pageGloss(a).toFixed(3)}}`);
      light.push(`${at}{opacity:${pageLight(a).toFixed(3)}}`);
      cast.push(`${at}{opacity:${pageCast(a).toFixed(3)}}`);
      const [first, second] = pageBend(a);
      bend1.push(`${at}{transform:rotateY(${first.toFixed(2)}deg)}`);
      bend2.push(`${at}{transform:rotateY(${second.toFixed(2)}deg)}`);
    }
    rules.push(`@keyframes ${prefix}-page-${k}{${turn.join("")}}`);
    rules.push(`@keyframes ${prefix}-shade-${k}{${shade.join("")}}`);
    rules.push(`@keyframes ${prefix}-gloss-${k}{${gloss.join("")}}`);
    rules.push(`@keyframes ${prefix}-light-${k}{${light.join("")}}`);
    rules.push(`@keyframes ${prefix}-cast-${k}{${cast.join("")}}`);
    rules.push(`@keyframes ${prefix}-bend1-${k}{${bend1.join("")}}`);
    rules.push(`@keyframes ${prefix}-bend2-${k}{${bend2.join("")}}`);
  }
  const pool: string[] = [];
  for (let stop = 0; stop <= travel * STOPS_PER_PAGE; stop += 1) {
    const position = stop / STOPS_PER_PAGE;
    const { scaleX, scaleY } = poolAt(position);
    pool.push(`${((position / travel) * 100).toFixed(3)}%{transform:scale(${scaleX.toFixed(3)},${scaleY.toFixed(3)})}`);
  }
  rules.push(`@keyframes ${prefix}-pool{${pool.join("")}}`);
  return rules.join("\n");
}

/* ---------------------------------------------------------------
   Colour: a card's colour says what kind of word it is
   --------------------------------------------------------------- */

export type CardColour = { paper: string; ink: string; accent: string };

/*
 * Each kind has a family of two or three bright papers, so cards side by
 * side differ while a kind still reads as one: people warm pinks and
 * violets, objects limes and yellows, actions reds and oranges, everything
 * else blues, mints and ice (cream until 2026-12-05). The ink is
 * near-black on all of them (4.5:1 or better), as on the reference's posters.
 */
const FAMILIES: Record<string, readonly string[]> = {
  people: ["#f08ad6", "#b597f5", "#f6a3c0"],
  objects: ["#b4e04a", "#f2e33a", "#d6ec7a"],
  actions: ["#f5634a", "#ff9e4a", "#f7b733"],
  other: ["#8fb5f5", "#79e3aa", "#cfe3f7"],
};

/** A small stable hash of a word's id, so its paper never changes between visits. */
function hash(text: string) {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function cardColour(category: string | null | undefined, id: string): CardColour {
  const family = FAMILIES[category ?? "other"] ?? FAMILIES.other;
  const paper = family[hash(id) % family.length];
  return { paper, ink: "#121214", accent: family[0] };
}

/** How big the word is drawn: by its length in characters, wide scripts counted double. */
export function wordSize(word: string): "huge" | "large" | "medium" | "small" {
  const width = Array.from(word).reduce((sum, character) => sum + (/[ᄀ-ᇿ⺀-鿿가-힯豈-﫿＀-￯]/.test(character) ? 2 : 1), 0);
  if (width <= 7) return "huge";
  if (width <= 11) return "large";
  if (width <= 16) return "medium";
  return "small";
}

/* ---------------------------------------------------------------
   The poster's layout (Chi, 2026-11-29: 海報式多版型)
   --------------------------------------------------------------- */

export type CardLayout = "stack" | "vertical" | "split" | "grid" | "orbit";

const WIDE = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;

/**
 * Which poster a card is, by its id (stable between visits) and what fits
 * its word: a word set upright down the page needs to be short, one broken
 * over lines needs enough letters to break.
 */
export function cardLayout(id: string, word: string): CardLayout {
  const characters = Array.from(word.trim());
  const wide = characters.some((character) => WIDE.test(character));
  const length = characters.length;
  const fits: CardLayout[] = ["stack", "grid", "orbit"];
  if (wide ? length <= 5 : length <= 10) fits.push("vertical");
  if (wide ? length >= 2 && length <= 4 : length >= 5 && length <= 13 && !word.includes(" ")) fits.push("split");
  return fits[hash(`${id}:layout`) % fits.length];
}

/** A word broken for the split poster: a wide script a character a line, others in two near halves. */
export function splitWord(word: string): string[] {
  const characters = Array.from(word.trim());
  if (characters.some((character) => WIDE.test(character))) return characters;
  const middle = Math.ceil(characters.length / 2);
  return [characters.slice(0, middle).join(""), characters.slice(middle).join("")];
}

/* How wide each letter stands in the book's heavy face, in ems. */
const LETTER_EMS: Record<string, number> = {
  i: 0.33, j: 0.33, l: 0.33, f: 0.41, t: 0.45, r: 0.47, c: 0.53, s: 0.52, z: 0.51,
  m: 0.99, w: 0.88, M: 0.96, W: 1, "-": 0.34, "'": 0.3, "\u2019": 0.3,
};
/** Its letter spacing (WordCardBook.module.css). */
const TRACKING = -0.045;

/** A run of letters as the book draws it, in ems. */
function runEms(run: string) {
  return Array.from(run).reduce((sum, character) => {
    if (WIDE.test(character)) return sum + 1 + TRACKING;
    const plain = character.normalize("NFD")[0];
    return sum + (LETTER_EMS[plain] ?? (/[A-Z]/.test(plain) ? 0.74 : 0.65)) + TRACKING;
  }, 0);
}

/**
 * The longest thing a poster may not break, in ems: its type is never drawn
 * larger than the room divided by this. "coordinate" stood 68 px across a
 * 65 px page on a small phone and came out as "coordinat / e" (the
 * 2026-12-27 audit). A wide script may turn at any character, so only one
 * set upright, which has no second line to turn to, counts whole.
 */
export function unbrokenEms(word: string, layout?: CardLayout): number {
  const text = word.trim();
  if (layout === "vertical") return Math.max(1, runEms(text));
  if (layout === "split") {
    // Every other line stands in half an em (.posterSplit).
    return Math.max(1, ...splitWord(text).map((part, index) => runEms(part) + (index % 2 ? 0.5 : 0)));
  }
  const runs = text.split(/[\s\-/]+/).filter((run) => !WIDE.test(run));
  return Math.max(1, ...runs.map(runEms));
}

/* ---------------------------------------------------------------
   The order the book is read in (Chi, 2026-11-29: 排序／篩選切換)
   --------------------------------------------------------------- */

export type BookOrder = "newest" | "due" | "oldest" | "shuffle";

type Ordered = { id: string; created_at?: string | null; next_review_at?: string | null };

/** Whether a word is due: never reviewed, or its next review has come. */
export function isDue(item: Ordered, now: number) {
  return !item.next_review_at || Date.parse(item.next_review_at) <= now;
}

export function orderBook<T extends Ordered>(items: readonly T[], order: BookOrder, now: number, seed = 1): T[] {
  const created = (item: T) => Date.parse(item.created_at ?? "") || 0;
  const list = [...items];
  if (order === "newest") return list.sort((a, b) => created(b) - created(a));
  if (order === "oldest") return list.sort((a, b) => created(a) - created(b));
  if (order === "due") {
    const due = (item: T) => (isDue(item, now) ? 0 : 1);
    const next = (item: T) => (item.next_review_at ? Date.parse(item.next_review_at) : 0);
    return list.sort((a, b) => due(a) - due(b) || next(a) - next(b) || created(b) - created(a));
  }
  return list.sort((a, b) => hash(`${seed}:${a.id}`) - hash(`${seed}:${b.id}`));
}

/** The first word of each kind after `from` (wrapping), for the index tabs. */
export function nextOfKind<T extends Ordered & { category?: string | null }>(items: readonly T[], from: number, matches: (item: T) => boolean): number | null {
  for (let step = 1; step <= items.length; step += 1) {
    const index = (from + step) % items.length;
    if (matches(items[index])) return index;
  }
  return null;
}

/* ---------------------------------------------------------------
   Coming to rest, and coming together (Chi, 2026-11-29: 落定彈性＋餘波;
   書卡從四面八方飛進來組合再一起)
   --------------------------------------------------------------- */

/**
 * The settle after a turn, for the page `offset` from where the turned page
 * came down (0 the turned page itself): a small rebound off the stack and a
 * shiver through the pages beside it, less the further away, dying out.
 * The rotation about the spine at `t` (0–1), added inside the page's own
 * place. Forward is a page turned to the left; backward, to the right.
 */
export function landingAt(offset: number, forward: boolean, t: number): string {
  const amplitude = offset === 0 ? 7 : 2.6 / Math.max(1, Math.abs(offset));
  const lean = (forward ? 1 : -1) * (offset <= 0 ? 1 : -1);
  const angle = amplitude * lean * Math.sin(t * Math.PI * 2.4) * (1 - t) ** 2;
  return `rotateY(${angle.toFixed(2)}deg)`;
}

/** Overshooting a little and settling back, as a thing thrown and caught does. */
function easeOutBack(t: number) {
  const c1 = 1.25;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

/**
 * Where page `k` is at `t` (0–1) of its flight as the book comes together:
 * from somewhere off the book on every side, turned, further or nearer
 * (by a hash, so the same page always comes the same way), into its place.
 */
/*
 * The book opening (Chi, 2026-12-01: 書本翻開). At t = 0 every page lies
 * shut on the right-hand stack; the pages that belong on the left are turned
 * over the spine one after another (the caller staggers them, leftmost
 * first, like a quick riffle), lifted a little as they go, and the current
 * page is uncovered last. A rotation about the spine added to the page's
 * own (the wobble layer shares its origin), so it ends at nothing.
 */
export function openAt(k: number, t: number): string {
  const a = k - BOOK_RADIUS;
  const shut = pageAngle(BOOK_RADIUS + 0.5);
  const eased = 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
  const delta = (shut - pageAngle(a)) * (1 - eased);
  const lift = a < 0 ? Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 22 : 0;
  // Shut, they lie one on another, the first to turn on top: never nine in one plane.
  const stacked = (BOOK_PAGES - 1 - k) * SHEET * (1 - eased);
  return `rotateY(${delta.toFixed(2)}deg) translateZ(${(lift + stacked).toFixed(1)}px)`;
}

/* Its front board. It stands behind the pages turned, a book's thickness
   off the spine; shut, it lies over them all, and it is turned back first. */
const BOARD_OPEN = pageAngle(-(BOOK_RADIUS + 1.5)) - 6;
export const FRONT_BOARD = `rotateY(${BOARD_OPEN.toFixed(1)}deg) translateZ(${(BOOK_PAGES * SHEET).toFixed(1)}px)`;

/** How far the front board is from where it stands open: 0 shut over the pages, 1 turned back. */
export function boardAt(t: number): string {
  const left = 1 - Math.min(1, Math.max(0, t));
  return `rotateY(${((pageAngle(BOOK_RADIUS + 0.5) - BOARD_OPEN) * left ** 2.4).toFixed(2)}deg)`;
}

/** When page `k` starts to turn in the opening, ms: once the board is off them, leftmost first. */
export function openDelay(k: number): number {
  const a = k - BOOK_RADIUS;
  return a < 0 ? 120 + (BOOK_RADIUS + a) * 85 : 90;
}

export function flyInAt(k: number, seed: string, t: number): string {
  const h = hash(`${seed}:${k}`);
  const angle = ((h % 360) / 180) * Math.PI;
  const distance = 380 + (h % 160);
  const left = 1 - easeOutBack(Math.min(1, Math.max(0, t)));
  const x = Math.cos(angle) * distance * left;
  const y = Math.sin(angle) * distance * 0.8 * left;
  const z = (-260 + ((h >> 8) % 420)) * left;
  const spin = (((h >> 4) % 100) - 50) * left;
  const tumble = (((h >> 12) % 80) - 40) * left;
  return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateZ(${spin.toFixed(2)}deg) rotateX(${tumble.toFixed(2)}deg)`;
}

/*
 * Run on the page's own frames, not as Web Animations: an animated
 * transform on a page's inner layer, inside the book's 3D and its sticky
 * stage, was not drawn by the compositor (Chrome, 2026-11-29) though the
 * page read it as moving; written per frame it is. Each job is a few
 * hundred milliseconds, on nine elements at most.
 */
export type TransformJob = {
  element: HTMLElement;
  delay: number;
  duration: number;
  at: (t: number) => string;
  /** What `at` writes: the transform, or (for a light) the opacity. */
  property?: "transform" | "opacity";
};

export function runTransforms(jobs: TransformJob[], onDone?: () => void): () => void {
  if (jobs.length === 0) {
    onDone?.();
    return () => undefined;
  }
  const write = (job: TransformJob, value: string) => {
    if (job.property === "opacity") job.element.style.opacity = value;
    else job.element.style.transform = value;
  };
  const start = performance.now();
  const finished = new Set<TransformJob>();
  let frame = 0;
  jobs.forEach((job) => write(job, job.at(0)));
  const tick = (now: number) => {
    for (const job of jobs) {
      if (finished.has(job)) continue;
      const t = (now - start - job.delay) / job.duration;
      if (t >= 1) {
        write(job, "");
        finished.add(job);
      } else {
        write(job, job.at(Math.max(0, t)));
      }
    }
    if (finished.size < jobs.length) frame = requestAnimationFrame(tick);
    else onDone?.();
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    jobs.forEach((job) => write(job, ""));
  };
}
