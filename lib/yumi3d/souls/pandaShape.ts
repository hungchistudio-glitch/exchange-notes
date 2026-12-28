import * as THREE from "three";

import { along, mapped } from "../companions";
import type { EyeStage } from "../forms/eyes";
import { bake, group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { carved, coatMaterial, growsIn, growsOut } from "../skin/field";
import { animal } from "./creatures";
import { ball, eyeball, fox, foxFoot, frontOf, HAIR, leaf, lock, noseGeometry, stroke, tube, type FoxEyes, type FoxHead, type V3 } from "./foxShape";
import { blush, jade, leaf as leafOf } from "./leafShape";
import { cane, wood, type Bamboo } from "./woodShape";

/* =========================================================
   The red panda, sculpted (Chi, 2026-12-15: 照這個水準做 · 木 漆木鎏金).

   What it was: the fox's old balls in another colour: a ball with a smaller
   white ball on it, two round ears with a white disc in each.

   What a red panda is: a head as broad as it is long, flat-cheeked, its
   muzzle short and white; a white spot over each eye and white all along its
   cheeks, and between the two a dark stripe that runs like a tear from the
   eye down past the corner of its mouth; large ears set wide, white at their
   rims, long white hair in them; a black belly and black legs, its paws
   turned in a little; and a tail as long as it is and as thick as its leg,
   in rings.

   Head units as the fox's (foxShape.ts). forms/redPanda.ts dresses it.
   ========================================================= */

export type PandaCoat = { fur: number; pale: number; dark: number; tear: number };
export const PANDA: PandaCoat = { fur: 0xc04f22, pale: 0xfff6ea, dark: 0x2a1612, tear: 0x7c2b12 };

/** Its eyes as it grows: dark as a cub's, then the amber in them showing, calm all the way. */
export const PANDA_EYES: Record<0 | EyeStage, FoxEyes> = {
  0: { size: 0.116, iris: 0x8a4c1e, deep: 0x2c1208, pupil: [0.6, 0.62], lid: -0.02, slant: 0.02, lit: 0.42, low: -0.06 },
  1: { size: 0.114, iris: 0x9c5a24, deep: 0x3a1a0a, pupil: [0.53, 0.55], lid: 0, slant: 0.03, lit: 0.46, low: -0.04, fine: 0.85 },
  2: { size: 0.11, iris: 0xac682a, deep: 0x44200a, pupil: [0.48, 0.52], lid: 0.03, slant: 0.05, lit: 0.5, fine: 0.8 },
  3: { size: 0.108, iris: 0xbe7a2e, deep: 0x4c240a, pupil: [0.44, 0.5], lid: 0.05, slant: 0.07, lit: 0.58, fine: 0.8 },
  4: { size: 0.11, iris: 0xd89c44, deep: 0x5c2e0c, pupil: [0.4, 0.5], lid: 0.05, slant: 0.08, lit: 0.72, fine: 0.8 },
};

const SIDES = [-1, 1] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const turned = <T extends THREE.Object3D>(object: T, x: number, y = 0, z = 0): T => { object.rotation.set(x, y, z); return object; };

type PandaHeadLook = { coat: PandaCoat; eyes: FoxEyes; /** 0 a cub .. 1 grown. */ grown: number; ears: number; ruff: number; calm?: number; whiskers?: number };

/** An ear, its root at the origin, up +Y, open to +Z: broad at its foot, its end a blunt point; white at the rim, dark in the cup. */
function pandaEar(coat: PandaCoat, h: number, side: number) {
  const shell = leaf(fox(coat.pale, 0.62, HAIR.ear), [[0, -0.1], [0.16, -0.08], [0.212, 0.03], [0.222, h * 0.3], [0.205, h * 0.56], [0.158, h * 0.8], [0.084, h * 0.96], [0, h]], 0.42);
  // Rust behind and at its foot, where it comes out of its crown.
  const back = leaf(fox(coat.fur, 0.6, HAIR.ear), [[0, -0.1], [0.17, -0.06], [0.2, h * 0.24], [0.176, h * 0.56], [0.11, h * 0.82], [0, h * 0.95]], 0.4);
  back.position.z = -0.034;
  const cup = carved(leaf(fox(0x6e3222, 0.3, HAIR.none), [[0, 0.0], [0.1, 0.02], [0.142, h * 0.18], [0.142, h * 0.4], [0.112, h * 0.62], [0.06, h * 0.78], [0, h * 0.84]], 0.56));
  cup.position.set(side * 0.004, 0.015, 0.078);
  const hair = fox(coat.pale, 0.7);
  const tufts = [
    lock(hair, [-side * 0.11, -0.02, 0.05], [-side * 0.075, h * 0.5, 0.07], 0.06, [side * 0.006, 0, 0.016], 0.36),
    lock(hair, [-side * 0.045, -0.035, 0.06], [-side * 0.01, h * 0.42, 0.085], 0.06, [side * 0.004, 0, 0.02], 0.4),
    lock(hair, [side * 0.035, -0.035, 0.055], [side * 0.066, h * 0.3, 0.076], 0.052, [0, 0, 0.012], 0.4),
  ];
  const bristle = phys(new THREE.Color(coat.pale).multiply(new THREE.Color(0xf4e6d4)), { roughness: 0.72, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff) });
  const hairs = bake(group(...Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, odd = Math.sin(i * 12.9898 + 2.1) * 0.5, two = Math.sin(i * 78.233 + 4.7) * 0.5;
    const x = -0.13 + t * 0.2, long = h * (0.7 - t * 0.4) * (0.82 + odd * 0.6);
    const root: V3 = [side * x, h * (0.15 - t * 0.1), 0.056 + two * 0.016], end: V3 = [side * (x + 0.05 + two * 0.05 + t * 0.014), root[1] + long, 0.076 + odd * 0.05];
    const curve = new THREE.CatmullRomCurve3([root, [(root[0] + end[0]) / 2 - side * (0.018 + odd * 0.012), root[1] + long * 0.52, 0.106 + two * 0.024], end].map(p => new THREE.Vector3(...(p as [number, number, number]))));
    const one = taperedTube(curve, u => (0.0086 + odd * 0.0024) * (1 - u * u * 0.94), 4, 3);
    one.deleteAttribute("uv");
    return mesh(one, bristle);
  })));
  return group(shell, back, cup, ...tufts.map(growsIn), growsOut(hairs));
}

