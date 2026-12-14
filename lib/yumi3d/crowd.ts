import * as THREE from "three";

import { SHELL_RADIUS, TUBE_RADIUS } from "./anatomy";

/* =========================================================
   A crowd on her (Chi, 2026-12-13: 所有寵物都攜帶在身上時，應該要有互動是
   堆疊或是避免在同一個位置，才不會重疊在一起)

   A grown form says where it would be (forms/crystal.ts): lying along the
   top of her ring, standing beside her, or behind her as a guardian. Each
   kind had one place, so two of a kind were one on top of the other. Here
   every one of them finds a place of its own (Chi's picks):

   - On the ring, along the top, clear of what she wears there (a hat at
     100°, a brow cuff at 68°) and of each other.
   - On the ground, in two lanes going out from her, the left one first
     (where the first one stood on the preview sheet Chi approved), each a
     little further back than the one before.
   - Behind her, guardians in a half circle: the first where it always
     stood, the others to either side, smaller and further back.
   - Only when there is no room left does a small one climb onto a bigger
     one, a rider on its back.

   `arrange` is the arithmetic, and the tests read it. `Seat` puts a form
   there: a group the form's own group is put in, so the soul (souls/soul.ts),
   which puts every part of a piece back as it was built, never undoes it.
   ========================================================= */

export type PlaceKind = "ring" | "beside" | "behind";

/** What a grown form says of itself (forms/crystal.ts marks it on its front). */
export type Place = {
  kind: PlaceKind;
  /** On the ring: where it would lie, in degrees round her from her right. */
  degrees?: number;
  /** Its box as worn, from its own origin: lying along +X (ring) or standing up +Y. */
  min: readonly [number, number, number];
  max: readonly [number, number, number];
};

export type Want = { key: string; place: Place };

/** Somewhere on the ring already taken by something she wears, in degrees. */
export type Taken = { degrees: number; half: number };

export type SpotKind = "ring" | "ground" | "behind" | "rider";

export type Spot = {
  key: string;
  kind: SpotKind;
  /** Where its origin goes, in her frame. */
  at: readonly [number, number, number];
  /** How it is turned there: about Z (round her ring, or lying) and about Y (facing in). */
  turnZ: number;
  turnY: number;
  /** How much smaller than as built: 1 as built. */
  scale: number;
  /** A rider's host. */
  host?: string;
};

const OUTSIDE = SHELL_RADIUS + TUBE_RADIUS;
/** Where a form lying on her ring has its origin, out from her middle. */
export const RING_AT = OUTSIDE - TUBE_RADIUS * 0.12;
/** The top of her ring that can be lain on: past it, a form would hang off her side. */
export const RING_ARC = [46, 146] as const;
/** Her floor, where the first one beside her stood. */
const GROUND_Y = -OUTSIDE + 0.05;
/**
 * The lanes beside her, a row in front and a row further back on each side:
 * where each starts, how far out it may go, and how far back each next one
 * in it stands. Her right is behind the egg that stands there
 * (components/family/EggAtHome.tsx).
 */
const LANES = [
  { from: -2.3, side: -1, z: 0.8, reach: 5.6 },
  { from: 2.6, side: 1, z: -0.9, reach: 5.6 },
  // The back row starts where the front one's first stands out to, so it is not hidden behind it.
  { from: -4.4, side: -1, z: -1.6, reach: 6.4 },
  { from: 4.8, side: 1, z: -2.4, reach: 6.4 },
] as const;
const LANE_GAP = 0.12, LANE_BACK = 0.45;
/** Behind her: the first where it always stood (forms/crystal.ts, BEHIND), then out to either side. */
const BEHIND_ROW: ReadonlyArray<{ at: readonly [number, number, number]; scale: number; turnY: number }> = [
  { at: [-1.05, 0.55, -1.6], scale: 1, turnY: 0 },
  // A guardian is some six of her across: the half circle is wide, and smaller toward its ends.
  { at: [3.5, 0.3, -2.7], scale: 0.72, turnY: -0.35 },
  { at: [-4.8, 0.1, -3.3], scale: 0.6, turnY: 0.42 },
  { at: [6.0, -0.05, -4.0], scale: 0.5, turnY: -0.5 },
  { at: [-7.0, -0.2, -4.6], scale: 0.44, turnY: 0.55 },
  { at: [7.8, -0.3, -5.2], scale: 0.4, turnY: -0.6 },
];
/** A rider is this much of its size as built. */
export const RIDER_SCALE = 0.62;

