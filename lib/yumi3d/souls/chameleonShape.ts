import * as THREE from "three";

import { along, Mouth, type Alive } from "../companions";
import { gold, growthCut } from "../forms/jewels";
import type { Head } from "../forms/kit";
import { group, mesh, phys, std } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { carved, coatMaterial, growsOut } from "../skin/field";
import { animal, Tendril } from "./creatures";
import { ball, eyeball, stroke, tube, type FoxEyes, type V3 } from "./foxShape";
import type { Tint } from "./insectShape";
import type { Wild } from "./lids";
import { blush, GOLD, jade, jadeLump, laid, leaf } from "./leafShape";
import { bareHead, ice, smoothly, surfaceOf } from "./seaShape";
import type { SoulFrame } from "./soul";

/* =========================================================
   The chameleon, sculpted (Chi, 2026-12-15: 草 翡翠葉脈 · 變色龍 會慢慢變色的
   鱗甲).

   What it was: an egg with a cone on it, a spiral of pipe stuck on behind.

   What a chameleon is: a leaf that walks. Seen from the side it is tall and
   arched, seen from the front hardly there; a helmet of bone (its casque)
   carries its brow back over its neck, a ridge from its nostril up to the
   top of it; each eye stands out in a turret of its own skin, open only at
   its tip, and looks where it likes; its mouth runs back past its eyes, so
   it seems always to be smiling at something it has not told you; its hands
   are mittens, two fingers against three, made for holding a twig; and its
   tail rolls up.

   And its colour is not paint. Under every grain of its skin lie crystals
   that throw one colour back, and it moves them further apart or closer: so
   the new colour runs along it, nose to tail, grain by grain (`chroma`,
   realism/skin.ts). What it wears is of jade leaf, and it has taught the
   leaves to do it too.

   Worn by the one on its twig (companions.ts) and by its four forms
   (forms/chameleon.ts). Head units, as `animal` has them.
   ========================================================= */

const SIDES = [-1, 1] as const;

export const GREEN = 0x36ac3c, LIME = 0xc6ea6a, BACK = 0x128a56, MOSS = 0x07584a, TEAL = 0x1cbfa4, AMBER = 0xffae3c;

/** The colours it goes through, red to violet: of its leaves, and where a guardian's tail rolls up. */
export const SEVEN = [0xf0503c, 0xff8c2e, 0xf7c834, 0x4cc24a, 0x1fb8b4, 0x3d84ee, 0x9b5cf0] as const;
const DARK = [0x7c1220, 0x8a3208, 0x8a5c06, 0x0a5a30, 0x04565e, 0x142c8a, 0x40188a] as const;
/** A leaf of the `i`th of them, deep at its root. */
export const seventh = (i: number, edge = 0.2): Tint => blush(DARK[i % 7], SEVEN[i % 7], edge);

/** Its lids are one, a cone of scales open only at its tip (Chi, 2026-12-26: 以真實性為主): `open`, and its pupil in the dark. */
const wild = (dark: number, open: number): Wild => ({ third: "none", grain: 1, flesh: 0x3a2a1c, dark: [dark, dark], open });

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.118, iris: 0xd88a20, deep: 0x3c1804, pupil: [0.6, 0.6], wild: wild(0.72, 0.8), lid: -0.34, low: -0.22, slant: 0, lit: 0.4 },
  1: { size: 0.116, iris: 0xf09c24, deep: 0x4c2004, pupil: [0.52, 0.52], wild: wild(0.66, 0.74), lid: -0.28, low: -0.18, slant: 0, lit: 0.46 },
  2: { size: 0.11, iris: 0xffac2a, deep: 0x6a3004, pupil: [0.44, 0.44], wild: wild(0.58, 0.66), lid: -0.22, low: -0.14, slant: 0, lit: 0.5 },
  3: { size: 0.108, iris: 0xffb62e, deep: 0x743a04, pupil: [0.42, 0.42], wild: wild(0.56, 0.62), lid: -0.16, low: -0.12, slant: 0, lit: 0.56 },
  4: { size: 0.108, iris: 0xffc23a, deep: 0x804404, pupil: [0.4, 0.4], wild: wild(0.54, 0.6), lid: -0.12, low: -0.1, slant: 0, lit: 0.7 },
};

