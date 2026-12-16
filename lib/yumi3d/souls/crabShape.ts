import * as THREE from "three";

import { Mouth } from "../companions";
import { collar, gold, growthCut, rim, setGem, type Bend, type V2 } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { realNow } from "../realism";
import { carved } from "../skin/field";
import { animal } from "./creatures";
import { ball, eyeball, frontOf, tube, type FoxEyes, type V3 } from "./foxShape";
import type { Tint } from "./insectShape";
import { bareHead, smile, stood, surfaceOf } from "./seaShape";
import { alongWhorl, crystal, druse, flaked, geode, hide, obsidian, porcelain, turnedStone, whorl, type Shell, type Whorl } from "./stoneShape";
import { painted } from "./woodShape";

/* =========================================================
   The hermit crab, sculpted (Chi, 2026-12-15: 石 黑曜岩與晶洞 · 寄居蟹
   城塔肩甲、長槍).

   What it was: a disc with two yellow beads on sticks, a pair of white peas
   for a mouth, a shell striped like a sweet.

   What a hermit crab is: a soft thing with a hard front that lives in
   somebody else's house. A broad shield of a head freckled with pale grains;
   eyes on stalks, each in a cup of its own, able to look anywhere; two long
   feelers that never stop asking; one claw far bigger than the other, which
   is its door when it goes in; walking legs, banded, black at their points.
   And the shell: a turban, its turns sutured one on the next, flamed in rust.

   Head units, as `animal` has them. forms/hermitCrab.ts and the one on her
   head (companions.ts) dress it.
   ========================================================= */

const SIDES = [-1, 1] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const SHELL = 0xf0683a, PALE = 0xffd9bd, RUST = 0x8c2a16, DEEP = 0x7a2414, AQUA = 0x58d0ff, NIGHT = 0x141c2c, SLATE = 0x24405c;

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.168, iris: 0x3a86b8, deep: 0x0a2c48, pupil: [0.7, 0.74], lid: -0.42, low: -0.42, slant: -0.04, lit: 0.42 },
  1: { size: 0.166, iris: 0x2f86b8, deep: 0x041a2c, pupil: [0.66, 0.7], lid: -0.38, low: -0.4, slant: -0.03, lit: 0.46 },
  2: { size: 0.16, iris: 0x38a0d0, deep: 0x052338, pupil: [0.6, 0.66], lid: -0.32, low: -0.38, slant: -0.02, lit: 0.5 },
  3: { size: 0.156, iris: 0x3fb2e2, deep: 0x062b44, pupil: [0.54, 0.64], lid: -0.1, low: -0.32, slant: 0.04, lit: 0.56, fine: 0.8 },
  4: { size: 0.15, iris: 0x58ccff, deep: 0x083a58, pupil: [0.46, 0.62], lid: 0, low: -0.28, slant: 0.07, lit: 0.72, fine: 0.8 },
};

/** What a form of it is made of, once each, so that its parts are drawn together. */
export function dressOf(o: { lit?: number; scale?: number; glow?: number; mended?: number; sheen?: number } = {}) {
  const lit = o.lit ?? 0.7, coat = { grains: 0.34, between: RUST, lit, scale: o.scale ?? 0.03, glow: o.glow ? AQUA : undefined };
  return {
    /** `face`: smooth, with only a freckle or two. */
    skin: (colour: number, face = false) => hide(colour, { ...coat, bare: face }),
    lid: phys(0xd2522c, { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.14 }),
    line: std(0x6a1c14, 0, 0.5),
    whisker: phys(0xd9431f, { roughness: 0.3, clearcoat: 0.8, vertexColors: true }),
    stone: obsidian({ gold: 0xe8b864, glow: AQUA, sheen: o.sheen ?? 0.62, mended: o.mended ?? 0.34, lit: 0.95 }),
    crystal: crystal(0x7adcff, 0x08468c, { lit: 1.1 }),
    house: porcelain({ flame: 0xb23a0c, flames: 1, lines: 120, lit: 0.7 }),
    light: std(0xffe9b0, 0, 0.4, { emissive: 0xffc860, emissiveIntensity: 1.5 }),
    gold: gold(0xe0aa52),
  };
}
export type Dress = ReturnType<typeof dressOf>;

// ---------------------------------------------------------------------- head

export type CrabHead = Head & { on: ReturnType<typeof surfaceOf>; front: (x: number, y: number) => number; stalks: THREE.Group[]; /** In each stalk's own frame, the cup its eye is in. */ cups: ReadonlyArray<{ at: V3; r: number }>; feelers: THREE.Group[] };

