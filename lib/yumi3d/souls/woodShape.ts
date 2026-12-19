import * as THREE from "three";

import type { Bend, V2 } from "../forms/jewels";
import { group, mesh, phys } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";

/* =========================================================
   What wood is made of (Chi, 2026-12-15: 木 漆木鎏金). The red panda and the
   fawn share these and nothing else: each has a file of its own for its shape.

   Wood cut, polished and lacquered (`wood`), its colour in its points
   (`painted`), its grain worked out in realism/skin.ts ("wood"). A bamboo is
   a cane with its joints (`cane`), whole or cut slantwise so that the light
   in it shows; split, it is slats laced side by side into a plate (`slats`).
   A tree is carved: a plate with a soft round back to it (`carvedPlate`).
   ========================================================= */

type V3 = readonly [number, number, number];
/** A colour for the point (x, y, z) of a part as built. */
export type Stain = (x: number, y: number, z: number, out: THREE.Color) => void;

const smoothly = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const wobble = (n: number) => { const s = Math.sin(n * 12.9898 + 4.137) * 43758.5453; return s - Math.floor(s); };

/** Lacquered wood. `dust` gold sunk in the lacquer (0..0.4), `bamboo` 1 fibres and no rings, `flow` the way it grew, `glow` what shines through its grain. */
export function wood(o: { gold?: THREE.ColorRepresentation; dust?: number; bamboo?: number; glow?: THREE.ColorRepresentation; lit?: number; flow?: V3; scale?: number } = {}) {
  return real(phys(0xffffff, { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.05, vertexColors: true, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), {
    skin: { kind: "wood", tint: o.gold, glow: o.glow, pupil: [o.dust ?? 0, o.bamboo ?? 0], flow: o.flow, scale: o.scale },
  });
}

/** Gives a shape its stain, point by point. */
export function painted(geometry: THREE.BufferGeometry, stain: THREE.ColorRepresentation | Stain) {
  const at = geometry.attributes.position as THREE.BufferAttribute, out = new Float32Array(at.count * 3), c = new THREE.Color(typeof stain === "function" ? 0xffffff : stain);
  for (let i = 0; i < at.count; i += 1) {
    if (typeof stain === "function") stain(at.getX(i), at.getY(i), at.getZ(i), c);
    out.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(out, 3));
  geometry.deleteAttribute("uv");
  return geometry;
}

function solid(points: readonly V3[], index: readonly number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setIndex([...index]);
  g.computeVertexNormals();
  return g;
}

// -------------------------------------------------------------------- bamboo

export type Bamboo = {
  /** Between its joints, and at them; what it is stained toward its foot. */
  green: THREE.ColorRepresentation;
  joint: THREE.ColorRepresentation;
  foot?: THREE.ColorRepresentation;
};

/**
 * A bamboo standing up +Y from the origin: `joints` are where along it
 * (0..1) its joints are; each stands out as a ring with a hollow under it.
 * `slant` cuts its top slantwise, that much of its radius up and down, as a
 * gate pine's is (門松); it is open there: `cutFace` closes it with light.
 */
export function cane(o: { length: number; r: number; joints: readonly number[]; stain: Bamboo; taper?: number; slant?: number; around?: number; closed?: boolean }, material: THREE.Material) {
  const { length: l, r, joints } = o, n = o.around ?? 8, k = o.taper ?? 0.9, slant = o.slant ?? 0;
  const rows: Array<readonly [y: number, r: number, joint: number]> = [];
  const push = (y: number, out: number, joint: number) => rows.push([y, r * out * (1 + (k - 1) * (y / l)), joint]);
  push(0, 0.98, 0.4);
  for (const at of joints) { const y = at * l, d = r * 0.34; push(y - d * 1.4, 0.95, 0); push(y, 1.15, 1); push(y + d * 1.4, 0.96, 0.15); }
  push(l, 1, 0.15);
  const points: V3[] = [], index: number[] = [], colours: number[] = [];
  const a = new THREE.Color(o.stain.green), b = new THREE.Color(o.stain.joint), foot = new THREE.Color(o.stain.foot ?? o.stain.green), c = new THREE.Color();
  rows.forEach(([y, wide, joint], i) => {
    for (let j = 0; j < n; j += 1) {
      const turn = (j / n) * Math.PI * 2, x = Math.cos(turn), z = Math.sin(turn);
      points.push([x * wide, y + (i === rows.length - 1 ? -z * r * slant : 0), z * wide]);
      c.copy(foot).lerp(a, smoothly(0, 0.55, y / l)).lerp(b, joint);
      colours.push(c.r, c.g, c.b);
      if (i < rows.length - 1) { const p = i * n + j, q = i * n + ((j + 1) % n); index.push(p, p + n, q, q, p + n, q + n); }
    }
  });
  if (o.closed !== false) {
    // Its foot, and its top where nothing else closes it.
    for (const [row, way] of slant ? [[0, 1]] : [[0, 1], [rows.length - 1, -1]]) {
      const middle = points.push([0, rows[row][0], 0]) - 1;
      colours.push(...colours.slice(row * n * 3, row * n * 3 + 3));
      for (let j = 0; j < n; j += 1) { const p = row * n + j, q = row * n + ((j + 1) % n); index.push(...(way > 0 ? [p, q, middle] : [q, p, middle])); }
    }
  }
  const g = solid(points, index);
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  return mesh(g, material);
}

/** What shows where a cane is cut slantwise: its wall, pale, round the light inside. The same `length`, `r`, `taper` and `slant`. */
export function cutFace(o: { length: number; r: number; slant: number; taper?: number; around?: number }, wall: THREE.Material, light: THREE.Material) {
  const n = o.around ?? 8, r = o.r * (o.taper ?? 0.9);
  const ring = (k: number, down: number): V3[] => Array.from({ length: n }, (_, j) => { const a = (j / n) * Math.PI * 2; return [Math.cos(a) * r * k, o.length - Math.sin(a) * o.r * k * o.slant - down, Math.sin(a) * r * k]; });
  const rim = [...ring(1.0, 0), ...ring(0.72, 0)], around: number[] = [];
  for (let j = 0; j < n; j += 1) { const i = (j + 1) % n; around.push(j, j + n, i, i, j + n, i + n); }
  const inside = [...ring(0.74, r * 0.12), [0, o.length - r * 0.12, 0] as V3], disc: number[] = [];
  for (let j = 0; j < n; j += 1) disc.push((j + 1) % n, j, n);
  return group(mesh(painted(solid(rim, around), 0xf2e6bc), wall), mesh(solid(inside, disc), light));
}

/**
 * Bamboo split and laced side by side into a plate facing +Z, its slats
 * standing up +Y: `n` of them over `width`, each from `foot(u)` up to
 * `head(u)` (u -1..1 across), bent round what it lies on (`round`: half way
 * round it). Returned with where on it (x, y) is, for the cord that laces it.
 */
export function slats(o: { n: number; width: number; head: (u: number) => number; foot: (u: number) => number; joint?: number; thick?: number; bend?: Bend; stain: Bamboo; seed?: number; gap?: number; round?: boolean }, material: THREE.Material) {
  const { n, width } = o, w = width / n, thick = o.thick ?? w * 0.34, gap = o.gap ?? 0.07;
  // Bent across as the rest of the armour is; along itself round a true circle, so that it can go over a back and down its flank.
  const on = (x: number, y: number, up: number): V3 => {
    const z = o.bend?.x ? -(x * x) / (2 * o.bend.x) : 0, R = o.bend?.y;
    return R ? [x, Math.sin(y / R) * (R + up), z - R + Math.cos(y / R) * (R + up)] : [x, y, z + up];
  };
  const points: V3[] = [], index: number[] = [], colours: number[] = [];
  const a = new THREE.Color(o.stain.green), b = new THREE.Color(o.stain.joint), foot = new THREE.Color(o.stain.foot ?? o.stain.green), c = new THREE.Color();
  const COLS = [[-1, 0], [-0.62, 0.72], [0, 1], [0.62, 0.72], [1, 0]] as const;
  for (let i = 0; i < n; i += 1) {
    const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, cx = (u * (width - w)) / 2, y0 = o.foot(u), y1 = o.head(u), h = y1 - y0, own = wobble(i * 3.1 + (o.seed ?? 0));
    // Each is of another bamboo: its joint is at its own height.
    const j = y0 + h * ((o.joint ?? 0.45) + (own - 0.5) * 0.3), d = Math.min(h * 0.1, w * 0.3);
    const rows: Array<readonly [number, number, number]> = [[y0, 0.6, 0.5], [j - d, 0.95, 0], [j, 1.2, 1], [j + d, 0.95, 0.2], [y1, 0.6, 0.45]];
    // One that goes round a back needs more of them to do it.
    if (o.round) {
      rows.splice(1, 0, [mix(y0, j, 0.4), 0.95, 0.04], [mix(y0, j, 0.72), 0.95, 0]);
      rows.splice(rows.length - 1, 0, [mix(y1, j, 0.72), 0.95, 0.04], [mix(y1, j, 0.36), 0.95, 0.1]);
    }
    const from = points.length;
    rows.forEach(([y, out, joint], row) => {
      for (const [across, high] of COLS) {
        const x = cx + across * (w / 2) * (1 - gap) * (out > 1 ? 1.03 : out < 0.6 ? 0.88 : 1);
        points.push(on(x, y, thick * high * out));
        c.copy(foot).lerp(a, smoothly(0, 0.6, (y - y0) / h)).lerp(b, joint * 0.9).multiplyScalar((0.84 + own * 0.3) * (high ? 1 : 0.42));
        colours.push(c.r, c.g, c.b);
      }
      if (row < rows.length - 1) for (let k = 0; k < 4; k += 1) { const p = from + row * 5 + k; index.push(p, p + 1, p + 5, p + 1, p + 6, p + 5); }
    });
    // Its back, one flat piece.
    const last = from + (rows.length - 1) * 5;
    index.push(from, last, from + 4, from + 4, last, last + 4, from, from + 4, from + 2, last, last + 2, last + 4);
  }
  const g = solid(points, index);
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  return { plate: mesh(g, material), on: (x: number, y: number) => on(x, y, thick) };
}

// -------------------------------------------------------------------- carved

/** A closed line through `points`, made of `n`. */
export function rounded(points: readonly V2[], n = 22): V2[] {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, "centripetal");
  return Array.from({ length: n }, (_, i) => { const p = curve.getPoint(i / n); return [p.x, p.y] as const; });
}

