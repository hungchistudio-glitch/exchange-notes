import * as THREE from "three";

import { jumpRing } from "../station33Outfit";
import { group, mesh, phys } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { dressOf, FORE_GLASS, GREEN, grubHead, LIME, PALE, ring, wingPair, type Dress } from "../souls/butterflyShape";
import { ball, tube, type V3 } from "../souls/foxShape";
import { bead, beads, insectLeg, segments, sheet, twoTone } from "../souls/insectShape";
import { blush, curled, DEEP, glassWing, JADE, laid, leaf, leafBlade, SPRING, through, vine } from "../souls/leafShape";
import { asLimb } from "../souls/limbs";
import { smooth, type SoulFrame } from "../souls/soul";
import { calmFor } from "./eyes";
import { type FormPiece } from "./crystal";
import { collar, setGem } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The caterpillar's forms (Chi, 2026-12-12): 蝶翼騎士 → 彩窗蝶守護.
   Patient: it eats, it sleeps in crystal, and it opens.

     0 寶寶   on its leaf (companions.ts)
     1 少年   晶斑毛毛蟲: off its leaf and on a thread it spun, sitting in it
              as in a swing, a stone in every ring, its first small wings
     2 成年   水晶蛹: half out of a chrysalis of glass hanging under her
              ring, its wings still small
     3 完全體 蝶翼騎士: beside her, in plates of jade leaf, a leaf for a
              blade and one for a shield, its wings open for the first time
     4 究極體 彩窗蝶守護: behind her, turned aside, four wings of stained glass closed
              over its back into one window with a rose in it, tailed as a
              swallowtail's are

   Made finer (Chi, 2026-12-15: 照這個水準做 · 草 翡翠葉脈 · 彩繪玻璃翅、葉形劍):
   the same soft animal at every age (souls/butterflyShape.ts), what it wears
   carved of jade with its veins in gold (souls/leafShape.ts). Nothing floats
   beside it: what glints is dew on its leaves.
   ========================================================= */

const SIDES = [-1, 1] as const;

/** Its feelers, always a little busy. */
const feels = (piece: { turn(part: THREE.Object3D, x: number, y: number, z: number): void }, list: readonly THREE.Object3D[], much = 1) => (f: SoulFrame) =>
  list.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.1 + i * 1.7) * 0.07 * much + f.joy * Math.sin(f.t * 14 + i) * 0.1, 0, Math.sin(f.t * 0.8 + i * 2) * 0.06 * much));

/** A drop of dew lying on what is under it, its round side to +Z. */
const dew = (d: Dress, r: number, where: V3) => { const one = bead(where, r, d.dew, 7); one.scale.z = 0.7; return one; };

// ------------------------------------------------------------- 1 少年

/* 晶斑毛毛蟲 (made again, Chi, 2026-12-26: 先改這三隻): it has let go of its leaf. It has spun a thread and sits in the
   crook of it as in a swing, long and fat, a stone in every ring of it, on its shoulders two pairs of wings no
   bigger than its face. */
