import { describe, expect, it } from "vitest";
import { avoid, bound, collide, easeOff, keepOff, roomFor, scatter, type Body, type Drifter } from "@/lib/home/floatingPhysics";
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
  it("stays where it is sent by a hand, and goes at once where nothing may move", () => {
    const sent: Drifter = { ...body(60, 700), flight: { x: 60, y: 417 } };
    expect(keepOff(sent, [below, tip, yumi], 390, 844, { x: 60, y: 700 }, 0)).toBe(false);
    expect(sent.flight).toBeUndefined();
    const still: Drifter = { ...body(60, 700), vx: 0, vy: 0 };
    keepOff(still, [below, tip, yumi], 390, 844, { x: 60, y: 700 }, 1);
    expect(still.flight).toBeUndefined();
    expect([below, tip, yumi].some(rect => on(still, rect))).toBe(false);
  });
  it("leaves one with nowhere to go to the push it always had", () => {
    const everywhere = { left: 0, right: 390, top: 0, bottom: 844 };
    expect(roomFor(body(60, 700), [everywhere], 390, 844)).toBeNull();
    const cookie: Drifter = body(60, 700);
    expect(keepOff(cookie, [everywhere], 390, 844, { x: 60, y: 700 }, 0.1)).toBe(false);
    expect(cookie.displaced).toBeUndefined();
  });
});
