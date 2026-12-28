/* =========================================================
   What a coat is made of, a piece at a time, drawn once by hand of a sort
   (Chi, 2026-12-27: 所有毛髮應該可以做的更細節更質感): a curl of wool, fibre by
   fibre. tufts.ts lays hundreds of them on a skin.

   A picture is a grid of cells, each another one of its kind. In a cell every
   fibre is followed from its root to its tip and laid down as the round thing
   it is, the lower ones first, so what is kept of each pixel is not a colour
   but how it stands to the light:
     r, g   which way it faces, across the picture and up it (0.5 is neither)
     b      how open it is: dark down between the fibres, light on top
     a      how much of the pixel it covers
   all of it already multiplied by a, or its small copies (mipmaps) would
   mix in the nothing beside it.

   Numbers only, no three.js and no page: worked out in slices while a pet is
   dressed, and the same everywhere.
   ========================================================= */

export type Picture = { data: Uint8Array; across: number; down: number; cell: number };

export const TAU = Math.PI * 2;
export const seeded = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
export const smooth = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

/** What a cell is drawn from: dots along its fibres. Each is x, y, the way its fibre goes (2), the way it faces (2), how light it is and how much of it there is; and how high it lies, 0 to 1. */
const PARTS = 8, LEVELS = 48;
export class Dots {
  readonly most: number; readonly at: Float32Array; readonly high: Uint8Array; count = 0;
  constructor(most: number) { this.most = most; this.at = new Float32Array(most * PARTS); this.high = new Uint8Array(most); }
  add(x: number, y: number, ux: number, uy: number, nx: number, ny: number, lit: number, clear: number, high: number) {
    if (this.count >= this.most) return;
    const { at } = this, i = this.count * PARTS;
    at[i] = x; at[i + 1] = y; at[i + 2] = ux; at[i + 3] = uy; at[i + 4] = nx; at[i + 5] = ny; at[i + 6] = lit; at[i + 7] = clear;
    this.high[this.count] = Math.min(LEVELS - 1, Math.max(0, Math.floor(high * LEVELS)));
    this.count += 1;
  }
}

/** Lays the dots of a cell down, the lowest first, some thousands to a `yield`. `round`: how much a fibre's two sides face two ways. `wraps`: what goes over one edge comes in at the other (a cloth, that is laid beside itself). */
export function* lay({ at, high, count }: Dots, out: Float32Array, cell: number, round: number, wraps = false): Generator<undefined, void, void> {
  const starts = new Uint32Array(LEVELS + 1), order = new Uint32Array(count);
  for (let n = 0; n < count; n += 1) starts[high[n] + 1] += 1;
  for (let l = 0; l < LEVELS; l += 1) starts[l + 1] += starts[l];
  for (let n = 0; n < count; n += 1) { order[starts[high[n]]] = n; starts[high[n]] += 1; }
  for (let from = 0; from < count; from += 20000) {
    if (from) yield;
    laySome(at, order, from, Math.min(count, from + 20000), out, cell, round, wraps);
  }
}
// (A function of its own: inside a generator the same loop is several times slower.)
function laySome(at: Float32Array, order: Uint32Array, from: number, to: number, out: Float32Array, cell: number, round: number, wraps: boolean) {
  for (let k = from; k < to; k += 1) {
    const i = order[k] * PARTS;
    let fx = at[i] - 0.5, fy = at[i + 1] - 0.5;
    if (wraps) { fx -= Math.floor(fx / cell) * cell; fy -= Math.floor(fy / cell) * cell; }
    else if (!(fx >= 0 && fy >= 0 && fx < cell - 1 && fy < cell - 1)) continue;
    const x0 = Math.min(cell - 1, fx | 0), y0 = Math.min(cell - 1, fy | 0), rx = fx - x0, ry = fy - y0, clear = at[i + 7];
    const x1 = x0 + 1 === cell ? 0 : x0 + 1, y1 = y0 + 1 === cell ? 0 : y0 + 1;
    dot(out, (y0 * cell + x0) * 4, (1 - rx) * (1 - ry) * clear, -rx, -ry, at, i, round);
    dot(out, (y0 * cell + x1) * 4, rx * (1 - ry) * clear, 1 - rx, -ry, at, i, round);
    dot(out, (y1 * cell + x0) * 4, (1 - rx) * ry * clear, -rx, 1 - ry, at, i, round);
    dot(out, (y1 * cell + x1) * 4, rx * ry * clear, 1 - rx, 1 - ry, at, i, round);
  }
}
function dot(out: Float32Array, o: number, w: number, dx: number, dy: number, at: Float32Array, i: number, round: number) {
  const ux = at[i + 2], uy = at[i + 3], side = (dx * uy - dy * ux) * round, keep = 1 - w;
  out[o] = out[o] * keep + (at[i + 4] + uy * side) * w;
  out[o + 1] = out[o + 1] * keep + (at[i + 5] - ux * side) * w;
  out[o + 2] = out[o + 2] * keep + at[i + 6] * w;
  out[o + 3] = out[o + 3] * keep + w;
}

