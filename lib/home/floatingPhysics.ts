export type Body = { x: number; y: number; vx: number; vy: number; radius: number };
export type Rect = { left: number; top: number; right: number; bottom: number };
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export function bound(body: Body, width: number, height: number) {
  const r = body.radius + 8;
  const x = clamp(body.x, r, Math.max(r, width - r));
  const y = clamp(body.y, r + 45, Math.max(r + 45, height - r - 28));
  if (x !== body.x) body.vx *= -0.66;
  if (y !== body.y) body.vy *= -0.66;
  body.x = x; body.y = y;
}
export function collide(a: Drifter, b: Drifter, aFixed = false, bFixed = false) {
  /* One on its way somewhere passes over the others. Two that flew to places
     side by side used to hold each other off, half way, for good: on the
     egg's word, and across Yumi (2026-12-30). */
  if (a.flight || b.flight || a.out || b.out) return;
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy), min = a.radius + b.radius + 3;
  if (d >= min || (aFixed && bFixed)) return;
  const nx = d ? dx / d : 1, ny = d ? dy / d : 0;
  const shift = min - d;
  const af = aFixed ? 0 : bFixed ? 1 : 0.5;
  const bf = bFixed ? 0 : aFixed ? 1 : 0.5;
  a.x -= nx * shift * af; a.y -= ny * shift * af;
  b.x += nx * shift * bf; b.y += ny * shift * bf;
  const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (speed > 0) {
    a.vx -= nx * speed * 1.35 * af; a.vy -= ny * speed * 1.35 * af;
    b.vx += nx * speed * 1.35 * bf; b.vy += ny * speed * 1.35 * bf;
  }
}
/**
 * Push the disc out through the nearest rectangle edge; text remains readable.
 * Given the field's size, only through an edge it has room beyond: the egg
 * standing beside Yumi (2026-12-11) is close to the screen's side, and a
 * capsule pushed out that way was pushed straight back by `bound`, and sat on
 * the egg for good.
 */
export function avoid(body: Body, rect: Rect, width?: number, height?: number) {
  const r = body.radius + 9;
  if (body.x < rect.left - r || body.x > rect.right + r || body.y < rect.top - r || body.y > rect.bottom + r) return;
  const distances = [body.x - rect.left + r, rect.right + r - body.x, body.y - rect.top + r, rect.bottom + r - body.y];
  if (width !== undefined && height !== undefined) {
    /* bound()'s own limits, for where each way out would leave it. */
    const room = body.radius + 8;
    const fits = [rect.left - r >= room, rect.right + r <= width - room, rect.top - r >= room + 45, rect.bottom + r <= height - room - 28];
    if (fits.some(Boolean)) fits.forEach((fit, side) => { if (!fit) distances[side] = Infinity; });
  }
  const edge = distances.indexOf(Math.min(...distances));
  if (edge === 0) { body.x = rect.left - r; body.vx = -Math.abs(body.vx) * 0.6; }
  if (edge === 1) { body.x = rect.right + r; body.vx = Math.abs(body.vx) * 0.6; }
  if (edge === 2) { body.y = rect.top - r; body.vy = -Math.abs(body.vy) * 0.6; }
  if (edge === 3) { body.y = rect.bottom + r; body.vy = Math.abs(body.vy) * 0.6; }
}
const covers = (rect: Rect, x: number, y: number, r: number) =>
  x > rect.left - r && x < rect.right + r && y > rect.top - r && y < rect.bottom + r;
/** The nearest place inside the field that is clear of all of them, and of where the `others` are or are going; or null with none. */
export function roomFor(body: Body, rects: readonly Rect[], width: number, height: number, others: readonly Drifter[] = []): { x: number; y: number } | null {
  const r = body.radius + 9, room = body.radius + 8;
  const taken = others.map(one => ({ x: (one.flight ?? one).x, y: (one.flight ?? one).y, r: one.radius + body.radius + 3 }));
  const xs = [body.x, ...rects.flatMap(rect => [rect.left - r, rect.right + r]), ...taken.flatMap(one => [one.x - one.r, one.x + one.r])].filter(x => x >= room && x <= width - room);
  const ys = [body.y, ...rects.flatMap(rect => [rect.top - r, rect.bottom + r]), ...taken.flatMap(one => [one.y - one.r, one.y + one.r])].filter(y => y >= room + 45 && y <= height - room - 28);
  let best: { x: number; y: number } | null = null, least = Infinity;
  for (const x of xs) for (const y of ys) {
    const far = Math.hypot(x - body.x, y - body.y);
    if (far < least && !rects.some(rect => covers(rect, x, y, r)) && !taken.some(one => Math.hypot(one.x - x, one.y - y) < one.r - 0.01)) { best = { x, y }; least = far; }
  }
  return best;
}
/**
 * A capsule that may be on its way somewhere: to where there is room, or home
 * from there. With no room for it at all it is `out`, for that many steps
 * before it is looked for again: not shown, and in nobody's way. One that is
 * pointed at `must` be shown. Its `spot` is where it stands while nothing may
 * move (`settle`).
 */
