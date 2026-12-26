import * as THREE from "three";

import { Mouth } from "../companions";
import { gold } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { group, mesh, phys, std } from "../outfitKit";
import { animal, Tendril } from "./creatures";
import { ball, frontOf, type FoxEyes, type V3 } from "./foxShape";
import { sheet } from "./insectShape";
import { bareHead, finFilm, ice, jelly, seatEyes, slick, smile, smoothly, surfaceOf } from "./seaShape";

/* =========================================================
   The jellyfish, sculpted (Chi, 2026-12-15: 水 海玻璃與冰 · 水母 透明鐘罩頭盔、
   水晶盾).

   What it was: half a ball of clear plastic with a ring stuck on its rim,
   four doughnuts inside and bars of one thickness hanging from it.

   What a jellyfish is: a bell, two clear skins with water between them,
   canals run down it and branch before its rim, which is cut in lappets, a
   small light in each; its heart seen through it, four loops that glow like a
   clover; from under it arms, ribbons ruffled all down their edges; and
   threads, as fine as hair. Nothing on it keeps still.

   From the adult on it has a face, under its bell as under the brim of a hat.
   forms/jellyfish.ts and the one on her ear (companions.ts) dress it.
   ========================================================= */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const BODY = 0x92c2ff, PALE = 0xe3ecff, VIOLET = 0xa488ff, ROSE = 0xff5db4, AURORA = 0x2fe0b4;
const BELL = 1, FRILL = 2;

export const EYES: Record<1 | 2 | 3 | 4, FoxEyes> = {
  1: { size: 0.15, iris: 0x8f86ff, deep: 0x241468, pupil: [0.72, 0.74], lid: -0.26, low: -0.32, slant: -0.05, lit: 0.46 },
  2: { size: 0.142, iris: 0x8f86ff, deep: 0x241468, pupil: [0.66, 0.68], lid: -0.2, low: -0.3, slant: -0.05, lit: 0.5 },
  3: { size: 0.142, iris: 0x8f86ff, deep: 0x241468, pupil: [0.62, 0.66], lid: -0.18, low: -0.28, slant: -0.03, lit: 0.56, fine: 0.85 },
  4: { size: 0.14, iris: 0x9a92ff, deep: 0x2c1a80, pupil: [0.6, 0.66], lid: -0.22, low: -0.3, slant: -0.02, lit: 0.72, fine: 0.85 },
};

/** What a form of it is made of, once each, so that its parts are drawn together. */
export function dressOf(o: { lit?: number; clear?: number; scale?: number } = {}) {
  const lit = o.lit ?? 0.9;
  return {
    bell: jelly(0x6fbcff, 0x8358ff, { glow: 0x8f9cff, clear: o.clear ?? 0.56, lit }),
    /** The second skin, under it: rosier, thicker. */
    lining: jelly(0xd29cff, ROSE, { glow: 0xff9ad8, clear: 0.46, lit: lit * 0.9, near: true }),
    arm: jelly(0xff9fd8, 0xe84aa8, { glow: 0xff9ad8, clear: 0.9, lit }),
    thread: phys(0x86a8ff, { roughness: 0.42, transparent: true, opacity: 0.85, emissive: 0x4a68ff, emissiveIntensity: 0.4 * lit }),
    heart: phys(0xff6fc0, { roughness: 0.22, clearcoat: 0.9, emissive: 0xff3fa8, emissiveIntensity: 0.5 * lit }),
    aurora: finFilm({ ray: 0xc8fff0, glow: 0x18b09a, clear: 0.86, lit: lit * 0.8 }),
    flesh: (colour: number) => slick(colour, { spot: 0x7a86ff, spots: 0.2, glow: 0x6f8cff, lit: lit * 0.9, scale: o.scale ?? 0.05 }),
    lid: phys(0x7a9ff0, { roughness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.12 }),
    line: std(0x3a3f86, 0, 0.5),
    metal: gold(0xd9def2),
    crystal: ice(0xe3dcff, 0x5a3fd0, { lit: 1.05, frost: 0.08 }),
    glass: ice(0xbfe9ff, 0x2a6fd0, { lit: 1, frost: 0.75 }),
    lamp: phys(0xf2f6ff, { roughness: 0.3, emissive: 0xb8ccff, emissiveIntensity: 1.1 }),
    pearl: phys(0xf6f4ff, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.5, sheenColor: new THREE.Color(0xd8c8ff) }),
  };
}
export type Dress = ReturnType<typeof dressOf>;

