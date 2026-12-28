import * as THREE from "three";

import { shapes } from "../shapes";
import { furLength, furPart, furredCost, hairsThrough, KEEP, partSize, type FurOptions, type Keep } from "./fur";
import { balling, HAIRS, lightPet } from "./light";
import { runOut, type Making } from "./making";
import { skinMaterial, type SkinOptions } from "./skin";
import type { TuftKind } from "./tuftPictures";
import { layTufts } from "./tufts";
import { spinning } from "./yarn";
import { drawn, finerSkin, fuse, nearness } from "../skin";

/* =========================================================
   Real surfaces for Yumi's little ones (Chi, 2026-12-12: 每個寵物的臉及身
   體的質感應該要更真實，參考真實質感). Chi chose 擬真材質＋可愛比例: the
   shapes and proportions stay as they are and only the surfaces turn real,
   on all four kinds (fur; skin and scales; eyes, noses and mouths;
   feathers, carapace and shells), on all nineteen and every form. The
   crystal and the platinum stay the jewels they are.

   A builder says what a material is by marking it (`real`), and `realise`,
   run once on a piece when it is whole, does the rest inside whatever was
   built alive (`alive`, companions.ts, marks it `realisable`): a coat
   marked fur gets its shells (fur.ts), a material marked skin its kind of
   skin (skin.ts: scales, wet skin, pads, nose leather, eyes, feathers,
   carapace, shell). Marking the shared material helpers (`furred`, the
   forms' `coat`, the animal's eyes and nose) is what reaches every pet at
   once; a pet that wants its fur longer, curlier or lying another way marks
   its own, and a pet whose coat is not fur says what it is in COATS.
   ========================================================= */

export type Real = { fur?: FurOptions; skin?: SkinOptions };

/* What each little one's coat is, where it is not fur: its shared coat
   helpers (`furred`, `coat`, wet or dry) are taken for this instead. Every
   form of it too. */
const COATS: Record<string, SkinOptions> = {
  "hatch-dragon": { kind: "scales" },
  "hatch-axolotl": { kind: "wet" },
  "pal-hermit-crab": { kind: "chitin" },
  "pal-goldfish": { kind: "scales", scale: 0.018, depth: 0.4 },
  "pal-firefly-jar": { kind: "chitin" },
  "hatch-phoenix": { kind: "feather", flow: [0, -1, -0.3] },
  "hatch-star-whale": { kind: "wet", scale: 0.12 },
  "hatch-parrot": { kind: "feather", flow: [0, -1, -0.3] },
};

/** Says what a material is made of. */
export function real<T extends THREE.Material>(material: T, what: Real): T {
  material.userData.real = { ...(material.userData.real as Real | undefined), ...what };
  return material;
}

/**
 * A length of its body wound round her (a fox worn as a scarf; Chi, 2026-12-27:
 * 所有毛髮): it was a smooth ring of plastic beside its own furry head. One
 * skin of its own, in so many triangles, about Z; no hair on the side that
 * lies on her; and its light is still its animal's (light.ts).
 */
export function wound<T extends THREE.Object3D>(band: T, triangles: number): T { band.userData.wound = true; return finerSkin(realisable(band), triangles); }

const realOf = (material: THREE.Material | THREE.Material[]) => (Array.isArray(material) ? undefined : (material.userData.real as Real | undefined));

/* A part smaller than this share of the whole animal is left smooth: a toe
   or a claw's fur would be finer than a pixel and cost as much as a head's. */
const SMALLEST = 0.07;

/* A piece and its fur stay under this many triangles, short of the 20,000 a
   piece may have. The biggest parts are furred first; where the budget runs
   out, the smaller ones stay smooth. What a soul brings (rain, a sun, tufts
   of wool) is only there once it comes to life, so `lighten` counts again
   then and takes the fur off the smallest parts until it fits. */
const BUDGET = 19_400;

/* Instanced motes are counted at their most (rain falling, snow): a soul shows
   more of them as the weather turns. */
const trianglesOf = (mesh: THREE.Mesh) => {
  const g = mesh.geometry as THREE.BufferGeometry;
  return ((g.index ? g.index.count : g.getAttribute("position").count) / 3) * (mesh instanceof THREE.InstancedMesh ? mesh.instanceMatrix.count : 1);
};

