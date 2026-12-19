import * as THREE from "three";

import { group, mesh, phys, std } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";

/* =========================================================
   Armour as a jeweller would make it (Chi, 2026-12-15: 盔甲和寶石 — 倒角、
   雕花、內部折射、每隻自己的設計). The fox wears it first, as the sample.

   What it was: a dozen-sided ball squashed flat for every plate, half clear,
   so that over a pale page it was only ever a paler patch.

   Here a plate is cut from an outline of its own (`cutStone`): a girdle, a
   wide bevel, a crown of facets and a table, bent round the body it lies on.
   Its stone is solid, and shines from inside (realism/skin.ts, "gem"): the
   light goes in at each facet and finds the stone's own planes. Each is set
   in metal (`rim`), and lines of raised metal run over it (`inlay`).

   No uv on anything here, and no flat twin of a material: parts of one metal
   or one stone are then drawn together (drawTogether.ts).
   ========================================================= */

export type V2 = readonly [number, number];
type V3 = readonly [number, number, number];

/** How a flat thing is bent back round a body: the radius it is bent to across, and up and down. None is flat. */
export type Bend = { x?: number; y?: number };
const bent = (x: number, y: number, z: number, b?: Bend): [number, number, number] =>
  [x, y, z - (b?.x ? (x * x) / (2 * b.x) : 0) - (b?.y ? (y * y) / (2 * b.y) : 0)];

/** A coloured stone: `bright` where the light comes back out of it, `deep` a long way in. */
export function stone(bright: THREE.ColorRepresentation, deep: THREE.ColorRepresentation, o: { lit?: number; scale?: number } = {}) {
  return real(phys(bright, {
    metalness: 0, roughness: 0.05, flatShading: true, envMapIntensity: 1.5,
    emissive: 0xffffff, emissiveIntensity: o.lit ?? 1,
  }), { skin: { kind: "gem", tint: deep, scale: o.scale ?? 0.1 } });
}

/** Warm gold, satin rather than mirror, so that its own colour is what shows. */
export const gold = (tint: THREE.ColorRepresentation = 0xe0a94a) => std(tint, 1, 0.24, { envMapIntensity: 1.35 });

function geometryOf(points: readonly V3[], faces: ReadonlyArray<readonly [number, number, number]>, smooth = false) {
  const g = new THREE.BufferGeometry();
  // Faceted: every face its own three corners, so it is as sharp without a program of its own for it.
  const flat = smooth ? points.flat() : faces.flatMap(f => f.flatMap(i => [...points[i]]));
  g.setAttribute("position", new THREE.Float32BufferAttribute(flat, 3));
  g.setIndex(smooth ? faces.flat() : faces.flatMap((_, i) => [i * 3, i * 3 + 1, i * 3 + 2]));
  g.computeVertexNormals();
  return g;
}

/** An outline given down its right side, top to bottom, and the same on its left. */
export function mirrored(right: readonly V2[]): V2[] {
  const left = right.filter(([x]) => Math.abs(x) > 1e-6).map(([x, y]) => [-x, y] as const).reverse();
  return [...right, ...left];
}

const middleOf = (outline: readonly V2[]): V2 => [outline.reduce((s, p) => s + p[0], 0) / outline.length, outline.reduce((s, p) => s + p[1], 0) / outline.length];

/**
 * A plate cut from `outline` (clockwise as it is looked at, or not: it is
 * turned to face +Z): `cuts` are its rings from the girdle in, each how much
 * of the outline it keeps and how far it stands out; the last is its table.
 */
export function cutStone(outline: readonly V2[], thick: number, o: { bend?: Bend; cuts?: ReadonlyArray<readonly [keep: number, up: number]>; middle?: V2 } = {}) {
  const area = outline.reduce((s, [x, y], i) => { const [u, v] = outline[(i + 1) % outline.length]; return s + x * v - u * y; }, 0);
  const line = area < 0 ? [...outline].reverse() : outline;
  const [mx, my] = o.middle ?? middleOf(line);
  const cuts = o.cuts ?? [[0.8, 0.62], [0.42, 1]];
  const rings = [[1, -0.35] as const, [1, 0.12] as const, ...cuts];
  const points: V3[] = rings.flatMap(([keep, up]) => line.map(([x, y]) => bent(mx + (x - mx) * keep, my + (y - my) * keep, up * thick, o.bend)));
  const n = line.length;
  const faces: Array<readonly [number, number, number]> = [];
  for (let r = 0; r < rings.length - 1; r += 1) for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n, a = r * n + i, b = r * n + j, c = a + n, d = b + n;
    // Cut corner to corner, the way turned at each step in, so the facets are kites and not bricks.
    if (r % 2) faces.push([a, b, d], [a, d, c]); else faces.push([a, b, c], [b, d, c]);
  }
  const last = (rings.length - 1) * n;
  const table = points.push(bent(mx, my, cuts[cuts.length - 1][1] * thick * 1.02, o.bend)) - 1;
  // Closed behind as well: a shield is seen from its back when its fox turns round.
  const behind = points.push(bent(mx, my, -0.35 * thick, o.bend)) - 1;
  for (let i = 0; i < n; i += 1) faces.push([last + i, last + ((i + 1) % n), table], [(i + 1) % n, i, behind]);
  return geometryOf(points, faces);
}