/** A whip of a feeler from the origin through `points`, ringed, paler toward its tip. */
export function whisker(points: readonly V3[], r: number, material: THREE.Material, segments = 18) {
  const g = taperedTube(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), t => r * (1 - t * 0.86) * (t < 0.12 ? 1.9 - t * 7.5 : 1) * (1 + 0.16 * Math.sin(t * 60)), segments, 5);
  const uv = g.attributes.uv as THREE.BufferAttribute | undefined, n = g.attributes.position.count, colours = new Float32Array(n * 3), a = new THREE.Color(0xe04a20), b = new THREE.Color(0xffc49a), c = new THREE.Color();
  for (let i = 0; i < n; i += 1) { const t = uv ? Math.min(1, Math.floor(i / 6) / segments) : 0; c.copy(a).lerp(b, t * 0.7 + (Math.floor(t * 12) % 2) * 0.3); colours.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  g.deleteAttribute("uv");
  return mesh(g, material);
}

/** An eye of glass in a cup of its own at `cup`, looking along `way`, a soft hood over the back of it: what it is made of, for the stalk it stands on. The eye itself is put in its place. */
export function cupEye(eye: THREE.Object3D, o: { eyes: FoxEyes; cup: V3; way: V3; turn: number; side: number; coat: THREE.Material; hood: THREE.Material; deep: THREE.Material; lid: THREE.Material; colour: THREE.ColorRepresentation }) {
  const s = o.eyes.size, { cup, way, side } = o, out = (far: number): V3 => [cup[0] + way[0] * far, cup[1] + way[1] * far, cup[2] + way[2] * far];
  for (const child of [...eye.children]) { eye.remove(child); child.traverse(one => { if (one instanceof THREE.Mesh) one.geometry.dispose(); }); }
  eye.position.set(...out(s * 0.34));
  eye.rotation.set(-0.04, o.turn, 0);
  eye.add(eyeball(o.eyes, side, o.colour, o.lid));
  return [
    ball(o.coat, cup, [s * 1.2, s * 1.22, s * 1.12]),
    ball(o.hood, [cup[0] + side * s * 0.03, cup[1] + s * 0.42, cup[2] - s * 0.34], [s * 1.02, s * 0.86, s * 0.9]),
    carved(ball(o.deep, out(s * 0.95), [s * 0.95, s * 0.95, s * 0.8])),
  ];
}

