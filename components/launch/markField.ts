import type { MarkField } from "./materialMark";

/* =========================================================
   A signed-distance field from a drawing

   The material shader (materialMark.ts) needs to know, anywhere on its
   canvas, how far it is from the shape's edge. Yumi and the logo are
   written as distance functions; anything else (the title's word, in
   whatever font and language it is set in) is drawn into a canvas first,
   and this turns its coverage into distances.

   The distances come from Felzenszwalb and Huttenlocher's exact Euclidean
   distance transform, run twice, once to the ink and once to the paper,
   with a pixel's partial coverage taken as how far into it the edge lies,
   so the edge is placed between pixels rather than on them.
   ========================================================= */

const INF = 1e20;

/** One line of the squared distance transform (f: squared distances in, d: out). */
function transformLine(f: Float64Array, d: Float64Array, v: Int32Array, z: Float64Array, n: number) {
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  let k = 0;
  for (let q = 1; q < n; q += 1) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k -= 1;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k += 1;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q += 1) {
    while (z[k + 1] < q) k += 1;
    const dq = q - v[k];
    d[q] = dq * dq + f[v[k]];
  }
}

/** The squared distance transform of a grid, in place: columns, then rows. */
function transform2d(grid: Float64Array, width: number, height: number) {
  const n = Math.max(width, height);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 1) f[y] = grid[y * width + x];
    transformLine(f, d, v, z, height);
    for (let y = 0; y < height; y += 1) grid[y * width + x] = d[y];
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) f[x] = grid[y * width + x];
    transformLine(f, d, v, z, width);
    for (let x = 0; x < width; x += 1) grid[y * width + x] = d[x];
  }
}

/**
 * Signed distance from each pixel's centre to the edge of what is drawn,
 * in pixels: negative inside, positive outside. `coverage` is 0–255 a
 * pixel, as a canvas's alpha channel gives it (every fourth byte from
 * `offset` when `stride` is 4).
 */
export function signedDistances(
  coverage: ArrayLike<number>,
  width: number,
  height: number,
  stride = 1,
  offset = 0,
): Float32Array {
  const size = width * height;
  const outer = new Float64Array(size);
  const inner = new Float64Array(size);
  for (let i = 0; i < size; i += 1) {
    const a = coverage[i * stride + offset] / 255;
    if (a >= 1) {
      outer[i] = 0;
      inner[i] = INF;
    } else if (a <= 0) {
      outer[i] = INF;
      inner[i] = 0;
    } else {
      // Partly covered: the edge runs through this pixel, (0.5 − a) from its centre.
      const edge = 0.5 - a;
      outer[i] = edge > 0 ? edge * edge : 0;
      inner[i] = edge < 0 ? edge * edge : 0;
    }
  }
  transform2d(outer, width, height);
  transform2d(inner, width, height);
  const out = new Float32Array(size);
  for (let i = 0; i < size; i += 1) out[i] = Math.sqrt(outer[i]) - Math.sqrt(inner[i]);
  return out;
}

/** Distances as the shader reads them: 128 on the edge, `spread` pixels to 0 or 255. */
export function encodeDistances(distances: Float32Array, spread: number): Uint8Array {
  const out = new Uint8Array(distances.length);
  for (let i = 0; i < distances.length; i += 1) {
    const v = 0.5 + distances[i] / (2 * spread);
    out[i] = Math.round(Math.min(1, Math.max(0, v)) * 255);
  }
  return out;
}

/**
 * Half the width of the drawing's strokes: the depth the inside reaches,
 * taken high in its spread (the 97th percentile) so one blot where strokes
 * cross does not count as the stroke.
 */
export function strokeHalfWidth(distances: Float32Array): number {
  const depths: number[] = [];
  for (let i = 0; i < distances.length; i += 1) if (distances[i] < 0) depths.push(-distances[i]);
  if (!depths.length) return 1;
  depths.sort((a, b) => a - b);
  return Math.max(0.5, depths[Math.min(depths.length - 1, Math.floor(depths.length * 0.97))]);
}

export type FieldDrawing = {
  /** RGBA pixels, as getImageData gives them; only alpha is read. */
  pixels: ArrayLike<number>;
  width: number;
  height: number;
  /** Pixels per CSS pixel it was drawn at. */
  density: number;
  /** The shape's origin, in pixels. */
  centreX: number;
  centreY: number;
  /** Half the shape's width, in CSS pixels. */
  radiusCss: number;
  /** Pixels of distance it keeps either side of the edge. */
  spread: number;
};

/** A drawing as the shader's field. */
export function fieldFromDrawing(drawing: FieldDrawing): MarkField {
  const distances = signedDistances(drawing.pixels, drawing.width, drawing.height, 4, 3);
  return {
    data: encodeDistances(distances, drawing.spread),
    width: drawing.width,
    height: drawing.height,
    spread: drawing.spread,
    density: drawing.density,
    centreX: drawing.centreX,
    centreY: drawing.centreY,
    stroke: strokeHalfWidth(distances),
    radiusCss: drawing.radiusCss,
  };
}
