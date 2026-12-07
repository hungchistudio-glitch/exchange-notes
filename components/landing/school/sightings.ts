/* =========================================================
   Where some of the school's fish are, for the page's own drawing
   (Chi, 2026-12-06: 藍眼淚的字)

   The fish are swum on the GPU; the title's light (titleLight.ts) lights
   its letters where a fish passes behind them, so it needs to know where
   some are. schoolSim.ts reads a strip of the school back now and then,
   without waiting for it (a few hundred fish, a different strip each
   time: the fish are in no order, so any strip is a fair sample), and
   FishSchool.tsx puts them here in the page's own px.
   ========================================================= */

export type Sightings = {
  /** x, y, speed for each fish (the page's viewport px, px/s), `count` of them. */
  points: Float32Array;
  count: number;
  /** When they were seen (performance.now()). */
  at: number;
};

export const sightings: Sightings = { points: new Float32Array(0), count: 0, at: 0 };

/** Puts fish seen at `at` (x, y, vx, vy per fish, in the sea's px) here, moved by `offset` into the page's. */
export function sight(raw: ArrayLike<number>, fish: number, at: number, offset: { x: number; y: number }) {
  if (sightings.points.length < fish * 3) sightings.points = new Float32Array(fish * 3);
  let n = 0;
  for (let i = 0; i < fish; i += 1) {
    const x = raw[i * 4];
    const y = raw[i * 4 + 1];
    const speed = Math.hypot(raw[i * 4 + 2], raw[i * 4 + 3]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(speed)) continue;
    sightings.points[n * 3] = x - offset.x;
    sightings.points[n * 3 + 1] = y - offset.y;
    sightings.points[n * 3 + 2] = speed;
    n += 1;
  }
  sightings.count = n;
  sightings.at = at;
}

/** Forgets them (the school has gone). */
export function forgetSightings() {
  sightings.count = 0;
  sightings.at = 0;
}
