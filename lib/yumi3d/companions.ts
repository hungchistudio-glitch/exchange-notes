import * as THREE from "three";

import { TUBE_FRONT, TUBE_RADIUS } from "./anatomy";
import { bake, brass, clothBand, glaze, group, mesh, named, phys, shareMaterials, std, taperedTube, type NeckPiece } from "./outfitKit";
import { real, realisable } from "./realism";
import { finerSkin } from "./skin";
import { coatMaterial } from "./skin/field";
import { bell, bow, chimney, flower, grows, ladybird, leaf as leafOf, moonAndStar, pearls, pennant, porthole, put, sailorCap, sprout, tinyJelly, toadstool, twigNest, wreath } from "./keepsakes";
import { jumpRing, rod, tubeClamp } from "./station33Outfit";
import { animal, blink, crab, fish, furred, gaze, insect, Tendril, type Animal } from "./souls/creatures";
import { fox, foxFoot, foxHeadShape, tube } from "./souls/foxShape";
import { gauzeMaterial, gauzeWing, HOOD, lacquer, lampMaterial, plateMaterial, segments, sheet, twoTone, wingCase } from "./souls/insectShape";
import { Glow, Motes, Puffs, Ripple } from "./souls/props";
import { moonLit } from "./souls/world";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU, wander, type SoulBuilder, type SoulFrame } from "./souls/soul";

/* =========================================================
   活體夥伴 · twelve small animals that live on her (Chi, 2026-12-10: 全部要
   做就要做到最好)

   The 167 pieces before them are things that turned out to have a soul
   (souls/). These are animals to begin with: each is built alive, in the
   pose the shop's picture shows, and brings its own soul with it
   (`alive`; livingPieces.ts finds it on the object). They keep the same
   four habits: they nap and wake, know who they are worn with, notice the
   hour, the weather and the moon, and are livelier on a day of study.

   What a soul brings besides (bubbles, sparks, a fly to catch) is never in
   the picture. Everything else goes back to how it was built when the
   reader asks for less motion (`Piece.hold`).

   Frames are the slot's own, as station33Outfit.ts describes them.
   ========================================================= */

export type Alive = Parameters<SoulBuilder>[0];

/** Alive as it is built: its soul goes with it. */
export function alive<T extends THREE.Object3D>(object: T, soul: SoulBuilder): T {
  shareMaterials([object]);
  // Its fur, skin and eyes are made real once it is whole (realism/; Chi, 2026-12-12).
  realisable(object);
  object.userData.soul = ((piece: Parameters<SoulBuilder>[0]) => { for (const root of piece.roots) piece.hold(root); return soul(piece); }) satisfies SoulBuilder;
  return object;
}

/** Colours along a length, 0 at the root: for a ringed or tipped tail. */
export function along(stops: ReadonlyArray<readonly [number, THREE.ColorRepresentation]>, hard = 0): THREE.DataTexture {
  const n = 128;
  const data = new Uint8Array(n * 4);
  const a = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1);
    let k = 0;
    while (k < stops.length - 2 && t >= stops[k + 1][0]) k += 1;
    const [from, one] = stops[k], [to, two] = stops[Math.min(k + 1, stops.length - 1)];
    const u = to > from ? clamp01((t - from) / (to - from)) : 1;
    a.set(one).lerp(b.set(two), hard ? smooth((u - 1 + hard) / hard) : u).convertLinearToSRGB();
    data.set([a.r * 255, a.g * 255, a.b * 255, 255], i * 4);
  }
  const map = new THREE.DataTexture(data, 1, n);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function mapped(material: THREE.MeshStandardMaterial, map: THREE.Texture) {
  material.color.set(0xffffff);
  material.map = map;
  return material;
}

/** Turns a tapered tube's uv so a map from `along` runs down its length. */
export function stripeAlong(geometry: THREE.BufferGeometry) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i), uv.getX(i));
}

/** A fluffy tail's thickness along it: thin at the root, full, and a soft point. */
export const brush = (r: number, tip = 0.82) => (t: number) => r * (0.42 + 0.58 * smooth(t / 0.4)) * (t > tip ? Math.sqrt(Math.max(0.0004, 1 - ((t - tip) / (1 - tip)) ** 2)) : 1);

/** station33Outfit's necklace chain in one draw call, its links a little plainer. */
export function fineChain(material: THREE.Material, low = -0.09): THREE.Object3D {
  const curve = new THREE.CatmullRomCurve3([[-0.65, 0.25, -0.05], [-0.45, 0.02, 0.02], [0, low, 0.07], [0.45, 0.02, 0.02], [0.65, 0.25, -0.05]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const link = 0.022, count = Math.round(curve.getLength() / (link * 1.7));
  const geometry = new THREE.TorusGeometry(link, link * 0.28, 5, 10);
  return bake(group(...Array.from({ length: count + 1 }, (_, i) => {
    const ring = mesh(geometry, material, ...curve.getPointAt(i / count).toArray());
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), curve.getTangentAt(i / count));
    ring.rotateX(i % 2 ? Math.PI / 2 : 0);
    ring.scale.x = 1.35;
    return ring;
  })));
}

/** A mouth that opens, for a yawn or a bite: in the animal's head, under its nose. */
export class Mouth {
  readonly group: THREE.Group;
  constructor(head: THREE.Object3D, at: readonly [number, number, number] = [0, -0.24, 0.56], size = 0.1, fine = 16) {
    const dark = mesh(new THREE.SphereGeometry(size, fine, Math.round(fine * 0.75)), std(0x5a1520, 0, 0.6));
    dark.scale.z = 0.5;
    const tongue = mesh(new THREE.SphereGeometry(size * 0.62, Math.round(fine * 0.75), Math.round(fine / 2)), phys(0xef8a93, { roughness: 0.4 }), 0, -size * 0.45, size * 0.2);
    tongue.scale.set(1, 0.5, 0.6);
    this.group = group(dark, tongue);
    this.group.position.set(...at);
    this.group.scale.set(0.6, 0.02, 0.6);
    this.group.visible = false;
    // Where its words come from: the close-up's bubble points here (outfit.ts, mouthOf).
    this.group.userData.speaksFrom = true;
    head.add(this.group);
  }
  set(k: number) {
    this.group.visible = k > 0.03;
    this.group.scale.set(0.55 + k * 0.45, Math.max(0.02, k), 0.6 + k * 0.4);
  }
}

/** Z, z, z, off the side of a sleeper. */
export class Snore {
  private readonly zs: THREE.Object3D[];
  constructor(piece: Parameters<SoulBuilder>[0], parent: THREE.Object3D, private readonly at: readonly [number, number, number], private readonly size = 0.05) {
    const s = new THREE.Shape();
    for (const [i, [x, y]] of [[-0.5, 0.5], [0.5, 0.5], [0.5, 0.3], [-0.16, -0.3], [0.5, -0.3], [0.5, -0.5], [-0.5, -0.5], [-0.5, -0.3], [0.16, 0.3], [-0.5, 0.3]].entries()) if (i) s.lineTo(x, y); else s.moveTo(x, y);
    const geometry = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false });
    const ink = std(0x9fc4e6, 0, 0.5, { emissive: 0x9fc4e6, emissiveIntensity: 0.35 });
    this.zs = [0, 1, 2].map(() => piece.bring(parent, group(mesh(geometry, ink))));
  }
  update(f: SoulFrame) {
    this.zs.forEach((z, i) => {
      const k = (f.t * 0.28 + i / 3) % 1, on = (1 - smooth(f.awake * 4)) * hold(k, 0.3);
      z.visible = on > 0.02;
      const [x, y, zz] = this.at;
      z.position.set(x + k * this.size * 3 + Math.sin(k * 7 + i) * this.size * 0.5, y + k * this.size * 5, zz);
      z.scale.setScalar(Math.max(0.001, on * this.size * (0.6 + k * 0.7)));
      z.rotation.z = Math.sin(k * 5 + i) * 0.2;
    });
  }
}

/** An animal's head held up, or sunk on its paws as it nods off; a yawn as it wakes. */
export function drowse(f: SoulFrame, look: Animal, mouth: Mouth | null, seed: number, up: readonly [number, number, number], down: readonly [number, number, number], tilt: number) {
  const k = smooth(f.awake);
  look.live(f, seed, f.awake > 0.3 ? smooth((f.awake - 0.3) / 0.4) : 0);
  look.group.position.set(mix(down[0], up[0], k), mix(down[1], up[1], k) + bump(f.joy) * 0.05 - (1 - k) * Math.sin(f.t * 1.5) * 0.004, mix(down[2], up[2], k));
  look.group.rotation.z = (1 - k) * tilt;
  // The yawn is on the way up: eyes half shut.
  const yawn = f.awake > 0.2 && f.awake < 0.86 ? bump((f.awake - 0.2) / 0.66) : 0;
  const again = f.act(seed + 9, 17, 1.6);
  // Its mouth opens on each syllable it says (f.say), and to yawn.
  mouth?.set(Math.max(yawn * 0.9, again > 0 ? bump(again) * f.awake : 0, clamp01(f.say * 2)));
}

// -------------------------------------------------------------------- head

/** What a young form changes in the first one's own body (forms/; Chi, 2026-12-12: 少年). */
export type Young<T> = (parts: T) => void;

/* 小貓熊: asleep across the top of her like a hat, its ringed tail over the edge. */
export function buildRedPanda(young?: Young<{ look: Animal; face: THREE.Group; tail: Tendril; ringed: Array<[number, number]>; paws: THREE.Object3D[] }>): THREE.Object3D {
  const rust = furred(0xc4582b), dark = furred(0x3a211b), cream = furred(0xfff4e4);
  const look = animal({ fur: 0xc4582b, pale: 0xfff6ea, ears: "round", inner: 0xfff1df, muzzle: 0.23, nose: 0x1b0f0c, eye: 0.074, wide: 1.16 });
  for (const side of [-1, 1]) {
    const brow = mesh(new THREE.SphereGeometry(0.085, 14, 10), cream, side * 0.22, 0.23, 0.375); brow.scale.set(1.15, 0.62, 0.5);
    const cheek = mesh(new THREE.SphereGeometry(0.16, 16, 12), cream, side * 0.39, -0.12, 0.2); cheek.scale.set(0.8, 0.82, 0.75);
    const tear = mesh(new THREE.SphereGeometry(0.07, 12, 10), rust, side * 0.255, -0.1, 0.375); tear.scale.set(0.62, 1.25, 0.6);
    look.head.add(brow, cheek, tear);
  }
  const mouth = new Mouth(look.head, [0, -0.235, 0.55], 0.085);
  const face = group(look.group);
  face.scale.setScalar(0.54);
  face.position.set(-0.24, 0.02, 0.1);
  const UP = [0, 0.66, 0.2] as const, DOWN = [-0.04, 0.5, 0.3] as const;
  look.group.position.set(...UP);

  const body = mesh(new THREE.SphereGeometry(0.3, 26, 18), rust, 0.14, 0.25, -0.02);
  body.scale.set(1.32, 0.76, 0.95);
  const haunch = mesh(new THREE.SphereGeometry(0.2, 22, 16), rust, 0.42, 0.22, 0.1);
  haunch.scale.set(1, 0.98, 1.05);
  const chest = mesh(new THREE.SphereGeometry(0.17, 18, 14), dark, -0.14, 0.17, 0.14);
  const paws = [-0.42, -0.1].map(x => { const paw = mesh(new THREE.SphereGeometry(0.085, 16, 12), dark, x, 0.1, 0.37); paw.scale.set(1, 0.74, 1.35); return paw; });
  const hind = mesh(new THREE.CapsuleGeometry(0.062, 0.14, 6, 14), dark, 0.36, 0.03, 0.37);
  hind.rotation.set(-0.35, 0, 0.12);
  const stops: Array<[number, number]> = [];
  for (let i = 0; i <= 12; i += 1) stops.push([i / 13, i === 12 ? 0x2c1813 : i % 2 ? 0xf0b077 : 0xb84e24]);
  stops.push([1, 0x2c1813]);
  const tail = new Tendril(real(mapped(std(0xffffff, 0, 0.82), along(stops, 0.45)), { fur: {} }), 0.86, brush(0.108, 0.8), 22, 14);
  const held = group(tail.mesh);
  held.position.set(0.5, 0.2, 0.35);
  held.rotation.set(-0.42, 0, -2.75);
  tail.pose(-0.25, 0.08, 0.6);

  young?.({ look, face, tail, ringed: stops, paws });

  const shoot = std(0x8fbf4a, 0, 0.5), joint = std(0x5f8f2f, 0, 0.6);
  const bamboo = named("life-bamboo", group(mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.34, 10), shoot), ...[-0.1, 0.02, 0.12].map(y => mesh(new THREE.TorusGeometry(0.0215, 0.005, 6, 14), joint, 0, y, 0))));
  for (const j of bamboo.children.slice(1)) j.rotation.x = Math.PI / 2;
  for (const [y, a] of [[0.14, 0.9], [0.17, -0.7], [0.1, -1.3]] as const) { const leaf = mesh(new THREE.SphereGeometry(0.06, 10, 8), joint, Math.sin(a) * 0.055, y + 0.03, 0); leaf.scale.set(0.2, 1, 0.08); leaf.rotation.z = -a; bamboo.add(leaf); }

  return grows(alive(group(body, haunch, chest, ...paws, hind, held, face), piece => {
    piece.bring(face, bamboo);
    const snore = new Snore(piece, face, [0.42, 0.75, 0.35], 0.2);
    const wag = new Spring(-0.25, 0.9, 0.35);
    return f => {
      drowse(f, look, mouth, 3, UP, DOWN, 0.2);
      const breath = Math.sin(f.t * mix(1.3, 2.1, f.awake)) * 0.03;
      piece.size(body, 1 + breath * 0.3, 1 + breath, 1 + breath * 0.6);
      piece.size(haunch, 1, 1 + breath * 0.5, 1);
      snore.update(f);
      // A shoot of bamboo, eaten from the top down with both paws.
      const meal = f.act(1, 12, 5.5);
      const eats = meal >= 0 && f.awake > 0.5 ? hold(meal, 0.12) : 0;
      bamboo.visible = eats > 0.02;
      const chew = Math.sin(f.t * 15) * eats;
      bamboo.position.set(-0.02, 0.2 + eats * 0.1 + meal * 0.16, 0.86);
      bamboo.rotation.set(0.5, 0, 0.5 + chew * 0.05);
      bamboo.scale.setScalar(Math.max(0.01, eats) * 1.5);
      if (eats) { look.head.rotation.x += 0.12 + chew * 0.05; mouth.set(0.25 + chew * 0.25); }
      paws.forEach((paw, i) => {
        piece.move(paw, (i ? -0.09 : 0.1) * eats, eats * 0.16 + Math.max(0, Math.sin(f.t * 9 + i * 3)) * f.joy * 0.1, eats * 0.16);
      });
      // Its tail has a mind of its own.
      const bend = wag.to(-0.25 + Math.sin(f.c * 0.8) * 0.28 * (0.3 + f.awake) + f.joy * Math.sin(f.t * 11) * 0.5, f.dt);
      tail.pose(bend, 0.08 + f.awake * 0.07 + f.joy * 0.15, f.t * (1 + f.awake * 1.4), 0.05, 1, Math.sin(f.c * 0.53) * 0.6 * f.awake);
      piece.turn(hind, Math.sin(f.c * 1.1) * 0.12 * f.awake, 0, 0);
    };
  }), {
    keep(stage) {
      look.head.add(put(sprout(), 0.34, 0.4, 0.16, 0.72, 0.2, 0, -0.5));
      if (stage > 1) face.add(put(wreath(0.46, [0xffffff, 0xff9fb8, 0xffd25a], 0.2, 11), 0, 0.28, 0.14, 1, 0.5));
    },
  });
}

const rainbow = new THREE.Color();