export type Bell = {
  r: number;
  tall: number;
  /** How many lappets its rim is cut in, and how deep, of its radius. */
  lobes?: number;
  deep?: number;
  /** How far its rim stands out, as a hat's brim does. */
  flare?: number;
  /** Open at its top from here down: a skirt. */
  from?: number;
  /** How far a skirt's folds go in and out, of its radius, and how many. */
  pleat?: number;
  seed?: number;
  rows?: number;
  cols?: number;
  /** Without canals or lights: clear water. */
  plain?: boolean;
};

/** Where on a bell the point `t` down it (0 its crown, 1 its rim) and `v` round it (-1..1) is. Its rim is at y = 0. */
export function onBell(o: Bell, t: number, v: number): V3 {
  const u = lerp(o.from ?? 0, 1, t), a = u * Math.PI * 0.5, lobes = o.lobes ?? 16, way = v * Math.PI;
  const edge = smoothly(0.74, 1, u), scallop = Math.abs(Math.cos(way * lobes * 0.5)), fold = Math.sin(way * lobes * 0.5) * (o.pleat ?? 0) * u * u;
  const r = o.r * (Math.sin(a) ** 0.86 + (o.flare ?? 0.06) * edge + fold + 0.018 * edge * (scallop - 0.5));
  const y = o.tall * Math.cos(a) ** 1.08 - o.r * (o.deep ?? 0.09) * smoothly(0.86, 1, u) * scallop ** 0.7;
  return [Math.sin(way) * r, y, Math.cos(way) * r];
}

/** A bell, its crown up and its rim at the origin's height. */
export function bell(o: Bell, material: THREE.Material) {
  const lobes = o.lobes ?? 16, g = sheet({
    rows: o.rows ?? 14, cols: o.cols ?? lobes * 4, picture: o.plain ? 0 : BELL, seed: o.seed, colour: 0xffffff, closed: true, out: [0, 0.2, 1],
    // Closer together toward its rim, where its lappets are.
    at: (t, v) => onBell(o, t < 0.6 ? t * 1.1 : 0.66 + (t - 0.6) * 0.85, v),
  });
  return mesh(g, material);
}

/** A skirt of the same: from a waist at y = `top` out to `r` at its rim, y = 0, its folds deeper toward its hem. */
export function skirt(o: { top: number; waist: number; r: number; lobes?: number; pleat?: number; deep?: number; seed?: number; rows?: number; cols?: number; plain?: boolean }, material: THREE.Material) {
  const lobes = o.lobes ?? 14;
  return mesh(sheet({
    rows: o.rows ?? 10, cols: o.cols ?? lobes * 4, picture: o.plain ? 0 : BELL, seed: o.seed, colour: 0xffffff, closed: true, out: [0, 0.2, 1],
    at: (t, v) => {
      const way = v * Math.PI, wide = Math.sin(t * Math.PI * 0.5) ** 1.15, wave = Math.cos(way * lobes), scallop = Math.abs(Math.cos(way * lobes * 0.5));
      const r = lerp(o.waist, o.r, wide) * (1 + (o.pleat ?? 0.05) * wave * smoothly(0.1, 1, t));
      return [Math.sin(way) * r, o.top * (1 - t) ** 0.94 - o.r * (o.deep ?? 0.1) * smoothly(0.84, 1, t) * scallop ** 0.7, Math.cos(way) * r];
    },
  }), material);
}

