import * as THREE from "three";

/* =========================================================
   One corner, kept once

   A soft piece (a scarf's ends, a flower in her eye) has its vertices
   moved on the CPU every frame. Extruded and lathed geometry keeps three
   corners for every triangle, so a petal of 1,300 points was worked out
   7,600 times a frame and sent to the GPU as often: the plum flower alone
   took an eighth of a phone's frame (2026-12-10). `weld` gives back the
   same mesh, drawn the same, with each corner kept once, and the list of
   its points: what moves a vertex is where it is, so each point is worked
   out once and written to every corner that stands on it.
   ========================================================= */

const GRID = 1e5;
const NEAR = 1e-3;

export type Welded = {
  geometry: THREE.BufferGeometry;
  /** Every point of the mesh once: x, y, z. */
  points: Float32Array;
  /** The point each vertex stands on. */
  at: Uint32Array;
};

/** A geometry of its own: the one it is given is left alone. */
export function weld(source: THREE.BufferGeometry): Welded {
  const position = source.attributes.position;
  const names = Object.keys(source.attributes).filter(name => name !== "position");
  const others = names.map(name => source.attributes[name]);
  const total = position.count;

  let size = 16;
  while (size < total * 2) size *= 2;
  const table = new Int32Array(size).fill(-1);
  const pointX: number[] = [], pointY: number[] = [], pointZ: number[] = [];
  const points: number[] = [];
  // The first vertex kept on each point, and after each vertex the next on the same point.
  const first: number[] = [];
  const next: number[] = [];
  const kept: number[] = [];
  const at: number[] = [];
  const to = new Uint32Array(total);

  for (let i = 0; i < total; i += 1) {
    const x = Math.round(position.getX(i) * GRID), y = Math.round(position.getY(i) * GRID), z = Math.round(position.getZ(i) * GRID);
    let slot = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (size - 1);
    let point = table[slot];
    while (point >= 0 && (pointX[point] !== x || pointY[point] !== y || pointZ[point] !== z)) {
      slot = (slot + 1) & (size - 1);
      point = table[slot];
    }
    if (point < 0) {
      point = first.length;
      table[slot] = point;
      pointX.push(x); pointY.push(y); pointZ.push(z);
      points.push(position.getX(i), position.getY(i), position.getZ(i));
      first.push(-1);
    }
    let vertex = first[point];
    while (vertex >= 0 && !others.every(one => alike(one, kept[vertex], i))) vertex = next[vertex];
    if (vertex < 0) {
      vertex = kept.length;
      kept.push(i);
      at.push(point);
      next.push(first[point]);
      first[point] = vertex;
    }
    to[i] = vertex;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.name = source.name;
  geometry.setAttribute("position", pick(position, kept));
  names.forEach((name, n) => geometry.setAttribute(name, pick(others[n], kept)));
  const order = source.index ? Array.from({ length: source.index.count }, (_, i) => to[source.index!.getX(i)]) : Array.from(to);
  geometry.setIndex(order);
  for (const { start, count, materialIndex } of source.groups) geometry.addGroup(start, count, materialIndex);
  geometry.setDrawRange(source.drawRange.start, source.drawRange.count);
  if (source.boundingSphere) geometry.boundingSphere = source.boundingSphere.clone();
  if (source.boundingBox) geometry.boundingBox = source.boundingBox.clone();
  return { geometry, points: Float32Array.from(points), at: Uint32Array.from(at) };
}

type Corners = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

function alike(attribute: Corners, a: number, b: number) {
  for (let c = 0; c < attribute.itemSize; c += 1) if (Math.abs(attribute.getComponent(a, c) - attribute.getComponent(b, c)) > NEAR) return false;
  return true;
}

function pick(attribute: Corners, kept: readonly number[]) {
  const { itemSize } = attribute;
  const values = new Float32Array(kept.length * itemSize);
  kept.forEach((from, i) => { for (let c = 0; c < itemSize; c += 1) values[i * itemSize + c] = attribute.getComponent(from, c); });
  return new THREE.BufferAttribute(values, itemSize);
}

/** Each point written to every vertex that stands on it. */
export function spread(points: Float32Array, at: Uint32Array, out: Float32Array) {
  for (let i = 0, j = 0; i < at.length; i += 1, j += 3) {
    const k = at[i] * 3;
    out[j] = points[k]; out[j + 1] = points[k + 1]; out[j + 2] = points[k + 2];
  }
}