/**
 * What a form of it is made of, once each, so that its parts are drawn
 * together. `nose` is where that is in the form's own frame: its colours
 * run from there.
 */
export function dressOf(o: { lit?: number; scale?: number; nose: V3; glow?: THREE.ColorRepresentation }) {
  const lit = o.lit ?? 0.6;
  const chroma = (flow: V3, scale: number | undefined, colour: THREE.ColorRepresentation, map?: THREE.Texture) => real(phys(colour, { ...(map ? { map } : {}), roughness: 0.46, clearcoat: 0.4, clearcoatRoughness: 0.32, emissive: 0xffffff, emissiveIntensity: lit }), { skin: { kind: "chroma", tint: TEAL, flow, scale, glow: o.glow } });
  const scale = o.scale ?? 0.014;
  return {
    /** Its skin. (One material for each, all joined into one.) */
    hide: (colour: THREE.ColorRepresentation) => coatMaterial(chroma(o.nose, scale, colour)),
    /** Along a tail: in bands. */
    banded: (stops: ReadonlyArray<readonly [number, THREE.ColorRepresentation]>) => coatMaterial(chroma(o.nose, scale, 0xffffff, along(stops))),
    /** The same, for a tail with a mesh of its own: every colour already, so it takes on no other. */
    rolled: (stops: ReadonlyArray<readonly [number, THREE.ColorRepresentation]>) => { const one = coatMaterial(chroma(o.nose, scale, 0xffffff, along(stops)), false); one.userData.keeps = true; return one; },
    lid: coatMaterial(chroma([0, 0, 0], scale * 0.6, 0x1f9a74), false),
    leaf: jade({ lit: lit * 0.8 }),
    /** Its mail, in four rows: each a colour further on than the one over it, and all of them moving on. */
    mail: [0, 1, 2, 3].map(row => { const one = jade({ lit: lit * 0.8 }); dyed(row, 0, one.color); return one; }) as [THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial],
    stem: jadeLump(0x14683c, { lit: lit * 0.7, glow: 0x58c85a }),
    spine: jadeLump(0xa6dc4c, { lit: lit * 0.9, glow: 0xf0ffa0 }),
    claw: phys(0x2c2a22, { roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    metal: gold(GOLD),
    prism: ice(0xdcd0ff, 0x4a26d0, { frost: 0.03, lit: 1.05 }),
    mirror: std(0x7cc8b4, 1, 0.04, { envMapIntensity: 1.5 }),
    tongue: phys(0xf0607c, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0x7a0c28, emissiveIntensity: 0.4 }),
    line: std(0x17402a, 0, 0.6),
  };
}
export type Dress = ReturnType<typeof dressOf>;

/** Green with dark bands across it, `n` of them, from its root to its tip; `to` is what it turns to at its end. */
export function bands(n: number, o: { from?: THREE.ColorRepresentation; dark?: THREE.ColorRepresentation; to?: THREE.ColorRepresentation; wide?: number } = {}) {
  const a = new THREE.Color(o.from ?? GREEN), b = new THREE.Color(o.to ?? TEAL), dark = o.dark ?? MOSS, wide = o.wide ?? 0.34, list: Array<[number, THREE.ColorRepresentation]> = [[0, a.getHex()]];
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.6) / n, half = wide / n / 2, at = (x: number) => a.clone().lerp(b, x).getHex();
    list.push([t - half * 1.5, at(t)], [t - half * 0.6, dark], [t + half * 0.6, dark], [Math.min(0.999, t + half * 1.5), at(t)]);
  }
  list.push([1, b.getHex()]);
  return list;
}
/** Through all seven of its colours, `times` over, from a green root. */
export function rainbow(times = 1): Array<[number, THREE.ColorRepresentation]> {
  const n = Math.round(7 * times);
  return [[0, GREEN], ...Array.from({ length: n }, (_, i) => [0.16 + (i / (n - 1)) * 0.84, SEVEN[(i + 3) % 7]] as [number, THREE.ColorRepresentation])];
}

