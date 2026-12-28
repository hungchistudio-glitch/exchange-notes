import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

import { Bones } from "../bones";
import { bakedSkin, type BakedSkin } from "./baked";
import { faceMarksIn, markSkin } from "../realism/faceMarks";
import { colourAt, field, isCoat, joinSweeps, Kind, neckBetween, shapeOf, sweepOf, whole, type Lies, type Shape, type SweepRing } from "./field";
import type { Simplify } from "./simplify";
import { combed, righted, unfold } from "./unfold";
import { countAt, surface } from "./mesher";
import { tendrilOf } from "./tendrils";

const painted = new THREE.Color();

/** Which way fur lies when a part does not say (realism/fur.ts, DEFAULTS.flow), as a unit. */
const FLOW = [0, -1 / Math.hypot(1, 0.4), -0.4 / Math.hypot(1, 0.4)] as const;
/** Kinds whose own `flow` says which way they lie. */
const OWN_FLOW: ReadonlySet<string> = new Set(["plumage", "koi", "night", "dragon", "fleece"]);

/* =========================================================
   One skin for each little one (Chi, 2026-12-13: 我們要專心把寵物質感外觀
   做到最高質感，像是許多關節都沒做好，比如說尾巴沒接好 · 一體成形皮膚 ·
   19 隻一次全做).

   A pet is still built from parts, by its builder, and every part keeps
   its name and its place: the soul turns a head, wags a tail and raises a
   sword arm exactly as before. `fuse`, run once a pet is whole (realise,
   before its fur), takes every part dressed in its coat and makes of them
   one continuous skin (field.ts, mesher.ts): its body, head, ears, limbs
   and tails flow into each other with fillets where they meet, so nothing
   is stuck on and no joint shows a seam or a gap. The parts stay as its
   bones: hidden from every camera and ray (their layers off), but where
   the soul moves them, and the skin is bound to them, each point to the
   parts nearest it, blended across a joint so a neck or a shoulder bends
   rather than creases. A tail's `Tendril` gets a bone for each of its
   rings. The skin's colours are its parts' colours, in its vertices, under
   one material, the coat's: so its fur or its wet skin covers all of it
   (realism/).

   Parts too small for the skin's grid (a toe, a claw's pad) stay as they
   were, on top of it. So do the eyes, nose, mouth, crystal, armour and
   anything that is not coat.

   The skin is worked out once for each build of a pet and kept (by what
   it is made of), so a second picture of it costs nothing.
   ========================================================= */

/** The most a whole piece may draw (realism/'s budget, short of the 20,000 the tests allow). */
const PIECE = 17_800;
/** The skin's own triangles, at least and at most. */
const LEAST = 2_400, MOST = 7_200;
/* A finer skin's most, and how much of it lies under its fur: the fur's hull
   is what is seen, so the skin it hides is drawn in a third as many. */
const MOST_FINE = 9_000, UNDER = 0.34;
/** The most a piece may ever draw, with a little to spare (the tests allow 20,000). */
const HARD = 19_500;
/** What a soul may bring once it starts, beside a bare skin. */
const BROUGHT = 2_600;

type Made = { under?: Uint32Array; positions: Float32Array; normals: Float32Array; colours: Float32Array; flows: Float32Array; sizes: Float32Array; skinIndex: Uint16Array; skinWeight: Float32Array; indices: Uint32Array };
const kept = new Map<string, Made>();
const KEEP = 48;

const trianglesOf = (mesh: THREE.Mesh) => {
  const g = mesh.geometry as THREE.BufferGeometry;
  return ((g.index ? g.index.count : g.getAttribute("position")?.count ?? 0) / 3) * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
};

/* A finer skin (Chi, 2026-12-15: 我要細緻, the fox first). Spread evenly, a
   pet's few thousand triangles gave a tail as many as a face, and a paw came
   out a ball of facets. An animal marked `finerSkin` is drawn out on a grid
   nearly three times as fine and then thinned to the same count where it is
   plain, so what is left is where it curves: its toes, the rims of its ears,
   the corner of its mouth. The thinning (simplify.ts) is only there when skins are
   made ahead; worked out on the spot, it is even, as it was. */
let thinner: Simplify | null = null;
/** Lends what thins a skin to `fuse`, or takes it back (tests/yumiBakedSkins.test.ts). */
export function thinWith(some: Simplify | null) { thinner = some; }
export function finerSkin<T extends THREE.Object3D>(root: T, target?: number): T { root.userData.finerSkin = target ?? true; return root; }
/** How many times more triangles it is drawn out in, before it is thinned. */
const DRAWN_OUT = 8;

let skinOn = true;
/** For the review screen only: build without a skin, to compare (`/pet-skin-review`). */
export function skinning(on: boolean) { skinOn = on; }

/** Whether a part has been taken into a skin (and is a bone now). */
export const fused = (object: THREE.Object3D) => object.userData.fused === true;

/** Every part a camera draws: a fused one, the skin's bone, is not. */
export const drawn = (object: THREE.Object3D) => object.layers.mask !== 0;

function collect(root: THREE.Object3D, visit: (mesh: THREE.Mesh) => void) {
  const walk = (object: THREE.Object3D) => {
    if (object !== root && (object.userData.realisable || object.name.startsWith("life-") || object.name === "fur" || object.name === "skin")) return;
    if (!object.visible) return;
    if (object instanceof THREE.Mesh && !(object instanceof THREE.InstancedMesh) && !(object instanceof THREE.SkinnedMesh) && !fused(object)) visit(object);
    for (const child of object.children) walk(child);
  };
  walk(root);
}