export type Drifter = Body & { flight?: { x: number; y: number }; displaced?: boolean; out?: number; crowded?: number; must?: boolean; spot?: { x: number; y: number } };
/** How often one that is out looks for room, in steps, and how much more than it needs it asks for: it is not to come and go. */
const LOOK_AGAIN = 40, TO_SPARE = 4;
/** How many steps one may be held on a thing or another capsule before it gives up its place; a flight to where there are others already counts for a quarter of them. */
const PATIENCE = 40;
/** Where one that is out may come back: as near home as there is room to spare. */
function wayBack(body: Drifter, home: { x: number; y: number }, rects: readonly Rect[], width: number, height: number, all: readonly Drifter[]) {
  const at = { ...body, ...home };
  bound(at, width, height);
  return roomFor({ ...at, radius: body.radius + TO_SPARE }, rects, width, height, all.filter(one => one !== body && !one.out));
}
/**
 * One step of keeping off things: out the nearest way, as ever. Where that
 * leaves it on another of them, with no room for it between the two, it flies
 * to the nearest place clear of them all and of the other capsules, and home
 * again once home is clear; with no such place it is out until there is one.
 * True while it flies; `reach` is how much of the way it covers this step, and
 * 0 while something else has hold of it (the star, a tilt, a shake).
 *
 * (2026-12-28: the tip's card stands on the review key. Pushed down out of the
 * key a capsule was in the card, pushed up out of the card it was in the key
 * again, and it lay on the key's words for as long as the card was up.
 * 2026-12-30: the tour's last card takes half of a small screen. Twelve had no
 * room in the other half, and hung on her, on the words and on each other.)
 */
export function keepOff(body: Drifter, rects: readonly Rect[], width: number, height: number, home: { x: number; y: number }, reach: number, all: readonly Drifter[] = []) {
  if (!reach) body.flight = undefined;
  if (body.out) {
    if (!reach || --body.out) return false;
    const place = wayBack(body, home, rects, width, height, all);
    if (place) Object.assign(body, place, { vx: 0, vy: 0, displaced: place.x !== home.x || place.y !== home.y });
    else body.out = LOOK_AGAIN;
    return false;
  }
  if (!body.flight) {
    const from = { ...body };
    for (const rect of rects) avoid(body, rect, width, height);
    bound(body, width, height);
    if (!reach) return false;
    const on = (at: Body, gap: number) => rects.some(rect => covers(rect, at.x, at.y, body.radius + gap));
    const others = all.filter(one => one !== body && !one.out);
    /* Pushed off a thing or another capsule here, step after step, and back
       onto it from the other side. */
    if (on(from, 0) || others.some(one => !one.flight && Math.hypot(one.x - from.x, one.y - from.y) < (one.radius + body.radius) * 0.8)) body.crowded = (body.crowded ?? 0) + 1;
    /* Three pixels, where a thing pushes to nine: she breathes, and what
       stands by her with her, and it is not to leave a place for that. */
    if (on(body, 3) || (body.crowded ?? 0) > PATIENCE) {
      let place = roomFor(from, rects, width, height, others);
      if (place) body.crowded = 0;
      else if (body.must || (body.crowded = (body.crowded ?? 0) + PATIENCE / 4) <= PATIENCE) place = roomFor(from, rects, width, height);
      if (place) { body.x = from.x; body.y = from.y; body.flight = place; body.displaced = true; }
      else if (!body.must) { body.out = LOOK_AGAIN; body.displaced = true; body.crowded = 0; }
    } else if (body.displaced && !on({ ...body, ...home }, 9)) {
      body.flight = home; body.displaced = false;
    }
  }
  if (!body.flight) return false;
  body.x += (body.flight.x - body.x) * reach; body.y += (body.flight.y - body.y) * reach;
  body.vx = 0; body.vy = 0;
  if (Math.hypot(body.flight.x - body.x, body.flight.y - body.y) < 1) {
    body.x = body.flight.x; body.y = body.flight.y; body.flight = undefined;
  }
  return true;
}
/** The most steps of settling, and how much of its way a flight covers in one. */
const SETTLING = 240, SETTLING_REACH = 0.25;
/**
 * Where nothing may be seen to move (less motion, or paused): the same pushes
 * and flights, run out unseen from each capsule's own spot, and it is where
 * they leave it; on its spot again once what was in the way has gone. As long
 * as all of them stand clear, and none is kept from a spot that is free, they
 * are left alone. Until 2026-12-30 each was put where there was room for it
 * alone, and with no push to part them the twelve lay on each other in heaps.
 * `held` is under a finger, and stays.
 */
