/* =========================================================
   Where the locked word's panel goes (Chi, 2026-12-01: 準星連線＋側邊資訊框)

   A line of light from the card the lock-on is on to a small panel beside
   it. Worked out for every frame as she turns, so it is numbers only: what
   writes it to the page is components/vocabulary/WordSculpture.tsx.
   ========================================================= */

type Size = { width: number; height: number };

/** The least room between the panel and the edge of the stage; how far it stands from the lock, and how near it may come where it is tight. */
const EDGE = 10;
const GAP = 26;
const TIGHT = 12;

/**
 * `lock` is the locked card on the stage (its middle and its long side);
 * `stage` is what can be seen of the stage, not what a sheet or a keyboard
 * covers. Beside the card, on the side with more room; where there is none
 * on either (a phone, the card in the middle), below or above it; and null
 * where there is no room at all, rather than over the word it is about.
 */
export function placeCallout(lock: { x: number; y: number; size: number }, stage: Size, panel: Size) {
  const ring = lock.size / 2 + 8;
  const left = lock.x - ring - GAP - EDGE;
  const right = stage.width - lock.x - ring - GAP - EDGE;
  const line = (points: ReadonlyArray<readonly [number, number]>) => `M ${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")}`;

  if (Math.max(left, right) >= panel.width) {
    // Out at an angle, then level in.
    const way = right >= left ? 1 : -1;
    const x = way > 0 ? lock.x + ring + GAP : lock.x - ring - GAP - panel.width;
    // Its top a little under the lock's line, clear of the tag above it.
    const y = Math.min(stage.height - panel.height - EDGE, Math.max(EDGE, lock.y - 16));
    const from = [lock.x + way * ring, lock.y] as const;
    const edge = [way > 0 ? x : x + panel.width, Math.min(y + panel.height - 14, Math.max(y + 14, lock.y))] as const;
    return { x, y, from, path: line([from, [from[0] + (edge[0] - from[0]) * 0.45, edge[1]], edge]) };
  }

  const over = lock.y - ring - panel.height - EDGE;
  const under = stage.height - lock.y - ring - panel.height - EDGE;
  if (Math.max(over, under) < TIGHT) return null;
  const above = over >= GAP && lock.y > stage.height / 2 ? true : under < Math.min(GAP, over);
  const x = Math.min(stage.width - panel.width - EDGE, Math.max(EDGE, lock.x - panel.width / 2));
  const y = above ? lock.y - ring - Math.min(GAP, over) - panel.height : lock.y + ring + Math.min(GAP, under);
  const from = [lock.x, lock.y + (above ? -ring : ring)] as const;
  const edge = [Math.min(x + panel.width - 18, Math.max(x + 18, lock.x)), above ? y + panel.height : y] as const;
  return { x, y, from, path: line([from, [edge[0], (from[1] + edge[1]) / 2], edge]) };
}