/* Kept beside its root, not in its userData: three's clone() writes userData out whole (tendrils.ts). */
const skins = new WeakMap<THREE.Object3D, THREE.SkinnedMesh>();

/**
 * A copy of a piece whose skins bend with the copy's own bones. A plain
 * clone() keeps each skin bound to the original's parts, so a copy drew its
 * skin wherever the original stood (the evolution studio's mirror).
 */
export function cloneWithSkin<T extends THREE.Object3D>(source: T): T {
  return cloneSkinned(source) as T;
}

/**
 * Makes one skin of a little one's coat. Nothing happens to a piece with
 * fewer than two parts to join. `outside`: the triangles of the rest of the
 * piece it is part of. Returns the skin, or null.
 */
export function fuse(root: THREE.Object3D, outside = 0): THREE.SkinnedMesh | null {
  const already = skins.get(root);
  if (already) return already;
  if (!skinOn || process.env.SKIN_OFF) return null;
  root.updateMatrixWorld(true);
  const order = orderOf(root);
  const parts = partsKey(root, order);
  const ready = bakedSkin(parts);
  if (ready) return putOn(root, ready, [...order.keys()]);
  const home = root.matrixWorld.clone().invert();
  const local = new THREE.Matrix4();

  const bones: THREE.Object3D[] = [];
  const boneOf = new Map<THREE.Object3D, number>();
  const bone = (object: THREE.Object3D) => {
    let i = boneOf.get(object);
    if (i === undefined) { i = bones.length; bones.push(object); boneOf.set(object, i); }
    return i;
  };

  const shapes: Shape[] = [];
  const sources = new Set<THREE.Mesh>();
  // What is its head's (formLife marks the head, closeLook), for a neck where it floats.
  const onHead = new Set<Shape>();
  const isHead = (object: THREE.Object3D) => {
    for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) if (o.userData.closeLook) return true;
    return false;
  };
  // What the rest of the piece draws (the band it hangs from, her ring's frame) is in its budget too.
  let others = outside;
  collect(root, mesh => {
    if (!isCoat(mesh.material)) return;
    local.multiplyMatrices(home, mesh.matrixWorld);
    const tendril = tendrilOf(mesh);
    let sweep = (mesh.userData.sweep ?? mesh.geometry.userData.sweep) as SweepRing[] | undefined;
    // A tube is rooted at its thick end, where its fillet is (a tail at the body, a dragon's coil at its neck).
    if (sweep && !mesh.userData.sweep && sweep.length >= 2 && sweep[0][3] < sweep[sweep.length - 1][3]) sweep = [...sweep].reverse();
    let made: Shape[] = [];
    if (tendril) {
      const { rings, bones: chain } = tendril.rig();
      const ids = chain.map(bone);
      const one = sweepOf(mesh, local, rings, ids, rings.map((_, i) => i / (rings.length - 1)));
      made = one ? [one] : [];
    } else if (sweep && sweep.length >= 2) {
      const one = sweepOf(mesh, local, sweep, [bone(mesh)]);
      made = one ? [one] : [];
    } else {
      const one = shapeOf(mesh, local, bones.length);
      if (one) { bone(mesh); made = [one]; }
    }
    // Its fur lies as it did on the part: the part's own flow, turned into the animal's frame.
    const marks = (mesh.material as THREE.Material).userData.real as { fur?: { flow?: readonly number[] }; skin?: { kind?: string; flow?: readonly number[]; bare?: boolean } } | undefined;
    const flow = marks?.fur?.flow ?? (OWN_FLOW.has(marks?.skin?.kind ?? "") ? marks?.skin?.flow : undefined) ?? FLOW;
    const turned = new THREE.Vector3(flow[0], flow[1], flow[2]).transformDirection(local);
    for (const one of made) if (one.kind !== Kind.Sweep) one.flow = [turned.x, turned.y, turned.z];
    const lies = mesh.userData.lies as Lies | undefined;
    if (lies) for (const one of made) {
      if (lies.way) turned.set(...lies.way).transformDirection(local).toArray(one.flow = [0, 0, 0]);
      if (lies.from) turned.set(...lies.from).applyMatrix4(local).toArray(one.from = [0, 0, 0]);
      if (lies.round && one.kind === Kind.Torus) { const e = local.elements, way = lies.round; one.round = [e[0] * way, e[1] * way, e[2] * way, e[4] * way, e[5] * way, e[6] * way]; if (!lies.way) one.flow = [0, 0, 0]; }
      one.long = lies.long;
      if (lies.apart) one.k = 0;
      if (lies.bald) one.bald = true;
    }
    if (marks?.skin?.bare) for (const one of made) one.bare = true;
    if (mesh.userData.carve) for (const one of made) { one.carve = true; one.k = one.size * 0.2; }
    if (mesh.userData.inCut) for (const one of made) one.inCut = true;
    if (mesh.userData.stain) for (const one of made) one.stain = true;
    // A part scaled to nothing (hidden until its soul grows it) is no skin.
    made = made.filter(one => one.size > 1e-5 && [one.box.min, one.box.max].every(v => Number.isFinite(v.x + v.y + v.z)));
    if (!made.length) return;
    shapes.push(...made);
    if (isHead(mesh)) for (const one of made) onHead.add(one);
    sources.add(mesh);
  });
  if (sources.size < 2) return null;
  const joined = joinSweeps(shapes);
  shapes.length = 0;
  shapes.push(...joined);
  // A head over its body with air between: a neck.
  const heads = shapes.filter(s => onHead.has(s) && s.kind !== Kind.Sweep && !s.carve && !s.stain).sort((a, b) => b.size - a.size);
  const bodies = shapes.filter(s => !onHead.has(s) && !s.carve && !s.stain).sort((a, b) => b.size - a.size);
  if (heads.length && bodies.length) {
    const head = heads[0];
    const centre = head.box.getCenter(new THREE.Vector3());
    // The body part nearest the head, of those at least half its size.
    const big = bodies.filter(b => b.size >= head.size * 0.5);
    const near = (big.length ? big : bodies).reduce((best, b) => (b.box.distanceToPoint(centre) < best.box.distanceToPoint(centre) ? b : best));
    const neck = neckBetween(head, near);
    if (neck) shapes.push(neck);
  }
  // Everything else it may ever draw, hidden or not (the tests count all of it).
  root.traverse(object => { if (object instanceof THREE.Mesh && !sources.has(object) && drawn(object) && object.name !== "fur" && !object.userData.carve) others += trianglesOf(object); });

  // How fine its grid can be: as many triangles as are left over, its fur doubling them.
  const coat = dominant(shapes);
  const furry = !!(coat.userData.real as { fur?: unknown } | undefined)?.fur;
  /* Fur can be taken off again when its soul brings more (realism/, lighten);
     a bare skin cannot, so room is kept for what it brings (bubbles, rain). */
  // (Marked on the animal, wherever in the piece it stands.)
  let finer: true | number | undefined;
  root.traverse(object => { finer ??= object.userData.finerSkin as typeof finer; });
  const thin = finer ? thinner : null;
  const room = Math.min(thin ? MOST_FINE : MOST, furry ? (PIECE - others) / (thin ? 1 + UNDER + 0.04 : 2.15) : (PIECE - others - BROUGHT) / 1.05);
  // Where there is hardly room, never more than the parts it replaces cost.
  let replaced = 0;
  for (const mesh of sources) replaced += trianglesOf(mesh);
  // And never past what the piece may draw once its soul has brought what it brings.
  const cap = HARD - others - (furry ? 0 : BROUGHT);
  const target = Math.min(cap, room >= LEAST ? room : Math.max(room, Math.min(LEAST, Math.max(900, replaced))), typeof finer === "number" ? finer : Infinity);
  if (target < 700) return null;
  const bounds = new THREE.Box3();
  for (const s of shapes) bounds.union(s.box);
  const size = bounds.getSize(new THREE.Vector3());
  const h0 = Math.max(size.x, size.y, size.z) / 16;
  const trial = countAt(shapes, bounds, h0);
  const drawnTo = thin ? target * DRAWN_OUT : target;
  let h = trial > 0 ? h0 * Math.sqrt(trial / drawnTo) : h0;

  // A part thinner than the grid would come out as a lump or not at all: it stays itself.
  const fine = shapes.filter(s => s.stain || s.size >= h * (finer ? 0.66 : 0.9));
  const left = new Set(fine.map(s => s.source));
  if (left.size < 2) return null;
  if (fine.length < shapes.length) {
    for (const s of shapes) if (!left.has(s.source)) { if (!s.carve) others += trianglesOf(s.source); sources.delete(s.source); }
    const again = countAt(fine, bounds, h);
    if (again > drawnTo * 1.08) h *= Math.sqrt(again / drawnTo);
  }

  // A tail's tip finer than the grid would come out ragged: it ends round, as fine as the grid can draw.
  for (const s of fine) if (s.profile && s.kind === Kind.Sweep) for (let i = 3; i < s.profile.length; i += 4) s.profile[i] = Math.max(s.profile[i], h * 0.55);
  let made = make(fine, bounds, h);
  // The count was a guess at a coarser grid: one more try if it came out over.
  if (made.indices.length / 3 > drawnTo * 1.06) made = make(fine, bounds, (h *= Math.sqrt(made.indices.length / 3 / drawnTo) * 1.02));
  if (!made.indices.length) return null;
  if (thin) made = thinned(made, thin, target, furry, bones);
  else if (finer) made = opened(made);

  const skin = dress(root, { ...made, sources: [...sources], coat: coat as THREE.MeshStandardMaterial, bones });
  madeOf.set(skin, {
    parts,
    // A tail's bones are its rings' (Tendril.rig), each a child of its mesh.
    bones: bones.map(one => {
      const at = order.get(one);
      if (at !== undefined) return [at, -1] as const;
      return [order.get(one.parent!)!, tendrilOf(one.parent!)!.bones!.indexOf(one)] as const;
    }),
    sources: [...sources].map(mesh => order.get(mesh)!),
    coat: order.get([...order.keys()].find(one => (one as THREE.Mesh).material === coat)!)!,
  });
  const geometry = skin.geometry as THREE.BufferGeometry;
  // Whatever sits on it (an eye, a nose, a plate) sits in it: a soft shadow where they touch.
  const reach = Math.max(h * 0.9, bounds.getSize(new THREE.Vector3()).length() * 0.022);
  const near = nearness(skin, reach);
  const colours = geometry.getAttribute("color") as THREE.BufferAttribute;
  for (let i = 0; i < near.length; i += 1) {
    if (near[i] >= reach) continue;
    const t = near[i] / reach, shade = 0.58 + 0.42 * t * t * (3 - 2 * t);
    colours.setXYZ(i, colours.getX(i) * shade, colours.getY(i) * shade * 0.985, colours.getZ(i) * shade * 0.97);
  }
  return skin;
}

