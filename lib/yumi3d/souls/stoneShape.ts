import * as THREE from "three";

import { growthCut, type Bend, type V2 } from "../forms/jewels";
import { group, mesh, phys, taperedTube } from "../outfitKit";
import { real } from "../realism";
import type { V3 } from "./foxShape";
import type { Tint } from "./insectShape";
import { ice } from "./seaShape";
import { painted } from "./woodShape";

/* =========================================================
   What stone is made of (Chi, 2026-12-15: 石 黑曜岩與晶洞). The hermit crab,
   the snail and the bat share these and nothing else: each has a file of its
   own for its shape.

   Obsidian struck into plates (`flaked`) and mended with gold; a hollow stone
   cut open (`geode`), its bands one inside the next and crystals standing in
   its heart (`druse`); a shell as its animal lays it down, turn on turn
   (`whorl`); the hide of a crab or a snail (`hide`). What is drawn on each is
   worked out in realism/skin.ts ("geode", "whorl", "hide").

   Obsidian and agate are one material, their colours in their points, so
   everything stone on a pet is drawn at once: no uv on any of it.
   ========================================================= */

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothly = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wobble = (n: number) => { const s = Math.sin(n * 12.9898 + 4.137) * 43758.5453; return s - Math.floor(s); };

// -------------------------------------------------------------- what it is of

/** Obsidian, and the agate cut from the same stone. `sheen` how much light lies in it, `mended` how much of it is veined with gold, `glow` the light in its veins and its crystals. */
export function obsidian(o: { gold?: THREE.ColorRepresentation; glow?: THREE.ColorRepresentation; sheen?: number; mended?: number; lit?: number; scale?: number; clear?: number } = {}) {
  const thin = o.clear !== undefined;
  return real(phys(0xffffff, {
    roughness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.05, envMapIntensity: 1.15, vertexColors: true, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.9,
    ...(thin ? { transparent: true, opacity: o.clear, depthWrite: false, side: THREE.DoubleSide } : {}),
  }), { skin: { kind: "geode", tint: o.gold, glow: o.glow, pupil: [o.sheen ?? 0.6, o.mended ?? 0], scale: o.scale } });
}

/** Clear crystal, as it stands in a hollow stone. */
export const crystal = (bright: THREE.ColorRepresentation, deep: THREE.ColorRepresentation, o: { lit?: number; scale?: number } = {}) => ice(bright, deep, { frost: 0.06, lit: o.lit ?? 1.1, scale: o.scale });

/** A crab's shell (`grains` standing up in it), or a snail's back (`lumps` how long they are). `between` what shows between them, `glow` what light comes up there. */
export function hide(colour: THREE.ColorRepresentation, o: { grains?: number; lumps?: number; between?: THREE.ColorRepresentation; glow?: THREE.ColorRepresentation; lit?: number; scale?: number; bare?: boolean } = {}) {
  return real(phys(colour, { roughness: o.lumps ? 0.25 : 0.3, clearcoat: 1, clearcoatRoughness: o.lumps ? 0.1 : 0.16, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), {
    skin: { kind: "hide", tint: o.between, pupil: [o.grains ?? 0, o.lumps ?? 0], glow: o.glow, scale: o.scale, ...(o.bare ? { bare: true } : {}) },
  });
}

/** Porcelain, as a shell is: `lines` how many it grew by, `flames` how much of it is in them. */
export function porcelain(o: { flame?: THREE.ColorRepresentation; flames?: number; lines?: number; /** How deep its lines are cut. */ ribs?: number; glow?: THREE.ColorRepresentation; lit?: number } = {}) {
  return real(phys(0xffffff, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.05, vertexColors: true, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), {
    skin: { kind: "whorl", tint: o.flame, pupil: [o.lines ?? 150, o.flames ?? 1], glow: o.glow, ...(o.ribs === undefined ? {} : { depth: o.ribs }) },
  });
}

/** Night opal, a galaxy in it: `cloud` what drifts along its arms, `heart` the light at its middle. Its sky is turned by its `uSkinPupil.x` (`skyTurns`). */
export function nightOpal(o: { cloud: THREE.ColorRepresentation; heart: THREE.ColorRepresentation; lit?: number }) {
  const made = real(phys(0xffffff, { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.9, vertexColors: true, emissive: 0xffffff, emissiveIntensity: o.lit ?? 1 }), { skin: { kind: "whorl", tint: o.cloud, glow: o.heart } });
  made.userData.sky = true;
  return made;
}

/** Turns the sky in every night opal under `root`: by how much, each frame; back as it was built when it is still. */
export function skyTurns(piece: { whenStill(put: () => void): void }, root: THREE.Object3D) {
  type Sky = { uSkinPupil: { value: THREE.Vector2 } };
  let skies: Set<Sky> | null = null;
  const set = (turn: number) => { for (const sky of skies ?? []) sky.uSkinPupil.value.x = turn; };
  piece.whenStill(() => set(0));
  return (turn: number) => {
    if (!skies) {
      skies = new Set();
      root.traverse(object => { const material = (object as THREE.Mesh).material as THREE.Material | undefined; if (material && !Array.isArray(material) && material.userData.skin && material.userData.sky) skies!.add(material.userData.skin as Sky); });
    }
    set(turn);
  };
}

// ------------------------------------------------------------------ obsidian

/** Faces of their own corners, so that each is flat. */
function faceted(points: readonly V3[], index: readonly number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(index.flatMap(i => [...points[i]]), 3));
  g.setIndex(index.map((_, i) => i));
  g.computeVertexNormals();
  return g;
}