/** Marks a little one as made of real surfaces (`alive`, companions.ts): `realise` works only inside it. */
export const realisable = <T extends THREE.Object3D>(object: T): T => { object.userData.realisable = true; return object; };

/**
 * Makes a piece's surfaces real, once, when it is whole: put on her (the
 * outfit rig, after it has grown and before it comes to life), on its card
 * and in its picture (`buildThumbnailObject`). Whole, so that the budget
 * counts every part of it, a form placed on her ring included.
 */
export function realise(roots: THREE.Object3D | readonly THREE.Object3D[], id?: string) {
  runOut(making(roots, id));
}

/** The same, for somebody who has frames to draw in between, and can wait (elsewhere.ts). */
export function* making(roots: THREE.Object3D | readonly THREE.Object3D[], id?: string): Making<void> {
  yield* realising(roots, id);
  yield* spinning(roots instanceof THREE.Object3D ? [roots] : roots);
}

/** Its fur, its feathers and its skins; what is knitted or felted comes after (yarn.ts), once a piece's still parts are drawn together. */
export function* realising(roots: THREE.Object3D | readonly THREE.Object3D[], id?: string): Making<void> {
  const list: readonly THREE.Object3D[] = roots instanceof THREE.Object3D ? [roots] : roots;
  const fresh = list.filter(root => !root.userData.realised);
  if (!fresh.length) return;
  for (const root of fresh) { root.userData.realised = true; root.updateMatrixWorld(true); }
  const alive = new Set<THREE.Object3D>();
  const inside = (object: THREE.Object3D) => { for (let o = object.parent; o; o = o.parent) if (alive.has(o)) return true; return false; };
  for (const root of fresh) root.traverse((object: THREE.Object3D) => { if (object.userData.realisable && !inside(object)) alive.add(object); });
  if (!alive.size) return;
  // One skin of its coat first (skin/; Chi, 2026-12-13: 一體成形皮膚): its fur is grown on that.
  {
    let whole = 0;
    for (const root of fresh) root.traverse(child => { if (child instanceof THREE.Mesh && drawn(child)) whole += trianglesOf(child); });
    for (const animal of alive) {
      let own = 0;
      animal.traverse(child => { if (child instanceof THREE.Mesh && drawn(child)) own += trianglesOf(child); });
      fuse(animal, whole - own);
    }
  }

  const seen = new Set<THREE.BufferGeometry>(), shared = new Set<THREE.BufferGeometry>();
  let total = 0;
  for (const root of fresh) root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh) || child.name.startsWith("life-") || !drawn(child)) return;
    if (seen.has(child.geometry)) shared.add(child.geometry);
    seen.add(child.geometry);
    total += trianglesOf(child);
  });

  // Each furred part, by how big it is beside the whole animal.
  const furred: Array<{ part: THREE.Mesh; fur: FurOptions; share: number; unit: number }> = [];
  const local = new THREE.Matrix4(), scale = new THREE.Vector3(), box = new THREE.Box3();
  const skins: Array<{ part: THREE.Mesh; skin: SkinOptions; home: THREE.Object3D }> = [];
  const radii = new Map<THREE.Object3D, number>();
  for (const animal of alive) {
    const home = animal.matrixWorld.clone().invert();
    const whole = new THREE.Box3();
    const mine: Array<{ part: THREE.Mesh; fur: FurOptions; size: number; scale: number }> = [];
    animal.traverse(child => {
      if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh || child.name.startsWith("life-") || child.name === "fur" || !child.visible || !drawn(child)) return;
      const geometry = child.geometry as THREE.BufferGeometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      local.multiplyMatrices(home, child.matrixWorld);
      if (geometry.boundingBox) whole.union(box.copy(geometry.boundingBox).applyMatrix4(local));
      const marks = realOf(child.material);
      if (!marks || !(child.material instanceof THREE.MeshStandardMaterial)) return;
      const coat = (marks.fur || marks.skin?.kind === "wet") && id ? COATS[id] : undefined;
      const skin = coat ?? marks.skin;
      if (skin) { skins.push({ part: child, skin, home: animal }); return; }
      const fur = marks.fur;
      if (!fur || child.children.some(c => c.name === "fur")) return;
      local.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
      mine.push({ part: child, fur, size: partSize(child) * Math.max(scale.x, scale.y, scale.z), scale: Math.max(scale.x, scale.y, scale.z) });
    });
    const radius = whole.isEmpty() ? 1 : whole.getSize(new THREE.Vector3()).length() / 2;
    radii.set(animal, radius);
    for (const one of mine) if (one.size >= radius * SMALLEST) furred.push({ part: one.part, fur: one.fur, share: one.size / radius, unit: radius / one.scale });
  }

  // Skins cost no triangles: every one is made, measured by the animal it is on.
  for (const { part, skin, home } of skins) {
    rested(part.geometry);
    local.multiplyMatrices(home.matrixWorld.clone().invert(), part.matrixWorld).decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
    const unit = (radii.get(home) ?? 1) / Math.max(scale.x, scale.y, scale.z), material = part.material as THREE.MeshStandardMaterial;
    skinMaterial(material, unit, skin);
    // A fleece is locks laid on it (tufts.ts), over deep plain wool.
    if (skin.kind === "fleece" && part instanceof THREE.SkinnedMesh) {
      const { uSkinCell, uSkinUnit, uSkinPupil, uSkinTint, uSkinGlow } = material.userData.skin as Record<string, { value: number }> & { uSkinPupil: { value: THREE.Vector2 }; uSkinTint: { value: THREE.Color }; uSkinGlow: { value: THREE.Color } };
      const size = Math.min(uSkinCell.value * 0.72, uSkinUnit.value * 0.066);
      // As far from what sits on it as one is wide.
      bareUnder(part, size, true, 0, size * 1.1);
      if (yield* layTufts(part, { kind: "wool", size, tint: uSkinTint.value, glow: uSkinGlow.value.clone().multiplyScalar(uSkinPupil.value.y), lit: material.emissiveIntensity })) uSkinPupil.value.x = 0;
    }
    // A bird's coat is feathers, each lying over the next one's root, over its down.
    if (skin.kind === "plumage" && part instanceof THREE.SkinnedMesh) {
      const { uSkinCell, uSkinDepth, uSkinPupil, uSkinTint, uSkinGlow } = material.userData.skin as Record<string, { value: number }> & { uSkinPupil: { value: THREE.Vector2 }; uSkinTint: { value: THREE.Color }; uSkinGlow: { value: THREE.Color } };
      const size = uSkinCell.value * 0.68;
      // The smallest by its eyes and its beak, and none over them. (Its long feathers grow out from among them.)
      bareUnder(part, size, true, size * 0.36, size * 4, material => realOf(material)?.skin?.kind === "vane");
      if (yield* layTufts(part, { kind: "feather", size, tint: uSkinTint.value, glow: uSkinGlow.value, lit: material.emissiveIntensity, ways: uSkinPupil.value, cells: skin.pointed ? [4, 4] : [0, 4] })) uSkinDepth.value = 0;
    }
  }

  // The biggest first, coarser under their fur, as far as the budget goes.
  const chosen: typeof furred = [];
  for (const one of furred.sort((a, b) => b.share - a.share)) {
    const before = trianglesOf(one.part), was = one.part.geometry;
    if (!shared.has(was)) coarser(one.part);
    const after = furredCost(one.part.geometry);
    if (total - before + after > BUDGET) {
      if (one.part.geometry !== was) { one.part.geometry.dispose(); one.part.geometry = was; }
      continue;
    }
    if (one.part.geometry !== was) was.dispose();
    total += after - before;
    chosen.push(one);
  }
  // Every part's features first, then the hulls, so that no hull is taken for a feature.
  const keeps = chosen.map(({ part, fur, unit }) => keepsOf(part, furLength(unit, partSize(part), fur), fur.fine));
  for (const [i, { part, fur, share, unit }] of chosen.entries()) {
    rested(part.geometry);
    const hull = furPart(part, unit, fur, keeps[i]);
    hull.userData.share = share;
    yield* hairsThrough(part, hull, fur);
  }
  // What its light is told of its shape (light.ts) is worked out once too.
  yield* balling(fresh);
}