/** Its folds opened, on points of its own: what `make` gives is kept for the next one built alike. */
function opened(drawnOut: Made): Made {
  const made = { ...drawnOut, positions: drawnOut.positions.slice(), normals: drawnOut.normals.slice(), colours: drawnOut.colours.slice() };
  unfold(made.indices, made.positions, made.normals);
  righted(made.indices, made.positions, made.normals, made.colours);
  return made;
}

/**
 * How much more the turning of a coat matters at each point: where its fur is
 * short (a paw, a muzzle, an ear) its outline is what is seen, and elsewhere
 * the ends of its hairs are (realism/hairs.ts; a paw of fifty points was a
 * black pebble with corners, 2026-12-27). And where a round tail ends
 * (`blunt`): out past it there is only hair, and it was cut flat.
 */
function bareness(made: Made, bones: readonly THREE.Object3D[]): Float32Array {
  const blunt = bones.map(bone => {
    const part = ((bone as THREE.Mesh).isMesh ? bone : bone.parent) as THREE.Mesh | null;
    return !!((part?.material as THREE.Material | undefined)?.userData.real as { fur?: { blunt?: boolean } } | undefined)?.fur?.blunt;
  });
  const { positions, normals, flows, sizes, skinIndex, skinWeight } = made, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 1) { const k = i % 3; lo[k] = Math.min(lo[k], positions[i]); hi[k] = Math.max(hi[k], positions[i]); }
  const whole = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
  return sizes.map((size, i) => {
    const t = Math.min(1, Math.max(0, (size / whole - 0.006) / 0.03)), bare = 1 + 6 * (1 - t * t * (3 - 2 * t));
    let most = i * 4;
    for (let k = i * 4 + 1; k < i * 4 + 4; k += 1) if (skinWeight[k] > skinWeight[most]) most = k;
    if (!blunt[skinIndex[most]]) return bare;
    const x = flows[i * 3], y = flows[i * 3 + 1], z = flows[i * 3 + 2];
    return Math.max(bare, 1 + 6 * Math.max(0, (x * normals[i * 3] + y * normals[i * 3 + 1] + z * normals[i * 3 + 2]) / (Math.hypot(x, y, z) || 1)));
  });
}

