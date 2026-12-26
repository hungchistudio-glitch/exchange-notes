import * as THREE from "three";

import { TUBE_FRONT, TUBE_RADIUS } from "../anatomy";
import { group, mesh, phys } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { ball, tube, type V3 } from "../souls/foxShape";
import { stood, surfaceOf } from "../souls/seaShape";
import { BACK, clockHand, CREAM, crystalSeam, dressOf, FLESH, footOf, honeyGeode, HONEY, hourFace, houseOf, NIGHT, plate, SLATE, snailHead, snailLives, visor, type Dress } from "../souls/snailShape";
import { alongWhorl, flaked, growths, nightOpal, skyTurns, turnedStone, whorl } from "../souls/stoneShape";
import { TAU } from "../souls/soul";
import type { FormPiece } from "./crystal";
import { calmFor } from "./eyes";
import { bladeCut, collar, growthCut, mirrored, setGem, type V2 } from "./jewels";
import { at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The snail's forms (Chi, 2026-12-12): 慢步騎士 → 銀河螺守護.
   Slow and steady: its shell keeps time, and at last it keeps the stars.

     0 寶寶   walking her brow (companions.ts)
     1 少年   螺旋蝸牛: drawn in under a house of clear amber too big for it,
              round as a ball, looking out from its door
     2 成年   時鐘蝸牛: sliding along the top of her ring, a clock in its shell
              that tells her own hour
     3 完全體 慢步騎士: beside her on its one foot, in mail wound round it as its
              shell is, a clock's hand for a lance, a sundial for a shield
     4 究極體 銀河螺守護: behind her, its shell grown into a night opal with a
              galaxy turning in it

   Made finer (Chi, 2026-12-15: 石 黑曜岩與晶洞 · 螺紋甲、日晷盾):
   souls/snailShape.ts is its shape and what it is of, souls/stoneShape.ts the
   stone.
   ========================================================= */

const SIDES = [-1, 1] as const;

// ------------------------------------------------------------- 1 少年

/** What its house is of while it is young: amber, smooth as a drop of honey, its colours in its points. (As ice, cut in facets, its great whorl was a mosaic.) */
const amberHouse = (): Dress["house"] => phys(0xffffff, { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, vertexColors: true, side: THREE.DoubleSide, emissive: 0xff7a10, emissiveIntensity: 0.1, envMapIntensity: 1.15 }) as unknown as Dress["house"];

/* 螺旋蝸牛 (made again, Chi, 2026-12-25: 不應該有相似的進化): its house has grown first, to clear amber, and is more than
   it can fill. It has drawn itself in under it, round as a ball, and looks out from its door with its two horns up. */
function buildYoung(): FormPiece {
  const d = { ...dressOf({ lit: 0.66, scale: 0.015 }), house: amberHouse() }, main = d.skin(FLESH), pale = d.skin(CREAM, true);
  const light = new THREE.Color(0xf79a26), honey = new THREE.Color(0xc84c06), deep = new THREE.Color(0x4e1402);
  // Darker toward its first turns, down in its seam, and in fine lines across it, a line for every rest it took.
  const home = houseOf(d, { rows: 128, around: 20, colour: (t, v, c) => { c.copy(light).lerp(honey, 0.35 + 0.65 * (1 - t) + 0.25 * Math.sin(t * 9 + v)).lerp(deep, Math.min(0.86, Math.abs(v) ** 5 * 0.75 + Math.max(0, 1 - t * 1.6) * 0.45 + Math.max(0, Math.sin(t * 128)) ** 6 * 0.42)); } });
  const tip = Math.max(...[-1, -0.5, 0, 0.5, 1].map(v => home.on(0.02, v, 0).at[2])) - 0.002;
  const house = group(home.shell, crystalSeam(home, d.crystal, { from: 0.55, to: 0.985, n: 16, v: 0.72, r: 0.0105, h: 0.05, seed: 1 }), alongWhorl(home, 0.1, 0.985, 0.56, 0.0042, d.gold, { lift: 0.001, steps: 54, sides: 4 }), at(setGem(0.018, d.crystal, d.gold, { sides: 8, claws: 5 }), 0, 0, tip));
  house.position.set(0.045, 0.3, -0.03);
  house.rotation.set(0, -0.4, 0.62);
  house.scale.setScalar(1.92);
  // Hardly more of it out than its face: a short foot drawn up under its house, and the roll of its mantle round the door.
  const line: readonly V3[] = [[0.2, 0.016, 0], [0.1, 0.034, 0], [-0.02, 0.046, 0], [-0.13, 0.05, 0], [-0.22, 0.044, 0]];
  const body = group(tube(main, line, [0.014, 0.05, 0.068, 0.07, 0.044], 18, 12),
    ...SIDES.map(side => tube(pale, Array.from({ length: 8 }, (_, i): V3 => { const u = i / 7; return [0.19 - u * 0.4, 0.01 + Math.sin(i * 2.4) * 0.004, side * (0.018 + 0.062 * Math.sin(u * Math.PI * 0.9))]; }), [0.009, 0.0165, 0.011], 16, 7)));
  const soft = group(tube(main, [[-0.04, 0.09, 0], [-0.11, 0.125, 0], [-0.18, 0.145, 0]], [0.08, 0.086, 0.074], 7, 11));
  const face = snailHead(1, d, { scale: 0.215, at: [-0.235, 0.165, 0.02], long: 0.62, calm: calmFor(1) });
  face.face.rotation.y = -Math.PI / 2 + 0.95;
  const UP = [0, 0.02, 0.02] as const, DOWN = [0, -0.05, -0.12] as const;
  face.look.group.position.set(...UP);
  const snail = group(finerSkin(group(body, soft, face.face, house), 5200));
  // Mounted as the little one is (companions.ts, buildSnail): walking the upper edge of her brow, three quarters to the reader.
  const path = group(group(snail)), lean = 0.62, out = new THREE.Vector3(Math.cos(lean), Math.sin(lean), 0), way = new THREE.Vector3(0, 0, 1);
  path.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(way, out, new THREE.Vector3().crossVectors(way, out)));
  path.position.set(Math.cos(lean) * (TUBE_RADIUS + 0.034), Math.sin(lean) * (TUBE_FRONT + 0.034), 0);
  path.userData.stands = 0.7;
  snail.scale.setScalar(1.3);
  const front = group(path);
  formLife(front, {
    seed: 150, head: face, up: UP, down: DOWN, tilt: 0.1, body: soft, snore: [0.3, 0.6, 0.3],
    lights: [{ parent: house, at: [0, 0, 0.08], colour: HONEY, size: 0.34, base: 0.4 }],
    more: piece => {
      const lives = snailLives(piece, face, 150);
      return f => {
        lives(f);
        // Its house is too big for it: it rocks with every breath, and comes down over its eyes when it is shy.
        const shy = f.act(7, 6, 2.6), k = shy >= 0 ? Math.sin(shy * Math.PI) ** 2 * f.awake : 0;
        piece.turn(house, 0, 0, Math.sin(f.t * 1.1) * 0.035 + k * 0.16 + (1 - f.awake) * 0.1);
        piece.size(snail, 1 + Math.sin(f.t * 1.1) * 0.012, 1 - Math.sin(f.t * 1.1) * 0.012 + f.joy * 0.05, 1);
        piece.turn(snail, 0, 0, Math.sin(f.c * 0.4) * 0.05 * f.awake);
      };
    },
  });
  delete face.look.head.userData.closeLook;
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/** Ten past ten, as a clock is set in a window: where hands are built, and how far from there to the hour it is. */
const SHOWN = { hour: 10 + 10 / 60, minute: 10 / 60 };
const handAt = (turns: number) => -turns * TAU;

/* 時鐘蝸牛: sliding along the top of her ring, a clock in its shell that keeps her own time. */
function buildClockSnail(): FormPiece {
  const d = dressOf({ lit: 0.68, scale: 0.024, mended: 0.3 }), main = d.skin(FLESH), pale = d.skin(CREAM, true), back = d.skin(BACK), SCALE = 1.6;
  const foot = at(group(...footOf(d, 0.82, 0.078, { r: 0.8 })), -0.055, 0.008, 0);
  const soft = group(tube(main, [[0.1, 0.07, 0], [0.114, 0.18, -0.01], [0.114, 0.31, -0.03]], [0.088, 0.096, 0.094], 8, 11), tube(d.skin(0xf6d2a8, true), Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8) * TAU; return [0.114 + Math.cos(a) * 0.1, 0.285 + Math.cos(a) * -0.006, -0.03 + Math.sin(a) * 0.104]; }), [0.021, 0.0225, 0.021], 22, 7));
  // Its house, its spiral side to the reader, and a clock let into the middle of that.
  const home = houseOf(d, { spire: -0.34 }), K = 1.74, turn = group(home.shell);
  turn.scale.setScalar(K);
  turn.rotation.y = Math.PI;
  turn.add(
    crystalSeam(home, d.crystal, { from: 0.765, to: 0.975, n: 12, v: -0.42, r: 0.0115, h: 0.05, seed: 2 }),
    growths([0.878, 0.895, 0.912, 0.929, 0.946, 0.962, 0.976].map((t, i): readonly [V3, V3, number, number] => { const p = home.on(t, 0, -0.004), k = 1 - Math.abs(i - 2.6) * 0.16; return [p.at, p.out, 0.0135 * k, 0.078 * k]; }), d.crystal, 4),
    alongWhorl(home, 0.5, 0.99, -0.24, 0.0045, d.gold, { lift: 0.001, steps: 54, sides: 4 }),
  );
  const R = 0.108, face1 = hourFace(d, R, { seed: 4 }), hours = clockHand(d, R * 0.56, 0.0056), minutes = clockHand(d, R * 0.84, 0.0044);
  hours.position.z = R * 0.1; minutes.position.z = R * 0.15;
  hours.rotation.z = handAt(SHOWN.hour / 12); minutes.rotation.z = handAt(SHOWN.minute);
  const drum = turned(at(collar(R * 1.0, 0.075, d.gold, 24), 0, 0, -0.06), Math.PI / 2);
  const clock = at(group(face1, drum, hours, minutes, at(setGem(0.0125, d.crystal, d.gold, { sides: 8, claws: 0 }), 0, 0, R * 0.2)), 0, 0, 0.15);
  const house = at(group(turn, clock), -0.074, 0.345, -0.03);
  // Its neck up out of that, bent a little to you.
  const nape = tube(main, [[-0.05, -0.02, 0], [0.035, 0.03, 0], [0.088, 0.13, 0.0], [0.105, 0.24, 0.0]], [0.078, 0.088, 0.078, 0.08], 12, 11), chest = tube(pale, [[0.075, 0.0, 0.015], [0.145, 0.08, 0.015], [0.162, 0.18, 0.012]], [0.058, 0.058, 0.054], 8, 9), ridge = tube(back, [[-0.02, 0.06, 0], [0.02, 0.12, 0], [0.044, 0.2, 0]], [0.04, 0.046, 0.04], 8, 8);
  const face = snailHead(2, d, { scale: 0.335, at: [0.125, 0.28, 0], calm: calmFor(2), long: 1.1 });
  face.face.rotation.y = 0.34;
  const UP = [0, 0.02, 0.02] as const, DOWN = [0, -0.05, 0.04] as const;
  face.look.group.position.set(...UP);
  face.look.head.add(stood(at(honeyGeode(d, 0.1, { n: 8, seed: 2 }), ...face.on([0, 0.2, 0], [0, 0.6, 0.8], 0.9, 0.008)), [0, 1, -0.7], [0, 0.6, 0.8]));
  // A collar of obsidian, a hollow stone at the front of it.
  const breast = [nape, chest, ridge], on = surfaceOf(breast), ruff = [-2, -1, 0, 1, 2].map(i => {
    const a = 0.9 + i * 0.62, way: V3 = [Math.sin(a), 0.05, Math.cos(a)], p = on([0.092, 0.135, 0.0], way, 0.5, 0.004);
    return stood(at(plate(d, mirrored([[0, 0.034], [0.034, 0.03], [0.041, 0.0], [0.024, -0.034], [0, -0.052]]), 0.014, { bend: { x: 0.09 }, seed: i + 6, edge: 0.0042 }), ...p), [-Math.sin(a) * 0.3, 1, -Math.cos(a) * 0.3], way);
  });
  const neck = at(group(...breast, ...ruff, face.face), 0.2, 0.07, 0.01);
  neck.rotation.y = -0.3;
  const front = group(foot, soft, house, neck);
  finerSkin(front);
  formLife(front, {
    seed: 151, head: face, up: UP, down: DOWN, tilt: 0.1, body: house,
    lights: [{ parent: house, at: [0, 0, 0.22], colour: HONEY, size: 0.3, base: 0.34 }],
    more: piece => {
      const lives = snailLives(piece, face, 151, 0.3);
      return f => {
        lives(f);
        // The hands keep her own time, as the world says it is.
        piece.turn(hours, 0, 0, handAt((f.world.hour - SHOWN.hour) / 12));
        piece.turn(minutes, 0, 0, handAt((f.world.hour % 1) - SHOWN.minute));
        // A wave along its foot, as it goes nowhere in particular.
        piece.size(foot, 1 + Math.sin(f.t * 1.2) * 0.012, 1 + Math.sin(f.t * 2.4) * 0.03 * f.awake, 1);
        piece.turn(neck, 0, Math.sin(f.c * 0.4) * 0.12 * f.awake, Math.sin(f.c * 0.55) * 0.05 * f.awake);
      };
    },
  });
  return ringForm(front, 100, SCALE);
}

