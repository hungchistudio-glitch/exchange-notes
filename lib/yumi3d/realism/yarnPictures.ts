import { Dots, lay, seeded, smooth, TAU } from "./tuftPictures";

/* =========================================================
   What a cloth is made of, drawn once fibre by fibre as the tufts are
   (tuftPictures.ts): a piece of knitting four stitches wide, a piece of
   weaving, a piece of felt, each going on where it leaves off, so that it can
   be laid beside itself for ever.

   Of each pixel it keeps how it stands to the light:
     r, g   which way it faces, across the picture and up it (0.5 is neither)
     b      how open it is: dark down between the threads, light on top
   ========================================================= */

/** `mean`: how open it is, all of it together; divided by that, a cloth is as light as its colour says. */
export type Cloth = { data: Uint8Array; size: number; mean: number };

const SIZE = 256;

/** Stitches across a picture and up it, or threads. A stitch is `4 / 5` as tall as it is wide. */
export const STITCHES = { knit: [4, 5], rib: [4, 5], weave: [8, 8], felt: [1, 1] } as const;
export type ClothKind = keyof typeof STITCHES;

/**
 * A length of yarn: three plies wound round one another, a dozen hairs and
 * more in each, and a few that have come loose. `middle` says where it goes
 * (in pixels), how wide it is there (half of it) and how high it lies, `s` of
 * the way along it.
 */
function strand(dots: Dots, random: () => number, long: number, middle: (s: number) => readonly [x: number, y: number, wide: number, high: number], { plies = 3, hairs = 9, turns = 1.1, tone = 1, lean = 0 } = {}) {
  const steps = Math.ceil(long / 0.95), way = new Float32Array((steps + 1) * 6), first = random() * TAU;
  for (let i = 0; i <= steps; i += 1) {
    const s = i / steps, [x, y, w, h] = middle(s), [x1, y1, , h1] = middle(s + 0.01), l = Math.hypot(x1 - x, y1 - y) || 1e-6;
    way.set([x, y, w, h, Math.atan2(y1 - y, x1 - x), (h1 - h) / l], i * 6);
  }
  // What is under its hairs: the whole of it, round, with the turns of its plies.
  for (let i = 0; i <= steps; i += 1) {
    const s = i / steps, o = i * 6, w = way[o + 2], c = Math.cos(way[o + 4]), n = Math.sin(way[o + 4]), across = Math.ceil(w * 2.1), under = 0.45 + 0.55 * smooth(0.05, 0.7, way[o + 3]);
    for (let q = 0; w > 0.5 && q <= across; q += 1) {
      const off = (q / across) * 2 - 1, round = Math.sqrt(Math.max(0, 1 - off * off));
      // The ply that is on top here, and how far off its own middle this is.
      let top = -1, by = 0;
      for (let k = 0; k < plies; k += 1) { const a = first + (k / plies + turns * s) * TAU, b = (off - 0.47 * Math.cos(a)) / 0.56, h = Math.abs(b) < 1 ? 0.47 * Math.sin(a) + 0.53 * Math.sqrt(1 - b * b) : -1; if (h > top) { top = h; by = b; } }
      const deep = Math.max(top, round * 0.3), sides = off * 0.55 + (top > round * 0.3 ? by * 0.5 : 0);
      dots.add(way[o] + n * off * w, way[o + 1] - c * off * w, c, n, n * sides - way[o + 5] * 2.2 * c + lean, -c * sides - way[o + 5] * 2.2 * n, tone * (0.26 + 0.6 * smooth(-0.1, 0.95, deep)) * under, 0.96 * smooth(1.04, 0.9, Math.abs(off)), way[o + 3] * 0.62 + (deep * 0.5 + 0.5) * 0.2);
    }
  }
  for (let k = 0; k < plies; k += 1) {
    const own = tone * (0.94 + random() * 0.12);
    for (let j = 0; j < hairs; j += 1) {
      const stray = j === hairs - 1, a = random() * TAU, r = 0.35 + 0.65 * Math.sqrt(random()), hair = own * (0.86 + random() * 0.24), sway = (random() - 0.5) * 0.22, phase = random() * TAU, from = stray ? random() * 0.6 : 0, to = stray ? from + 0.25 + random() * 0.3 : 1;
      for (let i = Math.floor(from * steps); i <= Math.min(steps, to * steps); i += 1) {
        const s = i / steps, o = i * 6, w = way[o + 2];
        if (w < 0.5) continue;
        const ply = first + (k / plies + turns * s) * TAU, wound = a - turns * 1.6 * s * TAU;
        const inPly = Math.cos(wound) * r, deepIn = Math.sin(wound) * r, off = (stray ? 1.25 : 1) * (0.47 * Math.cos(ply) + 0.53 * inPly) + sway * Math.sin(s * 9 + phase), deep = 0.47 * Math.sin(ply) + 0.53 * deepIn;
        if (deep < -0.25 && !stray) continue;
        const c = Math.cos(way[o + 4]), n = Math.sin(way[o + 4]), slant = off - (0.47 * Math.cos(ply - 0.2) + 0.53 * inPly);
        // Where it goes: along the yarn, and round it with its ply.
        let ux = c + n * slant * 1.6, uy = n - c * slant * 1.6; const l = Math.hypot(ux, uy); ux /= l; uy /= l;
        const sides = off * 0.5 + inPly * 0.42, up = -way[o + 5] * 2.2, open = 0.3 + 0.7 * smooth(-0.35, 0.8, deep) * (0.45 + 0.55 * smooth(0.05, 0.7, way[o + 3]));
        dots.add(way[o] + n * off * w, way[o + 1] - c * off * w, ux, uy, n * sides + c * up + lean, -c * sides + n * up, Math.min(1.15, open * hair), stray ? 0.35 : 0.5, way[o + 3] * 0.62 + (deep * 0.5 + 0.5) * 0.36 + (stray ? 0.1 : 0));
      }
    }
  }
}