/** The same skin in `target` triangles: fewest where it is plain, and the points that are left exactly where they were. */
function thinned(drawnOut: Made, thin: Simplify, target: number, furry: boolean, bones: readonly THREE.Object3D[]): Made {
  const made = opened(drawnOut);
  const matters = furry ? bareness(made, bones) : undefined;
  const few = (corners: Uint32Array, most: number) => thin(corners, made.positions, made.normals, made.colours, Math.floor(most), matters);
  const kept = few(made.indices, target);
  unfold(kept, made.positions, made.normals);
  if (furry) combed(kept, made.positions, made.normals, made.colours);
  // Only the points still used, in the order they are first used.
  const at = new Map<number, number>(), from: number[] = [];
  const renumbered = (corners: Uint32Array) => Uint32Array.from(corners, old => {
    let now = at.get(old);
    if (now === undefined) { now = from.length; from.push(old); at.set(old, now); }
    return now;
  });
  const indices = renumbered(kept);
  const under = furry ? renumbered(few(kept, target * UNDER)) : undefined;
  const pick = <T extends Float32Array | Uint16Array>(all: T, size: number): T => {
    const some = new (all.constructor as new (n: number) => T)(from.length * size);
    from.forEach((at, i) => { for (let k = 0; k < size; k += 1) some[i * size + k] = all[at * size + k]; });
    return some;
  };
  return {
    positions: pick(made.positions, 3), normals: pick(made.normals, 3), colours: pick(made.colours, 3), flows: pick(made.flows, 3),
    sizes: pick(made.sizes, 1), skinIndex: pick(made.skinIndex, 4), skinWeight: pick(made.skinWeight, 4), indices, under,
  };
}

type Dressed = Omit<Made, "indices" | "under"> & { indices: Uint32Array | Uint16Array; under?: Uint32Array | Uint16Array | null; sources: readonly THREE.Mesh[]; coat: THREE.MeshStandardMaterial; bones: readonly THREE.Object3D[] };

