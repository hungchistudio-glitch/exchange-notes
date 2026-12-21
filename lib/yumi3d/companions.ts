import * as THREE from "three";
import type { MouthShape } from "@/lib/shop/petMouth";

import { TUBE_FRONT, TUBE_RADIUS } from "./anatomy";
import { bake, brass, clothBand, glaze, group, mesh, named, phys, shareMaterials, std, type NeckPiece } from "./outfitKit";
import { real, realisable, realNow } from "./realism";
import { shapes } from "./shapes";
import { finerSkin } from "./skin";
import { coatMaterial } from "./skin/field";
import { bell, bow, chimney, flower, grows, ladybird, leaf as leafOf, moonAndStar, pearls, pennant, porthole, put, sailorCap, sprout, tinyJelly, toadstool, twigNest, wreath } from "./keepsakes";
import { collar as setCollar, setGem } from "./forms/jewels";
import { jumpRing, tubeClamp } from "./station33Outfit";
import { fish, insect, Tendril, type Animal } from "./souls/creatures";
import { dressOf as fishDress, goldfish } from "./souls/fishLook";
import { bell as jellyBell, dewdrop, dressOf as jellyDress, hanging, heart as jellyHeart, onBell, type Bell } from "./souls/jellyShape";
import { claw as clawOf, clawArm, crabHead, crabLives, dressOf as crabDress, PALE as CRAB_PALE, turban, walkingLeg } from "./souls/crabShape";
import { CORAL, cupGeometry, dressOf as octoDress, octoHead, thickness } from "./souls/octoShape";
import type { Tail } from "./forms/kit";
import { feathers, openWing } from "./souls/birdShape";
import { batHead, cave, dressOf as batDress, earTips, hangingFoot, NIGHT as BAT_NIGHT, wingPair as wingsOf } from "./souls/batShape";
import { ball, fox, foxFoot, foxHeadShape, lock, tube, type V3 } from "./souls/foxShape";
import { dressOf as grubDress, grubHead, ring, wingPair, type Dress as GrubDress, type GrubHead } from "./souls/butterflyShape";
import { COAT as HUMMER, COVERT as COVERT_GREEN, CREAM, dressOf as hummerDress, FLIGHT, hummerHead, sweptBy, TAIL, trumpet, type Dress as HummerDress, type HummerHead } from "./souls/hummingbirdLook";
import { BACK, bands, chamHead, changing, coiledTail, dressOf as chamDress, GREEN, LIME, mitten, MOSS, spines, watching, type ChamHead, type Dress as ChamDress } from "./souls/chameleonShape";
import { blush, jade, jadeLump, leaf as jadeLeafOf, vine } from "./souls/leafShape";
import { bambooShoot, PANDA, PANDA_EYES, pandaBrush, pandaHeadShape, pandaRings, pandaTail } from "./souls/pandaShape";
import { gauzeMaterial, gauzeWing, HOOD, lacquer, lampMaterial, plateMaterial, segments, sheet, twoTone, wingCase } from "./souls/insectShape";
import { Glow, Motes, Puffs, Ripple } from "./souls/props";
import { BACK as SNAIL_BACK, CREAM as SNAIL_CREAM, crystalSeam, dressOf as snailDress, FLESH as SNAIL_FLESH, footOf, houseOf, snailHead, snailLives } from "./souls/snailShape";
import { alongWhorl, growths, turnedStone } from "./souls/stoneShape";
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
  const geometry = shapes.torus(link, link * 0.28, 5, 10);
  return bake(group(...Array.from({ length: count + 1 }, (_, i) => {
    const ring = mesh(geometry, material, ...curve.getPointAt(i / count).toArray());
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), curve.getTangentAt(i / count));
    ring.rotateX(i % 2 ? Math.PI / 2 : 0);
    ring.scale.x = 1.35;
    return ring;
  })));
}

/* Each shape a mouth makes at its widest (Chi, 2026-12-20: 依字母換嘴型;
   lib/shop/petMouth.ts): across, tall and deep, against the open mouth. */
const MOUTH_SHAPES: Record<MouthShape, { x: number; y: number; z: number }> = {
  open: { x: 1, y: 1, z: 1 },
  round: { x: 0.62, y: 0.85, z: 1.15 },
  wide: { x: 1.3, y: 0.5, z: 0.9 },
  closed: { x: 0.9, y: 0.6, z: 0.8 },
};

