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
     Lifted a little off the stack as it goes, darker as it passes edge-on.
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

/** How much of the page is in shadow (0–1): deeper in the fan, and edge-on mid-turn. */
export function pageShade(a: number): number {
  if (a >= 0) return Math.min(0.42, a * 0.085);
  if (a >= -1) return 0.3 * Math.sin(Math.PI * -a) + -a * 0.1;
  return Math.min(0.55, 0.1 + (-a - 1) * 0.09);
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
    for (let stop = 0; stop <= travel * STOPS_PER_PAGE; stop += 1) {
      const position = stop / STOPS_PER_PAGE;
      const at = `${((position / travel) * 100).toFixed(3)}%`;
      const a = k - position;
      turn.push(`${at}{transform:${pageTransform(a)}}`);
      shade.push(`${at}{opacity:${pageShade(a).toFixed(3)}}`);
    }
    rules.push(`@keyframes ${prefix}-page-${k}{${turn.join("")}}`);
    rules.push(`@keyframes ${prefix}-shade-${k}{${shade.join("")}}`);
  }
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
 * else blues, mints and cream. The ink is near-black on all of them
 * (4.5:1 or better), as on the reference's posters.
 */
const FAMILIES: Record<string, readonly string[]> = {
  people: ["#f08ad6", "#b597f5", "#f6a3c0"],
  objects: ["#b4e04a", "#f2e33a", "#d6ec7a"],
  actions: ["#f5634a", "#ff9e4a", "#f7b733"],
  other: ["#8fb5f5", "#79e3aa", "#ece5cc"],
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
