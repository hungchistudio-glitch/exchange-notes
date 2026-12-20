import * as THREE from "three";

import { bake, brass, glaze, group, mesh, phys, std } from "./outfitKit";
import { shapes } from "./shapes";
import type { SoulBuilder, SoulFrame, Talks } from "./souls/soul";
import { TAU } from "./souls/soul";

/* =========================================================
   會長大 · what a companion has on as it grows up (Chi, 2026-12-10)

   Thirty-three words kept together, and then ninety-nine: each time it is a
   little bigger, and has something new of its own. A bell, a hat, a friend
   or two. Never smaller again, and never less (lib/shop/growth.ts).

   A builder says what changes with `grows`; the rig asks for it before the
   piece comes to life (`growUp`, outfit.ts), so what is added is part of it:
   held still for a reader who asks for less motion, moved by its soul,
   thrown away with it. The shop's pictures are of them as they came.
   ========================================================= */

/** How big it is at each size. */
const SIZES = [1, 1.1, 1.2] as const;

type Stage = 1 | 2;
type Live = (f: SoulFrame) => void;
type Growing = {
  /** What is added; what it returns runs every frame after the soul. */
  keep: (stage: Stage) => Live | void;
  /** What gets bigger, about its own middle; the whole piece if nothing is named. */
  size?: readonly THREE.Object3D[];
  /** Hung from a point this far over the middle: it grows down from there. */
  hung?: number;
  /** What holds it to her, which does not grow. */
  fixed?: readonly THREE.Object3D[];
};

/**
 * What only this object holds: a copy (`clone()`, SkeletonUtils) is given
 * none of it. Object3D.copy copies userData through JSON, and JSON writes
 * out every Object3D it meets whole: `grows` and `talks` name a body's
 * parts, so each copy of a young form wrote 1–3 MB of text and read it back,
 * about 350 ms on a phone each time the evolution studio copied a form for
 * its mirror (2026-12-19: 點下進化先凍住). A copy's links would point at the
 * original's parts anyway, and `keep` (a function) never survived it.
 */
export function heldHere<T extends object>(value: T): T {
  Object.defineProperty(value, "toJSON", { value: () => undefined, enumerable: false, configurable: true });
  return value;
}

export function grows<T extends THREE.Object3D>(object: T, growing: Growing): T {
  object.userData.grows = heldHere(growing);
  /* What grows is its body: that is also what moves as it talks, and what
     holds it to her does not (souls/soul.ts, speak). Kept once it has grown. */
  object.userData.talks = heldHere({ size: growing.size, hung: growing.hung, fixed: growing.fixed } satisfies Talks);
  return object;
}

/** Brings a piece on to the size it has reached. Before its soul, and once. */
export function growUp(objects: readonly THREE.Object3D[], stage: number) {
  if (stage !== 1 && stage !== 2) return;
  for (const root of objects) root.traverse(object => {
    const growing = object.userData.grows as Growing | undefined;
    if (!growing) return;
    delete object.userData.grows;
    const k = SIZES[stage];
    for (const part of growing.size ?? [object]) {
      part.scale.multiplyScalar(k);
      part.position.y -= (growing.hung ?? 0) * (k - 1);
    }
    for (const part of growing.fixed ?? []) { part.scale.multiplyScalar(1 / k); part.position.multiplyScalar(1 / k); }
    const live = growing.keep(stage);
    const soul = object.userData.soul as SoulBuilder | undefined;
    if (live && soul) object.userData.soul = ((piece: Parameters<SoulBuilder>[0]) => {
      const own = soul(piece);
      return (f: SoulFrame) => { own(f); live(f); };
    }) satisfies SoulBuilder;
  });
}

// -------------------------------------------------- what they are given

/** Puts something small where it goes. */
export function put<T extends THREE.Object3D>(object: T, x: number, y: number, z: number, scale = 1, rx = 0, ry = 0, rz = 0): T {
  object.position.set(x, y, z);
  object.scale.multiplyScalar(scale);
  object.rotation.set(rx, ry, rz);
  return object;
}

const ball = (r: number, material: THREE.Material, x = 0, y = 0, z = 0, w = 10, h = 7) => mesh(shapes.sphere(r, w, h), material, x, y, z);

