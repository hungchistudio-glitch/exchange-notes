import * as THREE from "three";
import type { MouthShape } from "@/lib/shop/petMouth";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { carved, growsOut } from "../skin/field";
import { animal, Tendril, type Animal } from "./creatures";
import { ball, eyeball, frontOf, tube, type FoxEyes, type V3 } from "./foxShape";
import type { Wild } from "./lids";
import type { SoulFrame } from "./soul";

/* =========================================================
   Birds, sculpted (Chi, 2026-12-15: 我要細緻 · 通過，照這個水準做). The
   phoenix is the first; what is here is for the hummingbird and the parrot
   as well.

   What they were: balls under a pattern of feathers, a cone for a beak,
   squashed balls for a wing, cones of one colour for a tail.

   What a bird is: one coat of small feathers, each lying over the next
   one's root (`plumage`, realism/skin.ts), and on it feathers that are each
   a thing of their own: a shaft, two unequal vanes of barbs, a tip. Its
   flight feathers, its tail and its crest are those (`featherGeometry`,
   `plume`), cut to their own outline and coloured root to tip in their
   points, so that all of a bird's feathers are one material and one draw.
   Its beak is horn, hooked over the lower half, which is hinged and opens as
   it speaks; its feet have three toes before and one behind.

   Head units as `animal` has them: a skull about half a unit across its
   radius, facing +Z. Nothing in here knows about a form.
   ========================================================= */

export type Stops = ReadonlyArray<readonly [at: number, colour: THREE.ColorRepresentation]>;

// --------------------------------------------------------------- feathers

/**
 * Its coat. `edge` is the edging of each feather, `glow` the light that
 * comes up between them, `scale` how big they are beside the whole of it.
 * The skin is one material, its biggest part's: give every part the same.
 */
export function plumage(colour: THREE.ColorRepresentation, o: { edge?: THREE.ColorRepresentation; glow?: THREE.ColorRepresentation; lit?: number; scale?: number; flow?: V3; /** How far they throw colours back as they turn, 0..1: a hummingbird's. */ shine?: number; /** How plainly each is edged where the coat is dark, 0..1: a budgerigar's. */ barred?: number; /** Each drawn out to a point. */ pointed?: boolean } = {}) {
  return real(phys(colour, {
    roughness: 0.74, sheen: 0.14, sheenRoughness: 0.5, sheenColor: new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.2), envMapIntensity: 0.65,
    emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.5,
  }), { skin: { kind: "plumage", scale: o.scale, tint: o.edge, glow: o.glow, flow: o.flow ?? [0, -1, -0.3], pointed: o.pointed, ...(o.shine || o.barred ? { pupil: [o.shine ?? 0, o.barred ?? 0] as const } : {}) } });
}

/** What every feather of a bird is drawn with: its colours are in its points, `glow` is the light along its shaft and edges. */
export function featherMaterial(o: { glow?: THREE.ColorRepresentation; lit?: number; deep?: THREE.ColorRepresentation; /** As `plumage`'s. */ shine?: number; /** Seen through, as a wing is where it has just been. */ clear?: number } = {}) {
  return real(phys(0xffffff, {
    roughness: 0.52, sheen: 0.12, sheenRoughness: 0.4, sheenColor: o.shine ? 0xd0fff0 : 0xffc890, envMapIntensity: 0.8, side: THREE.DoubleSide, vertexColors: true,
    // Its edge is where its barbs end, by how much of each pixel they cover: drawn as any solid thing, with no need to be sorted.
    ...(o.clear ? { transparent: true, opacity: o.clear, depthWrite: false } : { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }),
    emissive: 0xffffff, emissiveIntensity: o.lit ?? 0.5,
  }), { skin: { kind: "vane", tint: o.deep, glow: o.glow, ...(o.shine ? { pupil: [2, o.shine] as const } : {}) } });
}