/** A mouth that opens, for a yawn, a bite or a word: in the animal's head, under its nose. */
export class Mouth {
  readonly group: THREE.Group;
  constructor(head: THREE.Object3D, at: readonly [number, number, number] = [0, -0.24, 0.56], size = 0.1, fine = 16) {
    const dark = mesh(shapes.sphere(size, fine, Math.round(fine * 0.75)), std(0x5a1520, 0, 0.6));
    dark.scale.z = 0.5;
    const tongue = mesh(shapes.sphere(size * 0.62, Math.round(fine * 0.75), Math.round(fine / 2)), phys(0xef8a93, { roughness: 0.4 }), 0, -size * 0.45, size * 0.2);
    tongue.scale.set(1, 0.5, 0.6);
    this.group = group(dark, tongue);
    this.group.position.set(...at);
    this.group.scale.set(0.6, 0.02, 0.6);
    this.group.visible = false;
    // Where its words come from: the close-up's bubble points here (outfit.ts, mouthOf).
    this.group.userData.speaksFrom = true;
    head.add(this.group);
  }
  set(k: number, shape: MouthShape = "open") {
    const { x, y, z } = MOUTH_SHAPES[shape], tall = k * y;
    this.group.visible = tall > 0.03;
    this.group.scale.set(0.55 + k * (x - 0.55), Math.max(0.02, tall), 0.6 + k * (z - 0.6));
  }
  /** Open as it says what it says (f.mouth, in f.shape), or by `other` (a yawn, a bite), whichever is more. */
  say(f: SoulFrame, other = 0) {
    if (f.mouth >= other) this.set(f.mouth, f.shape);
    else this.set(other);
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
  // Its mouth says what it says (f.mouth), and yawns.
  mouth?.say(f, Math.max(yawn * 0.9, again > 0 ? bump(again) * f.awake : 0));
}

// -------------------------------------------------------------------- head

/** What a young form changes in the first one's own body (forms/; Chi, 2026-12-12: 少年). */
export type Young<T> = (parts: T) => void;

/* 小貓熊: asleep across the top of her like a hat, its ringed tail over the edge. (Made finer, Chi, 2026-12-15: souls/pandaShape.ts.) */
export function buildRedPanda(young?: Young<{ look: Animal; face: THREE.Group; front: (x: number, y: number) => number; held: THREE.Group; tail: Tendril; paws: THREE.Object3D[]; root: THREE.Group }>): THREE.Object3D {
  const rust = fox(PANDA.fur), dark = fox(PANDA.dark, 0.7), black = fox(PANDA.dark, 0.5);
  const made = pandaHeadShape({ coat: PANDA, eyes: PANDA_EYES[young ? 1 : 0], grown: young ? 0.35 : 0, ears: young ? 0.46 : 0.42, ruff: young ? 0.75 : 0.6 }), { look } = made;
  const mouth = new Mouth(look.head, made.mouth, 0.07);
  const face = group(look.group);
  face.scale.setScalar(0.54);
  face.position.set(-0.24, 0.02, 0.1);
  const UP = [0, 0.66, 0.2] as const, DOWN = [-0.04, 0.5, 0.3] as const;
  look.group.position.set(...UP);

  // Lying on its belly: its back round, its flanks rust, black underneath.
  const body = group(
    tube(rust, [[-0.36, 0.02, 0.02], [-0.2, 0.03, 0], [0.1, 0.03, -0.01], [0.32, -0.02, 0.02]], [0.165, 0.205, 0.232, 0.19], 12),
    ball(rust, [-0.28, 0.03, 0.03], [0.18, 0.18, 0.2]),
    tube(dark, [[-0.36, -0.13, 0.12], [-0.04, -0.135, 0.15], [0.26, -0.13, 0.12]], [0.12, 0.125, 0.11], 8),
  );
  body.position.set(0.14, 0.25, -0.02);
  const haunch = group(ball(rust, [0, 0.0, 0], [0.19, 0.2, 0.2]), ball(dark, [-0.02, -0.1, 0.1], [0.15, 0.1, 0.12]));
  haunch.position.set(0.42, 0.23, 0.09);
  const chest = ball(dark, [-0.17, 0.2, 0.15], [0.19, 0.16, 0.15]);
  const foot = (size: number, x: number, y: number) => { const one = foxFoot(black, size); one.rotation.set(x, y, 0); return one; };
  const paws = [-0.42, -0.1].map((x, i) => {
    const side = i ? 1 : -1, paw = group(tube(black, [[side * -0.02, 0.07, -0.2], [0, 0.03, -0.08], [0, 0, 0.0]], [0.084, 0.07, 0.062], 7), foot(0.084, 0.1, -side * 0.2));
    paw.position.set(x, 0.1, 0.35);
    return paw;
  });
  const hind = group(tube(black, [[0.03, 0.12, -0.1], [0.01, 0.05, -0.02], [0, 0, 0]], [0.09, 0.07, 0.058], 7), foot(0.082, 0.35, 0.15));
  hind.position.set(0.36, 0.05, 0.35);
  hind.rotation.set(-0.1, 0, 0.12);
  const tail = new Tendril(pandaBrush(pandaRings(5)), 0.88, pandaTail(0.1), 24, 12);
  const held = group(tail.mesh);
  held.position.set(0.5, 0.2, 0.3);
  held.rotation.set(-0.42, 0, -2.75);
  tail.pose(-0.25, 0.08, 0.6);
  const root = finerSkin(group(body, haunch, chest, ...paws, hind, held, face));
  young?.({ look, face, front: made.face, held, tail, paws, root });
  const bamboo = named("life-bamboo", realNow(bambooShoot(0.36, 0.021), 0.25));

  return grows(alive(root, piece => {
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
      look.head.add(put(sprout(), 0.2, 0.43, 0.12, 0.72, 0.2, 0, -0.3));
      if (stage > 1) face.add(put(wreath(0.46, [0xffffff, 0xff9fb8, 0xffd25a], 0.2, 11), 0, 0.28, 0.14, 1, 0.5));
    },
  });
}

/* 變色龍: it takes the colours of whatever else she has on. (Made finer, Chi,
   2026-12-15: a leaf that walks, its eyes in their turrets, its hands round
   its twig; souls/chameleonShape.ts.) */
export function buildChameleon(young?: Young<{ body: THREE.Group; head: ChamHead; tail: Tendril; tailRoot: THREE.Group; dress: ChamDress }>): THREE.Object3D {
  const grown = young ? 1 : 0, d = chamDress({ scale: 0.0145, nose: [-0.5, 0.42, 0.12] });
  const main = d.hide(GREEN), pale = d.hide(LIME), moss = d.hide(MOSS), dark = d.hide(BACK);
  // Tall and thin, its back arched: dark bands down it, a pale line along it.
  const back = (x: number) => 0.365 + 0.196 * Math.sqrt(Math.max(0, 1 - ((x - 0.02) / 0.3) ** 2));
  const body = group(
    ball(main, [0.02, 0.365, 0], [0.29, 0.195, 0.118]), ball(main, [-0.17, 0.38, 0], [0.14, 0.145, 0.105]), ball(main, [0.2, 0.335, 0], [0.13, 0.125, 0.095]),
    ball(pale, [0.0, 0.25, 0], [0.22, 0.085, 0.084]), ball(dark, [0.02, 0.48, 0], [0.22, 0.084, 0.07]),
    ...[-0.12, -0.02, 0.08, 0.18].map(x => ball(moss, [x, 0.385, 0], [0.034, (back(x) - 0.385) + 0.008, 0.12 * Math.sqrt(Math.max(0.1, 1 - ((x - 0.02) / 0.3) ** 2)) + 0.007])),
    ...([-1, 1] as const).map(side => ball(pale, [0.02, 0.385, side * 0.098], [0.2, 0.02, 0.036])),
  );
  if (!grown) body.add(...spines(d, Array.from({ length: 12 }, (_, i) => { const x = -0.22 + i * 0.041; return [[x, back(x) - 0.004, 0], [(x - 0.02) * 0.9 + 0.25, 1, 0]] as const; }), 0.044));
  const face = chamHead(grown, d, { scale: 0.38, at: [0, 0, 0], turn: 0.78 });
  face.face.rotation.y = -Math.PI / 2;
  // It looks along its twig, and a little at the reader.
  const aim = group(face.face);
  aim.rotation.y = 0.55;
  const head = group(tube(main, [[0.12, -0.03, 0], [0.04, -0.02, 0.0], [-0.04, 0, 0.01]], [0.11, 0.105, 0.1], 5, 9), aim);
  head.position.set(-0.3, 0.43, 0);
  const legs = ([[-0.185, 1], [0.15, 1], [-0.14, -1], [0.2, -1]] as const).map(([x, side]) => {
    const elbow = x < 0 ? -0.035 : 0.045, z = 0.026 - side * 0.065, hand = mitten(d, main, 0.06, { claws: false });
    hand.position.set(0, -0.128, z);
    const leg = group(tube(main, [[0, 0.05, 0], [elbow, -0.03, side * 0.05], [elbow * 0.2, -0.095, z * 0.6], [0, -0.13, z]], [0.052, 0.04, 0.029, 0.025], 10, 8), hand);
    leg.position.set(x, 0.275, side * 0.065);
    return leg;
  });
  const { tail, pose: coil } = coiledTail(d.banded(bands(7, { wide: 0.4 })), 1.0, 0.07, { rings: 34 });
  const root = group(tail.mesh);
  root.position.set(0.27, 0.34, 0);
  root.rotation.z = -Math.PI / 2 + 0.1;
  young?.({ body, head: face, tail, tailRoot: root, dress: d });
  // A twig to hold: it would not like to slip.
  const bark = phys(0x6f4c2c, { roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.5 });
  const twig = vine([[-0.64, 0.085, 0.02], [-0.3, 0.115, 0.03], [0.1, 0.1, 0.02], [0.5, 0.12, 0.03]], 0.031, bark, { segments: 18, around: 8, tip: 0.72 });
  const buds = ([[-0.58, 0.1, 0.8, 0.17], [-0.63, 0.075, 2.2, 0.13], [0.45, 0.13, -0.5, 0.17], [0.5, 0.11, -1.9, 0.12]] as const).map(([x, y, a, l], i) => {
    const one = jadeLeafOf({ length: l, width: l * 0.54, fold: 0.18, curl: 0.16, teeth: 5, seed: i + 1, colour: blush(0x0a5030, 0x4cb84e) }, d.leaf);
    one.position.set(x, y, 0.03); one.rotation.set(0.2, 0, a);
    return one;
  });

  const clamp = tubeClamp(std(0x8a6a45, 0.1, 0.7), 0.02);
  return grows(alive(finerSkin(group(clamp, twig, ...buds, body, head, ...legs, root)), piece => {
    const tongue = new Tendril(d.tongue, 1, t => (t > 0.9 ? 0.03 : 0.013), 10, 8);
    const lash = piece.bring(aim, group(tongue.mesh));
    const from = { x: -face.lips[2] * 0.38 + 0.03, y: face.lips[1] * 0.38 };
    lash.position.set(from.x, from.y, 0);
    const moth = insect("moth");
    const prey = piece.bring(aim, group(moth.group));
    const sparkle = new Motes(piece, aim, 8, shapes.octahedron(0.014, 0), std(0xfff0b0, 0, 0.4, { emissive: 0xfff0b0, emissiveIntensity: 0.8 }));
    const gulp = new Spring(0, 3, 0.35);
    const colours = changing(piece, body.parent!, d), watch = watching(piece, face.turrets, 3);
    return f => {
      colours(f);
      const hunt = f.awake > 0.6 ? f.act(3, 9, 3.4) : -1;
      const px = -0.64, py = 0.1;
      let reach = 0;
      prey.visible = hunt >= 0 && hunt < 0.86;
      if (hunt >= 0) {
        const come = smooth(hunt / 0.5);
        const out = clamp01((hunt - 0.66) / 0.05), back2 = clamp01((hunt - 0.73) / 0.11);
        reach = out * (1 - back2);
        let x = mix(-1.0, px, come) + Math.sin(f.t * 5) * 0.04, y = mix(0.62, py, come) + Math.sin(f.t * 7) * 0.03;
        if (hunt > 0.72) { x = mix(px, from.x, back2); y = mix(py, from.y, back2); }
        prey.position.set(x, y, 0);
        prey.scale.setScalar(0.085 * (1 - smooth((back2 - 0.8) * 5)) * smooth(hunt * 12));
        prey.rotation.set(0.5, 0.4, 0);
        moth.fly(f, hunt > 0.72 ? 0 : 1);
        if (reach > 0) {
          const dx = px - from.x, dy = py - from.y;
          lash.rotation.z = Math.atan2(-dx, dy);
          tongue.pose(0, 0.02, f.t * 30, 0, Math.hypot(dx, dy) * Math.max(0.02, reach));
        }
        if (back2 > 0.95 && hunt < 0.88) gulp.v = 3.2;
      }
      lash.visible = reach > 0.02;
      const swallow = gulp.to(0, f.dt);
      piece.size(body, 1 - swallow * 0.04, 1 + swallow * 0.06 + Math.sin(f.t * 1.6) * 0.012, 1 + swallow * 0.12);
      // Its lids and its head are its own; each eye looks for itself, until there is something to look at.
      const aiming = hunt >= 0.15 && hunt < 0.72;
      face.look.live(f, 4, smooth(f.awake * 1.3));
      if (aiming) { face.look.head.rotation.set(-0.06, 0, 0); for (const [i, eye] of face.turrets.entries()) piece.turn(eye, -0.1, i ? -0.5 : 0.5, 0); } else watch(f);
      face.mouth.say(f, reach > 0.02 ? 0.7 : 0);
      piece.turn(head, 0, 0, (1 - f.awake) * 0.2 + Math.sin(f.c * 0.7) * 0.04 - (hunt > 0.5 && hunt < 0.72 ? 0.08 : 0));
      // It sways, as a leaf would: nobody is fooled.
      const sway = Math.sin(f.t * 2.2) * 0.022 * f.awake;
      for (const part of [body, root, head]) piece.move(part, sway, Math.abs(sway) * 0.2, 0);
      legs.forEach((leg, i) => piece.turn(leg, 0, 0, sway * 3 + Math.sin(f.c * 1.4 + i * 1.6) * 0.05 * f.awake));
      coil(0.86 + Math.sin(f.c * 0.6) * 0.14 - f.joy * 0.35, f.t);
      sparkle.show(f.joy > 0.02);
      for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU, r = 0.2 + (1 - f.joy) * 0.35; sparkle.set(i, Math.cos(a) * r, 0.05 + Math.sin(a) * r, 0.2, f.joy, f.t * 3, i); }
    };
  }), {
    fixed: [clamp],
    keep(stage) {
      aim.add(put(leafOf(0x7cc35a), 0.2, 0.2, 0, 0.3, 0, Math.PI / 2, -1.1), put(leafOf(0x5dab4e), 0.16, 0.2, 0, 0.24, 0, Math.PI / 2, 0.7));
      if (stage > 1) twig.parent!.add(put(flower(0xffa3c2), -0.5, 0.155, 0.06, 0.2), put(flower(0xffffff), -0.6, 0.12, 0.08, 0.15), put(flower(0xffa3c2), 0.46, 0.17, 0.06, 0.18, 0, 0.3));
    },
  });
}