/** Its head, as `formLife` takes one: a broad shield, its eyes up on stalks, `long` how long those are. */
export function crabHead(stage: 0 | 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; calm?: number; long?: number; feelers?: number; /** Its feelers swept out and down, not up. */ droop?: boolean }): CrabHead {
  const eyes = EYES[stage], s = eyes.size, long = o.long ?? 1;
  const look = bareHead(animal({ fur: SHELL, pale: PALE, ears: "none", muzzle: 0, eye: s, wide: 1, calm: o.calm })), { head } = look;
  const main = d.skin(SHELL), face1 = d.skin(0xf5794a, true), pale = d.skin(PALE, true), blush = d.skin(0xff9470, true), back = d.skin(0xdc4a24), deep = d.skin(DEEP, true);
  const skull = [
    ball(face1, [0, 0.0, 0.04], [0.5, 0.32, 0.36]),
    ball(back, [0, 0.15, -0.1], [0.46, 0.26, 0.37]),
    ball(face1, [0, -0.12, 0.1], [0.4, 0.2, 0.3]),
    ball(pale, [0, -0.17, 0.22], [0.28, 0.13, 0.2]),
    ...SIDES.map(side => ball(blush, [side * 0.33, -0.08, 0.24], [0.1, 0.07, 0.09])),
    // The shield's teeth, one behind the other down each side of it.
    ...SIDES.flatMap(side => [tube(main, [[side * 0.4, 0.06, 0.18], [side * 0.5, 0.1, 0.24], [side * 0.56, 0.145, 0.3]], [0.06, 0.042, 0.018], 6, 7), tube(main, [[side * 0.42, 0.08, 0.0], [side * 0.53, 0.12, 0.03], [side * 0.59, 0.165, 0.07]], [0.06, 0.04, 0.018], 6, 7)]),
  ];
  head.add(...skull);
  const front = frontOf(skull), on = surfaceOf(skull);
  // Each eye in its cup, on its stalk.
  const cups: Array<{ at: V3; r: number }> = [];
  const stalks = look.eyes.map((eye, i) => {
    const side = i ? 1 : -1, turn = 0.2, way: V3 = [side * Math.sin(turn), 0.04, Math.cos(turn)], up = 0.46 + 0.2 * long, cup: V3 = [side * 0.085, up - 0.18, 0.03];
    const stalk = group(
      tube(main, [[-side * 0.015, -0.06, -0.02], [side * 0.01, 0.04, 0], [side * 0.05, lerp(0.04, cup[1], 0.55), 0.01], [cup[0], cup[1] - s * 0.55, cup[2]]], [0.105, 0.084, 0.074, 0.1], 10, 9),
      ...cupEye(eye, { eyes, cup, way, turn: side * turn, side, coat: face1, hood: main, deep, lid: d.lid, colour: SHELL }),
    );
    cups.push({ at: cup, r: s * 1.2 });
    stalk.position.set(side * 0.155, 0.2, 0.12);
    head.remove(eye);
    stalk.add(eye);
    head.add(stalk);
    return stalk;
  });
  head.add(smile(front, d.line, { y: -0.14, wide: 0.1, lift: 0.06, thick: 0.0125, proud: 0.01 }));
  // Two long feelers, and two short ones between its eyes that tap the air.
  const far = o.feelers ?? 1;
  const feelers = SIDES.map(side => {
    const one = group(whisker(o.droop
      ? [[0, 0, 0], [side * 0.2 * far, 0.07, 0.2], [side * 0.56 * far, 0.27 * far, 0.25], [side * 0.94 * far, 0.22 * far, 0.12], [side * 1.2 * far, -0.06 * far, -0.04], [side * 1.28 * far, -0.36 * far, -0.1]]
      : [[0, 0, 0], [side * 0.22 * far, 0.02, 0.2], [side * 0.62 * far, 0.2 * far, 0.28], [side * 0.98 * far, 0.62 * far, 0.12], [side * 1.06 * far, 1.0 * far, -0.06]], 0.021, d.whisker));
    const root = on([side * 0.2, 0.08, 0.1], [side * 0.5, 0.1, 1], 0.9, -0.02);
    one.position.set(...root);
    return one;
  });
  const short = SIDES.map(side => {
    const one = group(whisker([[0, 0, 0], [side * 0.035, 0.1, 0.1], [side * 0.075, 0.18, 0.13], [side * 0.14, 0.2, 0.17]], 0.016, d.whisker, 8));
    const root = on([side * 0.06, 0.15, 0.1], [0, 0.3, 1], 0.9, -0.015);
    one.position.set(...root);
    return one;
  });
  head.add(...feelers, ...short);
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: new Mouth(head, [0, -0.16, front(0, -0.16) + 0.012], 0.05, 10), face, on, front, stalks, cups, feelers: [...feelers, ...short] };
}

// --------------------------------------------------------------------- limbs

export type Claw = { claw: THREE.Group; finger: THREE.Group };

/**
 * A claw from its wrist at the origin up +Y, `size` about a fifth of it,
 * opening in the plane of the page toward `side`: a swollen hand, grains down
 * its back, a finger that is part of it and one that moves, black at the tips.
 */
