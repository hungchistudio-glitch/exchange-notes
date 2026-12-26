import * as THREE from "three";

import { jumpRing } from "../station33Outfit";
import { group, mesh } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { Tendril } from "../souls/creatures";
import { ball, tube, type V3 } from "../souls/foxShape";
import { beads, sheet } from "../souls/insectShape";
import { AURORA, bell, BODY, PALE, dewdrop, dressOf, hanging, heart, jellyHead, onBell, skirt, VIOLET, type Bell, type Dress } from "../souls/jellyShape";
import { ice, softArm, stood, surfaceOf, veil } from "../souls/seaShape";
import { calmFor } from "./eyes";
import { energy, type FormPiece } from "./crystal";
import { collar, cutStone, growthCut, inlay, mirrored, rim, setGem } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The jellyfish's forms (Chi, 2026-12-12): 極光術士 → 極光聖堂.
   It floats and keeps quiet, and its light grows into an aurora.

     0 寶寶   hanging from her earring (companions.ts)
     1 少年   光邊水母: not a bell yet but a star of eight arms, as a young
              one is, a light at each point, its first face in the middle
     2 成年   浮空水母: floating over her ring, a face under its bell, its arms
              and its threads hanging down over the front of it
     3 完全體 極光術士: beside her, a robe of clear skirts one over the other,
              its bell a helm of glass, a whip of light, a shield of ice
     4 究極體 極光聖堂: behind her, a great bell over it for a dome, its heart
              the rose window, curtains of aurora hung from its rim

   Made finer (Chi, 2026-12-15: 透明鐘罩頭盔、水晶盾): souls/jellyShape.ts is
   its shape and what it is of. Its armour is bells of glass and ice in pale
   silver: no plate of metal on it anywhere.
   ========================================================= */

const SIDES = [-1, 1] as const;
const DARK = 0x6f8df0;
/** Aurora, from where it hangs to its foot. */
const CURTAIN = [0x8a62ff, 0x3fb0ff, AURORA] as const;
type Turns = { size(part: THREE.Object3D, x: number, y?: number, z?: number): void };

/** How far its bell is squeezed at `t`: shut quickly, open again at leisure. */
const beat = (t: number, rate: number) => { const k = (t * rate) % 1; return k < 0.26 ? Math.sin((k / 0.26) * Math.PI * 0.5) ** 2 : Math.cos(Math.min(1, (k - 0.26) / 0.6) * Math.PI * 0.5) ** 2; };
const squeezes = (piece: Turns, part: THREE.Object3D, by: number) => (k: number) => piece.size(part, 1 - k * by, 1 + k * by * 0.9, 1 - k * by);

/** A line of silver round a bell, `t` down it. */
function band(o: Bell, t: number, r: number, d: Dress, sides = 44) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => new THREE.Vector3(...onBell(o, t, (i / 24) * 2 - 1))), true), sides, r, 4, true);
  g.deleteAttribute("uv");
  return mesh(g, d.metal);
}
/** Ribs of silver down a bell, from `from` of it to `to`. */
const ribs = (o: Bell, n: number, r: number, d: Dress, from: number, to: number) => Array.from({ length: n }, (_, i) => {
  const v = ((i + 0.5) / n) * 2 - 1, g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(t => new THREE.Vector3(...onBell(o, from + (to - from) * t, v)))), 9, r, 3);
  g.deleteAttribute("uv");
  return mesh(g, d.metal);
});
/** Round the rim of a bell, one thing at every `n`th of it. */
const round = (o: Bell, n: number, one: (i: number) => THREE.Object3D, t = 0.99, from = 0) => Array.from({ length: n }, (_, i) => { const thing = one(i); thing.position.set(...onBell(o, t, ((i + from) / n) * 2 - 1)); return thing; });

/** A tall crystal on a bell's crown, smaller ones round its foot, out of a cup of silver. */
function finial(h: number, d: Dress) {
  return group(
    at(collar(h * 0.2, h * 0.12, d.metal, 10), 0, h * 0.02, 0),
    mesh(growthCut(h * 0.13, h, 2), d.crystal),
    ...[0, 1, 2, 3, 4].map(i => { const a = (i / 5) * Math.PI * 2 + 0.3; return turned(at(mesh(growthCut(h * 0.085, h * (0.46 + 0.12 * Math.sin(i * 2.1)), i), d.crystal), Math.sin(a) * h * 0.11, 0, Math.cos(a) * h * 0.11), Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55); }),
  );
}