/* 寄居蟹: her hat is its house. Startled, nobody is home. Its shape is souls/crabShape.ts. */
export function buildHermitCrab(stage: 0 | 1 = 0): THREE.Object3D {
  const d = crabDress({ lit: 0.62, scale: 0.0115 });
  const home = turban(d);
  const { shell } = home;
  // An anemone it has carried from house to house.
  const coral = phys(0xf2707a, { roughness: 0.4, clearcoat: 0.4 }), tips = phys(0xffc2bd, { roughness: 0.45 });
  const anemone = group(mesh(shapes.cylinder(0.036, 0.056, 0.075, 14), coral, 0, 0.004, 0), mesh(shapes.sphere(0.038, 14, 8), tips, 0, 0.036, 0));
  anemone.children[1].scale.y = 0.4;
  const fronds = Array.from({ length: 12 }, (_, i) => { const one = new Tendril(i % 3 ? coral : tips, i % 2 ? 0.1 : 0.12, t => 0.0105 * (1 - t * 0.3) + 0.0035 * smooth((t - 0.7) * 4), 6, 6); const a = (i / 12) * TAU, r = i % 2 ? 0.034 : 0.026; one.mesh.position.set(Math.cos(a) * r, 0.036, Math.sin(a) * r); one.mesh.rotation.y = -a; one.pose(0.5, 0.1, i); anemone.add(one.mesh); return one; });
  const seat = home.on(0.862, -0.34, 0.012);
  anemone.position.set(...seat.at);
  anemone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...seat.out));
  shell.add(anemone);
  // Older, a spire of crystal has grown from its tip, and more of it along the seam.
  if (stage) {
    const tip = home.on(0.03, 0).at, apex: V3 = [0, tip[1] - 0.05, 0];
    shell.add(
      put(setCollar(0.05, 0.03, d.gold, 10), apex[0], apex[1] + 0.014, apex[2]),
      growths([[[0, apex[1], 0], [0, 1, 0], 0.04, 0.27], ...[0, 1, 2, 3, 4].map((i): readonly [V3, V3, number, number] => { const a = i * 1.2566 + 0.3; return [[Math.cos(a) * 0.028, apex[1] + 0.005, Math.sin(a) * 0.028], [Math.cos(a) * 0.62, 1, Math.sin(a) * 0.62], 0.021, 0.12 + (i % 2) * 0.035]; })], d.crystal, 3),
      growths([0.6, 0.615, 0.632, 0.765, 0.778, 0.79, 0.803].map((t, i): readonly [V3, V3, number, number] => { const on = home.on(t, -0.62, -0.006); return [on.at, [on.out[0], on.out[1] + 0.5, on.out[2]], 0.0115 + (i % 3) * 0.003, 0.042 + (i % 3) * 0.02]; }), d.crystal, 9),
    );
  }
  shell.rotation.set(-0.2, -0.1, 0.14);
  shell.position.y = 0.19;
  const house = group(shell);
  house.position.set(-0.1, 0.02, -0.12);

  const head = crabHead(stage, d, { scale: 0.315, at: [0, 0.175, 0], long: stage ? 1.15 : 0.8, feelers: 0.82 });
  const arms = ([[-1, 0.042], [1, 0.084]] as const).map(([side, size]) => {
    const big = side > 0, wrist: V3 = big ? [0.135, -0.03, 0.1] : [-0.105, -0.045, 0.1];
    const hand = clawOf(d, size, side, { fat: big ? 1.08 : 0.92 });
    hand.claw.position.set(...wrist);
    hand.claw.rotation.set(0.16, big ? -0.12 : 0.2, side * (big ? -0.16 : 0.12));
    const arm = group(clawArm([[0, 0, 0], [wrist[0] * 0.62, -0.02, 0.035], wrist], [0.036, 0.034, size * 0.36], d), hand.claw);
    arm.position.set(side * 0.1, 0.115, 0.04);
    return { arm, hand, side };
  });
  const legs = [-1, 1].flatMap(side => [0, 1].map(i => {
    const leg = walkingLeg([[0, 0, 0], [side * 0.1, 0.035, 0.015 - i * 0.02], [side * 0.18, -0.03, 0.05 - i * 0.07], [side * 0.225, -0.112, 0.06 - i * 0.1]], 0.026, d);
    leg.position.set(side * 0.1, 0.112, -0.005 - i * 0.06);
    return leg;
  }));
  // What of it is soft goes back into its house.
  const soft = tube(d.skin(CRAB_PALE, true), [[0, 0.18, -0.07], [-0.01, 0.195, -0.16], [-0.02, 0.215, -0.36]], [0.1, 0.112, 0.08], 8, 10);
  const guest = group(soft, head.face, ...arms.map(one => one.arm), ...legs);
  guest.position.set(0.075, 0, 0.165);
  const all = finerSkin(group(house, guest));
  all.scale.setScalar(1.12);

  return grows(alive(group(all), piece => {
    const lives = crabLives(piece, head, { arms, legs }, 6);
    const out = new Spring(1, 1.6, 0.6);
    const drop = new Spring(0, 2.4, 0.3);
    const bubbles = new Motes(piece, all, 10, shapes.sphere(0.02, 12, 9), phys(0xe6f8ff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.6 }));
    const dust = new Puffs(piece, all, 4, 0xe9dcc6, 0.2);
    let hidden = 0, was = false, x = 0, goal = 0, wait = 3;
    return f => {
      if (f.joy > 0.6 && !was) { hidden = 2.1; drop.v = -1.6; }
      was = f.joy > 0.3;
      hidden = Math.max(0, hidden - f.dt);
      // In at once, and out again an eye at a time.
      const k = clamp01(out.to(hidden > 0.9 ? 0 : hidden > 0 ? 0.4 : mix(0.45, 1, f.awake), f.dt));
      // Gone to look at another house: this one is empty.
      const gone = Math.max(0.001, 1 - f.away);
      piece.size(guest, mix(0.42, 1, k) * gone, mix(0.4, 1, k) * gone, mix(0.5, 1, k) * gone);
      wait -= f.dt * f.awake;
      if (wait < 0) { goal = (hash(f.t) - 0.5) * 0.36; wait = 2.6 + hash(f.t + 1) * 3; }
      const step = k > 0.8 ? Math.sign(goal - x) * Math.min(Math.abs(goal - x), f.dt * 0.12) : 0;
      x += step;
      const walking = Math.abs(step) > 1e-5 ? 1 : 0;
      head.look.live(f, 6, clamp01(k * 1.4) * (f.awake > 0.2 ? 1 : 0.2));
      head.mouth.say(f);
      lives(f, k, walking);
      piece.move(guest, 0, (1 - k) * 0.06 + Math.abs(Math.sin(f.t * 8)) * 0.01 * walking, -(1 - k) * 0.2);
      const fall = drop.to(0, f.dt);
      piece.move(all, x, 0, 0);
      piece.move(house, 0, (k - 1) * 0.035 + fall * 0.05, 0);
      // The house rides on its back: it rocks at every step.
      piece.turn(house, 0, 0, Math.sin(f.t * 8) * 0.05 * walking + fall * 0.5 + Math.sin(f.c * 0.7) * 0.02);
      fronds.forEach((frond, i) => frond.pose(0.35 + Math.sin(f.t * 1.3 + i) * 0.3 + (1 - k) * 0.5, 0.35, f.t * 2 + i * 0.8, 0.2, 0.75 + k * 0.25));
      bubbles.show();
      for (let i = 0; i < 10; i += 1) { const u = (f.t * 0.35 + i / 10) % 1; bubbles.set(i, 0.07 + Math.sin(u * 9 + i) * 0.04 + (hash(i) - 0.5) * 0.1, 0.17 + u * 0.3, 0.42, bump(u) * (0.4 + hash(i + 2) * 0.7) * f.awake * k); }
      for (let i = 0; i < 4; i += 1) dust.set(i, hidden > 1.5 ? (2.1 - hidden) / 0.6 : -1, (i - 1.5) * 0.2, 0.05, 0.3, 0.45, 1.4);
    };
  }), {
    keep(stage) {
      const flag = home.on(0.06, -0.4, 0).at;
      shell.add(put(pennant(0x2f7fd6), flag[0], flag[1] + 0.02, flag[2], 0.26, 0, 0.3, -0.12));
      if (stage > 1) shell.add(put(porthole(), 0.05, 0.2, 0.2, 0.1, -0.3, 0.3), put(chimney(), -0.1, 0.33, -0.02, 0.17, 0, 0, 0.3));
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
    const flakes = new Motes(piece, face, 6, shapes.octahedron(0.028, 0), phys(0xffffff, { roughness: 0.5 }));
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
export function buildGoldfishBowl(stage: 0 | 1 = 0): THREE.Object3D {
  const gold = brass();
  const R = 0.185, LEVEL = 0.06;
  const pendant = group();
  pendant.position.set(0, -0.35, 0.12);
  const glass = mesh(shapes.sphere(R, 40, 28), phys(0xf2fbff, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 1.4 }));
  glass.renderOrder = 3;
  const inner = R * 0.945;
  const sea = phys(0x3aa9de, { roughness: 0.03, clearcoat: 0.6, transparent: true, opacity: 0.24, depthWrite: false });
  const bodyOfWater = mesh(shapes.sphere(inner, 36, 18, 0, TAU, Math.acos(LEVEL / inner), Math.PI - Math.acos(LEVEL / inner)), sea);
  const face = mesh(shapes.circle(Math.sqrt(inner * inner - LEVEL * LEVEL), 36), phys(0xc9f1ff, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), 0, LEVEL, 0);
  face.rotation.x = -Math.PI / 2;
  bodyOfWater.renderOrder = 1; face.renderOrder = 2;
  const water = group(bodyOfWater, face);
  const stone5 = [0xf1e2c4, 0xd9b98a, 0xffffff, 0xe8907a, 0x9fc2d6].map(c => glaze(c, 0.4));
  const floor = bake(group(...Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, r = Math.sqrt(i / 26) * 0.1; const stone = mesh(shapes.sphere(0.015 + hash(i) * 0.009, 8, 6), stone5[i % 5], Math.cos(a) * r, -Math.sqrt(Math.max(0, (inner - 0.016) ** 2 - r * r)) + 0.004, Math.sin(a) * r); stone.scale.y = 0.7; return stone; })));
  const weed = [0, 1, 2].map(i => { const one = new Tendril(phys(0x4fae5a, { roughness: 0.4 }), 0.15 - i * 0.025, t => 0.0085 * (1 - t * 0.7), 10, 5); one.mesh.position.set(-0.075 + i * 0.018, -0.145 + i * 0.004, -0.035 + i * 0.03); one.pose(0.15, 0.3, i); return one; });
  // Its shape and its scales are souls/fishShape.ts and fishLook.ts, the same at every age.
  const one = goldfish(stage, fishDress({ lit: 0.5, scale: 0.019, much: 0.4, which: 2 }), { veil: stage ? 0.74 : 0.5, fine: 0.6, barbels: stage ? 0.22 : 0 });
  const swimmer = group(finerSkin(one.group));
  swimmer.scale.setScalar(stage ? 0.178 : 0.16);
  swimmer.position.set(0.0, -0.035, 0.055);
  swimmer.rotation.y = -0.35;
  const collar = mesh(shapes.torus(0.052, 0.013, 10, 28), gold, 0, R * 0.965, 0); collar.rotation.x = Math.PI / 2;
  const cork = mesh(shapes.cylinder(0.046, 0.04, 0.05, 18), std(0xc99a64, 0, 0.9), 0, R + 0.012, 0);
  const bail = mesh(shapes.torus(0.03, 0.009, 8, 22), gold, 0, R + 0.055, 0);
  pendant.add(floor, ...weed.map(w => w.mesh), swimmer, water, glass, collar, cork, bail);

  return grows(alive(group(fineChain(gold), pendant), piece => {
    const bubbles = new Motes(piece, pendant, 12, shapes.sphere(0.0075, 7, 5), phys(0xf2fcff, { roughness: 0.05, clearcoat: 1 }));
    const drops = new Motes(piece, pendant, 10, shapes.sphere(0.009, 7, 5), phys(0xbdeeff, { roughness: 0.05, clearcoat: 1 }));
    const ring = new Ripple(piece, water, 0xffffff, 0.02, 0.13, [0, LEVEL + 0.002, 0], true);
    const crumbs = new Motes(piece, pendant, 4, shapes.sphere(0.0055, 6, 5), std(0xb5653a, 0, 0.7));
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
export function buildJellyfish(stage: 0 | 1 = 0): THREE.Object3D {
  const silver = std(0xdfe6ee, 0.9, 0.2), d = jellyDress({ clear: 0.5, lit: stage ? 1 : 0.85 });
  const shape: Bell = { r: 0.146, tall: 0.15, lobes: 16, flare: 0.07, deep: 0.13, rows: 14, cols: 64 };
  const bell = jellyBell(shape, d.bell), lining = jellyBell({ ...shape, r: 0.124, tall: 0.128, flare: -0.04, deep: 0.04, plain: true, rows: 8, cols: 32 }, d.lining);
  bell.renderOrder = 2;
  lining.renderOrder = 1;
  const heart = jellyHeart(0.082, d.heart);
  heart.position.y = 0.074;
  const dome = group(heart, lining, bell);
  dome.position.y = -0.02;
  // Older, a light stands at each lappet of its rim and a stone on its crown.
  if (stage) {
    dome.add(...Array.from({ length: 16 }, (_, i) => { const [x, y, z] = onBell(shape, 0.99, ((i + 0.5) / 16) * 2 - 1); return mesh(shapes.sphere(0.0062, 8, 6), i % 2 ? d.lamp : d.pearl, x, y, z); }));
    const jewel = put(setGem(0.019, d.crystal, d.metal, { sides: 8, claws: 5 }), 0, 0.156, 0);
    jewel.rotation.x = -Math.PI / 2;
    dome.add(jewel, ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return put(dewdrop(0.0085, d.glass), Math.cos(a) * 0.148, -0.034, Math.sin(a) * 0.148); }));
  }
  const below = hanging(d, 0.134, stage ? 0.44 : 0.4, { threads: stage ? 14 : 12, arms: 4, wide: stage ? 0.075 : 0.066, fine: 1.2 });
  below.all.position.y = -0.03;
  const body = group(dome, below.all);
  body.position.y = -0.3;
  const line = mesh(shapes.cylinder(0.004, 0.004, 0.13, 6), silver, 0, -0.11, 0);

  return grows(alive(group(jumpRing(0.028, 0.009, silver), line, body), piece => {
    const glow = new Glow(piece, dome, 0x8fd0ff, 0.8, [0, 0.02, 0]);
    const spots = new Motes(piece, dome, 18, shapes.sphere(0.006, 8, 6), std(0xe8fbff, 0, 0.3, { emissive: 0xbff0ff, emissiveIntensity: 1 }));
    const bubbles = new Motes(piece, body, 8, shapes.sphere(0.008, 8, 6), phys(0xeafaff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.7 }));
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
      /* No mouth (Chi, 2026-12-20: 用身體別的部分跟著念): its bell says each
         syllable, drawn in and up, and its heart and light swell with it. */
      const talk = f.mouth;
      const r = 1 - squeeze * 0.24 - talk * 0.13;
      piece.size(dome, r, 1 + squeeze * 0.22 + talk * 0.11, r);
      piece.size(heart, 1 + Math.sin(f.t * 2.4) * 0.06 + talk * 0.16);
      // What trails hears of it late, and its threads go in and out with its rim.
      const late = smooth(clamp01((k - 0.1) / 0.3)) * (1 - smooth(clamp01((k - 0.45) / 0.5)));
      below.wave(f.t, f.joy, late);
      below.threads.forEach((one, i) => { const a = (i / below.threads.length) * TAU + 0.3; one.mesh.position.x = Math.sin(a) * 0.134 * r; one.mesh.position.z = Math.cos(a) * 0.134 * r; });
      // Touched, a light runs down it from the crown.
      const alarm = 1 - f.joy;
      spots.show();
      for (let i = 0; i < 18; i += 1) {
        const ring = Math.floor(i / 6), a = (i / 6) * TAU + ring * 0.5, t = 0.35 + ring * 0.42;
        const on = f.joy > 0.02 ? bump(clamp01((alarm * 2.2 - ring * 0.35) / 0.8)) * 1.7 : 0;
        spots.set(i, Math.cos(a) * Math.sin(t) * 0.15, Math.cos(t) * 0.154, Math.sin(a) * Math.sin(t) * 0.15, 0.45 + 0.4 * Math.sin(f.t * 2 + i) + on);
      }
      /* Brightest at the full moon, as the sea is; never so bright that the
         bell in front of it goes white (2026-12-11, seen close up at night). */
      glow.set(0.1 + f.night * 0.1 + moonLit(f.world.moon) * 0.1 + squeeze * 0.12 + f.joy * 0.35 + talk * 0.3);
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
    const geometry = shapes.plane(1, 1, 24, 6);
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

/* 蝙蝠: up when you are asleep. It does not see what is upside down about it.
   (Made finer, Chi, 2026-12-15: ears folded like fans, fingers in its wings,
   feet that hold on; souls/batShape.ts.) `stage` 1 is its first form
   (forms/bat.ts): amethyst at the points of its ears, a hollow stone for a
   clasp. */
export function buildBat(stage: 0 | 1 = 0): THREE.Object3D {
  const d = batDress();
  const head = batHead(stage, d, { scale: 0.214, at: [0, 0.362, 0.018], ears: stage ? 0.84 : 0.78, hung: true }), { look } = head;
  const trunk = group(
    tube(d.fur, [[0, 0.085, 0], [0, 0.15, 0], [0, 0.23, 0], [0, 0.3, 0.004]], [0.036, 0.062, 0.068, 0.05], 10, 10),
    ball(d.face, [0, 0.2, 0.028], [0.05, 0.075, 0.048]),
    // Its mantle, hanging the way it hangs: toward its feet only as far as it has to.
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, c = Math.cos(a), s = Math.sin(a), far = i > 1 && i < 9 ? 0.078 : 0.092; return lock(d.mantle, [s * 0.04, 0.312, c * 0.04], [s * far, 0.252 + (i % 2) * 0.012, c * 0.092], 0.027, [s * 0.016, 0.012, c * 0.016], 0.14); }),
  );
  const feet = [-1, 1].map(side => put(group(tube(d.limb, [[side * 0.002, 0.085, 0], [0, 0.05, 0.002], [0, 0.026, 0.004]], [0.017, 0.0115, 0.0085], 6, 7), hangingFoot(d, 0.0092, 0.0125, [0, 0.034, 0.004])), side * 0.026, 0.002, 0));
  const wings = wingsOf(d, { width: 0.37, height: 0.262, wrap: 0.093 });
  for (const wing of wings) wing.mesh.position.set(0, 0.288, 0);
  if (stage) {
    earTips(head, d, { r: 0.074, h: 0.34 });
    wings.forEach((wing, i) => wing.thumb.add(growths([[[0, 0, 0], [(i ? 1 : -1) * 0.3, 1, 0.35], 0.0078, 0.04]], d.crystal, i)));
  }
  const creature = group(trunk, head.face, ...feet, ...wings.map(wing => wing.mesh));
  if (stage) creature.add(put(cave(d, 0.03, { n: 7, seed: 2 }), 0, 0.268, 0.103, 1, -0.1));
  // Built standing: it is the whole of it that is turned over.
  const flip = group(finerSkin(creature));
  flip.rotation.z = Math.PI;
  flip.scale.setScalar(1.12);
  flip.position.y = -0.07;
  // The bar it hangs from: obsidian, capped with gold.
  const rod = turnedStone([[0, -0.074], [0.0094, -0.074], [0.0086, 0], [0.0094, 0.074], [0, 0.074]], BAT_NIGHT, d.stone, 8);
  const perch = group(jumpRing(0.03, 0.009, d.gold), put(group(rod, ...[-0.07, 0, 0.07].map(y => put(setCollar(0.0124, 0.012, d.gold, 8), 0, y, 0))), 0, -0.072, 0, 1, 0, 0, Math.PI / 2));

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
      // Its mouth was made and never opened: it says its words now.
      head.mouth.say(f);
      piece.size(trunk, 1 + Math.sin(f.t * 1.4) * 0.03);
      feet.forEach(foot => { foot.visible = away < 0.4; });
      const cry = f.act(7, 5, 1.2);
      calls.forEach((call, i) => call.set(cry >= 0 && up > 0.3 ? clamp01(cry * 1.5 - i * 0.2) || -1 : -1, 0.6));
      moonGlow.set(f.night * up * 0.5);
    };
  }), {
    keep(stage) {
      creature.add(put(bow(0xd8364a), 0, 0.272, 0.112, 0.15));
      if (stage < 2) return;
      const charm = group(mesh(shapes.cylinder(0.0025, 0.0025, 0.07, 5), d.gold, 0, -0.035, 0), put(moonAndStar(), 0, -0.1, 0, 0.085));
      perch.add(put(charm, 0.066, -0.076, 0.005));
      return f => { charm.rotation.z = Math.sin(f.t * 1.4) * 0.14 + f.joy * Math.sin(f.t * 9) * 0.3; };
    },
  });
}

