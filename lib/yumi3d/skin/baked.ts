import type { Shelf } from "../realism/kept";
import FILES from "./baked.json";
import type { BakedSkin } from "./bakedFormat";
import type { BakedReply, BakedRequest } from "./bakedWorker";

export type { BakedSkin } from "./bakedFormat";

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

   Read in a worker (bakedWorker.ts; Chi, 2026-12-20: 目前很卡): a guardian's
   file unpacked on the page was a stall of its own, a quarter of a second at
   a phone's speed, on Home as a little one came and on a shop card about to
   play. Its numbers come back whole, handed over, not copied. Where there is
   no worker, or it fails, the page reads the file itself, as before; the
   format (bakedFormat.ts) is then fetched for it, so it is no part of
   Home's first load (tests/routeImportWeight.test.ts).
   ========================================================= */

const files = FILES as Record<string, string>;
export const bakedName = (id: string, stage: number) => `${id}-${stage}`;
/** A small animal a piece's soul brings (a beret's mouse), by the piece's id, or one that goes between two friends, by its own name (souls/together.ts). It comes with its soul, never before the piece itself. */
export const guestOf = (who: string) => `guest-${who}`;
export const bakedUrl = (name: string) => (files[name] ? `/skins/${name}.${files[name]}.bin` : null);

const skins = new Map<number, BakedSkin>();
const asked = new Map<string, Promise<void>>();
const here = new Set<string>();

/** For the points of a skin that came from a file: what is kept for it by, and what had been, if that was looked for (realism/kept.ts). */
const kept = new WeakMap<object, { of: string; shelf?: Shelf }>();
export const keptWith = (points: object) => kept.get(points);

/** The skin made ahead for an animal with these parts, if its file is here. */
export const bakedSkin = (parts: number) => skins.get(parts);

/** A file's skins, unpacked (bakedFormat.ts), ready to be put on. */
export function keepBaked(name: string, list: readonly BakedSkin[]) {
  keepSkins(name, list);
}

const fileOf = (name: string) => `${name}.${files[name]}`;

function keepSkins(name: string, list: readonly BakedSkin[], shelf?: Shelf) {
  for (const one of list) {
    skins.set(one.parts, one);
    kept.set(one.positions, { of: fileOf(name), shelf });
  }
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
    going = readSkins(url, fileOf(name)).then(came => { if (came) keepSkins(name, came.skins, came.shelf); else asked.delete(name); }, () => { asked.delete(name); });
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

/** The small animals of these (`guestOf`), or as many as came in time. */
export const guestsFor = (who: Iterable<string>) => soon(Array.from(who, one => loadSkin(guestOf(one), 0)));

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

/* ------------------------------------------------------------ the reader */

type Came = { skins: BakedSkin[]; shelf?: Shelf };
const replies = new Map<number, (came: Came | null) => void>();
let reader: Worker | null | undefined;
let readerAsked = 0;

function skinReader(): Worker | null {
  if (reader !== undefined) return reader;
  reader = null;
  if (typeof Worker === "undefined" || typeof DecompressionStream === "undefined") return null;
  try {
    const worker = new Worker(new URL("./bakedWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data: { id, skins, shelf } }: MessageEvent<BakedReply>) => {
      replies.get(id)?.(skins && { skins, shelf });
      replies.delete(id);
    };
    // A worker that fails answers nothing more: what it owes is read here.
    worker.onerror = () => {
      reader = null;
      for (const answer of replies.values()) answer(null);
      replies.clear();
    };
    reader = worker;
  } catch {
    reader = null;
  }
  return reader;
}

/** A file's skins, unpacked off the page where it can be, else here. */
async function readSkins(url: string, of: string): Promise<Came | null> {
  const worker = skinReader();
  if (worker) {
    const id = (readerAsked += 1);
    const came = await new Promise<Came | null>(resolve => {
      replies.set(id, resolve);
      worker.postMessage({ id, url: new URL(url, location.href).href, of } satisfies BakedRequest);
    });
    if (came) return came;
  }
  const bytes = await read(url);
  if (!bytes) return null;
  const { unpack } = await import("./bakedFormat");
  return { skins: unpack(bytes) };
}
