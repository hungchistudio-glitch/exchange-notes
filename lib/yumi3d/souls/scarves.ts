import * as THREE from "three";

import { bake, glaze, group, mesh, phys, std } from "../outfitKit";
import { shapes } from "../shapes";
import { lying } from "../skin/field";
import { animal, bird, furred, insect, MiniEye, Tendril, toward } from "./creatures";
import { Glow, Motes, Puffs, Ripple } from "./props";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU, wander, type Piece, type SoulBuilder, type SoulFrame } from "./soul";
import { box, lampMaterial } from "./toys";

/* =========================================================
   會撒嬌的圍巾 · a scarf has hands (Chi, 2026-12-10)

   The ends of every soft scarf are its hands: they wave to you, reach for
   the pointer, clap when they are touched, and hold her close in the cold
   and while they nap (`f.cloth`, moved by livingPieces.ts, Cloth). Each
   has something of its own besides.

   The frame (`front`): the knot at the origin, on the front of her shell
   at the lower left; +Y up, +Z to the reader. The ends hang to about -0.6.
   ========================================================= */

const there = new THREE.Vector3();

/** The manners every scarf has. `size` is how far its ends can lift. */
class Hands {
  private readonly left = new Spring(0, 1.7, 0.4);
  private readonly right = new Spring(0, 1.7, 0.4);
  private readonly near = new Spring(0, 1.1, 0.7);
  constructor(private readonly piece: Piece, private readonly seed: number, private readonly size = 1) {}
  /** `lift` adds to each hand; `still` keeps the greeting out of it. */
  update(f: SoulFrame, lift: readonly [number, number] = [0, 0], still = false) {
    const c = f.cloth;
    if (!c) return;
    let l = 0, r = 0;
    if (!still) {
      // Hello, with one hand or the other.
      const hello = f.act(this.seed, 6.5, 2.4);
      if (hello >= 0) {
        const wave = hold(hello, 0.2) * f.awake * (1.5 + Math.sin(f.t * 9) * 0.34);
        if (hash(Math.floor(f.c / 6.5) + this.seed) > 0.5) l += wave; else r += wave;
      }
      // The nearer one reaches for your finger.
      if (f.look) {
        toward(f.look, this.piece.part("front").children[0], there);
        const reach = clamp01(1.6 - there.length() * 0.35) * f.awake;
        const up = clamp01((Math.atan2(there.x, -there.y) / Math.PI) * Math.sign(there.x || 1)) * 2.6;
        if (there.x < 0) l = Math.max(l, up * reach * 0.7); else r = Math.max(r, up * reach * 0.7);
      }
      // Touched: both up, and clapping over its head.
      if (f.joy > 0.05) {
        const clap = Math.min(1, f.joy * 1.5) * (2.35 + Math.sin(f.t * 15) * 0.4);
        l = Math.max(l, clap); r = Math.max(r, clap);
      }
      const shy = Math.sin(f.c * 0.7 + this.seed) * 0.08;
      l += shy; r -= shy;
    }
    c.left = this.left.to((l + lift[0]) * this.size, f.dt);
    c.right = this.right.to((r + lift[1]) * this.size, f.dt);
    const cold = Math.max(f.world.snow, f.world.rain * 0.4);
    c.hug = this.near.to(Math.max(cold, (1 - f.awake) * 0.7) * (1 - Math.min(1, f.joy * 2)), f.dt) + Math.sin(f.t * 30) * 0.05 * f.world.snow;
    c.surge = 0.01 + 0.02 * f.awake + f.joy * 0.04;
  }
}

/** A bird that flaps: for a creature in the air at `p`, heading the way it goes. */
function flyTo(object: THREE.Object3D, x: number, y: number, z: number, dt: number) {
  const dx = x - object.position.x, dz = z - object.position.z;
  if (Math.hypot(dx, dz) > 1e-4) {
    let d = Math.atan2(dx, dz) - object.rotation.y;
    d -= Math.round(d / TAU) * TAU;
    object.rotation.y += d * Math.min(1, dt * 6);
  }
  object.position.set(x, y, z);
}

