import * as THREE from "three";

import { compile, field, type Program, type Shape } from "./field";

/* =========================================================
   The skin's surface, where the field is zero (field.ts).

   Surface nets on a grid: one vertex in each cell the surface passes
   through, at the middle of where it crosses the cell's edges, and a quad
   across every edge it crosses. The grid is read in blocks of BLOCK cells,
   each with the short list of shapes near it, so a point is measured only
   against what could touch it; a block with none is outside.

   Then every vertex is pulled onto the surface itself (a Newton step on
   the field, twice) and its normal is the field's gradient, so the skin
   is smooth however coarse the grid had to be to keep a pet under its
   triangles: a facet never shows in its light, only at its edge.
   ========================================================= */

const BLOCK = 4;

export type Surface = {
  program: Program;
  /** The field anywhere near it (outside every shape's reach, 1). */
  at: (x: number, y: number, z: number) => number;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /** Each vertex's block, for its list of shapes. */
  blockOf: Int32Array;
  lists: Int32Array[];
};

type Grid = {
  h: number; x0: number; y0: number; z0: number;
  nx: number; ny: number; nz: number;
  bx: number; by: number; bz: number;
  lists: Int32Array[];
};

function gridOf(shapes: readonly Shape[], bounds: THREE.Box3, h: number): Grid {
  const pad = h * 2;
  const x0 = bounds.min.x - pad, y0 = bounds.min.y - pad, z0 = bounds.min.z - pad;
  const nx = Math.ceil((bounds.max.x + pad - x0) / h), ny = Math.ceil((bounds.max.y + pad - y0) / h), nz = Math.ceil((bounds.max.z + pad - z0) / h);
  const bx = Math.ceil(nx / BLOCK), by = Math.ceil(ny / BLOCK), bz = Math.ceil(nz / BLOCK);
  const lists: Int32Array[] = new Array(bx * by * bz);
  const near = new THREE.Box3();
  const margin = h * 2.5;
  // Each shape's box, widened by its fillet and the margin, marks the blocks it may touch.
  const buckets: number[][] = Array.from({ length: bx * by * bz }, () => []);
  shapes.forEach((s, i) => {
    near.copy(s.box).expandByScalar(s.k + margin);
    const i0 = Math.max(0, Math.floor((near.min.x - x0) / (h * BLOCK))), i1 = Math.min(bx - 1, Math.floor((near.max.x - x0) / (h * BLOCK)));
    const j0 = Math.max(0, Math.floor((near.min.y - y0) / (h * BLOCK))), j1 = Math.min(by - 1, Math.floor((near.max.y - y0) / (h * BLOCK)));
    const k0 = Math.max(0, Math.floor((near.min.z - z0) / (h * BLOCK))), k1 = Math.min(bz - 1, Math.floor((near.max.z - z0) / (h * BLOCK)));
    for (let k = k0; k <= k1; k += 1) for (let j = j0; j <= j1; j += 1) for (let ii = i0; ii <= i1; ii += 1) buckets[ii + bx * (j + by * k)].push(i);
  });
  // Biggest first, so each fillet is the smaller shape's (field.ts).
  for (let b = 0; b < buckets.length; b += 1) lists[b] = Int32Array.from(buckets[b].sort((p, q) => shapes[q].size - shapes[p].size || p - q));
  return { h, x0, y0, z0, nx, ny, nz, bx, by, bz, lists };
}

const blockAt = (g: Grid, x: number, y: number, z: number) => {
  const i = Math.max(0, Math.min(g.bx - 1, Math.floor((x - g.x0) / (g.h * BLOCK))));
  const j = Math.max(0, Math.min(g.by - 1, Math.floor((y - g.y0) / (g.h * BLOCK))));
  const k = Math.max(0, Math.min(g.bz - 1, Math.floor((z - g.z0) / (g.h * BLOCK))));
  return i + g.bx * (j + g.by * k);
};

/** The field at p, measured against the shapes near p. */
export function fieldAt(p: Program, lists: Int32Array[], block: number, x: number, y: number, z: number) {
  const list = lists[block];
  return list.length ? field(p, list, x, y, z) : 1;
}

