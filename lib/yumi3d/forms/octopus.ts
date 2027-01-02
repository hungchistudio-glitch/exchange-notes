import * as THREE from "three";

import { TUBE_RADIUS } from "../anatomy";
import { jumpRing } from "../station33Outfit";
import { group, mesh, phys } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { ball, tube, type V3 } from "../souls/foxShape";
import { beads, sheet } from "../souls/insectShape";
import { arm, BELLY, boltedRing, CORAL, dressOf, octoHead, rivet, suckers, TEAL, thickness, type Arm, type Dress } from "../souls/octoShape";
import { asLimb } from "../souls/limbs";
import { smoothly, stood, surfaceOf, veil } from "../souls/seaShape";
import type { FormPiece } from "./crystal";
import { calmFor } from "./eyes";
import { collar, cutStone, growthCut, inlay, mirrored, rim, setGem } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The octopus's forms (Chi, 2026-12-12): 深海騎士 → 擁抱巨章.
   Clever and clinging: it holds on to her, more of her with every form.
   It has eight arms in every form, and they are counted (Chi: 章魚最後應該
   要有八隻腳).

     0 寶寶   hanging from her ring (companions.ts)
     1 少年   晶盤章魚: living between two halves of a shell, looking out, its
              eight arms over the lip, its suckers crystal
     2 成年   抱環章魚: sitting on her ring, four arms let down over the front
              of it, four along the top
     3 完全體 深海騎士: beside her in a diver's brass, a helmet of glass, an
              anchor in one arm and a porthole in another, on the other six
     4 究極體 擁抱巨章: behind her, its eight arms open to either side of her,
              a web of light between them

   Made finer (Chi, 2026-12-15: 黃銅潛水盔、船錨): souls/octoShape.ts is its
   shape and what it is of.

   An arm is never wound round her ring (Chi, the same day, of the two that
   were: 這個部分真的很怪). Seen without her, as in its evolution or close up,
   what had held her ring was a knot. Every arm now ends in a clean curl of
   its own, crossing no other, and reads the same with her and without.
   ========================================================= */

const SIDES = [-1, 1] as const;
type Turns = { turn(part: THREE.Object3D, x: number, y: number, z: number): void };

/** `points`, and then a curl at their end, in the plane they lie in as seen from the front: `r` round at first and tighter as it goes, turning `way`. */
function curled(points: readonly V3[], r: number, way: number, o: { turns?: number; deep?: number; steps?: number } = {}): V3[] {
  const steps = o.steps ?? 11, turn = ((o.turns ?? 1.15) * Math.PI * 2) / steps, out = [...points];
  const [ax, ay] = points[points.length - 2], [bx, by, bz] = points[points.length - 1];
  let heading = Math.atan2(by - ay, bx - ax), x = bx, y = by, z = bz;
  for (let i = 0; i < steps; i += 1) {
    const now = r * (1 - (i / steps) * 0.74);
    heading += way * turn; x += Math.cos(heading) * now * turn; y += Math.sin(heading) * now * turn; z += (o.deep ?? 0) / steps;
    out.push([x, y, z]);
  }
  return out;
}

/** A band of brass round an arm, `t` along it, a stone on the side that faces out. */
function cuff(one: Arm, t: number, d: Dress, way: V3 = [0, 0, 1]) {
  const p = one.curve.getPointAt(t), along = one.curve.getTangentAt(t), r = thickness(one.r, t, one.tip);
  const ring = group(collar(r * 1.24, r * 0.5, d.brass, 14));
  stood(ring, [along.x, along.y, along.z], way);
  const gem = at(setGem(r * 0.4, d.glass, d.brass, { sides: 8 }), 0, 0, r * 1.36);
  ring.add(gem);
  ring.position.copy(p);
  return ring;
}

/** Each of them sways from its root, one after another, as weed does. */
const sways = (piece: Turns, list: readonly THREE.Object3D[], amp: number, speed: number) => (t: number, joy: number) =>
  list.forEach((one, i) => piece.turn(one, Math.sin(t * speed + i * 1.6) * amp * 0.6, 0, Math.sin(t * speed * 0.8 + i * 0.9) * amp * (1 + joy * 1.6)));

// ------------------------------------------------------------- 1 少年