export function settle(bodies: readonly Drifter[], rects: readonly Rect[], width: number, height: number, held?: Drifter) {
  const free = bodies.filter(body => body !== held);
  const clear = (body: Drifter, { x, y }: { x: number; y: number }, gap: number) => !rects.some(rect => covers(rect, x, y, body.radius + gap))
    && bodies.every(one => one === body || one.out || Math.hypot(one.x - x, one.y - y) >= one.radius + body.radius);
  for (const body of free) body.spot ??= { x: body.x, y: body.y };
  if (free.every(body => body.out ? !wayBack(body, body.spot!, rects, width, height, bodies)
    : clear(body, body, 0) && (body.x === body.spot!.x && body.y === body.spot!.y || !clear(body, body.spot!, 9)))) return;
  for (const body of free) Object.assign(body, body.spot, { flight: undefined, displaced: false, out: 0 });
  for (let step = 0; step < SETTLING; step++) {
    const was = free.map(({ x, y }) => ({ x, y }));
    for (const body of free) keepOff(body, rects, width, height, body.spot!, SETTLING_REACH, bodies);
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) collide(bodies[i], bodies[j], bodies[i] === held, bodies[j] === held);
    if (free.every((body, i) => !body.flight && Math.hypot(body.x - was[i].x, body.y - was[i].y) < 0.05)) break;
  }
  for (const body of free) if (body.flight) Object.assign(body, body.flight, { flight: undefined });
}
/** How fast a capsule leaves a little one, px a second: at its edge, and more the deeper in front of it. */
const EASE_PACE = 14, EASE_DEEP = 42;
/**
 * Eases the disc off an ellipse, a little one's body: out the nearest way at
 * a drift, never at a jump, and up or down where there is no room to the
 * side. True while it is on it.
 */
export function easeOff(body: Body, at: { x: number; y: number; halfWidth: number; halfHeight: number }, dt: number, width: number) {
  const rx = at.halfWidth + body.radius * 0.8, ry = at.halfHeight + body.radius * 0.8;
  const dx = (body.x - at.x) / rx, dy = (body.y - at.y) / ry;
  const deep = 1 - Math.hypot(dx, dy);
  if (deep <= 0) return false;
  const room = body.radius * 2 + 8;
  let nx = dx / rx, ny = dy / ry;
  if ((nx < 0 && at.x - at.halfWidth < room) || (nx > 0 && at.x + at.halfWidth > width - room)) nx = 0;
  const length = Math.hypot(nx, ny);
  // Right in front of its middle: up.
  if (length < 1e-4) { nx = 0; ny = -1; } else { nx /= length; ny /= length; }
  const pace = EASE_PACE + EASE_DEEP * deep, k = 1 - Math.exp(-dt * 3);
  body.vx += (nx * pace - body.vx) * k;
  body.vy += (ny * pace - body.vy) * k;
  return true;
}
export function scatter(body: Body, x: number, y: number, fallbackAngle: number) {
  const dx = body.x - x, dy = body.y - y, d = Math.hypot(dx, dy);
  const nx = d > 1 ? dx / d : Math.cos(fallbackAngle);
  const ny = d > 1 ? dy / d : Math.sin(fallbackAngle);
  body.vx = nx * 145; body.vy = ny * 145;
}