/** Counter-clockwise as it is looked at. */
const facing = (line: readonly V2[]) => (line.reduce((s, [x, y], i) => { const [u, v] = line[(i + 1) % line.length]; return s + x * v - u * y; }, 0) < 0 ? [...line].reverse() : [...line]);

/**
 * A plate struck from a lump of obsidian, facing +Z: `outline` is its edge,
 * from which flakes have been taken all round, long and short by turns, up to
 * a spine. `even` 1 is polished after: a smooth dome with a sharp edge.
 */
export function flaked(outline: readonly V2[], thick: number, colour: THREE.ColorRepresentation, material: THREE.Material, o: { bend?: Bend; middle?: V2; seed?: number; even?: boolean; back?: boolean } = {}) {
  const line = facing(outline), n = line.length, seed = o.seed ?? 0;
  const [mx, my] = o.middle ?? [line.reduce((s, p) => s + p[0], 0) / n, line.reduce((s, p) => s + p[1], 0) / n];
  const put = (x: number, y: number, z: number): V3 => [x, y, z - (o.bend?.x ? (x * x) / (2 * o.bend.x) : 0) - (o.bend?.y ? (y * y) / (2 * o.bend.y) : 0)];
  const rings: ReadonlyArray<readonly [number, number]> = o.even ? [[1, 0], [0.94, 0.5], [0.74, 0.88], [0.4, 1.02]] : [[1, 0], [0.8, 0.62], [0.42, 0.98]];
  const points: V3[] = rings.flatMap(([keep, up], r) => line.map(([x, y], i) => {
    const bite = o.even || !r ? 0 : (wobble(i * 3.7 + r * 11 + seed) - 0.5) * 0.2 + (i % 2 ? 0.05 : -0.05), k = keep + bite;
    return put(mx + (x - mx) * k, my + (y - my) * k, thick * (up - bite * 0.7));
  }));
  const index: number[] = [];
  for (let r = 0; r < rings.length - 1; r += 1) for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n, a = r * n + i, b = r * n + j;
    if ((i + r) % 2) index.push(a, b, b + n, a, b + n, a + n); else index.push(a, b, a + n, b, b + n, a + n);
  }
  const last = (rings.length - 1) * n, top = points.push(put(mx, my, thick * (o.even ? 1.06 : 1.02))) - 1;
  for (let i = 0; i < n; i += 1) index.push(last + i, last + ((i + 1) % n), top);
  if (o.back !== false) { const under = points.push(put(mx, my, -0.32 * thick)) - 1; for (let i = 0; i < n; i += 1) index.push((i + 1) % n, i, under); }
  if (!o.even) return mesh(painted(faceted(points, index), colour), material);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return mesh(painted(g, colour), material);
}

/** A round thing turned in obsidian, up +Y: (radius, height) pairs; `sides` few and it is faceted. */
export function turnedStone(profile: ReadonlyArray<readonly [number, number]>, colour: THREE.ColorRepresentation | ((y: number, out: THREE.Color) => void), material: THREE.Material, sides = 10, flat = sides < 9) {
  let g: THREE.BufferGeometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)), sides);
  if (flat) { const was = g; g = was.toNonIndexed(); was.dispose(); g.computeVertexNormals(); g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); }
  return mesh(painted(g, typeof colour === "function" ? (_x, y, _z, c) => colour(y, c) : colour), material);
}

