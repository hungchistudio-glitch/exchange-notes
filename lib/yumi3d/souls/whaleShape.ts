import * as THREE from "three";

import { Mouth } from "../companions";
import { energy } from "../forms/crystal";
import { stone } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { group, mesh, phys, std } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { carved, coatMaterial, growsOut } from "../skin/field";
import { animal } from "./creatures";
import { turned } from "../forms/kit";
import { ball, frontOf, stroke, tube, type FoxEyes, type V3 } from "./foxShape";
import { asLimb } from "./limbs";
import { bareHead, seatEyes, surfaceOf } from "./seaShape";
import { silver, STAR } from "./silverShape";

/* =========================================================
   The star whale, sculpted (Chi, 2026-12-16: 神 白銀與星光 · 星鯨 星圖盾、
   銀河胸甲).

   What it was: a tube with a ball for a head, white as far as its middle, two
   flattened balls for a tail; grown up, a duck's bill.

   What a whale is: a broad upper jaw, low and long, a ridge down the middle
   of it to its blowhole and small knobs along its edge; under it a throat far
   bigger, pleated from its chin to its belly; its mouth a long line that
   rises under its eye, so that it is always about to smile; its eye small and
   wise at the corner of that line; arms as long as a third of it, scalloped
   in front; flukes as wide as a wing. Its back is the night: the stars are
   deep in it (realism/skin.ts, "night").

   Head units as `animal` has them: a skull about half a unit in radius,
   facing +Z; the body runs back along -Z from the origin, its back up.
   hatchlings.ts (the calf in her ear) and forms/starWhale.ts dress it.
   ========================================================= */

const SIDES = [-1, 1] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const BACK = 0x12226e, DEEP = 0x0a1446, BELLY = 0xdde8ff, CLOUD = 0x6a52f0, SHINE = 0x9fd4ff;

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.122, iris: 0x58b6ff, deep: 0x0e2f86, pupil: [0.7, 0.7], lid: -0.24, low: -0.32, slant: -0.08, lit: 0.42, fine: 0.7 },
  1: { size: 0.12, iris: 0x58b6ff, deep: 0x0e2f86, pupil: [0.68, 0.68], lid: -0.22, low: -0.3, slant: -0.08, lit: 0.45, fine: 0.8 },
  2: { size: 0.108, iris: 0x5cbcff, deep: 0x0c2c80, pupil: [0.64, 0.64], lid: -0.12, low: -0.3, slant: -0.05, lit: 0.48 },
  3: { size: 0.102, iris: 0x62c4ff, deep: 0x0c2c80, pupil: [0.6, 0.62], lid: -0.04, low: -0.28, slant: -0.03, lit: 0.5 },
  4: { size: 0.1, iris: 0x7ed0ff, deep: 0x1238a0, pupil: [0.54, 0.6], lid: 0, low: -0.28, slant: 0, lit: 0.62 },
};