function buildYoung(): FormPiece {
  const d = dressOf({ lit: 0.66, scale: 0.03 }), silk = phys(0xfffdf2, { roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.6, sheenColor: new THREE.Color(0xd6f0ff) });
  const thread = (points: readonly V3[], r: number, segments = 14) => vine(points, r, silk, { segments, around: 6, tip: 1 });
  // The way its body goes, tail to neck: down out of the thread, along the bottom of its swing, and up to look at you.
  const way = new THREE.CatmullRomCurve3(([[-0.085, -0.365, 0.02], [-0.145, -0.435, 0.03], [-0.15, -0.525, 0.04], [-0.085, -0.61, 0.05], [0.02, -0.645, 0.055], [0.135, -0.63, 0.06], [0.22, -0.565, 0.065], [0.255, -0.475, 0.07], [0.26, -0.395, 0.08]] as const).map(p => new THREE.Vector3(...p)), false, "centripetal");
  const N = 13, r = 0.05, rings = Array.from({ length: N }, (_, i) => {
    const t = i / (N - 1), p = way.getPointAt(t), to = way.getTangentAt(t), size = r * (0.66 + 0.34 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5)) * (i > N - 3 ? 0.95 : 1);
    const one = group(ring(d, size, i, { feet: i > N - 4 ? "true" : i > 2 && i < 8 ? "soft" : "none" }),
      // One stone on its back, and one on the side the reader sees.
      turned(at(setGem(size * 0.24, d.amber, d.metal, { sides: 8, claws: 4 }), 0, size * 1.03, 0), -Math.PI / 2), at(setGem(size * (i % 2 ? 0.34 : 0.27), d.emerald, d.metal, { sides: 8, claws: 4 }), 0, size * 0.12, size * 0.98));
    one.position.copy(p);
    // Its feet are to the inside of the swing, to hold on with; its back and its stones are out. (Its head is on the side away from her, or she hides its face.)
    one.rotation.z = Math.atan2(to.y, to.x) + Math.PI;
    return one;
  });
  const worm = group(...rings);
  const face = grubHead(1, d, { scale: 0.168, at: [0.263, -0.297, 0.115], horns: 0.42, nape: false, calm: calmFor(1) });
  const UP = [0, 0.02, 0.02] as const, DOWN = [0, -0.04, 0.04] as const;
  face.look.group.position.set(...UP);
  const neck = tube(d.skin(LIME), [[0.26, -0.4, 0.08], [0.262, -0.355, 0.09], [0.263, -0.315, 0.1]], [0.046, 0.044, 0.041], 6, 10);
  const wings = SIDES.map(side => {
    const pivot = group(wingPair(d, side, 0.19, { seed: 3 }));
    pivot.position.set(0.26 + side * 0.028, -0.41, 0.03);
    pivot.rotation.set(0, side * -0.3, -0.1);
    return { pivot, side };
  });
  // What it spun: one thread down from her, parted in two, one for its feet to hold and one wound about its tail.
  const KNOT: V3 = [0.05, -0.175, 0.035], tail = way.getPointAt(0.1), along = way.getTangentAt(0.1);
  const wound = [-0.024, -0.008, 0.008, 0.024].map((off, i) => { const p = way.getPointAt(0.1 + off * 1.6), one = mesh(shapes.torus(0.0435 + (i % 2) * 0.002, 0.0062, 6, 20), silk); one.position.copy(p); one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), along); one.rotateX(Math.sin(i * 2.3) * 0.14); return one; });
  const web = group(
    thread([[0, -0.028, 0], [0.02, -0.09, 0.014], KNOT], 0.0062), bead(KNOT, 0.0145, silk, 9),
    thread([KNOT, [0.135, -0.285, 0.05], [0.18, -0.405, 0.085], [0.205, -0.49, 0.09]], 0.0048),
    thread([KNOT, [0.015, -0.26, 0.035], [-0.06, -0.345, 0.03], [tail.x + 0.01, tail.y, tail.z + 0.012]], 0.0048),
    ...wound, dew(d, 0.012, [0.015, -0.271, 0.04]), dew(d, 0.0085, [-0.03, -0.317, 0.038]), dew(d, 0.01, [0.147, -0.325, 0.066]), dew(d, 0.008, [0.026, -0.105, 0.02]),
  );
  const swing = group(web, ...wings.map(w => w.pivot), worm, neck, face.face), front = group(jumpRing(0.03, 0.009, d.metal), swing);
  finerSkin(front);
  formLife(front, {
    seed: 160, head: face, up: UP, down: DOWN, tilt: 0.14, body: worm, snore: [0.3, 0.1, 0.3],
    wings: wings.map(w => ({ ...w, amp: 0.2, speed: 1.4, joy: 0.6 })),
    more: piece => {
      const busy = feels(piece, face.feelers);
      return f => {
        busy(f);
        // It swings, a little at a time; touched, as high as it can. A wave goes along it, ring after ring.
        const go = Math.sin(f.t * 1.25);
        piece.turn(swing, 0, go * 0.05, go * (0.035 + f.awake * 0.045) + Math.sin(f.t * 3.4) * f.joy * 0.22);
        rings.forEach((one, i) => { const k = Math.sin((i / (N - 1)) * Math.PI), wave = Math.sin(f.t * 2.2 - i * 0.7) * 0.004 * (0.4 + f.awake + f.joy * 2); piece.move(one, 0, k * wave, 0); });
      };
    },
  });
  delete face.look.head.userData.closeLook;
  front.scale.setScalar(1.2);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 水晶蛹: half out of a chrysalis of glass hanging under her ring, its wings still small. */
