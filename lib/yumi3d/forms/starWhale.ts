import * as THREE from "three";

import { group, mesh, std } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { jumpRing } from "../station33Outfit";
import { ball, tube, type V3 } from "../souls/foxShape";
import { finFilm, softArm, stood, surfaceOf, veil } from "../souls/seaShape";
import { cast, constellation, edge, framed, galaxy, gemStar, line, moon, nightCloak, plate, round, SILVER, silver, sky, star, studs } from "../souls/silverShape";
import { flipper, flukes, fountain, SHINE, whaleBody, whaleDress, whaleHead, type WhaleDress } from "../souls/whaleShape";
import { calmFor } from "./eyes";
import { type FormPiece } from "./crystal";
import { bladeCut, collar, mirrored, setGem, type Bend } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The star whale's forms (Chi, 2026-12-12): 星艦領航員 → 宇宙鯨.
   It swims the night: what it carries on its back is the sky.

     0 寶寶   hanging from her ear under a moon (hatchlings.ts)
     1 少年   星斑鯨: leaping at the moon, its throat to the reader, the sea in
              a crown about its flukes, a constellation down its back
     2 成年   巡游鯨: swimming above her ring, blowing a fountain of stars
     3 完全體 星艦領航員: beside her, upright on its flukes: a galaxy for a
              breastplate, a map of the stars for a shield, a cloak of night
     4 究極體 宇宙鯨: behind her, risen out of the water, its arms spread as
              wide as wings, a crescent for a crown, its great tail lifted

   Made finer (Chi, 2026-12-15/16: 照這個水準做 · 神 白銀與星光): a whale now
   (souls/whaleShape.ts), the night inside its back, its throat pleated and
   light between the pleats; silver and enamel for armour
   (souls/silverShape.ts). The nebula that hung behind the last form is in it.
   ========================================================= */

const SIDES = [-1, 1] as const;
const VEIL = [0x2f4fe0, 0x6a48ee, 0x8fc4ff] as const;

/** Seven stars joined as a dipper is, down its back. */
const DIPPER: ReadonlyArray<readonly [t: number, a: number, r: number]> = [[0.06, 0.5, 1], [0.1, -0.42, 0.8], [0.3, -0.36, 0.9], [0.32, 0.44, 0.75], [0.5, 0.1, 1.1], [0.66, -0.2, 0.8], [0.84, 0.12, 0.95]];
const JOINS = [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]] as const;

/** A plate like the blade of a compass needle: its point at the foot, a window down it. */
function needle(w: number, h: number, d: WhaleDress, bend?: Bend, seed = 0) {
  const outline = mirrored([[0, h * 0.3], [w * 0.36, h * 0.24], [w * 0.5, h * 0.02], [w * 0.3, -h * 0.4], [0, -h * 0.7]]), inner = outline.map(([x, y]) => [x * 0.56, y * 0.62 + h * 0.02] as const);
  const thick = w * 0.16;
  return group(
    plate(outline, thick, d.metal, { bend, middle: [0, -h * 0.08] }), edge(outline, w * 0.04, thick * 0.6, d.metal, { bend, ridge: true }),
    at(framed(inner, thick * 0.5, d.metal, { bend, seed, middle: [0, -h * 0.06], wide: w * 0.035 }), 0, 0, thick * 0.86),
  );
}

// ------------------------------------------------------------- 1 少年

/* 星斑鯨 (made again, Chi, 2026-12-25: 不應該有相似的進化): it leaps. Up out of the water on its side, its throat to the
   reader, both arms flung wide, the sea standing in a crown about its flukes; its stars have come up out of its back. */
