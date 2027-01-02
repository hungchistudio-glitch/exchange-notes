import * as THREE from "three";

import { group, mesh, phys, std } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { AMBER, BACK, bands, chamHead, changing, coiledTail, dressOf, GREEN, LIME, MAIL, mitten, MOSS, prism, rainbow, sail, scaleOf, SEVEN, seventh, TEAL, watching, type ChamHead, type Dress } from "../souls/chameleonShape";
import { Tendril } from "../souls/creatures";
import { ball, tube, type V3 } from "../souls/foxShape";
import { blush, curled, DEEP, laid, leaf, vine } from "../souls/leafShape";
import { asLimb } from "../souls/limbs";
import { TAU } from "../souls/soul";
import { tubeClamp } from "../station33Outfit";
import { calmFor } from "./eyes";
import type { FormPiece } from "./crystal";
import { collar, growthCut, setGem, stone } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The chameleon's forms (Chi, 2026-12-12): 稜鏡忍者 → 虹光守護.
   It takes on the colour of whatever she wears, and its light learns to.

     0 寶寶   on its twig on her head (companions.ts)
     1 少年   稜鏡變色龍: hung head down from a branch, half of it in all its
              colours, a prism on its casque and one in the curl of its tail
     2 成年   偽裝變色龍: on her ring, its hands round it, a sail of leaves
              in seven colours down its back, its tail coiled over the front
     3 完全體 稜鏡忍者: beside her, in mail whose scales change colour row
              after row, a leaf for a cape, its tongue for a whip, a mirror
              for a shield
     4 究極體 虹光守護: behind her, its tail grown until it rolls up behind it
              as large as she is, through all its colours, leaves along it;
              a prism at its heart

   Made finer (Chi, 2026-12-15: 會慢慢變色的鱗甲 · 招牌特徵放大 · 身體裡有光):
   what it is known by is its colours and its rolled tail, and it is they
   that grow. souls/chameleonShape.ts is its shape and how it changes.
   ========================================================= */

const SIDES = [-1, 1] as const;
const curveOf = (points: readonly V3[]) => new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");

/** Where a head's nose is in its form's own frame: its colours run from there. */
const noseOf = (at: V3, scale: number, yaw: number): V3 => [at[0] + Math.sin(yaw) * 0.6 * scale, at[1], at[2] + Math.cos(yaw) * 0.6 * scale];

/** A crown of leaves in its seven colours, fanned out from behind its casque, a prism before them. */
function leafCrown(d: Dress, face: ChamHead, o: { long: number; count: number; gem: number }) {
  const [, y, z] = face.top, root: V3 = [0, y - 0.2, z + 0.02];
  return [
    ...Array.from({ length: o.count }, (_, i) => {
      const u = (i / (o.count - 1)) * 2 - 1, a = u * 1.2, long = o.long * (1 - 0.34 * u * u);
      const one = laid(leaf({ length: long, width: long * 0.44, fold: 0.16, curl: -0.12, teeth: 5, bite: 0.07, broad: 0.42, seed: i + 4, colour: seventh(i) }, d.leaf), [Math.sin(a), Math.cos(a), -0.2], [Math.sin(a) * 0.3, 0.25, 1]);
      one.position.set(root[0] + Math.sin(a) * 0.1, root[1] + Math.cos(a) * 0.05, root[2] - Math.abs(u) * 0.015);
      return one;
    }),
    turned(at(prism(d, o.gem, o.gem * 5.4, 2), 0, root[1] + 0.02, root[2] + 0.12), -0.42),
    ...SIDES.map(side => turned(at(prism(d, o.gem * 0.62, o.gem * 3.4, side + 4), side * 0.085, root[1] - 0.03, root[2] + 0.12), -0.36, 0, -side * 0.5)),
  ];
}

// ------------------------------------------------------------- 1 少年

/* 稜鏡變色龍 (made again, Chi, 2026-12-25: 不應該有相似的進化): off its twig and hung head down from a branch by its two
   feet and its rolled tail, its hinder half gone through all seven of its colours, a prism on its casque. */
