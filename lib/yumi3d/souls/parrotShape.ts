import * as THREE from "three";

import { energy } from "../forms/crystal";
import { bladeCut, mirrored, stone, type Bend, type V2 } from "../forms/jewels";
import { at, turned, type Tail } from "../forms/kit";
import type { LanguageCode } from "@/lib/languages";
import { eggShell, freckles } from "../eggShell";
import { brass, group, mesh, phys, std } from "../outfitKit";
import { shapes } from "../shapes";
import { coatMaterial, growsOut } from "../skin/field";
import { BIRD, beak, beakMouth, featherMaterial, feathers, foldedWing, plumage, trail, type Feather, type Placed, type Stops } from "./birdShape";
import { animal, type Animal } from "./creatures";
import { ball, frontOf, stroke, tube, type FoxEyes, type V3 } from "./foxShape";
import { bareHead, seatEyes, stood, surfaceOf } from "./seaShape";
import { cast, edge, framed, gemStar, line, NIGHT, plate, round, SILVER, silver, sky, star } from "./silverShape";

/* =========================================================
   What makes the parrot of seven tongues itself, at every age (Chi,
   2026-12-15: 神 白銀與星光 · 鸚鵡 七色卷軸、羽毛筆劍).

   What it was: an egg of white under a violet ball, a cone for a beak, seven
   flat strips for a tail.

   What a budgerigar is: a face of cream with six dark spots for a necklace
   and a violet patch on each cheek; a crown and a back barred like water,
   every feather dark and edged in white (`barred`, souls/birdShape.ts); a
   blue cere over a short beak tucked into its chin; round dark eyes with a
   ring of bare skin. And what this one is: its seven tail feathers, each a
   language's colour and each lit by itself, and the two halves of its own
   eggshell it wears to listen. Both are on every form it takes.

   Worn by the young one round her neck (parrot.ts) and by its four forms
   (forms/parrot.ts). Its silver is souls/silverShape.ts's; what is its own
   there is a bubble of speech (`speech`), a drop of enamel in a language's
   colour (`drop`), a quill and a scroll.
   ========================================================= */

/** The seven, from the reader's left: a feather each, and how each says hello. */
export const TONGUES: ReadonlyArray<readonly [code: LanguageCode, colour: number, hello: string]> = [
  ["zh-TW", 0xee3f52, "你好"],
  ["es", 0xff8b2e, "¡Hola!"],
  ["ko", 0xffcf33, "안녕"],
  ["it", 0x3fbf6b, "Ciao!"],
  ["en", 0x27b7c9, "Hello!"],
  ["fr", 0x3b6df0, "Bonjour"],
  ["ja", 0xb457e6, "こんにちは"],
];
/** The same, as deep as they are laid in silver. */
export const ENAMEL = [0xd81f3a, 0xf06a12, 0xf2b410, 0x189a48, 0x0a94b4, 0x1c4ee0, 0x9a34d8] as const;

export const VIOLET = 0x7f68ea, DEEP = 0x33237e, CREAM = 0xffe9c4, SNOW = 0xf4ecff;
const SIDES = [-1, 1] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Its flight feathers; those lapped over them, dark and edged in white; its crest. */
export const FLIGHT: Stops = [[0, 0x1c1248], [0.4, 0x33247e], [0.74, 0x7560e2], [0.92, 0xb9a8ff], [1, 0xf4efff]];
export const COVERT: Stops = [[0, 0x1c1248], [0.5, 0x2c1f70], [0.66, 0x5a46c0], [0.82, 0xefe8ff], [1, 0xffffff]];
export const CREST: Stops = [[0, 0x33237e], [0.35, 0x6a54dc], [0.75, 0xa896fb], [1, 0xfdf8ff]];
/** One of the seven: violet where it grows from, then its language's colour out to a paler end. */
export const tongue = (colour: number): Stops => { const c = new THREE.Color(colour); return [[0, 0x3a2a8c], [0.12, c.clone().lerp(new THREE.Color(0x3a2a8c), 0.5)], [0.3, colour], [0.8, colour], [1, c.clone().lerp(new THREE.Color(0xffffff), 0.16)]]; };