/* Where each point is as built, for the shaders: a tail its soul bends then
   keeps its strands and scales where they grew. */
function rested(geometry: THREE.BufferGeometry) {
  if (geometry.getAttribute("realRest")) return;
  const rest = geometry.getAttribute("position").clone() as THREE.BufferAttribute;
  rest.setUsage(THREE.StaticDrawUsage);
  geometry.setAttribute("realRest", rest);
}

/** What a soul brings comes after its piece is made real: this makes it so at once. `unit` is how big it is, as a radius. */
export function realNow<T extends THREE.Object3D>(object: T, unit: number): T {
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh) || !(child.material instanceof THREE.MeshStandardMaterial)) return;
    const skin = realOf(child.material)?.skin;
    if (!skin) return;
    rested(child.geometry);
    skinMaterial(child.material, unit, skin);
  });
  return object;
}

/** How big one tuft of a small animal's coat is (half of it), beside the animal; and its skin's triangles, worked out on the spot or made ahead. */
const SMALL_TUFT = { fur: 0.1, feather: 0.066, wool: 0.1 } satisfies Record<TuftKind, number>, SMALL_SKIN = 2600;
const NONE = new THREE.Color(0x000000);

/**
 * A coat for each small animal a soul has brought (Chi, 2026-12-27:
 * 帽子裡的小動物; a chipmunk under a cap, a gull on a scarf). They come after
 * their piece was made real, and until then were bare balls: a head, a muzzle,
 * two ears. Each is made one skin, as the bigger ones are (skin/), and tufts
 * of fur or feathers are laid on that (tufts.ts), so it is drawn in fewer goes
 * than it was; and it has a light of its own (light.ts). `yield`s as it goes.
 */
