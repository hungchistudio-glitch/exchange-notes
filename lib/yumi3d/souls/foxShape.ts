import * as THREE from "three";

import { bake, group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { shapes } from "../shapes";
import { carved, growsIn, growsOut } from "../skin/field";
import { animal, type Animal } from "./creatures";
import { LID, LID_SHUT, LOW_LID, type Wild } from "./lids";

/* =========================================================
   The fox, sculpted (Chi, 2026-12-15: 目前每個角色的質感還做得很粗曠，我要
   細緻 · 毛皮和邊緣 · 臉和眼睛 · 身體和四肢). The sample for the other
   eighteen: all five of its forms are made of what is here.

   What it was: a ball for a skull, a ball for a muzzle, cones for ears with
   a flat triangle in each, a cone with a flat end for the fur of its cheeks,
   balls for paws. Joined into one skin they were still those balls.

   What a fox is: a wide, flat-topped head whose face narrows to a fine nose;
   big ears, cupped, dark at their tips and pale with hair inside; a ruff that
   comes off its cheeks in locks; eyes set under a brow, at a slant, rimmed
   dark, the rim running on toward its nose; a mouth that turns up by itself;
   feet with toes. Each is a shape of its own here, or a cut (`carved`), and
   the one skin (skin/) joins them.

   Head units, as `animal` has them: a skull about half a unit in radius,
   facing +Z. Nothing in here knows about a form; forms/fox.ts dresses it.
   ========================================================= */

export type V3 = readonly [number, number, number];
/** How long an animal's hairs are left where they are not as long as its down says (Chi, 2026-12-27: 腳掌和臉上修短、修整齊). */
export const HAIR = { none: 0, paw: 0.14, ear: 0.55, brush: 1.2, ruff: 1.6, mane: 1.9, tail: 1.7 } as const;
/** How a flank's fur lies where it is wound round her: back along the body and down it. (Along it alone, its outline was all hairs seen end on: stubble.) */
export const FLANK = { round: 1, way: [0, 0, -1] } as const;
/** And its colours, outside and in: a shade paler than its tail, as it was before it had fur. */
export const FLANK_COLOURS = [0xde752a, 0xc76121] as const;
export type FoxCoat = { fur: number; pale: number; sock: number };

/**
 * Its fur. `long` is how long its down is there, beside the rest of it: a
 * face's short, a ruff's long. `hair` is how long the hairs are that grow
 * through it (realism/hairs.ts), of its longest down: a paw's trimmed, a tail's
 * let grow. By its down where it is not said.
 */
export function fox(colour: THREE.ColorRepresentation, long = 1, hair?: number) {
  return real(phys(colour, { roughness: 0.8, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.2) }), { fur: { fine: true, long, ...(hair === undefined ? {} : { hair }) } });
}

export function ball(material: THREE.Material, [x, y, z]: V3, [rx, ry, rz]: V3) {
  const one = mesh(shapes.sphere(1, 10, 7), material, x, y, z);
  one.scale.set(rx, ry, rz);
  return one;
}

/** A smooth tube through `points`, its radius running through `radii`: a leg, a neck, a snout. */
export function tube(material: THREE.Material, points: readonly V3[], radii: readonly number[], segments = 12, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const radius = (t: number) => {
    const s = Math.min(1, Math.max(0, t)) * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(s)), f = s - i;
    return radii[i] + (radii[i + 1] - radii[i]) * ((1 - Math.cos(Math.PI * f)) / 2);
  };
  return mesh(taperedTube(curve, radius, segments, radial), material);
}

/** A lock of fur: thick where it grows, bowed by `sag`, drawn out to a point. */
export function lock(material: THREE.Material, from: V3, to: V3, r: number, sag: V3 = [0, 0, 0], tip = 0.1) {
  const middle: V3 = [(from[0] + to[0]) / 2 + sag[0], (from[1] + to[1]) / 2 + sag[1], (from[2] + to[2]) / 2 + sag[2]];
  return tube(material, [from, middle, to], [r, r * 0.74, r * tip], 8, 6);
}

