import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { arrange, freeOnRing, RING_ARC, ringHalf, Seat, type Place, type Spot, type Want } from "@/lib/yumi3d/crowd";

/* Chi, 2026-12-13: worn together, her little ones each find a place of their
   own; only when there is no room does one climb onto another; guardians
   stand in a half circle. */

const lying = (degrees: number, long = 0.9): Place => ({ kind: "ring", degrees, min: [-long / 2, -0.05, -0.2], max: [long / 2, 0.45, 0.2] });
const standing: Place = { kind: "beside", min: [-0.45, 0, -0.3], max: [0.45, 1.8, 0.3] };
const guardian: Place = { kind: "behind", min: [-1.2, -1.4, -0.8], max: [1.2, 1.4, 0.8] };
const want = (key: string, place: Place): Want => ({ key, place });

const byKey = (spots: Spot[]) => new Map(spots.map(spot => [spot.key, spot]));
const angleOf = (spot: Spot) => THREE.MathUtils.radToDeg(Math.atan2(spot.at[1], spot.at[0]));

describe("a crowd on her ring", () => {
  it("puts one lone form where it asked to be", () => {
    const [spot] = arrange([want("fox", lying(122))]);
    expect(spot.kind).toBe("ring");
    expect(angleOf(spot)).toBeCloseTo(122, 0);
  });

  it("never lets two forms on the ring overlap, and keeps them on its top", () => {
    const spots = arrange([want("fox", lying(122)), want("fawn", lying(102)), want("panda", lying(96))]);
    const ring = spots.filter(spot => spot.kind === "ring");
    expect(ring.length).toBeGreaterThanOrEqual(2);
    const halves = new Map([["fox", ringHalf(lying(122))], ["fawn", ringHalf(lying(102))], ["panda", ringHalf(lying(96))]]);
    for (const spot of ring) {
      const a = angleOf(spot), half = halves.get(spot.key)!;
      expect(a - half).toBeGreaterThanOrEqual(RING_ARC[0] - 1e-6);
      expect(a + half).toBeLessThanOrEqual(RING_ARC[1] + 1e-6);
      for (const other of ring) {
        if (other === spot) continue;
        expect(Math.abs(a - angleOf(other))).toBeGreaterThanOrEqual(half + halves.get(other.key)! - 1e-6);
      }
    }
  });

  it("keeps clear of a hat on top of her", () => {
    expect(freeOnRing(100, 12, [{ degrees: 100, half: 15 }])).not.toBeNull();
    const at = freeOnRing(100, 12, [{ degrees: 100, half: 15 }])!;
    expect(Math.abs(at - 100)).toBeGreaterThanOrEqual(27);
  });

  it("sends what the ring cannot hold to the ground, lying down", () => {
    const spots = arrange(["a", "b", "c"].map(key => want(key, lying(110, 1.4))));
    expect(spots.some(spot => spot.kind === "ground" && spot.turnZ === 0)).toBe(true);
    expect(spots.every(spot => spot.kind !== "rider")).toBe(true);
  });
});

describe("beside her", () => {
  it("stands the first where the approved sheet had it, and the next on her other side", () => {
    const spots = byKey(arrange([want("knight", standing), want("guard", standing)]));
    expect(spots.get("knight")!.at[0]).toBeCloseTo(-2.3);
    expect(spots.get("guard")!.at[0]).toBeGreaterThan(0);
  });

  it("never stands two in one place", () => {
    const spots = arrange(Array.from({ length: 8 }, (_, i) => want(`k${i}`, standing)));
    const ground = spots.filter(spot => spot.kind === "ground");
    for (const a of ground) for (const b of ground) {
      if (a === b) continue;
      const apart = Math.abs(a.at[0] - b.at[0]) > 0.85 || Math.abs(a.at[2] - b.at[2]) > 0.5;
      expect(apart).toBe(true);
    }
  });

  it("climbs onto the biggest only when there is no room left", () => {
    const spots = arrange(Array.from({ length: 14 }, (_, i) => want(`k${i}`, standing)));
    const riders = spots.filter(spot => spot.kind === "rider");
    expect(riders.length).toBeGreaterThan(0);
    const hosts = new Set(riders.map(rider => rider.host));
    // One on each back before any tower.
    expect(hosts.size).toBe(riders.length);
    for (const rider of riders) expect(rider.scale).toBeLessThan(1);
  });
});