export function* coating(brought: readonly THREE.Object3D[]): Making<void> {
  const coated: THREE.Object3D[] = [];
  for (const root of brought) {
    if (root.userData.realised) continue;
    let parts = 0, kind = "fur" as TuftKind, shaggy = 1, ways: THREE.Vector2 | undefined, planes: THREE.Plane[] | null = null;
    root.traverse(child => {
      if (child instanceof THREE.Mesh && realOf(child.material)?.fur) { parts += 1; planes ??= (child.material as THREE.Material).clippingPlanes; }
      kind = (child.userData.tufts as TuftKind | undefined) ?? kind;
      shaggy = (child.userData.shaggy as number | undefined) ?? shaggy;
      ways = (child.userData.ways as THREE.Vector2 | undefined) ?? ways;
    });
    if (parts < 2) continue;
    root.userData.realised = true;
    /* It waits out of sight, and what is out of sight is no part of a skin. So it is
       in sight for as long as one is worked out, and never while the page has a frame:
       a bare one stood there for a dozen of them. */
    const { visible } = root;
    const inSight = <T>(work: () => T): T => { root.visible = true; try { return work(); } finally { root.visible = visible; } };
    const skin = inSight(() => fuse(finerSkin(root, SMALL_SKIN)));
    if (!skin) continue;
    const g = skin.geometry as THREE.BufferGeometry, size = g.boundingSphere!.radius * SMALL_TUFT[kind] * shaggy;
    yield;
    inSight(() => bareUnder(skin, size, true, size * 0.2, size * 1.7));
    yield;
    // The skin under it is in its shade.
    const tufts = yield* layTufts(skin, { kind, size, tint: NONE, glow: NONE, lit: 0, ways, ...(kind === "feather" ? { cells: [0, 4] as const } : {}) });
    if (tufts) (skin.material as THREE.MeshStandardMaterial).color.setScalar(0.8);
    // The ring that puts a piece on in the shop passes over its coat too (dressScan.ts): the same planes, not copies of them.
    for (const one of [skin, tufts]) if (one) (one.material as THREE.Material).clippingPlanes = planes;
    ownMaterials(root, brought);
    coated.push(root);
  }
  if (!coated.length) return;
  yield* balling(coated);
  for (const root of coated) lightPet(root);
}