export function claw(d: Dress, size: number, side: number, o: { fat?: number; teeth?: boolean } = {}): Claw {
  const s = size, fat = o.fat ?? 1, main = d.skin(SHELL), pale = d.skin(PALE), P = (x: number, y: number, z = 0): V3 => [side * x * s, y * s, z * s];
  const palm = [
    tube(main, [P(0, -0.16), P(0, 0.25), P(0.02, 0.7)], [0.26 * s, 0.36 * s * fat, 0.4 * s * fat], 8, 9),
    ball(main, P(0.04, 1.0), [0.74 * s * fat, 0.86 * s, 0.5 * s * fat]),
    ball(pale, P(0.02, 0.7, 0.2), [0.42 * s * fat, 0.44 * s, 0.33 * s * fat]),
    // Its fixed finger: straight up its outer side and in at the tip.
    tube(main, [P(0.4 * fat, 1.2), P(0.56 * fat, 1.75), P(0.5 * fat, 2.2), P(0.26 * fat, 2.52)], [0.34 * s * fat, 0.27 * s * fat, 0.19 * s * fat, 0.095 * s], 10, 8),
  ];
  // The moving one, hung from its knuckle.
  const K = P(-0.42 * fat, 1.42), M = (x: number, y: number, z = 0): V3 => { const p = P(x, y, z); return [p[0] - K[0], p[1] - K[1], p[2] - K[2]]; };
  const finger = group(
    ball(main, [0, 0, 0], [0.25 * s * fat, 0.25 * s, 0.25 * s * fat]),
    tube(main, [M(-0.42 * fat, 1.42), M(-0.6 * fat, 1.84), M(-0.48 * fat, 2.24), M(-0.14 * fat, 2.5)], [0.22 * s * fat, 0.22 * s * fat, 0.17 * s * fat, 0.085 * s], 10, 8),
  );
  finger.position.set(...K);
  const tip = (points: readonly V3[], r: number) => { const t = tube(d.stone, points, [r, r * 0.62, r * 0.12], 5, 6); t.geometry.deleteAttribute("uv"); painted(t.geometry, NIGHT); delete t.geometry.userData.sweep; return t; };
  const teeth = (list: ReadonlyArray<V3>, r: number) => list.map(p => { const one = mesh(painted(new THREE.OctahedronGeometry(r, 0), 0xf6e6d2), d.stone, ...p); one.scale.z = 0.8; return one; });
  finger.add(tip([M(-0.26 * fat, 2.43), M(-0.1 * fat, 2.55), M(0.06 * fat, 2.6)], 0.115 * s));
  const hand = group(...palm, tip([P(0.37 * fat, 2.41), P(0.22 * fat, 2.58), P(0.08 * fat, 2.68)], 0.125 * s), finger);
  if (o.teeth !== false) {
    hand.add(...teeth([P(0.27 * fat, 1.66), P(0.31 * fat, 1.9), P(0.27 * fat, 2.14)], 0.085 * s));
    finger.add(...teeth([M(-0.36 * fat, 1.8), M(-0.32 * fat, 2.03)], 0.075 * s));
  }
  return { claw: hand, finger };
}

/** A walking leg through its joints, the last of them its point: banded pale where it bends, black at its tip. */
export function walkingLeg(points: readonly [V3, V3, V3, V3], r: number, d: Dress, o: { spines?: boolean } = {}) {
  const [hip, knee, ankle, toe] = points, main = d.skin(SHELL), pale = d.skin(PALE);
  const at = (a: V3, b: V3, t: number, up = 0): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + up, lerp(a[2], b[2], t)];
  const black = tube(d.stone, [at(ankle, toe, 0.56, r * 0.06), at(ankle, toe, 0.8), toe], [r * 0.47, r * 0.36, r * 0.06], 5, 6);
  painted(black.geometry, NIGHT);
  delete black.geometry.userData.sweep;
  return group(
    tube(main, [hip, at(hip, knee, 0.5, r * 0.35), knee], [r * 0.95, r * 1.16, r * 0.86], 9, 8),
    ball(pale, knee, [r * 0.94, r * 0.94, r * 0.94]),
    tube(main, [knee, at(knee, ankle, 0.5, r * 0.2), ankle], [r * 0.8, r * 0.86, r * 0.62], 8, 8),
    ball(pale, ankle, [r * 0.68, r * 0.68, r * 0.68]),
    tube(main, [ankle, at(ankle, toe, 0.4, r * 0.1), at(ankle, toe, 0.72)], [r * 0.58, r * 0.5, r * 0.32], 7, 7),
    black,
    ...(o.spines ? [0.3, 0.7].map(t => { const p = at(hip, knee, t, r * 1.2); return tube(main, [p, [p[0], p[1] + r * 0.9, p[2] + r * 0.3]], [r * 0.34, r * 0.08], 4, 6); }) : []),
  );
}

/** An arm from a shoulder at the origin through its elbow to its wrist. */
export const clawArm = (points: readonly V3[], radii: readonly number[], d: Dress) => group(tube(d.skin(SHELL), points, radii, 12, 9), ball(d.skin(PALE), points[points.length - 1], [radii[radii.length - 1] * 1.1, radii[radii.length - 1] * 0.9, radii[radii.length - 1] * 1.1]));

// --------------------------------------------------------------------- house

/** The turban it lives in: cream, blushing toward its tip, its mouth opening along +Z to the right of its axis. */
export function turban(d: Dress, o: Partial<Whorl> = {}): Shell {
  const cream = new THREE.Color(0xf6dfc2), tip = new THREE.Color(0xee9a7c), sky = new THREE.Color(0xa8d4e4);
  return whorl({
    turns: 4.4, r: 0.155, thick: 0.178, grow: 1.82, tall: 0.5, knobs: 8, knob: 0.16, flare: 0.14, rows: 108, around: 16, seed: 3, inside: [0xf2cdbc, 0x3c1616],
    colour: (t, v, c) => { c.copy(cream).lerp(tip, Math.max(0, 1 - t * 2.4) * 0.9).lerp(sky, Math.max(0, -v) * 0.16); },
    ...o,
  }, d.house);
}