export const SCARF_SOULS: Record<string, SoulBuilder> = {
  /* All hands: it waves, it claps, it takes hold of her arm and is bashful. */
  "silk-scarf": piece => {
    const hands = new Hands(piece, 1, 1.15);
    const front = piece.part("front");
    const hearts = new Motes(piece, front, 6, shapes.sphere(0.02, 10, 8), phys(0xff8fa8, { roughness: 0.2, clearcoat: 1 }));
    return f => {
      // A kiss blown now and then: hand to mouth, and away.
      const kiss = f.act(4, 11, 2.2);
      const to = kiss >= 0 ? (kiss < 0.4 ? 2.7 * smooth(kiss / 0.4) : 2.7 - 1.3 * smooth((kiss - 0.4) / 0.3)) * hold(kiss, 0.1) * f.awake : 0;
      hands.update(f, [0, to], kiss >= 0);
      hearts.show(kiss > 0.4);
      const from = f.cloth?.ends[1];
      if (from && kiss > 0.4) for (let i = 0; i < 6; i += 1) {
        const k = clamp01((kiss - 0.4 - i * 0.05) / 0.45);
        hearts.set(i, from.x + k * 0.35 + Math.sin(k * 6 + i) * 0.04, from.y + 0.05 + k * 0.3 + i * 0.01, from.z + 0.05 + k * 0.3, bump(k) * (0.7 + hash(i) * 0.6));
      }
    };
  },

  /* An accordion: its pleats are its bellows, and it knows one waltz. */
  "s33-pleated-ribbon": piece => {
    const hands = new Hands(piece, 2, 0.9);
    const pleats = piece.all("pleat");
    const clasp = piece.part("clasp");
    const front = piece.part("front");
    const ink = std(0x5a4c74, 0.1, 0.4);
    const notes = [0, 1, 2, 3].map(i => piece.bring(front, group(mesh(shapes.sphere(0.02, 10, 8), ink), mesh(shapes.cylinder(0.004, 0.004, 0.08, 6), ink, 0.017, 0.04, 0), box(0.028, 0.012, 0.006, ink, 0.03, 0.076 - (i % 2) * 0.012, 0))));
    return f => {
      const bar = f.c * 0.62;
      const beat = (bar * 3) % 3;
      const pull = Math.sin(bar * TAU * 0.5);
      hands.update(f, [0.22 + pull * 0.2 * f.awake, 0.22 + pull * 0.2 * f.awake]);
      pleats.forEach((pleat, i) => {
        const open = 1 + pull * 0.36 * mix(0.3, 1, f.awake) + f.joy * 0.25;
        piece.size(pleat, open, 1, 1 / Math.sqrt(open));
        piece.move(pleat, (i ? 1 : -1) * (open - 1) * 0.06, 0, 0);
      });
      piece.size(clasp, 1 + Math.max(0, 1 - (beat % 1) * 3) * (beat < 1 ? 0.18 : 0.08) * f.awake);
      notes.forEach((note, i) => {
        const k = (bar * 0.5 + i / 4) % 1;
        note.visible = f.awake > 0.3;
        note.position.set((i % 2 ? 1 : -1) * (0.1 + k * 0.24) + Math.sin(k * 7) * 0.03, 0.06 + k * 0.5, 0.1 + k * 0.1);
        note.scale.setScalar(bump(Math.sqrt(k)) * 1.25 * f.awake);
        note.rotation.z = Math.sin(k * 8 + i) * 0.3;
      });
    };
  },

  /* The buckle is a dog. It has been waiting for you. */
  "leather-strap": piece => {
    const hands = new Hands(piece, 3, 0);
    const front = piece.part("front");
    const prong = piece.part("prong");
    const hide = phys(0x7a4a2a, { roughness: 0.55, clearcoat: 0.35 });
    const eyes = [-1, 1].map((side, i) => new MiniEye(piece, front, [side * 0.062, 0.075, 0.055], [0, 0, 1], 0.047, i + 3, 0x3c2413));
    const ears = [-1, 1].map(side => {
      const flap = mesh(shapes.sphere(0.07, 14, 10), hide, side * 0.012, -0.062, 0);
      flap.scale.set(0.62, 1.1, 0.24);
      const ear = piece.bring(front, group(flap));
      ear.position.set(side * 0.145, 0.135, 0.03);
      return { ear, side };
    });
    const nose = piece.bring(front, mesh(shapes.sphere(0.036, 16, 12), glaze(0x17100c, 0.1), 0, 0.002, 0.085));
    nose.scale.set(1.25, 0.9, 0.8);
    const pink = phys(0xf0808d, { roughness: 0.3, clearcoat: 0.8 });
    const tongue = new Tendril(pink, 0.15, t => 0.026 * Math.sqrt(Math.max(0.05, 1 - t ** 5)), 12, 8);
    const lick = piece.bring(front, group(tongue.mesh));
    lick.position.set(0, -0.04, 0.06);
    lick.rotation.set(0, 0, Math.PI);
    tongue.mesh.scale.set(1, 1, 0.4);
    const tail = new Tendril(hide, 0.34, t => 0.03 * (1 - t * 0.65), 14, 8);
    const rear = piece.bring(front, group(tail.mesh));
    rear.position.set(0.27, 0.2, -0.03);
    const tag = piece.bring(front, (() => {
      const metal = std(0xd9b35c, 0.9, 0.25);
      const bone = group(mesh(shapes.capsule(0.02, 0.07, 4, 10), metal, 0, -0.06, 0));
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) bone.add(mesh(shapes.sphere(0.022, 10, 8), metal, sx * 0.016, -0.06 + sy * 0.045, 0));
      bone.children[0].scale.z = 0.5;
      return bone;
    })());
    const swing = new Spring(0, 2.4, 0.12);
    let happy = 0;
    return f => {
      hands.update(f, [0, 0], true);
      happy += ((f.joy > 0.1 || f.look ? 1 : 0.15) * f.awake - happy) * Math.min(1, f.dt * 3);
      eyes.forEach(eye => eye.update(f.awake, f));
      const wag = Math.sin(f.t * (5 + happy * 15));
      rear.visible = true;
      rear.rotation.z = -0.7 + wag * 0.35 * (0.15 + happy);
      tail.pose(-0.7 + wag * 0.5 * happy, 0.08, f.t * 8, 0, 1);
      ears.forEach(({ ear, side }, i) => {
        ear.visible = true;
        const twitch = f.act(i + 5, 3.5, 0.3) >= 0 ? 0.35 : 0;
        ear.rotation.set(0.1, 0, side * (0.3 + happy * 0.25 + twitch + Math.sin(f.t * (5 + happy * 15)) * 0.06 * happy));
      });
      nose.visible = true;
      nose.position.set(0, Math.sin(f.t * 11) * 0.004 * f.awake, 0.085);
      piece.turn(prong, 0, 0, Math.sin(f.t * 1.4) * 0.03);
      const out = clamp01(happy * 1.4 - 0.35);
      lick.visible = out > 0.03;
      tongue.pose(0.35 + Math.sin(f.t * 8) * 0.12, 0.03, f.t * 8, 0, out);
      tag.visible = true;
      tag.position.set(0, -0.17, 0.05);
      tag.rotation.z = swing.to(wag * 0.4 * happy, f.dt) + Math.sin(f.t * 1.6) * 0.05;
    };
  },

  /* A bow tied so well that it got up and flew. */
  "silk-knot": piece => {
    const hands = new Hands(piece, 4, 0.22);
    const loops = piece.all("loop");
    const front = piece.part("front");
    const dark = std(0x37422a, 0, 0.5);
    const feelers = [-1, 1].map(side => {
      const one = new Tendril(dark, 0.2, t => 0.007 * (1 - t * 0.4), 12, 5);
      piece.bring(front, one.mesh).position.set(side * 0.02, 0.06, 0.06);
      one.mesh.rotation.set(0.5, 0, -side * 0.35);
      const tip = piece.bring(front, mesh(shapes.sphere(0.014, 10, 8), dark));
      return { one, side, tip };
    });
    const eyes = [-1, 1].map((side, i) => new MiniEye(piece, front, [side * 0.032, 0.03, 0.095], [side * 0.3, 0.1, 1], 0.024, i + 8, 0x3d5226));
    const dust = new Motes(piece, front, 10, shapes.octahedron(0.01, 0), lampMaterial(0xe9f5c4));
    let beat = 0;
    let rise = 0;
    return f => {
      beat += f.dt * (1.2 + f.awake * 2 + f.joy * 16);
      rise += ((f.joy > 0.12 ? 1 : 0) - rise) * Math.min(1, f.dt * 4);
      hands.update(f, [0, 0]);
      const flap = Math.sin(beat) * 0.5 + 0.5;
      loops.forEach((loop, i) => {
        const side = i ? 1 : -1;
        // Closed over its back at the top of the beat, flat at the foot of it.
        piece.turn(loop, 0, -side * (flap * (0.5 + f.awake * 0.5 + rise * 0.3)), side * 0.12 * (1 - flap));
        piece.size(loop, 1 + f.awake * 0.08);
        piece.move(loop, 0, rise * 0.03, flap * 0.05);
      });
      for (const { one, side, tip } of feelers) {
        one.mesh.visible = tip.visible = true;
        const k = smooth(clamp01(f.awake * 1.4 + 0.25));
        const end = one.pose(side * (0.8 + Math.sin(f.t * 2.3 + side) * 0.3), 0.06, f.t * 4, 0, k, side * 1.3);
        tip.position.copy(end).applyEuler(one.mesh.rotation).add(one.mesh.position);
      }
      eyes.forEach(eye => eye.update(f.awake, f));
      dust.show(rise > 0.05 || f.awake > 0.5);
      for (let i = 0; i < 10; i += 1) {
        const k = (f.t * 0.5 + i / 10) % 1;
        dust.set(i, (hash(i) - 0.5) * 0.5, 0.05 - k * 0.4, 0.06 + hash(i + 2) * 0.1, bump(k) * (rise + 0.25) * (0.5 + hash(i + 5)), k * 5, k * 4, 0);
      }
    };
  },

  /* Still being knitted: the needles click, a row goes on, the ball rolls. */
  "s33-ribbed-loop": piece => {
    const hands = new Hands(piece, 5, 0.5);
    const front = piece.part("front");
    const drop = piece.part("drop");
    const button = piece.part("button");
    const wood = std(0xd9a066, 0.05, 0.4);
    const needles = [-1, 1].map(side => piece.bring(front, group(mesh(shapes.cylinder(0.008, 0.008, 0.4, 8), wood, 0, 0.12, 0), mesh(shapes.cone(0.008, 0.03, 8), wood, 0, -0.095, 0), mesh(shapes.sphere(0.02, 12, 8), glaze(side < 0 ? 0xc8503c : 0x3d6f9c), 0, 0.33, 0))));
    for (const needle of needles) needle.children[1].rotation.x = Math.PI;
    const yarn = std(0xc3cba6, 0, 0.9);
    const ball = piece.bring(front, group(mesh(shapes.sphere(0.085, 20, 16), yarn)));
    for (let i = 0; i < 9; i += 1) {
      const turn = mesh(shapes.torus(0.086, 0.0075, 6, 28), std(i % 2 ? 0xaab486 : 0xd3dbb8, 0, 0.9));
      turn.rotation.set(hash(i) * 3, hash(i + 1) * 3, hash(i + 2) * 3);
      ball.add(turn);
    }
    const thread = new Motes(piece, front, 26, shapes.sphere(0.0075, 6, 5), yarn);
    let row = 0;
    return f => {
      row += f.dt * (0.35 + f.awake * 1.5 + f.joy * 5);
      const click = Math.sin(row * TAU);
      hands.update(f, [0, 0], f.joy < 0.1);
      // Longer by a row at a time; then it is measured, and begun again.
      const grown = (row * 0.03) % 1;
      const long = 1 + (grown < 0.9 ? Math.floor(grown * 10) / 9 + smooth((grown * 10) % 1) / 9 : 1 - smooth((grown - 0.9) * 10)) * 0.4;
      piece.size(drop, 1, long, 1);
      piece.size(button, 1 + Math.sin(f.t * 1.5) * 0.04);
      const foot = -0.36 * long;
      needles.forEach((needle, i) => {
        const side = i ? 1 : -1;
        needle.visible = true;
        needle.position.set(0.045 + side * (0.05 + click * 0.016 * side), foot + 0.06, 0.07 + (i ? click : -click) * 0.012);
        needle.rotation.set(0.35, 0, -side * 0.75 + click * 0.1);
      });
      const roll = -0.07 + Math.sin(f.c * 0.6) * 0.07 + f.joy * Math.sin(f.t * 7) * 0.08;
      const bx = 0.3 + roll, by = foot - 0.1 + Math.abs(Math.sin(f.t * 6)) * f.joy * 0.12;
      ball.visible = true;
      ball.position.set(bx, by, 0.1);
      ball.rotation.z = -roll * 11;
      thread.show();
      for (let i = 0; i < 26; i += 1) {
        const u = i / 25;
        thread.set(i, mix(0.06, bx, u), mix(foot + 0.06, by, u) - Math.sin(u * Math.PI) * (0.09 + Math.sin(f.t * 3) * 0.012), mix(0.09, 0.1, u), 1);
      }
    };
  },

  /* Three fringes in boots: a tap dance. */
  "s33-fringed-band": piece => {
    const hands = new Hands(piece, 6, 0);
    const legs = piece.all("fringe").map((leg, i) => piece.pivot([leg], [[-0.09, 0, 0.09][i], -0.24, 0.012]));
    const front = piece.part("front");
    const LENGTHS = [0.2, 0.22, 0.18];
    const boots = legs.map((leg, i) => {
      const shine = glaze([0xb3322c, 0x2c2522, 0xb3322c][i], 0.12);
      const toe = mesh(shapes.sphere(0.04, 14, 10), shine, 0, -0.014, 0.035);
      toe.scale.set(0.85, 0.65, 1.3);
      return piece.bring(leg, group(mesh(shapes.cylinder(0.03, 0.032, 0.06, 12), shine, 0, 0.014, 0), toe, box(0.04, 0.02, 0.03, std(0xd9c9a0, 0.1, 0.5), 0, -0.032, -0.012)));
    });
    const taps = [0, 1, 2].map(() => new Ripple(piece, front, 0xffd9a0, 0.015, 0.09));
    // Shuffle, ball, change.
    const STEPS = [0, 2, 0, 1, 2, 0, 2, 1];
    return f => {
      const q = f.c * 2.7 * mix(0.5, 1, f.awake);
      const n = Math.floor(q), k = q % 1;
      const who = STEPS[n % 8];
      const big = n % 8 === 7;
      hands.update(f, [0.3 * Math.sin(q * 1.57) * f.awake, -0.3 * Math.sin(q * 1.57) * f.awake]);
      legs.forEach((leg, i) => {
        const lift = i === who ? bump(clamp01(k * 1.35)) * f.awake : 0;
        const all = f.joy * Math.abs(Math.sin(f.t * 10 + i * 1.1));
        piece.turn(leg, -lift * (big ? 1.5 : 0.75) - all * 0.9, 0, (i - 1) * lift * 0.5 + Math.sin(f.c + i) * 0.04);
        piece.size(leg, 1, 1 - lift * 0.16, 1);
        const boot = boots[i];
        boot.visible = true;
        boot.position.set((i - 1) * 0.0045, -LENGTHS[i] - 0.012, 0);
        boot.rotation.x = lift * 0.7;
        boot.scale.setScalar(1);
        taps[i].mesh.position.set((i - 1) * 0.1, -0.24 - LENGTHS[i] - 0.05, 0.06);
        taps[i].mesh.rotation.x = -1.1;
        taps[i].set(i === who && k > 0.74 ? (k - 0.74) / 0.26 : -1, 0.7 * f.awake);
      });
    };
  },

  /* A blue magpie has chosen it for the nest, and will not be argued with. */
  "market-weave-scarf": piece => {
    const hands = new Hands(piece, 7, 1);
    const front = piece.part("front");
    const one = bird({ back: 0x1f62c0, breast: 0xdfe9f4, beak: 0xe23b2a });
    // The head is black, and the tail is the point of it.
    (one.group.children[2].children[0] as THREE.Mesh).material = furred(0x14171d);
    const plume = new Tendril(furred(0x2a73d6), 0.85, t => 0.05 * (1 - t * 0.45), 14, 7);
    lying(plume.mesh, { long: 3 });
    plume.mesh.position.set(0, 0.32, -0.4);
    plume.mesh.rotation.x = -1.9;
    plume.mesh.scale.z = 0.5;
    one.group.add(plume.mesh);
    const holder = piece.bring(front, group(one.group));
    const perch = new THREE.Vector3(-0.02, 0.1, 0.06);
    const at = perch.clone();
    const air = new Spring(0, 1.4, 0.6);
    return f => {
      const tug = f.act(2, 8, 4.2);
      const on = tug >= 0 && f.awake > 0.2 ? hold(tug, 0.2) : 0;
      const pulling = on > 0.6 ? 1 : 0;
      hands.update(f, [pulling * (1.35 + Math.sin(f.t * 11) * 0.16), 0], tug >= 0);
      const end = f.cloth?.ends[0];
      const k = clamp01(air.to(on, f.dt));
      if (end) at.lerpVectors(perch, end, smooth(k));
      at.y += k * 0.02 + Math.sin(k * Math.PI) * 0.16;
      at.x -= k * 0.07;
      at.z += Math.sin(k * Math.PI) * 0.14 + k * 0.05;
      holder.visible = true;
      holder.position.copy(at);
      holder.scale.setScalar(0.3);
      holder.rotation.set(0, mix(0.5, 1.2, k) + (k < 0.1 ? wander(f.c * 0.5, 3) * 0.6 : 0), Math.sin(f.t * 11) * 0.12 * pulling);
      one.live(f, 5, f.awake, clamp01(k * 1.3 + f.joy * 0.6));
      plume.pose(0.35 + Math.sin(f.t * 1.9) * 0.15 + k * 0.4, 0.08, f.t * 5, 0, 1, Math.sin(f.c) * 0.5);
    };
  },

  /* T minus three. It goes up, turns over at the top, and lands on its tail. */
  "launch-stripe-scarf": piece => {
    const hands = new Hands(piece, 8, 1);
    const front = piece.part("front");
    const white = phys(0xf7f8fb, { roughness: 0.25, clearcoat: 0.7 });
    const red = glaze(0xd8433f), blue = glaze(0x2f5fae);
    const hull = mesh(new THREE.LatheGeometry([[0, 0.17], [0.02, 0.14], [0.032, 0.09], [0.034, 0], [0.028, -0.05], [0, -0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 20), white);
    const rocket = piece.bring(front, group(hull, mesh(new THREE.LatheGeometry([[0, 0.172], [0.021, 0.142], [0.031, 0.108]].map(([x, y]) => new THREE.Vector2(x, y)), 20), red), mesh(shapes.torus(0.0165, 0.005, 8, 18), blue, 0, 0.06, 0.03), mesh(shapes.sphere(0.014, 12, 8), lampMaterial(0xbfe9ff), 0, 0.06, 0.028)));
    for (let i = 0; i < 3; i += 1) {
      const fin = box(0.006, 0.055, 0.034, red, 0, -0.045, 0.045);
      const arm = group(fin);
      arm.rotation.y = (i / 3) * TAU + 0.4;
      rocket.add(arm);
    }
    const flame = mesh(shapes.cone(0.024, 0.11, 12), lampMaterial(0xffb84a), 0, -0.11, 0);
    flame.rotation.x = Math.PI;
    rocket.add(flame);
    const smoke = new Puffs(piece, front, 12, 0xf3f1ec, 0.15);
    const glow = new Glow(piece, front, 0xffb45a, 0.4);
    let flight = 0;
    let hover = 0;
    return f => {
      hands.update(f, [0, 0]);
      if (flight <= 0 && (f.joy > 0.4 || f.act(3, 10, 1) >= 0)) flight = 0.0001;
      if (flight > 0) { flight += f.dt / 5.2; if (flight >= 1) flight = 0; }
      const pad = [0.02, 0.15, 0.08] as const;
      const k = flight;
      const lit = k > 0.08 && k < 0.97 ? 1 : 0;
      // Up fast, over the top, then down slowly on the engine.
      const up = k < 0.1 ? 0 : k < 0.45 ? smooth((k - 0.1) / 0.35) : 1 - smooth((k - 0.45) / 0.52);
      const over = bump(clamp01((k - 0.12) / 0.72));
      hover += f.dt;
      rocket.visible = true;
      rocket.position.set(pad[0] + over * 0.34, pad[1] + up * 0.85 + (k > 0 && k < 0.1 ? Math.sin(f.t * 70) * 0.004 : 0), pad[2] + over * 0.16);
      rocket.rotation.set(0, f.c * 0.4, -bump(clamp01((k - 0.14) / 0.4)) * 0.75 + (k > 0.6 && k < 0.95 ? Math.sin(f.t * 5) * 0.06 : 0));
      rocket.scale.setScalar(1.15);
      flame.visible = lit > 0;
      flame.scale.set(1, (k < 0.45 ? 1.5 : 0.8) + Math.sin(f.t * 47) * 0.25, 1);
      glow.sprite.position.set(rocket.position.x, rocket.position.y - 0.13, rocket.position.z);
      glow.set(lit * 0.9);
      for (let i = 0; i < 12; i += 1) {
        const u = (hover * 0.6 + i / 12) % 1;
        const ground = k > 0.03 && k < 0.22 || k > 0.86 && k < 0.99;
        const a = hash(i) * TAU;
        smoke.set(i, lit || ground ? u : -1, ground ? pad[0] + Math.cos(a) * u * 0.28 : rocket.position.x + (hash(i) - 0.5) * 0.04, ground ? pad[1] - 0.07 + u * 0.05 : rocket.position.y - 0.15 - u * 0.22, rocket.position.z - 0.02, 0.6, 1.4);
      }
    };
  },

  /* The needle goes on sewing when the atelier has gone home. */
  "atelier-ribbon-scarf": piece => {
    const hands = new Hands(piece, 9, 0.9);
    const front = piece.part("front");
    const steel = std(0xe9eef2, 0.95, 0.15);
    const needle = piece.bring(front, group(mesh(shapes.cylinder(0.006, 0.0035, 0.2, 8), steel), mesh(shapes.torus(0.011, 0.0035, 6, 14), steel, 0, 0.11, 0)));
    const red = std(0xd5263d, 0, 0.5);
    const STITCHES = 22;
    const stitches = new Motes(piece, front, STITCHES, shapes.capsule(0.0058, 0.011, 3, 6), red);
    const thread = new Motes(piece, front, 24, shapes.sphere(0.005, 6, 5), red);
    // A heart, on the round of the knot.
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * TAU;
      const x = 0.0052 * 16 * Math.sin(a) ** 3, y = 0.0052 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.012;
      return new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 0.126 ** 2 - x * x - y * y)));
    }), true);
    const at = new THREE.Vector3(), way = new THREE.Vector3();
    let sewn = 0;
    return f => {
      hands.update(f, [0, 0]);
      sewn += f.dt * (0.05 + f.awake * 0.55 + f.joy * 2.4);
      const u = sewn / STITCHES;
      const dip = Math.sin(sewn * TAU);
      stitches.show();
      for (let i = 0; i < STITCHES; i += 1) {
        const age = ((sewn - i) % STITCHES + STITCHES) % STITCHES;
        path.getPointAt(i / STITCHES, at); path.getTangentAt(i / STITCHES, way);
        // Each is unpicked as the round comes near again.
        const on = smooth(clamp01(age * 2.5)) * smooth(clamp01((STITCHES - 2 - age) / 2));
        stitches.set(i, at.x, at.y, at.z, on, 0, 0, Math.atan2(way.y, way.x) - Math.PI / 2);
      }
      path.getPointAt((u % 1 + 1) % 1, at); path.getTangentAt((u % 1 + 1) % 1, way);
      needle.visible = true;
      const a = Math.atan2(way.y, way.x);
      needle.position.set(at.x + way.x * 0.02, at.y + 0.02, at.z + 0.1 + dip * 0.035);
      // Its eye up and toward you, its point in the cloth.
      needle.rotation.set(0.95 + Math.cos(sewn * TAU) * 0.18, 0, -0.5 + Math.cos(a) * 0.12);
      thread.show();
      for (let i = 0; i < 24; i += 1) {
        const t = i / 23;
        const tail = needle.position;
        // From the needle's eye, over and down behind it.
        thread.set(i, tail.x + 0.05 + t * 0.1 + Math.sin(t * 5 + f.t * 2) * 0.025 * t, tail.y + 0.055 + Math.sin(t * 2.4) * 0.07 - t * t * 0.3, tail.z + 0.09 - t * 0.04, 1);
      }
    };
  },

  /* Blue, white, and a following wind: the cloth is the sea and there is a boat on it. */
  "riviera-knit-scarf": piece => {
    const hands = new Hands(piece, 10, 0.8);
    const front = piece.part("front");
    const hull = mesh(shapes.sphere(0.07, 20, 12, 0, TAU, Math.PI / 2, Math.PI / 2), phys(0xffffff, { roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide }));
    hull.scale.set(1.5, 0.62, 0.62);
    const sail = (points: Array<[number, number]>, colour: number) => {
      const s = new THREE.Shape();
      points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      return mesh(new THREE.ShapeGeometry(s), phys(colour, { roughness: 0.7, side: THREE.DoubleSide, sheen: 0.5 }));
    };
    const main = sail([[0.004, 0.03], [0.004, 0.25], [-0.085, 0.035]], 0xfff8ea), jib = sail([[0.012, 0.04], [0.012, 0.21], [0.09, 0.03]], 0xe5544b);
    const boat = piece.bring(front, group(hull, mesh(shapes.cylinder(0.1, 0.1, 0.005, 24), std(0xc99562, 0, 0.6)), mesh(shapes.cylinder(0.004, 0.004, 0.26, 6), std(0x9a6b3c, 0, 0.6), 0, 0.13, 0), main, jib));
    boat.children[1].scale.set(1.04, 1, 0.42);
    const foam = new Motes(piece, front, 18, shapes.sphere(0.02, 10, 6), phys(0xeaf8ff, { roughness: 0.35, clearcoat: 1 }));
    const gull = bird({ back: 0xd9dfe4, breast: 0xffffff, beak: 0xf2a23a });
    const wing = piece.bring(front, group(gull.group));
    return f => {
      hands.update(f, [0, 0]);
      const blow = 0.5 + f.awake * 0.5 + f.world.rain * 0.8 + f.joy;
      if (f.cloth) f.cloth.surge += 0.045 * blow;
      const x = Math.sin(f.c * 0.35) * 0.2;
      const going = Math.cos(f.c * 0.35);
      const swell = (at: number) => Math.sin(at * 17 - f.c * 3) * 0.018 * blow;
      boat.visible = true;
      boat.position.set(x, 0.16 + swell(x), 0.1);
      boat.rotation.set(0.12, going > 0 ? 0.25 : Math.PI - 0.25, Math.cos(x * 17 - f.c * 3) * 0.17 * blow - going * 0.06);
      boat.scale.setScalar(1.05);
      main.rotation.y = 0.45 + Math.sin(f.t * 1.4) * 0.12 * blow; jib.rotation.y = -0.4 + Math.sin(f.t * 1.4 + 0.5) * 0.12 * blow;
      foam.show();
      for (let i = 0; i < 18; i += 1) {
        const at = -0.3 + (i / 17) * 0.6;
        foam.set(i, at, 0.135 + swell(at), 0.09 + Math.cos(i * 2.3) * 0.02, 1, 0, 0, Math.cos(at * 17 - f.c * 3) * 0.3, 0.42 + 0.25 * Math.sin(i * 3 + f.t * 3), 0.6);
      }
      const a = f.t * 0.7;
      wing.visible = f.world.rain < 0.6;
      flyTo(wing, Math.cos(a) * 0.36, 0.52 + Math.sin(a * 1.7) * 0.07, 0.16 + Math.sin(a) * 0.16, f.dt);
      wing.scale.setScalar(0.17);
      gull.live(f, 7, 1, 0.6 + Math.max(0, Math.sin(f.t * 1.3)) * 0.4);
    };
  },

  /* Castanets at its fingertips. Olé. */
  "fiesta-woven-scarf": piece => {
    const hands = new Hands(piece, 11, 1);
    const front = piece.part("front");
    const wood = glaze(0x7a2c1c, 0.15);
    const pairs = [0, 1].map(() => {
      const shells = [-1, 1].map(side => {
        const shell = mesh(shapes.sphere(0.06, 18, 12), wood, 0, -0.045, side * 0.012);
        shell.scale.set(1, 0.9, 0.42);
        return group(shell);
      });
      const cord = mesh(shapes.torus(0.02, 0.005, 6, 14), std(0xf2c230, 0, 0.6), 0, 0.012, 0);
      return { shells, holder: piece.bring(front, group(...shells, cord)) };
    });
    const clacks = [0, 1].map(() => new Ripple(piece, front, 0xffc24a, 0.04, 0.17));
    const bits = new Motes(piece, front, 18, shapes.box(0.022, 0.014, 0.003), phys(0xffffff, { roughness: 0.5 }));
    const COLOURS = [0xf2c230, 0xc9282d, 0xe8793a].map(colour => new THREE.Color(colour));
    for (let i = 0; i < 18; i += 1) bits.mesh.setColorAt(i, COLOURS[i % 3]);
    // Ta, ria-ria, pi.
    const HITS = [1, 0, 1, 1, 1, 1, 0, 1];
    return f => {
      const q = f.c * 3.4 * mix(0.35, 1, f.awake) + f.joy * 2;
      const n = Math.floor(q), k = q % 1;
      const raise = f.awake * (1.5 + Math.sin(f.c * 1.3) * 0.5);
      hands.update(f, [raise, raise * 0.95], f.joy < 0.1);
      pairs.forEach(({ shells, holder }, i) => {
        const end = f.cloth?.ends[i];
        if (end) holder.position.set(end.x, end.y, end.z + 0.035);
        holder.visible = !!end;
        const mine = HITS[(n + i * 3) % 8];
        const open = mine ? Math.min(1, k * 2.2) : 1;
        shells.forEach((shell, s) => { shell.rotation.x = (s ? -1 : 1) * 0.42 * open * mix(0.4, 1, f.awake); });
        holder.rotation.set(0.2, (i ? -1 : 1) * 0.5, Math.sin(f.c * 1.3 + i * 2) * 0.35);
        clacks[i].mesh.position.copy(holder.position);
        clacks[i].set(mine && f.awake > 0.3 ? k : -1, 0.8);
      });
      bits.show(f.joy > 0.02);
      for (let i = 0; i < 18; i += 1) {
        const u = 1 - f.joy;
        const a = hash(i) * TAU, r = u * (0.3 + hash(i + 2) * 0.4);
        bits.set(i, Math.cos(a) * r, 0.1 + Math.sin(a) * r + u * 0.3 - u * u * 0.55, 0.12 + hash(i + 3) * 0.2 * u, f.joy > 0.02 ? Math.min(1, f.joy * 4) : 0, u * 9 + i, u * 7, i);
      }
    };
  },

  /* The tailor's tape lives in the collar. It measures you, writes it down, and snaps back. */
  "s33v3-atelier-collar": piece => {
    const hands = new Hands(piece, 12, 0);
    const front = piece.part("front");
    const slash = piece.part("slash");
    const yellow = std(0xf4c92f, 0, 0.55);
    const tape = new Tendril(yellow, 0.56, () => 0.032, 30, 6);
    const reel = piece.bring(front, group(tape.mesh));
    tape.mesh.scale.z = 0.14;
    reel.position.set(-0.2, 0.08, 0.06);
    const marks = new Motes(piece, reel, 13, shapes.box(0.03, 0.005, 0.006), std(0x1d1d1f, 0, 0.6));
    const eye = new MiniEye(piece, reel, [0, 0, 0.02], [0, 0.2, 1], 0.034, 5, 0x4a3a0a);
    const out = new Spring(0, 1.4, 0.6);
    const point = new THREE.Vector3();
    const chalk = new Motes(piece, front, 14, shapes.box(0.022, 0.008, 0.003), std(0xf6f2ea, 0, 0.8));
    return f => {
      hands.update(f, [0, 0], true);
      const k = f.act(2, 7, 4.6);
      const want = f.joy > 0.2 ? 1 : k >= 0 ? (k < 0.84 ? smooth(clamp01(k / 0.5)) : 0) * f.awake : 0.14 * f.awake;
      const long = clamp01(out.to(want, f.dt * (want < 0.2 ? 2.4 : 1)));
      const look = Math.sin(f.c * 1.1) * 0.5 + (f.look ? 0.3 : 0);
      reel.visible = long > 0.02;
      reel.rotation.z = -0.5 + look * 0.1;
      const bend = 1.7 + look * 0.5, wave = 0.3 * long;
      const tip = tape.pose(bend, wave, f.t * 4, 0.1, Math.max(0.05, long));
      eye.group.position.copy(tip).setZ(0.018);
      eye.update(long > 0.1 ? f.awake : 0, f);
      marks.show(long > 0.2);
      for (let i = 0; i < 13; i += 1) {
        const a = tape.along((i + 0.7) / 13.5, point);
        marks.set(i, point.x, point.y, 0.005, 1, 0, 0, -a, i % 3 ? 0.55 : 1, 1);
      }
      piece.turn(slash, 0, 0, Math.sin(f.c * 0.8) * 0.06 + f.joy * 0.2);
      // The measure, chalked up.
      chalk.show(f.awake > 0.1);
      for (let i = 0; i < 14; i += 1) {
        const on = smooth(clamp01(long * 16 - i)) * f.awake;
        chalk.set(i, -0.27 + (i / 13) * 0.54, -0.125, 0.046, on, 0, 0, 0, on * (i % 4 ? 1 : 2.4), 1);
      }
    };
  },

  /* A cape wants a wind. When there is none it makes one; when it is cold it shuts. */
  "s33v3-woven-cape": piece => {
    const hands = new Hands(piece, 13, 0.4);
    // The hem is sewn to the middle fold.
    const folds = piece.all("fold").map((fold, i) => piece.pivot(i === 1 ? [fold, piece.part("hem")] : [fold], [(i - 1) * 0.2, 0.17, i === 1 ? 0 : -0.08]));
    const front = piece.part("front");
    const bats = [0, 1].map(i => {
      const dark = std(0x2a1d33, 0, 0.7, { side: THREE.DoubleSide });
      const s = new THREE.Shape();
      s.moveTo(0, 0.03); s.quadraticCurveTo(0.08, 0.09, 0.16, 0.05); s.quadraticCurveTo(0.13, 0.015, 0.14, -0.03); s.quadraticCurveTo(0.1, -0.005, 0.08, -0.035); s.quadraticCurveTo(0.05, -0.01, 0, -0.035);
      const wings = [-1, 1].map(side => { const w = group(mesh(new THREE.ShapeGeometry(s, 6), dark)); w.scale.x = side; return w; });
      const head = mesh(shapes.sphere(0.034, 14, 10), furred(0x3a2a45));
      const g = group(head, ...wings);
      for (const side of [-1, 1]) {
        const ear = mesh(shapes.cone(0.012, 0.03, 8), dark, side * 0.018, 0.035, 0);
        g.add(ear, mesh(shapes.sphere(0.007, 8, 6), lampMaterial(0xffd36a), side * 0.012, 0.006, 0.03));
      }
      return { i, wings, holder: piece.bring(front, g) };
    });
    const gust = new Spring(0, 1.1, 0.45);
    return f => {
      hands.update(f, [0, 0], true);
      const cold = f.world.snow;
      const heroic = f.joy > 0.1 ? 1 : hold(f.act(1, 8, 3.4), 0.25) * 0.75;
      const k = gust.to(heroic * (1 - cold * 0.6) + 0.12 * f.awake, f.dt);
      folds.forEach((fold, i) => {
        const side = i - 1;
        const wave = Math.sin(f.t * (3 + k * 5) - i * 0.5) * (0.05 + k * 0.14);
        piece.turn(fold, -k * 0.95 - wave, side * (-cold * 0.5 + k * 0.18), side * (k * 0.2 - cold * 0.16) + wave * 0.12);
        piece.size(fold, 1 + cold * 0.12, 1 + k * 0.28, 1);
        piece.move(fold, -side * cold * 0.05, 0, cold * 0.02 * (1 - Math.abs(side)) + Math.sin(f.t * 34) * cold * 0.003);
      });
      bats.forEach(({ i, wings, holder }) => {
        const on = clamp01(f.night * 1.4 + f.joy - 0.15) * (i && f.joy < 0.1 ? 0.8 : 1);
        holder.visible = on > 0.03;
        const a = f.t * (0.8 + i * 0.25) + i * 2.6;
        flyTo(holder, Math.cos(a) * 0.36, 0.34 + Math.sin(a * 1.9) * 0.12, 0.22 + Math.sin(a) * 0.16, f.dt);
        holder.rotation.y *= 0.4;
        holder.rotation.z = Math.sin(a * 2) * 0.3;
        holder.scale.setScalar(on * 1.05);
        wings.forEach((w, s) => { w.rotation.y = (s ? 1 : -1) * (Math.sin(f.t * 17 + i) * 0.75); });
      });
    };
  },

  /* The white rings in the indigo are clouds tonight. They drift, and it may rain. */
  "s33v4-orbital-shibori": piece => {
    const hands = new Hands(piece, 14, 0.35);
    const rings = piece.all("ring");
    const front = piece.part("front");
    const white = phys(0xffffff, { roughness: 0.75, sheen: 0.6 });
    const clouds = rings.map((_, i) => {
      const puff = group();
      for (const [x, y, r] of [[-0.055, 0, 0.035], [-0.01, 0.018, 0.05], [0.045, 0.004, 0.038], [0.0, -0.008, 0.035]] as const) { const ball = mesh(shapes.sphere(r, 14, 10), white, x, y, 0); ball.scale.z = 0.55; puff.add(ball); }
      return { puff: piece.bring(front, puff), i };
    });
    const rain = new Motes(piece, front, 21, shapes.capsule(0.0035, 0.028, 3, 5), phys(0x9fd4ff, { roughness: 0.05, clearcoat: 1 }));
    const moon = piece.bring(front, mesh(shapes.sphere(0.045, 18, 14), lampMaterial(0xffeab0)));
    const halo = new Glow(piece, front, 0xffeab0, 0.34);
    return f => {
      hands.update(f, [0, 0]);
      rings.forEach((ring, i) => {
        const k = 0.5 + 0.5 * Math.sin(f.c * 0.9 + i * 2.1);
        piece.size(ring, 1 + k * 0.32 + f.joy * 0.3);
        piece.move(ring, Math.sin(f.c * 0.4 + i) * 0.03, Math.cos(f.c * 0.5 + i * 2) * 0.016, 0.002);
      });
      const raining = Math.max(f.world.rain, f.joy);
      clouds.forEach(({ puff, i }) => {
        const k = (f.c * 0.035 * (1 + i * 0.2) + i / 3) % 1;
        puff.visible = true;
        puff.position.set(mix(-0.38, 0.38, k), 0.1 - i * 0.055 + Math.sin(f.t * 0.8 + i) * 0.008, 0.085 + i * 0.012);
        puff.scale.setScalar(hold(k, 0.14) * (1 + Math.sin(f.t * 1.3 + i) * 0.05));
        rain.show(raining > 0.05);
        for (let j = 0; j < 7; j += 1) {
          const n = i * 7 + j;
          const u = (f.t * 1.5 + hash(n) * 3) % 1;
          rain.set(n, puff.position.x + (hash(n + 1) - 0.5) * 0.12 - u * 0.02, puff.position.y - 0.04 - u * 0.2, puff.position.z, raining * hold(u, 0.15) * hold(k, 0.14), 0, 0, -0.1);
        }
      });
      const up = 0.16 + Math.sin(f.c * 0.2) * 0.05;
      moon.visible = true;
      moon.position.set(0.16, up, 0.05);
      moon.scale.setScalar(0.5 + f.night * 0.5);
      halo.sprite.position.set(0.16, up, 0.07);
      halo.set(0.08 + f.night * 0.6);
    };
  },

  /* An alpaca on the high steps, going up in the morning and down at night. */
  "s33v4-orbital-andes": piece => {
    const hands = new Hands(piece, 15, 0);
    const steps = piece.all("step");
    const front = piece.part("front");
    const wool = furred(0xfffaf0);
    const fawn = furred(0xf1dcc0);
    const body = group();
    for (const [x, y, r] of [[-0.05, 0, 0.056], [0.01, 0.008, 0.062], [0.06, -0.002, 0.05], [0.0, 0.032, 0.048]] as const) body.add(lying(mesh(shapes.sphere(r, 14, 12), wool, x, y, 0), { way: [-0.5, -1, 0], long: 1.5 }));
    const neck = lying(mesh(shapes.capsule(0.029, 0.085, 6, 12), wool, 0.083, 0.07, 0), { way: [0, -1, 0], long: 1.5 });
    neck.rotation.z = -0.22;
    const look = animal({ fur: 0xf6e7cf, pale: 0xfffaf0, ears: "point", inner: 0xeab9a6, muzzle: 0.2 });
    for (const ear of look.ears) ear.scale.set(0.5, 1.15, 0.6);
    const mop = lying(mesh(shapes.sphere(0.3, 16, 12), wool, 0, 0.36, 0.02), { from: [0, 0.2, -0.1], long: 1.6 });
    look.head.add(mop);
    look.group.scale.setScalar(0.078);
    look.group.position.set(0.102, 0.148, 0.012);
    const legs = [-0.052, -0.024, 0.034, 0.062].map((x, i) => {
      const leg = group(lying(mesh(shapes.capsule(0.0125, 0.045, 4, 8), fawn, 0, -0.03, 0), { way: [0, -1, 0], long: 0.8 }));
      leg.position.set(x, -0.04, i % 2 ? 0.022 : -0.022);
      return leg;
    });
    // A blanket of the scarf's own weave, over its back and down its sides (a cap of a ball was a red egg sunk in its wool).
    const blanket = bake(group(...([[0xd13c3c, 0.066, 0, 0], [0xf2b843, 0.007, -0.026, 0.0007], [0x2f9c95, 0.009, -0.002, 0.0007], [0xf2b843, 0.007, 0.022, 0.0007]] as const).map(([colour, wide, at, out]) => {
      const band = mesh(shapes.cylinder(0.0765 + out, 0.0765 + out, wide, 28, 1, true, Math.PI / 2 - 1.62, 3.24), glaze(colour, 0.75), at, 0.012, 0);
      band.rotation.z = Math.PI / 2;
      return band;
    })));
    const alpaca = piece.bring(front, group(body, neck, look.group, blanket, ...legs));
    let x = 0, goal = 0.15, wait = 2, face = 1, hop = 1;
    let level = 1, from = 1;
    const top = (n: number) => 0.12 - n * 0.07 + 0.036;
    return f => {
      hands.update(f, [0, 0], true);
      steps.forEach((step, i) => {
        // Colour by colour, the mountain breathes.
        piece.move(step, Math.sin(f.c * 0.9 - i * 0.7) * 0.012, 0, i * 0.0 + Math.max(0, Math.sin(f.c * 1.1 - i * 0.8)) * 0.014 + (i >= 0 ? f.joy * 0.012 * (5 - i) : 0));
      });
      wait -= f.dt * (0.2 + f.awake);
      if (wait < 0 && hop >= 1) {
        wait = 2.2 + hash(f.t) * 3;
        goal = (hash(f.t + 1) - 0.5) * 0.36;
        from = level;
        level = Math.max(0, Math.min(1, level + (hash(f.t + 2) > 0.5 ? 1 : -1)));
        if (level !== from) hop = 0;
      }
      if (f.joy > 0.7 && hop >= 1) { from = level; hop = 0; }
      hop = Math.min(1, hop + f.dt * 1.8);
      const d = goal - x;
      const going = Math.abs(d) > 0.006 && f.awake > 0.3;
      if (going) { x += Math.sign(d) * Math.min(Math.abs(d), f.dt * 0.11); face += (Math.sign(d) - face) * Math.min(1, f.dt * 8); }
      const y = mix(top(from), top(level), smooth(hop)) + Math.sin(hop * Math.PI) * 0.09;
      const rest = going ? 0 : 1 - f.awake;
      alpaca.visible = true;
      alpaca.position.set(x, y + 0.09 * (1 - rest * 0.55) + Math.abs(Math.sin(f.t * 8)) * 0.006 * (going ? 1 : 0), 0.065 + level * 0.014);
      alpaca.scale.set(1.2 * (Math.abs(face) < 0.25 ? 0.25 * Math.sign(face || 1) : face), 1.2, 1.2);
      legs.forEach((leg, i) => { leg.rotation.z = going ? Math.sin(f.t * 9 + (i === 1 || i === 2 ? Math.PI : 0)) * 0.5 : rest * (i > 1 ? 1.4 : -1.4); });
      look.live(f, 6, f.awake);
      // It chews, round and round.
      look.head.position.x = Math.sin(f.t * 5) * 0.05 * f.awake;
      look.group.position.y = 0.148 - rest * 0.02;
    };
  },

  /* Picnic linen: what was embroidered on it has come up, and there is a bee. */
  "s33v4-orbital-linen": piece => {
    const hands = new Hands(piece, 16, 0.4);
    const front = piece.part("front");
    const toggle = piece.part("toggle");
    const fly = insect("bee");
    const bee = piece.bring(front, group(fly.group));
    const N = 9;
    const STITCH = [[-0.26, 0.11], [0, -0.21], [0.26, 0.11]] as const;
    const spot = (u: number): [number, number] => u < 0.5 ? [mix(STITCH[0][0], STITCH[1][0], u * 2), mix(STITCH[0][1], STITCH[1][1], u * 2)] : [mix(STITCH[1][0], STITCH[2][0], u * 2 - 1), mix(STITCH[1][1], STITCH[2][1], u * 2 - 1)];
    const petalShape = shapes.sphere(0.019, 10, 8);
    const petals = [0xf28bb0, 0xffd25e, 0x8bb4f2].map(colour => new Motes(piece, front, (N / 3) * 5, petalShape, phys(colour, { roughness: 0.5, sheen: 0.4 })));
    const hearts = new Motes(piece, front, N, shapes.sphere(0.015, 10, 8), std(0xfff3c4, 0, 0.5));
    const stems = new Motes(piece, front, N, shapes.cylinder(0.003, 0.004, 1, 5), std(0x58a04a, 0, 0.6));
    const at = new THREE.Vector3();
    let target = 4;
    return f => {
      hands.update(f, [0, 0]);
      if (f.cloth) f.cloth.surge = 0;
      piece.turn(toggle, f.c * 0.9, 0, 0);
      petals.forEach(set => set.show()); hearts.show(); stems.show();
      const open = 3 + f.world.study * 6 + f.awake;
      for (let i = 0; i < N; i += 1) {
        const n = (i * 4 + 4) % N;
        const on = smooth(clamp01(open - n + f.joy * 3)) * (0.85 + 0.15 * Math.sin(f.t * 1.4 + i));
        const [x, y] = spot((i + 0.5) / N);
        const sway = Math.sin(f.t * 1.6 + i * 0.9) * 0.014 + f.joy * Math.sin(f.t * 13 + i) * 0.012;
        const h = 0.062 * on;
        stems.set(i, x + sway / 2, y + h / 2, 0.05, on > 0.02 ? 1 : 0, 0, 0, -sway / 0.05 * 0.5, h, 1);
        hearts.set(i, x + sway, y + h, 0.062, on);
        for (let j = 0; j < 5; j += 1) {
          const a = (j / 5) * TAU + f.c * 0.15;
          petals[i % 3].set(Math.floor(i / 3) * 5 + j, x + sway + Math.cos(a) * 0.025 * on, y + h + Math.sin(a) * 0.025 * on, 0.056, on, 0, 0, a, on * 0.72, on * 0.45);
        }
      }
      // From flower to flower.
      const k = (f.c * 0.28) % 1;
      const i = Math.floor(f.c * 0.28);
      target = (i * 4 + 2) % N;
      const [ax, ay] = spot((((i - 1) * 4 + 2 + N * 4) % N + 0.5) / N), [bx, by] = spot((target + 0.5) / N);
      const e = smooth(clamp01(k * 1.9));
      at.set(mix(ax, bx, e), mix(ay, by, e) + 0.075 + bump(e) * 0.14 + Math.sin(f.t * 8) * 0.006, 0.09 + bump(e) * 0.08);
      bee.visible = true;
      bee.position.copy(at);
      bee.rotation.set(0.3, bx > ax ? 0.4 : Math.PI - 0.4, 0);
      bee.scale.setScalar(0.15);
      fly.fly(f, e < 1 ? 1 : 0.35);
    };
  },

  /* One of its folds is a crane. It goes for a turn round the garden and folds itself in again. */
  "s33v4-orbital-pleated-paper": piece => {
    const hands = new Hands(piece, 17, 0);
    const folds = piece.all("fold");
    const front = piece.part("front");
    const paper = (colour: number) => phys(colour, { roughness: 0.6, side: THREE.DoubleSide, flatShading: true });
    const tri = (points: number[], material: THREE.Material) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
      geometry.computeVertexNormals();
      return mesh(geometry, material);
    };
    const white = paper(0xffffff), sky = paper(0x7fcdf5);
    // Head toward +Z, as the birds are.
    const body = tri([0, 0, 0.09, 0.035, 0.02, 0, 0, -0.05, 0, 0, 0, 0.09, -0.035, 0.02, 0, 0, -0.05, 0, 0, 0, -0.09, 0.035, 0.02, 0, 0, -0.05, 0, 0, 0, -0.09, -0.035, 0.02, 0, 0, -0.05, 0], white);
    const neck = tri([0.012, -0.005, 0.06, -0.012, -0.005, 0.06, 0, 0.13, 0.125, 0, 0.13, 0.125, 0, 0.12, 0.11, 0, 0.1, 0.17], white);
    const tail = tri([0.014, -0.005, -0.06, -0.014, -0.005, -0.06, 0, 0.14, -0.15], sky);
    const wings = [-1, 1].map(side => {
      const w = group(tri([0, 0, 0.055, 0, 0, -0.055, side * 0.2, 0.0, -0.02, 0, 0, 0.055, side * 0.2, 0, -0.02, side * 0.11, 0.004, 0.045], side < 0 ? sky : white));
      w.position.set(side * 0.02, 0.02, 0);
      return w;
    });
    const crane = piece.bring(front, group(body, neck, tail, ...wings));
    const fan = new Spring(0, 1.2, 0.5);
    return f => {
      hands.update(f, [0, 0], true);
      const k = fan.to(f.joy > 0.15 ? 1 : 0.25 * f.awake, f.dt);
      folds.forEach((fold, i) => {
        const side = i - 3;
        const wave = Math.sin(f.c * 2 - i * 0.75) * (0.12 + f.awake * 0.16);
        piece.turn(fold, -Math.abs(side) * 0.02 * k, (i % 2 ? 1 : -1) * wave, side * 0.17 * k);
        piece.move(fold, side * 0.02 * k, -Math.abs(side) * 0.008 * k + Math.max(0, wave) * 0.03, 0);
      });
      const go = f.act(2, 9.5, 6.4);
      const on = go >= 0 ? hold(go, 0.1) : 0;
      crane.visible = on > 0.02;
      const a = go * TAU * 1.5 - 1.2;
      const r = 0.1 + bump(clamp01(go)) * 0.16;
      if (go >= 0) flyTo(crane, Math.cos(a) * r, 0.16 + bump(clamp01(go)) * 0.1 + Math.sin(f.t * 2) * 0.02, 0.16 + Math.sin(a) * r * 0.6, f.dt);
      crane.scale.setScalar(on);
      crane.rotation.z = Math.sin(a) * 0.2;
      wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.25 + Math.sin(f.t * 8) * 0.55); });
    };
  },
};
