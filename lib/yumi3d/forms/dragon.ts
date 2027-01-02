import * as THREE from "three";

import { eggShell, freckles } from "../eggShell";
import { bake, brass, group, mesh, phys } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { jumpRing, rod } from "../station33Outfit";
import { bellyPlates, dragonDress, dragonFoot, dragonHead, dragonHorn, dragonWing, fan, horn, flameMane, ribbon, spur, tailFan, type DragonDress, type DragonHead } from "../souls/dragonShape";
import { ball, tube, type V3 } from "../souls/foxShape";
import { scroll } from "../souls/lambShape";
import { asLimb } from "../souls/limbs";
import { Glow } from "../souls/props";
import { stood, surfaceOf } from "../souls/seaShape";
import { cast, edge, framed, gemStar, line, plate, round, SILVER, sky, star, studs } from "../souls/silverShape";
import { bump, clamp01, greeting, TAU, type SoulFrame } from "../souls/soul";
import { type FormPiece } from "./crystal";
import { calmFor } from "./eyes";
import { bladeCut, collar, mirrored, setGem, type Bend } from "./jewels";
import { addTail, at, behindForm, besideForm, formLife, ringForm, tipsOf, turned, type Piece } from "./kit";

/* =========================================================
   The dragon's forms (Chi, 2026-12-12): 龍騎士 → 盤天龍.
   It blows smoke rings, the middle one the good one.

     0 寶寶   in its egg cup on a chain (hatchlings.ts)
     1 少年   角晶小龍: out of its egg, climbing its chain, its wings open for
              the first time, its horns branched
     2 成年   盤環龍: lying along the top of her ring, its wings open
     3 完全體 龍騎士: beside her in silver scale mail and a horned helm, a
              spear with a flame for a blade, its smoke rings on its shield
     4 究極體 盤天龍: behind her, risen on its coils, its wings as wide as
              the sky, its mane of silk, a coal lit in its breast

   Made finer (Chi, 2026-12-16: 照這個水準做 · 神 白銀與星光 · 龍 層層龍鱗甲、
   龍角盔 · 龍想換暖色系): its shape and its colours are souls/dragonShape.ts,
   its silver souls/silverShape.ts. It holds no pearl (Chi, 2026-12-14: 拿掉龍珠).
   ========================================================= */

const SIDES = [-1, 1] as const;

const silvered = (d: DragonDress) => <T extends THREE.Object3D>(one: T): T => { one.traverse(part => { if (part instanceof THREE.Mesh && part.material === d.metal && !part.geometry.getAttribute("color")) cast(part.geometry, d.metal, SILVER); }); return one; };
/** The geometry of horn round a horn: a band of silver a part of the way up it. */
const bandOn = (d: DragonDress, p: V3, way: V3, r: number, h: number) => stood(at(cast(collar(r, h, d.metal, 9).geometry, d.metal), ...p), way, [0.1, 0.1, 1]);

/** Smoke from its nose: three rings, the middle one the good one; its whiskers drift. */
const smoking = (head: DragonHead, scale: number) => (piece: Piece) => {
  const puff = phys(0xfffaf4, { roughness: 1, transparent: true, opacity: 0.6, depthWrite: false });
  const rings = [0, 1, 2].map(() => piece.bring(head.look.head, mesh(shapes.torus(1, 0.17, 6, 24), puff)));
  const breath = new Glow(piece, head.look.head, 0xff9a3c, 0.5, [head.nose[0], head.nose[1] - 0.05, head.nose[2] + 0.1]);
  return (f: SoulFrame) => {
    const smoke = f.awake > 0.4 ? f.act(2, 8, 5) : -1;
    head.mouth.say(f, smoke >= 0 && smoke < 0.4 ? 0.3 : 0);
    rings.forEach((ring, i) => {
      const u = smoke >= 0 ? clamp01(smoke * 1.6 - i * 0.22) : 0, on = u > 0 && u < 1;
      ring.visible = on;
      if (!on) return;
      const s = (0.05 + u * (0.2 + i * 0.05)) * scale;
      ring.scale.set(s, s, s * (1 - u * 0.4));
      ring.position.set(Math.sin(u * 3 + i) * 0.1, head.nose[1] + u * u * 1.1, head.nose[2] + 0.04 + u * 0.4);
      (ring.material as THREE.MeshStandardMaterial).opacity = 0.6 * (1 - u);
    });
    breath.set(smoke >= 0 ? bump(Math.min(1, smoke * 2.5)) * 0.7 : 0);
    head.whiskers.forEach((one, i) => piece.turn(one, Math.sin(f.t * 0.9 + i) * 0.1, 0, Math.sin(f.t * 0.7 + i * 2) * 0.12 + (i ? 1 : -1) * f.joy * 0.2));
  };
};

// ------------------------------------------------------------- 1 少年

/* 角晶小龍 (made again, Chi, 2026-12-25: 第一和第二階段長得差不多，應該要有所變化): out of its egg and
   climbing the chain it hung from, its wings open for the first time. Its horns
   have branched, a live coal at the point of each; its shell hangs empty under it.
   It climbs at the chain's left, so no link crosses its face. */