/** Five petals, facing +Z, about one across. */
export function flower(petals: THREE.ColorRepresentation, heart: THREE.ColorRepresentation = 0xffd25a, small = false): THREE.Object3D {
  const [w, h] = small ? [6, 3] : [8, 5];
  const petal = phys(petals, { roughness: 0.5, clearcoat: 0.2 });
  return bake(group(
    ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU; const one = ball(0.26, petal, Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0, w, h); one.scale.set(1, 0.74, 0.3); one.rotation.z = a; return one; }),
    ball(0.17, std(heart, 0, 0.55), 0, 0, 0.07, w, h),
  ));
}

export function leaf(colour: THREE.ColorRepresentation = 0x62b35a, small = false): THREE.Object3D {
  const one = ball(0.5, phys(colour, { roughness: 0.45, clearcoat: 0.3 }), 0, 0.46, 0, small ? 6 : 8, small ? 4 : 7);
  one.scale.set(0.42, 1, 0.14);
  return bake(group(one));
}

/** Two leaves and a bud on a stalk, standing on the origin. */
export function sprout(): THREE.Object3D {
  const green = std(0x6dbb4d, 0, 0.5);
  return group(
    mesh(shapes.cylinder(0.035, 0.05, 0.5, 8), green, 0, 0.25, 0),
    put(leaf(0x7cc95a), 0, 0.44, 0, 0.62, 0.1, 0, 0.95),
    put(leaf(0x5dab4e), 0, 0.44, 0, 0.56, 0.1, 0, -0.95),
  );
}

/** A ring of flowers and leaves, flat, `r` across from the middle. */
export function wreath(r: number, colours: readonly number[], size = 0.2, count = 9, turn = TAU): THREE.Object3D {
  const all = group();
  for (let i = 0; i < count; i += 1) {
    const a = -Math.PI / 2 + (i / count) * turn - (turn < TAU ? turn / 2 - turn / count / 2 - Math.PI : 0);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    all.add(put(flower(colours[i % colours.length], undefined, true), x, 0, z, size, 0, Math.atan2(x, z), 0));
    const b = a + turn / count / 2, green = put(leaf(i % 2 ? 0x62b35a : 0x86c274, true), Math.cos(b) * r, -size * 0.1, Math.sin(b) * r, size * 0.75, 0, Math.atan2(Math.cos(b), Math.sin(b)), i % 2 ? 1.2 : -1.2);
    all.add(green);
  }
  return bake(all);
}

/** A round bell on a ribbon's knot, hanging from the origin. */
export function bell(ribbon: THREE.ColorRepresentation = 0xd8364a): THREE.Object3D {
  const gold = brass(), tie = phys(ribbon, { roughness: 0.55 });
  const slit = mesh(shapes.torus(0.2, 0.018, 5, 18), std(0x6b4a12, 0.4, 0.5), 0, -0.26, 0); slit.rotation.x = Math.PI / 2;
  const loops = [-1, 1].map(side => { const one = ball(0.17, tie, side * 0.19, 0.02, 0.02); one.scale.set(1, 0.66, 0.4); one.rotation.z = side * 0.35; return one; });
  return bake(group(ball(0.2, gold, 0, -0.24, 0, 18, 12), slit, ball(0.045, std(0x3a2a10, 0.2, 0.5), 0, -0.4, 0.06, 8, 5), ...loops, ball(0.07, tie, 0, 0.02, 0.07, 8, 5)));
}

/** A bow tie. */
export function bow(colour: THREE.ColorRepresentation): THREE.Object3D {
  const cloth = phys(colour, { roughness: 0.5, clearcoat: 0.2 });
  return bake(group(...[-1, 1].map(side => { const one = mesh(shapes.cone(0.24, 0.42, 14), cloth, side * 0.23, 0, 0); one.scale.z = 0.5; one.rotation.z = side * Math.PI / 2; return one; }), ball(0.1, cloth, 0, 0, 0.05)));
}

