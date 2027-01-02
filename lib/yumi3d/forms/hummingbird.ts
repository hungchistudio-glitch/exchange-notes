import * as THREE from "three";

import { group, mesh } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { birdFoot, feathers, foldedWing, hackles, openWing, trail, type Stops } from "../souls/birdShape";
import { ball, tube, type V3 } from "../souls/foxShape";
import { COAT, CORAL, COVERT, CREAM, dressOf, FLIGHT, FUCHSIA, hummerHead, ROSE, RUBY, STREAMER, TAIL, trumpet, VIOLET, type Dress } from "../souls/hummingbirdLook";
import { bead, type Tint } from "../souls/insectShape";
import { blossom, blush, curled, DEEP, JADE, laid, leaf, petal, vine } from "../souls/leafShape";
import { type FormPiece } from "./crystal";
import { bladeCut, collar, setGem } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";
import { foldedPair } from "../souls/limbs";

/* =========================================================
   The hummingbird's forms (Chi, 2026-12-12): 噴射騎士 → 千翼守護.
   Quick and jewelled: the faster it goes, the more it shines.

     0 寶寶   at the flower pinned to her (companions.ts)
     1 少年   寶石蜂鳥: head first into its flower, wings up, tail wide open,
              two streamers in it; its bill crystal, a ruby at its brow
     2 成年   棲枝蜂鳥: perched on her ring, its wings folded, a ruff of
              petals under its ruby throat, its streamers past the ring
     3 完全體 噴射騎士: beside her in petals for plates, a rapier as fine as
              its own bill, a flower for a shield, two trumpet flowers on its
              back for jets
     4 究極體 千翼守護: behind her, one pair of wings and, seen through them,
              the two places they have just been; a wreath of flowers

   Made finer (Chi, 2026-12-15: 照這個水準做 · 草 翡翠葉脈 · 花瓣甲、細長刺劍):
   the same small bird at every age (souls/hummingbirdLook.ts), its armour
   petals and leaves (souls/leafShape.ts).
   ========================================================= */

const SIDES = [-1, 1] as const;

type Still = { whenStill(put: () => void): void };
/** Its colours flare as it is glad; still, they are as they were built. */
function flares(piece: Still, d: Dress) {
  const rest = d.quills.emissiveIntensity, then = d.caught.emissiveIntensity;
  piece.whenStill(() => { d.quills.emissiveIntensity = rest; d.caught.emissiveIntensity = then; });
  return (f: { t: number; joy: number; night: number }) => {
    const k = 1 + Math.max(0, Math.sin(f.t * 1.7)) ** 6 * 0.35 + f.night * 0.3 + f.joy * 0.7;
    d.quills.emissiveIntensity = rest * k; d.caught.emissiveIntensity = then * k;
  };
}

/** Petals set round +Y at `y`, each from `r` out, their points down and out: a ruff, a skirt, a cuff. `face` turns the first of them round. */
function ringOf(d: Dress, o: { n: number; r: number; y: number; length: number; width: number; colour: Tint; out: number; round?: number; from?: number; deep?: number; curl?: number; cup?: number; point?: number; seed?: number; z?: number; x?: number }) {
  return Array.from({ length: o.n }, (_, i) => {
    const full = o.round === undefined, a = (o.from ?? 0) + (full ? (i / o.n) * Math.PI * 2 : ((i / (o.n - 1)) * 2 - 1) * o.round!), s = Math.sin(a), c = Math.cos(a);
    return at(laid(petal({ length: o.length, width: o.width, colour: o.colour, cup: o.cup ?? -0.3, curl: o.curl ?? -0.2, point: o.point ?? 0.5, claw: 0.45, broad: 0.5, seed: i + (o.seed ?? 0) }, d.petal), [s * o.out, -1, c * o.out], [s, o.out, c]), (o.x ?? 0) + s * o.r, o.y, (o.z ?? 0) + c * o.r * (o.deep ?? 1));
  });
}

const TAIL_FAN: Stops = TAIL;

// ------------------------------------------------------------- 1 少年

/* 寶石蜂鳥 (made again, Chi, 2026-12-25: 不應該有相似的進化): head first into its flower out of a dive, its wings
   thrown up, its tail wide open; its bill crystal, a ruby at its brow. */