// ------------------------------------------------------------------ its head

export type ChamHead = Head & {
  /** Its two eyes, the whole turret of each, its left one first. */
  turrets: THREE.Object3D[];
  on: ReturnType<typeof surfaceOf>;
  /** Where its tongue comes from. */
  lips: V3;
  /** The top of its casque. */
  top: V3;
};

/**
 * Its head, as `formLife` takes one, looking along +Z: a long jaw, a casque
 * behind (`tall`), a ridge from its nose to the top of that, an eye in a
 * turret at each side. `turn` is how far aside its eyes look.
 */
export function chamHead(stage: 0 | 1 | 2 | 3 | 4, d: Dress, o: { scale: number; at: V3; tall?: number; turn?: number; calm?: number }): ChamHead {
  const look = bareHead(animal({ fur: GREEN, pale: LIME, ears: "none", muzzle: 0, eye: EYES[stage].size, wide: 1, calm: o.calm })), { head } = look;
  const main = d.hide(GREEN), pale = d.hide(LIME), moss = d.hide(MOSS), teal = d.hide(TEAL), amber = d.hide(AMBER), deep = d.hide(0x0c2a1c), tall = o.tall ?? [0.2, 0.26, 0.36, 0.4, 0.46][stage];
  const top: V3 = [0, 0.4 + tall * 0.72, -0.34 - tall * 0.38];
  const skull = [
    ball(main, [0, 0.07, -0.1], [0.33, 0.34, 0.4]),
    // Its snout, long and level above, and its jaw under it.
    tube(main, [[0, 0.08, 0.02], [0, 0.03, 0.3], [0, -0.01, 0.5], [0, -0.03, 0.6]], [0.29, 0.215, 0.145, 0.09], 10, 10),
    tube(pale, [[0, -0.12, -0.06], [0, -0.15, 0.24], [0, -0.135, 0.46], [0, -0.115, 0.56]], [0.24, 0.19, 0.12, 0.07], 10, 10),
    // The muscles of its jaw, and its throat.
    ...SIDES.map(side => ball(main, [side * 0.215, -0.06, 0.02], [0.135, 0.185, 0.23])),
    ball(pale, [0, -0.24, 0.02], [0.17, 0.14, 0.23]),
    // Its casque: a keel of bone, tall and thin.
    tube(main, [[0, 0.2, -0.04], [0, 0.34 + tall * 0.3, -0.22 - tall * 0.14], top], [0.25, 0.155, 0.04], 10, 9),
    tube(moss, [[0, 0.2, -0.24], [0, 0.3 + tall * 0.24, -0.33 - tall * 0.2]], [0.22, 0.1], 5, 9),
  ];
  // The ridge over each eye, from its nose to the top of its casque: what makes its look steady.
  const ridges = SIDES.map(side => tube(stage > 1 ? amber : teal, [[side * 0.035, 0.065, 0.58], [side * 0.12, 0.15, 0.4], [side * 0.215, 0.275, 0.14], [side * 0.19, 0.37 + tall * 0.18, -0.14], [side * 0.02, top[1], top[2]]], [0.022, 0.034, 0.046, 0.04, 0.026], 16, 7));
  head.add(...skull, ...ridges);
  const on = surfaceOf(skull), turn = o.turn ?? 0.66, s = EYES[stage].size;

  look.eyes.forEach((eye, i) => {
    const side = SIDES[i], way: V3 = [side * Math.sin(turn), 0.05, Math.cos(turn)], at = on([side * 0.16, 0.115, 0.12], way, 0.8);
    for (const child of [...eye.children]) { eye.remove(child); child.traverse(one => { if (one instanceof THREE.Mesh) one.geometry.dispose(); }); }
    eye.position.set(at[0] - way[0] * s * 0.2, at[1], at[2] - way[2] * s * 0.2);
    eye.rotation.y = side * turn;
    const ball3 = group(eyeball(EYES[stage], side, GREEN, d.lid));
    ball3.position.z = s * 0.62;
    // Its turret: rings of its own skin round it, drawn in toward its tip.
    eye.add(
      tube(main, [[0, 0, -s * 1.2], [0, 0, -s * 0.2], [0, 0, s * 0.42]], [s * 1.6, s * 1.46, s * 1.06], 6, 12),
      carved(ball(deep, [0, 0, s * 1.02], [s * 1.0, s * 1.0, s * 1.02])),
      turnedRing(teal, s * 1.34, s * 0.2, -s * 0.02), turnedRing(amber, s * 1.14, s * 0.17, s * 0.36),
      ball3,
    );
  });

  // The long line of its mouth: round its snout, back past its eyes, and up.
  const lip = [-1.9, -1.45, -0.95, -0.45, 0, 0.45, 0.95, 1.45, 1.9].map(a => {
    const up = -0.085 + 0.075 * smoothly(0.9, 1.9, Math.abs(a));
    return on([0, up, 0.2], [Math.sin(a), 0, Math.cos(a)], 0.9, 0.004);
  });
  head.add(growsOut(stroke(d.line, lip, 0.0115, 26)));
  // Its nostrils.
  for (const side of SIDES) head.add(ball(d.line, on([side * 0.05, 0.02, 0.4], [side * 0.7, 0.35, 0.8], 0.6, -0.002), [0.0125, 0.0105, 0.0105]));
  const lips: V3 = [0, -0.085, 0.66];
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: new Mouth(head, [0, -0.1, 0.62], 0.05, 10), face, turrets: look.eyes, on, lips, top };
}
/** A fold of skin round a turret's axis. */
function turnedRing(material: THREE.Material, r: number, thick: number, z: number) {
  return mesh(shapes.torus(r, thick, 6, 18), material, 0, 0, z);
}