/** Plain knitting: each stitch two legs that come up from between the two below it, lean out, and go behind the next. In ribs, every column of them stands out by itself, and between two lies the back of one. */
function* knitted(dots: Dots, ribs: boolean): Generator<undefined, void, void> {
  const random = seeded(ribs ? 7331 : 4177), [across, up] = STITCHES.knit, columns = ribs ? 3 : across, unit = SIZE / across, pitch = SIZE / columns, tall = SIZE / up;
  for (let row = 0; row < up; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const cx = (column + 0.5) * pitch + (random() - 0.5) * unit * 0.05, cy = (row + 0.5) * tall + (random() - 0.5) * tall * 0.1, loose = 0.96 + random() * 0.08, tone = 0.95 + random() * 0.1;
      for (const side of [-1, 1]) {
        const own = (random() - 0.5) * 0.04;
        strand(dots, random, tall * 1.9, s => {
          const out = 0.03 + own + 0.265 * Math.sin(Math.min(1, s * 1.12) * Math.PI * 0.5) - 0.03 * smooth(0.8, 1, s), round = Math.sin(Math.PI * (0.05 + 0.9 * s));
          return [cx + side * out * unit * loose, cy + (s - 0.5) * tall * 1.9, 0.25 * unit * loose * round ** 0.6, (ribs ? 0.3 : 0.1) + 0.62 * round] as const;
        }, { tone, turns: 0.55 });
        yield;
      }
      if (ribs) {
        // The back of a stitch: a short bow lying across, deep in between.
        const at = (column + 1) * pitch, h = cy + tall * 0.5;
        strand(dots, random, unit * 0.62, s => [at + (s - 0.5) * unit * 0.62, h + Math.sin(s * Math.PI) * tall * 0.16, unit * 0.17 * Math.sin(Math.PI * (0.1 + 0.8 * s)) ** 0.5, 0.14] as const, { hairs: 6, tone: 0.75, turns: 0.5 });
      }
    }
    yield;
  }
}