function buildYoung(): FormPiece {
  const d = dragonDress({ scale: 0.019, gilt: 0.5, metalScale: 0.028 });
  const links = shapes.torus(0.0165, 0.0046, 5, 10), LOW = -0.6;
  const chain = bake(group(...Array.from({ length: 21 }, (_, i) => { const one = mesh(links, brass(), 0, -0.036 - i * 0.0272, 0); one.scale.y = 1.35; one.rotation.y = i % 2 ? 0.35 : 0.35 + Math.PI / 2; return one; })));
  // What it came out of, empty, hung by its rim.
  const shell = group(eggShell("cup", 0.52), freckles("cup", 0.52));
  shell.position.set(0, LOW - 0.075, 0);
  const sling = bake(group(...[-1, 1].map(side => rod([[0, LOW + 0.012, 0], [side * 0.05, LOW - 0.028, 0.01], [side * 0.068, LOW - 0.085, 0.008], [side * 0.03, LOW - 0.142, 0.004], [0, LOW - 0.152, 0]], 0.0042, brass()))));

  // Long now, leaning out from the chain, its hips in to it.
  const trunk = [
    tube(d.coat, [[-0.042, -0.47, 0.0], [-0.078, -0.41, 0.012], [-0.108, -0.335, 0.022], [-0.112, -0.27, 0.026]], [0.05, 0.057, 0.064, 0.05], 14, 11),
    ball(d.coat, [-0.107, -0.315, 0.022], [0.066, 0.058, 0.058]),
    ball(d.back, [-0.112, -0.345, -0.018], [0.05, 0.08, 0.036]),
  ];
  const neck = [tube(d.coat, [[-0.11, -0.29, 0.024], [-0.126, -0.235, 0.032], [-0.136, -0.18, 0.047]], [0.05, 0.039, 0.041], 9, 10)];
  const on = surfaceOf([...trunk, ...neck]);
  const belly = bellyPlates(d, on, [[[-0.12, -0.205, 0.036], [0.05, -0.1, 1]], [[-0.112, -0.29, 0.024], [0.12, 0, 1]], [[-0.095, -0.37, 0.018], [0.2, 0, 1]], [[-0.06, -0.445, 0.004], [0.25, 0.1, 1]]], 8, { wide: 0.7, far: 0.12, lift: 0.0062, cols: 6 });
  const fins = [0, 1, 2, 3].map(i => stood(at(spur(0.042 - i * 0.005, 0.03, d, { thick: 0.006 }), -0.128 + i * 0.022, -0.27 - i * 0.052, -0.034 - (i === 1 ? 0.012 : 0)), [-0.25, 0.7, -1], [1, 0, 0]));
  // One hand and both feet round the chain; the other is up, to the reader.
  const reach = (from: V3, elbow: V3, to: V3, r: number) => tube(d.coat, [from, elbow, to], [r, r * 0.78, r * 0.66], 10, 8);
  const limbs = [
    reach([-0.072, -0.292, 0.04], [-0.02, -0.262, 0.07], [0.0, -0.19, 0.026], 0.027),
    reach([-0.03, -0.462, 0.02], [0.044, -0.432, 0.062], [0.008, -0.5, 0.034], 0.034),
    reach([-0.072, -0.462, 0.028], [-0.082, -0.53, 0.076], [-0.008, -0.574, 0.03], 0.034),
  ];
  const grip = (p: V3, size: number, roll: number) => { const one = group(dragonFoot(d, size, { open: 0.9, thumb: -1 })); one.position.set(...p); one.rotation.set(0.35, 1.15, roll); return one; };
  const palm = group(dragonFoot(d, 0.024, { open: 1.15, thumb: 1 }));
  palm.position.set(-0.062, 0.046, 0.066); palm.rotation.set(-1.25, 0, 0.3);
  const hello = group(reach([0.012, -0.002, 0], [-0.056, -0.05, 0.036], [-0.061, 0.03, 0.064], 0.027), palm);
  hello.position.set(-0.156, -0.29, 0.032);
  const paws = [grip([-0.012, -0.176, 0.026], 0.0225, 0.3), grip([-0.012, -0.51, 0.03], 0.0245, 0.05), grip([-0.022, -0.58, 0.026], 0.0245, 0)];

  const head = dragonHead(1, d, { scale: 0.196, at: [-0.146, -0.142, 0.056], fine: 0.8, frills: 0.86, whiskers: 0.4 }), { look } = head, { head: skull } = look;
  head.face.rotation.set(0, 0.06, 0.1);
  SIDES.forEach((side, i) => {
    const h = 0.5, one = dragonHorn(side, h, d, { tines: 2, fine: 0.8 }), coal = mesh(shapes.octahedron(0.036, 0), d.ember, side * 0.335 * h, 1.02 * h, -0.385 * h);
    coal.geometry.deleteAttribute("uv"); coal.scale.y = 1.7;
    one.add(coal, bandOn(d, [side * 0.05 * h, 0.1 * h, -0.05 * h], [side * 0.4, 1, -0.5], 0.066, 0.03));
    skull.add(at(turned(one, 0, 0, side * -0.1), ...head.horns[i]));
  });
  skull.add(turned(at(gemStar(0.085, d.metal, d.ember), ...head.on([0, 0.18, 0.1], [0, 0.45, 1], 0.9, 0.012)), -0.4));
  const UP = [0, 0.05, 0.03] as const, DOWN = [0.12, -0.12, 0.12] as const;
  look.group.position.set(...UP);

  const wings = SIDES.map(side => { const one = dragonWing(d, side, 0.36, { seed: side + 1, raise: 0.1, rows: 7, cols: 5, cup: 0.18 }), pivot = group(one.group); pivot.position.set(-0.112 + side * 0.03, -0.272, -0.03); pivot.rotation.set(-0.1, side * 0.3, side * 0.12); return pivot; });
  const body = group(...trunk, ...neck, belly, ...fins);
  const dragon = group(body, ...limbs, hello, ...paws, head.face, ...wings);
  const tail = addTail(dragon, d.coat, 0.44, (t: number) => 0.036 * (1 - t) ** 0.8 + 0.0105, [-0.052, -0.468, -0.012], 2.55, 1.5, 0, { lean: -0.12, segments: 20, around: 10 });
  const tips = tipsOf(dragon, [tail], () => at(tailFan(d, 0.1, { wide: 0.7, fine: 3 }), 0, -0.013, 0));
  finerSkin(dragon);

  const front = group(jumpRing(0.032, 0.01, brass()), chain, sling, shell, dragon);
  asLimb("hand", hello, { up: [-0.5, 0, 0.3], root: "own" });
  formLife(front, {
    seed: 4, head, up: UP, down: DOWN, tilt: 0.2, body, tails: [tail], tips,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.14, speed: 0.8, joy: 0.5 })),
    snore: [0.45, 0.4, 0.4],
    more: piece => {
      const smoke = smoking(head, 0.8)(piece);
      return f => {
        smoke(f);
        // A pull up the chain, and it slides back down.
        const climb = f.act(6, 9, 2.6), up = climb >= 0 ? bump(climb) * f.awake : 0;
        piece.move(dragon, 0, up * 0.03 + f.joy * Math.abs(Math.sin(f.t * 9)) * 0.012, 0);
        const wave = f.act(2, 11, 1.8), hi = Math.max(greeting(f.greet), f.joy, wave >= 0 ? bump(wave) * f.awake : 0);
        piece.turn(hello, -hi * 0.18, 0, -hi * (0.2 + Math.sin(f.t * 10) * 0.26));
        piece.turn(shell, 0, 0, Math.sin(f.t * 1.3) * 0.05 + f.joy * Math.sin(f.t * 8) * 0.12);
      };
    },
  });
  // Come up to, all of it is seen, its wings and its chain too: it is small still.
  delete look.head.userData.closeLook;
  front.scale.setScalar(1.15);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 盤環龍: lying along the top of her ring, its wings open, its tail down over the front of it. */