const SIDES = [-1, 1] as const;
const turned = <T extends THREE.Object3D>(object: T, x: number, y = 0, z = 0): T => { object.rotation.set(x, y, z); return object; };

/** A shape turned round its own middle line: (radius, height) pairs, flattened front to back. */
export function leaf(material: THREE.Material, profile: ReadonlyArray<readonly [number, number]>, flat: number) {
  const one = mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 10), material);
  one.scale.z = flat;
  return one;
}

/**
 * An ear, its root at the origin, pointing up +Y and open to +Z: a leaf with
 * a hollow cut into it, its rim thin, its tip dark, pale hair standing up out
 * of it.
 */
function ear(coat: FoxCoat, tall: number, tip: number, dark: number, side: number) {
  const h = tall;
  const shell = leaf(fox(coat.fur, 0.5, HAIR.ear), [[0, -0.1], [0.13, -0.08], [0.168, 0.02], [0.168, h * 0.3], [0.138, h * 0.56], [0.092, h * 0.78], [0.05, h * 0.93], [0, h]], 0.46);
  const black = leaf(fox(tip, 0.5, HAIR.ear), [[0, h * 0.64], [0.118, h * 0.66], [0.098, h * 0.8], [0.056, h * 0.95], [0, h * 1.02]], 0.6);
  const cup = carved(leaf(fox(dark, 0.3, HAIR.none), [[0, 0.0], [0.09, 0.02], [0.126, h * 0.16], [0.12, h * 0.36], [0.086, h * 0.58], [0.04, h * 0.75], [0, h * 0.81]], 0.58));
  cup.position.set(side * 0.006, 0.015, 0.076);
  const hair = fox(coat.pale, 0.6);
  // The down at its foot, of one piece with its head...
  const tufts = [
    lock(hair, [-side * 0.086, -0.02, 0.045], [-side * 0.05, h * 0.3, 0.07], 0.05, [side * 0.006, 0, 0.014], 0.4),
    lock(hair, [-side * 0.03, -0.03, 0.055], [side * 0.004, h * 0.25, 0.08], 0.05, [side * 0.004, 0, 0.018], 0.4),
    lock(hair, [side * 0.03, -0.03, 0.05], [side * 0.05, h * 0.16, 0.074], 0.042, [0, 0, 0.012], 0.4),
  ];
  // ...and out of it long hairs, each its own: off its inner edge and up across the hollow, longest next to the head.
  const bristle = phys(new THREE.Color(coat.pale).multiply(new THREE.Color(0xf0dcc4)), { roughness: 0.72, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff) });
  const hairs = bake(group(...Array.from({ length: 22 }, (_, i) => {
    const t = i / 21, odd = Math.sin(i * 12.9898 + 4.1) * 0.5, two = Math.sin(i * 78.233 + 1.7) * 0.5;
    const x = -0.106 + t * 0.168, long = h * (0.66 - t * 0.4) * (0.82 + odd * 0.62);
    const root: V3 = [side * x, h * (0.16 - t * 0.12), 0.052 + two * 0.016];
    const end: V3 = [side * (x + 0.046 + two * 0.05 + t * 0.012), root[1] + long, 0.07 + odd * 0.05];
    const curve = new THREE.CatmullRomCurve3([root, [(root[0] + end[0]) / 2 - side * (0.016 + odd * 0.012), root[1] + long * 0.52, 0.1 + two * 0.024], end].map(p => new THREE.Vector3(...(p as [number, number, number]))));
    const one = taperedTube(curve, u => (0.0072 + odd * 0.0022) * (1 - u * u * 0.94), 5, 3);
    one.deleteAttribute("uv");
    return mesh(one, bristle);
  })));
  return group(shell, black, cup, ...tufts.map(growsIn), growsOut(hairs));
}