// --------------------------------------------------------------------- pin

/* 蜂鳥: seventy beats a second to stand perfectly still. (Made finer, Chi,
   2026-12-15: feathers that throw back their colour, a needle of a bill, a
   flower of silk over jade; souls/hummingbirdLook.ts.) */
export function buildHummingbird(young?: Young<{ bird: THREE.Group; inner: THREE.Group; head: HummerHead; rump: THREE.Group; streamers: Tail[]; dress: HummerDress }>): THREE.Object3D {
  const grown = young ? 1 : 0, d = hummerDress({ scale: 0.032 });
  // The flower it has chosen, on a stem pinned to her, its mouth held up to the bird.
  const stem = vine([[-0.2, -0.3, 0.0], [-0.225, -0.16, 0.03], [-0.215, -0.02, 0.08], [-0.17, 0.085, 0.13]], 0.0125, d.stem, { segments: 14, around: 7, tip: 0.7 });
  const leafy = ([[-0.214, -0.2, 0.012, 1.0, 0.19], [-0.222, -0.1, 0.05, -1.05, 0.16]] as const).map(([x, y, z, a, l]) => {
    const one = jadeLeafOf({ length: l, width: l * 0.56, fold: 0.18, curl: 0.16, teeth: 6, seed: a + 3, colour: blush(0x0a5030, 0x4cb84e) }, d.leaf);
    one.position.set(x, y, z); one.rotation.set(0.25, 0, a);
    return one;
  });
  const bloom = trumpet(d, 0.185, { seed: 2 });
  bloom.position.set(-0.17, 0.085, 0.13);
  bloom.rotation.set(-0.18, 0, -1.02);

  const stemPin = mesh(shapes.cylinder(0.012, 0.012, 0.16, 8), brass(), -0.208, -0.17, -0.05);
  stemPin.rotation.x = Math.PI / 2;

  // The bird in its own frame, facing +Z; hovering, it stands half up, its tail under it.
  const main = d.coat(HUMMER.main), pale = d.coat(CREAM);
  const trunk = [
    tube(main, [[0, -0.088, -0.083], [0, -0.04, -0.042], [0, 0.014, 0.002], [0, 0.062, 0.03]], [0.02, 0.048, 0.056, 0.042], 12, 12),
    ball(main, [0, 0.02, -0.002], [0.058, 0.056, 0.054]),
    tube(pale, [[0, -0.06, -0.034], [0, -0.016, 0.014], [0, 0.034, 0.036]], [0.026, 0.044, 0.04], 8, 10),
  ];
  const head = hummerHead(grown, d, { scale: 0.15, at: [0, 0.112, 0.05], bill: 0.98, gorget: 9 });
  head.face.rotation.y = 0.3;
  const rump = feathers([-2, -1, 0, 1, 2].map(i => ({ from: [i * 0.004, 0, Math.abs(i) * -0.0015] as V3, angle: -Math.PI / 2 + i * 0.2, length: 0.15 - Math.abs(i) * 0.006, width: 0.038, stops: i % 2 ? TAIL : COVERT_GREEN, point: 0.1, droop: 0.05, seed: i + 5, rows: 5 })), d.quills);
  const fan = group(rump);
  fan.position.set(0, -0.08, -0.076); fan.rotation.x = 0.62;
  const wings = ([-1, 1] as const).map(side => {
    const wing = group(openWing({ span: 0.3, side, quills: d.quills, flight: FLIGHT, coverts: COVERT_GREEN, coat: main, up: 0.25, point: 0.55, hand: 8, arm: 4 }));
    wing.position.set(side * 0.034, 0.05, -0.008);
    wing.rotation.set(0, side * 0.95, side * 0.62);
    return wing;
  });
  // Two small feet, tucked up.
  const feet = ([-1, 1] as const).map(side => group(tube(d.leg, [[side * 0.02, -0.045, 0.02], [side * 0.021, -0.066, 0.034], [side * 0.02, -0.07, 0.05]], [0.0055, 0.0045, 0.003], 4, 5)));
  const inner = group(...trunk, head.face, fan, ...wings, ...feet);
  // It looks at its flower, and a little at the reader.
  inner.rotation.y = -Math.PI / 2 + 0.27;
  const bird = group(inner);
  bird.scale.setScalar(1.25);
  const AT = new THREE.Vector3(0.27, 0.07, 0.04);
  bird.position.copy(AT);
  const streamers: Tail[] = [];
  young?.({ bird, inner, head, rump: fan, streamers, dress: d });

  return grows(alive(finerSkin(group(stemPin, stem, ...leafy, bloom, bird)), piece => {
    const blur = ([-1, 1] as const).map(side => { const disc = piece.bring(inner, mesh(sweptBy(0.27, side > 0 ? -0.2 : Math.PI - 1.3, 1.5), phys(0x58dcc0, { roughness: 0.4, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, vertexColors: true }))); return disc; });
    const nectar = new Motes(piece, bloom, 6, shapes.sphere(0.008, 8, 6), phys(0xffd66b, { roughness: 0.05, clearcoat: 1 }));
    const flash = new Glow(piece, bird, 0xff5a8c, 0.16, [-0.1, 0.06, 0.06]);
    const at = AT.clone(), goal = AT.clone(), was = new THREE.Vector3();
    const PLACES = [AT, new THREE.Vector3(0.36, 0.25, 0.14), AT, new THREE.Vector3(0.1, 0.34, 0.2), AT, new THREE.Vector3(0.38, -0.08, 0.14)];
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
      piece.turn(bird, 0, place % 2 ? 0.5 + Math.sin(f.t * 2) * 0.4 + (f.look ? 0.3 : 0) : 0, tilt - perched * 0.2);
      const beat = Math.sin(f.t * 61);
      wings.forEach((wing, i) => { const side = i ? 1 : -1; piece.turn(wing, 0, mix(side * beat * 0.5, side * 0.5, perched), mix(side * Math.cos(f.t * 61) * 0.22, -side * 1.1, perched)); });
      blur.forEach((disc, i) => { const side = i ? 1 : -1; disc.visible = hover > 0.4; disc.position.set(side * 0.034, 0.05, -0.008); disc.rotation.set(0, side * (0.95 + beat * 0.1), side * 0.35); });
      // Its face is its own: it looks about, blinks and sleeps (souls/creatures.ts); drinking, it keeps to the flower.
      head.look.live(f, 5, smooth(hover * (0.3 + f.awake)));
      if (drinking) head.look.head.rotation.set(Math.sin(f.t * 16) * 0.02, 0, 0);
      head.mouth.say(f);
      piece.size(fan, 1 + f.joy * 0.8 + Math.min(0.6, Math.abs(tilt)) + Math.max(0, Math.sin(f.c * 1.7)) * 0.3, 1, 1);
      streamers.forEach((one, i) => one.tail.pose(one.bend + Math.sin(f.t * 1.9 + i) * 0.1 + tilt * 0.3, one.wave + 0.04 * hover, f.t * 3 + one.phase));
      piece.turn(bloom, 0, 0, drinking ? Math.sin(f.t * 7) * 0.03 : Math.sin(f.t * 1.1) * 0.04);
      piece.size(bloom, 1 + (drinking ? Math.sin(f.t * 8) * 0.02 : 0));
      nectar.show();
      for (let i = 0; i < 6; i += 1) { const u = (f.t * 0.7 + i / 6) % 1; nectar.set(i, Math.sin(u * 9 + i) * 0.012, 0.2 + u * 0.12, Math.cos(u * 7 + i) * 0.012, drinking ? bump(u) : 0); }
      flash.set(Math.max(0, Math.sin(f.t * 2.1)) ** 5 * 0.8 * hover);
    };
  }), {
    keep(stage) {
      const second = bloom.clone(true);
      put(second, -0.205, -0.07, 0.09, 0.72, -0.18, 0, 0.75);
      stem.parent!.add(second);
      if (stage > 1) stem.parent!.add(put(twigNest(), -0.2, -0.31, 0.06, 0.24, 0.25));
    },
  });
}
const resting = new THREE.Vector3(-0.12, 0.0, 0.12);