/* 變色龍: it takes the colours of whatever else she has on. */
export function buildChameleon(young?: Young<{ head: THREE.Group; turrets: THREE.Group[]; tail: Tendril; tailRoot: THREE.Group; crest: THREE.Mesh[] }>): THREE.Object3D {
  const N = 96;
  const data = new Uint8Array(N * 4);
  const coat = new THREE.DataTexture(data, 1, N);
  coat.colorSpace = THREE.SRGBColorSpace;
  coat.magFilter = coat.minFilter = THREE.LinearFilter;
  // Fine granular scales over its colours (realism/).
  const skin = real(phys(0xffffff, { map: coat, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }), { skin: { kind: "scales", scale: 0.045, depth: 1.1 } });
  const from = new THREE.Color(0x58b34c), to = new THREE.Color(0x58b34c), ink = new THREE.Color();
  /** Nose to tail, 0..1: the new colour runs along it as a wave; `glee` is a rainbow. */
  const paint = (front: number, glee: number, t: number, pale: number) => {
    for (let i = 0; i < N; i += 1) {
      const s = i / (N - 1);
      ink.copy(from).lerp(to, smooth((front * 1.5 - s) / 0.28));
      if (glee > 0.01) ink.lerp(rainbow.setHSL((((s * 1.4 - t * 0.9) % 1) + 1) % 1, 0.85, 0.56), glee);
      if (pale > 0) ink.lerp(rainbow.set(0xdfe6c9), pale * 0.45);
      // Its own bands stay whatever it is wearing.
      const band = 0.74 + 0.26 * smooth(0.5 + 0.5 * Math.sin(s * 66) * 1.6);
      ink.convertLinearToSRGB();
      data[i * 4] = ink.r * 255 * band; data[i * 4 + 1] = ink.g * 255 * band; data[i * 4 + 2] = ink.b * 255 * band; data[i * 4 + 3] = 255;
    }
    coat.needsUpdate = true;
  };
  paint(1, 0, 0, 0);
  /** Lays a solid's uv along the animal. */
  const lay = (geometry: THREE.BufferGeometry, s0: number, s1: number) => {
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5, mix(s0, s1, uv.getY(i)));
    return geometry;
  };
  const lying = (r: number, s0: number, s1: number) => { const g = lay(new THREE.SphereGeometry(r, 26, 22), s1, s0); g.rotateZ(Math.PI / 2); return g; };
  const body = mesh(lying(0.2, 0.24, 0.5), skin, 0.02, 0.33, 0);
  body.scale.set(1.55, 1, 0.72);
  const skull = mesh(lying(0.135, 0.06, 0.2), skin);
  skull.scale.set(1.25, 1, 0.86);
  const snout = mesh(lying(0.085, 0.01, 0.1), skin, -0.15, -0.035, 0);
  snout.scale.set(1.35, 0.8, 0.85);
  const casque = mesh(lay(new THREE.ConeGeometry(0.1, 0.22, 18), 0.16, 0.2), skin, 0.1, 0.11, 0);
  casque.scale.z = 0.42; casque.rotation.z = -0.75;
  const smile = mesh(new THREE.TorusGeometry(0.15, 0.006, 6, 20, 0.95), std(0x2d3a22, 0, 0.6), -0.08, 0.075, 0.075);
  smile.rotation.z = -2.35;
  const head = group(skull, snout, casque, smile);
  head.position.set(-0.35, 0.39, 0);
  const turrets = [1, -1].map(side => {
    const t = group(
      mesh(lay(new THREE.SphereGeometry(0.07, 20, 16), 0.1, 0.13), skin),
      mesh(lay(new THREE.ConeGeometry(0.05, 0.05, 16), 0.1, 0.12), skin, 0, 0, 0.062),
      mesh(new THREE.SphereGeometry(0.03, 14, 10), phys(0xf6c64a, { roughness: 0.1, clearcoat: 1 }), 0, 0, 0.07),
      mesh(new THREE.SphereGeometry(0.019, 12, 8), std(0x07080a, 0.1, 0.08), 0, 0, 0.087),
    );
    t.children[1].rotation.x = Math.PI / 2;
    const socket = group(t);
    socket.position.set(-0.03, 0.045, side * 0.085);
    socket.rotation.y = side > 0 ? -0.25 : Math.PI + 0.25;
    head.add(socket);
    return t;
  });
  const crest = Array.from({ length: 10 }, (_, i) => {
    const x = -0.2 + i * 0.048;
    const spike = mesh(lay(new THREE.ConeGeometry(0.02, 0.05, 8), 0.25 + i * 0.025, 0.26 + i * 0.025), skin, x, 0.33 + Math.sqrt(Math.max(0, 1 - ((x - 0.02) / 0.31) ** 2)) * 0.2 + 0.012, 0);
    spike.scale.z = 0.5;
    return spike;
  });
  const legs = ([[-0.17, 1], [0.17, 1], [-0.17, -1], [0.17, -1]] as const).map(([x, side]) => {
    const thigh = mesh(lay(new THREE.CapsuleGeometry(0.038, 0.1, 5, 12), x < 0 ? 0.28 : 0.46, x < 0 ? 0.31 : 0.49), skin, 0, -0.05, side * 0.03);
    thigh.rotation.x = side * -0.5;
    const foot = mesh(lay(new THREE.SphereGeometry(0.045, 12, 10), 0.33, 0.35), skin, 0, -0.145, side * 0.085);
    foot.scale.set(1.25, 0.75, 1);
    const toes = mesh(lay(new THREE.SphereGeometry(0.03, 10, 8), 0.33, 0.35), skin, -0.05, -0.155, side * 0.095);
    const leg = group(thigh, foot, toes);
    leg.position.set(x, 0.27, side * 0.08);
    return leg;
  });
  const tail = new Tendril(skin, 1.0, t => 0.07 * (1 - t) ** 0.8 + 0.012, 34, 12);
  lay(tail.mesh.geometry, 0.48, 1);
  const root = group(tail.mesh);
  root.position.set(0.26, 0.34, 0);
  root.rotation.z = -Math.PI / 2 + 0.1;
  const coil = (k: number, t: number) => tail.pose(-0.9 * k, 0.02, t, 0.02, 1, -7.4 * k);
  coil(1, 0);
  young?.({ head, turrets, tail, tailRoot: root, crest });
  // A twig to hold: it would not like to slip.
  const bark = std(0x7a5a3a, 0, 0.85);
  const twig = rod([[-0.62, 0.09, 0.02], [-0.3, 0.115, 0.03], [0.1, 0.1, 0.02], [0.48, 0.12, 0.03]], 0.028, bark);
  const buds = [[-0.56, 0.13, 0.5], [0.43, 0.15, -0.6]].map(([x, y, a]) => { const leaf = mesh(new THREE.SphereGeometry(0.07, 12, 10), phys(0x7cc35a, { roughness: 0.5 }), x, y + 0.04, 0.04); leaf.scale.set(0.35, 1, 0.12); leaf.rotation.z = a; return leaf; });

  const clamp = tubeClamp(std(0x8a6a45, 0.1, 0.7), 0.02);
  return grows(alive(group(clamp, twig, ...buds, body, ...crest, head, ...legs, root), piece => {
    const tongue = new Tendril(phys(0xf07a86, { roughness: 0.25, clearcoat: 0.8 }), 1, t => (t > 0.9 ? 0.03 : 0.013), 10, 8);
    const lash = piece.bring(head, group(tongue.mesh));
    lash.position.set(-0.22, -0.05, 0);
    const moth = insect("moth");
    const prey = piece.bring(head, group(moth.group));
    const sparkle = new Motes(piece, head, 8, new THREE.OctahedronGeometry(0.014, 0), std(0xfff0b0, 0, 0.4, { emissive: 0xfff0b0, emissiveIntensity: 0.8 }));
    const looks = [0, 1].map(() => ({ x: 0, y: 0 }));
    const aim = { x: 0, y: 0 };
    const PALETTE = [0x58b34c, 0x2fa8a0, 0xe8a23c, 0x7c6ad6, 0xe2685a, 0x3d8fd1].map(c => new THREE.Color(c));
    const gulp = new Spring(0, 3, 0.35);
    let front = 1.6, next = 0, wait = 1.5, painted = -1;
    piece.whenStill(() => { from.set(0x58b34c); to.set(0x58b34c); front = 1.6; paint(1, 0, 0, 0); });
    return f => {
      // Every few seconds it looks at what else she wears, and thinks: yes.
      wait -= f.dt * (0.25 + f.awake);
      if (wait < 0 && front >= 1.2) {
        from.copy(to);
        const pool = f.tones.length ? f.tones : PALETTE;
        next += 1;
        to.copy(pool[next % pool.length]);
        // A skin cannot be black or white: it would be a hole or a lamp.
        const hsl = { h: 0, s: 0, l: 0 };
        to.getHSL(hsl);
        to.setHSL(hsl.h, Math.max(0.34, hsl.s), Math.min(0.62, Math.max(0.3, hsl.l)));
        front = 0; wait = 5.5;
      }
      front = Math.min(1.6, front + f.dt * 0.8);
      const now = front + f.joy * 10 + (1 - f.awake) * 0.1;
      if (front < 1.6 || f.joy > 0.005 || Math.abs(now - painted) > 0.004) { painted = now; paint(front, Math.min(1, f.joy * 1.6), f.t, 1 - smooth(f.awake * 2)); }

      const hunt = f.awake > 0.6 ? f.act(3, 9, 3.4) : -1;
      const px = -0.62, py = 0.12;
      let reach = 0;
      prey.visible = hunt >= 0 && hunt < 0.86;
      if (hunt >= 0) {
        const come = smooth(hunt / 0.5);
        const out = clamp01((hunt - 0.66) / 0.05), back = clamp01((hunt - 0.73) / 0.11);
        reach = out * (1 - back);
        let x = mix(-1.0, px, come) + Math.sin(f.t * 5) * 0.04, y = mix(0.62, py, come) + Math.sin(f.t * 7) * 0.03;
        if (hunt > 0.72) { x = mix(px, -0.2, back); y = mix(py, -0.04, back); }
        prey.position.set(x, y, 0.05);
        prey.scale.setScalar(0.085 * (1 - smooth((back - 0.8) * 5)) * smooth(hunt * 12));
        prey.rotation.set(0.5, 0.4, 0);
        moth.fly(f, hunt > 0.72 ? 0 : 1);
        if (reach > 0) {
          const dx = px + 0.22, dy = py + 0.05;
          lash.rotation.z = Math.atan2(-dx, dy);
          tongue.pose(0, 0.02, f.t * 30, 0, Math.hypot(dx, dy) * Math.max(0.02, reach));
        }
        if (back > 0.95 && hunt < 0.88) gulp.v = 3.2;
      }
      lash.visible = reach > 0.02;
      const swallow = gulp.to(0, f.dt);
      piece.size(body, 1 - swallow * 0.06, 1 + swallow * 0.2 + Math.sin(f.t * 1.6) * 0.02, 1 + swallow * 0.12);

      // Each eye looks for itself, until there is something to look at.
      turrets.forEach((turret, i) => {
        const side = i ? -1 : 1;
        if (hunt >= 0.15 && hunt < 0.72) { aim.x = -0.9 * side; aim.y = 0.15; }
        else gaze(f, turret.parent!, 11 + i * 7, aim);
        const k = 1 - Math.exp(-f.dt * 10);
        looks[i].x += (aim.x - looks[i].x) * k; looks[i].y += (aim.y - looks[i].y) * k;
        turret.rotation.set(-looks[i].y * 0.7, looks[i].x * 0.8, 0);
        const lid = Math.max(0.12, f.awake * (1 - blink(f, 4 + i * 3)));
        turret.children[2].scale.y = turret.children[3].scale.y = lid;
      });
      piece.turn(head, 0, 0, (1 - f.awake) * 0.25 + Math.sin(f.c * 0.7) * 0.05 - (hunt > 0.5 && hunt < 0.72 ? 0.08 : 0));
      // It sways, as a leaf would: nobody is fooled.
      const sway = Math.sin(f.t * 2.2) * 0.03 * f.awake;
      for (const part of [body, root, head, ...crest]) piece.move(part, sway, Math.abs(sway) * 0.2, 0);
      legs.forEach((leg, i) => piece.turn(leg, 0, 0, sway * 4 + Math.sin(f.c * 1.4 + i * 1.6) * 0.12 * f.awake));
      coil(0.86 + Math.sin(f.c * 0.6) * 0.14 - f.joy * 0.35, f.t);
      sparkle.show(f.joy > 0.02);
      for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU, r = 0.2 + (1 - f.joy) * 0.35; sparkle.set(i, 0.3 + Math.cos(a) * r, 0.05 + Math.sin(a) * r, 0.2, f.joy, f.t * 3, i); }
    };
  }), {
    fixed: [clamp],
    keep(stage) {
      head.add(put(leafOf(0x7cc35a), 0.07, 0.15, 0, 0.3, 0, Math.PI / 2, -1.1), put(leafOf(0x5dab4e), 0.02, 0.145, 0, 0.24, 0, Math.PI / 2, 0.7));
      if (stage > 1) twig.parent!.add(put(flower(0xffa3c2), -0.5, 0.155, 0.06, 0.2), put(flower(0xffffff), -0.6, 0.12, 0.08, 0.15), put(flower(0xffa3c2), 0.46, 0.17, 0.06, 0.18, 0, 0.3));
    },
  });
}

