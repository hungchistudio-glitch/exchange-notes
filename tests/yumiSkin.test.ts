import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { hasForm } from "@/lib/yumi3d/forms";
import { buildCreature } from "@/lib/yumi3d/outfit";
import { cloneWithSkin } from "@/lib/yumi3d/skin";
import { COMPANION_ITEMS, HATCHLING_ITEMS } from "@/lib/shop/companionCollection";

/* The one skin (lib/yumi3d/skin/; Chi, 2026-12-13: 一體成形皮膚, after an
   axolotl whose tail was a cylinder stuck on). Every little one, every form:
   its coat is one surface over hidden bones, it rests exactly as built, and
   it bends where its bones do. */

const IDS = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].map(item => item.id).filter(id => hasForm(id, 2));

/** Where a coat is glass, shell or a jar, there is no skin. (The leader of the fireflies, out of the jar, has one.) */
const BARE = new Set(["pal-jellyfish:0", "pal-jellyfish:1", "pal-firefly-jar:0"]);

/** What Chi looked at, and what was worst: these are a single piece. */
const WHOLE = ["hatch-axolotl:1", "hatch-axolotl:2", "pal-fox:2", "pal-red-panda:0", "pal-red-panda:2", "hatch-dragon:4", "hatch-star-whale:0", "pal-chameleon:3", "hatch-phoenix:2", "hatch-phoenix:4", "pal-firefly-jar:2", "pal-firefly-jar:4", "pal-hermit-crab:0", "pal-hermit-crab:4", "pal-snail:0", "pal-snail:4", "pal-bat:3", "pal-bat:4"];

type Built = { id: string; stage: number; root: THREE.Object3D; skin: THREE.SkinnedMesh | null };
const built: Built[] = [];

beforeAll(() => {
  for (const id of IDS) for (let stage = 0; stage <= 4; stage += 1) {
    const root = buildCreature(id, stage);
    if (!root) continue;
    root.updateMatrixWorld(true);
    built.push({ id, stage, root, skin: (root.getObjectByName("skin") as THREE.SkinnedMesh | undefined) ?? null });
  }
}, 240_000);

/** The share of its triangles in its biggest connected piece, and how many pieces. */
function pieces(geometry: THREE.BufferGeometry) {
  const index = geometry.index!, count = geometry.getAttribute("position").count;
  const up = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let i = 0; i < index.count; i += 3) {
    const a = find(index.getX(i));
    up[find(index.getX(i + 1))] = a;
    up[find(index.getX(i + 2))] = a;
  }
  const size = new Map<number, number>();
  for (let i = 0; i < index.count; i += 3) { const r = find(index.getX(i)); size.set(r, (size.get(r) ?? 0) + 1); }
  const all = [...size.values()].sort((a, b) => b - a);
  return { count: all.length, main: all[0] / (index.count / 3) };
}

