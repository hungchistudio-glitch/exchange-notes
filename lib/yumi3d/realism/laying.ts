import type { BufferAttribute, BufferGeometry } from "three";
import type { TuftKind } from "./tuftPictures";

/* =========================================================
   Where the pieces of a coat lie, worked out from the points of the skin they
   grow on: the hairs of hairs.ts, the locks and the feathers of tufts.ts, and
   the balls an animal's light knows its shape by (light.ts).

   Numbers in and numbers out, with no three.js and no page. It is twenty to a
   hundred and fifty milliseconds for an animal met for the first time, so it
   is done in a worker wherever whoever dresses her can wait for it
   (elsewhere.ts, coatWorker.ts), and else on the page a slice at a time: what
   comes of it is the same to the last bit.
   ========================================================= */

/** What is known of a skin at each of its points (skin/index.ts). */
export type SkinNumbers = {
  P: Float32Array; N: Float32Array; C?: Float32Array;
  /** Which way its coat lies, how big the part is there, and how much of its coat it keeps. */
  F: Float32Array; S: Float32Array; K?: Float32Array;
  /** The four bones each goes with, and how much with each. */
  bone?: Float32Array; weight?: Float32Array;
  /** Its triangles, all of them. */
  index: ArrayLike<number>;
};

export function numbersOf(g: BufferGeometry): SkinNumbers {
  const read = (name: string) => (g.getAttribute(name) as BufferAttribute | undefined)?.array as Float32Array | undefined;
  return {
    P: read("position")!, N: read("normal")!, C: read("color"), F: read("furFlow")!, S: read("furSize")!, K: read("furKeep"),
    bone: read("skinIndex"), weight: read("skinWeight"), index: ((g.userData.whole as BufferAttribute | undefined) ?? g.index)?.array ?? [],
  };
}

const smooth = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------ over what

/**
 * How far down the way the coat lies each point is, as near as its neighbours
 * can tell: what lies over what. And how much more skin there is beyond it
 * that way, 0 (the end of a lock, a tail, an ear) to 1.
 */
export function* downstream(P: Float32Array, F: Float32Array, index: ArrayLike<number>) {
  const n = P.length / 3, ends = index.length, step = new Float32Array(ends), far = new Float32Array(n), sum = new Float32Array(n), times = new Float32Array(n), beyond = new Float32Array(n);
  const unit = new Float32Array(F.length);
  for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(F[i], F[i + 1], F[i + 2]) || 1; unit[i] = F[i] / l; unit[i + 1] = F[i + 1] / l; unit[i + 2] = F[i + 2] / l; }
  const other = (i: number) => (i % 3 === 2 ? i - 2 : i + 1);
  for (let i = 0; i < ends; i += 1) {
    const a = index[i] * 3, b = index[other(i)] * 3;
    const x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], one = x * unit[a] + y * unit[a + 1] + z * unit[a + 2], two = x * unit[b] + y * unit[b + 1] + z * unit[b + 2], l = Math.hypot(x, y, z) || 1;
    step[i] = (one + two) / 2;
    beyond[a / 3] = Math.max(beyond[a / 3], one / l); beyond[b / 3] = Math.max(beyond[b / 3], -two / l);
    times[index[i]] += 1; times[index[other(i)]] += 1;
  }
  for (let round = 0; round < 26; round += 1) {
    if (round % 9 === 8) yield;
    sum.fill(0);
    for (let i = 0; i < ends; i += 1) { const a = index[i], b = index[other(i)]; sum[b] += far[a] + step[i]; sum[a] += far[b] - step[i]; }
    for (let i = 0; i < n; i += 1) if (times[i]) far[i] = sum[i] / times[i];
  }
  return { far, beyond };
}

// ------------------------------------------------------------ hairs

/** The most ribbons one skin has. (Their triangles are counted apart from a piece's 20,000: close to there is one pet, and on a home a thousand are drawn, of four triangles.) */
export const MOST_HAIRS = 7000;
/** How many are drawn together, at each size: the fewest of these that are enough. (Dealt so that each of them is a whole coat.) */
export const HAIR_LOTS = [1 / 32, 1 / 14, 1 / 7, 2 / 7, 1 / 2, 1].map(share => Math.round(MOST_HAIRS * share));