/** The red panda's head. */
export function pandaHeadShape(o: PandaHeadLook): FoxHead {
  const { coat, grown: k } = o;
  const look = animal({ fur: coat.fur, pale: coat.pale, ears: "none", muzzle: 0, eye: o.eyes.size, wide: 1, calm: o.calm });
  const head = look.head;
  for (const child of [...head.children]) if (child instanceof THREE.Mesh) { head.remove(child); child.geometry.dispose(); }

  const rust = fox(coat.fur, 0.8), short = fox(coat.fur, 0.4), cream = fox(coat.pale, 0.75), chin = fox(coat.pale, 0.4);
  const tear = fox(coat.tear, 0.42);
  const tipZ = lerp(0.5, 0.535, k), tipY = lerp(-0.09, -0.098, k);

  // Broad and low, its cheeks as wide as its crown.
  const skull = [
    ball(rust, [0, 0.06, -0.05], [lerp(0.5, 0.475, k), lerp(0.415, 0.38, k), 0.42]),
    ...SIDES.map(side => ball(rust, [side * 0.25, 0.0, 0.05], [0.25, 0.23, 0.26])),
    // The white of its cheeks, right out to their edge.
    ...SIDES.map(side => turned(ball(cream, [side * 0.335, -0.12, 0.1], [0.175, 0.15, 0.2]), 0, 0, side * 0.5)),
    ball(cream, [0, -0.2, 0.12], [0.22, 0.14, 0.22]),
  ];
  // Its muzzle: short, all white, rust only where it runs up between its eyes.
  const face = [
    tube(short, [[0, lerp(0.09, 0.12, k), lerp(0.1, 0.2, k)], [0, 0.065, lerp(0.335, 0.36, k)], [0, 0.0, lerp(0.395, 0.43, k)]], [lerp(0.16, 0.185, k), 0.115, 0.075], 10),
    tube(chin, [[0, -0.1, 0.18], [0, -0.085, lerp(0.34, 0.37, k)], [0, tipY + 0.012, tipZ - 0.08], [0, tipY + 0.004, tipZ - 0.03]], [0.21, lerp(0.15, 0.142, k), 0.088, 0.05], 14),
    ...SIDES.map(side => ball(chin, [side * 0.062, tipY - 0.034, tipZ - 0.115], [0.084, 0.066, 0.1])),
    ball(chin, [0, tipY - 0.085, tipZ - 0.17], [0.1, 0.056, 0.1]),
  ];
  head.add(...skull, ...face);
  const front = frontOf([...skull, ...face]);

  /* Eyes: low and wide apart, round; a white spot of a brow over each, and
     under each the dark stripe, down and out past the corner of its mouth. */
  const s = o.eyes.size, ex = lerp(0.212, 0.208, k), ey = lerp(0.03, 0.036, k), ez = front(ex, ey) - s * 0.84;
  const liner = fox(0x1e0f0b, 0.14);
  look.eyes.forEach((eye, i) => {
    const side = i ? 1 : -1, tilt = side * o.eyes.slant;
    for (const child of [...eye.children]) { eye.remove(child); child.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose(); }); }
    eye.position.set(side * ex, ey, ez);
    eye.rotation.y = side * 0.3;
    eye.add(eyeball(o.eyes, side, coat.fur));
    head.add(
      turned(carved(ball(liner, [side * ex, ey - s * 0.04, ez + s * 0.66], [s * 0.9, s * (0.6 - o.eyes.lid * 0.5), s * 0.98])), 0, side * 0.3, tilt),
      turned(ball(short, [side * (ex + 0.004), ey + s * 1.0, front(ex, ey + s * 1.0) - s * 0.5], [s * 1.12, s * 0.3, s * lerp(0.46, 0.56, k)]), 0.2, side * 0.3, tilt),
    );
    const bx = ex - 0.012, by = ey + s * lerp(1.72, 1.74, k);
    head.add(turned(ball(cream, [side * bx, by, front(bx, by) - 0.022], [lerp(0.088, 0.094, k), lerp(0.052, 0.046, k), 0.05]), -0.5, side * 0.3, -side * lerp(0.16, 0.3, k)));
    const down = (x: number, y: number, sunk: number): V3 => [side * x, y, front(x, y) - sunk];
    head.add(tube(tear, [down(ex - s * 0.2, ey - s * 0.9, 0.016), down(ex + 0.012, -0.13, 0.014), down(ex + 0.03, -0.225, 0.016), down(ex - 0.005, -0.3, 0.03)], [0.046, 0.056, 0.05, 0.024], 9, 7));
  });

  const leather = real(phys(0x17100f, { roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.22 }), { skin: { kind: "nose", scale: 0.0055, depth: 0 } });
  const nose = mesh(noseGeometry(lerp(0.056, 0.053, k)), leather, 0, tipY + 0.018, tipZ - 0.006);
  nose.rotation.x = -0.16;
  head.add(nose);
  const lip = std(0x35201b, 0, 0.6), on = (x: number, y: number): V3 => [x, y, front(x, y) + 0.009];
  head.add(stroke(lip, [[0, tipY - 0.024, tipZ - 0.02], on(0, tipY - 0.056), on(0, tipY - 0.082)], 0.0075, 5));
  for (const side of SIDES) head.add(stroke(lip, [on(0, tipY - 0.078), on(side * 0.04, tipY - 0.096), on(side * 0.086, tipY - 0.09), on(side * 0.122, tipY - 0.06)], 0.0085, 9));

  // Its cheeks stand out in five long locks, white, swept down and back.
  const f = o.ruff, long = fox(coat.pale, 1.1, HAIR.ruff);
  for (const side of SIDES) for (let i = 0; i < 5; i += 1) {
    const t = i / 4, a = 0.02 - t * 1.2, c = Math.cos(a), d = Math.sin(a), l = (0.27 + 0.1 * f) * [0.86, 1.04, 1.1, 0.94, 0.72][i];
    const from: V3 = [side * (0.17 + c * 0.2), -0.07 + d * 0.15, lerp(0.0, 0.1, t)];
    head.add(lock(long, from, [from[0] + side * c * l, from[1] + d * l - 0.05, from[2] + lerp(-0.12, 0.0, t)], 0.1 - t * 0.016, [side * 0.016, 0.035, 0.02], 0.04));
  }

  for (const side of SIDES) {
    const root = group(turned(pandaEar(coat, o.ears, side), -0.1, side * 0.32, -side * 0.52));
    root.position.set(side * lerp(0.31, 0.3, k), lerp(0.3, 0.285, k), -0.04);
    look.ears.push(root);
    head.add(root);
  }
  if (o.whiskers !== 0) {
    const bristle = std(0xf6ece0, 0, 0.5);
    for (const side of SIDES) for (const i of [0, 1, 2]) {
      const y = tipY - 0.02 - i * 0.018, z = tipZ - 0.1 - i * 0.02, out = (o.whiskers ?? 1) * (0.22 + (i === 1 ? 0.03 : 0));
      const curve = new THREE.CatmullRomCurve3([[side * 0.1, y, z], [side * (0.1 + out * 0.5), y + 0.012 - i * 0.016, z - 0.02], [side * (0.1 + out), y + 0.016 - i * 0.045, z - 0.1]].map(p => new THREE.Vector3(...p as [number, number, number])));
      const hair = taperedTube(curve, t => 0.003 * (1 - t * 0.85), 5, 3);
      hair.deleteAttribute("uv");
      head.add(growsOut(mesh(hair, bristle)));
    }
  }
  return { look, nose: [0, tipY, tipZ], mouth: [0, tipY - 0.094, tipZ - 0.1], brow: [0, 0.29, 0.3], face: front };
}

