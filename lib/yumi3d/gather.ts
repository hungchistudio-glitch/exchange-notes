import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { lookOf } from "./outfitKit";
import { again } from "./shapes";

/* =========================================================
   Still parts, drawn together (2026-12-11, Chi: 為什麼手機使用時卡卡的)

   A piece is built of many small parts: a cup of tea is a cup, a rim, a lid
   and twenty-four pearls, and each was set up and drawn by itself, every
   frame, once for the screen and once for her reflection. Ten pieces were
   over two hundred draws, and a phone spent its whole frame on them.

   `gather` puts together what never moves by itself: every plain part is
   merged into the part that carries it, one mesh a material. What moves, or
   may be looked for, is left alone and carries the rest: a part with a name
   (souls find theirs by it), a part with a mark of its own (userData: it
   swings, spins, pulses), and everything in a piece that is alive as it is
   built (companions.ts), whose soul holds its parts itself.

   It looks the same: the same triangles, the same materials, the same
   places. Called once as a piece is put on, before it comes to life.
   ========================================================= */

const CLOTH_FREE = 0.2;
const CLOTH_LEAN = 0.035;

const p = new THREE.Vector3();

/** It has something of its own: what it carries is merged into it, and it stays. */
function stands(object: THREE.Object3D): boolean {
  if (object.name || !object.visible || object.renderOrder !== 0 || Object.keys(object.userData).length > 0) return true;
  if (Object.hasOwn(object, "onBeforeRender") || !object.matrixAutoUpdate) return true;
  const mesh = object as THREE.Mesh;
  if (!mesh.isMesh) return object.type !== "Group" && object.type !== "Object3D";
  if (Array.isArray(mesh.material) || (mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return true;
  const { geometry, material } = mesh;
  /* One that draws with a program of its own may read where a point is in its
     own frame (fur, grain): it has to keep that frame. */
  if (material instanceof THREE.ShaderMaterial || Object.hasOwn(material, "onBeforeCompile")) return true;
  if (geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity) return true;
  if (Object.keys(geometry.morphAttributes).length > 0) return true;
  return Object.values(geometry.attributes).some(attribute => !(attribute instanceof THREE.BufferAttribute) || attribute.usage !== THREE.StaticDrawUsage);
}

/** Which can be one geometry: the same attributes, stored the same way. */
function shapeOf(geometry: THREE.BufferGeometry): string {
  return Object.entries(geometry.attributes)
    .map(([name, { itemSize, normalized, array }]) => `${name}:${itemSize}:${normalized}:${array.constructor.name}`)
    .sort().join(",");
}

/* A scarf's two ends are lifted like hands (livingPieces.ts, Cloth): each
   is found by which side it hangs to, so left and right stay two meshes. */
function endOf(geometry: THREE.BufferGeometry): string {
  const { position } = geometry.attributes;
  let lean = 0, weight = 0, low = 0;
  for (let i = 0; i < position.count; i += 1) {
    const depth = Math.max(0, -p.fromBufferAttribute(position, i).y);
    lean += p.x * depth;
    weight += depth;
    low = Math.max(low, depth);
  }
  lean = weight > 0 ? lean / weight : 0;
  return low <= CLOTH_FREE ? "short" : Math.abs(lean) <= CLOTH_LEAN ? "middle" : lean < 0 ? "left" : "right";
}

type Plain = { mesh: THREE.Mesh; toCarrier: THREE.Matrix4 };

function gatherInto(carrier: THREE.Object3D, cloth: boolean) {
  const plain: Plain[] = [];
  const emptied: THREE.Object3D[] = [];
  const inner: THREE.Object3D[] = [];
  const held = new Set<THREE.Material>();
  const look = (object: THREE.Object3D, toCarrier: THREE.Matrix4) => {
    for (const child of object.children) {
      child.updateMatrix();
      if (stands(child)) {
        inner.push(child);
        child.traverse(one => { for (const material of [(one as THREE.Mesh).material].flat()) if (material) held.add(material); });
        continue;
      }
      const matrix = new THREE.Matrix4().multiplyMatrices(toCarrier, child.matrix);
      if ((child as THREE.Mesh).isMesh) plain.push({ mesh: child as THREE.Mesh, toCarrier: matrix });
      else emptied.push(child);
      look(child, matrix);
    }
  };
  look(carrier, new THREE.Matrix4());
  for (const material of [(carrier as THREE.Mesh).material].flat()) if (material) held.add(material);

  const alike = new Map<string, Plain[]>();
  for (const part of plain) {
    // One that something moving hangs from stays, or it would have nowhere to hang.
    if (part.mesh.children.some(child => inner.includes(child))) continue;
    const material = part.mesh.material as THREE.Material;
    /* Parts of two materials that look alike are drawn with one of them,
       unless something that moves has it too: a soul may be about to light
       that one up. */
    const key = [held.has(material) ? material.uuid : lookOf(material), shapeOf(part.mesh.geometry), part.mesh.layers.mask, part.mesh.castShadow, part.mesh.receiveShadow].join("|");
    const end = cloth ? endOf(again(part.mesh.geometry).applyMatrix4(part.toCarrier)) : "";
    const whole = `${key}|${end}`;
    alike.set(whole, [...(alike.get(whole) ?? []), part]);
  }

  const spent = new Set<THREE.BufferGeometry>();
  for (const parts of alike.values()) {
    if (parts.length < 2) continue;
    const pieces = parts.map(({ mesh, toCarrier }) => {
      const geometry = again(mesh.geometry);
      if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
      geometry.applyMatrix4(toCarrier);
      // Mirrored: three turns such a mesh's faces round as it draws it, so they are turned here.
      if (toCarrier.determinant() < 0) {
        const index = geometry.index!;
        for (let i = 0; i + 2 < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 2)); index.setX(i + 2, a); }
      }
      return geometry;
    });
    const merged = mergeGeometries(pieces);
    for (const geometry of pieces) geometry.dispose();
    if (!merged) continue;
    const one = new THREE.Mesh(merged, parts[0].mesh.material);
    one.layers.mask = parts[0].mesh.layers.mask;
    one.castShadow = parts[0].mesh.castShadow;
    one.receiveShadow = parts[0].mesh.receiveShadow;
    for (const { mesh } of parts) {
      spent.add(mesh.geometry);
      // What it carries (of another material, or about to be gathered too) stays where it is.
      if (mesh.children.length) {
        const stay = new THREE.Group();
        stay.position.copy(mesh.position); stay.quaternion.copy(mesh.quaternion); stay.scale.copy(mesh.scale);
        stay.add(...mesh.children);
        mesh.parent!.add(stay);
        emptied.push(stay);
      }
      mesh.parent!.remove(mesh);
    }
    carrier.add(one);
  }
  for (const group of emptied.reverse()) if (group.children.length === 0) group.parent?.remove(group);
  return { inner, spent };
}

/** Merges every plain part of these into what carries it. Not twice, and not once its soul has it. */
export function gather(roots: readonly THREE.Object3D[]) {
  const spent = new Set<THREE.BufferGeometry>();
  const walk = (carrier: THREE.Object3D, cloth: boolean) => {
    if (carrier.userData.soul) return;
    const inside = cloth || !!carrier.userData.lifeCloth;
    const { inner, spent: done } = gatherInto(carrier, inside);
    for (const geometry of done) spent.add(geometry);
    for (const child of inner) walk(child, false);
  };
  for (const root of roots) walk(root, false);
  // A geometry may be shared (one pearl, twenty-four times): thrown away when nobody is left who draws it.
  for (const root of roots) root.traverse(object => { spent.delete((object as THREE.Mesh).geometry); });
  for (const geometry of spent) geometry.dispose();
}