/** Its nose: broad and flat at its top, drawn in below, a nostril at each side and the line down to its lip. */
export function noseGeometry(r: number) {
  const g = shapes.sphere(r, 16, 11);
  g.deleteAttribute("uv");
  const at = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i += 1) {
    let x = at.getX(i) / r, y = at.getY(i) / r, z = at.getZ(i) / r;
    const dent = (cx: number, cy: number, w: number, d: number) => { z -= z > 0 ? d * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (w * w)) : 0; };
    for (const side of [-1, 1]) { dent(side * 0.42, -0.14, 0.2, 0.42); dent(side * 0.72, -0.2, 0.22, 0.2); }
    z -= z > 0 && y < 0.1 ? 0.16 * Math.exp(-(x * x) / 0.008) * Math.min(1, (0.1 - y) * 2) : 0;
    x *= 1.28 * (0.74 + 0.26 * Math.min(1, Math.max(0, (y + 0.9) / 1.2)));
    y = y > 0 ? y * 0.72 : y * 0.92;
    at.setXYZ(i, x * r, y * r, z * r * 0.82);
  }
  g.computeVertexNormals();
  return g;
}

export type FoxEyes = {
  /** Its radius. */
  size: number;
  iris: THREE.ColorRepresentation;
  deep: THREE.ColorRepresentation;
  /** Half its pupil's width and height, of the iris. */
  pupil: readonly [number, number];
  /** How far the upper lid comes down over it, 0 wide open. */
  lid: number;
  /** How far its outer corner is lifted. */
  slant: number;
  /** How much light is in it. */
  lit: number;
  /** How far its lower lid is let down, below 0, for a rounder eye than a fox's. */
  low?: number;
  /** Of how few triangles, for one that is never seen close: 1 all of them. */
  fine?: number;
  /** A reptile's or a bird's: its grain, its slit, its third lid (souls/lids.ts). */
  wild?: Wild;
};

/**
 * Half of the lids of an eye whose two are one (a chameleon's): a dome of its
 * skin up to a hole of `open` round the way it looks, a little raised at its
 * lip. Shut, its halves turn to each other until there is none, the lower
 * one over the upper, as a lizard's comes up.
 */