function buildYoung(): FormPiece {
  const headAt: V3 = [-0.1, 0.3, 0.1], size = 0.4, yaw = -0.5;
  const d = dressOf({ scale: 0.0145, lit: 0.58, nose: noseOf(headAt, size, yaw) });
  const main = d.hide(GREEN), pale = d.hide(LIME), dark = d.hide(BACK);
  // Built lying with its head toward +X, and hung by that: +X is down, its back to the right.
  const back = (x: number) => 0.05 + 0.2 * Math.sqrt(Math.max(0, 1 - (x / 0.34) ** 2));
  const trunk = group(
    ball(main, [0, 0.04, 0], [0.31, 0.2, 0.125]), ball(main, [0.19, 0.03, 0.01], [0.15, 0.15, 0.115]), ball(main, [-0.2, 0.02, 0], [0.13, 0.13, 0.1]),
    ball(pale, [0.04, -0.075, 0.01], [0.25, 0.085, 0.09]), ball(dark, [0.03, 0.16, 0], [0.22, 0.084, 0.075]),
    // From its middle to its tail: its colours, band by band.
    ...([[-0.27, 6], [-0.19, 5], [-0.11, 4], [-0.03, 2], [0.05, 1], [0.13, 0]] as const).map(([x, i]) => ball(d.hide(SEVEN[i]), [x, 0.045, 0], [0.043, back(x) - 0.045 + 0.01, 0.13 * Math.sqrt(Math.max(0.1, 1 - (x / 0.34) ** 2)) + 0.01])),
    ...SIDES.map(side => ball(pale, [0.03, 0.05, side * 0.106], [0.2, 0.02, 0.036])),
    ...sail(d, { count: 6, at: u => { const x = 0.17 - u * 0.36; return [x, back(x) - 0.014, 0]; }, way: u => [0.3 - u * 0.7, 1, 0.1], tall: u => 0.075 + 0.05 * Math.sin(Math.PI * (0.15 + u * 0.75)), wide: 0.7 }),
  );
  const body = group(trunk);
  body.position.set(0.0, 0.68, 0.02);
  body.rotation.z = -Math.PI / 2 - 0.1;
  // Its neck comes round, so that it looks at the reader the right way up.
  const neck = tube(main, [[0.02, 0.5, 0.02], [0.03, 0.38, 0.03], [-0.02, 0.29, 0.05], [headAt[0] + 0.04, headAt[1], 0.08]], [0.135, 0.125, 0.12, 0.115], 10, 10);
  const face = chamHead(1, d, { scale: size, at: headAt, tall: 0.34, calm: calmFor(1) });
  face.face.rotation.y = yaw;
  const [, y, z] = face.top;
  face.look.head.add(turned(at(prism(d, 0.06, 0.34, 3), 0, y - 0.05, z + 0.03), -0.5));
  const UP = [0, 0, 0] as const, DOWN = [0.02, -0.05, 0.02] as const;

  // The branch: up from its clamp, over it, and down again to a tip in leaf.
  const bark = phys(0x6f4c2c, { roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.5 });
  const branch = group(
    tubeClamp(std(0x8a6a45, 0.1, 0.7), 0.02),
    vine([[-0.02, 0.0, 0.0], [0.24, 0.05, -0.02], [0.43, 0.24, -0.03], [0.47, 0.62, -0.02], [0.34, 0.94, 0.0], [0.06, 1.04, 0.02], [-0.26, 1.0, 0.02], [-0.46, 0.86, 0.02]], 0.038, bark, { segments: 34, around: 8, tip: 0.5 }),
    vine([[0.46, 0.5, -0.02], [0.58, 0.66, 0.0], [0.62, 0.8, 0.02]], 0.02, bark, { segments: 8, around: 6, tip: 0.5 }),
  );
  const leaves = ([[-0.46, 0.86, 2.6, 0.22], [-0.42, 0.89, 1.7, 0.18], [-0.45, 0.87, 3.4, 0.17], [0.62, 0.8, 0.1, 0.2], [0.61, 0.78, -1.0, 0.17], [0.44, 0.76, 0.9, 0.15]] as const).map(([lx, ly, a, l], i) => {
    const held = group(leaf({ length: l, width: l * 0.54, fold: 0.18, curl: 0.16, teeth: 5, seed: i + 1, colour: blush(0x0a5030, 0x4cb84e) }, d.leaf));
    held.position.set(lx, ly, 0.03); held.rotation.set(0.2, 0, a);
    return held;
  });
  // Its hind feet have the branch; one hand is out, for whatever flies by.
  const leg = (from: V3, elbow: V3, wrist: V3, turn: number, s = 0.062) => { const hand = mitten(d, main, s, { claws: false }); hand.position.set(...wrist); hand.rotation.z = turn; return group(tube(main, [from, elbow, wrist], [0.056, 0.042, 0.027], 10, 8), hand); };
  const hinds = [leg([0.0, 0.86, 0.06], [-0.14, 0.9, 0.09], [-0.12, 1.07, 0.03], Math.PI * 0.97 + 0.3), leg([0.04, 0.87, -0.05], [0.18, 0.94, -0.05], [0.17, 1.08, -0.01], Math.PI)];
  const hands = [leg([0, 0, 0], [-0.13, 0.07, 0.05], [-0.25, 0.015, 0.09], -1.3), leg([0, 0, 0], [0.13, -0.08, 0.02], [0.17, -0.21, 0.05], 0.15)];
  hands[0].position.set(-0.05, 0.56, 0.07); hands[1].position.set(0.05, 0.52, 0.04);
  const { tail, pose } = coiledTail(d.rolled(rainbow(1)), 1.05, 0.072, { rings: 38 }), root = group(tail.mesh);
  root.position.set(0.02, 0.93, -0.01);
  root.rotation.z = -0.5;
  const held = setGem(0.036, d.prism, d.metal, { sides: 8, claws: 5 }), hold = () => held.position.set(tail.tip.x, tail.tip.y, tail.tip.z + 0.012);
  hold(); root.add(held);

  const front = group(branch, ...leaves, body, neck, ...hinds, ...hands, root, face.face);
  finerSkin(front);
  asLimb("hand", hands[0], { up: [0, 0.75, -0.55], root: "own" });
  asLimb("far", hands[1], { up: [-1.4, 0, 0], root: "own" });
  formLife(front, {
    seed: 14, head: face, up: UP, down: DOWN, tilt: 0.1, body: trunk, snore: [0.42, 0.5, 0.3],
    more: piece => {
      const colours = changing(piece, front, d), watch = watching(piece, face.turrets, 14);
      return f => {
        colours(f); watch(f);
        // It reaches, thinks better of it, reaches again: so a leaf would, in a wind.
        const reach = f.act(5, 8, 2.4), out = reach >= 0 ? Math.sin(reach * Math.PI) * f.awake : 0;
        piece.turn(hands[0], 0, 0, -out * 0.4 + Math.sin(f.c * 1.3) * 0.07 * f.awake - f.joy * Math.sin(f.t * 9) * 0.3);
        piece.turn(hands[1], 0, 0, Math.sin(f.c * 1.1 + 1) * 0.08 * f.awake);
        pose(0.92 + Math.sin(f.c * 0.6) * 0.1 - f.joy * 0.25, f.t); hold();
        leaves.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.4 + i) * 0.08, 0, Math.sin(f.t * 1.1 + i * 1.7) * 0.06));
      };
    },
  });
  delete face.look.head.userData.closeLook;
  front.scale.setScalar(1.06);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 偽裝變色龍: on her ring, its hands round it, a sail of seven leaves down its back, its tail coiled over the front of it. */