/** The corner values of the whole grid (outside the shapes' reach, +1). */
function corners(p: Program, g: Grid) {
  const sx = g.nx + 1, sy = g.ny + 1;
  const values = new Float32Array(sx * sy * (g.nz + 1)).fill(1);
  for (let bk = 0; bk < g.bz; bk += 1) for (let bj = 0; bj < g.by; bj += 1) for (let bi = 0; bi < g.bx; bi += 1) {
    const b = bi + g.bx * (bj + g.by * bk);
    const list = g.lists[b];
    if (!list.length) continue;
    const i1 = Math.min(g.nx, (bi + 1) * BLOCK), j1 = Math.min(g.ny, (bj + 1) * BLOCK), k1 = Math.min(g.nz, (bk + 1) * BLOCK);
    /* A block far from the surface, all inside or all outside, is that
       throughout: its middle says so when it is further from the surface
       than the block is wide (with room for the fillets, which are not
       true distances). */
    const half = (BLOCK * g.h * Math.sqrt(3)) / 2;
    const middle = field(p, list, g.x0 + (bi + 0.5) * BLOCK * g.h, g.y0 + (bj + 0.5) * BLOCK * g.h, g.z0 + (bk + 0.5) * BLOCK * g.h);
    if (Math.abs(middle) > half * 1.6 + g.h) {
      const fill = middle < 0 ? -1 : 1;
      for (let k = bk * BLOCK; k <= k1; k += 1) for (let j = bj * BLOCK; j <= j1; j += 1) for (let i = bi * BLOCK; i <= i1; i += 1) {
        const at = i + sx * (j + sy * k);
        // A corner a block beside it measured stays measured.
        if (values[at] === 1) values[at] = fill;
      }
      continue;
    }
    for (let k = bk * BLOCK; k <= k1; k += 1) for (let j = bj * BLOCK; j <= j1; j += 1) for (let i = bi * BLOCK; i <= i1; i += 1) {
      values[i + sx * (j + sy * k)] = field(p, list, g.x0 + i * g.h, g.y0 + j * g.h, g.z0 + k * g.h);
    }
  }
  return values;
}

/** How many triangles a grid of cell `h` would make, without making them. */
export function countAt(shapes: readonly Shape[], bounds: THREE.Box3, h: number) {
  const g = gridOf(shapes, bounds, h);
  const v = corners(compile(shapes), g);
  const sx = g.nx + 1, sy = g.ny + 1;
  let edges = 0;
  for (let k = 1; k < g.nz; k += 1) for (let j = 1; j < g.ny; j += 1) for (let i = 1; i < g.nx; i += 1) {
    const here = v[i + sx * (j + sy * k)] < 0;
    if (here !== v[i + 1 + sx * (j + sy * k)] < 0) edges += 1;
    if (here !== v[i + sx * (j + 1 + sy * k)] < 0) edges += 1;
    if (here !== v[i + sx * (j + sy * (k + 1))] < 0) edges += 1;
  }
  return edges * 2;
}

const CORNER = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;