/* 寄居蟹: her hat is its house. Startled, nobody is home. */
export function buildHermitCrab(young?: Young<{ shell: THREE.Group; tip: THREE.Vector3; guest: THREE.Group; stalks: THREE.Object3D[] }>): THREE.Object3D {
  const stops: Array<[number, number]> = [];
  for (let i = 0; i <= 22; i += 1) stops.push([i / 22, i % 2 ? 0xc8613a : 0xf7dcb8]);
  // Growth lines laid down ring by ring (realism/).
  const nacre = real(mapped(phys(0xffffff, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 }), along(stops, 0.4)), { skin: { kind: "shell", flow: [0, 1, 0] } });
  // A turban: each turn sits on the last, narrower, up to a point.
  const points: THREE.Vector3[] = [];
  const girth = (t: number) => 0.17 * (1 - t) ** 0.95 + 0.008;
  for (let i = 0; i <= 120; i += 1) {
    const t = i / 120, a = 1.15 + t * TAU * 3.4, r = 0.165 * (1 - t) ** 1.02;
    points.push(new THREE.Vector3(Math.sin(a) * r, 0.5 * t ** 0.82, Math.cos(a) * r));
  }
  const whorl = mesh(taperedTube(new THREE.CatmullRomCurve3(points), girth, 170, 20), nacre);
  stripeAlong(whorl.geometry);
  // Filled in behind, so no turn shows a gap.
  const heart = mesh(new THREE.ConeGeometry(0.085, 0.36, 16), phys(0xf7dcb8, { roughness: 0.3 }), -0.02, 0.2, -0.04);
  const mouth = points[0], next = points[2];
  const doorway = group(
    mesh(new THREE.CircleGeometry(0.15, 28), std(0x3a1c18, 0, 0.8), 0, 0, 0.004),
    mesh(new THREE.TorusGeometry(0.162, 0.026, 10, 32), phys(0xffd9c4, { roughness: 0.2, clearcoat: 1 })),
  );
  doorway.position.copy(mouth);
  doorway.lookAt(mouth.clone().multiplyScalar(2).sub(next));
  const coral = phys(0xf2707a, { roughness: 0.4, clearcoat: 0.4 });
  const anemone = group(mesh(new THREE.CylinderGeometry(0.04, 0.056, 0.07, 16), coral), mesh(new THREE.SphereGeometry(0.04, 14, 8), phys(0xffb3b0, { roughness: 0.5 }), 0, 0.03, 0));
  anemone.children[1].scale.y = 0.4;
  const fronds = Array.from({ length: 10 }, (_, i) => { const one = new Tendril(coral, 0.105, t => 0.011 * (1 - t * 0.25), 5, 6); const a = (i / 10) * TAU; one.mesh.position.set(Math.cos(a) * 0.033, 0.03, Math.sin(a) * 0.033); one.mesh.rotation.y = -a; one.pose(0.5, 0.1, i); anemone.add(one.mesh); return one; });
  anemone.position.set(-0.2, 0.235, 0.12); anemone.rotation.set(0.35, 0, 0.85);
  const shell = group(whorl, heart, doorway, anemone);
  shell.rotation.set(-0.16, 0.06, 0.12);
  shell.position.y = 0.17;
  const house = group(shell);
  house.position.set(-0.07, 0.06, -0.06);
  const one = crab(0xef6a3c);
  const guest = group(one.group);
  guest.scale.setScalar(0.56);
  guest.position.set(0.08, 0.0, 0.34);
  const all = group(house, guest);
  all.scale.setScalar(1.12);
  const stalks: THREE.Object3D[] = [];
  one.group.traverse(part => { if (part.name === "eye-stalk") stalks.push(part); });
  young?.({ shell, tip: points[points.length - 1], guest, stalks });

  return grows(alive(group(all), piece => {
    const out = new Spring(1, 1.6, 0.6);
    const drop = new Spring(0, 2.4, 0.3);
    const bubbles = new Motes(piece, all, 10, new THREE.SphereGeometry(0.02, 12, 9), phys(0xe6f8ff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.6 }));
    const dust = new Puffs(piece, all, 4, 0xe9dcc6, 0.2);
    let hidden = 0, was = false, x = 0, goal = 0, wait = 3;
    return f => {
      if (f.joy > 0.6 && !was) { hidden = 2.1; drop.v = -1.6; }
      was = f.joy > 0.3;
      hidden = Math.max(0, hidden - f.dt);
      // In at once, and out again an eye at a time.
      const k = clamp01(out.to(hidden > 0.9 ? 0 : hidden > 0 ? 0.4 : mix(0.45, 1, f.awake), f.dt));
      // Gone to look at another house: this one is empty.
      const home = Math.max(0.001, 1 - f.away);
      piece.size(guest, mix(0.42, 1, k) * home, mix(0.4, 1, k) * home, mix(0.5, 1, k) * home);
      wait -= f.dt * f.awake;
      if (wait < 0) { goal = (hash(f.t) - 0.5) * 0.36; wait = 2.6 + hash(f.t + 1) * 3; }
      const step = k > 0.8 ? Math.sign(goal - x) * Math.min(Math.abs(goal - x), f.dt * 0.12) : 0;
      x += step;
      const walking = Math.abs(step) > 1e-5 ? 1 : 0;
      one.live(f, 6, clamp01(k * 1.4) * (f.awake > 0.2 ? 1 : 0.3), walking);
      piece.move(guest, 0, (1 - k) * 0.1 + Math.abs(Math.sin(f.t * 8)) * 0.01 * walking, -(1 - k) * 0.24);
      const fall = drop.to(0, f.dt);
      piece.move(all, x, 0, 0);
      piece.move(house, 0, (k - 1) * 0.035 + fall * 0.05, 0);
      // The house rides on its back: it rocks at every step.
      piece.turn(house, 0, 0, Math.sin(f.t * 8) * 0.05 * walking + fall * 0.5 + Math.sin(f.c * 0.7) * 0.02);
      fronds.forEach((frond, i) => frond.pose(0.35 + Math.sin(f.t * 1.3 + i) * 0.3 + (1 - k) * 0.5, 0.35, f.t * 2 + i * 0.8, 0.2, 0.75 + k * 0.25));
      bubbles.show();
      for (let i = 0; i < 10; i += 1) { const u = (f.t * 0.35 + i / 10) % 1; bubbles.set(i, 0.04 + Math.sin(u * 9 + i) * 0.04 + (hash(i) - 0.5) * 0.1, 0.17 + u * 0.3, 0.42, bump(u) * (0.4 + hash(i + 2) * 0.7) * f.awake * k); }
      for (let i = 0; i < 4; i += 1) dust.set(i, hidden > 1.5 ? (2.1 - hidden) / 0.6 : -1, (i - 1.5) * 0.2, 0.05, 0.3, 0.45, 1.4);
    };
  }), {
    keep(stage) {
      shell.add(put(pennant(0x2f7fd6), 0.02, 0.46, 0, 0.26, 0, 0.3, -0.12));
      if (stage > 1) shell.add(put(porthole(), 0.14, 0.21, 0.11, 0.1, -0.15, 0.85), put(chimney(), -0.1, 0.33, -0.02, 0.17, 0, 0, 0.3));
    },
  });
}

// -------------------------------------------------------------------- neck

/* 狐狸圍巾: it was cold, and so were you. */
function buildFoxScarf(): NeckPiece {
  const RUST = 0xdb6a28;
  const sock = fox(0x2d1b16, 0.45);
  const wrap = clothBand(fox(RUST), 0.34, 0.1);
  wrap.rotation.z = 0.5;
  const back = clothBand(fox(0xc4581f), 0.17, 0.2);
  back.position.z = -0.06;
  // Sculpted, all forehead and eyes (souls/foxShape.ts): the same fox its later forms are (forms/fox.ts).
  const { look, mouth: lips } = foxHeadShape({
    coat: { fur: RUST, pale: 0xfff6ec, sock: 0x2d1b16 }, grown: 0, ears: 0.4, tips: 0x2d1b16, ruff: 0.3, whiskers: 0.8,
    eyes: { size: 0.128, iris: 0xa65c18, deep: 0x3a1806, pupil: [0.6, 0.62], lid: 0, slant: 0, lit: 0.42 },
  });
  const mouth = new Mouth(look.head, lips, 0.062);
  const face = group(look.group);
  face.scale.setScalar(0.5);
  face.position.set(-0.1, 0.0, 0.1);
  const UP = [0, 0.16, 0.3] as const, DOWN = [0.06, -0.06, 0.34] as const;
  look.group.position.set(...UP);
  const paws = [-0.23, 0.03].map(x => {
    const foot = foxFoot(sock, 0.07, null);
    foot.position.set(0, -0.165, 0.028);
    const paw = group(tube(sock, [[0, 0.01, 0], [0, -0.08, 0.004], [0, -0.14, 0.012]], [0.056, 0.05, 0.055], 6), foot);
    paw.position.set(x, -0.06, 0.1);
    paw.rotation.x = -0.15;
    return paw;
  });
  const tail = new Tendril(real(coatMaterial(mapped(std(0xffffff, 0, 0.82), along([[0, 0xc9581c], [0.6, RUST], [0.72, 0xfff5e8], [1, 0xfffdf8]]))), { fur: { fine: true, long: 1.5 } }), 0.82, brush(0.125, 0.72), 18, 8);
  const held = group(tail.mesh);
  held.position.set(0.19, 0.02, 0.1);
  held.rotation.z = Math.PI - 0.12;
  tail.pose(-0.35, 0.06, 0.4);
  const front = finerSkin(group(held, ...paws, face));
  grows(alive(front, piece => {
    const snore = new Snore(piece, face, [0.45, 0.4, 0.5], 0.2);
    const wag = new Spring(-0.35, 1, 0.35);
    const flakes = new Motes(piece, face, 6, new THREE.OctahedronGeometry(0.028, 0), phys(0xffffff, { roughness: 0.5 }));
    return f => {
      drowse(f, look, mouth, 5, UP, DOWN, -0.28);
      snore.update(f);
      // In the cold it draws its tail in over its nose and stays there.
      const cold = f.world.snow * (1 - f.joy);
      const bend = wag.to(-0.35 - cold * 1.5 + Math.sin(f.c * 0.9) * 0.35 * (0.25 + f.awake) + f.joy * Math.sin(f.t * 13) * 0.7, f.dt);
      tail.pose(bend, 0.07 + f.awake * 0.08 + f.joy * 0.12, f.t * (1 + f.awake * 1.6), 0.08, 1, -cold * 0.9 + Math.sin(f.c * 0.47) * 0.5 * f.awake);
      const knead = f.act(2, 9, 3);
      paws.forEach((paw, i) => {
        // It kneads, as the contented do.
        const press = knead >= 0 ? Math.max(0, Math.sin(f.t * 5 + i * Math.PI)) * hold(knead, 0.2) * f.awake : 0;
        piece.turn(paw, press * 0.55 + f.joy * Math.sin(f.t * 12 + i * 3) * 0.3, 0, Math.sin(f.c * 0.7 + i) * 0.06);
        piece.move(paw, 0, press * 0.04, 0);
      });
      // A sniff: something she is eating, or only the air.
      const sniff = f.act(4, 7, 1.4);
      if (sniff >= 0) look.head.rotation.x -= bump(sniff) * 0.25 * f.awake + Math.sin(f.t * 24) * 0.02 * f.awake;
      const breath = 1 + Math.sin(f.t * 1.5) * 0.012;
      piece.size(face, breath);
      flakes.show(f.world.snow > 0.1);
      for (let i = 0; i < 6; i += 1) { const u = (f.t * 0.22 + i / 6) % 1; flakes.set(i, (hash(i) - 0.5) * 0.8, 0.85 - u * 0.5, 0.35, u < 0.85 ? f.world.snow : 0, u * 4, i); }
    };
  }), {
    keep(stage) {
      look.head.add(put(bell(), 0, -0.5, 0.34, 0.62));
      if (stage < 2) return;
      // An old fox grows another tail, and then another.
      const more = [-0.52, 0.46].map((turn, i) => {
        const one = new Tendril(tail.mesh.material as THREE.Material, 0.72 - i * 0.04, brush(0.112, 0.72), 14, 12);
        const root = group(one.mesh);
        root.position.set(0.19, 0.02, 0.05 - i * 0.02);
        root.rotation.z = held.rotation.z + turn;
        one.pose(-0.2, 0.06, i + 1);
        front.add(root);
        return one;
      });
      return f => more.forEach((one, i) => {
        one.pose(-0.2 + Math.sin(f.c * 0.9 - 0.5 - i * 0.6) * 0.3 * (0.25 + f.awake) + f.joy * Math.sin(f.t * 13 - 0.8 - i) * 0.5,
          0.07 + f.awake * 0.07 + f.joy * 0.1, f.t * (1 + f.awake * 1.4) + i + 1, 0.06);
      });
    },
  });
  return { band: group(wrap, back), front, alive: true };
}

// --------------------------------------------------------------- necklaces

/* 金魚玻璃球: the water stays level whatever she does. It is most put out about that. */
export function buildGoldfishBowl(young?: Young<{ swimmer: THREE.Group; fish: THREE.Group; pendant: THREE.Group }>): THREE.Object3D {
  const gold = brass();
  const R = 0.185, LEVEL = 0.06;
  const pendant = group();
  pendant.position.set(0, -0.35, 0.12);
  const glass = mesh(new THREE.SphereGeometry(R, 40, 28), phys(0xf2fbff, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 1.4 }));
  glass.renderOrder = 3;
  const inner = R * 0.945;
  const sea = phys(0x3aa9de, { roughness: 0.03, clearcoat: 0.6, transparent: true, opacity: 0.24, depthWrite: false });
  const bodyOfWater = mesh(new THREE.SphereGeometry(inner, 36, 18, 0, TAU, Math.acos(LEVEL / inner), Math.PI - Math.acos(LEVEL / inner)), sea);
  const face = mesh(new THREE.CircleGeometry(Math.sqrt(inner * inner - LEVEL * LEVEL), 36), phys(0xc9f1ff, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), 0, LEVEL, 0);
  face.rotation.x = -Math.PI / 2;
  bodyOfWater.renderOrder = 1; face.renderOrder = 2;
  const water = group(bodyOfWater, face);
  const stone5 = [0xf1e2c4, 0xd9b98a, 0xffffff, 0xe8907a, 0x9fc2d6].map(c => glaze(c, 0.4));
  const floor = bake(group(...Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, r = Math.sqrt(i / 26) * 0.1; const stone = mesh(new THREE.SphereGeometry(0.015 + hash(i) * 0.009, 8, 6), stone5[i % 5], Math.cos(a) * r, -Math.sqrt(Math.max(0, (inner - 0.016) ** 2 - r * r)) + 0.004, Math.sin(a) * r); stone.scale.y = 0.7; return stone; })));
  const weed = [0, 1, 2].map(i => { const one = new Tendril(phys(0x4fae5a, { roughness: 0.4 }), 0.15 - i * 0.025, t => 0.0085 * (1 - t * 0.7), 10, 5); one.mesh.position.set(-0.075 + i * 0.018, -0.145 + i * 0.004, -0.035 + i * 0.03); one.pose(0.15, 0.3, i); return one; });
  const one = fish({ body: 0xe03c08, belly: 0xffa64a, patch: 0xfff1dc, veil: 1.35, round: 1.18 });
  const swimmer = group(one.group);
  swimmer.scale.setScalar(0.15);
  swimmer.position.set(0.0, -0.035, 0.055);
  swimmer.rotation.y = -0.35;
  const collar = mesh(new THREE.TorusGeometry(0.052, 0.013, 10, 28), gold, 0, R * 0.965, 0); collar.rotation.x = Math.PI / 2;
  const cork = mesh(new THREE.CylinderGeometry(0.046, 0.04, 0.05, 18), std(0xc99a64, 0, 0.9), 0, R + 0.012, 0);
  const bail = mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 22), gold, 0, R + 0.055, 0);
  pendant.add(floor, ...weed.map(w => w.mesh), swimmer, water, glass, collar, cork, bail);
  young?.({ swimmer, fish: one.group, pendant });

  return grows(alive(group(fineChain(gold), pendant), piece => {
    const bubbles = new Motes(piece, pendant, 12, new THREE.SphereGeometry(0.0075, 7, 5), phys(0xf2fcff, { roughness: 0.05, clearcoat: 1 }));
    const drops = new Motes(piece, pendant, 10, new THREE.SphereGeometry(0.009, 7, 5), phys(0xbdeeff, { roughness: 0.05, clearcoat: 1 }));
    const ring = new Ripple(piece, water, 0xffffff, 0.02, 0.13, [0, LEVEL + 0.002, 0], true);
    const crumbs = new Motes(piece, pendant, 4, new THREE.SphereGeometry(0.0055, 6, 5), std(0xb5653a, 0, 0.7));
    const shine = new Glow(piece, pendant, 0xffffff, 0.12, [-0.075, 0.09, 0.15]);
    const tiltX = new Spring(0, 1.6, 0.16), tiltZ = new Spring(0, 1.6, 0.16);
    const up = new THREE.Vector3(), q = new THREE.Quaternion();
    let a = 0, side = 1, leap = -1, was = false, height = -0.035;
    return f => {
      // Level is level: its own frame leans, the water does not, and is late about it.
      pendant.getWorldQuaternion(q).invert();
      up.set(0, 1, 0).applyQuaternion(q);
      const stir = f.joy * Math.sin(f.t * 9) * 0.3;
      water.rotation.set(tiltX.to(Math.atan2(up.z, up.y) + Math.sin(f.t * 1.1) * 0.03, f.dt), 0, tiltZ.to(-Math.atan2(up.x, up.y) + stir + Math.sin(f.t * 0.8) * 0.04, f.dt));
      if (f.joy > 0.6 && !was && leap < 0) leap = 0;
      was = f.joy > 0.3;
      if (leap >= 0) { leap += f.dt / 0.95; if (leap > 1) leap = -1; }
      const meal = f.act(5, 14, 4);
      const speed = mix(0.12, 0.55, f.awake) * (1 + f.joy) * (f.look ? 0.45 : 1) * (meal > 0.2 ? 1.5 : 1);
      a += f.dt * speed * 1.9 * side;
      if (f.act(6, 13, 0.4) >= 0 && hash(Math.floor(f.c)) > 0.6) side = -side;
      // Round and round; to the glass, to look at you, if you come near.
      const near = f.look ? 0.5 : 0;
      const r = 0.072;
      const x = Math.sin(a) * r, z = mix(Math.cos(a) * r, 0.07, near) + 0.004;
      const want = meal > 0.15 && meal < 0.8 ? 0.015 : -0.045 + wander(f.c * 0.5, 3) * 0.035;
      height += (want - height) * (1 - Math.exp(-f.dt * 2));
      const jump = leap >= 0 ? Math.sin(leap * Math.PI) : 0;
      swimmer.position.set(x * (1 - jump * 0.6), height + jump * 0.15, z * (1 - jump * 0.6));
      swimmer.rotation.set(0, mix(a + (side > 0 ? 0 : Math.PI), -0.5, near), leap >= 0 ? Math.cos(leap * Math.PI) * 1.1 * 0.8 : Math.sin(f.c * 0.8) * 0.1);
      one.swim(f, 2, speed, f.awake > 0.15 ? 1 : 0.55);
      weed.forEach((w, i) => w.pose(0.12 + Math.sin(f.t * 0.7 + i) * 0.15 + water.rotation.z * 0.8, 0.35, f.t * 1.4 + i, 0.2));
      bubbles.show();
      for (let i = 0; i < 12; i += 1) { const u = (f.t * 0.42 + i / 12) % 1; const y = mix(i % 3 ? swimmer.position.y : -0.15, LEVEL, u); bubbles.set(i, (i % 3 ? swimmer.position.x * 0.8 : -0.05) + Math.sin(u * 10 + i) * 0.009, y, (i % 3 ? swimmer.position.z * 0.8 : 0.03), bump(u) * (0.45 + hash(i) * 0.7) * (i % 2 || f.awake > 0.5 ? 1 : 0)); }
      const splash = leap >= 0 ? (leap < 0.4 ? leap / 0.4 : leap > 0.82 ? (leap - 0.82) / 0.18 : -1) : -1;
      drops.show(splash >= 0);
      for (let i = 0; i < 10; i += 1) { const b = hash(i) * TAU; drops.set(i, swimmer.position.x + Math.cos(b) * splash * 0.05, LEVEL + Math.sin(splash * Math.PI) * (0.04 + hash(i + 2) * 0.05), swimmer.position.z + Math.sin(b) * splash * 0.04, bump(splash) * (0.5 + hash(i + 4) * 0.6)); }
      ring.mesh.position.x = swimmer.position.x; ring.mesh.position.z = swimmer.position.z;
      ring.set(splash >= 0 ? splash : (f.t * 0.4) % 1, splash >= 0 ? 0.9 : 0.35);
      crumbs.show(meal >= 0 && meal < 0.75);
      for (let i = 0; i < 4; i += 1) { const u = clamp01(meal * 1.6 - i * 0.12); crumbs.set(i, swimmer.position.x * 0.5 + (i - 1.5) * 0.02, mix(0.15, LEVEL, smooth(u * 2)) - Math.max(0, u - 0.5) * 0.05, 0.06, u > 0 && u < 0.9 ? 1 : 0); }
      shine.set(0.55 + Math.sin(f.t * 0.9) * 0.1);
    };
  }), {
    size: [pendant], hung: R + 0.055,
    keep(stage) {
      pendant.add(put(toadstool(), 0.07, -0.15, 0.035, 0.085), put(pearls(0.052, 10, 0.0085), 0, R * 0.9, 0));
      if (stage < 2) return;
      const young = fish({ body: 0xffc24a, belly: 0xfff1cf, patch: 0xffffff, veil: 1.2, round: 1.2 });
      const small = put(group(young.group), -0.07, -0.015, 0.07, 0.078, 0, -0.35);
      pendant.add(small);
      return f => {
        // Wherever the big one has just been.
        const k = 1 - Math.exp(-f.dt * 1.7);
        small.position.x += (swimmer.position.x * 0.75 - 0.02 - small.position.x) * k;
        small.position.y += (Math.min(0.02, swimmer.position.y + 0.035) - small.position.y) * k;
        small.position.z += (swimmer.position.z * 0.8 + 0.012 - small.position.z) * k;
        small.rotation.y += Math.atan2(Math.sin(swimmer.rotation.y - small.rotation.y), Math.cos(swimmer.rotation.y - small.rotation.y)) * k;
        young.swim(f, 5, 0.7, 1);
      };
    },
  });
}