/** What a small animal shares with anything else that was brought (`shareMaterials`: its black eyes and a note's ink) is its own from now on: its light is worked out for it, and is there only while it is. */
function ownMaterials(root: THREE.Object3D, brought: readonly THREE.Object3D[]) {
  const others = new Set<THREE.Material>(), own = new Map<THREE.Material, THREE.Material>();
  const walk = (object: THREE.Object3D) => {
    if (object === root) return;
    if (object instanceof THREE.Mesh) others.add(object.material as THREE.Material);
    for (const child of object.children) walk(child);
  };
  for (const other of brought) if (other !== root && !within(other, root)) walk(other);
  if (others.size) root.traverse(child => {
    if (!(child instanceof THREE.Mesh) || !others.has(child.material as THREE.Material)) return;
    const was = child.material as THREE.Material;
    let mine = own.get(was);
    if (!mine) { mine = was.clone(); mine.clippingPlanes = was.clippingPlanes; mine.onBeforeCompile = was.onBeforeCompile; mine.customProgramCacheKey = was.customProgramCacheKey; own.set(was, mine); }
    child.material = mine;
  });
}
const within = (object: THREE.Object3D, root: THREE.Object3D) => { for (let o: THREE.Object3D | null = object; o; o = o.parent) if (o === root) return true; return false; };

/** Once its soul has brought what it brings: the smallest parts' fur comes off until the piece fits its budget. */
export function lighten(roots: readonly THREE.Object3D[]) {
  let total = 0;
  const hulls: THREE.Mesh[] = [];
  // Everything it draws, what it brought (named life-) included.
  const count = (object: THREE.Object3D) => {
    if (object instanceof THREE.Mesh && drawn(object)) {
      total += trianglesOf(object);
      if (object.name === "fur") hulls.push(object);
    }
    for (const child of object.children) count(child);
  };
  for (const root of roots) count(root);
  if (total <= BUDGET || !hulls.length) return;
  for (const hull of hulls.sort((a, b) => (a.userData.share as number) - (b.userData.share as number))) {
    if (total <= BUDGET) break;
    total -= trianglesOf(hull);
    const part = hull.parent as THREE.Mesh | null;
    const { whole, under } = (part?.geometry.userData ?? {}) as { whole?: THREE.BufferAttribute; under?: THREE.BufferAttribute };
    if (part && whole && under) { part.geometry.setIndex(whole); total += (whole.count - under.count) / 3; }
    hull.removeFromParent();
    (hull.material as THREE.Material).dispose();
    // The hairs that grow through it go with it.
    const hairs = part?.children.find(child => child.name === HAIRS) as THREE.Mesh | undefined;
    if (hairs) { hairs.removeFromParent(); hairs.geometry.dispose(); (hairs.material as THREE.Material).dispose(); }
  }
}

/**
 * Fur hides the facets of what it covers, so a furred sphere or capsule is
 * made again with about two thirds of its segments: with its hull it then
 * costs about what it did bare. A geometry another part shares is left as
 * it is.
 */