/** Half of a shell, its hollow up: ribbed from its middle to its lip, wider than it is long; `r` its lip's way out, `deep` how far down it goes. Its lip is at y = 0. */
function halfShell(r: number, deep: number, d: Dress) {
  const WIDE = 1.14, RIBS = 17, cream = new THREE.Color(0xffe6cc), rose = new THREE.Color(0xf07a58), wine = new THREE.Color(0x9a2c34);
  const on = (t: number, v: number): V3 => { const a = v * Math.PI, u = t * Math.PI * 0.5, far = r * Math.sin(u) ** 0.9 * (1 + 0.045 * t * t * Math.cos(a * RIBS)); return [Math.sin(a) * far * WIDE, -deep * Math.cos(u) ** 0.9, Math.cos(a) * far]; };
  const nacre = phys(0xffffff, { roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.16, vertexColors: true, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color(0xffd0dc) });
  const g = sheet({
    rows: 9, cols: RIBS * 4, closed: true, out: [0, -1, 0.2], at: on,
    // Grown a ring at a time: a darker line where each one stopped.
    colour: (t, v, c) => { const line = Math.max(0, Math.sin(t * 34)) ** 8, rib = Math.cos(v * Math.PI * RIBS) * 0.5 + 0.5; c.copy(cream).lerp(rose, 0.12 + (1 - rib) * 0.88 * smoothly(0.1, 0.8, t)).lerp(wine, (line * 0.5 + (1 - rib) ** 2 * 0.36) * smoothly(0.25, 0.9, t)); },
  });
  g.deleteAttribute("uv");
  const lip = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: RIBS * 4 }, (_, i) => new THREE.Vector3(...on(1, (i / (RIBS * 4)) * 2 - 1))), true), RIBS * 4, 0.0115, 5, true);
  lip.deleteAttribute("uv");
  return group(mesh(g, nacre), mesh(lip, d.pearl));
}

/* 晶盤章魚 (made again, Chi, 2026-12-25: 不應該有相似的進化): grown out of nothing but its own arms, it has found a house, as
   the octopus that carries two halves of a shell about with it does. It looks out between them, all eight arms over the
   lip, holding on by suckers of crystal, and pulls it to when it is shy. */