function buildCamouflage(): FormPiece {
  const yaw = 0.62, headAt: V3 = [0.36, 0.5, 0.06], size = 0.43;
  const d = dressOf({ scale: 0.0135, lit: 0.55, nose: noseOf(headAt, size, yaw) });
  const main = d.hide(GREEN), pale = d.hide(LIME), moss = d.hide(MOSS), dark = d.hide(BACK), amber = d.hide(AMBER);
  const back = (x: number) => 0.39 + 0.225 * Math.sqrt(Math.max(0, 1 - ((x + 0.02) / 0.36) ** 2));
  const trunk = group(
    ball(main, [-0.02, 0.39, 0], [0.35, 0.225, 0.142]), ball(main, [0.2, 0.41, 0.01], [0.17, 0.165, 0.128]), ball(main, [-0.24, 0.35, 0], [0.15, 0.145, 0.115]),
    ball(pale, [0.0, 0.255, 0.01], [0.27, 0.09, 0.1]), ball(dark, [-0.02, 0.53, 0], [0.27, 0.09, 0.086]),
    tube(main, [[0.2, 0.42, 0.02], [0.3, 0.46, 0.04], [0.36, 0.49, 0.05]], [0.14, 0.135, 0.13], 6, 10),
    ...[-0.22, -0.1, 0.02, 0.14].map(x => ball(moss, [x, 0.41, 0], [0.041, back(x) - 0.41 + 0.009, 0.143 * Math.sqrt(Math.max(0.1, 1 - ((x + 0.02) / 0.36) ** 2)) + 0.008])),
    ...SIDES.map(side => ball(pale, [-0.02, 0.415, side * 0.119], [0.25, 0.023, 0.042])),
    ...[-0.16, -0.04, 0.08].map(x => ball(amber, [x, 0.35, 0.13], [0.027, 0.027, 0.018])),
  );
  const leaves = sail(d, { count: 9, at: u => { const x = 0.21 - u * 0.5; return [x, back(x) - 0.016, 0]; }, way: u => [0.28 - u * 1.0, 1, 0.1], tall: u => 0.14 + 0.15 * Math.sin(Math.PI * (0.1 + u * 0.82)), wide: 0.66, teeth: 5 });
  // Its hands are round the ring, two fingers this side of it and three the other.
  const leg = (from: V3, elbow: V3, wrist: V3, yawed: number) => {
    const hand = mitten(d, main, 0.088);
    hand.position.set(...wrist); hand.rotation.y = yawed;
    return group(tube(main, [from, elbow, [wrist[0], wrist[1] + 0.06, wrist[2] - 0.01], wrist], [0.078, 0.056, 0.04, 0.036], 11, 9), hand);
  };
  const legs = [
    leg([0.22, 0.36, 0.08], [0.15, 0.2, 0.2], [0.24, 0.045, 0.05], 0.1), leg([0.24, 0.36, -0.07], [0.36, 0.22, -0.1], [0.42, 0.04, -0.01], -0.1),
    leg([-0.24, 0.31, 0.07], [-0.14, 0.19, 0.19], [-0.23, 0.045, 0.05], 0.05), leg([-0.26, 0.31, -0.07], [-0.4, 0.2, -0.08], [-0.42, 0.045, 0.0], 0.1),
  ];
  const face = chamHead(2, d, { scale: size, at: headAt, calm: calmFor(2) });
  face.face.rotation.y = yaw;
  const UP = [0.02, 0.06, 0.03] as const, DOWN = [0.05, -0.05, 0.06] as const;
  face.look.group.position.set(...UP);
  const [, ty, tz] = face.top;
  face.look.head.add(turned(at(prism(d, 0.066, 0.36, 2), 0, ty - 0.06, tz + 0.04), -0.5), ...SIDES.map(side => turned(at(prism(d, 0.042, 0.22, side + 3), side * 0.07, ty - 0.12, tz + 0.06), -0.45, 0, -side * 0.5)));
  // A leaf for a collar each side of its neck, a prism where they meet.
  const collarOf = [-1.2, -0.6, 0, 0.6, 1.2].map((a, i) => at(laid(leaf({ length: 0.2 - Math.abs(a) * 0.025, width: 0.125, fold: 0.1, curl: 0.12, teeth: 4, seed: i + 30, colour: blush(DEEP, 0x2aa056) }, d.leaf), [Math.sin(a + yaw) * 0.75, -0.8, Math.cos(a + yaw) * 0.75], [Math.sin(a + yaw), 0.7, Math.cos(a + yaw)]), 0.3 + Math.sin(a + yaw) * 0.125, 0.47, 0.035 + Math.cos(a + yaw) * 0.12));
  const clasp = at(group(setGem(0.036, d.prism, d.metal, { sides: 10, claws: 5 })), 0.3 + Math.sin(yaw) * 0.155, 0.452, 0.035 + Math.cos(yaw) * 0.152);
  clasp.rotation.y = yaw;
  const body = group(trunk, ...leaves);
  // Its tail over the front of her ring, rolled up.
  const coil = coiledTail(d.banded(bands(8, { wide: 0.4 })), 1.3, 0.1, { rings: 36 });
  const tailRoot = group(coil.tail.mesh);
  tailRoot.position.set(-0.32, 0.33, 0.03);
  tailRoot.rotation.set(-0.32, 0, Math.PI - 0.55);
  const front = group(body, ...legs, ...collarOf, clasp, tailRoot, face.face);
  finerSkin(front);
  asLimb("hand", legs[0], { up: [-1.5, 0, 0.1] });
  asLimb("far", legs[1], { up: [-1.3, 0, 0.5] });
  formLife(front, {
    seed: 81, head: face, up: UP, down: DOWN, tilt: 0.16, body, snore: [0.5, 0.4, 0.4],
    lights: [{ parent: face.look.head, at: [0, ty + 0.12, tz + 0.1], colour: 0xd8c8ff, size: 0.5, base: 0.45 }],
    more: piece => {
      const colours = changing(piece, front, d), watch = watching(piece, face.turrets, 1);
      return f => {
        colours(f); watch(f);
        coil.pose(0.86 + Math.sin(f.c * 0.6) * 0.14 - f.joy * 0.35, f.t);
        // Its leaves stir, one after another, from its head down.
        leaves.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.5 - i * 0.7) * 0.05, 0, Math.sin(f.t * 1.1 - i * 0.6) * 0.04 + f.joy * 0.1));
      };
    },
  });
  return ringForm(front, 100, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/** A whip up +Y, held at the origin: a hilt of jade bound in gold, a bud of leaves, and out of it its own tongue, a stone in its tip. */
function tongueWhip(d: Dress) {
  const lash = new Tendril(d.tongue, 1.0, t => (t > 0.84 ? 0.04 * Math.sin(Math.PI * (0.11 + ((t - 0.84) / 0.16) * 0.889)) ** 0.7 : 0.0175 - t * 0.003), 30, 8);
  lash.pose(0.9, 0.12, 0);
  const hilt = shapes.cylinder(0.0155, 0.019, 0.22, 9);
  hilt.deleteAttribute("uv");
  return {
    whip: lash,
    object: group(
      mesh(hilt, d.stem), ...[-0.1, -0.035, 0.035, 0.1].map(y => at(collar(0.02, 0.016, d.metal, 9), 0, y, 0)),
      ...[0, 1, 2, 3].map(i => { const a = i * 1.571 + 0.4; return at(laid(leaf({ length: 0.13, width: 0.062, fold: 0.16, curl: 0.22, broad: 0.46, rows: 6, seed: i, colour: blush(DEEP, 0x6cc850) }, d.leaf), [Math.sin(a) * 0.5, 1, Math.cos(a) * 0.5], [-Math.sin(a), 0.5, -Math.cos(a)]), Math.sin(a) * 0.014, 0.1, Math.cos(a) * 0.014); }),
      at(turned(mesh(growthCut(0.02, 0.085, 2), d.prism), Math.PI), 0, -0.105, 0),
      at(group(lash.mesh), 0, 0.12, 0),
    ),
  };
}

/** A mirror for a shield, its face to +Z: a drop of dew as wide as its head, rimmed in gold, leaves round it, and its seven colours in stones. */
function mirrorShield(d: Dress, r: number, gems: readonly THREE.Material[]) {
  const dome = shapes.sphere(r * 1.3, 22, 6, 0, TAU, 0, Math.asin(1 / 1.3)).rotateX(Math.PI / 2).translate(0, 0, -r * 1.3 * Math.cos(Math.asin(1 / 1.3)));
  const rimOf = (at: number, thick: number) => { const g = shapes.torus(at, thick, 5, 30); g.deleteAttribute("uv"); return g; };
  dome.deleteAttribute("uv");
  const behind = shapes.circle(r, 18).rotateY(Math.PI);
  behind.deleteAttribute("uv");
  return group(
    mesh(dome, d.mirror), mesh(behind, d.stem, 0, 0, -0.008), mesh(rimOf(r, r * 0.07), d.metal), at(mesh(rimOf(r * 0.84, r * 0.02), d.metal), 0, 0, r * 0.14),
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, s = Math.sin(a), c = Math.cos(a); return at(laid(leaf({ length: r * (i % 2 ? 0.62 : 0.5), width: r * 0.42, fold: 0.14, curl: 0.16, teeth: 4, seed: i + 60, colour: i % 2 ? blush(DEEP, 0x2ba860) : blush(0x0f6a3c, 0x8ad050) }, d.leaf), [s, c, 0.1], [0, 0, 1]), s * r * 0.94, c * r * 0.94, -0.012 - (i % 2) * 0.008); }),
    ...gems.map((gem, i) => { const a = ((i - 3) / 7) * TAU * 0.5; return turned(at(setGem(r * 0.078, gem, d.metal, { sides: 8, claws: 0 }), Math.sin(a) * r * 0.99, Math.cos(a) * r * 0.99, r * 0.05), 0); }),
  );
}