function coarser(part: THREE.Mesh) {
  const geometry = part.geometry;
  if (geometry instanceof THREE.SphereGeometry) {
    const p = geometry.parameters;
    if (p.widthSegments < 14) return;
    part.geometry = shapes.sphere(p.radius, Math.max(12, Math.round(p.widthSegments * 0.65)), Math.max(8, Math.round(p.heightSegments * 0.65)), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
  } else if (geometry instanceof THREE.CapsuleGeometry) {
    const p = geometry.parameters;
    if (p.radialSegments < 10) return;
    part.geometry = shapes.capsule(p.radius, p.height, Math.max(3, p.capSegments - 1), Math.max(8, Math.round(p.radialSegments * 0.7)), p.heightSegments);
  }
}

/**
 * What sits on a part, that its fur should give way to: each of its
 * siblings (an eye, a muzzle, a patch, an ear's hollow, a strap) near enough
 * to be under the fur, as the box it fills in the part's own frame. The
 * nearest first, at most KEEP.
 */
function keepsOf(part: THREE.Mesh, length: number, fine = false): Keep[] {
  if (part instanceof THREE.SkinnedMesh) return bareUnder(part, length, fine);
  const parent = part.parent;
  if (!parent) return [];
  part.updateMatrixWorld(true);
  const into = part.matrixWorld.clone().invert();
  const geometry = part.geometry as THREE.BufferGeometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const reach = geometry.boundingBox!.clone().expandByScalar(length * 1.5);
  const found: Array<Keep & { gap: number }> = [];
  const box = new THREE.Box3(), piece = new THREE.Box3(), m = new THREE.Matrix4();
  // Beside it, or carried by it (a belly patch the body holds).
  for (const sibling of [...parent.children, ...part.children]) {
    if (sibling === part || sibling.name === "fur" || sibling.name.startsWith("life-") || !sibling.visible) continue;
    box.makeEmpty();
    sibling.traverse(child => {
      if (!(child instanceof THREE.Mesh) || child.name === "fur" || child.name.startsWith("life-")) return;
      const g = child.geometry as THREE.BufferGeometry;
      if (!g.boundingBox) g.computeBoundingBox();
      if (!g.boundingBox) return;
      child.updateMatrixWorld(true);
      piece.copy(g.boundingBox).applyMatrix4(m.multiplyMatrices(into, child.matrixWorld));
      box.union(piece);
    });
    if (box.isEmpty() || !box.intersectsBox(reach)) continue;
    const at = box.getCenter(new THREE.Vector3()), half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    /* A thick lump beside the part is not on it: a body by a head, a leg by
       a tail. A flat patch (however wide) or a small round thing (an eye, a
       nose) is. Measured against the part's thinnest side, so a long tail
       does not take the whole body for a spot on it. */
    const thinnest = Math.min(...geometry.boundingBox!.getSize(new THREE.Vector3()).toArray());
    const thick = Math.min(half.x, half.y, half.z) > thinnest * 0.45;
    if (thick && Math.max(half.x, half.y, half.z) > thinnest * 0.5) continue;
    /* A patch is flat: thickened, so the part's skin under it falls inside
       and the part's own fur does not grow up through it. */
    const most = Math.max(half.x, half.y, half.z);
    half.set(Math.max(half.x, most * 0.6), Math.max(half.y, most * 0.6), Math.max(half.z, most * 0.6));
    found.push({ at, half, gap: reach.distanceToPoint(at) });
  }
  return found.sort((a, b) => a.gap - b.gap || a.half.length() - b.half.length()).slice(0, KEEP);
}

/* Where a whole skin (skin/) wears something, its fur gives way: every
   drawn part on it (armour, a gem, an eye, a claw's pad), however many, is
   written into its points as `furKeep`, 0 under it and in the fur's reach
   of it, 1 clear of it. The twelve `Keep`s a part has are not enough for a
   knight in its armour. */
function bareUnder(skin: THREE.SkinnedMesh, length: number, fine = false, gone = length * (fine ? 0.05 : 0.3), over = length * (fine ? 0.5 : 1.3), passes?: (material: THREE.Material) => boolean): Keep[] {
  // Made ahead with the rest of it (skin/baked.ts).
  if (skin.geometry.getAttribute("furKeep")) return [];
  // (Fine fur lies down, so it comes right up to an eye or the edge of a plate; the rest stands, and needs the room.)
  const near = nearness(skin, gone + over, passes);
  const keep = new Float32Array(near.length);
  for (let i = 0; i < near.length; i += 1) keep[i] = Math.min(1, Math.max(0, (near[i] - gone) / over));
  if (skin.parent?.userData.wound) {
    const at = skin.geometry.getAttribute("position"), out = skin.geometry.getAttribute("normal");
    for (let i = 0; i < near.length; i += 1) keep[i] *= Math.min(1, Math.max(0, 2.6 + (2.9 * (at.getX(i) * out.getX(i) + at.getY(i) * out.getY(i))) / (Math.hypot(at.getX(i), at.getY(i)) || 1)));
  }
  skin.geometry.setAttribute("furKeep", new THREE.BufferAttribute(keep, 1));
  return [];
}
