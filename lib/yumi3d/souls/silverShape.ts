import * as THREE from "three";

import { growthCut, inlay, rim, type Bend, type V2 } from "../forms/jewels";
import { group, mesh, phys } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { stroke, type V3 } from "./foxShape";
import { flaked } from "./stoneShape";
import { crescentCut, painted } from "./woodShape";

/* =========================================================
   What the divine four are dressed in (Chi, 2026-12-15: 神 白銀與星光). The
   star whale, the cloud lamb, the dragon and the parrot share these and
   nothing else: each has a file of its own for its shape.

   Silver beaten by hand, stars struck in it (`plate`); windows cut in it and
   filled with enamel, the night sky in each (`sky`); stars of silver and of
   clear stone (`star`, `gemStar`); a crescent (`moon`); a constellation laid
   on a body, its lines of light (`constellation`). All that is silver or
   enamel on a pet is one material, its colours in its points: no uv on any of
   it. What is drawn on it is worked out in realism/skin.ts ("silver").
   ========================================================= */

export const SILVER = 0xc9d3ea, PEWTER = 0x8d9bc4, NIGHT = 0x1c38a8, STAR = 0xeef6ff;

const TAU = Math.PI * 2;

/** Silver, and the enamel let into it. `stars` how many are struck in the metal, `rays` how many are cut under the enamel, `far` the cloud of light across its sky, `glow` its stars' own. */
export function silver(o: { /** Seen from both its sides: a cloak. */ both?: boolean; stars?: number; rays?: number; far?: THREE.ColorRepresentation; glow?: THREE.ColorRepresentation; lit?: number; scale?: number } = {}) {
  return real(phys(0xffffff, { roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.06, envMapIntensity: 1.2, vertexColors: true, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.9, ...(o.both ? { side: THREE.DoubleSide } : {}) }), {
    skin: { kind: "silver", tint: o.far ?? 0x6f7cff, glow: o.glow ?? STAR, pupil: [o.stars ?? 0.2, o.rays ?? 28], scale: o.scale },
  });
}

/** Anything of it: `colour` in its points. */
export const cast = (geometry: THREE.BufferGeometry, metal: THREE.Material, colour: THREE.ColorRepresentation = SILVER) => mesh(painted(geometry, colour), metal);

/** A plate of silver, domed, its edge sharp. */
export const plate = (outline: readonly V2[], thick: number, metal: THREE.Material, o: { colour?: THREE.ColorRepresentation; bend?: Bend; middle?: V2 } = {}) =>
  flaked(outline, thick, o.colour ?? SILVER, metal, { even: true, bend: o.bend, middle: o.middle });

/** A window of enamel with the sky in it, facing +Z. `size` is how far it is from its middle to its edge, as its sky is drawn. */
export function sky(outline: readonly V2[], thick: number, metal: THREE.Material, o: { colour?: THREE.ColorRepresentation; bend?: Bend; middle?: V2; size?: number; seed?: number } = {}) {
  const one = flaked(outline, thick, o.colour ?? NIGHT, metal, { even: true, bend: o.bend, middle: o.middle }), at = one.geometry.attributes.position as THREE.BufferAttribute;
  const n = outline.length, [mx, my] = o.middle ?? [outline.reduce((s, p) => s + p[0], 0) / n, outline.reduce((s, p) => s + p[1], 0) / n];
  const size = o.size ?? Math.max(...outline.map(([x, y]) => Math.hypot(x - mx, y - my))), id = (((o.seed ?? 0) * 0.618 + 0.21) % 1) * 0.96, rest = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 1) rest.set([(at.getX(i) - mx) / size, (at.getY(i) - my) / size, 100 + id], i * 3);
  one.geometry.setAttribute("realRest", new THREE.BufferAttribute(rest, 3));
  return one;
}

/** Its edge, in silver. */
export const edge = (outline: readonly V2[], wide: number, high: number, metal: THREE.Material, o: { bend?: Bend; ridge?: boolean; colour?: THREE.ColorRepresentation } = {}) => cast(rim(outline, wide, high, o.bend, o.ridge ?? false), metal, o.colour);
/** A raised line of silver over a plate. */
export const line = (points: readonly V2[], wide: number, high: number, metal: THREE.Material, o: { bend?: Bend; lift?: number; steps?: number; colour?: THREE.ColorRepresentation } = {}) => cast(inlay(points, wide, high, o), metal, o.colour);

