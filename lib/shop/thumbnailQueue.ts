import { shippedThumbnail, THUMBNAIL_VERSION } from "@/lib/shop/pictures";
import type { Studio } from "@/lib/yumi3d/thumbnails";

/* =========================================================
   Which pictures are wanted, and when they may be drawn

   The shop's cards, its stand and its living cards all ask this file: is
   there a picture, tell me when it lands, hold on while she is being turned.
   None of that needs 3D. It used to live beside the code that draws the
   pictures (lib/yumi3d/thumbnails.ts), so asking "is it paused?" brought
   three.js and every builder into the shop's first load, about 600 KB before
   a card could be shown (the 2026-12-27 audit). The drawing is fetched here
   when a picture has to be drawn, which on most visits is never.

   Rendering is the expensive part, so normally it is not done at all: every
   piece ships as a picture in public/shop-thumbs. What follows is the
   fallback for a piece without one, done as little and as quietly as
   possible (Chi, 2026-10-12: "動畫很卡"):

     - only for cards that are on screen or about to be;
     - in idle time, one picture at a time, and not at all while the reader
       is turning Yumi on the stand;
     - once per device: each picture is kept in Cache Storage under a version
       that changes when the pieces do, and the next visit just reads it.
   ========================================================= */

/* Prefixed so the service worker's clean-up on a new release keeps it. */
const CACHE_NAME = "exchange-notes-shop-thumbnails";

export { shippedThumbnail };
const cacheKey = (id: string) => `/__yumi-shop-thumbnail/v${THUMBNAIL_VERSION}/${id}.png`;

const urls = new Map<string, string>();
const wanted = new Set<string>();
const listeners = new Set<() => void>();
let running = false;
let paused = false;
let prunedOldVersions = false;

export function cachedThumbnail(id: string): string | undefined {
  return urls.get(id);
}

/** For useSyncExternalStore: any picture landing notifies; each card reads its own. */
export function subscribeToThumbnails(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const thumbnailsPaused = () => paused;

/** Held while the reader is turning Yumi: her frames come first. */
export function pauseThumbnails(pause: boolean) {
  paused = pause;
  if (!pause) kick();
}

function publish(id: string, blob: Blob) {
  urls.set(id, URL.createObjectURL(blob));
  for (const listener of listeners) listener();
}

/** A quiet moment: idle time where the browser offers it, else a short wait. */
function quietMoment() {
  return new Promise<void>(resolve => {
    const wait = () => {
      if (paused) { setTimeout(wait, 200); return; }
      const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (idle) idle(() => resolve(), { timeout: 700 });
      else setTimeout(resolve, 80);
    };
    wait();
  });
}

async function openCache(): Promise<Cache | null> {
  if (typeof caches === "undefined") return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    if (!prunedOldVersions) {
      prunedOldVersions = true;
      const current = `/__yumi-shop-thumbnail/v${THUMBNAIL_VERSION}/`;
      void cache.keys().then(keys => {
        for (const request of keys) {
          if (!new URL(request.url).pathname.startsWith(current)) void cache.delete(request);
        }
      });
    }
    return cache;
  } catch {
    return null;
  }
}

async function drain() {
  const cache = await openCache();
  let drawing: typeof import("@/lib/yumi3d/thumbnails") | null = null;
  let studio: Studio | null = null;
  try {
    while (wanted.size) {
      const [id] = wanted;
      wanted.delete(id);
      if (urls.has(id)) continue;

      // Kept from an earlier visit: no rendering at all.
      const kept = await cache?.match(cacheKey(id)).catch(() => undefined);
      if (kept) {
        publish(id, await kept.blob());
        continue;
      }

      await quietMoment();
      drawing ??= await import("@/lib/yumi3d/thumbnails");
      studio ??= drawing.openStudio();
      if (!studio) { wanted.clear(); return; }
      const blob = await drawing.renderThumbnail(studio, id);
      if (!blob) continue;
      publish(id, blob);
      void cache?.put(cacheKey(id), new Response(blob, { headers: { "Content-Type": "image/png" } })).catch(() => {});
    }
  } finally {
    if (studio) drawing?.closeStudio(studio);
  }
}

function kick() {
  if (running || !wanted.size || paused) return;
  running = true;
  void drain()
    .catch(() => { wanted.clear(); })
    .finally(() => {
      running = false;
      if (wanted.size) kick();
    });
}

/** Ask for a picture of each of these pieces; subscribers hear as each lands. */
export function requestThumbnails(ids: readonly string[]) {
  for (const id of ids) if (!urls.has(id)) wanted.add(id);
  kick();
}
