import * as THREE from "three";

import { Mouth } from "../companions";
import { gold } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { bake, group, mesh, phys, std, taperedTube } from "../outfitKit";
import { shapes } from "../shapes";
import { animal } from "./creatures";
import { ball, frontOf, tube, type FoxEyes, type V3 } from "./foxShape";
import { bareHead, finFilm, ice, jelly, seaGlass, seatEyes, slick, smile, surfaceOf } from "./seaShape";

/* =========================================================
   The octopus, sculpted (Chi, 2026-12-15: 水 海玻璃與冰 · 章魚 黃銅潛水盔、
   船錨).

   What it was: a ball on a ball, eyes of yellow beads stuck to its front,
   arms that came to pieces at their tips, dots for suckers.

   What an octopus is: a great soft mantle leaning back behind a small face;
   eyes raised on two turrets, gold, with a pupil that lies level whatever it
   does; skin with sacs of colour in it, and where it is thin, light; eight
   arms, thick at the root and fine as a whip at the tip, with two rows of
   cups down the inside of each. Eight, in every form: they are counted.

   Head units, as `animal` has them. forms/octopus.ts and the one hanging from
   her ring (companions.ts) dress it.
   ========================================================= */

const SIDES = [-1, 1] as const;

export const CORAL = 0xf2604c, BELLY = 0xffcdb4, DARK = 0xa02434, DEEP = 0xa23026, TEAL = 0x2fd8c0;

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.176, iris: 0xffc53a, deep: 0x9a5208, pupil: [0.72, 0.5], lid: -0.4, low: -0.42, slant: -0.04, lit: 0.44 },
  1: { size: 0.174, iris: 0xffc336, deep: 0x9a5208, pupil: [0.72, 0.49], lid: -0.4, low: -0.42, slant: -0.04, lit: 0.46 },
  2: { size: 0.17, iris: 0xffc030, deep: 0x9a5208, pupil: [0.72, 0.47], lid: -0.36, low: -0.4, slant: -0.03, lit: 0.48 },
  3: { size: 0.17, iris: 0xffc030, deep: 0x9a5208, pupil: [0.72, 0.46], lid: -0.3, low: -0.38, slant: -0.01, lit: 0.54 },
  4: { size: 0.16, iris: 0xffcc44, deep: 0xa86008, pupil: [0.72, 0.42], lid: -0.22, low: -0.34, slant: 0.02, lit: 0.68 },
};

/** What a form of it is made of, once each, so that its parts are drawn together. `rings`: how many rings of light are in its skin. */
export function dressOf(o: { lit?: number; scale?: number; spots?: number; rings?: number } = {}) {
  const lit = o.lit ?? 0.7, coat = { spot: DARK, spots: o.spots ?? 0.42, rings: o.rings ?? 0, glow: TEAL, lit, scale: o.scale ?? 0.03 };
  return {
    /** `face`: without the rings. */
    flesh: (colour: number, face = false) => slick(colour, { ...coat, bare: face && !!o.rings }),
    lid: phys(0xd8432f, { roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.14 }),
    line: std(0x7a1a20, 0, 0.5),
    cup: phys(0xffc6ac, { roughness: 0.3, clearcoat: 0.7, emissive: o.rings ? TEAL : 0xff9a80, emissiveIntensity: o.rings ? 0.5 : 0.12 }),
    brass: gold(0xd99a3c),
    dark: std(0x6a4218, 0.9, 0.42),
    glass: seaGlass(0x86ecd8, 0x067a86, { lit: 1 }),
    crystal: ice(0xc4fff2, 0x0a7a98, { lit: 1.05, frost: 0.1 }),
    sea: ice(0x2f9ccc, 0x03264a, { lit: 0.9, frost: 0.4, flat: false }),
    bubble: jelly(0xc4f0ff, 0x6cc8ee, { glow: 0x2a9ad0, clear: 0.3 }),
    web: finFilm({ ray: 0xffd0a8, glow: 0x1aa08e, clear: 0.92, lit }),
    pearl: phys(0xfdf3ea, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.5, sheenColor: new THREE.Color(0xffc8dc) }),
  };
}
export type Dress = ReturnType<typeof dressOf>;