/**
 * A lock of wool: a hundred fibres and more that crimp together and wind up on
 * themselves, some all the way (a whorl), some like a corkscrew seen from its
 * side, some only half round. None is quite round, and a few of its fibres go
 * their own way.
 */
function curl(cell: number, seed: number, dots: Dots) {
  const random = seeded(seed * 7919 + 13); for (let i = 0; i < 5; i += 1) random();
  const kind = seed % 3, whorl = kind !== 1, turns = kind === 0 ? 1.15 + random() * 0.45 : kind === 2 ? 0.62 + random() * 0.24 : 1.5 + random() * 0.7;
  const from = random() * TAU, crimps = 5 + random() * 3, deep = 0.012 + random() * 0.01, phase = random() * TAU, squash = 0.78 + random() * 0.18, lean = random() * TAU, cl = Math.cos(lean), sl = Math.sin(lean);
  const wide = kind === 0 ? 0.33 : kind === 1 ? 0.27 : 0.34, w1 = random() * TAU, w2 = random() * TAU, uneven = 0.05 + random() * 0.05;
  const FIBRES = 126, STRANDS = 9, STRAYS = 14, half = cell / 2;
  // The middle of it, `s` of the way to its tip: where it is, and how high that lies.
  const middle = (s: number): readonly [number, number, number] => {
    if (!whorl) { const a = from + turns * TAU * s, t = 1 - s * 0.35; return [Math.sin(a) * 0.3 * t, 0.62 - s * 1.2, 0.42 + 0.3 * Math.cos(a)]; }
    const a = from + turns * TAU * s, r = (kind === 2 ? 0.5 - 0.12 * s : 0.52 * (1 - s) ** 0.85 + 0.07) * (1 + uneven * Math.sin(a * 2 + w1) + uneven * 0.7 * Math.sin(a * 3 + w2));
    return [Math.cos(a) * r, Math.sin(a) * r * squash, kind === 2 ? 0.4 + 0.2 * Math.sin(s * 3.1) : 0.22 + 0.5 * s];
  };
  const STEPS = Math.round(cell * (0.55 + turns * (kind === 1 ? 0.75 : 0.95))), way: Float32Array = new Float32Array((STEPS + 1) * 5);
  for (let i = 0; i <= STEPS; i += 1) {
    const s = (i / STEPS) * 1.06, [x, y, z] = middle(s), [x1, y1] = middle(s + 0.01), l = Math.sqrt((x1 - x) ** 2 + (y1 - y) ** 2) || 1e-6;
    way.set([x, y, z, (x1 - x) / l, (y1 - y) / l], i * 5);
  }
  // Its fibres hold together in strands, each a little higher or lower than the next and swinging by itself.
  const strands = Array.from({ length: STRANDS }, (_, i) => ({ at: (((i + 0.5) / STRANDS) * 2 - 1) * 0.9 + (random() - 0.5) * 0.16, up: random(), a1: random() * TAU, a2: random() * TAU, beat: random() * 1.9, tone: 0.9 + random() * 0.14, end: 0.72 + random() * 0.28 }));
  for (let j = 0; j < FIBRES + STRAYS; j += 1) {
    const stray = j >= FIBRES, of = strands[j % STRANDS], v = random() + random() - 1, u = stray ? (random() - 0.5) * 1.7 : of.at + v * 0.2, up = stray ? random() : of.up * 0.7 + (1 - v * v) * 0.3, first = stray ? random() * 0.75 : random() * 0.12, last = stray ? first + 0.12 + random() * 0.24 : of.end * (0.86 + 0.14 * random());
    const drift = stray ? (u < 0 ? -1 : 1) * (0.12 + random() * 0.5) : (random() - 0.5) * 0.1, a1 = stray ? random() * TAU : of.a1 + random() * 0.7, a2 = stray ? random() * TAU : of.a2 + random() * 1.4, wander = stray ? 0.055 : 0.036, tone = stray ? 1 : of.tone * (1.04 - 0.34 * v * v) * (0.95 + random() * 0.1), own = phase + (stray ? random() * TAU : of.beat) + random() * 0.9, clear = stray ? 0.36 : 0.62 + random() * 0.3;
    const round = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))), sides = Math.max(-1.3, Math.min(1.3, u * 0.8 + (stray ? 0 : v * 0.7))), from1 = Math.floor(first * STEPS), to = Math.min(STEPS, Math.floor(last * STEPS));
    let px = 0, py = 0;
    for (let i = from1; i <= to; i += 1) {
      const s = i / STEPS, along = (i - from1) / Math.max(1, to - from1), k = i * 5, tx = way[k + 3], ty = way[k + 4], w = wide * (1 - 0.5 * s) * (0.5 + 0.5 * smooth(0, 0.18, s)) * (1 - 0.4 * smooth(0.7, 1.05, s));
      const beat = s * crimps * TAU * turns + own, off = u * w + drift * along * along + (Math.sin(s * 8 + a1) + 0.6 * Math.sin(s * 19 + a2)) * wander + Math.sin(beat) * deep;
      const x0 = way[k] - ty * off, y0 = way[k + 1] + tx * off, x = (0.5 + (x0 * cl - y0 * sl) * 0.5) * cell, y = (0.5 + (x0 * sl + y0 * cl) * 0.5) * cell;
      if (i > from1) {
        const dx = x - px, dy = y - py, l = Math.sqrt(dx * dx + dy * dy) || 1e-6, ux = dx / l, uy = dy / l, cx = x / half - 1, cy = y / half - 1, slope = Math.cos(beat) * 0.2, tall = way[k + 2] * 0.72 + round * (0.08 + 0.26 * up);
        // Which way it faces: off to its side of the lock, over the dome of the whole of it, and up and down with its crimp.
        const ox = (-ty * cl - tx * sl) * sides * 0.5, oy = (-ty * sl + tx * cl) * sides * 0.5, ends = smooth(0, 0.07, along) * (1 - smooth(0.86, 1, along) * 0.8);
        const lit = tone * (0.52 + 0.48 * smooth(0.1, 0.78, tall)) * (0.96 + 0.06 * Math.sin(beat)), high = tall + (stray ? 0.35 * up : 0);
        // As close together as the pixels are.
        for (let n = Math.ceil(l / 0.85), q = 1; q <= n; q += 1) dots.add(px + (dx * q) / n, py + (dy * q) / n, ux, uy, ox + cx * 0.36 - ux * slope, oy + cy * 0.36 - uy * slope, lit, clear * ends, high);
      }
      px = x; py = y;
    }
  }
}

