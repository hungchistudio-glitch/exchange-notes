import type { YumiOutfit } from "@/lib/shop/catalog";
import { openKept } from "./realism/kept";

/* =========================================================
   Making a Yumi before anyone scrolls to her

   Building a scene is the heaviest thing the landing page does: a WebGL
   context, three.js's programs, her materials. Done when she came within a
   screen or so of view, it landed in the middle of the reader's scroll and
   froze it (measured 2026-10-16: 70–100ms at full speed on a 2018 Mac, three
   to four times that on a throttled phone profile, at the film and again at
   the showcase).

   So the landing page's Yumis are made in the quiet after the page has
   loaded, while the reader is still on the hero, one at a time: two at once
   would be the same freeze, twice as long. Each task resolves when its scene
   is ready (or has failed), and only then does the next one start. A task
   whose component has gone away before its turn is skipped.

   The loader (YumiLoading) stands in her place until each one is ready, so
   a reader who scrolls faster than this still sees the ring, never a gap.
   ========================================================= */

let queue: Promise<void> = Promise.resolve();
let loaded: Promise<void> | null = null;

/*
 * Held while something on screen must not miss a frame (the news page's
 * wind, components/discover/NewsWind.tsx; measured 2026-11-28): making the
 * refresh key's Yumi in the middle of the gust front froze its canvas for
 * 93ms, and her first frame for 45ms more. Work that can wait, waits.
 */
let holds = 0;
let waiting: Array<() => void> = [];

/** Holds heavy work (making a Yumi) until released; it lets go by itself after `maxMs`. */
export function holdIdleWork(maxMs = 6000): () => void {
  holds += 1;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    window.clearTimeout(timer);
    holds -= 1;
    if (holds > 0) return;
    const ready = waiting;
    waiting = [];
    ready.forEach((resume) => resume());
  };
  const timer = window.setTimeout(release, maxMs);
  return release;
}

/** Whether something holds heavy work right now. */
export function idleWorkHeld(): boolean {
  return holds > 0;
}

/** Resolves at once, or when the last hold is released. */
export function whenQuiet(): Promise<void> {
  return holds === 0 ? Promise.resolve() : new Promise<void>((resolve) => { waiting.push(resolve); });
}

/** A task of its own: the page may draw, and answer a finger, before it. */
export function nextTask(): Promise<void> {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => { channel.port1.close(); resolve(); };
    channel.port2.postMessage(null);
  });
}

/**
 * Her scene's code, with a frame for the page between its arriving and what
 * is built with it: the two in one go were one long stop (2026-12-11).
 */
export async function loadYumiScene(): Promise<typeof import("./scene")> {
  const made = await import("./scene");
  await nextTask();
  return made;
}

/** Her scene made and compiled, before the frame that first draws it; null where there is no WebGL. */
export async function makeYumiScene(canvas: HTMLCanvasElement, options: import("./scene").YumiSceneOptions, wanted: () => boolean) {
  const { createYumiScene } = await loadYumiScene();
  const handle = wanted() ? createYumiScene(canvas, options) : null;
  await handle?.ready?.();
  return handle;
}

/**
 * Yumi for a home: her scene, and her photo where the phone draws no 3D
 * (Chi, 2026-12-29: 放 Yumi 的照片; lib/home/stillYumi.ts, fetched only then).
 * Fails when neither can be had. A browser without WebGL 2 is not sent her
 * scene's code, which is a hundred times the photo's.
 */
export async function makeHomeYumi(canvas: HTMLCanvasElement, options: import("./scene").YumiSceneOptions, look: import("@/lib/home/stillYumi").StillLook, wanted: () => boolean) {
  const drawn = "WebGL2RenderingContext" in window ? await makeYumiScene(canvas, options, wanted).catch(() => null) : null;
  if (drawn || !wanted()) return drawn;
  const { createStillYumi } = await import("@/lib/home/stillYumi");
  return createStillYumi(canvas, options, look);
}

/* =========================================================
   What a home will want for what she wears, sent for at once

   Chi, 2026-12-19: 程式一次載完. A home used to fetch its code in turns:
   her scene's code when it mounted, the souls of what she wears once she was
   dressed (scene.ts asks for them only then), what two friends do together
   after that, and the little ones' notes, close-up and egg
   (components/family/HomeFamily) once her first frame was drawn. Each turn
   waited on the one before it, a round trip apiece, which on a phone's weak
   signal is most of a second each.

   So the homes ask for all of it the moment they know what she wears, beside
   the scene's own code: each home's `loadFamily`, and this. Nothing here is
   built or drawn: what is sent for only arrives, and scene.ts and the family
   still decide when to use it. Every fetch is the same one they make
   themselves, so it is made once. It lives in this file because the homes
   already load it: a file of its own was one more in Home's first load
   (tests/routeImportWeight.test.ts).
   ========================================================= */