// ---------------------------------------------------------------- its body

/** Its tail's colours: `n` pale rings on rust, its tip dark; `lit` gives them its own pale. */
export function pandaRings(n: number, o: { rust?: number; pale?: number; tip?: number } = {}) {
  const stops: Array<[number, number]> = [];
  const rust = o.rust ?? 0xa83f1a, pale = o.pale ?? 0xf0b982, tip = o.tip ?? 0x2c1610, end = 0.9;
  for (let i = 0; i < n * 2; i += 1) { const a = (i / (n * 2)) * end, b = ((i + 1) / (n * 2)) * end, c = i % 2 ? pale : rust; stops.push([a + 0.006, c], [b - 0.006, c]); }
  stops.push([end + 0.01, tip], [1, tip]);
  return stops;
}
/** Its tail's fur, in those colours: shorter than a fox's, for a tail that is round at its end. */
export const pandaBrush = (stops: ReadonlyArray<readonly [number, number]>, long = 1.35, glow?: THREE.ColorRepresentation) =>
  real(coatMaterial(mapped(std(0xffffff, 0, 0.8, glow === undefined ? {} : { emissive: glow, emissiveIntensity: 0.1 }), along(stops))), { fur: { fine: true, long, hair: HAIR.brush, blunt: true } });
/** As thick nearly all its length, round at its end. */
export const pandaTail = (r: number) => (t: number) => r * (0.5 + 0.5 * Math.min(1, t / 0.2) ** 0.7) * (0.94 + 0.08 * Math.sin(t * Math.PI)) * (t > 0.86 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.86) / 0.145) ** 2)) : 1);

