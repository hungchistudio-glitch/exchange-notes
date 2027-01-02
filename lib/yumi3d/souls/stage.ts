import * as THREE from "three";

import { SHELL_RADIUS, TUBE_RADIUS } from "../anatomy";
import { mix } from "./soul";
import { Limbs } from "./limbs";
import { throughHer, type Show, type ShowPose, type Stance } from "./shows";

/* =========================================================
   Its place while it performs (Chi, 2027-01-01: 鏡頭拉遠到全身，Yumi 讓到一邊)

   Worn, a little one is where there is room for it: behind her shoulder with
   her C across its chest, along the top of her ring at a slant, on a chain.
   For a show (shows.ts) it comes to a place of its own, in front of her and
   to her left, upright and about as tall as she is, whatever it is and
   however it is worn. The camera follows it there, so on the screen it is
   she who steps back and to one side.

   All of it is worked out in her frame and written to the one object the
   piece is (the `front` of a form), after its soul has moved it and taken
   off before it does so again, as moves.ts is. What only holds it up on her,
   a hoop round her ring or a chain, is drawn in meanwhile, and the length of
   its tail that is wound round her (the young foxes) is not left behind.
   ========================================================= */

const OUTSIDE = SHELL_RADIUS + TUBE_RADIUS;
/** What is under it, level with her own foot. */
const FLOOR = -OUTSIDE - 0.02;
/** Where its feet are, and how big it may be there, up and across. */
const SPOT = new THREE.Vector3(-2.15, FLOOR, 2.3);
const TALL = 3.6, WIDE = 4.1;
/** In the flip: small enough to go through the middle of her. */
const THROUGH = 2.0;

/** As the camera and the page's light are told of it, in her frame. */
export type Standing = {
  show: Show;
  /** Seconds into it. */
  s: number;
  /** How far the camera has come for it. */
  on: number;
  face: number;
  her: number;
  hole: number;
  /** The middle of it at rest in its place, and half its size there, across and up. */
  middle: THREE.Vector3;
  half: THREE.Vector2;
  /** Where it really is this moment: its middle, its feet. */
  now: THREE.Vector3;
  foot: THREE.Vector3;
};

const scratch = {
  inverse: new THREE.Matrix4(), toHer: new THREE.Matrix4(), here: new THREE.Matrix4(), back: new THREE.Matrix4(),
  p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), anchor: new THREE.Vector3(), turning: new THREE.Quaternion(),
  e: new THREE.Euler(), origin: new THREE.Vector3(), size: new THREE.Vector3(), v: new THREE.Vector3(), step: { x: 0, y: 0, z: 0 },
};
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/**
 * How it is turned to be on level ground. Most are built so; one that leans
 * out from her side or walks along her brow says which of its groups is its
 * stand and how far round that looks, and the chrysalis, which is built from
 * its stem up, that it hangs (forms/stand.ts).
 */