/** A bar of metal along a line of points: three-sided (a setting's edge), or a ridge of two (a raised line, anything small). */
function bar(line: readonly V3[], wide: number, high: number, closed: boolean, point = false, ridge = point) {
  const sides = ridge ? 2 : 3;
  const n = line.length, points: V3[] = [], faces: Array<readonly [number, number, number]> = [];
  const at = (i: number) => line[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  const along = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < n; i += 1) {
    const a = at(i - 1), b = at(i + 1), p = line[i];
    along.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    side.crossVectors(up, along).normalize();
    const k = point ? Math.max(0.12, Math.sin((Math.min(1, (i + 0.35) / (n - 0.3))) * Math.PI) ** 0.6) : 1;
    const w = wide * k, h = high * (0.4 + 0.6 * k);
    const off = (across: number, out: number): V3 => [p[0] + side.x * w * across, p[1] + side.y * w * across, p[2] + side.z * w * across + h * out];
    points.push(off(-1, -0.3), ...(ridge ? [off(0, 1)] : [off(-0.45, 1), off(0.45, 1)]), off(1, -0.3));
  }
  for (let i = 0; i < (closed ? n : n - 1); i += 1) for (let k = 0; k < sides; k += 1) {
    const a = i * (sides + 1) + k, b = a + 1, c = ((i + 1) % n) * (sides + 1) + k, d = c + 1;
    faces.push([a, c, b], [b, c, d]);
  }
  return geometryOf(points, faces);
}

const smoothLine = (points: readonly V2[], steps: number) => {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
  return curve.getPoints(steps).map(p => [p.x, p.y] as const);
};

/** The metal a plate is set in, round its outline. */
export function rim(outline: readonly V2[], wide: number, high: number, bend?: Bend, ridge = false) {
  return bar(outline.map(([x, y]) => bent(x, y, 0, bend)), wide, high, true, false, ridge);
}

/** A raised line of metal over a plate, tapering to both its ends, `lift` off its back. */
export function inlay(points: readonly V2[], wide: number, high: number, o: { bend?: Bend; lift?: number | ((x: number, y: number) => number); steps?: number } = {}) {
  const lift = typeof o.lift === "function" ? o.lift : () => (o.lift as number | undefined) ?? 0;
  return bar(smoothLine(points, o.steps ?? 8).map(([x, y]) => bent(x, y, lift(x, y), o.bend)), wide, high, false, true);
}

/**
 * A blade up +Y from the origin: `widths` is how wide it is, guard to point.
 * Ground to an edge at each side, a ridge each side of the hollow down its
 * middle. Both faces. `bow` puts its middle aside along it: a blade that waves.
 */
export function bladeCut(length: number, widths: ReadonlyArray<readonly [t: number, w: number]>, thick: number, hollow = 0.2, bow: (t: number) => number = () => 0) {
  const points: V3[] = [], faces: Array<readonly [number, number, number]> = [];
  for (const [t, w] of widths) {
    const y = t * length, r = Math.max(0.12, 1 - t * 0.75) * thick;
    const c = bow(t);
    points.push([c + w, y, 0], [c + w * 0.5, y, r], [c + w * hollow * 0.5, y, r * 0.5], [c - w * hollow * 0.5, y, r * 0.5], [c - w * 0.5, y, r], [c - w, y, 0], [c - w * 0.5, y, -r], [c + w * 0.5, y, -r]);
  }
  for (let i = 0; i < widths.length - 1; i += 1) for (let k = 0; k < 8; k += 1) {
    const a = i * 8 + k, b = i * 8 + ((k + 1) % 8), c = a + 8, d = b + 8;
    faces.push([a, b, c], [b, d, c]);
  }
  const tip = points.push([bow(1), length * 1.0 + 1e-4, 0]) - 1, last = (widths.length - 1) * 8;
  for (let k = 0; k < 8; k += 1) faces.push([last + k, last + ((k + 1) % 8), tip]);
  return geometryOf(points, faces);
}