const one = new THREE.Color(), two = new THREE.Color();
/** The colour `t` of the way along, linear, as points keep it. */
function at(stops: Stops, t: number, out: THREE.Color) {
  let i = 0;
  while (i + 2 < stops.length && t > stops[i + 1][0]) i += 1;
  const [from, a] = stops[i], [to, b] = stops[Math.min(stops.length - 1, i + 1)];
  return out.set(a).lerp(two.set(b), Math.min(1, Math.max(0, (t - from) / Math.max(1e-5, to - from))));
}

/** How wide a feather is along it, 0..1: narrow at its quill, full, then round (0) or drawn out to a point (1). */
export const featherWidth = (point = 0) => (t: number) => {
  const root = 0.2 + 0.8 * Math.min(1, t / 0.3) ** 0.8;
  const from = 0.72 - point * 0.42, past = Math.max(0, (t - from) / (1 - from));
  return root * Math.max(0.06, (1 - past ** (2.2 - point * 0.5)) ** (0.5 + point * 0.4));
};

export type Feather = {
  length: number;
  width: number;
  stops: Stops;
  seed?: number;
  /** 0 round at its tip .. 1 a blade of flame. */
  point?: number;
  /** How far its end is swept toward -Y, and back toward -Z, of its length. */
  sweep?: number;
  droop?: number;
  /** An eye near its tip. */
  eye?: boolean;
  rows?: number;
};

/** One feather along +X from the origin, its face toward +Z, its leading edge (+Y) the narrower. */
export function featherGeometry(o: Feather): THREE.BufferGeometry {
  const rows = o.rows ?? 6, wide = featherWidth(o.point ?? 0), id = ((o.seed ?? 0) * 0.618 + 0.13) % 1, z0 = (o.eye ? 1 : 0) + id * 0.98;
  const sweep = o.sweep ?? 0.08, droop = o.droop ?? 0.06;
  const points: number[] = [], rest: number[] = [], colours: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i += 1) {
    // Closer together toward its tip, where its outline turns.
    const t = 1 - (1 - i / rows) ** 1.45, w = wide(t) * o.width * 0.5;
    // Which way its shaft runs there, to lay its width square to it.
    const dx = 1, dy = -sweep * 2 * t, n = Math.hypot(dx, dy);
    const x = t * o.length, y = -sweep * t * t * o.length, z = -droop * t * t * o.length;
    at(o.stops, t, one);
    for (const [v, across] of [[-1, 0.78], [0, 0], [1, 1.12]] as const) {
      const s = -v * across * w;
      points.push(x + (-dy / n) * s, y + (dx / n) * s, z + (v ? 0 : w * 0.22));
      rest.push(t, v, z0);
      colours.push(one.r, one.g, one.b);
    }
    if (i < rows) for (const k of [0, 1]) { const a = i * 3 + k, b = a + 3; index.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setAttribute("realRest", new THREE.Float32BufferAttribute(rest, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // It faces +Z, so that a light behind it is behind it.
  const normal = g.attributes.normal as THREE.BufferAttribute;
  if (normal.getZ(1) < 0) { for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]; g.setIndex(index); g.computeVertexNormals(); }
  return g;
}

/** Where a feather stands: its root, which way it points round Z (0 is +X), how far it is turned about its own length, and tipped toward the reader. */
export type Placed = Feather & { from: V3; angle: number; turn?: number; tip?: number; yaw?: number };

/** Many feathers that move as one, in one mesh: a wing's, a collar's, a fan. `side` -1 is the same seen in a mirror across X. */
export function feathers(list: readonly Placed[], material: THREE.Material, side = 1): THREE.Mesh {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const made = list.map((f, i) => {
    const g = featherGeometry({ seed: i + 1, ...f });
    // About its own length first, then up out of the plane, then round it.
    q.setFromEuler(e.set(f.turn ?? 0, -(f.tip ?? 0), f.angle, "ZYX"));
    if (f.yaw) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.yaw));
    return g.applyMatrix4(m.compose(new THREE.Vector3(...f.from), q, new THREE.Vector3(1, 1, 1)));
  });
  const whole = made.length > 1 ? mergeGeometries(made) : made[0];
  if (made.length > 1) made.forEach(g => g.dispose());
  if (side < 0) {
    for (const name of ["position", "normal"]) { const a = whole.attributes[name] as THREE.BufferAttribute; for (let i = 0; i < a.count; i += 1) a.setX(i, -a.getX(i)); }
    const turn = whole.index!;
    for (let i = 0; i < turn.count; i += 3) { const b = turn.getX(i + 1); turn.setX(i + 1, turn.getX(i + 2)); turn.setX(i + 2, b); }
  }
  return mesh(whole, material);
}