function buildChrysalis(): FormPiece {
  const d = dressOf({ lit: 0.72, scale: 0.03, clear: 0.84 });
  const DEGREES = 188;
  /* On her ring's left side, +Y here is out from her (to her left): the
     chrysalis hangs from a thread down the way the world's down is in this
     frame (onRing turns this frame by DEGREES − 90°). */
  const turn = THREE.MathUtils.degToRad(DEGREES) - Math.PI / 2;
  const down = new THREE.Vector2(0, -1).rotateAround(new THREE.Vector2(), -turn);
  const hang = Math.atan2(-down.x, down.y);
  // Its case: a bell of green glass, leaded, pearls along its mouth, where it has split and turned back.
  const bell = (t: number) => 0.012 + 0.176 * Math.sin(Math.min(1, t * 1.06) ** 0.72 * Math.PI * 0.56) + 0.035 * smooth((t - 0.86) / 0.14);
  const LONG = 0.435, WARM = through(0x0f9a56, 0x46c87a, 0x8fe0c0, 0xf0d070);
  const shell = sheet({
    rows: 16, cols: 40, closed: true, out: [0, 0, 1], colour: WARM,
    at: (t, v) => { const a = v * Math.PI, lip = t ** 12 * 0.03 * Math.cos(a * 5 + Math.PI), r = bell(t) * (1 + 0.03 * Math.cos(a * 10) * t); return [Math.sin(a) * r, t * LONG + lip, Math.cos(a) * r]; },
  });
  { const rest = shell.attributes.realRest as THREE.BufferAttribute; for (let i = 0; i < rest.count; i += 1) rest.setZ(i, 15.31); }
  const glass = mesh(shell, d.glass);
  glass.renderOrder = 2;
  const crown = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, r = bell(0.2) * 0.97; return bead([Math.sin(a) * r, 0.2 * LONG, Math.cos(a) * r], 0.0115, d.metal, 7); });
  const stem = vine([[0, -0.1, 0], [0.004, -0.05, 0.004], [0, 0.0, 0], [0, 0.03, 0]], 0.0135, d.stem, { segments: 8, around: 7, tip: 0.9 });
  // Inside: itself, asleep all this while, its face come out first and the right way up.
  const face = grubHead(2, d, { scale: 0.285, at: [0, 0.575, 0.04], calm: calmFor(2), feelers: [[0, 0, 0], [0.1, 0.1, 0.16], [0.36, 0.06, 0.2], [0.5, -0.16, 0.16], [0.46, -0.36, 0.18]], beads: 8 });
  face.face.rotation.z = Math.PI;
  const UP = [0, 0.03, 0.02] as const, DOWN = [0, -0.02, 0.03] as const;
  face.look.group.position.set(...UP);
  const rings = [0, 1, 2, 3].map(i => { const one = ring(d, 0.082 - i * 0.012, i, { spots: false }); one.position.set(0, 0.385 - i * 0.085, -0.012); one.rotation.set(0, Math.PI / 2, Math.PI / 2, "ZYX"); return one; });
  const body = group(...rings);
  // Its fore wings, soft yet, hung out of the mouth of it either side of its face.
  const wings = SIDES.map(side => {
    const pivot = group(glassWing({ span: 0.44, side, colour: FORE_GLASS, seed: 3 + side, from: 78, to: 2, rows: 6, cols: 18, bow: 0.12 }, d.glass));
    pivot.position.set(side * 0.075, 0.4, -0.045);
    pivot.rotation.set(0, side * -0.3, side * 0.06);
    return pivot;
  });
  // The leaves it hangs under, dew on them.
  const roof = [[-0.75, 0.2, 0.2], [0.85, 0.17, 0.5], [0.1, 0.13, 0.9]].map(([a, l, tip], i) => at(laid(leaf({ length: l, width: l * 0.6, fold: 0.14, curl: -0.12, teeth: 6, seed: i + 2, cols: 4, colour: blush(DEEP, JADE) }, d.leaf), [Math.sin(a), 0.5, tip], [0, -1, 0.75]), 0, -0.075, 0));
  const chrysalis = group(stem, glass, ...crown, body, ...wings, face.face, ...roof, dew(d, 0.013, [0.085, -0.02, 0.075]), dew(d, 0.009, [-0.07, -0.015, 0.06]));
  chrysalis.position.set(0, 0.12, 0);
  chrysalis.rotation.z = hang;
  // On its own it hangs straight down, not across as her side has it (buildCreature).
  chrysalis.userData.hangs = true;
  chrysalis.scale.setScalar(1.3);
  const front = group(group(chrysalis));
  // Kept to this: hanging on her and held up by itself it has a skin each way, both in one file (tests/yumiBakedSkins.test.ts).
  finerSkin(front, 4300);
  formLife(front, {
    seed: 161, head: face, up: UP, down: DOWN, tilt: 0.05, body,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.08, speed: 0.5, joy: 0.25 })),
    lights: [{ parent: chrysalis, at: [0, 0.24, 0.06], colour: 0x9fe86a, size: 0.34, base: 0.55 }],
    more: piece => {
      const busy = feels(piece, face.feelers);
      return f => {
        busy(f);
        // It hangs and turns a little on its stem; touched, it wriggles.
        piece.turn(chrysalis, 0, Math.sin(f.t * 0.5) * 0.22, Math.sin(f.t * 0.7) * 0.05 + Math.sin(f.t * 14) * 0.06 * f.joy);
      };
    },
  });
  // Bigger than the leaf it hung under, which reached a long way below her ring.
  return ringForm(front, DEGREES, 2.0);
}

// ------------------------------------------------------------- 3 完全體