function buildYoung(): FormPiece {
  const d = whaleDress({ scale: 0.062, stars: 0.56, pleats: 0.9, lit: 0.78, metalScale: 0.03 });
  const face = whaleHead(1, d, { scale: 0.25, at: [0, 0, 0.06], calm: calmFor(1) }), { head } = face.look;
  const UP = [0, 0.02, 0] as const, DOWN = [0, -0.05, 0.02] as const;
  face.look.group.position.set(...UP);
  const body = whaleBody(0.5, 0.118, d, { flukes: 0.21, arms: 0.3, rise: 0.34, sweep: 0.5 });
  body.tail.rotation.x = 0.75;
  body.trunk.add(constellation(DIPPER.map(([t, a, r]) => ({ ...body.spine(t, a, 0.0006), r: 0.0125 * r })), d.light, d.jewel, JOINS, { wide: 0.002, on: body.lay }));
  head.add(turned(at(gemStar(0.09, d.metal, d.jewel), ...face.on([0, 0.2, 0.1], [0, 0.75, 1], 0.9, 0.006)), -0.65));
  body.fins.forEach((fin, i) => { fin.rotation.z = (i ? 1 : -1) * 0.12; });
  const fish = group(body.trunk, body.tail, ...body.fins, face.face);
  // Its nose to the upper left, its back away to the right; its face comes round to whoever is watching.
  const nose = new THREE.Vector3(-0.2, 0.96, 0.2).normalize(), away = new THREE.Vector3(0.78, 0.2, -0.6), back = away.addScaledVector(nose, -away.dot(nose)).normalize();
  fish.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(back, nose), back, nose));
  face.face.quaternion.copy(fish.quaternion).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.34, -0.3, 0.22)));
  // Hung by its brow from the moon it leaps at.
  fish.updateMatrixWorld(true);
  const brow = head.localToWorld(new THREE.Vector3(...face.on([0, 0.1, -0.1], [0, 1, -0.1], 0.9, -0.05)));
  fish.position.set(-brow.x, -0.235 - brow.y, 0.03 - brow.z);
  fish.updateMatrixWorld(true);
  finerSkin(fish);
  const chrome = std(0xdfe6ee, 0.9, 0.2), thread = mesh(shapes.cylinder(0.0035, 0.0035, 0.13, 6), chrome, 0, -0.18, 0.02);
  // The sea it came up out of: a crown of it, still standing.
  const root = body.tail.getWorldPosition(new THREE.Vector3());
  const crown = group(...Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2, tall = 0.12 + (i % 3) * 0.032, x = Math.sin(a), z = Math.cos(a);
    const jet = tube(d.water, [[x * 0.075, -0.05, z * 0.075], [x * 0.11, 0.0, z * 0.11], [x * 0.14, tall * 0.7, z * 0.14], [x * 0.185, tall, z * 0.185]], [0.034, 0.026, 0.014, 0.006], 8, 6);
    jet.geometry.deleteAttribute("uv");
    return group(jet, mesh(shapes.sphere(0.0125, 8, 6).deleteAttribute("uv"), d.water, x * 0.2, tall + 0.012, z * 0.2));
  }), mesh(shapes.sphere(0.12, 18, 8).scale(1, 0.34, 1).deleteAttribute("uv"), d.water, 0, -0.045, 0));
  crown.position.copy(root).add(new THREE.Vector3(0.015, -0.03, 0));
  const swing = group(at(moon(0.062, d.metal, { wide: 0.03, open: 1.9 }), 0, -0.088, 0.008), thread, fish, crown);
  const front = group(jumpRing(0.028, 0.009, chrome), swing);
  formLife(front, {
    seed: 180, head: face, up: UP, down: DOWN, tilt: 0.12, body: body.trunk, snore: [0.45, 0.35, 0.3],
    lights: [{ parent: head, at: [face.blow[0], face.blow[1] + 0.2, face.blow[2]], colour: SHINE, size: 1.5, base: 0.36 }],
    more: piece => f => {
      // It has only just left the water: its arms beat once at the top of it, its flukes work, the crown rises and falls.
      const leap = Math.sin(f.t * 1.5), k = f.awake;
      piece.turn(swing, 0, Math.sin(f.c * 0.45) * 0.16, leap * 0.05 + f.joy * Math.sin(f.t * 7) * 0.08);
      piece.turn(body.tail, Math.sin(f.t * 1.5 + 0.8) * 0.3 * (1 + f.joy), 0, 0);
      body.fins.forEach((fin, i) => piece.turn(fin, 0, 0, (i ? 1 : -1) * (Math.sin(f.t * 1.5 - 0.6) * 0.24 * k + f.joy * 0.4)));
      piece.size(crown, 1 + leap * 0.04, 0.94 + Math.max(leap, f.joy) * 0.16, 1 + leap * 0.04);
    },
  });
  delete head.userData.closeLook;
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 巡游鯨: swimming above her ring, blowing a fountain of stars. */
function buildCruising(): FormPiece {
  const d = whaleDress({ scale: 0.046, stars: 0.62, metalScale: 0.02 });
  const face = whaleHead(2, d, { scale: 0.42, at: [0, 0, 0.06], calm: calmFor(2) }), { head } = face.look;
  const UP = [0, 0.01, 0] as const, DOWN = [0, -0.02, 0.01] as const;
  face.look.group.position.set(...UP);
  face.face.rotation.y = 0.16;
  const body = whaleBody(0.86, 0.2, d, { flukes: 0.36, arms: 0.42, rise: 0.2 });
  body.trunk.add(constellation(DIPPER.map(([t, a, r]) => ({ ...body.spine(t, a, 0.001), r: 0.024 * r })), d.light, d.jewel, JOINS, { wide: 0.004, on: body.lay }));
  // A star at its brow, a crescent under it, silver along its jaw.
  const brow = face.on([0, 0.2, 0.1], [0, 0.8, 1], 0.9, 0.01);
  head.add(turned(at(group(gemStar(0.125, d.metal, d.jewel), at(moon(0.15, d.metal, { wide: 0.05, open: 2.4 }), 0, 0.02, -0.012)), ...brow), -0.72));
  const blow = at(fountain(0.95, d.water, 9), ...face.blow);
  head.add(blow);
  // A band of silver round its tail, where its flukes spring from.
  const band = at(turned(cast(collar(0.056, 0.05, d.metal, 14).geometry, d.metal), -Math.PI / 2 + 0.3), 0, 0.157, -0.79);
  const swimmer = group(body.trunk, body.tail, ...body.fins, band, face.face);
  // Swimming across the top of her ring, toward the reader and a little down its curve.
  swimmer.rotation.set(0.3, -0.8, 0.1);
  body.tail.rotation.set(0.78, 0, 0);
  swimmer.position.set(0.06, 0.42, 0.05);
  const front = group(swimmer);
  finerSkin(front);
  formLife(front, {
    seed: 181, head: face, up: UP, down: DOWN, body: body.trunk,
    float: [{ part: swimmer, amp: 0.035, speed: 0.7 }],
    lights: [{ parent: head, at: [face.blow[0], face.blow[1] + 0.7, face.blow[2]], colour: SHINE, size: 1.1, base: 0.4 }],
    more: piece => f => {
      // Its tail is what moves it: up, and slowly down; every so often it blows.
      piece.turn(body.tail, Math.sin(f.t * 1.6) * 0.3 * (1 + f.joy), 0, 0);
      piece.turn(band, Math.sin(f.t * 1.6) * 0.1 * (1 + f.joy), 0, 0);
      body.fins.forEach((fin, i) => piece.turn(fin, Math.sin(f.t * 0.9 + 0.5) * 0.08, 0, (i ? 1 : -1) * (Math.sin(f.t * 1.2) * 0.2 + f.joy * 0.3)));
      const blowing = f.act(4, 8, 2.4), u = blowing >= 0 ? Math.sin(Math.PI * blowing) : 0;
      piece.size(blow, 0.9 + 0.1 * Math.max(u, f.joy), 0.72 + 0.28 * Math.max(u, f.joy), 0.9 + 0.1 * Math.max(u, f.joy));
    },
  });
  return ringForm(front, 108, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/** A lance up +Y, held at the origin: silver wound with light, its head a star with one ray drawn out into a blade. */
function starLance(d: WhaleDress) {
  const shaft = shapes.cylinder(0.0125, 0.0145, 1.46, 10);
  const wound = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const a = i * 0.62, y = -0.12 + i * 0.017; return new THREE.Vector3(Math.cos(a) * 0.0155, y, Math.sin(a) * 0.0155); })), 44, 0.0026, 4);
  wound.deleteAttribute("uv");
  return group(
    cast(shaft, d.metal, 0xb9c6e8).translateY(0.07), mesh(wound, d.light),
    ...[-0.65, -0.15, 0.2, 0.6, 0.78].map((y, i) => at(cast(collar(i ? 0.0185 : 0.021, 0.032, d.metal, 10).geometry, d.metal), 0, y, 0)),
    at(mesh(bladeCut(0.46, [[0, 0.012], [0.14, 0.026], [0.34, 0.034], [0.66, 0.02], [0.9, 0.007]], 0.017), d.jewel), 0, 0.9, 0),
    at(star(0.15, d.metal, { points: 4, thin: 0.2, short: 0.42, thick: 0.02 }), 0, 0.9, 0),
    at(moon(0.082, d.metal, { wide: 0.03, thick: 0.014, open: 2.2 }), 0, 0.865, 0),
    ...[1, -1].map(z => at(setGem(0.024, d.jewel, d.metal, { sides: 10, claws: 4 }), 0, 0.9, z * 0.012)).map((gem, i) => (i ? turned(gem, 0, Math.PI) : gem)).map(silvered(d)),
    at(turned(mesh(bladeCut(0.1, [[0, 0.01], [0.4, 0.014], [0.8, 0.006]], 0.011), d.jewel), Math.PI), 0, -0.66, 0),
  );
}
/** `setGem` gives its setting no colour of its own: silver carries its in its points. */
const silvered = (d: WhaleDress) => <T extends THREE.Object3D>(one: T): T => { one.traverse(part => { if (part instanceof THREE.Mesh && part.material === d.metal && !part.geometry.getAttribute("color")) cast(part.geometry, d.metal, SILVER); }); return one; };