export type WingLook = {
  /** Shoulder to the tip of its longest feather, about. */
  span: number;
  /** -1 its right (the reader's left) .. 1. */
  side: number;
  quills: THREE.Material;
  flight: Stops;
  coverts: Stops;
  point?: number;
  /** How many feathers on its hand and on its arm. */
  hand?: number;
  arm?: number;
};

/**
 * A wing held open, its shoulder at the origin, spreading along +X (its
 * mirror for `side` -1), its face to +Z: feathers fanned from its hand, more
 * down its arm, two rows of coverts lapped over their roots, and the arm
 * itself in the coat it is given. `up` turns its hand feathers further round
 * (0 a level wing .. 1 raised over its head).
 */
export function openWing(o: WingLook & { coat: THREE.Material; up?: number; /** Its flight feathers alone: a wing seen where it has just been. */ bare?: boolean; /** How thick its arm is. */ limb?: number }): THREE.Group {
  const { span: s, side, up = 0.4 } = o, hand = o.hand ?? 9, arm = o.arm ?? 8;
  const elbow: V3 = [s * 0.17, s * (0.04 + up * 0.08), 0], wrist: V3 = [s * 0.31, s * (0.17 + up * 0.16), 0], end: V3 = [s * 0.4, s * (0.24 + up * 0.24), 0];
  const along = (a: V3, b: V3, t: number, z = 0): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z];
  const spread: Placed[] = [], point = o.point ?? 0.4;
  const row = (long: number, wide: number, stops: Stops, z: number, round: number, back = 0) => {
    for (let i = 0; i < hand; i += 1) {
      const t = i / (hand - 1), angle = (0.72 + up * 0.9) - t * (1.05 + up * 0.5);
      const full = s * (0.6 + 0.08 * Math.sin(Math.min(1, t * 1.6 + 0.2) * Math.PI) - t * 0.1);
      spread.push({ from: along(end, wrist, t, z - i * s * 0.0022), angle, length: full * long, width: s * 0.1 * wide, stops, point: round, sweep: 0.1 - t * 0.06, droop: 0.04, seed: i + back * 31, rows: long > 0.6 ? 6 : 3 });
    }
    for (let i = 0; i < arm; i += 1) {
      const t = i / (arm - 1), from = t < 0.5 ? along(wrist, elbow, t * 2) : along(elbow, [0, 0, 0], (t - 0.5) * 2);
      const angle = (-0.36 + up * 0.36) - t * (0.95 + up * 0.2);
      spread.push({ from: [from[0], from[1], z - (hand + i) * s * 0.0022], angle, length: s * (0.5 - t * 0.17) * long, width: s * 0.105 * wide, stops, point: round * 0.6, sweep: 0.05, droop: 0.05, seed: 50 + i + back * 31, rows: long > 0.6 ? 5 : 3 });
    }
  };
  row(1, 1, o.flight, 0, point);
  if (o.bare) return group(feathers(spread, o.quills, side));
  row(0.52, 0.94, o.coverts, s * 0.018, point * 0.6, 1);
  row(0.3, 0.82, o.coverts, s * 0.032, point * 0.4, 2);
  const limb = tube(o.coat, ([[0, 0, 0], elbow, wrist, end] as V3[]).map(([x, y]) => [x * side, y, s * 0.012] as V3), [s * 0.085, s * 0.062, s * 0.045, s * 0.026].map(r => r * (o.limb ?? 1)), 10, 7);
  return group(feathers(spread, o.quills, side), limb);
}

