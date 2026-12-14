import * as THREE from "three";

import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { Membrane } from "../companions";
import { glaze, group, heartPath, mesh, phys, shareMaterials, std, taperedTube } from "../outfitKit";
import { animal, bird, crab, furred, insect, Tendril } from "./creatures";
import type { Friendship, Token, Traveller } from "./friends";
import { Glow, Motes, Puffs, Ripple } from "./props";
import { ambient, bump, clamp01, hash, hold, mix, Piece, smooth, TAU, type SoulFrame } from "./soul";
import { box, lampMaterial } from "./toys";

/* =========================================================
   What two pieces do together (friends.ts says which, and why)

   A bond is one small performance between two pieces she has on: somebody
   goes over for a visit, something is thrown, poured, strung or sung. It
   hangs in her own frame (`model`), in front of her, and goes from where
   the one piece is now to where the other is, so it holds while she turns,
   and while an earring swings.

   It is fetched the first time a pair is worn (outfit.ts, `takeFriends`),
   compiled before it is shown like anything else a soul brings, plays a
   moment after both are on, again when either is touched, and then every
   quarter of a minute or so. Nothing here is allocated per frame.
   ========================================================= */

/** Where the two are, in her frame: in front of each, and the top of each. */
export type Ends = { a: THREE.Vector3; b: THREE.Vector3; aTop: THREE.Vector3; bTop: THREE.Vector3; aMiddle: THREE.Vector3; bMiddle: THREE.Vector3 };

/** What a bond may ask of the two. */
export type Cues = {
  /** Somebody or something has reached one of them. */
  arrive(end: "a" | "b", strength: number): void;
  /** Both asleep for so many seconds. */
  hush(seconds: number): void;
};

const up = new THREE.Vector3(0, 1, 0);

// ------------------------------------------------------------ who may go

type Body = {
  object: THREE.Object3D;
  size: number;
  /** Its head points to +X (drawn from the side); otherwise to +Z. */
  side: boolean;
  gait: "hop" | "fly" | "drive" | "drift" | "roll";
  /** What appears under its wheels, and is gone behind it. */
  track?: THREE.ColorRepresentation;
  /** What it leaves in the air. */
  trail?: THREE.ColorRepresentation;
  live?(f: SoulFrame, moving: number, busy: number): void;
};

const ink = () => std(0x0a0b0c, 0.1, 0.08);
const beadEyes = (x: number, y: number, z: number, r = 0.035) => [-1, 1].map(side => mesh(new THREE.SphereGeometry(r, 10, 8), ink(), side * x, y, z));
const wheel = (r: number, w: number, x: number, y: number, z: number) => { const one = mesh(new THREE.CylinderGeometry(r, r, w, 16), std(0x1a1c20, 0.1, 0.7), x, y, z); one.rotation.x = Math.PI / 2; return one; };

const flat = (points: ReadonlyArray<readonly [number, number, number]>, material: THREE.Material) => {
  // A folded paper: triangles as given, each with its own face.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.computeVertexNormals();
  return mesh(geometry, material);
};