// ------------------------------------------------------------------ charms

/* 章魚: eight arms, and all of them are fond of you. */
export function buildOctopus(stage: 0 | 1 = 0): THREE.Object3D {
  const silver = std(0xd8dee6, 0.9, 0.22), d = octoDress({ lit: 0.62, scale: 0.0125 }), skin = d.flesh(CORAL);
  const head = octoHead(stage, d, { scale: 0.31, at: [0, -0.015, 0.005] }), { mantle } = head;
  const body = group(head.face);
  // A stone on its crown, a little brass about it: older, it has begun to collect.
  if (stage) {
    const jewel = setGem(0.1, d.crystal, d.brass, { sides: 10, claws: 6 });
    jewel.position.set(...head.crown([0, 0.35, 1], 0.015));
    jewel.rotation.x = -0.34;
    mantle.add(jewel);
  }
  // (No finer at its tip than its skin can be drawn.)
  const thick = (t: number) => thickness(0.036, t, 0.28);
  const arms = Array.from({ length: 8 }, (_, i) => {
    const one = new Tendril(skin, i === 1 || i === 6 ? 0.44 : 0.38, thick, 20, 9);
    const a = -1.35 + (i / 7) * 2.7;
    one.mesh.position.set(Math.sin(a) * 0.085, -0.075 - Math.cos(a) * 0.012, 0.03 * Math.cos(a * 2));
    return { one, a };
  });
  // Two rows of cups to each, one a half step behind the other.
  const CUPS = 9;
  const suckers = new THREE.InstancedMesh(cupGeometry(6), stage ? d.glass : d.cup, 8 * CUPS);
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
      for (let n = 0; n < CUPS; n += 1) {
        const t = 0.2 + ((n + 0.5) / CUPS) ** 0.86 * 0.74, wide = thick(t);
        one.along(t, at);
        at.applyEuler(euler).add(one.mesh.position);
        const s = wide * 0.42;
        m.makeScale(s, s, s).setPosition(at.x + (n % 2 ? 1 : -1) * wide * 0.4, at.y, at.z + wide * 0.98);
        suckers.setMatrixAt(i * CUPS + n, m);
      }
    });
    suckers.instanceMatrix.needsUpdate = true;
  };
  reach({ t: 0, c: 1.2, joy: 0, awake: 1 });
  const creature = group(body, ...arms.map(({ one }) => one.mesh), suckers);
  creature.position.set(0, -0.42, 0.02);

  return grows(alive(group(jumpRing(0.045, 0.011, silver), creature), piece => {
    const ink = new Puffs(piece, creature, 7, 0x1d2233, 0.2);
    const pearl = piece.bring(creature, mesh(shapes.sphere(0.024, 18, 14), phys(0xfff6ee, { roughness: 0.12, clearcoat: 1, iridescence: 0.9 })));
    const COLOURS = [CORAL, 0xe88a3c, 0xc65ac0, 0x4f86d8, 0x35a898].map(c => new THREE.Color(c));
    const pose = { t: 0, c: 0, joy: 0, awake: 1 };
    const tint = new THREE.Color(CORAL), plain = new THREE.Color(CORAL), feeling = new THREE.Color(CORAL);
    let flee = -1, was = false;
    // Its skin, of one piece, has its own colours in its points: what it feels is laid over them.
    const worn = creature.parent!, coat = () => (worn.getObjectByName("skin") as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined;
    piece.whenStill(() => { coat()?.color.set(0xffffff); feeling.copy(plain); });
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
      feeling.lerp(tint, 1 - Math.exp(-f.dt * 7));
      coat()?.color.setRGB(Math.min(1.3, feeling.r / plain.r), Math.min(2.6, feeling.g / plain.g), Math.min(2.6, feeling.b / plain.b));
      const breath = Math.sin(f.t * 1.7);
      piece.size(mantle, 1 + breath * 0.03 + f.joy * 0.08, 1 - breath * 0.025 + (flee >= 0 ? bump(flee) * 0.18 : 0), 1 + breath * 0.03);
      piece.move(creature, Math.sin(f.c * 0.6) * 0.012, breath * 0.006 + (flee >= 0 ? bump(flee) * 0.07 : 0), 0);
      head.look.live(f, 4, f.awake);
      head.mouth.say(f);
      piece.turn(body, 0, 0, Math.sin(f.c * 0.7) * 0.06 + (1 - f.awake) * 0.12);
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
  const lipRing = mesh(shapes.torus(R * 0.72, 0.0075, 6, 24), phys(0xf2fbff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.7 }), 0, H / 2 + 0.03, 0); lipRing.rotation.x = Math.PI / 2;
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
  const twine = [0, 1, 2].map(i => { const t = mesh(shapes.torus(R * 0.76, 0.0065, 5, 22), std(0xd9c39a, 0, 0.9), 0, H / 2 - 0.004 - i * 0.012, 0); t.rotation.x = Math.PI / 2; return t; });
  const eyelet = mesh(shapes.torus(0.03, 0.009, 8, 22), gold, 0, H / 2 + 0.11, 0);
  // Moss, in cushions, lighter where each is round.
  const cushions = shapes.sphere(R * 0.93, 18, 9, 0, TAU, 0, Math.PI / 2), soft = cushions.attributes.position as THREE.BufferAttribute, greens: number[] = [];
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
  const stone = mesh(shapes.sphere(0.035, 14, 10), std(0x9aa5ad, 0, 0.8), 0.06, -H / 2 + 0.045, 0.045); stone.scale.set(1.2, 0.7, 1);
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
    const head = mesh(shapes.sphere(0.0085, 8, 6), dark, 0, -0.001, 0.0125);
    const hood = mesh(sheet({ rows: 3, cols: 10, closed: true, picture: HOOD, seed: i, out: [0, 1, 0], at: (t, v) => { const a = v * Math.PI, p = t * 1.35; return [Math.sin(a) * Math.sin(p) * 0.0112, -0.001 + Math.cos(p) * 0.0105, 0.0095 + Math.cos(a) * Math.sin(p) * 0.0115]; }, colour: (t, _v, out) => { out.copy(amber).lerp(pale, t * t); } }), plate);
    const eyes = [-1, 1].map(side => mesh(shapes.sphere(0.0024, 5, 4), bright, side * 0.0052, -0.0006, 0.0186));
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
        // It talks in light (Chi, 2026-12-20: 用身體別的部分跟著念): every one flares on each syllable, flickering.
        const said = f.mouth * (0.75 + 0.25 * Math.sin(f.t * 31 + i * 2.1));
        const on = Math.max(formed * (0.8 + 0.2 * Math.sin(f.t * 6)), i < lit ? mix(own, chorus, smooth(Math.sin(f.c * 0.12) * 2)) : own * 0.15, fly.userData.leader ? 0.6 + own * 0.4 : 0, said);
        sum += on;
        lamps[i].sprite.position.set(at[i].x - 0.01, at[i].y, at[i].z + 0.012);
        lamps[i].set(on * 0.75);
      });
      pool.set((sum / N) * (0.16 + f.night * 0.2) + f.mouth * 0.12);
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

/* 蝸牛: all the way along her brow, and by tonight, all the way back. Its shape is souls/snailShape.ts. */
export function buildSnail(stage: 0 | 1 = 0): THREE.Object3D {
  const d = snailDress({ lit: 0.62, scale: 0.015 });
  const main = d.skin(SNAIL_FLESH), pale = d.skin(SNAIL_CREAM, true), back = d.skin(SNAIL_BACK);
  const home = houseOf(d);
  const house = group(home.shell);
  // Older, crystal has grown all along its seam, both sides of it, and a cord of gold within that.
  if (stage) house.add(
    ...[0.62, -0.62].flatMap(v => [crystalSeam(home, d.crystal, { from: 0.5, to: 0.985, n: 19, v: v * 1.16, r: 0.0105, h: 0.048, seed: v > 0 ? 1 : 4 }), alongWhorl(home, 0.1, 0.985, v * 0.9, 0.0042, d.gold, { lift: 0.001, steps: 54, sides: 4 })]),
    put(setGem(0.018, d.crystal, d.gold, { sides: 8, claws: 5 }), 0, 0, 0.115),
  );
  house.position.set(0.06, 0.172, -0.012);
  house.rotation.z = 0.12;
  // One foot, and the soft of it going up into its house, its mantle rolled round the door.
  const foot = group(...footOf(d, 0.42, 0.048)); foot.position.x = 0.045; foot.rotation.y = Math.PI;
  const soft = group(tube(main, [[-0.06, 0.035, 0], [-0.056, 0.085, -0.006], [-0.048, 0.18, -0.012]], [0.052, 0.058, 0.056], 8, 10), tube(d.skin(0xf6d2a8, true), Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8) * TAU; return [-0.048 + Math.cos(a) * 0.057, 0.16 + Math.cos(a) * 0.005, -0.012 + Math.sin(a) * 0.06]; }), [0.0135, 0.0145, 0.0135], 22, 7));
  // Its neck bends to look at you, and its head the rest of the way: turned about, it bends the other way.
  const BEND = 0.42, NOD = 0.42;
  const head = snailHead(stage, d, { scale: 0.175, at: [-0.088, 0.158, 0], long: stage ? 1.15 : 0.95 });
  head.face.rotation.y = -Math.PI / 2 + NOD;
  const nape = tube(main, [[0.03, -0.012, 0], [-0.025, 0.02, 0], [-0.062, 0.076, 0], [-0.076, 0.142, 0]], [0.046, 0.052, 0.048, 0.05], 12, 10);
  const chest = tube(pale, [[-0.045, 0.004, 0], [-0.088, 0.05, 0], [-0.104, 0.112, 0]], [0.036, 0.036, 0.034], 8, 8);
  const ridge = tube(back, [[0.04, 0.02, 0], [0.004, 0.056, 0], [-0.03, 0.1, 0], [-0.045, 0.15, 0]], [0.022, 0.03, 0.028, 0.026], 10, 8);
  const neck = group(nape, chest, ridge, head.face);
  neck.position.set(-0.1, 0.036, 0);
  neck.rotation.y = BEND;
  const snail = group(finerSkin(group(foot, soft, neck, house), 4900));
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
    const lives = snailLives(piece, head, 5);
    const slime = new Motes(piece, path, 26, shapes.circle(0.02, 10), phys(0xeafbff, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.5, iridescence: 1, depthWrite: false, side: THREE.DoubleSide }));
    const drops = new Motes(piece, path, 5, shapes.sphere(0.012, 10, 8), phys(0xaee4ff, { roughness: 0.03, clearcoat: 1 }));
    const glow = new Glow(piece, house, 0xffb48a, 0.28, [0, 0, 0.08]);
    const body = new Spring(1, 1.1, 0.6);
    let x = 0, dir = 1, turn = 1, shut = 0, was = false;
    const trail = Array.from({ length: 26 }, () => ({ x: 0, age: 9 }));
    let laid = 0, n = 0;
    return f => {
      if (f.joy > 0.6 && !was) shut = 1.7;
      was = f.joy > 0.3;
      shut = Math.max(0, shut - f.dt);
      const k = clamp01(body.to(shut > 0 ? 0 : mix(0.5, 1, f.awake), f.dt));
      // Rain is what it has been waiting for.
      const pace = f.awake * k * (0.016 + f.world.rain * 0.026 + f.world.study * 0.01);
      x += dir * pace * f.dt * 1.6;
      if (x > 0.2) dir = -1; else if (x < -0.2) dir = 1;
      turn += (dir - turn) * (1 - Math.exp(-f.dt * 1.6));
      const creep = f.t * (2 + pace * 60), about = (1 + turn) / 2;
      piece.move(snail, x, 0, 0);
      // Built heading left (-X): turned about, toward the reader, to come back; its face on them all the way round.
      snail.rotation.y = about * Math.PI;
      head.look.live(f, 5, clamp01(k * 1.3) * (f.awake > 0.2 ? 1 : 0.2));
      head.mouth.say(f);
      lives(f, k);
      // Gone in, its neck is drawn back under its house and down.
      piece.turn(neck, 0, -2 * BEND * about, 0);
      piece.turn(head.face, 0, -2 * NOD * about, 0);
      piece.move(neck, (1 - k) * 0.07, (1 - k) * 0.008 + Math.sin(f.c * 0.6) * 0.004 * f.awake, 0);
      piece.size(neck, mix(0.5, 1, k), mix(0.5, 1, k), mix(0.6, 1, k));
      piece.size(foot, mix(0.8, 1, k), mix(0.7, 1, k) * (1 + Math.sin(creep) * 0.035), 1);
      piece.turn(house, 0, 0, Math.sin(creep * 0.5) * 0.05 * f.awake + (1 - k) * -0.12 + Math.sin(f.t * 20) * 0.08 * f.joy);
      piece.move(house, 0, (k - 1) * 0.025, 0);
      piece.move(soft, 0, (k - 1) * 0.02, 0);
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
      house.add(put(sprout(), 0.0, 0.155, 0.0, 0.15, 0, 0, -0.1));
      if (stage > 1) house.add(put(flower(0xffffff), 0.05, 0.15, 0.045, 0.1, -0.2), put(flower(0xff9fb8), -0.075, 0.11, 0.06, 0.07, 0, -0.2), put(flower(0xffd25a, 0xf2953a), 0.105, 0.09, 0.055, 0.065, 0, 0.2));
    },
  });
}