/** A wing folded along its flank: its shoulder at the origin, its feathers running to +X and a little down (its mirror for `side` -1), its face to +Z. */
export function foldedWing(o: WingLook & { coat: THREE.Material }): THREE.Group {
  const { span: l, side } = o, hand = o.hand ?? 5, arm = o.arm ?? 6, list: Placed[] = [];
  for (let i = 0; i < hand; i += 1) list.push({ from: [l * (0.16 - i * 0.012), -l * (0.04 + i * 0.014), i * l * 0.003], angle: -0.3 - i * 0.055, length: l * (0.86 - i * 0.06), width: l * 0.13, stops: o.flight, point: o.point ?? 0.35, sweep: -0.03, droop: 0.02, seed: i });
  for (let i = 0; i < arm; i += 1) list.push({ from: [l * (0.2 - i * 0.034), -l * (0.02 + i * 0.022), l * (0.018 + i * 0.002)], angle: -0.46 - i * 0.07, length: l * (0.5 - i * 0.025), width: l * 0.13, stops: o.flight, point: 0.1, sweep: 0, droop: 0.04, seed: 20 + i, rows: 5 });
  for (let k = 0; k < 2; k += 1) for (let i = 0; i < arm; i += 1) list.push({ from: [l * (0.17 - i * 0.036 - k * 0.02), l * (0.03 - i * 0.03), l * (0.034 + k * 0.014)], angle: -0.42 - i * 0.1, length: l * (0.28 - k * 0.09), width: l * 0.115, stops: o.coverts, point: 0.05, droop: 0.1, seed: 40 + i + k * 9, rows: 4 });
  const shoulder = ball(o.coat, [side * l * 0.09, -l * 0.015, l * 0.01], [l * 0.15, l * 0.115, l * 0.07]);
  shoulder.rotation.z = -side * 0.5;
  return group(feathers(list, o.quills, side), shoulder);
}

/** How many rings a plume bends by: more where it must go round an eye. */
const plumeRings = (o: Feather & { segments?: number }) => (o.segments ?? 12) + (o.eye ? 8 : 0);

/**
 * Feathers hung round a neck, row under row, as a cock's hackles lie: each
 * from the ring about `at`, down and out. `rows` from the top one to the
 * longest; `round` is how far about it they go each side, in radians.
 */
export function hackles(o: { at: V3; wide: V3; rows: ReadonlyArray<{ up: number; out: number; length: number; width: number; count: number; tip: number; stops: Stops; point?: number }>; round?: number; lean?: number }, quills: THREE.Material): THREE.Mesh {
  const list: Placed[] = [], round = o.round ?? 2.1;
  o.rows.forEach((row, r) => {
    for (let i = 0; i < row.count; i += 1) {
      const yaw = ((i + (r % 2 ? 0.5 : 0)) / (row.count - 1) * 2 - 1) * round, s = Math.sin(yaw), c = Math.cos(yaw), back = Math.max(0, -c);
      list.push({
        from: [o.at[0] + s * o.wide[0] * row.out, o.at[1] + row.up + back * (o.lean ?? 0), o.at[2] + c * o.wide[2] * row.out],
        angle: -Math.PI / 2 + Math.sin(i * 12.9 + r * 4.1) * 0.09, yaw, tip: row.tip + Math.sin(i * 7.7 + r) * 0.06,
        length: row.length * (1 - Math.abs(yaw) * 0.08 + Math.sin(i * 5.3) * 0.05), width: row.width, stops: row.stops, point: row.point ?? 0.7, droop: 0.16, sweep: 0, rows: 4, seed: i + r * 17,
      });
    }
  });
  return feathers(list, quills);
}