/** How wide a small feather is `t` of the way to its tip, 0 to 1: a narrow root in its down, then broad, and round at its end (`point` 0) or drawn out to a flame (1). tufts.ts says the same in GLSL. */
export function vane(t: number, point: number) {
  const past = Math.max(0, (t - (0.5 - point * 0.16)) / (0.5 + point * 0.16));
  return smooth(-0.12, 0.44, t) * Math.max(0, 1 - past ** (2.2 - point * 0.5)) ** (0.5 + point * 0.32);
}
/** Its widest, of half its cell, and how much of the cell is left before its root and after its tip. */
export const VANE = 0.66, MARGIN = 0.045;

/**
 * A small feather, its root at the foot of its cell and its tip at the top:
 * a shaft, and from both its sides barbs that lean out and turn up to the
 * edge, held together but for a split or two. Those at its foot are down, and
 * wander.
 */
function feather(cell: number, seed: number, dots: Dots) {
  const random = seeded(seed * 6131 + 77); for (let i = 0; i < 5; i += 1) random();
  const point = seed > 4 ? 0.75 : 0, bend = (random() - 0.5) * 0.13, half = cell / 2, tall = 1 - MARGIN * 2, BARBS = 92;
  // In its cell, from how far along it is and how far across (of half the cell).
  const place = (t: number, x: number): readonly [number, number] => [half + (x + bend * (t * t - 0.3)) * half, (MARGIN + t * tall) * cell];
  // Evenly along its edge, or a round tip would have no barbs.
  const STEPS = 160, along = new Float32Array(STEPS + 1);
  for (let i = 1; i <= STEPS; i += 1) along[i] = along[i - 1] + Math.hypot(tall * 2 / STEPS, (vane(i / STEPS, point) - vane((i - 1) / STEPS, point)) * VANE);
  const edgeAt = (share: number) => { const want = share * along[STEPS]; let i = 1; while (i < STEPS && along[i] < want) i += 1; return (i - 1 + (want - along[i - 1]) / (along[i] - along[i - 1])) / STEPS; };
  // What holds its barbs together: a web too fine to see, a little darker than they are.
  for (let y = 0; y < cell; y += 1) {
    const t = (y + 0.5) / cell / tall - MARGIN / tall, w = t <= 0 || t >= 1 ? 0 : vane(t, point) * VANE * 0.93 * half;
    if (w < 1) continue;
    const [mid] = place(t, 0);
    for (let x = Math.ceil(mid - w); x < mid + w; x += 1) { const v = (x + 0.5 - mid) / w; dots.add(x + 0.5, y + 0.5, 0, 1, Math.max(-1, Math.min(1, v * 5)) * 0.2, (t - 0.45) * 0.3, 0.7, 0.9 * smooth(1.02, 0.86, Math.abs(v)) * smooth(0.02, 0.3, t), 0); }
  }
  for (const side of [-1, 1]) {
    const splits = Array.from({ length: 2 + Math.floor(random() * 2.4) }, () => ({ at: 0.3 + random() * 0.62, deep: 0.016 + random() * 0.034 }));
    let clump = random();
    for (let j = 0; j < BARBS; j += 1) {
      const share = (j + 0.5) / BARBS, t1 = edgeAt(share), w = vane(t1, point) * VANE, t0 = Math.min(0.94, Math.max(0.012, t1 - 0.055 - w * 0.36));
      if (random() < 0.24) clump = random();
      const down = smooth(0.36, 0.12, t1), long = 1 + (random() - 0.6) * (0.07 + down * 0.4) + (clump - 0.62) * 0.16, tone = 0.66 + clump * 0.26 + random() * 0.14, a = random() * TAU, off = (random() - 0.5) * 0.006;
      let open = 0;
      for (const split of splits) open += Math.sign(share - split.at) * split.deep * Math.exp(-Math.abs(share - split.at) / 0.045);
      const [x0, y0] = place(t0, 0), [x2, y2] = place(t1 + off, side * w * long), x1 = x0 + (x2 - x0) * 0.6, y1 = y0 + (y2 - y0) * 0.3, steps = Math.max(2, Math.ceil(Math.hypot(x2 - x0, y2 - y0) / 0.8));
      let px = x0, py = y0;
      for (let i = 1; i <= steps; i += 1) {
        const q = i / steps, k = 1 - q, stray = down * Math.sin(q * 9 + a) * q * 0.03 * cell, x = k * k * x0 + 2 * k * q * x1 + q * q * x2 + stray * 0.4, y = k * k * y0 + 2 * k * q * y1 + q * q * y2 + open * q ** 1.4 * cell + stray;
        const dx = x - px, dy = y - py, l = Math.hypot(dx, dy) || 1e-6;
        dots.add(x, y, dx / l, dy / l, side * (0.17 + q * 0.1), (t1 - 0.45) * 0.36, tone * (0.88 + 0.12 * q), (0.74 - down * 0.4) * (1 - smooth(0.9, 1, q) * 0.45), 0.2 + 0.5 * random());
        px = x; py = y;
      }
    }
  }
  // Its shaft, thick at the root, gone before the tip.
  for (let i = 0; i <= cell * 1.5; i += 1) {
    const t = (i / (cell * 1.5)) * 0.93, [x, y] = place(t, 0), [xn, yn] = place(t + 0.01, 0), l = Math.hypot(xn - x, yn - y), wide = (1.5 * (1 - t) + 0.3) * (cell / 128);
    for (const v of [-1, 0, 1]) dots.add(x + v * wide * 0.6, y, (xn - x) / l, (yn - y) / l, v * 0.5, 0.1, v ? 0.86 : 1, (v ? 0.5 : 0.9) * (1 - smooth(0.6, 0.93, t) * 0.7), 0.95);
  }
}