export type OctoHead = Head & { mantle: THREE.Group; on: ReturnType<typeof surfaceOf>; front: (x: number, y: number) => number; /** A point on its mantle, met from far out along `way`. */ crown: (way: V3, lift?: number) => V3 };

/** Its head, as `formLife` takes one: a small face, and its mantle leaning back over it, `size` as big as it might be. */
export function octoHead(stage: 0 | 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; calm?: number; mantle?: number; lean?: number }): OctoHead {
  const look = bareHead(animal({ fur: CORAL, pale: BELLY, ears: "none", muzzle: 0, eye: EYES[stage].size, wide: 1, calm: o.calm })), { head } = look;
  const main = d.flesh(CORAL), face1 = d.flesh(0xf46c56, true), pale = d.flesh(BELLY, true), deep = d.flesh(DEEP, true), blush = d.flesh(0xff8a78, true), k = o.mantle ?? 1, lean = o.lean ?? 0.3;
  const skull = [
    ball(face1, [0, 0.03, 0.0], [0.45, 0.38, 0.39]),
    ball(face1, [0, -0.14, 0.02], [0.38, 0.2, 0.33]),
    ball(pale, [0, -0.17, 0.2], [0.23, 0.12, 0.19]),
    ...SIDES.map(side => ball(blush, [side * 0.285, -0.12, 0.23], [0.1, 0.065, 0.08])),
  ];
  // Its mantle: a soft bag, full at its middle, drawn in to a blunt tip behind.
  const dome = [
    // (Its brow runs up into it without a step: a step there was the edge of a cap.)
    ball(main, [0, 0.27, -0.03], [0.41, 0.3, 0.35]),
    ball(main, [0, 0.46 * k, -0.17], [0.48 * k, 0.48 * k, 0.46 * k]),
    ball(main, [0, 0.68 * k, -0.17 - lean * 0.42 * k], [0.39 * k, 0.37 * k, 0.38 * k]),
  ];
  const mantle = group(...dome);
  head.add(...skull, mantle);
  const front = frontOf(skull), all = [...skull, ...dome], on = surfaceOf(all), over = surfaceOf(dome);
  seatEyes(look, on, { eyes: EYES[stage], at: [0.215, 0.06], turn: 0.42, coat: face1, deep, lid: d.lid, colour: CORAL, proud: 0.22 });
  // Over each eye three soft points of skin, as it raises them: a little one's only. Older, its brow is for its
  // band and its crown, and points finer than its skin is drawn came out through them as chips (2026-12-15).
  if (stage < 2) for (const side of SIDES) for (const [x, y, l] of [[0.2, 0.28, 0.075], [0.29, 0.25, 0.055], [0.115, 0.28, 0.05]]) {
    const p = on([side * x, y, 0.05], [side * 0.35, 0.75, 0.8], 0.9, -0.02);
    head.add(tube(main, [p, [p[0] + side * l * 0.3, p[1] + l * 0.8, p[2] + l * 0.35], [p[0] + side * l * 0.65, p[1] + l * 1.25, p[2] + l * 0.2]], [l * 0.5, l * 0.36, l * 0.14], 6, 7));
  }
  // The funnel it breathes out through and swims by, low at one side.
  if (stage < 3) head.add(tube(main, [[-0.26, -0.2, -0.04], [-0.38, -0.24, 0.02], [-0.44, -0.22, 0.1]], [0.09, 0.072, 0.056], 8, 9));
  head.add(smile(front, d.line, { y: -0.15, wide: 0.105, lift: 0.062, thick: 0.0125, proud: 0.01 }));
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: new Mouth(head, [0, -0.17, front(0, -0.17) + 0.012], 0.05, 10), face, mantle, on, front, crown: (way, lift = 0) => over([0, 0.42 * k, -0.16], way, 1.2, lift) };
}

// ---------------------------------------------------------------------- arms

