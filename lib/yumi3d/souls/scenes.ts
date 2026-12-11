import * as THREE from "three";

import { bake, glaze, group, mesh, phys, std } from "../outfitKit";
import { animal, bird, blink, furred, MiniEye, Tendril } from "./creatures";
import { Glow, Motes, Puffs, Ripple } from "./props";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU, wander, type Piece, type SoulBuilder, type SoulFrame } from "./soul";
import { box, car, lampMaterial } from "./toys";

/* =========================================================
   郵票和吊飾活起來 · the picture goes on (Chi, 2026-12-10)

   Twelve pins and fourteen charms that stopped at one picture. The story
   in each goes on from there: the train on the ticket is running, the sun
   on the stamp rises and sets by your own clock, there is an octopus in
   the amphora and a planet crossing the star in Kepler's window.

   Frames: a pin's plate faces +Z with its front near z .05; a charm hangs
   from a ring at the origin, its body about -0.25 to -0.7.
   ========================================================= */

const v = new THREE.Vector3();

/** Where the sun stands by the reader's clock: -1 and 1 at the horizons, beyond them at night. */
function sunAt(hour: number) { return (hour - 12) / 6.5; }

const paper = (colour: THREE.ColorRepresentation) => phys(colour, { roughness: 0.75, side: THREE.DoubleSide, sheen: 0.3 });

/** A picture cut from card: a flat shape with a little thickness. */
function cut(points: Array<[number, number]>, depth: number, material: THREE.Material) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), material);
}

/** A cloud of four balls, flat at the back. */
function cloud(material: THREE.Material, size = 1) {
  const puff = group();
  for (const [x, y, r] of [[-0.055, 0, 0.033], [-0.012, 0.018, 0.046], [0.04, 0.004, 0.036], [0, -0.008, 0.034]] as const) {
    const ball = mesh(new THREE.SphereGeometry(r * size, 12, 9), material, x * size, y * size, 0);
    ball.scale.z = 0.5;
    puff.add(ball);
  }
  return puff;
}

const FLAG = 0xd8433f;

/** The five signal modules: a little machine each, with its own idea of what a signal is. */
function module(piece: Piece) {
  const screen = piece.part("screen");
  const root = screen.parent!;
  const bars = piece.all("bar");
  const lamp = piece.part("lamp");
  const antenna = piece.pivot([piece.part("antenna")], [0.1, 0.24, 0]);
  const light = new Glow(piece, root, 0xc9ffe0, 0.2, [0, -0.18, 0.14]);
  const waves = [0, 1, 2].map(() => new Ripple(piece, root, 0x9fe8ff, 0.02, 0.2, [0.2, 0.4, 0.01]));
  return {
    root, bars, lamp,
    /** The antenna hunts about, the lamp beats, and a call goes out of its tip. */
    live(f: SoulFrame, hunt = 1) {
      const a = wander(f.c * 0.5, 4) * 0.5 * hunt + f.joy * Math.sin(f.t * 19) * 0.25;
      piece.turn(antenna, 0, 0, a);
      const beat = Math.max(0, Math.sin(f.t * 3.1)) ** 4;
      piece.size(lamp, 1 + beat * 0.25);
      light.set(0.2 + beat * 0.8);
      const call = f.act(6, 6, 2.4);
      waves.forEach((wave, i) => {
        wave.mesh.position.set(0.1 + Math.cos(1 + a) * 0.19, 0.24 + Math.sin(1 + a) * 0.19, 0.01);
        wave.set(call >= 0 ? (call * 1.6 - i * 0.2) : f.joy > 0.05 ? 1 - f.joy - i * 0.15 : -1, 0.8);
      });
    },
    /** A bar stands on its foot at that height, 0..1. */
    level(i: number, k: number) {
      piece.size(bars[i], 1, Math.max(0.06, k), 1);
      piece.move(bars[i], 0, -0.115 * (1 - Math.max(0.06, k)), 0);
    },
  };
}