const ownStand = (part: THREE.Object3D) => {
  let stand: THREE.Object3D | null = null;
  part.traverse(child => { if (!stand && (typeof child.userData.stands === "number" || child.userData.hangs === true)) stand = child; });
  return stand as THREE.Object3D | null;
};
function levelOf(part: THREE.Object3D): THREE.Quaternion {
  const stand = ownStand(part), level = new THREE.Quaternion();
  if (!stand) return level;
  const within = new THREE.Quaternion(), its = stand.getWorldQuaternion(new THREE.Quaternion());
  if (stand !== part) within.copy(part.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(its);
  if (stand.userData.hangs === true) level.setFromAxisAngle(Z, Math.PI);
  else level.setFromAxisAngle(Y, stand.userData.stands as number);
  return level.multiply(within.invert());
}

/** It only holds it on her: a chain and its cords (forms/stand.ts), a hoop round her ring (tubeClamp). */
const holds = (object: THREE.Object3D) => object.userData.holdsUp === true || object.userData.holdsOn === true;

/** Its box as built, in its own frame stood level: its parts, not its lights nor what its life brought. */
function measure(part: THREE.Object3D, level: THREE.Quaternion, brought: readonly THREE.Object3D[]): THREE.Box3 {
  const box = new THREE.Box3(), inverse = new THREE.Matrix4().makeRotationFromQuaternion(level).multiply(part.matrixWorld.clone().invert()), toIts = new THREE.Matrix4(), v = new THREE.Vector3();
  const walk = (object: THREE.Object3D) => {
    if (object.name.startsWith("life-") || holds(object) || brought.includes(object) || object instanceof THREE.Sprite) return;
    const solid = object as THREE.Mesh;
    const position = solid.isMesh && !(solid as THREE.InstancedMesh).isInstancedMesh && !(solid as THREE.SkinnedMesh).isSkinnedMesh ? solid.geometry.attributes.position : null;
    if (position) {
      toIts.multiplyMatrices(inverse, solid.matrixWorld);
      const step = Math.max(1, Math.floor(position.count / 90));
      for (let i = 0; i < position.count; i += step) box.expandByPoint(v.fromBufferAttribute(position, i).applyMatrix4(toIts));
    }
    object.children.forEach(walk);
  };
  walk(part);
  if (box.isEmpty()) box.setFromCenterAndSize(v.set(0, 0, 0), new THREE.Vector3(0.6, 0.6, 0.6));
  return box;
}

export class StageBody {
  readonly limbs: Limbs;
  readonly standing: Standing;
  private readonly size = new THREE.Vector3();
  private readonly level: THREE.Quaternion;
  /** The middle of its foot, in its own frame. */
  private readonly sole = new THREE.Vector3();
  /** Built level: it can be drawn up and squashed. */
  private readonly square: boolean;
  private readonly was = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
  private put = false;
  private readonly holders: Array<{ part: THREE.Object3D; was: THREE.Vector3 }> = [];
  /** The rest of it on her. */
  private readonly wound: THREE.Object3D[] = [];

  readonly stance: Stance;
  /** Its length is across the screen: laid on its side it would stand on its nose, so it goes over on its back. */
  private readonly long: boolean;

  constructor(readonly part: THREE.Object3D, brought: readonly THREE.Object3D[], stance: Stance, roots: readonly THREE.Object3D[] = []) {
    part.updateWorldMatrix(true, true);
    part.traverse(child => { if (holds(child)) this.holders.push({ part: child, was: new THREE.Vector3() }); });
    for (const root of roots) root.traverse(child => { if (child.userData.wound === true) this.wound.push(child); });
    this.level = levelOf(part);
    this.square = Math.hypot(this.level.x, this.level.z) < 0.01;
    const box = measure(part, this.level, brought);
    box.getSize(this.size);
    // One that swims or crawls along is as one along her ring: it lies down on its belly's side, not on its tail.
    let long = false;
    part.traverse(child => { long ||= child.userData.lengthwise === true; });
    this.stance = ownStand(part)?.userData.hangs === true ? "hung" : part.userData.onFeet === true ? "feet" : stance === "feet" && (long || this.size.x > this.size.y * 1.35) ? "lying" : stance;
    this.long = long || this.stance === "lying";
    this.limbs = new Limbs(part);
    const { min, max } = box;
    this.sole.set((min.x + max.x) / 2, min.y, (min.z + max.z) / 2).applyQuaternion(this.level.clone().invert());
    this.standing = { show: "hand", s: 0, on: 0, face: 0, her: 0, hole: 0, middle: new THREE.Vector3(), half: new THREE.Vector2(1, 1), now: new THREE.Vector3(), foot: new THREE.Vector3() };
  }

  /** Where it stands as it rests there, and how many of her units one of its own is. */
  private place(show: Show, s: number, spot: THREE.Vector3): number {
    const { x: w, y: h } = this.size;
    if (show === "flip") {
      const k = THROUGH / Math.max(h, Math.min(w, h * 1.4));
      const { step } = scratch;
      throughHer(s, FLOOR, (h * k) / 2, step);
      spot.set(step.x, step.y - (h * k) / 2, step.z);
      return k;
    }
    const k = Math.min(TALL / h, WIDE / w);
    spot.copy(SPOT);
    // One with nothing under it hangs at her own height.
    if (this.stance === "hung") spot.y = -0.15 - (h * k) / 2;
    return k;
  }

  /** Puts it where the show has it, `weight` of the way from where its soul left it. */
  apply(her: THREE.Object3D, show: Show, s: number, pose: ShowPose, weight: number) {
    const { part, was, size, standing, limbs } = this;
    was.p.copy(part.position); was.q.copy(part.quaternion); was.s.copy(part.scale);
    this.put = true;
    const { inverse, toHer, here, back, p, q, s: scale, anchor, turning, e, origin, v } = scratch;
    const spot = scratch.size;
    limbs.turn({ hand: pose.hand * weight, far: pose.far * weight, hind: pose.hind * weight, wing: pose.wing * weight, wingFar: pose.wingFar * weight }, pose.bends, pose.nod * weight, pose.look * weight, pose.cock * weight);

    part.parent!.updateWorldMatrix(true, false);
    toHer.multiplyMatrices(inverse.copy(her.matrixWorld).invert(), part.parent!.matrixWorld);
    part.updateMatrix();
    here.multiplyMatrices(toHer, part.matrix).decompose(p, q, scale);
    const on = pose.on * weight;
    for (const held of this.holders) { held.was.copy(held.part.scale); held.part.scale.multiplyScalar(Math.max(0.001, 1 - on)); }
    for (const band of this.wound) band.visible = on < 0.25;
    const k0 = scale.x, k1 = this.place(show, s, spot);
    // The middle of its foot, as worn.
    anchor.copy(this.sole);
    const from = v.copy(anchor).multiplyScalar(k0).applyQuaternion(q).add(p);
    const k = k0 * (k1 / k0) ** on;
    q.slerp(this.level, on);
    const foot = standing.foot.copy(from).lerp(spot, on);
    // Over, rather than through, whatever is between.
    foot.y += 0.5 * Math.sin(Math.PI * on) * weight;

    /* Posed: drawn up from its feet, turned about its middle (or its heels),
       and as low or as high as that leaves it on the ground. */
    const H = size.y * k, W = Math.min(size.x * k, H * (this.stance === "lying" ? 3 : 0.75)), D = Math.min(size.z * k, H * 0.8);
    const tall = this.square ? mix(1, pose.tall, weight) : 1, wide = 1 / Math.sqrt(tall);
    const lie = pose.lie * weight, lying = this.long;
    const rx = pose.rx * weight + (lying ? -1.15 * lie : 0), rz = pose.rz * weight + (lying ? 0 : 1.46 * lie), ry = pose.ry * weight;
    turning.setFromEuler(e.set(rx, ry, rz, "YXZ"));
    const middle = standing.now.copy(foot);
    middle.y += (H * tall) / 2;
    const heel = pose.heel;
    pivotAt.copy(foot);
    pivotAt.y += mix((H * tall) / 2, 0, heel);
    origin.copy(anchor).multiply(v.set(-k * wide, -k * tall, -k * wide)).applyQuaternion(q).add(foot).sub(pivotAt).applyQuaternion(turning).add(pivotAt);
    middle.sub(pivotAt).applyQuaternion(turning).add(pivotAt);
    const sunk = this.stance === "hung" || lie <= 0 ? 0 : mix(0, (lying ? Math.abs(Math.sin(rx)) * D + Math.abs(Math.cos(rx)) * H : Math.abs(Math.sin(rz)) * W + Math.abs(Math.cos(rz)) * H) / 2 - H / 2, lie);
    v.set(pose.x * H * weight, pose.y * H * weight + sunk, pose.z * H * weight);
    origin.add(v);
    middle.add(v);

    here.compose(origin, q.premultiply(turning), scale.set(k * wide, k * tall, k * wide));
    back.copy(toHer).invert().multiply(here).decompose(part.position, part.quaternion, part.scale);

    standing.show = show;
    standing.s = s;
    standing.on = pose.on * weight;
    standing.face = pose.face * weight;
    standing.her = pose.her * weight;
    standing.hole = pose.hole * weight;
    // Lying, it is as wide as it was tall.
    standing.half.set(mix(size.x, this.stance === "feet" ? Math.max(size.x, size.y * 1.04) : size.x, lie) * k1 / 2, (size.y * k1) / 2);
    // Where the camera looks: where it will rest there, wherever a leap has it now.
    standing.middle.copy(spot);
    standing.middle.y += (size.y * k1) / 2;
    if (lie && this.stance === "feet") standing.middle.y -= lie * (size.y * k1 - W * (k1 / k)) * 0.36;
  }

  /** As its soul left it. `still`: put back as built meanwhile, and nothing of it is left to take off. */
  undo(still: boolean) {
    if (!this.put) return;
    this.put = false;
    for (const held of this.holders) held.part.scale.copy(held.was);
    for (const band of this.wound) band.visible = true;
    if (still) { this.limbs.forget(); return; }
    this.limbs.back();
    this.part.position.copy(this.was.p); this.part.quaternion.copy(this.was.q); this.part.scale.copy(this.was.s);
  }
}
const pivotAt = new THREE.Vector3();