// ---------------------------------------------------------------------- alive

type Turns = { turn(part: THREE.Object3D, x: number, y: number, z: number): void };
export type CrabLimbs = { arms: ReadonlyArray<{ arm: THREE.Object3D; hand: Claw; side: number }>; legs: readonly THREE.Object3D[] };

/** Its claws, one waved now and then as if it knew you, each working its finger; its legs, when it walks; its eyes, each on its own; its feelers, always asking. */
export function crabLives(piece: Turns, head: CrabHead, limbs: CrabLimbs, seed: number) {
  return (f: { t: number; c: number; joy: number; awake: number }, open = 1, walking = 0) => {
    const step = f.t * 16 * walking;
    limbs.legs.forEach((leg, i) => piece.turn(leg, Math.sin(step + i * 2.1) * 0.16 * walking, Math.sin(step + i * 2.1) * 0.22 * walking, Math.sin(f.t * 1.4 + i) * 0.02 * f.awake));
    limbs.arms.forEach(({ arm, hand, side }, i) => {
      const wave = (i ? Math.max(0, Math.sin(f.c * 0.9 + seed)) : Math.max(0, Math.sin(f.c * 0.6 + seed + 2)) * 0.5) * f.awake;
      piece.turn(arm, -(wave * 0.16 + f.joy * 0.2) * open, 0, side * (wave * Math.sin(f.t * 5) * 0.12 + f.joy * 0.22) * open);
      piece.turn(hand.finger, 0, 0, side * (0.05 - Math.max(0, Math.sin(f.t * 6 + i)) * 0.3 * (wave + f.joy)));
    });
    head.stalks.forEach((stalk, i) => piece.turn(stalk, Math.sin(f.c * 0.9 + seed + i * 2.2) * 0.07 * f.awake + (1 - f.awake) * 0.16, 0, Math.sin(f.c * 1.3 + seed + i * 1.7) * 0.06 * f.awake + (i ? -1 : 1) * (1 - f.awake) * 0.1));
    head.feelers.forEach((one, i) => piece.turn(one, Math.sin(f.t * (i < 2 ? 1.1 : 3.7) + i * 1.9) * (i < 2 ? 0.1 : 0.16) * (0.3 + f.awake), 0, Math.sin(f.t * (i < 2 ? 0.8 : 2.9) + i) * 0.09 * (0.3 + f.awake)));
  };
}

/** The baby out of its house, gone to look at another (souls/together.ts). A visitor is given no skin of its own (skin/): nothing is cut out of it, so its eyes are brought out of their cups. */
export function visitingCrab() {
  const d = dressOf({ lit: 0.62, scale: 0.02 }), head = crabHead(0, d, { scale: 0.5, at: [0, 0.28, 0], long: 0.8, feelers: 0.7 }), cuts: THREE.Mesh[] = [];
  head.face.traverse(part => { if (part.userData.carve) cuts.push(part as THREE.Mesh); });
  for (const cut of cuts) { cut.removeFromParent(); cut.geometry.dispose(); }
  for (const eye of head.look.eyes) eye.position.z += EYES[0].size * 0.4;
  const arms = ([[-1, 0.068], [1, 0.134]] as const).map(([side, size]) => {
    const big = side > 0, wrist: V3 = big ? [0.215, -0.05, 0.16] : [-0.17, -0.07, 0.16], hand = claw(d, size, side, { fat: big ? 1.08 : 0.92 });
    hand.claw.position.set(...wrist);
    hand.claw.rotation.set(0.16, big ? -0.12 : 0.2, side * (big ? -0.16 : 0.12));
    const arm = group(clawArm([[0, 0, 0], [wrist[0] * 0.62, -0.03, 0.056], wrist], [0.058, 0.054, size * 0.36], d), hand.claw);
    arm.position.set(side * 0.16, 0.185, 0.065);
    return { arm, hand, side };
  });
  const legs = SIDES.flatMap(side => [0, 1].map(i => {
    const leg = walkingLeg([[0, 0, 0], [side * 0.16, 0.056, 0.024 - i * 0.032], [side * 0.29, -0.05, 0.08 - i * 0.11], [side * 0.36, -0.18, 0.1 - i * 0.16]], 0.042, d);
    leg.position.set(side * 0.16, 0.18, -0.01 - i * 0.1);
    return leg;
  }));
  // Its soft end, with no house to be in.
  const soft = tube(d.skin(PALE, true), [[0, 0.26, -0.1], [-0.02, 0.25, -0.26], [-0.1, 0.2, -0.42]], [0.16, 0.14, 0.07], 8, 10);
  const object = realNow(group(soft, head.face, ...arms.map(one => one.arm), ...legs), 0.6), rest = new Map<THREE.Object3D, THREE.Euler>();
  const lives = crabLives({ turn(part, x, y, z) { let was = rest.get(part); if (!was) rest.set(part, was = part.rotation.clone()); part.rotation.set(was.x + x, was.y + y, was.z + z); } }, head, { arms, legs }, 6);
  return { object, look: head.look, lives };
}

