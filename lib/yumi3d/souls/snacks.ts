import * as THREE from "three";

import { brass, glaze, mesh, phys, std } from "../outfitKit";
import { MiniEye } from "./creatures";
import { Glow, Motes, Ripple } from "./props";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU, wander, type Piece, type SoulBuilder, type SoulFrame } from "./soul";

/* =========================================================
   點心睡醒了 · the snacks have woken up (Chi, 2026-12-10)

   Twenty-three things to eat, each with a temper. Most have one eye, as
   Yumi does: a curved line while it naps, open and following the reader's
   pointer once it is up. What each does is what it is made of: a croissant
   stretches its layers one by one, a canelé rings itself, a baguette looks
   out of its paper.
   ========================================================= */

/** Breathing in its sleep, bouncing while up, a hop when touched. */
function bread(piece: Piece, part: THREE.Object3D, f: SoulFrame, hop: Spring, fat = 0.03) {
  const breath = Math.sin(f.t * mix(1.5, 3, f.awake)) * mix(fat, fat * 0.6, f.awake);
  const up = hop.to(f.joy > 0.55 ? 1 : 0, f.dt);
  piece.size(part, 1 + breath * 0.6 - up * 0.08, 1 + breath + up * 0.12, 1 + breath * 0.6 - up * 0.05);
  return up;
}

/** The croissant's middle line, so its layers can swell about it. */
const croissantLine = (x: number) => 0.12 - 2.15 * x * x;