/* 稜鏡忍者: beside her in mail that changes colour row after row, a leaf for a cape, its tongue for a whip, a mirror for a shield. */
function buildNinja(): FormPiece {
  const yaw = 0.42, headAt: V3 = [0, 1.5, 0.04], size = 0.6;
  const d = dressOf({ scale: 0.0125, lit: 0.55, nose: noseOf(headAt, size, yaw) });
  const main = d.hide(GREEN), pale = d.hide(LIME), moss = d.hide(MOSS), amber = d.hide(AMBER);
  const gems = SEVEN.map((c, i) => stone(c, [0x4a0410, 0x5a1c00, 0x5a3800, 0x003a18, 0x003a44, 0x0a1a60, 0x2a0a60][i], { lit: 1 }));
  const torso = group(
    tube(main, [[0, 0.66, -0.03], [0, 0.82, -0.01], [0, 1.0, 0.0], [0, 1.16, 0]], [0.16, 0.15, 0.18, 0.145], 12, 11),
    ball(main, [0, 0.72, -0.03], [0.175, 0.14, 0.155]), ball(main, [0, 1.06, 0.0], [0.2, 0.17, 0.155]),
    ...SIDES.map(side => ball(main, [side * 0.195, 1.12, 0], [0.085, 0.085, 0.085])),
    tube(pale, [[0, 0.72, 0.075], [0, 0.9, 0.08], [0, 1.08, 0.085]], [0.1, 0.1, 0.1], 8, 9),
    tube(main, [[0, 1.12, 0], [0, 1.27, 0.0], [0, 1.43, 0.02]], [0.14, 0.11, 0.13], 8, 9),
  );
  const legs = group(...SIDES.flatMap(side => {
    const hand = mitten(d, main, 0.135, { open: 1.1 });
    // Turned so that its two fingers are before it and its three behind, flat on the ground.
    hand.position.set(side * 0.185, 0.145, 0.0); hand.rotation.y = side * 0.25;
    return [
      tube(main, [[side * 0.09, 0.72, -0.01], [side * 0.18, 0.54, 0.07], [side * 0.185, 0.36, 0.0], [side * 0.185, 0.15, 0.0]], [0.125, 0.098, 0.066, 0.05], 12, 9),
      ball(moss, [side * 0.184, 0.5, 0.055], [0.085, 0.03, 0.088]), hand,
      // Greaves, of two long scales.
      ...[0, 1].map(i => at(turned(scaleOf({ length: 0.2 - i * 0.035, width: 0.115, bend: 0.06, seed: side + i * 3 + 70, curl: 0.06 }, d.mail[(i + 2) % 4]), -0.06, side * 0.12), side * 0.188, 0.45 - i * 0.085, 0.072 + (1 - i) * 0.012)),
    ];
  }));
  // Its mail: scales lapped in rows round it, each row turning its colour a little after the one over it.
  const round = (row: number, n: number, y: number, r: number, length: number, width: number, reach: number, lean: number) => Array.from({ length: n }, (_, i) => {
    const a = (n > 1 ? (i / (n - 1)) * 2 - 1 : 0) * reach;
    return at(laid(scaleOf({ length, width, bend: 0.14, seed: row * 11 + i }, d.mail[row % 4]), [-Math.sin(a) * lean, 1, -Math.cos(a) * lean], [Math.sin(a), lean, Math.cos(a)]), Math.sin(a) * r, y, Math.cos(a) * r * 0.86);
  });
  const mail = [
    ...round(3, 9, 0.955, 0.182, 0.14, 0.15, 1.75, 0.0), ...round(2, 10, 1.03, 0.203, 0.14, 0.15, 1.8, 0.04), ...round(1, 9, 1.105, 0.222, 0.14, 0.16, 1.7, 0.1), ...round(0, 8, 1.178, 0.198, 0.135, 0.165, 1.6, 0.36),
    // Its skirt, in two lengths.
    ...round(1, 7, 0.83, 0.17, 0.3, 0.17, 2.1, 0.34), ...round(0, 8, 0.85, 0.178, 0.2, 0.15, 2.3, 0.48),
  ];
  const belt = vine(Array.from({ length: 15 }, (_, i) => { const a = (i / 14 - 0.5) * 5; return [Math.sin(a) * 0.188, 0.852 + Math.sin(i * 2.4) * 0.005, Math.cos(a) * 0.168] as V3; }), 0.0125, d.metal, { segments: 22, around: 5, tip: 1 });
  const ends = SIDES.map(side => at(turned(group(vine(curled(0.16, side, 0.9), 0.0085, d.metal, { segments: 14, around: 4 })), 0.1, 0, -side * 1.5), side * 0.03, 0.852, 0.178));
  const clasp = turned(at(group(setGem(0.04, d.prism, d.metal, { sides: 10, claws: 6 })), 0, 0.855, 0.182), 0.05);
  // A cape: one great leaf, cut in as those of its forest are, held at its shoulders.
  const cape = group(
    leaf({ down: true, length: 1.12, width: 1.5, bend: 1.5, curl: -0.14, teeth: 7, bite: 0.2, broad: 0.4, cols: 8, fold: 0, seed: 5, colour: blush(0x06402a, 0x2a9c50, 0.35) }, d.leaf),
    vine([[0, 0.02, 0.02], [0, -0.3, 0.022], [0, -0.66, -0.02], [0, -1.06, -0.12]], 0.013, d.metal, { segments: 12, around: 4, tip: 0.3 }),
  );
  cape.position.set(0, 1.2, -0.17); cape.rotation.x = 0.1;
  const clips = SIDES.map(side => turned(at(setGem(0.034, d.prism, d.metal, { sides: 8, claws: 5 }), side * 0.135, 1.215, 0.095), -0.4, side * 0.5));
  const straps = SIDES.map(side => vine([[side * 0.12, 1.22, 0.1], [side * 0.17, 1.245, 0.01], [side * 0.13, 1.215, -0.15]], 0.012, d.metal, { segments: 8, around: 4, tip: 1 }));
  const body = group(torso, ...mail, belt, ...ends, clasp, ...clips, ...straps);

  const arms = SIDES.map(side => {
    const palm = [ball(main, [0, -0.43, 0.126], [0.046, 0.05, 0.042]), ...[0.028, -0.026].map(y => tube(main, [[side * -0.034, -0.43 + y, 0.13], [side * -0.042, -0.432 + y, 0.182], [side * 0.002, -0.435 + y, 0.198], [side * 0.03, -0.437 + y, 0.18]], [0.024, 0.022, 0.02, 0.013], 7, 7)), tube(main, [[side * 0.036, -0.43, 0.13], [side * 0.044, -0.428, 0.168], [side * 0.02, -0.43, 0.192]], [0.025, 0.022, 0.014], 6, 7)];
    const shoulder = [[0.25, 0.2, 0.95], [0.21, 0.175, 0.6], [0.165, 0.14, 0.26]].map(([length, width, lean], i) => at(laid(
      leaf({ length, width, fold: 0.06, bend: 0.11, curl: 0.14 - i * 0.03, teeth: 4, seed: side * 3 + i + 40, colour: MAIL }, d.mail[(i + 1) % 4]),
      [side * Math.sin(lean), -Math.cos(lean), 0.1], [side * 0.55, 0.62, 0.62]), 0, 0.082 - i * 0.004, 0.028 + i * 0.012));
    const arm = group(
      tube(main, [[0, 0, 0], [side * 0.05, -0.2, -0.02], [side * 0.015, -0.36, 0.085], [0, -0.42, 0.122]], [0.074, 0.058, 0.044, 0.04], 13, 9), ...palm,
      ...shoulder,
      ...[0, 1].map(i => turned(at(scaleOf({ length: 0.15 - i * 0.02, width: 0.095, bend: 0.05, seed: side + i + 50, curl: 0.06 }, d.mail[(i + 3) % 4]), side * (0.045 - i * 0.012), -0.215 - i * 0.065, 0.036 + i * 0.03), -0.55, side * 0.2)),
    );
    arm.position.set(side * 0.245, 1.12, 0);
    arm.rotation.z = side * 0.26;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const { object: weapon, whip } = tongueWhip(d);
  weapon.position.set(0, -0.432, 0.158); weapon.rotation.set(0.5, 0.2, 0.5);
  swordArm.add(weapon);
  const shield = mirrorShield(d, 0.2, gems);
  shield.position.set(0.03, -0.4, 0.22); shield.rotation.set(0.0, 0.2, -0.26);
  shieldArm.add(shield);

  const face = chamHead(3, d, { scale: size, at: headAt, calm: calmFor(3), turn: 0.6 });
  face.face.rotation.y = yaw;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(...leafCrown(d, face, { long: 0.66, count: 7, gem: 0.05 }));
  const coil = coiledTail(d.banded(bands(8, { wide: 0.4 })), 1.2, 0.095, { rings: 34 });
  const tailRoot = group(coil.tail.mesh);
  tailRoot.position.set(0.04, 0.7, -0.13);
  tailRoot.rotation.set(-0.35, 0, -2.2);
  const front = group(legs, body, ...arms, cape, tailRoot, face.face, ball(amber, [0, 0.62, -0.06], [0.09, 0.08, 0.08]));
  finerSkin(front);
  formLife(front, {
    seed: 83, head: face, up: UP, down: DOWN, body, swordArm, shieldArm, weapon, whip,
    lights: [{ at: [0, 0.855, 0.24], colour: 0xc8b8ff, size: 0.2, base: 0.35 }, { parent: shield, at: [0, 0, 0.1], colour: 0xb0f0dc, size: 0.3, base: 0.22 }],
    more: piece => {
      const colours = changing(piece, front, d), watch = watching(piece, face.turrets, 2);
      return f => {
        colours(f); watch(f);
        coil.pose(0.86 + Math.sin(f.c * 0.6) * 0.14 - f.joy * 0.35, f.t);
        piece.turn(cape, Math.sin(f.t * 1.3) * 0.035 + f.joy * 0.12, 0, Math.sin(f.t * 0.8) * 0.015);
      };
    },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 虹光守護: behind her, its tail rolled up behind it as large as she is, through all its colours. */
function buildRainbowGuardian(): FormPiece {
  const yaw = 0.5, headAt: V3 = [0, 1.0, 0.2], size = 0.84;
  const d = dressOf({ scale: 0.0115, lit: 0.62, nose: noseOf(headAt, size, yaw), glow: 0x0c7a5c });
  const main = d.hide(GREEN), pale = d.hide(LIME), moss = d.hide(MOSS), teal = d.hide(TEAL);
  const gems = SEVEN.map((c, i) => stone(c, [0x4a0410, 0x5a1c00, 0x5a3800, 0x003a18, 0x003a44, 0x0a1a60, 0x2a0a60][i], { lit: 1.15 }));
  // Deep in the chest and narrow, as it is: sat up, its two hands before it.
  const trunk = [
    ball(main, [0, 0.12, 0.02], [0.37, 0.44, 0.38]), ball(main, [0, -0.32, -0.06], [0.4, 0.36, 0.42]), ball(pale, [0, -0.06, 0.2], [0.25, 0.5, 0.24]),
    tube(main, [[0, 0.32, 0.02], [0, 0.56, 0.02], [0, 0.78, 0.04], [0, 0.94, 0.1]], [0.32, 0.22, 0.185, 0.2], 11, 14),
    tube(pale, [[0, 0.36, 0.16], [0, 0.6, 0.1], [0, 0.84, 0.14]], [0.2, 0.15, 0.13], 8, 10),
    ...SIDES.flatMap(side => [ball(main, [side * 0.31, 0.16, 0.06], [0.17, 0.24, 0.2]), ...[0.3, 0.06, -0.18].map((y, i) => ball(moss, [side * (0.3 + i * 0.015), y, 0.02], [0.11, 0.045, 0.3])), ball(teal, [side * 0.34, -0.34, 0.06], [0.12, 0.05, 0.26])]),
  ];
  const arms = SIDES.map(side => {
    const hand = mitten(d, main, 0.25, { open: 1.15 });
    hand.position.set(side * 0.34, -0.6, 0.4); hand.rotation.y = side * 0.3;
    return group(tube(main, [[side * 0.31, 0.2, 0.08], [side * 0.46, -0.08, 0.14], [side * 0.37, -0.36, 0.34], [side * 0.34, -0.62, 0.4]], [0.19, 0.145, 0.105, 0.085], 13, 10), hand);
  });
  const legs = SIDES.map(side => {
    const hand = mitten(d, main, 0.25, { open: 1.15 });
    hand.position.set(side * 0.68, -0.6, 0.12); hand.rotation.y = side * 0.5;
    return group(tube(main, [[side * 0.24, -0.38, -0.02], [side * 0.54, -0.2, 0.1], [side * 0.7, -0.4, 0.08], [side * 0.68, -0.62, 0.12]], [0.25, 0.17, 0.11, 0.085], 13, 10), hand);
  });
  /* Its tail: out from under it to one side, up, and rolled in on itself
     behind it, two turns and more round its head, and every colour it has
     side by side along all of it: a rainbow. (A mesh of its own: so long a
     roll would have taken most of what its skin is drawn with.) */
  const MIDDLE: V3 = [0, 0.74, -0.52], OUT = 1.24, STEP = 0.37, TURNS = 2.35;
  const roll = (t: number): V3 => { const turn = t * TURNS, a = -1.2 + turn * TAU, r = OUT - STEP * turn * (1 + turn * 0.06); return [MIDDLE[0] + Math.cos(a) * r, MIDDLE[1] + Math.sin(a) * r, MIDDLE[2] + t * 0.12]; };
  const path: V3[] = [[0, -0.3, -0.2], [0.14, -0.46, -0.4], ...Array.from({ length: 44 }, (_, i) => roll(i / 43))];
  const thick = path.map((_, i) => (i < 2 ? 0.22 - i * 0.02 : 0.185 * (1 - ((i - 2) / 43) * 0.74)));
  const curve = curveOf(path);
  const hide = tube(d.rolled(rainbow(2)), path, thick, 116, 10);
  // Leaves along the outside of its first turn, in the order of its colours.
  const p = new THREE.Vector3(), fringe = Array.from({ length: 21 }, (_, i) => {
    const u = 0.09 + (i / 20) * 0.46;
    curve.getPointAt(u, p);
    const out = new THREE.Vector3(p.x - MIDDLE[0], p.y - MIDDLE[1], 0).normalize(), r = 0.13, long = 0.36 - i * 0.005;
    const one = laid(leaf({ length: long, width: long * 0.62, fold: 0.14, curl: 0.12, teeth: 4, bite: 0.07, broad: 0.4, seed: i + 5, colour: seventh(i + 3) }, d.leaf), [out.x - out.y * 0.35, out.y + out.x * 0.35, 0.0], [0, 0, 1]);
    one.position.set(p.x + out.x * r, p.y + out.y * r, p.z - 0.02);
    return one;
  });
  const tail = group(hide, ...fringe);
  // At its heart a prism, its seven colours set round it, leaves opened under them.
  const heart = turned(at(group(
    setGem(0.1, d.prism, d.metal, { sides: 14, claws: 7 }),
    ...gems.map((gem, i) => { const a = ((i - 3) / 7) * TAU; return turned(at(setGem(0.036, gem, d.metal, { sides: 8, claws: 0 }), Math.sin(a) * 0.155, Math.cos(a) * 0.155, -0.012), 0, 0, -a); }),
    ...gems.map((_, i) => { const a = ((i - 3) / 7) * TAU; return at(laid(leaf({ length: 0.24, width: 0.13, fold: 0.12, curl: 0.1, teeth: 4, seed: i + 80, colour: seventh(i) }, d.leaf), [Math.sin(a), Math.cos(a), -0.12], [0, 0, 1]), Math.sin(a) * 0.13, Math.cos(a) * 0.13, -0.035); }),
  ), 0, 0.27, 0.545), -0.28);
  heart.scale.setScalar(1.18);
  // A collar of great leaves over its shoulders: long ones of jade, and over them its colours.
  const ruff = [[0.5, 0.27, 0.54, 0.27, 11, 0], [0.34, 0.21, 0.64, 0.215, 10, 1]].flatMap(([length, width, y, r, n, over]) => Array.from({ length: n }, (_, i) => {
    const a = ((i / (n - 1)) * 2 - 1) * 2.3, s = Math.sin(a), c = Math.cos(a), out = over ? 0.8 : 0.55;
    return at(laid(leaf({ length, width, fold: 0.1, curl: 0.1, teeth: 5, broad: 0.44, seed: i + 100 + over * 20, colour: over ? seventh(i + 5) : blush(DEEP, 0x2aa056) }, d.leaf), [s * out, -1, c * out], [s, out, c]), s * r, y, 0.05 + c * r * 0.96);
  }));
  const body = group(...trunk, ...ruff, heart);
  const face = chamHead(4, d, { scale: size, at: headAt, calm: calmFor(4), turn: 0.6 });
  face.face.rotation.y = yaw;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(...leafCrown(d, face, { long: 0.6, count: 7, gem: 0.056 }));
  const front = group(tail, body, ...legs, ...arms, face.face);
  finerSkin(front);
  asLimb("hand", arms[1], { up: [-1.55, 0, 0.4] });
  asLimb("far", arms[0], { up: [-1.55, 0, -0.4] });
  formLife(front, {
    seed: 87, head: face, up: UP, down: DOWN, body,
    lights: [{ at: [0, 0.27, 0.74], colour: 0xc8b8ff, size: 0.62, base: 0.34 }, { at: [0, 0.7, -0.3], colour: 0xa8f0e0, size: 1.5, base: 0.4 }],
    more: piece => {
      const colours = changing(piece, front, d, { always: 0.12 }), watch = watching(piece, face.turrets, 4);
      return f => {
        colours(f); watch(f);
        piece.turn(tail, 0, 0, Math.sin(f.t * 0.6) * 0.02);
        fringe.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.4 - i * 0.5) * 0.07, 0, Math.sin(f.t * 1.1 - i * 0.45) * 0.05 + f.joy * 0.12));
      };
    },
  });
  return behindForm(front);
}

export const CHAMELEON_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCamouflage, 3: buildNinja, 4: buildRainbowGuardian };