/** Its heart: four loops round its middle, open outward like a clover, lying flat, `r` from its middle to their far sides. */
export function heart(r: number, material: THREE.Material, fine = 1) {
  return group(...[0, 1, 2, 3].map(i => {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, span = Math.PI * 1.5, points = Array.from({ length: 9 }, (_, n) => {
      // Ruffled, as they are: the loop goes in and out, up and down, along itself.
      const b = (n / 8 - 0.5) * span + Math.PI, s = 0.36 * r * (1 + 0.1 * Math.sin(n * 2.4));
      return new THREE.Vector3(r * 0.56 + Math.cos(b) * s, Math.sin(n * 1.7 + i) * r * 0.05, Math.sin(b) * s);
    });
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.round(18 * fine), r * 0.105, Math.round(7 * fine));
    g.deleteAttribute("uv");
    // Each leant up, so that it is seen for a loop from the side as well as from above.
    const loop = group(mesh(g, material)), one = group(loop);
    loop.rotation.z = 0.62;
    one.rotation.y = a;
    return one;
  }));
}

/** An arm from under its bell, a ribbon down +Y from the origin (turn it over), ruffled; it waves as a tail does. Its points wear `jelly`'s frill. */
export function ribbon(length: number, wide: number, material: THREE.Material, o: { segments?: number; seed?: number; folds?: number } = {}) {
  const segments = o.segments ?? 24, folds = o.folds ?? 5, seed = o.seed ?? 0;
  const arm = new Tendril(material, length, t => wide * 0.5 * (0.55 + 0.45 * smoothly(0, 0.14, t)) * (1 - 0.8 * t ** 1.5) * (1 + 0.36 * Math.sin(t * folds * Math.PI * 2 + seed)), segments, 2, true);
  const g = arm.mesh.geometry, z = FRILL * 100 + ((seed * 0.618 + 0.21) % 1) * 0.96, rest = new Float32Array((segments + 1) * 9), white = new Float32Array((segments + 1) * 9).fill(1);
  for (let i = 0; i <= segments; i += 1) for (let j = 0; j < 3; j += 1) rest.set([i / segments, j - 1, z], (i * 3 + j) * 3);
  g.deleteAttribute("uv");
  g.setAttribute("color", new THREE.BufferAttribute(white, 3));
  g.setAttribute("realRest", new THREE.BufferAttribute(rest, 3));
  return arm;
}

/** A thread, as fine as hair, thicker where a light sits in it. */
export function thread(length: number, r: number, material: THREE.Material, o: { segments?: number; around?: number } = {}) {
  return new Tendril(material, length, t => r * (1 - t * 0.6) * (1 + 0.5 * Math.max(0, Math.sin(t * 40)) ** 6), o.segments ?? 16, o.around ?? 4);
}

export type JellyHead = Head & { bell: THREE.Group; on: ReturnType<typeof surfaceOf>; front: (x: number, y: number) => number; rim: (a: number, lift?: number) => V3 };