/**
 * A tuft of fur, its hairs rooted at the foot of its cell and lying toward the
 * top: a few locks, each drawn together to a tip of its own, no two hairs of
 * it as long, and here and there one that goes its own way. (A hair is a line
 * and shines along itself: what is kept as the way it faces up the picture is
 * how it slopes.)
 */
function pelt(cell: number, seed: number, dots: Dots) {
  const random = seeded(seed * 4253 + 19); for (let i = 0; i < 5; i += 1) random();
  const half = cell / 2, tall = 1 - MARGIN * 2, LOCKS = 4 + (seed % 2), HAIRS = 104, bend = (random() - 0.5) * 0.26;
  const locks = Array.from({ length: LOCKS }, (_, i) => {
    const at = (((i + 0.5) / LOCKS) * 2 - 1) * 0.56 + (random() - 0.5) * 0.12;
    return { at, tip: at * (0.72 + random() * 0.5) + (random() - 0.5) * 0.18, end: (0.76 + random() * 0.24) * (1 - at * at * 0.5), bow: (random() - 0.5) * 0.18, high: random(), tone: 0.9 + random() * 0.14 };
  });
  for (let j = 0; j < HAIRS; j += 1) {
    const stray = j % 11 === 10, of = locks[j % LOCKS], v = random() + random() - 1, first = random() ** 1.3 * 0.46, last = stray ? of.end * (0.75 + random() * 0.35) : of.end * (0.66 + 0.34 * random() ** 0.6);
    const x0 = of.at + v * 0.3, x1 = stray ? x0 + (random() - 0.5) * 0.55 : of.tip + v * 0.075, thick = (0.95 + random() * 0.6) * (cell / 128), tone = of.tone * (0.84 + random() * 0.24), high = of.high * 0.45 + random() * 0.55, a = random() * TAU, sway = (random() - 0.5) * 0.03;
    const steps = Math.ceil(((last - first) * tall * cell) / 0.8), place = (s: number): readonly [number, number] => {
      const t = first + (last - first) * s;
      return [half + (x0 + (x1 - x0) * s ** 1.4 + bend * t * t + of.bow * Math.sin(Math.PI * s) + sway * Math.sin(s * 7 + a)) * half, (MARGIN + t * tall) * cell];
    };
    for (let i = 0; i <= steps; i += 1) {
      const s = i / steps, [x, y] = place(s), [xn, yn] = place(s + 0.01), l = Math.hypot(xn - x, yn - y) || 1e-6, ux = (xn - x) / l, uy = (yn - y) / l, w = thick * (1 - s) ** 0.55, t = first + (last - first) * s;
      const lit = tone * (0.46 + 0.54 * smooth(0.04, 0.7, t)), clear = 0.82 * smooth(0, 0.3, s) * (1 - smooth(0.72, 1, s) * 0.8) * Math.min(1, w + 0.3);
      for (const side of [-1, 1]) dots.add(x + side * w * 0.5 * uy, y - side * w * 0.5 * ux, ux, uy, side * 0.42, Math.max(-0.95, Math.min(0.95, ux / Math.max(uy, 0.2))), lit, clear, high);
    }
  }
}