function buildRingDragon(): FormPiece {
  const d = dragonDress({ scale: 0.034, metalScale: 0.018 });
  const trunk = [
    tube(d.coat, [[-0.36, 0.15, -0.01], [-0.14, 0.17, 0], [0.12, 0.175, 0.01], [0.3, 0.2, 0.03]], [0.115, 0.145, 0.155, 0.14], 14, 11),
    tube(d.back, [[-0.34, 0.205, -0.04], [-0.1, 0.23, -0.035], [0.16, 0.24, -0.03]], [0.085, 0.1, 0.1], 10, 9),
    ball(d.coat, [-0.3, 0.14, 0.05], [0.14, 0.13, 0.12]), ball(d.coat, [0.22, 0.16, 0.08], [0.12, 0.125, 0.11]),
  ];
  const neck = [tube(d.coat, [[0.26, 0.2, 0.03], [0.34, 0.36, 0.05], [0.35, 0.52, 0.08], [0.34, 0.62, 0.1]], [0.145, 0.112, 0.094, 0.1], 12, 10)];
  const on = surfaceOf([...trunk, ...neck]);
  const belly = bellyPlates(d, on, [[[0.345, 0.56, 0.085], [0.05, -0.1, 1]], [[0.35, 0.44, 0.065], [0.05, 0, 1]], [[0.31, 0.29, 0.04], [0.12, 0.05, 1]], [[0.27, 0.17, 0.03], [0.2, -0.15, 1]]], 9, { wide: t => 0.8 + t * 0.14, far: 0.32, lift: 0.005 });
  const legs = [
    tube(d.coat, [[-0.28, 0.13, 0.12], [-0.36, 0.09, 0.17], [-0.25, 0.05, 0.215], [-0.12, 0.045, 0.22]], [0.066, 0.052, 0.04, 0.034], 12, 8),
    tube(d.coat, [[0.24, 0.13, 0.12], [0.33, 0.1, 0.2], [0.38, 0.01, 0.235], [0.385, -0.07, 0.235]], [0.058, 0.046, 0.036, 0.032], 12, 8),
    tube(d.coat, [[0.28, 0.13, 0.04], [0.43, 0.09, 0.07], [0.54, 0.05, 0.1]], [0.054, 0.04, 0.032], 10, 8),
  ];
  const feet = [turned(at(dragonFoot(d, 0.046), -0.08, 0.042, 0.222), 0.1, 1.45), turned(at(dragonFoot(d, 0.046), 0.385, -0.1, 0.245), 0.9, 0, 0), turned(at(dragonFoot(d, 0.044), 0.57, 0.045, 0.11), 0.15, 1.2)];
  // A row of fins down its back, tallest over its shoulders.
  const fins = Array.from({ length: 8 }, (_, i) => { const t = i / 7, x = 0.2 - t * 0.56, h = 0.115 - t * 0.05; return stood(at(spur(h, 0.075 - t * 0.02, d, { thick: 0.012 }), x, 0.315 - t * 0.055, -0.04), [-0.55, 1, -0.12], [0, 0.1, 1]); });
  const nape = [0, 1, 2].map(i => { const p = on([0.345, 0.34 + i * 0.1, 0.05], [0.12, 0, -1], 0.3, -0.01); return stood(at(spur(0.1, 0.07, d, { thick: 0.012 }), ...p), [0.12, 0.5, -1], [1, 0, 0.2]); });

  const head = dragonHead(2, d, { scale: 0.5, at: [0.34, 0.66, 0.15], calm: calmFor(2), horns: 0.5, tines: 2 }), { look } = head;
  head.face.rotation.y = -0.14;
  const UP = [0.02, 0.05, 0.04] as const, DOWN = [0.08, -0.12, 0.1] as const;
  look.group.position.set(...UP);
  const brow = head.on([0, 0.18, 0.1], [0, 0.45, 1], 0.9, 0.012);
  look.head.add(turned(at(gemStar(0.12, d.metal, d.ember), ...brow), -0.42));
  SIDES.forEach((side, i) => look.head.add(bandOn(d, [head.horns[i][0] + side * 0.035, head.horns[i][1] + 0.05, head.horns[i][2] - 0.03], [side * 0.36, 1, -0.5], 0.066, 0.034)));
  // Lapped silver round its throat, a coal set at the front of it.
  const gorget = [-2, 2, -1, 1, 0].map((i, n) => { const a = i * 0.5, p = on([0.345, 0.385, 0.06], [Math.sin(a), 0, Math.cos(a)], 0.3, 0.012); return stood(at(scale(0.052, 0.07, d, n), p[0], p[1], p[2] + n * 0.001), [Math.sin(a) * -0.2, 1, -0.05], [Math.sin(a), 0.05, Math.cos(a)]); });
  const coal = at(silvered(d)(setGem(0.024, d.ember, d.metal, { sides: 9, claws: 0 })), ...on([0.345, 0.385, 0.06], [0, 0, 1], 0.3, 0.032));

  const wings = SIDES.map(side => { const one = dragonWing(d, side, 0.74, { seed: side + 2, raise: 0.06 }), pivot = group(one.group); pivot.position.set(0.1 + side * 0.07, 0.3, -0.07); pivot.rotation.set(-0.12, side * 0.42, side * 0.12); return pivot; });
  const body = group(...trunk, ...neck, belly, ...fins, ...nape, ...legs, ...gorget, coal);
  const front = group(body, ...feet, head.face, ...wings);
  const tail = addTail(front, d.coat, 0.78, (t: number) => 0.112 * (1 - t) ** 0.85 + 0.014, [-0.32, 0.15, 0.0], Math.PI / 2 + 0.3, 1.25, 0, { lean: -0.2, segments: 20, around: 10 });
  const tips = tipsOf(front, [tail], () => tailFan(d, 0.2, { wide: 0.6 }));
  finerSkin(front);
  asLimb("hand", [legs[1], feet[1]], { up: [-1.35, 0, 0.1] });
  asLimb("far", [legs[2], feet[2]], { up: [-1.1, 0, 0.5] });
  formLife(front, {
    seed: 41, head, up: UP, down: DOWN, tilt: 0.2, body, tails: [tail], tips,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.12, speed: 0.5, joy: 0.35 })),
    lights: [{ at: [0.35, 0.385, 0.24], colour: 0xff9a3c, size: 0.26, base: 0.5 }],
    snore: [0.45, 0.42, 0.36], more: smoking(head, 0.9),
  });
  return ringForm(front, 104, 1.5);
}