// ---------------------------------------------------------------- earrings

/* 水母: it goes nowhere in particular, beautifully. */
export function buildJellyfish(young?: Young<{ dome: THREE.Group; frill: THREE.Mesh; threads: Tendril[]; arms: Tendril[] }>): THREE.Object3D {
  const silver = std(0xdfe6ee, 0.9, 0.2);
  const bellMat = phys(0xbfe6ff, { roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.5, iridescence: 1, iridescenceIOR: 1.5, side: THREE.DoubleSide, depthWrite: false, emissive: 0x6fb6ff, emissiveIntensity: 0.22 });
  const heartMat = phys(0xffa9d8, { roughness: 0.2, clearcoat: 0.8, emissive: 0xff7cc4, emissiveIntensity: 0.4 });
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i += 1) { const t = i / 16, a = t * 1.85; profile.push(new THREE.Vector2(Math.max(0.0001, Math.sin(a) * 0.15), Math.cos(a) * 0.13)); }
  const bell = mesh(new THREE.LatheGeometry(profile, 36), bellMat);
  bell.renderOrder = 2;
  const heart = group(...[0, 1, 2, 3].map(i => { const a = (i / 4) * TAU + 0.4; const lobe = mesh(new THREE.TorusGeometry(0.026, 0.0115, 8, 18), heartMat, Math.cos(a) * 0.042, 0.05, Math.sin(a) * 0.042); lobe.rotation.set(Math.PI / 2, 0, 0); return lobe; }));
  const frill = mesh(new THREE.TorusGeometry(0.1435, 0.0075, 8, 48), phys(0xffffff, { roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.8 }), 0, -0.036, 0);
  frill.rotation.x = Math.PI / 2;
  const dome = group(heart, frill, bell);
  const arms = Array.from({ length: 4 }, (_, i) => { const a = (i / 4) * TAU; const one = new Tendril(phys(0xffd3ec, { roughness: 0.25, clearcoat: 0.6, transparent: true, opacity: 0.85 }), 0.36, t => 0.017 * (1 - t * 0.75) * (1 + Math.sin(t * 34) * 0.35), 20, 7); one.mesh.position.set(Math.cos(a) * 0.028, -0.01, Math.sin(a) * 0.028); one.mesh.rotation.set(Math.PI, a, 0); one.pose(0.1, 0.35, i * 1.3); return one; });
  const threads = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + 0.2; const one = new Tendril(phys(0xd6f0ff, { roughness: 0.2, transparent: true, opacity: 0.75 }), 0.42 + (i % 3) * 0.05, () => 0.0035, 14, 4); one.mesh.position.set(Math.cos(a) * 0.134, -0.035, Math.sin(a) * 0.134); one.mesh.rotation.set(Math.PI, a, 0); one.pose(0.1, 0.3, i); return one; });
  const body = group(dome, ...arms.map(a => a.mesh), ...threads.map(t => t.mesh));
  body.position.y = -0.3;
  const line = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 6), silver, 0, -0.11, 0);
  young?.({ dome, frill, threads, arms });

  return grows(alive(group(jumpRing(0.028, 0.009, silver), line, body), piece => {
    const glow = new Glow(piece, dome, 0x8fd0ff, 0.8, [0, 0.02, 0]);
    const spots = new Motes(piece, dome, 18, new THREE.SphereGeometry(0.006, 8, 6), std(0xe8fbff, 0, 0.3, { emissive: 0xbff0ff, emissiveIntensity: 1 }));
    const bubbles = new Motes(piece, body, 8, new THREE.SphereGeometry(0.008, 8, 6), phys(0xeafaff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.7 }));
    const rise = new Spring(0, 0.8, 0.5);
    let phase = 0;
    return f => {
      const rate = mix(0.32, 0.62, f.awake) * (1 + f.joy * 1.6);
      phase += f.dt * rate;
      const k = phase % 1;
      // Squeezed shut in a quarter of it, and open again at leisure.
      const squeeze = k < 0.26 ? smooth(k / 0.26) : 1 - smooth((k - 0.26) / 0.6);
      const lift = rise.to(squeeze * 0.045 + f.joy * 0.06, f.dt);
      piece.move(body, wander(f.c * 0.35, 2) * 0.03, lift - 0.015, wander(f.c * 0.3, 6) * 0.02);
      piece.turn(body, wander(f.c * 0.3, 1) * 0.14, f.c * 0.1, wander(f.c * 0.33, 9) * 0.14);
      const r = 1 - squeeze * 0.24;
      piece.size(dome, r, 1 + squeeze * 0.22, r);
      piece.size(frill, 1 - squeeze * 0.05, 1 - squeeze * 0.05, 1 + Math.sin(f.t * 6) * 0.15);
      piece.size(heart, 1 + Math.sin(f.t * 2.4) * 0.06);
      // What trails hears of it late.
      const lag = k * TAU;
      arms.forEach((arm, i) => arm.pose(0.06 + Math.sin(lag - 1.5) * 0.12, 0.34, f.t * 1.5 + i * 1.5, 0.35, 1 - squeeze * 0.12));
      threads.forEach((one, i) => {
        one.mesh.position.x = Math.cos((i / 10) * TAU + 0.2) * 0.134 * r; one.mesh.position.z = Math.sin((i / 10) * TAU + 0.2) * 0.134 * r;
        one.pose(0.16 - squeeze * 0.5 * Math.cos(lag * 0.5), 0.3, f.t * 1.3 + i * 0.7, 0.4, 1 + squeeze * 0.08);
      });
      // Touched, a light runs down it from the crown.
      const alarm = 1 - f.joy;
      spots.show();
      for (let i = 0; i < 18; i += 1) {
        const ring = Math.floor(i / 6), a = (i / 6) * TAU + ring * 0.5, t = 0.35 + ring * 0.42;
        const on = f.joy > 0.02 ? bump(clamp01((alarm * 2.2 - ring * 0.35) / 0.8)) * 1.7 : 0;
        spots.set(i, Math.cos(a) * Math.sin(t) * 0.151, Math.cos(t) * 0.132, Math.sin(a) * Math.sin(t) * 0.151, 0.45 + 0.4 * Math.sin(f.t * 2 + i) + on);
      }
      /* Brightest at the full moon, as the sea is; never so bright that the
         bell in front of it goes white (2026-12-11, seen close up at night). */
      glow.set(0.1 + f.night * 0.1 + moonLit(f.world.moon) * 0.1 + squeeze * 0.12 + f.joy * 0.35);
      bubbles.show();
      for (let i = 0; i < 8; i += 1) { const u = (f.t * 0.3 + i / 8) % 1; bubbles.set(i, Math.sin(u * 8 + i * 2) * 0.05 + (hash(i) - 0.5) * 0.2, -0.3 + u * 0.55, 0.12, bump(u) * (0.5 + hash(i + 1) * 0.7) * f.awake); }
    };
  }), {
    keep(stage) {
      dome.add(put(pearls(0.128, 12, 0.012), 0, 0.052, 0));
      if (stage < 2) return;
      const young = [-1, 1].map(side => put(tinyJelly(), side * 0.2, -0.02 + side * 0.07, 0.05, side > 0 ? 0.16 : 0.13));
      body.add(...young);
      return f => young.forEach((one, i) => {
        const side = i ? 1 : -1;
        one.position.y = -0.02 + side * 0.07 + Math.sin(f.t * 1.3 + i * 2.4) * 0.025;
        one.position.x = side * (0.2 + Math.sin(f.t * 0.7 + i) * 0.015);
        one.rotation.z = Math.sin(f.t * 0.9 + i * 1.7) * 0.22;
      });
    },
  });
}

/** A wing that is a cloak shut and a sail open: one sheet on three fingers, curled about a shoulder. */
export class Membrane {
  readonly mesh: THREE.Mesh;
  private readonly position: THREE.BufferAttribute;
  /** `skin` and `bones` as sRGB bytes. */
  constructor(private readonly side: number, private readonly width: number, private readonly height: number, private readonly wrap: number, skin: readonly [number, number, number] = [150, 104, 172], bones: readonly [number, number, number] = [66, 44, 84]) {
    const geometry = new THREE.PlaneGeometry(1, 1, 24, 6);
    this.position = geometry.attributes.position as THREE.BufferAttribute;
    this.position.setUsage(THREE.DynamicDrawUsage);
    // Its fingers, dark, running out from the wrist to each point of the hem.
    const W = 96, H = 48, data = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
      const u = x / (W - 1), v = 1 - y / (H - 1);
      let bone = v < 0.07 ? 1 : 0;
      for (const end of [0.36, 0.68, 0.985]) bone = Math.max(bone, 1 - smooth((Math.abs(u - mix(0.3, end, v ** 0.7)) - 0.008) / 0.014));
      const i = (y * W + x) * 4, shade = 1 - v * 0.18;
      for (let c = 0; c < 3; c += 1) data[i + c] = mix(skin[c] * shade, bones[c], bone); data[i + 3] = 255;
    }
    const map = new THREE.DataTexture(data, W, H);
    map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
    this.mesh = new THREE.Mesh(geometry, phys(0xffffff, { map, roughness: 0.55, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
  }
  pose(open: number, flap: number) {
    const { side, width, height, wrap, position } = this;
    for (let i = 0; i <= 24; i += 1) {
      const u = i / 24, s = u * width;
      // Along it: an arc round the body when shut, swept back from the wrist when open.
      const turn = -0.35 + u * 2.5, round = wrap * (side > 0 ? 1.1 : 1) + Math.sin(u * Math.PI * 6) * 0.004;
      const a = 0.12 + flap * (0.35 + u * 0.65);
      const openX = Math.cos(a) * s, openZ = Math.sin(a) * s - Math.sin(u * 3) * 0.02;
      // The hem hangs in scallops between the points; the wrist is the highest of it.
      const hem = Math.abs(Math.sin((u * 3 + 0.06) * Math.PI));
      const top = mix(0.01, u < 0.34 ? Math.sin((u / 0.34) * Math.PI / 2) * 0.085 : 0.085 - (u - 0.34) * 0.17, open);
      const low = mix(-height * (1 - u * 0.12), -height * (1.02 - u * 0.62), open) + hem * mix(0.012, 0.045, open);
      for (let j = 0; j <= 6; j += 1) {
        // A cloak: full at the shoulder, gathered at the feet, one side over the other.
        const full = round * (1.04 - (j / 6) ** 2 * 0.42);
        position.setXYZ(j * 25 + i, side * mix(Math.cos(turn) * full, openX, open), mix(top, low, j / 6), mix(Math.sin(turn) * full, openZ, open));
      }
    }
    position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/* 蝙蝠: up when you are asleep. It does not see what is upside down about it. */
export function buildBat(young?: Young<{ look: Animal; creature: THREE.Group; trunk: THREE.Mesh; wings: Membrane[] }>): THREE.Object3D {
  const iron = std(0x4a4f5c, 0.85, 0.3);
  const fur = furred(0x4b3a55);
  const look = animal({ fur: 0x4b3a55, pale: 0x7c6387, ears: "tuft", inner: 0xd99ab0, muzzle: 0.16, nose: 0x2a1822, iris: 0xffc94d, eye: 0.13 });
  for (const side of [-1, 1]) { const fang = mesh(new THREE.ConeGeometry(0.026, 0.085, 8), phys(0xffffff, { roughness: 0.2 }), side * 0.065, -0.27, 0.5); fang.rotation.x = Math.PI; look.head.add(fang); }
  const face = group(look.group);
  face.scale.setScalar(0.23);
  face.position.set(0, 0.36, 0.02);
  const trunk = mesh(new THREE.SphereGeometry(0.075, 20, 16), fur, 0, 0.2, 0); trunk.scale.set(1, 1.45, 0.95);
  const ruff = mesh(new THREE.SphereGeometry(0.062, 16, 12), furred(0x7c6387), 0, 0.26, 0.035);
  const feet = [-1, 1].map(side => group(mesh(new THREE.CapsuleGeometry(0.011, 0.06, 4, 8), fur, side * 0.026, 0.07, 0), mesh(new THREE.TorusGeometry(0.014, 0.0045, 6, 14, 4), iron, side * 0.026, 0.032, 0)));
  const wings = [-1, 1].map(side => { const wing = new Membrane(side, 0.36, 0.245, 0.092); wing.mesh.position.set(0, 0.29, 0); wing.pose(0, 0); return wing; });
  const creature = group(trunk, ruff, face, ...feet, ...wings.map(w => w.mesh));
  // Built standing: it is the whole of it that is turned over.
  const flip = group(creature);
  flip.rotation.z = Math.PI;
  flip.scale.setScalar(1.12);
  flip.position.y = -0.07;
  const perch = group(jumpRing(0.03, 0.009, iron), mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.15, 10), iron, 0, -0.072, 0));
  perch.children[1].rotation.z = Math.PI / 2;
  young?.({ look, creature, trunk, wings });

  return grows(alive(group(perch, flip), piece => {
    const open = new Spring(0, 1.1, 0.5);
    const calls = [0, 1, 2].map(() => new Ripple(piece, flip, 0xd8c4ff, 0.03, 0.26, [0, 0.36, 0.14]));
    const moonGlow = new Glow(piece, flip, 0xffd27a, 0.14, [0, 0.365, 0.14]);
    const home = new THREE.Vector3();
    return f => {
      // Its day is the night's: between seven and five, or whenever it is dark in here.
      const dark = Math.max(f.night, f.world.hour >= 18.5 || f.world.hour < 5.5 ? 1 : 0);
      const up = clamp01(dark * f.awake + f.joy * 1.2);
      // A jar of lights next door is more than it can resist.
      const trip = dark > 0.5 && f.awake > 0.6 ? f.act(3, f.friend("pal-firefly-jar") ? 7.5 : 11, 5.5) : -1;
      const away = trip >= 0 ? hold(trip, 0.16) : 0;
      const stretch = f.act(5, 6, 2);
      const k = clamp01(open.to(Math.max(away, stretch >= 0 ? hold(stretch, 0.3) * up : 0, f.joy > 0.1 ? Math.min(1, f.joy * 1.6) : 0), f.dt));
      const beat = Math.sin(f.t * (away > 0.1 ? 17 : 6)) * (away > 0.1 ? 0.75 : 0.12) * k;
      wings.forEach((wing, i) => wing.pose(k, beat + (i ? 0.02 : 0)));
      // Off it goes, the right way up, once round and back to the bar.
      const a = trip >= 0 ? trip * TAU : 0;
      home.set(Math.sin(a) * 0.3, Math.sin(a * 2) * 0.1 - 0.06, (1 - Math.cos(a)) * 0.16).multiplyScalar(away);
      // Upright it hangs from nothing, so what was under the bar would stand on it.
      piece.move(flip, home.x, home.y - away * 0.5 + Math.abs(beat) * 0.03 * away, home.z);
      piece.turn(flip, 0, Math.cos(a) * 0.5 * away, Math.sin(f.t * 1.2) * 0.07 * (1 - away) + away * Math.PI);
      // Out to see somebody: there is only the bar.
      piece.size(flip, Math.max(0.001, 1 - f.away));
      look.live(f, 8, Math.max(0, up - 0.1) * 1.1);
      piece.size(trunk, 1 + Math.sin(f.t * 1.4) * 0.03);
      feet.forEach(foot => { foot.visible = away < 0.4; });
      const cry = f.act(7, 5, 1.2);
      calls.forEach((call, i) => call.set(cry >= 0 && up > 0.3 ? clamp01(cry * 1.5 - i * 0.2) || -1 : -1, 0.6));
      moonGlow.set(f.night * up * 0.5);
    };
  }), {
    keep(stage) {
      creature.add(put(bow(0xd8364a), 0, 0.272, 0.1, 0.15));
      if (stage < 2) return;
      const charm = group(mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.07, 5), iron, 0, -0.035, 0), put(moonAndStar(), 0, -0.1, 0, 0.085));
      perch.add(put(charm, 0.066, -0.076, 0.005));
      return f => { charm.rotation.z = Math.sin(f.t * 1.4) * 0.14 + f.joy * Math.sin(f.t * 9) * 0.3; };
    },
  });
}