/** How far across a lock is, as a share of how long the longest down is. */
const LOCK = 0.62;
/** How much closer together they are on its head, which is what is looked at. */
const ON_HEAD = 3;
/** And where they are let grow (a tail, a mane, a scut), whose outline is nothing but them: no closer than the rest, a tail ended in a few spikes. */
const LET_GROW = 2.6;

/** The longest down anywhere, of what a coat calls its longest (fineFur.ts lets a part have that much more). */
export const DEEPEST = 2.2;

/** How long the hairs are where the down is this long (both of the longest down): close on a face or a paw, long over a ruff. */
const groomed = (down: number) => (0.16 + down * (1.7 + 0.9 * smooth(0.35, 1, down))) * smooth(0.02, 0.12, down);

/** Where each hair grows, how long, which way and in which lock. */
export type Roots = {
  count: number; at: Int16Array; out: Int8Array; way: Int8Array; lock: Int8Array; colour: Uint8Array; bones: Uint16Array | null; weights: Uint8Array | null;
  mid: [number, number, number]; half: [number, number, number]; longest: number; lockWide: number; area: number; mean: number;
  /** Of the skin's own points, how much each is the end of something thin (a lock, an ear), 0..255. */
  ends: Uint8Array;
};
/** What each of a skin's bones, a part it was made of, asks for: how long the hairs are on it (of the longest down; by the down there where it does not say), and, if it is its head's, which way that faces. */
export type Groom = { hair?: number; front: { x: number; y: number; z: number } | null };

/* A little at a time, a millisecond or two between one `yield` and the next: on the page, it has its frames in between (dress, outfit.ts). */
const AT_A_TIME = 1500;