// --------------------------------------------------------------------- agate

export type Geode = {
  /** Its colours from its first band in to its heart. */
  from: THREE.ColorRepresentation;
  to: THREE.ColorRepresentation;
  bend?: Bend;
  middle?: V2;
  /** How deep its heart is hollowed, of its thickness. */
  hollow?: number;
  seed?: number;
  /** How far in its heart is. */
  steps?: readonly number[];
  back?: boolean;
};

/** A slice of a hollow stone, facing +Z: `outline` its rind, its bands polished, its heart sunk. Its points say where on it they are. */
export function geode(outline: readonly V2[], thick: number, o: Geode, material: THREE.Material) {
  const line = facing(outline), n = line.length, hollow = o.hollow ?? 1.2, id = (((o.seed ?? 0) * 0.618 + 0.21) % 1) * 0.96;
  const [mx, my] = o.middle ?? [line.reduce((s, p) => s + p[0], 0) / n, line.reduce((s, p) => s + p[1], 0) / n];
  const steps = o.steps ?? [0, 0.035, 0.085, 0.1, 0.4, 0.68, 0.8, 1], up = (t: number) => (t < 0.02 ? -0.15 : t < 0.09 ? 0.95 + 0.2 * Math.sin((t / 0.09) * Math.PI) : 0.86 - hollow * smoothly(0.62, 0.92, t));
  const a = new THREE.Color(o.from), b = new THREE.Color(o.to), c = new THREE.Color();
  const points: number[] = [], rest: number[] = [], colours: number[] = [], index: number[] = [];
  steps.forEach((t, r) => {
    // Its seam runs down the back of its angle: the first point comes round again at the end.
    for (let i = 0; i <= n; i += 1) {
      const [x0, y0] = line[i % n], rough = t < 0.09 && t > 0 ? (wobble(i % n + r * 7) - 0.5) * 0.05 : 0, keep = 1 - t * (t < 0.1 ? 0.9 : 1) + rough;
      const x = mx + (x0 - mx) * keep, y = my + (y0 - my) * keep;
      points.push(x, y, thick * up(t) - (o.bend?.x ? (x * x) / (2 * o.bend.x) : 0) - (o.bend?.y ? (y * y) / (2 * o.bend.y) : 0));
      rest.push(t, (i / n) * 2 - 1, 100 + id);
      c.copy(a).lerp(b, smoothly(0.12, 0.8, t));
      colours.push(c.r, c.g, c.b);
      if (r < steps.length - 1 && i < n) { const p = r * (n + 1) + i; index.push(p, p + 1, p + n + 1, p + 1, p + n + 2, p + n + 1); }
    }
  });
  if (o.back !== false) {
    const under = points.length / 3;
    points.push(mx, my, -thick * 0.4); rest.push(0.01, 0, 100 + id); colours.push(a.r, a.g, a.b);
    for (let i = 0; i < n; i += 1) index.push(i + 1, i, under);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute("realRest", new THREE.Float32BufferAttribute(rest, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return mesh(g, material);
}

/** Crystals standing in a round `r` across, facing +Z, their points drawn together a little: the tallest in the middle. */
export function druse(r: number, tall: number, n: number, material: THREE.Material, o: { seed?: number; lean?: number; flat?: number; sides?: number; stretch?: number } = {}) {
  const seed = o.seed ?? 0, lean = o.lean ?? 0.5;
  return group(...Array.from({ length: n }, (_, i) => {
    // Laid out as a sunflower's seeds are: none on another.
    const far = Math.sqrt((i + 0.35) / n), a = i * 2.39996 + seed, w = wobble(i * 5.1 + seed), h = tall * (1.1 - far * 0.62) * (0.72 + w * 0.5);
    const one = mesh(growthCut(r * (0.2 + (1 - far) * 0.1) * (0.8 + w * 0.4), h, i + seed, o.sides ?? 5), material);
    const x = Math.cos(a) * far * r * 0.82, y = Math.sin(a) * far * r * 0.82 * (o.stretch ?? 1);
    one.position.set(x, y, -(o.flat ?? 0) * far * far * r);
    one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * far * lean + (w - 0.5) * 0.3, Math.sin(a) * far * lean + (wobble(i + seed * 3) - 0.5) * 0.3, 1).normalize());
    return one;
  }));
}

/** Crystals growing out of something in a row or a clump: each where it stands, which way, how thick and how tall. */
export const growths = (list: ReadonlyArray<readonly [at: V3, way: V3, r: number, h: number]>, material: THREE.Material, seed = 0, sides = 5) => group(...list.map(([at, way, r, h], i) => {
  const one = mesh(growthCut(r, h, i + seed, sides), material, ...at);
  one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...way).normalize());
  return one;
}));

