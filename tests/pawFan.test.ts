import * as THREE from "three";
import { beforeEach, describe, expect, it } from "vitest";

import { FAN, fanLayout } from "@/components/family/fanLayout";
import { arrange, HOME_SIDE, Seat, type Place } from "@/lib/yumi3d/crowd";
import { GROWS_AT } from "@/lib/shop/growth";
import { growing, NEW_FOR_MS, pawNews } from "@/lib/shop/pawNews";
import { forgetWalks, sendWalking, takeWalk } from "@/lib/shop/walks";

/* Chi, 2026-12-20: the paw key without a frame (無框腳印＋三點), news only
   (平常不提示，有新消息才亮), the corner fan (角落扇形展開), a walk over or
   home (換的時候看牠走過來／回家) and the words to the next form
   (顯示離下次進化還差幾個字). */

const deg = (p: { x: number; y: number }) => THREE.MathUtils.radToDeg(Math.atan2(p.y, p.x));
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("the fan's arcs", () => {
  it("puts her three seats on the outer arc and home on the inner, between straight up and above the key's row", () => {
    const fan = fanLayout(2, 3);
    expect(fan.seats).toHaveLength(3);
    expect(fan.home).toHaveLength(2);
    expect(fan.outer).toBeGreaterThan(fan.inner);
    for (const place of [...fan.seats, ...fan.home]) {
      expect(deg(place)).toBeLessThanOrEqual(FAN.from + 0.5);
      expect(deg(place)).toBeGreaterThanOrEqual(FAN.to - 0.5);
    }
    // Clear of the line on the key's row: the lowest at home stands above it.
    expect(Math.min(...fan.home.map(place => place.y)) - FAN.home / 2).toBeGreaterThan(12);
  });

  it("keeps five at home apart, growing the arc rather than overlapping them", () => {
    const fan = fanLayout(5, 3);
    for (let i = 1; i < fan.home.length; i += 1) expect(apart(fan.home[i], fan.home[i - 1])).toBeGreaterThanOrEqual(FAN.home + 4);
    for (let i = 1; i < fan.seats.length; i += 1) expect(apart(fan.seats[i], fan.seats[i - 1])).toBeGreaterThanOrEqual(FAN.seat + 4);
    // And the seats clear of home.
    for (const seat of fan.seats) for (const home of fan.home) expect(apart(seat, home)).toBeGreaterThanOrEqual((FAN.seat + FAN.home) / 2);
  });

  it("stands one or two at home together about the middle, not at the arc's ends", () => {
    const [one] = fanLayout(1, 3).home;
    expect(deg(one)).toBeCloseTo((FAN.from + FAN.to) / 2, 0);
    const two = fanLayout(2, 3).home;
    expect(Math.abs(deg(two[0]) - deg(two[1]))).toBeLessThan(FAN.from - FAN.to);
  });

  it("draws closer in on a screen too small for it", () => {
    const roomy = fanLayout(5, 3);
    const small = fanLayout(5, 3, { up: 200, right: 400 });
    expect(small.scale).toBeLessThan(1);
    expect(small.outer).toBeLessThan(roomy.outer);
    expect(Math.max(...small.seats.map(place => place.y)) + FAN.seat / 2).toBeLessThanOrEqual(200);
  });
});

describe("the key's news", () => {
  const now = 1_800_000_000_000;
  const since = (when: Record<string, number>) => (id: string) => when[id];

  it("says nothing of those beside her, or at home and long known", () => {
    expect(pawNews(["pal-snail"], [], since({ "pal-snail": now - 30 * 86_400_000 }), 0, now)).toBeNull();
  });

  it("marks one at home ready to evolve before one that came lately", () => {
    const news = pawNews(["pal-snail", "pal-fox"], ["pal-fox"], since({ "pal-snail": now - 1000 }), 0, now);
    expect(news).toEqual({ kind: "ripe", id: "pal-fox" });
  });

  it("marks one that came lately until the fan is opened, and for a week at most", () => {
    const came = since({ "pal-snail": now - 60_000 });
    expect(pawNews(["pal-snail"], [], came, 0, now)).toEqual({ kind: "new", id: "pal-snail" });
    expect(pawNews(["pal-snail"], [], came, now - 1000, now)).toBeNull();
    expect(pawNews(["pal-snail"], [], since({ "pal-snail": now - NEW_FOR_MS - 1 }), 0, now)).toBeNull();
  });
});