/** A feather of stone along +X from the origin, `length` long, its edge swept down to its point. */
export function featherCut(length: number, width: number, thick: number) {
  const top: V2[] = [[0, width * 0.1], [length * 0.3, width * 0.36], [length * 0.68, width * 0.3], [length, -width * 0.1]];
  const low: V2[] = [[length * 0.82, -width * 0.36], [length * 0.5, -width * 0.6], [length * 0.2, -width * 0.42], [0, -width * 0.1]];
  const quill: V2[] = [[0, 0], [length * 0.3, width * 0.06], [length * 0.64, width * 0.02], [length * 0.96, -width * 0.12]];
  const points: V3[] = [], faces: Array<readonly [number, number, number]> = [];
  // A roof of facets either side of its quill, and the same behind.
  for (const side of [1, -1]) {
    const from = points.length;
    points.push(...top.map(([x, y]) => [x, y, 0] as const), ...quill.map(([x, y]) => [x, y, side * thick] as const), ...[...low].reverse().map(([x, y]) => [x, y, 0] as const));
    for (let r = 0; r < 2; r += 1) for (let i = 0; i < 3; i += 1) {
      const a = from + r * 4 + i, b = a + 1, c = a + 4, d = c + 1;
      const two = [[a, c, b], [b, c, d]] as const;
      faces.push(...two.map(([p, q, s]) => (side > 0 ? [p, q, s] as const : [p, s, q] as const)));
    }
  }
  return geometryOf(points, faces);
}

/** A crystal growing up +Y: six sides of unequal width, its point off its middle, as one grows. */
export function growthCut(radius: number, height: number, seed = 0, sides = 6) {
  const points: V3[] = [], faces: Array<readonly [number, number, number]> = [];
  const wobble = (i: number, k: number) => Math.sin(i * 12.9898 + k * 78.233 + seed * 37.7) * 0.5;
  for (const [y, r] of [[-0.1, 0.62], [0.06, 1], [0.58, 0.9]] as const) for (let i = 0; i < sides; i += 1) {
    const a = ((i + wobble(i, 1) * 0.42) / sides) * Math.PI * 2;
    const high = y > 0.5 ? y + wobble(i, 2) * 0.16 : y;
    points.push([Math.cos(a) * r * radius, high * height, Math.sin(a) * r * radius]);
  }
  const tip = points.push([radius * wobble(3, 4) * 0.5, height, radius * wobble(5, 6) * 0.5]) - 1;
  const foot = points.push([0, -height * 0.16, 0]) - 1;
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    for (const r of [0, 1]) faces.push([r * sides + i, (r + 1) * sides + i, r * sides + j], [r * sides + j, (r + 1) * sides + i, (r + 1) * sides + j]);
    faces.push([2 * sides + i, tip, 2 * sides + j], [i, j, foot]);
  }
  return geometryOf(points, faces);
}

/** A brilliant looking along +Z: its table, two rings of facets, its girdle. `stretch` makes it an oval. */
export function brilliantCut(r: number, sides = 8, stretch = 1) {
  const ring = Array.from({ length: sides }, (_, i) => { const a = ((i + 0.5) / sides) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r * stretch] as const; });
  return cutStone(ring, r * 0.62, { cuts: [[0.78, 0.6], [0.46, 1]] });
}

/** A stone in a collar of metal with claws over its edge, looking along +Z. */
export function setGem(r: number, jewel: THREE.Material, metal: THREE.Material, o: { sides?: number; stretch?: number; claws?: number } = {}) {
  const s = o.stretch ?? 1, n = 14;
  const round = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08 * s] as const; });
  const claws = Array.from({ length: o.claws ?? 4 }, (_, i) => {
    const a = ((i + 0.5) / (o.claws ?? 4)) * Math.PI * 2;
    const claw = mesh(shapes.octahedron(r * 0.17, 0), metal, Math.cos(a) * r * 1.04, Math.sin(a) * r * 1.04 * s, r * 0.24);
    claw.geometry.deleteAttribute("uv");
    return claw;
  });
  return group(mesh(brilliantCut(r, o.sides ?? 8, s), jewel), mesh(rim(round, r * 0.16, r * 0.3, undefined, true), metal), ...claws);
}

/** A collar of metal round +Y, where a crystal grows out of fur: `sides` facets, a bead round its lip. */
export function collar(radius: number, height: number, metal: THREE.Material, sides = 8) {
  const points: V3[] = [], faces: Array<readonly [number, number, number]> = [];
  const profile = [[0.92, 0], [1.04, 0.2], [0.9, 0.42], [1.12, 0.8], [0.84, 1]] as const;
  for (const [r, y] of profile) for (let i = 0; i < sides; i += 1) { const a = (i / sides) * Math.PI * 2; points.push([Math.cos(a) * r * radius, y * height, Math.sin(a) * r * radius]); }
  for (let k = 0; k < profile.length - 1; k += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides, a = k * sides + i, b = k * sides + j;
    faces.push([a, a + sides, b], [b, a + sides, b + sides]);
  }
  return mesh(geometryOf(points, faces), metal);
}
