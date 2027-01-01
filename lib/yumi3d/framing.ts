/* =========================================================
   Everybody in the picture (2027-01-01)

   The cards a reader shares are cut square out of Yumi's canvas, and she was
   stood in it at one size whatever she wore: a pet on her head was cut flat
   along the top, and one beside her along the side. So she is drawn small
   first, what is really there is read from the picture (a pet's wings, a hat,
   its light: no arithmetic knows all of them), and she is stood as large as
   she can be with all of it inside, moved only as far as that takes.

   Only sums here. components/yumi3d/Yumi3DFigure.tsx draws and reads.
   ========================================================= */

/** How much of a canvas's shorter side the cards cut out (lib/share/hud.ts, drawYumi). */
export const CARD_CROP = 0.92;
/** They breathe, hop and beat their wings: what is kept free round them, of the square. */
const AIR = 0.06;
/** As good as clear: the last of a soft light is not somebody. */
const SEEN = 28;

/** How far everything reaches from her middle, in her own radii. */
export type Reach = { left: number; right: number; up: number; down: number };
export type Stand = { x: number; y: number; r: number };
type Size = { width: number; height: number };

/** What of a picture is drawn on (its pixels, `across` a row): in pixels, or null where nothing is. */
function drawnOn(pixels: Uint8ClampedArray, across: number) {
  const down = pixels.length / 4 / across;
  let left = across, right = -1, top = down, bottom = -1;
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      if (pixels[(y * across + x) * 4 + 3] < SEEN) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      bottom = y;
    }
  }
  return right < 0 ? null : { left, right: right + 1, top, bottom: bottom + 1 };
}

/** How far all of it reaches, of a picture of her standing at `stand`. Something cut by the picture's own edge reaches a little further than it shows. */
export function reachOf(pixels: Uint8ClampedArray, { width, height }: Size, stand: Stand): Reach | null {
  const on = drawnOn(pixels, width);
  if (!on || !(stand.r > 0)) return null;
  const cut = (reach: number, edge: boolean) => (reach / stand.r) * (edge ? 1.15 : 1);
  return {
    left: cut(stand.x - on.left, on.left === 0),
    right: cut(on.right - stand.x, on.right === width),
    up: cut(stand.y - on.top, on.top === 0),
    down: cut(on.bottom - stand.y, on.bottom === height),
  };
}

export const both = (a: Reach | null, b: Reach | null): Reach | null => (a && b
  ? { left: Math.max(a.left, b.left), right: Math.max(a.right, b.right), up: Math.max(a.up, b.up), down: Math.max(a.down, b.down) }
  : a ?? b);

/** Where she stands, and how large, for all of it to be in the square the cards cut out of the middle: never larger than `most`. */
export function standFor(reach: Reach | null, { width, height }: Size, most: number): Stand {
  const middle = { x: width / 2, y: height / 2 };
  if (!reach) return { ...middle, r: most };
  const half = (Math.min(width, height) * CARD_CROP * (1 - AIR)) / 2;
  const r = Math.min(most, (half * 2) / Math.max(reach.left + reach.right, reach.up + reach.down, 1));
  const within = (at: number, before: number, after: number) => {
    const first = at - half + before * r, last = at + half - after * r;
    return first > last ? (first + last) / 2 : Math.min(last, Math.max(first, at));
  };
  return { x: within(middle.x, reach.left, reach.right), y: within(middle.y, reach.up, reach.down), r };
}