/** A plate carved from a plank, facing +Z: `outline` round it, its edge rolled over, its back soft. `dish` hollows its middle. */
export function carvedPlate(outline: readonly V2[], thick: number, stain: THREE.ColorRepresentation | Stain, material: THREE.Material, o: { bend?: Bend; middle?: V2; dish?: number; rings?: ReadonlyArray<readonly [number, number]>; /** Cut once, where it is too small to see more. */ plain?: boolean } = {}) {
  const area = outline.reduce((s, [x, y], i) => { const [u, v] = outline[(i + 1) % outline.length]; return s + x * v - u * y; }, 0);
  const line = area < 0 ? [...outline].reverse() : outline, n = line.length;
  const [mx, my] = o.middle ?? [line.reduce((s, p) => s + p[0], 0) / n, line.reduce((s, p) => s + p[1], 0) / n];
  const rings = (o.plain ? [[1, 0], [0.9, 0.78]] : [[0.97, -0.3], [1, 0.1], [0.95, 0.62], [0.82, 0.92], ...(o.rings ?? [[0.45, 1.04 - (o.dish ?? 0) * 0.7]])]) as ReadonlyArray<readonly [number, number]>;
  const bent = (x: number, y: number, z: number): V3 => [x, y, z - (o.bend?.x ? (x * x) / (2 * o.bend.x) : 0) - (o.bend?.y ? (y * y) / (2 * o.bend.y) : 0)];
  const points: V3[] = rings.flatMap(([keep, up]) => line.map(([x, y]) => bent(mx + (x - mx) * keep, my + (y - my) * keep, up * thick)));
  const index: number[] = [];
  for (let r = 0; r < rings.length - 1; r += 1) for (let i = 0; i < n; i += 1) { const j = (i + 1) % n, a = r * n + i, b = r * n + j; index.push(a, b, b + n, a, b + n, a + n); }
  const last = (rings.length - 1) * n, top = points.push(bent(mx, my, (1.05 - (o.dish ?? 0)) * thick)) - 1, under = points.push(bent(mx, my, -0.3 * thick)) - 1;
  for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; index.push(last + i, last + j, top, j, i, under); }
  return mesh(painted(solid(points, index), stain), material);
}