/** Puts a skin on the parts it was made of: they are its bones from now on, and drawn no more. */
function dress(root: THREE.Object3D, made: Dressed): THREE.SkinnedMesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(made.positions.slice(), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(made.normals.slice(), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(made.colours.slice(), 3));
  geometry.setAttribute("furFlow", new THREE.BufferAttribute(made.flows.slice(), 3));
  geometry.setAttribute("furSize", new THREE.BufferAttribute(made.sizes.slice(), 1));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(made.skinIndex.slice(), 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(made.skinWeight.slice(), 4));
  geometry.setIndex(new THREE.BufferAttribute(made.indices.slice(), 1));
  // What is drawn of it once its fur is on (realism/fur.ts, furPart); and `from`, the same for all who wear this skin: its hairs are worked out once (realism/hairs.ts).
  geometry.userData = { from: made.positions, ...(made.under ? { whole: geometry.index, under: new THREE.BufferAttribute(made.under.slice(), 1) } : {}) };
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const material = made.coat.clone();
  material.color.set(0xffffff);
  material.map = null;
  material.emissiveMap = null;
  material.vertexColors = true;
  material.userData.coat = false;
  // A face with markings of its own (realism/faceMarks.ts): on the skin, and on the fur that will grow on it.
  root.updateMatrixWorld(true);
  const marks = faceMarksIn(root), kind = material.userData.real as { fur?: object } | undefined;
  if (marks) {
    markSkin(material, marks);
    if (kind?.fur) material.userData.real = { ...kind, fur: { ...kind.fur, marks } };
  }
  material.needsUpdate = true;

  const skin = new THREE.SkinnedMesh(geometry, material);
  skin.name = "skin";
  skin.frustumCulled = false;
  skin.castShadow = made.sources.some(m => m.castShadow);
  skin.receiveShadow = made.sources.some(m => m.receiveShadow);
  root.add(skin);
  root.updateMatrixWorld(true);
  // Its parts are its bones as they are (a skeleton reads only their world matrices).
  skin.bind(new Bones(made.bones as THREE.Bone[]), skin.matrixWorld.clone());
  // Its bounds as it rests: three works them out from every bent point otherwise, the first time it is asked.
  skin.boundingBox = geometry.boundingBox!.clone();
  skin.boundingSphere = geometry.boundingSphere!.clone();
  skin.boundingSphere.radius *= 1.25;
  skins.set(root, skin);
  for (const mesh of made.sources) {
    mesh.userData.fused = true;
    mesh.layers.disableAll();
  }
  // A cut too fine for this skin's grid is simply not made, nor a marking.
  collect(root, mesh => { if (mesh.userData.carve || mesh.userData.stain) mesh.layers.disableAll(); });
  return skin;
}

// -------------------------------------------------- made ahead (baked.ts)

/** Every object of an animal, and its number: the same each time it is built. */
function orderOf(root: THREE.Object3D) {
  const order = new Map<THREE.Object3D, number>();
  root.traverse(object => { order.set(object, order.size); });
  return order;
}

/* A quick look at the parts a skin would be made of: which they are, where
   each is and its colour. The same on every device (no number lies on a
   rounding's edge but by the worst of luck, and then the skin is worked out
   on the spot). */
function partsKey(root: THREE.Object3D, order: ReadonlyMap<THREE.Object3D, number>) {
  const home = root.matrixWorld.clone().invert(), local = new THREE.Matrix4();
  let hash = 0x811c9dc5;
  const take = (n: number) => { hash = Math.imul(hash ^ (n | 0), 0x01000193); hash ^= hash >>> 13; };
  take(order.size);
  collect(root, mesh => {
    if (!isCoat(mesh.material)) return;
    take(order.get(mesh)!);
    take((mesh.geometry as THREE.BufferGeometry).getAttribute("position")?.count ?? 0);
    take((mesh.material as THREE.MeshStandardMaterial).color?.getHex() ?? 0);
    const e = local.multiplyMatrices(home, mesh.matrixWorld).elements;
    for (let i = 0; i < 16; i += 1) if (i % 4 !== 3) take(Math.round(e[i] * 997.13 + 0.217));
  });
  return hash >>> 0;
}

type Origin = Pick<BakedSkin, "parts" | "bones" | "sources" | "coat">;
const madeOf = new WeakMap<THREE.SkinnedMesh, Origin>();

/** A skin just worked out, as it is kept for later: with the shade on it, and where its fur gives way. Null for one put on from a file. */
export function bake(skin: THREE.SkinnedMesh): BakedSkin | null {
  const origin = madeOf.get(skin);
  if (!origin) return null;
  const of = (name: string) => (skin.geometry as THREE.BufferGeometry).getAttribute(name)?.array;
  const { whole: all, under } = skin.geometry.userData as { whole?: THREE.BufferAttribute; under?: THREE.BufferAttribute };
  const indices = (all ?? skin.geometry.index!).array;
  return {
    ...origin,
    positions: of("position") as Float32Array, normals: of("normal") as Float32Array, colours: of("color") as Float32Array,
    flows: of("furFlow") as Float32Array, sizes: of("furSize") as Float32Array,
    skinIndex: of("skinIndex") as Uint16Array, skinWeight: of("skinWeight") as Float32Array,
    indices: Uint16Array.from(indices),
    ...(under ? { under: Uint16Array.from(under.array) } : {}),
    keep: (of("furKeep") as Float32Array | undefined) ?? null,
  };
}

/** Puts on a skin that was made ahead, on the same parts. */
function putOn(root: THREE.Object3D, baked: BakedSkin, all: readonly THREE.Object3D[]): THREE.SkinnedMesh {
  const sources = baked.sources.map(at => all[at] as THREE.Mesh);
  const bones = baked.bones.map(([at, ring]) => (ring < 0 ? all[at] : tendrilOf(all[at])!.rig().bones[ring]));
  const skin = dress(root, { ...baked, sources, bones, coat: (all[baked.coat] as THREE.Mesh).material as THREE.MeshStandardMaterial });
  if (baked.keep) skin.geometry.setAttribute("furKeep", new THREE.BufferAttribute(baked.keep.slice(), 1));
  return skin;
}