/** A long feather that bends as a tail does (kit.ts, addTail gives its root and its bend): up +Y from the origin, facing +Z. */
export function plume(material: THREE.Material, o: Feather & { segments?: number }): Tendril {
  const wide = featherWidth(o.point ?? 0.5), segments = plumeRings(o);
  // With an eye near its tip it widens there, as a peacock's does.
  const full = (t: number) => o.width * 0.5 * (o.eye ? Math.max(0.05, (0.3 + 0.16 * Math.sin(t * Math.PI)) * Math.min(1, 0.25 + t * 3) * (1 - Math.max(0, (t - 0.93) / 0.07)) + (t > 0.999 ? 0 : 1) * Math.exp(-(((t - 0.82) / 0.1) ** 2)) * 0.7) : wide(t));
  const tail = new Tendril(material, o.length, full, segments, 2, true);
  const g = tail.mesh.geometry, id = ((o.seed ?? 0) * 0.618 + 0.13) % 1, z0 = (o.eye ? 1 : 0) + id * 0.98;
  const rest = new Float32Array((segments + 1) * 9), colours = new Float32Array((segments + 1) * 9);
  for (let i = 0; i <= segments; i += 1) {
    at(o.stops, i / segments, one);
    for (let j = 0; j < 3; j += 1) { rest.set([i / segments, j - 1, z0], (i * 3 + j) * 3); colours.set([one.r, one.g, one.b], (i * 3 + j) * 3); }
  }
  g.deleteAttribute("uv");
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  g.setAttribute("realRest", new THREE.BufferAttribute(rest, 3));
  return tail;
}

/** A `plume` set on `parent`, bent as a form's tail is (kit.ts, addTail; `formLife` moves it). `yaw` turns its face aside. */
export function trail(parent: THREE.Object3D, material: THREE.Material, feather: Feather & { segments?: number }, from: V3, turn: number, bend: number, phase: number, o: { wave?: number; lean?: number; yaw?: number } = {}) {
  const tail = plume(material, feather), root = group(tail.mesh), wave = o.wave ?? 0.07;
  root.position.set(...from);
  root.rotation.set(o.lean ?? 0, o.yaw ?? 0, turn);
  parent.add(root);
  tail.pose(bend, wave, phase);
  return { tail, root, bend, phase, wave, segments: plumeRings(feather), around: 2 };
}

// -------------------------------------------------------------------- beak

export type BeakLook = { /** What it is of, where that is not horn. */ of?: THREE.Material; colour: THREE.ColorRepresentation; dark?: THREE.ColorRepresentation; long: number; deep: number; hook: number; /** How broad it is beside how deep. */ wide?: number };

/** A beak from the origin toward +Z: the upper half hooked over the lower, which turns about its own root (`lower`). */
export function beak(o: BeakLook): { whole: THREE.Group; lower: THREE.Group } {
  const horn = o.of ?? phys(o.colour, { roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  const dark = std(o.dark ?? 0x3a1608, 0, 0.45);
  const { long: l, deep: d, hook: h } = o;
  const half = (points: readonly V3[], radii: readonly number[], ridge: number) => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
    const r = (t: number) => { const s = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(s)), f = s - i; return radii[i] + (radii[i + 1] - radii[i]) * f * f * (3 - 2 * f); };
    const g = taperedTube(curve, r, ridge ? 9 : 5, 10);
    // Narrower than it is deep, with a keel along the top of it.
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      p.setX(i, x * (o.wide ?? 0.8) * (1 - ridge * 0.1));
    }
    g.computeVertexNormals();
    g.deleteAttribute("uv");
    return g;
  };
  const upper = mesh(half([[0, 0, -0.06], [0, 0.004, l * 0.34], [0, -d * 0.22, l * 0.78], [0, -d * 0.95 * h - d * 0.2, l]], [d, d * 0.88, d * 0.5, d * 0.06], 1), horn);
  const under = mesh(half([[0, 0, -0.05], [0, -d * 0.04, l * 0.3], [0, d * 0.02, l * 0.64]], [d * 0.72, d * 0.56, d * 0.12], 0), horn);
  const lower = group(under);
  lower.position.set(0, -d * 0.62, 0);
  // Breathing holes, and the dark of the line it opens along.
  const holes = ([-1, 1] as const).map(side => { const hole = ball(dark, [side * d * 0.66, d * 0.28, l * 0.2], [d * 0.1, d * 0.12, d * 0.2]); hole.geometry.deleteAttribute("uv"); return hole; });
  return { whole: group(upper, lower, ...holes), lower };
}

// -------------------------------------------------------------------- head