function domed(s: number, r: number, open: number, from: number, to: number, rows: number, out: number) {
  const around = 18, over = 0.12, at: number[] = [], index: number[] = [];
  for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= around; i += 1) {
    const a = -over + (i / around) * (Math.PI + over * 2), t = open + from + (j / rows) * (to - from);
    const far = s * (r + out + 0.03 * Math.exp(-(((t - open) / 0.2) ** 2)));
    at.push(Math.sin(t) * Math.cos(a) * far, Math.sin(t) * Math.sin(a) * far, Math.cos(t) * far);
    if (i < around && j < rows) { const n = j * (around + 1) + i, m = n + around + 1; index.push(n, m, n + 1, n + 1, m, m + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A catchlight with the sky's window in it: a round one drawn out toward its corners. */
function paned(g: THREE.BufferGeometry) {
  const at = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i += 1) {
    const x = at.getX(i), y = at.getY(i), k = Math.hypot(x, y) / (Math.max(1e-9, x ** 4 + y ** 4) ** 0.25 || 1);
    at.setXYZ(i, x * k * 0.8 + y * 0.12, y * k * 1.02, at.getZ(i));
  }
  return g;
}

/** How far a reptile's lower lid comes up to meet the other. */
const RISES = 0.5;

/** One eye, looking along +Z: a ball of glass between two lids (`bare`: what they are of, where it is not short hair). Its `life-pupil` is what looks about (souls/creatures.ts). */
export function eyeball(o: FoxEyes, side: number, fur: THREE.ColorRepresentation, bare?: THREE.Material) {
  const s = o.size, some = (n: number) => Math.max(4, Math.round(n * (o.fine ?? 1))), { wild } = o;
  const glass = real(phys(o.iris, { roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0xffffff, emissiveIntensity: o.lit, envMapIntensity: 1.15 }), {
    skin: { kind: "glass-eye", tint: o.deep, pupil: o.pupil, ...(wild ? { depth: wild.grain, glow: wild.flesh, flow: [0, wild.third === "none" ? 0 : -side, 0] as const } : {}) },
  });
  // Only the front of it: the rest is in its head. (Its pole looks along +Z, as the shader reads it.)
  const look = group(mesh(shapes.sphere(s, some(20), some(10), 0, Math.PI * 2, 0, Math.PI * 0.64).rotateX(Math.PI / 2), glass));
  look.name = "life-pupil";
  // Lids in the colour of its coat, rimmed with dark wet skin: a fox's own liner.
  // (A reptile's is wet flesh; a bird's stays dark.)
  const rimmed = wild && wild.third !== "quick" ? phys(wild.flesh, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }) : phys(0x21130f, { roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const edge = wild?.third === "slow" ? 0.085 : 0.13;
  // Their short hair lies up and out, off the nose; darker than the brow, in whose shade they are.
  const skin = bare ?? real(std(new THREE.Color(fur).lerp(new THREE.Color(0x7c1a04), 0.3), 0, 0.82), { skin: { kind: "down", scale: 0.0052, depth: 0.3, flow: [side * 0.8, 0.6, 0] } });
  const lid = (r: number, open: number, over: number, back: number) => {
    // Leant back, so its edge arches over the eye rather than cutting straight across.
    // (Round whatever its eye is: with fewer sides its flats let the eye's catchlight through.)
    const part = (material: THREE.Material, from: number, to: number, out: number, rows: number) =>
      turned(mesh(shapes.sphere(s * (r + out), 22, rows, 0, Math.PI * 2, from, to - from), material), over);
    return group(part(rimmed, open - edge, open, 0.012, 1), part(skin, Math.max(0, open - back), open - edge + 0.03, 0, 4));
  };
  const half = (r: number, over: number) => {
    const part = (material: THREE.Material, from: number, to: number, rows: number, out: number) => { const one = mesh(domed(s, r, wild!.open!, from, to, rows, out), material); one.rotation.z = over; return one; };
    return group(part(rimmed, 0, 0.1, 1, -0.012), part(skin, 0.07, 1.5, 6, 0));
  };
  // The upper one comes down over it as it blinks or sleeps (`LID`, souls/lids.ts).
  // (A round eye's is the whole half of a ball tipped further back, so that it still covers it to its corners when it is shut.)
  const upper = wild?.open ? half(1.03, 0) : o.low ? lid(1.05, 1.6, -0.55 + o.lid, 1.6) : lid(1.05, 1.66 + o.lid, -0.61, 1.6);
  upper.name = LID;
  // One held wide open has further to come.
  if (o.lid < -0.15 || o.low) upper.userData.shut = LID_SHUT - Math.min(0, o.lid) - (o.low ?? 0);
  // Their edges all but meet at its corners, so it closes whole.
  const lower = wild?.open ? half(1.065, Math.PI) : lid(1.035, 1.44 + (o.low ?? 0), Math.PI + 0.47, 0.6);
  lower.name = LOW_LID;
  if (wild) {
    upper.userData.wild = { third: wild.third, light: [...o.pupil], dark: [...wild.dark] };
    if (wild.open) Object.assign(upper.userData, { shut: wild.open + 0.05, rise: wild.open + 0.05, one: true });
    // A dragon shuts its eyes from below as much as from above.
    else if (wild.third === "slow") Object.assign(upper.userData, { shut: ((upper.userData.shut as number | undefined) ?? LID_SHUT) - RISES * 0.8, rise: RISES });
  }
  const shine = std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.85 });
  const spark = (x: number, y: number, r: number) => {
    const z = Math.sqrt(1 - x * x - y * y), round = wild ? paned(shapes.circle(s * r, 20)) : shapes.circle(s * r, 12), one = mesh(round, shine, x * s * 1.012, y * s * 1.012, z * s * 1.012);
    one.lookAt(x * s * 2, y * s * 2, z * s * 2);
    return one;
  };
  const eye = group(look, upper, lower, spark(-0.27, 0.24, 0.15), spark(0.27, -0.28, 0.065));
  eye.rotation.z = side * o.slant;
  return eye;
}

export type FoxHeadLook = {
  coat: FoxCoat;
  eyes: FoxEyes;
  /** 0 a kit, all forehead .. 1 grown, its face long and fine. */
  grown: number;
  /** How tall its ears are. */
  ears: number;
  tips: number;
  /** How full its cheeks' ruff is. */
  ruff: number;
  calm?: number;
  whiskers?: number;
};

/** Where a form lays things on its head; `face`: how far forward its face is at (x, y). */
export type FoxHead = { look: Animal; nose: V3; mouth: V3; brow: V3; face: (x: number, y: number) => number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Whether a point is inside what these parts (balls and tubes, all of one parent) are made of. */
export function insideOf(parts: readonly THREE.Mesh[]) {
  const spheres: number[] = [], ellipsoids: Array<{ inv: THREE.Matrix4; r: number }> = [];
  for (const part of parts) {
    part.updateMatrix();
    const rings = part.geometry.userData.sweep as Array<[number, number, number, number]> | undefined;
    if (rings) for (let i = 0; i + 1 < rings.length; i += 1) for (const t of [0, 0.5]) spheres.push(...rings[i].map((v, k) => v + (rings[i + 1][k] - v) * t));
    else ellipsoids.push({ inv: part.matrix.clone().invert(), r: 1 });
  }
  const p = new THREE.Vector3();
  const inside = (x: number, y: number, z: number) => {
    for (let i = 0; i < spheres.length; i += 4) if ((x - spheres[i]) ** 2 + (y - spheres[i + 1]) ** 2 + (z - spheres[i + 2]) ** 2 < spheres[i + 3] ** 2) return true;
    return ellipsoids.some(one => p.set(x, y, z).applyMatrix4(one.inv).lengthSq() < 1);
  };
  return inside;
}

/** The front of what a face is made of, found by walking in along -Z: for what is laid on it (its mouth, a marking). */
export function frontOf(parts: readonly THREE.Mesh[]) {
  const inside = insideOf(parts);
  return (x: number, y: number) => {
    let z = 0.95;
    while (z > -0.2 && !inside(x, y, z)) z -= 0.02;
    for (let step = 0.01; step > 0.0006; step /= 2) z += inside(x, y, z) ? step : -step;
    return z;
  };
}

/** The fox's head. */
export function foxHeadShape(o: FoxHeadLook): FoxHead {
  const { coat, grown: k } = o;
  // `animal` gives it its life (its gaze, its blink, the flick of an ear); its shape is this file's.
  const look = animal({ fur: coat.fur, pale: coat.pale, ears: "none", muzzle: 0, eye: o.eyes.size, wide: 1, calm: o.calm });
  const head = look.head;
  for (const child of [...head.children]) if (child instanceof THREE.Mesh) { head.remove(child); child.geometry.dispose(); }

  const rust = fox(coat.fur, 0.75), short = fox(coat.fur, 0.42), cream = fox(coat.pale, 0.75), chin = fox(coat.pale, 0.42);
  const tipZ = lerp(0.54, 0.645, k), tipY = lerp(-0.055, -0.075, k);

  // The skull, flat across its top; the wide cheeks, the pale of them running up and out under its eyes.
  const skull = [
    ball(rust, [0, 0.06, -0.04], [lerp(0.465, 0.42, k), lerp(0.41, 0.36, k), 0.42]),
    ...SIDES.map(side => ball(rust, [side * lerp(0.22, 0.2, k), 0.03, 0.06], [0.22, 0.2, 0.25])),
    ...SIDES.map(side => turned(ball(cream, [side * lerp(0.235, 0.215, k), -0.135, 0.085], [0.235, 0.14, 0.232]), 0, 0, side * 0.42)),
    ball(cream, [0, -0.19, 0.1], [0.2, 0.15, 0.22]),
  ];
  // Its face, narrowing to its nose: rust along the top, cream under and at the sides.
  const face = [
    tube(short, [[0, 0.075, 0.15], [0, 0.035, lerp(0.35, 0.37, k)], [0, tipY + 0.028, tipZ - 0.13], [0, tipY + 0.006, tipZ - 0.04]], [0.19, lerp(0.125, 0.112, k), lerp(0.07, 0.064, k), 0.04], 14),
    tube(chin, [[0, -0.15, 0.16], [0, -0.14, lerp(0.33, 0.35, k)], [0, tipY - 0.064, tipZ - 0.15], [0, tipY - 0.056, tipZ - 0.075]], [0.185, lerp(0.14, 0.126, k), lerp(0.076, 0.069, k), 0.042], 14),
    ...SIDES.map(side => ball(chin, [side * 0.05, tipY - 0.032, tipZ - 0.125], [0.066, 0.054, 0.098])),
  ];
  head.add(...skull, ...face);
  const front = frontOf([...skull, ...face]);

  /* Eyes: a ball well back in its head, seen through an almond cut in the
     face; lids of dark bare skin over the top and the foot of it. The brow
     over each only just stands out. */
  const s = o.eyes.size, ex = lerp(0.192, 0.18, k), ey = lerp(0.045, 0.06, k), ez = front(ex, ey) - s * 0.86;
  const liner = fox(0x24130f, 0.14), tearing = fox(new THREE.Color(coat.fur).lerp(new THREE.Color(0x2a1712), 0.72), 0.3);
  look.eyes.forEach((eye, i) => {
    const side = i ? 1 : -1;
    for (const child of [...eye.children]) { eye.remove(child); child.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose(); }); }
    eye.position.set(side * ex, ey, ez);
    eye.rotation.y = side * 0.3;
    eye.add(eyeball(o.eyes, side, coat.fur));
    const tilt = side * o.eyes.slant;
    head.add(
      turned(carved(ball(liner, [side * ex, ey - s * 0.05, ez + s * 0.66], [s * 0.88, s * (0.55 - o.eyes.lid * 0.5), s * 0.98])), 0, side * 0.3, tilt),
      turned(ball(short, [side * (ex + 0.006), ey + s * 0.98, front(ex, ey + s * 0.98) - s * 0.5], [s * 1.12, s * 0.3, s * lerp(0.46, 0.58, k)]), 0.2, side * 0.3, tilt),
    );
    // The dark of its rim runs on from the corner toward its nose, in its fur.
    const tear = (x: number, y: number, sunk: number): V3 => [side * (ex - s * x), ey - s * y, front(ex - s * x, ey - s * y) - s * sunk];
    head.add(tube(tearing, [tear(0.72, 0.2, 0.1), tear(0.94, 0.56, 0.1), tear(1.0, 1.0, 0.12)], [s * 0.2, s * 0.16, s * 0.07], 6, 6));
  });

  // Nose and the line of its mouth, laid on its lip, which turns up at its ends by itself.
  const leather = real(phys(0x17100f, { roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.22 }), { skin: { kind: "nose", scale: 0.0055, depth: 0 } });
  const nose = mesh(noseGeometry(lerp(0.05, 0.046, k)), leather, 0, tipY + 0.006, tipZ - 0.006);
  nose.rotation.x = -0.12;
  head.add(nose);
  const lip = std(0x35201b, 0, 0.6);
  const on = (x: number, y: number): V3 => [x, y, front(x, y) + 0.01];
  head.add(stroke(lip, [[0, tipY - 0.03, tipZ - 0.018], on(0, tipY - 0.06), on(0, tipY - 0.088)], 0.0075, 5));
  for (const side of SIDES) head.add(stroke(lip, [on(0, tipY - 0.084), on(side * 0.034, tipY - 0.099), on(side * 0.072, tipY - 0.094), on(side * 0.104, tipY - 0.066)], 0.0085, 9));

  // The ruff: locks off its cheeks, the top ones rust, fanned from beside its eye down to its throat.
  const f = o.ruff, rustLong = fox(coat.fur, 1.1, HAIR.ruff), creamLong = fox(coat.pale, 1.1, HAIR.ruff);
  for (const side of SIDES) for (let i = 0; i < 7; i += 1) {
    const t = i / 6, a = 0.16 - t * 1.62, c = Math.cos(a), d = Math.sin(a);
    const long = (0.25 + 0.09 * f) * (1 - Math.abs(t - 0.42) * 0.6), back = lerp(-0.16, 0.04, t);
    const from: V3 = [side * (0.13 + c * 0.21), -0.04 + d * 0.16, lerp(-0.03, 0.1, t)];
    head.add(lock(i < 2 ? rustLong : creamLong, from, [from[0] + side * c * long, from[1] + d * long - 0.06, from[2] + back], 0.086 - t * 0.016, [side * 0.016, 0.034, 0.022], 0.2));
  }

  // Ears. Each turns about its root (`live` flicks it); how it is set on is inside that.
  for (const side of SIDES) {
    const set = ear(coat, o.ears, o.tips, 0x54302a, side);
    turned(set, -0.12, side * 0.3, -side * 0.24);
    const root = group(set);
    root.position.set(side * lerp(0.25, 0.225, k), lerp(0.335, 0.31, k), -0.03);
    look.ears.push(root);
    head.add(root);
  }

  // Whiskers, three a side, finer than a hair of its coat is long.
  if (o.whiskers !== 0) {
    const bristle = std(0x2a1a14, 0, 0.5);
    for (const side of SIDES) for (const i of [0, 1, 2]) {
      const y = tipY - 0.02 - i * 0.016, z = tipZ - 0.11 - i * 0.02;
      const out = (o.whiskers ?? 1) * (0.2 + (i === 1 ? 0.03 : 0));
      const curve = new THREE.CatmullRomCurve3([[side * 0.085, y, z], [side * (0.085 + out * 0.5), y + 0.012 - i * 0.016, z - 0.015], [side * (0.085 + out), y + 0.02 - i * 0.045, z - 0.09]].map(p => new THREE.Vector3(...p as [number, number, number])));
      const hair = taperedTube(curve, t => 0.003 * (1 - t * 0.85), 5, 3);
      hair.deleteAttribute("uv");
      head.add(growsOut(mesh(hair, bristle)));
    }
  }
  return { look, nose: [0, tipY, tipZ], mouth: [0, tipY - 0.1, tipZ - 0.1], brow: [0, 0.275, 0.315], face: front };
}