describe("words to the next form", () => {
  it("counts to the next form's words, says when it waits to evolve, and when it is as grown as it gets", () => {
    expect(growing(0, 0)).toEqual({ kind: "words", count: GROWS_AT[0] });
    expect(growing(1, 12)).toEqual({ kind: "words", count: GROWS_AT[1] - 12 });
    // It has had its words but has not been tapped to evolve.
    expect(growing(1, GROWS_AT[1])).toEqual({ kind: "ripe" });
    expect(growing(4, 1000)).toEqual({ kind: "grown" });
  });
});

describe("a walk over or home", () => {
  beforeEach(() => forgetWalks());

  it("is taken once, the way it was sent", () => {
    sendWalking("pal-fox", "in");
    expect(takeWalk("pal-fox", "out")).toBe(false);
    sendWalking("pal-fox", "in");
    expect(takeWalk("pal-fox", "in")).toBe(true);
    expect(takeWalk("pal-fox", "in")).toBe(false);
  });

  const standing: Place = { kind: "beside", min: [-0.45, 0, -0.3], max: [0.45, 1.8, 0.3] };
  const lying: Place = { kind: "ring", degrees: 110, min: [-0.45, -0.05, -0.2], max: [0.45, 0.45, 0.2] };
  const seated = (place: Place) => {
    const seat = new Seat("fox", new THREE.Group(), place);
    const [spot] = arrange([{ key: "fox", place }]);
    seat.want(spot, null);
    return seat;
  };
  const walk = (seat: Seat, seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) seat.step(1 / 60, false);
  };

  it("comes in from home, the paw's corner, and stands where it belongs", () => {
    const seat = seated(standing);
    const there = seat.to.at.clone();
    seat.walkIn();
    expect(seat.walking).toBe(true);
    expect(seat.now.at.x).toBeCloseTo(HOME_SIDE.x, 5);
    // On its way, a hop to each step.
    let hop = 0;
    for (let t = 0; t < 0.5; t += 1 / 60) {
      seat.step(1 / 60, false);
      hop = Math.max(hop, seat.group.position.y - seat.now.at.y);
    }
    expect(seat.now.at.x).toBeGreaterThan(HOME_SIDE.x);
    expect(hop).toBeGreaterThan(0.1);
    walk(seat, 4);
    expect(seat.walking).toBe(false);
    expect(seat.now.at.distanceTo(there)).toBeLessThan(1e-6);
  });

  it("walks round in front of her to a place on her far side, not through her", () => {
    const seat = new Seat("fox", new THREE.Group(), standing);
    seat.want({ key: "fox", kind: "ground", at: [4.2, -1.95, -0.9], turnZ: 0, turnY: 0, scale: 1 }, null);
    seat.walkIn();
    let bow = 0;
    while (seat.walking) {
      seat.step(1 / 60, false);
      if (Math.abs(seat.now.at.x) < 1) bow = Math.max(bow, seat.group.position.z - seat.now.at.z);
    }
    expect(bow).toBeGreaterThan(1.5);
  });

  it("drops on to her ring from above rather than walking up her side", () => {
    const seat = seated(lying);
    const there = seat.to.at.clone();
    seat.walkIn();
    expect(seat.now.at.y).toBeGreaterThan(there.y + 3);
    expect(seat.now.at.x).toBeCloseTo(there.x, 5);
    walk(seat, 4);
    expect(seat.walking).toBe(false);
  });

  it("goes back home, down off her ring first", () => {
    const seat = seated(lying);
    seat.walkOut();
    walk(seat, 5);
    expect(seat.walking).toBe(false);
    expect(seat.now.at.x).toBeCloseTo(HOME_SIDE.x, 3);
    expect(seat.now.at.y).toBeLessThan(0);
  });

  it("is simply there under reduced motion", () => {
    const seat = seated(standing);
    const there = seat.to.at.clone();
    seat.walkIn();
    seat.step(1 / 60, true);
    expect(seat.walking).toBe(false);
    expect(seat.now.at.distanceTo(there)).toBeLessThan(1e-6);
  });
});
