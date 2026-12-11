import * as THREE from "three";

import { glaze, group, mesh, phys, std } from "../outfitKit";
import { animal, bird, fish, MiniEye, Tendril } from "./creatures";
import { Glow, Motes, Puffs, Ripple } from "./props";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU, wander, type SoulBuilder } from "./soul";
import { box, lampMaterial } from "./toys";

/* =========================================================
   自己運行的珠寶 · jewels that keep their own hours (Chi, 2026-12-10)

   Eleven necklaces and ten earrings, each a small world with a law of its
   own: the pearl rolls round the inside of its ring as a marble would, the
   beads rise and fall with the tides, the halves of the confluence draw
   near, marry and part, a jade dragon goes round after its pearl.

   Frames: a pendant's middle is the origin of its group, face to +Z; an
   earring's the same, hanging from the ring above it.
   ========================================================= */

/** Something that goes round a ring of radius `r` in the plane, as a ball would under gravity. */
class Roller {
  a = -Math.PI / 2;
  w = 0;
  step(dt: number, pull: number, drag: number, push: number) {
    const n = 3, h = Math.min(dt, 0.05) / n;
    for (let i = 0; i < n; i += 1) {
      this.w += (-Math.cos(this.a) * pull - this.w * drag + push) * h;
      this.a += this.w * h;
    }
    return this.a;
  }
}