const deg = THREE.MathUtils.radToDeg, rad = THREE.MathUtils.degToRad;
const length = (p: Place) => p.max[0] - p.min[0];
const height = (p: Place) => p.max[1] - p.min[1];
const bulk = (p: Place) => (p.max[0] - p.min[0]) * (p.max[1] - p.min[1]) * (p.max[2] - p.min[2]);

/** Half the arc a form lying on her ring covers, in degrees, with a little air. */
export const ringHalf = (p: Place) => deg(length(p) / 2 / RING_AT) + 3;

/**
 * A free place on the ring's top for `half`, as near `wanted` as there is, or
 * null. A form built to lie further round (the caterpillar down her left
 * side, at 188°) may keep to where it was built to lie.
 */
export function freeOnRing(wanted: number, half: number, taken: readonly Taken[]): number | null {
  const low = Math.min(RING_ARC[0], wanted - half), high = Math.max(RING_ARC[1], wanted + half);
  const fits = (at: number) => at - half >= low && at + half <= high && taken.every(t => Math.abs(at - t.degrees) >= half + t.half);
  for (let step = 0; step <= high - low; step += 1) {
    for (const at of step ? [wanted + step, wanted - step] : [wanted]) if (fits(at)) return at;
  }
  return null;
}

/**
 * Where each of them goes. `wants` in the order they have their pick (the
 * order she puts things on); `taken`, the ring's places already worn.
 */
export function arrange(wants: readonly Want[], taken: readonly Taken[] = []): Spot[] {
  const spots: Spot[] = [];
  const ring = [...taken];
  const lanes = LANES.map(lane => ({ ...lane, edge: lane.from as number, count: 0 }));
  let behind = 0;
  const homeless: Want[] = [];

  const toGround = (want: Want, lying: boolean): boolean => {
    const w = length(want.place);
    // The emptier lane, the front before the back and the left first when they are even.
    const order = [...lanes].sort((a, b) => a.count - b.count);
    for (const lane of order) {
      const centre = lane.count === 0 ? lane.from : lane.edge + lane.side * (LANE_GAP + w / 2);
      // Its middle on the screen; a long tail may go past the edge.
      if (Math.abs(centre) > lane.reach) continue;
      // Lying along +X, its origin is at its middle; standing, at its feet.
      const x = lying ? centre - (want.place.min[0] + want.place.max[0]) / 2 : centre;
      spots.push({ key: want.key, kind: "ground", at: [x, GROUND_Y + (lying ? 0.04 : 0), lane.z - lane.count * LANE_BACK], turnZ: 0, turnY: lane.side * -0.18 * lane.count, scale: 1 });
      lane.edge = centre + lane.side * (w / 2);
      lane.count += 1;
      return true;
    }
    return false;
  };

  for (const want of wants) {
    const { place } = want;
    if (place.kind === "behind") {
      const row = BEHIND_ROW[Math.min(behind, BEHIND_ROW.length - 1)];
      const past = Math.max(0, behind - (BEHIND_ROW.length - 1));
      spots.push({ key: want.key, kind: "behind", at: [row.at[0] * (1 + past * 0.15), row.at[1], row.at[2] - past * 0.6], turnZ: 0, turnY: row.turnY, scale: row.scale * 0.9 ** past });
      behind += 1;
    } else if (place.kind === "ring") {
      const half = ringHalf(place);
      const at = freeOnRing(place.degrees ?? 110, half, ring);
      if (at !== null) {
        ring.push({ degrees: at, half });
        const a = rad(at);
        spots.push({ key: want.key, kind: "ring", at: [Math.cos(a) * RING_AT, Math.sin(a) * RING_AT, 0.04], turnZ: a - Math.PI / 2, turnY: 0, scale: 1 });
      } else if (!toGround(want, true)) homeless.push(want);
    } else if (!toGround(want, false)) homeless.push(want);
  }

  /* No room left: onto the back of the biggest one that has nobody on it,
     on the ground first (it stands still), then on her ring; with nobody
     free, onto the top of the last rider. */
  for (const want of homeless) {
    const carried = new Set(spots.filter(s => s.host).map(s => s.host));
    const byKey = new Map(wants.map(w => [w.key, w]));
    const hosts = spots
      .filter(s => (s.kind === "ground" || s.kind === "ring") && !carried.has(s.key))
      .sort((a, b) => (a.kind === b.kind ? bulk(byKey.get(b.key)!.place) - bulk(byKey.get(a.key)!.place) : a.kind === "ground" ? -1 : 1));
    const host = hosts[0] ?? [...spots].reverse().find(s => s.kind === "rider" && !carried.has(s.key)) ?? spots.find(s => s.kind !== "behind");
    if (!host) {
      // Nowhere at all (only guardians on): it stands on the ground in front of them.
      spots.push({ key: want.key, kind: "ground", at: [LANES[0].from, GROUND_Y, LANES[0].z], turnZ: 0, turnY: 0, scale: 1 });
      continue;
    }
    spots.push({ key: want.key, kind: "rider", at: [0, 0, 0], turnZ: 0, turnY: 0, scale: RIDER_SCALE, host: host.key });
  }
  return spots;
}