/** Each eye looks for itself: one at the reader, the other at whatever it has heard. Now and then they agree. */
export function watching(piece: Alive, turrets: readonly THREE.Object3D[], seed = 0) {
  const now = [0, 0].map(() => ({ x: 0, y: 0 }));
  return (f: SoulFrame) => turrets.forEach((eye, i) => {
    const side = SIDES[i], agree = smoothly(0.55, 0.8, Math.sin(f.c * 0.31 + seed)), one = now[i];
    // It does not glide there: it is there.
    const step = Math.floor(f.c * (i ? 0.8 : 0.62) + seed + i * 0.5), pick = (n: number) => Math.sin(step * 12.9 + n * 78.2 + i * 37.7 + seed);
    const x = (1 - agree) * pick(1) * 0.42 - agree * side * 0.16, y = (1 - agree) * pick(2) * 0.2, k = 1 - Math.exp(-f.dt * 11);
    one.x += (x * f.awake - one.x) * k; one.y += (y * f.awake - one.y) * k;
    piece.turn(eye, one.y, one.x, 0);
  });
}

// ------------------------------------------------------------------ its body

/**
 * A hand, its wrist at the origin, reaching down -Y: two fingers to one side
 * of what it holds (along its own X), three to the other, a claw on each.
 */
export function mitten(d: Dress, main: THREE.Material, s: number, o: { open?: number; claws?: boolean } = {}) {
  const open = o.open ?? 1, finger = (z: number, x: number): V3[] => [[x * 0.2 * s, -0.14 * s, z * 0.1 * s], [x * 0.42 * s, -0.4 * s, z * 0.56 * open * s], [x * 0.46 * s, -0.86 * s, z * 0.62 * open * s], [x * 0.4 * s, -1.14 * s, z * 0.36 * open * s]];
  const fingers = [[1, -0.55], [1, 0.55], [-1, -0.8], [-1, 0], [-1, 0.8]] as const;
  return group(
    ball(main, [0, -0.06 * s, 0], [0.34 * s, 0.34 * s, 0.34 * s]),
    ...fingers.map(([z, x]) => tube(main, finger(z, x), [0.25 * s, 0.215 * s, 0.18 * s, 0.1 * s], 6, 6)),
    ...(o.claws === false ? [] : fingers.map(([z, x]) => {
      const end = finger(z, x)[3], claw = mesh(shapes.cone(0.065 * s, 0.24 * s, 5), d.claw, end[0], end[1] - 0.06 * s, end[2] - z * 0.03 * s);
      claw.geometry.deleteAttribute("uv");
      claw.rotation.x = Math.PI - z * 0.5;
      return growsOut(claw);
    })),
  );
}

