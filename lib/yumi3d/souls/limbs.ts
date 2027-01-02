import * as THREE from "three";

/* =========================================================
   Its hand (Chi, 2027-01-01: 真的會伸手、轉頭，每種寵物用自己的手)

   A little one is built as it stands, and its soul moves what its builder
   thought of: a knight's arm, a whip, a tail. To hold a paw out to the
   reader, throw both up or lie with them limp, a move (souls/shows.ts) has
   to know which of its parts are a limb. Its builder says so, in one line
   where the parts have names (`asLimb`): a paw, a hoof, a wing, a fin, a
   claw, a tentacle. Where the limb turns is measured from the parts
   themselves the first time it is asked for, so no joint is written down
   twice, and its one-piece skin, whose bones these parts are
   (skin/index.ts), bends with them.

   Nothing is added to the piece and nothing regrouped: a skin made ahead
   knows its animal by its parts, and would silently not be found.
   ========================================================= */

/** `hand` is the one it gives the reader; `far` the other. */
export type LimbName = "hand" | "far" | "hind" | "wing" | "wingFar";
type V3 = readonly [number, number, number];
/** Where it is joined on: at its parts' own origin, or at its highest, rearmost or innermost end. */
type Root = "own" | "top" | "back" | "inner";
export type LimbHow = {
  /** How it turns about its joint when it is all the way out, radians. */
  up: V3;
  /** And what is below its elbow, about that. */
  bend?: V3;
  root?: Root;
};
/** Plain, since a clone() copies it. */
type Mark = LimbHow & { of: LimbName; order: number; rides?: boolean };

/** Says that these parts, from the shoulder down, are a limb; and gives them back, for a list they stand in. */
export function asLimb<T extends THREE.Object3D>(of: LimbName, parts: T | readonly T[], how: LimbHow): readonly T[] {
  const all = (Array.isArray(parts) ? parts : [parts]) as readonly T[];
  all.forEach((part, order) => { part.userData.limb = { ...how, of, order } satisfies Mark; });
  return all;
}
/** What is worn below its elbow goes with it: a band at its wrist. */
export function rides<T extends THREE.Object3D>(of: LimbName, parts: readonly T[]): readonly T[] {
  parts.forEach((part, i) => { part.userData.limb = { up: [0, 0, 0], of, order: 50 + i, rides: true } satisfies Mark; });
  return parts;
}

/* The ways most of them are joined on. An animal facing the reader (+Z) lifts an arm about X; one lying along her ring looks along +X, and lifts it about Z too. */
/** A pair of arms on two legs, each a group at its shoulder. Under a big face they open to their own side (`out`), or a paw held up is over its eyes. */
export function asArms(near: THREE.Object3D, far?: THREE.Object3D, up: V3 = [-1.75, 0, 0], out = -0.16) {
  const inward = (one: THREE.Object3D): V3 => [up[0], up[1], up[2] + Math.sign(one.position.x || 1) * out];
  asLimb("hand", near, { up: inward(near), root: "own" });
  if (far) asLimb("far", far, { up: inward(far), root: "own" });
}
/** A pair of wings or more, each a group at its root: those of one side open together. */
export function asWings(pivots: readonly THREE.Object3D[], open: V3 = [0, -0.4, 0.55]) {
  for (const side of [1, -1]) {
    const own = pivots.filter((one, i) => !one.userData.limb && (Math.sign(one.position.x) || (i ? 1 : -1)) === side);
    if (own.length) asLimb(side > 0 ? "wing" : "wingFar", own, { up: [open[0], open[1] * side, open[2] * side], root: "own" });
  }
}
/** The wings of a bird along her ring, folded to its flanks: the near one is thrown open toward the reader. */
export function foldedPair(near: THREE.Object3D, far: THREE.Object3D) {
  asLimb("wing", near, { up: [-1.05, -0.35, 0.15], root: "own" });
  asLimb("wingFar", far, { up: [1.05, 0.35, 0.15], root: "own" });
}

const toIts = new THREE.Matrix4();
const q = new THREE.Quaternion(), qb = new THREE.Quaternion(), e = new THREE.Euler();

/** Its points, in `frame`'s own frame: some hundreds of them. */
function pointsOf(part: THREE.Object3D, inverse: THREE.Matrix4): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  part.traverse(child => {
    const solid = child as THREE.Mesh;
    if (!solid.isMesh || (solid as THREE.InstancedMesh).isInstancedMesh || solid.name.startsWith("life-")) return;
    const position = solid.geometry.attributes.position;
    if (!position) return;
    toIts.multiplyMatrices(inverse, solid.matrixWorld);
    const step = Math.max(1, Math.floor(position.count / 160));
    for (let i = 0; i < position.count; i += step) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(toIts));
  });
  return points;
}
/** The middle of the eighth of them that come first by `by`. */
function endOf(points: THREE.Vector3[], by: (p: THREE.Vector3) => number): THREE.Vector3 {
  const out = new THREE.Vector3();
  const first = points.map(p => ({ p, n: by(p) })).sort((a, b) => a.n - b.n).slice(0, Math.max(1, Math.round(points.length / 8)));
  for (const { p } of first) out.add(p);
  return out.divideScalar(first.length);
}

type Limb = {
  mark: Mark;
  parts: THREE.Object3D[];
  /** Where it turns, in the frame each part is in: a foot may hang beside the body its leg is in. */
  joints: THREE.Vector3[];
  knees: THREE.Vector3[];
  /** The one that ends it; what it wears comes after. */
  last: THREE.Object3D;
  /** Its end, in its last part's own frame. */
  tip: THREE.Vector3;
  was: Array<{ p: THREE.Vector3; q: THREE.Quaternion }>;
};