export function sendAheadFor(outfit: YumiOutfit): void {
  const ids = Object.values(outfit).filter((id): id is string => typeof id === "string" && id.length > 0);
  if (!ids.length) return;
  // What they are covered with is read from this device, or painted off the page meanwhile (realism/elsewhere.ts).
  void openKept();
  void import("./realism/woollens").then(({ picturesFor }) => { void picturesFor(ids); }).catch(() => {});
  void Promise.all([import("./souls/registry"), import("./souls/friends")])
    .then(([registry, friends]) => {
      void registry.loadSouls(ids);
      const pairs = friends.friendsAmong(ids);
      if (pairs.length) void registry.loadTogether(pairs.flatMap(pair => ("who" in pair && pair.who ? [pair.who] : [])));
    })
    .catch(() => {});
}

function pageLoaded() {
  loaded ??=
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise<void>(resolve =>
          window.addEventListener("load", () => resolve(), { once: true }),
        );
  return loaded;
}

function idle(timeout: number) {
  return new Promise<void>(resolve => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => resolve(), { timeout });
    } else {
      window.setTimeout(resolve, 0);
    }
  });
}

/**
 * Queues `task` to run after the page has loaded and the browser is idle,
 * after every task queued before it has settled. Returns a cancel function;
 * a cancelled task that has not started yet never runs.
 */
export function prepareWhenIdle(task: () => Promise<unknown>): () => void {
  let cancelled = false;
  queue = queue
    .then(pageLoaded)
    .then(() => idle(2000))
    .then(whenQuiet)
    .then(() => (cancelled ? undefined : task()))
    .then(
      () => undefined,
      () => undefined,
    );
  return () => {
    cancelled = true;
  };
}

/* =========================================================
   Something laid over the whole screen (Chi, 2026-12-19: 打開蛋時的動畫有點卡)

   The reveal of a piece or of who hatched is a night over the whole screen,
   blurred behind: drawn on behind it, the home's Yumi cost every frame what
   the reveal's own creature needed, and the blur had to be worked out again
   each time she moved. Such a layer marks itself with `data-covers-all`
   once it has faded in, and both homes go on stepping her without drawing
   her until it goes, so she is exactly where she would have been. Here, in
   a module both homes already load, so it adds nothing to Home's graph.
   ========================================================= */

export const COVERS_ALL = "data-covers-all";

/** Whether a layer covers the whole screen now. */
export const coveredWhole = () => typeof document !== "undefined" && document.querySelector(`[${COVERS_ALL}]`) !== null;

/* =========================================================
   Thirty frames a second at rest (Chi, 2026-12-20: 靜止時每秒畫 30 張)

   Both homes drew Yumi and her floor at every frame the screen showed, all
   the time: with three little ones on, a phone gave a quarter of its main
   thread to a figure that was only breathing. While nothing is going on
   (nobody has touched the page for a moment, she is not held, flicked or
   flying, and none of her little ones is performing: scene.ts, `resting`)
   they now draw every other frame. So they do while she is being dressed,
   when what is made for her needs the time (2026-12-28). Her breath, a blink
   and the slow cruise look the same at thirty; a touch brings sixty back on
   the next frame. Here rather than in a file of its own because both homes
   already load this one (tests/routeImportWeight.test.ts holds Home's
   static graph under its ceiling).
   ========================================================= */

/** What counts as someone at the page. Listened for on the window, in the capture phase. */
export const RESTLESS_EVENTS = ["pointerdown", "pointermove", "touchstart", "wheel", "scroll", "keydown"] as const;

/** For this long after the last of them, every frame is drawn. */
export const RESTLESS_FOR_MS = 1200;

/**
 * A frame closer than this to the last one drawn is skipped while she rests:
 * every other frame at sixty a second, every fourth at 120. A little under
 * a thirtieth of a second, so that frame timestamps' jitter never skips two.
 */
export const RESTING_FRAME_MS = 1000 / 30 - 4;

/*
 * One beat for every loop that rests (2026-12-20). Yumi's and the letter
 * capsules' each drew every other frame, but not always on the same ones,
 * and then the screen changed on every frame all the same. Every frame
 * callback of one frame is given the same time, so the first to ask in a
 * frame decides it for all of them: they draw together, and the frames
 * between change nothing at all.
 */
let beatAt = -1;
let beatOn = false;
let beatLast = -Infinity;
let beats = 0;

/** Whether a loop at rest draws on the frame stamped `now`: thirty a second, or with `every` 2 fifteen. */
export function onRestingBeat(now: number, every = 1): boolean {
  if (now !== beatAt) {
    beatAt = now;
    beatOn = now - beatLast >= RESTING_FRAME_MS;
    if (beatOn) {
      beatLast = now;
      beats += 1;
    }
  }
  return beatOn && beats % every === 0;
}