function buildYoung(): FormPiece {
  // (Its lids of its own colour: darker, on eyes this near the reader, they were two red balls whenever it smiled.)
  const d = { ...dressOf({ lit: 0.66, scale: 0.0135 }), lid: phys(0xf2725c, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.16 }) }, main = d.flesh(CORAL), LIP = -0.6, HEAD: V3 = [0, LIP + 0.085, 0.045], S = 0.285, R = 0.27, WIDE = 1.14;
  const face = octoHead(1, d, { scale: S, at: HEAD, calm: calmFor(1), mantle: 0.84, lean: 0.1 });
  const UP = [0, 0.05, 0.02] as const, DOWN = [0, -0.16, 0.0] as const;
  face.look.group.position.set(...UP);
  const jewel = setGem(0.1, d.crystal, d.brass, { sides: 10, claws: 6 });
  jewel.position.set(...face.crown([0, 0.35, 1], 0.015));
  jewel.rotation.x = -0.34;
  face.mantle.add(jewel);
  // Over the lip and down the outside, each to a curl of its own; none at the back, where the hinge is.
  const eight = [0.26, 0.8, 1.32, 1.86].flatMap(a => [-a, a]);
  const arms = eight.map((a, i) => {
    const s = Math.sin(a) * WIDE, c = Math.cos(a), on = (r: number, y: number): V3 => [s * r, LIP + y, c * r], k = [1.1, 0.86, 1.04, 0.92][i >> 1];
    return arm([on(0.1, -0.03), on(0.19, 0.012), on(R + 0.004, 0.036), on(R + 0.046, 0.0), on(R + 0.034, -0.07 * k), on(R + 0.024, -0.13 * k), on(R + 0.06, -0.185 * k), on(R + 0.12, -0.17 * k), on(R + 0.125, -0.115 * k), on(R + 0.08, -0.1 * k)], 0.047, main, 30, 0.44);
  });
  const cups = arms.map((one, i) => suckers(one, 7, () => new THREE.Vector3(Math.cos(eight[i]) * 0.9, 0.1, -Math.sin(eight[i]) * 0.9), d.glass, { from: 0.34, sides: 8 }));
  const bowl = at(halfShell(R, 0.2, d), 0, LIP, 0);
  // Its body, down in the hollow.
  const seat = ball(main, [0, LIP - 0.02, 0.0], [0.17, 0.09, 0.15]);
  // The two halves part at the back. The upper one hangs from her; it is the lower one, and who lives in it, that shuts.
  const HINGE: V3 = [0, LIP, -R + 0.01], OPEN = 1.02;
  const low = group(at(group(face.face, ...arms.map(one => one.mesh), ...cups, bowl, seat), -HINGE[0], -HINGE[1], -HINGE[2]));
  low.position.set(...HINGE);
  const upper = halfShell(R, 0.2, d);
  upper.rotation.x = Math.PI;
  upper.position.z = R - 0.01;
  const lid = group(upper);
  lid.position.set(...HINGE);
  lid.rotation.x = -OPEN;
  const hinge = turned(mesh(shapes.cylinder(0.014, 0.014, 0.13, 10), d.brass, ...HINGE), 0, 0, Math.PI / 2);
  // A clasp of brass on the lip of the upper half, and the ring it hangs by.
  const far = 2 * R - 0.012, tip: V3 = [0, LIP + Math.sin(OPEN) * far, HINGE[2] + Math.cos(OPEN) * far];
  const clasp = at(group(collar(0.026, 0.014, d.brass, 12), at(setGem(0.02, d.crystal, d.brass, { sides: 8, claws: 5 }), 0, 0, 0.022)), ...tip);
  const long = Math.hypot(tip[1] + 0.04, tip[2]), line = mesh(shapes.cylinder(0.0065, 0.0065, 1, 6), d.brass, 0, (tip[1] - 0.04) / 2, tip[2] / 2);
  line.scale.y = long;
  line.rotation.x = Math.atan2(tip[2], tip[1] + 0.04);
  const front = group(jumpRing(0.045, 0.011, d.brass), line, clasp, hinge, lid, low);
  finerSkin(front);
  asLimb("hand", [arms[1].mesh, cups[1]], { up: [-0.9, 0, 0], root: "back" });
  asLimb("far", [arms[0].mesh, cups[0]], { up: [-0.9, 0, 0], root: "back" });
  formLife(front, {
    seed: 130, head: face, up: UP, down: DOWN, tilt: 0.12, body: face.mantle, snore: [0.3, -0.3, 0.3],
    more: piece => f => {
      // Now and then it pulls its house to, and looks out again; asleep it is nearly shut.
      const shy = f.act(6, 7, 2.4), k = shy >= 0 ? Math.sin(shy * Math.PI) ** 2 * f.awake : 0;
      piece.turn(low, -(k * 0.3 + (1 - f.awake) * 0.26) + Math.sin(f.t * 0.9) * 0.02 + f.joy * 0.05, Math.sin(f.c * 0.4) * 0.03, 0);
    },
  });
  delete face.look.head.userData.closeLook;
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 抱環章魚: sitting on her ring, four arms let down over the front of it, four along the top, each ending in a curl. */
function buildHugger(): FormPiece {
  const d = dressOf({ lit: 0.7, scale: 0.02 }), main = d.flesh(CORAL), SCALE = 1.6;
  // Her ring's tube, in this form's own frame: along X, under it.
  const tubeY = -(TUBE_RADIUS * 0.88) / SCALE, tubeR = TUBE_RADIUS / SCALE;
  const face = octoHead(2, d, { scale: 0.42, at: [0, 0.25, 0.07], calm: calmFor(2) });
  const UP = [0, 0.04, 0.02] as const, DOWN = [0, -0.03, 0.04] as const;
  face.look.group.position.set(...UP);
  // Over the top of the tube, down the front of it, and up again in a curl.
  const over = tubeR + 0.052;
  const hold = [-2, -1, 1, 2].map(i => {
    const side = Math.sign(i), wide = Math.abs(i) === 2, x = side * (wide ? 0.31 : 0.12);
    return arm(curled([
      [x * 0.35, 0.12, 0.05], [x * 0.75, 0.075, 0.13], [x, tubeY + over * 0.86, over * 0.55], [x * 1.08, tubeY + over * 0.2, over * 1.0], [x * 1.14, tubeY - 0.1, over * 1.02], [x * 1.2 + side * 0.01, tubeY - (wide ? 0.17 : 0.24), over * 0.98],
    ], wide ? 0.066 : 0.074, side, { turns: 1.2, deep: 0.03 }), 0.056, main, 38);
  });
  // The other four along the top of it, two each way, their ends curled up.
  const rest = SIDES.flatMap(side => [0, 1].map(i => arm(curled([
    [side * 0.05, 0.1, i ? -0.04 : 0.07], [side * 0.2, 0.045, i ? -0.08 : 0.1], [side * 0.38, 0.03, i ? -0.1 : 0.1], [side * (i ? 0.5 : 0.56), 0.045, i ? -0.09 : 0.1],
  ], i ? 0.07 : 0.06, side, { turns: 1.15, deep: i ? -0.02 : 0.04 }), 0.052, main, 34)));
  const roots = rest.map(one => group(one.mesh, suckers(one, 8, () => new THREE.Vector3(0, -0.5, 1), d.cup)));
  const down = hold.map(one => group(one.mesh, suckers(one, 7, t => (t < 0.55 ? new THREE.Vector3(1, 0, 0.9) : new THREE.Vector3(0, 0.2, 1)), d.cup, { from: 0.4 })));
  // A band of brass and pearls round its mantle, sea glass at its front: the first piece of a diver's brass.
  const { mantle } = face, band = (a: number, lift = 0.008) => face.crown([Math.sin(a), -0.02 + 0.2 * Math.cos(a), Math.cos(a)], lift);
  const brim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 18 }, (_, i) => new THREE.Vector3(...band((i / 18) * Math.PI * 2))), true), 44, 0.02, 6, true);
  brim.deleteAttribute("uv");
  const gemAt = band(0, 0.02);
  mantle.add(mesh(brim, d.brass), ...Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * 3.4, p = band(a, 0.026); return stood(at(i === 5 ? group(setGem(0.066, d.crystal, d.brass, { sides: 12, claws: 6 })) : rivet(0.018, d.brass), ...(i === 5 ? gemAt : p)), [0, 1, -0.2], [Math.sin(a), 0.2, Math.cos(a)]); }),
    ...SIDES.map(side => stood(at(mesh(inlay([[side * 0.07, 0], [side * 0.15, 0.05], [side * 0.16, 0.13], [side * 0.1, 0.15]], 0.014, 0.016, { steps: 8 }), d.brass), ...gemAt), [0, 1, -0.2], [0, 0.2, 1])));
  const body = group(tube(main, [[0, 0.26, 0.04], [0, 0.14, 0.05], [0, 0.06, 0.04]], [0.12, 0.12, 0.13], 8, 12), ball(d.flesh(BELLY), [0, 0.12, 0.1], [0.085, 0.06, 0.06]));
  const front = group(...down, ...roots, body, face.face);
  finerSkin(front);
  asLimb("hand", down[2], { up: [-1.3, 0, 0.1] });
  asLimb("far", down[1], { up: [-1.3, 0, -0.1] });
  formLife(front, {
    seed: 131, head: face, up: UP, down: DOWN, tilt: 0.12, body: face.mantle,
    lights: [{ parent: face.look.head, at: [gemAt[0], gemAt[1], gemAt[2] + 0.1], colour: TEAL, size: 0.4, base: 0.4 }],
    more: piece => { const tops = sways(piece, roots, 0.07, 0.8), lets = sways(piece, down, 0.025, 0.7); return f => { tops(f.t, f.joy); lets(f.t, f.joy); }; },
  });
  return ringForm(front, 104, SCALE);
}