// --------------------------------------------------------------------- pin

/* 蜂鳥: seventy beats a second to stand perfectly still. */
export function buildHummingbird(young?: Young<{ head: THREE.Group; bill: THREE.Mesh; fan: THREE.Group; bird: THREE.Group; eyes: THREE.Group[] }>): THREE.Object3D {
  const gold = brass();
  // Feathers, each a vane of barbs; the gorget's catch the light (realism/).
  const plumage = { skin: { kind: "feather" as const, flow: [0, -1, -0.3] as const } };
  const green = real(phys(0x1f9a6b, { roughness: 0.25, clearcoat: 0.9, iridescence: 1, iridescenceIOR: 1.8, metalness: 0.25 }), plumage);
  const ruby = real(phys(0xe0245e, { roughness: 0.15, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, metalness: 0.3 }), plumage);
  const white = real(furred(0xf6f5ef), plumage), ink = real(phys(0x101114, { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 }), { skin: { kind: "eye" } });
  // The flower it has chosen, on a gold stem pinned to her.
  const stem = rod([[-0.2, -0.3, 0.02], [-0.21, -0.15, 0.035], [-0.16, -0.02, 0.05], [-0.1, 0.05, 0.07]], 0.0125, gold);
  const leafy = [[-0.215, -0.19, 1.1], [-0.2, -0.1, -1.0]].map(([x, y, a]) => { const leaf = mesh(new THREE.SphereGeometry(0.085, 14, 10), phys(0x3f9a5a, { roughness: 0.35, clearcoat: 0.6 }), x - Math.sin(a) * 0.07, y + 0.035, 0.035); leaf.scale.set(0.36, 1, 0.14); leaf.rotation.z = a; return leaf; });
  const trumpet: Array<[number, number]> = [[0.012, 0], [0.018, 0.06], [0.026, 0.12], [0.05, 0.165], [0.085, 0.18]];
  const bloom = group(mesh(new THREE.LatheGeometry(trumpet.map(([x, y]) => new THREE.Vector2(x, y)), 24), phys(0xf2503c, { roughness: 0.35, clearcoat: 0.5, side: THREE.DoubleSide })));
  for (let i = 0; i < 5; i += 1) { const a = (i / 5) * TAU; const petal = mesh(new THREE.SphereGeometry(0.045, 12, 8), phys(0xff6a4d, { roughness: 0.4, clearcoat: 0.4 }), Math.cos(a) * 0.092, 0.178, Math.sin(a) * 0.092); petal.scale.set(1, 0.22, 0.75); petal.rotation.y = -a; bloom.add(petal); }
  for (let i = 0; i < 3; i += 1) bloom.add(mesh(new THREE.SphereGeometry(0.0085, 8, 6), std(0xffdf6b, 0, 0.4, { emissive: 0xffdf6b, emissiveIntensity: 0.3 }), Math.cos(i * 2.1) * 0.016, 0.2, Math.sin(i * 2.1) * 0.016));
  bloom.position.set(-0.1, 0.05, 0.07);
  bloom.rotation.z = -1.05;
  bloom.scale.setScalar(0.95);

  const stemPin = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), gold, -0.208, -0.17, -0.05);
  stemPin.rotation.x = Math.PI / 2;

  // Head toward -X, level with the flower's mouth.
  const body = mesh(new THREE.SphereGeometry(0.07, 22, 16), green); body.scale.set(1.7, 1, 0.95); body.rotation.z = -0.45;
  const belly = mesh(new THREE.SphereGeometry(0.062, 18, 14), white, -0.012, -0.018, 0); belly.scale.set(1.55, 0.92, 0.95); belly.rotation.z = -0.45;
  const head = group(mesh(new THREE.SphereGeometry(0.053, 20, 14), green));
  const gorget = mesh(new THREE.SphereGeometry(0.046, 16, 12), ruby, -0.008, -0.02, 0); gorget.scale.set(1, 0.85, 1);
  const bill = mesh(new THREE.ConeGeometry(0.0062, 0.15, 8), ink, -0.118, -0.002, 0); bill.rotation.z = Math.PI / 2;
  const eyes = [-1, 1].map(side => group(mesh(new THREE.SphereGeometry(0.0115, 10, 8), ink), mesh(new THREE.SphereGeometry(0.0035, 6, 5), std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 }), -0.003, 0.005, side * 0.009)));
  eyes.forEach((eye, i) => eye.position.set(-0.02, 0.012, (i ? 1 : -1) * 0.043));
  head.add(gorget, bill, ...eyes);
  head.position.set(-0.115, 0.062, 0);
  const fan = group(...[-2, -1, 0, 1, 2].map(i => { const feather = mesh(new THREE.SphereGeometry(0.07, 10, 8), i % 2 ? ruby : green, 0.07, 0, 0); feather.scale.set(1, 0.11, 0.19); const held = group(feather); held.rotation.y = i * 0.17; return held; }));
  fan.position.set(0.1, -0.055, 0); fan.rotation.z = -0.62;
  const vane = new THREE.Shape(); vane.moveTo(0, 0); vane.bezierCurveTo(0.02, 0.08, 0.02, 0.17, 0.05, 0.235); vane.bezierCurveTo(0.085, 0.18, 0.08, 0.07, 0.045, 0); vane.closePath();
  const feather = real(phys(0x2aa678, { roughness: 0.3, clearcoat: 0.6, iridescence: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.82 }), plumage);
  const wings = [-1, 1].map(side => { const blade = mesh(new THREE.ExtrudeGeometry(vane, { depth: 0.002, bevelEnabled: false, curveSegments: 10 }), feather, -0.022, 0, 0); const wing = group(blade); wing.position.set(-0.03, 0.045, side * 0.045); wing.rotation.x = side * 0.75; return wing; });
  const bird = group(body, belly, head, fan, ...wings);
  bird.scale.setScalar(1.25);
  const AT = new THREE.Vector3(0.27, 0.1, 0.16);
  bird.position.copy(AT);
  young?.({ head, bill, fan, bird, eyes });

  return grows(alive(group(stemPin, stem, ...leafy, bloom, bird), piece => {
    const blur = [-1, 1].map(() => piece.bring(bird, mesh(new THREE.CircleGeometry(0.21, 20, 0.25, 2.2), phys(0xcdf5e4, { roughness: 0.4, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }))));
    const nectar = new Motes(piece, bloom, 6, new THREE.SphereGeometry(0.008, 8, 6), phys(0xffd66b, { roughness: 0.05, clearcoat: 1 }));
    const flash = new Glow(piece, bird, 0xff5a8c, 0.16, [-0.12, 0.04, 0.06]);
    const at = AT.clone(), goal = AT.clone(), was = new THREE.Vector3();
    const PLACES = [AT, new THREE.Vector3(0.36, 0.27, 0.2), AT, new THREE.Vector3(0.1, 0.36, 0.24), AT, new THREE.Vector3(0.38, -0.06, 0.2)];
    let place = 0, wait = 2, tilt = 0, perched = 0;
    return f => {
      wait -= f.dt * (0.15 + f.awake);
      if (wait < 0 || (f.joy > 0.7 && wait > 0.4)) { place = (place + 1) % PLACES.length; wait = place % 2 ? 0.9 + hash(f.t) : 2.4 + hash(f.t) * 1.5; }
      const drinking = place % 2 === 0 && at.distanceTo(AT) < 0.03 && f.awake > 0.3;
      // Asleep it sits on the stem, and is hardly there.
      perched += ((f.awake < 0.25 ? 1 : 0) - perched) * (1 - Math.exp(-f.dt * 2.5));
      goal.copy(PLACES[place]);
      if (f.look && place % 2) goal.z += 0.12;
      goal.lerp(resting, perched);
      was.copy(at);
      // It does not fly there so much as arrive.
      at.lerp(goal, 1 - Math.exp(-f.dt * 11));
      const speed = (at.x - was.x) / Math.max(f.dt, 1e-3);
      tilt += (THREE.MathUtils.clamp(-speed * 0.35, -0.7, 0.7) - tilt) * (1 - Math.exp(-f.dt * 10));
      const hover = 1 - perched;
      piece.move(bird, at.x - AT.x + (drinking ? Math.sin(f.t * 7) * 0.006 : 0), at.y - AT.y + Math.sin(f.t * 5.3) * 0.007 * hover, at.z - AT.z);
      piece.size(bird, Math.max(0.001, 1 - f.away));
      piece.turn(bird, 0, place % 2 ? Math.sin(f.t * 2) * 0.5 + (f.look ? 0.7 : 0) : 0, tilt - perched * 0.2);
      piece.size(body, 1, 1 + perched * (0.2 + Math.sin(f.t * 1.4) * 0.04), 1 + perched * 0.2);
      const beat = Math.sin(f.t * 61);
      wings.forEach((wing, i) => { const side = i ? 1 : -1; wing.rotation.set(mix(side * (0.95 + beat * 0.75), side * 0.1, perched), 0, mix(Math.cos(f.t * 61) * 0.35, -1.9, perched)); });
      blur.forEach((disc, i) => { const side = i ? 1 : -1; disc.visible = hover > 0.4; disc.position.set(-0.03, 0.045, side * 0.045); disc.rotation.set(side * (0.95 + beat * 0.12), 0, -0.1); });
      piece.turn(head, 0, drinking ? 0 : gazeTurn(f), perched * 0.5 + (drinking ? Math.sin(f.t * 16) * 0.03 : 0));
      const lid = Math.max(0.12, (1 - perched) * (1 - blink(f, 5)));
      for (const eye of eyes) eye.scale.y = lid;
      piece.size(fan, 1, 1, 1 + f.joy * 1.2 + Math.abs(tilt) + Math.max(0, Math.sin(f.c * 1.7)) * 0.4);
      piece.turn(bloom, 0, 0, drinking ? Math.sin(f.t * 7) * 0.03 : Math.sin(f.t * 1.1) * 0.04);
      piece.size(bloom, 1 + (drinking ? Math.sin(f.t * 8) * 0.02 : 0));
      nectar.show();
      for (let i = 0; i < 6; i += 1) { const u = (f.t * 0.7 + i / 6) % 1; nectar.set(i, Math.sin(u * 9 + i) * 0.012, 0.2 + u * 0.12, Math.cos(u * 7 + i) * 0.012, drinking ? bump(u) : 0); }
      flash.set(Math.max(0, Math.sin(f.t * 2.1)) ** 5 * 0.8 * hover);
    };
  }), {
    keep(stage) {
      const second = bloom.clone(true);
      put(second, -0.185, -0.12, 0.07, 0.72, 0, 0, 0.75);
      stem.parent!.add(second);
      if (stage > 1) stem.parent!.add(put(twigNest(), -0.2, -0.31, 0.06, 0.24, 0.25));
    },
  });
}
const resting = new THREE.Vector3(-0.12, 0.0, 0.12);
const seen = { x: 0, y: 0 };
function gazeTurn(f: SoulFrame) { seen.x = Math.sin(Math.floor(f.c * 1.1) * 2.3) * 0.6; return seen.x; }

// ------------------------------------------------------------------ charms