/** A front leg hanging down -Y from its shoulder, black, its paw turned in. */
export function pandaLeg(length: number, r: number, coat: PandaCoat, side: number, o: { claw?: THREE.Material | null; top?: THREE.Material } = {}) {
  const dark = fox(coat.dark, 0.6, HAIR.paw);
  const foot = turned(foxFoot(dark, r * 1.42, o.claw), 0, -side * 0.22);
  foot.position.set(0, -length - r * 0.4, r * 0.5);
  return group(
    tube(o.top ?? dark, [[0, r * 0.4, 0], [0, -length * 0.36, -0.01]], [r * 1.5, r * 1.22], 6),
    tube(dark, [[0, -length * 0.3, -0.01], [0, -length * 0.7, 0], [0, -length, 0.012]], [r * 1.24, r * 1.0, r * 1.04], 8),
    foot,
  );
}

// -------------------------------------------------------------- its bamboo

/** Green, as it is eaten. */
const SHOOT: Bamboo = { green: 0x7fae3e, joint: 0xd8dc92, foot: 0x4f8a34 };
/** Split, smoked and lacquered: its armour. */
export const HONEY: Bamboo = { green: 0xc48e38, joint: 0x57290c, foot: 0x83501a };

/** A leaf of bamboo from its root, up +Y: long, narrow, drawn out to a point. */
export const bambooLeaf = (length: number, material: THREE.Material, o: { seed?: number; curl?: number; over?: number; rows?: number; width?: number; colour?: Parameters<typeof leafOf>[0]["colour"] } = {}) =>
  leafOf({ length, width: length * (o.width ?? 0.23), broad: 0.26, fold: 0.16, curl: o.curl ?? 0.1, over: o.over, rows: o.rows ?? 6, cols: 4, seed: o.seed, colour: o.colour ?? blush(0x1f5a24, 0x93c84e) }, material);

/** A stalk of it in leaf, up +Y from its middle. */
export function bambooShoot(length: number, r: number) {
  const stalk = cane({ length, r, joints: [0.2, 0.52, 0.82], stain: SHOOT, taper: 0.8 }, wood({ bamboo: 1 })), green = jade({ gilded: 0.12 });
  stalk.position.y = -length / 2;
  const leaves = ([[0.3, 0.9, 0.44], [0.34, -0.7, 0.5], [0.04, -1.25, 0.4], [0.46, 0.2, 0.42]] as const).map(([y, a, l], i) => {
    const one = bambooLeaf(length * l, green, { seed: i });
    one.position.y = y * length;
    one.rotation.set(0.25, 0, a);
    return one;
  });
  return group(stalk, ...leaves);
}