// ------------------------------------------------------------- 3 完全體

/** A clock's hand for a lance, up +Y, held at the origin: a shaft of obsidian collared in gold, a new moon near its end, a long point of honey crystal. */
function handLance(d: Dress) {
  const night = (y: number, c: THREE.Color) => { c.set(NIGHT).lerp(new THREE.Color(SLATE), Math.min(1, Math.max(0, y + 0.3))); };
  const moon = (r: number, wide: number) => { const g = shapes.torus(r, wide, 4, 16); g.deleteAttribute("uv"); return g; };
  return group(
    turnedStone([[0, -0.46], [0.0165, -0.44], [0.0145, -0.1], [0.0145, 0.2], [0.012, 0.52], [0, 0.52]], night, d.stone, 8),
    ...[[-0.2, 0.023], [0.13, 0.023], [0.36, 0.021], [0.5, 0.021]].map(([y, r]) => at(collar(r, 0.03, d.gold, 6), 0, y, 0)),
    mesh(moon(0.066, 0.0125), d.gold, 0, 0.6, 0), at(setGem(0.03, d.crystal, d.gold, { sides: 8, claws: 4 }), 0, 0.6, 0.004), turned(at(setGem(0.03, d.crystal, d.gold, { sides: 8, claws: 4 }), 0, 0.6, -0.004), 0, Math.PI),
    mesh(moon(0.036, 0.0085), d.gold, 0, -0.5, 0),
    at(mesh(bladeCut(0.42, [[0, 0.02], [0.12, 0.052], [0.3, 0.036], [0.62, 0.021], [0.9, 0.007]], 0.02), d.crystal), 0, 0.675, 0),
    at(collar(0.024, 0.036, d.gold, 8), 0, 0.662, 0),
    ...SIDES.map(side => turned(at(mesh(growthCut(0.011, 0.075, side + 3, 5), d.crystal), side * 0.073, 0.62, 0), 0, 0, -side * 1.1)),
  );
}