// ------------------------------------------------------------------- mouth

/* 毛毛蟲: it eats, it sleeps, and it is never the same again. (Made finer, Chi,
   2026-12-15: one soft animal with a face that looks at you, its leaf of jade,
   souls/butterflyShape.ts and souls/leafShape.ts.) */
export function buildCaterpillar(young?: Young<{ grub: THREE.Group[]; worm: THREE.Group; face: GrubHead; dress: GrubDress }>, stage: 0 | 1 = 0): THREE.Object3D {
  const d = grubDress({ lit: 0.62, scale: 0.03 });
  const SIZE = 128;
  const data = new Uint8Array(SIZE * SIZE * 4).fill(255);
  const picture = new THREE.DataTexture(data, SIZE, SIZE);
  picture.magFilter = picture.minFilter = THREE.LinearFilter;
  picture.colorSpace = THREE.SRGBColorSpace;
  const breadth = (v: number) => Math.sin(Math.PI * Math.min(0.999, v ** 0.86)) * 0.135 + 0.0015;
  // Where each bite's middle is from every point of the leaf is worked out once: a bite then only opens a hole
  // in it, browned at its edge, which is what happens thirty times while somebody is watching.
  const BITES = 12;
  const from = new Float32Array(SIZE * SIZE * BITES);
  for (let y = 0; y < SIZE; y += 1) {
    const v = y / (SIZE - 1), half = breadth(v);
    for (let x = 0; x < SIZE; x += 1) {
      const u = x / (SIZE - 1) - 0.5, at = y * SIZE + x;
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
    for (let at = 0, i = 0; i < data.length; at += BITES, i += 4) {
      let left = 1;
      for (let b = 0; b < bitten && left > 0; b += 1) left = Math.min(left, from[at + b] - 0.012 - 0.03 * Math.min(1, bitten - b));
      const rind = left > 0 && left < 0.0045;
      data[i] = rind ? 214 : 255; data[i + 1] = rind ? 168 : 255; data[i + 2] = rind ? 96 : 255; data[i + 3] = left > 0 ? 255 : 0;
    }
    picture.needsUpdate = true;
  };
  const jadeLeaf = jade({ gold: 0xd9ec9c, gilded: 0.85, lit: 0.62, glow: 0x8fdc5a });
  jadeLeaf.map = picture; jadeLeaf.alphaTest = 0.5;
  const blade = sheet({
    rows: 18, cols: 14, picture: 1, seed: 2, out: [0, 0, 1], colour: blush(0x1d8a48, 0x66c45e, 0.2),
    at: (t, v) => [v * breadth(t), t * 0.46, (Math.abs(v) ** 1.5) * 0.035 - t * t * 0.07 + Math.sin(t * 19 + (v > 0 ? 1.2 : 0)) * 0.004 * v * v],
  });
  blade.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(blade.attributes.position.count * 2), 2));
  { const uv = blade.attributes.uv, rest = blade.attributes.realRest; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (rest.getY(i) + 1) / 2, rest.getX(i)); }
  const leaf = group(mesh(blade, jadeLeaf));
  leaf.position.set(0.02, -0.08, 0.0); leaf.rotation.set(0.12, 0, Math.PI - 0.2);
  const stemRod = vine([[0, -0.02, 0], [0.004, -0.05, 0.004], [0.016, -0.09, 0.0], [0.028, -0.135, 0.002]], 0.0105, d.stem, { segments: 12, around: 8, tip: 0.5 });
  const SEG = 9;
  const face = grubHead(stage, d, { scale: 0.098, at: [0, 0, 0], horns: stage ? 0.34 : 0.24, nape: false });
  const grub = Array.from({ length: SEG }, (_, i) => {
    if (i === 0) return group(face.face);
    const one = group(ring(d, 0.0355 * (1 - Math.abs(i - 4) * 0.018) * (i === SEG - 1 ? 0.86 : 1), i, { feet: i < 4 ? "true" : "soft" }));
    // Its feet to the leaf: turned over about the way it is going.
    one.rotation.order = "ZYX";
    one.rotation.x = Math.PI;
    return one;
  });
  // Along the leaf's right edge, head up, its face to the reader.
  const worm = group(...grub);
  const crawl = (at: number, hunch: number, t: number, size = 1) => {
    grub.forEach((one, i) => {
      const s = at + i * 0.041 * size - (i ? 0 : 0.016 * size);
      one.scale.setScalar(Math.max(0.01, size));
      const wave = Math.sin(t * 4 - i * 0.9) * 0.012 * hunch;
      const u = clamp01((s - 0.02) / 0.46);
      one.position.set(0.02 + Math.sin(Math.PI * Math.min(1, u * 1.02 + 0.06)) * 0.1 + u * 0.06 - 0.005 + Math.max(0, wave) * 1.4, -0.11 - s + wave * 0.4, 0.05 - Math.abs(u - 0.4) * 0.02 + (i ? 0 : 0.016 * size));
      if (i) { one.rotation.z = 1.45; one.rotation.y = 0; } else one.rotation.set(-0.06, -0.22, 0.14);
    });
  };
  crawl(0.06, 1, 0.4);
  young?.({ grub, worm, face, dress: d });

  return grows(alive(finerSkin(group(jumpRing(0.03, 0.009, brass()), stemRod, leaf, worm)), piece => {
    const root = worm.parent!;
    // What it turns into first: a green lamp with gold dots, hung under the leaf.
    const pupa = piece.bring(root, realNow(group(mesh(new THREE.LatheGeometry(new THREE.SplineCurve([[0.0001, 0], [0.018, -0.018], [0.042, -0.07], [0.047, -0.11], [0.032, -0.17], [0.0001, -0.215]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(22), 24), jadeLump(0x6fd08a, { glow: 0x58c070, scale: 0.16 })), ...Array.from({ length: 11 }, (_, i) => mesh(shapes.sphere(0.0038, 8, 6), d.metal, Math.cos((i / 11) * TAU) * 0.043, -0.066, Math.sin((i / 11) * TAU) * 0.043))), 0.2));
    // And then: the wings it will have for good, as small as they begin.
    const wings = [-1, 1].map(side => group(wingPair(d, side, 0.17, { seed: 3 })));
    const fly = piece.bring(root, realNow(group(...wings, mesh(shapes.capsule(0.0085, 0.085, 5, 10), d.stem, 0, 0, 0.004), mesh(shapes.sphere(0.0125, 10, 8), d.stem, 0, 0.058, 0.004)), 0.2));
    const crumbs = new Motes(piece, root, 8, shapes.circle(0.007, 6), phys(0x7cc35a, { side: THREE.DoubleSide }));
    const dust = new Motes(piece, root, 14, shapes.octahedron(0.006, 0), std(0xffe9a0, 0, 0.4, { emissive: 0xffe9a0, emissiveIntensity: 0.7 }));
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
      face.look.live(f, 160, smooth(f.awake));
      face.mouth.say(f, munch * 0.4);
      face.feelers.forEach((horn, i) => piece.turn(horn, Math.sin(f.t * 1.7 + i) * 0.06 - f.joy * 0.3, 0, (i ? -1 : 1) * f.joy * 0.35));
      grub[0].rotation.z += munch * 0.05 - f.joy * Math.sin(f.t * 9) * 0.12;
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
      grub[0].add(put(sailorCap(), 0, 0.044, -0.004, 0.056));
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
  "pal-hermit-crab": () => buildHermitCrab(),
};
export const COMPANION_NECK: Record<string, () => NeckPiece> = { "pal-fox": buildFoxScarf };
export const COMPANION_NECKLACE: Record<string, () => THREE.Object3D> = { "pal-goldfish": () => buildGoldfishBowl() };
export const COMPANION_EARRINGS: Record<string, () => THREE.Object3D> = { "pal-jellyfish": () => buildJellyfish(), "pal-bat": () => buildBat() };
export const COMPANION_PIN: Record<string, () => THREE.Object3D> = { "pal-hummingbird": buildHummingbird };
export const COMPANION_CHARM: Record<string, () => THREE.Object3D> = { "pal-octopus": () => buildOctopus(), "pal-firefly-jar": buildFireflyJar };
export const COMPANION_BROW: Record<string, () => THREE.Object3D> = { "pal-snail": () => buildSnail() };
export const COMPANION_MOUTH: Record<string, () => THREE.Object3D> = { "pal-caterpillar": buildCaterpillar };

/** Every id here, for the catalogue's test. */
export const COMPANION_BUILDABLE: readonly string[] = [
  COMPANION_HEAD, COMPANION_NECK, COMPANION_NECKLACE, COMPANION_EARRINGS, COMPANION_PIN, COMPANION_CHARM, COMPANION_BROW, COMPANION_MOUTH,
].flatMap(record => Object.keys(record));