export function* rootsOf({ P, N, C, F, S, K, bone, weight, index }: SkinNumbers, down0: number, share: number, least: number, grooms: readonly Groom[]): Generator<undefined, Roots | null, void> {
  const tris = index.length / 3;
  const { far: lies, beyond } = yield* downstream(P, F, index);
  yield;
  // How far each point is out at the tip of something (a lock of its ruff, its tail, an ear): where its hair goes on past the end of it.
  const tip = new Float32Array(S.length);
  for (let i = 0; i < S.length; i += 1) { const x = F[i * 3], y = F[i * 3 + 1], z = F[i * 3 + 2]; tip[i] = Math.max(0, (x * N[i * 3] + y * N[i * 3 + 1] + z * N[i * 3 + 2]) / (Math.hypot(x, y, z) || 1), 1 - smooth(0.1, 0.5, beyond[i])); }
  // How long the down is at each point, of the longest; and how deep it is, which on a paw is less.
  const down = new Float32Array(S.length), deepest = new Float32Array(S.length);
  for (let i = 0; i < S.length; i += 1) {
    const own = (S[i] * share) / down0, keep = K ? K[i] : 1;
    down[i] = Math.min(DEEPEST, Math.max(0.12, own)) * keep;
    deepest[i] = Math.min(DEEPEST, Math.max(least, own)) * keep;
  }

  // How long its hairs are there, and how close together.
  const hair = new Float32Array(S.length), close = new Float32Array(S.length).fill(1), ends = new Uint8Array(S.length);
  for (let i = 0; i < S.length; i += 1) {
    const own = groomed(down[i]), fades = smooth(0.1, 0.6, K ? K[i] : 1);
    if (!bone || !weight || !grooms.length) { hair[i] = own; continue; }
    close[i] = 0;
    for (let k = 0; k < 4; k += 1) {
      const w = weight[i * 4 + k], one = grooms[bone[i * 4 + k]];
      if (!(w > 0) || !one) continue;
      // Its face is trimmed, from its brow down; the back of its head is not.
      const trim = one.front ? 1 - 0.45 * smooth(0, 0.75, one.front.x * N[i * 3] + one.front.y * N[i * 3 + 1] + one.front.z * N[i * 3 + 2]) : 1;
      hair[i] += w * (one.hair === undefined ? own * trim : one.hair * fades);
      close[i] += w * (one.front ? ON_HEAD : (one.hair ?? 0) > 1 ? LET_GROW : 1);
    }
    // A paw's is trimmed all round: it does not go on past the end of its toes.
    tip[i] *= smooth(0.35, 0.8, hair[i]);
    ends[i] = Math.round(255 * (1 - smooth(0.1, 0.5, beyond[i])) * smooth(0.35, 0.8, hair[i]) * (1 - smooth(0.2, 0.3, (S[i] * share) / down0)));
  }

  const sums = new Float64Array(tris);
  let total = 0, area = 0;
  for (let i = 0; i < tris; i += 1) {
    const a = index[i * 3] * 3, b = index[i * 3 + 1] * 3, c = index[i * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const one = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2, d = (down[a / 3] + down[b / 3] + down[c / 3]) / 3;
    const l = (hair[a / 3] + hair[b / 3] + hair[c / 3]) / 3, end = (tip[a / 3] + tip[b / 3] + tip[c / 3]) / 3;
    // Closer together where they are short, where the down is short beneath long ones (a ruff is all hair) and at the end of a lock; none at all under what sits on it, or where a part says so (a paw is its down).
    if (d > 0.05 && l > 0.03) { total += one * close[a / 3] * Math.min(2.8, 0.8 / Math.sqrt(Math.max(0.05, l))) * Math.min(3, Math.max(1, l / (3 * d))) * (1 + 1.5 * end + 6 * end * end); area += one; }
    sums[i] = total;
  }
  if (!(total > 0)) return null;
  yield;

  let seed = 7919;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const count = MOST_HAIRS;
  const at = new Float32Array(count * 3), out = new Float32Array(count * 3), way = new Float32Array(count * 3), colour = new Float32Array(count * 3), long = new Float32Array(count), from = new Uint32Array(count), over = new Float32Array(count), deep = new Float32Array(count), turns = new Float32Array(count), clear = new Float32Array(count).fill(1);
  let longest = 0, sum = 0;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0, t = 0; i < count; i += 1) {
    if (i % AT_A_TIME === AT_A_TIME - 1) yield;
    const want = ((i + random()) / count) * total;
    while (t < tris - 1 && sums[t] < want) t += 1;
    let u = random(), v = random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v, a = index[t * 3], b = index[t * 3 + 1], c = index[t * 3 + 2];
    const mix = (list: Float32Array, k: number) => list[a * 3 + k] * w + list[b * 3 + k] * u + list[c * 3 + k] * v;
    let nx = mix(N, 0), ny = mix(N, 1), nz = mix(N, 2);
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    let fx = mix(F, 0), fy = mix(F, 1), fz = mix(F, 2);
    const along = fx * nx + fy * ny + fz * nz;
    const out0 = tip[a] * w + tip[b] * u + tip[c] * v, keep = along - Math.max(0, Math.min(along, out0)) * 0.9;
    fx -= keep * nx; fy -= keep * ny; fz -= keep * nz;
    let fl = Math.hypot(fx, fy, fz);
    if (fl < 1e-3) { fx = -nz; fy = 0; fz = nx; fl = Math.hypot(fx, fz); if (fl < 1e-3) { fx = 1; fl = 1; } }
    const l = down0 * (hair[a] * w + hair[b] * u + hair[c] * v) * (0.8 + 0.34 * random() + (random() < 0.04 ? 0.22 : 0));
    deep[i] = deepest[a] * w + deepest[b] * u + deepest[c] * v;
    at[i * 3] = mix(P, 0); at[i * 3 + 1] = mix(P, 1); at[i * 3 + 2] = mix(P, 2);
    out[i * 3] = nx; out[i * 3 + 1] = ny; out[i * 3 + 2] = nz;
    way[i * 3] = fx / fl; way[i * 3 + 1] = fy / fl; way[i * 3 + 2] = fz / fl;
    for (let k = 0; k < 3; k += 1) {
      colour[i * 3 + k] = C ? mix(C, k) : 0.8;
      lo[k] = Math.min(lo[k], at[i * 3 + k]); hi[k] = Math.max(hi[k], at[i * 3 + k]);
    }
    long[i] = l;
    // How much a hair this long goes round with it: all the way where it is trimmed, hardly where it is let grow.
    turns[i] = Math.min(0.7, l / (2 * Math.max(1e-4, S[a] * w + S[b] * u + S[c] * v))) * (1 - smooth(0.25, 0.7, l / down0));
    longest = Math.max(longest, l); sum += l;
    from[i] = w >= u && w >= v ? a : u >= v ? b : c;
    over[i] = lies[a] * w + lies[b] * u + lies[c] * v;
  }

  /* None lies over an eye, a mouth or a stone: where its way leads onto what is
     bare (under something that sits on it), it is cut short before it. */
  if (K) {
    yield;
    const size = down0 * 0.45, wide = [0, 1, 2].map(k => Math.floor((hi[k] - lo[k]) / size) + 7), bare = new Uint8Array(wide[0] * wide[1] * wide[2]);
    const cell = (x: number, y: number, z: number) => { const i = Math.floor((x - lo[0]) / size) + 3, j = Math.floor((y - lo[1]) / size) + 3, k = Math.floor((z - lo[2]) / size) + 3; return i < 1 || j < 1 || k < 1 || i > wide[0] - 2 || j > wide[1] - 2 || k > wide[2] - 2 ? -1 : (k * wide[1] + j) * wide[0] + i; };
    // 4 where it is bare, 3 beside that, and 2 and 1 further out.
    let edge: number[] = [];
    for (let i = 0; i < K.length; i += 1) if (K[i] < 0.25) { const c = cell(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); if (c >= 0 && !bare[c]) { bare[c] = 4; edge.push(c); } }
    for (let far = 3; far; far -= 1) {
      const next: number[] = [];
      for (const c of edge) for (const step of [1, -1, wide[0], -wide[0], wide[0] * wide[1], -wide[0] * wide[1]]) if (bare[c + step] === 0) { bare[c + step] = far; next.push(c + step); }
      edge = next;
    }
    for (let i = 0; i < count; i += 1) {
      const start = cell(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]);
      if (start >= 0 && bare[start]) clear[i] = 0;
      for (let s = 1; s <= 4; s += 1) {
        const far = long[i] * s * 0.25, c = cell(at[i * 3] + way[i * 3] * far, at[i * 3 + 1] + way[i * 3 + 1] * far, at[i * 3 + 2] + way[i * 3 + 2] * far);
        if (c >= 0 && bare[c] > 2 && c !== start) { long[i] *= Math.max(0.15, (s - 1) * 0.25); break; }
      }
    }
  }

  yield;
  // Dealt out of order, so that the first few hundred are spread over all of it.
  const order = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) order[i] = i;
  for (let i = count - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)), x = order[i]; order[i] = order[j]; order[j] = x; }

  // Its locks: some of the hairs are the middle of one, and every hair goes to the nearest that faces its way.
  const lockWide = down0 * LOCK, locks = Math.max(40, Math.min(Math.floor(count / 5), Math.round(area / (lockWide * lockWide * 1.9))));
  const across = (k: number) => Math.max(1, Math.floor((hi[k] - lo[k]) / lockWide) + 1), nxs = across(0), nys = across(1), nzs = across(2);
  const first = new Int32Array(nxs * nys * nzs).fill(-1), next = new Int32Array(locks);
  const cellOf = (h: number, k: number) => Math.floor((at[h * 3 + k] - lo[k]) / lockWide);
  const middles = order.slice(0, locks), rank = new Uint16Array(count);
  for (let m = 0; m < locks; m += 1) { const h = middles[m], c = (cellOf(h, 2) * nys + cellOf(h, 1)) * nxs + cellOf(h, 0); next[m] = first[c]; first[c] = m; }

  // In each lot, the ones furthest down the coat first: what lies on them is drawn over them.
  for (let i = 0; i < count; i += 1) rank[order[i]] = i;
  HAIR_LOTS.forEach((end, i) => order.subarray(i ? HAIR_LOTS[i - 1] : 0, end).sort((a, b) => over[b] - over[a]));

  const mid = lo.map((v, k) => (v + hi[k]) / 2) as Roots["mid"], half = lo.map((v, k) => Math.max(1e-5, (hi[k] - v) / 2)) as Roots["half"];
  const made: Roots = {
    count, at: new Int16Array(count * 4), out: new Int8Array(count * 4), way: new Int8Array(count * 4), lock: new Int8Array(count * 4), colour: new Uint8Array(count * 4),
    bones: bone && weight ? new Uint16Array(count * 4) : null, weights: bone && weight ? new Uint8Array(count * 4) : null,
    mid, half, longest, lockWide, area, mean: sum / count, ends,
  };
  const signed = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 127);
  for (let i = 0; i < count; i += 1) {
    if (i % AT_A_TIME === 0) yield;
    const h = order[i], x = at[h * 3], y = at[h * 3 + 1], z = at[h * 3 + 2], cx = cellOf(h, 0), cy = cellOf(h, 1), cz = cellOf(h, 2);
    const nx = out[h * 3], ny = out[h * 3 + 1], nz = out[h * 3 + 2], fx = way[h * 3], fy = way[h * 3 + 1], fz = way[h * 3 + 2];
    let best = -1, near = lockWide * lockWide * 1.4;
    for (let k = Math.max(0, cz - 1); k <= Math.min(nzs - 1, cz + 1); k += 1) for (let j = Math.max(0, cy - 1); j <= Math.min(nys - 1, cy + 1); j += 1) for (let e = Math.max(0, cx - 1); e <= Math.min(nxs - 1, cx + 1); e += 1) {
      for (let m = first[(k * nys + j) * nxs + e]; m >= 0; m = next[m]) {
        const o = middles[m] * 3, dx = at[o] - x, dy = at[o + 1] - y, dz = at[o + 2] - z, far = dx * dx + dy * dy + dz * dz;
        if (far >= near || out[o] * nx + out[o + 1] * ny + out[o + 2] * nz < 0.45) continue;
        near = far;
        best = m;
      }
    }
    let toF = 0, toB = 0;
    if (best >= 0) {
      const o = middles[best] * 3, dx = (at[o] - x) / lockWide, dy = (at[o + 1] - y) / lockWide, dz = (at[o + 2] - z) / lockWide;
      toF = dx * fx + dy * fy + dz * fz;
      toB = dx * (ny * fz - nz * fy) + dy * (nz * fx - nx * fz) + dz * (nx * fy - ny * fx);
    }
    const j = i * 4;
    for (let k = 0; k < 3; k += 1) {
      made.at[j + k] = Math.round(((at[h * 3 + k] - mid[k]) / half[k]) * 32767);
      made.out[j + k] = signed(out[h * 3 + k]);
      made.way[j + k] = signed(way[h * 3 + k]);
      made.colour[j + k] = Math.round(Math.sqrt(Math.min(1, Math.max(0, colour[h * 3 + k]))) * 255);
    }
    made.at[j + 3] = Math.round((long[h] / longest) * 32767);
    made.out[j + 3] = signed(clear[h]);
    made.way[j + 3] = signed(turns[h]);
    made.lock[j] = signed(toF);
    made.lock[j + 1] = signed(toB);
    // The same number for all of a lock.
    made.lock[j + 2] = signed((((best + 2) * 0.61803) % 1) * 2 - 1);
    made.lock[j + 3] = signed(deep[h] / DEEPEST);
    // When it is drawn, of all of them (its square root: finest where few are).
    made.colour[j + 3] = Math.round(Math.sqrt(rank[h] / count) * 255);
    if (bone && weight && made.bones && made.weights) {
      const p = from[h] * 4;
      let most = 0, all = 0;
      for (let k = 0; k < 4; k += 1) {
        made.bones[j + k] = bone[p + k];
        made.weights[j + k] = Math.round(weight[p + k] * 255);
        all += made.weights[j + k];
        if (made.weights[j + k] > made.weights[j + most]) most = k;
      }
      made.weights[j + most] += 255 - all;
    }
  }
  return made;
}