/** What of a piece can be held out, and its head. */
export class Limbs {
  private readonly all = new Map<LimbName, Limb>();
  /** What turns when it nods: its skull, where its mouth says it is (companions.ts, Mouth); null for one without. */
  readonly skull: THREE.Object3D | null = null;
  readonly mouth: THREE.Object3D | null = null;
  private readonly skullWas = new THREE.Quaternion();
  private moved = false;

  constructor(body: THREE.Object3D) {
    const found = new Map<LimbName, THREE.Object3D[]>();
    let mouth: THREE.Object3D | null = null, face: THREE.Object3D | null = null;
    body.updateWorldMatrix(true, true);
    body.traverse(child => {
      const mark = child.userData.limb as Mark | undefined;
      if (mark) { const parts = found.get(mark.of) ?? []; parts[mark.order] = child; found.set(mark.of, parts); }
      if (child.userData.speaksFrom) mouth ??= child;
      if (typeof child.userData.closeLook === "number") face ??= child;
    });
    this.mouth = mouth;
    this.skull = face ?? (mouth as THREE.Object3D | null)?.parent ?? null;
    for (const [of, sparse] of found) {
      const parts = sparse.filter(Boolean), own = parts.filter(part => !(part.userData.limb as Mark).rides), parent = own[0]?.parent;
      if (!parent || parts.some(part => !part.parent)) continue;
      const mark = own[0].userData.limb as Mark, inverse = parent.matrixWorld.clone().invert(), end = own[own.length - 1];
      const upper = pointsOf(own[0], inverse), lower = mark.bend && own.length > 1, last = pointsOf(end, inverse);
      if (!upper.length || !last.length) continue;
      const joint = mark.root === "own" ? own[0].position.clone()
        : mark.root === "back" ? endOf(upper, p => p.z)
          : mark.root === "inner" ? endOf(upper, p => Math.abs(p.x))
            : endOf(upper, p => -p.y);
      const knee = lower ? endOf(upper, p => -p.distanceToSquared(joint)) : joint;
      const tip = endOf(last, p => -p.distanceToSquared(joint)).applyMatrix4(parent.matrixWorld).applyMatrix4(toIts.copy(end.matrixWorld).invert());
      const inEach = (p: THREE.Vector3) => parts.map(part => part.parent === parent ? p : part.parent!.worldToLocal(p.clone().applyMatrix4(parent.matrixWorld)));
      this.all.set(of, { mark, parts, joints: inEach(joint), knees: inEach(knee), tip, last: end, was: parts.map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() })) });
    }
  }

  has(of: LimbName) { return this.all.has(of); }
  /** The one it gives: its hand, or a wing. */
  get given(): LimbName | null { return this.all.has("hand") ? "hand" : this.all.has("wing") ? "wing" : null; }

  /** Turned this far out from where its soul left it: put back by `back` before its soul moves it again. */
  turn(amounts: Readonly<Partial<Record<LimbName, number>>>, bends: number, nod: number, look: number, cock: number) {
    for (const [of, one] of this.all) {
      const k = amounts[of] ?? 0;
      one.parts.forEach((part, i) => { one.was[i].p.copy(part.position); one.was[i].q.copy(part.quaternion); });
      if (!k) continue;
      const { up, bend } = one.mark;
      q.setFromEuler(e.set(up[0] * k, up[1] * k, up[2] * k));
      if (bend) qb.setFromEuler(e.set(bend[0] * k * bends, bend[1] * k * bends, bend[2] * k * bends));
      one.parts.forEach((part, i) => {
        if (i && bend) { part.position.sub(one.knees[i]).applyQuaternion(qb).add(one.knees[i]); part.quaternion.premultiply(qb); }
        part.position.sub(one.joints[i]).applyQuaternion(q).add(one.joints[i]);
        part.quaternion.premultiply(q);
      });
    }
    if (this.skull) {
      this.skullWas.copy(this.skull.quaternion);
      if (nod || look || cock) this.skull.quaternion.premultiply(q.setFromEuler(e.set(nod, look, cock, "YXZ")));
    }
    this.moved = true;
  }
  back() {
    if (!this.moved) return;
    this.moved = false;
    for (const one of this.all.values()) one.parts.forEach((part, i) => { part.position.copy(one.was[i].p); part.quaternion.copy(one.was[i].q); });
    if (this.skull) this.skull.quaternion.copy(this.skullWas);
  }
  forget() { this.moved = false; }

  /** Where the end of a limb is now, in the world; false for one it has not got. */
  tipOf(of: LimbName, out: THREE.Vector3): boolean {
    const one = this.all.get(of);
    if (!one) return false;
    one.last.updateWorldMatrix(true, false);
    out.copy(one.tip).applyMatrix4(one.last.matrixWorld);
    return true;
  }
  /** The middle of its head now, in the world, and how big it is there; -1 for one without. */
  headOf(out: THREE.Vector3): number {
    if (!this.skull) return -1;
    this.skull.updateWorldMatrix(true, false);
    out.setFromMatrixPosition(this.skull.matrixWorld);
    const r = typeof this.skull.userData.closeLook === "number" ? this.skull.userData.closeLook as number : this.mouth?.position.length() ?? 0.5;
    return r * this.skull.matrixWorld.getMaxScaleOnAxis();
  }
  mouthAt(out: THREE.Vector3): boolean {
    if (!this.mouth) return false;
    this.mouth.updateWorldMatrix(true, false);
    out.setFromMatrixPosition(this.mouth.matrixWorld);
    return true;
  }
}