/** The stray hairs at the edge of a woollen cloth (yarn.ts), standing on the foot of the cell: most of them short, each bending its own way. */
function stray(cell: number, seed: number, dots: Dots) {
  const random = seeded(seed * 3571 + 29); for (let i = 0; i < 5; i += 1) random();
  for (let j = 0; j < 34; j += 1) {
    const long = (0.12 + random() ** 2.6 * 0.88) * cell * 1.15, steps = Math.ceil(long / 0.7), thick = (0.6 + random() * 0.5) * (cell / 128), tone = 0.86 + random() * 0.2, bend = (random() - 0.5) * 7, a1 = random() * TAU, high = random();
    let x = cell * (0.1 + random() * 0.8), y = cell * MARGIN, way = (random() - 0.5) * 2.2;
    for (let i = 0; i <= steps; i += 1) {
      const s = i / steps, ux = Math.sin(way), uy = Math.cos(way), w = thick * (1 - s * 0.6);
      for (const side of [-1, 1]) dots.add(x + side * w * 0.5 * uy, y - side * w * 0.5 * ux, ux, uy, 0, 0, tone, 0.7 * smooth(0, 0.1, s) * (1 - smooth(0.6, 1, s) * 0.75), high);
      way += (bend * (0.45 + Math.sin(s * 6 + a1))) / steps;
      x += ux * 0.7; y += uy * 0.7;
    }
  }
}