/* 章魚: eight arms, and all of them are fond of you. */
export function buildOctopus(young?: Young<{ mantle: THREE.Mesh; suckers: THREE.InstancedMesh; body: THREE.Group }>): THREE.Object3D {
  const silver = std(0xd8dee6, 0.9, 0.22);
  const CORAL = 0xf0665a;
  // Wet skin, mottled, under water's film (realism/).
  const skin = real(phys(CORAL, { roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.15 }), { skin: { kind: "wet" } });
  const pale = real(phys(0xffd0bd, { roughness: 0.35, clearcoat: 0.6 }), { skin: { kind: "wet" } });
  const mantle = mesh(new THREE.SphereGeometry(0.15, 30, 22), skin, 0, 0.08, -0.01); mantle.scale.set(0.95, 1.12, 0.92);
  const brow = mesh(new THREE.SphereGeometry(0.12, 24, 16), skin, 0, -0.05, 0.02); brow.scale.set(1.15, 0.72, 1);
  const eyes = [-1, 1].map(side => {
    const bulge = mesh(new THREE.SphereGeometry(0.048, 18, 14), skin);
    const ball = mesh(new THREE.SphereGeometry(0.04, 18, 14), phys(0xffc23a, { roughness: 0.08, clearcoat: 1 }), 0, 0, 0.02);
    const slot = mesh(new THREE.SphereGeometry(0.021, 14, 10), std(0x0a0a0c, 0.1, 0.08), 0, 0, 0.047); slot.scale.set(1.35, 0.72, 0.6);
    const shine = mesh(new THREE.SphereGeometry(0.007, 6, 5), std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 }), -0.012, 0.013, 0.058);
    const eye = group(bulge, group(ball, slot, shine));
    eye.position.set(side * 0.078, 0.0, 0.1); eye.rotation.y = side * 0.35;
    return eye;
  });
  const smile = mesh(new THREE.TorusGeometry(0.026, 0.0055, 6, 16, 2.3), std(0x8a2f2a, 0, 0.5), 0, -0.048, 0.137); smile.rotation.z = Math.PI + 0.42;
  const cheeks = [-1, 1].map(side => { const c = mesh(new THREE.SphereGeometry(0.02, 10, 8), pale, side * 0.105, -0.055, 0.095); c.scale.set(1, 0.65, 0.4); return c; });
  const dots = [[-0.06, 0.17, 0.09], [0.05, 0.2, 0.07], [0.09, 0.13, 0.085], [-0.1, 0.1, 0.075], [0.0, 0.225, 0.035]].map(([x, y, z], i) => mesh(new THREE.SphereGeometry(0.011 + (i % 2) * 0.005, 8, 6), pale, x, y, z));
  const body = group(mantle, brow, ...eyes, smile, ...cheeks, ...dots);
  const arms = Array.from({ length: 8 }, (_, i) => {
    const one = new Tendril(skin, i === 1 || i === 6 ? 0.42 : 0.36, t => 0.034 * (1 - t * 0.86), 18, 9);
    const a = -1.35 + (i / 7) * 2.7;
    one.mesh.position.set(Math.sin(a) * 0.1, -0.085 - Math.cos(a) * 0.012, 0.03 * Math.cos(a * 2));
    return { one, a };
  });
  const suckers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0095, 6, 5), pale, 48);
  suckers.instanceMatrix.setUsage(THREE.DynamicDrawUsage); suckers.frustumCulled = false;
  const at = new THREE.Vector3(), m = new THREE.Matrix4(), euler = new THREE.Euler();
  /** `curl` per arm, in their own plane facing the reader; the two that hold the ring reach up. */
  const reach = (f: { t: number; c: number; joy: number; awake: number }) => {
    arms.forEach(({ one, a }, i) => {
      const holds = i === 0 || i === 7;
      const side = a < 0 ? -1 : 1;
      if (holds) {
        // Up past its own head, round the ring.
        one.mesh.rotation.set(0.12, 0, -side * 0.95 + Math.sin(f.t * 0.9 + i) * 0.03);
        one.pose(-side * 1.25, 0.04, f.t + i, 0.05, 1.18, -side * 1.1);
      } else {
        one.mesh.rotation.set(0, 0, Math.PI - a * 0.72);
        const idle = Math.sin(f.c * 0.8 + i * 1.7);
        one.pose(side * (0.5 + idle * 0.35) * -1 - f.joy * side * 0.8, 0.22 + f.awake * 0.12, f.c * 1.3 + i * 1.1, 0.12, 1 - f.joy * 0.12, -side * (1.6 + idle * 1.1 + f.joy * 2));
      }
      euler.copy(one.mesh.rotation);
      for (let n = 0; n < 6; n += 1) {
        const t = 0.18 + n * 0.14;
        one.along(t, at);
        at.applyEuler(euler).add(one.mesh.position);
        const s = 1.25 - t;
        m.makeScale(s, s, s * 0.7).setPosition(at.x, at.y, at.z + 0.034 * (1 - t * 0.86));
        suckers.setMatrixAt(i * 6 + n, m);
      }
    });
    suckers.instanceMatrix.needsUpdate = true;
  };
  reach({ t: 0, c: 1.2, joy: 0, awake: 1 });
  const creature = group(body, ...arms.map(({ one }) => one.mesh), suckers);
  creature.position.set(0, -0.42, 0.02);
  young?.({ mantle, suckers, body });

  return grows(alive(group(jumpRing(0.045, 0.011, silver), creature), piece => {
    const ink = new Puffs(piece, creature, 7, 0x1d2233, 0.2);
    const pearl = piece.bring(creature, mesh(new THREE.SphereGeometry(0.024, 18, 14), phys(0xfff6ee, { roughness: 0.12, clearcoat: 1, iridescence: 0.9 })));
    const COLOURS = [CORAL, 0xe88a3c, 0xc65ac0, 0x4f86d8, 0x35a898].map(c => new THREE.Color(c));
    const pose = { t: 0, c: 0, joy: 0, awake: 1 };
    const want = { x: 0, y: 0 }, now = { x: 0, y: 0 };
    const tint = new THREE.Color(CORAL);
    let flee = -1, was = false;
    piece.whenStill(() => { skin.color.set(CORAL); skin.emissiveIntensity = 0; });
    return f => {
      if (f.joy > 0.6 && !was) flee = 0;
      was = f.joy > 0.3;
      if (flee >= 0) { flee += f.dt / 1.5; if (flee > 1) flee = -1; }
      pose.t = f.t; pose.c = f.c; pose.joy = f.joy; pose.awake = f.awake;
      reach(pose);
      // White with fright, then whatever it is feeling.
      const mood = f.c * 0.11, n = Math.floor(mood);
      tint.copy(COLOURS[n % 5]).lerp(COLOURS[(n + 1) % 5], smooth((mood - n - 0.75) * 4));
      if (flee >= 0) tint.lerp(fright, bump(flee) * 0.85);
      skin.color.lerp(tint, 1 - Math.exp(-f.dt * 7));
      const breath = Math.sin(f.t * 1.7);
      piece.size(mantle, 1 + breath * 0.03 + f.joy * 0.08, 1 - breath * 0.025 + (flee >= 0 ? bump(flee) * 0.18 : 0), 1 + breath * 0.03);
      piece.move(creature, Math.sin(f.c * 0.6) * 0.012, breath * 0.006 + (flee >= 0 ? bump(flee) * 0.07 : 0), 0);
      gaze(f, body, 4, want);
      const k = 1 - Math.exp(-f.dt * 8);
      now.x += (want.x - now.x) * k; now.y += (want.y - now.y) * k;
      piece.turn(body, -now.y * 0.12, now.x * 0.25, Math.sin(f.c * 0.7) * 0.06 + (1 - f.awake) * 0.12);
      const lid = Math.max(0.08, f.awake * (1 - blink(f, 6)));
      eyes.forEach(eye => { const ball = eye.children[1]; ball.scale.y = lid; ball.position.x = now.x * 0.008; ball.position.y = now.y * 0.008; });
      // One arm has found a pearl, and turns it over and over.
      const { one } = arms[5];
      at.copy(one.tip).applyEuler(one.mesh.rotation).add(one.mesh.position);
      pearl.visible = f.joy < 0.2;
      pearl.position.set(at.x, at.y, at.z + 0.03);
      for (let i = 0; i < 7; i += 1) { const a = hash(i) * TAU; ink.set(i, flee >= 0 ? clamp01(flee * 1.25 - i * 0.03) || -1 : -1, Math.cos(a) * (0.06 + flee * 0.12), -0.2 + Math.sin(a) * 0.1 - flee * 0.05, 0.08, 0.62, 1.3); }
    };
  }), {
    keep(stage) {
      mantle.parent!.add(put(sailorCap(), 0.03, 0.215, 0.005, 0.2, -0.12, 0, -0.16));
      if (stage > 1) mantle.parent!.add(put(pearls(0.125, 18, 0.0115), 0, -0.098, 0.022, 1, 0.2));
    },
  });
}
const fright = new THREE.Color(0xfbe9e0);

/* 螢火蟲罐: a word kept today is a light in it, up to nine. They know one shape, and it is hers. */
export function buildFireflyJar(young?: Young<{ flies: THREE.Group[]; jar: THREE.Group }>): THREE.Object3D {
  const gold = brass();
  const R = 0.14, H = 0.3;
  // Blown glass: round at its foot, full, its shoulder drawn in to its neck.
  const profile = [[0.0001, -H / 2 + 0.006], [R * 0.66, -H / 2], [R * 0.9, -H / 2 + 0.008], [R, -H / 2 + 0.034], [R * 1.02, -0.03], [R, H / 2 - 0.075], [R * 0.94, H / 2 - 0.044], [R * 0.8, H / 2 - 0.018], [R * 0.72, H / 2 + 0.002], [R * 0.72, H / 2 + 0.03]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = mesh(new THREE.LatheGeometry(profile, 28), phys(0xeaf7ff, { roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 })); glass.renderOrder = 3;
  const lipRing = mesh(new THREE.TorusGeometry(R * 0.72, 0.0075, 6, 24), phys(0xf2fbff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.7 }), 0, H / 2 + 0.03, 0); lipRing.rotation.x = Math.PI / 2;
  // Cork: its edges worn round, its bark's dark flecks lying along it.
  const bark = new Uint8Array(96 * 48 * 4);
  const flecks = Array.from({ length: 46 }, (_, i) => [hash(i * 11 + 3) * 96, hash(i * 13 + 5) * 48, 1 + hash(i * 17) * 3.4, 0.5 + hash(i * 19) * 0.9, 0.3 + hash(i * 23) * 0.5] as const);
  for (let y = 0; y < 48; y += 1) for (let x = 0; x < 96; x += 1) {
    let dark = 0.1 * hash(x * 31 + y * 57) + 0.07 * Math.sin(x * 0.4 + Math.sin(y * 0.5) * 2);
    for (const [fx, fy, long, tall, deep] of flecks) { const dx = Math.abs(x - fx), d = (Math.min(dx, 96 - dx) / long) ** 2 + ((y - fy) / tall) ** 2; if (d < 1.6) dark += deep * clamp01(1.6 - d); }
    const k = 1 - clamp01(dark) * 0.62, i = (y * 96 + x) * 4;
    bark[i] = 212 * k; bark[i + 1] = 162 * k * (0.9 + 0.1 * k); bark[i + 2] = 104 * k * (0.8 + 0.2 * k); bark[i + 3] = 255;
  }
  const grain = new THREE.DataTexture(bark, 96, 48);
  grain.colorSpace = THREE.SRGBColorSpace; grain.magFilter = THREE.LinearFilter; grain.minFilter = THREE.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.wrapS = THREE.RepeatWrapping; grain.needsUpdate = true;
  const cork = mesh(new THREE.LatheGeometry([[R * 0.62, -0.0375], [R * 0.685, 0.029], [R * 0.672, 0.0355], [R * 0.64, 0.0375], [R * 0.3, 0.0385], [0.0001, 0.0385]].map(([x, y]) => new THREE.Vector2(x, y)), 24), std(0xffffff, 0, 0.92, { map: grain }), 0, H / 2 + 0.045, 0);
  const rings = cork.geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < rings.count; i += 1) rings.setY(i, [0, 0.62, 0.7, 0.76, 0.92, 1][i % 6]);
  const twine = [0, 1, 2].map(i => { const t = mesh(new THREE.TorusGeometry(R * 0.76, 0.0065, 5, 22), std(0xd9c39a, 0, 0.9), 0, H / 2 - 0.004 - i * 0.012, 0); t.rotation.x = Math.PI / 2; return t; });
  const eyelet = mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 22), gold, 0, H / 2 + 0.11, 0);
  // Moss, in cushions, lighter where each is round.
  const cushions = new THREE.SphereGeometry(R * 0.93, 18, 9, 0, TAU, 0, Math.PI / 2), soft = cushions.attributes.position as THREE.BufferAttribute, greens: number[] = [];
  for (let i = 0; i < soft.count; i += 1) {
    const x = soft.getX(i) / R, y = soft.getY(i) / R, z = soft.getZ(i) / R;
    const lump = Math.sin(x * 9 + z * 4) * Math.sin(z * 8 - x * 3 + 1) * 0.5 + Math.sin(x * 17 - z * 13) * 0.2, up = y > 0.04 ? lump : 0;
    soft.setXYZ(i, x * R, (y + up * 0.14) * R, z * R);
    const k = clamp01(0.45 + lump * 0.6 + y * 0.2);
    greens.push(mix(0.02, 0.17, k), mix(0.1, 0.36, k), mix(0.03, 0.06, k));
  }
  cushions.setAttribute("color", new THREE.Float32BufferAttribute(greens, 3));
  cushions.computeVertexNormals();
  const moss = mesh(cushions, std(0xffffff, 0, 0.95, { vertexColors: true }), 0, -H / 2 + 0.008, 0); moss.scale.y = 0.34;
  const stone = mesh(new THREE.SphereGeometry(0.035, 14, 10), std(0x9aa5ad, 0, 0.8), 0.06, -H / 2 + 0.045, 0.045); stone.scale.set(1.2, 0.7, 1);
  const blades = Array.from({ length: 11 }, (_, i) => { const a = i * 2.3, r = 0.03 + hash(i) * 0.07; const one = new Tendril(phys(i % 3 ? 0x3f8f3a : 0x6cae3e, { roughness: 0.5 }), 0.09 + hash(i + 3) * 0.1, t => 0.0062 * (1 - t * 0.9), 7, 4); one.mesh.position.set(Math.cos(a) * r, -H / 2 + 0.035, Math.sin(a) * r); one.pose((hash(i + 6) - 0.5) * 0.9, 0.05, i); return one; });
  const N = 9;
  // Each of them whole, small as it is (souls/insectShape.ts): cases of black lacquer lined with gold, an amber hood, a tail that is a lamp.
  const drawn = { gold: 0xe0ab48, star: 0xdcf26a, lit: 0.8 };
  const plate = plateMaterial(drawn), dark = lacquer(0x0a1226, drawn), abdomen = lampMaterial(0xd2ee34, 0x4c6a02, { lit: 1 });
  /* It is always a summer night in there: the far wall is its sky (Chi,
     2026-12-15: 更細緻). Deep overhead, green where the day went down, the
     Milky Way leaning across it, stars, a young moon, two lines of hills. It
     goes round the wall once; what is seen through the glass is its middle. */
  const W = 192, TALL = 96, sky = new Uint8Array(W * TALL * 4);
  const stars = Array.from({ length: 90 }, (_, i) => [hash(i * 3 + 1) * W, TALL * (0.34 + hash(i * 5 + 2) * 0.66), 0.45 + hash(i * 7) * 1.1] as const);
  for (let y = 0; y < TALL; y += 1) for (let x = 0; x < W; x += 1) {
    const u = x / W, v = y / (TALL - 1), i = (y * W + x) * 4, a = u * TAU;
    const low = Math.exp(-(((v - 0.2) / 0.16) ** 2)), band = Math.exp(-(((v - 0.66 - Math.sin(a + 0.6) * 0.22) / 0.11) ** 2)) * (0.6 + 0.4 * Math.sin(a * 7 + v * 19) * Math.sin(a * 3 - v * 31));
    let r = mix(16, 7, v) + low * 26 + band * 22, g = mix(46, 14, v) + low * 74 + band * 26, b = mix(78, 40, v) + low * 44 + band * 44;
    for (const [sx, sy, size] of stars) { const d = (x - sx) ** 2 + (y - sy) ** 2; if (d < 9) { const k = Math.exp(-d / (size * 0.5)) * 235; r += k; g += k; b += k * 0.94; } }
    // The moon, a little to the right of its middle: a disc, another laid over it.
    const mx = x - W * 0.452, my = y - TALL * 0.83, disc = clamp01(5.4 - Math.hypot(mx, my)) * (1 - clamp01(5.0 - Math.hypot(mx + 2.6, my - 1.2)));
    const halo = Math.exp(-Math.hypot(mx, my) / 8) * 46;
    r += halo + disc * 250; g += halo + disc * 244; b += halo * 0.8 + disc * 200;
    for (const [height, rough, tone] of [[0.27, 1, 0.55], [0.19, 2, 0.2]] as const) {
      const ridge = height + Math.sin(a * 3 + rough) * 0.03 + Math.sin(a * 7 + rough * 2) * 0.016 + Math.abs(Math.sin(a * 40 * rough)) * 0.012;
      if (v < ridge) { r = mix(9, 18, v / ridge) * tone * 1.6; g = mix(26, 58, v / ridge) * tone * 1.5; b = mix(34, 60, v / ridge) * tone * 1.5; }
    }
    sky[i] = Math.min(255, r); sky[i + 1] = Math.min(255, g); sky[i + 2] = Math.min(255, b); sky[i + 3] = 255;
  }
  const night = new THREE.DataTexture(sky, W, TALL);
  night.colorSpace = THREE.SRGBColorSpace; night.magFilter = night.minFilter = THREE.LinearFilter; night.wrapS = THREE.RepeatWrapping; night.needsUpdate = true;
  const wall = mesh(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p.x * 0.965, p.y * 0.985)), 24), new THREE.MeshBasicMaterial({ map: night, side: THREE.BackSide }));
  // The lathe counts its rings, not how high each is: the sky goes by height.
  const seen = wall.geometry.attributes.uv as THREE.BufferAttribute, high = wall.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < seen.count; i += 1) seen.setY(i, clamp01(high.getY(i) / H + 0.5));
  const gauze = gauzeMaterial({ film: 0xe9efb0, vein: 0x8a6420, star: 0xf4ffa0, clear: 0.4 });
  const ring = twoTone(0x0a1226, 0x1c2a3e), amber = new THREE.Color(0xf07a0a), pale = new THREE.Color(0xffc04a), bright = std(0xffffff, 0, 0.2, { emissive: 0xf4ffd0, emissiveIntensity: 0.9 });
  const flies = Array.from({ length: N }, (_, i) => {
    // In the beetle's own frame, its head toward +Z, then turned to fly along +X.
    const tail = segments({ spine: [[0, 0, 0.004], [0, -0.0015, -0.012], [0, -0.004, -0.027]], radii: [0.0095, 0.0125, 0.0085], count: 3, lamps: 2, colour: ring, around: 8 }, plate, abdomen).whole;
    const head = mesh(new THREE.SphereGeometry(0.0085, 8, 6), dark, 0, -0.001, 0.0125);
    const hood = mesh(sheet({ rows: 3, cols: 10, closed: true, picture: HOOD, seed: i, out: [0, 1, 0], at: (t, v) => { const a = v * Math.PI, p = t * 1.35; return [Math.sin(a) * Math.sin(p) * 0.0112, -0.001 + Math.cos(p) * 0.0105, 0.0095 + Math.cos(a) * Math.sin(p) * 0.0115]; }, colour: (t, _v, out) => { out.copy(amber).lerp(pale, t * t); } }), plate);
    const eyes = [-1, 1].map(side => mesh(new THREE.SphereGeometry(0.0024, 5, 4), bright, side * 0.0052, -0.0006, 0.0186));
    const cases = [-1, 1].map(side => { const one = wingCase({ length: 0.03, width: 0.0105, deep: 0.0095, side, colour: 0x0a1226, seed: i + side, rows: 5, cols: 4 }, plate); one.position.set(side * 0.001, 0.0035, 0.005); one.rotation.set(0.32, side * -0.3, side * -0.2); return one; });
    const body = group(tail, head, hood, ...eyes, ...cases);
    body.rotation.y = Math.PI / 2;
    const veil = [-1, 1].map(side => { const w = gauzeWing({ span: 0.034, wide: 0.015, side: 1, seed: i + side, rows: 5 }, gauze); w.rotation.set(side * -1.2, side * 1.25, 0); const pivot = group(w); pivot.position.set(0.001, 0.0085, side * -0.003); return pivot; });
    const fly = group(body, group(), ...veil);
    const a = i * 2.4; fly.position.set(Math.cos(a) * 0.075, -0.06 + (i / N) * 0.17, Math.sin(a) * 0.075);
    return fly;
  });
  const jar = group(wall, moss, stone, ...blades.map(b => b.mesh), ...flies, glass, lipRing, cork, ...twine, eyelet);
  jar.position.y = -0.31;
  young?.({ flies, jar });
  /* A form may make one of them a leader (forms/firefly.ts, `userData.leader`):
     it flies round outside the jar, bigger (`userData.size`), always lit. */
  const sizes = flies.map(fly => (fly.userData.size as number | undefined) ?? 1);

  return grows(alive(group(jumpRing(0.032, 0.01, gold), jar), piece => {
    const lamps = flies.map(() => new Glow(piece, jar, 0xc9f542, 0.14));
    const pool = new Glow(piece, jar, 0xd8f56a, 0.5, [0, -0.02, 0.02]);
    const at = flies.map(fly => fly.position.clone()), goal = new THREE.Vector3();
    let shape = 0, was = false;
    return f => {
      if (f.joy > 0.6 && !was) shape = 5.5;
      was = f.joy > 0.3;
      shape = Math.max(0, shape - f.dt);
      const formed = hold(clamp01(1 - shape / 5.5), 0.16) * (shape > 0 ? 1 : 0);
      // Three to begin with; one more for every word kept today.
      const lit = Math.round(3 + f.world.study * 6);
      let sum = 0;
      flies.forEach((fly, i) => {
        // Her C, four fingers high, open to the right.
        const a = 0.72 + (i / (N - 1)) * (TAU - 1.44);
        const s = f.c * (0.5 + hash(i) * 0.25) + i * 5;
        goal.set(wander(s, i) * 0.1, 0.005 + wander(s * 0.8, i + 20) * 0.1, wander(s * 0.9, i + 40) * 0.09);
        // Nodding off, they come down into the grass.
        goal.lerp(low.set(Math.cos(i * 2.4) * 0.08, -0.085 + hash(i) * 0.02, Math.sin(i * 2.4) * 0.08), (1 - smooth(f.awake)) * (1 - f.night * 0.7));
        goal.lerp(low.set(Math.cos(a) * 0.072, 0.012 + Math.sin(a) * 0.085, 0.075), formed);
        if (fly.userData.leader) goal.set(Math.cos(f.c * 0.55) * 0.24, 0.03 + Math.sin(f.c * 0.9) * 0.06 - (1 - smooth(f.awake)) * 0.05, Math.sin(f.c * 0.55) * 0.17 + 0.03);
        const dx = goal.x - at[i].x;
        at[i].lerp(goal, 1 - Math.exp(-f.dt * 4));
        fly.position.copy(at[i]);
        // The leader keeps its face to the reader, and leans the way it flies.
        if (fly.userData.leader) { fly.rotation.set(0, Math.max(-0.7, Math.min(0.7, dx * 16)), Math.max(-0.3, Math.min(0.3, -dx * 5)) + Math.sin(f.t * 3) * 0.05); (fly.userData.lives as ((f: SoulFrame) => void) | undefined)?.(f); }
        else fly.rotation.set(0, dx < 0 ? Math.PI : 0, Math.sin(f.t * 9 + i) * 0.15);
        fly.scale.setScalar((i < lit || formed > 0.1 ? 1 : 0.75) * sizes[i]);
        const beat = Math.sin(f.t * 60 + i) * 0.9 * (f.awake + f.night);
        fly.children[2].rotation.x = 0.6 + beat; fly.children[3].rotation.x = -0.6 - beat;
        // Each to its own time, and then, as they do, all together.
        const own = Math.max(0, Math.sin(f.t * 1.3 + i * 1.9)) ** 2, chorus = Math.max(0, Math.sin(f.t * 1.6)) ** 2;
        const on = Math.max(formed * (0.8 + 0.2 * Math.sin(f.t * 6)), i < lit ? mix(own, chorus, smooth(Math.sin(f.c * 0.12) * 2)) : own * 0.15, fly.userData.leader ? 0.6 + own * 0.4 : 0);
        sum += on;
        lamps[i].sprite.position.set(at[i].x - 0.01, at[i].y, at[i].z + 0.012);
        lamps[i].set(on * 0.75);
      });
      pool.set((sum / N) * (0.16 + f.night * 0.2));
      blades.forEach((blade, i) => blade.pose((hash(i + 6) - 0.5) * 0.9 + Math.sin(f.t * 0.8 + i) * 0.1, 0.08, f.t + i));
      piece.turn(cork, 0, 0, f.joy * Math.sin(f.t * 22) * 0.04);
    };
  }), {
    keep(stage) {
      jar.add(put(toadstool(), -0.055, -0.115, 0.07, 0.11, 0, 0, 0.12), put(toadstool(), -0.02, -0.12, 0.092, 0.075, 0, 0, -0.1));
      if (stage > 1) jar.add(put(wreath(0.118, [0xffffff, 0xffd25a, 0xa9d8ff], 0.062, 12), 0, 0.142, 0));
    },
  });
}
const low = new THREE.Vector3();