export const SNACK_SOULS: Record<string, SoulBuilder> = {
  /* A pineapple cake that nods off, and sits up when you look at it. */
  "pineapple-cake": piece => {
    const cake = piece.part("cake");
    const eye = new MiniEye(piece, cake, [0, -0.085, 0.118], [0, 0, 1], 0.07, 3, 0x7a4312);
    const hop = new Spring(0, 2.6, 0.3);
    const crumbs = new Motes(piece, cake, 7, new THREE.IcosahedronGeometry(0.016, 0), std(0xd59a49, 0, 0.7));
    return f => {
      const up = bread(piece, cake, f, hop);
      const roll = f.act(1, 7, 1.5);
      const tip = hold(roll, 0.3) * Math.sin(roll * TAU * 2) * 0.22 * f.awake;
      // It nods, further and further, then catches itself.
      const nod = (1 - f.awake) * (0.1 + 0.09 * Math.abs(Math.sin(f.t * 0.7)) ** 3);
      piece.move(cake, 0, up * 0.05 + bump(roll) * 0.03 * f.awake, 0);
      piece.turn(cake, nod, f.joy * Math.sin(f.t * 22) * 0.06, tip - nod * 0.8);
      eye.update(f.awake, f);
      crumbs.show(f.joy > 0.02);
      for (let i = 0; i < 7; i += 1) {
        const k = 1 - f.joy;
        crumbs.set(i, (hash(i) - 0.5) * 0.4 * (1 + k), -0.2 - k * k * 0.5 + k * 0.12, (hash(i + 9) - 0.3) * 0.2, f.joy > 0.05 ? 1 - k * 0.6 : 0, k * 5, i, 0);
      }
    };
  },

  /* Three fruit that jostle for room on one stick; the sugar cracks with a spark. */
  "s33-haw-skewer": piece => {
    const fruit = piece.all("fruit");
    const eyes = fruit.map((one, i) => new MiniEye(piece, one, [0, 0.01, 0.112], [0, 0, 1], 0.046, i * 2 + 1, 0x4d0f0a));
    const springs = fruit.map((_, i) => new Spring(0, 3.2 - i * 0.3, 0.22));
    const shards = new Motes(piece, piece.roots[0].getObjectByName("fruit1")!, 8, new THREE.TetrahedronGeometry(0.022, 0),
      phys(0xffd9c9, { roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.75 }));
    const spark = new Glow(piece, fruit[1], 0xffd8b0, 0.5, [0, 0, 0.1]);
    return f => {
      // One pushes, and the push goes down the stick and back up.
      const who = Math.floor(f.c / 2.3) % 3;
      const beat = (f.c / 2.3) % 1;
      const push = bump(clamp01(beat * 3)) * f.awake;
      fruit.forEach((one, i) => {
        const x = springs[i].to((i === who ? push * 0.05 : -push * 0.016 * Math.sign(i - who || 1)) + f.joy * Math.sin(f.t * 26 + i * 2) * 0.02, f.dt);
        piece.move(one, x * 0.3, x, 0);
        piece.turn(one, 0, Math.sin(f.c * 0.9 + i * 1.8) * 0.5 * f.awake, x * 1.6);
        piece.size(one, 1 - x * 0.7, 1 + x, 1 - x * 0.7);
        eyes[i].update(clamp01(f.awake * 1.4 - i * 0.18), f);
      });
      const crack = 1 - f.joy;
      shards.show(f.joy > 0.02);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        shards.set(i, Math.cos(a) * (0.12 + crack * 0.2), Math.sin(a) * (0.12 + crack * 0.16) - crack * crack * 0.3, 0.08 + crack * 0.08, f.joy, i + crack * 6, crack * 5, i);
      }
      spark.set(f.joy * f.joy * (0.3 + f.night * 0.4), 0.4 + crack * 0.6);
    };
  },

  /* A bagel that rolls over in bed, and hums through its hole. */
  bagel: piece => {
    const ring = piece.part("bagel");
    const eye = new MiniEye(piece, ring, [0, 0.214, 0.11], [0, 0.12, 1], 0.055, 5);
    const hop = new Spring(0, 2.4, 0.28);
    const hum = [0, 1].map(() => new Ripple(piece, ring, 0xffe6bf, 0.05, 0.19, [0, 0, 0.06]));
    return f => {
      const up = bread(piece, ring, f, hop, 0.025);
      const roll = f.act(1, 9, 2.4);
      const turned = smooth(clamp01(roll * 1.25)) * TAU * (roll < 0 ? 0 : 1);
      piece.turn(ring, Math.sin(f.c * 0.7) * 0.06, Math.sin(f.c * 0.9) * 0.22 * f.awake, Math.sin(f.t * 0.8) * 0.06 - turned);
      piece.move(ring, 0, up * 0.04 + bump(roll) * 0.04, 0);
      eye.update(f.awake, f);
      hum.forEach((one, i) => one.set(f.awake > 0.5 ? (f.c * 0.5 + i * 0.5) % 1 : -1, 0.5 * f.awake));
    };
  },

  /* A pretzel doing yoga: the knot opens, holds the pose and folds again. */
  pretzel: piece => {
    const dough = piece.part("dough");
    const eye = new MiniEye(piece, dough, [0.0, 0.085, 0.108], [0, 0.1, 1], 0.058, 8, 0x331405);
    const pose = new Spring(0, 1.1, 0.5);
    return f => {
      const stretch = f.act(1, 8, 4);
      const k = pose.to(hold(stretch, 0.3) * f.awake + f.joy * 0.5, f.dt);
      const breath = Math.sin(f.t * 1.6) * 0.02 * (1.4 - f.awake);
      piece.size(dough, 1 - k * 0.18 + breath, 1 + k * 0.24 + breath, 1 + k * 0.3);
      piece.turn(dough, k * 0.14, Math.sin(stretch * TAU) * 0.5 * f.awake * (stretch < 0 ? 0 : 1), wander(f.c, 2) * 0.08 + f.joy * Math.sin(f.t * 18) * 0.08);
      piece.move(dough, 0, k * 0.02, 0);
      eye.update(f.awake * (1 - 0.7 * hold(stretch, 0.3)), f);
    };
  },

  /* A croissant that stretches layer by layer, then curls up again. */
  croissant: piece => {
    const croissant = piece.part("croissant");
    const soft = piece.soft(croissant);
    const eye = new MiniEye(piece, croissant, [0, 0.135, 0.155], [0, 0.25, 1], 0.058, 2, 0x5b300c);
    const hop = new Spring(0, 2.5, 0.28);
    const curl = new Spring(0, 1.2, 0.5);
    return f => {
      const up = hop.to(f.joy > 0.5 ? 1 : 0, f.dt);
      const long = f.act(1, 8, 3.4);
      const reach = hold(long, 0.35) * f.awake;
      const tuck = curl.to(mix(0.75, 0.42, f.awake) - reach * 0.5 - up * 0.2, f.dt);
      const travelling = long >= 0 ? long * 1.5 - 0.25 : -1;
      soft.apply((out, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
          const along = x / 0.64 + 0.5;
          // The wave of a stretch runs from one horn to the other, fattening each layer as it passes.
          const wave = travelling < 0 ? 0 : Math.exp(-(((along - travelling) * 6) ** 2)) * f.awake;
          const breath = Math.sin(f.t * 1.5 + along * 2.4) * 0.028 * (1.3 - f.awake * 0.7);
          const fat = 1 + wave * 0.17 + breath;
          const mid = croissantLine(x);
          out[i * 3] = x * (1 + reach * 0.2 - tuck * 0.12);
          out[i * 3 + 1] = mid + (y - mid) * fat - tuck * 1.5 * x * x + reach * 0.3 * x * x;
          out[i * 3 + 2] = z * fat + tuck * 0.9 * x * x;
        }
      });
      piece.move(croissant, 0, up * 0.05, 0);
      piece.turn(croissant, (1 - f.awake) * 0.08, wander(f.c, 1) * 0.2 * f.awake, Math.sin(f.t * 0.9) * 0.04 - up * 0.16);
      eye.group.position.y = 0.135 + up * 0.02;
      eye.update(f.awake * (1 - reach * 0.75), f);
    };
  },

  /* A baguette that looks out of its paper, sees someone, and ducks. */
  baguette: piece => {
    const bread_ = piece.part("bread");
    const eye = new MiniEye(piece, bread_, [0, 0.32, 0.072], [0, 0.1, 1], 0.047, 6);
    const peek = new Spring(0, 1.5, 0.42);
    return f => {
      const look = f.act(1, 6.5, 3.2);
      const out = hold(look, 0.2) * f.awake;
      const k = peek.to(mix(-0.2, 0.02, f.awake) + out * 0.17 - f.joy * 0.24, f.dt);
      piece.move(bread_, 0, k, 0);
      // It turns to see both ways before it decides.
      piece.turn(bread_, 0, Math.sin(clamp01(look) * TAU) * 0.9 * out + wander(f.c, 4) * 0.2 * f.awake, f.joy * Math.sin(f.t * 24) * 0.03);
      eye.update(clamp01(f.awake * 1.2) * (1 - f.joy * 0.6), f);
    };
  },

  /* Three macarons hopping in turn; the top one is always last to settle. */
  macarons: piece => {
    const all = piece.all("macaron");
    const eyes = all.map((one, i) => new MiniEye(piece, one, [0, 0.052, 0.117], [0, 0.35, 1], 0.036, i + 4, 0x5a2b3c));
    const springs = all.map((_, i) => new Spring(0, 2.2 + i * 0.4, 0.2 + i * 0.06));
    return f => {
      all.forEach((one, i) => {
        // From the bottom up, like a wave in a crowd.
        const turn = (f.c * 0.55 - (2 - i) * 0.16) % 1;
        const jump = bump(clamp01(turn * 2.6)) * f.awake;
        const s = springs[i].to(jump + f.joy * 0.9, f.dt);
        const high = Math.max(0, s) * (0.065 + (2 - i) * 0.016);
        const squash = Math.min(0.16, Math.max(-0.16, springs[i].v * 0.02));
        piece.move(one, i === 0 ? Math.sin(f.c * 3.1) * 0.012 * f.awake : 0, high, 0);
        piece.size(one, 1 - squash * 0.6, 1 + squash + Math.sin(f.t * 1.7 + i) * 0.02, 1 - squash * 0.6);
        piece.turn(one, -high * 0.8, Math.sin(f.c * 0.8 + i * 2) * 0.4 * f.awake, (i === 0 ? Math.sin(f.t * 2.2) * 0.09 : 0) * (0.4 + f.awake));
        eyes[i].update(clamp01(f.awake * 1.5 - (2 - i) * 0.25), f);
      });
    };
  },

  /* A cannolo whose cream looks out of one end, then the other. */
  "s33-cannoli": piece => {
    const roll = piece.part("roll");
    const puffs = piece.all("puff");
    const eyes = [-1, 1].map((end, i) => new MiniEye(piece, roll, [0, 0.02, end * 0.325], [0, 0, end], 0.05, i + 2, 0x7a6a4c));
    const ends = [new Spring(0, 1.7, 0.35), new Spring(0, 1.7, 0.35)];
    const hop = new Spring(0, 2.4, 0.28);
    return f => {
      const up = hop.to(f.joy > 0.5 ? 1 : 0, f.dt);
      const side = Math.floor(f.c / 3.4) % 2;
      const out = bump(clamp01(((f.c / 3.4) % 1) * 1.3)) * f.awake;
      ends.forEach((end, i) => end.to((i === side ? out : -out * 0.4) + f.joy * 0.5, f.dt));
      puffs.forEach((puff, i) => {
        const which = i < 7 ? 0 : 1;
        const s = ends[which].x;
        piece.move(puff, 0, 0, (which ? 1 : -1) * s * 0.05);
        piece.size(puff, 1 + s * 0.22 + Math.sin(f.t * 2 + i) * 0.03);
      });
      eyes.forEach((eye, i) => {
        eye.group.position.z = (i ? 1 : -1) * (0.325 + ends[i].x * 0.055);
        eye.update(clamp01(f.awake * 0.3 + (i === side ? out : 0) + f.joy), f);
      });
      piece.turn(roll, 0, Math.sin(f.c * 0.46 * TAU / 3.4) * 0.55 * f.awake, Math.sin(f.c * 1.7) * 0.05 + up * 0.1);
      piece.move(roll, 0, up * 0.03, 0);
    };
  },

  /* Churros that take turns to dip, and shake the sugar off. */
  churros: piece => {
    const sticks = piece.all("churro");
    const chocolate = piece.part("chocolate");
    const eyes = sticks.map((stick, i) => new MiniEye(piece, stick, [[-0.026, -0.25, 0.052], [0.094, -0.23, 0.052], [0.212, -0.25, 0.052]][i] as [number, number, number], [0, 0, 1], 0.034, i + 7, 0x4a2408));
    const springs = sticks.map(() => new Spring(0, 2, 0.3));
    const splash = new Motes(piece, chocolate.parent!, 8, new THREE.SphereGeometry(0.014, 8, 6), glaze(0x2e140a, 0.1));
    const rings = new Ripple(piece, chocolate.parent!, 0xb98565, 0.02, 0.13, [0.02, -0.555, 0], true);
    return f => {
      const who = Math.floor(f.c / 1.9) % 3;
      const beat = (f.c / 1.9) % 1;
      sticks.forEach((stick, i) => {
        // Up out of the cup, then down into it.
        const want = i === who ? Math.sin(clamp01(beat * 1.2) * TAU) * 0.8 * f.awake : 0;
        const y = springs[i].to(want + f.joy * Math.sin(f.t * 20 + i * 2), f.dt);
        piece.move(stick, f.joy * Math.sin(f.t * 31 + i) * 0.012, y * 0.075 + Math.sin(f.t * 1.4 + i) * 0.005, 0);
        piece.turn(stick, 0, 0, Math.sin(f.c * 1.3 + i * 2) * 0.035 * f.awake);
        eyes[i].update(clamp01(f.awake * 1.4 - i * 0.15), f);
      });
      const k = beat > 0.55 ? (beat - 0.55) / 0.45 : -1;
      rings.set(f.awake > 0.4 ? k : -1, 0.5);
      splash.show(f.awake > 0.4 && k >= 0);
      for (let i = 0; i < 8; i += 1) {
        const a = hash(i + who) * TAU;
        const r = 0.05 + k * 0.12;
        splash.set(i, 0.02 + Math.cos(a) * r, -0.56 + k * 0.26 * (0.6 + hash(i)) - k * k * 0.34, Math.sin(a) * r, k < 0.95 ? 1 - k * 0.5 : 0);
      }
      piece.turn(chocolate, 0, 0, f.c * 0.4);
    };
  },

  /* Olives that roll round the dish; the stuffed ones look about with the pimento. */
  "olive-tapas": piece => {
    const olives = piece.all("olive");
    const pick = piece.part("pick");
    // Each turns about its own middle.
    const spots: Array<[number, number, number]> = [[0, 0.11, 0], [0.11, 0.07, 0.04], [-0.1, 0.07, 0.06], [0.05, 0.07, -0.11], [-0.07, 0.07, -0.1], [0.14, 0.07, -0.07], [-0.14, 0.07, -0.03]];
    const turns = olives.map((olive, i) => piece.pivot([olive], spots[i]));
    const hop = olives.map((_, i) => new Spring(0, 2.4 + hash(i), 0.25));
    return f => {
      const round = f.c * 0.5;
      turns.forEach((turn, i) => {
        const jump = hop[i].to(f.joy > 0.4 ? 1 : bump(clamp01(((f.c * 0.35 + hash(i)) % 1) * 4)) * 0.5 * f.awake, f.dt);
        if (i === 0) piece.move(turn, 0, jump * 0.05, 0);
        else {
          // Round the dish, pushing each other along.
          const a = Math.sin(round + i * 0.2) * 0.34 * (0.3 + f.awake);
          const [x, , z] = spots[i];
          piece.move(turn, x * Math.cos(a) - z * Math.sin(a) - x, jump * 0.06, x * Math.sin(a) + z * Math.cos(a) - z);
        }
        const seen = i % 3 === 0;
        piece.turn(turn, seen ? wander(f.c * 1.4, i) * 0.5 : f.c * 0.2, seen ? -1.1 + wander(f.c * 1.1, i + 3) * 1.1 * f.awake : Math.sin(round + i) * 1.6, 0);
      });
      piece.turn(pick, Math.sin(f.c * 1.9) * 0.1 * f.awake, 0, Math.sin(f.t * 1.3) * 0.06 + f.joy * Math.sin(f.t * 25) * 0.12);
    };
  },

  /* Turrón: the almonds look out of the nougat one after another. */
  "s33-turron": piece => {
    const nougat = piece.part("nougat");
    const nuts = piece.all("nut");
    const body = piece.pivot([nougat], [0, -0.59, 0]);
    const eye = new MiniEye(piece, nougat, [-0.02, -0.425, 0.122], [0, 0, 1], 0.05, 9, 0x6e5330);
    const hop = new Spring(0, 2.2, 0.26);
    return f => {
      const up = hop.to(f.joy > 0.5 ? 1 : 0, f.dt);
      const pull = hold(f.act(1, 7, 2.6), 0.4) * f.awake;
      const soft = Math.sin(f.t * 1.4) * 0.02;
      piece.size(body, 1 - pull * 0.08 - up * 0.08, 1 + pull * 0.16 + up * 0.14 + soft, 1 - soft);
      piece.turn(body, 0, 0, Math.sin(f.c * 1.5) * 0.05 * f.awake);
      nuts.forEach((nut, i) => {
        const k = bump(clamp01(((f.c * 0.42 - i * 0.17) % 1) * 2.4)) * f.awake + f.joy * 0.8;
        piece.move(nut, 0, 0, (i < 3 ? 1 : -1) * k * 0.045);
        piece.turn(nut, 0, 0, k * 1.4);
      });
      eye.update(f.awake, f);
    };
  },

  /* A madeleine is a shell, so it opens its ribs and breathes like one. */
  "s33v3-madeleine": piece => {
    const food = piece.part("food");
    const shell = piece.part("shell");
    const ribs = piece.all("rib");
    const eye = new MiniEye(piece, food, [0, 0.085, 0.085], [0, 0.2, 1], 0.045, 3, 0x7d5a22);
    const open = new Spring(0, 1.3, 0.4);
    const hop = new Spring(0, 2.5, 0.28);
    return f => {
      const k = open.to((Math.sin(f.t * 1.5) * 0.5 + 0.5) * mix(0.35, 1, f.awake) + f.joy * 0.7, f.dt);
      const up = hop.to(f.joy > 0.5 ? 1 : 0, f.dt);
      piece.size(shell, 1 + k * 0.12, 1 + k * 0.03, 1 + k * 0.08);
      ribs.forEach((rib, i) => { piece.turn(rib, 0, 0, -(i - 2) * k * 0.16); piece.move(rib, 0, 0, k * 0.012); });
      piece.move(food, 0, up * 0.04, 0);
      piece.turn(food, 0, wander(f.c, 5) * 0.45 * f.awake, Math.sin(f.c * 1.2) * 0.06);
      eye.update(f.awake, f);
    };
  },

  /* A panettone proving again: the dome rises, and raisins change places. */
  "s33v3-panettone": piece => {
    const dome = piece.part("dome");
    const raisins = piece.all("raisin");
    const eye = new MiniEye(piece, dome, [0, 0.015, 0.168], [0, 0, 1], 0.05, 6, 0x4f2a12);
    const rise = new Spring(0, 1.1, 0.36);
    return f => {
      const k = rise.to((Math.sin(f.t * 1.2) * 0.5 + 0.5) * mix(0.4, 0.8, f.awake) + f.joy, f.dt);
      piece.size(dome, 1, 1 + k * 0.16, 1);
      raisins.forEach((raisin, i) => {
        const at = f.c * 0.4 + i * 0.37;
        const hopping = bump(clamp01((at % 1) * 3.2)) * f.awake;
        const { p } = piece.rest(raisin);
        const out = hopping * 0.12;
        piece.move(raisin, p.x * (out + k * 0.05), k * 0.02 + hopping * 0.04, p.z * (out + k * 0.05));
        piece.size(raisin, 1 + hopping * 0.4);
      });
      eye.update(f.awake, f);
    };
  },

  /* A pintxo with an olive for a head and a pepper that pokes out like a tongue. */
  "s33v3-pintxo": piece => {
    const food = piece.part("food");
    const olive = piece.part("olive");
    const pepper = piece.part("pepper");
    const eye = new MiniEye(piece, olive, [0, 0.006, 0.058], [0, 0, 1], 0.033, 4, 0x1f2410);
    const hop = new Spring(0, 2.6, 0.26);
    return f => {
      const up = hop.to(f.joy > 0.5 ? 1 : 0, f.dt);
      const nod = Math.sin(f.c * 2.1) * 0.5 * f.awake;
      piece.move(olive, 0, 0.012 + Math.abs(nod) * 0.02 + up * 0.07, 0);
      piece.turn(olive, (1 - f.awake) * 0.35, nod, Math.sin(f.c * 1.3) * 0.1);
      const lick = hold(f.act(1, 5, 1.4), 0.3) * f.awake;
      piece.size(pepper, 1 + lick * 0.22, 1 + Math.sin(f.c * 5) * 0.16 * f.awake, 1 + lick * 0.8);
      piece.move(pepper, 0, -lick * 0.02, lick * 0.03);
      piece.turn(pepper, lick * 0.35, 0, Math.sin(f.c * 2.6) * 0.09 * f.awake);
      piece.turn(food, 0, wander(f.c, 2) * 0.3, f.joy * Math.sin(f.t * 22) * 0.05);
      eye.update(f.awake, f);
    };
  },

  /* A pretzel far from any kitchen: its salt leaves it and goes into orbit. */
  "s33v4-orbital-pretzel": piece => {
    const dough = piece.part("dough");
    const salt = piece.all("salt");
    const eye = new MiniEye(piece, dough, [0, 0.085, 0.04], [0, 0.1, 1], 0.033, 5, 0x3d1c04);
    const orbit = new Spring(0, 0.7, 0.8);
    return f => {
      const k = clamp01(orbit.to(f.awake > 0.45 ? 1 : 0, f.dt));
      salt.forEach((grain, i) => {
        const { p } = piece.rest(grain);
        const a = f.c * 0.9 + (i / salt.length) * TAU;
        const r = 0.23 + (i % 2) * 0.03;
        piece.move(grain, (Math.cos(a) * r - p.x) * k, (Math.sin(a) * r * 0.42 - p.y) * k, (Math.sin(a) * r * 0.9 - p.z) * k);
        piece.turn(grain, f.c * 2 * k, f.c * 1.3 * k, 0);
        piece.size(grain, 1 - k * 0.45 + f.joy * 0.5);
      });
      piece.turn(dough, Math.sin(f.c * 0.8) * 0.12, Math.sin(f.c * 0.5) * 0.35 * f.awake, f.joy * Math.sin(f.t * 16) * 0.1);
      piece.size(dough, 1 + Math.sin(f.t * 1.5) * 0.025);
      eye.update(f.awake, f);
    };
  },

  /* Three berries in a third of the gravity: slow high bounces, never together. */
  "s33v4-space-mars-ration": piece => {
    const berries = piece.all("berry");
    const eyes = berries.map((berry, i) => new MiniEye(piece, berry, [0, 0.004, 0.046], [0, 0, 1], 0.027, i + 1, 0x3c0510));
    const dust = new Motes(piece, berries[0].parent!, 9, new THREE.SphereGeometry(0.009, 6, 5), std(0xd8704a, 0, 0.9));
    const high = [0.085, 0.06, 0.1];
    return f => {
      dust.show(f.awake > 0.2);
      berries.forEach((berry, i) => {
        const every = Math.sqrt(high[i]) * 5.4;
        const at = ((f.c + i * 0.7) % every) / every;
        const y = 4 * at * (1 - at) * high[i] * f.awake * (1 + f.joy * 0.5);
        const land = Math.max(0, 1 - Math.min(at, 1 - at) * 9) * f.awake;
        piece.move(berry, 0, y, 0);
        piece.size(berry, 1 + land * 0.14, 1 - land * 0.24 + Math.sin(f.t * 1.6 + i) * 0.02, 1 + land * 0.14);
        piece.turn(berry, 0, wander(f.c, i) * 0.5, Math.sin(f.c + i * 2) * 0.2 * f.awake);
        eyes[i].update(clamp01(f.awake * 1.3 - i * 0.1), f);
        for (let d = 0; d < 3; d += 1) {
          const a = hash(i * 3 + d) * TAU;
          dust.set(i * 3 + d, (i - 1) * 0.09 + Math.cos(a) * at * 0.1, 0.004 + bump(at) * 0.03, Math.sin(a) * at * 0.1, at < 0.6 ? f.awake * (1 - at / 0.6) : 0);
        }
      });
    };
  },

  /* A gilded crescent: a small star sleeps in its curve, and gets up to play. */
  "s33-crescent-pastry": piece => {
    const crescent = piece.part("crescent");
    const star = mesh(new THREE.OctahedronGeometry(0.05, 0), std(0xffe9a8, 0.4, 0.2, { emissive: 0xffd56a, emissiveIntensity: 0.5 }));
    star.scale.set(0.8, 1.2, 0.5);
    piece.bring(crescent, star);
    const glow = new Glow(piece, crescent, 0xffdf9a, 0.42);
    const y = new Spring(0, 1.5, 0.3);
    return f => {
      const rock = Math.sin(f.c * 1.5) * mix(0.07, 0.2, f.awake);
      piece.turn(crescent, 0, wander(f.c, 3) * 0.6 * f.awake, rock + f.joy * Math.sin(f.t * 14) * 0.14);
      const jump = bump(clamp01(((f.c * 0.45) % 1) * 1.8)) * f.awake;
      const h = y.to(jump * 0.11 + f.joy * 0.06, f.dt);
      star.visible = true;
      star.position.set(0.02 + rock * 0.2, -0.085 + h, 0.01);
      star.rotation.set(0, f.c * 1.4, f.c * 0.6 * f.awake);
      glow.sprite.position.copy(star.position);
      glow.set(mix(0.12, 0.4, f.awake) + f.joy * 0.4 + f.night * 0.2);
    };
  },

  /* Tapioca pearls with the hiccups; one always goes up the straw. */
  "tea-pearl-earrings": piece => {
    const pearls = piece.all("pearl");
    const cup = piece.part("pendant");
    const rider = piece.bring(cup, mesh(new THREE.SphereGeometry(0.023, 14, 10), glaze(0x493735, 0.15)));
    const pop = new Ripple(piece, cup, 0xfff0d8, 0.01, 0.09, [0.04, 0.3, 0]);
    return f => {
      pearls.forEach((pearl, i) => {
        const a = f.c * (1.1 + i * 0.13) + i * 1.7;
        const jump = bump(clamp01(((f.c * 0.6 + i * 0.25) % 1) * 2.6)) * f.awake;
        piece.move(pearl, Math.sin(a) * 0.012 * f.awake, jump * 0.05 + f.joy * Math.abs(Math.sin(f.t * 16 + i)) * 0.03, 0);
      });
      const at = f.act(1, 4.6, 1.5);
      rider.visible = at >= 0 && f.awake > 0.3;
      rider.position.set(0.04, 0.05 + clamp01(at) * 0.26, 0.012);
      rider.scale.setScalar(1 - bump(at) * 0.2);
      pop.set(at > 0.82 ? (at - 0.82) / 0.18 : -1, 0.6 * f.awake);
      piece.turn(cup, 0, 0, Math.sin(f.c * 1.6) * 0.07 * f.awake);
    };
  },

  /* A bagel whose seeds keep running round it, and race when touched. */
  "bagel-orbit-earrings": piece => {
    const seeds = piece.part("seeds");
    const body = piece.part("pendant");
    const eye = new MiniEye(piece, body, [0, 0.13, 0.054], [0, 0.1, 1], 0.036, 2);
    let run = 0;
    return f => {
      run += f.dt * (0.15 + f.awake * 0.7 + f.joy * 6);
      piece.turn(seeds, 0, 0, -run);
      seeds.children.forEach((seed, i) => {
        piece.move(seed, 0, 0, Math.abs(Math.sin(run * 4 + i * 1.4)) * 0.018 * f.awake);
      });
      piece.turn(body, 0, Math.sin(f.c * 0.9) * 0.5 * f.awake, 0);
      piece.size(body, 1 + Math.sin(f.t * 1.6) * 0.02);
      eye.update(f.awake, f);
    };
  },

  /* A macaron that talks: it opens, chews something over, and shuts. */
  "macaron-drop-earrings": piece => {
    const upper = piece.part("upper");
    const lower = piece.part("lower");
    const body = piece.part("pendant");
    const jaw = piece.pivot([upper], [0, 0.02, -0.12]);
    const eyes = [-1, 1].map((side, i) => new MiniEye(piece, upper, [side * 0.052, 0.088, 0.118], [side * 0.3, 0.5, 1], 0.034, i + 1, 0x5c2b40));
    for (const eye of eyes) eye.group.scale.set(0.034, 0.034 / 0.4, 0.034);
    const mouth = new Spring(0, 3, 0.4);
    return f => {
      const talking = hold(f.act(1, 5.5, 2.4), 0.15) * f.awake;
      const wide = mouth.to(talking * (0.22 + 0.2 * Math.abs(Math.sin(f.c * 7.5) * Math.sin(f.c * 3.1))) + f.joy * 0.45, f.dt);
      piece.turn(jaw, -Math.max(0, wide), 0, 0);
      piece.move(lower, 0, -Math.max(0, wide) * 0.03, 0);
      piece.turn(body, 0, wander(f.c, 2) * 0.35 * f.awake, Math.sin(f.c * 1.1) * 0.06);
      eyes.forEach(eye => {
        eye.update(f.awake, f);
        eye.group.scale.set(0.034, 0.034 / 0.4, 0.034);
      });
    };
  },

  /* Gelato that melts when it is bored: it leans, drips, and pulls itself together. */
  "gelato-drop-earrings": piece => {
    const scoop = piece.part("scoop");
    const body = piece.part("pendant");
    const soft = piece.soft(scoop);
    const eye = new MiniEye(piece, scoop, [0, 0.02, 0.107], [0, 0.1, 1], 0.045, 3, 0x46572e);
    const drop = piece.bring(body, mesh(new THREE.SphereGeometry(0.02, 12, 10), glaze(0xa6bd7c, 0.12)));
    const wobble = new Spring(0, 2.2, 0.16);
    return f => {
      const melt = mix(0.55, 0, f.awake);
      const sway = wobble.to(f.joy > 0.4 ? 1 : Math.sin(f.c * 1.3) * 0.25 * f.awake, f.dt);
      soft.apply((out, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
          const h = clamp01((y + 0.115) / 0.23);
          const sag = melt * (1 - h) * (1 - h);
          const ring = 1 + sag * 0.22 + Math.sin(f.t * 1.5 + h * 4) * 0.012;
          out[i * 3] = x * ring + sway * h * h * 0.06;
          out[i * 3 + 1] = y - melt * h * 0.05 - sag * 0.03 * (1 + Math.sin(Math.atan2(z, x) * 4));
          out[i * 3 + 2] = z * ring;
        }
      });
      eye.group.position.set(sway * 0.02, 0.02 - melt * 0.02, 0.107);
      eye.update(f.awake * 0.85 + 0.15 * f.joy, f);
      const fall = ((f.c * 0.28) % 1);
      const falling = fall > 0.6 ? (fall - 0.6) / 0.4 : 0;
      drop.visible = true;
      const round = smooth(fall / 0.6);
      drop.position.set(0.06, -0.02 - round * 0.06 - falling * falling * 0.5, 0.085 - round * 0.03);
      drop.scale.set(1, 1 + bump(fall) * 0.5, 1).multiplyScalar(falling > 0.9 ? 0.001 : mix(0.4, 1, round));
    };
  },

  /* A churro with a hula hoop's sense of rhythm. */
  "churro-loop-earrings": piece => {
    const body = piece.part("pendant");
    const seeds = piece.part("seeds");
    const eye = new MiniEye(piece, body, [0, 0.13, 0.036], [0, 0.1, 1], 0.032, 4, 0x4a2408);
    const sugar = new Motes(piece, body, 10, new THREE.BoxGeometry(0.011, 0.011, 0.011), std(0xfdf8ee, 0, 0.4));
    let turn = 0;
    return f => {
      turn += f.dt * (0.5 + f.awake * 2 + f.joy * 5);
      const tilt = mix(0.06, 0.34, f.awake);
      // A hoop on a waist: the tilt goes round, not the hoop.
      piece.turn(body, Math.sin(turn) * tilt, Math.cos(turn) * tilt, 0);
      piece.turn(seeds, 0, 0, turn * 0.3);
      eye.update(f.awake, f);
      sugar.show(f.awake > 0.15);
      for (let i = 0; i < 10; i += 1) {
        const k = (f.c * 0.5 + hash(i)) % 1;
        const a = hash(i + 4) * TAU;
        sugar.set(i, Math.cos(a) * 0.15, Math.sin(a) * 0.14 - k * k * 0.4, 0.05, f.awake * (1 - k), k * 4, k * 6, i);
      }
    };
  },

  /* A canelé cast as a bell, with a beat of its own. */
  "s33v3-canele-bell": piece => {
    const bell = piece.part("bell");
    const swing = piece.pivot([bell], [0, -0.1, 0]);
    const clapper = piece.bring(swing, mesh(new THREE.SphereGeometry(0.032, 14, 10), brass()));
    const rings = [0, 1, 2].map(() => new Ripple(piece, swing, 0xffe2a0, 0.12, 0.34, [0, -0.28, 0], true));
    const tongue = new Spring(0, 1.1, 0.12);
    const since = [9, 9, 9];
    let next = 0;
    let wasSide = 0;
    return f => {
      const a = Math.sin(f.c * 2.4) * (0.07 + f.awake * 0.2) + f.joy * Math.sin(f.t * 9) * 0.35;
      piece.turn(swing, a * 0.2, 0, a);
      const t = tongue.to(-a * 1.5, f.dt);
      clapper.visible = true;
      const held = Math.max(-0.085, Math.min(0.085, t * 0.2));
      clapper.position.set(held, -0.3, 0);
      // It strikes when the tongue reaches the wall.
      const side = Math.abs(held) >= 0.07 ? Math.sign(held) : 0;
      if (side && side !== wasSide) { since[next] = 0; next = (next + 1) % 3; }
      if (side) wasSide = side;
      rings.forEach((ring, i) => { since[i] += f.dt; ring.set(since[i] < 1.1 ? since[i] / 1.1 : -1, 0.6); });
    };
  },
};