/** The kinds there are, how many of each, how round a fibre of it is, and what draws one. */
const KINDS = { wool: { across: 4, down: 2, cell: 128, round: 0.5, one: curl }, feather: { across: 4, down: 2, cell: 128, round: 0.45, one: feather }, fur: { across: 4, down: 1, cell: 128, round: 0.4, one: pelt }, stray: { across: 4, down: 1, cell: 128, round: 0, one: stray } } as const;
export type TuftKind = Exclude<keyof typeof KINDS, "stray">;

/** Draws the picture of a kind, half a cell to a `yield`. */
export function* picture(kind: keyof typeof KINDS): Generator<undefined, Picture, void> {
  const { across, down, cell, round, one } = KINDS[kind], wide = across * cell, data = new Uint8Array(wide * down * cell * 4), own = new Float32Array(cell * cell * 4), dots = new Dots(60000);
  // Nothing touches the edge of its cell, or it would be cut there and seen in the next one's small copies.
  const edge = Float32Array.from({ length: cell }, (_, i) => smooth(0, cell * 0.05, Math.min(i, cell - 1 - i)));
  const byte = (v: number) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  for (let n = 0; n < across * down; n += 1) {
    if (n) yield;
    dots.count = 0;
    one(cell, n + 1, dots);
    yield;
    own.fill(0);
    yield* lay(dots, own, cell, round);
    const left = (n % across) * cell, top = Math.floor(n / across) * cell;
    for (let y = 0; y < cell; y += 1) for (let x = 0; x < cell; x += 1) {
      const i = (y * cell + x) * 4, to = ((top + y) * wide + left + x) * 4, a = own[i + 3], keep = Math.min(edge[x], edge[y]);
      data[to] = byte((own[i] * 0.5 + 0.5 * a) * keep); data[to + 1] = byte((own[i + 1] * 0.5 + 0.5 * a) * keep); data[to + 2] = byte(own[i + 2] * keep); data[to + 3] = byte(a * keep);
    }
  }
  return { data, across, down, cell };
}