// ------------------------------------------------------------- 3 完全體

/** An anchor up +Y, held at the origin near its top: a brass shank, a stock across it, two arms of sea glass, a rope about it. */
function anchorOf(d: Dress) {
  const shank = shapes.cylinder(0.0155, 0.021, 0.92, 10), stock = shapes.cylinder(0.0125, 0.0125, 0.34, 8), eye = shapes.torus(0.044, 0.0095, 6, 18);
  for (const g of [shank, stock, eye]) g.deleteAttribute("uv");
  // Half a crescent, from the foot of the shank up to its fluke.
  const crescent = [[0, -0.6], [0.11, -0.585], [0.205, -0.52], [0.262, -0.42], [0.275, -0.36], [0.31, -0.37], [0.285, -0.255], [0.19, -0.335], [0.226, -0.345], [0.205, -0.405], [0.155, -0.475], [0.08, -0.52], [0, -0.53]] as const;
  const outline = [...crescent.slice(1), ...crescent.slice(1, -1).map(([x, y]) => [-x, y] as const).reverse(), crescent[0]];
  return group(
    mesh(shank, d.brass, 0, -0.14, 0), turned(mesh(stock, d.brass, 0, 0.24, 0), 0, 0, Math.PI / 2), mesh(eye, d.brass, 0, 0.362, 0),
    ...SIDES.map(side => at(mesh(growthCut(0.022, 0.06, 2), d.crystal), side * 0.165, 0.21, 0)),
    ...[0.3, 0.17, -0.2, -0.42].map(y => at(collar(0.0245, 0.028, d.brass, 10), 0, y, 0)),
    ...[0, Math.PI].map(y => turned(group(mesh(cutStone(outline, 0.026, { middle: [0, -0.5], cuts: [[0.9, 0.8], [0.8, 1]] }), d.glass)), 0, y, 0)),
    ...[0, Math.PI].map(y => turned(mesh(rim(outline, 0.012, 0.03, undefined, true), d.brass), 0, y, 0)),
    ...[1, -1].map(z => turned(at(setGem(0.03, d.crystal, d.brass, { sides: 10, claws: 5 }), 0, -0.545, z * 0.03), 0, z > 0 ? 0 : Math.PI, 0)),
  );
}