// ---------------------------------------------------------------------- a city

/** A thing stood up at `at`, its face to `out`, its top up. */
const set = <T extends THREE.Object3D>(one: T, at: V3, out: V3 = [0, 0, 1], up: V3 = [0, 1, 0]): T => { stood(one, up, out); one.position.set(...at); return one; };

const arch = (w: number, h: number): V2[] => [[w, 0], ...Array.from({ length: 5 }, (_, i): V2 => { const a = (i / 4) * Math.PI; return [Math.cos(a) * w, h - w + Math.sin(a) * w]; }), [-w, 0]];
const ARCHES = new Map<string, THREE.BufferGeometry>();
/** A window with the lamp lit behind it, its foot at the origin, looking along +Z. */
export function litWindow(d: Dress, w: number, h: number, frame = true) {
  const key = `${w.toFixed(4)}/${h.toFixed(4)}`;
  let g = ARCHES.get(key);
  if (!g) { g = new THREE.ShapeGeometry(new THREE.Shape(arch(w, h).map(([x, y]) => new THREE.Vector2(x, y)))); g.deleteAttribute("uv"); ARCHES.set(key, g); }
  return group(mesh(g, d.light, 0, 0, 0.0015), ...(frame ? [mesh(rim(arch(w, h), w * 0.3, w * 0.42, undefined, true), d.gold)] : []));
}

/** Stone from dark at its foot to slate above, as obsidian looks where it is cut thin. */
const nightly = (h: number, low: THREE.ColorRepresentation = NIGHT, high: THREE.ColorRepresentation = SLATE) => { const a = new THREE.Color(low), b = new THREE.Color(high); return (y: number, c: THREE.Color) => { c.copy(a).lerp(b, Math.min(1, Math.max(0, y / h))); }; };

/** A block of a battlement. */
const merlon = (w: number, h: number, d: Dress) => {
  const g = new THREE.BoxGeometry(w, h, w * 0.8).translate(0, h * 0.5, 0);
  // (It stands on something: no underside.)
  g.setIndex([...(g.index!.array as Uint16Array)].filter((_, i) => i < 18 || i >= 24)); g.clearGroups();
  return mesh(painted(g, SLATE), d.stone);
};

/** A tower of obsidian, its foot at the origin: a shaft drawn in as it rises, its head corbelled out, battlements round that, a spire of crystal or of stone on it, a lit window toward +Z. */
export function tower(d: Dress, r: number, h: number, o: { roof?: number; windows?: number; merlons?: number; seed?: number; foot?: number } = {}) {
  const foot = o.foot ?? 0.3, n = o.merlons ?? 6, roof = o.roof ?? 2.6;
  const shaft = turnedStone([[r * 1.2, -h * foot], [r * 1.16, 0], [r * 0.94, h * 0.2], [r * 0.86, h * 0.84], [r * 1.16, h * 0.97], [r * 1.16, h * 0.97 + r * 0.32], [r * 0.94, h * 0.97 + r * 0.32], [r * 0.94, h * 0.97 + r * 0.16], [0, h * 0.97 + r * 0.2]], nightly(h), d.stone, 7);
  const band = new THREE.TorusGeometry(r * 1.17, r * 0.08, 3, 7).rotateX(Math.PI / 2);
  band.deleteAttribute("uv");
  return group(
    shaft, mesh(band, d.gold, 0, h * 0.97, 0),
    ...Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, one = merlon(r * 0.5, r * 0.46, d); one.position.set(Math.sin(a) * r * 1.02, h * 0.97 + r * 0.3, Math.cos(a) * r * 1.02); one.rotation.y = a; return one; }),
    ...(roof ? [mesh(growthCut(r * 0.74, r * roof, o.seed ?? 1, 6), d.crystal, 0, h * 0.97 + r * 0.3, 0)] : []),
    ...Array.from({ length: o.windows ?? 1 }, (_, i) => set(litWindow(d, r * 0.24, r * 0.78), [0, h * (0.5 - i * 0.32), r * (0.94 + i * 0.03)])),
  );
}