// ------------------------------------------------------------ locks and feathers

/** The most cards one skin has. */
const MOST = 2600;
const TRIES = 9;
/**
 * How each kind lies.
 *   apart   how close together their middles are, of how big they are (half a card)
 *   ends    how many are drawn together, of all there are. Each of these is a whole coat, dealt out for it. (Feathers must
 *           all be laid from the last to the first, each over the roots of the next, so they are one lot.)
 *   turns   how far down the coat one may be drawn out of its turn, of how big it is: some lie deep, some high
 *   by      how big one is right beside what sits on the coat, or null where it gives way to it altogether
 *   thin    how big one is on the thinnest part there is, and how much more for each time that part is as thick as one is long
 */
export const LIES: Record<TuftKind, { apart: number; ends: readonly number[]; turns: number; by: number | null; thin: readonly [number, number] }> = {
  wool: { apart: 0.62, ends: [1 / 6, 1 / 3, 2 / 3, 1], turns: 2.6, by: null, thin: [0.35, 0.3] },
  feather: { apart: 0.8, ends: [1], turns: 0.35, by: 0.32, thin: [0.35, 0.3] },
  // (Trimmed on a paw, a muzzle and an ear: Chi, 腳掌和臉上修短、修整齊.)
  fur: { apart: 0.62, ends: [1], turns: 0.8, by: 0.34, thin: [0.34, 0.11] },
};