/** What one of it is made of, once each, so that its parts are drawn together. */
export function parrotDress(o: { scale?: number; lit?: number; metalScale?: number; tailLit?: number } = {}) {
  const coat = (colour: THREE.ColorRepresentation) => plumage(colour, { edge: 0xf0eaff, glow: 0x6a4cff, lit: o.lit ?? 0.34, scale: o.scale, barred: 1 });
  return {
    main: coat(VIOLET), /** White under its violet, as it hatched. */ breast: coat(SNOW), back: coat(DEEP), cream: coat(CREAM), cheek: coat(0x5c34ea), deep: coat(0x1c1440),
    quills: featherMaterial({ glow: 0x9c84ff, deep: 0x2b1c70, lit: 0.36 }),
    /** The seven, each with a light of its own. */
    tongues: TONGUES.map(([, colour]) => featherMaterial({ glow: colour, deep: new THREE.Color(colour).multiplyScalar(0.3), lit: o.tailLit ?? 0.4 })),
    metal: silver({ scale: o.metalScale, far: 0x9a86ff, glow: 0xfff3d0 }),
    jewel: stone(0xe6dcff, 0x5a34dc, { lit: 1.2 }), light: energy(0xd8ccff, 1.5),
    gold: brass(), pad: phys(0xc8bcff, { roughness: 0.7, sheen: 0.6 }),
    beak: phys(0xf2ae48, { roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.14 }), cere: phys(0x6fb6f6, { roughness: 0.38, clearcoat: 0.6 }), ring: phys(0xdfe6ff, { roughness: 0.6 }),
    leg: phys(0xb7a3d8, { roughness: 0.45, clearcoat: 0.4 }), claw: std(0x3b2f55, 0.1, 0.35),
    lid: coatMaterial(phys(0xd7cdf6, { roughness: 0.7, sheen: 0.4 }), false), spot: phys(0x5238c8, { roughness: 0.6 }), line: std(0x2a1a4c, 0, 0.6),
  };
}
export type ParrotDress = ReturnType<typeof parrotDress>;

export const EYES: Record<0 | 1 | 2 | 3 | 4, FoxEyes> = {
  0: { size: 0.1, iris: 0x9a5c2a, deep: 0x2a1208, pupil: [0.67, 0.69], wild: BIRD, lid: -0.26, low: -0.22, slant: -0.06, lit: 0.36 },
  1: { size: 0.1, iris: 0xb06a22, deep: 0x261006, pupil: [0.69, 0.69], wild: BIRD, lid: -0.26, low: -0.24, slant: -0.05, lit: 0.4 },
  2: { size: 0.102, iris: 0xe0a02c, deep: 0x4a2206, pupil: [0.62, 0.63], wild: BIRD, lid: -0.22, low: -0.2, slant: -0.05, lit: 0.46, fine: 0.85 },
  3: { size: 0.1, iris: 0xeeb030, deep: 0x5a2c06, pupil: [0.56, 0.60], wild: BIRD, lid: -0.18, low: -0.18, slant: -0.03, lit: 0.5, fine: 0.8 },
  4: { size: 0.1, iris: 0xffc036, deep: 0x683606, pupil: [0.53, 0.58], wild: BIRD, lid: -0.16, low: -0.18, slant: -0.02, lit: 0.62 },
};

export type ParrotHead = {
  look: Animal; mouth: ReturnType<typeof beakMouth>; face: THREE.Group; lower: THREE.Group; upper: THREE.Group; crown: V3; crest: Tail[];
  front: (x: number, y: number) => number; on: ReturnType<typeof surfaceOf>;
  /** Where its eggshells sit, left and right. */
  ears: readonly [THREE.Group, THREE.Group];
};