export type City = {
  /** Where its towers are: which turn down from its lip (0 the last), how far round it, its radius and height, and how high up its turn's shoulder it stands. */
  towers: ReadonlyArray<readonly [floor: number, degrees: number, r: number, h: number, v?: number]>;
  /** Battlements along its shoulder: from and to, as a tower's place is given, and how many. */
  walls?: ReadonlyArray<readonly [floor: number, from: number, to: number, n: number]>;
  windows?: ReadonlyArray<readonly [floor: number, degrees: number, v: number, size: number]>;
  spire: readonly [r: number, h: number];
  shell?: Partial<Whorl>;
  colour?: Tint;
  /** A road of gold winding up it along its seam. */
  road?: boolean;
};

/** The house it carries, grown into a city: each turn of the shell a terrace with a wall along it, towers of obsidian on them, a lamp in every window. In the turban's own frame. */
export function shellCity(d: Dress, o: City) {
  const turns = o.shell?.turns ?? 4.2, lip = o.shell?.lip ?? 0;
  const made = turban(d, { turns, tall: 0.56, deep: 0.86, knobs: 0, square: 0.72, flare: 0.2, rows: 80, around: 12, ...o.shell, ...(o.colour ? { colour: o.colour } : {}) });
  // Degrees round it as it is looked at: 0 toward the reader, 90 to the right.
  const place = (floor: number, degrees: number) => { const turn = (90 - degrees) / 360 - lip / (Math.PI * 2); let back = ((turn % 1) + 1) % 1; back = back ? back - 1 : 0; return 1 + (back - floor) / turns; };
  const tip = made.on(0.022, 0).at, base = tip[1] - 0.045;
  const parts: THREE.Object3D[] = [made.shell];
  o.towers.forEach(([floor, degrees, r, h, v], i) => {
    const t = place(floor, degrees), on = made.on(t, v ?? -0.42, -r * 0.25), one = tower(d, r, h, { seed: i + 2, windows: h > r * 4.2 ? 2 : 1 });
    parts.push(set(one, on.at, [on.out[0], 0, on.out[2]]));
  });
  for (const [floor, from, to, n] of o.walls ?? []) for (let i = 0; i < n; i += 1) {
    const t = place(floor, lerp(from, to, n > 1 ? i / (n - 1) : 0)), on = made.on(t, -0.36, -0.004), one = merlon(0.026, 0.026, d);
    parts.push(set(one, on.at, [on.out[0], 0, on.out[2]]));
  }
  for (const [floor, degrees, v, size] of o.windows ?? []) { const t = place(floor, degrees), on = made.on(t, v, 0.002); parts.push(set(litWindow(d, size * 0.4, size * 1.25), on.at, on.out)); }
  if (o.road) parts.push(alongWhorl(made, 0.16, 0.985, -0.6, 0.0085, d.gold, { lift: 0.002, steps: 46, sides: 3 }));
  const [sr, sh] = o.spire;
  parts.push(
    put0(turnedStone([[sr * 1.5, 0], [sr * 1.1, sh * 0.06], [sr * 0.9, sh * 0.34], [sr * 1.25, sh * 0.4], [sr * 1.25, sh * 0.44], [0, sh * 0.44]], nightly(sh * 0.4), d.stone, 8), 0, base, 0),
    put0(collar(sr * 1.22, sr * 0.5, d.gold, 8), 0, base + sh * 0.4, 0),
    ...Array.from({ length: 4 }, (_, i) => { const a = (i / 4) * Math.PI * 2; return set(litWindow(d, sr * 0.2, sr * 0.8, false), [Math.sin(a) * sr * 0.97, base + sh * 0.16, Math.cos(a) * sr * 0.97], [Math.sin(a), 0, Math.cos(a)]); }),
    ...Array.from({ length: 4 }, (_, i) => { const a = (i / 4) * Math.PI * 2 + 0.785; return put0(mesh(growthCut(sr * 0.26, sh * 0.2, i, 5), d.crystal), Math.sin(a) * sr * 1.05, base + sh * 0.43, Math.cos(a) * sr * 1.05); }),
    put0(mesh(growthCut(sr * 0.86, sh * 0.6, 3, 6), d.crystal), 0, base + sh * 0.42, 0),
  );
  return { ...made, city: group(...parts), place, top: base + sh };
}
const put0 = <T extends THREE.Object3D>(one: T, x: number, y: number, z: number): T => { one.position.set(x, y, z); return one; };