// -------------------------------------------------------------------- brow

/* 蝸牛: all the way along her brow, and by tonight, all the way back. */
export function buildSnail(young?: Young<{ house: THREE.Group; coil: THREE.Mesh; pts: THREE.Vector3[]; balls: THREE.Group[]; feelers: THREE.Mesh[] }>): THREE.Object3D {
  // Wet, lumpy flesh and a shell of growth lines (realism/).
  const flesh = real(phys(0xe9c39a, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.2 }), { skin: { kind: "wet", scale: 0.06 } });
  const stops: Array<[number, number]> = [];
  for (let i = 0; i <= 14; i += 1) stops.push([i / 14, i % 2 ? 0xf7c9a0 : 0xd9714f]);
  const shellMat = real(mapped(phys(0xffffff, { roughness: 0.16, clearcoat: 1, iridescence: 0.4 }), along(stops)), { skin: { kind: "shell", flow: [1, 0, 0] } });
  // A flat spiral, its side to the reader.
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 90; i += 1) { const t = i / 90, a = -1.9 + t * TAU * 2.6, r = 0.088 * (1 - t) ** 1.05; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, t * 0.04)); }
  const coil = mesh(taperedTube(new THREE.CatmullRomCurve3(pts), t => 0.066 * (1 - t) ** 0.9 + 0.004, 130, 16), shellMat);
  stripeAlong(coil.geometry);
  const house = group(coil); house.position.set(0.05, 0.135, -0.008); house.rotation.z = 0.2;
  const foot = mesh(taperedTube(new THREE.CatmullRomCurve3([[0.235, 0.008, 0], [0.15, 0.016, 0], [0.04, 0.03, 0], [-0.07, 0.036, 0], [-0.125, 0.045, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), t => 0.004 + 0.041 * smooth(t * 1.45), 40, 18), flesh);
  const neck = new Tendril(flesh, 0.15, t => 0.043 * (1 - t * 0.12), 10, 12);
  const head = group(mesh(new THREE.SphereGeometry(0.045, 18, 14), flesh));
  const ink = std(0x0c0c0e, 0.1, 0.1);
  const stalks = [-1, 1].map(side => { const one = new Tendril(flesh, 0.085, t => 0.0085 * (1 - t * 0.25), 6, 8); one.mesh.position.set(-0.005, 0.028, side * 0.02); one.mesh.rotation.x = side * 0.3; const eye = mesh(new THREE.SphereGeometry(0.0155, 12, 10), ink); const shine = mesh(new THREE.SphereGeometry(0.005, 6, 5), std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 }), -0.005, 0.006, 0.011); const ball = group(eye, shine); one.mesh.add(ball); head.add(one.mesh); return { one, ball }; });
  const feelers = [-1, 1].map(side => { const f = mesh(new THREE.CapsuleGeometry(0.005, 0.022, 4, 8), flesh, -0.042, -0.006, side * 0.016); f.rotation.z = Math.PI / 2 + 0.4; head.add(f); return f; });
  const smile = mesh(new THREE.TorusGeometry(0.018, 0.003, 5, 12, 1.5), std(0x9a5f44, 0, 0.6), -0.018, -0.006, 0.037); smile.rotation.z = -2.6; head.add(smile);
  const neckAt = group(neck.mesh); neckAt.position.set(-0.11, 0.035, 0); neckAt.rotation.z = 0.75;
  const tip = new THREE.Vector3();
  /** The body from 1 (all out) to 0 (gone in), its neck leaning `lean`. */
  const stretch = (k: number, lean: number, t: number, look: number) => {
    neck.pose(lean, 0.05, t, 0.03, Math.max(0.12, k));
    tip.copy(neck.tip).applyEuler(neckAt.rotation).add(neckAt.position);
    head.position.copy(tip);
    head.scale.setScalar(Math.max(0.05, smooth(k * 1.4)));
    stalks.forEach(({ one, ball }, i) => { one.pose(0.35 * Math.sin(t * 0.9 + i * 1.7) - look, 0.1, t * 1.3 + i, 0.1, clamp01(k * 1.5 - 0.35) * 0.95 + 0.05); ball.position.copy(one.tip); });
  };
  stretch(1, -0.2, 0.5, 0);
  young?.({ house, coil, pts, balls: stalks.map(one => one.ball), feelers });
  const snail = group(foot, neckAt, head, house);
  // In the brow's frame the tube runs along Z and out is X: it walks the upper edge, three quarters to the reader.
  const stand = group(snail);
  const lean = 0.62;
  const path = group(stand);
  path.rotation.set(0, Math.PI / 2, 0);
  const track = group(path);
  // Its up is out from the tube; its left is the way along it.
  const out = new THREE.Vector3(Math.cos(lean), Math.sin(lean), 0), way = new THREE.Vector3(0, 0, 1);
  path.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(way, out, new THREE.Vector3().crossVectors(way, out)));
  path.position.set(Math.cos(lean) * (TUBE_RADIUS + 0.034), Math.sin(lean) * (TUBE_FRONT + 0.034), 0);
  // On its own it is on level ground, its shell's spiral to the reader (outfit.ts, buildCreature).
  path.userData.stands = 0.7;
  snail.scale.setScalar(1.45);

  return grows(alive(track, piece => {
    const slime = new Motes(piece, path, 26, new THREE.CircleGeometry(0.02, 10), phys(0xeafbff, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.5, iridescence: 1, depthWrite: false, side: THREE.DoubleSide }));
    const drops = new Motes(piece, path, 5, new THREE.SphereGeometry(0.012, 10, 8), phys(0xaee4ff, { roughness: 0.03, clearcoat: 1 }));
    const glow = new Glow(piece, house, 0xffb48a, 0.28, [0, 0, 0.08]);
    const body = new Spring(1, 1.1, 0.6);
    const want = { x: 0, y: 0 };
    let x = 0, dir = 1, turn = 1, shut = 0, was = false;
    const trail = Array.from({ length: 26 }, () => ({ x: 0, age: 9 }));
    let laid = 0, n = 0;
    return f => {
      if (f.joy > 0.6 && !was) shut = 1.7;
      was = f.joy > 0.3;
      shut = Math.max(0, shut - f.dt);
      const k = clamp01(body.to(shut > 0 ? 0 : mix(0.35, 1, f.awake), f.dt));
      // Rain is what it has been waiting for.
      const pace = f.awake * k * (0.016 + f.world.rain * 0.026 + f.world.study * 0.01);
      x += dir * pace * f.dt * 1.6;
      if (x > 0.2) dir = -1; else if (x < -0.2) dir = 1;
      turn += (dir - turn) * (1 - Math.exp(-f.dt * 1.6));
      const creep = f.t * (2 + pace * 60);
      piece.move(snail, x, 0, 0);
      // Built heading left (-X): turned about to come back.
      snail.rotation.y = (1 + turn) * Math.PI / 2;
      gaze(f, snail, 5, want);
      stretch(k, -0.2 + Math.sin(f.c * 0.6) * 0.22, f.t, want.x * 0.4 * -Math.sign(turn || 1));
      piece.size(foot, 1, mix(0.45, 1, k) * (1 + Math.sin(creep) * 0.035), 1);
      piece.turn(house, 0, 0, Math.sin(creep * 0.5) * 0.05 * f.awake + (1 - k) * -0.12 + Math.sin(f.t * 20) * 0.08 * f.joy);
      piece.move(house, 0, (k - 1) * 0.025, 0);
      feelers.forEach((feeler, i) => piece.turn(feeler, 0, 0, Math.sin(f.t * 5 + i * 2) * 0.3 * k));
      laid += pace * f.dt * 1.6;
      if (laid > 0.014) { laid = 0; n = (n + 1) % 26; trail[n].x = x + dir * -0.1; trail[n].age = 0; }
      slime.show();
      trail.forEach((spot, i) => { spot.age += f.dt; const left = clamp01(1 - spot.age / 16); slime.set(i, spot.x, 0.004, 0, left > 0 ? 0.8 + hash(i) * 0.4 : 0, -Math.PI / 2, 0, 0, left > 0 ? 1 : 0, 1); });
      drops.show(f.world.rain > 0.05);
      for (let i = 0; i < 5; i += 1) { const u = (f.t * 0.9 + hash(i)) % 1; drops.set(i, (hash(i + 2) - 0.5) * 0.5, 0.45 - u * 0.4, 0.02, bump(u) * f.world.rain, 0, 0, 0, bump(u) * 1.4 * f.world.rain, 1); }
      glow.set(f.night * 0.4 * (0.7 + 0.3 * Math.sin(f.t)));
    };
  }), {
    size: [snail],
    keep(stage) {
      house.add(put(sprout(), 0.0, 0.13, 0.01, 0.15, 0, 0, -0.1));
      if (stage > 1) house.add(put(flower(0xffffff), 0.0, 0.205, 0.025, 0.1, -0.2), put(flower(0xff9fb8), -0.075, 0.1, 0.045, 0.07, 0, -0.2), put(flower(0xffd25a, 0xf2953a), 0.08, 0.09, 0.045, 0.065, 0, 0.2));
    },
  });
}