export function surface(shapes: readonly Shape[], bounds: THREE.Box3, h: number): Surface {
  const program = compile(shapes);
  const g = gridOf(shapes, bounds, h);
  const v = corners(program, g);
  const sx = g.nx + 1, sy = g.ny + 1;
  const at = (i: number, j: number, k: number) => v[i + sx * (j + sy * k)];

  // One vertex in each cell the surface passes through.
  const cellVertex = new Int32Array(g.nx * g.ny * g.nz).fill(-1);
  const positions: number[] = [];
  const c = new Float64Array(8);
  for (let k = 0; k < g.nz; k += 1) for (let j = 0; j < g.ny; j += 1) for (let i = 0; i < g.nx; i += 1) {
    let inside = 0;
    for (let n = 0; n < 8; n += 1) { c[n] = at(i + CORNER[n][0], j + CORNER[n][1], k + CORNER[n][2]); if (c[n] < 0) inside += 1; }
    if (inside === 0 || inside === 8) continue;
    let x = 0, y = 0, z = 0, crossings = 0;
    for (let e = 0; e < 12; e += 1) {
      const a = EDGES[e][0], b = EDGES[e][1];
      if ((c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      x += CORNER[a][0] + (CORNER[b][0] - CORNER[a][0]) * t;
      y += CORNER[a][1] + (CORNER[b][1] - CORNER[a][1]) * t;
      z += CORNER[a][2] + (CORNER[b][2] - CORNER[a][2]) * t;
      crossings += 1;
    }
    cellVertex[i + g.nx * (j + g.ny * k)] = positions.length / 3;
    positions.push(g.x0 + (i + x / crossings) * h, g.y0 + (j + y / crossings) * h, g.z0 + (k + z / crossings) * h);
  }

  // A quad across every edge the surface crosses, wound to face out.
  const indices: number[] = [];
  const cell = (i: number, j: number, k: number) => cellVertex[i + g.nx * (j + g.ny * k)];
  const quad = (a: number, b: number, cc: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || cc < 0 || d < 0) return;
    // Split along the shorter diagonal.
    const dist = (p: number, q: number) => (positions[p * 3] - positions[q * 3]) ** 2 + (positions[p * 3 + 1] - positions[q * 3 + 1]) ** 2 + (positions[p * 3 + 2] - positions[q * 3 + 2]) ** 2;
    const [p0, p1, p2, p3] = flip ? [a, d, cc, b] : [a, b, cc, d];
    if (dist(p0, p2) <= dist(p1, p3)) indices.push(p0, p1, p2, p0, p2, p3);
    else indices.push(p0, p1, p3, p1, p2, p3);
  };
  for (let k = 0; k < g.nz; k += 1) for (let j = 0; j < g.ny; j += 1) for (let i = 0; i < g.nx; i += 1) {
    const inside = at(i, j, k) < 0;
    if (j > 0 && k > 0 && i < g.nx && inside !== at(i + 1, j, k) < 0) quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), !inside);
    if (i > 0 && k > 0 && j < g.ny && inside !== at(i, j + 1, k) < 0) quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), !inside);
    if (i > 0 && j > 0 && k < g.nz && inside !== at(i, j, k + 1) < 0) quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), !inside);
  }

  // Onto the surface itself, and the field's gradient for its normal.
  const count = positions.length / 3;
  const out = new Float32Array(positions);
  const normals = new Float32Array(count * 3);
  const blockOf = new Int32Array(count);
  const e = h * 0.15;
  for (let n = 0; n < count; n += 1) {
    let x = out[n * 3], y = out[n * 3 + 1], z = out[n * 3 + 2];
    const b = blockAt(g, x, y, z);
    blockOf[n] = b;
    let gx = 0, gy = 0, gz = 1;
    // Two Newton steps, the second's gradient its normal.
    for (let step = 0; step < 2; step += 1) {
      const d = fieldAt(program, g.lists, b, x, y, z);
      gx = (fieldAt(program, g.lists, b, x + e, y, z) - d) / e;
      gy = (fieldAt(program, g.lists, b, x, y + e, z) - d) / e;
      gz = (fieldAt(program, g.lists, b, x, y, z + e) - d) / e;
      const g2 = gx * gx + gy * gy + gz * gz;
      if (g2 < 1e-8) break;
      // Never further than a cell: a fillet's field is not a true distance.
      const move = Math.max(-h, Math.min(h, d / g2));
      x -= gx * move; y -= gy * move; z -= gz * move;
    }
    out[n * 3] = x; out[n * 3 + 1] = y; out[n * 3 + 2] = z;
    const l = Math.hypot(gx, gy, gz) || 1;
    normals[n * 3] = gx / l; normals[n * 3 + 1] = gy / l; normals[n * 3 + 2] = gz / l;
  }
  const anywhere = (x: number, y: number, z: number) => fieldAt(program, g.lists, blockAt(g, x, y, z), x, y, z);
  return { program, at: anywhere, positions: out, normals, indices: Uint32Array.from(indices), blockOf, lists: g.lists };
}