// ------------------------------------------------------------- 1 少年

/** What a jellyfish is before it is a bell: a star of `n` arms, a light in the point of each, its crown up and its arms in the plane of y = 0. */
function starBell(r: number, n: number, material: THREE.Material, seed = 0) {
  const on = (t: number, v: number): V3 => {
    const way = v * Math.PI, point = Math.abs(Math.cos(way * n * 0.5)), cut = Math.min(1, Math.max(0, (t - 0.3) / 0.7)), far = r * t * (1 - 0.52 * cut * (1 - point ** 0.9));
    return [Math.sin(way) * far, r * (0.2 * (1 - t ** 1.7) - 0.13 * cut ** 2 * point), Math.cos(way) * far];
  };
  return { on, mesh: mesh(sheet({ rows: 14, cols: n * 8, picture: 1, seed, colour: 0xffffff, closed: true, out: [0, 0.2, 1], at: on }), material) };
}

/* 光邊水母 (made again, Chi, 2026-12-25: 不應該有相似的進化): a jellyfish newly come away is no bell yet. It is a star, an
   ephyra, eight arms with a light at the point of each; and for the first time it has a face, in the middle of them. */
function buildYoung(): FormPiece {
  const d = dressOf({ lit: 0.94, clear: 0.6 }), S = 0.245, HEAD: V3 = [0, -0.395, 0.05], R = 0.3;
  const face = jellyHead(1, d, { scale: S, at: HEAD, calm: calmFor(1) });
  // (Its bell is the star behind it, which does not turn with its face: it hangs by it.)
  face.bell.removeFromParent();
  const UP = [0, 0.02, 0.02] as const, DOWN = [0, -0.05, 0.04] as const;
  face.look.group.position.set(...UP);
  const outer = starBell(R, 8, d.bell, 1), inner = starBell(R * 0.72, 8, d.lining, 2);
  inner.mesh.rotation.y = Math.PI / 8;
  inner.mesh.position.y = -0.03;
  outer.mesh.renderOrder = inner.mesh.renderOrder = 2;
  const lamps = Array.from({ length: 8 }, (_, i) => at(mesh(shapes.sphere(0.0125, 10, 8), d.lamp), ...outer.on(0.985, (i / 8) * 2 - 1)));
  const veins = Array.from({ length: 8 }, (_, i) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0.3, 0.5, 0.7, 0.88, 0.97].map(t => new THREE.Vector3(...outer.on(t, (i / 8) * 2 - 1)))), 8, 0.0034, 4); g.deleteAttribute("uv"); return mesh(g, d.heart); });
  const star = group(outer.mesh, inner.mesh, ...lamps, ...veins);
  star.position.set(HEAD[0], HEAD[1] + 0.012, HEAD[2] - 0.05);
  star.rotation.x = -1.4;
  // From under its chin, all it has yet: a frill, four short arms, threads as long as itself.
  const ruff = at(skirt({ top: 0.045, waist: 0.035, r: 0.085, lobes: 9, pleat: 0.09, deep: 0.16, rows: 6 }, d.lining), 0, HEAD[1] - 0.15, 0.06);
  const below = hanging(d, 0.066, 0.36, { threads: 8, arms: 4, wide: 0.07, fine: 1, seed: 2 });
  below.all.position.set(0, HEAD[1] - 0.12, 0.05);
  const body = tube(d.flesh(BODY), [[0, HEAD[1] - 0.06, 0.05], [0, HEAD[1] - 0.105, 0.05], [0, HEAD[1] - 0.15, 0.055]], [0.056, 0.042, 0.03], 6, 9);
  const top = HEAD[1] + 0.012 + R * 0.98, pin = turned(at(setGem(0.02, d.crystal, d.metal, { sides: 8, claws: 5 }), 0, top + 0.012, 0.045), 0);
  const swim = group(star, face.face, ruff, body, below.all, pin, mesh(shapes.cylinder(0.004, 0.004, Math.abs(top) - 0.03, 6), d.metal, 0, (top - 0.03) / 2 + 0.005, 0.03));
  swim.rotation.z = 0.16;
  const front = group(jumpRing(0.028, 0.009, d.metal), swim);
  finerSkin(swim);
  formLife(front, {
    seed: 110, head: face, up: UP, down: DOWN, tilt: 0.12, snore: [0.3, -0.2, 0.2],
    lights: [{ parent: star, at: [0, 0.03, 0], colour: VIOLET, size: 0.5, base: 0.42 }],
    more: piece => {
      const skirts = squeezes(piece, ruff, -0.16);
      return f => {
        // All eight arms clap forward at once, and open slowly: how it swims.
        const k = beat(f.t, 0.42 + f.joy * 0.6);
        piece.size(star, 1 - k * 0.05, 1 + k * 0.9, 1 - k * 0.05);
        skirts(k); below.wave(f.t, f.joy, k);
        piece.turn(swim, 0, Math.sin(f.c * 0.5) * 0.14, k * 0.05 + Math.sin(f.t * 0.7) * 0.09 + f.joy * 0.2);
      };
    },
  });
  delete face.look.head.userData.closeLook;
  front.scale.setScalar(1.24);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 浮空水母: floating over her ring, a face under its bell, what hangs from it let down over the front of the ring. */