/**
 * How near each of the skin's points is to anything else drawn on the
 * animal (out to `reach`; `reach` where nothing is): measured to their
 * triangles, never their boxes, which for a part baked of many (bake())
 * span the whole animal. Read before a fur gives way (realism/) and for the
 * skin's own contact shadows. `passes` says what is not to be counted.
 */
export function nearness(skin: THREE.Mesh, reach: number, passes?: (material: THREE.Material) => boolean): Float32Array {
  const root = skin.parent;
  const geometry = skin.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const out = new Float32Array(position.count).fill(reach);
  if (!root) return out;
  root.updateMatrixWorld(true);
  const into = skin.matrixWorld.clone().invert();
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const span = geometry.boundingBox!.clone().expandByScalar(reach);
  const cell = reach * 2;
  const grid = new Map<string, THREE.Triangle[]>();
  const m = new THREE.Matrix4(), box = new THREE.Box3();
  const add = (t: THREE.Triangle) => {
    box.setFromPoints([t.a, t.b, t.c]).expandByScalar(reach);
    if (!box.intersectsBox(span)) return;
    for (let x = Math.floor(box.min.x / cell); x <= Math.floor(box.max.x / cell); x += 1)
      for (let y = Math.floor(box.min.y / cell); y <= Math.floor(box.max.y / cell); y += 1)
        for (let z = Math.floor(box.min.z / cell); z <= Math.floor(box.max.z / cell); z += 1) {
          const key = `${x},${y},${z}`;
          const list = grid.get(key);
          if (list) list.push(t); else grid.set(key, [t]);
        }
  };
  const walk = (object: THREE.Object3D) => {
    if (object === skin || object.name === "fur" || object.name.startsWith("life-") || !object.visible || object.userData.growsOut) return;
    if (object instanceof THREE.Mesh && drawn(object) && !(object instanceof THREE.InstancedMesh)) {
      const g = object.geometry as THREE.BufferGeometry;
      const material = object.material as THREE.Material;
      // Glass and light cast no shadow on it.
      if (!material.transparent && !(material as THREE.MeshBasicMaterial).isMeshBasicMaterial && !passes?.(material)) {
        if (!g.boundingBox) g.computeBoundingBox();
        m.multiplyMatrices(into, object.matrixWorld);
        if (g.boundingBox && !g.boundingBox.isEmpty() && box.copy(g.boundingBox).applyMatrix4(m).intersectsBox(span)) {
          const at = g.getAttribute("position") as THREE.BufferAttribute;
          const index = g.index;
          const count = index ? index.count : at.count;
          const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(at, index ? index.getX(i) : i).applyMatrix4(m);
          for (let i = 0; i + 2 < count; i += 3) add(new THREE.Triangle(corner(i), corner(i + 1), corner(i + 2)));
        }
      }
    }
    for (const child of object.children) walk(child);
  };
  walk(root);
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    const list = grid.get(`${Math.floor(p.x / cell)},${Math.floor(p.y / cell)},${Math.floor(p.z / cell)}`);
    if (!list) continue;
    let d = reach;
    for (const t of list) {
      d = Math.min(d, t.closestPointToPoint(p, q).distanceTo(p));
      if (d === 0) break;
    }
    out[i] = d;
  }
  return out;
}

/** The coat of the most of its body: what the skin is made of. A real coat (fur, wet skin, scales) before a tail's plain colours. */
function dominant(shapes: readonly Shape[]) {
  const weight = new Map<THREE.Material, number>();
  for (const s of shapes) {
    if (s.carve || s.stain) continue;
    const material = s.source.material as THREE.Material;
    const real = material.userData.real ? 1000 : 1;
    // Its bulk, by its thickness: a long thin tail is not most of an animal.
    weight.set(material, (weight.get(material) ?? 0) + real * s.size ** 3);
  }
  let best: THREE.Material | null = null, most = -1;
  for (const [m, w] of weight) if (w > most) { most = w; best = m; }
  return best as THREE.MeshStandardMaterial;
}

function signature(shapes: readonly Shape[], h: number) {
  const r = (v: number) => Math.round(v * 1e5);
  const parts: number[] = [r(h)];
  for (const s of shapes) {
    parts.push(s.kind, s.carve ? 1 : s.inCut ? 2 : s.stain ? 3 : 0, r(s.k), r(longOf(s)), ...s.bones, ...Array.from(s.a, r), ...Array.from(s.inv, r), ...s.colour.map(r), r(s.unit));
    if (s.profile) parts.push(...Array.from(s.profile, r));
    if (s.flow) parts.push(...s.flow.map(r));
    if (s.from) parts.push(-4, ...s.from.map(r));
    if (s.round) parts.push(-6, ...s.round.map(r));
    if (s.bare) parts.push(-1);
    if (s.bald) parts.push(-5);
    if (s.bares) parts.push(...s.bares.map(v => -2 - v));
  }
  return parts.join(",");
}

/** How long this part's own fur is beside the rest's (realism/fineFur.ts). */
const longOf = (s: Shape) => s.long ?? ((s.source.material as THREE.Material).userData.real as { fur?: { long?: number } } | undefined)?.fur?.long ?? 1;

