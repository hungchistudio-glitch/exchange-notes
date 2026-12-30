import { describe, expect, it } from "vitest";
import { avoid, bound, collide, easeOff, keepOff, roomFor, scatter, settle, type Body, type Drifter, type Rect } from "@/lib/home/floatingPhysics";
const body = (x: number, y: number): Body => ({ x, y, vx: 20, vy: 10, radius: 22 });
describe("floating cookie boundaries", () => {
  it("keeps cookies inside a narrow phone after a fast flick", () => {
    const cookie = body(800, -200);
    bound(cookie, 320, 568);
    expect(cookie.x).toBeLessThanOrEqual(290);
    expect(cookie.y).toBeGreaterThanOrEqual(75);
    expect(cookie.vx).toBeLessThan(0);
  });
  it("separates overlapping cookies without moving the finger-held one", () => {
    const held = body(100, 100), free = body(110, 100);
    collide(held, free, true);
    expect(held.x).toBe(100);
    expect(free.x - held.x).toBeGreaterThanOrEqual(47);
  });
  it("moves cookies away from text and safely scatters coincident particles", () => {
    const cookie = body(100, 100);
    avoid(cookie, { left: 80, right: 140, top: 80, bottom: 120 });
    expect(cookie.x < 80 || cookie.y < 80 || cookie.x > 140 || cookie.y > 120).toBe(true);
    scatter(cookie, cookie.x, cookie.y, Math.PI / 2);
    expect(Number.isFinite(cookie.vx + cookie.vy)).toBe(true);
    expect(cookie.vy).toBeCloseTo(145);
  });
  it("leaves something by the screen's side through a side it has room beyond", () => {
    /* The egg beside Yumi, 267–331 of a 375-wide phone (2026-12-11): the
       nearest way out is right, where there is no room for a capsule. */
    const egg = { left: 267, right: 331, top: 330, bottom: 416 };
    const cookie = body(343, 384);
    avoid(cookie, egg, 375, 812);
    bound(cookie, 375, 812);
    const r = cookie.radius;
    const clear = cookie.x + r <= egg.left || cookie.x - r >= egg.right || cookie.y + r <= egg.top || cookie.y - r >= egg.bottom;
    expect(clear).toBe(true);
    /* With no size given it still goes the nearest way, as before. */
    const old = body(343, 384);
    avoid(old, egg);
    expect(old.x).toBeGreaterThan(egg.right);
  });

  /* Chi, 2026-12-28: 字母膠囊擋在寵物前面. */
  it("eases off a little one's face without a jump, and up or down by the screen's side", () => {
    const fawn = { x: 45, y: 310, halfWidth: 42, halfHeight: 84 };
    for (const from of [body(50, 290), body(45, 310), body(30, 350)]) {
      const cookie = { ...from, vx: 0, vy: 0 };
      let fastest = 0, frames = 0;
      while (easeOff(cookie, fawn, 1 / 60, 390) && frames < 60 * 12) {
        cookie.x += cookie.vx / 60; cookie.y += cookie.vy / 60;
        bound(cookie, 390, 844);
        fastest = Math.max(fastest, Math.hypot(cookie.vx, cookie.vy));
        frames += 1;
      }
      expect(frames).toBeLessThan(60 * 8);
      expect(fastest).toBeLessThan(60);
      expect(easeOff(cookie, fawn, 1 / 60, 390)).toBe(false);
    }
  });
  it("leaves a capsule that is clear of them alone", () => {
    const cookie = body(200, 100);
    expect(easeOff(cookie, { x: 45, y: 310, halfWidth: 42, halfHeight: 84 }, 1 / 60, 390)).toBe(false);
    expect(cookie).toEqual(body(200, 100));
  });

  /* 2026-12-28, 390×844: the search field and the review key end at 619, and
     the tip's card begins at 617. */
  const yumi = { left: 123, right: 267, top: 283, bottom: 427 };
  const below = { left: 20, right: 370, top: 448, bottom: 619 };
  const tip = { left: 20, right: 370, top: 617, bottom: 824 };
  const on = (cookie: Body, rect: typeof tip) => cookie.x + 22 > rect.left && cookie.x - 22 < rect.right
    && cookie.y + 22 > rect.top && cookie.y - 22 < rect.bottom;
  const live = (cookie: Drifter, rects: typeof tip[], home: { x: number; y: number }, frames: number, reach = 1 - Math.exp(-7 / 60)) => {
    let furthest = 0;
    for (let frame = 0; frame < frames; frame++) {
      const before = { ...cookie };
      keepOff(cookie, rects, 390, 844, home, reach);
      furthest = Math.max(furthest, Math.hypot(cookie.x - before.x, cookie.y - before.y));
    }
    return furthest;
  };
  it("flies out from between two things that stand one on the other, and home once it can", () => {
    /* Pushed out of each in turn, it used to lie on the key for good. */
    const stuck = body(60, 700);
    for (let frame = 0; frame < 60; frame++) for (const rect of [below, tip, yumi]) avoid(stuck, rect, 390, 844);
    expect(on(stuck, below)).toBe(true);
    for (const y of [560, 600, 640, 700, 800]) for (const x of [40, 195, 350]) {
      const cookie: Drifter = { ...body(x, y), vx: 0, vy: 0 };
      const furthest = live(cookie, [below, tip, yumi], { x, y: 700 }, 90);
      for (const rect of [below, tip, yumi]) expect(on(cookie, rect), `${x},${y}`).toBe(false);
      /* A flight, not a jump. */
      expect(furthest).toBeLessThan(60);
      /* The card is put away. */
      live(cookie, [below, yumi], { x, y: 700 }, 90);
      expect(cookie).toMatchObject({ x, y: 700, displaced: false });
    }
  });
  it("stays where it is sent by a hand", () => {
    const sent: Drifter = { ...body(60, 700), flight: { x: 60, y: 417 } };
    expect(keepOff(sent, [below, tip, yumi], 390, 844, { x: 60, y: 700 }, 0)).toBe(false);
    expect(sent.flight).toBeUndefined();
  });
  /* 2026-12-30, 390×664, the egg beside her with its word over it: two
     capsules sent to places side by side pushed each other off, half way, for
     good, one of them on that word and the other across Yumi. */
  it("lands two that are sent to places side by side, clear of everything and of each other", () => {
    const egg = { left: 277, right: 345, top: 315, bottom: 379 }, word = { left: 288, right: 334, top: 273, bottom: 297 };
    const her = { left: 147, right: 243, top: 259, bottom: 355 }, field = { left: 20, right: 370, top: 395, bottom: 568 };
    const homes = [{ x: 320, y: 365 }, { x: 351, y: 438 }];
    const pair: Drifter[] = [{ ...homes[0], vx: 0, vy: 0, radius: 28 }, { ...homes[1], vx: 0, vy: 0, radius: 24 }];
    const step = (rects: typeof egg[]) => {
      pair.forEach((cookie, i) => keepOff(cookie, rects, 390, 664, homes[i], 1 - Math.exp(-7 / 60), pair));
      collide(pair[0], pair[1]);
    };
    // The word comes in a moment after the egg does.
    for (let frame = 0; frame < 30; frame++) step([egg, her, field]);
    for (let frame = 0; frame < 180; frame++) step([egg, word, her, field]);
    for (const cookie of pair) {
      expect(cookie.flight).toBeUndefined();
      for (const rect of [egg, word, her, field]) {
        const near = { x: Math.max(rect.left, Math.min(rect.right, cookie.x)), y: Math.max(rect.top, Math.min(rect.bottom, cookie.y)) };
        expect(Math.hypot(near.x - cookie.x, near.y - cookie.y)).toBeGreaterThanOrEqual(cookie.radius);
      }
    }
    expect(Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y)).toBeGreaterThanOrEqual(28 + 24);
  });
  it("lets one on its way pass over another that is in it", () => {
    const flying: Drifter = { ...body(110, 100), flight: { x: 60, y: 100 } }, resting: Drifter = body(100, 100);
    collide(flying, resting);
    collide(resting, flying);
    expect([flying.x, resting.x]).toEqual([110, 100]);
    flying.flight = undefined;
    collide(flying, resting);
    expect(flying.x - resting.x).toBeGreaterThanOrEqual(47);
  });
  it("shows none with nowhere to go, until there is somewhere", () => {
    const everywhere = { left: 0, right: 390, top: 0, bottom: 844 }, home = { x: 60, y: 700 };
    expect(roomFor(body(60, 700), [everywhere], 390, 844)).toBeNull();
    const cookie: Drifter = body(60, 700), pointedAt: Drifter = { ...body(60, 700), must: true };
    const steps = (rects: Rect[], many: number) => { for (let step = 0; step < many; step++) for (const one of [cookie, pointedAt]) keepOff(one, rects, 390, 844, home, 0.1); };
    steps([everywhere], 60);
    expect(!!cookie.out).toBe(true);
    // The one the tour points at is there to be pointed at.
    expect(pointedAt.out).toBeUndefined();
    steps([], 60);
    expect(cookie.out).toBeFalsy();
    expect(cookie).toMatchObject(home);
  });
  /* 2026-12-30, 390×664, the tour's last card over the lower half: in the
     upper there is room for some of twelve. They hung on her and on the words
     for as long as it was up. */
  it("keeps as many as there is room for, clear of everything and at rest, and brings the others back", () => {
    const card = { left: 20, right: 370, top: 355, bottom: 644 };
    const rects: Rect[] = [[96, 94, 194, 192], [288, 115, 334, 138], [297, 150, 326, 212], [20, 230, 370, 340], [326, 18, 370, 62]].map(([left, top, right, bottom]) => ({ left, top, right, bottom }));
    const homes = [[74, 209], [320, 212], [62, 352], [320, 365], [265, 153], [55, 551], [339, 564], [176, 193], [351, 438], [35, 442], [312, 289], [129, 590]].map(([x, y]) => ({ x, y }));
    const all: Drifter[] = homes.map((home, i) => ({ ...home, vx: 0, vy: 0, radius: [32, 22, 33, 28, 23, 22, 33, 22, 24, 27, 22, 32][i] }));
    const steps = (things: Rect[], many: number) => {
      for (let step = 0; step < many; step++) {
        all.forEach((one, i) => keepOff(one, things, 390, 664, homes[i], 0.11, all));
        all.forEach((one, i) => all.slice(i + 1).forEach(other => collide(one, other)));
      }
    };
    steps([...rects, card], 900);
    const shown = all.filter(one => !one.out), was = all.map(({ x, y }) => ({ x, y }));
    expect(shown.length).toBeGreaterThanOrEqual(6);
    expect(shown.length).toBeLessThan(12);
    for (const one of shown) {
      expect([...rects, card].some(rect => on(one, rect))).toBe(false);
      // As they are drawn: a radius here is a fifth more than the glass.
      for (const other of shown) if (other !== one) expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThan((one.radius + other.radius) / 1.2);
    }
    steps([...rects, card], 200);
    all.forEach((one, i) => expect(Math.hypot(one.x - was[i].x, one.y - was[i].y)).toBeLessThan(2));
    steps([], 600);
    expect(all.filter(one => one.out)).toEqual([]);
  });
});