function buildFloater(): FormPiece {
  const d = dressOf({ lit: 0.9 }), shape: Bell = { r: 0.68, tall: 0.62, flare: 0.16, deep: 0.11, lobes: 18 };
  const face = jellyHead(2, d, { scale: 0.46, at: [0, 0.5, 0.12], calm: calmFor(2), bell: shape });
  const UP = [0, 0.03, 0.02] as const, DOWN = [0, -0.02, 0.04] as const;
  face.look.group.position.set(...UP);
  face.bell.add(band(shape, 0.86, 0.008, d), ...round(shape, 9, () => dewdrop(0.034, d.glass), 0.985, 0.5), turned(at(setGem(0.07, d.crystal, d.metal, { sides: 10, claws: 6 }), 0, shape.tall + 0.02, 0), -Math.PI / 2));
  // A ruff under its chin, and what hangs from it.
  const ruff = at(skirt({ top: 0.1, waist: 0.07, r: 0.2, lobes: 11, pleat: 0.07, deep: 0.14, rows: 7 }, d.lining), 0, 0.24, 0.12);
  const below = hanging(d, 0.17, 0.78, { threads: 11, arms: 5, span: Math.PI * 1.1, wide: 0.13 });
  // Down over the front of her ring, never through it.
  below.all.position.set(0, 0.3, 0.2);
  below.all.rotation.x = -0.3;
  const body = group(
    tube(d.flesh(BODY), [[0, 0.42, 0.11], [0, 0.32, 0.12], [0, 0.24, 0.14]], [0.11, 0.075, 0.05], 8, 10),
    beads([[-0.09, 0.335, 0.14], [-0.055, 0.3, 0.2], [0, 0.288, 0.218], [0.055, 0.3, 0.2], [0.09, 0.335, 0.14]], 0.0115, 11, d.pearl),
    turned(at(setGem(0.026, d.crystal, d.metal, { sides: 8, claws: 5 }), 0, 0.27, 0.226), 0.2),
  );
  const jelly = group(face.face, ruff, body, below.all);
  const front = group(jelly);
  finerSkin(front);
  formLife(front, {
    seed: 111, head: face, up: UP, down: DOWN, tilt: 0.1,
    float: [{ part: jelly, amp: 0.035, speed: 0.6 }],
    lights: [{ parent: face.bell, at: [0, 0.42, 0.1], colour: VIOLET, size: 0.6, base: 0.5 }],
    more: piece => {
      const pulse = squeezes(piece, face.bell, 0.1), skirts = squeezes(piece, ruff, -0.12);
      return f => { const k = beat(f.t, 0.34 + f.joy * 0.4); pulse(k); skirts(k); below.wave(f.t, f.joy, k); };
    },
  });
  return ringForm(front, 112, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/** A shield of ice, its face to +Z: six petals round a clover of light, silver at their edges, crystals grown between them. */
function iceShield(r: number, d: Dress) {
  const petal = mirrored([[0, r * 1.0], [r * 0.17, r * 0.86], [r * 0.27, r * 0.6], [r * 0.2, r * 0.36], [r * 0.08, r * 0.2]]), bend = { x: r * 2, y: r * 2.2 };
  return group(
    ...Array.from({ length: 6 }, (_, i) => turned(group(
      mesh(cutStone(petal, r * 0.09, { bend, cuts: [[0.8, 0.7], [0.46, 1]], middle: [0, r * 0.6] }), i % 2 ? d.crystal : d.glass),
      mesh(rim(petal, r * 0.03, r * 0.06, bend, true), d.metal),
      mesh(inlay([[0, r * 0.28], [0, r * 0.56], [0, r * 0.88]], r * 0.02, r * 0.03, { bend, lift: r * 0.085, steps: 4 }), d.metal),
    ), 0, 0, (i / 6) * Math.PI * 2)),
    ...Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * Math.PI * 2; return turned(at(mesh(growthCut(r * 0.065, r * 0.42, i + 3), d.crystal), -Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.5, -r * 0.03), 0, 0, a); }),
    at(setGem(r * 0.2, d.crystal, d.metal, { sides: 12, claws: 6 }), 0, 0, r * 0.07),
    at(turned(heart(r * 0.46, d.heart, 0.45), Math.PI / 2), 0, 0, r * 0.1),
    turned(mesh(shapes.cylinder(0.01, 0.01, r * 1.3, 6), d.metal, 0, 0, -0.03), 0, 0, 0.3),
  );
}