/** One scale of silver mail, `w` half its width: round at its shoulders, a keel down it to its point. */
function scale(w: number, h: number, d: DragonDress, n = 0, bend?: Bend) {
  return plate(mirrored([[0, h * 0.46], [w * 0.92, h * 0.34], [w * 0.8, -h * 0.28], [0, -h * 0.72]]), w * 0.3, d.metal, { middle: [0, -h * 0.04], bend: bend ?? { x: w * 2.4 }, colour: [0xc9d3ea, 0xaebbdf, 0xdde5f6][n % 3] });
}

// ------------------------------------------------------------- 3 完全體

/** A spear up +Y, held at the origin: its blade a flame, two wings under it, a tassel of silk. */
function flameSpear(d: DragonDress) {
  const wave = (t: number) => Math.sin(t * Math.PI * 2.1) * 0.016 * (0.4 + t);
  return group(
    cast(shapes.cylinder(0.0125, 0.0145, 1.44, 10), d.metal, 0xb4c0e0).translateY(0.03),
    ...[-0.66, -0.2, 0.16, 0.5, 0.72].map((y, i) => at(cast(collar(i % 4 ? 0.0185 : 0.022, 0.03, d.metal, 10).geometry, d.metal), 0, y, 0)),
    at(mesh(bladeCut(0.5, [[0, 0.016], [0.12, 0.04], [0.26, 0.05], [0.42, 0.034], [0.6, 0.038], [0.8, 0.02]], 0.019, 0.2, wave), d.ember), 0, 0.82, 0),
    ...SIDES.flatMap(side => [
      // The wings that guard it.
      at(plate([[0, -0.03], [0.05, -0.02], [0.12, 0.05], [0.15, 0.15], [0.1, 0.11], [0.085, 0.14], [0.055, 0.08], [0.03, 0.09], [0, 0.035]].map(([x, y]) => [x * side, y] as const), 0.014, d.metal, { middle: [side * 0.05, 0.035] }), 0, 0.81, 0),
      at(turned(spur(0.1, 0.04, d, { thick: 0.01, bow: side * 0.3 }), 0, 0, side * -2.3), side * 0.015, 0.8, 0),
    ]),
    ...[1, -1].map(z => turned(at(silvered(d)(setGem(0.023, d.ember, d.metal, { sides: 9, claws: 0 })), 0, 0.82, z * 0.016), 0, z > 0 ? 0 : Math.PI)),
    ...[-1, 0, 1].map(i => ribbon([[i * 0.008, 0.745, 0.018], [i * 0.042, 0.66, 0.034], [i * 0.04, 0.54, 0.028], [i * 0.085, 0.42, 0.034]], 0.062, d, { seed: i + 2, rows: 8 })),
    at(cast(shapes.cone(0.02, 0.09, 8).rotateX(Math.PI), d.metal), 0, -0.735, 0),
  );
}

/** A round shield facing +Z with its smoke on it: three rings, the middle one lit, curls going round them. */
function smokeShield(r: number, d: DragonDress) {
  const bend: Bend = { x: r * 2.2, y: r * 2.2 }, thick = r * 0.11, up = thick * 1.02, ring = (far: number, wide: number) => at(edge(round(far, 24), r * wide, thick * 0.5, d.metal, { bend, ridge: true }), 0, 0, thick * 0.96);
  return group(
    sky(round(r, 24), thick, d.metal, { bend, seed: 6, colour: 0x2d46a4 }), edge(round(r * 1.02, 24), r * 0.08, thick * 1.2, d.metal, { bend }),
    ring(r * 0.72, 0.022), ring(r * 0.31, 0.022),
    // The good one.
    ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU, x = Math.sin(a) * r * 0.52, y = Math.cos(a) * r * 0.52; return stood(at(mesh(bladeCut(r * 0.32, [[0, r * 0.03], [0.4, r * 0.06]], r * 0.035), d.ember), x - Math.cos(a) * r * 0.14, y + Math.sin(a) * r * 0.14, up - (x * x + y * y) / (2 * r * 2.2) + r * 0.02), [Math.cos(a), -Math.sin(a), 0], [0, 0, 1]); }),
    ...Array.from({ length: 5 }, (_, i) => { const one = scroll(0, 0, r * 0.17, 1, d.metal, { wide: r * 0.028, steps: 10 }), a = (i / 5) * TAU; one.position.set(Math.sin(a) * r * 0.84, Math.cos(a) * r * 0.84, up - (r * 0.84) ** 2 / (2 * r * 2.2) + r * 0.02); one.rotation.z = -a; return one; }),
    at(star(r * 0.24, d.metal), 0, 0, up * 1.2), at(silvered(d)(setGem(r * 0.1, d.ember, d.metal, { sides: 9, claws: 0 })), 0, 0, up * 1.35),
    // Claws out of its rim.
    ...Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * TAU, one = at(spur(r * 0.28, r * 0.15, d, { thick: r * 0.04 }), Math.sin(a) * r * 1.02, Math.cos(a) * r * 1.02, -thick * 0.5); one.rotation.z = -a; return one; }),
  );
}