/** Where on a form's back a rider sits, from its origin as worn: the middle of its top. */
export function backOf(p: Place): THREE.Vector3 {
  return new THREE.Vector3((p.min[0] + p.max[0]) / 2, p.max[1] - height(p) * 0.08, (p.min[2] + p.max[2]) / 2 * 0.5);
}

/** Its box, from its own origin, as it is now (no parent, not yet turned). */
export function measure(front: THREE.Object3D): Pick<Place, "min" | "max"> {
  const { x, y, z } = front.position;
  front.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(front);
  if (box.isEmpty()) return { min: [-0.3, 0, -0.2], max: [0.3, 0.5, 0.2] };
  return { min: [box.min.x - x, box.min.y - y, box.min.z - z], max: [box.max.x - x, box.max.y - y, box.max.z - z] };
}

// ------------------------------------------------------------------ seats

const scratch = { m: new THREE.Matrix4(), n: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3() };

/**
 * One form's seat: the group its own group (and so the form, where its
 * builder put it) is in. The seat takes the form from where it was built
 * to where it is wanted: seat = T(to) · R(to) · S(scale) · R(rest)⁻¹ · T(-rest).
 */
export class Seat {
  readonly group = new THREE.Group();
  /** Where it is now, and where it is going: it glides there. */
  readonly now = { at: new THREE.Vector3(), turnZ: 0, turnY: 0, scale: 1 };
  readonly to = { at: new THREE.Vector3(), turnZ: 0, turnY: 0, scale: 1 };
  /** Pushed, hopping, leaning: added to where it is, and springing back. */
  readonly offset = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  /** A rider's sway, about Z and X, as its host moves under it. */
  readonly sway = new THREE.Vector2();
  readonly swayVelocity = new THREE.Vector2();
  host: Seat | null = null;
  kind: SpotKind = "ring";
  private readonly restInverse = new THREE.Matrix4();
  private placed = false;

  constructor(readonly key: string, readonly front: THREE.Object3D, readonly place: Place) {
    this.group.name = "crowd-seat";
    // Where its builder put it (in the group it came in, which is at her origin).
    const rest = new THREE.Matrix4().compose(front.position, new THREE.Quaternion().setFromEuler(front.rotation), new THREE.Vector3(1, 1, 1));
    this.restInverse.copy(rest).invert();
  }