describe("guardians", () => {
  it("stand in a half circle, the first where it always stood, smaller and further back outward", () => {
    const spots = arrange(["g1", "g2", "g3"].map(key => want(key, guardian)));
    expect(spots.map(spot => spot.kind)).toEqual(["behind", "behind", "behind"]);
    expect(spots[0].at).toEqual([-1.05, 0.55, -1.6]);
    expect(Math.sign(spots[1].at[0])).toBe(-Math.sign(spots[2].at[0]));
    expect(spots[1].scale).toBeLessThan(spots[0].scale);
    expect(spots[2].scale).toBeLessThan(spots[1].scale);
    expect(spots[2].at[2]).toBeLessThan(spots[1].at[2]);
  });
});

describe("a seat", () => {
  it("takes a form from where it was built to where it is wanted", () => {
    const wrapper = new THREE.Group();
    const front = new THREE.Group();
    front.position.set(1, 2, 0.04);
    front.rotation.z = 0.4;
    wrapper.add(front);
    const seat = new Seat("fox", front, lying(122));
    seat.group.add(wrapper);
    seat.want({ key: "fox", kind: "ground", at: [-2, -1.95, 0.8], turnZ: 0, turnY: 0, scale: 0.5 }, null);
    seat.group.updateMatrixWorld(true);
    const at = front.getWorldPosition(new THREE.Vector3());
    expect(at.x).toBeCloseTo(-2);
    expect(at.y).toBeCloseTo(-1.95);
    expect(at.z).toBeCloseTo(0.8);
    const turned = new THREE.Euler().setFromQuaternion(front.getWorldQuaternion(new THREE.Quaternion()));
    expect(turned.z).toBeCloseTo(0);
    expect(front.getWorldScale(new THREE.Vector3()).x).toBeCloseTo(0.5);
  });

  it("glides to a new place, and rests exactly there under reduced motion", () => {
    const front = new THREE.Group();
    const seat = new Seat("fox", front, standing);
    seat.group.add(front);
    seat.want({ key: "fox", kind: "ground", at: [0, 0, 0], turnZ: 0, turnY: 0, scale: 1 }, null);
    seat.want({ key: "fox", kind: "ground", at: [2, 0, 0], turnZ: 0, turnY: 0, scale: 1 }, null);
    seat.step(1 / 60, false);
    expect(seat.now.at.x).toBeGreaterThan(0);
    expect(seat.now.at.x).toBeLessThan(2);
    seat.offset.set(0, 0.3, 0);
    seat.step(1 / 60, true);
    expect(seat.now.at.x).toBe(2);
    expect(seat.offset.length()).toBe(0);
  });

  it("carries a rider on its host's back as the host hops", () => {
    const host = new Seat("big", new THREE.Group(), standing);
    const rider = new Seat("small", new THREE.Group(), lying(110));
    host.want({ key: "big", kind: "ground", at: [-2.3, -1.95, 0.8], turnZ: 0, turnY: 0, scale: 1 }, null);
    rider.want({ key: "small", kind: "rider", at: [0, 0, 0], turnZ: 0, turnY: 0, scale: 0.62, host: "big" }, host);
    expect(rider.now.at.y).toBeCloseTo(-1.95 + 1.8 - 1.8 * 0.08);
    host.velocity.y = 2.4;
    host.step(1 / 60, false);
    rider.step(1 / 60, false);
    expect(rider.now.at.y).toBeGreaterThan(-1.95 + 1.8 - 1.8 * 0.08);
  });
});