// ------------------------------------------------------------------- mouth

/* 毛毛蟲: it eats, it sleeps, and it is never the same again. */
export function buildCaterpillar(young?: Young<{ grub: THREE.Object3D[]; worm: THREE.Group }>): THREE.Object3D {
  // Soft skin, finely creased (realism/).
  // One soft body, its segments flowing into each other (skin/).
  const green = coatMaterial(real(phys(0x8ed04b, { roughness: 0.35, clearcoat: 0.6 }), { skin: { kind: "skin", scale: 0.05 } }));
  const SIZE = 96;
  const data = new Uint8Array(SIZE * SIZE * 4);
  const picture = new THREE.DataTexture(data, SIZE, SIZE);
  picture.magFilter = picture.minFilter = THREE.LinearFilter;
  picture.colorSpace = THREE.SRGBColorSpace;
  const breadth = (v: number) => Math.sin(Math.PI * Math.min(0.999, v ** 0.86)) * 0.135 + 0.0015;
  // The leaf itself is painted once, and where each bite's middle is from every point of it is worked out once:
  // a bite then only opens a hole in it, which is what happens thirty times while somebody is watching.
  const BITES = 12;
  const from = new Float32Array(SIZE * SIZE * BITES);
  for (let y = 0; y < SIZE; y += 1) {
    const v = y / (SIZE - 1), half = breadth(v);
    for (let x = 0; x < SIZE; x += 1) {
      const u = x / (SIZE - 1) - 0.5, at = y * SIZE + x, i = at * 4;
      const rib = Math.abs(((v * 7 - Math.abs(u) * 3.4) % 1 + 1) % 1 - 0.5);
      const vein = Math.max(1 - smooth((Math.abs(u) - 0.018) / 0.02), 0.8 * (1 - smooth((rib - 0.03) / 0.07)));
      data[i] = mix(74, 136, vein); data[i + 1] = mix(163, 206, vein); data[i + 2] = mix(72, 98, vein); data[i + 3] = 255;
      for (let b = 0; b < BITES; b += 1) {
        const cy = 0.17 + (b % 6) * 0.125, dx = u * 2 * half + breadth(cy) - (b < 6 ? 0 : 0.055), dy = (v - cy) * 0.46;
        from[at * BITES + b] = Math.sqrt(dx * dx + dy * dy);
      }
    }
  }
  picture.needsUpdate = true;
  /** The leaf, less what has been eaten: bites from the right-hand edge in. */
  const serve = (eaten: number) => {
    const bitten = eaten * BITES;
    for (let at = 0, i = 3; i < data.length; at += BITES, i += 4) {
      let on = 255;
      for (let b = 0; b < bitten && on; b += 1) if (from[at + b] < 0.012 + 0.03 * Math.min(1, bitten - b)) on = 0;
      data[i] = on;
    }
    picture.needsUpdate = true;
  };
  const blade = new THREE.PlaneGeometry(1, 1, 14, 18);
  const bp = blade.attributes.position;
  for (let i = 0; i < bp.count; i += 1) {
    const v = bp.getY(i) + 0.5, u = bp.getX(i) * 2, half = breadth(v);
    bp.setXYZ(i, u * half, v * 0.46, (Math.abs(u) ** 1.5) * 0.035 - v * v * 0.07);
  }
  blade.computeVertexNormals();
  const leaf = group(mesh(blade, phys(0xffffff, { map: picture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.42, clearcoat: 0.4 })));
  leaf.position.set(0.02, -0.08, 0.0); leaf.rotation.set(0.12, 0, Math.PI - 0.2);
  const stemRod = rod([[0, -0.02, 0], [0.004, -0.05, 0.004], [0.016, -0.09, 0.0]], 0.0085, green);
  const SEG = 9;
  const grub = Array.from({ length: SEG }, (_, i) => {
    const r = 0.034 * (i === 0 ? 1.15 : 1 - Math.abs(i - 4) * 0.018);
    const ball = mesh(new THREE.SphereGeometry(r, 16, 12), coatMaterial(real(phys(i % 2 ? 0xd9ee72 : 0x7cc93f, { roughness: 0.3, clearcoat: 0.8 }), { skin: { kind: "skin", scale: 0.05 } })));
    const one = group(ball);
    // Its feet to the leaf: turned over about the way it is going.
    one.rotation.order = "ZYX";
    one.rotation.x = Math.PI;
    if (i > 0) for (const side of [-1, 1]) one.add(mesh(new THREE.SphereGeometry(0.0085, 8, 6), std(0xf2953a, 0, 0.5), 0.0, -r * 0.92, side * 0.013), mesh(new THREE.SphereGeometry(0.0055, 6, 5), std(0x27321d, 0, 0.5), 0, r * 0.55, side * r * 0.85));
    return i > 0 ? bake(one) : one;
  });
  const ink = std(0x0b0c0e, 0.1, 0.1);
  for (const side of [-1, 1]) {
    grub[0].add(mesh(new THREE.SphereGeometry(0.0105, 10, 8), ink, 0.022, 0.011, side * 0.02), mesh(new THREE.SphereGeometry(0.0032, 6, 5), std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 }), 0.03, 0.0155, side * 0.023));
    const horn = mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.034, 5), ink, 0.004, 0.048, side * 0.013); horn.rotation.set(side * 0.3, 0, -0.2);
    grub[0].add(horn, mesh(new THREE.SphereGeometry(0.0055, 8, 6), std(0xf2953a, 0, 0.5), 0.009, 0.066, side * 0.019));
  }
  bake(grub[0]);
  const chewing = mesh(new THREE.SphereGeometry(0.0095, 10, 8), std(0x6a2a24, 0, 0.6), 0.034, -0.01, 0); grub[0].add(chewing);
  // Along the leaf's right edge, head up.
  const worm = group(...grub);
  const crawl = (at: number, hunch: number, t: number, size = 1) => {
    grub.forEach((one, i) => {
      const s = at + i * 0.041 * size;
      one.scale.setScalar(Math.max(0.01, size));
      const wave = Math.sin(t * 4 - i * 0.9) * 0.012 * hunch;
      const u = clamp01((s - 0.02) / 0.46);
      one.position.set(0.02 + Math.sin(Math.PI * Math.min(1, u * 1.02 + 0.06)) * 0.1 + u * 0.06 - 0.005 + Math.max(0, wave) * 1.4, -0.11 - s + wave * 0.4, 0.05 - Math.abs(u - 0.4) * 0.02);
      one.rotation.z = i === 0 ? 2.2 : 1.45;
      one.rotation.y = i === 0 ? -0.5 : 0;
    });
  };
  crawl(0.06, 1, 0.4);
  young?.({ grub, worm });

  return grows(alive(group(jumpRing(0.03, 0.009, brass()), stemRod, leaf, worm), piece => {
    const root = worm.parent!;
    // What it turns into first: a green lamp with gold dots, hung under the leaf.
    const pupa = piece.bring(root, group(mesh(new THREE.LatheGeometry(new THREE.SplineCurve([[0.0001, 0], [0.018, -0.018], [0.042, -0.07], [0.047, -0.11], [0.032, -0.17], [0.0001, -0.215]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(22), 24), phys(0x9edb7a, { roughness: 0.14, clearcoat: 1, transparent: true, opacity: 0.94 })), ...Array.from({ length: 8 }, (_, i) => mesh(new THREE.SphereGeometry(0.0045, 8, 6), std(0xf2c445, 0.9, 0.2), Math.cos((i / 8) * TAU) * 0.043, -0.066, Math.sin((i / 8) * TAU) * 0.043))));
    const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.bezierCurveTo(0.03, 0.09, 0.12, 0.14, 0.155, 0.1); wingShape.bezierCurveTo(0.175, 0.06, 0.13, 0.01, 0.07, -0.005); wingShape.bezierCurveTo(0.12, -0.03, 0.11, -0.1, 0.065, -0.105); wingShape.bezierCurveTo(0.03, -0.1, 0.008, -0.05, 0, 0);
    const wingMat = phys(0xf2862a, { roughness: 0.4, clearcoat: 0.4, side: THREE.DoubleSide, iridescence: 0.3 }), rim = std(0x1c1712, 0, 0.5);
    const wings = [-1, 1].map(side => {
      const w = group(mesh(new THREE.ShapeGeometry(wingShape, 12), rim), mesh(new THREE.ShapeGeometry(wingShape, 12), wingMat, 0.006, 0.002, 0.0012), mesh(new THREE.ShapeGeometry(wingShape, 12), wingMat, 0.006, 0.002, -0.0012));
      w.children[1].scale.setScalar(0.84); w.children[2].scale.setScalar(0.84);
      for (const [x, y, r] of [[0.135, 0.095, 0.007], [0.143, 0.075, 0.005], [0.12, 0.112, 0.005], [0.08, -0.088, 0.006]] as const) w.add(mesh(new THREE.SphereGeometry(r, 8, 6), phys(0xffffff), x, y, 0));
      bake(w);
      const hinge = group(w); w.scale.x = side; return hinge;
    });
    const fly = piece.bring(root, group(...wings, mesh(new THREE.CapsuleGeometry(0.0085, 0.085, 5, 10), rim, 0, 0, 0.004), mesh(new THREE.SphereGeometry(0.0125, 10, 8), rim, 0, 0.058, 0.004)));
    const crumbs = new Motes(piece, root, 8, new THREE.CircleGeometry(0.007, 6), phys(0x7cc35a, { side: THREE.DoubleSide }));
    const dust = new Motes(piece, root, 14, new THREE.OctahedronGeometry(0.006, 0), std(0xffe9a0, 0, 0.4, { emissive: 0xffe9a0, emissiveIntensity: 0.7 }));
    let life = 0.02, served = -1;
    piece.whenStill(() => { serve(0); served = -1; });
    return f => {
      // A whole life in about forty seconds; less on a day with words in it.
      life = (life + f.dt * mix(0.35, 1, f.awake) * (1 + f.world.study * 0.5 + f.joy) / 40) % 1;
      const eating = clamp01(life / 0.42), wraps = smooth((life - 0.42) / 0.06), hatch = clamp01((life - 0.64) / 0.07), gone = clamp01((life - 0.94) / 0.06);
      const regrow = smooth((life - 0.8) / 0.12);
      const bites = Math.round((regrow > 0 ? eating * (1 - regrow) : eating) * 36) / 36;
      if (bites !== served) { served = bites; serve(bites * 0.99); }
      const s = life < 0.5 ? mix(0.7, 1.12, eating) * (1 - wraps) : smooth((gone - 0.5) * 2) * 0.7;
      worm.visible = s > 0.02;
      const munch = Math.sin(f.t * 13) * (life < 0.42 ? 1 : 0) * f.awake;
      crawl(0.03 + (0.5 - 0.5 * Math.cos(eating * TAU * 2)) * 0.07, 0.5 + f.awake + f.joy, f.t * (0.4 + f.awake), s);
      chewing.scale.set(1, 1 + munch * 0.7, 1);
      grub[0].rotation.z += munch * 0.08 - f.joy * 0.5;
      pupa.visible = wraps > 0.02 && hatch < 1;
      pupa.position.set(0.11, -0.2, 0.05);
      pupa.scale.setScalar(Math.max(0.01, wraps * (1 - hatch)) * 1.15);
      const stir = life > 0.56 && life < 0.66 ? Math.sin(f.t * 16) * 0.16 * smooth((life - 0.56) * 12) : 0;
      pupa.rotation.z = Math.sin(f.t * 1.2) * 0.06 + stir + f.joy * Math.sin(f.t * 14) * 0.2;
      const out = smooth((life - 0.64) / 0.06) * (1 - gone);
      fly.visible = out > 0.02;
      const go = clamp01((life - 0.72) / 0.22), a = go * TAU * 1.5;
      const off = hold(go, 0.16);
      fly.position.set(0.11 - 0.09 * off + Math.sin(a) * 0.21 * off, -0.27 + (Math.sin(a * 1.3) * 0.13 + 0.14) * off + Math.abs(Math.sin(f.t * 9)) * 0.02 * off, 0.09 + (1 - Math.cos(a)) * 0.09 * off);
      fly.scale.setScalar(Math.max(0.01, out) * 0.95);
      fly.rotation.set(-0.25 * off, 0, Math.cos(a) * -0.3 * off);
      // Crumpled, then drying, then everywhere.
      const open = smooth((life - 0.66) / 0.06);
      const flap = off > 0.05 ? Math.sin(f.t * 11) * 0.95 : Math.sin(f.t * 1.6) * 0.25 + 0.35;
      wings.forEach((wing, i) => { const side = i ? 1 : -1; wing.rotation.y = -side * mix(1.45, clamp01(0.5 + flap * 0.5) * 1.3, open); wing.scale.setScalar(mix(0.35, 1, open)); });
      crumbs.show(munch !== 0);
      for (let i = 0; i < 8; i += 1) { const u = (f.t * 0.8 + hash(i)) % 1; crumbs.set(i, grub[0].position.x + 0.02 + (hash(i + 3) - 0.5) * 0.05, grub[0].position.y - u * 0.16, 0.07, life < 0.42 ? bump(u) * f.awake : 0, u * 7, u * 5); }
      const spark = Math.max(bump(hatch), off * 0.6);
      dust.show(spark > 0.02);
      for (let i = 0; i < 14; i += 1) { const u = (f.t * 0.6 + hash(i)) % 1, b = hash(i + 2) * TAU; dust.set(i, fly.position.x + Math.cos(b) * u * 0.12, fly.position.y + Math.sin(b) * u * 0.1 - u * 0.06, fly.position.z, bump(u) * spark, u * 5, i); }
    };
  }), {
    keep(stage) {
      grub[0].add(put(sailorCap(), -0.004, 0.034, 0, 0.056, 0, Math.PI / 2));
      if (stage < 2) return;
      const friend = put(ladybird(), -0.055, -0.3, 0.03, 0.052, Math.PI / 2, 0, 1.1);
      leaf.parent!.add(friend);
      return f => { friend.position.y = -0.3 + Math.sin(f.c * 0.35) * 0.06; friend.position.x = -0.055 + Math.sin(f.c * 0.35) * 0.012; friend.rotation.y = Math.cos(f.c * 0.35) > 0 ? 0 : Math.PI; };
    },
  });
}

export const COMPANION_HEAD: Record<string, () => THREE.Object3D> = {
  "pal-red-panda": buildRedPanda,
  "pal-chameleon": buildChameleon,
  "pal-hermit-crab": buildHermitCrab,
};
export const COMPANION_NECK: Record<string, () => NeckPiece> = { "pal-fox": buildFoxScarf };
export const COMPANION_NECKLACE: Record<string, () => THREE.Object3D> = { "pal-goldfish": buildGoldfishBowl };
export const COMPANION_EARRINGS: Record<string, () => THREE.Object3D> = { "pal-jellyfish": buildJellyfish, "pal-bat": buildBat };
export const COMPANION_PIN: Record<string, () => THREE.Object3D> = { "pal-hummingbird": buildHummingbird };
export const COMPANION_CHARM: Record<string, () => THREE.Object3D> = { "pal-octopus": buildOctopus, "pal-firefly-jar": buildFireflyJar };
export const COMPANION_BROW: Record<string, () => THREE.Object3D> = { "pal-snail": buildSnail };
export const COMPANION_MOUTH: Record<string, () => THREE.Object3D> = { "pal-caterpillar": buildCaterpillar };

/** Every id here, for the catalogue's test. */
export const COMPANION_BUILDABLE: readonly string[] = [
  COMPANION_HEAD, COMPANION_NECK, COMPANION_NECKLACE, COMPANION_EARRINGS, COMPANION_PIN, COMPANION_CHARM, COMPANION_BROW, COMPANION_MOUTH,
].flatMap(record => Object.keys(record));