/** Over one and under one. */
function* woven(dots: Dots): Generator<undefined, void, void> {
  const random = seeded(2903), [threads] = STITCHES.weave, wide = SIZE / threads;
  for (let j = 0; j < threads; j += 1) {
    for (let i = 0; i < threads; i += 1) {
      const cx = (i + 0.5) * wide, cy = (j + 0.5) * wide, upright = (i + j) % 2 === 0, off = (random() - 0.5) * wide * 0.07, w = wide * (0.46 + random() * 0.05), tone = 0.93 + random() * 0.14;
      strand(dots, random, wide * 1.7, s => {
        const l = (s - 0.5) * wide * 1.7, high = Math.cos((s - 0.5) * 2.7);
        return [upright ? cx + off : cx + l, upright ? cy + l : cy + off, w * (0.72 + 0.28 * high), 0.08 + 0.8 * Math.max(0, high)] as const;
      }, { plies: 2, hairs: 8, turns: 0.7, tone });
      if (i % 4 === 3) yield;
    }
  }
}

/** Hairs beaten together until they lie every way, over and under one another. */
function* felted(dots: Dots): Generator<undefined, void, void> {
  const random = seeded(6007), HAIRS = 1450;
  for (let n = 0; n < HAIRS; n += 1) {
    if (n && n % 90 === 0) yield;
    const high = (n / HAIRS) * 0.8 + random() * 0.2, long = 26 + random() ** 1.6 * 88, steps = Math.ceil(long / 0.85), tone = 0.86 + random() * 0.18, thick = 0.6 + random() * 0.6, a1 = random() * TAU, a2 = random() * TAU, b1 = (random() - 0.5) * 0.11, b2 = (random() - 0.5) * 0.16;
    let x = random() * SIZE, y = random() * SIZE, way = random() * TAU;
    for (let i = 0; i <= steps; i += 1) {
      const s = i / steps, ux = Math.cos(way), uy = Math.sin(way), ends = smooth(0, 0.12, s) * smooth(1, 0.86, s), up = Math.sin(s * Math.PI * 2.2 + a1) * 0.16;
      for (const side of [-1, 1]) dots.add(x - side * thick * 0.5 * uy, y + side * thick * 0.5 * ux, ux, uy, -uy * side * 0.3 + ux * up, ux * side * 0.3 + uy * up, tone * (0.62 + 0.38 * high), 0.5 * ends, high);
      way += b1 * Math.sin(s * 7 + a1) + b2 * Math.sin(s * 15 + a2) * 0.6;
      x += ux * 0.85; y += uy * 0.85;
    }
  }
}

/** Draws the picture of a cloth, a few milliseconds to a `yield`. */
export function* clothPicture(kind: ClothKind): Generator<undefined, Cloth, void> {
  const dots = new Dots(260000), own = new Float32Array(SIZE * SIZE * 4);
  yield* kind === "knit" || kind === "rib" ? knitted(dots, kind === "rib") : kind === "weave" ? woven(dots) : felted(dots);
  // The dark under it all.
  const ground = kind === "felt" ? 0.6 : 0.16;
  for (let i = 0; i < own.length; i += 4) { own[i + 2] = ground; own[i + 3] = 1; }
  yield;
  yield* lay(dots, own, SIZE, kind === "felt" ? 0.15 : 0.35, true);
  yield;
  const data = new Uint8Array(SIZE * SIZE * 4), byte = (v: number) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  let sum = 0;
  for (let i = 0; i < own.length; i += 4) {
    const open = Math.min(1, own[i + 2] / 1.15);
    data[i] = byte(own[i] * 0.5 + 0.5); data[i + 1] = byte(own[i + 1] * 0.5 + 0.5); data[i + 2] = byte(open); data[i + 3] = 255;
    sum += open;
  }
  return { data, size: SIZE, mean: sum / (SIZE * SIZE) };
}