/** A sundial, looking along +Z: its gnomon stands out of it, and the shadow of that goes round. */
function sundial(d: Dress, r: number) {
  const fin = new THREE.BufferGeometry(), w = r * 0.03, a = [0, -r * 0.3, r * 0.06], b = [0, r * 0.52, r * 0.06], c = [0, r * 0.44, r * 0.62], e = [0, r * 0.3, r * 0.5];
  // (Two faces and the edge between: thin as a blade, its slope the angle of her own sky.)
  const p: number[][] = [a, b, c, e].flatMap(q => [[w, q[1], q[2]], [-w, q[1], q[2]]]);
  const index = [0, 2, 4, 0, 4, 6, 1, 5, 3, 1, 7, 5, 0, 6, 7, 0, 7, 1, 6, 4, 5, 6, 5, 7, 2, 3, 5, 2, 5, 4];
  fin.setAttribute("position", new THREE.Float32BufferAttribute(index.flatMap(i => p[i]), 3)); fin.setIndex(index.map((_, i) => i)); fin.computeVertexNormals();
  const cast = mesh(new THREE.BufferGeometry(), d.stone), line: V2[] = [[0, r * 0.7], [r * 0.045, r * 0.5], [r * 0.03, 0], [-r * 0.03, 0], [-r * 0.045, r * 0.5]];
  cast.geometry.dispose(); cast.geometry = flaked(line, r * 0.012, 0x3a2018, d.stone, { even: true, back: false }).geometry;
  cast.scale.z = 0.4;
  const shadow = at(group(cast), 0, 0, r * 0.085);
  shadow.rotation.z = handAt(SHOWN.hour / 12);
  const outer: V2[] = Array.from({ length: 24 }, (_, i) => { const x = (i / 24) * TAU, far = r * (i % 2 ? 1.2 : 1.11); return [Math.sin(x) * far, Math.cos(x) * far] as const; });
  return { shield: group(
    at(flaked(outer, r * 0.12, NIGHT, d.stone, { seed: 5, middle: [0, 0] }), 0, 0, -r * 0.06), at(hourFace(d, r, { seed: 7 }), 0, 0, r * 0.05), at(shadow, 0, 0, r * 0.14), at(mesh(fin, d.gold), 0, 0, r * 0.06),
    at(setGem(r * 0.07, d.crystal, d.gold, { sides: 8, claws: 4 }), 0, -r * 0.3, r * 0.13),
    ...Array.from({ length: 4 }, (_, i) => { const x = (i / 4) * TAU + TAU / 8; return turned(at(mesh(growthCut(r * 0.062, r * 0.34, i, 5), d.crystal), Math.sin(x) * r * 1.02, Math.cos(x) * r * 1.02, r * 0.05), 0, 0, -x); }),
  ), shadow };
}