/** Leaves laid back over its crown from a stone at its brow: a helm. */
function leafHelm(d: Dress, face: ReturnType<typeof grubHead>, o: { r: number; long: number; stones?: number }) {
  const brow = face.crown([0, 0.62, 1], 0.012), list: THREE.Object3D[] = [];
  for (const side of SIDES) for (const [spread, l, w, lift] of [[0.34, o.long, 0.26, 0], [0.86, o.long * 0.86, 0.23, -0.012]] as const) {
    const way: V3 = [side * Math.sin(spread) * 0.8, 0.86 - spread * 0.28, -0.1 - Math.cos(spread) * 0.12];
    const one = leaf({ length: l, width: w, over: 0.43, bend: 0.4, fold: 0.04, teeth: 6, seed: side * 2 + spread * 9, colour: blush(DEEP, SPRING) }, d.leaf);
    list.push(at(laid(one, way, [side * 0.22 * spread, 0.5, 0.95]), brow[0] + side * 0.03 * spread, brow[1] + lift, brow[2] + lift));
  }
  // A crest of three more, standing.
  for (const a of [-0.42, 0.42, 0]) list.push(at(laid(leaf({ length: a ? 0.2 : 0.29, width: a ? 0.1 : 0.12, fold: 0.18, curl: -0.16, seed: a * 9 + 6, rows: 6, colour: blush(JADE, SPRING) }, d.leaf), [Math.sin(a), Math.cos(a), 0.24], [0, -0.3, 1]), brow[0], brow[1] + 0.02, brow[2] - 0.004));
  list.push(turned(at(setGem(o.r, d.amber, d.metal, { sides: 10, claws: 5 }), brow[0], brow[1], brow[2] + 0.012), -0.5));
  return list;
}

/** A sword up +Y from the hand at the origin: one long leaf, its veins in gold, a vine about its hilt. */
function leafSword(d: Dress, length: number) {
  const blade = leafBlade({ length, width: length * 0.165, thick: 0.017, teeth: 13, bite: 0.09, broad: 0.36, colour: through(DEEP, JADE, SPRING, 0xd8f0a0), seed: 4 }, d.leaf);
  const hilt = shapes.cylinder(0.0155, 0.018, 0.2, 8);
  hilt.deleteAttribute("uv");
  const wrap = Array.from({ length: 13 }, (_, i) => { const a = i * 1.15, r = 0.0215; return [Math.sin(a) * r, -0.09 + i * 0.0155, Math.cos(a) * r] as V3; });
  return group(
    at(blade, 0, 0.11, 0), mesh(hilt, d.stem, 0, -0.0, 0), vine(wrap, 0.0054, d.metal, { segments: 26, around: 3, tip: 0.9 }),
    // Its guard: two leaves and two tendrils, rolled at their ends.
    ...SIDES.flatMap(side => [
      at(laid(leaf({ length: 0.145, width: 0.066, fold: 0.16, curl: 0.16, teeth: 4, seed: side + 2, colour: blush(DEEP, JADE) }, d.leaf), [side * 1, 0.28, 0.1], [0, 0, 1]), 0, 0.1, 0.006),
      turned(at(vine(curled(0.2, side, 1.25), 0.0085, d.metal, { segments: 16, around: 4 }), 0, 0.085, 0.004), 0, 0, -side * 1.25),
    ]),
    at(setGem(0.022, d.emerald, d.metal, { sides: 8 }), 0, 0.104, 0.02), turned(at(setGem(0.022, d.emerald, d.metal, { sides: 8 }), 0, 0.104, -0.02), 0, Math.PI),
    at(collar(0.021, 0.026, d.metal, 8), 0, -0.105, 0), bead([0, -0.122, 0], 0.021, d.amber, 7),
  );
}

/** A shield: one broad leaf, its stem curled at the top, dew lying on it. */
function leafShield(d: Dress, length: number) {
  const r = length * 0.62, z = (x: number, y: number) => -(x * x) / (2 * r) + length * 0.1 * Math.sin((y / length + 0.62) * Math.PI) + 0.008;
  const on = (x: number, y: number): V3 => [x, y, z(x, y)];
  return group(
    at(leaf({ length, width: length * 0.8, bend: r, arch: 0.1, teeth: 11, bite: 0.09, broad: 0.34, down: true, seed: 7, cols: 8, colour: blush(0x074a30, 0x4cb45c, 0.2) }, d.leaf), 0, length * 0.38, 0),
    vine([[0, length * 0.3, 0.02], [0.004, length * 0.44, 0.018], [0.03, length * 0.53, 0.02], [0.075, length * 0.54, 0.03], [0.085, length * 0.49, 0.036]], 0.0145, d.stem, { segments: 14, around: 7, tip: 0.55 }),
    at(setGem(length * 0.066, d.amber, d.metal, { sides: 10, claws: 6 }), ...on(0, length * 0.02)),
    dew(d, length * 0.036, on(length * 0.16, -length * 0.12)), dew(d, length * 0.024, on(length * 0.1, -length * 0.24)), dew(d, length * 0.028, on(-length * 0.19, length * 0.1)),
  );
}