  /** Where it goes now; the first time, it is simply there. */
  want(spot: Spot, host: Seat | null) {
    this.kind = spot.kind;
    this.host = host;
    this.to.at.set(...spot.at);
    this.to.turnZ = spot.turnZ;
    this.to.turnY = spot.turnY;
    this.to.scale = spot.scale;
    if (!this.placed) {
      this.placed = true;
      this.now.at.copy(this.to.at);
      this.now.turnZ = this.to.turnZ;
      this.now.turnY = this.to.turnY;
      this.now.scale = this.to.scale;
      if (host) this.ride(0);
      this.compose();
    }
  }

  /** Its back, where a rider sits, in her frame as it is this frame. */
  back(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(backOf(this.place)).multiplyScalar(this.now.scale)
      .applyEuler(scratch.e.set(0, this.now.turnY, this.now.turnZ, "YZX"))
      .add(this.now.at).add(this.offset);
  }

  /** The turn of what it lies or stands on, for a rider to lie along it. */
  private ride(dt: number) {
    const host = this.host!;
    host.back(this.to.at);
    this.to.turnZ = host.now.turnZ;
    this.to.turnY = host.now.turnY;
    if (!dt) { this.now.at.copy(this.to.at); this.now.turnZ = this.to.turnZ; this.now.turnY = this.to.turnY; }
  }

  /** Per frame: glides on, springs back, and a rider keeps its balance. */
  step(dt: number, still: boolean) {
    if (this.host) {
      const before = scratch.v.copy(this.now.at);
      this.ride(dt);
      // On its host's back, held: no glide, or it would slide off.
      this.now.at.copy(this.to.at);
      this.now.turnZ = this.to.turnZ;
      this.now.turnY = this.to.turnY;
      if (!still && dt > 0) {
        // The ground moves under it; it leans against it and rights itself (a stiff, damped spring).
        const moved = before.sub(this.now.at).divideScalar(Math.max(dt, 1 / 120));
        this.swayVelocity.x += (moved.x * 0.9 - this.sway.x * 90 - this.swayVelocity.x * 9) * dt;
        this.swayVelocity.y += (-moved.y * 0.5 - this.sway.y * 90 - this.swayVelocity.y * 9) * dt;
        this.sway.addScaledVector(this.swayVelocity, dt);
        this.sway.clampScalar(-0.45, 0.45);
      }
    } else {
      const k = still || dt <= 0 ? 1 : 1 - Math.exp(-dt * 4.5);
      this.now.at.lerp(this.to.at, k);
      this.now.turnZ += (this.to.turnZ - this.now.turnZ) * k;
      this.now.turnY += (this.to.turnY - this.now.turnY) * k;
    }
    const k = still || dt <= 0 ? 1 : 1 - Math.exp(-dt * 4.5);
    this.now.scale += (this.to.scale - this.now.scale) * k;
    if (still) { this.offset.set(0, 0, 0); this.velocity.set(0, 0, 0); this.sway.set(0, 0); this.swayVelocity.set(0, 0); }
    else if (dt > 0) {
      // The offset springs home: a hop lands, a push eases back.
      this.velocity.addScaledVector(this.offset, -60 * dt).multiplyScalar(Math.exp(-dt * 7));
      this.offset.addScaledVector(this.velocity, dt);
      if (this.offset.y < 0 && this.kind !== "ring") { this.offset.y = 0; this.velocity.y = Math.max(0, this.velocity.y); }
    }
    this.compose();
  }

  private compose() {
    const { m, n, q, e, v, s } = scratch;
    q.setFromEuler(e.set(this.sway.y, this.now.turnY, this.now.turnZ + this.sway.x, "YZX"));
    m.compose(v.copy(this.now.at).add(this.offset), q, s.setScalar(this.now.scale));
    n.multiplyMatrices(m, this.restInverse);
    n.decompose(this.group.position, this.group.quaternion, this.group.scale);
  }
}