const TRAVELLERS: Record<Traveller, (colour?: THREE.ColorRepresentation) => Body> = {
  mouse() {
    const pet = animal({ fur: 0xa8a3a0, pale: 0xd9d2cc, ears: "round", inner: 0xeeb0a6, nose: 0xe98f8c, muzzle: 0.18, wide: 1 });
    pet.group.scale.setScalar(0.62);
    pet.group.position.set(0, 0.46, 0.18);
    const fur = furred(0xa8a3a0), pink = furred(0xe8a59c, true);
    const body = mesh(new THREE.SphereGeometry(0.3, 20, 14), fur, 0, 0.26, -0.12); body.scale.set(0.9, 0.95, 1.2);
    const feet = [-1, 1].map(side => { const foot = mesh(new THREE.SphereGeometry(0.075, 12, 8), pink, side * 0.16, 0.04, 0.06); foot.scale.set(0.8, 0.5, 1.5); return foot; });
    const tail = new Tendril(pink, 0.6, t => 0.03 * (1 - t * 0.7), 14, 6);
    tail.mesh.position.set(0, 0.16, -0.42); tail.mesh.rotation.x = -1.2;
    return { object: group(body, pet.group, ...feet, tail.mesh), size: 0.5, side: false, gait: "hop", live(f, moving, busy) {
      pet.live(f, 3, 1);
      pet.head.rotation.x += busy * (0.28 + Math.sin(f.t * 21) * 0.09);
      tail.pose(-0.5, 0.3, f.t * (2 + moving * 8), 0.25);
      feet.forEach((foot, i) => { foot.position.z = 0.06 + Math.sin(f.t * 22 + i * Math.PI) * 0.1 * moving; });
    } };
  },
  bee() {
    const one = insect("bee");
    return { object: one.group, size: 0.34, side: true, gait: "fly", live(f, _m, busy) { one.fly(f, 1); one.group.rotation.x = Math.sin(f.t * 13) * 0.3 * busy; } };
  },
  butterfly() {
    // Farfalle: a bow of pasta, pinched in the middle, its ends cut with a wheel.
    const pasta = phys(0xf3d07a, { roughness: 0.42, clearcoat: 0.3, side: THREE.DoubleSide });
    const wings = [-1, 1].map(side => {
      const shape = new THREE.Shape(); shape.moveTo(0, 0.1);
      shape.bezierCurveTo(0.12, 0.12, 0.26, 0.3, 0.46, 0.4);
      for (let i = 1; i <= 8; i += 1) shape.lineTo(i % 2 ? 0.53 : 0.46, 0.4 - i * 0.1);
      shape.bezierCurveTo(0.26, -0.3, 0.12, -0.12, 0, -0.1);
      const leaf = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false, curveSegments: 8 }), pasta);
      const fold = mesh(new THREE.CapsuleGeometry(0.022, 0.26, 4, 8), pasta, 0.2, 0, 0.02); fold.rotation.z = Math.PI / 2;
      const wing = group(leaf, fold); wing.scale.x = side; return wing;
    });
    const knot = mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 12), pasta, 0, 0, 0.02);
    const feelers = [-1, 1].map(side => { const one = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 5), std(0x5b3d12, 0, 0.5), side * 0.05, 0.22, 0.03); one.rotation.z = side * -0.4; return one; });
    return { object: group(...wings, knot, ...feelers), size: 0.5, side: false, gait: "fly", live(f, moving, busy) {
      const open = 0.15 + Math.abs(Math.sin(f.t * (busy > 0.4 ? 2.6 : 8 + moving * 3))) * 1.05;
      wings.forEach((wing, i) => { wing.rotation.y = (i ? -1 : 1) * open; });
    } };
  },
  hummingbird() {
    const green = phys(0x1f9a6b, { roughness: 0.25, clearcoat: 0.9, iridescence: 1, iridescenceIOR: 1.8, metalness: 0.25 });
    const ruby = phys(0xe0245e, { roughness: 0.15, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, metalness: 0.3 });
    const body = mesh(new THREE.SphereGeometry(0.17, 20, 14), green); body.scale.set(1.7, 1, 0.95); body.rotation.z = 0.4;
    const belly = mesh(new THREE.SphereGeometry(0.15, 16, 12), furred(0xf6f5ef), 0.03, -0.045, 0); belly.scale.set(1.55, 0.92, 0.95); belly.rotation.z = 0.4;
    const bill = mesh(new THREE.ConeGeometry(0.016, 0.36, 8), ink(), 0.55, 0.15, 0); bill.rotation.z = -Math.PI / 2;
    const throat = mesh(new THREE.SphereGeometry(0.11, 14, 10), ruby, 0.29, 0.1, 0);
    const eyes = [-1, 1].map(side => mesh(new THREE.SphereGeometry(0.028, 10, 8), ink(), 0.32, 0.18, side * 0.105));
    const tail = mesh(new THREE.ConeGeometry(0.13, 0.32, 12), green, -0.36, -0.16, 0); tail.rotation.z = -1.2; tail.scale.z = 0.35;
    const blade = phys(0x2aa678, { roughness: 0.3, clearcoat: 0.6, iridescence: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.8 });
    const wings = [-1, 1].map(side => { const leaf = mesh(new THREE.SphereGeometry(0.24, 12, 8), blade, -0.06, 0.02, side * 0.24); leaf.scale.set(0.42, 0.04, 1); const wing = group(leaf); wing.position.set(0.02, 0.1, side * 0.1); return wing; });
    return { object: group(body, belly, mesh(new THREE.SphereGeometry(0.13, 18, 12), green, 0.28, 0.15, 0), bill, throat, ...eyes, tail, ...wings), size: 0.44, side: true, gait: "fly", live(f, _m, busy) {
      wings.forEach((wing, i) => { wing.rotation.x = (i ? -1 : 1) * Math.sin(f.t * 61) * 0.8; });
      throat.scale.setScalar(1 + busy * Math.max(0, Math.sin(f.t * 16)) * 0.15);
    } };
  },
  gull() {
    const one = bird({ back: 0xb9c3cc, breast: 0xffffff, beak: 0xf2b233 });
    return { object: one.group, size: 0.48, side: false, gait: "fly", live(f, moving) { one.live(f, 5, 1, 0.25 + moving * 0.75); } };
  },
  pigeon() {
    const one = bird({ back: 0x7f8b9c, breast: 0x9aa4b4, beak: 0xd98a7a, ring: 0xe86a3a });
    const collar = mesh(new THREE.TorusGeometry(0.17, 0.045, 10, 24), phys(0x5fa58c, { roughness: 0.25, clearcoat: 0.8, iridescence: 1 }), 0, 0.6, 0.07); collar.rotation.x = Math.PI / 2 - 0.3;
    one.group.add(collar);
    return { object: one.group, size: 0.5, side: false, gait: "fly", live(f, moving, busy) { one.live(f, 9, 1, moving); one.group.rotation.x = busy * Math.max(0, Math.sin(f.t * 9)) * 0.55; } };
  },
  bat() {
    const fur = furred(0x4b3a55);
    const look = animal({ fur: 0x4b3a55, pale: 0x7c6387, ears: "tuft", inner: 0xd99ab0, muzzle: 0.16, nose: 0x2a1822, iris: 0xffc94d, eye: 0.13 });
    look.group.scale.setScalar(0.52); look.group.position.set(0, 0.28, 0.06);
    const trunk = mesh(new THREE.SphereGeometry(0.17, 18, 14), fur, 0, -0.02, 0); trunk.scale.set(1, 1.35, 0.95);
    const wings = [-1, 1].map(side => { const wing = new Membrane(side, 0.36, 0.245, 0.092); wing.mesh.scale.setScalar(2.1); wing.mesh.position.set(0, 0.16, 0); return wing; });
    return { object: group(trunk, look.group, ...wings.map(wing => wing.mesh)), size: 0.42, side: false, gait: "fly", live(f) {
      look.live(f, 8, 1);
      const beat = Math.sin(f.t * 17) * 0.75;
      for (const wing of wings) wing.pose(1, beat);
    } };
  },
  crab() {
    const one = crab(0xef6a3c);
    return { object: one.group, size: 0.46, side: false, gait: "hop", live(f, moving) { one.live(f, 6, 1, moving); } };
  },
  paw() {
    // Only as much of the cat as there is to see.
    const fur = furred(0xe79a4b), pale = furred(0xfff1df), pads = std(0xf0a0a0, 0, 0.6);
    const foot = mesh(new THREE.SphereGeometry(0.24, 20, 14), pale, 0.04, 0, 0); foot.scale.set(1.05, 0.85, 0.95);
    const toes = [-1, 0, 1].map(i => mesh(new THREE.SphereGeometry(0.1, 12, 10), pale, 0.2, 0.05 - Math.abs(i) * 0.03, i * 0.13));
    const under = [mesh(new THREE.SphereGeometry(0.09, 12, 8), pads, 0.07, -0.16, 0), ...[-1, 0, 1].map(i => mesh(new THREE.SphereGeometry(0.045, 10, 8), pads, 0.23, -0.05, i * 0.12))];
    const cuff = mesh(new THREE.SphereGeometry(0.2, 16, 12), fur, -0.16, 0.0, 0);
    return { object: group(foot, ...toes, ...under, cuff), size: 0.6, side: true, gait: "drift" };
  },
  dumpling() {
    const dough = phys(0xfbf3e2, { roughness: 0.4, clearcoat: 0.5 });
    const body = mesh(new THREE.SphereGeometry(0.4, 28, 18), dough, 0, 0.27, 0); body.scale.set(1.1, 0.78, 1.1);
    const pleats = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; const fold = mesh(new THREE.CapsuleGeometry(0.032, 0.2, 4, 8), dough, Math.cos(a) * 0.17, 0.53, Math.sin(a) * 0.17); fold.rotation.set(Math.sin(a) * -0.95, 0, Math.cos(a) * 0.95); return fold; });
    const cheeks = [-1, 1].map(side => { const blush = mesh(new THREE.SphereGeometry(0.06, 10, 8), std(0xf6b3a4, 0, 0.8), side * 0.23, 0.22, 0.36); blush.scale.z = 0.3; return blush; });
    return { object: group(body, ...pleats, mesh(new THREE.SphereGeometry(0.07, 12, 10), dough, 0, 0.6, 0), ...beadEyes(0.12, 0.3, 0.41), ...cheeks), size: 0.46, side: false, gait: "hop" };
  },
  train() {
    const red = glaze(0xb8322b), black = std(0x1c1f24, 0.4, 0.4), brass = std(0xd2a84e, 0.9, 0.25);
    const boiler = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 20), red, 0.3, 0.2, 0); boiler.rotation.z = Math.PI / 2;
    const engine = [boiler, box(0.18, 0.26, 0.2, red, 0.06, 0.23), box(0.22, 0.03, 0.24, black, 0.06, 0.375), mesh(new THREE.CylinderGeometry(0.04, 0.026, 0.13, 14), black, 0.4, 0.34, 0), mesh(new THREE.SphereGeometry(0.035, 12, 8), brass, 0.25, 0.31, 0), mesh(new THREE.SphereGeometry(0.035, 12, 8), lampMaterial(0xfff0c0), 0.475, 0.22, 0)];
    const cars = [0xe9dcc0, 0x3b7a6a].flatMap((colour, i) => [box(0.3, 0.2, 0.2, glaze(colour), -0.23 - i * 0.34, 0.2), box(0.32, 0.03, 0.22, black, -0.23 - i * 0.34, 0.315), box(0.22, 0.07, 0.206, lampMaterial(0xffe6a8), -0.23 - i * 0.34, 0.225)]);
    const wheels = [0.38, 0.22, 0.04, -0.14, -0.32, -0.48, -0.66].flatMap(x => [-0.09, 0.09].map(z => wheel(0.05, 0.03, x, 0.05, z)));
    return { object: group(...engine, ...cars, ...wheels), size: 0.62, side: true, gait: "drive", track: 0x8a6a45, live(f, moving) { for (const one of wheels) one.rotation.y = -f.t * 9 * moving; } };
  },
  tram() {
    const green = glaze(0x3d8f74), cream = glaze(0xf6ecd2), glass = lampMaterial(0xffe9b0);
    const rod = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 8), std(0x2a2e34, 0.8, 0.3), 0, 0.5, 0);
    return { object: group(box(0.62, 0.2, 0.26, green, 0, 0.1), box(0.62, 0.17, 0.25, cream, 0, 0.28), ...[-0.21, 0, 0.21].map(x => box(0.15, 0.11, 0.262, glass, x, 0.29)), box(0.66, 0.04, 0.28, green, 0, 0.385), rod, wheel(0.04, 0.05, 0, 0.6, 0)), size: 0.5, side: true, gait: "drift" };
  },
  boat() {
    const black = glaze(0x15171c), gold = std(0xd8b25a, 0.9, 0.25), red = phys(0xb8322b, { roughness: 0.6, sheen: 1 });
    const hull = mesh(taperedTube(new THREE.CatmullRomCurve3([[-0.62, 0.3, 0], [-0.46, 0.08, 0], [-0.1, 0, 0], [0.28, 0.02, 0], [0.52, 0.14, 0], [0.62, 0.42, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), t => 0.02 + bump(t) * 0.085, 48, 14), black);
    const comb = [0, 1, 2, 3].map(i => box(0.07, 0.018, 0.02, gold, 0.665, 0.22 + i * 0.05));
    const body = mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 12), std(0xf4f1ea, 0, 0.8), -0.36, 0.28, 0);
    const bars = [0.24, 0.3, 0.36].map(y => { const bar = mesh(new THREE.TorusGeometry(0.057, 0.011, 6, 18), std(0x24365e, 0, 0.8), -0.36, y, 0); bar.rotation.x = Math.PI / 2; return bar; });
    const head = mesh(new THREE.SphereGeometry(0.06, 14, 10), std(0xe8b98f, 0, 0.7), -0.36, 0.46, 0);
    const hat = group(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20), std(0xe9cf8a, 0, 0.8), -0.36, 0.5, 0), mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.05, 16), std(0xe9cf8a, 0, 0.8), -0.36, 0.525, 0));
    const oar = group(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.62, 6), std(0xb98a52, 0, 0.6), 0, -0.1, 0)); oar.position.set(-0.28, 0.32, 0.08); oar.rotation.z = 0.5;
    return { object: group(hull, ...comb, box(0.2, 0.05, 0.12, red, 0.02, 0.1), body, ...bars, head, hat, oar), size: 0.6, side: true, gait: "drift", trail: 0x9fd8ea, live(f, moving) { oar.rotation.z = 0.5 + Math.sin(f.t * 3.2) * 0.35 * (0.3 + moving); } };
  },
  rocket() {
    const white = glaze(0xf7f8fa), dark = std(0x23282f, 0.3, 0.4);
    const body = mesh(new THREE.CapsuleGeometry(0.12, 0.42, 10, 20), white); body.rotation.z = Math.PI / 2;
    const flame = mesh(new THREE.ConeGeometry(0.08, 0.36, 14), std(0xffb54a, 0, 0.4, { emissive: 0xff8a2a, emissiveIntensity: 1.4 }), -0.5, 0, 0); flame.rotation.z = Math.PI / 2;
    const wings = [-1, 1].map(side => { const wing = box(0.28, 0.02, 0.22, dark, -0.14, -0.04, side * 0.18); wing.rotation.y = side * -0.35; return wing; });
    return { object: group(body, box(0.2, 0.2, 0.02, dark, -0.24, 0.15), ...wings, box(0.07, 0.05, 0.14, phys(0x18242f, { roughness: 0.08, clearcoat: 1 }), 0.23, 0.07), flame), size: 0.5, side: true, gait: "fly", trail: 0xffd9a0, live(f, moving) { flame.scale.set(1, 0.6 + moving * 0.6 + Math.sin(f.t * 40) * 0.15, 1); } };
  },
  probe() {
    const gold = std(0xe2b24c, 0.8, 0.35), panel = phys(0x1f3f8a, { roughness: 0.15, clearcoat: 1, metalness: 0.3 });
    const dish = mesh(new THREE.SphereGeometry(0.22, 24, 10, 0, TAU, 0, 1), std(0xf4f5f7, 0.1, 0.4, { side: THREE.DoubleSide }), 0.1, 0, 0); dish.rotation.z = Math.PI / 2;
    const sails = [-1, 1].map(side => box(0.17, 0.012, 0.36, panel, -0.06, 0, side * 0.33));
    return { object: group(box(0.18, 0.18, 0.18, gold, -0.06), dish, mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), gold, 0.28, 0, 0).rotateZ(Math.PI / 2), mesh(new THREE.SphereGeometry(0.025, 10, 8), lampMaterial(0xff5a5a), 0.41, 0, 0), ...sails), size: 0.5, side: true, gait: "fly", trail: 0xbfe6ff, live(f) { for (const sail of sails) sail.rotation.x = Math.sin(f.t * 0.8) * 0.5; } };
  },
  rover() {
    const white = std(0xeef0f2, 0.2, 0.45), grey = std(0x8f979f, 0.7, 0.35);
    const wheels = [-0.24, 0, 0.24].flatMap(x => [-0.17, 0.17].map(z => wheel(0.09, 0.07, x, 0.09, z)));
    const mast = group(mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), grey, 0, 0.12, 0), box(0.1, 0.09, 0.2, white, 0.02, 0.27), ...[-1, 1].map(side => mesh(new THREE.SphereGeometry(0.034, 12, 10), ink(), 0.07, 0.275, side * 0.055))); mast.position.set(0.18, 0.28, 0);
    const deck = box(0.3, 0.018, 0.34, phys(0x1c2f5f, { roughness: 0.15, clearcoat: 1 }), -0.08, 0.3);
    return { object: group(box(0.52, 0.1, 0.26, white, 0, 0.22), deck, mast, ...wheels), size: 0.56, side: true, gait: "drive", track: 0xc97a4a, live(f, moving, busy) { for (const one of wheels) one.rotation.y = -f.t * 8 * moving; mast.rotation.y = Math.sin(f.t * 1.3) * 0.9 * busy; } };
  },
  scooter() {
    const red = glaze(0xd8342c), dark = std(0x1d2126, 0.2, 0.6), steel = std(0xc5cacf, 0.95, 0.18);
    const wheels = [wheel(0.1, 0.06, 0.28, 0.1, 0), wheel(0.1, 0.06, -0.26, 0.1, 0)];
    const shield = mesh(new THREE.CapsuleGeometry(0.07, 0.24, 6, 12), red, 0.22, 0.32, 0); shield.rotation.z = 0.25; shield.scale.z = 1.4;
    const rear = mesh(new THREE.SphereGeometry(0.17, 20, 14), red, -0.22, 0.25, 0); rear.scale.set(1.25, 0.85, 0.85);
    const bars = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 8), steel, 0.18, 0.5, 0); bars.rotation.x = Math.PI / 2;
    const lamp = mesh(new THREE.SphereGeometry(0.045, 12, 10), lampMaterial(0xfff0c0), 0.26, 0.47, 0);
    return { object: group(...wheels, shield, rear, box(0.3, 0.04, 0.16, red, 0.02, 0.15), box(0.26, 0.05, 0.14, dark, -0.18, 0.41), bars, lamp), size: 0.52, side: true, gait: "drive", track: 0xd8dde2, live(f, moving) { for (const one of wheels) one.rotation.y = -f.t * 12 * moving; } };
  },
  board() {
    const maple = phys(0xe0a65a, { roughness: 0.4, clearcoat: 0.6 }), grip = std(0x22252a, 0, 0.95);
    const wheels = [-0.24, 0.24].flatMap(x => [-0.1, 0.1].map(z => { const one = wheel(0.045, 0.05, x, 0.045, z); one.material = std(0xf6f0de, 0, 0.5); return one; }));
    const ends = [-1, 1].map(side => { const nose = box(0.14, 0.022, 0.2, maple, side * 0.4, 0.135); nose.rotation.z = side * 0.35; return nose; });
    const deck = group(box(0.7, 0.022, 0.2, maple, 0, 0.11), box(0.7, 0.006, 0.19, grip, 0, 0.125), ...ends, ...wheels);
    const turning = group(deck); deck.position.y = -0.1; turning.position.y = 0.1;
    // Seen from a little above, or it is a plank on its edge.
    const tipped = group(turning); tipped.rotation.x = 0.6;
    return { object: group(tipped), size: 0.68, side: true, gait: "drive", live(f, moving, busy) {
      // Over the gap, the way it was always going to go: once round under nobody's feet.
      turning.rotation.x = smooth((f.joy - 0.25) / 0.5) * TAU * (moving > 0.2 ? 1 : 0);
      turning.rotation.z = busy * Math.sin(f.t * 5) * 0.2;
    } };
  },
  plane() {
    const paper = std(0xfbfcff, 0, 0.75, { side: THREE.DoubleSide }), shade = std(0xd5dfec, 0, 0.8, { side: THREE.DoubleSide });
    return { object: group(flat([[0.5, 0, 0], [-0.4, 0.06, 0.34], [-0.4, 0, 0.04], [0.5, 0, 0], [-0.4, 0, -0.04], [-0.4, 0.06, -0.34]], paper), flat([[0.5, 0, 0], [-0.4, 0, 0.04], [-0.36, -0.15, 0], [0.5, 0, 0], [-0.36, -0.15, 0], [-0.4, 0, -0.04]], shade)), size: 0.56, side: true, gait: "fly", trail: 0xe4ecf6, live(f, moving) { /* it only leans */ void f; void moving; } };
  },
  crane(colour = 0xe7473c) {
    const paper = std(colour, 0, 0.7, { side: THREE.DoubleSide }), pale = std(new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.35), 0, 0.7, { side: THREE.DoubleSide });
    const body = flat([[0.14, 0, 0], [-0.14, 0, 0], [0, -0.1, 0.09], [0.14, 0, 0], [0, -0.1, -0.09], [-0.14, 0, 0]], pale);
    const neck = flat([[0.1, 0, 0.02], [0.1, -0.05, 0], [0.42, 0.28, 0], [0.42, 0.28, 0], [0.4, 0.3, 0], [0.55, 0.18, 0]], paper);
    const tail = flat([[-0.1, 0, 0.02], [-0.1, -0.05, 0], [-0.5, 0.28, 0]], paper);
    const wings = [-1, 1].map(side => { const leaf = flat([[0.13, 0, 0], [-0.13, 0, 0], [-0.04, 0.06, side * 0.5]], side > 0 ? paper : pale); return group(leaf); });
    return { object: group(body, neck, tail, ...wings), size: 0.7, side: true, gait: "fly", live(f) { wings.forEach((wing, i) => { wing.rotation.x = (i ? -1 : 1) * Math.sin(f.t * 7) * 0.6; }); } };
  },
  lantern() {
    const paper = phys(0xffb45a, { roughness: 0.7, emissive: 0xff8a2a, emissiveIntensity: 0.75 });
    const dome = mesh(new THREE.LatheGeometry([[0.14, 0], [0.2, 0.12], [0.22, 0.3], [0.17, 0.46], [0, 0.52]].map(([x, y]) => new THREE.Vector2(x, y)), 24), paper); paper.side = THREE.DoubleSide;
    const ring = mesh(new THREE.TorusGeometry(0.14, 0.01, 6, 24), std(0x8a5a2c, 0, 0.8)); ring.rotation.x = Math.PI / 2;
    return { object: group(dome, ring, mesh(new THREE.SphereGeometry(0.05, 10, 8), lampMaterial(0xfff0b0), 0, 0.03, 0)), size: 0.62, side: false, gait: "drift", live(f) { paper.emissiveIntensity = 0.7 + Math.sin(f.t * 9) * 0.08 + Math.sin(f.t * 5.3) * 0.08; } };
  },
  comet() {
    const ice = std(0xdff4ff, 0.1, 0.25, { emissive: 0x9fdcff, emissiveIntensity: 0.7 });
    const nucleus = mesh(new THREE.IcosahedronGeometry(0.16, 1), ice);
    return { object: group(nucleus), size: 0.5, side: true, gait: "fly", trail: 0xbfeaff, live(f) { nucleus.rotation.set(f.t * 1.3, f.t * 2, 0); } };
  },
  moonlet() {
    const sulphur = phys(0xf2d35a, { roughness: 0.55 });
    const moon = group(mesh(new THREE.SphereGeometry(0.22, 24, 18), sulphur), ...[[0.4, 0.5], [2.2, -0.2], [4, 0.6], [5.2, -0.6]].map(([a, b]) => { const spot = mesh(new THREE.SphereGeometry(0.06, 12, 8), std(0xd8662e, 0, 0.7), Math.cos(a) * Math.cos(b) * 0.19, Math.sin(b) * 0.19, Math.sin(a) * Math.cos(b) * 0.19); return spot; }));
    return { object: moon, size: 0.5, side: false, gait: "drift", trail: 0xffe08a, live(f) { moon.rotation.y = f.t * 0.9; } };
  },
  bagel() {
    const crust = phys(0xc98a45, { roughness: 0.4, clearcoat: 0.4 });
    const ring = mesh(new THREE.TorusGeometry(0.2, 0.1, 16, 32), crust);
    const seeds = Array.from({ length: 16 }, (_, i) => { const a = hash(i) * TAU, tilt = (hash(i + 9) - 0.5) * 1.6; const seed = mesh(new THREE.SphereGeometry(0.016, 8, 6), std(0xfbeecb, 0, 0.6), Math.cos(a) * (0.2 + Math.sin(tilt) * 0.095), Math.sin(a) * (0.2 + Math.sin(tilt) * 0.095), Math.cos(tilt) * 0.1); seed.scale.set(1.7, 0.8, 0.6); seed.rotation.z = a; return seed; });
    return { object: group(ring, ...seeds), size: 0.5, side: true, gait: "roll" };
  },
};