/** Leaves stood along its back, each of the next of its seven colours, their faces to either side: `at(u)` is where, `way(u)` which way up. */
export function sail(d: Dress, o: { count: number; at: (u: number) => V3; way: (u: number) => V3; tall: (u: number) => number; wide?: number; from?: number; material?: THREE.Material; teeth?: number; face?: V3 }) {
  return Array.from({ length: o.count }, (_, i) => {
    const u = o.count > 1 ? i / (o.count - 1) : 0.5, l = o.tall(u);
    const one = laid(leaf({ length: l, width: l * (o.wide ?? 0.62), fold: 0.12, teeth: o.teeth ?? 4, bite: 0.07, broad: 0.4, seed: i + 2, colour: seventh(i + (o.from ?? 0)) }, o.material ?? d.leaf), o.way(u), o.face ?? [0, 0, 1]);
    const held = group(one);
    held.position.set(...o.at(u));
    return held;
  });
}

/** Small spines in a row, as it is born with down its back. */
export function spines(d: Dress, places: ReadonlyArray<readonly [V3, V3]>, tall: number) {
  return places.map(([p, way], i) => {
    const g = shapes.cone(tall * 0.34, tall * (i % 2 ? 0.8 : 1), 5).translate(0, tall * 0.3, 0);
    g.deleteAttribute("uv");
    const one = laid(mesh(g, d.spine), way, [0, 0, 1]);
    one.position.set(...p);
    one.scale.z = 0.6;
    return growsOut(one);
  });
}

/** A cut crystal that has all its colours in it, standing up +Y in a ring of gold. */
export function prism(d: Dress, r: number, height: number, seed = 1) {
  const foot = shapes.torus(r * 1.02, r * 0.2, 4, 10).rotateX(Math.PI / 2);
  foot.deleteAttribute("uv");
  return group(mesh(growthCut(r, height, seed), d.prism), mesh(foot, d.metal, 0, height * 0.06, 0));
}

/** Its tail, coiled the way only a chameleon's is: the coil tightens and lets go. */
export function coiledTail(material: THREE.Material, length: number, radius: number, o: { turns?: number; rings?: number } = {}) {
  const tail = new Tendril(material, length, t => radius * (1 - t) ** 0.8 + radius * 0.13, o.rings ?? 30, 10), turns = o.turns ?? 1;
  // No tighter than this, or its tip lies against the turn outside it and the two are one skin.
  const pose = (k: number, t: number) => tail.pose(-0.9 * k, 0.02, t, 0.02, 1, -6.3 * k * turns);
  pose(1, 0);
  return { tail, pose };
}

// ---------------------------------------------------------------- its colours

const ASLEEP = new THREE.Color(0xe4edc6);
const one = new THREE.Color();
/** The colour a row of its mail is in, `gone` colours on from how it was made: green at its shoulders, violet at its hem. */
function dyed(row: number, gone: number, out: THREE.Color) {
  const x = (3 + row + gone) % 7, i = Math.floor(x);
  return out.set(SEVEN[i]).lerp(one.set(SEVEN[(i + 1) % 7]), smoothly(0.2, 0.8, x - i));
}
/** How long it keeps a colour, how long it goes without one, and how much of itself it changes in a second. */
const HOLD = 5.5, REST = 2.5, RUN = 0.42;

