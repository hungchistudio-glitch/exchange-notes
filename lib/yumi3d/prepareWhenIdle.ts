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