// --------------------------------------------------------------------- armour

const ring = (r: number, n: number, tall = 1): V2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r * tall] as const; });

/** A hollow stone cut open and set in gold, crystals standing in its heart: `r` across, looking along +Z. */
export function geodeBoss(d: Dress, r: number, o: { outline?: readonly V2[]; bend?: Bend; n?: number; seed?: number; from?: THREE.ColorRepresentation; to?: THREE.ColorRepresentation; tall?: number; middle?: V2 } = {}) {
  const line = o.outline ?? ring(r, 18).map(([x, y], i) => [x * (1 + 0.05 * Math.sin(i * 2.4 + (o.seed ?? 0))), y * (1 + 0.05 * Math.cos(i * 1.7))] as const);
  const [mx, my] = o.middle ?? [0, 0], z = -(o.bend?.y ? (my * my) / (2 * o.bend.y) : 0);
  return group(
    geode(line, r * 0.2, { from: o.from ?? 0x0d4674, to: o.to ?? 0x58c2ee, back: false, bend: o.bend, seed: o.seed, hollow: 1.1, middle: o.middle }, d.stone),
    mesh(rim(line, r * 0.055, r * 0.14, o.bend, true), d.gold),
    put0(druse(r * 0.46, r * (o.tall ?? 0.42), o.n ?? 11, d.crystal, { seed: o.seed, sides: 4 }), mx, my, z - r * 0.02),
  );
}

/** A plate of obsidian in a rim of gold. */
export const plate = (d: Dress, outline: readonly V2[], thick: number, o: { bend?: Bend; seed?: number; edge?: number; middle?: V2; colour?: THREE.ColorRepresentation } = {}) =>
  group(flaked(outline, thick, o.colour ?? NIGHT, d.stone, { bend: o.bend, seed: o.seed, middle: o.middle, back: false }), mesh(rim(outline, o.edge ?? thick * 0.32, thick * 0.42, o.bend, true), d.gold));

/** Over each of its eyes a cap of obsidian edged in gold, a splinter of crystal on it; on its brow a plate with a stone in it. */
export function helmet(head: CrabHead, d: Dress, o: { crest?: number } = {}) {
  head.stalks.forEach((stalk, i) => {
    const side = i ? 1 : -1, { at, r } = head.cups[i], was = new THREE.SphereGeometry(r * 1.13, 10, 3, 0, Math.PI * 2, 0, Math.PI * 0.37), cap = was.toNonIndexed(), lip = new THREE.TorusGeometry(r * 1.04, r * 0.06, 3, 18).rotateX(Math.PI / 2);
    was.dispose(); cap.computeVertexNormals(); cap.setIndex(Array.from({ length: cap.attributes.position.count }, (_, n) => n)); lip.deleteAttribute("uv");
    const worn = group(mesh(painted(cap, NIGHT), d.stone), mesh(lip, d.gold, 0, r * 0.44, 0), put0(mesh(growthCut(r * 0.17, r * (o.crest ?? 0.75), i + 4, 5), d.crystal), 0, r * 1.08, 0), put0(collar(r * 0.19, r * 0.14, d.gold, 7), 0, r * 1.06, 0));
    worn.position.set(...at);
    worn.rotation.set(-0.28, 0, -side * 0.14);
    stalk.add(worn);
  });
  const brow = head.on([0, 0.16, 0], [0, 0.75, 0.75], 0.9, 0.012);
  head.look.head.add(set(group(plate(d, [[0, 0.13], [0.075, 0.1], [0.155, 0.03], [0.1, -0.04], [0.04, -0.06], [0, -0.1], [-0.04, -0.06], [-0.1, -0.04], [-0.155, 0.03], [-0.075, 0.1]], 0.04, { bend: { x: 0.34, y: 0.4 }, edge: 0.011 }), put0(setGem(0.04, d.crystal, d.gold, { sides: 8, claws: 5, stretch: 1.25 }), 0, 0.02, 0.036)), brow, [0, 0.72, 0.72], [0, 1, -0.9]));
}