/** Its head, a skull about half a unit across its radius, facing +Z. `crest` how long its crest is, `shells` what it listens in. */
export function parrotHead(stage: 0 | 1 | 2 | 3 | 4, d: ParrotDress, o: { scale: number; at: V3; calm?: number; crest?: number; count?: number; shells?: "egg" | "silver" }): ParrotHead {
  const k = [0, 0.2, 0.6, 0.85, 1][stage], eyes = EYES[stage];
  const look = bareHead(animal({ fur: VIOLET, pale: CREAM, ears: "none", muzzle: 0, eye: eyes.size, wide: 1, calm: o.calm })), { head } = look;
  const skull = [
    ball(d.back, [0, 0.11, -0.07], [lerp(0.425, 0.39, k), lerp(0.4, 0.37, k), 0.4]),
    ball(d.back, [0, -0.08, -0.13], [0.385, 0.32, 0.32]),
    // The cream of its face: a brow that narrows up into the bars of its crown, full cheeks, a bib under its chin.
    ball(d.cream, [0, 0.02, 0.15], [lerp(0.335, 0.305, k), 0.24, 0.28]),
    ball(d.cream, [0, 0.17, 0.17], [0.17, 0.17, 0.2]),
    ...SIDES.map(side => ball(d.cream, [side * lerp(0.175, 0.155, k), -0.12, 0.17], [0.2, 0.18, 0.2])),
    ball(d.cream, [0, -0.2, 0.1], [0.26, 0.15, 0.24]),
    ball(d.cream, [0, -0.05, 0.31], [0.14, 0.13, 0.12]),
  ], front = frontOf(skull), on = surfaceOf(skull);
  // A patch of violet on each cheek, sunk in it so that only its colour shows.
  const patches = SIDES.map(side => { const way: V3 = [side * 0.66, -0.3, 0.7], p = on([side * 0.14, -0.1, 0.12], way, 1); return ball(d.cheek, [p[0] - way[0] * 0.078, p[1] - way[1] * 0.078, p[2] - way[2] * 0.078], [0.104, 0.092, 0.1]); });
  head.add(...skull, ...patches);
  seatEyes(look, on, { eyes, at: [lerp(0.172, 0.165, k), 0.08], turn: 0.46, coat: d.cream, deep: d.deep, lid: d.lid, colour: CREAM, proud: -0.2, ring: d.ring });
  // Its necklace: six spots along the edge of its mask.
  head.add(growsOut(group(...[-1.15, -0.78, -0.36, 0.36, 0.78, 1.15].map(a => {
    const way: V3 = [Math.sin(a), -0.86 + Math.abs(a) * 0.2, Math.cos(a)], p = on([0, -0.16, 0.1], way, 1, -0.003), one = mesh(shapes.sphere(1, 6, 4), d.spot, ...p);
    one.scale.set(0.027, 0.04, 0.012);
    return stood(one, [0, 1, 0.5], way);
  }))));

  // Its beak, short and broad, hooked down into its chin; the blue cere over it, a nostril each side.
  const rootY = -0.035, rootZ = front(0, rootY) - 0.035, made = beak({ of: d.beak, colour: 0xf2ae48, long: lerp(0.16, 0.185, k), deep: lerp(0.112, 0.116, k), hook: 1.05, wide: 1.1 });
  const upper = group(made.whole);
  upper.position.set(0, rootY, rootZ);
  head.add(growsOut(upper));
  made.lower.userData.speaksFrom = true;
  head.add(growsOut(group(...SIDES.flatMap(side => {
    const p: V3 = [side * 0.04, rootY + 0.106, front(side * 0.04, rootY + 0.106) + 0.012], one = mesh(shapes.sphere(1, 9, 6), d.cere, ...p), hole = mesh(shapes.sphere(1, 6, 4), d.line, p[0] * 1.15, p[1] + 0.006, p[2] + 0.027);
    one.scale.set(0.05, 0.037, 0.034); one.rotation.z = side * -0.25; hole.scale.set(0.011, 0.009, 0.006);
    return [one, hole];
  }))));

  // What it listens in: the two halves of its own shell on a wire over its crown; silver, a star in each, once it is grown.
  const reach = lerp(0.435, 0.4, k), silvered = o.shells === "silver";
  const ears = SIDES.map(side => {
    const cup = silvered ? silverEar(0.15, d) : group(eggShell("cup", 1.06), freckles("cup", 1.06));
    if (!silvered) { cup.rotation.z = side * (Math.PI / 2 - 0.06); cup.position.x = side * -0.05; } else cup.rotation.y = side * Math.PI / 2;
    const pad = mesh(shapes.torus(0.128, 0.03, 5, silvered ? 12 : 16).deleteAttribute("uv"), d.pad, 0, 0, 0);
    pad.rotation.y = Math.PI / 2;
    const held = group(cup, pad);
    held.position.set(side * (reach + 0.015), 0.0, -0.03);
    return held;
  }) as [THREE.Group, THREE.Group];
  const over = Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8 - 0.5) * Math.PI * 1.0; return [Math.sin(a) * (reach + 0.04), Math.cos(a) * 0.5 + 0.05, -0.03]; });
  const wire = silvered ? cast(stroke(d.metal, over, 0.021, 20).geometry, d.metal) : stroke(d.gold, over, 0.018, 20);
  head.add(...ears.map(one => growsOut(one)), growsOut(wire));

  const crown: V3 = [0, lerp(0.475, 0.445, k), 0.015];
  const crest = crestOf(head, crown, d.quills, { count: o.count ?? 3, long: o.crest ?? 0.2 });
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth: beakMouth(made.lower), face, lower: made.lower, upper, crown, crest, front, on, ears };
}