/** A window in its frame. */
export function framed(outline: readonly V2[], thick: number, metal: THREE.Material, o: Parameters<typeof sky>[3] & { wide?: number; high?: number } = {}) {
  const wide = o.wide ?? thick * 0.5;
  return group(sky(outline, thick, metal, o), edge(outline, wide, o.high ?? thick * 1.05, metal, { bend: o.bend }));
}

export const round = (r: number, n = 20, stretch = 1): V2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.sin(a) * r, Math.cos(a) * r * stretch] as const; });

/** A star's outline: `points` long rays, short ones between them. */
export const rays = (r: number, points = 4, thin = 0.22, short = 0.5): V2[] => Array.from({ length: points * 4 }, (_, i) => {
  const a = (i / (points * 4)) * TAU, far = i % 4 === 0 ? 1 : i % 4 === 2 ? short : thin;
  return [Math.sin(a) * r * far, Math.cos(a) * r * far] as const;
});

/** A star ground to a ridge down each of its rays, both its faces. */
export function starCut(r: number, thick: number, points = 4, thin = 0.22, short = 0.5) {
  const line1 = rays(r, points, thin, short), out: number[] = [];
  for (const side of [1, -1]) for (let i = 0; i < line1.length; i += 1) {
    const a = line1[i], b = line1[(i + 1) % line1.length];
    out.push(0, 0, thick * side, ...(side > 0 ? [b[0], b[1], 0, a[0], a[1], 0] : [a[0], a[1], 0, b[0], b[1], 0]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.setIndex(Array.from({ length: out.length / 3 }, (_, i) => i));
  g.computeVertexNormals();
  return g;
}
export const star = (r: number, metal: THREE.Material, o: { points?: number; thin?: number; short?: number; thick?: number; colour?: THREE.ColorRepresentation } = {}) => cast(starCut(r, o.thick ?? r * 0.16, o.points, o.thin, o.short), metal, o.colour);
/** A crescent, its horns up. */
export const moon = (r: number, metal: THREE.Material, o: { wide?: number; thick?: number; open?: number; colour?: THREE.ColorRepresentation; steps?: number } = {}) => cast(crescentCut(r, o.wide ?? r * 0.42, o.thick ?? r * 0.14, o.open ?? 1.7, o.steps ?? 16), metal, o.colour);

/** A star of clear stone (its material a `gem` or a light) in a star of silver. */
export const gemStar = (r: number, metal: THREE.Material, jewel: THREE.Material, o: { points?: number; heart?: number } = {}) => {
  const heart = mesh(shapes.octahedron(r * (o.heart ?? 0.34), 0), jewel, 0, 0, r * 0.12);
  heart.geometry.deleteAttribute("uv");
  heart.scale.z = 0.62;
  return group(star(r, metal, { points: o.points }), heart);
};

/** Stars on a body joined one to the next: `places` on its surface, `out` the way it faces at each. */
export function constellation(places: ReadonlyArray<{ at: V3; out: V3; r: number }>, light: THREE.Material, jewel: THREE.Material, joins: ReadonlyArray<readonly [number, number]> = places.slice(1).map((_, i) => [i, i + 1] as const), o: { wide?: number; on?: (p: V3, out: V3) => V3 } = {}) {
  const wide = o.wide ?? places[0].r * 0.16, on = o.on ?? ((p: V3) => p);
  const lines = joins.map(([a, b]) => {
    const p = places[a], q = places[b], steps = 5;
    return stroke(light, Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps, out = [0, 1, 2].map(k => p.out[k] + (q.out[k] - p.out[k]) * t) as unknown as V3;
      return on([0, 1, 2].map(k => p.at[k] + (q.at[k] - p.at[k]) * t) as unknown as V3, out);
    }), wide, 6);
  });
  const stars = places.map(({ at, out, r }, i) => {
    const one = mesh(growthCut(r * 0.62, r * 1.5, i, 5), jewel, ...at);
    one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...out).normalize());
    return one;
  });
  return group(...lines, ...stars);
}