export const SCENE_SOULS: Record<string, SoulBuilder> = {
  /* Your own sun over it, weather drifting by, and somebody going up with a flag. */
  "s33-mountain-stamp": piece => {
    const sun = piece.part("sun"), mountain = piece.part("mountain");
    const root = mountain.parent!;
    const shine = new Glow(piece, root, 0xffd98a, 0.3);
    const white = phys(0xffffff, { roughness: 0.8 });
    const clouds = [0, 1].map(i => piece.bring(root, cloud(white, 0.95 - i * 0.25)));
    const coat = glaze(0xe0563f);
    const climber = piece.bring(root, group(mesh(new THREE.CapsuleGeometry(0.011, 0.016, 4, 10), coat, 0, 0.022, 0), mesh(new THREE.SphereGeometry(0.0115, 12, 9), phys(0xf2cda6), 0, 0.046, 0), mesh(new THREE.SphereGeometry(0.0125, 12, 6, 0, TAU, 0, 1.4), glaze(0x27466b), 0, 0.049, 0), box(0.016, 0.02, 0.012, glaze(0x35644b), -0.012, 0.026, 0)));
    const flag = piece.bring(root, group(mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.075, 6), std(0xcfd6da, 0.6, 0.3), 0, 0.037, 0)));
    const cloth = cut([[0, 0.075], [0.05, 0.062], [0, 0.045]], 0.003, paper(FLAG));
    flag.add(cloth);
    const snow = new Motes(piece, root, 16, new THREE.SphereGeometry(0.005, 6, 5), white);
    const PATH = [[-0.165, -0.15], [-0.06, 0.045], [0.0, -0.022], [0.08, 0.096]] as const;
    const along = (k: number): [number, number] => {
      const q = clamp01(k) * 3, i = Math.min(2, Math.floor(q));
      return [mix(PATH[i][0], PATH[i + 1][0], q - i), mix(PATH[i][1], PATH[i + 1][1], q - i)];
    };
    return f => {
      const s = sunAt(f.world.hour);
      // Up over the sky by day; at night it waits behind the mountain.
      const a = (s + f.joy * 0.4) * 1.25;
      const up = Math.abs(s) < 1.05;
      piece.move(sun, Math.sin(a) * 0.17 - 0.11, (up ? Math.cos(a) * 0.19 + 0.02 : -0.2) - 0.17, up ? 0 : -0.016);
      piece.size(sun, 1 + Math.sin(f.t * 1.6) * 0.05);
      shine.sprite.position.copy(sun.position).setZ(0.1);
      shine.set(up ? 0.6 : 0);
      clouds.forEach((puff, i) => {
        const k = (f.c * 0.028 * (1 + i * 0.5) + i * 0.47 + 0.2) % 1;
        puff.visible = true;
        puff.position.set(mix(-0.2, 0.2, k), 0.15 - i * 0.075, 0.1 + i * 0.012);
        puff.scale.setScalar(hold(k, 0.14) * 1.15);
      });
      // An hour's climb in half a minute, and a while at the top.
      const k = (f.c / 30) % 1;
      const going = clamp01(k / 0.68);
      const [x, y] = along(going);
      const [nx] = along(going + 0.01);
      const top = going >= 1;
      climber.visible = true;
      climber.position.set(x, y - 0.012 + Math.abs(Math.sin(f.t * 7)) * 0.005 * (top ? f.joy * 4 : f.awake), 0.085);
      climber.scale.setScalar(hold(clamp01(k / 0.97), 0.03) * 1.5);
      climber.rotation.z = top ? Math.sin(f.t * 6) * 0.12 * (0.3 + f.joy) : Math.sin(f.t * 7) * 0.12 - Math.sign(nx - x) * 0.06;
      flag.visible = top && k < 0.97;
      flag.position.set(0.104, 0.085, 0.085);
      flag.scale.set(1, smooth(clamp01((k - 0.69) * 30)), 1);
      cloth.rotation.y = Math.sin(f.t * 5) * 0.35;
      const snowing = f.world.snow;
      snow.show(snowing > 0.05);
      for (let i = 0; i < 16; i += 1) {
        const u = (f.t * 0.16 * (0.7 + hash(i) * 0.6) + hash(i + 3)) % 1;
        snow.set(i, (hash(i + 7) - 0.5) * 0.4 + Math.sin(f.t + i) * 0.015, 0.27 - u * 0.5, 0.1, snowing * hold(u, 0.1));
      }
    };
  },

  /* The three rules on the ticket are a runway. 33 is boarding. */
  "s33-boarding-tag": piece => {
    const plate = piece.part("plate");
    const root = plate.parent!;
    const white = phys(0xffffff, { roughness: 0.25, clearcoat: 0.8 });
    const blue = glaze(0x2f64a8);
    const hull = mesh(new THREE.CapsuleGeometry(0.016, 0.1, 8, 14), white);
    hull.rotation.z = Math.PI / 2;
    const wing = cut([[0.02, 0.012], [-0.028, 0.092], [-0.046, 0.092], [-0.022, 0], [-0.046, -0.092], [-0.028, -0.092], [0.02, -0.012]], 0.004, white);
    wing.rotation.x = -Math.PI / 2;
    const fin = cut([[-0.036, 0.01], [-0.062, 0.05], [-0.074, 0.05], [-0.066, 0.006]], 0.004, blue);
    const rear = cut([[-0.044, 0.004], [-0.066, 0.036], [-0.076, 0.036], [-0.066, 0], [-0.076, -0.036], [-0.066, -0.036], [-0.044, -0.004]], 0.004, blue);
    rear.rotation.x = -Math.PI / 2;
    const plane = piece.bring(root, group(hull, wing, fin, rear));
    const lights = new Motes(piece, root, 18, new THREE.SphereGeometry(0.0068, 8, 6), lampMaterial(0xffe7a0));
    const trail = new Puffs(piece, root, 10, 0xffffff, 0.06);
    const line = (n: number) => 0.034 - n * 0.052;
    const at = new THREE.Vector3(), ahead = new THREE.Vector3();
    // Along the middle rule, off the edge, round over her, and back onto it.
    const path = new THREE.CatmullRomCurve3([[-0.14, line(1), 0.07], [0.02, line(1), 0.072], [0.16, line(1) + 0.05, 0.12], [0.3, 0.14, 0.2], [0.22, 0.36, 0.22], [-0.04, 0.4, 0.2], [-0.3, 0.26, 0.2], [-0.34, 0.06, 0.16], [-0.24, line(1) + 0.01, 0.1]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, "catmullrom", 0.5);
    let k = 0;
    return f => {
      const held = k < 0.004 && f.joy < 0.2 ? 0 : 1;
      if (!held) { if (f.act(1, 7, 1) >= 0) k = 0.005; }
      else k += f.dt * (0.05 + smooth(clamp01(k * 6)) * 0.12 + f.joy * 0.08) * mix(0.4, 1, f.awake);
      if (k >= 1) k = 0;
      path.getPointAt(k, at); path.getPointAt(Math.min(0.9999, k + 0.012), ahead);
      plane.visible = true;
      plane.position.copy(at);
      const dx = ahead.x - at.x, dy = ahead.y - at.y;
      plane.rotation.set(0, 0, k < 0.002 ? 0 : Math.atan2(dy, dx));
      // Seen a little from above, and banked into the turn.
      plane.rotateX(0.75 + Math.sin(k * TAU) * 0.5);
      plane.scale.setScalar(1.05 + (at.z - 0.07) * 1.4);
      lights.show();
      for (let i = 0; i < 18; i += 1) {
        const row = i % 2 ? 0 : 2, n = Math.floor(i / 2);
        const run = Math.max(0, 1 - Math.abs(((f.t * 9) % 12) - n) * 0.7);
        lights.set(i, -0.134 + n * 0.0335, line(row), 0.054, (0.55 + run * 0.75) * mix(0.4, 1, f.awake));
      }
      for (let i = 0; i < 10; i += 1) {
        const back = k - 0.02 - i * 0.013;
        if (k > 0.15 && back > 0.1) { path.getPointAt(back, v); trail.set(i, i / 10 + 0.05, v.x, v.y, v.z - 0.01, 0.5, 1); } else trail.set(i, -1, 0, 0, 0);
      }
    };
  },

  /* A rose window, and light coming through it. Turn it and it is another window. */
  "s33-rosette-stamp": piece => {
    const petals = piece.all("petal"), heart = piece.part("heart"), rim = piece.part("rim");
    const root = heart.parent!;
    const geometry = new THREE.SphereGeometry(0.03, 14, 10);
    const panes = [0xe8c15a, 0x4f86c6, 0xd56a86].map(colour => new Motes(piece, root, 8, geometry, phys(colour, { roughness: 0.08, clearcoat: 1, emissive: colour, emissiveIntensity: 0.25 })));
    const shine = new Glow(piece, root, 0xffd9c2, 0.55, [0, 0, 0.1]);
    const turn = new Spring(0, 0.8, 0.7);
    let goal = 0;
    let was = false;
    return f => {
      const step = f.act(2, 5, 1.4) >= 0 || f.joy > 0.6;
      if (step && !was) goal += 1;
      was = step;
      const t = turn.to(goal, f.dt);
      const open = 0.5 + 0.5 * Math.cos(t * Math.PI);
      const breath = Math.sin(f.c * 1.1) * 0.06;
      petals.forEach((petal, i) => {
        const a = (i / 8) * TAU + t * (Math.PI / 8) + breath * 0.5;
        const r = mix(0.052, 0.085, open) + breath * 0.06;
        piece.rest(petal);
        petal.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.05);
        petal.rotation.z = a;
        petal.scale.set(mix(0.6, 1, open) * 1.1, mix(1, 0.75, open), 0.45);
      });
      panes.forEach((pane, n) => {
        pane.show();
        for (let i = 0; i < 8; i += 1) {
          const a = ((i + 0.5) / 8) * TAU - t * (Math.PI / 8) * (n + 1) + n * 0.4;
          const r = n === 0 ? mix(0.124, 0.098, open) : n === 1 ? mix(0.102, 0.132, open) : mix(0.086, 0.052, open);
          const size = (n === 0 ? mix(0.62, 0.5, open) : n === 1 ? mix(0.7, 0.42, open) : mix(0.2, 0.55, open)) * (1 + Math.sin(f.t * 2.4 + i * 0.8 + n) * 0.1);
          pane.set(i, Math.cos(a) * r, Math.sin(a) * r, 0.058 + n * 0.003, size, 0, 0, a, size * 0.7, size * 0.5);
        }
      });
      piece.size(heart, 1 + Math.sin(f.t * 2.4) * 0.1 + f.joy * 0.6);
      piece.turn(rim, 0, 0, f.c * 0.1);
      shine.set(0.25 + f.joy * 0.8 + Math.sin(f.t * 1.2) * 0.1);
    };
  },

  /* Sky lanterns, let go one at a time with a wish in each. */
  "tw-orbit-stamp": piece => {
    const face = piece.part("face");
    const root = face.parent!;
    const silk = [0xe95b4b, 0xf2a23a, 0xf6d36b, 0xe77fa0].map(colour => phys(colour, { roughness: 0.6, side: THREE.DoubleSide, emissive: colour, emissiveIntensity: 0.28 }));
    const lantern = new THREE.LatheGeometry([[0.03, -0.045], [0.04, -0.01], [0.042, 0.025], [0.028, 0.048], [0.0001, 0.054]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
    const lamps = silk.map((material, i) => {
      const flame = mesh(new THREE.SphereGeometry(0.009, 8, 6), lampMaterial(0xfff0b0), 0, -0.036, 0);
      const hoop = mesh(new THREE.TorusGeometry(0.03, 0.0025, 6, 18), std(0x8a6a3a, 0.2, 0.5), 0, -0.045, 0);
      hoop.rotation.x = Math.PI / 2;
      const word = box(0.026, 0.004, 0.002, std(0x5a1a14, 0, 0.6), 0, 0.02, 0.043), word2 = box(0.018, 0.004, 0.002, std(0x5a1a14, 0, 0.6), 0, 0.008, 0.043);
      return { i, holder: piece.bring(root, group(mesh(lantern, material), flame, hoop, word, word2)), glow: new Glow(piece, root, 0xffa04a, 0.2) };
    });
    let up = 0;
    return f => {
      up += f.dt * (0.055 + f.joy * 0.2) * mix(0.35, 1, f.awake);
      lamps.forEach(({ i, holder, glow }) => {
        const k = (up + i / 4) % 1;
        const rise = k * k * 0.35 + k * 0.65;
        // Out of the picture, then up and away in front of her.
        const x = (hash(i * 3.1) - 0.5) * 0.24 + Math.sin(f.c * 0.6 + i * 2) * 0.05 * k;
        const y = -0.17 + rise * 0.78, z = 0.06 + smooth(k * 2) * 0.13;
        holder.visible = true;
        holder.position.set(x, y, z);
        holder.rotation.set(0.06, Math.sin(f.c * 0.5 + i) * 0.5, Math.sin(f.c * 0.9 + i * 1.7) * 0.09);
        holder.scale.setScalar(hold(k, 0.12) * mix(1.15, 0.85, k));
        glow.sprite.position.set(x, y - 0.01, z + 0.05);
        glow.set(hold(k, 0.12) * (0.7 + Math.sin(f.t * 9 + i * 3) * 0.12));
      });
    };
  },

  /* Somebody has gone out to look at the view. */
  "us-orbit-stamp": piece => {
    const root = piece.part("face").parent!;
    const suit = phys(0xffffff, { roughness: 0.45, clearcoat: 0.3 });
    const grey = std(0x9aa6b4, 0.3, 0.5);
    const visor = mesh(new THREE.SphereGeometry(0.032, 18, 12), phys(0xe8a23a, { metalness: 0.75, roughness: 0.08, clearcoat: 1 }), 0, 0.072, 0.02);
    visor.scale.set(1.02, 0.8, 0.95);
    const limb = (x: number, y: number, length: number) => { const joint = group(mesh(new THREE.CapsuleGeometry(0.0145, length, 5, 10), suit, 0, -length / 2, 0), mesh(new THREE.SphereGeometry(0.017, 10, 8), grey, 0, -length - 0.006, 0)); joint.position.set(x, y, 0); return joint; };
    const arms = [limb(-0.036, 0.032, 0.05), limb(0.036, 0.032, 0.05)];
    const legs = [limb(-0.016, -0.034, 0.05), limb(0.016, -0.034, 0.05)];
    const chest = mesh(new THREE.CapsuleGeometry(0.034, 0.034, 8, 16), suit);
    const person = piece.bring(root, group(chest, mesh(new THREE.SphereGeometry(0.041, 20, 14), suit, 0, 0.07, 0), visor, box(0.062, 0.07, 0.026, grey, 0, 0.005, -0.034), box(0.03, 0.02, 0.006, glaze(0x2f64a8), 0, 0.004, 0.034), box(0.007, 0.007, 0.005, lampMaterial(0xff5a4a), 0.008, 0.005, 0.037), ...arms, ...legs));
    const cord = new Motes(piece, root, 26, new THREE.SphereGeometry(0.0052, 6, 5), std(0xe9edf2, 0.2, 0.4));
    const stars = new Motes(piece, root, 9, new THREE.OctahedronGeometry(0.011, 0), lampMaterial(0xfff6d0));
    const spin = new Spring(0, 0.5, 0.5);
    let round = 0;
    return f => {
      const hi = f.act(3, 8, 2.8);
      if (f.joy > 0.7) round = Math.floor(round) + 1;
      const tumble = spin.to(Math.floor(round) * TAU, f.dt);
      const x = 0.07 + wander(f.c * 0.16, 2) * 0.15, y = 0.06 + wander(f.c * 0.14, 6) * 0.13;
      person.visible = true;
      person.position.set(x, y, 0.2 + wander(f.c * 0.11, 9) * 0.05);
      person.rotation.set(Math.sin(f.c * 0.31) * 0.25, wander(f.c * 0.2, 3) * 0.6, Math.sin(f.c * 0.23) * 0.5 + tumble);
      person.scale.setScalar(1.45);
      const wave = hi >= 0 ? hold(hi, 0.2) : 0;
      arms[0].rotation.z = -0.7 + Math.sin(f.c * 0.8) * 0.15;
      arms[1].rotation.z = mix(0.7, 2.5 + Math.sin(f.t * 9) * 0.35, wave) + Math.sin(f.c * 0.7 + 1) * 0.15;
      legs[0].rotation.set(0.35 + Math.sin(f.c * 0.9) * 0.2, 0, -0.16); legs[1].rotation.set(0.15 - Math.sin(f.c * 0.9) * 0.2, 0, 0.16);
      cord.show();
      for (let i = 0; i < 26; i += 1) {
        const u = i / 25;
        const slack = Math.sin(u * Math.PI);
        cord.set(i, mix(-0.13, x, u) + Math.sin(u * 8 + f.c * 0.7) * 0.03 * slack, mix(-0.14, y, u) - slack * 0.07 + Math.cos(u * 6 + f.c * 0.5) * 0.02 * slack, mix(0.04, 0.16, u) + slack * 0.04, 1);
      }
      stars.show();
      for (let i = 0; i < 9; i += 1) stars.set(i, (hash(i) - 0.5) * 0.62, (hash(i + 4) - 0.3) * 0.62, 0.02 + hash(i + 8) * 0.04, 0.4 + 0.6 * Math.max(0, Math.sin(f.t * (1 + hash(i)) + i * 2)) ** 3, f.t * 0.5, i, 0);
    };
  },

  /* A balloon, striped like a tent. It goes up when the burner is lit, and comes down to look. */
  "fr-orbit-stamp": piece => {
    const root = piece.part("face").parent!;
    const gores = [0x2f5fae, 0xf7f3ea, 0xd8433f, 0xf7f3ea].map(colour => phys(colour, { roughness: 0.55, sheen: 0.6, side: THREE.DoubleSide }));
    const outline = [[0.0001, 0.14], [0.05, 0.132], [0.085, 0.1], [0.096, 0.06], [0.083, 0.014], [0.05, -0.034], [0.028, -0.056]].map(([x, y]) => new THREE.Vector2(x, y));
    const envelope = group();
    for (let i = 0; i < 12; i += 1) envelope.add(mesh(new THREE.LatheGeometry(outline, 3, (i / 12) * TAU, TAU / 12), gores[i % 4]));
    bake(envelope);
    const wicker = std(0xa8713d, 0, 0.8);
    const basket = group(mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.026, 14), wicker, 0, -0.112, 0), mesh(new THREE.TorusGeometry(0.02, 0.0035, 6, 18), glaze(0x7a4a22), 0, -0.099, 0));
    basket.children[1].rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i += 1) { const a = (i / 4) * TAU + 0.4; const rope = mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.046, 4), wicker, Math.cos(a) * 0.022, -0.077, Math.sin(a) * 0.022); basket.add(rope); }
    const rider = mesh(new THREE.SphereGeometry(0.011, 10, 8), phys(0xf2cda6), 0.004, -0.085, 0);
    const beret = mesh(new THREE.SphereGeometry(0.0125, 12, 6), glaze(0x1f2a44), 0.005, -0.076, 0);
    beret.scale.y = 0.4;
    basket.add(rider, beret);
    bake(basket);
    const balloon = piece.bring(root, group(envelope, basket));
    const fire = new Glow(piece, root, 0xffa53d, 0.22);
    const white = phys(0xffffff, { roughness: 0.8 });
    const puffs = [0, 1].map(i => piece.bring(root, cloud(white, 0.9 - i * 0.2)));
    const height = new Spring(0, 0.22, 0.8);
    return f => {
      const lit = f.act(2, 6.5, 2.2) >= 0 || f.joy > 0.2 ? 1 : 0;
      const y = height.to(lit ? 1 : 0.15, f.dt);
      balloon.visible = true;
      balloon.position.set(Math.sin(f.c * 0.28) * 0.2, 0.02 + y * 0.24, 0.17 + Math.cos(f.c * 0.28) * 0.04);
      balloon.rotation.set(0.08, f.c * 0.35, Math.cos(f.c * 0.28) * -0.06 + Math.sin(f.t * 1.2) * 0.02);
      balloon.scale.setScalar(1.15 + Math.sin(f.t * 2) * 0.008);
      basket.rotation.z = Math.sin(f.c * 0.9) * 0.07;
      fire.sprite.position.set(balloon.position.x, balloon.position.y - 0.05, balloon.position.z + 0.06);
      fire.set(lit * (0.8 + Math.sin(f.t * 41) * 0.2));
      puffs.forEach((puff, i) => {
        const k = (f.c * 0.03 * (1 + i * 0.4) + i * 0.5) % 1;
        puff.visible = true;
        puff.position.set(mix(0.28, -0.28, k), -0.1 + i * 0.22, 0.075 + i * 0.16);
        puff.scale.setScalar(hold(k, 0.16));
      });
    };
  },

  /* It leans. It straightens itself when it remembers to; it leans again. */
  "it-orbit-stamp": piece => {
    const root = piece.part("face").parent!;
    const stone = phys(0xfbf5e8, { roughness: 0.55 });
    const shade = std(0x8d7f68, 0, 0.8);
    const floors: THREE.Group[] = [];
    for (let i = 0; i < 7; i += 1) {
      const r = i === 6 ? 0.044 : 0.056, h = i === 0 ? 0.05 : 0.042;
      const floor = group(mesh(new THREE.CylinderGeometry(r * 0.82, r * 0.82, h, 20), shade, 0, h / 2, 0), mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.007, 24), stone, 0, h, 0));
      for (let j = 0; j < 12; j += 1) { const a = (j / 12) * TAU; floor.add(mesh(new THREE.CylinderGeometry(0.0046, 0.0052, h, 6), stone, Math.cos(a) * r * 0.95, h / 2, Math.sin(a) * r * 0.95)); }
      floors.push(bake(floor));
    }
    const bell = group(mesh(new THREE.LatheGeometry([[0.0001, 0.03], [0.009, 0.026], [0.012, 0.01], [0.018, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 14), std(0xd8a441, 0.85, 0.25)));
    const tower = piece.bring(root, group(...floors, bell));
    const lean = new Spring(0.1, 0.9, 0.16);
    const rise = new Spring(0, 0.9, 0.55);
    const ring = new Ripple(piece, root, 0xffe3a0, 0.03, 0.18);
    const pigeon = bird({ back: 0x8c97a6, breast: 0xc5ccd6, beak: 0xe0a080 });
    const one = piece.bring(root, group(pigeon.group));
    return f => {
      // Awake, it is built floor by floor, and it knows how it ought to stand.
      const tall = rise.to(0.35 + f.awake * 0.65, f.dt);
      const proud = f.act(4, 8, 3) >= 0 ? 1 : 0;
      const l = lean.to(proud ? 0 : 0.2 + f.joy * 0.55, f.dt);
      let x = 0, y = 0;
      tower.visible = true;
      tower.position.set(-0.035, -0.17, 0.11);
      tower.scale.setScalar(1.05);
      floors.forEach((floor, i) => {
        const k = smooth(clamp01(tall * 7.6 - i));
        // Each floor leans a little less than the one below: so it bends, as it does.
        const a = l * (1.15 - i * 0.05) + Math.sin(f.t * 3 + i) * 0.01 * f.joy;
        floor.visible = k > 0.01;
        floor.position.set(x, y, 0);
        floor.rotation.set(0.12, 0, -a);
        floor.scale.set(1, k, 1);
        const h = (i === 0 ? 0.05 : 0.042) * k;
        x += Math.sin(a) * h; y += Math.cos(a) * h;
      });
      const toll = f.act(5, 9, 2.6);
      const swing = toll >= 0 ? Math.sin(f.t * 8) * 0.6 * hold(toll, 0.2) : f.joy * Math.sin(f.t * 12) * 0.6;
      bell.position.set(x, y + 0.004, 0);
      bell.rotation.z = -l + swing;
      ring.mesh.position.set(-0.035 + x * 1.05, -0.15 + y * 1.05, 0.13);
      ring.set(toll >= 0 ? (toll * 3) % 1 : -1);
      // A pigeon that would like it to make up its mind.
      const off = clamp01(f.joy * 2 + (proud ? 0.5 : 0));
      one.visible = tall > 0.9;
      one.position.set(-0.035 + x * 1.05 + 0.02 - off * 0.09, -0.12 + y * 1.05 + off * 0.1 + Math.sin(f.t * 5) * 0.02 * off, 0.13 + off * 0.05);
      one.scale.setScalar(0.085);
      one.rotation.y = 0.6 - off * 1.6;
      pigeon.live(f, 4, f.awake, off);
    };
  },

  /* A windmill, and the wind in it is the real one. */
  "es-orbit-stamp": piece => {
    const root = piece.part("face").parent!;
    const white = phys(0xfffdf5, { roughness: 0.7 });
    const slate = glaze(0x2c4a7a, 0.4), wood = std(0x8a5a34, 0, 0.7);
    const mill = piece.bring(root, group(mesh(new THREE.CylinderGeometry(0.056, 0.078, 0.19, 24), white, 0, 0.095, 0), mesh(new THREE.ConeGeometry(0.068, 0.08, 24), slate, 0, 0.23, 0), box(0.034, 0.055, 0.01, glaze(0x7d3b22), 0, 0.028, 0.074), box(0.02, 0.022, 0.01, glaze(0x1d2f4d), 0.004, 0.13, 0.062)));
    const sails = group(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 12), wood));
    sails.children[0].rotation.x = Math.PI / 2;
    const cloth: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i += 1) {
      const arm = group(mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.17, 6), wood, 0, 0.085, 0));
      const sail = box(0.044, 0.115, 0.004, paper(0xfbe9c8), 0.024, 0.1, 0);
      cloth.push(sail);
      for (const y of [0.06, 0.09, 0.12]) arm.add(box(0.046, 0.003, 0.006, wood, 0.024, y, 0));
      bake(arm).add(sail);
      arm.rotation.z = (i / 4) * TAU;
      sails.add(arm);
    }
    sails.position.set(0, 0.185, 0.092);
    mill.add(sails);
    const wisps = new Motes(piece, root, 14, new THREE.CapsuleGeometry(0.0022, 0.05, 3, 5), phys(0xffffff, { roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.2 }));
    const petals = new Motes(piece, root, 8, new THREE.SphereGeometry(0.011, 8, 6), phys(0xd8433f, { roughness: 0.5 }));
    let turn = 0, speed = 0;
    return f => {
      const gust = 0.5 + 0.5 * wander(f.c * 0.3, 5) + f.world.rain + f.world.snow * 0.6 + f.joy * 5;
      speed += ((0.35 + gust * 1.7) * mix(0.15, 1, f.awake) - speed) * Math.min(1, f.dt * (f.joy > 0.1 ? 4 : 0.7));
      turn -= speed * f.dt;
      mill.visible = true;
      mill.position.set(-0.01, -0.2, 0.09);
      mill.scale.setScalar(1.28);
      sails.rotation.z = turn;
      cloth.forEach((sail, i) => { sail.rotation.y = 0.25 + speed * 0.05 + Math.sin(f.t * 8 + i) * 0.02 * speed; });
      wisps.show(speed > 0.5);
      for (let i = 0; i < 14; i += 1) {
        const k = (f.t * (0.25 + speed * 0.12) + hash(i)) % 1;
        wisps.set(i, mix(-0.3, 0.34, k), -0.18 + hash(i + 2) * 0.46 + Math.sin(k * 7 + i) * 0.015, 0.08 + hash(i + 5) * 0.2, 1, 0, 0, Math.PI / 2 + Math.cos(k * 7 + i) * 0.2, bump(k) * (0.5 + speed * 0.25), 1);
      }
      petals.show();
      for (let i = 0; i < 8; i += 1) {
        const k = (f.t * (0.12 + speed * 0.06) + i / 8) % 1;
        petals.set(i, mix(-0.28, 0.32, k), 0.16 - k * 0.3 + Math.sin(k * 9 + i) * 0.05, 0.13 + hash(i) * 0.12, bump(k), k * 8, k * 6, i, bump(k) * 0.8, bump(k) * 0.25);
      }
    };
  },

  /* The 3:33, all stations along the line. */
  "s33v3-rail-ticket": piece => {
    const ticket = piece.part("ticket");
    const line = new THREE.CatmullRomCurve3([[-0.23, -0.08, 0.06], [-0.09, 0.02, 0.06], [0.01, -0.01, 0.06], [0.1, 0.08, 0.06], [0.23, 0.04, 0.06]].map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const black = glaze(0x23303c, 0.25), red = glaze(0xc23b30, 0.25), brassy = std(0xe0b252, 0.85, 0.25);
    const wheel = new THREE.CylinderGeometry(0.0085, 0.0085, 0.028, 12);
    const wheels = (g: THREE.Group, xs: number[]) => { for (const x of xs) { const w = mesh(wheel, red, x, 0.0075, 0); w.rotation.x = Math.PI / 2; g.add(w); } return g; };
    const boiler = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.046, 14), black, 0.008, 0.026, 0);
    boiler.rotation.z = Math.PI / 2;
    const engine = wheels(group(boiler, box(0.02, 0.036, 0.028, red, -0.022, 0.032), box(0.062, 0.007, 0.026, black, -0.002, 0.012), mesh(new THREE.CylinderGeometry(0.0065, 0.0045, 0.02, 10), black, 0.022, 0.047, 0), mesh(new THREE.SphereGeometry(0.0055, 10, 8), brassy, 0.005, 0.041, 0), mesh(new THREE.SphereGeometry(0.005, 8, 6), lampMaterial(0xfff0b0), 0.032, 0.028, 0)), [-0.02, 0.002, 0.022]);
    const coach = (colour: number) => wheels(group(box(0.05, 0.026, 0.027, glaze(colour, 0.25), 0, 0.026), box(0.054, 0.005, 0.031, glaze(0xf3ead7), 0, 0.041), box(0.04, 0.009, 0.0285, lampMaterial(0xffe6a8), 0, 0.03)), [-0.016, 0.016]);
    const cars = [engine, coach(0x2f6f78), coach(0xc78a2c)].map(g => piece.bring(ticket, group(g)));
    const steam = new Puffs(piece, ticket, 12, 0xffffff, 0.075);
    const signal = piece.bring(ticket, group(mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.06, 6), std(0x8b98a3, 0.6, 0.3), 0, 0.03, 0), box(0.03, 0.009, 0.004, red, 0.013, 0.056)));
    const born: Array<{ x: number; y: number; at: number }> = Array.from({ length: 12 }, () => ({ x: 0, y: 0, at: -9 }));
    const at = new THREE.Vector3(), way = new THREE.Vector3();
    let s = 0.3, speed = 0, next = 0, clock = 0, n = 0;
    return f => {
      clock += f.dt;
      // It slows for the middle of the ticket, stands a moment, and goes on.
      const k = s % 1.5;
      const station = Math.abs(k - 0.62) < 0.02 && f.joy < 0.1;
      const want = station ? 0.02 : 0.11 + f.joy * 0.3;
      speed += (want * mix(0.25, 1, f.awake) - speed) * Math.min(1, f.dt * 1.6);
      s += speed * f.dt;
      cars.forEach((one, i) => {
        const u = k - 0.06 - i * 0.135;
        const on = hold(u, 0.07);
        one.visible = on > 0.01;
        if (u <= 0 || u >= 1) return;
        line.getPointAt(u, at); line.getTangentAt(u, way);
        one.position.set(at.x, at.y + 0.004, at.z + 0.012);
        one.rotation.set(0.35, 0, Math.atan2(way.y, way.x));
        one.scale.set(on * 1.45, 1.45 * Math.min(1, on * 1.5), 1.45);
        if (i === 0 && clock > next && on > 0.5) {
          next = clock + 0.02 / (speed + 0.03);
          const puff = born[n % 12];
          puff.x = at.x - way.y * 0.08 + way.x * 0.03; puff.y = at.y + way.x * 0.08 + way.y * 0.03; puff.at = clock;
          n += 1;
        }
      });
      born.forEach((puff, i) => steam.set(i, (clock - puff.at) / 1.8, puff.x - (clock - puff.at) * 0.02, puff.y + (clock - puff.at) * 0.05, 0.09, 0.85, 1.2));
      signal.visible = true;
      signal.position.set(0.075, 0.068, 0.045);
      signal.children[1].rotation.z = smooth(clamp01((station ? 0 : 1) * 1)) * 0.7 * clamp01(speed * 12);
    };
  },

  /* The condor has the whole canyon; after dark it belongs to the one who sings. */
  "s33v3-canyon-post": piece => {
    const card = piece.part("card"), sun = piece.part("sun");
    const dark = std(0x2a211f, 0, 0.75, { side: THREE.DoubleSide });
    const wings = [-1, 1].map(side => {
      const w = group(cut([[0, 0.016], [side * 0.05, 0.026], [side * 0.1, 0.02], [side * 0.132, 0.012], [side * 0.11, 0.006], [side * 0.13, -0.004], [side * 0.106, -0.005], [side * 0.118, -0.02], [side * 0.092, -0.014], [side * 0.05, -0.02], [0, -0.016]], 0.003, dark), cut([[side * 0.012, 0.004], [side * 0.06, 0.012], [side * 0.088, 0.008], [side * 0.05, -0.004]], 0.0045, phys(0xf1ece0, { roughness: 0.8, side: THREE.DoubleSide })));
      return w;
    });
    const body = mesh(new THREE.SphereGeometry(0.016, 14, 10), dark, 0, -0.002, 0.002);
    body.scale.set(0.85, 0.85, 1.3);
    const ruff = mesh(new THREE.SphereGeometry(0.0095, 12, 9), phys(0xffffff, { roughness: 0.8 }), 0, 0.006, 0.017);
    const condor = piece.bring(card, group(body, ruff, mesh(new THREE.SphereGeometry(0.0062, 10, 8), glaze(0xd08a6a), 0, 0.011, 0.026), cut([[-0.01, 0], [0.01, 0], [0.017, -0.04], [0, -0.045], [-0.017, -0.04]], 0.003, dark), ...wings));
    const shade = std(0x3a2018, 0, 0.8);
    // Sitting on the rim with its nose up.
    const coyote = piece.bring(card, group(cut([[-0.036, 0], [-0.03, 0.03], [-0.008, 0.052], [0.004, 0.05], [0.016, 0.03], [0.014, 0], [0.004, 0], [0.002, 0.018], [-0.008, 0]], 0.01, shade)));
    const snout = group(cut([[-0.014, -0.006], [-0.008, 0.016], [0.0, 0.016], [0.034, 0.02], [0.034, 0.013], [0.01, -0.008]], 0.01, shade), cut([[-0.01, 0.012], [-0.018, 0.034], [0.0, 0.015]], 0.006, shade));
    snout.position.set(0.0, 0.05, 0);
    coyote.add(snout);
    const moon = piece.bring(card, mesh(new THREE.SphereGeometry(0.048, 20, 14), lampMaterial(0xfff0c4)));
    moon.scale.z = 0.4;
    const shine = new Glow(piece, card, 0xffcf8a, 0.34);
    const song = [0, 1, 2].map(() => new Ripple(piece, card, 0xffe9b8, 0.012, 0.1));
    const weed = piece.bring(card, group());
    const straw = std(0xb98a4a, 0, 0.9);
    for (let i = 0; i < 5; i += 1) { const hoop = mesh(new THREE.TorusGeometry(0.019, 0.0022, 5, 16), straw); hoop.rotation.set(hash(i) * 3, hash(i + 2) * 3, 0); weed.add(hoop); }
    const brass = piece.rest(sun);
    return f => {
      const s = sunAt(f.world.hour);
      const day = 1 - smooth((Math.abs(s) - 0.92) / 0.2);
      const a = s * 1.25 + f.joy * 0.3;
      piece.move(sun, Math.sin(a) * 0.14 - brass.p.x, Math.cos(a) * 0.12 + 0.08 - brass.p.y + (day - 1) * 0.2, (day - 1) * 0.04);
      shine.sprite.position.set(day > 0.5 ? sun.position.x : -0.07, day > 0.5 ? sun.position.y : 0.15, 0.08);
      shine.set(0.6);
      moon.visible = day < 0.5;
      moon.position.set(-0.07, 0.15, 0.04);
      const turn = f.c * 0.5;
      condor.visible = true;
      condor.position.set(Math.cos(turn) * 0.15, 0.12 + Math.sin(turn) * 0.05 + Math.sin(turn * 0.5) * 0.04, 0.13 + Math.sin(turn) * 0.05);
      // On the thermal, banked into it, as you see one from the rim.
      condor.rotation.set(-0.2, -Math.sin(turn) * 0.55, Math.sin(turn + 0.6) * 0.4);
      condor.scale.setScalar(1.05 + Math.sin(turn) * 0.2);
      const beat = f.act(2, 5, 1.2) >= 0 || f.joy > 0.1 ? Math.sin(f.t * 9) * 0.5 : Math.sin(f.t * 1.1) * 0.06;
      wings[0].rotation.z = -0.2 - beat; wings[1].rotation.z = 0.2 + beat;
      const sing = f.act(1, 7, 3.2);
      const loud = Math.max(sing >= 0 ? hold(sing, 0.15) * mix(0.5, 1, f.night) : 0, f.joy);
      coyote.visible = true;
      coyote.position.set(0.088, 0.072, 0.062);
      coyote.scale.setScalar(1.35);
      snout.rotation.z = mix(0.1 + wander(f.c * 0.4, 3) * 0.2, 1.05 + Math.sin(f.t * 7) * 0.05, loud);
      song.forEach((ring, i) => { ring.mesh.position.set(0.13, 0.2, 0.09); ring.set(loud > 0.3 ? (f.t * 0.9 + i / 3) % 1 : -1, loud); });
      const roll = (f.c * 0.06) % 1;
      weed.visible = true;
      weed.position.set(mix(-0.19, 0.19, roll), -0.17 + Math.abs(Math.sin(roll * 22)) * 0.035, 0.08);
      weed.rotation.z = -roll * 24;
      weed.scale.setScalar(hold(roll, 0.06));
    };
  },

  /* Its heart beats, very slowly, and its moon has never once looked away. */
  "s33v4-space-pluto": piece => {
    const heart = piece.part("heart"), pluto = piece.part("pluto");
    const charon = piece.bring(pluto, group(mesh(new THREE.SphereGeometry(0.055, 22, 16), phys(0xa9a3a0, { roughness: 0.85 }))));
    const cap = mesh(new THREE.SphereGeometry(0.0555, 20, 8, 0, TAU, 0, 0.6), phys(0x9a5b48, { roughness: 0.9 }));
    charon.add(cap);
    const faces = [
      { eyes: [-1, 1].map((side, i) => new MiniEye(piece, pluto, [side * 0.05 + 0.02, 0.045, 0.1], [0, 0, 1], 0.021, i + 2, 0x3b1c18)) },
      { eyes: [-1, 1].map((side, i) => new MiniEye(piece, charon, [side * 0.018, 0.008, 0.05], [side * 0.2, 0, 1], 0.0125, i + 6, 0x2b2624)) },
    ];
    const love = new Motes(piece, pluto, 6, new THREE.SphereGeometry(0.0125, 10, 8), phys(0xff8fb0, { roughness: 0.2, clearcoat: 1 }));
    const frost = new Motes(piece, pluto, 14, new THREE.OctahedronGeometry(0.008, 0), lampMaterial(0xdff3ff));
    const blush = new Glow(piece, pluto, 0xff9ab4, 0.4, [0.02, 0, 0.12]);
    return f => {
      // Lub, dub.
      const b = (f.c * (0.75 + f.joy * 1.2)) % 1;
      const beat = Math.exp(-b * 11) + Math.exp(-Math.max(0, b - 0.22) * 14) * (b > 0.22 ? 0.65 : 0);
      piece.size(heart, 1 + beat * (0.1 + f.joy * 0.12), 1 + beat * (0.1 + f.joy * 0.12), 1 + beat * 0.5);
      blush.set(beat * 0.6);
      const a = f.c * 0.5;
      const x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.14, y = Math.sin(a + 0.6) * 0.09;
      charon.visible = true;
      charon.position.set(x, y, 0.1 + z);
      // It keeps its face to Pluto.
      charon.rotation.y = -x * 2.6;
      charon.scale.setScalar(1 + z * 1.2);
      piece.turn(pluto, 0, x * 0.35, -x * 0.12);
      for (const eye of faces[0].eyes) eye.update(f.awake, f);
      for (const eye of faces[1].eyes) eye.update(Math.max(0.5, f.awake) * (z > -0.1 ? 1 : 0), f);
      love.show(f.joy > 0.02 || beat > 0.2);
      for (let i = 0; i < 6; i += 1) {
        const k = (f.t * 0.45 + i / 6) % 1;
        love.set(i, mix(0.02, x, k), mix(0.02, y, k) + bump(k) * 0.09, 0.14 + z * k * 0.5 + bump(k) * 0.05, bump(k) * (0.35 + f.joy) * 1.1);
      }
      frost.show();
      for (let i = 0; i < 14; i += 1) {
        const k = (f.t * 0.11 + hash(i)) % 1;
        frost.set(i, (hash(i + 3) - 0.5) * 0.42 + Math.sin(f.t * 0.7 + i) * 0.02, 0.24 - k * 0.46, 0.12 + hash(i + 6) * 0.08, bump(k) * 0.9, k * 5, k * 4);
      }
    };
  },

  /* A star seen through a window, and the world that crosses it. The light goes
     down by a hundredth; under the window, somebody is writing it down. */
  "s33v4-space-kepler-window": piece => {
    const root = piece.part("window");
    const star = piece.part("star"), orbit = piece.part("orbit");
    const shine = new Glow(piece, root, 0xffc65a, 0.34, [0.05, 0.05, 0.09]);
    const world = piece.bring(root, group(mesh(new THREE.SphereGeometry(0.021, 18, 14), phys(0x2c6f9e, { roughness: 0.45, clearcoat: 0.6 }))));
    const land = std(0x4ea26a, 0, 0.7);
    for (const [x, y, z, r] of [[0.011, 0.008, 0.013, 0.01], [-0.012, -0.004, 0.012, 0.009], [0.002, 0.012, -0.013, 0.011]] as const) world.add(mesh(new THREE.SphereGeometry(r, 10, 8), land, x, y, z));
    const moon = piece.bring(root, mesh(new THREE.SphereGeometry(0.0062, 10, 8), phys(0xd9dde2)));
    const N = 34;
    const curve = new Motes(piece, root, N, new THREE.SphereGeometry(0.0036, 8, 6), lampMaterial(0x9ff0d0));
    const pen = piece.bring(root, mesh(new THREE.SphereGeometry(0.007, 10, 8), lampMaterial(0xffffff)));
    const sky = new Motes(piece, root, 12, new THREE.OctahedronGeometry(0.005, 0), lampMaterial(0xcfe0ff));
    const readings = new Float32Array(N).fill(1);
    let at = 0;
    return f => {
      const a = f.c * 0.62 + f.joy * 2;
      const x = Math.sin(a) * 0.11, front = Math.cos(a);
      const y = -front * 0.022;
      // How much of the star it covers.
      const cover = front > 0 ? smooth(clamp01((0.092 - Math.abs(x)) / 0.034)) : 0;
      const bright = 1 - cover * 0.8 + Math.sin(f.t * 9) * 0.03;
      world.visible = true;
      world.position.set(0.05 + x, 0.05 + y, front > 0 ? 0.085 : 0.034);
      world.scale.setScalar(front > 0 ? 1.15 : 0.85);
      world.rotation.y = f.t * 1.2;
      const b = f.t * 2.6;
      moon.visible = true;
      moon.position.set(world.position.x + Math.cos(b) * 0.034, world.position.y + Math.sin(b) * 0.012, world.position.z + Math.sin(b) * 0.012);
      piece.size(star, 1 + Math.sin(f.t * 1.7) * 0.03 + f.joy * 0.12);
      piece.rest(orbit);
      orbit.scale.y = 0.24;
      shine.set(bright * 0.85);
      at += f.dt * 6.5;
      const i = Math.floor(at) % N;
      readings[i] = bright;
      curve.show();
      for (let n = 0; n < N; n += 1) {
        const age = (i - n + N) % N;
        curve.set(n, -0.118 + (n / (N - 1)) * 0.236, -0.112 + readings[n] * 0.044, 0.045, age > N - 4 ? 0 : 1);
      }
      pen.visible = true;
      pen.position.set(-0.118 + (i / (N - 1)) * 0.236, -0.112 + readings[i] * 0.044, 0.048);
      sky.show();
      for (let n = 0; n < 12; n += 1) sky.set(n, -0.12 + hash(n) * 0.24, -0.03 + hash(n + 5) * 0.15, 0.044, 0.45 + 0.55 * Math.max(0, Math.sin(f.t * (0.8 + hash(n)) + n * 3)) ** 2);
    };
  },

  // ---------------------------------------------------------------- charms

  /* Leeks, an orange, a baguette, and something that was not on the list. */
  "market-bag": piece => {
    const bag = piece.part("bag"), handles = piece.part("handles");
    const root = bag.parent!;
    const cat = animal({ fur: 0xe39a4c, pale: 0xfff3e0, ears: "point", inner: 0xf2a7a0, paws: true });
    const kitty = piece.bring(root, group(cat.group));
    const leek = piece.bring(root, (() => {
      const g = group(mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.2, 12), phys(0xf6f8ea, { roughness: 0.5 }), 0, 0, 0));
      for (let i = 0; i < 5; i += 1) { const leaf = mesh(new THREE.SphereGeometry(0.05, 10, 8), phys([0x4f9a4a, 0x68b057, 0x3d8341][i % 3], { roughness: 0.55 }), (i - 2) * 0.014, 0.15 + (i % 2) * 0.02, (i % 2) * 0.01); leaf.scale.set(0.3, 1.7, 0.16); leaf.rotation.z = -(i - 2) * 0.26; g.add(leaf); }
      return g;
    })());
    const orange = piece.bring(root, group(mesh(new THREE.SphereGeometry(0.052, 20, 14), phys(0xf28a2e, { roughness: 0.5, clearcoat: 0.3 })), mesh(new THREE.SphereGeometry(0.012, 8, 6), std(0x4b8a3f), 0, 0.05, 0)));
    const bread = piece.bring(root, (() => { const loaf = mesh(new THREE.CapsuleGeometry(0.027, 0.2, 8, 14), phys(0xd29a52, { roughness: 0.75 })); const g = group(loaf); for (let i = 0; i < 4; i += 1) { const slash = box(0.036, 0.006, 0.006, std(0xf4dca8, 0, 0.8), 0, -0.02 + i * 0.045, 0.026); slash.rotation.z = 0.6; g.add(slash); } return g; })());
    const up = new Spring(0, 1.6, 0.5), toss = new Spring(0, 1, 0.4);
    return f => {
      const peek = f.act(2, 7, 4.6);
      const k = clamp01(up.to(Math.max(peek >= 0 ? hold(peek, 0.16) : 0, f.joy > 0.1 ? 1 : 0, f.look ? 0.8 : 0) * mix(0.2, 1, f.awake), f.dt) + 0.02);
      kitty.visible = k > 0.1;
      kitty.position.set(0.06 + Math.sin(f.c * 0.4) * 0.03, -0.31 + k * 0.175, -0.045 + smooth(k * 1.3) * 0.05);
      kitty.scale.setScalar(0.15);
      kitty.rotation.z = Math.sin(f.c * 0.7) * 0.08;
      cat.live(f, 3, k > 0.4 ? f.awake : 0);
      // Whatever it is doing in there, the shopping moves.
      const rummage = (1 - k) * f.awake * Math.max(0, Math.sin(f.c * 1.3)) * Math.sin(f.t * 14);
      leek.visible = orange.visible = bread.visible = true;
      leek.position.set(-0.16, -0.135 + Math.abs(rummage) * 0.012, 0); leek.rotation.z = 0.12 + rummage * 0.06; leek.scale.setScalar(1.05);
      const hop = toss.to(f.joy > 0.3 ? 1 : 0, f.dt);
      orange.position.set(-0.07 + hop * 0.02, -0.165 + rummage * 0.006 + hop * 0.13, 0.03); orange.rotation.z = hop * 3;
      bread.position.set(0.185, -0.1, -0.02); bread.rotation.z = -0.24 - rummage * 0.04; bread.scale.setScalar(0.95);
      piece.size(bag, 1 + rummage * 0.012, 1 - Math.abs(rummage) * 0.015, 1 + Math.abs(rummage) * 0.07);
      piece.turn(handles, rummage * 0.05, 0, 0);
    };
  },

  /* The road goes round the edge of the sign, and there is always somebody on it. */
  "road-sign": piece => {
    const border = piece.part("border"), shield = piece.part("shield");
    const root = border.parent!;
    const s = new THREE.Shape();
    s.moveTo(0, -0.26); s.bezierCurveTo(0.16, -0.2, 0.23, -0.06, 0.22, 0.12); s.lineTo(0.22, 0.2); s.bezierCurveTo(0.12, 0.17, 0.05, 0.2, 0, 0.24); s.bezierCurveTo(-0.05, 0.2, -0.12, 0.17, -0.22, 0.2); s.lineTo(-0.22, 0.12); s.bezierCurveTo(-0.23, -0.06, -0.16, -0.2, 0, -0.26);
    const road = new THREE.CatmullRomCurve3(s.getSpacedPoints(44).slice(0, -1).map(p => new THREE.Vector3(p.x, p.y - 0.38, 0.04)), true);
    const cars = [0xd8433f, 0x3fa7a0].map((colour, i) => {
      const g = group(car(colour));
      // A convertible and a van.
      if (i) g.add(box(0.05, 0.026, 0.031, glaze(0xf6f0de, 0.25), -0.008, 0.044)); 
      return { i, holder: piece.bring(root, g), beam: new Glow(piece, root, 0xfff0c0, 0.15), rear: new Glow(piece, root, 0xff5a40, 0.07) };
    });
    const dust = new Puffs(piece, root, 8, 0xe9d8b8, 0.07);
    const at = new THREE.Vector3(), way = new THREE.Vector3();
    let gone = 0, bounce = 0;
    return f => {
      const company = f.friendOf(["s33-scooter-token", "s33v3-driving-glove", "s33-racing-lens"]) ? 1.5 : 1;
      gone += f.dt * 0.055 * mix(0.35, 1, f.awake) * company * (1 + f.joy * 4);
      bounce += f.dt * (6 + f.joy * 20);
      cars.forEach(({ i, holder, beam, rear }) => {
        // The red one is faster; it waits for the van at the top.
        const u = (((i ? gone : gone * 1.35 + 0.3) % 1) + 1) % 1;
        road.getPointAt(u, at); road.getTangentAt(u, way);
        const a = Math.atan2(way.y, way.x);
        holder.visible = true;
        holder.position.copy(at);
        // Its wheels on the edge, its roof to the outside.
        holder.rotation.set(0, 0, a);
        holder.rotateX(Math.PI);
        holder.position.x += Math.sin(a) * (0.012 + Math.abs(Math.sin(bounce + i)) * 0.002);
        holder.position.y -= Math.cos(a) * (0.012 + Math.abs(Math.sin(bounce + i)) * 0.002);
        holder.scale.setScalar(1.35);
        beam.sprite.position.set(at.x + way.x * 0.08 + Math.sin(a) * 0.03, at.y + way.y * 0.08 - Math.cos(a) * 0.03, 0.06);
        beam.set(0.1 + f.night * 0.9);
        rear.sprite.position.set(at.x - way.x * 0.055 + Math.sin(a) * 0.04, at.y - way.y * 0.055 - Math.cos(a) * 0.04, 0.06);
        rear.set(0.2 + f.night * 0.8);
        for (let n = 0; n < 4; n += 1) {
          const k = (f.t * 1.4 + n / 4) % 1;
          dust.set(i * 4 + n, f.joy > 0.05 ? k : -1, at.x - way.x * (0.06 + k * 0.08) + Math.sin(a) * 0.015, at.y - way.y * (0.06 + k * 0.08) - Math.cos(a) * 0.015, 0.05, 0.6, 1);
        }
      });
      piece.turn(shield, 0, Math.sin(f.c * 0.6) * 0.03, 0);
    };
  },

  /* It is being read. In the painting, the sun has started to come up. */
  "art-book": piece => {
    const book = piece.part("book"), spread = piece.part("spread");
    const page = paper(0xfaf5e8);
    const sheet = new THREE.PlaneGeometry(0.27, 0.35, 10, 1);
    sheet.translate(0.135, 0, 0);
    const base = Float32Array.from(sheet.attributes.position.array);
    const leaf = piece.bring(book, mesh(sheet, page));
    const sun = piece.bring(book, mesh(new THREE.SphereGeometry(0.018, 16, 12), lampMaterial(0xf06a3c)));
    const shine = new Glow(piece, book, 0xff9a5a, 0.15);
    // Sky, where the painter had put the sun.
    const sky = piece.bring(book, mesh(new THREE.CircleGeometry(0.0265, 24), paper(0x8fb3d1), 0.179, 0.088, -0.031));
    sky.rotation.y = 0.245;
    const tree = piece.bring(book, group(mesh(new THREE.ConeGeometry(0.025, 0.14, 12), phys(0x3a6a34, { roughness: 0.8 }), 0, 0.07, 0)));
    const gull = new Motes(piece, book, 6, new THREE.CapsuleGeometry(0.002, 0.016, 3, 5), std(0x2a3a44));
    const position = sheet.attributes.position as THREE.BufferAttribute;
    position.setUsage(THREE.DynamicDrawUsage);
    return f => {
      const turning = f.act(3, 6.5, 1.9);
      const k = f.joy > 0.02 ? (1 - f.joy) % 1 : turning;
      leaf.visible = k > 0 && k < 1;
      if (leaf.visible) {
        const e = smooth(k);
        for (let i = 0; i < position.count; i += 1) {
          const r = base[i * 3];
          // From the right page to the left, its edge late and curling.
          const a = mix(-0.245, Math.PI + 0.245, clamp01(e * 1.35 - (r / 0.27) * 0.35 * (1 - e)));
          position.setXYZ(i, Math.cos(a) * r, base[i * 3 + 1], Math.sin(a) * r + 0.036);
        }
        position.needsUpdate = true;
        sheet.computeVertexNormals();
      }
      const rise = 0.5 - 0.5 * Math.cos(f.c * 0.22);
      sun.visible = true;
      // Over the fields on the right-hand page.
      const sx = 0.11 + rise * 0.07;
      sun.position.set(sx, -0.018 + rise * 0.11, 0.014 - sx * 0.25);
      sky.visible = true;
      shine.sprite.position.set(sx, sun.position.y, sun.position.z + 0.012);
      shine.set(leaf.visible ? 0 : 0.4 + rise * 0.5);
      tree.visible = true;
      tree.position.set(-0.145, -0.075, 0.0);
      tree.rotation.set(0.5, 0, Math.sin(f.t * 1.3) * 0.07 + f.world.rain * Math.sin(f.t * 4) * 0.12);
      gull.show();
      for (let i = 0; i < 3; i += 1) {
        const u = (f.c * 0.05 + i * 0.11) % 1;
        const x = mix(0.03, 0.24, u), y = 0.075 + Math.sin(u * 7 + i) * 0.02, flap = 0.5 + Math.sin(f.t * 9 + i) * 0.4;
        const on = hold(u, 0.12);
        gull.set(i * 2, x - 0.007, y, 0.026 - x * 0.25, on, 0, 0, 1.57 + flap * 0.8, on, on); gull.set(i * 2 + 1, x + 0.007, y, 0.026 - x * 0.25, on, 0, 0, 1.57 - flap * 0.8, on, on);
      }
      piece.turn(spread, 0, 0, 0);
      piece.turn(book, Math.sin(f.c * 0.5) * 0.03, Math.sin(f.c * 0.37) * 0.05, 0);
    };
  },

  /* Engine on, at the lights. */
  "s33-scooter-token": piece => {
    const bike = piece.pivot([piece.part("scooter")], [0.13, -0.29, 0]);
    const wheels = piece.all("wheel");
    const root = bike.parent!;
    const steel = std(0xd9dee3, 0.9, 0.2);
    for (const wheel of wheels) {
      for (let i = 0; i < 3; i += 1) { const spoke = piece.bring(wheel, box(0.008, 0.11, 0.05, steel)); spoke.rotation.z = (i / 3) * Math.PI; spoke.userData.spoke = true; }
    }
    const scooter = piece.part("scooter");
    const smoke = new Puffs(piece, root, 9, 0xe6ebee, 0.12);
    const lines = new Motes(piece, root, 8, new THREE.CapsuleGeometry(0.003, 0.09, 3, 5), phys(0xffffff, { roughness: 0.4 }));
    const beam = new Glow(piece, scooter, 0xfff0c0, 0.3, [0.26, -0.33, 0.03]);
    const basket = piece.bring(scooter, (() => { const g = group(); for (let i = 0; i < 4; i += 1) { const hoop = mesh(new THREE.TorusGeometry(0.036 + i * 0.003, 0.0025, 5, 20), std(0xc79a56, 0, 0.8), 0, i * 0.013, 0); hoop.rotation.x = Math.PI / 2; g.add(hoop); } const loaf = mesh(new THREE.CapsuleGeometry(0.012, 0.09, 6, 10), phys(0xd29a52, { roughness: 0.75 }), 0.004, 0.06, 0); loaf.rotation.z = 0.3; g.add(loaf, mesh(new THREE.SphereGeometry(0.019, 12, 9), phys(0xe2493a, { roughness: 0.35 }), -0.014, 0.03, 0.01)); return g; })());
    basket.position.set(0.215, -0.295, 0);
    const spokes = wheels.map(wheel => wheel.children.filter(child => child.userData.spoke));
    const wheelie = new Spring(0, 1.5, 0.4);
    let roll = 0, speed = 0, clock = 0;
    return f => {
      const drive = f.act(2, 8, 4.4);
      const friend = f.friend("road-sign") ? 1 : 0;
      const going = Math.max(drive >= 0 ? hold(drive, 0.2) : 0, f.joy, friend * 0.8) * mix(0.2, 1, f.awake);
      speed += (going * 13 - speed) * Math.min(1, f.dt * 2.5);
      roll -= speed * f.dt;
      clock += f.dt;
      wheels.forEach((wheel, i) => { piece.turn(wheel, 0, 0, roll); for (const spoke of spokes[i]) spoke.visible = true; });
      const lift = wheelie.to(f.joy > 0.35 ? 0.3 : going * 0.04, f.dt);
      piece.turn(bike, 0, 0, lift);
      piece.move(scooter, 0, Math.sin(f.t * 31) * 0.0022 * (0.4 + f.awake) + Math.abs(Math.sin(f.t * 5)) * 0.004 * (speed / 13), 0);
      basket.visible = true;
      beam.set(0.18 + f.night * 0.8);
      for (let i = 0; i < 9; i += 1) {
        const k = (clock * (0.5 + speed * 0.06) + i / 9) % 1;
        smoke.set(i, k, -0.27 - k * (0.08 + speed * 0.012), -0.57 + k * 0.07, 0.02, 0.35 + going * 0.35, 1);
      }
      lines.show(speed > 3);
      for (let i = 0; i < 8; i += 1) {
        const k = (clock * (1.2 + hash(i)) + hash(i + 3)) % 1;
        lines.set(i, mix(0.3, -0.42, k), -0.62 + hash(i + 5) * 0.34, 0.1 + hash(i + 7) * 0.05, 1, 0, 0, Math.PI / 2, bump(k) * clamp01(speed / 10), 1);
      }
    };
  },

  /* A shoe left out on a step in spring. Somebody has moved in. */
  "espadrille": piece => {
    const shoe = piece.part("shoe"), ribbon = piece.part("ribbon");
    const chick = bird({ back: 0xf2b31f, breast: 0xfbd34f, beak: 0xe8651c });
    const nest = piece.bring(shoe, group());
    const straw = std(0xd9b56a, 0, 0.9);
    for (let i = 0; i < 12; i += 1) { const twig = mesh(new THREE.TorusGeometry(0.06 + hash(i) * 0.018, 0.0035, 5, 20), straw, 0, hash(i + 3) * 0.02, 0); twig.rotation.set(Math.PI / 2 + (hash(i + 5) - 0.5) * 0.5, (hash(i + 7) - 0.5) * 0.4, 0); nest.add(twig); }
    bake(nest);
    const shell = phys(0xbfe3ea, { roughness: 0.5 });
    const egg = piece.bring(shoe, group(mesh(new THREE.SphereGeometry(0.032, 16, 12), shell)));
    egg.children[0].scale.set(0.82, 1.1, 0.82);
    const little = piece.bring(shoe, group(chick.group));
    const peeps = new Motes(piece, shoe, 5, new THREE.CapsuleGeometry(0.004, 0.02, 3, 5), lampMaterial(0xffc53d));
    const up = new Spring(0, 2, 0.4);
    return f => {
      const call = f.act(4, 5.5, 2.2);
      const cheep = Math.max(call >= 0 ? hold(call, 0.15) : 0, f.joy);
      const k = clamp01(up.to(mix(0.15, 0.7, f.awake) + cheep * 0.35, f.dt));
      nest.visible = egg.visible = little.visible = true;
      nest.position.set(0, 0.045, -0.05);
      egg.position.set(0.036, 0.05, -0.02);
      // The other one is thinking about it.
      egg.rotation.set(0, 0, 0.25 + (f.act(7, 6, 1.1) >= 0 || f.joy > 0.2 ? Math.sin(f.t * 22) * 0.16 : 0));
      little.position.set(-0.004, 0.01 + k * 0.06 + Math.abs(Math.sin(f.t * 11)) * 0.02 * cheep, -0.062);
      little.scale.setScalar(0.185);
      little.rotation.y = -1.1 + wander(f.c * 0.4, 2) * 0.5;
      chick.live(f, 3, f.awake, cheep * 0.75);
      peeps.show(cheep > 0.1);
      for (let i = 0; i < 5; i += 1) { const a = -0.9 + i * 0.45; const r = 0.13 + ((f.t * 2.2) % 1) * 0.04; peeps.set(i, -0.012 + Math.sin(a) * r * 0.75, 0.12 + Math.cos(a) * r * 0.6, -0.04, cheep, 0, 0, -a); }
      piece.turn(ribbon, 0, 0, Math.sin(f.c * 0.8) * 0.06);
      piece.turn(shoe, 0, Math.sin(f.c * 0.4) * 0.12, cheep * Math.sin(f.t * 11) * 0.03);
    };
  },

  /* In every sea where jars were lost, octopuses live in them. */
  "s33-amphora": piece => {
    const jar = piece.part("jar");
    const root = jar.parent!;
    const skin = phys(0xd9694a, { roughness: 0.28, clearcoat: 0.7, sheen: 0.5 });
    const pale = phys(0xf2a58a, { roughness: 0.4 });
    const head = piece.bring(root, group(mesh(new THREE.SphereGeometry(0.072, 22, 16), skin, 0, 0.035, 0), mesh(new THREE.SphereGeometry(0.05, 18, 12), skin, 0, -0.005, 0)));
    head.children[0].scale.set(0.92, 1.12, 0.92);
    const eyes = [-1, 1].map((side, i) => new MiniEye(piece, head, [side * 0.036, 0.012, 0.052], [side * 0.35, 0.1, 1], 0.021, i + 2, 0x4a1d12));
    const arms = [0, 1, 2, 3, 4].map(i => {
      const arm = new Tendril(i % 2 ? skin : pale, 0.3, t => 0.017 * (1 - t * 0.78), 18, 7);
      const a = [-1.5, -0.75, 0, 0.75, 1.5][i];
      const hold_ = piece.bring(root, group(arm.mesh));
      return { arm, a, i, hold: hold_ };
    });
    const bubbles = new Motes(piece, root, 12, new THREE.SphereGeometry(0.012, 10, 8), phys(0xd9f4ff, { roughness: 0.02, transmission: 0, clearcoat: 1, transparent: true, opacity: 0.55 }));
    const out = new Spring(0, 1.1, 0.55);
    return f => {
      // Curious of you; gone in a moment if you are quick.
      const look = f.act(3, 8, 5);
      const shy = f.joy > 0.75 ? 0 : 1;
      const want = Math.max(look >= 0 ? hold(look, 0.15) : 0, f.look ? 0.75 : 0, f.joy > 0.02 ? 1 : 0) * shy * mix(0.25, 1, f.awake);
      const k = clamp01(out.to(0.12 + want * 0.88, f.dt));
      head.visible = true;
      head.position.set(Math.sin(f.c * 0.6) * 0.008, -0.235 + k * 0.125, 0.045 + k * 0.02);
      const breath = 1 + Math.sin(f.t * 1.9) * 0.05;
      head.scale.set((0.5 + k * 0.6) * breath, (0.5 + k * 0.6) / breath, 0.5 + k * 0.6);
      head.rotation.z = Math.sin(f.c * 0.5) * 0.12;
      eyes.forEach(eye => eye.update(k > 0.3 ? f.awake : 0.15, f));
      arms.forEach(({ arm, a, i, hold: root_ }) => {
        const on = clamp01(k * 1.5 - 0.1 * Math.abs(i - 2) - 0.05);
        root_.visible = on > 0.02;
        // Over the lip and down the outside, each looking for something.
        root_.position.set(Math.sin(a) * 0.062, -0.142, Math.cos(a) * 0.055 + 0.012);
        root_.rotation.set(0.95 * Math.cos(a), 0, -Math.sin(a) * 1.15);
        arm.pose((i < 2 ? -1 : i > 2 ? 1 : 0.2) * (0.9 + Math.sin(f.c * 0.7 + i) * 0.4), 0.45, f.c * 1.5 + i * 1.7, 0.35, on, (i % 2 ? 1 : -1) * (1.4 + Math.sin(f.c + i * 2) * 0.7));
      });
      bubbles.show();
      for (let i = 0; i < 12; i += 1) {
        const u = (f.t * 0.34 + i / 12) % 1;
        const burst = f.joy * 1.2;
        bubbles.set(i, Math.sin(i * 2.4 + u * 5) * (0.03 + u * (0.05 + burst * 0.08)), -0.12 + u * 0.36, 0.09 + Math.cos(i * 1.9) * 0.03, bump(u) * (i % 3 === 0 || burst > 0.1 ? 1 : 0) * (0.6 + hash(i)));
      }
    };
  },

  /* A little machine with a lot to say. Its bars are its mouth. */
  "tw-signal-module": piece => {
    const it = module(piece);
    const eyes = [-1, 1].map(side => piece.bring(it.root, mesh(new THREE.CapsuleGeometry(0.016, 0.014, 6, 12), lampMaterial(0xbdf7ff), side * 0.07, 0.13, 0.118)));
    const cheeks = [-1, 1].map(side => piece.bring(it.root, mesh(new THREE.CircleGeometry(0.017, 18), lampMaterial(0xff8fb0), side * 0.122, 0.092, 0.111)));
    const hearts = new Motes(piece, it.root, 5, new THREE.SphereGeometry(0.014, 10, 8), lampMaterial(0xff7f9f));
    return f => {
      it.live(f);
      const talk = f.act(2, 5, 3);
      const loud = Math.max(talk >= 0 ? hold(talk, 0.12) : 0, f.joy) * mix(0.1, 1, f.awake);
      it.bars.forEach((_, i) => it.level(i, 0.1 + loud * (0.22 + 0.22 * Math.sin(f.t * (11 + i * 2.3) + i * 2)) + 0.05 * Math.sin(f.t * 2 + i)));
      const lid = Math.max(0.12, f.awake * (1 - blink(f, 3)));
      const gx = f.look ? clamp01(0.5) * 0.02 * Math.sign(f.look.x) : wander(f.c * 0.5, 2) * 0.016;
      eyes.forEach((eye, i) => {
        eye.visible = true;
        eye.position.set((i ? 1 : -1) * 0.07 + gx, 0.13 + wander(f.c * 0.4, 5) * 0.008, 0.118);
        // Pleased, they are two little arches.
        eye.scale.set(1 + f.joy * 0.3, f.joy > 0.15 ? 0.35 : lid, 0.4);
        eye.rotation.z = (i ? -1 : 1) * f.joy * 0.35;
      });
      cheeks.forEach(cheek => { cheek.visible = true; cheek.scale.set(1 + f.joy * 0.5, 0.65 + f.joy * 0.4, 1); });
      hearts.show(f.joy > 0.02);
      for (let i = 0; i < 5; i += 1) { const k = clamp01((1 - f.joy) * 1.5 - i * 0.12); hearts.set(i, 0.16 + Math.sin(k * 6 + i) * 0.04, 0.4 + k * 0.22, 0.04, bump(k)); }
    };
  },

  /* It listens to something a very long way away. It writes down everything. */
  "us-signal-module": piece => {
    const it = module(piece);
    const N = 46;
    const trace = new Motes(piece, it.root, N, new THREE.SphereGeometry(0.0052, 8, 6), lampMaterial(0x8dffb0));
    const head = new Glow(piece, it.root, 0xb8ffd0, 0.09);
    const heard = new Float32Array(N);
    let at = 0, phase = 0;
    return f => {
      it.live(f, 1.6);
      it.bars.forEach((bar, i) => { it.level(i, 0.16 + 0.1 * (0.5 + 0.5 * Math.sin(f.t * 2.4 + i * 1.6)) + f.joy * 0.2); piece.rest(bar); });
      // Mostly nothing; then, three short and one long.
      const signal = f.act(4, 7, 3.6);
      const loud = Math.max(signal >= 0 ? (signal < 0.15 || (signal > 0.2 && signal < 0.35) || (signal > 0.4 && signal < 0.55) || signal > 0.62 ? 1 : 0.06) : 0.06, f.joy);
      at += f.dt * 22 * mix(0.4, 1, f.awake);
      phase += f.dt * 6;
      const i = Math.floor(at) % N;
      heard[i] = Math.sin(phase * 1.6) * loud * 0.045 + (hash(Math.floor(at)) - 0.5) * 0.008;
      trace.show();
      for (let n = 0; n < N; n += 1) { const age = (i - n + N) % N; trace.set(n, -0.135 + (n / (N - 1)) * 0.27, 0.105 + heard[n], 0.118, age > N - 4 ? 0 : 1 - age / N * 0.45); }
      head.sprite.position.set(-0.135 + (i / (N - 1)) * 0.27, 0.105 + heard[i], 0.125);
      head.set(1);
    };
  },

  /* Its lens opens, it looks at you for a while, and it gives you the picture. */
  "fr-signal-module": piece => {
    const it = module(piece);
    const lens = piece.part("lens");
    const dark = std(0x10151c, 0.5, 0.25, { side: THREE.DoubleSide });
    const glass = piece.bring(it.root, mesh(new THREE.SphereGeometry(0.082, 24, 12, 0, TAU, 0, 1.2), phys(0x16304a, { roughness: 0.04, clearcoat: 1, metalness: 0.3 })));
    glass.rotation.x = Math.PI / 2; glass.scale.set(1, 0.45, 1);
    // Its diaphragm: a hole with six sides in a black disc, and the six edges of its blades.
    const STEPS = 36;
    const leafs = new THREE.RingGeometry(0.02, 0.088, STEPS, 1);
    const shutter = piece.bring(it.root, mesh(leafs, dark, 0, 0, 0.143));
    const edge = std(0x59636e, 0.8, 0.3);
    const edges = Array.from({ length: 6 }, () => piece.bring(it.root, mesh(new THREE.BoxGeometry(1, 0.0022, 0.002), edge, 0, 0, 0.1445)));
    const hole = (r: number, a: number) => { const side = TAU / 6, w = ((a % side) + side) % side - side / 2; return r * Math.cos(side / 2) / Math.cos(w); };
    const flash = new Glow(piece, it.root, 0xffffff, 0.7, [0.1, 0.13, 0.2]);
    const photo = piece.bring(it.root, group(box(0.16, 0.19, 0.006, phys(0xffffff, { roughness: 0.5 })), box(0.13, 0.12, 0.004, glaze(0x9fd0ea, 0.3), 0, 0.018, 0.004)));
    // Yumi, as it saw her.
    const her = mesh(new THREE.TorusGeometry(0.034, 0.011, 10, 24, 4.4), std(0x15171a, 0.3, 0.3), 0, 0.018, 0.009);
    her.rotation.z = 0.95;
    photo.add(her, mesh(new THREE.SphereGeometry(0.012, 12, 8), phys(0xffffff), 0.0, 0.018, 0.012), mesh(new THREE.SphereGeometry(0.0055, 8, 6), std(0x0d0f12), 0.001, 0.018, 0.022));
    const focus = new Spring(0.5, 2.2, 0.35);
    let shot = 2, was = false;
    return f => {
      it.live(f, 0.6);
      it.bars.forEach((_, i) => it.level(i, 0.75 + 0.25 * Math.sin(f.t * 1.4 + i)));
      const press = f.act(5, 10, 0.5) >= 0 || f.joy > 0.7;
      if (press && !was && shot > 1) shot = 0;
      was = press;
      shot += f.dt / 5.5;
      const snap = shot < 0.08 ? bump(shot / 0.08) : 0;
      const wide = focus.to(f.look ? 0.95 : 0.35 + 0.3 * (0.5 + wander(f.c * 0.6, 8) * 0.5) + 0.2 * f.night, f.dt) * (1 - snap) * mix(0.15, 1, f.awake);
      glass.visible = true; glass.position.set(0, 0, 0.1);
      piece.turn(lens, 0, 0, wide * 1.4);
      const r = mix(0.006, 0.08, wide), twist = wide * 1.5;
      shutter.visible = true;
      const ring = leafs.attributes.position as THREE.BufferAttribute;
      for (let n = 0; n <= STEPS; n += 1) { const a = (n / STEPS) * TAU, q = Math.min(0.087, hole(r, a - twist)); ring.setXY(n, Math.cos(a) * q, Math.sin(a) * q); }
      ring.needsUpdate = true;
      edges.forEach((line, i) => {
        // From each corner of the hole, along its side, to the rim.
        const a = twist + (i / 6) * TAU, cx = Math.cos(a) * r, cy = Math.sin(a) * r, d = a + Math.PI / 2 + Math.PI / 6 - Math.PI / 3;
        const b = cx * Math.cos(d) + cy * Math.sin(d), long = -b + Math.sqrt(Math.max(0, b * b - r * r + 0.087 ** 2));
        line.visible = true;
        line.position.set(cx + Math.cos(d) * long / 2, cy + Math.sin(d) * long / 2, 0.1445);
        line.rotation.z = d;
        line.scale.x = Math.max(0.001, long);
      });
      flash.set(snap * 3);
      const k = clamp01((shot - 0.1) / 0.9);
      photo.visible = k > 0 && k < 1;
      const down = smooth(k / 0.3), go = smooth((k - 0.78) / 0.22);
      photo.position.set(go * 0.05, -0.13 - down * 0.2 - go * 0.16, 0.05 + go * 0.12);
      photo.rotation.set(0, go * 1.2, go * -0.7 + Math.sin(f.t * 2) * 0.02 * down);
      photo.scale.setScalar(1 - go);
    };
  },

  /* An eye on a short neck, and an opinion about everything. */
  "it-signal-module": piece => {
    const it = module(piece);
    const ball = piece.part("lens");
    const iris = piece.bring(ball.parent!, group(mesh(new THREE.SphereGeometry(0.066, 24, 10, 0, TAU, 0, 0.62), phys(0x2f8f86, { roughness: 0.1, clearcoat: 1 })), mesh(new THREE.SphereGeometry(0.067, 20, 8, 0, TAU, 0, 0.32), std(0x0a0d10, 0.2, 0.08)), mesh(new THREE.SphereGeometry(0.0075, 8, 6), lampMaterial(0xffffff), -0.016, 0.062, -0.02)));
    const lidMaterial = std(0x7f8c96, 0.75, 0.3, { side: THREE.DoubleSide });
    const lids = [0, 1].map(() => piece.bring(ball.parent!, group(mesh(new THREE.SphereGeometry(0.0715, 24, 10, 0, TAU, 0, Math.PI / 2), lidMaterial))));
    const brow = piece.bring(ball.parent!, mesh(new THREE.CapsuleGeometry(0.009, 0.085, 6, 10), std(0xd2a14a, 0.85, 0.3)));
    const look = { x: new Spring(0, 2.6, 0.45), y: new Spring(0, 2.6, 0.45) };
    const raise = new Spring(0, 2.4, 0.35);
    return f => {
      it.live(f, 0.8);
      const mood = Math.max(f.joy, f.act(3, 6, 2) >= 0 ? 0.7 : 0);
      it.bars.forEach((_, i) => it.level(i, 0.16 + mood * 0.22 * (0.6 + 0.4 * Math.sin(f.t * 9 + i * 2))));
      let wx = wander(f.c * 0.7, 3), wy = wander(f.c * 0.6, 7) * 0.6;
      if (f.look) { v.copy(f.look); ball.parent!.worldToLocal(v); wx = clamp01((v.x + 1) / 2) * 2 - 1; wy = clamp01((v.y + 1) / 2) * 2 - 1; }
      const x = look.x.to(wx * 0.75, f.dt), y = look.y.to(wy * 0.55 + f.joy * Math.sin(f.t * 12) * 0.2, f.dt);
      iris.visible = true;
      iris.position.copy(ball.position);
      iris.rotation.set(Math.PI / 2 - y, 0, 0);
      iris.rotation.order = "YXZ";
      iris.rotation.y = x;
      const shut = 1 - f.awake * (1 - blink(f, 5));
      lids.forEach((lid, i) => {
        lid.visible = true;
        lid.position.copy(ball.position);
        lid.rotation.x = i ? Math.PI + mix(0.75, 0.05, shut) - y * 0.3 : -mix(0.7, 0.02, shut) - y * 0.4 + (1 - shut) * -0.25;
      });
      brow.visible = true;
      const up = raise.to(mood, f.dt);
      brow.position.set(x * 0.02, ball.position.y + 0.088 + up * 0.028 - shut * 0.016, ball.position.z + 0.02);
      brow.rotation.z = Math.PI / 2 + Math.sin(f.c * 0.7) * 0.12 + up * 0.22;
    };
  },

  /* Wings for the sun. It opens them in the morning; it eats light. */
  "es-signal-module": piece => {
    const it = module(piece);
    const wings = [0, 1].map(i => { const side = i ? 1 : -1; return { side, hinge: piece.pivot([piece.part(`wing${i}`)], [side * 0.21, 0, 0]) }; });
    const grid = std(0xc9d6e8, 0.7, 0.3);
    const cells = wings.map(({ hinge, side }) => {
      const lines = piece.bring(hinge, group());
      for (const y of [-0.08, 0, 0.08]) lines.add(box(0.15, 0.004, 0.003, grid, side * 0.1, y, 0.0215));
      for (const x of [-0.035, 0.035]) lines.add(box(0.004, 0.31, 0.003, grid, side * 0.1 + x, 0, 0.0215));
      return lines;
    });
    const glint = wings.map(() => new Glow(piece, it.root, 0xffe6a0, 0.19));
    const sparks = new Motes(piece, it.root, 12, new THREE.OctahedronGeometry(0.011, 0), lampMaterial(0xffd65a));
    const open = new Spring(1, 0.9, 0.5);
    let charge = 0.4;
    return f => {
      it.live(f);
      const sunny = Math.abs(sunAt(f.world.hour)) < 1 ? 1 : 0;
      charge = clamp01(charge + f.dt * (sunny ? 0.05 : -0.012) + f.joy * f.dt * 0.6);
      if (charge >= 1 && sunny) charge = 0.35;
      it.bars.forEach((_, i) => it.level(i, clamp01(charge * 3 - i) * 0.94 + 0.06));
      // It flaps when it is glad: it would fly, if it were let.
      const k = open.to(mix(0.25, 1, f.awake), f.dt);
      wings.forEach(({ side, hinge }, i) => {
        piece.turn(hinge, 0, side * ((1 - k) * 1.5 + Math.sin(f.c * 0.5) * 0.14 + f.joy * (0.5 + Math.sin(f.t * 15) * 0.6)), side * f.joy * 0.14);
        cells[i].visible = true;
        const sweep = (f.c * 0.22 + i * 0.2) % 1;
        glint[i].sprite.position.set(side * mix(0.24, 0.38, sweep), mix(0.14, -0.14, sweep), 0.05);
        glint[i].set(sunny * bump(sweep) * 0.8 * k);
      });
      sparks.show(sunny > 0 || f.joy > 0.02);
      for (let i = 0; i < 12; i += 1) {
        const u = (f.t * 0.5 + i / 12) % 1, side = i % 2 ? 1 : -1;
        sparks.set(i, side * mix(0.36, 0.12, u), Math.sin(i * 2.1) * 0.12 * (1 - u) + 0.0, 0.05 + bump(u) * 0.08, bump(u) * (0.5 + f.joy), u * 6, u * 5);
      }
    };
  },

  /* The books read themselves when the stall is quiet. The poetry flies. */
  "s33v3-bookstall": piece => {
    const stall = piece.part("stall");
    const lid = piece.pivot([piece.part("lid")], [0, 0.0, -0.12]);
    const books = piece.all("book");
    const COVERS = [0xbe9d76, 0x9f6655, 0xe1d3b1];
    const flyer = piece.bring(stall, group());
    const covers = COVERS.map(colour => glaze(colour, 0.45));
    const halves = [-1, 1].map(side => {
      const cover = box(0.088, 0.14, 0.007, covers[0], side * 0.045, 0, 0);
      const half = group(cover, box(0.08, 0.13, 0.012, paper(0xfffaf0), side * 0.042, 0, 0.008));
      for (let i = 0; i < 4; i += 1) half.add(box(0.056, 0.004, 0.002, std(0x8b8371, 0, 0.8), side * 0.044, 0.036 - i * 0.024, 0.0155));
      flyer.add(half);
      return { side, half, cover };
    });
    const words = new Motes(piece, stall, 14, new THREE.BoxGeometry(0.016, 0.005, 0.003), std(0x3a3f4a, 0, 0.7));
    const cat = animal({ fur: 0x39414c, pale: 0xf2f0ea, ears: "point", inner: 0xc98f8f });
    const loaf = mesh(new THREE.SphereGeometry(0.5, 20, 14), furred(0x39414c), 0.62, -0.18, -0.3);
    loaf.scale.set(1.35, 0.85, 0.85);
    const tom = piece.bring(stall, group(cat.group, loaf));
    const tail = new Tendril(std(0x39414c, 0, 0.8), 0.17, t => 0.013 * (1 - t * 0.3), 14, 7);
    const tip = piece.bring(stall, group(tail.mesh));
    const lift = new Spring(0, 1.2, 0.45);
    let which = 0, was = false;
    return f => {
      const go = f.act(2, 8, 5.2);
      const k = f.joy > 0.02 && go < 0 ? 1 - f.joy : go;
      const on = k > 0 && k < 1;
      if (on && !was) which = (which + 1) % 3;
      was = on;
      const out = on ? hold(k, 0.2) : 0;
      piece.turn(lid, -0.16 * lift.to(0.2 + out + f.joy * 0.8, f.dt), 0, 0);
      books.forEach((book, i) => {
        const gone = i === which ? clamp01(out * 3) : 0;
        const nudge = Math.max(0, Math.sin(f.c * 1.4 - i * 1.3)) ** 6;
        piece.move(book, 0, nudge * 0.02 * f.awake + gone * 0.05, 0);
        piece.size(book, Math.max(0.001, 1 - gone), Math.max(0.001, 1 - gone), Math.max(0.001, 1 - gone));
      });
      flyer.visible = out > 0.12;
      const turn = k * TAU * 1.5;
      const bx = -0.13 + which * 0.13;
      flyer.position.set(mix(bx, Math.sin(turn) * 0.2, out), 0.04 + out * 0.22 + Math.sin(f.t * 7) * 0.014, 0.12 + out * 0.1 + Math.cos(turn) * 0.04);
      flyer.rotation.set(-0.9 * out, 0, Math.cos(turn) * -0.35 * out);
      flyer.scale.setScalar(clamp01(out * 2.2) * 1.15);
      for (const { side, half, cover } of halves) { half.rotation.y = side * (-0.15 - out * (0.45 + Math.sin(f.t * 12) * 0.5)); cover.material = covers[which]; }
      words.show(out > 0.1);
      for (let i = 0; i < 14; i += 1) {
        const u = (f.t * 0.6 + hash(i)) % 1;
        words.set(i, flyer.position.x + (hash(i + 2) - 0.5) * 0.14, flyer.position.y - 0.02 - u * 0.22, flyer.position.z + 0.02, bump(u) * out, 0, 0, Math.sin(u * 8 + i) * 0.7, bump(u) * out, 1);
      }
      // The shop's cat, asleep on the lid, mostly.
      tom.visible = tip.visible = true;
      tom.position.set(0.06, 0.2, 0.0);
      loaf.scale.y = 0.85 + Math.sin(f.t * 1.7) * 0.03;
      tom.scale.setScalar(0.1);
      tom.rotation.set(0.1, -0.2, 0.08 - out * 0.2);
      cat.live(f, 7, f.awake * (out > 0.2 || f.joy > 0.1 || f.look ? 1 : 0.12));
      tip.position.set(0.17, 0.17, 0.0);
      tip.rotation.set(0.25, 0, -2.5);
      tail.pose(-0.9 + Math.sin(f.c * 0.9) * 0.4, 0.25, f.c * 2.2, 0.1, 1, Math.sin(f.c * 1.3) * 0.8);
    };
  },

  /* A small rock with a short temper, being carried about on a string. */
  "s33v4-space-phobos": piece => {
    const rock = piece.part("rock"), beacon = piece.part("beacon");
    const eyes = [-1, 1].map((side, i) => new MiniEye(piece, rock, [side * 0.052, 0.022, 0.108], [side * 0.18, 0.05, 1], 0.031, i + 4, 0x2c1b14));
    const stone = phys(0x5f463a, { roughness: 0.85 });
    const brows = [0, 1].map(() => piece.bring(rock, group(mesh(new THREE.CapsuleGeometry(0.0115, 0.044, 6, 10), stone))));
    const mouth = new Tendril(std(0x2a1812, 0, 0.6), 0.08, () => 0.0068, 12, 6);
    const lip = piece.bring(rock, group(mouth.mesh));
    const lander = piece.bring(rock, group(box(0.028, 0.018, 0.024, std(0xd9b04a, 0.7, 0.3), 0, 0.026, 0), box(0.05, 0.002, 0.02, glaze(0x2f64a8), 0, 0.038, 0)));
    for (const x of [-0.013, 0.013]) lander.add(mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.022, 5), std(0xc5cbd1, 0.8, 0.3), x, 0.011, 0));
    const dust = new Motes(piece, rock, 9, new THREE.DodecahedronGeometry(0.009, 0), phys(0x7a5c4b, { roughness: 0.9 }));
    const light = new Glow(piece, beacon.parent!, 0xff8a70, 0.2);
    let hop = 1, spot = 0, next = 1;
    const SPOTS = [[-0.07, 0.098], [0.02, 0.112], [0.09, 0.085]] as const;
    return f => {
      const cross = clamp01(0.75 - f.joy * 1.6);
      eyes.forEach(eye => eye.update(f.awake * mix(1, 0.62, cross), f));
      brows.forEach((brow, i) => {
        const side = i ? 1 : -1;
        brow.visible = true;
        brow.position.set(side * 0.052, 0.056 + (1 - cross) * 0.016 + Math.sin(f.c * 0.8 + i) * 0.003, 0.122);
        brow.rotation.z = Math.PI / 2 + side * mix(-0.3, 0.42, cross);
      });
      lip.visible = true;
      // A frown, until it is tickled.
      const curve = mix(-1.3, 1.1, cross);
      lip.position.set(-0.038, -0.052, 0.108);
      lip.rotation.z = -Math.PI / 2 + curve * 0.5;
      mouth.pose(curve, 0, 0);
      const shake = f.act(6, 7, 0.9) >= 0 || f.joy > 0.5 ? Math.sin(f.t * 25) * 0.05 : 0;
      piece.turn(rock, Math.sin(f.c * 0.6) * 0.06, Math.sin(f.c * 0.45) * 0.28, shake);
      hop += f.dt * 0.8;
      if (hop > 2.4 || (f.joy > 0.8 && hop > 1)) { hop = 0; spot = next; next = (next + 1 + (hash(f.t) > 0.5 ? 1 : 0)) % 3; }
      const k = clamp01(hop);
      lander.visible = true;
      lander.position.set(mix(SPOTS[spot][0], SPOTS[next][0], k), mix(SPOTS[spot][1], SPOTS[next][1], k) + Math.sin(k * Math.PI) * 0.13, 0.03);
      lander.rotation.z = Math.sin(k * Math.PI * 2) * 0.4;
      lander.scale.setScalar(1.15);
      dust.show(k < 0.6 || k > 0.98);
      for (let i = 0; i < 9; i += 1) { const a = hash(i) * TAU, u = k < 0.6 ? k / 0.6 : 0; dust.set(i, SPOTS[spot][0] + Math.cos(a) * u * 0.08, SPOTS[spot][1] + u * 0.07 + Math.sin(a) * 0.02, 0.04 + Math.sin(a) * u * 0.05, bump(u) * 0.9, u * 5, i); }
      const beep = Math.max(0, Math.sin(f.t * 3.6)) ** 8;
      piece.size(beacon, 1 + beep * 0.3);
      light.sprite.position.copy(beacon.position).setZ(0.05);
      light.set(beep);
    };
  },

  /* The cold goes up it like mercury in a glass, and at the top it snows. */
  "s33v4-space-triton": piece => {
    const body = piece.part("crystal");
    const ice = phys(0x86cdf5, { roughness: 0.04, clearcoat: 1, metalness: 0.1, emissive: 0x3f9fe0, emissiveIntensity: 0.2, flatShading: true });
    const N = 14;
    const buds = new Motes(piece, body, N, new THREE.ConeGeometry(0.016, 0.1, 6), ice);
    const column = [0, 1, 2].map(() => new Glow(piece, body, 0x5fb8ff, 0.15));
    const geyser = new Puffs(piece, body, 10, 0xeaf6ff, 0.09);
    const flakes = new Motes(piece, body, 18, new THREE.OctahedronGeometry(0.0075, 0), lampMaterial(0xe9f8ff));
    const moon = piece.bring(body, mesh(new THREE.SphereGeometry(0.02, 16, 12), phys(0xe9c9c0, { roughness: 0.6 })));
    let cold = 0;
    return f => {
      cold += f.dt * (0.08 + f.joy * 0.35 + f.world.snow * 0.12) * mix(0.4, 1, f.awake);
      const c = cold % 1;
      buds.show();
      for (let i = 0; i < N; i += 1) {
        const a = i * 2.4, y = -0.13 + (i / (N - 1)) * 0.26;
        // They grow out of it as the cold passes, and are shed at the end.
        const k = smooth(clamp01((c * 1.5 - i / N) * 3)) * (1 - smooth((c - 0.9) * 10));
        const h = 0.6 + hash(i) * 0.7;
        const tilt = 0.95 + hash(i + 2) * 0.3;
        const r = 0.045 + Math.sin(tilt) * 0.045 * k * h;
        buds.set(i, Math.cos(a) * r, y + Math.cos(tilt) * 0.045 * k * h, Math.sin(a) * r, k, 0, -a, -tilt, k * h, k);
      }
      column.forEach((glow, i) => { const u = (f.c * 0.4 + i / 3) % 1; glow.sprite.position.set(0, mix(-0.2, 0.16, u), 0.07); glow.set(bump(u) * (0.35 + f.night * 0.5)); });
      const blow = f.act(3, 7, 3);
      const strong = Math.max(blow >= 0 ? hold(blow, 0.2) : 0, f.joy);
      for (let i = 0; i < 10; i += 1) { const u = (f.t * 0.7 + i / 10) % 1; geyser.set(i, strong > 0.05 ? u : -1, 0.05 + u * u * 0.16, 0.2 + u * 0.17 - u * u * 0.05, 0.05, 0.6 * strong, 1.3); }
      flakes.show();
      for (let i = 0; i < 18; i += 1) { const u = (f.t * 0.17 + hash(i)) % 1; flakes.set(i, (hash(i + 3) - 0.5) * 0.34 + Math.sin(f.t * 0.9 + i) * 0.02, 0.28 - u * 0.56, 0.06 + (hash(i + 6) - 0.5) * 0.2, bump(u) * (0.35 + strong + f.world.snow * 0.5), u * 6, u * 5); }
      // Round it the wrong way, as Triton goes.
      const a = -f.c * 0.7;
      moon.visible = true;
      moon.position.set(Math.cos(a) * 0.19, Math.sin(a) * 0.05 + 0.02, Math.sin(a) * 0.19);
      piece.turn(body, 0, f.c * 0.2, 0);
    };
  },
};