/** Its crest, up and back from its crown, the middle one longest, out of a tuft of small feathers. */
function crestOf(head: THREE.Object3D, crown: V3, quills: THREE.Material, o: { count: number; long: number }): Tail[] {
  head.add(feathers(Array.from({ length: 7 }, (_, i): Placed => {
    const u = i - 3;
    return { from: [crown[0] + u * 0.034, crown[1] - 0.04 - u * u * 0.005, crown[2] + 0.06 - (i % 2) * 0.03], angle: Math.PI / 2 - u * 0.2, tip: -0.8, length: 0.12, width: 0.07, stops: CREST, point: 0.3, rows: 3, seed: i + 60 };
  }), quills));
  return Array.from({ length: o.count }, (_, i) => {
    const u = i - (o.count - 1) / 2, far = Math.abs(u) / Math.max(1, (o.count - 1) / 2);
    return trail(head, quills, { length: o.long * (1 - far * 0.34), width: 0.075 + o.long * 0.06, stops: CREST, point: 0.35, seed: i + 3, segments: 9 }, [crown[0] + u * 0.045, crown[1] - 0.04 - far * 0.04, crown[2] - 0.01 - (i % 2) * 0.012], -u * 0.24, -u * 0.08, i * 1.1, { lean: -0.5, wave: 0.06, yaw: u * 0.1 });
  });
}

/** A wing folded down its side as it faces the reader: its feathers to the ground, its face outward. */
export function sideWing(side: number, span: number, d: ParrotDress, o: { hand?: number; arm?: number } = {}) {
  const wing = foldedWing({ span, side: -side, quills: d.quills, flight: FLIGHT, coverts: COVERT, coat: d.back, hand: o.hand ?? 4, arm: o.arm ?? 5, point: 0.2 });
  wing.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, side, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(side, 0, 0)));
  return group(wing);
}

/** The seven, from one place, opening `fan` radians apart about straight `turn`: the middle the longest. */
export function sevenFeathers(parent: THREE.Object3D, d: ParrotDress, o: { from: V3; turn: number; fan: number; length: number; width: number; lean?: number; apart?: number; step?: number; eye?: boolean; segments?: number; bend?: number; wave?: number; up?: boolean }) {
  const way = o.up ? -1 : 1;
  return TONGUES.map(([, colour], i) => {
    const u = i - 3, off = Math.abs(u), feather: Feather & { segments: number } = { length: o.length * (1 - off * (o.step ?? 0.07)), width: o.width, stops: tongue(colour), point: 0.12, seed: i + 2, segments: o.segments ?? 14, eye: o.eye };
    return trail(parent, d.tongues[i], feather, [o.from[0] + u * (o.apart ?? o.width * 0.3), o.from[1], o.from[2] - off * 0.012], o.turn + way * u * o.fan, (o.bend ?? 0) + way * u * 0.05, i * 0.7, { lean: o.lean, wave: o.wave ?? 0.045 });
  });
}

// ------------------------------------------------------------- its silver

/** The outline of a plate cut as a feather: its quill at the top, its point at the foot. */
export const featherOutline = (w: number, h: number): V2[] => mirrored([[0, h * 0.3], [w * 0.36, h * 0.24], [w * 0.5, h * 0.02], [w * 0.42, -h * 0.36], [w * 0.17, -h * 0.62], [0, -h * 0.7]]);
/** A feather of beaten silver, a quill raised down it, a drop of enamel in a language's colour at its heart. */
export function featherPlate(w: number, h: number, d: ParrotDress, o: { bend?: Bend; colour?: number; shade?: THREE.ColorRepresentation; plain?: boolean; /** One that lies under others. */ under?: boolean } = {}) {
  const outline = featherOutline(w, h), thick = w * 0.15, { bend } = o;
  return group(
    plate(outline, thick, d.metal, { bend, middle: [0, -h * 0.1], colour: o.shade ?? (o.under ? 0x9dabd6 : undefined) }), ...(o.under ? [] : [edge(outline, w * 0.06, w * 0.085, d.metal, { bend, ridge: true })]),
    ...(o.plain || o.under ? [] : [line([[0, h * 0.24], [w * 0.012, -h * 0.1], [0, -h * 0.6]], w * 0.055, w * 0.075, d.metal, { bend, lift: thick * 0.92, steps: 4 })]),
    ...(o.colour === undefined ? [] : [at(drop(w * 0.23, d, o.colour), 0, -h * 0.16, thick * 0.94 - (bend?.y ? (h * 0.16) ** 2 / (2 * bend.y) : 0))]),
  );
}