// --------------------------------------------------------------------- shell

export type Whorl = {
  turns: number;
  /** How far its turn's middle is from its axis at its lip, and how thick the turn is there. */
  r: number;
  thick: number;
  /** How many times bigger each turn is than the one before it. */
  grow: number;
  /** How tall it stands on its axis, its tip up +Y; nothing, it lies flat, its axis +Z. */
  tall?: number;
  /** Laid flat, how far its first turns stand proud of its last, of how thick that is. */
  spire?: number;
  /** Its turn's own shape: how deep it is along the axis, of its thickness. */
  deep?: number;
  /** 1 its turn is round; less, squarer, so that each turn is a step up to the next. */
  square?: number;
  /** Knobs on its shoulder, to a turn. */
  knobs?: number;
  knob?: number;
  /** Where round its axis its lip is. */
  lip?: number;
  /** How far the lip flares. */
  flare?: number;
  colour: Tint;
  /** 1 porcelain, 2 night opal. */
  picture?: 1 | 2;
  seed?: number;
  rows?: number;
  around?: number;
  /** The colour inside its mouth, at its lip and deep in. */
  inside?: readonly [THREE.ColorRepresentation, THREE.ColorRepresentation];
};

export type Shell = {
  shell: THREE.Group;
  /** Where its skin is, `t` along it and `v` round it (0 its back), `lift` out of it; and which way is out. */
  on: (t: number, v: number, lift?: number) => { at: V3; out: V3; along: V3 };
  /** The middle of its mouth, which way it opens, how big it is. */
  mouth: { at: V3; out: V3; r: number };
};