export type Laid = {
  count: number; /** Four of each a card, one for each of its corners (`cornered`). */ at: Int16Array; out: Int8Array; way: Int8Array; lock: Int8Array; colour: Uint8Array; bones: Uint16Array; weights: Uint8Array;
  mid: [number, number, number]; half: [number, number, number]; longest: number; mean: number;
};
/**
 * What is known of each card, given to each of its corners. Dealt out one by
 * one instead, as instances, each is a drawing of its own to a graphics card,
 * which has room for eight or thirty-two points at a time and was given four:
 * two birds and a lamb took it half a millisecond longer (2026-12-28).
 */
function cornered<T extends Int16Array | Uint16Array | Int8Array | Uint8Array>(list: T, count: number): T {
  const from = new Uint32Array(list.buffer), each = from.length / count, to = new Uint32Array(from.length * 4);
  for (let i = 0; i < count; i += 1) for (let corner = 0; corner < 4; corner += 1) for (let k = 0; k < each; k += 1) to[(i * 4 + corner) * each + k] = from[i * each + k];
  return new (list.constructor as new (buffer: ArrayBuffer) => T)(to.buffer);
}

/** Lays cards of about `size` (half of one, in the skin's own frame) over whatever of a skin its coat is on. */
export function* layOf({ P, N, C, F, S, K, bone, weight, index }: SkinNumbers, kind: TuftKind, size: number, cells: readonly [from: number, count: number]): Generator<undefined, Laid | null, void> {
  const { apart, ends, turns, by, thin } = LIES[kind], tris = index.length / 3, n = P.length / 3;
  const { far: lies } = yield* downstream(P, F, index);
  yield;
  // Where the coat is: its flow is short where it is bare. And how much room there is for one: beside what sits on it, and on something thin.
  const room = new Float32Array(n), coat = new Float32Array(n);
  for (let i = 0; i < n; i += 1) coat[i] = smooth(0.74, 0.94, Math.hypot(F[i * 3], F[i * 3 + 1], F[i * 3 + 2]));
  for (let i = 0; i < n; i += 1) room[i] = coat[i] * Math.min(1, thin[0] + (S[i] / size) * thin[1]) * (!K ? 1 : by === null ? Math.min(1, K[i] * 1.15) : K[i] < 0.015 ? 0 : by + (1 - by) * K[i]);
  const sums = new Float64Array(tris);
  let total = 0;
  for (let i = 0; i < tris; i += 1) {
    const a = index[i * 3] * 3, b = index[i * 3 + 1] * 3, c = index[i * 3 + 2] * 3, r = (room[a / 3] + room[b / 3] + room[c / 3]) / 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    if (r > 0.22) total += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 / (r * r);
    sums[i] = total;
  }
  if (!(total > 0)) return null;
  // As many as cover it, or as there may be, and then each is bigger.
  const wanted = (0.72 * total) / (apart * size) ** 2, L = size * Math.max(1, Math.sqrt(wanted / MOST)), tries = Math.min(MOST, Math.ceil(wanted)) * TRIES;
  yield;

  let seed = 7919;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i += 1) for (let k = 0; k < 3; k += 1) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); }
  const wide = L * 1.3, across = [0, 1, 2].map(k => Math.floor((hi[k] - lo[k]) / wide) + 1), first = new Int32Array(across[0] * across[1] * across[2]).fill(-1), next: number[] = [];
  const at: number[] = [], out: number[] = [], long: number[] = [], from: number[] = [], spot: number[] = [], over: number[] = [];
  for (let one = 0; one < tries && long.length < MOST; one += 1) {
    if (one % 1200 === 1199) yield;
    const want = random() * total;
    let low = 0, top = tris - 1;
    while (low < top) { const m = (low + top) >> 1; if (sums[m] < want) low = m + 1; else top = m; }
    let u = random(), v = random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v, a = index[low * 3], b = index[low * 3 + 1], c = index[low * 3 + 2], r = room[a] * w + room[b] * u + room[c] * v;
    if (r < 0.26 || coat[a] * w + coat[b] * u + coat[c] * v < 0.62) continue;
    const l = L * r * (0.82 + 0.36 * random()), x = P[a * 3] * w + P[b * 3] * u + P[c * 3] * v, y = P[a * 3 + 1] * w + P[b * 3 + 1] * u + P[c * 3 + 1] * v, z = P[a * 3 + 2] * w + P[b * 3 + 2] * u + P[c * 3 + 2] * v;
    const nx = N[a * 3] * w + N[b * 3] * u + N[c * 3] * v, ny = N[a * 3 + 1] * w + N[b * 3 + 1] * u + N[c * 3 + 1] * v, nz = N[a * 3 + 2] * w + N[b * 3 + 2] * u + N[c * 3 + 2] * v, nl = Math.hypot(nx, ny, nz) || 1;
    const cx = Math.floor((x - lo[0]) / wide), cy = Math.floor((y - lo[1]) / wide), cz = Math.floor((z - lo[2]) / wide);
    let free = true;
    for (let k = Math.max(0, cz - 1); free && k <= Math.min(across[2] - 1, cz + 1); k += 1) for (let j = Math.max(0, cy - 1); free && j <= Math.min(across[1] - 1, cy + 1); j += 1) for (let e = Math.max(0, cx - 1); free && e <= Math.min(across[0] - 1, cx + 1); e += 1) {
      for (let m = first[(k * across[1] + j) * across[0] + e]; m >= 0; m = next[m]) {
        const dx = at[m * 3] - x, dy = at[m * 3 + 1] - y, dz = at[m * 3 + 2] - z, near = apart * (l + long[m]) * 0.5;
        if (dx * dx + dy * dy + dz * dz < near * near && out[m * 3] * nx + out[m * 3 + 1] * ny + out[m * 3 + 2] * nz > 0.2 * nl) { free = false; break; }
      }
    }
    if (!free) continue;
    const m = long.length, cell = (cz * across[1] + cy) * across[0] + cx;
    next[m] = first[cell]; first[cell] = m;
    at.push(x, y, z); out.push(nx / nl, ny / nl, nz / nl); long.push(l); spot.push(a, b, c); from.push(w, u, v); over.push(lies[a] * w + lies[b] * u + lies[c] * v);
  }
  const count = long.length;
  if (!count) return null;
  yield;

  // Dealt out of order, so that the first of them are spread over all of it; then in each lot the ones furthest down the coat first, by a lock or two out of turn.
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)), x = order[i]; order[i] = order[j]; order[j] = x; }
  const rank = new Uint32Array(count), key = new Float32Array(count), level = new Float32Array(count);
  for (let i = 0; i < count; i += 1) { rank[order[i]] = i; level[i] = random(); key[i] = over[i] - level[i] * L * turns; }
  const drawnIn = Uint32Array.from(order);
  ends.forEach((end, i) => drawnIn.subarray(i ? Math.round(ends[i - 1] * count) : 0, Math.round(end * count)).sort((a, b) => key[b] - key[a]));

  const longest = long.reduce((most, l) => Math.max(most, l), 0), mid = lo.map((v, k) => (v + hi[k]) / 2) as Laid["mid"], half = lo.map((v, k) => Math.max(1e-5, (hi[k] - v) / 2)) as Laid["half"];
  const made: Laid = {
    count, at: new Int16Array(count * 4), out: new Int8Array(count * 4), way: new Int8Array(count * 4), lock: new Int8Array(count * 4), colour: new Uint8Array(count * 4), bones: new Uint16Array(count * 4), weights: new Uint8Array(count * 4),
    mid, half, longest, mean: long.reduce((sum, l) => sum + l, 0) / count,
  };
  const signed = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 127);
  for (let i = 0; i < count; i += 1) {
    const h = drawnIn[i], j = i * 4, [a, b, c] = [spot[h * 3], spot[h * 3 + 1], spot[h * 3 + 2]], [w, u, v] = [from[h * 3], from[h * 3 + 1], from[h * 3 + 2]];
    const mix = (list: Float32Array, k: number) => list[a * 3 + k] * w + list[b * 3 + k] * u + list[c * 3 + k] * v;
    const fx = mix(F, 0), fy = mix(F, 1), fz = mix(F, 2), fl = Math.hypot(fx, fy, fz) || 1;
    for (let k = 0; k < 3; k += 1) {
      made.at[j + k] = Math.round(((at[h * 3 + k] - mid[k]) / half[k]) * 32767);
      made.out[j + k] = signed(out[h * 3 + k]);
      made.colour[j + k] = Math.round(Math.sqrt(Math.min(1, Math.max(0, C ? mix(C, k) : 0.8))) * 255);
    }
    made.way[j] = signed(fx / fl); made.way[j + 1] = signed(fy / fl); made.way[j + 2] = signed(fz / fl);
    made.at[j + 3] = Math.round((long[h] / longest) * 32767);
    made.out[j + 3] = signed(level[h] * 2 - 1);
    made.lock[j] = cells[0] + Math.floor(random() * cells[1]);
    made.lock[j + 1] = signed(random() * 2 - 1);
    made.lock[j + 2] = signed(random() * 2 - 1);
    made.lock[j + 3] = random() < 0.5 ? -127 : 127;
    // When it is drawn, of all of them (its square root: finest where few are).
    made.colour[j + 3] = Math.round(Math.sqrt(rank[h] / count) * 255);
    if (!bone || !weight) continue;
    const p = (w >= u && w >= v ? a : u >= v ? b : c) * 4;
    let most = 0, all = 0;
    for (let k = 0; k < 4; k += 1) {
      made.bones[j + k] = bone[p + k];
      made.weights[j + k] = Math.round(weight[p + k] * 255);
      all += made.weights[j + k];
      if (made.weights[j + k] > made.weights[j + most]) most = k;
    }
    made.weights[j + most] += 255 - all;
  }
  yield;
  const { at: ats, out: outs, way: ways, lock: locks, colour: colours, bones, weights } = made;
  return { ...made, at: cornered(ats, count), out: cornered(outs, count), way: cornered(ways, count), lock: cornered(locks, count), colour: cornered(colours, count), bones: cornered(bones, count), weights: cornered(weights, count) };
}