/** A stroke of light through `points`, fine at both its ends: a marking. */
export function stroke(material: THREE.Material, points: readonly V3[], r: number, segments = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const geometry = taperedTube(curve, t => r * Math.max(0.08, Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.7), segments, 4);
  geometry.deleteAttribute("uv");
  return mesh(geometry, material);
}

/**
 * A foot, its sole at the origin's height less `size * 0.5`, its toes to +Z:
 * four toes side by side, the middle two ahead, a claw in each (a kit's do not show: null).
 */
export function foxFoot(sock: THREE.Material, size: number, claw: THREE.Material | null = std(0x1a1210, 0.1, 0.35)) {
  const toes = [[-0.62, 0.66, 0.33], [-0.23, 0.95, 0.35], [0.23, 0.95, 0.35], [0.62, 0.66, 0.33]] as const;
  return group(
    ball(sock, [0, 0, 0.06 * size], [size * 0.8, size * 0.52, size * 0.98]),
    ...toes.flatMap(([x, z, r]) => {
      const toe = ball(sock, [x * size, -size * 0.17, z * size], [size * r * 0.92, size * 0.32, size * r * 1.35]);
      if (!claw) return [toe];
      // (Out past its trimmed fur: any further in, it was a dot.)
      const nail = mesh(shapes.cone(size * 0.085, size * 0.34, 5), claw, x * size * 1.02, -size * 0.27, (z + r * 1.12 + 0.12) * size);
      nail.rotation.x = Math.PI / 2 + 0.5;
      return [toe, growsOut(nail)];
    }),
  );
}