/** Its own house, small, for a guard on its shoulder: looking along +Z, crystals out of its back. */
function shoulderShell(d: Dress, r: number, seed: number) {
  const one = houseOf(d, { r: r * 0.63, thick: r * 0.37, turns: 2.8, rows: 34, around: 8, deep: 1.2, spire: 0.9, lip: -0.5, seed, inside: undefined });
  return group(one.shell, alongWhorl(one, 0.2, 0.99, 0.56, r * 0.032, d.gold, { lift: r * 0.006, steps: 24, sides: 3 }), at(setGem(r * 0.12, d.crystal, d.gold, { sides: 8, claws: 4 }), 0, 0, r * 0.62),
    growths([0.82, 0.86, 0.9, 0.94].map((t, i): readonly [V3, V3, number, number] => { const p = one.on(t, 0.0, -r * 0.03); return [p.at, p.out, r * (0.13 - Math.abs(i - 1.6) * 0.02), r * (0.72 - Math.abs(i - 1.6) * 0.14)]; }), d.crystal, seed));
}

/** An arm from a shoulder at the origin to what it holds (about (0, -0.435, 0.15)): soft all the way, a mitten at the end of it closed round that. */
const mittArm = (main: THREE.Material, side: number) => [
  tube(main, [[0, 0, 0], [side * 0.06, -0.2, -0.02], [side * 0.02, -0.36, 0.08], [0, -0.425, 0.12]], [0.096, 0.078, 0.062, 0.05], 12, 9), ball(main, [0, -0.435, 0.125], [0.056, 0.062, 0.046]),
  ...[0.026, -0.024].map(y => tube(main, [[side * -0.034, -0.435 + y, 0.13], [side * -0.036, -0.437 + y, 0.176], [side * 0.006, -0.44 + y, 0.19], [side * 0.03, -0.442 + y, 0.172]], [0.025, 0.0245, 0.023, 0.018], 7, 7)),
];