/* 蝶翼騎士: beside her in plates of jade leaf, a leaf for a blade and one for a shield, its wings open for the first time. */
function buildWingKnight(): FormPiece {
  const d = dressOf({ lit: 0.72, scale: 0.024 }), main = d.skin(GREEN), pale = d.skin(PALE), lime = d.skin(LIME);
  const limbs = { shell: d.stem, joint: d.metal, claw: d.claw };
  const torso = group(
    tube(main, [[0, 0.74, -0.04], [0, 0.86, -0.01], [0, 0.98, 0.01], [0, 1.14, 0.0], [0, 1.24, 0]], [0.13, 0.115, 0.135, 0.185, 0.12], 14, 10),
    ball(main, [0, 1.1, 0.01], [0.21, 0.15, 0.155]), ball(main, [0, 0.79, -0.03], [0.155, 0.1, 0.135]),
    ball(pale, [0, 0.95, 0.075], [0.1, 0.16, 0.085]),
    ...SIDES.map(side => ball(main, [side * 0.195, 1.16, -0.005], [0.085, 0.085, 0.085])),
    tube(lime, [[0, 1.2, 0], [0, 1.36, 0.005], [0, 1.5, 0.03]], [0.105, 0.085, 0.11], 7, 8),
  );
  const plate = (o: { length: number; width: number; seed: number; bend?: number; curl?: number; colour?: ReturnType<typeof blush>; teeth?: number; broad?: number; cols?: number }) =>
    leaf({ down: true, teeth: o.teeth ?? 5, fold: 0.05, broad: o.broad ?? 0.42, ...o, bend: o.bend ?? 0.17, colour: o.colour ?? blush(DEEP, JADE) }, d.leaf);
  // Its breast: five leaves lapped as a bud's are, the last one down its middle.
  const breast = [[0.1, -0.5, 1.02, 0.27, 0.16], [-0.1, 0.5, 1.02, 0.27, 0.16], [0.085, -0.34, 1.2, 0.3, 0.2], [-0.085, 0.34, 1.2, 0.3, 0.2], [0, 0, 1.235, 0.36, 0.2]].map(([x, z, y, length, width], i) =>
    turned(at(plate({ length, width, seed: i + 2, bend: 0.2, curl: i === 4 ? 0.03 : 0.1, colour: i === 4 ? blush(JADE, SPRING) : blush(DEEP, JADE) }), x * 0.9, y, 0.128 + i * 0.011), -0.02 - (i > 1 ? 0.12 : 0), x * 1.6, z * 0.55));
  // A skirt of them, the long between the short.
  const skirt = [-3, -2, -1, 1, 2, 3, 0].map(i => {
    const a = i * 0.5, long = i % 2 === 0;
    return turned(at(plate({ length: long ? 0.3 : 0.24, width: long ? 0.17 : 0.15, seed: i + 12, curl: 0.16, bend: 0.14, colour: long ? blush(0x0a5a38, 0x58b84c) : blush(DEEP, JADE) }), Math.sin(a) * 0.137, 0.855, Math.cos(a) * 0.128 - 0.012), -0.26, a, 0);
  });
  const belt = vine(Array.from({ length: 15 }, (_, i) => { const a = (i / 14 - 0.5) * 4.4; return [Math.sin(a) * 0.146, 0.858 + Math.sin(i * 2.4) * 0.005, Math.cos(a) * 0.14 - 0.012] as V3; }), 0.0105, d.metal, { segments: 18, around: 4, tip: 1 });
  // A ruff of leaves stood out round its neck.
  const ruff = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => { const a = i * 0.56; return at(laid(leaf({ length: 0.2 - Math.abs(i) * 0.005, width: 0.115, fold: 0.08, curl: 0.14, rows: 6, broad: 0.46, seed: i + 24, colour: blush(JADE, SPRING) }, d.leaf), [Math.sin(a) * 0.8, -0.72, Math.cos(a) * 0.7], [Math.sin(a), 0.75, Math.cos(a)]), Math.sin(a) * 0.092, 1.285, Math.cos(a) * 0.088); });
  const body = group(torso, ...breast, ...skirt, belt, ...ruff,
    turned(at(setGem(0.046, d.amber, d.metal, { sides: 10, claws: 5 }), 0, 1.145, 0.2), -0.06),
    turned(at(setGem(0.026, d.emerald, d.metal, { sides: 8 }), 0, 0.858, 0.142), 0.05), dew(d, 0.012, [0.075, 1.06, 0.208]), dew(d, 0.009, [-0.05, 0.7, 0.2]));
  // What is left of the caterpillar, behind it: rings of jade, drawn to a point.
  const tail = segments({ spine: [[0, 0, 0], [0, -0.14, -0.13], [0, -0.36, -0.17], [0, -0.58, -0.07]], radii: [0.1, 0.135, 0.12, 0.04], count: 6, lamps: 0, around: 12, colour: twoTone(0x127044, 0x8cc850) }, d.leaf, d.leaf);
  const hinge = at(group(tail.whole), 0, 0.84, -0.09);
  const legs = group(...SIDES.flatMap(side => [
    insectLeg([[side * 0.1, 0.8, -0.01], [side * 0.19, 0.48, 0.1], [side * 0.165, 0.13, -0.02], [side * 0.19, 0.025, 0.14]], 0.068, limbs),
    turned(at(plate({ length: 0.27, width: 0.13, bend: 0.06, seed: side + 31, curl: 0.12 }), side * 0.19, 0.475, 0.15), 0.33, side * 0.1, 0),
    turned(at(setGem(0.023, d.amber, d.metal, { sides: 8 }), side * 0.192, 0.485, 0.172), -0.1),
  ]));
  const folded = SIDES.map(side => insectLeg([[side * 0.13, 0.98, 0.08], [side * 0.24, 0.89, 0.12], [side * 0.16, 0.85, 0.21], [side * 0.105, 0.88, 0.23]], 0.026, limbs, { small: true }));
  const arms = SIDES.map(side => {
    const shoulder = [[0.3, 0.2, 0.95, 0], [0.25, 0.17, 0.62, 1], [0.2, 0.13, 0.3, 2]].map(([length, width, lean, i]) => at(laid(
      leaf({ length, width, fold: 0.05, bend: 0.11, curl: 0.14 - i * 0.03, teeth: 5, seed: side * 3 + i + 40, colour: i === 1 ? blush(0x0a5a38, 0x58b84c) : blush(DEEP, JADE) }, d.leaf),
      [side * Math.sin(lean), -Math.cos(lean), 0.1], [side * 0.55, 0.62, 0.62]), side * 0.0, 0.085 - i * 0.004, 0.03 + i * 0.012));
    const arm = group(
      insectLeg([[side * 0.0, 0.0, 0], [side * 0.05, -0.2, -0.02], [side * 0.01, -0.37, 0.1], [side * 0.0, -0.44, 0.145]], 0.052, limbs),
      turned(at(plate({ length: 0.2, width: 0.1, bend: 0.05, seed: side + 51, curl: 0.05 }), side * 0.034, -0.215, 0.044), -0.62, side * 0.1, 0),
      ...shoulder, turned(at(setGem(0.026, d.amber, d.metal, { sides: 8 }), side * 0.012, 0.085, 0.072), -0.25, side * 0.4),
    );
    arm.position.set(side * 0.25, 1.165, 0);
    arm.rotation.z = side * 0.24;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const sword = leafSword(d, 0.96);
  sword.position.set(0, -0.435, 0.15);
  sword.rotation.set(0.1, 0.35, 0.3);
  swordArm.add(sword);
  const carried = leafShield(d, 0.62);
  carried.position.set(0.03, -0.38, 0.2);
  carried.rotation.set(0.02, 0.22, -0.24);
  shieldArm.add(carried);

  const face = grubHead(3, d, { scale: 0.56, at: [0, 1.54, 0.03], calm: calmFor(3), feelers: [[0, 0, 0], [0.05, 0.34, 0.1], [0.2, 0.68, 0.06], [0.46, 0.9, -0.08]], beads: 9 });
  face.face.rotation.y = 0.16;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(...leafHelm(d, face, { r: 0.05, long: 0.62 }));
  const wings = SIDES.map(side => {
    const pivot = group(wingPair(d, side, 1.0, { seed: 5 }));
    pivot.position.set(side * 0.05, 1.12, -0.15);
    pivot.rotation.y = side * 0.2;
    return pivot;
  });
  const front = group(legs, body, hinge, ...folded, ...arms, face.face, ...wings);
  finerSkin(front);
  formLife(front, {
    seed: 163, head: face, up: UP, down: DOWN, body, swordArm, shieldArm, weapon: sword,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.16, speed: 0.6, joy: 0.4 })),
    lights: [{ at: [0, 1.14, 0.32], colour: 0xffd27a, size: 0.3, base: 0.55 }],
    more: piece => {
      const busy = feels(piece, face.feelers);
      return f => { busy(f); piece.turn(hinge, Math.sin(f.t * 1.1) * 0.04 * (0.4 + f.awake), 0, Math.sin(f.t * 0.7) * 0.03); };
    },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 彩窗蝶守護 (made again, Chi, 2026-12-25: it faced the reader with its wings out, as its knight does): behind her, turned
   aside and upright, its four wings of stained glass closed over its back into one great window, a rose in it, the day coming
   through; its face comes round over its shoulder. */
function buildStainedGlass(): FormPiece {
  const d = dressOf({ lit: 0.85, scale: 0.02 }), main = d.skin(GREEN), pale = d.skin(PALE), lime = d.skin(LIME);
  const limbs = { shell: d.stem, joint: d.metal, claw: d.claw };
  const torso = group(
    ball(main, [0, 0.14, 0.04], [0.31, 0.31, 0.29]), ball(pale, [0, 0.06, 0.2], [0.2, 0.26, 0.15]),
    ...SIDES.map(side => ball(main, [side * 0.23, 0.36, 0.02], [0.13, 0.15, 0.14])),
    tube(main, [[0, 0.3, 0.05], [0, 0.5, 0.07], [-0.01, 0.68, 0.1], [-0.04, 0.9, 0.17]], [0.28, 0.21, 0.145, 0.16], 12, 12),
    ball(lime, [-0.005, 0.64, 0.15], [0.1, 0.18, 0.09]),
    tube(main, [[0, 0.1, 0], [0, -0.12, -0.05], [0, -0.24, -0.08]], [0.24, 0.17, 0.2], 7, 10),
  );
  // Its breast: great leaves lapped as a bud's are about the light in it.
  const breast = [[0.21, -0.5, 0.44, 0.56, 0.34, 0], [-0.21, 0.5, 0.44, 0.56, 0.34, 0], [0.125, -0.2, 0.4, 0.62, 0.32, 1], [-0.125, 0.2, 0.4, 0.62, 0.32, 1], [0, 0, 0.36, 0.66, 0.31, 2]].map(([x, z, y, length, width, i]) =>
    turned(at(leaf({ length, width, down: true, teeth: 6, fold: 0.05, bend: 0.26, curl: 0.12, seed: x * 20 + i, cols: 6, colour: i === 2 ? blush(JADE, SPRING) : blush(DEEP, JADE) }, d.leaf), x, y, 0.37 + i * 0.013 - Math.abs(x) * 0.3), -0.05, x * 2.1, z * 0.5));
  // Two rows of leaves over its shoulders, the upper over the lower.
  const ruff = [0, 1].flatMap(row => Array.from({ length: 9 }, (_, n) => {
    const a = (n - 4) * (row ? 0.46 : 0.5), k = (row ? 0.86 : 1.1) * (1 - Math.abs(n - 4) * 0.03);
    return at(laid(leaf({ length: 0.38 * k, width: 0.25 * k, fold: 0.07, curl: 0.12, rows: 6, broad: 0.46, seed: n + row * 13 + 3, colour: row ? blush(JADE, SPRING) : blush(DEEP, JADE) }, d.leaf), [Math.sin(a) * 0.85, row ? -0.6 : -0.95, Math.cos(a) * 0.75], [Math.sin(a), 0.7, Math.cos(a)]), Math.sin(a) * (row ? 0.16 : 0.2), row ? 0.66 : 0.57, 0.08 + Math.cos(a) * (row ? 0.14 : 0.17));
  }));
  const heart = turned(at(setGem(0.092, d.amber, d.metal, { sides: 12, claws: 6 }), 0, 0.2, 0.43), 0.02);
  const about = SIDES.flatMap(side => [0.62, 1.9].map((a, i) => turned(at(vine(curled(0.3 - i * 0.05, side, 1.3), 0.0115, d.metal, { segments: 16, around: 4 }), side * 0.075, 0.2 + (i ? -0.05 : 0.04), 0.43 - i * 0.004), -0.02, side * 0.2, -side * a)));
  const shoulders = SIDES.flatMap(side => [[0.46, 0.28, 1.1, 0], [0.4, 0.25, 0.74, 1], [0.32, 0.2, 0.36, 2]].map(([length, width, lean, i]) => at(laid(
    leaf({ length, width, fold: 0.05, bend: 0.19, curl: 0.14 - i * 0.03, teeth: 6, seed: side * 3 + i + 40, colour: i === 1 ? blush(0x0a5a38, 0x58b84c) : blush(DEEP, JADE) }, d.leaf),
    [side * Math.sin(lean), -Math.cos(lean), 0.1], [side * 0.55, 0.55, 0.7]), side * 0.24, 0.47 - i * 0.008, 0.13 + i * 0.018)));
  const string = beads([[-0.17, 0.7, 0.16], [-0.1, 0.665, 0.235], [0, 0.65, 0.262], [0.1, 0.665, 0.235], [0.17, 0.7, 0.16]], 0.02, 9, d.metal);
  const legs = SIDES.flatMap(side => [
    // Its fore pair raised before it, its middle and hind ones down.
    insectLeg([[side * 0.2, 0.27, 0.2], [side * 0.46, 0.1, 0.36], [side * 0.33, -0.14, 0.5], [side * 0.22, -0.21, 0.58]], 0.054, limbs),
    insectLeg([[side * 0.22, 0.06, 0.08], [side * 0.58, 0.06, 0.18], [side * 0.58, -0.42, 0.26], [side * 0.66, -0.64, 0.38]], 0.058, limbs),
    insectLeg([[side * 0.18, -0.1, 0.0], [side * 0.46, -0.24, 0.04], [side * 0.42, -0.78, 0.12], [side * 0.5, -1.02, 0.26]], 0.062, limbs),
  ]);
  const body = group(torso, ...breast, ...ruff, heart, ...about, ...shoulders, string, ...legs,
    ...SIDES.map(side => turned(at(setGem(0.036, d.emerald, d.metal, { sides: 8 }), side * 0.27, 0.47, 0.2), -0.2, side * 0.5)),
    dew(d, 0.02, [0.09, 0.02, 0.405]), dew(d, 0.014, [-0.06, -0.12, 0.415]), dew(d, 0.016, [-0.34, 0.36, 0.28]));
  const tail = segments({ spine: [[0, 0, 0], [0, -0.28, -0.07], [0, -0.64, 0.02], [0, -0.96, 0.24]], radii: [0.2, 0.26, 0.22, 0.06], count: 7, lamps: 0, colour: twoTone(0x127044, 0x8cc850), around: 16 }, d.leaf, d.leaf);
  const hinge = at(group(tail.whole, bead([0, -0.985, 0.262], 0.034, d.tip, 8)), 0, -0.16, -0.06);

  const face = grubHead(4, d, { scale: 0.84, at: [-0.05, 1.0, 0.24], calm: calmFor(4), feelers: [[0, 0, 0], [0.07, 0.32, 0.12], [0.26, 0.64, 0.08], [0.58, 0.8, -0.06]], beads: 10 });
  face.face.rotation.y = -0.62;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // A crown of it: the knight's helm grown out, a sprig of gold with dew at its ends.
  const top = face.crown([0, 0.62, 1], 0.014);
  face.look.head.add(...leafHelm(d, face, { r: 0.054, long: 0.68 }), ...SIDES.flatMap(side => [0].flatMap(i => {
    const line = curled(0.34 - i * 0.07, side, 0.62), end = line[line.length - 1];
    const sprig = group(vine(line, 0.0115, d.metal, { segments: 12, around: 4 }), bead(end, 0.021, d.dew, 8));
    return [turned(at(sprig, top[0] + side * 0.05, top[1] + 0.02, top[2] - 0.02), 0.1, 0, -side * (0.5 + i * 0.62))];
  })));

  const wings = SIDES.map(side => {
    const pivot = group(wingPair(d, side, 2.1, { rose: true, seed: 5, raise: 16, hind: 0.86 }));
    pivot.position.set(side * 0.09, 0.34, -0.24);
    pivot.rotation.y = side * 1.16;
    return pivot;
  });
  const aside = group(body, hinge, face.face, ...wings);
  aside.rotation.set(0.14, 0.98, 0, "YXZ");
  aside.position.x = 0.42;
  const front = group(aside);
  finerSkin(front);
  asLimb("hand", legs[3], { up: [-0.7, 0, 0.75], root: "back" });
  asLimb("far", legs[0], { up: [-0.7, 0, -0.75], root: "back" });
  formLife(front, {
    seed: 167, head: face, up: UP, down: DOWN, body,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.12, speed: 0.4, joy: 0.35 })),
    lights: [{ parent: aside, at: [0, 0.2, 0.52], colour: 0xffd88a, size: 0.7, base: 0.75 }],
    more: piece => {
      const glass = d.glass as THREE.MeshStandardMaterial, rest = glass.emissiveIntensity, busy = feels(piece, face.feelers, 0.7);
      piece.whenStill(() => { glass.emissiveIntensity = rest; });
      return f => {
        busy(f);
        // A cloud goes over, and the sun comes back through its windows.
        glass.emissiveIntensity = rest * (0.94 + Math.sin(f.t * 0.5) * 0.12 + f.night * 0.25 + f.joy * 0.5);
        piece.turn(hinge, Math.sin(f.t * 0.9) * 0.035 * (0.4 + f.awake), 0, Math.sin(f.t * 0.6) * 0.03);
      };
    },
  });
  return behindForm(front);
}

export const CATERPILLAR_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildChrysalis, 3: buildWingKnight, 4: buildStainedGlass };