/* Less motion, or paused: 390×664 as it stood on 2026-12-30, the greeting, the
   egg and its word, the field and the review key, the foot, the corners, her,
   and two little ones; and twelve capsules on their places. */
describe("capsules where nothing may be seen to move", () => {
  const things: Rect[] = [[28, 86, 362, 143], [277, 315, 345, 379], [288, 273, 334, 297], [20, 395, 370, 568], [133, 592, 257, 620], [141, 624, 249, 641],
    [326, 18, 370, 62], [16, 593, 64, 641], [326, 595, 370, 639], [146, 252, 244, 350], [59, 293, 158, 393], [33, 309, 89, 365]].map(([left, top, right, bottom]) => ({ left, top, right, bottom }));
  const places = [[74, 209], [320, 212], [62, 352], [320, 365], [265, 153], [55, 551], [339, 564], [176, 193], [351, 438], [31, 442], [312, 289], [129, 611]];
  const radii = [32, 22, 33, 28, 23, 22, 33, 22, 24, 27, 22, 32];
  const twelve = (): Drifter[] => places.map(([x, y], i) => ({ x, y, vx: 0, vy: 0, radius: radii[i] }));
  const at = (all: Drifter[]) => all.map(({ x, y }) => [x, y]);
  const heaps = (all: Drifter[]) => all.flatMap((a, i) => all.slice(i + 1).filter(b => Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius)).length;
  const lying = (all: Drifter[], rects: Rect[]) => all.filter(({ x, y, radius }) => rects.some(rect => x > rect.left - radius && x < rect.right + radius && y > rect.top - radius && y < rect.bottom + radius)).length;

  it("are clear of everything and of each other at once, and left alone from then on", () => {
    const all = twelve();
    settle(all, things, 390, 664);
    expect([lying(all, things), heaps(all)]).toEqual([0, 0]);
    const placed = at(all);
    // She breathes: what stands under her is a little lower now.
    settle(all, things.map(rect => ({ ...rect, top: rect.top + 3, bottom: rect.bottom + 3 })), 390, 664);
    settle(all, things, 390, 664);
    expect(at(all)).toEqual(placed);
  });

  it("are on their own spots again once what stood there has gone", () => {
    const all = twelve();
    settle(all, things, 390, 664);
    settle(all, [], 390, 664);
    // As near as the screen's own edges let the large ones.
    all.forEach(({ x, y }, i) => expect(Math.hypot(x - places[i][0], y - places[i][1])).toBeLessThan(16));
  });

  it("do not jump when a pause finds them clear, and leave the one in hand to it", () => {
    const all = twelve();
    settle(all, things, 390, 664);
    for (const one of all) one.spot = undefined;
    const paused = at(all);
    settle(all, things, 390, 664);
    expect(at(all)).toEqual(paused);
    Object.assign(all[0], { x: 195, y: 480 });
    settle(all, things, 390, 664, all[0]);
    expect(all[0]).toMatchObject({ x: 195, y: 480 });
    all[0].spot = { x: 195, y: 480 };
    settle(all, things, 390, 664);
    expect([lying(all, things), heaps(all)]).toEqual([0, 0]);
  });
});
