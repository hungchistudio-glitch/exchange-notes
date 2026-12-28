/* =========================================================
   Something made a step at a time: a coat, a cloth, a whole piece (dress,
   outfit.ts). It `yield`s every few milliseconds, for whoever has frames to
   draw in between; and a promise where what comes next is being worked out off
   the page (elsewhere.ts).

   Who makes it says which way. `runOut` has no frame to draw and is done when
   it returns: everything is worked out where it stands. `unhurried` takes as
   many tasks as it needs, and waits.

   No three.js in here, and nothing of elsewhere.ts: its worker uses this too.
   ========================================================= */

/** What a making stops at: nothing at all, for whoever has a frame to draw; or something being worked out elsewhere, which there is no going on without until it has settled. */
export type Making<T> = Generator<undefined | Promise<void>, T, void>;

let waits = false;

/** Whether whoever drives this comes back only once what it stopped at has settled. */
export const waitedFor = () => waits;

/** Takes a making a step on, for somebody who does. */
export function patiently<T>(step: () => T): T {
  const was = waits;
  waits = true;
  try { return step(); } finally { waits = was; }
}

/** A making gone through to its end where it stands, by somebody who has no frame to draw in between. */
export function runOut<T>(making: Generator<unknown, T, void>): T {
  for (;;) {
    const step = making.next();
    if (step.done) return step.value;
  }
}

/** How long one may hold the page at a time. */
const SLICE_MS = 6;

/**
 * A making gone through a slice at a time, with a `rest` between two of them,
 * by somebody who can wait for it. Undefined where it was left off, because
 * whoever wanted it does no longer (`live`): what it had made is its own to
 * put away.
 */
export async function unhurried<T>(making: Making<T>, rest: () => Promise<unknown>, live: () => boolean = () => true): Promise<T | undefined> {
  for (let until = performance.now() + SLICE_MS; ; until = performance.now() + SLICE_MS) {
    let step = patiently(() => making.next());
    while (!step.done && !step.value && performance.now() < until) step = patiently(() => making.next());
    if (step.done) return step.value;
    await (step.value ?? rest());
    if (!live()) { making.return(undefined as never); return undefined; }
  }
}