// ----------------------------------------------------------- what is sent

function tokenShape(what: Token): { geometry: THREE.BufferGeometry; size: number; metal?: number; rough?: number; light?: number; clear?: boolean } {
  const flatShape = (draw: (s: THREE.Shape) => void, depth = 0.25) => {
    const shape = new THREE.Shape(); draw(shape);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 10 });
    geometry.center();
    return geometry;
  };
  switch (what) {
    case "heart": return { geometry: flatShape(s => heartPath(s, 1.4)), size: 0.13, rough: 0.2 };
    case "star": return { geometry: flatShape(s => { for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.42 : 1; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } }), size: 0.085, light: 0.7 };
    case "note": {
      const head = new THREE.SphereGeometry(0.42, 14, 10); head.scale(1.2, 0.85, 0.7); head.rotateZ(0.35); head.translate(-0.4, -0.8, 0);
      const stem = new THREE.BoxGeometry(0.13, 1.7, 0.13); stem.translate(0.02, 0.05, 0);
      const flag = new THREE.BoxGeometry(0.62, 0.2, 0.12); flag.rotateZ(-0.7); flag.translate(0.24, 0.66, 0);
      return { geometry: mergeGeometries([head, stem, flag]), size: 0.09, light: 0.25 };
    }
    case "spark": return { geometry: new THREE.OctahedronGeometry(1, 0), size: 0.055, light: 0.9 };
    case "drop": return { geometry: new THREE.LatheGeometry([[0, -1], [0.7, -0.75], [0.95, -0.2], [0.6, 0.5], [0.15, 1.2], [0, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)), 14), size: 0.042, rough: 0.06, clear: true };
    case "leaf": case "petal": { const geometry = new THREE.SphereGeometry(1, 12, 8); geometry.scale(0.55, 1, 0.12); return { geometry, size: 0.085, rough: 0.5 }; }
    case "bubble": return { geometry: new THREE.SphereGeometry(1, 18, 14), size: 0.08, rough: 0.04, clear: true };
    case "bean": { const geometry = new THREE.SphereGeometry(1, 14, 10); geometry.scale(0.7, 1, 0.5); return { geometry, size: 0.05, rough: 0.35 }; }
    case "letter": return { geometry: new THREE.BoxGeometry(2, 1.35, 0.1), size: 0.09, rough: 0.8 };
    case "ball": return { geometry: new THREE.SphereGeometry(1, 20, 14), size: 0.085, rough: 0.6 };
    case "pearl": return { geometry: new THREE.SphereGeometry(1, 20, 14), size: 0.06, rough: 0.12 };
    case "tile": return { geometry: new THREE.BoxGeometry(1.4, 1.4, 1.6), size: 0.07, rough: 0.6 };
    case "clover": return { geometry: flatShape(s => { for (let i = 0; i <= 72; i += 1) { const a = (i / 72) * TAU, r = 0.35 + 0.65 * Math.abs(Math.cos(a * 2)) ** 0.6; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } }, 0.12), size: 0.1, rough: 0.5 };
    case "ember": return { geometry: new THREE.SphereGeometry(1, 10, 8), size: 0.05, light: 1.2 };
    case "sugar": return { geometry: new THREE.CapsuleGeometry(0.4, 1, 4, 8), size: 0.034, rough: 0.4 };
    case "bamboo": return { geometry: new THREE.CylinderGeometry(0.42, 0.42, 2.6, 12), size: 0.065, rough: 0.5 };
  }
}