/** How thick an arm `r` at its root is, `t` along it: never less than its tip can be drawn. */
export const thickness = (r: number, t: number, tip = 0.16) => r * (tip + (1 - tip) * (1 - t) ** 0.86);

export type Arm = { curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh; r: number; tip: number };
/** One arm along `points`, `r` thick at its root, fine as a whip at its tip. */
export function arm(points: readonly V3[], r: number, material: THREE.Material, segments = 40, tip = 0.16): Arm {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const tube = taperedTube(curve, t => thickness(r, t, tip), segments, 9);
  // What its skin is made along: closer together toward its tip, where it curls (evenly, its curls had corners).
  tube.userData.sweep = Array.from({ length: 48 }, (_, i) => { const t = 1 - (1 - i / 47) ** 1.5, p = curve.getPointAt(t); return [p.x, p.y, p.z, thickness(r, t, tip)]; });
  return { curve, r, tip, mesh: mesh(tube, material) };
}

/** One sucker, about 1 across its rim, its cup open to +Z. */
export function cupGeometry(sides = 7) {
  const g = new THREE.LatheGeometry([[1, -0.5], [0.8, 0.5], [0, -0.16]].map(([x, y]) => new THREE.Vector2(Math.max(1e-4, x), y)), sides);
  g.deleteAttribute("uv");
  g.rotateX(Math.PI / 2);
  return g;
}

const p3 = new THREE.Vector3(), n3 = new THREE.Vector3(), d3 = new THREE.Vector3(), s3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

/** Its suckers: two rows down the side of an arm that `facing` says, `each` to a row, one a half step behind the other, smaller toward its tip. */
export function suckers(one: Arm, each: number, facing: (t: number, at: THREE.Vector3) => THREE.Vector3, material: THREE.Material, o: { from?: number; to?: number; sides?: number; size?: number } = {}) {
  const from = o.from ?? 0.1, to = o.to ?? 0.94, cup = cupGeometry(o.sides), cups: THREE.Mesh[] = [];
  for (let n = 0; n < each * 2; n += 1) {
    const t = from + ((n + 0.5) / (each * 2)) ** 0.86 * (to - from), row = n % 2 ? 1 : -1, r = thickness(one.r, t, one.tip);
    one.curve.getPointAt(t, p3); one.curve.getTangentAt(t, d3);
    n3.copy(facing(t, p3)); n3.addScaledVector(d3, -n3.dot(d3)).normalize(); s3.crossVectors(d3, n3);
    n3.addScaledVector(s3, row * 0.5).normalize();
    const c = mesh(cup, material), size = r * (o.size ?? 0.42) * (1 + 0.12 * Math.sin(n * 2.7));
    c.position.copy(p3).addScaledVector(n3, r * 1.1);
    c.quaternion.setFromUnitVectors(Z, n3);
    c.scale.setScalar(size);
    cups.push(c);
  }
  return bake(group(...cups));
}

/** A dome-headed bolt, its head to +Z. */
export function rivet(r: number, material: THREE.Material) {
  const g = shapes.sphere(r, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2);
  g.deleteAttribute("uv");
  g.rotateX(Math.PI / 2);
  return mesh(g, material);
}

/** A ring of brass round +Z, `r` from its middle, with bolts all round it. */
export function boltedRing(r: number, thick: number, bolts: number, material: THREE.Material, sides = 28) {
  const g = new THREE.LatheGeometry([[-1, -0.5], [-1, 0.32], [-0.7, 0.6], [0.7, 0.6], [1, 0.32], [1, -0.5], [-1, -0.5]].map(([x, y]) => new THREE.Vector2(r + x * thick, y * thick)), sides);
  g.deleteAttribute("uv");
  g.rotateX(Math.PI / 2);
  return group(mesh(g, material), ...Array.from({ length: bolts }, (_, i) => {
    const a = (i / bolts) * Math.PI * 2, one = rivet(thick * 0.46, material);
    one.position.set(Math.cos(a) * r, Math.sin(a) * r, thick * 0.55);
    return one;
  }));
}