/** A map of the stars for a shield, its face to +Z: a round window in a ring marked off in degrees, the path of the sun across it, a constellation on it. */
function starMap(r: number, d: WhaleDress) {
  const bend = { x: r * 2.4, y: r * 2.4 }, thick = r * 0.1, up = (x: number, y: number) => thick * 1.06 - (x * x + y * y) / (2 * r * 2.4);
  const ticks = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, l = i % 6 ? 0.07 : 0.15; return line([[Math.sin(a) * r * 0.98, Math.cos(a) * r * 0.98], [Math.sin(a) * r * (0.98 - l / 2), Math.cos(a) * r * (0.98 - l / 2)], [Math.sin(a) * r * (0.98 - l), Math.cos(a) * r * (0.98 - l)]], r * 0.014, r * 0.03, d.metal, { bend, lift: thick, steps: 2 }); });
  const ring = (cx: number, cy: number, far: number) => edge(round(far, 34).map(([x, y]) => [x + cx, y + cy] as const), r * 0.013, thick * 0.35, d.metal, { bend, ridge: true });
  const chart = ([[-0.46, 0.34], [-0.16, 0.5], [0.1, 0.24], [-0.22, 0.04], [0.36, -0.06], [0.2, -0.42], [0.56, -0.34]] as const).map(([x, y], i) => ({ at: [x * r, y * r, up(x * r, y * r)] as V3, out: [0, 0, 1] as V3, r: r * (i % 2 ? 0.05 : 0.068) }));
  return group(
    sky(round(r, 32), thick, d.metal, { bend, seed: 4 }), edge(round(r * 1.02, 32), r * 0.075, thick * 1.15, d.metal, { bend }),
    ...ticks, at(ring(0, 0, r * 0.62), 0, 0, thick), at(ring(r * 0.12, r * 0.1, r * 0.4), 0, 0, thick * 1.02),
    constellation(chart, d.light, d.jewel, [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [5, 6], [6, 4]], { wide: r * 0.011 }),
    // Eight rays out of its rim, the four of the compass long.
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, long = i % 2 ? 0.2 : 0.4, one = plate([[-0.07 * r, 0], [0, long * r], [0.07 * r, 0], [0, -0.05 * r]], r * 0.05, d.metal, { middle: [0, long * r * 0.25] }); one.rotation.z = -a; one.position.set(Math.sin(a) * r * 1.02, Math.cos(a) * r * 1.02, -thick * 0.4); return one; }),
  );
}