export type BirdCoat = { main: number; mask: number; throat: number };
export type BirdHeadLook = {
  /** What its lids are of, where they are not its mask's colour. */
  lid?: THREE.Material;
  coat: BirdCoat;
  /** Its coat's material, in a colour. */
  dress: (colour: number) => THREE.Material;
  eyes: FoxEyes;
  beak: BeakLook;
  /** 0 a chick, all forehead .. 1 grown, its crown low and its face long. */
  grown: number;
  calm?: number;
  /** A flush on its cheeks. */
  blush?: number;
};
/** A bird's eye (souls/lids.ts): a fine-grained iris, a round pupil, a third lid that crosses it with every blink. */
export const BIRD: Wild = { third: "quick", grain: 0.7, flesh: 0xe0a49a, dark: [0.8, 0.8] };

export type BirdHead = { look: Animal; mouth: V3; lower: THREE.Group; crown: V3; face: (x: number, y: number) => number };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const SIDES = [-1, 1] as const;
const turned = <T extends THREE.Object3D>(object: T, x: number, y = 0, z = 0): T => { object.rotation.set(x, y, z); return object; };

/** A bird's head, round in its crown, its face drawn forward into its beak, a mask about its eyes. */
export function birdHeadShape(o: BirdHeadLook): BirdHead {
  const { grown: k, dress } = o;
  const look = animal({ fur: o.coat.main, pale: o.coat.throat, ears: "none", muzzle: 0, eye: o.eyes.size, wide: 1, calm: o.calm });
  const head = look.head;
  for (const child of [...head.children]) if (child instanceof THREE.Mesh) { head.remove(child); child.geometry.dispose(); }
  const main = dress(o.coat.main), mask = dress(o.coat.mask), throat = dress(o.coat.throat);
  const rootZ = mix(0.37, 0.4, k), rootY = mix(-0.045, -0.04, k);
  const skull = [
    ball(main, [0, 0.06, -0.05], [mix(0.44, 0.345, k), mix(0.42, 0.335, k), mix(0.42, 0.42, k)]),
    ball(main, [0, mix(0.16, 0.135, k), 0.12], [0.27, mix(0.25, 0.185, k), mix(0.25, 0.26, k)]),
    ...SIDES.map(side => ball(mask, [side * mix(0.2, 0.17, k), mix(0.02, 0.035, k), 0.135], [mix(0.18, 0.16, k), mix(0.155, 0.135, k), 0.2])),
    ball(throat, [0, mix(-0.18, -0.15, k), mix(0.07, 0.08, k)], [mix(0.26, 0.2, k), mix(0.19, 0.165, k), 0.24]),
    // A brow over each eye, from the root of its beak back: what makes a grown one's look steady.
    ...(k > 0.5 ? SIDES.map(side => tube(main, [[side * 0.06, 0.075, 0.36], [side * 0.17, 0.168, 0.29], [side * 0.3, 0.2, 0.1]], [0.03, 0.05, 0.03], 7, 7)) : []),
    ...(o.blush === undefined ? [] : SIDES.map(side => ball(dress(o.blush!), [side * 0.265, -0.085, 0.2], [0.085, 0.07, 0.09]))),
    // Its face, narrowing to the root of its beak.
    tube(mask, [[0, 0.04, 0.14], [0, rootY + 0.02, rootZ - 0.08], [0, rootY, rootZ + 0.02]], [0.2, 0.145, o.beak.deep * 1.04], 8),
  ];
  head.add(...skull);
  const front = frontOf(skull);

  // Eyes well to the sides, as a bird's are, but looking at the reader; a ring of bare skin round each.
  const s = o.eyes.size, ex = mix(0.205, 0.178, k), ey = mix(0.05, 0.07, k), ez = front(ex, ey) - s * 0.8;
  // Its sockets, in the shade of its own colour: a dark of their own showed grey at the corner by its beak.
  const liner = dress(new THREE.Color(o.coat.mask).lerp(new THREE.Color(0x2a120c), 0.5).getHex());
  look.eyes.forEach((eye, i) => {
    const side = i ? 1 : -1;
    for (const child of [...eye.children]) { eye.remove(child); child.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose(); }); }
    eye.position.set(side * ex, ey, ez);
    eye.rotation.y = side * 0.4;
    eye.add(eyeball(o.eyes, side, o.coat.mask, o.lid));
    head.add(turned(carved(ball(liner, [side * ex, ey - s * 0.03, ez + s * 0.66], [s * 0.9, s * (0.62 - o.eyes.lid * 0.5), s * 0.98])), 0, side * 0.4, side * o.eyes.slant));
  });

  const { whole, lower } = beak(o.beak);
  whole.position.set(0, rootY, rootZ);
  head.add(growsOut(whole));
  // Its words come out of here (outfit.ts, mouthOf).
  lower.userData.speaksFrom = true;
  return { look, mouth: [0, rootY - o.beak.deep * 0.5, rootZ + o.beak.long * 0.3], lower, crown: [0, mix(0.46, 0.41, k), 0.02], face: front };
}