export const ORBIT_SOULS: Record<string, SoulBuilder> = {
  /* Four tesserae that have never agreed on the order. */
  "s33-mosaic-medal": piece => {
    const tiles = piece.all("tile");
    const root = tiles[0].parent!;
    const shine = tiles.map(() => new Glow(piece, root, 0xfff2cf, 0.1));
    // Four places round the square; they change them two and two.
    const places = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const;
    const at = [0, 1, 3, 2];
    const from = [...at];
    let k = 1, wait = 1.6, turn = 0;
    return f => {
      wait -= f.dt * mix(0.25, 1, f.awake) * (1 + f.joy * 6);
      if (wait < 0 && k >= 1) {
        for (let i = 0; i < 4; i += 1) from[i] = at[i];
        turn += 1;
        // All of them on by one; now and then two change places across the middle.
        if (turn % 3 === 0) { const a = at.indexOf(0), b = at.indexOf(2); [at[a], at[b]] = [at[b], at[a]]; }
        else for (let i = 0; i < 4; i += 1) at[i] = (at[i] + 1) % 4;
        k = 0; wait = 1.5;
      }
      k = Math.min(1, k + f.dt * (1.35 + f.joy * 2));
      const e = smooth(k);
      tiles.forEach((tile, i) => {
        const a = places[from[i]], b = places[at[i]];
        const across = from[i] !== at[i] && (from[i] + 2) % 4 === at[i];
        const lift = bump(e) * (across ? (i % 2 ? 0.075 : 0.04) : 0.02);
        piece.rest(tile);
        tile.position.set(mix(a[0], b[0], e) * 0.058, mix(a[1], b[1], e) * 0.058, 0.028 + lift);
        tile.rotation.set(0, across ? bump(e) * 0.5 : 0, Math.sin(f.c * 1.2 + i * 1.6) * 0.02 + (across ? e * Math.PI : 0));
        const glint = f.act(i + 2, 4, 0.7);
        shine[i].sprite.position.set(tile.position.x - 0.02, tile.position.y + 0.02, 0.07 + lift);
        shine[i].set(glint >= 0 ? bump(glint) * 1.4 : 0);
      });
    };
  },

  /* One small step, and then another, and nobody to sweep them away. */
  "lunar-dogtag-necklace": piece => {
    const tag = piece.part("tag");
    const root = tag.parent!;
    const lines = [0, 1, 2].map(i => piece.part(`line${i}`));
    const dark = std(0x5a6674, 0.3, 0.6);
    const STEPS = 9;
    const soles = new Motes(piece, root, STEPS, new THREE.CapsuleGeometry(0.0085, 0.013, 4, 10), dark);
    const bars = new Motes(piece, root, STEPS * 3, new THREE.BoxGeometry(0.013, 0.0022, 0.002), std(0xc9d3df, 0.5, 0.4));
    const suit = phys(0xffffff, { roughness: 0.5 });
    const visor = mesh(new THREE.SphereGeometry(0.0155, 14, 10), phys(0xe8a23a, { metalness: 0.7, roughness: 0.1 }), 0, 0.062, 0.009);
    const legs = [-1, 1].map(side => { const leg = group(mesh(new THREE.CapsuleGeometry(0.007, 0.018, 4, 8), suit, 0, -0.012, 0)); leg.position.set(side * 0.009, 0.026, 0); return leg; });
    const walker = piece.bring(root, group(mesh(new THREE.CapsuleGeometry(0.0155, 0.014, 5, 12), suit, 0, 0.036, 0), mesh(new THREE.SphereGeometry(0.019, 14, 10), suit, 0, 0.062, 0), visor, box(0.026, 0.026, 0.012, std(0x9aa6b4, 0.2, 0.5), 0, 0.04, -0.016), ...legs));
    const flag = piece.bring(root, group(mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.07, 5), std(0xdfe5ea, 0.8, 0.2), 0, 0.035, 0), box(0.034, 0.021, 0.002, glaze(0x4a8fe0), 0.018, 0.058, 0)));
    const spot = (n: number): [number, number] => {
      const t = n / (STEPS - 1);
      return [Math.sin(t * 5.2) * 0.058 + (n % 2 ? 0.013 : -0.013), -0.118 + t * 0.2];
    };
    return f => {
      const walk = (f.c * 0.085 + f.joy * 0.02) % 1;
      const q = clamp01(walk / 0.72) * (STEPS - 1);
      const n = Math.floor(q), k = q - n;
      soles.show(); bars.show();
      // Pressed in as it goes; the dust takes them back only when it starts again.
      const fade = 1 - smooth((walk - 0.93) / 0.07);
      for (let i = 0; i < STEPS; i += 1) {
        const [x, y] = spot(i);
        const on = (i <= n ? 1 : 0) * fade;
        const a = Math.cos((i / (STEPS - 1)) * 5.2) * -0.6;
        soles.set(i, x, y, 0.0185, on, 0, 0, a, on, on * 0.16);
        for (let j = 0; j < 3; j += 1) { const d = (j - 1) * 0.0075; bars.set(i * 3 + j, x - Math.sin(a) * d, y + Math.cos(a) * d, 0.0208, on, 0, 0, a); }
      }
      const [ax, ay] = spot(Math.min(STEPS - 1, n)), [bx, by] = spot(Math.min(STEPS - 1, n + 1));
      // A sixth of the weight: every step is a long one.
      const hop = Math.sin(k * Math.PI) * 0.032 * (walk < 0.72 ? 1 : 0) + f.joy * Math.abs(Math.sin(f.t * 5)) * 0.06;
      walker.visible = fade > 0.02;
      walker.position.set(mix(ax, bx, smooth(k)), mix(ay, by, smooth(k)) + hop * 0.6 - 0.004, 0.032 + hop);
      walker.scale.setScalar(1.25 * fade);
      walker.rotation.z = Math.sin(q * Math.PI) * 0.12;
      legs.forEach((leg, i) => { leg.rotation.x = Math.sin(q * Math.PI + i * Math.PI) * 0.6 * (walk < 0.72 ? 1 : 0); });
      const planted = smooth(clamp01((walk - 0.75) * 14)) * fade;
      flag.visible = planted > 0.02;
      flag.position.set(0.062, 0.07, 0.022);
      flag.scale.setScalar(Math.max(0.01, planted) * 1.15);
      flag.rotation.set(0.35, 0.1, -0.06);
      lines.forEach((line, i) => piece.size(line, 0.5 + 0.5 * Math.abs(Math.sin(f.c * 0.4 + i)), 1, 1));
    };
  },

  /* A pearl with three small moons, and the ring for a horizon. */
  "pearl-satellite-necklace": piece => {
    const hoop = piece.part("hoop"), pearl = piece.part("pearl");
    const root = pearl.parent!;
    const nacre = [0xfff4ea, 0xf6dfe6, 0xe3ecf6].map(colour => phys(colour, { roughness: 0.16, clearcoat: 1, iridescence: 0.9, iridescenceIOR: 1.6, sheen: 0.5 }));
    const moons = nacre.map((material, i) => piece.bring(root, mesh(new THREE.SphereGeometry(0.026 - i * 0.0045, 18, 14), material)));
    const trail = new Motes(piece, root, 36, new THREE.SphereGeometry(0.0042, 6, 5), lampMaterial(0xffeede));
    const lustre = new Glow(piece, root, 0xfff0e4, 0.16, [0, 0, 0.11]);
    const tilt = new Spring(0, 0.8, 0.4);
    let turn = 0;
    return f => {
      turn += f.dt * (0.75 + f.joy * 4) * mix(0.3, 1, f.awake);
      // The ring swings about the pearl like a gimbal.
      const lean = tilt.to(f.joy > 0.3 ? 1.25 : Math.sin(f.c * 0.45) * 0.55, f.dt);
      piece.turn(hoop, lean, Math.sin(f.c * 0.33) * 0.5, 0);
      piece.turn(pearl, 0, f.c * 0.3, 0);
      piece.size(pearl, 1 + Math.sin(f.t * 1.3) * 0.015);
      trail.show();
      moons.forEach((moon, i) => {
        const r = 0.135 + i * 0.034, speed = 1 / (1 + i * 0.55), incline = [0.45, -0.75, 1.05][i];
        const where = (a: number, out: THREE.Vector3) => out.set(Math.cos(a) * r, Math.sin(a) * r * Math.sin(incline), Math.sin(a) * r * Math.cos(incline));
        const a = turn * speed * 2 + i * 2.1;
        moon.visible = true;
        where(a, moon.position);
        for (let n = 0; n < 12; n += 1) { const p = where(a - 0.16 - n * 0.075, spare); trail.set(i * 12 + n, p.x, p.y, p.z, (1 - n / 12) * 0.9); }
      });
      const roam = f.c * 0.7;
      lustre.sprite.position.set(Math.cos(roam) * 0.04 - 0.02, 0.04 + Math.sin(roam) * 0.02, 0.1);
      lustre.set(0.7);
    };
  },

  /* It gets up when you do. Its face is kind and a little vain. */
  "sun-medallion-necklace": piece => {
    const sun = piece.part("sun"), disc = piece.part("disc");
    const root = sun.parent!;
    const gold = std(0xf0b942, 0.75, 0.25), amber = phys(0xf08a3c, { roughness: 0.25, clearcoat: 0.8 });
    const spikes = new Motes(piece, root, 12, new THREE.ConeGeometry(0.019, 0.075, 4), gold);
    const flames = new Motes(piece, root, 12, new THREE.SphereGeometry(0.0165, 10, 8), amber);
    const eyes = [-1, 1].map((side, i) => new MiniEye(piece, root, [side * 0.026, 0.014, 0.092], [side * 0.25, 0.1, 1], 0.015, i + 2, 0x6b3a12));
    const smile = new Tendril(std(0x7a4412, 0.1, 0.5), 0.052, () => 0.0038, 12, 6);
    const lip = piece.bring(root, group(smile.mesh));
    const cheeks = [-1, 1].map(side => { const one = piece.bring(root, mesh(new THREE.SphereGeometry(0.0115, 10, 8), phys(0xf2784a, { roughness: 0.6 }), side * 0.044, -0.012, 0.078)); one.scale.set(1, 0.7, 0.35); return one; });
    const shine = new Glow(piece, root, 0xffc65a, 0.75, [0, 0, -0.05]);
    const up = new Spring(1, 0.8, 0.5);
    return f => {
      const day = f.world.hour > 5.5 && f.world.hour < 18.5 ? 1 : 0;
      const k = up.to(clamp01(0.3 + f.awake * 0.45 + day * 0.25) + f.joy * 0.35, f.dt);
      spikes.show(); flames.show();
      const spin = f.c * 0.12;
      for (let i = 0; i < 12; i += 1) {
        const a = spin + (i / 12) * TAU, b = a + TAU / 24;
        const reach = k * (1 + Math.sin(f.t * 2.2 + i * 1.7) * 0.12);
        // Long and straight, then short and round, as they are carved.
        const r = 0.16 + 0.036 * reach;
        spikes.set(i, Math.cos(a) * r, Math.sin(a) * r, 0.004, 1, 0, 0, a - Math.PI / 2, reach, 0.55);
        const q = 0.172 + 0.012 * Math.sin(f.t * 3.1 + i * 2.3) * k;
        flames.set(i, Math.cos(b) * q, Math.sin(b) * q, 0.006, 0.75 * k, 0, 0, b, 0.75 * k, 0.5 * k);
      }
      piece.turn(disc, 0, -spin * 0.5, 0);
      piece.size(sun, 1 + Math.sin(f.t * 1.4) * 0.025);
      eyes.forEach(eye => eye.update(f.awake * mix(0.9, 0.5, f.joy), f));
      const happy = 0.9 + f.joy * 1.1 + (f.look ? 0.3 : 0);
      lip.visible = true;
      lip.position.set(-0.024, -0.016 + happy * 0.003, 0.098);
      lip.rotation.z = -Math.PI / 2 - happy * 0.5;
      smile.pose(-happy, 0, 0);
      cheeks.forEach(cheek => { cheek.visible = true; });
      shine.set((0.3 + day * 0.3) * k + f.joy * 0.5);
    };
  },

  /* Turned over one by one, as a station used to tell you your train. */
  "mosaic-pendant-necklace": piece => {
    const tiles = piece.all("tile");
    const root = tiles[0].parent!;
    const COLOURS = [0xc1443c, 0xe0a63a, 0x4f9a7c, 0x2f5f95, 0xefe1b7];
    // What is painted on the back of each: a quarter of a star.
    const backs = tiles.map((tile, i) => {
      const s = new THREE.Shape(); const sx = tile.position.x > 0 ? 1 : -1, sy = tile.position.y > 0 ? 1 : -1;
      s.moveTo(-sx * 0.048, -sy * 0.048); s.lineTo(sx * 0.044, -sy * 0.03); s.lineTo(sx * 0.004, sy * 0.004); s.lineTo(-sx * 0.03, sy * 0.044); s.closePath();
      const mark = mesh(new THREE.ShapeGeometry(s), phys(COLOURS[i], { roughness: 0.25, clearcoat: 0.8, side: THREE.DoubleSide }));
      const plate = box(0.1, 0.1, 0.002, glaze(0xfaf2df, 0.25));
      const back = piece.bring(tile, group(plate, mark));
      back.position.z = -0.0085; mark.position.z = -0.0024;
      const face = piece.bring(tile, mesh(new THREE.CircleGeometry(0.03, 4, Math.PI / 4), phys(COLOURS[(i + 2) % 5], { roughness: 0.25, clearcoat: 0.8 }), 0, 0, 0.0085));
      return { back, face, flip: new Spring(0, 1.5, 0.45), goal: 0 };
    });
    const ring = new Ripple(piece, root, 0xffe9b0, 0.05, 0.24, [0, 0, 0.06]);
    let next = 1.2, n = 0;
    return f => {
      next -= f.dt * mix(0.2, 1, f.awake) * (1 + f.joy * 9);
      if (next < 0) {
        // Round the square, a half turn each; then a breath with the star whole.
        backs[[0, 1, 3, 2][n % 4]].goal += 1; n += 1;
        next = n % 4 === 0 ? 2.6 : 0.26;
      }
      tiles.forEach((tile, i) => {
        const one = backs[i];
        const a = one.flip.to(one.goal, f.dt) * Math.PI;
        const up = Math.abs(Math.sin(a));
        one.back.visible = one.face.visible = true;
        if (i % 2) piece.turn(tile, a, 0, 0); else piece.turn(tile, 0, a, 0);
        piece.move(tile, 0, 0, up * 0.045);
      });
      ring.set(n % 4 === 0 && n > 0 ? clamp01((2.6 - next) * 0.9) : -1, 0.6);
    };
  },

  /* Four towers and whoever lives in them. The lights know what time it is. */
  "s33v3-skyline-pendant": piece => {
    const city = piece.part("city");
    const lamps = [0xffdf8a, 0xfff1c9, 0xa8e2ff].map(colour => new Motes(piece, city, 20, new THREE.BoxGeometry(0.011, 0.013, 0.004), lampMaterial(colour)));
    const dark = new Motes(piece, city, 60, new THREE.BoxGeometry(0.011, 0.013, 0.003), std(0x44525f, 0.4, 0.25));
    const windows: Array<[number, number, number]> = [];
    for (const [x, low, rows, z] of [[-0.09, -0.08, 8, 0.0345], [0, -0.08, 12, 0.0395], [0.09, -0.08, 10, 0.0345]] as const) {
      for (let r = 0; r < rows; r += 1) for (const c of [-0.016, 0.016]) windows.push([x + c, low + r * 0.0225, z]);
    }
    const rope = std(0x2b333b, 0.3, 0.5);
    const cleaner = piece.bring(city, group(box(0.058, 0.004, 0.018, std(0xd9b04a, 0.6, 0.3)), box(0.0015, 0.05, 0.0015, rope, -0.026, 0.026, 0), box(0.0015, 0.05, 0.0015, rope, 0.026, 0.026, 0), mesh(new THREE.CapsuleGeometry(0.0062, 0.012, 4, 8), glaze(0x2f64a8), -0.006, 0.013, 0), mesh(new THREE.SphereGeometry(0.0065, 10, 8), phys(0xf0caa2), -0.006, 0.028, 0), mesh(new THREE.SphereGeometry(0.007, 10, 5, 0, TAU, 0, 1.4), glaze(0xe8b22e), -0.006, 0.0295, 0)));
    const arm = piece.bring(city, box(0.02, 0.0035, 0.0035, glaze(0x2f64a8)));
    const hull = mesh(new THREE.SphereGeometry(0.03, 18, 12), phys(0xe9edf2, { roughness: 0.3, clearcoat: 0.6 }));
    hull.scale.set(1.9, 0.85, 0.85);
    const ship = piece.bring(city, group(hull, box(0.022, 0.009, 0.011, glaze(0x3a6f9c), 0.004, -0.028, 0), box(0.018, 0.04, 0.002, glaze(0xd8433f), -0.054, 0, 0), box(0.018, 0.002, 0.04, glaze(0xd8433f), -0.054, 0, 0)));
    const blink = new Glow(piece, city, 0xff5a48, 0.07);
    const mast = new Glow(piece, city, 0xff4a3c, 0.08, [0, 0.225, 0.02]);
    return f => {
      const hour = f.world.hour;
      // All dark at four in the morning, all lit at eight in the evening.
      const lit = clamp01(0.5 + 0.5 * Math.cos(((hour - 20.5) / 24) * TAU)) * 0.75 + f.night * 0.35 + f.joy;
      dark.show();
      lamps.forEach(one => one.show());
      windows.forEach(([x, y, z], i) => {
        const mood = hash(i * 3.7) + Math.sin(f.c * 0.11 + hash(i) * TAU) * 0.22;
        const on = smooth((lit - mood * 0.95) * 12);
        dark.set(i, x, y, z - 0.001, 1);
        lamps[i % 3].set(Math.floor(i / 3), x, y, z + 0.0005, on > 0.02 ? 1 : 0, 0, 0, 0, on, 1);
      });
      const floor = 0.5 - 0.5 * Math.cos(f.c * 0.3);
      const y = mix(-0.085, 0.15, floor);
      cleaner.visible = arm.visible = f.awake > 0.1;
      cleaner.position.set(0, y - 0.01, 0.054);
      cleaner.rotation.z = Math.sin(f.t * 1.1) * 0.03 + f.joy * Math.sin(f.t * 14) * 0.12;
      arm.position.set(0.004, y + 0.008 + Math.sin(f.t * 7) * 0.005, 0.054);
      arm.rotation.z = 0.5 + Math.sin(f.t * 7) * 0.6;
      const a = f.c * 0.32 + f.joy;
      ship.visible = true;
      ship.position.set(Math.cos(a) * 0.21, 0.1 + Math.sin(a * 1.3) * 0.03, Math.sin(a) * 0.13 + 0.05);
      ship.rotation.set(0, -a - Math.PI / 2, 0);
      ship.rotation.y = Math.atan2(-Math.cos(a) * 0.13, -Math.sin(a) * 0.21);
      blink.sprite.position.set(ship.position.x, ship.position.y - 0.03, ship.position.z + 0.03);
      blink.set(Math.max(0, Math.sin(f.t * 4)) ** 6 * 1.6);
      mast.set(Math.max(0, Math.sin(f.t * 1.6)) ** 4 * 1.6);
    };
  },

  /* Open it and the world stands up out of the page. */
  "s33v4-orbital-atlas": piece => {
    const halves = piece.all("half");
    const root = piece.part("atlas");
    const ocean = phys(0x2f8fc4, { roughness: 0.15, clearcoat: 1 });
    const land = std(0x58a85c, 0, 0.7);
    const ball = group(mesh(new THREE.SphereGeometry(0.062, 24, 18), ocean));
    // Not our map exactly: six islands, and the ice at both ends.
    for (const [u, w, r, flat] of [[0.3, 0.35, 0.034, 0.9], [1.4, -0.15, 0.028, 1.3], [2.6, 0.5, 0.032, 1], [3.5, -0.35, 0.03, 0.8], [4.5, 0.15, 0.036, 1.1], [5.5, -0.5, 0.022, 1]] as const) {
      const isle = mesh(new THREE.SphereGeometry(r, 14, 10), land);
      isle.position.setFromSphericalCoords(0.0395, Math.PI / 2 - w, u);
      isle.scale.y = flat;
      ball.add(isle);
    }
    for (const s of [-1, 1]) { const ice = mesh(new THREE.SphereGeometry(0.0635, 18, 6, 0, TAU, 0, 0.42), phys(0xffffff, { roughness: 0.4 })); ice.rotation.x = s > 0 ? 0 : Math.PI; ball.add(ice); }
    const tilt = group(ball);
    tilt.rotation.z = -0.41;
    const gold = std(0xd9ab4a, 0.85, 0.25);
    const arc = mesh(new THREE.TorusGeometry(0.073, 0.0034, 8, 32, Math.PI), gold);
    arc.rotation.z = -Math.PI / 2 - 0.41;
    const globe = piece.bring(root, group(tilt, arc));
    const boats = new Motes(piece, globe, 3, new THREE.ConeGeometry(0.008, 0.02, 4), phys(0xffffff, { roughness: 0.4 }));
    const road = new Motes(piece, root, 22, new THREE.SphereGeometry(0.0035, 6, 5), lampMaterial(0xff7a5c));
    const open = new Spring(0.4, 1, 0.5);
    return f => {
      const k = clamp01(open.to(mix(0.12, 0.85, f.awake) + (f.act(3, 8, 4) >= 0 ? 0.15 : 0) + f.joy * 0.2, f.dt));
      halves.forEach((half, i) => {
        const side = i ? 1 : -1;
        // Asleep it is nearly shut, its covers to you.
        piece.turn(half, 0, side * (0.55 - k * 0.85) + Math.sin(f.c * 0.8 + i) * 0.02, 0);
        piece.move(half, -side * (1 - k) * 0.012, 0, (1 - k) * 0.01);
      });
      globe.visible = k > 0.15;
      const s = smooth((k - 0.15) / 0.6);
      globe.position.set(0, 0.01 + s * 0.015 + Math.sin(f.t * 1.2) * 0.005, 0.045 + s * 0.07);
      globe.scale.setScalar(Math.max(0.01, s));
      ball.rotation.y = f.c * 0.45 + f.joy * 5;
      boats.show(s > 0.5);
      for (let i = 0; i < 3; i += 1) { const a = f.c * 0.6 + i * 2.1; const lat = Math.sin(f.c * 0.2 + i * 2) * 0.5; boats.set(i, Math.cos(a) * Math.cos(lat) * 0.066, Math.sin(lat) * 0.066, Math.sin(a) * Math.cos(lat) * 0.066, 0.9); }
      // A dotted line across both pages, to wherever is next.
      road.show(k > 0.3);
      for (let i = 0; i < 22; i += 1) {
        const u = i / 21, run = (f.c * 0.22) % 1.5;
        const x = mix(-0.135, 0.135, u);
        road.set(i, x, -0.085 + Math.sin(u * 7) * 0.016, 0.052 + Math.abs(x) * 0.12, smooth(clamp01((run * 1.2 - u) * 10)) * (1 - smooth((run - 1.3) * 8)) * 0.95);
      }
    };
  },

  /* Water let in at the top goes down step by step; the rice comes up after it. */
  "s33v4-orbital-terrace": piece => {
    const steps = piece.all("step");
    const root = steps[0].parent!;
    const shoot = new THREE.ConeGeometry(0.0052, 0.044, 5);
    shoot.translate(0, 0.022, 0);
    // Up and toward you: from in front they would be dots.
    shoot.rotateX(0.7);
    const PER = [26, 20, 15, 10];
    const total = PER.reduce((a, b) => a + b);
    const rice = new Motes(piece, root, total, shoot, phys(0x9ad94a, { roughness: 0.5 }));
    const ripe = new Motes(piece, root, total, new THREE.SphereGeometry(0.0046, 6, 5), phys(0xf2c53d, { roughness: 0.4 }));
    const water = [0, 1, 2, 3, 4].map(() => new Ripple(piece, root, 0xc8f4ff, 0.02, 0.18));
    const egret = bird({ back: 0xffffff, breast: 0xffffff, beak: 0xf0b02a });
    const one = piece.bring(root, group(egret.group));
    const PLACES: Array<[number, number, number]> = [[0.075, 0.04, 0.05], [-0.03, -0.085, 0.032], [-0.1, 0.05, 0.03], [0.01, 0.02, 0.085]];
    const at = new THREE.Vector3(...PLACES[0]);
    let here = 0, k = 1, wait = 3;
    return f => {
      const season = (f.c / 26) % 1;
      rice.show(); ripe.show();
      let n = 0;
      PER.forEach((count, ringNo) => {
        const r = 0.165 - ringNo * 0.03;
        for (let i = 0; i < count; i += 1, n += 1) {
          const a = (i / count) * TAU + ringNo * 0.3;
          // Planted from the top terrace down, cut the same way.
          const t = season * 1.35 - (3 - ringNo) * 0.07 - hash(n) * 0.05;
          const h = smooth(clamp01(t / 0.35)) * (1 - smooth((t - 0.98) / 0.06)) * (0.7 + f.world.study * 0.5);
          const sway = Math.sin(f.t * 1.8 + a * 2) * 0.16 + f.joy * Math.sin(f.t * 10 + a * 3) * 0.3;
          const z = 0.012 + ringNo * 0.018;
          rice.set(n, Math.cos(a) * r, Math.sin(a) * r, z, h > 0.02 ? 1 : 0, 0, 0, -sway, Math.max(0.01, h), Math.max(0.01, h));
          const gold = smooth((t - 0.62) / 0.2) * h;
          ripe.set(n, Math.cos(a) * r + Math.sin(sway) * 0.034 * h, Math.sin(a) * r + 0.034 * h, z + 0.029 * h, gold > 0.03 ? gold * 1.25 : 0);
        }
      });
      steps.forEach((step, i) => {
        const flow = Math.sin(f.c * 1.6 - (4 - i) * 0.8);
        piece.move(step, 0, 0, Math.max(0, flow) * 0.004 + f.joy * 0.006 * i);
        water[i].mesh.position.set(0, 0, 0.014 + i * 0.018);
        water[i].set(((f.c * 0.28 + i * 0.16) % 1), 0.5 + f.world.rain * 0.5);
      });
      wait -= f.dt * f.awake;
      if ((wait < 0 || f.joy > 0.8) && k >= 1) { here = (here + 1) % PLACES.length; k = 0; wait = 3 + hash(f.t) * 3; }
      k = Math.min(1, k + f.dt * 0.8);
      const from = PLACES[(here + PLACES.length - 1) % PLACES.length], to = PLACES[here];
      const e = smooth(k);
      at.set(mix(from[0], to[0], e), mix(from[1], to[1], e) + bump(e) * 0.05, mix(from[2], to[2], e) + bump(e) * 0.1);
      one.visible = true;
      one.position.copy(at);
      one.scale.setScalar(0.085);
      one.rotation.set(0.25, (to[0] - from[0] > 0 ? 1 : -1) * 0.8, 0);
      egret.live(f, 9, f.awake, bump(e));
    };
  },

  /* The rabbit that Asia sees there, and the mortar it has always had. */
  "s33v4-space-lunar": piece => {
    const root = piece.part("moon");
    const craters = piece.all("crater");
    const look = animal({ fur: 0xffffff, pale: 0xffffff, ears: "long", inner: 0xf6b6c0, muzzle: 0.24 });
    const body = mesh(new THREE.SphereGeometry(0.52, 18, 14), phys(0xffffff, { roughness: 0.85, sheen: 0.8 }), 0, -0.72, -0.08);
    body.scale.set(0.9, 1, 0.85);
    const paws = [-1, 1].map(side => mesh(new THREE.SphereGeometry(0.15, 10, 8), phys(0xffffff, { roughness: 0.85 }), side * 0.2, -0.45, 0.42));
    const rabbit = piece.bring(root, group(look.group, body, ...paws));
    const wood = std(0x9a6a3c, 0.05, 0.6);
    const mortar = piece.bring(root, group(mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.034, 18), wood, 0, 0.017, 0), mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.006, 18), std(0x5d3d20, 0, 0.8), 0, 0.034, 0)));
    const dough = piece.bring(root, mesh(new THREE.SphereGeometry(0.02, 14, 10), phys(0xffffff, { roughness: 0.3, clearcoat: 0.6 })));
    const pestle = piece.bring(root, group(mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.085, 8), wood, 0, 0.02, 0), mesh(new THREE.CapsuleGeometry(0.0115, 0.018, 5, 12), wood, 0, -0.028, 0)));
    const puff = new Motes(piece, root, 8, new THREE.SphereGeometry(0.0055, 8, 6), phys(0xffffff, { roughness: 0.5 }));
    // The unlit part of the moon, by the real phase tonight.
    const shade = new THREE.MeshBasicMaterial({ color: 0x1d2636, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });
    const ROWS = 24, COLS = 8, R = 0.178;
    const geometry = new THREE.PlaneGeometry(1, 1, COLS, ROWS);
    const night = piece.bring(root, new THREE.Mesh(geometry, shade));
    night.frustumCulled = false; night.renderOrder = 2;
    const halo = new Glow(piece, root, 0xe6edff, 0.6, [0, 0, -0.02]);
    let drawn = -9;
    return f => {
      const p = f.world.moon;
      if (Math.abs(p - drawn) > 0.002) {
        drawn = p;
        const c = Math.cos(p * TAU), waxing = p < 0.5, { position } = geometry.attributes;
        for (let j = 0; j <= ROWS; j += 1) {
          const y = R * Math.cos((j / ROWS) * Math.PI), limb = Math.sqrt(Math.max(0, R * R - y * y));
          const from = waxing ? -limb : -c * limb, to = waxing ? c * limb : limb;
          for (let i = 0; i <= COLS; i += 1) position.setXYZ(j * (COLS + 1) + i, mix(from, to, i / COLS), y, 0.0262);
        }
        position.needsUpdate = true;
      }
      night.visible = true;
      const q = f.c * (1.15 + f.joy * 1.4);
      const pound = Math.abs(Math.sin(q * Math.PI)) ** 1.6;
      const hit = Math.max(0, 1 - pound * 4);
      rabbit.visible = mortar.visible = dough.visible = pestle.visible = true;
      rabbit.position.set(-0.052, 0.0 + pound * 0.008 * f.awake, 0.062);
      rabbit.scale.setScalar(0.068);
      rabbit.rotation.set(0.05, 0.35, -0.08 + (1 - pound) * -0.1);
      look.live(f, 5, f.awake);
      mortar.position.set(0.03, -0.075, 0.062);
      pestle.position.set(0.026, -0.012 + pound * 0.045 * mix(0.15, 1, f.awake), 0.062);
      pestle.rotation.z = 0.12 + pound * 0.14;
      paws.forEach((paw, i) => paw.position.set(0.42 + i * 0.08, -0.3 + pound * 0.35 + i * 0.1, 0.35));
      dough.position.set(0.03, -0.038, 0.062);
      dough.scale.set(1 + hit * 0.25, 0.6 - hit * 0.2, 1 + hit * 0.25);
      puff.show();
      for (let i = 0; i < 8; i += 1) { const k = clamp01(pound * 1.2), a = hash(i) * TAU; puff.set(i, 0.03 + Math.cos(a) * k * 0.05, -0.035 + k * 0.04 - k * k * 0.05, 0.07 + Math.sin(a) * k * 0.02, bump(k) * f.awake * 0.9); }
      craters.forEach((crater, i) => piece.size(crater, 1 + Math.sin(f.t * 1.1 + i * 1.8) * 0.05 + f.joy * 0.15));
      halo.set(0.35 * (0.5 - 0.5 * Math.cos(p * TAU)) + 0.15);
    };
  },

  /* A lake of something that is not water, and slow rain. */
  "s33v4-space-titan": piece => {
    const root = piece.part("titan");
    const waves = piece.all("wave");
    const amber = phys(0xf2a24a, { roughness: 0.04, clearcoat: 1, emissive: 0xd9701c, emissiveIntensity: 0.3 });
    const drops = new Motes(piece, root, 9, new THREE.SphereGeometry(0.0085, 10, 8), amber);
    const rings = [0, 1, 2].map(() => new Ripple(piece, root, 0xffd9a0, 0.006, 0.05, [0, 0, 0.055]));
    const grey = std(0x36414c, 0.5, 0.35), pale = std(0xdfe5ea, 0.4, 0.4);
    const rotors: THREE.Mesh[] = [];
    const craft = piece.bring(root, (() => {
      const g = group(box(0.046, 0.017, 0.024, pale), mesh(new THREE.SphereGeometry(0.0075, 10, 8), lampMaterial(0x8fe8ff), 0.025, -0.001, 0), box(0.05, 0.003, 0.003, grey, 0, -0.018, 0.013), box(0.05, 0.003, 0.003, grey, 0, -0.018, -0.013));
      for (const x of [-0.026, 0.026]) for (const z of [-0.026, 0.026]) {
        const rotor = mesh(new THREE.BoxGeometry(0.036, 0.0022, 0.0048), grey, x, 0.016, z);
        rotors.push(rotor);
        g.add(rotor, box(0.003, 0.012, 0.003, grey, x * 0.8, 0.009, z * 0.8));
      }
      return g;
    })());
    const beam = new Glow(piece, root, 0x9fe8ff, 0.09);
    const haze = new Puffs(piece, root, 5, 0xf6b870, 0.16);
    const height = new Spring(0, 0.8, 0.6);
    return f => {
      waves.forEach((wave, i) => {
        const a = f.c * (0.9 - i * 0.12) + i * 1.4;
        piece.move(wave, Math.sin(a) * 0.026, Math.cos(a * 1.3) * 0.007, 0.044);
        piece.size(wave, 1 + Math.sin(a * 0.7) * 0.12, 1 + Math.sin(a) * 0.3 + f.joy * 0.5, 1);
      });
      drops.show();
      for (let i = 0; i < 9; i += 1) {
        // A seventh of the weight, and thick air: it takes its time.
        const k = (f.c * 0.16 * (0.8 + hash(i) * 0.4) + hash(i + 4)) % 1;
        const x = (hash(i + 8 + Math.floor(f.c * 0.16 + hash(i + 4))) - 0.5) * 0.2;
        drops.set(i, x, mix(0.24, -0.02, k), 0.06, hold(k, 0.06) * 0.9, 0, 0, 0, hold(k, 0.06) * 1.1, hold(k, 0.06) * 0.9);
        if (i < 3) { const late = (k + 0.97) % 1; rings[i].mesh.position.set(x, -0.02, 0.06); rings[i].set(late < 0.3 ? late / 0.3 : -1, 0.8); }
      }
      const fly = f.act(4, 8, 5);
      const up = height.to(Math.max(fly >= 0 ? hold(fly, 0.2) : 0, f.joy), f.dt);
      const a = fly >= 0 ? fly * TAU : 0;
      craft.visible = true;
      craft.position.set(Math.sin(a) * 0.1 * clamp01(up), 0.122 + up * 0.085 + Math.sin(f.t * 3) * 0.004 * up, 0.04 + Math.sin(a * 2) * 0.03 * up);
      craft.rotation.set(0.15, Math.cos(a) > 0 ? -0.35 : Math.PI + 0.35, -Math.cos(a) * 0.14 * up);
      craft.scale.setScalar(1.5);
      rotors.forEach((rotor, i) => { rotor.rotation.y = f.t * (up > 0.06 ? 34 : 1.2) * (i % 2 ? 1 : -1); });
      beam.sprite.position.set(craft.position.x, craft.position.y, craft.position.z + 0.03);
      beam.set(0.5 + up * 0.5);
      for (let i = 0; i < 5; i += 1) haze.set(i, (f.c * 0.06 + i / 5) % 1, mix(-0.16, 0.16, (f.c * 0.06 + i / 5) % 1), -0.03 + hash(i) * 0.12, 0.07, 0.3, 1);
    };
  },

  /* Two waters that meet. They do not mix at once. */
  "s33v4-space-confluence": piece => {
    const root = piece.part("meeting");
    const halves = [piece.part("red"), piece.part("milk")], rim = piece.part("rim");
    const drops = [new Motes(piece, root, 16, new THREE.SphereGeometry(0.0125, 12, 9), phys(0xd9512c, { roughness: 0.1, clearcoat: 1 })), new Motes(piece, root, 16, new THREE.SphereGeometry(0.0125, 12, 9), phys(0xfdf6e6, { roughness: 0.1, clearcoat: 1 }))];
    const light = new Glow(piece, root, 0xffd9b0, 0.5, [0, 0, 0.05]);
    const ring = new Ripple(piece, root, 0xffe6c8, 0.08, 0.3, [0, 0, 0.04]);
    const gap = new Spring(0, 0.7, 0.35);
    let since = 9, was = 1, spin = 0;
    return f => {
      const part = f.act(5, 7.5, 4.2);
      const want = f.joy > 0.25 ? 1.5 : part >= 0 ? hold(part, 0.24) : 0;
      const g = Math.max(-0.05, gap.to(want, f.dt));
      // They go round each other while they are apart.
      spin += f.dt * g * 1.5;
      since += f.dt;
      if (g < 0.06 && was >= 0.06) since = 0;
      was = g;
      const a = spin;
      halves.forEach((half, i) => {
        const side = i ? -1 : 1;
        // Each away from the line between them.
        piece.move(half, Math.cos(a) * side * 0.05 * g, Math.sin(a) * side * 0.05 * g, side * 0.012 * g);
        piece.turn(half, 0, spin, 0);
        piece.size(half, 1 + Math.exp(-since * 5) * Math.sin(since * 26) * 0.05);
      });
      piece.turn(rim, 0, 0, -spin * 0.5);
      piece.size(rim, 1 + g * 0.16);
      drops.forEach((set, n) => {
        set.show();
        for (let i = 0; i < 16; i += 1) {
          const b = (i / 16) * TAU + f.c * (n ? -0.5 : 0.5), k = (f.c * 0.3 + i / 16) % 1;
          // Beads of each crossing over to the other in an S.
          const s = mix(-0.15, 0.15, k), bend = Math.sin(k * TAU) * 0.035 * (n ? 1 : -1);
          const x = Math.cos(a) * bend - Math.sin(a) * s, y = Math.sin(a) * bend + Math.cos(a) * s;
          const size = bump(k) * (0.45 + hash(i) * 0.4) * (0.35 + clamp01(g) * 0.65);
          set.set(i, x + Math.cos(b) * 0.008, y + Math.sin(b) * 0.008, 0.034 + bump(k) * 0.015, size);
        }
      });
      light.set(Math.exp(-since * 2.6) * 1.2);
      ring.set(since < 1 ? since : -1, 1);
    };
  },

  // -------------------------------------------------------------- earrings

  /* It has been chasing that pearl round the jade since the Han. */
  "jade-disc-earrings": piece => {
    const jade = piece.part("jade"), rim = piece.part("rim");
    const root = jade.parent!;
    const scale = phys(0x1f8f6a, { roughness: 0.2, clearcoat: 1, iridescence: 0.5 });
    const gold = std(0xe6b84a, 0.85, 0.25);
    const N = 30;
    const back = new Motes(piece, root, N, new THREE.SphereGeometry(0.02, 12, 9), scale);
    const fins = new Motes(piece, root, N, new THREE.ConeGeometry(0.0075, 0.022, 4), gold);
    const look = group(mesh(new THREE.SphereGeometry(0.026, 16, 12), scale), mesh(new THREE.SphereGeometry(0.018, 14, 10), scale, 0.026, -0.005, 0));
    look.children[1].scale.set(1.15, 0.7, 0.9);
    const eyes = [-1, 1].map(side => { const eye = group(mesh(new THREE.SphereGeometry(0.0075, 10, 8), lampMaterial(0xffe27a)), mesh(new THREE.SphereGeometry(0.004, 8, 6), std(0x10130f), 0.004, 0.001, side * 0.004)); eye.position.set(0.012, 0.015, side * 0.015); look.add(eye); return eye; });
    for (const side of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.005, 0.034, 7), gold, -0.014, 0.028, side * 0.011); horn.rotation.z = 0.75; look.add(horn);
      const whisker = mesh(new THREE.TorusGeometry(0.02, 0.0014, 5, 12, 2), gold, 0.034, -0.014, side * 0.013); whisker.rotation.y = side * 0.5; look.add(whisker);
    }
    const head = piece.bring(root, look);
    const pearl = piece.bring(root, mesh(new THREE.SphereGeometry(0.023, 18, 14), phys(0xfff3e6, { roughness: 0.12, clearcoat: 1, iridescence: 0.9 })));
    const shine = new Glow(piece, root, 0xfff0c8, 0.16);
    const a1 = new THREE.Vector3(), a2 = new THREE.Vector3();
    let u = 0;
    // Wound about the jade: three times round it for each time along it.
    const path = (t: number, out: THREE.Vector3) => {
      const r = 0.14 + Math.cos(t * 3) * 0.078;
      return out.set(Math.cos(t) * r, Math.sin(t) * r, Math.sin(t * 3) * 0.078);
    };
    return f => {
      u -= f.dt * (0.55 + f.joy * 2.2) * mix(0.15, 1, f.awake);
      piece.turn(jade, 0, 0, f.c * 0.18);
      piece.turn(rim, Math.sin(f.c * 0.4) * 0.12, Math.cos(f.c * 0.3) * 0.12, 0);
      back.show(); fins.show();
      for (let i = 0; i < N; i += 1) {
        const t = u + 0.085 + i * 0.066;
        path(t, a1); path(t + 0.03, a2);
        const fat = i < 4 ? 0.95 + i * 0.1 : 1.36 * (1 - ((i - 4) / (N - 4)) ** 1.4 * 0.85);
        back.set(i, a1.x, a1.y, a1.z, fat);
        // The crest stands off the jade.
        const ox = Math.cos(t * 3), oz = Math.sin(t * 3);
        fins.set(i, a1.x + Math.cos(t) * ox * 0.021 * fat, a1.y + Math.sin(t) * ox * 0.021 * fat, a1.z + oz * 0.021 * fat, i % 2 ? 0 : fat, oz * 1.2, 0, t - Math.PI / 2 + (ox < 0 ? Math.PI : 0));
      }
      path(u, a1); path(u - 0.05, a2);
      head.visible = true;
      head.position.copy(a1);
      const dx = a2.x - a1.x, dy = a2.y - a1.y, dz = a2.z - a1.z;
      head.rotation.set(0, 0, 0);
      head.rotation.order = "ZYX";
      head.rotation.z = Math.atan2(dy, dx);
      head.rotation.y = -Math.atan2(dz, Math.hypot(dx, dy));
      // Crown to the outside of the turn.
      head.rotation.x = Math.sin(u * 3) * 0.9;
      head.scale.setScalar(1.5);
      for (const eye of eyes) eye.scale.y = f.awake > 0.2 ? 1 : 0.15;
      path(u - 0.36 - Math.sin(f.c * 1.7) * 0.08, a1);
      pearl.visible = true;
      pearl.position.copy(a1);
      shine.sprite.position.copy(a1);
      shine.set(0.6 + Math.sin(f.t * 5) * 0.15);
    };
  },

  /* Wish on it. It sends one out for you. */
  "silver-star-earrings": piece => {
    const star = piece.part("star");
    const root = star.parent!;
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i += 1) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.011 : 0.026; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    s.closePath();
    const small = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false });
    const young = new Motes(piece, root, 5, small, std(0xe9f1fa, 0.8, 0.2, { emissive: 0xaec8e6, emissiveIntensity: 0.3 }));
    const shooter = piece.bring(root, mesh(small, lampMaterial(0xfff3c0)));
    const tail = new Motes(piece, root, 26, new THREE.OctahedronGeometry(0.0085, 0), lampMaterial(0xffe9a8));
    const eyes = [-1, 1].map((side, i) => new MiniEye(piece, star, [side * 0.033, 0.012, 0.06], [0, 0, 1], 0.0165, i + 3, 0x2c3c52));
    const mouth = new Tendril(std(0x3b4b60, 0.1, 0.5), 0.04, () => 0.0032, 10, 5);
    const lip = piece.bring(star, group(mouth.mesh));
    const flash = new Glow(piece, root, 0xeaf4ff, 0.5, [0, 0, 0.07]);
    const spin = new Spring(0, 0.6, 0.6);
    const at = new THREE.Vector3();
    let goal = 0, was = false;
    const path = (k: number, out: THREE.Vector3) => { const a = 2.4 - k * 5.4, r = 0.17 + k * 0.12; return out.set(Math.cos(a) * r, Math.sin(a) * r * 0.85, Math.sin(k * 5) * 0.14); };
    return f => {
      if (f.joy > 0.6 && !was) goal += 1;
      was = f.joy > 0.3;
      const turn = spin.to(goal, f.dt) * TAU;
      piece.turn(star, 0, turn + Math.sin(f.c * 0.6) * 0.3, Math.sin(f.c * 0.8) * 0.1);
      piece.size(star, 1 + Math.sin(f.t * 1.8) * 0.025);
      eyes.forEach(eye => eye.update(f.awake, f));
      const happy = 0.8 + f.joy * 1.2;
      lip.visible = true;
      lip.position.set(-0.02, -0.018, 0.062); lip.rotation.z = -Math.PI / 2 - happy * 0.5; mouth.pose(-happy, 0, 0);
      young.show();
      for (let i = 0; i < 5; i += 1) {
        const a = f.c * 0.5 + (i / 5) * TAU;
        young.set(i, Math.cos(a) * 0.215, Math.sin(a) * 0.215, Math.sin(a * 2 + f.c) * 0.04, (0.62 + 0.3 * Math.sin(f.t * 2.6 + i * 1.9)), 0, f.t * 0.9 + i, a);
      }
      const go = f.act(6, 6.5, 1.5);
      const k = f.joy > 0.02 ? 1 - f.joy : go;
      const on = k > 0 && k < 1;
      shooter.visible = on;
      tail.show(on);
      if (on) {
        path(k, at); shooter.position.copy(at); shooter.rotation.set(0, 0, f.t * 8); shooter.scale.setScalar(hold(k, 0.12) * 1.3);
        for (let i = 0; i < 26; i += 1) { path(Math.max(0, k - i * 0.0145), at); tail.set(i, at.x + (hash(i) - 0.5) * 0.008 * i * 0.2, at.y - i * 0.0006, at.z, (1 - i / 26) * hold(k, 0.12) * (k - i * 0.0145 > 0 ? 1 : 0), i, f.t * 5); }
      }
      flash.set((on && k < 0.2 ? bump(k * 5) : 0) + Math.max(0, Math.sin(f.t * 1.8)) ** 8 * 0.35);
    };
  },

  /* A marble in a hoop. It only wants to get all the way round. */
  "pearl-orbit-earrings": piece => {
    const hoop = piece.part("hoop"), pearl = piece.part("pearl");
    const root = pearl.parent!;
    const roll = new Roller();
    // Its middle rides where it was built: 0.1 below the centre, the pearl inside the ring.
    const sparks = new Motes(piece, root, 10, new THREE.OctahedronGeometry(0.009, 0), lampMaterial(0xffe9b0));
    const cheer = new Glow(piece, root, 0xfff0d0, 0.55, [0, 0, 0.05]);
    const glint = new Glow(piece, root, 0xffffff, 0.09);
    let pushed = false, kick = 0, won = 9, best = -Math.PI / 2;
    return f => {
      if (f.joy > 0.6 && !pushed) kick = 1;
      pushed = f.joy > 0.4;
      const swing = f.act(2, 5, 1) >= 0 ? 8 * f.awake : 0;
      // A push with the way it is going; under a finger, a real one.
      const push = kick > 0 ? 95 : swing * Math.sign(roll.w || 1);
      kick = Math.max(0, kick - f.dt * 5);
      const a = roll.step(f.dt, 30, won < 2 ? 1.2 : 0.35, push);
      if (Math.sin(a) > 0.9 && Math.abs(a - best) > 2) { won = 0; best = a; }
      if (Math.sin(a) < -0.5) best = a;
      won += f.dt;
      piece.rest(pearl);
      pearl.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0);
      // It rolls on the gold as it goes: you see it in the light on it.
      pearl.rotation.z = -a * (0.17 / 0.083);
      piece.turn(hoop, 0, 0, -Math.cos(a) * 0.06);
      piece.size(hoop, 1 + Math.exp(-won * 4) * Math.sin(won * 24) * 0.05);
      glint.sprite.position.set(pearl.position.x - 0.026, pearl.position.y + 0.032, 0.075);
      glint.set(0.9);
      cheer.set(Math.exp(-won * 2.4));
      sparks.show(won < 1);
      for (let i = 0; i < 10; i += 1) { const b = (i / 10) * TAU, r = 0.12 + won * 0.16; sparks.set(i, Math.cos(b) * r, Math.sin(b) * r - won * won * 0.08, 0.04, clamp01(1 - won) * 1.1, won * 6, i); }
    };
  },

  /* A thousand flowers, they call it: this one is still opening. */
  "millefiori-earrings": piece => {
    const petals = piece.all("petal"), heart = piece.part("heart"), glass = piece.part("glass");
    const root = glass.parent!;
    const dot = new THREE.SphereGeometry(0.021, 12, 9);
    const rings = [0xf7f1e3, 0xf2b63c, 0x2f5f95].map(colour => new Motes(piece, root, 12, dot, phys(colour, { roughness: 0.08, clearcoat: 1 })));
    const shine = new Glow(piece, root, 0xbff2ff, 0.14, [-0.05, 0.06, 0.15]);
    // Out from the middle over the round of the glass.
    const onGlass = (r: number, a: number, lift: number, out: THREE.Vector3) => { const t = r / 0.15; const R = 0.15 + lift; return out.set(Math.cos(a) * Math.sin(t) * R, Math.sin(a) * Math.sin(t) * R, Math.cos(t) * R); };
    const at = new THREE.Vector3();
    return f => {
      const open = 0.5 + 0.5 * Math.sin(f.c * 0.7) * mix(0.4, 1, f.awake) + f.joy * 0.4;
      const turn = f.c * 0.25 + f.joy * 1.4;
      petals.forEach((petal, i) => {
        onGlass(mix(0.066, 0.1, open), (i / 6) * TAU + turn, -0.006, at);
        piece.rest(petal);
        petal.position.copy(at);
        petal.rotation.set(0, 0, (i / 6) * TAU + turn);
        petal.scale.set(mix(0.85, 1.15, open), mix(1.05, 0.72, open), 0.8);
      });
      piece.size(heart, mix(0.85, 1.25, 1 - open) + Math.sin(f.t * 3) * 0.04);
      // New rings come up from the heart and go over the edge.
      rings.forEach((ring, n) => {
        ring.show();
        const k = (f.c * 0.085 + n / 3 + f.joy * 0.1) % 1;
        for (let i = 0; i < 12; i += 1) {
          const a = (i / 12) * TAU - turn * (n % 2 ? 0.6 : 1) + n * 0.26;
          onGlass(0.045 + k * 0.25, a, 0.002, at);
          const size = hold(k, 0.16) * mix(0.3, 1.05, k) * (1 + Math.sin(f.t * 2 + i + n) * 0.06);
          ring.set(i, at.x, at.y, at.z, size, 0, 0, a, size * 0.7, size * 0.5);
        }
      });
      shine.sprite.position.set(-0.05 + Math.sin(f.c * 0.4) * 0.02, 0.07, 0.15);
      shine.set(0.6);
    };
  },

  /* Somebody has opened the window, and the plum has come in. */
  "s33v3-window-lattice": piece => {
    const root = piece.part("window");
    const across: THREE.Object3D[] = [], upright: THREE.Object3D[] = [];
    root.traverse(o => { if (o.name === "across") across.push(o); else if (o.name === "upright") upright.push(o); });
    const bark = std(0x5a3d2c, 0, 0.8);
    const branch = new Tendril(bark, 0.34, t => 0.0085 * (1 - t * 0.6), 18, 6);
    const limb = piece.bring(root, group(branch.mesh));
    const twig = new Tendril(bark, 0.13, t => 0.005 * (1 - t * 0.5), 10, 5);
    const side = piece.bring(root, group(twig.mesh));
    const N = 9;
    const petals = new Motes(piece, root, N * 5, new THREE.SphereGeometry(0.0115, 9, 7), phys(0xf6a6bd, { roughness: 0.5, sheen: 0.5 }));
    const hearts = new Motes(piece, root, N, new THREE.SphereGeometry(0.0062, 8, 6), lampMaterial(0xffd85a));
    const fallen = new Motes(piece, root, 8, new THREE.SphereGeometry(0.0115, 8, 6), phys(0xf6a6bd, { roughness: 0.5 }));
    const moon = new Glow(piece, root, 0xfff3cf, 0.42, [0.03, 0.05, 0.05]);
    const flies = [0, 1, 2].map(() => new Glow(piece, root, 0xe6ff8a, 0.06));
    const at = new THREE.Vector3();
    return f => {
      // The bars move in their grooves and make another pattern.
      const slide = 0.5 - 0.5 * Math.cos(f.c * 0.35);
      across.forEach((bar, i) => piece.move(bar, 0, (i - 1) * mix(0, -0.034, slide) + f.joy * Math.sin(f.t * 12 + i) * 0.004, 0));
      upright.forEach((bar, i) => piece.move(bar, (i - 1) * mix(0, 0.026, slide), 0, 0));
      const grown = clamp01(0.45 + f.awake * 0.3 + f.world.study * 0.35);
      limb.visible = side.visible = true;
      limb.position.set(-0.19, -0.08, 0.05);
      limb.rotation.z = -0.95 + Math.sin(f.t * 0.9) * 0.03;
      branch.pose(0.55, 0.16, 1.2 + Math.sin(f.c * 0.5) * 0.2, 0.05, grown);
      branch.along(0.42, at);
      at.applyEuler(limb.rotation).add(limb.position);
      side.position.copy(at); side.rotation.z = 0.15 + Math.sin(f.t * 1.1) * 0.04;
      twig.pose(-0.4, 0.1, 2, 0, grown);
      petals.show(); hearts.show();
      const bloom = smooth(clamp01(0.35 + f.awake * 0.5 + f.joy + f.world.snow * 0.5));
      for (let i = 0; i < N; i += 1) {
        const onTwig = i > 5;
        const t = onTwig ? 0.45 + (i - 6) * 0.26 : 0.3 + i * 0.135;
        (onTwig ? twig : branch).along(Math.min(0.99, t), at);
        at.applyEuler(onTwig ? side.rotation : limb.rotation).add(onTwig ? side.position : limb.position);
        at.x += (hash(i) - 0.5) * 0.02; at.y += 0.01 * (i % 2 ? 1 : -1); at.z += 0.012;
        const k = bloom * (0.8 + hash(i + 3) * 0.45) * (1 + Math.sin(f.t * 1.7 + i) * 0.05);
        hearts.set(i, at.x, at.y, at.z + 0.006, k);
        for (let j = 0; j < 5; j += 1) { const a = (j / 5) * TAU + i + f.c * 0.1; petals.set(i * 5 + j, at.x + Math.cos(a) * 0.0135 * k, at.y + Math.sin(a) * 0.0135 * k, at.z, k, 0, 0, a, k * 0.82, k * 0.35); }
      }
      fallen.show();
      for (let i = 0; i < 8; i += 1) { const k = (f.t * 0.13 * (1 + f.joy * 2) + hash(i)) % 1; fallen.set(i, mix(-0.1, 0.17, hash(i + 2)) + Math.sin(k * 9 + i) * 0.035, 0.1 - k * 0.36, 0.07 + Math.cos(k * 7 + i) * 0.03, bump(k) * 0.9, k * 8, k * 6, i, bump(k) * 0.75, bump(k) * 0.25); }
      moon.set(0.2 + f.night * 0.4);
      flies.forEach((fly, i) => { fly.sprite.position.set(wander(f.c * 0.35, i * 7) * 0.17, wander(f.c * 0.3, i * 7 + 3) * 0.17, 0.1); fly.set(f.night * Math.max(0, Math.sin(f.t * 1.7 + i * 2)) * 1.6); });
    };
  },

  /* One quarter turn and it is another star. There are more than you would think. */
  "s33v4-orbital-zellige": piece => {
    const root = piece.part("zellige");
    const tiles: THREE.Object3D[] = [];
    root.traverse(o => { if (o.name === "tile") tiles.push(o); });
    const hub = piece.part("hub");
    const COLOURS = [0xf7f3ea, 0x1f5fae, 0xd8433f, 0xf2b63c];
    const shape = (points: Array<[number, number]>) => { const s = new THREE.Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false }); };
    const kite = shape([[-0.052, -0.052], [0.02, -0.04], [0.0, 0.0], [-0.04, 0.02]]), tip = shape([[0.052, 0.052], [0.008, 0.048], [0.048, 0.008]]);
    // Each tile is cut the same; only the way it lies is different.
    const inlays = tiles.map((tile, i) => piece.bring(tile, group(mesh(kite, phys(COLOURS[i], { roughness: 0.2, clearcoat: 0.8 })), mesh(tip, phys(COLOURS[(i + 1) % 4], { roughness: 0.2, clearcoat: 0.8 })))));
    const turns = tiles.map(() => ({ spring: new Spring(0, 1.7, 0.5), goal: 0 }));
    const runners = new Motes(piece, root, 8, new THREE.SphereGeometry(0.0095, 12, 9), lampMaterial(0xffe0a0));
    const PATTERNS = [[0, 0, 0, 0], [1, 1, 1, 1], [0, 2, 2, 0], [2, 1, 3, 0], [2, 2, 2, 2], [1, 3, 3, 1]];
    let n = 0, next = 2;
    return f => {
      next -= f.dt * mix(0.2, 1, f.awake) * (1 + f.joy * 5);
      if (next < 0) { n += 1; next = 2.4; turns.forEach((turn, i) => { const want = PATTERNS[n % PATTERNS.length][i]; let d = (want - turn.goal) % 4; if (d < 0) d += 4; turn.goal += d; }); }
      tiles.forEach((tile, i) => {
        const q = turns[i].spring.to(turns[i].goal, f.dt);
        const moving = Math.abs(turns[i].goal - q);
        piece.turn(tile, 0, 0, -0.1 + q * Math.PI / 2);
        piece.move(tile, 0, 0, Math.min(1, moving) * 0.028);
        inlays[i].visible = true;
        // Laid with the point to the middle.
        inlays[i].position.z = 0.044;
        inlays[i].rotation.z = [1, 0, 2, 3][i] * Math.PI / 2;
      });
      piece.size(hub, 1 + bump(clamp01(next < 0.5 ? (0.5 - next) * 2 : 0)) * 0.5 + f.joy * 0.4);
      runners.show();
      for (let i = 0; i < 8; i += 1) { const a = f.c * 0.4 + (i / 8) * TAU; runners.set(i, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.016, 0.6 + 0.5 * Math.max(0, Math.sin(f.t * 3 - i * 0.8))); }
    };
  },

  /* It writes the one stroke it knows, looks at it, and writes it again. */
  "s33v4-orbital-calligraphy": piece => {
    const stroke = piece.part("stroke"), dot = piece.part("dot");
    const root = stroke.parent!;
    const soft = piece.soft(stroke);
    const where = (t: number, out: THREE.Vector3) => out.set(Math.sin(t * Math.PI * 1.6) * 0.14, -t * 0.34, 0);
    const width = (t: number) => 0.008 + 0.03 * Math.sin(t * Math.PI * 0.85);
    // Which part of the stroke each of its vertices belongs to: the nearest place on the curve.
    const along = new Float32Array(soft.count);
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < soft.count; i += 1) {
      p.fromArray(soft.base, i * 3);
      let best = 9;
      for (let n = 0; n <= 60; n += 1) { const d = where(n / 60, q).distanceToSquared(p); if (d < best) { best = d; along[i] = n / 60; } }
    }
    const bamboo = std(0xc79a56, 0.05, 0.5), hair = std(0x15181d, 0, 0.6), red = glaze(0xc2342b);
    const brush = piece.bring(root, (() => {
      const tuft = mesh(new THREE.LatheGeometry([[0.0001, 0], [0.008, 0.014], [0.0145, 0.034], [0.012, 0.052]].map(([x, y]) => new THREE.Vector2(x, y)), 14), hair);
      return group(tuft, mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.016, 14), red, 0, 0.058, 0), mesh(new THREE.CylinderGeometry(0.0095, 0.0105, 0.17, 12), bamboo, 0, 0.148, 0), mesh(new THREE.TorusGeometry(0.008, 0.002, 6, 14), red, 0, 0.24, 0));
    })());
    const ink = new Motes(piece, root, 12, new THREE.SphereGeometry(0.0085, 10, 8), phys(0x14171c, { roughness: 0.06, clearcoat: 1 }));
    const seal = piece.bring(root, group(box(0.042, 0.042, 0.008, glaze(0xc2342b, 0.35)), box(0.024, 0.005, 0.002, glaze(0xfff3e6), 0, 0.009, 0.005), box(0.024, 0.005, 0.002, glaze(0xfff3e6), 0, -0.009, 0.005), box(0.005, 0.024, 0.002, glaze(0xfff3e6), 0, 0, 0.005)));
    let was = false, clock = 0.6;
    return f => {
      clock += (f.dt / 9.5) * mix(0.3, 1, f.awake);
      if (f.joy > 0.6 && !was) clock = Math.floor(clock) + 0.94;
      was = f.joy > 0.3;
      const k = clock % 1;
      // Written in a third of it, slow at the press and quick at the flick; admired; washed away.
      const w = k < 0.34 ? (k / 0.34) : 1;
      const at = w + Math.sin(w * TAU) * 0.07;
      const fade = smooth((k - 0.93) / 0.07);
      soft.apply((out, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const t = along[i];
          const on = fade > 0 ? 1 - fade : smooth((at - t) * 26 + (w >= 1 ? 1 : 0));
          where(Math.min(t, fade > 0 ? t : Math.max(0, at)), q);
          where(t, p);
          const j = i * 3, run = fade * (0.02 + hash(Math.floor(t * 14)) * 0.07);
          out[j] = q.x + (base[j] - p.x) * on;
          out[j + 1] = q.y + (base[j + 1] - p.y) * on - run;
          out[j + 2] = q.z + (base[j + 2] - p.z) * on;
        }
      });
      const writing = k < 0.36;
      where(clamp01(at), p);
      const lift = writing ? 0 : smooth((k - 0.36) / 0.12);
      const back = smooth((k - 0.84) / 0.16);
      const up = lift * (1 - back);
      where(0, q);
      brush.visible = true;
      const hx = writing ? p.x : mix(mix(p.x, 0.19, lift), q.x, back), hy = writing ? p.y : mix(mix(p.y, -0.12, lift), q.y, back);
      brush.position.set(hx, hy, 0.018 + width(clamp01(at)) * (writing ? 0.8 : 1) + up * 0.06);
      brush.rotation.set(0.85 - up * 0.4, 0, -0.35 + (writing ? Math.sin(at * 6) * 0.22 : Math.sin(f.t * 1.2) * 0.08));
      const pressed = smooth((k - 0.44) * 16) * (1 - fade);
      seal.visible = pressed > 0.02;
      seal.position.set(-0.11, -0.29, 0.02 + (1 - pressed) * 0.12);
      seal.scale.setScalar(Math.max(0.01, pressed) * 1.1);
      seal.rotation.z = 0.08;
      piece.size(dot, 0.4 + 0.6 * smooth((w - 0.95) * 20) * (1 - fade) + bump(clamp01((k - 0.34) * 9)) * 0.35);
      ink.show(writing || fade > 0);
      for (let i = 0; i < 12; i += 1) { const u = (f.t * 1.3 + hash(i)) % 1, a = hash(i + 4) * TAU; ink.set(i, p.x + Math.cos(a) * u * 0.05 * (writing ? 1 : 2), p.y + Math.sin(a) * u * 0.03 - u * u * 0.09, 0.03, bump(u) * (writing ? 0.7 : fade)); }
    };
  },

  /* A day on it is longer than its year. It turns, but you must be patient; the wind off the sun is not. */
  "s33v4-space-mercury": piece => {
    const root = piece.part("mercury");
    const globe = piece.pivot([piece.part("day"), piece.part("night")], [0, 0, 0]);
    const rim = piece.part("rim");
    const sodium = new Puffs(piece, root, 12, 0xffc24a, 0.15);
    const wind = new Motes(piece, root, 16, new THREE.CapsuleGeometry(0.0022, 0.03, 3, 5), lampMaterial(0xffe39a));
    const heat = new Glow(piece, root, 0xffb45a, 0.24);
    const craters = new Motes(piece, globe, 12, new THREE.TorusGeometry(0.017, 0.0042, 6, 18), std(0x9aa3ad, 0.6, 0.4));
    const seeds = Array.from({ length: 12 }, (_, i) => new THREE.Vector3().setFromSphericalCoords(0.1445, 0.6 + hash(i) * 1.9, hash(i + 5) * TAU));
    const quick = std(0xe9eef4, 1, 0.04);
    const beads = new Motes(piece, root, 4, new THREE.SphereGeometry(0.0135, 16, 12), quick);
    const turn = new Spring(0, 0.5, 0.7);
    const zed = new THREE.Vector3(0, 0, 1), e = new THREE.Euler(), quat = new THREE.Quaternion();
    let goal = 0, was = false;
    return f => {
      if (f.joy > 0.6 && !was) goal += Math.PI;
      was = f.joy > 0.3;
      const a = f.c * 0.16 + turn.to(goal, f.dt);
      piece.turn(globe, 0, a, 0);
      piece.turn(rim, Math.sin(f.c * 0.3) * 0.3, 0, 0);
      craters.show();
      seeds.forEach((seed, i) => { quat.setFromUnitVectors(zed, e0.copy(seed).normalize()); e.setFromQuaternion(quat); const s = 0.5 + hash(i + 9) * 0.8; craters.set(i, seed.x, seed.y, seed.z, s, e.x, e.y, e.z); });
      // The sun is off to the upper left; what it blows off goes the other way.
      wind.show();
      for (let i = 0; i < 16; i += 1) {
        const u = (f.t * (0.7 + hash(i) * 0.4) + hash(i + 2)) % 1, lane = (hash(i + 6) - 0.5) * 0.34;
        const x = mix(-0.32, 0.3, u), part = Math.exp(-((x / 0.1) ** 2)) * 0.085 * Math.sign(lane || 1);
        wind.set(i, x * 0.94 - (lane + part) * 0.3, -x * 0.3 + (lane + part), 0.05 + hash(i + 8) * 0.1, bump(u), 0, 0, Math.PI / 2 - 0.31, bump(u) * (1 + f.joy), bump(u));
      }
      for (let i = 0; i < 12; i += 1) { const u = (f.t * 0.4 + i / 12) % 1; sodium.set(i, u, 0.13 + u * 0.2, -0.04 - u * 0.07 + (hash(i) - 0.5) * 0.07, -0.02, 0.32, 1.3); }
      heat.sprite.position.set(-0.11, 0.06, 0.1);
      heat.set(0.35 + Math.sin(f.t * 2) * 0.08);
      // And it is named for the metal too.
      beads.show();
      for (let i = 0; i < 4; i += 1) { const u = (f.c * 0.2 + i / 4) % 1, b = u * TAU; const s = 1 + Math.sin(f.t * 5 + i) * 0.12; beads.set(i, Math.cos(b) * 0.19, Math.sin(b) * 0.19, Math.sin(b * 2) * 0.03, s * 0.85, 0, 0, b, 0.85 / s, 0.85); }
    };
  },

  /* The evening star: first lit, when the rest of the sky has not decided. */
  "s33v4-space-vesper": piece => {
    const root = piece.part("vesper");
    const pillars: THREE.Object3D[] = [];
    root.traverse(o => { if (o.name === "pillar") pillars.push(o); });
    const glass = phys(0x9b6cff, { roughness: 0.03, clearcoat: 1, emissive: 0x7a3df0, emissiveIntensity: 0.35, flatShading: true });
    const N = 12;
    const point = new THREE.CylinderGeometry(0.0001, 0.011, 0.07, 6);
    point.translate(0, 0.035, 0);
    const buds = new Motes(piece, root, N, point, glass);
    const lights = pillars.map(() => new Glow(piece, root, 0xb78cff, 0.2));
    const star = new Glow(piece, root, 0xfff3d6, 0.2, [0, -0.33, 0.04]);
    const spike = piece.bring(root, group(mesh(new THREE.OctahedronGeometry(0.02, 0), lampMaterial(0xfff0c4)), mesh(new THREE.OctahedronGeometry(0.02, 0), lampMaterial(0xfff0c4))));
    spike.children[0].scale.set(0.28, 2.1, 0.28); spike.children[1].scale.set(2.1, 0.28, 0.28);
    const chimes = pillars.map(() => new Ripple(piece, root, 0xcbb0ff, 0.02, 0.14));
    const dust = new Motes(piece, root, 14, new THREE.OctahedronGeometry(0.005, 0), lampMaterial(0xe2d2ff));
    return f => {
      // Brightest from five to nine in the evening, and before sunrise: it is the morning star too.
      const h = f.world.hour;
      const dusk = Math.max(Math.exp(-(((h - 18.8) / 2) ** 2)), Math.exp(-(((h - 5.2) / 1.2) ** 2)));
      const strong = 0.5 + dusk * 0.5 + f.joy * 0.5;
      // Struck one after another: three notes, then a rest.
      const bar = (f.c * 0.34) % 1;
      pillars.forEach((pillar, i) => {
        const k = clamp01((bar - i * 0.16) / 0.3);
        const ring = k > 0 && k < 1 ? Math.exp(-k * 5) : 0;
        piece.size(pillar, 1, 1 + Math.sin(f.c * 0.8 + i * 2) * 0.05 + ring * 0.08, 1);
        piece.turn(pillar, 0, Math.sin(f.c * 0.5 + i) * 0.5, Math.sin(f.t * 30) * ring * 0.03);
        const r = piece.rest(pillar).p;
        lights[i].sprite.position.set(r.x * 1.5, r.y - 0.02, 0.06);
        lights[i].set((0.25 + ring) * strong);
        chimes[i].mesh.position.set(r.x * 2, r.y - 0.06, 0.06);
        chimes[i].set(ring > 0 ? k : -1, 0.6);
      });
      buds.show();
      for (let i = 0; i < N; i += 1) {
        const a = i * 2.4, cycle = (f.c * 0.045 + hash(i)) % 1;
        const g = smooth(cycle * 4) * (1 - smooth((cycle - 0.9) * 10)) * (0.55 + f.world.study * 0.5 + f.joy * 0.3);
        buds.set(i, Math.cos(a) * 0.05, -0.03 - hash(i + 2) * 0.03, Math.sin(a) * 0.05, g > 0.02 ? g : 0, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9, g > 0.02 ? g * (0.7 + hash(i + 4) * 0.7) : 0, g > 0.02 ? g : 0);
      }
      spike.visible = true;
      const tw = 0.7 + 0.3 * Math.sin(f.t * 3.3) * Math.sin(f.t * 1.9);
      spike.position.set(0, -0.335, 0.04); spike.scale.setScalar(tw * strong * 1.15); spike.rotation.z = Math.sin(f.c * 0.4) * 0.3;
      star.set(tw * strong);
      dust.show();
      for (let i = 0; i < 14; i += 1) { const u = (f.t * 0.16 + hash(i)) % 1; dust.set(i, Math.cos(i * 2.2 + u * 2) * 0.12, -0.36 + u * 0.4, Math.sin(i * 2.2 + u * 2) * 0.1 + 0.03, bump(u) * strong, u * 6, i); }
    };
  },

  /* Three beads and a moon you cannot see: when one is high another is low. */
  "s33v4-space-thalassa": piece => {
    const root = piece.part("tide");
    const beads: THREE.Object3D[] = [];
    root.traverse(o => { if (o.name === "bead") beads.push(o); });
    const one = fish({ body: 0xf2862e, belly: 0xffe2b8, veil: 0.4, round: 1.15 });
    const leaper = piece.bring(root, group(one.group));
    const foam = new Motes(piece, root, 20, new THREE.SphereGeometry(0.0085, 8, 6), phys(0xf2fbff, { roughness: 0.15, clearcoat: 1 }));
    const rings = beads.map(() => new Ripple(piece, root, 0xbff0ff, 0.05, 0.12));
    const bubbles = new Motes(piece, root, 14, new THREE.SphereGeometry(0.0075, 8, 6), phys(0xdff6ff, { roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.6 }));
    let hop = 1, at = 0, to = 1, wait = 1;
    const p = beads.map(() => new THREE.Vector3());
    return f => {
      beads.forEach((bead, i) => {
        const r = piece.rest(bead).p;
        // Up at the ends when it is low in the middle, and the other way about.
        const tide = Math.sin(f.c * 0.75 + (i === 1 ? Math.PI : i * 0.35)) * (0.032 + f.joy * 0.03);
        const s = 1 + Math.sin(f.t * 2.1 + i * 2) * 0.035;
        piece.move(bead, 0, tide, 0);
        piece.size(bead, s, 2 - s, s);
        p[i].set(r.x, r.y + tide, 0);
        const beat = (f.c * 0.4 + i * 0.33) % 1;
        rings[i].mesh.position.set(r.x, r.y + tide, 0.02);
        rings[i].set(beat, 0.45);
      });
      wait -= f.dt * f.awake;
      if ((wait < 0 || f.joy > 0.8) && hop >= 1) { at = to; const way = [1, hash(f.t) > 0.5 ? 2 : 0, 1]; to = way[at]; hop = 0; wait = 2.2 + hash(f.t + 1) * 2.4; }
      hop = Math.min(1, hop + f.dt * 1.15);
      const going = hop < 1;
      const e = hop;
      const x = mix(p[at].x, p[to].x, e), y = mix(p[at].y, p[to].y, e) + Math.sin(e * Math.PI) * 0.17;
      const way = Math.sign(p[to].x - p[at].x) || 1;
      leaper.visible = going;
      // Out of one bead and into the next, nose along the arc.
      const slope = (p[to].y - p[at].y) + Math.cos(e * Math.PI) * Math.PI * 0.17;
      leaper.position.set(x, y, 0.05);
      leaper.rotation.set(0, way > 0 ? 0 : Math.PI, Math.atan2(slope, Math.abs(p[to].x - p[at].x)));
      leaper.scale.setScalar(0.1 * hold(e, 0.1));
      one.swim(f, 4, 3, 1);
      foam.show();
      for (let i = 0; i < 20; i += 1) {
        const enter = i >= 10, b = enter ? p[to] : p[at];
        const u = clamp01(enter ? (hop >= 1 ? 1 : (hop - 0.86) / 0.14) : hop / 0.4);
        const a = -0.3 + hash(i) * 3.7;
        foam.set(i, b.x + Math.cos(a) * u * 0.08, b.y + 0.045 + Math.sin(a) * u * 0.09 - u * u * 0.1, 0.05, bump(u) * (0.6 + hash(i + 3) * 0.7));
      }
      bubbles.show();
      for (let i = 0; i < 14; i += 1) { const b = p[i % 3], u = (f.t * 0.3 + hash(i)) % 1; bubbles.set(i, b.x + Math.sin(u * 8 + i) * 0.025, b.y + 0.04 + u * 0.13, 0.04, bump(u) * (0.5 + hash(i + 2) * 0.6)); }
    };
  },
};

const spare = new THREE.Vector3();
const e0 = new THREE.Vector3();
