import FILES from "./baked.json";

/* =========================================================
   Skins made ahead of time (Chi, 2026-12-15: 先順，再一隻樣品 · 事先做好再
   載入，不在手機上算)

   A little one's skin (skin/index.ts) is the same every time it is built,
   and working it out was most of what putting one on cost: a fifth of a
   second on a computer, a screen that stood still on a phone, and that for
   each of them, on every opening of Home. So every form's is worked out
   here, once, and kept in public/skins/: its points, its colours with the
   shade of what sits on it, how each point is bound, where its fur gives
   way. Putting one on is then reading a file.

   Written by `UPDATE_SKINS=1 npx vitest run tests/yumiBakedSkins.test.ts`
   (a builder that changes a form fails that test until it is). Each file is
   named for its contents, so it is kept for good once fetched (public/sw.js,
   next.config.ts), and baked.json says which is whose. A form whose file is
   missing, stale or late is worked out on the spot, as before.

   No three.js in here: a page can send for the files before the scene's own
   code has come.
   ========================================================= */

export type BakedSkin = {
  /** What its parts were (skin/index.ts, partsKey): a skin is only ever put on the parts it was made from. */
  parts: number;
  /** Each bone: which object of the animal (in traversal order), and which of its rings, or -1 for the object itself. */
  bones: Array<readonly [number, number]>;
  /** The parts it takes the place of, and the one whose coat it wears. */
  sources: number[];
  coat: number;
  positions: Float32Array; normals: Float32Array; colours: Float32Array; flows: Float32Array; sizes: Float32Array;
  skinIndex: Uint16Array; skinWeight: Float32Array; indices: Uint16Array;
  /** A finer skin's fewer triangles, for under its fur. */
  under?: Uint16Array;
  /** Where its fur gives way, or null where it has none. */
  keep: Float32Array | null;
};

type Head = Pick<BakedSkin, "parts" | "bones" | "sources" | "coat"> & { points: number; corners: number; at: number[]; span: number[]; size: number; keep: boolean; under?: number };

const files = FILES as Record<string, string>;
export const bakedName = (id: string, stage: number) => `${id}-${stage}`;
export const bakedUrl = (name: string) => (files[name] ? `/skins/${name}.${files[name]}.bin` : null);

const skins = new Map<number, BakedSkin>();
const asked = new Map<string, Promise<void>>();
const here = new Set<string>();

/** The skin made ahead for an animal with these parts, if its file is here. */
export const bakedSkin = (parts: number) => skins.get(parts);

/** A file's skins, ready to be put on. */
export function keepBaked(name: string, bytes: ArrayBuffer) {
  for (const one of unpack(bytes)) skins.set(one.parts, one);
  here.add(name);
}

/** Whether nothing is left to wait for before this form is built. */
export const skinHere = (id: string, stage: number) => here.has(bakedName(id, stage)) || !files[bakedName(id, stage)];

/** Sends for a form's skin, once. It settles whether it came or not. */
export function loadSkin(id: string, stage: number): Promise<void> {
  const name = bakedName(id, stage);
  const url = bakedUrl(name);
  if (!url || here.has(name)) return Promise.resolve();
  let going = asked.get(name);
  if (!going) {
    going = read(url).then(bytes => { if (bytes) keepBaked(name, bytes); else asked.delete(name); }, () => { asked.delete(name); });
    asked.set(name, going);
  }
  return going;
}

/** How long a piece waits for its skin before it is worked out on the spot: a weak signal, the first time. */
const PATIENCE_MS = 1500;

/**
 * What has to come before these are put on: null where nothing does.
 * `worn` are pieces by slot (an outfit), `grown` how big each has grown.
 */
export function skinsFor(worn: Readonly<Record<string, string | null | undefined>>, grown: Readonly<Record<string, number>>): Promise<void> | null {
  const missing = Object.values(worn).filter((id): id is string => !!id && !skinHere(id, grown[id] ?? 0));
  if (!missing.length) return null;
  return soon(missing.map(id => loadSkin(id, grown[id] ?? 0)));
}

/** All of these, or as many as came in time. */
export function soon(loads: ReadonlyArray<Promise<void>>): Promise<void> {
  return new Promise(resolve => {
    const late = setTimeout(resolve, PATIENCE_MS);
    void Promise.all(loads).then(() => { clearTimeout(late); resolve(); });
  });
}