/** A grip of ice and silver with a lash of light out of it, up +Y, held at the origin. */
function lightWhip(d: Dress) {
  const lash = new Tendril(energy(AURORA, 1.5), 1.05, t => 0.016 * (1 - t * 0.72) * (1 + 0.25 * Math.sin(t * 60) ** 2), 26, 6);
  lash.pose(0.9, 0.12, 0);
  // Out and away from its face.
  const root = turned(at(group(lash.mesh), 0, 0.12, 0), 0, Math.PI, 0);
  return { lash, object: group(
    mesh(shapes.cylinder(0.0135, 0.0155, 0.24, 8), d.glass), ...[-0.1, 0.0, 0.1].map((y, i) => at(collar(i === 2 ? 0.026 : 0.019, 0.026, d.metal, 8), 0, y, 0)),
    ...SIDES.flatMap(side => [0, Math.PI].map(y => turned(at(mesh(inlay([[side * 0.012, 0], [side * 0.062, 0.02], [side * 0.07, 0.08], [side * 0.034, 0.112]], 0.011, 0.013, { steps: 8 }), d.metal), 0, 0.095, 0), 0, y))),
    at(turned(mesh(growthCut(0.017, 0.09, 2), d.crystal), Math.PI), 0, -0.12, 0), root,
  ) };
}