function tokens(piece: Piece, root: THREE.Object3D, what: Token, colour: number, count: number) {
  const shape = tokenShape(what);
  const { geometry, rough = 0.4, light = 0, clear } = shape;
  // Big enough to see what it is where she is a thumb wide.
  const size = shape.size * 1.7;
  const material = clear
    ? phys(colour, { roughness: rough, clearcoat: 1, transparent: true, opacity: what === "bubble" ? 0.55 : 0.85 })
    : std(colour, 0, rough, light && colour !== 0xffffff ? { emissive: colour, emissiveIntensity: light } : {});
  const motes = new Motes(piece, root, count, geometry, material);
  // White sparks are light through coloured glass, white sugar is sprinkles: one of every colour.
  if (colour === 0xffffff) for (let i = 0; i < count; i += 1) motes.mesh.setColorAt(i, new THREE.Color().setHSL(i / count, 0.85, 0.6));
  return { motes, size };
}

/** A wire between two moving points: short lengths, each laid along the curve. */
class Cord {
  private readonly lengths: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly n = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  constructor(piece: Piece, root: THREE.Object3D, colour: THREE.ColorRepresentation, private readonly radius: number, private readonly count = 24) {
    this.lengths = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), std(colour, 0.3, 0.5), count);
    this.lengths.frustumCulled = false;
    this.lengths.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    piece.bring(root, this.lengths);
  }
  /** `at(u, out)` says where the wire is; `drawn` 0..1 is how much of it there is. */
  lay(drawn: number, at: (u: number, out: THREE.Vector3) => void) {
    this.lengths.visible = drawn > 0.01;
    if (!this.lengths.visible) return;
    const { m, p, n, d, q, s } = this;
    for (let i = 0; i < this.count; i += 1) {
      const from = Math.min(drawn, i / this.count), to = Math.min(drawn, (i + 1) / this.count);
      at(from, p); at(to, n);
      d.subVectors(n, p);
      const length = d.length();
      if (length < 1e-4) m.makeScale(0, 0, 0);
      else m.compose(p.add(n).multiplyScalar(0.5), q.setFromUnitVectors(up, d.divideScalar(length)), s.set(this.radius, length * 1.04, this.radius));
      this.lengths.setMatrixAt(i, m);
    }
    this.lengths.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- a bond

type Act = {
  seconds: number;
  /** `k` 0..1 through it. */
  play(k: number, f: SoulFrame, ends: Ends): void;
};

/** The way from one to the other: out in front of her, and a little up. */
class Way {
  readonly from = new THREE.Vector3();
  readonly over = new THREE.Vector3();
  readonly to = new THREE.Vector3();
  set(from: THREE.Vector3, to: THREE.Vector3, lift = 1) {
    this.from.copy(from);
    this.to.copy(to);
    const far = from.distanceTo(to);
    this.over.addVectors(from, to).multiplyScalar(0.5);
    this.over.y += (0.25 + far * 0.12) * lift;
    // Her tube is 0.49 deep at the front, and what she wears stands out from it.
    this.over.z = Math.max(this.over.z, 0.55) + 0.35 + far * 0.22;
    return this;
  }
  at(u: number, out: THREE.Vector3) {
    const v = 1 - u;
    return out.set(
      v * v * this.from.x + 2 * v * u * this.over.x + u * u * this.to.x,
      v * v * this.from.y + 2 * v * u * this.over.y + u * u * this.to.y,
      v * v * this.from.z + 2 * v * u * this.over.z + u * u * this.to.z);
  }
}

/** How big the travellers are, all of them: to be made out where she is a thumb wide. */
const SIZE = 1.25;

/** Somebody who goes along a way and back. */
class Goer {
  readonly body: Body;
  readonly holder: THREE.Group;
  private readonly inner: THREE.Group;
  private readonly sleepers: Motes | null;
  private readonly wake: Motes | null;
  private readonly p = new THREE.Vector3();
  private readonly was = new THREE.Vector3();
  private readonly trail: THREE.Vector3[] = [];
  private yaw = 0;
  private roll = 0;
  constructor(piece: Piece, root: THREE.Object3D, who: Traveller, colour?: THREE.ColorRepresentation) {
    this.body = TRAVELLERS[who](colour);
    this.inner = group(this.body.object);
    this.holder = piece.bring(root, group(this.inner));
    this.sleepers = this.body.track === undefined ? null : new Motes(piece, root, 22, new THREE.BoxGeometry(0.035, 0.012, 0.17), std(this.body.track, 0, 0.8));
    this.wake = this.body.trail === undefined ? null : new Motes(piece, root, 14, new THREE.SphereGeometry(1, 8, 6), std(this.body.trail, 0, 0.5, { emissive: this.body.trail, emissiveIntensity: 0.5 }));
    for (let i = 0; i < 14; i += 1) this.trail.push(new THREE.Vector3());
  }
  /** Put where it is: `size` 0..1 as it appears and goes, `u` along the way (for what is under its wheels). */
  stand(f: SoulFrame, way: Way | null, u: number, at: THREE.Vector3, size: number, moving: number, busy: number) {
    const { body, holder, inner, p, was } = this;
    holder.visible = size > 0.01;
    p.copy(at);
    const hop = body.gait === "hop" ? Math.abs(Math.sin(u * Math.PI * 5)) * 0.16 * moving : 0;
    if (body.gait === "fly") { p.y += Math.sin(f.t * 5.1) * 0.035; p.x += Math.sin(f.t * 3.3) * 0.02; }
    if (body.gait === "drift") p.y += Math.sin(f.t * 2.1) * 0.03;
    p.y += hop;
    const dx = p.x - was.x, dy = p.y - hop - was.y;
    const going = moving > 0.05 && Math.hypot(dx, dy) > 1e-5;
    if (going) {
      const want = body.side ? (dx < 0 ? Math.PI : 0) : THREE.MathUtils.clamp(dx / Math.max(1e-4, Math.hypot(dx, dy)), -1, 1) * 1.15;
      this.yaw += (want - this.yaw) * (1 - Math.exp(-f.dt * 9));
      const lean = body.side ? THREE.MathUtils.clamp(Math.atan2(dy, Math.max(1e-5, Math.abs(dx))), -1.1, 1.1) * (body.gait === "drive" ? 1 : body.gait === "drift" ? 0.15 : 0.6) : 0;
      this.roll += (lean - this.roll) * (1 - Math.exp(-f.dt * 8));
    } else {
      if (!body.side) this.yaw += (0 - this.yaw) * (1 - Math.exp(-f.dt * 5));
      this.roll += (0 - this.roll) * (1 - Math.exp(-f.dt * 5));
    }
    was.copy(p); was.y -= hop;
    holder.position.copy(p);
    // Seen a little from the front, or a paper plane is a line.
    holder.rotation.set(body.gait === "fly" && body.side ? 0.45 : 0.12, this.yaw, 0);
    if (body.gait === "roll") inner.rotation.z -= (going ? Math.hypot(dx, dy) : 0) * 5;
    else inner.rotation.z = this.roll + (body.gait === "drift" ? Math.sin(f.t * 1.7) * 0.06 : 0);
    const squash = 1 - hop * 0.2 + (body.gait === "hop" ? Math.max(0, 0.05 - hop) * -1.6 * moving : 0);
    const full = body.size * SIZE * size;
    holder.scale.set(full / Math.sqrt(squash), full * squash, full / Math.sqrt(squash));
    body.live?.(f, moving, busy);
    if (this.sleepers) {
      const on = size > 0.2 && !!way;
      this.sleepers.show(on);
      if (on && way) for (let i = 0; i < 22; i += 1) {
        const s = (i + 0.5) / 22;
        way.at(s, scratch); way.at(Math.min(1, s + 0.02), scratch2);
        const near = smooth(1.5 - Math.abs(s - u) * 7) * (moving > 0.01 || Math.abs(s - u) < 0.12 ? 1 : 0);
        this.sleepers.set(i, scratch.x, scratch.y - 0.012, scratch.z, near * size, 0, 0, Math.atan2(scratch2.y - scratch.y, scratch2.x - scratch.x));
      }
    }
    if (this.wake) {
      for (let i = this.trail.length - 1; i > 0; i -= 1) this.trail[i].lerp(this.trail[i - 1], 1 - Math.exp(-f.dt * 26));
      this.trail[0].copy(p);
      this.wake.show(size > 0.01);
      for (let i = 0; i < 14; i += 1) this.wake.set(i, this.trail[i].x, this.trail[i].y + (body.gait === "drift" ? 0 : 0.01), this.trail[i].z - 0.02, i < 2 ? 0 : (1 - i / 14) * 0.035 * size * moving);
    }
  }
  /** Where it starts from, so its first step is not from where it last was. */
  from(at: THREE.Vector3) { this.was.copy(at); for (const one of this.trail) one.copy(at); }
}

const scratch = new THREE.Vector3();
const scratch2 = new THREE.Vector3();
const here = new THREE.Vector3();
const face = new THREE.Vector3();

/** Thrown: along the straight line and over it. */
function thrown(from: THREE.Vector3, to: THREE.Vector3, u: number, high: number, out: THREE.Vector3) {
  out.lerpVectors(from, to, u);
  out.y += 4 * u * (1 - u) * high;
  out.z += 4 * u * (1 - u) * (0.35 + from.distanceTo(to) * 0.12);
  return out;
}

export class Bond {
  readonly root = new THREE.Group();
  private readonly piece: Piece;
  private readonly act: Act;
  private readonly frame: SoulFrame;
  private started = -1;
  private readonly fired = new Set<number>();

  constructor(readonly friendship: Friendship, tones: readonly [THREE.Color, THREE.Color], private readonly cues: Cues) {
    this.root.name = "life-bond";
    this.piece = new Piece(friendship.id, [this.root]);
    this.act = this.build(tones);
    shareMaterials(this.piece.extras);
    this.frame = {
      t: 0, dt: 0, c: 0, awake: 1, joy: 0, say: 0, greet: -1, fresh: 0, night: 0, away: 0,
      world: { rain: 0, snow: 0, moon: 0, hour: 12, study: 0, word: null, tongues: {}, egg: 0, eggTone: null, eggVoice: null, grown: {} },
      look: null, cloth: null, eye: { pupil: 1 }, tones: [],
      friend: () => null, friendOf: () => null, act: () => -1,
    };
  }

  /** What has to be compiled before it is seen. */
  get brought(): readonly THREE.Object3D[] { return this.piece.extras; }
  get playing() { return this.started >= 0; }
  /** Whose own animal it is that has gone out: its piece keeps it out of sight meanwhile (outfit.ts). */
  get out() { return this.playing; }

  begin(seconds: number) { this.started = seconds; this.fired.clear(); }

  stop() {
    if (this.started < 0) return;
    this.started = -1;
    for (const object of this.piece.extras) object.visible = false;
  }

  /** True while it plays. */
  update(seconds: number, dt: number, night: number, ends: Ends): boolean {
    if (this.started < 0) return false;
    const k = (seconds - this.started) / this.act.seconds;
    if (k >= 1) { this.stop(); return false; }
    const f = this.frame;
    f.t = seconds; f.c = seconds; f.dt = dt; f.night = night;
    ambient.night = night;
    this.act.play(Math.max(0, k), f, ends);
    return true;
  }

  /** Once, the first time `when` is true in this performance. */
  private once(id: number, when: boolean, then: () => void) {
    if (!when || this.fired.has(id)) return;
    this.fired.add(id);
    then();
  }

  private build(tones: readonly [THREE.Color, THREE.Color]): Act {
    const { piece, root, cues } = this;
    const doing = this.friendship;
    const way = new Way();
    switch (doing.does) {
      case "visit": {
        if (doing.who === "paw") return this.paw(way);
        const goer = new Goer(piece, root, doing.who);
        const walks = goer.body.gait === "hop" || goer.body.gait === "drive" || goer.body.gait === "roll";
        const crumbs = doing.crumbs === undefined ? null : new Motes(piece, root, 12, new THREE.IcosahedronGeometry(1, 0), std(doing.crumbs, 0, 0.8));
        const steam = doing.who === "dumpling" ? new Puffs(piece, root, 3, 0xffffff, 0.22) : null;
        const smoke = doing.who === "train" ? new Puffs(piece, root, 5, 0xf3f1ee, 0.2) : null;
        const lamp = doing.who === "lantern" ? new Glow(piece, goer.holder, 0xffa44a, 1.6, [0, 0.25, 0]) : null;
        const OUT = 0.07, THERE = 0.36, LEAVE = 0.68, HOME = 0.95;
        return { seconds: 9, play: (k, f, ends) => {
          way.set(walks ? ends.aTop : ends.a, walks ? ends.bTop : ends.b);
          if (k < OUT) goer.from(way.from);
          const going = smooth((k - OUT) / (THERE - OUT)), back = smooth((k - LEAVE) / (HOME - LEAVE));
          const u = going - back;
          const moving = k > OUT && k < THERE ? hold((k - OUT) / (THERE - OUT), 0.18) : k > LEAVE && k < HOME ? hold((k - LEAVE) / (HOME - LEAVE), 0.18) : 0;
          const busy = hold((k - THERE) / (LEAVE - THERE), 0.2);
          f.joy = doing.who === "board" ? bump((k > LEAVE ? (k - LEAVE) / (HOME - LEAVE) : (k - OUT) / (THERE - OUT)) * 1) * 0.5 + (k > LEAVE ? 0 : 0) : busy * 0.3;
          way.at(u, here);
          // Seen off and met with a little jump.
          here.y += busy * Math.abs(Math.sin(f.t * 5)) * (walks ? 0.05 : 0.02);
          goer.stand(f, way, u, here, smooth(k / OUT) * smooth((1 - k) / (1 - HOME)), moving, busy);
          this.once(1, k >= THERE, () => cues.arrive("b", 0.7));
          this.once(2, k >= HOME, () => cues.arrive("a", 0.6));
          if (crumbs) {
            crumbs.show(busy > 0);
            for (let i = 0; i < 12; i += 1) {
              const life = ((k - THERE) / (LEAVE - THERE)) * 3.2 - i * 0.21;
              const u2 = life > 0 && life < 1 ? life : -1;
              crumbs.set(i, here.x + (hash(i) - 0.5) * 0.5 * Math.max(0, u2), ends.bTop.y + 0.08 + Math.max(0, u2) * 0.22 - Math.max(0, u2) ** 2 * 0.9, here.z + 0.12 + hash(i + 4) * 0.1, u2 < 0 ? 0 : (0.014 + hash(i + 2) * 0.016) * (1 - u2 * u2), i, f.t * 5);
            }
          }
          if (steam) for (let i = 0; i < 3; i += 1) { const s = (f.t * 0.6 + i / 3) % 1; steam.set(i, goer.holder.visible ? s : -1, here.x + Math.sin(i * 2 + f.t) * 0.04, here.y + 0.3 + s * 0.35, here.z, 0.4); }
          if (smoke) for (let i = 0; i < 5; i += 1) { const s = (f.t * 0.9 + i / 5) % 1; way.at(clamp01(u - (back > 0 ? -1 : 1) * s * 0.16), scratch); smoke.set(i, moving > 0.05 ? s : -1, scratch.x, scratch.y + 0.24 + s * 0.2, scratch.z, 0.55); }
          lamp?.set(hold(k, 0.1), 1 + Math.sin(f.t * 7) * 0.05);
        } };
      }

      case "orbit": {
        const goer = new Goer(piece, root, doing.who);
        const halo = new Glow(piece, root, tones[0], 0.9);
        const OUT = 0.06, THERE = 0.24, LEAVE = 0.8, HOME = 0.96;
        const reach = new THREE.Vector3();
        return { seconds: 9.5, play: (k, f, ends) => {
          const a = ((k - THERE) / (LEAVE - THERE)) * TAU * 2 + Math.PI * 0.5;
          const round = (angle: number, out: THREE.Vector3) => {
            const wide = 0.5 + Math.abs(ends.bTop.y - ends.bMiddle.y) * 0.6;
            // Round in front and over, tipped like any orbit; what is behind her would not be seen.
            return out.set(ends.bMiddle.x + Math.cos(angle) * wide, ends.bMiddle.y + Math.sin(angle) * wide * 0.62, ends.b.z + 0.12 + Math.sin(angle + 0.9) * 0.14);
          };
          const moving = k > OUT && k < HOME ? 1 : 0;
          if (k < THERE) { way.set(ends.a, round(Math.PI * 0.5, reach)); if (k < OUT) goer.from(way.from); way.at(smooth((k - OUT) / (THERE - OUT)), here); }
          else if (k < LEAVE) round(a, here);
          else { way.set(ends.a, round(Math.PI * 0.5, reach)); way.at(1 - smooth((k - LEAVE) / (HOME - LEAVE)), here); }
          goer.stand(f, null, 0, here, smooth(k / OUT) * smooth((1 - k) / (1 - HOME)), moving, 0);
          halo.sprite.position.copy(ends.b);
          halo.set(hold((k - THERE) / (LEAVE - THERE), 0.2) * 0.45);
          this.once(1, k >= THERE, () => cues.arrive("b", 0.7));
          this.once(2, k >= (THERE + LEAVE) / 2, () => cues.arrive("b", 0.4));
          this.once(3, k >= HOME, () => cues.arrive("a", 0.6));
        } };
      }

      case "gifts": {
        const N = 4;
        const { motes, size } = tokens(piece, root, doing.what, doing.colour, N);
        const sparkle = new Motes(piece, root, 12, new THREE.OctahedronGeometry(1, 0), std(0xfff3cf, 0, 0.4, { emissive: 0xfff3cf, emissiveIntensity: 0.8 }));
        const START = [0.04, 0.2, 0.36, 0.66], LASTS = 0.24;
        return { seconds: 6.5, play: (k, f, ends) => {
          motes.show();
          let burst = -1, end = ends.b;
          for (let i = 0; i < N; i += 1) {
            const u = (k - START[i]) / LASTS;
            const home = i === N - 1;
            const from = home ? ends.b : ends.a, to = home ? ends.a : ends.b;
            if (u < 0 || u > 1.02) motes.set(i, 0, 0, 0, 0);
            else {
              const v = clamp01(u);
              thrown(from, to, v, 0.45, here);
              const s = size * (home ? 1.35 : 1) * smooth(v * 6) * (1 - smooth((u - 0.97) * 20)) * 1.15;
              const tumble = doing.what === "letter" || doing.what === "clover" || doing.what === "heart" ? Math.sin(v * 9 + i) * 0.5 : v * 8 + i;
              motes.set(i, here.x, here.y, here.z, s, tumble * 0.4, tumble, Math.sin(v * 7 + i) * 0.6);
            }
            const after = (k - START[i] - LASTS) / 0.12;
            if (after >= 0 && after < 1) { burst = after; end = to; }
            this.once(i, k >= START[i] + LASTS, () => cues.arrive(home ? "a" : "b", home ? 0.9 : 0.45));
          }
          sparkle.show(burst >= 0);
          if (burst >= 0) for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU + i, r = 0.08 + burst * 0.34 * (0.6 + hash(i) * 0.6); sparkle.set(i, end.x + Math.cos(a) * r, end.y + Math.sin(a) * r + burst * 0.05, end.z + 0.04, 0.03 * (1 - burst), f.t * 4, i); }
        } };
      }

      case "pour": {
        const N = 22;
        const { motes, size } = tokens(piece, root, doing.what, doing.colour, N);
        const steam = doing.after === "steam" ? new Puffs(piece, root, 5, 0xc2cfdb, 0.4) : null;
        const light = doing.after === "glow" ? new Glow(piece, root, doing.colour, 1.3) : null;
        const ring = new Ripple(piece, root, doing.colour, 0.1, 0.55);
        const above = new THREE.Vector3();
        return { seconds: 6.5, play: (k, f, ends) => {
          motes.show(k < 0.72);
          const high = Math.max(0.35, (ends.bTop.y - ends.aTop.y) * 0.55 + 0.45);
          above.copy(ends.bTop); above.z = mix(ends.bTop.z, ends.b.z, 0.7);
          if (k < 0.72) for (let i = 0; i < N; i += 1) {
            const u = (k - 0.03 - i * 0.02) / 0.22;
            if (u <= 0 || u >= 1) { motes.set(i, 0, 0, 0, 0); continue; }
            thrown(ends.aTop, above, u, high, here);
            const fall = doing.what === "drop";
            motes.set(i, here.x + (hash(i) - 0.5) * 0.14, here.y + (hash(i + 7) - 0.5) * 0.08, here.z + (hash(i + 3) - 0.5) * 0.1, size * (0.75 + hash(i + 5) * 0.5) * smooth(u * 8) * smooth((1 - u) * 12), fall ? 0 : f.t * 3 + i, i, fall ? Math.atan2(ends.bTop.x - ends.aTop.x, 1) * (u - 0.5) * 2 : f.t * 2 + i * 2);
          }
          this.once(1, k >= 0.25, () => cues.arrive("b", 0.5));
          this.once(2, k >= 0.6, () => cues.arrive("b", 0.8));
          const after = clamp01((k - 0.3) / 0.7);
          if (steam) for (let i = 0; i < 5; i += 1) { const s = (f.t * 0.45 + i / 5) % 1; steam.set(i, after > 0 && after < 1 ? s : -1, above.x + Math.sin(i * 2.4 + f.t * 0.8) * 0.1 * (0.4 + s), above.y + 0.02 + s * 0.6, above.z + 0.05, 0.6 * hold(after, 0.2)); }
          if (light) { light.sprite.position.copy(ends.b); light.set(hold(after, 0.3) * (0.75 + Math.sin(f.t * 6) * 0.1)); }
          ring.mesh.position.copy(ends.b);
          ring.set(k > 0.58 && k < 0.8 ? (k - 0.58) / 0.22 : -1);
        } };
      }

      case "nap": {
        const dreams = new Motes(piece, root, 14, new THREE.SphereGeometry(1, 16, 12), phys(0xf3f0ff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.5 }));
        const heart = tokenShape("heart");
        const dream = piece.bring(root, group(mesh(heart.geometry, phys(0xff8fa8, { roughness: 0.25, clearcoat: 0.8 })), mesh(new THREE.SphereGeometry(1.7, 28, 20), phys(0xf3f0ff, { roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.4, depthWrite: false }))));
        const middle = new THREE.Vector3();
        return { seconds: 12, play: (k, f, ends) => {
          this.once(1, k >= 0.01, () => cues.hush(10.4));
          way.set(ends.aTop, ends.bTop, 0.3);
          // Between them, and a little towards the middle of her, where there is room for it.
          middle.addVectors(ends.aTop, ends.bTop).multiplyScalar(0.36);
          middle.z = Math.max(ends.a.z, ends.b.z) + 0.25;
          dreams.show();
          for (let i = 0; i < 14; i += 1) {
            const mine = i % 2;
            const s = k * 5 - 0.4 - Math.floor(i / 2) * 0.5;
            const u = s < 0 || k > 0.86 ? -1 : s % 1.2;
            if (u < 0 || u > 1) { dreams.set(i, 0, 0, 0, 0); continue; }
            way.at(mine ? 1 - u * 0.5 : u * 0.5, here);
            dreams.set(i, here.x + Math.sin(u * 8 + i) * 0.05, here.y + bump(u) * 0.08, here.z, (0.035 + u * 0.05) * smooth(u * 5) * smooth((1 - u) * 6));
          }
          // What they are both dreaming of.
          const grown = smooth((k - 0.24) / 0.3) * (1 - smooth((k - 0.9) / 0.03));
          dream.visible = grown > 0.01;
          dream.position.copy(middle); dream.position.y += 0.1 + Math.sin(f.t * 1.3) * 0.03;
          dream.scale.setScalar(heart.size * 1.7 * grown * (1 + Math.sin(f.t * 1.6) * 0.04));
          dream.children[0].rotation.y = f.t * 0.8;
          this.once(2, k >= 0.91, () => { cues.arrive("a", 0.6); cues.arrive("b", 0.6); });
        } };
      }

      case "duet": {
        const N = 16;
        const { motes, size } = tokens(piece, root, "note", doing.colour, N);
        const rings = [0, 1].map(() => new Ripple(piece, root, doing.colour, 0.12, 0.7));
        // Call, answer, call, answer, and then both.
        const BEATS: ReadonlyArray<readonly [number, "a" | "b" | "both"]> = [[0.03, "a"], [0.09, "a"], [0.2, "b"], [0.26, "b"], [0.37, "a"], [0.43, "a"], [0.5, "b"], [0.56, "b"], [0.67, "both"], [0.74, "both"], [0.81, "both"]];
        return { seconds: 7, play: (k, f, ends) => {
          motes.show();
          for (let i = 0; i < N; i += 1) motes.set(i, 0, 0, 0, 0);
          let n = 0;
          rings.forEach(ring => ring.set(-1));
          BEATS.forEach(([at, who], i) => {
            const u = (k - at) / 0.19;
            if (who !== "both") this.once(i, u >= 0, () => cues.arrive(who, 0.35));
            else this.once(i, u >= 0, () => { cues.arrive("a", 0.35); cues.arrive("b", 0.35); });
            for (const end of who === "both" ? (["a", "b"] as const) : [who]) {
              if (u >= 0 && u < 1 && n < N) {
                const from = end === "a" ? ends.a : ends.b;
                const other = end === "a" ? ends.b : ends.a;
                // They rise, and lean towards whoever they are for.
                motes.set(n, from.x + (other.x - from.x) * u * u * 0.4 + Math.sin(u * 6 + i) * 0.07, from.y + 0.1 + u * 0.55, from.z + 0.1 + u * 0.15, size * smooth(u * 6) * smooth((1 - u) * 3), 0, Math.sin(f.t * 3 + i) * 0.5, Math.sin(u * 8 + i) * 0.3);
                n += 1;
              }
              if (u >= 0 && u < 0.6) { const ring = rings[end === "a" ? 0 : 1]; ring.mesh.position.copy(end === "a" ? ends.a : ends.b); ring.set(u / 0.6, 0.6); }
            }
          });
        } };
      }

      case "chase": {
        const N = 26;
        const { motes, size } = tokens(piece, root, doing.what, doing.colour, N);
        const lights = [new Glow(piece, root, doing.colour, 0.6), new Glow(piece, root, tones[1], 0.6)];
        return { seconds: 8, play: (k, f, ends) => {
          way.set(ends.a, ends.b);
          motes.show();
          const strength = hold(k, 0.12);
          for (let i = 0; i < N; i += 1) {
            const team = i % 2;
            // Round and round between them, the one always just behind the other.
            const s = k * 3.2 - (i >> 1) * 0.035 - team * 0.5;
            const lap = s - Math.floor(s / 2) * 2;
            const u = lap < 1 ? lap : 2 - lap;
            way.at(smooth(u), here);
            const a = s * 9 + team * Math.PI, r = 0.15 * bump(u * 0.9 + 0.05) + 0.03;
            here.y += Math.sin(a) * r; here.x += Math.cos(a) * r; here.z += Math.cos(a) * r * 0.7;
            motes.set(i, here.x, here.y, here.z, s < 0 ? 0 : size * (1 - (i >> 1) / 15) * strength, a, f.t * 2 + i, a * 0.7);
            if (i < 2) { lights[i].sprite.position.copy(here); lights[i].set(s < 0 ? 0 : strength * 0.7); }
          }
          this.once(1, k >= 0.31, () => cues.arrive("b", 0.5));
          this.once(2, k >= 0.62, () => cues.arrive("a", 0.5));
          this.once(3, k >= 0.94, () => { cues.arrive("a", 0.4); cues.arrive("b", 0.4); });
        } };
      }

      case "thread": {
        const N = 11;
        const cord = new Cord(piece, root, 0x3a3f46, 0.012);
        const bulbs = [0, 1].map(i => new Motes(piece, root, N, new THREE.SphereGeometry(1, 14, 10), std(doing.colour, 0, 0.3, { emissive: doing.colour, emissiveIntensity: i ? 1.1 : 0.15 })));
        const lights = [0, 1, 2].map(() => new Glow(piece, root, doing.colour, 0.55));
        const goer = doing.who ? new Goer(piece, root, doing.who) : null;
        return { seconds: doing.who ? 10 : 8, play: (k, f, ends) => {
          way.set(ends.aTop, ends.bTop, 0.2);
          const drawn = smooth(k / 0.2) * (1 - smooth((k - 0.88) / 0.1));
          const sag = 0.16 + ends.aTop.distanceTo(ends.bTop) * 0.1;
          const wind = Math.sin(f.t * 2.3) * 0.02;
          const hang = (u: number, out: THREE.Vector3) => { way.at(u, out); out.y -= 4 * u * (1 - u) * sag; out.x += Math.sin(u * Math.PI) * wind; };
          cord.lay(drawn, hang);
          for (const set of bulbs) set.show(drawn > 0.02);
          for (let i = 0; i < N; i += 1) {
            const u = (i + 0.5) / N;
            hang(u, here);
            const there = drawn > u ? 1 : 0;
            // They come on one by one, then take turns.
            const lit = k > 0.2 + u * 0.12 ? 0.55 + 0.45 * Math.sin(f.t * 5 - i * 1.1) : 0;
            const size = 0.055 * there;
            bulbs[0].set(i, here.x, here.y - 0.065, here.z, size * (1 - lit * 0.9));
            bulbs[1].set(i, here.x, here.y - 0.065, here.z, size * lit * 1.05);
          }
          lights.forEach((light, i) => { hang((i + 0.5) / 3, light.sprite.position); light.set(hold((k - 0.2) / 0.7, 0.2) * 0.5); });
          this.once(1, k >= 0.2, () => cues.arrive("b", 0.6));
          this.once(2, k >= 0.35, () => { cues.arrive("a", 0.4); cues.arrive("b", 0.4); });
          if (goer) {
            const u = smooth((k - 0.24) / 0.28) - smooth((k - 0.58) / 0.26);
            const moving = (k > 0.25 && k < 0.51) || (k > 0.59 && k < 0.83) ? 1 : 0;
            hang(clamp01(u * 0.86 + 0.07), here);
            here.y -= 0.3;
            if (k < 0.22) goer.from(here);
            goer.stand(f, null, 0, here, smooth((k - 0.2) / 0.05) * (1 - smooth((k - 0.84) / 0.04)), moving, 0);
          }
        } };
      }

      case "relay": {
        const orb = piece.bring(root, mesh(new THREE.SphereGeometry(0.05, 16, 12), std(doing.colour, 0, 0.3, { emissive: doing.colour, emissiveIntensity: 1.2 })));
        const light = new Glow(piece, root, doing.colour, 0.7);
        const rings = [0, 1].map(() => new Ripple(piece, root, doing.colour, 0.1, 0.8));
        const tail = new Motes(piece, root, 12, new THREE.SphereGeometry(1, 8, 6), std(doing.colour, 0, 0.4, { emissive: doing.colour, emissiveIntensity: 0.7 }));
        const LEGS = 4;
        return { seconds: 6.5, play: (k, f, ends) => {
          way.set(ends.a, ends.b, 1.4);
          const s = clamp01(k / 0.92) * LEGS, leg = Math.min(LEGS - 1, Math.floor(s)), u = smooth(clamp01((s - leg) * 1.35));
          const along = leg % 2 ? 1 - u : u;
          way.at(along, here);
          orb.visible = k < 0.94;
          orb.position.copy(here);
          orb.scale.setScalar(1 + Math.sin(f.t * 12) * 0.08);
          light.sprite.position.copy(here); light.set(k < 0.94 ? 0.9 : 0);
          tail.show(k < 0.94);
          for (let i = 0; i < 12; i += 1) { const back = clamp01(along + (leg % 2 ? 1 : -1) * (i + 1) * 0.018); way.at(back, scratch); tail.set(i, scratch.x, scratch.y, scratch.z, u > 0.02 && u < 0.98 ? 0.032 * (1 - i / 12) : 0); }
          for (let i = 0; i < LEGS; i += 1) this.once(i, s >= i + 0.74, () => cues.arrive(i % 2 ? "a" : "b", 0.5));
          rings.forEach((ring, i) => { ring.mesh.position.copy(i ? ends.b : ends.a); const since = s - leg - 0.74; ring.set((leg % 2 ? 0 : 1) === i && since > 0 ? clamp01(since / 0.26) * 0.99 : -1); });
        } };
      }

      case "eclipse": {
        const dark = piece.bring(root, mesh(new THREE.SphereGeometry(0.34, 36, 24), std(0x0b0e16, 0, 0.9)));
        const corona = [new Glow(piece, root, 0xfff1d0, 2.1), new Glow(piece, root, 0xffc46a, 1.35)];
        const ring = new Ripple(piece, root, 0xfff4dc, 0.35, 0.4);
        const diamond = new Glow(piece, root, 0xffffff, 0.75);
        return { seconds: 9, play: (k, f, ends) => {
          way.set(ends.a, ends.b, 0.5);
          // Over, nine tenths of the way in, held, and on past.
          const u = smooth(k / 0.34);
          way.at(u, here);
          const past = smooth((k - 0.7) / 0.24);
          here.x += past * 0.75; here.y += past * 0.16;
          const wide = Math.max(0.3, Math.abs(ends.bTop.y - ends.bMiddle.y)) / 0.34;
          dark.visible = k < 0.97;
          dark.position.copy(here); dark.position.z += 0.16;
          dark.scale.setScalar(mix(0.35, wide * 0.96, u) * smooth(k * 12) * (1 - smooth((k - 0.86) / 0.1)));
          const total = hold((k - 0.3) / 0.42, 0.18);
          for (const light of corona) light.sprite.position.copy(ends.b);
          corona[0].set(total * (0.9 + Math.sin(f.t * 3) * 0.05), wide * (1 + total * 0.15));
          corona[1].set(total, wide);
          ring.mesh.position.copy(ends.b); ring.mesh.position.z += 0.02;
          ring.set(total > 0.4 ? 0.3 : -1, total);
          diamond.sprite.position.copy(ends.b); diamond.sprite.position.x -= 0.26 * wide; diamond.sprite.position.y += 0.2 * wide; diamond.sprite.position.z += 0.2;
          diamond.set(bump((k - 0.66) / 0.12));
          this.once(1, k >= 0.34, () => cues.arrive("b", 0.4));
          this.once(2, k >= 0.72, () => cues.arrive("b", 1));
        } };
      }
    }
  }

  /** A paw comes out of the dark of her eye, a long way out. */
  private paw(way: Way): Act {
    const { piece, root, cues } = this;
    const goer = new Goer(piece, root, "paw");
    const fur = furred(0xe79a4b);
    const arm = piece.bring(root, mesh(new THREE.CylinderGeometry(0.75, 1, 1, 18).translate(0, 0.5, 0), fur));
    const stripes = [0.2, 0.36, 0.52, 0.68].map(() => piece.bring(root, mesh(new THREE.TorusGeometry(1, 0.16, 8, 22), furred(0xb96a24))));
    const splash = new Motes(piece, root, 10, new THREE.SphereGeometry(1, 10, 8), phys(0xc9efff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.75 }));
    const tip = new THREE.Vector3(), along = new THREE.Vector3();
    return { seconds: 7.5, play: (k, f, ends) => {
      way.set(ends.a, ends.b, 0.4);
      const reach = smooth(k / 0.26) * (1 - smooth((k - 0.82) / 0.16));
      const pats = [0.34, 0.48, 0.62, 0.68];
      let pat = 0;
      pats.forEach((at, i) => { pat = Math.max(pat, bump((k - at) / 0.09)); this.once(i, k >= at + 0.045, () => cues.arrive("b", 0.5)); });
      way.at(reach * (0.9 + pat * 0.06), tip);
      tip.y += 0.2 * reach - pat * 0.2;
      // Thinking about it.
      tip.x += Math.sin(f.t * 2.6) * 0.03 * reach;
      along.subVectors(tip, ends.a);
      const length = along.length();
      const out = reach > 0.02;
      goer.holder.visible = out;
      goer.holder.position.copy(tip);
      goer.holder.scale.setScalar(goer.body.size * mix(0.35, 1, smooth(reach * 1.6)));
      goer.holder.rotation.set(0.25, along.x < 0 ? Math.PI : 0, 0);
      goer.holder.children[0].rotation.z = -0.35 - pat * 0.5;
      arm.visible = out;
      if (out) {
        along.divideScalar(length);
        arm.position.copy(ends.a);
        arm.quaternion.setFromUnitVectors(up, along);
        const r = 0.085 * mix(0.4, 1, reach);
        arm.scale.set(r, length * 0.97, r);
      }
      stripes.forEach((stripe, i) => {
        stripe.visible = out && reach > 0.25;
        const u = 0.28 + i * 0.16;
        stripe.position.copy(ends.a).addScaledVector(along, length * u);
        stripe.quaternion.setFromUnitVectors(face.set(0, 0, 1), along);
        stripe.scale.setScalar(0.085 * (1 - u * 0.25) * mix(0.4, 1, reach) * 0.97);
      });
      const wet = k - 0.385;
      splash.show(wet > 0 && k < 0.85);
      for (let i = 0; i < 10; i += 1) {
        const u = ((wet - Math.floor(i / 4) * 0.14) / 0.1);
        const a = hash(i) * TAU;
        splash.set(i, ends.b.x + Math.cos(a) * 0.2 * u, ends.bTop.y - 0.05 + u * 0.4 - u * u * 0.5, ends.b.z + Math.sin(a) * 0.1 * u, u > 0 && u < 1 ? 0.028 * (1 - u) : 0);
      }
    } };
  }
}