/** A drop of enamel in silver, its point up. */
export function drop(r: number, d: ParrotDress, colour: number) {
  const outline = mirrored([[0, r * 1.5], [r * 0.5, r * 0.6], [r * 0.86, -r * 0.12], [r * 0.62, -r * 0.78], [0, -r]]);
  return group(plate(outline, r * 0.55, d.metal, { colour }), edge(outline, r * 0.2, r * 0.36, d.metal, { ridge: true }));
}

/** A bubble of speech: a window of night in silver, its point down to the reader's left, a star where the words would be. */
export function speech(w: number, d: ParrotDress, o: { bend?: Bend; colour?: number; seed?: number; star?: boolean } = {}) {
  const h = w * 0.74, outline: V2[] = [[-w * 0.3, h * 0.5], [w * 0.3, h * 0.5], [w * 0.47, h * 0.32], [w * 0.5, 0], [w * 0.47, -h * 0.28], [w * 0.3, -h * 0.46], [-w * 0.04, -h * 0.47], [-w * 0.3, -h * 0.86], [-w * 0.28, -h * 0.45], [-w * 0.47, -h * 0.28], [-w * 0.5, 0], [-w * 0.47, h * 0.32]];
  const thick = w * 0.11;
  return group(framed(outline, thick, d.metal, { bend: o.bend, colour: o.colour ?? NIGHT, middle: [0, 0], size: w * 0.55, seed: o.seed ?? 3, wide: w * 0.05, high: thick * 1.2 }), ...(o.star === false ? [] : [at(gemStar(w * 0.25, d.metal, d.jewel), 0, 0, thick * 1.1)]));
}

/** An ear of silver: a round window of night, a star in it, its face to +Z. */
function silverEar(r: number, d: ParrotDress) {
  return group(framed(round(r, 12), r * 0.34, d.metal, { seed: 6, wide: r * 0.15, high: r * 0.4 }), at(star(r * 0.66, d.metal, { thick: r * 0.14 }), 0, 0, r * 0.36));
}

/** 羽毛筆劍: a quill as long as a sword, up +Y from the hand: a blade of silver for its shaft, the barbs of a white feather down both its edges, a nib for a pommel. */
export function quillSword(l: number, d: ParrotDress) {
  const sweep = 0.13, bow = (t: number) => sweep * t * t * l;
  const ink: Stops = [[0, 0x6a54dc], [0.2, 0xc9bcff], [0.55, 0xffffff], [0.86, 0xe6dcff], [1, 0x8f78f2]];
  const nib = mirrored([[0, 0.01], [0.021, 0.0], [0.03, -0.05], [0.014, -0.105], [0, -0.165]]);
  return group(
    at(feathers([{ from: [0, 0, 0], angle: Math.PI / 2, length: l, width: l * 0.25, stops: ink, point: 0.35, sweep: -sweep, droop: 0, rows: 14, seed: 4 }], d.quills), 0, 0.06, 0),
    // Small soft barbs at its foot, as a quill has where it was never trimmed.
    feathers(SIDES.flatMap(side => [0, 1, 2].map((i): Placed => ({ from: [0, 0.05 + i * 0.035, 0.004], angle: Math.PI / 2 - side * (0.95 - i * 0.18), length: 0.1 + i * 0.015, width: 0.045, stops: CREST, point: 0.2, rows: 3, seed: i + side * 4 + 9 }))), d.quills),
    at(cast(bladeCut(l * 0.97, [[0, 0.016], [0.16, 0.024], [0.4, 0.021], [0.7, 0.014], [0.88, 0.008]], 0.016, 0.2, t => -bow(t)), d.metal), 0, 0.06, 0),
    ...SIDES.map(side => at(turned(featherPlate(0.05, 0.125, d, { plain: true }), 0, 0, side * 1.95), side * 0.04, 0.052, 0.004)),
    at(speech(0.072, d, { star: false }), 0.0, 0.042, 0.016),
    cast(new THREE.LatheGeometry([[0.0001, -0.15], [0.018, -0.145], [0.0145, -0.125], [0.0165, -0.09], [0.0145, -0.055], [0.0165, -0.02], [0.0135, 0.0], [0.02, 0.03]].map(([r, y]) => new THREE.Vector2(r, y)), 7), d.metal, 0x6a58c8),
    // The nib: gold, its slit and its eye dark.
    at(group(plate(nib, 0.014, d.metal, { colour: 0xf3cf86, bend: { x: 0.03 } }), turned(plate(nib, 0.014, d.metal, { colour: 0xf3cf86, bend: { x: 0.03 } }), 0, Math.PI), line([[0, -0.055], [0, -0.1], [0, -0.16]], 0.004, 0.004, d.metal, { lift: 0.014, steps: 2, colour: 0x2a1c5c }), at(cast(shapes.octahedron(0.007, 0), d.metal, 0x2a1c5c), 0, -0.05, 0.015)), 0, -0.152, 0),
  );
}