/** A gold crown about `1` across its band, standing on the origin. */
export function crown(gem: THREE.ColorRepresentation = 0xe0405a, points = 5): THREE.Object3D {
  const gold = brass(), stone = glaze(gem, 0.08);
  const band = mesh(shapes.cylinder(0.46, 0.42, 0.2, 30, 1, true), gold, 0, 0.1, 0);
  gold.side = THREE.DoubleSide;
  const all = group(band);
  for (let i = 0; i < points; i += 1) {
    const a = Math.PI / 2 + (i / points) * TAU, x = Math.cos(a) * 0.46, z = Math.sin(a) * 0.46;
    const spike = mesh(shapes.cone(0.15, 0.32, 4), gold, x, 0.32, z); spike.rotation.y = -a; spike.scale.x = 0.35;
    all.add(spike, ball(0.06, stone, x * 1.02, 0.52, z * 1.02, 8, 5), ball(0.05, stone, x * 1.03, 0.1, z * 1.03, 7, 5));
  }
  return bake(all);
}

/** A string of pearls round `r`, flat. */
export function pearls(r: number, count: number, size: number, colour: THREE.ColorRepresentation = 0xfff6ee, squash = 1): THREE.Object3D {
  const nacre = phys(colour, { roughness: 0.14, clearcoat: 1, iridescence: 0.8 });
  return bake(group(...Array.from({ length: count }, (_, i) => { const a = (i / count) * TAU; return ball(size, nacre, Math.cos(a) * r, 0, Math.sin(a) * r * squash, 7, 5); })));
}

/** A white cap with a navy band and an anchor's button, about one across. */
export function sailorCap(): THREE.Object3D {
  const white = phys(0xfbfcff, { roughness: 0.7 }), navy = std(0x1f3a78, 0, 0.6);
  const crownOf = ball(0.46, white, 0, 0.2, 0, 22, 14); crownOf.scale.y = 0.48;
  const brim = mesh(shapes.cylinder(0.4, 0.4, 0.2, 26), navy, 0, 0.05, 0);
  const tails = [-1, 1].map(side => { const t = mesh(shapes.box(0.1, 0.34, 0.02), navy, side * 0.08, -0.12, -0.4); t.rotation.set(0.2, 0, side * 0.2); return t; });
  return bake(group(crownOf, brim, ball(0.06, navy, 0, 0.42, 0), ball(0.05, brass(), 0, 0.06, 0.4), ...tails));
}

/** A pennant on its pole, the pole's foot at the origin. */
export function pennant(colour: THREE.ColorRepresentation): THREE.Object3D {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.56, -0.16); s.lineTo(0, -0.34); s.closePath();
  const cloth = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false }), phys(colour, { roughness: 0.6, side: THREE.DoubleSide }), 0.02, 0.98, -0.007);
  return group(bake(group(mesh(shapes.cylinder(0.022, 0.026, 1, 8), brass(), 0, 0.5, 0), ball(0.05, brass(), 0, 1.02, 0, 10, 8))), cloth);
}

/** A round window with a light on behind it, facing +Z. */
export function porthole(): THREE.Object3D {
  const bar = std(0x7a4526, 0, 0.6);
  return bake(group(
    mesh(shapes.circle(0.4, 22), std(0xffd98a, 0, 0.5, { emissive: 0xffb84a, emissiveIntensity: 0.75 })),
    mesh(shapes.torus(0.42, 0.075, 8, 26), bar),
    mesh(shapes.box(0.8, 0.06, 0.04), bar), mesh(shapes.box(0.06, 0.8, 0.04), bar),
  ));
}

/** A small red chimney, its foot at the origin. */
export function chimney(): THREE.Object3D {
  const brick = std(0xb4502f, 0, 0.8), cap = std(0xe9d4b6, 0, 0.7);
  return bake(group(mesh(shapes.cylinder(0.2, 0.23, 0.7, 12), brick, 0, 0.35, 0), mesh(shapes.cylinder(0.27, 0.27, 0.12, 12), cap, 0, 0.72, 0)));
}

/** A red toadstool, standing on the origin. */
export function toadstool(): THREE.Object3D {
  const red = phys(0xd83a35, { roughness: 0.3, clearcoat: 0.6 }), white = std(0xfff4e4, 0, 0.7);
  const cap = mesh(shapes.sphere(0.36, 18, 10, 0, TAU, 0, Math.PI / 2), red, 0, 0.5, 0); cap.scale.y = 0.8;
  const gills = mesh(shapes.circle(0.35, 18), white, 0, 0.5, 0); gills.rotation.x = Math.PI / 2;
  return bake(group(mesh(shapes.cylinder(0.1, 0.14, 0.52, 12), white, 0, 0.26, 0), cap, gills,
    ...[[0, 0.79, 0.02], [0.2, 0.66, 0.17], [-0.21, 0.67, 0.14], [0.02, 0.64, 0.29]].map(([x, y, z]) => ball(0.055, white, x, y, z, 6, 4))));
}