/** A shell: one turn on another, each a fixed number of times bigger than the last, as every one of them grows. */
export function whorl(o: Whorl, material: THREE.Material): Shell {
  const { turns, r, thick, grow } = o, deep = o.deep ?? 1, tall = o.tall ?? 0, lip = o.lip ?? 0, square = o.square ?? 1, rows = o.rows ?? Math.round(turns * 20), around = o.around ?? 13, flare = o.flare ?? 0;
  const sizeAt = (t: number) => grow ** ((t - 1) * turns);
  const place = (t: number, v: number, lift = 0): V3 => {
    const s = sizeAt(t), a = lip + (t - 1) * turns * TAU, f = v * Math.PI;
    const knob = o.knobs ? Math.max(0, Math.sin((t - 1) * turns * o.knobs * TAU)) ** 3 * Math.exp(-(((v + 0.28) / 0.13) ** 2)) * (o.knob ?? 0.25) : 0;
    const open = 1 + flare * smoothly(0.965, 1, t);
    const w = thick * s * (1 + knob) * open + lift, cut = (x: number) => Math.sign(x) * Math.abs(x) ** square, out = r * s + cut(Math.cos(f)) * w, up = cut(Math.sin(f)) * w * deep;
    // (Laid flat, a small spire: its inner turns a little proud of the outer, as the eye expects.)
    return tall ? [Math.cos(a) * out, tall * (1 - s) - up, Math.sin(a) * out] : [Math.cos(a) * out, Math.sin(a) * out, up + thick * (o.spire ?? 0.22) * (1 - s)];
  };
  const points: number[] = [], rest: number[] = [], colours: number[] = [], index: number[] = [], c = new THREE.Color(), z = (o.picture ?? 1) * 100 + (((o.seed ?? 0) * 0.618 + 0.21) % 1) * 0.96;
  // Its first turns are small: fewer rows of points there.
  for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= around; j += 1) {
    const t = lerp(0.02, 1, (i / rows) ** 0.82), v = (j / around) * 2 - 1;
    points.push(...place(t, v)); rest.push(t, v, z); o.colour(t, v, c); colours.push(c.r, c.g, c.b);
    if (i < rows && j < around) { const a = i * (around + 1) + j, b = a + around + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const make = (p: number[], q: number[], k: number[], ix: number[], out: V3, at: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("realRest", new THREE.Float32BufferAttribute(q, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(k, 3));
    g.setIndex(ix); g.computeVertexNormals();
    const n = g.attributes.normal as THREE.BufferAttribute;
    if (n.getX(at) * out[0] + n.getY(at) * out[1] + n.getZ(at) * out[2] < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); g.computeVertexNormals(); }
    return g;
  };
  const on = (t: number, v: number, lift = 0) => {
    const p = new THREE.Vector3(...place(t, v)), a = new THREE.Vector3(...place(Math.min(1, t + 0.002), v)).sub(p), b = new THREE.Vector3(...place(t, v + 0.02)).sub(p), n = a.clone().cross(b).normalize();
    const s = sizeAt(t), turn = lip + (t - 1) * turns * TAU, middle = tall ? new THREE.Vector3(Math.cos(turn) * r * s, tall * (1 - s), Math.sin(turn) * r * s) : new THREE.Vector3(Math.cos(turn) * r * s, Math.sin(turn) * r * s, thick * (o.spire ?? 0.22) * (1 - s));
    if (n.dot(p.clone().sub(middle)) < 0) n.negate();
    const at = p.addScaledVector(n, lift);
    a.normalize();
    return { at: [at.x, at.y, at.z] as V3, out: [n.x, n.y, n.z] as V3, along: [a.x, a.y, a.z] as V3 };
  };
  const mid = Math.floor(rows * 0.9) * (around + 1) + Math.round(around / 2), t0 = rest[mid * 3], v0 = rest[mid * 3 + 1], parts = [mesh(make(points, rest, colours, index, on(t0, v0).out, mid), material)];
  const end = lip, way: V3 = tall ? [-Math.sin(end), 0, Math.cos(end)] : [-Math.sin(end), Math.cos(end), 0];
  if (o.inside) {
    // Its mouth: back in from its lip, pearl and then dark. All of it is its lip to the shader: no lines of its growing are drawn in there.
    const p: number[] = [], q: number[] = [], k: number[] = [], ix: number[] = [], one = new THREE.Color(o.inside[0]), two = new THREE.Color(o.inside[1]), deepIn = [[1, 1], [0.996, 0.86], [0.975, 0.78], [0.93, 0.6], [0.9, 0.01]] as const;
    deepIn.forEach(([t, keep], i) => {
      for (let j = 0; j <= around; j += 1) {
        const v = (j / around) * 2 - 1, e = place(t, v), s = sizeAt(t), a = lip + (t - 1) * turns * TAU, m: V3 = tall ? [Math.cos(a) * r * s, tall * (1 - s), Math.sin(a) * r * s] : [Math.cos(a) * r * s, Math.sin(a) * r * s, 0];
        p.push(lerp(m[0], e[0], keep), lerp(m[1], e[1], keep), lerp(m[2], e[2], keep)); q.push(1, v, 100.2);
        c.copy(one).lerp(two, smoothly(0.5, 3, i)); k.push(c.r, c.g, c.b);
        if (i < deepIn.length - 1 && j < around) { const x = i * (around + 1) + j, y = x + around + 1; ix.push(x, x + 1, y, x + 1, y + 1, y); }
      }
    });
    parts.push(mesh(make(p, q, k, ix, way, around + 1 + Math.round(around / 2)), material));
  }
  const at: V3 = tall ? [Math.cos(end) * r, 0, Math.sin(end) * r] : [Math.cos(end) * r, Math.sin(end) * r, 0];
  return { shell: group(...parts), on, mouth: { at, out: way, r: thick * (1 + flare) } };
}

/** A cord of metal or light laid along a shell's turn, at `v` round it, `lift` proud of it. */
export function alongWhorl(one: Shell, from: number, to: number, v: number, r: number, material: THREE.Material, o: { lift?: number; steps?: number; sides?: number } = {}) {
  const steps = o.steps ?? 60, points = Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector3(...one.on(lerp(from, to, i / steps), v, o.lift ?? 0).at));
  const g = taperedTube(new THREE.CatmullRomCurve3(points), t => r * (0.35 + 0.65 * smoothly(0, 0.5, t)) * (t > 0.96 ? Math.max(0.2, (1 - t) / 0.04) : 1), steps, o.sides ?? 5);
  g.deleteAttribute("uv");
  return mesh(g, material);
}