/** A ship's porthole for a shield, its face to +Z: a bolted ring of brass on its hinge, thick glass, the deep sea in it. */
function porthole(r: number, d: Dress) {
  const glass = shapes.sphere(r * 0.86, 20, 5, 0, Math.PI * 2, 0, Math.PI * 0.3).rotateX(Math.PI / 2), back = shapes.circle(r * 0.88, 24), bar = shapes.cylinder(0.0125, 0.0125, r * 1.9, 8);
  for (const g of [glass, back, bar]) g.deleteAttribute("uv");
  const line = shapes.torus(r * 0.8, r * 0.025, 4, 26);
  line.deleteAttribute("uv");
  return group(
    boltedRing(r, r * 0.16, 10, d.brass), at(mesh(back, d.sea), 0, 0, -0.004), at(mesh(glass, d.bubble), 0, 0, -r * 0.52), at(mesh(line, d.dark), 0, 0, 0.004),
    // A ray of brass from the sea's light in the middle of it to each side, as a compass has.
    ...Array.from({ length: 8 }, (_, i) => turned(mesh(cutStone(mirrored([[0, r * (i % 2 ? 0.5 : 0.72)], [r * 0.065, r * 0.24], [0, r * 0.1]]), r * 0.05, { cuts: [[0.3, 1]] }), i % 2 ? d.brass : d.crystal), 0, 0, (i / 8) * Math.PI * 2)),
    at(setGem(r * 0.16, d.glass, d.brass, { sides: 12, claws: 6 }), 0, 0, r * 0.05),
    ...SIDES.map(side => turned(mesh(shapes.cylinder(r * 0.07, r * 0.07, r * 0.26, 8), d.brass, side * r * 1.17, 0, 0.0), 0, 0, 0)),
    mesh(bar, d.dark, 0, 0, -0.03),
  );
}