/** A ladybird, its back up and its head toward +X. */
export function ladybird(): THREE.Object3D {
  const red = phys(0xe0392f, { roughness: 0.2, clearcoat: 1 }), black = std(0x16130f, 0.1, 0.35);
  const back = mesh(shapes.sphere(0.4, 18, 10, 0, TAU, 0, Math.PI / 2), red); back.scale.set(1.1, 0.8, 0.95);
  const seam = mesh(shapes.torus(0.4, 0.016, 5, 18, Math.PI), black); seam.scale.set(1.11, 0.82, 1);
  return bake(group(back, seam, ball(0.2, black, 0.42, 0.1, 0, 12, 8),
    ...[[0.14, 0.27, 0.2], [0.14, 0.27, -0.2], [-0.18, 0.25, 0.2], [-0.18, 0.25, -0.2]].map(([x, y, z]) => ball(0.065, black, x, y, z, 8, 6))));
}

/** A nest with two eggs in it, sitting on the origin. */
export function twigNest(): THREE.Object3D {
  const straw = std(0xb98d4f, 0, 0.9), dark = std(0x8c6636, 0, 0.9), egg = phys(0xbfe6ea, { roughness: 0.35 });
  const rings = [0, 1, 2, 3].map(i => { const one = mesh(shapes.torus(0.3 + i * 0.035, 0.07, 7, 20), i % 2 ? dark : straw, 0, 0.05 + i * 0.07, 0); one.rotation.set(Math.PI / 2 + (i % 2 ? 0.06 : -0.06), 0, i); return one; });
  const eggs = [-1, 1].map(side => { const one = ball(0.14, egg, side * 0.13, 0.24, side * 0.03, 14, 10); one.scale.y = 1.25; return one; });
  return bake(group(...rings, ...eggs));
}

/** A jellyfish no bigger than a bead. */
export function tinyJelly(): THREE.Object3D {
  const bellOf = mesh(shapes.sphere(0.3, 18, 9, 0, TAU, 0, Math.PI * 0.56), phys(0xd9c4ff, { roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.7, side: THREE.DoubleSide, emissive: 0x9f8cff, emissiveIntensity: 0.25 }));
  const strand = phys(0xffd3ec, { roughness: 0.3 });
  return group(bellOf, bake(group(...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU; return mesh(shapes.capsule(0.018, 0.42 + (i % 2) * 0.16, 3, 6), strand, Math.cos(a) * 0.14, -0.28, Math.sin(a) * 0.14); }), ball(0.1, std(0xff9ed2, 0, 0.4, { emissive: 0xff7cc4, emissiveIntensity: 0.4 }), 0, 0.06, 0))));
}

/** A crescent with a star in its arms. */
export function moonAndStar(): THREE.Object3D {
  const gold = std(0xffe3a0, 0.3, 0.3, { emissive: 0xffd98a, emissiveIntensity: 0.4 });
  const s = new THREE.Shape(); s.absarc(0, 0, 0.4, 0.75, TAU - 0.75, false); s.absarc(0.21, 0, 0.285, TAU - 1.27, 1.27, true);
  const star = mesh(shapes.octahedron(0.13, 0), gold, 0.16, 0, 0.04); star.scale.z = 0.5;
  return bake(group(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 20 }), gold, 0, 0, -0.035), star));
}

/** A ring of tiny stars, like a planet's, flat and `r` from the middle. */
export function starRing(r: number, count = 14, size = 0.03): THREE.Object3D {
  const lit = std(0xffcf5a, 0.1, 0.35, { emissive: 0xffb52e, emissiveIntensity: 0.55 });
  return bake(group(...Array.from({ length: count }, (_, i) => { const a = (i / count) * TAU; return mesh(shapes.octahedron(size * (i % 3 ? 0.7 : 1.25), 0), lit, Math.cos(a) * r, 0, Math.sin(a) * r); })));
}