async function read(url: string) {
  // Before Safari 16.4 there is nothing to unpack it with.
  if (typeof DecompressionStream === "undefined" || typeof fetch === "undefined") return null;
  const response = await fetch(url);
  if (!response.ok || !response.body) return null;
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

// ------------------------------------------------------------ the file

/*
 * A count, then each skin: its head as JSON, then its numbers, each kind of
 * them on its own and as the step from the one before, so they pack small
 * (a fifth of what the same numbers take in memory).
 */
const WEIGHT = 255, COLOUR = 4095;

/** Evenly spaced to the eye: a dark coat keeps its shades. */
const bright = (v: number) => Math.sqrt(Math.min(1, Math.max(0, v)));

class Writer {
  readonly parts: Uint8Array[] = [];
  bytes(one: Uint8Array) { this.parts.push(one); }
  number(n: number) { this.bytes(new Uint8Array([n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255])); }
  /** Whole numbers under 65536, `stride` kinds taking turns. */
  column(count: number, stride: number, value: (i: number) => number) {
    const low = new Uint8Array(count), high = new Uint8Array(count);
    const n = count / stride;
    for (let k = 0, at = 0; k < stride; k += 1) for (let i = 0, last = 0; i < n; i += 1, at += 1) {
      const v = value(i * stride + k) & 0xffff, step = (v - last) & 0xffff;
      last = v;
      // Small steps either way are small numbers.
      const folded = (step & 0x8000 ? ~(step << 1) : step << 1) & 0xffff;
      low[at] = folded & 255;
      high[at] = folded >> 8;
    }
    this.bytes(low); this.bytes(high);
  }
  done() {
    const all = new Uint8Array(this.parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of this.parts) { all.set(p, at); at += p.length; }
    return all;
  }
}

/** A form's skins as one file, not yet squeezed (the test that writes them does that). */
export function pack(list: readonly BakedSkin[]): Uint8Array {
  const out = new Writer();
  out.number(list.length);
  for (const one of list) {
    const points = one.positions.length / 3;
    const at = [Infinity, Infinity, Infinity], to = [-Infinity, -Infinity, -Infinity];
    one.positions.forEach((v, i) => { at[i % 3] = Math.min(at[i % 3], v); to[i % 3] = Math.max(to[i % 3], v); });
    const span = at.map((v, k) => Math.max(1e-6, to[k] - v));
    const size = one.sizes.reduce((most, v) => Math.max(most, v), 1e-6);
    const head: Head = { parts: one.parts, bones: one.bones, sources: one.sources, coat: one.coat, points, corners: one.indices.length, at, span, size, keep: !!one.keep, under: one.under?.length };
    const text = new TextEncoder().encode(JSON.stringify(head));
    out.number(text.length);
    out.bytes(text);
    out.column(points * 3, 3, i => Math.round(((one.positions[i] - at[i % 3]) / span[i % 3]) * 65535));
    out.column(points * 3, 3, i => Math.round(one.normals[i] * 2047) + 2048);
    out.column(points * 3, 3, i => Math.round(bright(one.colours[i]) * COLOUR));
    out.column(points * 3, 3, i => Math.round(one.flows[i] * 127) + 128);
    out.column(points, 1, i => Math.round((one.sizes[i] / size) * 255));
    out.column(points * 4, 4, i => one.skinIndex[i]);
    out.column(points * 4, 4, i => Math.round(one.skinWeight[i] * WEIGHT));
    out.column(one.indices.length, 1, i => one.indices[i]);
    if (one.keep) out.column(points, 1, i => Math.round(one.keep![i] * 255));
    if (one.under) out.column(one.under.length, 1, i => one.under![i]);
  }
  return out.done();
}

export function unpack(buffer: ArrayBuffer): BakedSkin[] {
  const bytes = new Uint8Array(buffer);
  let at = 0;
  const number = () => { const n = bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24); at += 4; return n >>> 0; };
  const column = <T extends Float32Array | Uint16Array>(into: T, stride: number, value: (v: number, k: number) => number): T => {
    const count = into.length, n = count / stride, high = at + count;
    for (let k = 0, from = at; k < stride; k += 1) for (let i = 0, last = 0; i < n; i += 1, from += 1) {
      const folded = bytes[from] | (bytes[from + count] << 8);
      last = (last + (folded & 1 ? ~(folded >> 1) : folded >> 1)) & 0xffff;
      into[i * stride + k] = value(last, k);
    }
    at = high + count;
    return into;
  };
  const same = (v: number) => v;
  return Array.from({ length: number() }, () => {
    const length = number();
    const head = JSON.parse(new TextDecoder().decode(bytes.subarray(at, at + length))) as Head;
    at += length;
    const { points: n, at: low, span, size } = head;
    const positions = column(new Float32Array(n * 3), 3, (v, k) => low[k] + (v / 65535) * span[k]);
    const normals = column(new Float32Array(n * 3), 3, v => (v - 2048) / 2047);
    const colours = column(new Float32Array(n * 3), 3, v => (v / COLOUR) ** 2);
    const flows = column(new Float32Array(n * 3), 3, v => (v - 128) / 127);
    const sizes = column(new Float32Array(n), 1, v => (v / 255) * size);
    const skinIndex = column(new Uint16Array(n * 4), 4, same);
    const skinWeight = column(new Float32Array(n * 4), 4, v => v / WEIGHT);
    for (let i = 0; i < n * 4; i += 4) {
      const sum = skinWeight[i] + skinWeight[i + 1] + skinWeight[i + 2] + skinWeight[i + 3] || 1;
      for (let k = 0; k < 4; k += 1) skinWeight[i + k] /= sum;
    }
    const indices = column(new Uint16Array(head.corners), 1, same);
    const keep = head.keep ? column(new Float32Array(n), 1, v => v / 255) : null;
    const under = head.under ? { under: column(new Uint16Array(head.under), 1, same) } : {};
    return { parts: head.parts, bones: head.bones, sources: head.sources, coat: head.coat, positions, normals, colours, flows, sizes, skinIndex, skinWeight, indices, keep, ...under };
  });
}