/* 星艦領航員: beside her, upright on its flukes: a galaxy at its breast, a map of the stars for a shield, a cloak of night. */
function buildNavigator(): FormPiece {
  const d = whaleDress({ scale: 0.03, stars: 0.62, metalScale: 0.014 });
  const trunk = [
    tube(d.back, [[0, 0.78, -0.02], [0, 0.94, -0.005], [0, 1.08, 0], [0, 1.22, -0.01]], [0.16, 0.155, 0.185, 0.14], 12, 10),
    ball(d.back, [0, 1.12, -0.01], [0.235, 0.14, 0.15]),
    ball(d.belly, [0, 1.02, 0.05], [0.14, 0.2, 0.125]),
    ...SIDES.map(side => ball(d.back, [side * 0.215, 1.175, -0.01], [0.085, 0.085, 0.085])),
  ];
  const neck = [tube(d.back, [[0, 1.18, -0.02], [0, 1.32, -0.02], [0, 1.46, -0.02]], [0.15, 0.15, 0.18], 7, 10), tube(d.belly, [[0, 1.14, 0.06], [0, 1.3, 0.07], [0, 1.42, 0.09]], [0.12, 0.12, 0.13], 7, 10)];
  // Its tail, down and forward to where it stands on it.
  const lower: V3[] = [[0, 0.86, -0.015], [0, 0.62, 0.0], [0.01, 0.4, -0.085], [0.02, 0.22, -0.115], [0.03, 0.1, -0.04], [0.03, 0.065, 0.08]];
  const stem = [tube(d.back, lower, [0.16, 0.185, 0.145, 0.1, 0.066, 0.046], 24, 12), tube(d.belly, lower.slice(0, 5).map(([x, y, z], i) => [x, y, z + [0.035, 0.055, 0.05, 0.036, 0.014][i]] as V3), [0.1, 0.112, 0.08, 0.05, 0.034], 18, 10)];
  const foot = turned(at(group(flukes(0.37, d, { up: 0.08 })), 0.03, 0.062, 0.09), 0.06, Math.PI + 0.1, 0);
  const on = surfaceOf([...trunk, ...stem]);

  // At its breast a galaxy, in a frame of silver with wings like a compass card's.
  const breast = on([0, 1.05, 0], [0, 0.05, 1], 0.6);
  const chest: Bend = { x: 0.26, y: 0.34 };
  const card = mirrored([[0, 0.135], [0.08, 0.125], [0.19, 0.15], [0.225, 0.07], [0.175, -0.02], [0.12, -0.1], [0.05, -0.16], [0, -0.215]]);
  const cuirass = turned(at(group(
    plate(card, 0.026, d.metal, { bend: chest, middle: [0, 0.0] }), edge(card, 0.0085, 0.014, d.metal, { bend: chest }),
    ...SIDES.flatMap(side => [
      at(framed(([[0.115, 0.085], [0.185, 0.11], [0.2, 0.065], [0.155, 0.0], [0.125, 0.02]] as const).map(([x, y]) => [x * side, y] as const), 0.009, d.metal, { bend: chest, seed: side + 5, wide: 0.004 }), 0, 0, 0.017),
      line([[side * 0.02, -0.17], [side * 0.075, -0.11], [side * 0.14, -0.035]], 0.006, 0.008, d.metal, { bend: chest, lift: 0.022, steps: 6 }),
    ]),
    at(galaxy(0.098, d.metal, d.jewel, { bend: chest, seed: 2 }), 0, 0.012, 0.018),
  ), 0, 1.07, breast[2] + 0.012), -0.04);
  // Three plates under it, lapped, and a belt; needles of a compass for a skirt.
  const belly = [0, 1].map(i => { const y = 0.885 - i * 0.05, p = on([0, y, 0], [0, 0, 1], 0.6), w = 0.135 - i * 0.006; return at(plate(mirrored([[0, 0.034], [w * 0.7, 0.03], [w, 0.004], [w * 0.62, -0.03], [0, -0.048]]), 0.014, d.metal, { bend: { x: 0.17 } }), 0, y, p[2] + 0.006 - i * 0.002); });
  const hip = (a: number, r: number): V3 => [Math.sin(a) * r, 0.79, Math.cos(a) * r * 0.97 - 0.005];
  const belt = studs(Array.from({ length: 22 }, (_, i) => hip((i / 22) * Math.PI * 2, 0.192)), 0.0125, d.metal);
  const skirt = [-2.5, 2.5, -1.6, 1.6, -0.8, 0.8, 0].map((i, n) => {
    const a = i * 0.72, way: V3 = [Math.sin(a), 0, Math.cos(a)], h = i ? 0.25 - Math.abs(i) * 0.012 : 0.32, p = hip(a, 0.2 + n * 0.0022);
    return stood(at(needle(i ? 0.11 : 0.125, h, d, { x: 0.16 }, n), p[0] + way[0] * 0.03, p[1] - h * 0.28, p[2] + way[2] * 0.03), [-way[0] * 0.3, 1, -way[2] * 0.3], [way[0], 0.3, way[2]]);
  });
  const buckle = at(gemStar(0.05, d.metal, d.jewel), 0, 0.79, 0.205);

  const arms = SIDES.map(side => {
    // A crescent over a shoulder of lapped silver, a star at its middle.
    const pauldron = turned(at(group(
      ...[2, 1, 0].map(i => {
        const w = 0.124 - i * 0.016, outline = mirrored([[0, 0.062], [w * 0.62, 0.056], [w, 0.014], [w * 0.9, -0.022], [w * 0.5, -0.05], [0, -0.084]]), bend: Bend = { x: 0.082, y: 0.13 };
        return turned(at(group(plate(outline, 0.013, d.metal, { bend }), edge(outline, 0.005, 0.009, d.metal, { bend })), 0, 0.03 - i * 0.062, 0.016 - i * 0.011), -0.3 + i * 0.17);
      }),
      turned(at(group(framed(mirrored([[0, 0.042], [0.052, 0.034], [0.07, 0.006], [0.036, -0.022], [0, -0.05]]), 0.006, d.metal, { bend: { x: 0.084, y: 0.14 }, seed: side + 8, wide: 0.0034 }), at(star(0.026, d.metal, { thick: 0.006 }), 0, 0.004, 0.009)), 0, 0.032, 0.028), -0.3),
    ), side * 0.05, 0.02, 0.028), -0.1, side * 0.74, side * -0.16);
    const bracer = turned(at(needle(0.085, 0.15, d, { x: 0.06 }, side + 3), side * 0.045, -0.27, 0.072), -0.75, side * 0.42, 0);
    const arm = group(...softArm(d.back, d.back, side, [0.085, 0.066, 0.05, 0.042]), bracer, pauldron);
    arm.position.set(side * 0.27, 1.175, -0.005);
    arm.rotation.z = side * 0.26;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const lance = starLance(d);
  lance.position.set(0, -0.435, 0.152);
  lance.rotation.set(0.04, 0, 0.28);
  swordArm.add(lance);
  const map = starMap(0.225, d);
  map.position.set(0.03, -0.39, 0.215);
  map.rotation.set(-0.04, 0.3, -0.26);
  shieldArm.add(map);

  const face = whaleHead(3, d, { scale: 0.56, at: [0, 1.5, 0.05], calm: calmFor(3) }), { head } = face.look;
  face.face.rotation.y = 0.28;
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // A navigator's circlet: a window over its brow, a star rising from it, two needles swept back along its temples.
  const browAt = face.on([0, 0.2, 0.1], [0, 0.5, 1], 0.9, 0.012), bent: Bend = { x: 0.42, y: 0.6 };
  const diadem = mirrored([[0, 0.12], [0.1, 0.085], [0.24, 0.1], [0.3, 0.045], [0.18, 0.0], [0.08, -0.035], [0, -0.13]]);
  head.add(turned(at(group(
    plate(diadem, 0.03, d.metal, { bend: bent }), edge(diadem, 0.0125, 0.016, d.metal, { bend: bent }),
    at(framed(mirrored([[0, 0.07], [0.07, 0.045], [0.15, 0.06], [0.11, 0.01], [0.045, -0.02], [0, -0.075]]), 0.012, d.metal, { bend: bent, wide: 0.006, seed: 7 }), 0, 0, 0.022),
    at(gemStar(0.105, d.metal, d.jewel), 0, 0.02, 0.046),
  ), ...browAt), -0.52));
  for (const side of SIDES) for (const i of [0, 1]) {
    const p = face.on([side * 0.2, 0.16 - i * 0.04, -0.06], [side, 0.55 - i * 0.5, 0], 1, 0.0);
    head.add(stood(at(plate([[-0.045, 0], [-0.03, 0.2], [0, 0.42 - i * 0.12], [0.03, 0.2], [0.045, 0], [0, -0.06]], 0.02, d.metal, { middle: [0, 0.08] }), ...p), [side * 0.42, 0.72 - i * 0.34, -0.72], [side, 0.2, 0.3]));
  }
  const cloth = silver({ both: true, rays: 0, lit: 0.8 });
  const cloak = at(group(nightCloak({ from: [-0.2, 0, 0], to: [0.2, 0, 0], length: 0.98, flare: 0.85, back: 0.24, folds: 4, seed: 3 }, cloth)), 0, 1.24, -0.12);
  const clasps = SIDES.map(side => at(gemStar(0.05, d.metal, d.jewel), side * 0.19, 1.262, 0.035));
  const body = group(...trunk, ...neck, cuirass, ...belly, belt, buckle, ...clasps);
  const front = group(...stem, foot, ...skirt, body, ...arms, face.face, cloak);
  finerSkin(front);
  formLife(front, {
    seed: 183, head: face, up: UP, down: DOWN, body, swordArm, shieldArm, weapon: lance,
    lights: [{ at: [0, 1.08, breast[2] + 0.14], colour: SHINE, size: 0.32, base: 0.6 }, { parent: lance, at: [0, 0.95, 0.04], colour: 0xe0f0ff, size: 0.3, base: 0.45 }],
    more: piece => f => {
      piece.turn(foot, Math.sin(f.t * 1.2) * 0.07 * (1 + f.joy * 2), 0, Math.sin(f.t * 0.7) * 0.04);
      piece.turn(cloak, Math.sin(f.t * 0.8) * 0.035 + f.joy * 0.14, 0, Math.sin(f.t * 0.6 + 1) * 0.03);
    },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 宇宙鯨: behind her, risen out of the water: its arms as wide as wings, a crescent for a crown, its great tail lifted. */
function buildCosmic(): FormPiece {
  const d = whaleDress({ scale: 0.034, stars: 0.78, pleats: 1.15, lit: 1.05, metalScale: 0.012, metalLit: 1.05 });
  const line1: V3[] = [[0, 1.0, -0.02], [0, 0.62, 0.02], [0.01, 0.16, 0.02], [0.08, -0.34, -0.04], [0.33, -0.78, -0.18], [0.76, -0.92, -0.38], [1.14, -0.66, -0.56], [1.34, -0.2, -0.66], [1.34, 0.24, -0.7]];
  const radii = [0.33, 0.43, 0.49, 0.42, 0.325, 0.245, 0.175, 0.12, 0.085];
  const chest = [tube(d.back, line1, radii, 46, 14)];
  // Its throat and its belly: pale, toward the reader, and on under its tail.
  const throat = tube(d.belly, [[0, 0.98, 0.14], [0, 0.6, 0.2], [0.01, 0.16, 0.21], [0.07, -0.22, 0.15], [0.24, -0.52, 0.05]], [0.27, 0.35, 0.385, 0.33, 0.2], 22, 14);
  const shoulders = SIDES.map(side => ball(d.back, [side * 0.34, 0.5, -0.02], [0.2, 0.22, 0.2]));
  const flesh = [...chest, throat, ...shoulders], on = surfaceOf(flesh);
  const tail = at(group(flukes(0.9, d, { up: 0.2, rows: 36 })), ...line1[8]);
  // Lifted out of the water, their face to the reader.
  tail.rotation.set(1.2, 0.1, -0.12);

  const film = finFilm({ ray: 0xd8ecff, glow: 0x4a58d8, clear: 0.62, lit: 0.9 });
  const wings = SIDES.map(side => {
    const l = 1.36;
    const pivot = group(
      flipper(l, side, d, { wide: 0.2, thick: 0.28, sweep: 0.16, knobs: 8 }),
      // Light trailing from them, as water does when they lift.
      group(veil({ root: [[side * l * 0.16, -0.02, -0.08], [side * l * 0.96, 0, -0.12]], from: [side * -0.1, -1, -0.25], to: [side * 0.42, -0.95, -0.2], length: u => 0.4 + 0.26 * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.8, fall: [side * 0.12, -0.12, -0.06], ruffle: 0.05, folds: 3.2, rays: 19, seed: side + 4, colours: VEIL, rows: 9, cols: 30 }, film)),
    );
    pivot.position.set(side * 0.36, 0.5, 0);
    pivot.rotation.set(-0.5, side * -0.12, side * 0.52);
    return pivot;
  });

  // A breastplate that is a galaxy, its arms in silver; a collar of needles over it.
  const core = on([0, 0.3, 0], [0, 0.04, 1], 1.1), bend: Bend = { x: 0.46, y: 0.62 };
  const heart = turned(at(galaxy(0.205, d.metal, d.jewel, { bend, seed: 6, arms: 3, thick: 0.036 }), core[0], core[1], core[2] + 0.018), -0.02);
  const necklace = [-3, 3, -2, 2, -1, 1, 0].map((i, n) => {
    const a = i * 0.36, h = [0.36, 0.33, 0.3, 0.25][Math.abs(i)], p = on([Math.sin(a) * 0.1, 0.66 - (1 - Math.cos(a)) * -0.1, 0], [Math.sin(a), 0, Math.cos(a)], 1.1, 0.012);
    return stood(at(needle(0.17, h, d, { x: 0.24, y: 0.5 }, n + 2), p[0], p[1], p[2] + n * 0.0015), [Math.sin(a) * -0.5, 1, 0.06], [Math.sin(a), 0.05, Math.cos(a)]);
  });
  // Its own constellation along its flank and up its tail.
  const path = new THREE.CatmullRomCurve3(line1.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const stars = constellation(([[0.55, 1.5, 1], [0.63, 1.0, 0.8], [0.7, 1.6, 1.1], [0.78, 1.05, 0.8], [0.86, 1.5, 0.9], [0.93, 1.0, 0.7]] as const).map(([t, a, r]) => {
    const p = path.getPoint(t), w: V3 = [Math.sin(a) * 0.7, -Math.cos(a) * 0.2 + 0.15, 1];
    return { at: on([p.x, p.y, p.z], w, 0.6, 0.002), out: w, r: 0.034 * r };
  }), d.light, d.jewel, undefined, { wide: 0.0055 });

  const face = whaleHead(4, d, { scale: 0.94, at: [0, 1.1, 0.16], calm: calmFor(4) }), { head } = face.look;
  face.face.rotation.y = 0.24;
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // A crescent on its crown, its horns up, a star held between them; a circlet of rays below it.
  const browAt = face.on([0, 0.2, 0.1], [0, 0.55, 1], 0.9, 0.012), curl: Bend = { x: 0.42, y: 0.6 };
  const band = mirrored([[0, 0.1], [0.12, 0.075], [0.26, 0.1], [0.34, 0.04], [0.2, -0.015], [0.09, -0.045], [0, -0.14]]);
  head.add(turned(at(group(
    plate(band, 0.03, d.metal, { bend: curl }), edge(band, 0.013, 0.017, d.metal, { bend: curl }),
    at(framed(mirrored([[0, 0.055], [0.08, 0.035], [0.17, 0.055], [0.13, 0.0], [0.05, -0.025], [0, -0.085]]), 0.012, d.metal, { bend: curl, wide: 0.006, seed: 9 }), 0, 0, 0.022),
    at(gemStar(0.09, d.metal, d.jewel), 0, -0.005, 0.046),
  ), ...browAt), -0.56));
  const peak = face.on([0, 0.1, -0.02], [0, 1, 0.02], 0.9, 0);
  head.add(
    turned(at(group(at(moon(0.4, d.metal, { wide: 0.13, thick: 0.045, open: 2.0, steps: 26 }), 0, 0.37, 0), at(gemStar(0.17, d.metal, d.jewel, { points: 4 }), 0, 0.5, 0)), ...peak), -0.16),
    ...[-2, -1, 1, 2].map(i => { const p = face.on([i * 0.075, 0.1, 0.02], [i * 0.36, 1, 0.1], 0.9, -0.01); return stood(at(plate([[-0.032, 0], [0, 0.3 - Math.abs(i) * 0.05], [0.032, 0], [0, -0.04]], 0.022, d.metal, { middle: [0, 0.06] }), ...p), [i * 0.34, 1, -0.16], [0, 0.2, 1]); }),
  );
  const body = group(...flesh, heart, ...necklace, stars);
  const front = group(body, tail, ...wings, face.face);
  finerSkin(front);
  formLife(front, {
    seed: 187, head: face, up: UP, down: DOWN, body,
    wings: wings.map((pivot, i) => ({ pivot, side: i ? 1 : -1, amp: 0.1, speed: 0.45, joy: 0.28 })),
    lights: [{ at: [core[0], core[1], core[2] + 0.2], colour: 0xbfe0ff, size: 0.7, base: 0.75 }, { parent: head, at: [peak[0], peak[1] + 0.5, peak[2] + 0.1], colour: 0xdcecff, size: 0.55, base: 0.45 }],
    more: piece => f => piece.turn(tail, Math.sin(f.t * 0.9) * 0.16 * (1 + f.joy), 0, Math.sin(f.t * 0.6) * 0.05),
  });
  return behindForm(front);
}

export const STAR_WHALE_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCruising, 3: buildNavigator, 4: buildCosmic };