/** The skin's surface, its colours and how each point is bound. */
function make(shapes: readonly Shape[], bounds: THREE.Box3, h: number): Made {
  const key = signature(shapes, h);
  const old = kept.get(key);
  if (old) { kept.delete(key); kept.set(key, old); return old; }

  const s = surface(shapes, bounds, h);
  const count = s.positions.length / 3;
  const colours = new Float32Array(count * 3);
  const flows = new Float32Array(count * 3);
  // How big the part under each point is: an ear's fur is short, as it was on the ear (realism/fur.ts, furLength).
  const sizes = new Float32Array(count);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const most = s.lists.reduce((n, l) => Math.max(n, l.length), 0);
  const each = new Float64Array(most), alongs = new Float64Array(most);
  const byBone = new Map<number, number>();
  const longs = shapes.map(longOf);
  for (let n = 0; n < count; n += 1) {
    const x = s.positions[n * 3], y = s.positions[n * 3 + 1], z = s.positions[n * 3 + 2];
    const list = s.lists[s.blockOf[n]];
    field(s.program, list, x, y, z, each, alongs);
    // Its parts are measured against the skin as it was before anything was cut from it.
    const d = whole;
    byBone.clear();
    let cr = 0, cg = 0, cb = 0, cw = 0, nearest = -1, fx = 0, fy = 0, fz = 0, sz = 0, bare = 0;
    let cut = 0, wall: Shape | null = null, wallAt = 0, wallI = 0;
    let stained = 0, mark: Shape | null = null;
    for (let i = 0; i < list.length; i += 1) {
      const shape = shapes[list[i]];
      if (shape.stain) {
        // As sharp at its edge as the grid can draw.
        const t = Math.min(1, Math.max(0, 0.5 - each[i] / (h * 1.2)));
        if (t > stained) { stained = t; mark = shape; }
        continue;
      }
      if (shape.carve || shape.inCut) {
        // On the wall of a cut, or on what grows in it, its colour and its fur: to the edge of it, and no further than the grid can draw.
        const t = Math.max(0, 1 - each[i] / (h * 0.75 + shape.k * 0.4)) + (shape.inCut && each[i] < h ? 1 : 0);
        if (t > cut) { cut = t; wall = shape; wallAt = list[i]; wallI = i; }
        continue;
      }
      if (nearest < 0 || each[i] < each[nearest]) nearest = i;
      const over = each[i] - d;
      // Bound to every part it is near, across the fillet where two meet.
      const w = Math.max(0, 1 - over / (shape.k + h)) ** 2;
      if (w > 0) {
        // Along a tube, shared between the bones of the rings either side.
        const span = shape.bones.length - 1, at = Math.min(span, Math.max(0, alongs[i] * span));
        const r0 = Math.min(span, Math.floor(at)), r1 = Math.min(span, r0 + 1), f = at - r0;
        byBone.set(shape.bones[r0], (byBone.get(shape.bones[r0]) ?? 0) + w * (1 - f));
        if (f > 0) byBone.set(shape.bones[r1], (byBone.get(shape.bones[r1]) ?? 0) + w * f);
      }
      // Coloured by the part it is on, a softer edge where they meet.
      const wc = Math.max(0, 1 - over / (h * 0.6 + shape.k * 0.3)) ** 3;
      if (wc > 0) {
        if (shape.paint) {
          // Its stripes as sharp as the skin's points can hold, never blurred ring to ring.
          colourAt(shape.paint, alongs[i], painted);
          cr += wc * painted.r; cg += wc * painted.g; cb += wc * painted.b;
        } else {
          const c = shape.colour, span = c.length / 3 - 1;
          const at = Math.min(span, Math.max(0, alongs[i] * span));
          const c0 = Math.floor(at) * 3, c1 = Math.min(span, Math.floor(at) + 1) * 3, f = at - Math.floor(at);
          cr += wc * (c[c0] + (c[c1] - c[c0]) * f); cg += wc * (c[c0 + 1] + (c[c1 + 1] - c[c0 + 1]) * f); cb += wc * (c[c0 + 2] + (c[c1 + 2] - c[c0 + 2]) * f);
        }
        cw += wc;
        if (shape.bares) { const at = Math.min(1, Math.max(0, alongs[i])) * (shape.bares.length - 1), r0 = Math.floor(at), r1 = Math.min(shape.bares.length - 1, r0 + 1); bare += wc * (shape.bares[r0] + (shape.bares[r1] - shape.bares[r0]) * (at - r0)); }
        else if (shape.bare) bare += wc;
        // Its fur's way: a tube's down it toward its tip, any other part's its own.
        if (shape.kind === Kind.Sweep && shape.profile) {
          const p = shape.profile, rings = p.length / 4 - 1, at = Math.min(rings - 1, Math.max(0, Math.floor(alongs[i] * rings)));
          sz += wc * Math.max(p[at * 4 + 3], p[(at + 1) * 4 + 3]) * longs[list[i]];
          // A neck's fur lies down it, from the head to the body.
          const down = shape.a[0] === 1 ? -1 : 1;
          const tx = p[(at + 1) * 4] - p[at * 4], ty = p[(at + 1) * 4 + 1] - p[at * 4 + 1], tz = p[(at + 1) * 4 + 2] - p[at * 4 + 2];
          const l = Math.hypot(tx, ty, tz) || 1;
          fx += down * wc * tx / l; fy += down * wc * ty / l; fz += down * wc * tz / l;
        } else {
          sz += wc * shape.size * longs[list[i]];
          if (shape.from) { const dx = x - shape.from[0], dy = y - shape.from[1], dz = z - shape.from[2], l = Math.hypot(dx, dy, dz) || 1; fx += wc * dx / l; fy += wc * dy / l; fz += wc * dz / l; }
          else if (shape.round) {
            const e = shape.inv, u = e[0] * x + e[4] * y + e[8] * z + e[12], v = e[1] * x + e[5] * y + e[9] * z + e[13], w = shape.round;
            const dx = w[3] * u - w[0] * v, dy = w[4] * u - w[1] * v, dz = w[5] * u - w[2] * v, l = Math.hypot(dx, dy, dz) || 1;
            const [ox, oy, oz] = shape.flow!;
            fx += wc * (dx / l + ox); fy += wc * (dy / l + oy); fz += wc * (dz / l + oz);
          } else if (shape.flow) { fx += wc * shape.flow[0]; fy += wc * shape.flow[1]; fz += wc * shape.flow[2]; }
        }
      }
    }
    if (nearest < 0) nearest = 0;
    if (cw === 0) {
      const c = shapes[list[nearest]].colour;
      cr = c[0]; cg = c[1]; cb = c[2]; cw = 1;
    }
    colours[n * 3] = cr / cw; colours[n * 3 + 1] = cg / cw; colours[n * 3 + 2] = cb / cw;
    if (mark) for (let k = 0; k < 3; k += 1) colours[n * 3 + k] += (mark.colour[k] - colours[n * 3 + k]) * stained;
    sizes[n] = cw > 0 && sz > 0 ? sz / cw : shapes[list[nearest]].size;
    if (wall) {
      if (cut > 1) cut = wall.inCut ? Math.min(1, cut - 1 + 0.35) : 1;
      const t = cut * cut * (3 - 2 * cut);
      for (let k = 0; k < 3; k += 1) colours[n * 3 + k] += (wall.colour[k] - colours[n * 3 + k]) * t;
      sizes[n] += (wall.size * longs[wallAt] - sizes[n]) * t;
      if (wall.bald) bare += (cw - bare) * t;
      if (wall.inCut && wall.profile) {
        const p = wall.profile, rings = p.length / 4 - 1, at = Math.min(rings - 1, Math.max(0, Math.floor(alongs[wallI] * rings)));
        const way = [0, 1, 2].map(k => p[(at + 1) * 4 + k] - p[at * 4 + k]), l = Math.hypot(way[0], way[1], way[2]) || 1;
        fx = way[0] / l; fy = way[1] / l; fz = way[2] / l;
      }
    }
    // Where its skin is bare, its flow is a quarter as long: the one number more its points need to carry.
    const fl = Math.hypot(fx, fy, fz) / (1 - 0.75 * (cw > 0 ? bare / cw : 0));
    if (fl > 1e-6) { flows[n * 3] = fx / fl; flows[n * 3 + 1] = fy / fl; flows[n * 3 + 2] = fz / fl; }
    else { flows[n * 3] = FLOW[0]; flows[n * 3 + 1] = FLOW[1]; flows[n * 3 + 2] = FLOW[2]; }
    if (!byBone.size) byBone.set(shapes[list[nearest]].bones[0], 1);
    const top = [...byBone].filter(([, w]) => w > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((t, [, w]) => t + w, 0) || 1;
    top.forEach(([b, w], k) => { skinIndex[n * 4 + k] = b; skinWeight[n * 4 + k] = w / sum; });
  }
  shade(s, colours, bounds);
  const done: Made = { positions: s.positions, normals: s.normals, colours, flows, sizes, skinIndex, skinWeight, indices: s.indices };
  kept.set(key, done);
  if (kept.size > KEEP) kept.delete(kept.keys().next().value!);
  return done;
}

/*
 * Soft shade where the skin folds into itself (the neck under a head, a
 * tail's root, between two legs, a paw against a chest), read from the
 * field along each point's normal (how much of the skin is near, out
 * there), and written into its colour: the creases of a real body, which
 * the studio's lights alone never give a smooth skin. Deep in a fold the
 * colour also goes richer and a little warmer, as light does that has
 * passed through skin before it comes out (Chi: 皮膚材質, 次表面般的柔和).
 */
function shade(s: ReturnType<typeof surface>, colours: Float32Array, bounds: THREE.Box3) {
  const reach = bounds.getSize(new THREE.Vector3()).length() * 0.09;
  const steps = [0.12, 0.25, 0.42, 0.65, 1];
  const count = s.positions.length / 3;
  for (let n = 0; n < count; n += 1) {
    const x = s.positions[n * 3], y = s.positions[n * 3 + 1], z = s.positions[n * 3 + 2];
    const nx = s.normals[n * 3], ny = s.normals[n * 3 + 1], nz = s.normals[n * 3 + 2];
    let occ = 0, weights = 0, w = 1;
    for (const step of steps) {
      const t = step * reach;
      const d = s.at(x + nx * t, y + ny * t, z + nz * t);
      occ += w * Math.max(0, Math.min(1, (t - d) / t));
      weights += w;
      w *= 0.72;
    }
    const o = occ / weights;
    const light = 1 - 0.62 * o;
    const r = colours[n * 3], g = colours[n * 3 + 1], b = colours[n * 3 + 2];
    // Richer in the shade: the colour raised to a power above one, its red kept a little.
    const rich = 1 + o * 0.6;
    colours[n * 3] = Math.pow(r, 1 + o * 0.25) * light * (1 + o * 0.08);
    colours[n * 3 + 1] = Math.pow(g, rich) * light;
    colours[n * 3 + 2] = Math.pow(b, rich) * light;
  }
}