/* 慢步騎士: beside her on its one foot, upright, in mail wound round it like its shell. */
function buildSlowKnight(): FormPiece {
  const d = dressOf({ lit: 0.74, scale: 0.03, mended: 0.38, sheen: 0.7 }), main = d.skin(FLESH), pale = d.skin(CREAM, true), back = d.skin(BACK);
  const foot = at(group(...footOf(d, 0.86, 0.125)), -0.15, 0.0, -0.17);
  foot.rotation.y = -0.84;
  const trunk = [
    ball(pale, [0.03, 0.04, 0.06], [0.23, 0.05, 0.2]), ball(main, [0.0, 0.12, 0.0], [0.2, 0.14, 0.19]),
    tube(main, [[0, 0.12, 0], [0, 0.36, -0.02], [0, 0.62, -0.03], [0, 0.86, 0], [0, 1.08, 0]], [0.19, 0.158, 0.136, 0.182, 0.15], 14, 12), ball(main, [0, 1.04, -0.01], [0.235, 0.12, 0.15]),
    tube(back, [[0, 0.3, -0.12], [0, 0.62, -0.13], [0, 1.0, -0.1]], [0.08, 0.07, 0.07], 8, 8), tube(main, [[0, 1.06, 0], [0, 1.18, 0.01], [0, 1.3, 0.02]], [0.12, 0.11, 0.13], 6, 10),
  ];
  const on = surfaceOf(trunk), PITCH = 0.142, A = 0.62;
  // Its mail: one row of obsidian wound round and round it from its foot to its breast, a cord of gold under its edge.
  const round = (a: number, y: number, lift: number) => on([0, y, -0.015], [Math.sin(a), 0, Math.cos(a)], 0.6, lift);
  const mail = Array.from({ length: 44 }, (_, k) => -2.2 + k * A).flatMap((a, k) => {
    const y = 0.3 + ((a + 2.2) / TAU) * PITCH, about = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(about) > 1.95 || y > 0.94) return [];
    return [stood(at(plate(d, mirrored([[0, 0.05], [0.05, 0.046], [0.062, 0.0], [0.04, -0.056], [0, -0.088]]), 0.02, { bend: { x: 0.15 }, seed: k, edge: 0.0058 }), ...round(a, y, 0.006)), [-Math.sin(a) * 0.26 + Math.cos(a) * 0.14, 1, -Math.cos(a) * 0.26 - Math.sin(a) * 0.14], [Math.sin(a), 0.22, Math.cos(a)])];
  });
  const tassets = [-2, -1, 0, 1, 2].map(i => { const a = i * 0.6; return stood(at(group(plate(d, mirrored([[0, 0.02], [0.066, 0.01], [0.082, -0.07], [0.056, -0.14], [0, -0.19]]), 0.024, { bend: { x: 0.18 }, seed: i + 20, edge: 0.0068, middle: [0, -0.07] }), turned(at(mesh(growthCut(0.0155, 0.06, i + 4, 5), d.crystal), 0, -0.025, 0.016), Math.PI)), ...round(a, 0.31, 0.014)), [-Math.sin(a) * 0.4, 1, -Math.cos(a) * 0.4], [Math.sin(a), 0.3, Math.cos(a)]); });
  // Over its heart a hollow stone, sawn through.
  const line: V2[] = mirrored([[0, 0.12], [0.075, 0.125], [0.148, 0.085], [0.152, 0.0], [0.105, -0.085], [0, -0.14]]);
  const breast = stood(at(honeyGeode(d, 0.14, { outline: line, bend: { x: 0.19, y: 0.6 }, n: 13, seed: 7, tall: 0.34 }), ...round(0, 0.945, 0.03)), [0, 1, 0], [0, 0.02, 1]);
  const gorget = [-2, -1, 0, 1, 2].map(i => { const a = i * 0.62; return stood(at(plate(d, mirrored([[0, 0.05], [0.048, 0.042], [0.058, 0.0], [0.034, -0.044], [0, -0.068]]), 0.019, { bend: { x: 0.14 }, seed: i + 9, edge: 0.0055 }), Math.sin(a) * 0.168, 1.12, Math.cos(a) * 0.148), [-Math.sin(a) * 0.5, 1, -Math.cos(a) * 0.5], [Math.sin(a), 0.5, Math.cos(a)]); });
  const body = group(...trunk, ...mail, ...tassets, breast, ...gorget);
  const arms = SIDES.map(side => {
    const guard = at(shoulderShell(d, 0.15, side + 4), side * 0.05, 0.035, 0.01);
    guard.rotation.set(-0.12, side * 0.42, side > 0 ? 0 : 0);
    if (side < 0) guard.scale.x = -1;
    const cuff = at(group(plate(d, mirrored([[0, 0.12], [0.052, 0.1], [0.07, 0.0], [0.046, -0.08], [0, -0.115]]), 0.024, { bend: { x: 0.075 }, seed: side + 12, edge: 0.0062 }), at(mesh(growthCut(0.017, 0.085, side + 6, 5), d.crystal), 0, 0.0, 0.02)), side * 0.09, -0.24, 0.05);
    stood(cuff, [side * 0.12, 1, -0.5], [side * 0.8, 0.2, 0.7]);
    const arm = group(...mittArm(main, side), guard, cuff);
    arm.position.set(side * 0.235, 1.05, 0.0);
    arm.rotation.z = side * 0.36;
    return arm;
  });
  const [swordArm, shieldArm] = arms;
  const lance = handLance(d);
  lance.position.set(0, -0.435, 0.15);
  lance.rotation.set(0.03, 0.2, 0.42);
  swordArm.add(lance);
  const { shield, shadow } = sundial(d, 0.19);
  shield.position.set(0.0, -0.4, 0.25);
  shield.rotation.set(-0.06, 0.22, -0.34);
  shieldArm.add(shield);
  // Its house on its back, as big as it is: it goes nowhere without it.
  const home = houseOf(d, { rows: 64, around: 11, spire: -0.5 }), house = group(home.shell,
    growths([0.872, 0.886, 0.9, 0.914, 0.928, 0.942, 0.956, 0.97, 0.984].map((t, i): readonly [V3, V3, number, number] => { const p = home.on(t, 0, -0.004), k = 1 - Math.abs(i - 4) * 0.1; return [p.at, p.out, 0.012 * k, 0.07 * k]; }), d.crystal, 8),
    alongWhorl(home, 0.7, 0.99, -0.3, 0.004, d.gold, { lift: 0.001, steps: 26, sides: 3 }));
  house.scale.setScalar(3.3);
  house.position.set(0.08, 0.98, -0.44);
  const strap = tube(main, [[0, 0.46, -0.06], [-0.1, 0.56, -0.22], [-0.26, 0.78, -0.42], [-0.27, 0.98, -0.44]], [0.13, 0.16, 0.18, 0.17], 10, 10);

  const face = snailHead(3, d, { scale: 0.56, at: [0, 1.4, 0.04], calm: calmFor(3), long: 0.95 });
  const UP = [0, 0.03, 0.03] as const, DOWN = [0, -0.05, 0.1] as const;
  face.look.group.position.set(...UP);
  visor(face, d);
  const front = group(house, strap, foot, body, ...arms, face.face);
  finerSkin(front);
  formLife(front, {
    seed: 153, head: face, up: UP, down: DOWN, swordArm, shieldArm, weapon: lance,
    lights: [{ at: [0, 0.945, 0.3], colour: HONEY, size: 0.3, base: 0.45 }, { parent: lance, at: [0, 0.9, 0], colour: HONEY, size: 0.24, base: 0.36 }],
    more: piece => { const lives = snailLives(piece, face, 153, 0.6); return f => { lives(f); piece.turn(shadow, 0, 0, handAt((f.world.hour - SHOWN.hour) / 12)); }; },
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 銀河螺守護: behind her, its shell a night opal with a galaxy turning in it, the light at the heart of it behind its head. */
function buildGalaxy(): FormPiece {
  const d = dressOf({ lit: 0.95, scale: 0.05, glow: true, mended: 0.42, sheen: 0.8 }), main = d.skin(FLESH), pale = d.skin(CREAM), back = d.skin(BACK);
  const trunk = [
    tube(main, [[0, -0.6, -0.14], [0, -0.24, -0.02], [0, 0.2, 0.04], [0, 0.5, 0.12], [0, 0.72, 0.2]], [0.47, 0.42, 0.34, 0.26, 0.25], 14, 14),
    tube(pale, [[0, -0.5, 0.12], [0, -0.1, 0.22], [0, 0.3, 0.2], [0, 0.56, 0.26]], [0.32, 0.3, 0.23, 0.17], 10, 12), tube(back, [[0, -0.2, -0.3], [0, 0.2, -0.22], [0, 0.6, -0.04]], [0.24, 0.22, 0.2], 8, 10),
  ];
  // Its foot spreads to either side of her, ruffled, its tail gone off to one side and up.
  const foot = [
    ball(main, [0, -0.66, 0.02], [0.84, 0.17, 0.42]), tube(main, [[0.4, -0.64, -0.06], [0.95, -0.74, 0.04], [1.36, -0.72, 0.16], [1.62, -0.56, 0.2]], [0.24, 0.19, 0.12, 0.05], 14, 10), ball(main, [-0.62, -0.68, 0.04], [0.42, 0.14, 0.32]),
    tube(pale, Array.from({ length: 13 }, (_, i): V3 => { const u = i / 12, a = -1.9 + u * 3.6; return [Math.sin(a) * 1.02 + u * 0.12, -0.78 + Math.sin(i * 2.5) * 0.035, 0.0 + Math.cos(a) * 0.42]; }), [0.05, 0.088, 0.095, 0.088, 0.05], 34, 8),
  ];
  const on = surfaceOf(trunk), round = (a: number, y: number, lift: number) => on([0, y, 0.05], [Math.sin(a), 0.05, Math.cos(a)], 1, lift);
  // Its mail, wound up its neck like the turns of its shell; in its breast a cave of crystal with the light on.
  const A = 0.55, mail = Array.from({ length: 58 }, (_, k) => k).flatMap(k => {
    const a = -1.6 + k * A, about = Math.atan2(Math.sin(a), Math.cos(a)), y = -0.46 + (k * A / TAU) * 0.215;
    // (None under the stone in its breast.)
    if (Math.abs(about) > 1.7 || y > 0.62 || (Math.abs(about) < 0.5 && y > -0.36 && y < 0.2)) return [];
    return [stood(at(plate(d, mirrored([[0, 0.11], [0.1, 0.1], [0.125, 0.0], [0.078, -0.11], [0, -0.175]]), 0.04, { bend: { x: 0.32 }, seed: k, edge: 0.0115 }), ...round(a, y, 0.012)), [-Math.sin(a) * 0.3 + Math.cos(a) * 0.12, 1, -Math.cos(a) * 0.3 - Math.sin(a) * 0.12], [Math.sin(a), 0.3, Math.cos(a)])];
  });
  const line: V2[] = mirrored([[0, 0.25], [0.12, 0.27], [0.245, 0.17], [0.255, 0.0], [0.19, -0.17], [0, -0.3]]);
  const breast = stood(at(honeyGeode(d, 0.26, { outline: line, bend: { x: 0.42, y: 0.9 }, n: 17, seed: 7, tall: 0.4 }), ...round(0, -0.06, 0.05)), [0, 1, 0], [0, 0.02, 1]);
  // And the rest of it goes back into its house.
  const strap = [tube(main, [[0, -0.36, -0.1], [-0.02, -0.5, -0.42], [-0.16, -0.46, -0.7], [-0.46, -0.2, -0.8]], [0.36, 0.37, 0.36, 0.33], 12, 11)];
  const body = group(...trunk, ...strap, ...foot, ...mail, breast);

  // Night laid down turn on turn, and what stands out of its back the first light.
  const opal = nightOpal({ cloud: 0x7a52ff, heart: 0xffc978, lit: 1 }), deep = new THREE.Color(0x151a44), violet = new THREE.Color(0x3a1c6e), blue = new THREE.Color(0x123e74);
  const shell = whorl({
    turns: 3.6, r: 0.95, thick: 0.56, grow: 1.94, deep: 0.62, spire: 0.5, lip: Math.PI * 1.3, flare: 0.16, rows: 104, around: 15, seed: 1, picture: 2, inside: [0x6a4ad0, 0x0c0a1e],
    colour: (t, v, c) => { c.copy(deep).lerp(violet, 0.5 + 0.5 * Math.sin(t * 9 + v)).lerp(blue, Math.max(0, Math.sin(t * 14 - v * 2)) * 0.5); },
  }, opal);
  const rays = growths(Array.from({ length: 17 }, (_, i): readonly [V3, V3, number, number] => { const t = 0.816 + i * 0.0094, p = shell.on(t, 0, -0.02), big = i % 2 ? 0.62 : 1, k = big * (1 - Math.abs(i - 8) * 0.03); return [p.at, p.out, 0.05 * k, 0.23 * k]; }), d.crystal, 6, 6);
  const galaxy = group(shell.shell, rays, alongWhorl(shell, 0.28, 0.995, 0.3, 0.0165, d.gold, { lift: 0.004, steps: 90, sides: 4 }), alongWhorl(shell, 0.55, 0.995, -0.04, 0.013, d.gold, { lift: 0.004, steps: 60, sides: 4 }));
  galaxy.position.set(0.18, 0.42, -0.86);

  const face = snailHead(4, d, { scale: 0.84, at: [0, 0.86, 0.3], calm: calmFor(4), long: 0.85 });
  const UP = [0, 0.05, 0.05] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  visor(face, d, { crest: 1.2, rings: 2 });
  const front = group(galaxy, body, face.face);
  finerSkin(front);
  formLife(front, {
    seed: 157, head: face, up: UP, down: DOWN, body: breast,
    lights: [{ at: [0, -0.04, 0.6], colour: 0xffd9a0, size: 0.7, base: 0.6 }, { parent: galaxy, at: [0, 0, 0.5], colour: 0xffc978, size: 0.9, base: 0.34 }],
    // Its horns hardly move: the steadiest eyes of all.
    more: piece => { const lives = snailLives(piece, face, 157, 1), sky = skyTurns(piece, front); return f => { lives(f); sky(f.c * 0.09); piece.turn(galaxy, 0, 0, Math.sin(f.c * 0.3) * 0.02); }; },
  });
  return behindForm(front, 1.86);
}

export const SNAIL_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildClockSnail, 3: buildSlowKnight, 4: buildGalaxy };