/* How far a beak opens for each shape (lib/shop/petMouth.ts): a beak cannot
   round or widen, so it says them by how far it opens. */
const BEAK: Record<MouthShape, number> = { open: 1.1, round: 0.95, wide: 0.75, closed: 0.1 };
/** How far a beak is open for what it says now, 0..1. */
export const beakOpen = (f: SoulFrame) => f.mouth * BEAK[f.shape];

/** Its beak, opened as another's mouth is (companions.ts, Mouth). */
export const beakMouth = (lower: THREE.Group) => ({
  group: lower,
  set(k: number) { lower.rotation.x = k * 0.42; },
  say(f: SoulFrame, other = 0) { this.set(Math.max(other, beakOpen(f))); },
});

// -------------------------------------------------------------------- feet

/**
 * A bird's foot, its sole at the origin's height, toes to +Z: a ringed shank
 * from `shank` (its heel, in the foot's own frame) down to it, three toes
 * before and one behind, each in two joints, a talon at its end.
 */
export function birdFoot(skin: THREE.Material, claw: THREE.Material, size: number, shank?: V3, grip = 0, /** Of fewer triangles, where it is small. */ plain = false) {
  const toe = (angle: number, long: number, back = false) => {
    const s = Math.sin(angle), c = Math.cos(angle), r = size * 0.15;
    const on = (far: number, up: number): V3 => [s * far, up, c * far];
    const line = [on(0, r * 1.5), on(long * 0.42, r * 1.9), on(long * 0.78, r * (1.2 - grip * 2)), on(long, r * (0.95 - grip * 5))];
    const joint = taperedTube(new THREE.CatmullRomCurve3(line.map(p => new THREE.Vector3(...p))), t => r * (1 - t * 0.34) * (1 + 0.12 * Math.cos(t * Math.PI * 6)), back || plain ? 4 : 6, plain ? 4 : 5);
    joint.deleteAttribute("uv");
    const end = line[3], tip = long + size * 0.36;
    const nail = taperedTube(new THREE.CatmullRomCurve3([end, on(long + size * 0.16, r * (1.15 - grip * 6)), on(tip, r * (0.1 - grip * 9))].map(p => new THREE.Vector3(...(p as [number, number, number])))), t => r * 0.62 * (1 - t * 0.94), plain ? 2 : 3, plain ? 3 : 4);
    nail.deleteAttribute("uv");
    return [mesh(joint, skin), mesh(nail, claw)];
  };
  const parts = [...toe(-0.5, size * 0.86), ...toe(0, size), ...toe(0.5, size * 0.86), ...toe(Math.PI, size * 0.46, true)];
  if (shank) {
    const ringed = taperedTube(new THREE.CatmullRomCurve3([new THREE.Vector3(...shank), new THREE.Vector3(shank[0] * 0.4, shank[1] * 0.45, shank[2] * 0.4 - size * 0.04), new THREE.Vector3(0, size * 0.16, 0)]), t => size * (0.17 - t * 0.03 + Math.max(0, t - 0.86) * 0.5) * (1 + 0.07 * Math.abs(Math.sin(t * Math.PI * 5))), 10, 6);
    ringed.deleteAttribute("uv");
    parts.push(mesh(ringed, skin));
  }
  return group(...parts);
}