/* 龍騎士: beside her, standing: silver mail scale over scale, a helm its own horns come through, a flame for a spear, its smoke rings on its shield. */
function buildKnight(): FormPiece {
  const d = dragonDress({ scale: 0.03, metalScale: 0.013 });
  const legs = group(...SIDES.flatMap(side => {
    const greave = mirrored([[0, 0.125], [0.044, 0.08], [0.056, 0.01], [0.034, -0.08], [0, -0.13]]);
    return [
      tube(d.coat, [[side * 0.09, 0.8, 0], [side * 0.142, 0.65, 0.04], [side * 0.165, 0.5, 0.07], [side * 0.168, 0.33, -0.005], [side * 0.17, 0.19, -0.02], [side * 0.172, 0.08, 0.015]], [0.125, 0.138, 0.09, 0.06, 0.048, 0.056], 22, 11),
      turned(at(dragonFoot(d, 0.088, { open: 1.1 }), side * 0.174, 0.052, 0.05), 0, side * 0.14),
      turned(at(group(plate(greave, 0.018, d.metal, { bend: { x: 0.065 } }), at(turned(spur(0.07, 0.04, d, { thick: 0.014, stain: [0xb5652c, 0xf1c271, 0xfff6e0] }), 0.7), 0, 0.085, 0.02)), side * 0.168, 0.33, 0.066), 0.22, 0, 0),
    ];
  }));
  const trunk = [
    tube(d.coat, [[0, 0.74, -0.01], [0, 0.88, 0], [0, 1.06, 0], [0, 1.2, 0]], [0.165, 0.15, 0.195, 0.15], 12, 11),
    ball(d.coat, [0, 1.1, -0.005], [0.24, 0.17, 0.17]),
    ...SIDES.map(side => ball(d.coat, [side * 0.225, 1.165, 0], [0.095, 0.095, 0.095])),
  ];
  const neck = [tube(d.coat, [[0, 1.18, -0.01], [0, 1.34, 0.0], [0, 1.5, 0.03]], [0.15, 0.115, 0.115], 9, 10)];
  const on = surfaceOf([...trunk, ...neck]);
  const throat = bellyPlates(d, on, [[[0, 1.46, 0.02], [0, -0.1, 1]], [[0, 1.36, 0.005], [0, 0, 1]], [[0, 1.25, 0], [0, 0.1, 1]]], 5, { wide: 0.9, far: 0.4, lift: 0.0095 });
  // Its mail: five rows, each scale over two of the row under it, going round its sides.
  const mail = Array.from({ length: 4 }, (_, row) => {
    const n = row % 2 ? 5 : 6, y = 0.845 + row * 0.074, w = 0.06 + Math.sin((row / 4) * 2.2) * 0.006;
    return Array.from({ length: n }, (_, i) => {
      const a = (i - (n - 1) / 2) * 0.44, way: V3 = [Math.sin(a), 0.04, Math.cos(a)], p = on([0, y, 0], way, 0.5, 0.012 + row * 0.0012);
      return stood(at(scale(w, 0.092, d, row + i), ...p), [-way[0] * 0.16, 1, -way[2] * 0.16], [way[0], 0.16, way[2]]);
    });
  }).flat();
  // Over it, across its chest, two wings of silver and a window of night between, a coal burning in it.
  const chestZ = on([0, 1.13, 0], [0, 0.04, 1], 0.6)[2], bend: Bend = { x: 0.24, y: 0.36 };
  const spread = (side: number) => [[0.03, 0.07], [0.12, 0.1], [0.225, 0.085], [0.232, 0.045], [0.19, 0.015], [0.175, -0.015], [0.125, -0.02], [0.1, -0.05], [0.04, -0.06]].map(([x, y]) => [x * side, y] as const);
  const crestPlate = mirrored([[0, 0.085], [0.05, 0.06], [0.074, 0.0], [0.045, -0.07], [0, -0.125]]);
  const breast = turned(at(group(
    ...SIDES.flatMap(side => [at(plate(spread(side), 0.018, d.metal, { bend, middle: [side * 0.11, 0.03] }), 0, 0, 0.004), line([[side * 0.05, 0.03], [side * 0.13, 0.06], [side * 0.215, 0.064]], 0.007, 0.008, d.metal, { bend, lift: 0.022, steps: 4 }), line([[side * 0.05, -0.01], [side * 0.11, 0.015], [side * 0.18, 0.02]], 0.006, 0.008, d.metal, { bend, lift: 0.022, steps: 4 })]),
    at(framed(crestPlate, 0.02, d.metal, { bend, wide: 0.009, seed: 4, colour: 0x2d46a4 }), 0, 0, 0.016),
    at(gemStar(0.062, d.metal, d.ember), 0, -0.004, 0.038),
  ), 0, 1.14, chestZ + 0.02), -0.04);
  const hip = (a: number, r: number): V3 => [Math.sin(a) * r, 0.79, Math.cos(a) * r * 0.97 - 0.006];
  const belt = studs(Array.from({ length: 14 }, (_, i) => hip((i / 14) * TAU, 0.188)), 0.0175, d.metal);
  const buckle = at(silvered(d)(setGem(0.032, d.ember, d.metal, { sides: 9, claws: 0 })), 0, 0.79, 0.196);
  // Its skirt: scales again, three long, hung in six strips.
  const skirt = [-2.5, 2.5, -1.5, 1.5, -0.55, 0.55].map((i, n) => {
    const a = i * 0.66, way: V3 = [Math.sin(a), 0, Math.cos(a)], p = hip(a, 0.215 + (n % 2) * 0.003);
    return stood(at(group(...[1, 0].map(k => at(scale(0.068 - k * 0.01, 0.14, d, k + n), 0, -0.03 - k * 0.095, 0.004 - k * 0.006))), p[0] + way[0] * 0.02, p[1] - 0.02, p[2] + way[2] * 0.02), [-way[0] * 0.26, 1, -way[2] * 0.26], [way[0], 0.26, way[2]]);
  });

  const arms = SIDES.map(side => {
    // Scale over scale down its shoulder, a horn standing out of the top one.
    const pauldron = turned(at(group(
      ...[2, 1, 0].map(i => { const w = 0.122 - i * 0.015, out = mirrored([[0, 0.062], [w * 0.62, 0.056], [w, 0.014], [w * 0.82, -0.03], [w * 0.4, -0.052], [0, -0.092]]), b: Bend = { x: 0.085, y: 0.13 }; return turned(at(group(plate(out, 0.014, d.metal, { bend: b, colour: i % 2 ? 0xaebbdf : SILVER }), ...(i ? [] : [edge(out, 0.005, 0.009, d.metal, { bend: b })])), 0, 0.03 - i * 0.06, 0.016 - i * 0.011), -0.3 + i * 0.17); }),
      horn([[0, 0.05, 0.015], [side * 0.03, 0.11, 0.035], [side * 0.075, 0.17, 0.02]], [0.026, 0.018, 0.0006], d, { segments: 7, around: 7, seed: side }),
    ), side * 0.05, 0.02, 0.028), -0.1, side * 0.74, side * -0.16);
    const cuff = mirrored([[0, 0.085], [0.036, 0.055], [0.044, -0.03], [0, -0.09]]);
    const bracer = turned(at(group(plate(cuff, 0.015, d.metal, { bend: { x: 0.058 } }), at(star(0.026, d.metal, { thick: 0.006 }), 0, 0, 0.014)), side * 0.012, -0.3, 0.09), -0.72, side * 0.16);
    const arm = group(
      tube(d.coat, [[-side * 0.06, 0.02, 0], [side * 0.05, -0.16, -0.015], [side * 0.02, -0.32, 0.055], [0, -0.415, 0.125]], [0.085, 0.066, 0.052, 0.046], 14, 9),
      turned(at(dragonFoot(d, 0.052, { open: 0.8, thumb: -side }), 0, -0.44, 0.145), 1.0), bracer, pauldron,
    );
    arm.position.set(side * 0.275, 1.17, -0.005);
    arm.rotation.z = side * 0.24;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const spear = flameSpear(d);
  spear.position.set(0.0, -0.45, 0.185);
  spear.rotation.set(0.05, 0, 0.26);
  swordArm.add(spear);
  const guard = smokeShield(0.215, d);
  guard.position.set(0.04, -0.4, 0.25);
  guard.rotation.set(-0.04, 0.3, -0.24);
  shieldArm.add(guard);

  const head = dragonHead(3, d, { scale: 0.58, at: [0, 1.58, 0.06], calm: calmFor(3), horns: 0.62, tines: 2, fine: 0.8 }), skull = head.look.head;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  head.look.group.position.set(...UP);
  // 龍角盔: a brow of silver down its nose, scales back over its crown, its own horns through two collars.
  const curl: Bend = { x: 0.34, y: 0.5 }, mask = mirrored([[0, 0.15], [0.11, 0.12], [0.25, 0.135], [0.3, 0.075], [0.2, 0.03], [0.1, 0.0], [0.055, -0.08], [0, -0.17]]), brow = head.on([0, 0.19, 0.1], [0, 0.45, 1], 0.9, 0.014);
  skull.add(turned(at(group(
    plate(mask, 0.03, d.metal, { bend: curl, middle: [0, 0.05] }), edge(mask, 0.012, 0.016, d.metal, { bend: curl }),
    at(framed(mirrored([[0, 0.1], [0.06, 0.08], [0.15, 0.092], [0.13, 0.05], [0.05, 0.015], [0, -0.06]]), 0.012, d.metal, { bend: curl, wide: 0.006, seed: 7, colour: 0x2d46a4 }), 0, 0, 0.022),
    at(gemStar(0.1, d.metal, d.ember), 0, 0.035, 0.048),
  ), ...brow), -0.5));
  skull.add(...[0, 1, 2].flatMap(row => (row % 2 ? [-0.5, 0.5] : row ? [0] : [-1, 0, 1]).map((i, n) => { const way: V3 = [i * 0.52, 1, 0.42 - row * 0.5], p = head.on([0, 0.1, -0.1], way, 0.9, 0.012 + row * 0.002); return stood(at(scale(0.1, 0.17, d, row + n), ...p), [-i * 0.2, row * 0.4 - 0.4, -1].map(x => -x) as unknown as V3, way); })));
  SIDES.forEach((side, i) => skull.add(bandOn(d, [head.horns[i][0] + side * 0.03, head.horns[i][1] + 0.045, head.horns[i][2] - 0.03], [side * 0.36, 1, -0.5], 0.094, 0.05)));

  const wings = SIDES.map(side => { const one = dragonWing(d, side, 0.86, { seed: side + 4, raise: 0.08, rows: 7, cols: 5 }), pivot = group(one.group); pivot.position.set(side * 0.1, 1.2, -0.17); pivot.rotation.set(-0.1, side * 0.36, side * 0.1); return pivot; });
  const body = group(...trunk, ...neck, throat, ...mail, breast, belt, buckle, ...skirt);
  const front = group(legs, body, ...arms, head.face, ...wings);
  const tail = addTail(front, d.coat, 0.92, (t: number) => 0.092 * (1 - t) ** 0.8 + 0.014, [0, 0.66, -0.13], -2.4, -0.5, 0, { lean: -0.6, segments: 20, around: 10 });
  const tips = tipsOf(front, [tail], () => tailFan(d, 0.2, { wide: 0.6, fine: 3 }));
  finerSkin(front);
  formLife(front, {
    seed: 43, head, up: UP, down: DOWN, body, swordArm, shieldArm, weapon: spear, tails: [tail], tips,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.5, joy: 0.3 })),
    lights: [{ at: [0, 1.14, chestZ + 0.16], colour: 0xff9a3c, size: 0.3, base: 0.55 }, { parent: spear, at: [0, 1.05, 0.04], colour: 0xffa23c, size: 0.34, base: 0.5 }],
    more: smoking(head, 1),
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 盤天龍: risen on its coils behind her, its wings as wide as the sky, a mane of silk, a coal lit in its breast. */
function buildSkyDragon(): FormPiece {
  const d = dragonDress({ scale: 0.05, lit: 0.95, gilt: 1, metalScale: 0.012, metalLit: 1.05 });
  // Up from its tail at her right... its neck, its breast, down behind her, once round under her, and its tail up at her other side.
  const spine: V3[] = [[0, 1.06, 0.06], [0, 0.78, 0.02], [0, 0.4, 0], [0.06, 0.0, -0.06], [0.34, -0.36, -0.2], [0.82, -0.6, -0.26], [1.02, -0.98, -0.14], [0.66, -1.28, 0.06], [0.0, -1.34, 0.14], [-0.66, -1.24, 0.1], [-1.14, -0.9, -0.02], [-1.34, -0.42, -0.12], [-1.28, 0.02, -0.16]];
  const radii = [0.2, 0.215, 0.33, 0.35, 0.31, 0.275, 0.245, 0.225, 0.2, 0.172, 0.14, 0.105, 0.066];
  const coil = tube(d.coat, spine, radii, 84, 14), path = new THREE.CatmullRomCurve3(spine.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const girth = (t: number) => { const s = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(s)), f = s - i; return radii[i] + (radii[i + 1] - radii[i]) * ((1 - Math.cos(Math.PI * f)) / 2); };
  const flesh = [coil, ball(d.coat, [0, 0.36, 0.06], [0.36, 0.34, 0.3]), ...SIDES.map(side => ball(d.coat, [side * 0.33, 0.48, 0], [0.19, 0.2, 0.19]))];
  const on = surfaceOf(flesh);
  const belly = bellyPlates(d, surfaceOf([coil, flesh[1]]), [[[0, 1.0, 0.05], [0, -0.1, 1]], [[0, 0.76, 0.02], [0, 0, 1]], [[0, 0.42, 0.02], [0, 0.06, 1]], [[0.03, 0.1, -0.03], [0.02, -0.02, 1]], [[0.2, -0.2, -0.12], [-0.12, -0.14, 1]], [[0.5, -0.46, -0.22], [-0.3, -0.3, 1]]], 15, { wide: t => 0.74 + Math.sin(t * Math.PI) * 0.1, far: 0.62, lift: 0.014, cols: 8 });
  // Fins down its back, where it goes round: out, away from the middle of it.
  const p = new THREE.Vector3(), along = new THREE.Vector3(), out = new THREE.Vector3(), centre = new THREE.Vector3(-0.1, -0.62, 0.3);
  const place = (t: number) => { path.getPoint(t, p); path.getTangent(t, along); out.copy(p).sub(centre).setZ(-0.1); out.addScaledVector(along, -along.dot(out)).normalize(); return { p: p.clone(), along: along.clone(), out: out.clone(), r: girth(t) }; };
  const fins = Array.from({ length: 15 }, (_, i) => {
    const t = 0.36 + (i / 14) * 0.62, { p: q, along: a, out: o, r } = place(t), h = 0.12 + r * 0.6, w = new THREE.Vector3().crossVectors(a, o);
    return stood(at(spur(h, h * 0.95, d, { thick: 0.022 }), q.x + o.x * r * 0.86, q.y + o.y * r * 0.86, q.z + o.z * r * 0.86), [o.x + a.x * 0.6, o.y + a.y * 0.6, o.z + a.z * 0.6], [w.x, w.y, w.z]);
  });
  // Its hind legs, small, holding the coil it stands on.
  const hind = ([[0.46, 1], [0.7, -1]] as const).map(([t, way]) => {
    const { p: q, out: o, r } = place(t), x = q.x - o.x * r * 0.2, y = q.y - o.y * r * 0.2, z = q.z + r * 0.8;
    return group(tube(d.coat, [[x, y, z - r * 0.4], [x + way * 0.16, y + 0.05, z + 0.06], [x + way * 0.24, y - 0.12, z + 0.1], [x + way * 0.23, y - 0.24, z + 0.14]], [0.13, 0.1, 0.066, 0.06], 12, 9), turned(at(dragonFoot(d, 0.1, { open: 1.15 }), x + way * 0.23, y - 0.28, z + 0.18), 0.35, way * 0.3));
  });

  const arms = SIDES.map(side => {
    const arm = group(
      tube(d.coat, [[0, 0, 0], [side * 0.27, -0.16, -0.02], [side * 0.43, -0.2, 0.12], [side * 0.5, -0.02, 0.3]], [0.17, 0.118, 0.088, 0.074], 16, 10),
      turned(at(dragonFoot(d, 0.105, { open: 1.2, thumb: -side }), side * 0.51, 0.04, 0.35), -0.55, side * 0.2, side * -0.12),
      turned(at(spur(0.2, 0.11, d, { thick: 0.022 }), side * 0.4, -0.22, 0.02), -1.2, 0, side * -1.3),
      stood(at(cast(collar(0.083, 0.05, d.metal, 10).geometry, d.metal), side * 0.478, -0.08, 0.235), [side * 0.2, 0.55, 0.6], [0, 1, -0.4]),
    );
    arm.position.set(side * 0.36, 0.46, 0.04);
    return arm;
  });
  const wings = SIDES.map(side => { const one = dragonWing(d, side, 1.42, { seed: side + 6, rows: 9, cols: 5, raise: 0.1, thick: 0.024 }), pivot = group(one.group, at(gemStar(0.1, d.metal, d.ember), one.wrist[0], one.wrist[1], one.wrist[2] + 0.06)); pivot.position.set(side * 0.2, 0.56, -0.16); pivot.rotation.set(-0.08, side * 0.2, side * 0.14); return pivot; });

  // 心火: a coal in a star of silver at its breast, silver scales hung round it.
  const core = on([0, 0.42, 0.02], [0, 0.02, 1], 1), bend: Bend = { x: 0.44, y: 0.6 };
  const heart = at(group(
    edge(round(0.135, 26), 0.018, 0.026, d.metal, { bend, ridge: true }), at(star(0.27, d.metal, { points: 8, thin: 0.16, short: 0.62, thick: 0.03 }), 0, 0, 0.012),
    at(silvered(d)(setGem(0.082, d.ember, d.metal, { sides: 12, claws: 0 })), 0, 0, 0.036),
  ), core[0], core[1], core[2] + 0.03);
  const necklace = [-3, 3, -2, 2, -1, 1, 0].map((i, n) => { const a = i * 0.34, q = on([0, 0.74 + (1 - Math.cos(a)) * 0.08, 0.02], [Math.sin(a), 0, Math.cos(a)], 0.9, 0.022); return stood(at(scale(0.072, 0.15 - Math.abs(i) * 0.008, d, n), q[0], q[1], q[2] + n * 0.002), [Math.sin(a) * -0.3, 1, 0], [Math.sin(a), 0.1, Math.cos(a)]); });

  const head = dragonHead(4, d, { scale: 0.9, at: [0, 1.16, 0.2], calm: calmFor(4), horns: 0.82, tines: 3, whiskers: 0.95, fine: 0.75 }), skull = head.look.head;
  head.face.rotation.y = 0.16;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  head.look.group.position.set(...UP);
  // Its mane, from behind its ears down its neck; a beard under its chin.
  const mane = flameMane(d, [-0.5, 0.5, -0.95, 0.95, -1.35, 1.35, -1.75, 1.75, -2.15, 2.15, -2.5, 2.5].map((a, i) => [[Math.sin(a) * 0.26, 0.06 + Math.cos(a) * 0.24, -0.16 - (i % 4) * 0.02] as V3, [Math.sin(a), Math.cos(a) * 0.8 - 0.12, -0.16] as V3, 0.66 + [0.04, 0.04, 0.18, 0.18][i % 4]] as const), { wide: 0.33, seed: 3 });
  const beard = flameMane(d, [-1, 1, 0].map(i => [[i * 0.07, -0.24, 0.36] as V3, [i * 0.16, -1, 0.06] as V3, i ? 0.24 : 0.34] as const), { wide: 0.36, seed: 9 });
  skull.add(...mane, ...beard);
  const brow = head.on([0, 0.18, 0.1], [0, 0.5, 1], 0.9, 0.014), curl: Bend = { x: 0.36, y: 0.5 }, band = mirrored([[0, 0.1], [0.1, 0.075], [0.22, 0.1], [0.27, 0.05], [0.16, 0.0], [0.07, -0.035], [0, -0.14]]);
  skull.add(turned(at(group(plate(band, 0.03, d.metal, { bend: curl }), edge(band, 0.012, 0.016, d.metal, { bend: curl }), at(gemStar(0.13, d.metal, d.ember), 0, 0.01, 0.036)), ...brow), -0.5));
  SIDES.forEach((side, i) => skull.add(bandOn(d, [head.horns[i][0] + side * 0.04, head.horns[i][1] + 0.06, head.horns[i][2] - 0.04], [side * 0.36, 1, -0.5], 0.12, 0.05), bandOn(d, [head.horns[i][0] + side * 0.085, head.horns[i][1] + 0.19, head.horns[i][2] - 0.1], [side * 0.5, 1, -0.6], 0.108, 0.03)));
  const nape = fan([[[0, 0.26, 0.02], [0, 0.36, -0.3], [0, 0.5, -0.5]], [[0, 0.0, -0.1], [0, 0.06, -0.4], [0, 0.1, -0.62]]], d, { out: [1, 0, 0], r: 0.016 });
  skull.add(nape);

  // The end of its tail, spread at her side.
  const end = place(1), tip = stood(at(tailFan(d, 0.52, { wide: 0.66, fine: 4 }), end.p.x, end.p.y - 0.03, end.p.z), [end.along.x + 0.1, end.along.y, 0], [0.1, 0, 1]), tail = group(tip);
  const body = group(...flesh, belly, ...fins, heart, ...necklace), front = group(body, ...hind, tail, ...arms, ...wings, head.face);
  finerSkin(front);
  asLimb("hand", arms[1], { up: [-0.75, -0.35, 0], root: "own" });
  asLimb("far", arms[0], { up: [-0.75, 0.35, 0], root: "own" });
  formLife(front, {
    seed: 47, head, up: UP, down: DOWN, tilt: 0.15, body,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.45, joy: 0.28 })),
    lights: [{ at: [core[0], core[1], core[2] + 0.22], colour: 0xff9a3c, size: 0.7, base: 0.8 }],
    more: piece => {
      const smoke = smoking(head, 1.15)(piece);
      return f => {
        smoke(f);
        piece.turn(front, 0, 0, Math.sin(f.c * 0.25) * 0.015);
        arms.forEach((arm, i) => piece.turn(arm, Math.sin(f.t * 0.8 + i) * 0.04 - f.joy * 0.1, 0, (i ? 1 : -1) * f.joy * 0.12));
        mane.forEach((one, i) => piece.turn(one, 0, 0, Math.sin(f.t * 0.9 + i * 0.7) * 0.05));
      };
    },
  });
  return behindForm(front, 1.9);
}

export const DRAGON_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildRingDragon, 3: buildKnight, 4: buildSkyDragon };