/** Its face, round and soft, under its bell: the rim is its brim, its heart glows through its crown. */
export function jellyHead(stage: 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; calm?: number; bell?: Partial<Bell>; lining?: boolean; heart?: number; tilt?: number; up?: number }): JellyHead {
  const look = bareHead(animal({ fur: BODY, ears: "none", muzzle: 0, eye: EYES[stage].size, wide: 1, calm: o.calm })), { head } = look;
  const main = d.flesh(BODY), pale = d.flesh(PALE), deep = d.flesh(0x2a3480), blush = d.flesh(0xff9ccc);
  const skull = [
    ball(main, [0, 0.02, -0.02], [0.445, 0.41, 0.4]),
    ball(main, [0, -0.1, 0.06], [0.4, 0.3, 0.37]),
    ...[-1, 1].map(side => ball(main, [side * 0.2, -0.13, 0.19], [0.18, 0.16, 0.18])),
    ball(pale, [0, -0.17, 0.24], [0.2, 0.14, 0.175]),
    ...[-1, 1].map(side => { const one = ball(blush, [side * 0.275, -0.15, 0.275], [0.1, 0.062, 0.075]); one.rotation.y = side * 0.7; return one; }),
  ];
  head.add(...skull);
  const front = frontOf(skull), on = surfaceOf(skull);
  seatEyes(look, on, { eyes: EYES[stage], at: [0.168, -0.015], turn: 0.34, coat: main, deep, lid: d.lid, colour: BODY, proud: -0.12 });
  head.add(smile(front, d.line, { y: -0.175, wide: 0.088, lift: 0.05, thick: 0.0115, proud: 0.012 }));
  // Its bell, tipped back, so that its brim is high over its eyes.
  const shape: Bell = { r: 0.66, tall: 0.6, lobes: 16, flare: 0.16, deep: 0.1, ...o.bell }, top = group(bell(shape, d.bell));
  if (o.lining !== false) top.add(bell({ ...shape, r: shape.r * 0.87, tall: shape.tall * 0.9, flare: 0, deep: 0.05, plain: true, rows: 6, cols: 24 }, d.lining));
  const glow = heart(shape.r * (o.heart ?? 0.42), d.heart, stage < 3 ? 1 : 0.7);
  glow.position.y = shape.tall * 0.68;
  top.add(glow);
  top.position.set(0, o.up ?? 0.12, -0.03);
  top.rotation.x = o.tilt ?? -0.2;
  top.traverse(one => { if (one instanceof THREE.Mesh && one.material !== d.heart) one.renderOrder = 2; });
  head.add(top);
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return {
    look, mouth: new Mouth(head, [0, -0.19, front(0, -0.19) + 0.012], 0.042, 10), face, bell: top, on, front,
    rim: (a, lift = 0) => { const [x, y, z] = onBell(shape, 0.985, a / Math.PI); return [x, y + lift, z]; },
  };
}

/** What hangs from under a bell: `arms` ribbons near its middle, `threads` at its rim, over `span` radians round from +Z. */
export function hanging(d: Dress, r: number, length: number, o: { threads: number; arms: number; span?: number; wide?: number; seed?: number; fine?: number }) {
  const span = o.span ?? Math.PI * 2, seed = o.seed ?? 0, put = (one: Tendril, a: number, far: number) => {
    one.mesh.position.set(Math.sin(a) * far, 0, Math.cos(a) * far);
    one.mesh.rotation.set(Math.PI, a, 0);
    return one;
  };
  const angle = (i: number, n: number) => (span > 6 ? (i / n) * span + 0.3 : ((i + 0.5) / n - 0.5) * span);
  const arms = Array.from({ length: o.arms }, (_, i) => put(ribbon(length * (0.8 + 0.2 * Math.sin(i * 2.3 + seed)), o.wide ?? r * 0.4, d.arm, { seed: i + seed, segments: Math.round(24 * (o.fine ?? 1)) }), angle(i, o.arms), r * 0.34));
  const threads = Array.from({ length: o.threads }, (_, i) => put(thread(length * (1 + 0.18 * Math.sin(i * 1.9 + seed)), length * 0.0062, d.thread), angle(i, o.threads), r));
  const wave = (t: number, joy: number, squeeze: number) => {
    arms.forEach((arm, i) => arm.pose(0.05 + Math.sin(t * 0.8 + i * 1.5) * 0.1, 0.16, t * 1.3 + i * 1.5, 0.42 + joy * 0.2, 1 - squeeze * 0.1));
    threads.forEach((one, i) => one.pose(0.1 - squeeze * 0.22 + Math.sin(t * 0.9 + i) * 0.06, 0.26 + joy * 0.1, t * 1.2 + i * 0.7, 0.3, 1 + squeeze * 0.06));
  };
  wave(0, 0, 0);
  return { arms, threads, all: group(...arms.map(a => a.mesh), ...threads.map(one => one.mesh)), wave };
}

/** Glass with light in it: a drop hung from a rim. */
export const dewdrop = (r: number, material: THREE.Material) => {
  const g = new THREE.LatheGeometry([[0, 0], [0.16, -0.5], [0.62, -1.3], [0.86, -1.9], [0.66, -2.5], [0, -2.74]].map(([x, y]) => new THREE.Vector2(x * r, y * r)), 6);
  g.deleteAttribute("uv");
  return mesh(g, material);
};