/** Beads of silver along a line. */
export const studs = (places: readonly V3[], r: number, metal: THREE.Material, colour?: THREE.ColorRepresentation) => group(...places.map(p => cast(shapes.octahedron(r, 1).translate(...p), metal, colour)));

/** A galaxy worn as a brooch, its face to +Z: a round window, its arms in silver wound out from a star. */
export function galaxy(r: number, metal: THREE.Material, jewel: THREE.Material, o: { bend?: Bend; arms?: number; seed?: number; thick?: number } = {}) {
  const thick = o.thick ?? r * 0.2, arms = o.arms ?? 2;
  return group(
    framed(round(r, 26), thick, metal, { bend: o.bend, seed: o.seed, wide: r * 0.075, high: thick * 1.1 }),
    ...Array.from({ length: arms }, (_, k) => line(Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = t * 3.5 + (k / arms) * TAU, far = r * (0.16 + t * 0.7); return [Math.cos(a) * far, Math.sin(a) * far] as const; }), r * 0.05, r * 0.06, metal, { bend: o.bend, lift: thick * 0.98, steps: 16 })),
    ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; const one = star(r * (i % 3 ? 0.07 : 0.13), metal, { thick: r * 0.04 }); one.position.set(Math.sin(a) * r * 1.0, Math.cos(a) * r, thick * 0.9 - (o.bend?.x ? (Math.sin(a) * r) ** 2 / (2 * o.bend.x) : 0) - (o.bend?.y ? (Math.cos(a) * r) ** 2 / (2 * o.bend.y) : 0)); return one; }),
    place(gemStar(r * 0.4, metal, jewel), 0, 0, thick * 1.05),
  );
}
const place = <T extends THREE.Object3D>(one: T, x: number, y: number, z: number): T => { one.position.set(x, y, z); return one; };

/** A cloak of the night, hung from `from` to `to` (its collar, behind a neck), `l` long, falling along -Y and a little back, its folds opening toward its hem. Worn with `silver({ both: true })`. */
export function nightCloak(o: { from: V3; to: V3; length: number; flare?: number; back?: number; folds?: number; seed?: number; rows?: number; cols?: number; colours?: readonly [THREE.ColorRepresentation, THREE.ColorRepresentation] }, metal: THREE.Material) {
  const rows = o.rows ?? 12, cols = o.cols ?? 22, flare = o.flare ?? 0.5, back = o.back ?? 0.3, folds = o.folds ?? 4.5, points: number[] = [], rest: number[] = [], colours: number[] = [], index: number[] = [];
  const a = new THREE.Color(o.colours?.[0] ?? 0x2743b8), b = new THREE.Color(o.colours?.[1] ?? 0x101c5c), c = new THREE.Color(), id = (((o.seed ?? 0) * 0.618 + 0.21) % 1) * 0.96;
  for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) {
    const t = i / rows, u = j / cols, v = u * 2 - 1, open = 1 + flare * t ** 0.8;
    const x = (o.from[0] + (o.to[0] - o.from[0]) * u - (o.from[0] + o.to[0]) / 2) * open + (o.from[0] + o.to[0]) / 2;
    const fold = Math.cos(v * Math.PI * folds) * 0.035 * o.length * t ** 0.8 * (1 - 0.25 * Math.abs(v));
    points.push(x, o.from[1] - o.length * t * (1 - 0.05 * v * v), o.from[2] - back * o.length * Math.sin(t * Math.PI * 0.5) * (1 - v * v * 0.45) - 0.05 * o.length * (1 - v * v) + fold);
    rest.push(v * 1.25, 0.9 - t * 1.9, 100 + id);
    c.copy(a).lerp(b, t);
    colours.push(c.r, c.g, c.b);
    if (i < rows && j < cols) { const p = i * (cols + 1) + j, q = p + cols + 1; index.push(p, p + 1, q, p + 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute("realRest", new THREE.Float32BufferAttribute(rest, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const hem: V3[] = Array.from({ length: cols + 1 }, (_, j) => points.slice((rows * (cols + 1) + j) * 3, (rows * (cols + 1) + j) * 3 + 3) as unknown as V3);
  return group(mesh(g, metal), cast(stroke(metal, hem, o.length * 0.012, cols).geometry, metal));
}