/** A crescent facing +Z, its horns up (`open` how far apart they stand, in radians): a ridge down its middle, both its faces ground to the edge. */
export function crescentCut(r: number, wide: number, thick: number, open = 1.5, steps = 18) {
  const points: V3[] = [], index: number[] = [], long = Math.PI * 2 - open;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps, a = -Math.PI / 2 - long / 2 + t * long, full = Math.max(0.03, Math.sin(t * Math.PI) ** 0.85), w = wide * full, d = thick * (0.3 + 0.7 * full);
    // Its inner edge is round a centre nearer its horns: thick at its middle, drawn out to its points.
    const c = Math.cos(a), s = Math.sin(a), outer = r, ridge = r - w * 0.42, inner = r - w;
    for (const [far, z] of [[outer, 0], [ridge, d], [inner, 0], [ridge, -d]] as const) points.push([c * far, s * far, z]);
    if (i < steps) for (let k = 0; k < 4; k += 1) { const p = i * 4 + k, q = i * 4 + ((k + 1) % 4); index.push(p, p + 4, q, q, p + 4, q + 4); }
  }
  const last = steps * 4;
  index.push(0, 1, 2, 0, 2, 3, last, last + 2, last + 1, last, last + 3, last + 2);
  // Faceted: every face its own corners.
  const faces = new THREE.BufferGeometry();
  faces.setAttribute("position", new THREE.Float32BufferAttribute(index.flatMap(i => [...points[i]]), 3));
  faces.setIndex(Array.from({ length: index.length }, (_, i) => i));
  faces.computeVertexNormals();
  return faces;
}

/** A bead of wood, on a cord. */
export const bead = (r: number, stain: THREE.ColorRepresentation, material: THREE.Material, at: V3, fine = 6) => mesh(painted(shapes.sphere(r, fine, Math.max(4, Math.round(fine * 0.7))), stain), material, ...at);