/* 極光術士: beside her in a robe of clear skirts, its bell a helm of glass, a whip of light, a shield of ice. */
function buildAuroraMage(): FormPiece {
  const d = dressOf({ lit: 0.95, scale: 0.036 }), main = d.flesh(BODY), pale = d.flesh(PALE);
  const trunk = [
    tube(main, [[0, 0.5, 0], [0, 0.72, 0], [0, 0.9, 0.0], [0, 1.08, 0.005], [0, 1.2, 0]], [0.1, 0.15, 0.158, 0.165, 0.12], 14, 10),
    ball(pale, [0, 0.98, 0.05], [0.12, 0.17, 0.115]),
    ball(main, [0, 1.08, 0], [0.18, 0.125, 0.14]),
    ...SIDES.map(side => ball(main, [side * 0.165, 1.16, 0], [0.07, 0.07, 0.068])),
    tube(main, [[0, 1.16, 0], [0, 1.26, 0.005], [0, 1.38, 0.02]], [0.12, 0.1, 0.13], 7, 8),
  ];
  // Its robe: skirts of jelly, the longest within, each with its own lights at its hem.
  const robe = [
    at(skirt({ top: 0.83, waist: 0.15, r: 0.43, lobes: 14, pleat: 0.07, deep: 0.1, seed: 1, rows: 9, cols: 42 }, d.bell), 0, 0.06, 0),
    at(skirt({ top: 0.56, waist: 0.158, r: 0.365, lobes: 13, pleat: 0.06, deep: 0.12, seed: 2, rows: 7, cols: 39 }, d.lining), 0, 0.33, 0),
    at(skirt({ top: 0.3, waist: 0.163, r: 0.285, lobes: 12, pleat: 0.05, deep: 0.14, seed: 3, rows: 6, cols: 36 }, d.bell), 0, 0.585, 0),
  ];
  const below = hanging(d, 0.16, 0.72, { threads: 8, arms: 5, wide: 0.13, fine: 0.8 });
  below.all.position.set(0, 0.74, 0);
  const on = surfaceOf(trunk);
  const brooch = group(setGem(0.046, d.crystal, d.metal, { sides: 10, claws: 6 }), ...SIDES.flatMap(side => [[0.1, 0.04, 0.13, 0.12], [0.085, -0.035, 0.1, -0.1]].map(([x, y, u, v]) => mesh(inlay([[side * 0.035, y * 0.5], [side * x, y], [side * u, (y + v) / 2], [side * (u - 0.03), v * 0.9]], 0.0085, 0.011, { steps: 8 }), d.metal))));
  brooch.position.set(...on([0, 1.04, 0], [0, 0, 1], 0.6, 0.02));
  // Petals of ice under its throat, a string of pearls over them, a girdle of silver and drops of glass.
  const leaf = mirrored([[0, 0], [0.03, -0.03], [0.034, -0.085], [0, -0.15]]);
  const petals = [-1.15, 1.15, -0.6, 0.6].map(a => {
    const way: V3 = [Math.sin(a), 0.1, Math.cos(a)], p = on([0, 1.205, 0], way, 0.6, 0.012);
    return stood(at(group(mesh(cutStone(leaf, 0.013, { bend: { x: 0.09 }, middle: [0, -0.07] }), d.crystal), mesh(rim(leaf, 0.005, 0.011, { x: 0.09 }, true), d.metal)), ...p), [-Math.sin(a) * 0.6, 1, -Math.cos(a) * 0.3], way);
  });
  const ring = (y: number, r: number, n = 9) => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r] as V3; });
  const girdle = [beads(ring(0.895, 0.168), 0.015, 16, d.pearl), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * 2.6; return at(dewdrop(0.017 - Math.abs(i - 3) * 0.0015, d.glass), Math.sin(a) * 0.178, 0.888, Math.cos(a) * 0.178); })];
  // A ruff of jelly round its neck, under its chin.
  const ruff = at(skirt({ top: 0.1, waist: 0.1, r: 0.235, lobes: 12, pleat: 0.07, deep: 0.16, rows: 5, cols: 36, seed: 6 }, d.lining), 0, 1.185, 0.01);
  const necklace = beads(ring(1.27, 0.115, 5).slice(0, 5), 0.014, 11, d.pearl);
  const body = group(...trunk, brooch, ...petals, ...girdle, necklace, ruff);
  const arms = SIDES.map(side => {
    // A small bell for each shoulder, another for its cuff.
    const cap: Bell = { r: 0.12, tall: 0.1, lobes: 10, flare: 0.14, deep: 0.16, rows: 6, cols: 24, seed: side + 4 };
    const shoulder = turned(at(group(bell(cap, d.bell), band(cap, 0.8, 0.0035, d, 18), turned(at(setGem(0.021, d.crystal, d.metal, { sides: 8, claws: 5 }), 0, 0.1, 0), -Math.PI / 2)), side * 0.012, 0.0, 0), 0, 0, side * -0.42);
    const cuff = at(turned(skirt({ top: 0.15, waist: 0.042, r: 0.098, lobes: 8, pleat: 0.07, deep: 0.2, rows: 5, cols: 24, seed: side + 10 }, d.bell), -0.75, 0, side * 0.1), side * 0.018, -0.375, 0.085);
    const arm = group(...softArm(main, pale, side, [0.056, 0.045, 0.038, 0.034]), shoulder, cuff, at(turned(collar(0.043, 0.018, d.metal, 9), -0.6, 0, 0), side * 0.04, -0.262, 0.0));
    arm.position.set(side * 0.205, 1.165, 0);
    arm.rotation.z = side * 0.32;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const { object: whip, lash } = lightWhip(d);
  whip.position.set(0, -0.435, 0.152);
  whip.rotation.set(0.1, 0, 0.3);
  swordArm.add(whip);
  const shield = iceShield(0.24, d);
  shield.position.set(0.03, -0.4, 0.21);
  shield.rotation.set(-0.06, 0.28, -0.32);
  shieldArm.add(shield);

  const shape: Bell = { r: 0.7, tall: 0.66, flare: 0.14, deep: 0.1, lobes: 18, rows: 9, cols: 54 };
  const face = jellyHead(3, d, { scale: 0.64, at: [0, 1.5, 0.045], calm: calmFor(3), bell: shape, tilt: -0.16 });
  face.face.rotation.y = 0.16;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // Its helm: four ribs of silver over the glass to a tall crystal, a band, a stone over its brow.
  face.bell.add(
    band(shape, 0.84, 0.011, d), at(finial(0.3, d), 0, shape.tall - 0.02, 0),
    ...ribs(shape, 6, 0.0085, d, 0.05, 0.84),
    ...round(shape, 12, () => mesh(shapes.sphere(0.02, 6, 4), d.lamp), 0.985, 0.5),
    ...[-2, -1, 0, 1, 2].map(i => { const v = i * 0.075, p = onBell(shape, 0.8, v); return stood(at(setGem(i ? 0.03 : 0.052, d.crystal, d.metal, { sides: i ? 6 : 10, claws: i ? 0 : 5 }), ...p), [0, 1, 0], [Math.sin(v * Math.PI), 0.3, Math.cos(v * Math.PI)]); }),
  );
  const front = group(...robe, below.all, body, ...arms, face.face);
  finerSkin(front);
  formLife(front, {
    seed: 113, head: face, up: UP, down: DOWN, swordArm, shieldArm, weapon: whip, whip: lash,
    lights: [{ at: [0, 1.1, 0.26], colour: VIOLET, size: 0.3, base: 0.6 }, { parent: face.bell, at: [0, 0.46, 0.1], colour: 0xffa8e0, size: 0.6, base: 0.4 }, { parent: shield, at: [0, 0, 0.12], colour: 0xd8d0ff, size: 0.4, base: 0.4 }],
    more: piece => {
      const pulse = squeezes(piece, face.bell, 0.06), tiers = robe.map((one, i) => squeezes(piece, one, -0.05 - i * 0.015));
      return f => { const k = beat(f.t, 0.3 + f.joy * 0.4); pulse(k); tiers.forEach((tier, i) => tier(beat(f.t - 0.12 * (3 - i), 0.3 + f.joy * 0.4))); below.wave(f.t, f.joy, k); };
    },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 極光聖堂: behind her under the dome of its own great bell, its heart a rose window, aurora hung from its rim. */
function buildAuroraSanctum(): FormPiece {
  const d = dressOf({ lit: 1.05, clear: 0.46, scale: 0.05 }), main = d.flesh(BODY), low = d.flesh(DARK);
  const trunk = [
    ball(main, [0, 0.22, 0.05], [0.27, 0.27, 0.22]),
    ...SIDES.map(side => ball(main, [side * 0.2, 0.36, 0.03], [0.13, 0.12, 0.12])),
    tube(main, [[0, 0.3, 0.05], [0, 0.48, 0.06], [0, 0.64, 0.1], [0, 0.84, 0.2]], [0.24, 0.2, 0.165, 0.17], 12, 12),
    tube(low, [[0, 0.14, 0.04], [0, -0.14, 0.0], [0, -0.42, 0.04], [0, -0.66, 0.0]], [0.22, 0.2, 0.13, 0.04], 12, 12),
  ];
  const on = surfaceOf(trunk);
  // Skirts of jelly from its breast down, and out from under them its arms.
  const robe = [
    at(skirt({ top: 0.74, waist: 0.2, r: 0.66, lobes: 16, pleat: 0.06, deep: 0.1, seed: 1, rows: 8, cols: 48 }, d.bell), 0, -0.66, 0.02),
    at(skirt({ top: 0.46, waist: 0.21, r: 0.5, lobes: 13, pleat: 0.06, deep: 0.12, seed: 2, rows: 6, cols: 39 }, d.lining), 0, -0.34, 0.03),
  ];
  // Ruffs of it, one over another, from its shoulders up to its chin.
  const ruffs = [
    at(skirt({ top: 0.2, waist: 0.17, r: 0.42, lobes: 13, pleat: 0.06, deep: 0.12, seed: 5, rows: 6, cols: 39 }, d.bell), 0, 0.42, 0.05),
    at(turned(skirt({ top: 0.17, waist: 0.15, r: 0.31, lobes: 11, pleat: 0.07, deep: 0.14, seed: 6, rows: 5, cols: 33 }, d.lining), 0.12), 0, 0.575, 0.09),
  ];
  const below = hanging(d, 0.4, 0.86, { threads: 7, arms: 6, wide: 0.26, fine: 0.8 });
  below.all.position.set(0, -0.2, 0.02);
  // The dome: its bell grown over all of it, tipped back so that one looks up into it.
  const shape: Bell = { r: 1.18, tall: 0.98, lobes: 24, flare: 0.08, deep: 0.07, rows: 9, cols: 72 }, TILT = -0.42, AT: V3 = [0, 0.82, -0.3];
  const inner: Bell = { r: 1.0, tall: 0.86, lobes: 24, flare: 0, deep: 0.04, plain: true, rows: 7, cols: 32 };
  // The rose window: its heart in a wheel of silver, a petal of glass in each of the spaces.
  const pane = mirrored([[0, 0.9], [0.1, 0.86], [0.17, 0.75], [0.155, 0.65], [0.11, 0.56], [0, 0.53]]), rosy = ice(0xffa6dc, 0xc02c8c, { lit: 1.05, frost: 0.12 }), panes = [d.crystal, d.glass, rosy];
  const wheel = (r: number, thick: number) => { const g = shapes.torus(r, thick, 4, 40); g.deleteAttribute("uv"); return mesh(g, d.metal); };
  const rose = at(group(
    wheel(0.51, 0.013), wheel(0.92, 0.018),
    ...Array.from({ length: 12 }, (_, i) => turned(group(
      mesh(cutStone(pane, 0.026, { middle: [0, 0.71], cuts: [[0.82, 1]] }), panes[i % 3]),
      mesh(inlay([[0.135, 0.5], [0.178, 0.66], [0.216, 0.81], [0.24, 0.89]], 0.013, 0.02, { steps: 4 }), d.metal),
    ), 0, 0, (i / 12) * Math.PI * 2)),
  ), 0, 1.06, -0.12);
  const dome = group(bell(shape, d.bell), bell(inner, d.lining), ...ribs(shape, 8, 0.0125, d, 0.24, 0.88), band(shape, 0.88, 0.016, d, 48), at(finial(0.34, d), 0, shape.tall - 0.02, 0),
    ...round(shape, 16, i => (i % 2 ? dewdrop(0.036, d.glass) : mesh(shapes.sphere(0.026, 6, 4), d.lamp)), 0.985, 0.5));
  dome.children.slice(0, 2).forEach(one => { one.renderOrder = 2; });
  dome.position.set(...AT);
  dome.rotation.x = TILT;
  // Curtains of aurora from its rim, round its sides and its back: none before its face.
  const hung = (v: number): V3 => { const [x, y, z] = onBell(shape, 0.95, v); return [x + AT[0], y * Math.cos(TILT) - z * Math.sin(TILT) + AT[1], y * Math.sin(TILT) + z * Math.cos(TILT) + AT[2]]; };
  const curtains = Array.from({ length: 8 }, (_, i) => {
    const span = 1.42, a = 0.29 + (i / 8) * span, b = 0.29 + ((i + 1.12) / 8) * span, p = hung(a > 1 ? a - 2 : a), q = hung(b > 1 ? b - 2 : b), from = new THREE.Vector3(...p), to: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const pivot = group(veil({ root: [[0, 0, 0], to], from: [p[0] * 0.12, -1, 0.02], to: [q[0] * 0.12, -1, 0.02], length: u => 1.12 + 0.2 * Math.sin(i * 1.7 + u * 2), fall: [0, -0.04, -0.05], ruffle: 0.06, folds: 2.2, rays: 17, seed: i + 2, colours: CURTAIN, rows: 6, cols: 13 }, d.aurora));
    pivot.position.copy(from);
    return pivot;
  });
  // Two more, wide, from its shoulders: its arms of light.
  const wings = SIDES.map(side => at(group(veil({ from: [side, 0.5, 0.1], to: [side * 0.36, -1, 0.2], length: u => 1.0 + 0.12 * Math.sin(u * 3), fall: [0, -0.12, 0.05], ruffle: 0.06, folds: 3, rays: 19, seed: side + 14, colours: [0xd8ccff, 0x8fdcff, AURORA], rows: 8, cols: 18 }, d.aurora)), side * 0.2, 0.34, 0.06));
  const core = turned(at(group(
    setGem(0.074, d.crystal, d.metal, { sides: 12, claws: 8 }),
    ...Array.from({ length: 8 }, (_, i) => { const p = mirrored([[0, 0.185], [0.03, 0.15], [0.034, 0.11], [0.018, 0.088]]); return turned(mesh(cutStone(p, 0.016, { middle: [0, 0.135], cuts: [[0.7, 1]] }), i % 2 ? d.glass : d.crystal), 0, 0, (i / 8) * Math.PI * 2); }),
  ), ...on([0, 0.26, 0], [0, 0.05, 1], 0.8, 0.02)), -0.08);
  const necklace = [[0.43, 0.22, 0.022, 14]].map(([y, r, s, n]) => beads([-1.5, -0.8, 0, 0.8, 1.5].map(a => on([0, y - 0.05 * Math.cos(a), 0], [Math.sin(a) * r, 0.02, Math.cos(a) * r], 0.8, s * 0.4)), s, n, d.pearl));
  const body = group(...trunk, core, ...necklace);

  const cap: Bell = { r: 0.6, tall: 0.5, flare: 0.14, deep: 0.1, lobes: 12, rows: 7, cols: 36 };
  const face = jellyHead(4, d, { scale: 0.86, at: [0, 0.98, 0.28], calm: calmFor(4), bell: cap, heart: 0.36, lining: false, tilt: -0.24, up: 0.16 });
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  face.bell.add(band(cap, 0.84, 0.0095, d, 36), at(finial(0.22, d), 0, cap.tall - 0.02, 0),
    ...[-2, -1, 0, 1, 2].map(i => { const v = i * 0.085, p = onBell(cap, 0.82, v); return stood(at(setGem(i ? 0.03 : 0.056, d.crystal, d.metal, { sides: i ? 6 : 10, claws: i ? 0 : 5 }), ...p), [0, 1, 0], [Math.sin(v * Math.PI), 0.3, Math.cos(v * Math.PI)]); }));

  const front = group(dome, rose, ...ruffs, ...curtains, ...wings, ...robe, below.all, body, face.face);
  finerSkin(front);
  formLife(front, {
    seed: 117, head: face, up: UP, down: DOWN, body,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.5, joy: 0.3 })),
    lights: [{ at: [0, 0.26, 0.5], colour: 0xd8ccff, size: 0.6, base: 0.7 }, { parent: dome, at: [0, shape.tall * 0.7, 0.1], colour: 0xff9ade, size: 0.9, base: 0.45 }],
    more: piece => {
      const pulse = squeezes(piece, dome, 0.035), cap2 = squeezes(piece, face.bell, 0.05), tiers = robe.map(one => squeezes(piece, one, -0.05));
      return f => {
        const k = beat(f.t, 0.2 + f.joy * 0.3);
        pulse(k); cap2(k); tiers.forEach(tier => tier(k)); below.wave(f.t, f.joy, k);
        curtains.forEach((one, i) => piece.turn(one, Math.sin(f.t * 0.5 + i * 0.8) * 0.07, 0, Math.sin(f.t * 0.37 + i * 1.3) * 0.05));
        piece.turn(rose, 0, 0, Math.sin(f.t * 0.2) * 0.12);
      };
    },
  });
  return behindForm(front);
}

export const JELLYFISH_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildFloater, 3: buildAuroraMage, 4: buildAuroraSanctum };