/** 七色卷軸: a scroll held open between two rollers of silver, seven lines written on it, a language's colour each; it faces +Z. */
export function scrollShield(w: number, h: number, d: ParrotDress) {
  const bend: Bend = { x: w * 1.15 }, drop1 = (x: number) => -(x * x) / (2 * w * 1.15), words = (i: number) => { const a = ((i * 0.618) % 1) * 0.3; return [[-0.31, -0.08 + a * 0.8], [-0.03 + a * 0.8, 0.39 - (i % 3) * 0.07]] as const; };
  const sheet = mirrored([[0, h * 0.5], [w * 0.46, h * 0.5], [w * 0.44, h * 0.18], [w * 0.455, -h * 0.16], [w * 0.46, -h * 0.5], [0, -h * 0.5]]);
  const roller = (y: number) => {
    const along = (far: number, n = 6): V3[] => Array.from({ length: n + 1 }, (_, i) => { const x = (i / n * 2 - 1) * far; return [x, y, drop1(x)]; });
    return [
      // What is still rolled up, round its roller, a star at each end of it.
      cast(tube(d.metal, along(w * 0.455), [h * 0.062, h * 0.066, h * 0.062], 4, 7).geometry, d.metal, 0x3b4fc0),
      cast(tube(d.metal, along(w * 0.57), [h * 0.03, h * 0.03, h * 0.03], 4, 5).geometry, d.metal),
      ...SIDES.flatMap(side => { const x = side * w * 0.585; return [at(cast(shapes.octahedron(h * 0.056, 1), d.metal), x, y, drop1(x))]; }),
      at(star(h * 0.07, d.metal), 0, y, h * 0.068),
    ];
  };
  return group(
    sky(sheet, h * 0.03, d.metal, { bend, middle: [0, 0], size: h * 0.62, seed: 8, colour: 0x1b2f9c }), turned(plate(sheet, h * 0.02, d.metal, { bend: { x: -w * 1.15 }, colour: 0x8d9bd8 }), 0, Math.PI),
    edge(sheet, h * 0.02, h * 0.036, d.metal, { bend }),
    ...ENAMEL.flatMap((_, i) => { const y = h * (0.345 - i * 0.115); return [at(cast(shapes.octahedron(h * 0.024, 0), d.metal, TONGUES[i][1]), -0.385 * w, y, h * 0.034 + drop1(0.385 * w)), ...words(i).map(([a, b]) => line([[a * w, y], [(a * 0.6 + b * 0.4) * w, y + h * 0.01], [b * w, y - h * 0.004]], h * 0.022, h * 0.026, d.metal, { bend, lift: h * 0.029, steps: 2, colour: TONGUES[i][1] }))]; }),
    ...roller(h * 0.54), ...roller(-h * 0.54),
  );
}

/** Beads of the seven colours along a line, set in silver. */
export const beads = (places: readonly V3[], r: number, d: ParrotDress) => group(...places.map((p, i) => cast(shapes.octahedron(r, 1).translate(...p), d.metal, i % 2 ? ENAMEL[((i - 1) / 2) % 7] : SILVER)));