/**
 * Its colours move (Chi: 會慢慢變色). Every few seconds it looks at what she
 * has on (`f.tones`) and that colour runs along it from its nose, its edge
 * every colour at once; after a while it lets go of it again, tail first.
 * Glad, it is all of them together; asleep it goes pale, as they do. Its
 * mail turns row after row, through all seven. Still, it is as it was built.
 */
export function changing(piece: Alive, root: THREE.Object3D, d: Dress, o: { always?: number } = {}) {
  type Hide = { uSkinPupil: { value: THREE.Vector2 }; uSkinTint: { value: THREE.Color } };
  let hides: { hide: Hide; keeps: boolean }[] | null = null;
  const rest = new THREE.Color(TEAL), tint = new THREE.Color(TEAL), dye = [4, 1, 5, 2, 6, 0].map(i => new THREE.Color(SEVEN[i])), hsl = { h: 0, s: 0, l: 0 };
  const find = () => {
    const all = new Map<Hide, boolean>();
    root.traverse(object => {
      const material = (object as THREE.Mesh).material as THREE.Material | undefined;
      if (material && !Array.isArray(material) && (material.userData.real as { skin?: { kind?: string } } | undefined)?.skin?.kind === "chroma" && material.userData.skin) all.set(material.userData.skin as Hide, material.userData.keeps === true);
    });
    return [...all].map(([hide, keeps]) => ({ hide, keeps }));
  };
  const set = (front: number, every: number) => { for (const { hide, keeps } of hides!) { hide.uSkinPupil.value.set(keeps ? 0 : front, every); hide.uSkinTint.value.copy(tint); } };
  let front = 0, hold = REST, next = 0, out = false, pale = false, gone = 0;
  piece.whenStill(() => {
    front = 0; hold = REST; out = false; pale = false; gone = 0; tint.copy(rest);
    if (hides) set(0, 0);
    d.mail.forEach((one, row) => dyed(row, 0, one.color));
  });
  return (f: SoulFrame) => {
    hides ??= find();
    const sleepy = f.awake < 0.35;
    if (out) {
      front = Math.min(1, front + f.dt * RUN);
      if (front >= 1 && !pale) hold -= f.dt;
      // It lets go of it when it has had enough of it, or as it falls asleep or wakes.
      if (hold < 0 || sleepy !== pale) { out = false; hold = REST; }
    } else {
      front = Math.max(0, front - f.dt * RUN);
      if (front <= 0) hold -= f.dt;
      if (front <= 0 && (sleepy || hold < 0)) {
        pale = sleepy;
        if (pale) tint.copy(ASLEEP);
        else {
          next += 1;
          (f.tones.length ? f.tones[next % f.tones.length] : dye[(next - 1) % 6]).getHSL(hsl);
          // A skin cannot be black or white: it would be a hole or a lamp.
          tint.setHSL(hsl.h, Math.max(0.5, hsl.s), Math.min(0.6, Math.max(0.34, hsl.l)));
        }
        out = true; hold = HOLD;
      }
    }
    set(front, Math.min(1, f.joy * 1.5 + (o.always ?? 0) * (0.6 + 0.4 * Math.sin(f.t * 0.7))));
    gone = (gone + f.dt * (0.12 + f.awake * 0.22 + f.joy * 2)) % 7;
    d.mail.forEach((one, row) => dyed(row, gone, one.color));
  };
}

/** Its mail, before it is dyed: white jade. */
export const MAIL = blush(0x4c6a60, 0xf4fff8, 0.3);
/** One scale of its mail, hanging from its root down -Y, bent to a body of round `bend`. */
export const scaleOf = (o: { length: number; width: number; bend: number; seed: number; curl?: number }, material: THREE.Material) =>
  leaf({ down: true, length: o.length, width: o.width, bend: o.bend, curl: o.curl ?? 0.1, fold: 0.08, broad: 0.58, rows: 6, cols: 2, seed: o.seed, colour: MAIL }, material);