function buildYoung(): FormPiece {
  const d = dressOf({ scale: 0.032 }), main = d.coat(COAT.main), pale = d.coat(CREAM);
  const body = group(
    tube(main, [[0, -0.1, -0.05], [0, -0.05, -0.026], [0, 0.014, 0.0], [0, 0.07, 0.01]], [0.022, 0.05, 0.058, 0.043], 12, 12), ball(main, [0, 0.016, -0.002], [0.06, 0.06, 0.056]),
    tube(pale, [[0, -0.066, -0.004], [0, -0.012, 0.026], [0, 0.044, 0.03]], [0.026, 0.044, 0.038], 8, 10),
  );
  const head = hummerHead(1, d, { scale: 0.16, at: [0, 0.128, 0.026], bill: 1.0, gorget: 9 });
  head.face.rotation.set(-0.86, 0.3, 0);
  const UP = [0, 0.02, 0.02] as const, DOWN = [0.02, -0.03, 0.03] as const;
  head.look.group.position.set(...UP);
  const y = head.crown[1] - 0.12;
  head.look.head.add(turned(at(setGem(0.062, d.ruby, d.metal, { sides: 8, claws: 5 }), 0, y, head.on(0, y) + 0.004), -0.62), ...SIDES.map(side => turned(at(setGem(0.034, d.ruby, d.metal, { sides: 8, claws: 4 }), side * 0.12, y - 0.015, head.on(side * 0.12, y - 0.015) + 0.004), -0.5, side * 0.35)));
  // Its tail thrown open to the reader: seven, and the two long ones with an eye at their ends.
  const fan = at(turned(group(feathers([-3, -2, -1, 0, 1, 2, 3].map(i => ({ from: [i * 0.004, 0, Math.abs(i) * -0.0015] as V3, angle: -Math.PI / 2 + i * 0.27, length: 0.225 - Math.abs(i) * 0.008, width: 0.058, stops: i % 2 ? TAIL : COVERT, point: 0.12, droop: 0.05, seed: i + 5, rows: 5 })), d.quills)), 0.2, 1.05), 0, -0.088, -0.046);
  const wings = SIDES.map(side => {
    const pivot = group(openWing({ span: 0.36, side, quills: d.quills, flight: FLIGHT, coverts: COVERT, coat: main, up: 0.3, point: 0.55, hand: 8, arm: 4 }));
    pivot.position.set(side * 0.038, 0.05, -0.012);
    pivot.rotation.set(-0.5, side * 0.75, side * 0.1);
    return { pivot, side };
  });
  const feet = SIDES.map(side => tube(d.leg, [[side * 0.02, -0.045, 0.02], [side * 0.021, -0.066, 0.034], [side * 0.02, -0.07, 0.05]], [0.0055, 0.0045, 0.003], 4, 5));
  const neck = turned(at(group(...ringOf(d, { n: 8, r: 0.043, y: 0, length: 0.08, width: 0.054, colour: FUCHSIA, out: 1.0, from: 0.2, seed: 3 })), 0, 0.078, 0.014), -0.2);
  const inner = group(body, head.face, fan, ...wings.map(w => w.pivot), ...feet, neck), bird = group(inner);
  const tails = SIDES.map(side => trail(inner, d.quills, { length: 0.44, width: 0.074, stops: STREAMER, point: 0.3, eye: true, seed: 9 + side, segments: 10 }, [side * 0.01, -0.09, -0.05], Math.PI + side * 0.34, side * 0.5, side, { lean: 0.2, yaw: 1.05, wave: 0.05 }));
  inner.rotation.y = -Math.PI / 2 + 0.55;
  bird.rotation.z = 1.98;
  bird.scale.setScalar(1.42);
  bird.position.set(0.12, 0.2, 0.12);
  // Where its bill comes to, there the flower is, its mouth held up to it.
  bird.updateMatrixWorld(true);
  const tip = head.face.localToWorld(new THREE.Vector3(0, -0.03, 1.36)), way = head.face.localToWorld(new THREE.Vector3(0, -0.03, 0.4)).sub(tip).normalize();
  const bloom = trumpet(d, 0.2, { seed: 2 }), foot = tip.clone().addScaledVector(way, -0.17);
  bloom.position.copy(foot);
  bloom.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
  const [fx, fy, fz] = foot.toArray();
  // Its stem goes once round on itself on the way to where it is pinned.
  const stem = vine([[0.12, -0.34, 0.0], [0.03, -0.42, 0.03], [fx + 0.02, -0.44, 0.05], [fx - 0.13, -0.34, fz * 0.5], [fx - 0.1, fy - 0.1, fz * 0.8], [fx - way.x * 0.02, fy - way.y * 0.02, fz - way.z * 0.02]], 0.0135, d.stem, { segments: 26, around: 7, tip: 0.7 });
  const leaves = ([[0.09, -0.37, 0.01, -0.7, 0.2], [fx + 0.03, -0.435, 0.05, 2.7, 0.17], [fx - 0.125, -0.3, fz * 0.55, 1.2, 0.18]] as const).map(([x, ly, z, a, l], i) => { const one = group(leaf({ length: l, width: l * 0.56, fold: 0.18, curl: 0.16, teeth: 6, seed: i + 3, colour: blush(0x0a5030, 0x4cb84e) }, d.leaf)); one.position.set(x, ly, z); one.rotation.set(0.25, 0, a); return one; });
  const pin = mesh(shapes.cylinder(0.012, 0.012, 0.16, 8), d.metal, 0.12, -0.34, -0.06);
  pin.rotation.x = Math.PI / 2;
  const front = group(pin, stem, ...leaves, bloom, bird);
  front.userData.lengthwise = true;
  finerSkin(bird);
  formLife(front, {
    seed: 120, head, up: UP, down: DOWN, tilt: 0.1, body, tails, snore: [0.4, 0.4, 0.3],
    wings: wings.map(w => ({ ...w, amp: 0.3, speed: 5.5, joy: 0.5 })),
    lights: [{ parent: bird, at: [-0.1, 0.0, 0.08], colour: 0xff5a8c, size: 0.2, base: 0.35 }],
    more: piece => {
      const flare = flares(piece, d);
      return f => {
        flare(f);
        // In and out of its flower: it drinks as others sew.
        const sip = f.act(4, 5, 2.4), k = sip >= 0 ? Math.sin(sip * Math.PI) : 0, dart = Math.sin(f.t * 9) * k * 0.012 - f.joy * 0.05;
        piece.move(bird, -way.x * dart + Math.sin(f.t * 1.7) * 0.006, -way.y * dart + Math.sin(f.t * 5.3) * 0.006 * f.awake, 0);
        piece.turn(bird, 0, 0, Math.sin(f.c * 0.9) * 0.05 + f.joy * Math.sin(f.t * 10) * 0.08);
        piece.size(fan, 1 + Math.sin(f.c * 1.1) * 0.08 + f.joy * 0.2, 1, 1);
        piece.turn(bloom, Math.sin(f.t * 7) * k * 0.03, 0, Math.sin(f.t * 1.1) * 0.03);
      };
    },
  });
  delete head.look.head.userData.closeLook;
  front.scale.setScalar(1.08);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 棲枝蜂鳥: perched on her ring, its wings folded, petals under its ruby throat, its streamers falling past the ring. */
function buildPerched(): FormPiece {
  const d = dressOf({ scale: 0.024 }), main = d.coat(COAT.main), pale = d.coat(CREAM);
  const body = group(
    tube(main, [[-0.2, 0.12, -0.01], [-0.11, 0.21, 0], [0.02, 0.31, 0.01], [0.09, 0.45, 0.025], [0.115, 0.6, 0.04]], [0.05, 0.132, 0.162, 0.118, 0.11], 16, 10),
    ball(main, [0.0, 0.29, 0.01], [0.168, 0.16, 0.155]),
    tube(pale, [[0.02, 0.15, 0.05], [0.11, 0.27, 0.06], [0.14, 0.41, 0.065]], [0.09, 0.128, 0.1], 10, 9),
  );
  const face = hummerHead(2, d, { scale: 0.46, at: [0.125, 0.69, 0.065], bill: 1.12, dip: 0.1, gorget: 12 });
  face.face.rotation.y = 0.66;
  const UP = [0, 0.035, 0.02] as const, DOWN = [0.02, -0.04, 0.045] as const;
  face.look.group.position.set(...UP);
  const brow = face.crown[1] - 0.13;
  face.look.head.add(turned(at(setGem(0.048, d.ruby, d.metal, { sides: 10, claws: 5 }), 0, brow, face.on(0, brow) + 0.006), -0.55));
  const folded = SIDES.map(side => {
    const wing = foldedWing({ span: 0.64, side, quills: d.quills, flight: FLIGHT, coverts: COVERT, coat: main, point: 0.6 });
    const pivot = group(side < 0 ? wing : turned(group(wing), 0, Math.PI));
    pivot.position.set(0.065, 0.42, side * -0.135);
    pivot.rotation.set(side * 0.06, -side * 0.14, 0.2);
    return pivot;
  });
  // Two rings of petals at its neck, and a ruby where they open.
  const ruff = turned(at(group(
    ...ringOf(d, { n: 9, r: 0.118, y: 0, length: 0.21, width: 0.14, colour: FUCHSIA, out: 0.95, curl: -0.12, seed: 1 }),
    ...ringOf(d, { n: 8, r: 0.112, y: 0.026, length: 0.14, width: 0.105, colour: ROSE, out: 1.5, from: 0.35, curl: -0.1, seed: 14 }),
    turned(at(setGem(0.032, d.ruby, d.metal, { sides: 10, claws: 5 }), 0, -0.02, 0.2), 0.2),
  ), 0.108, 0.535, 0.035), 0.06, 0.6, -0.12);
  const feet = [0.07, -0.035].map((x, i) => {
    const foot = birdFoot(d.leg, d.claw, 0.085, [0.0, 0.14, -0.01], 0.35);
    foot.position.set(x, -0.005, i ? -0.03 : 0.055);
    foot.rotation.set(0, 0.5, 0);
    return foot;
  });
  const front = group(body, ...folded, face.face, ruff, ...feet);
  const tails = [
    ...[-2, -1, 0, 1, 2].map(i => trail(front, d.quills, { length: 0.5 - Math.abs(i) * 0.03, width: 0.1, stops: i % 2 ? TAIL_FAN : COVERT, point: 0.25, seed: i + 5, segments: 8 }, [-0.18, 0.13 + i * 0.01, i * 0.014], Math.PI / 2 + 0.66 + i * 0.13, 0.22, i * 1.1, { wave: 0.05, yaw: 0.1 })),
    ...SIDES.map(side => trail(front, d.quills, { length: 1.12, width: 0.165, stops: STREAMER, point: 0.3, eye: true, seed: side + 12, segments: 14 }, [-0.19, 0.12, side * 0.02 - 0.01], Math.PI / 2 + 0.8 + side * 0.16, 0.5 + side * 0.2, side * 1.6 + 2, { wave: 0.07 })),
  ];
  finerSkin(front);
  foldedPair(folded[0], folded[1]);
  formLife(front, {
    seed: 121, head: face, up: UP, down: DOWN, tilt: 0.1, body, tails,
    lights: [{ at: [0.22, 0.48, 0.26], colour: 0xff5a8c, size: 0.22, base: 0.45 }],
    more: piece => {
      const flare = flares(piece, d);
      return f => {
        // A twitch of its folded wings.
        const flick = Math.max(0, Math.sin(f.t * 0.9 + 1) - 0.92) * 6;
        folded.forEach((wing, i) => piece.turn(wing, 0, 0, flick * 0.18 * (i ? 1 : 1.1) + f.joy * (0.22 + Math.sin(f.t * 26) * 0.14)));
        flare(f);
      };
    },
  });
  return ringForm(front, 104, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/** A rapier up +Y from the hand at the origin: a blade as fine as its bill, its guard a flower, a bow of gold over the hand. */
function rapier(d: Dress, length: number) {
  const guard = turned(at(blossom({ r: 0.1, petals: 5, open: 0.62, colour: ROSE, seed: 4 }, d.petal), 0, 0.072, 0), -Math.PI / 2);
  const grip = shapes.cylinder(0.0135, 0.0155, 0.16, 8);
  grip.deleteAttribute("uv");
  return group(
    at(mesh(bladeCut(length, [[0, 0.022], [0.08, 0.0175], [0.45, 0.0125], [0.8, 0.0085]], 0.013, 0.14), d.needle), 0, 0.11, 0),
    at(mesh(bladeCut(length * 0.3, [[0, 0.03], [0.4, 0.024], [0.75, 0.016]], 0.017, 0.2), d.metal), 0, 0.09, 0),
    guard, mesh(grip, d.leg, 0, 0, 0),
    vine([[0.02, 0.085, 0.02], [0.075, 0.05, 0.045], [0.085, -0.03, 0.05], [0.03, -0.085, 0.018], [0, -0.095, 0]], 0.0072, d.metal, { segments: 14, around: 4, tip: 0.9 }),
    ...SIDES.map(side => turned(at(vine(curled(0.13, side, 1.1), 0.0075, d.metal, { segments: 12, around: 4 }), 0, 0.086, 0), 0, 0, -side * 1.35)),
    at(collar(0.021, 0.022, d.metal, 8), 0, 0.078, 0), bead([0, -0.1, 0], 0.022, d.ruby, 7),
  );
}

/** A shield: an open flower, its leaves behind it, a ruby in its middle and pollen round that. */
function flowerShield(d: Dress, r: number) {
  return group(
    ...[0.5, 2.6, 4.7].map(a => turned(at(group(leaf({ length: r * 1.2, width: r * 0.6, fold: 0.1, curl: -0.1, teeth: 5, seed: a, colour: blush(DEEP, JADE) }, d.leaf)), 0, 0, -r * 0.06), 0, 0, a)),
    blossom({ r, petals: 7, rings: 2, open: 0.9, colour: FUCHSIA, inner: ROSE, seed: 2, wide: 0.95, point: 0.2 }, d.petal),
    ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return bead([Math.sin(a) * r * 0.27, Math.cos(a) * r * 0.27, r * 0.19], r * 0.042, d.pollen, 5); }),
    at(setGem(r * 0.17, d.ruby, d.metal, { sides: 10, claws: 6 }), 0, 0, r * 0.15),
  );
}

/* 噴射騎士: beside her in petals for plates, a rapier as fine as its bill, a flower for a shield, two trumpet flowers on its back. */
function buildJetKnight(): FormPiece {
  const d = dressOf({ lit: 0.55, scale: 0.02 }), main = d.coat(COAT.main), pale = d.coat(CREAM);
  const legs = group(...SIDES.flatMap(side => {
    const foot = birdFoot(d.leg, d.claw, 0.13, [0, 0.365, -0.08]);
    foot.position.set(side * 0.15, 0.03, 0.05);
    foot.rotation.y = side * 0.18;
    return [
      tube(main, [[side * 0.09, 0.82, 0], [side * 0.135, 0.66, 0.04], [side * 0.145, 0.5, 0.025], [side * 0.147, 0.4, -0.03]], [0.115, 0.118, 0.075, 0.045], 10, 8),
      foot,
      ...ringOf(d, { n: 5, r: 0.042, x: side * 0.147, y: 0.43, z: -0.012, length: 0.17, width: 0.098, colour: ROSE, out: 0.34, from: 0.3, seed: side + 4 }),
    ];
  }));
  const torso = group(
    tube(main, [[0, 0.72, -0.03], [0, 0.86, 0], [0, 1.05, 0.01], [0, 1.19, 0]], [0.14, 0.135, 0.185, 0.14], 12, 10),
    ball(main, [0, 0.79, -0.04], [0.16, 0.13, 0.15]), ball(main, [0, 1.07, 0.01], [0.205, 0.175, 0.165]),
    ...SIDES.map(side => ball(main, [side * 0.195, 1.15, -0.005], [0.085, 0.085, 0.085])),
    tube(pale, [[0, 0.8, 0.07], [0, 0.96, 0.1], [0, 1.1, 0.1]], [0.09, 0.115, 0.1], 8, 8),
    tube(main, [[0, 1.15, 0], [0, 1.32, 0], [0, 1.52, 0.03]], [0.145, 0.11, 0.115], 8, 9),
  );
  // Its breast: petals lapped as a bud's are; a skirt of two lengths, as a fuchsia hangs.
  const breast = ([[0.105, -0.34, 1.21, 0.36, 0.24, 0], [-0.105, 0.34, 1.21, 0.36, 0.24, 0], [0, 0, 1.235, 0.33, 0.22, 1]] as const).map(([x, z, y, length, width, i]) =>
    turned(at(petal({ down: true, length, width, colour: i ? ROSE : FUCHSIA, cup: -0.5, curl: -0.1, claw: 0.5, broad: 0.46, point: 0.6, seed: x * 30 + 5, cols: 6 }, d.petal), x, y, 0.222 + i * 0.024 - Math.abs(x) * 0.12), -0.03, x * 2.4, z * 0.6));
  const skirt = [
    ...ringOf(d, { n: 7, r: 0.15, y: 0.865, z: -0.01, length: 0.37, width: 0.21, colour: VIOLET, out: 0.5, from: 0.45, curl: -0.12, point: 0.3, seed: 8 }),
    ...ringOf(d, { n: 7, r: 0.158, y: 0.885, z: -0.01, length: 0.28, width: 0.175, colour: FUCHSIA, out: 0.85, curl: -0.28, point: 0.8, seed: 21 }),
  ];
  const belt = vine(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 4.6; return [Math.sin(a) * 0.166, 0.89 + Math.sin(i * 2.4) * 0.004, Math.cos(a) * 0.166 - 0.01] as V3; }), 0.011, d.metal, { segments: 18, around: 4, tip: 1 });
  const ruff = ringOf(d, { n: 9, r: 0.135, y: 1.262, length: 0.19, width: 0.135, colour: ROSE, out: 1.1, curl: -0.15, seed: 33 });
  const body = group(torso, ...breast, ...skirt, belt, ...ruff,
    turned(at(setGem(0.042, d.ruby, d.metal, { sides: 10, claws: 6 }), 0, 1.15, 0.275), -0.06),
    turned(at(setGem(0.028, d.ruby, d.metal, { sides: 8 }), 0, 0.888, 0.168), 0.05));

  const arms = SIDES.map(side => {
    const hand = birdFoot(d.leg, d.claw, 0.06, undefined, 0.75);
    hand.position.set(0, -0.43, 0.12);
    hand.rotation.set(0.9, 0, 0);
    const pauldron = ([[0.95, 0.27, 0.19, FUCHSIA, 0], [0.5, 0.23, 0.17, ROSE, 1]] as const).flatMap(([lean, length, width, colour, i]) => [-0.5, 0.5].map(aside => at(laid(
      petal({ length, width, colour, cup: -0.45, curl: -0.18, claw: 0.5, broad: 0.5, point: 0.5, seed: side * 4 + i * 2 + aside }, d.petal),
      [side * Math.sin(lean), -Math.cos(lean), aside * 0.9], [side * 0.6, 0.62, aside * 0.5 + 0.15]), 0, 0.07 - i * 0.006, aside * 0.05 + 0.01)));
    const arm = group(
      tube(main, [[-side * 0.08, 0.02, 0], [0, -0.03, 0], [0, -0.15, 0.002], [0, -0.26, 0.015]], [0.06, 0.066, 0.052, 0.042], 10, 8),
      tube(main, [[0, -0.26, 0.015], [0, -0.33, 0.05], [0, -0.39, 0.1]], [0.042, 0.039, 0.026], 6, 8),
      hand, ...pauldron, at(setGem(0.026, d.ruby, d.metal, { sides: 8 }), side * 0.012, 0.072, 0.07),
      ...ringOf(d, { n: 5, r: 0.03, y: -0.335, z: 0.052, length: 0.11, width: 0.07, colour: FUCHSIA, out: 0.8, seed: side + 50 }),
    );
    arm.position.set(side * 0.268, 1.155, 0);
    arm.rotation.z = side * 0.24;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const sword = rapier(d, 1.02);
  sword.position.set(0, -0.455, 0.16);
  sword.rotation.set(0.3, 0, 0.34);
  swordArm.add(sword);
  const round = flowerShield(d, 0.25);
  round.position.set(0.05, -0.35, 0.22);
  round.rotation.set(0, 0.3, -0.1);
  shieldArm.add(round);

  const face = hummerHead(3, d, { scale: 0.64, at: [0, 1.58, 0.04], bill: 1.18, dip: 0.14, gorget: 11 });
  face.face.rotation.y = 0.5;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // A helm: a flower turned over on its crown, its petals swept back from a ruby at its brow.
  const [, crownY] = face.crown, browY = crownY - 0.1, browZ = face.on(0, browY) + 0.01;
  face.look.head.add(
    ...([[0, 0.66, 0.3], [-0.5, 0.58, 0.27], [0.5, 0.58, 0.27], [-1.0, 0.48, 0.24], [1.0, 0.48, 0.24]] as const).map(([a, length, width], i) => at(laid(
      petal({ length, width, colour: i ? FUCHSIA : ROSE, cup: -0.3, curl: 0, over: 0.46, claw: 0.3, broad: 0.55, point: 0.75, seed: i + 60, cols: 6 }, d.petal),
      [Math.sin(a) * 0.85, 0.95 - Math.abs(a) * 0.3, -0.16], [Math.sin(a) * 0.5, 0.45, 1]), Math.sin(a) * 0.05, browY + 0.01 - Math.abs(a) * 0.02, browZ + 0.004 - Math.abs(a) * 0.012)),
    turned(at(setGem(0.046, d.ruby, d.metal, { sides: 10, claws: 6 }), 0, browY, browZ + 0.012), -0.6),
  );

  const wings = SIDES.map(side => {
    const pivot = group(openWing({ span: 0.86, side, quills: d.quills, flight: FLIGHT, coverts: COVERT, coat: main, up: 0.75, point: 0.6, hand: 8, arm: 5, limb: 0.66 }));
    pivot.position.set(side * 0.1, 1.12, -0.12);
    pivot.rotation.set(0, side * 0.3, side * 0.04);
    return pivot;
  });
  // Its jets: a trumpet flower each side of its back, mouth down, leaves about its root.
  const jets = SIDES.map(side => turned(at(group(trumpet(d, 0.46, { colour: CORAL, seed: side + 5, rows: 6, cols: 4 }), ...[-0.7, 0.7].map(a => laid(leaf({ length: 0.18, width: 0.09, fold: 0.14, curl: 0.2, teeth: 4, seed: a + 3, colour: blush(DEEP, JADE) }, d.leaf), [Math.sin(a), 0.4, 0.5], [0, -0.4, 1]))), side * 0.18, 1.06, -0.2), -0.1, 0, Math.PI + side * 0.98));
  const front = group(legs, body, ...arms, face.face, ...wings, ...jets);
  const tails = [
    ...[-1, 0, 1].map(i => trail(front, d.quills, { length: 0.5, width: 0.12, stops: i ? TAIL_FAN : COVERT, point: 0.25, seed: i + 8, segments: 8 }, [i * 0.03, 0.78, -0.15], Math.PI + i * 0.26, i * 0.1, i * 1.2, { lean: 0.42, wave: 0.05 })),
    ...SIDES.map(side => trail(front, d.quills, { length: 0.66, width: 0.13, stops: STREAMER, point: 0.3, eye: true, seed: side + 16, segments: 10 }, [side * 0.045, 0.78, -0.12], Math.PI + side * 0.1, 0, side * 1.4, { lean: 0.1, wave: 0.04 })),
  ];
  finerSkin(front);
  formLife(front, {
    seed: 123, head: face, up: UP, down: DOWN, body, swordArm, shieldArm, weapon: sword, tails,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.12, speed: 1.3, joy: 0.4 })),
    jets: SIDES.map(side => ({ at: [side * 0.6, 0.78, -0.16] as V3, colour: 0xff8a5a, size: 0.22 })),
    lights: [{ at: [0, 1.15, 0.36], colour: 0xff5a8c, size: 0.28, base: 0.5 }],
    more: piece => flares(piece, d),
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 千翼守護: behind her, its wings and the places they have just been, petals about its ruby throat, a wreath of flowers. */
function buildThousandWings(): FormPiece {
  const d = dressOf({ lit: 0.62, scale: 0.018 }), main = d.coat(COAT.main), pale = d.coat(CREAM), ruby = d.coat(COAT.throat);
  const neck: V3 = [-0.08, 1.08, 0.3];
  const flesh = [
    ball(main, [0, 0.14, 0.05], [0.29, 0.31, 0.31]),
    tube(main, [[0, -0.56, -0.3], [0, -0.3, -0.15], [0, 0.04, 0], [0, 0.34, 0.05]], [0.1, 0.2, 0.265, 0.24], 12, 10),
    tube(pale, [[0, -0.34, -0.02], [0, -0.08, 0.14], [0, 0.16, 0.2]], [0.13, 0.19, 0.18], 10, 10),
    tube(main, [[0, 0.32, 0.07], [0.03, 0.58, 0.13], [-0.02, 0.8, 0.1], [-0.07, 0.96, 0.14], [-0.08, 1.08, 0.25]], [0.245, 0.175, 0.145, 0.14, 0.15], 18, 10),
    tube(ruby, [[0.02, 0.5, 0.22], [-0.01, 0.72, 0.18], [-0.07, 0.95, 0.22]], [0.1, 0.11, 0.1], 10, 9),
    ...SIDES.flatMap(side => [
      ball(main, [side * 0.235, 0.3, -0.03], [0.135, 0.18, 0.15]),
      tube(main, [[side * 0.14, -0.2, 0.05], [side * 0.18, -0.42, 0.12], [side * 0.18, -0.58, 0.07]], [0.16, 0.12, 0.055], 9, 9),
    ]),
  ];
  const feet = SIDES.map(side => {
    const foot = birdFoot(d.leg, d.claw, 0.2, [0, 0.34, -0.06]);
    foot.position.set(side * 0.18, -0.94, 0.14);
    foot.rotation.y = side * 0.2;
    return foot;
  });
  // Its throat, what it is known by: ruby all the way down to its breast.
  const throat = hackles({ at: [0.0, 0.52, 0.12], wide: [0.2, 0, 0.19], rows: [
    { up: -0.1, out: 1.16, length: 0.36, width: 0.17, count: 9, tip: 0.36, stops: RUBY, point: 0.35 },
    { up: 0.04, out: 0.98, length: 0.3, width: 0.145, count: 9, tip: 0.34, stops: RUBY, point: 0.3 },
    { up: 0.18, out: 0.82, length: 0.25, width: 0.125, count: 8, tip: 0.3, stops: RUBY, point: 0.3 },
  ], round: 1.25 }, d.quills);
  const ruff = [
    ...ringOf(d, { n: 11, r: 0.27, y: 0.44, z: 0.06, length: 0.48, width: 0.29, colour: FUCHSIA, out: 0.82, deep: 0.95, round: 2.5, curl: -0.16, seed: 2 }),
    ...ringOf(d, { n: 8, r: 0.31, y: 0.34, z: 0.06, length: 0.58, width: 0.3, colour: VIOLET, out: 0.5, deep: 0.95, round: 2.3, curl: -0.1, seed: 20 }),
  ];
  const heart = turned(at(setGem(0.085, d.ruby, d.metal, { sides: 12, claws: 6 }), 0, 0.2, 0.56), 0.1);
  const skirt = ringOf(d, { n: 7, r: 0.22, x: 0, y: -0.3, z: -0.1, length: 0.36, width: 0.22, colour: ROSE, out: 0.7, round: 1.5, curl: -0.2, seed: 41 });
  const bands = SIDES.map(side => at(collar(0.042, 0.06, d.metal, 10), side * 0.18, -0.66, 0.08));
  const body = group(...flesh, ...feet, throat, ...ruff, ...skirt, heart, ...bands);

  const face = hummerHead(4, d, { scale: 0.84, at: neck, bill: 1.22, dip: 0.08, gorget: 11 });
  face.face.rotation.y = 0.44;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // A wreath: five flowers from temple to temple, leaves between them, sprigs of gold with dew at their ends.
  const [, crownY] = face.crown, onHead = (a: number, lift = 0): V3 => { const y = crownY - 0.09 - Math.abs(a) * 0.075, x = Math.sin(a) * 0.335; return [x, y, Math.max(-0.02, face.on(x * 0.92, y) * Math.cos(a * 0.55)) + lift]; };
  face.look.head.add(
    ...[-1.25, -0.64, 0, 0.64, 1.25].map((a, i) => at(laid(group(blossom({ r: [0.12, 0.145, 0.18, 0.145, 0.12][i], petals: 5, open: 0.72, colour: i % 2 ? CORAL : i === 2 ? FUCHSIA : ROSE, seed: i + 3, point: 0.1 }, d.petal), bead([0, 0, 0.022], 0.03, i === 2 ? d.ruby : d.pollen, 6)), [0, 0.8, -0.62], [Math.sin(a) * 1.1, 0.75, Math.cos(a)]), ...onHead(a, 0.02))),
    ...[-0.95, -0.32, 0.32, 0.95].map(a => at(laid(leaf({ length: 0.24, width: 0.11, fold: 0.14, curl: -0.1, teeth: 4, seed: a + 7, colour: blush(DEEP, JADE) }, d.leaf), [Math.sin(a) * 0.9, 0.85, -0.1], [Math.sin(a) * 0.5, 0.2, 1]), ...onHead(a))),
    ...SIDES.map(side => { const line = curled(0.4, side, 0.5); return turned(at(group(vine(line, 0.0105, d.metal, { segments: 12, around: 4 }), bead(line[line.length - 1], 0.02, d.dew, 7)), side * 0.06, crownY - 0.06, 0.18), -0.2, 0, -side * 0.35); }),
  );

  const wingAt = (side: number, pair: number) => {
    const pivot = group(openWing(pair
      ? { span: 1.62, side, quills: d.caught, flight: FLIGHT, coverts: COVERT, coat: main, up: 0.7, point: 0.6, hand: 9, arm: 6, bare: true }
      : { span: 1.72, side, quills: d.quills, flight: FLIGHT, coverts: COVERT, coat: main, up: 0.7, point: 0.6, hand: 10, arm: 8, limb: 0.72 }));
    pivot.position.set(side * 0.13, 0.3, -0.2 - pair * 0.05);
    // Up where it was a moment ago, and down where it was before that.
    pivot.rotation.set(0, side * 0.14, side * [-0.06, 0.5, -0.6][pair]);
    return pivot;
  };
  const wings = SIDES.map(side => wingAt(side, 0)), caught = [1, 2].flatMap(pair => SIDES.map(side => ({ pivot: wingAt(side, pair), side, pair })));
  const front = group(body, face.face, ...wings, ...caught.map(c => c.pivot));
  const tails = [
    ...[-2, -1, 0, 1, 2].map(i => trail(front, d.quills, { length: 0.82 - Math.abs(i) * 0.04, width: 0.17, stops: i % 2 ? TAIL_FAN : COVERT, point: 0.25, seed: i + 30, segments: 9 }, [i * 0.04, -0.5, -0.31], Math.PI + i * 0.24, i * 0.08, i * 1.3, { lean: 0.3, wave: 0.05 })),
    ...[-2, -1, 1, 2].map(i => trail(front, d.quills, { length: Math.abs(i) > 1 ? 1.3 : 1.62, width: 0.24, stops: STREAMER, point: 0.3, eye: true, seed: i + 7, segments: 13 }, [Math.sign(i) * 0.04, -0.5, -0.34], Math.PI + Math.sign(i) * (Math.abs(i) > 1 ? 0.95 : 0.42), Math.sign(i) * (Math.abs(i) > 1 ? 0.6 : 0.4), i * 0.9, { lean: 0.12, wave: 0.05 })),
  ];
  finerSkin(front);
  formLife(front, {
    seed: 127, head: face, up: UP, down: DOWN, body, tails,
    beats: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, hz: 1.5 })),
    lights: [{ at: [0, 0.2, 0.62], colour: 0xff5a90, size: 0.6, base: 0.7 }],
    more: piece => {
      const flare = flares(piece, d);
      return f => {
        flare(f);
        // Where they have been follows where they are, a little behind.
        caught.forEach(({ pivot, side, pair }) => piece.turn(pivot, 0, 0, side * Math.sin(f.t * Math.PI * 3 - pair * 0.7) * 0.07 * (0.4 + f.awake * 0.6 + f.joy)));
      };
    },
  });
  return behindForm(front);
}

export const HUMMINGBIRD_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildPerched, 3: buildJetKnight, 4: buildThousandWings };