/* 深海騎士: beside her in a diver's brass, an anchor in one arm, a porthole in another, standing on the other six. */
function buildDeepKnight(): FormPiece {
  const d = dressOf({ lit: 0.72, scale: 0.024 }), main = d.flesh(CORAL);
  const trunk = [
    tube(main, [[0, 0.5, 0], [0, 0.66, 0], [0, 0.84, 0], [0, 1.02, 0], [0, 1.2, 0]], [0.15, 0.125, 0.125, 0.16, 0.12], 14, 12),
    ...SIDES.map(side => ball(main, [side * 0.175, 1.11, 0], [0.085, 0.08, 0.08])),
  ];
  // Six arms to stand on, each rolled up at its end; with the two that hold, eight.
  const legs = [-28, 28, -84, 84, -142, 142].map((degrees, i) => {
    const a = THREE.MathUtils.degToRad(degrees), s = Math.sin(a), c = Math.cos(a), far = i < 2 ? 0.9 : 1, on = (r: number, y: number): V3 => [s * r * far, y, c * r * far];
    return arm([on(0.05, 0.64), on(0.12, 0.46), on(0.19, 0.22), on(0.29, 0.07), on(0.42, 0.045), on(0.53, 0.075), on(0.575, 0.145), on(0.535, 0.2), on(0.475, 0.175), on(0.485, 0.125)], 0.1, main, 32);
  });
  const feet = legs.map((one, i) => group(one.mesh, ...(i < 4 ? [suckers(one, 6, () => new THREE.Vector3(0, -0.2, 1), d.cup, { from: 0.28, to: 0.9 })] : [])));
  // His corselet: a collar of brass over his shoulders, bolted all round, a porthole over his heart.
  const plate = new THREE.LatheGeometry(([[0.222, 0.9], [0.238, 0.905], [0.243, 0.93], [0.232, 0.95], [0.236, 1.03], [0.215, 1.11], [0.165, 1.17], [0.138, 1.185], [0.15, 1.2], [0.15, 1.225], [0.125, 1.235]] as const).map(([x, y]) => new THREE.Vector2(x, y)), 28);
  plate.deleteAttribute("uv");
  const corselet = mesh(plate, d.brass);
  corselet.scale.set(1.04, 1, 0.82);
  const round = (a: number, r: number, y: number): V3 => [Math.sin(a) * r * 1.04, y, Math.cos(a) * r * 0.82];
  const bolts = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + 0.26; return turned(at(rivet(0.0125, d.brass), ...round(a, 0.242, 0.93)), 0, a, 0); });
  const window = turned(at(group(boltedRing(0.068, 0.015, 8, d.brass, 24), at(setGem(0.05, d.glass, d.brass, { sides: 12 }), 0, 0, 0.004)), 0, 1.045, 0.197), -0.12);
  // Straps of sea glass hung from his belt, each bolted at its top.
  const strap = [[0.045, 0], [0.05, -0.13], [0.034, -0.185], [0, -0.2], [-0.034, -0.185], [-0.05, -0.13], [-0.045, 0]] as const;
  const skirt = [-2, -1, 0, 1, 2].map(i => {
    const a = i * 0.56, way: V3 = [Math.sin(a), 0.1, Math.cos(a)], long = 1 - Math.abs(i) * 0.07;
    const one = group(mesh(cutStone(strap, 0.014, { bend: { x: 0.14 }, middle: [0, -0.1] }), d.glass), mesh(rim(strap, 0.006, 0.013, { x: 0.14 }, true), d.brass), at(rivet(0.012, d.brass), 0, -0.022, 0.014));
    one.scale.setScalar(long);
    return stood(at(one, ...round(a, 0.185, 0.815)), [-Math.sin(a) * 0.35, 1, -Math.cos(a) * 0.35], way);
  });
  const belt = new THREE.LatheGeometry([[0.125, 0.79], [0.15, 0.79], [0.157, 0.808], [0.15, 0.826], [0.125, 0.826]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  belt.deleteAttribute("uv");
  const body = group(...trunk, corselet, ...bolts, window, mesh(belt, d.brass), at(setGem(0.03, d.crystal, d.brass, { sides: 10, claws: 5 }), 0, 0.808, 0.158));
  const arms = SIDES.map(side => {
    // Down, forward, and twice about what it holds: an octopus has no hand.
    const coil = Array.from({ length: 11 }, (_, i): V3 => { const a = (i / 10) * Math.PI * 2 * 1.4, r = 0.05; return [Math.sin(a) * r * -side, -0.4 - i * 0.0125, 0.152 - Math.cos(a) * r]; });
    const one = arm([[0, 0, 0], [side * 0.09, -0.14, -0.02], [side * 0.1, -0.29, 0.0], [side * 0.045, -0.39, 0.065], ...coil], 0.076, main, 46, 0.42);
    const cap = shapes.sphere(0.108, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.46);
    cap.deleteAttribute("uv");
    const lip = shapes.torus(0.107, 0.009, 4, 16);
    lip.deleteAttribute("uv");
    const pauldron = turned(at(group(mesh(cap, d.brass), turned(mesh(lip, d.brass, 0, 0.012, 0), Math.PI / 2), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return turned(at(rivet(0.0095, d.brass), Math.sin(a) * 0.106, 0.036, Math.cos(a) * 0.106), 0, a, 0); }), turned(at(setGem(0.03, d.glass, d.brass, { sides: 8 }), 0, 0.108, 0), -Math.PI / 2)), side * 0.02, -0.02, 0), 0, 0, side * -0.62);
    const shoulder = group(one.mesh, suckers(one, 6, () => new THREE.Vector3(-side * 0.4, 0, 1), d.cup, { from: 0.2, to: 0.62, size: 0.32 }), cuff(one, 0.3, d, [side, 0, 0.5]), pauldron);
    shoulder.position.set(side * 0.22, 1.11, 0);
    shoulder.rotation.z = side * 0.3;
    return shoulder;
  });
  const [swordArm, shieldArm] = arms;
  const anchor = anchorOf(d);
  anchor.position.set(0, -0.45, 0.152);
  anchor.rotation.set(0.02, 0.25, 0.32);
  swordArm.add(anchor);
  const shield = porthole(0.2, d);
  shield.position.set(0.02, -0.44, 0.24);
  shield.rotation.set(-0.06, 0.28, -0.3);
  shieldArm.add(shield);

  const face = octoHead(3, d, { scale: 0.6, at: [0, 1.48, 0.02], calm: calmFor(3), mantle: 0.74, lean: 0.2 });
  face.face.rotation.y = 0.12;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // His helmet: a globe of glass, a window ring of brass before his face, one at each ear, a crown plate, a collar that it screws down on.
  const globe = shapes.sphere(0.69, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.82), plateTop = shapes.sphere(0.705, 20, 4, 0, Math.PI * 2, 0, Math.PI * 0.14), low = new THREE.LatheGeometry([[0.36, -0.42], [0.46, -0.42], [0.48, -0.38], [0.46, -0.34], [0.43, -0.32]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  for (const g of [globe, plateTop, low]) g.deleteAttribute("uv");
  const bar = (points: readonly V3[]) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 10, 0.021, 5); g.deleteAttribute("uv"); return mesh(g, d.brass); };
  const MID: V3 = [0, 0.16, -0.05], onGlobe = (a: number, b: number, r = 0.7): V3 => [MID[0] + Math.sin(a) * Math.cos(b) * r, MID[1] + Math.sin(b) * r, MID[2] + Math.cos(a) * Math.cos(b) * r];
  const helmet = group(
    at(mesh(globe, d.bubble), ...MID), at(mesh(plateTop, d.brass), ...MID), mesh(low, d.brass),
    at(turned(boltedRing(0.5, 0.042, 12, d.brass, 32), -0.07), 0, 0.085, 0.43),
    ...SIDES.map(side => at(turned(boltedRing(0.17, 0.034, 6, d.brass, 16), 0, side * Math.PI / 2), side * 0.655, 0.12, -0.12)),
    ...[0, -0.75, 0.75, Math.PI].map(a => bar([0.84, 0.72, 0.6, a ? (Math.abs(a) > 3 ? 0.1 : 0.4) : 0.72].map(u => onGlobe(a, u * (Math.PI / 2) * 0.92, 0.695)))),
    at(setGem(0.06, d.glass, d.brass, { sides: 10, claws: 5 }), 0, 0.6, 0.5), at(turned(group(collar(0.07, 0.07, d.brass, 10), at(mesh(growthCut(0.05, 0.17, 3), d.crystal), 0, 0.02, 0)), 0), 0, 0.875, -0.05),
  );
  helmet.children[0].renderOrder = 2;
  face.look.head.add(helmet);
  const front = group(...feet, ...skirt, body, ...arms, face.face);
  finerSkin(front);
  formLife(front, {
    seed: 133, head: face, up: UP, down: DOWN, swordArm, shieldArm, weapon: anchor,
    lights: [{ at: [0, 1.045, 0.3], colour: TEAL, size: 0.3, base: 0.55 }, { parent: shield, at: [0, 0, 0.1], colour: 0x9fe6ff, size: 0.4, base: 0.4 }],
    more: piece => { const walk = sways(piece, feet, 0.02, 1.1); return f => { walk(f.t, f.joy); piece.size(face.mantle, 1 + Math.sin(f.t * 1.5) * 0.02, 1 + Math.sin(f.t * 1.5) * 0.03, 1 + Math.sin(f.t * 1.5) * 0.02); }; },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 擁抱巨章: behind her, its eight arms open to either side of her like a crown, a web of light between them. */
function buildGreatHug(): FormPiece {
  const d = dressOf({ lit: 0.95, scale: 0.05, spots: 0.34, rings: 0.5 }), main = d.flesh(CORAL), pale = d.flesh(BELLY);
  const trunk = [
    ball(main, [0, 0.2, 0.0], [0.33, 0.33, 0.27]), ball(main, [0, -0.06, 0.02], [0.3, 0.24, 0.26]), ball(pale, [0, 0.1, 0.14], [0.2, 0.24, 0.16]),
    tube(main, [[0, 0.3, 0.02], [0, 0.55, 0.06], [0, 0.8, 0.14]], [0.29, 0.24, 0.25], 9, 14),
  ];
  // Four to each side, from the highest down: up and out, out, low and out, and forward under it. None crosses another.
  const paths = (side: number): Array<readonly [V3[], number, number]> => [
    [curled([[side * 0.16, 0.22, -0.1], [side * 0.46, 0.4, -0.24], [side * 0.78, 0.72, -0.3], [side * 1.02, 1.04, -0.26]], 0.19, -side, { deep: 0.14, turns: 1.1 }), 0.16, -side],
    [curled([[side * 0.2, 0.1, -0.06], [side * 0.62, 0.2, -0.16], [side * 1.04, 0.35, -0.16], [side * 1.42, 0.54, -0.08]], 0.19, -side, { deep: 0.14, turns: 1.1 }), 0.165, -side],
    [curled([[side * 0.2, -0.06, 0.02], [side * 0.56, -0.2, 0.04], [side * 0.95, -0.32, 0.08], [side * 1.3, -0.36, 0.14]], 0.18, side, { deep: 0.14, turns: 1.1 }), 0.165, side],
    [curled([[side * 0.13, -0.18, 0.08], [side * 0.27, -0.5, 0.2], [side * 0.5, -0.8, 0.28], [side * 0.84, -0.9, 0.32]], 0.16, side, { deep: 0.12, turns: 1.1 }), 0.155, side],
  ];
  const arms = SIDES.flatMap(side => paths(side).map(([points, r]) => arm(points, r, main, 42)));
  const roots = arms.map((one, i) => {
    const low = i % 4 > 1, pivot = group(one.mesh, suckers(one, 8, () => new THREE.Vector3(0, low ? 0.35 : -0.35, 1), d.cup, { from: 0.2, to: 0.96, size: 0.36 }));
    if (i % 4 < 3) pivot.add(cuff(one, [0.36, 0.3, 0.36][i % 4], d, [0, 0, 1]));
    return pivot;
  });
  // The web between one arm and the next, as a blanket octopus opens it: coral at its root, its rays and its edge alight.
  const webs = SIDES.flatMap(side => ([
    [[0.5, 0.62, -0.28], [1, 0.22, -0.2], 0.94, 0.12, -0.12], [[1, 0.16, -0.14], [1, -0.18, 0.02], 1.06, 0.02, -0.04], [[1, -0.26, 0.06], [0.5, -0.8, 0.28], 0.86, -0.1, 0.06],
  ] as const).map(([from, to, length, y, z], i) => at(group(veil({
    from: [side * from[0], from[1], from[2]], to: [side * to[0], to[1], to[2]], length: u => length * (1 - 0.2 * Math.sin(u * Math.PI)), ruffle: 0.035, folds: 2.4, rays: 11, seed: side + i * 2 + 4, colours: [0xd83a28, 0xff7a4c, 0x12b89e], rows: 8, cols: 15,
  }, d.web)), side * 0.12, y, z)));
  // And one behind its head, from the highest arm to the highest arm: a halo grown on it.
  const halo = at(group(veil({ from: [-0.95, 0.22, -0.1], to: [0.95, 0.22, -0.1], length: u => 0.5 + 0.98 * Math.sin(u * Math.PI) ** 0.7, ruffle: 0.03, folds: 4, rays: 19, seed: 2, colours: [0xd83a28, 0xff7a4c, 0x12b89e], rows: 8, cols: 27 }, d.web)), 0, 0.3, -0.26);
  const on = surfaceOf(trunk);
  const brooch = stood(at(group(
    boltedRing(0.115, 0.022, 12, d.brass, 30), at(setGem(0.09, d.glass, d.brass, { sides: 12 }), 0, 0, 0.006),
    ...Array.from({ length: 8 }, (_, i) => turned(mesh(cutStone(mirrored([[0, i % 2 ? 0.2 : 0.25], [0.026, 0.165], [0, 0.135]]), 0.016, { cuts: [[0.3, 1]] }), i % 2 ? d.crystal : d.brass), 0, 0, (i / 8) * Math.PI * 2)),
  ), ...on([0, 0.2, 0], [0, 0.1, 1], 0.8, 0.02)), [0, 1, -0.12], [0, 0.12, 1]);
  const pearls = beads([-1.6, -0.9, 0, 0.9, 1.6].map(a => on([0, 0.5 - 0.09 * Math.cos(a), 0.02], [Math.sin(a), 0, Math.cos(a)], 0.8, 0.012)), 0.026, 15, d.pearl);
  const body = group(...trunk, brooch, pearls);

  const face = octoHead(4, d, { scale: 0.88, at: [0, 0.93, 0.2], calm: calmFor(4), mantle: 1.04, lean: 0.34 });
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // A diadem of brass across its mantle, a great piece of sea glass in it.
  const crownAt = face.crown([0, 0.12, 1], 0.015);
  face.mantle.add(stood(at(group(
    setGem(0.085, d.crystal, d.brass, { sides: 12, claws: 8 }), at(turned(mesh(growthCut(0.034, 0.2, 2), d.glass), -0.12), 0, 0.08, 0.0),
    ...SIDES.flatMap(side => [mesh(inlay([[side * 0.09, 0], [side * 0.2, 0.03], [side * 0.27, 0.12], [side * 0.22, 0.2], [side * 0.15, 0.17]], 0.018, 0.022, { steps: 9, bend: { x: 0.42 } }), d.brass), mesh(inlay([[side * 0.08, -0.05], [side * 0.17, -0.06], [side * 0.25, -0.02]], 0.014, 0.018, { steps: 6, bend: { x: 0.42 } }), d.brass)]),
  ), ...crownAt), [0, 1, -0.1], [0, 0.12, 1]));
  const front = group(halo, ...webs, ...roots, body, face.face);
  finerSkin(front);
  asLimb("hand", roots[7], { up: [-0.3, 0, 1.15], root: "back" });
  asLimb("far", roots[3], { up: [-0.3, 0, -1.15], root: "back" });
  formLife(front, {
    seed: 137, head: face, up: UP, down: DOWN, body,
    lights: [{ at: [0, 0.2, 0.5], colour: 0xb8fff0, size: 0.7, base: 0.65 }],
    more: piece => {
      const reach = sways(piece, roots, 0.03, 0.5), spread = sways(piece, webs, 0.02, 0.5);
      return f => {
        reach(f.t, f.joy); spread(f.t, f.joy);
        piece.turn(halo, Math.sin(f.t * 0.6) * 0.03, 0, 0);
        piece.size(face.mantle, 1 + Math.sin(f.t * 1.1) * 0.02, 1 + Math.sin(f.t * 1.1) * 0.03, 1 + Math.sin(f.t * 1.1) * 0.02);
      };
    },
  });
  return behindForm(front);
}

export const OCTOPUS_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildHugger, 3: buildDeepKnight, 4: buildGreatHug };