// ------------------------------------------------------------ balls

/** How many of them one animal's light looks at (light.ts). */
export const BALLS = 12;
/** One of the balls a skin is filled with, as it was built: which bone it goes with, where it is and how big, and what colour is over it. */
export type Ball = { bone: number; at: [number, number, number]; r: number; colour: [number, number, number] };

/**
 * Fills a skin with balls: at some of its points, the biggest that touches it
 * there from inside and has nothing of it within; the biggest of those first,
 * none in the middle of another. `whole`: how big the skin is.
 */
export function ballsIn({ P, N, C, S, bone, weight }: Omit<SkinNumbers, "S"> & { S?: Float32Array }, whole: number): Ball[] {
  const n = P.length / 3, far = Math.max(1, Math.floor(n / 1400)), step = Math.max(1, Math.floor(n / 260)), B = bone!, W = weight!;
  const found: Array<Ball & { from: number }> = [];
  for (let i = 0; i < n; i += step) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1, nx = N[i * 3] / l, ny = N[i * 3 + 1] / l, nz = N[i * 3 + 2] / l;
    let r = whole;
    for (let j = 0; j < n; j += far) {
      const dx = x - P[j * 3], dy = y - P[j * 3 + 1], dz = z - P[j * 3 + 2], in1 = dx * nx + dy * ny + dz * nz;
      if (in1 <= 0) continue;
      const d2 = dx * dx + dy * dy + dz * dz;
      // (A neighbour's own small unevenness is no other side.)
      if (in1 * in1 < 0.09 * d2) continue;
      r = Math.min(r, d2 / (2 * in1));
    }
    if (r < whole * 0.05 || r >= whole) continue;
    let most = 0;
    for (let k = 1; k < 4; k += 1) if (W[i * 4 + k] > W[i * 4 + most]) most = k;
    found.push({ bone: B[i * 4 + most], at: [x - nx * r, y - ny * r, z - nz * r], r, colour: C ? [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]] : [0.6, 0.6, 0.6], from: i });
  }
  const balls: Ball[] = [];
  for (const one of found.sort((a, b) => b.r - a.r)) {
    if (balls.length >= BALLS) break;
    if (balls.some(b => Math.sqrt((b.at[0] - one.at[0]) ** 2 + (b.at[1] - one.at[1]) ** 2 + (b.at[2] - one.at[2]) ** 2) < b.r * 0.62 + one.r * 0.38)) continue;
    // Out to about where its coat is.
    balls.push({ bone: one.bone, at: one.at, r: one.r + (S ? S[one.from] * 0.06 : 0), colour: one.colour });
  }
  return balls;
}