/** What a form of it is made of, once each. `scale` is how big its stars are beside the whole of it. */
export function whaleDress(o: { scale?: number; stars?: number; pleats?: number; lit?: number; metalScale?: number; metalLit?: number } = {}) {
  const hide = (colour: number, bare = false) => real(phys(colour, { roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.95, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), {
    skin: { kind: "night", tint: CLOUD, glow: SHINE, pupil: [o.stars ?? 0.6, o.pleats ?? 1], scale: o.scale, flow: [0, 0, -1], ...(bare ? { bare: true } : {}) },
  });
  return {
    // Its arms and its flukes, dark over and pale under: colours in their points (`blade`), and no part of the skin.
    fin: coatMaterial(real(phys(0xffffff, { roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.95, vertexColors: true, emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.8 }), { skin: { kind: "night", tint: CLOUD, glow: SHINE, pupil: [(o.stars ?? 0.6) * 1.6, 0], scale: o.scale, flow: [0, 0, -1], bare: true } }), false),
    back: hide(BACK), belly: hide(BELLY),
deep: hide(DEEP), face: hide(BACK, true),
    metal: silver({ scale: o.metalScale, lit: o.metalLit }),
    jewel: stone(0x9fdcff, 0x1a3fd0, { lit: 1.15 }),
    light: energy(STAR, 1.7),
    // What it blows: water with a light in it, blue enough to be seen on a pale page.
    water: stone(0xd2f1ff, 0x7fb4ff, { lit: 1.15 }),
    lid: phys(0x0f1d62, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    line: std(0x0c1746, 0, 0.5),
    blush: hide(0xffa9c6, true),
  };
}
export type WhaleDress = ReturnType<typeof whaleDress>;

export type WhaleHead = Head & {
  /** A point on its head, met from far out along `way` toward `to`. */
  on: (to: V3, way: V3, far?: number, lift?: number) => V3;
  front: (x: number, y: number) => number;
  /** Where it blows. */
  blow: V3;
};

export function whaleHead(stage: 0 | 1 | 2 | 3 | 4, d: WhaleDress, o: { scale: number; at: V3; calm?: number; blush?: boolean }): WhaleHead {
  const k = [0, 0.2, 0.7, 0.9, 1][stage], eyes = EYES[stage];
  const look = bareHead(animal({ fur: BACK, pale: BELLY, ears: "none", muzzle: 0, eye: eyes.size, wide: 1, calm: o.calm })), { head } = look;
  const upper = [
    ball(d.back, [0, lerp(0.1, 0.09, k), -0.13], [lerp(0.5, 0.48, k), lerp(0.4, 0.37, k), 0.44]),
    // Its upper jaw: one broad low dome, its lip as wide as its brow.
    ball(d.face, [0, 0.085, 0.16], [lerp(0.43, 0.42, k), lerp(0.25, 0.225, k), lerp(0.36, 0.4, k)]),
    ball(d.face, [0, 0.035, lerp(0.31, 0.36, k)], [lerp(0.31, 0.3, k), lerp(0.135, 0.125, k), 0.2]),
  ];
  const lower = [
    // Its throat, fuller than all the rest of it.
    ball(d.belly, [0, lerp(-0.19, -0.18, k), 0.03], [lerp(0.45, 0.435, k), lerp(0.29, 0.285, k), 0.46]),
    ball(d.belly, [0, lerp(-0.135, -0.125, k), lerp(0.27, 0.31, k)], [lerp(0.34, 0.33, k), lerp(0.19, 0.175, k), lerp(0.26, 0.275, k)]),
  ];
  const skull = [...upper, ...lower];
  head.add(...skull);
  const front = frontOf(skull), on = surfaceOf(skull);

  // Its mouth: from one eye to the other, low in front, its corners lifted: it is always about to smile.
  const lipY = (u: number) => lerp(-0.052, -0.045, k) - 0.008 * Math.sin(Math.min(1, Math.abs(u) / 0.7) * Math.PI) + lerp(0.06, 0.034, k) * Math.max(0, (Math.abs(u) - 0.4) / 0.6) ** 1.7;
  const mouthLine = Array.from({ length: 21 }, (_, i) => { const u = i / 10 - 1, a = u * lerp(0.84, 0.6, k); return on([0, lipY(u), 0.06], [Math.sin(a), 0, Math.cos(a)], 1.1, lerp(0.017, 0.007, k)); });
  head.add(growsOut(stroke(d.line, mouthLine, lerp(0.016, 0.0135, k), 44)));

  // Its eyes, at the corners of that line and a little above it.
  seatEyes(look, on, { eyes, at: [lerp(0.3, 0.27, k), lerp(0.075, 0.075, k)], turn: lerp(0.76, 0.56, k), coat: d.face, deep: d.deep, lid: d.lid, colour: BACK, proud: lerp(0.1, -0.46, k) });

  if (o.blush) for (const side of SIDES) { const p = on([side * 0.2, -0.1, 0.1], [side * 0.72, 0, 0.8], 1); head.add(ball(d.blush, [p[0] * 0.955, p[1], p[2] * 0.955], [0.062, 0.044, 0.05])); }
  // Two slits to blow through, and the lip before them.
  const blow: V3 = on([0, 0, lerp(-0.1, -0.08, k)], [0, 1, 0.04], 0.9);
  for (const side of SIDES) head.add(carved(tube(d.deep, [[side * 0.018, blow[1] + 0.004, blow[2] + 0.055], [side * 0.034, blow[1] + 0.004, blow[2]], [side * 0.06, blow[1] - 0.006, blow[2] - 0.05]], [0.008, 0.017, 0.008], 6, 6)));

  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  const lips: V3 = [0, lipY(0) - 0.012, front(0, lipY(0)) - 0.004];
  return { look, mouth: new Mouth(head, lips, 0.07, 10), face, on, front, blow };
}

type Blade = {
  /** Where it is across itself at `u`, and its front edge, its back edge, how thick it is and how high it stands there. */
  x: (u: number) => number; lead: (u: number) => number; trail: (u: number) => number; thick: (u: number) => number; rise: (u: number) => number;
  /** From where to where, and in how many steps. */
  from: number; to: number; rows: number; around?: number;
};

/** A fin as a wing is made: thick near its front edge, drawn out thin behind, dark over and pale under. */
function blade(o: Blade, material: THREE.Material, plain = false) {
  const n = o.around ?? 12, points: number[] = [], colours: number[] = [], index: number[] = [], dark = new THREE.Color(BACK), deep = new THREE.Color(DEEP), pale = new THREE.Color(BELLY), c = new THREE.Color();
  for (let i = 0; i <= o.rows; i += 1) {
    const u = o.from + (o.to - o.from) * (i / o.rows), z0 = o.lead(u), z1 = o.trail(u), th = o.thick(u);
    for (let j = 0; j < n; j += 1) {
      const a = (j / n) * Math.PI * 2, t = (1 - Math.cos(a)) / 2, high = Math.sin(a) * Math.sqrt(t) * (1.06 - t) * 1.5 * 0.5 + Math.sin(a) * 0.16;
      points.push(o.x(u), o.rise(u) + high * th, z0 + (z1 - z0) * t);
      // Under it: pale from its root nearly to its tips and its back edge.
      const under = plain ? 0 : THREE.MathUtils.smoothstep(-Math.sin(a), 0.1, 0.62) * (1 - THREE.MathUtils.smoothstep(Math.abs(u), 0.6, 0.94)) * (1 - THREE.MathUtils.smoothstep(t, 0.74, 0.96));
      c.copy(dark).lerp(deep, THREE.MathUtils.smoothstep(Math.abs(u), 0.5, 1) * 0.5).lerp(pale, under);
      colours.push(c.r, c.g, c.b);
      if (i < o.rows) { const p = i * n + j, q = i * n + ((j + 1) % n); index.push(p, q, p + n, q, q + n, p + n); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  // Faces out whichever way it was swept.
  const p = g.getAttribute("position"), v = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i), mid = Math.floor(o.rows / 2) * n, top = v(mid + Math.floor(n / 4));
  const face = v(mid + Math.floor(n / 4) + 1).sub(top).cross(v(mid + Math.floor(n / 4) + n).sub(top));
  if (face.y * Math.sign(top.y - v(mid + Math.floor((n * 3) / 4)).y || 1) < 0) g.setIndex(index.flatMap((_, i) => (i % 3 ? [] : [index[i], index[i + 2], index[i + 1]])));
  g.computeVertexNormals();
  return mesh(g, material);
}

/**
 * Its flukes, their root at the origin: out to each side and swept back along
 * -Z, a notch between them, `w` from the middle to a tip.
 */
export function flukes(w: number, d: WhaleDress, o: { thick?: number; up?: number; rows?: number } = {}) {
  const thick = o.thick ?? 0.1, up = o.up ?? 0.16;
  const fan = blade({
    from: -1, to: 1, rows: o.rows ?? 30,
    x: u => w * Math.sign(u) * Math.sin(Math.abs(u) * 1.28) / Math.sin(1.28),
    lead: u => w * (0.17 - 0.1 * Math.abs(u) - 0.66 * Math.abs(u) ** 2.1),
    // A notch, two full curves out of it, drawn in again toward its tips; its edge worn.
    trail: u => { const a = Math.abs(u); return w * (-0.2 - 0.27 * Math.min(1, a / 0.34) ** 0.62 - 0.14 * Math.max(0, a - 0.34) ** 1.2 + 0.016 * Math.sin(a * 31) * (1 - a)) * (1 - 0.02 * a); },
    thick: u => w * thick * (1 - Math.abs(u) ** 1.6 * 0.86) * 2,
    rise: u => w * up * (Math.abs(u) ** 1.7 - 0.24 * Math.abs(u) ** 6),
  }, d.fin);
  return group(fan, ball(d.back, [0, 0, w * 0.02], [w * 0.15, w * 0.1, w * 0.2]));
}

/** An arm of it, its root at the origin, `l` long, out to its own side along X, its back up: knuckled in front, swept back. */
export function flipper(l: number, side: number, d: WhaleDress, o: { wide?: number; thick?: number; sweep?: number; knobs?: number; rows?: number } = {}) {
  const w = l * (o.wide ?? 0.17), thick = o.thick ?? 0.36, sweep = o.sweep ?? 0.3, knobs = o.knobs ?? 6, rows = o.rows ?? Math.max(18, knobs * 4);
  const wide = (u: number) => Math.sqrt(Math.max(0.0004, 1 - u ** 3.4)) * (0.82 + 0.5 * u * (1 - u) * 1.6);
  return blade({
    from: 0, to: 1, rows,
    x: u => side * l * u,
    lead: u => w * wide(u) * (1 + 0.13 * Math.abs(Math.sin(u * Math.PI * knobs)) ** 0.8 * Math.min(1, u * 6)) - l * sweep * u ** 1.5,
    trail: u => -w * 0.82 * wide(u) - l * sweep * u ** 1.5,
    thick: u => w * thick * 2 * (1 - 0.72 * u ** 1.4),
    rise: u => -l * 0.05 * Math.sin(u * Math.PI) + l * 0.05 * u * u,
  }, d.fin);
}

export type WhaleBody = { trunk: THREE.Group; tail: THREE.Group; fins: THREE.Group[]; /** A point beside its body, laid on it. */ lay: (p: V3, out: V3) => V3; /** On its back: `t` from its nape to its tail, `a` round from its spine. */ spine: (t: number, a: number, lift?: number) => { at: V3; out: V3 } };

/** Its body, back along -Z: `l` from nape to flukes, `r` at its fullest. Its flukes and its arms are on pivots of their own. */
export function whaleBody(l: number, r: number, d: WhaleDress, o: { flukes?: number; arms?: number; rise?: number; sweep?: number } = {}): WhaleBody {
  const rise = o.rise ?? 0.12;
  const line: V3[] = [[0, 0, r * 0.5], [0, 0, -l * 0.12], [0, rise * l * 0.06, -l * 0.36], [0, rise * l * 0.3, -l * 0.62], [0, rise * l * 0.68, -l * 0.84], [0, rise * l, -l]];
  const radii = [r * 0.94, r, r * 0.95, r * 0.66, r * 0.34, r * 0.19];
  const back = tube(d.back, line, radii, 20, 12);
  const belly = tube(d.belly, line.slice(0, 5).map(([x, y, z], i) => [x, y - r * [0.3, 0.32, 0.33, 0.26, 0.08][i], z] as V3), [r * 0.8, r * 0.85, r * 0.76, r * 0.45, r * 0.15], 18, 10);
  // A small fin, far back on it; the keel behind that.
  const fin = turned(blade({
    from: 0, to: 1, rows: 9, around: 10,
    x: u => r * 0.66 * Math.sin(u * 1.45), lead: u => r * (0.44 - 1.06 * u ** 1.3), trail: u => r * (-0.4 + 0.16 * Math.sin(u * Math.PI) - 0.25 * u ** 1.4), thick: u => r * 0.26 * (1 - 0.75 * u), rise: () => 0,
  }, d.fin, true), 0, 0, Math.PI / 2);
  const at = new THREE.CatmullRomCurve3(line.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const seat = at.getPoint(0.6);
  fin.position.set(0, seat.y + r * 0.5, seat.z);
  const trunk = group(back, belly, fin), on = surfaceOf([back]);
  const tail = group(flukes(o.flukes ?? l * 0.36, d));
  tail.position.set(0, rise * l, -l);
  const fins = SIDES.map(side => {
    const pivot = group(flipper(o.arms ?? l * 0.4, side, d, { sweep: o.sweep ?? 0.55 }));
    pivot.position.set(side * r * 0.74, -r * 0.42, -l * 0.1);
    pivot.rotation.z = side * -0.42;
    return pivot;
  });
  const spine = (t: number, a: number, lift = 0) => {
    const p = at.getPoint(0.12 + t * 0.8), out: V3 = [Math.sin(a), Math.cos(a), 0];
    return { at: on([p.x, p.y, p.z], out, r * 2.2, lift), out };
  };
  // (Its fins are its hands.)
  SIDES.forEach((side, i) => asLimb(side > 0 ? "hand" : "far", fins[i], { up: [0, side * 0.25, side * 0.95], root: "own" }));
  return { trunk, tail, fins, spine, lay: (p, out) => on(p, out, r * 1.4, r * 0.012) };
}

/** A fountain of starlight up +Y from the origin, `h` high: thin streams that part and fall over, a star at the end of each. */
export function fountain(h: number, water: THREE.Material, n = 7) {
  return group(...Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + 0.4, far = h * (i % 2 ? 0.3 : 0.46), top = h * (i % 2 ? 1 : 0.84), x = Math.cos(a), z = Math.sin(a);
    const points: V3[] = [[0, 0, 0], [x * far * 0.06, top * 0.46, z * far * 0.06], [x * far * 0.34, top * 0.9, z * far * 0.34], [x * far * 0.74, top * 0.93, z * far * 0.74], [x * far, top * 0.74, z * far]];
    const stream = tube(water, points, [h * 0.019, h * 0.0165, h * 0.0135, h * 0.0095, h * 0.004], 18, 5);
    stream.geometry.deleteAttribute("uv");
    const drop = mesh(shapes.octahedron(h * 0.04, 0), water, ...points[4]);
    drop.geometry.deleteAttribute("uv");
    drop.scale.y = 1.4;
    return growsOut(group(stream, drop));
  }));
}