describe("the one skin", () => {
  it("covers every little one whose coat is a coat, at every form", () => {
    expect(built.length).toBe(IDS.length * 5);
    for (const { id, stage, skin } of built) {
      if (BARE.has(`${id}:${stage}`)) expect(skin, `${id} ${stage}`).toBeNull();
      else expect(skin, `${id} ${stage}`).not.toBeNull();
    }
  });

  it("is one piece where its parts meet, its head on a neck", () => {
    for (const { id, stage, skin } of built) {
      if (!skin) continue;
      const { main } = pieces(skin.geometry);
      // A lamb on its cloud and a goldfish in its ring of tail are two things by design; nothing is in crumbs.
      expect(main, `${id} ${stage}`).toBeGreaterThan(0.6);
      if (WHOLE.includes(`${id}:${stage}`)) expect(main, `${id} ${stage}`).toBeGreaterThan(0.97);
    }
  });

  it("is sound: finite points, outward faces, weights that add up", () => {
    for (const { id, stage, skin } of built) {
      if (!skin) continue;
      const g = skin.geometry;
      const position = g.getAttribute("position"), normal = g.getAttribute("normal"), weight = g.getAttribute("skinWeight"), index = g.index!;
      // Counted, then judged once a skin: an `expect` a point was most of this test's time.
      let lost = 0, uneven = 0;
      for (let i = 0; i < position.count; i += 1) {
        if (!Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i))) lost += 1;
        // Written so that a weight that is not a number counts as uneven.
        if (!(Math.abs(weight.getX(i) + weight.getY(i) + weight.getZ(i) + weight.getW(i) - 1) < 1e-4)) uneven += 1;
      }
      expect(lost, `${id} ${stage} points`).toBe(0);
      expect(uneven, `${id} ${stage} weights`).toBe(0);
      let against = 0;
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
      for (let i = 0; i < index.count; i += 3) {
        a.fromBufferAttribute(position, index.getX(i)); b.fromBufferAttribute(position, index.getX(i + 1)); c.fromBufferAttribute(position, index.getX(i + 2));
        n.fromBufferAttribute(normal, index.getX(i));
        if (b.sub(a).cross(c.sub(a)).dot(n) < 0) against += 1;
      }
      // A few at the tip of a tentacle finer than the grid, never more.
      expect(against / (index.count / 3), `${id} ${stage} faces`).toBeLessThan(0.03);
    }
  });

  it("keeps its parts as bones, hidden from the camera", () => {
    for (const { id, stage, root, skin } of built) {
      if (!skin) continue;
      // The parts it is made of (a part too thin for it stays itself, and holds none of it).
      const index = skin.geometry.getAttribute("skinIndex"), weight = skin.geometry.getAttribute("skinWeight");
      const used = new Set<number>();
      for (let i = 0; i < index.count; i += 1) for (let k = 0; k < 4; k += 1) if (weight.getComponent(i, k) > 0) used.add(index.getComponent(i, k));
      for (const bone of skin.skeleton.bones.filter((_, i) => used.has(i))) {
        expect(bone.parent, `${id} ${stage}`).not.toBeNull();
        let inside = false;
        for (let o: THREE.Object3D | null = bone; o; o = o.parent) if (o === root) inside = true;
        expect(inside, `${id} ${stage}`).toBe(true);
        if (bone instanceof THREE.Mesh) expect(bone.layers.mask, `${id} ${stage} ${bone.name}`).toBe(0);
      }
    }
  });

  it("rests exactly as built, and bends where its bones do", () => {
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    for (const { id, stage, root, skin } of built) {
      if (!skin) continue;
      root.updateMatrixWorld(true);
      skin.skeleton.update();
      const position = skin.geometry.getAttribute("position");
      const size = skin.geometry.boundingSphere!.radius;
      for (let i = 0; i < position.count; i += 7) {
        p.fromBufferAttribute(position, i);
        skin.applyBoneTransform(i, q.copy(p));
        expect(q.distanceTo(p), `${id} ${stage} rest`).toBeLessThan(size * 1e-4);
      }
      // Turn the bone holding most of it: points on it move, and the skin follows.
      const counts = new Map<number, number>();
      const index = skin.geometry.getAttribute("skinIndex"), weight = skin.geometry.getAttribute("skinWeight");
      // (A jellyfish is one round head, its parts melted into one another: no point of it is all one bone's.)
      for (const sure of [0.9, 0.4]) if (!counts.size) for (let i = 0; i < index.count; i += 1) if (weight.getX(i) > sure) counts.set(index.getX(i), (counts.get(index.getX(i)) ?? 0) + 1);
      if (![...counts].length) throw new Error(`${id} ${stage} has no bones to speak of`);
      const [most] = [...counts].sort((a, b) => b[1] - a[1])[0];
      const bone = skin.skeleton.bones[most];
      const was = bone.position.clone();
      bone.position.x += size * 0.2;
      root.updateMatrixWorld(true);
      skin.skeleton.update();
      let moved = 0;
      for (let i = 0; i < position.count; i += 1) {
        if (index.getX(i) !== most) continue;
        p.fromBufferAttribute(position, i);
        skin.applyBoneTransform(i, q.copy(p));
        if (q.distanceTo(p) > size * 0.01) moved += 1;
      }
      expect(moved, `${id} ${stage} bends`).toBeGreaterThan(0);
      bone.position.copy(was);
      root.updateMatrixWorld(true);
      skin.skeleton.update();
    }
  });

  /* The evolution studio's mirror is a copy of each form (2026-12-14): a
     Tendril kept in its mesh's userData made every clone() throw, and a
     plain copy's skin followed the original's bones. */
  it("can be copied, and a copy's skin bends with the copy's own bones", () => {
    for (const { id, stage, root } of built) {
      expect(() => root.clone(), `${id} ${stage} clone`).not.toThrow();
      const copy = cloneWithSkin(root);
      const own = new Set<THREE.Object3D>();
      copy.traverse(node => own.add(node));
      const original = new Set<THREE.Object3D>();
      root.traverse(node => original.add(node));
      copy.traverse(node => {
        if (!(node instanceof THREE.SkinnedMesh)) return;
        for (const bone of node.skeleton.bones) {
          expect(own.has(bone), `${id} ${stage} ${node.name} bone in the copy`).toBe(true);
          expect(original.has(bone), `${id} ${stage} ${node.name} bone not the original's`).toBe(false);
        }
      });
    }
  });
});
