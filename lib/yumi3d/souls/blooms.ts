import * as THREE from "three";

import { glaze, group, mesh, phys, std } from "../outfitKit";
import { insect, MiniEye, Tendril, toward, Turning } from "./creatures";
import { Glow, grow, Motes, Puffs } from "./props";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU, wander, type SoulBuilder } from "./soul";

/* =========================================================
   花草和小生物現身 · it was alive all along (Chi, 2026-12-10)

   A bow of pasta is a butterfly, a fossil has someone in it, and flowers
   keep a flower's hours: open by day, shut at night and in the rain, and
   turned toward whoever is there. The butterfly visits the flowers she
   wears with it.
   ========================================================= */

/** Pieces a butterfly will land on. */
const FLOWERS = ["orchid-clip", "s33v3-orange-blossom", "plum-orbit-necklace", "lemon-brooch", "lavender-brooch"] as const;

/** Who a flower opens for. */
const VISITORS = ["s33v3-farfalle", "pal-hummingbird", "pal-caterpillar"] as const;

const spot = new THREE.Vector3();

/** How far a flower is open: shut at night, half shut in the rain, opening for a visitor or a finger. */
const opened = (f: Parameters<ReturnType<SoulBuilder>>[0]) =>
  clamp01(mix(1, 0.25, f.night) * (1 - f.world.rain * 0.55) * mix(0.72, 1, f.awake) + f.joy * 0.7 + f.world.study * 0.1);

export const BLOOM_SOULS: Record<string, SoulBuilder> = {
  /* Farfalle means butterflies. This one remembers. */
  "s33v3-farfalle": piece => {
    const bow = piece.part("bow");
    const wings = piece.soft(piece.part("wings"));
    const veins = piece.all("vein");
    const left = piece.pivot([veins[0], veins[1]], [0, 0, 0]);
    const right = piece.pivot([veins[2], veins[3]], [0, 0, 0]);
    const dark = std(0x5b3d12, 0.5, 0.35);
    const feelers = [-1, 1].map(side => {
      const one = new Tendril(dark, 0.1, t => 0.006 * (1 - t * 0.4), 8, 5);
      one.mesh.position.set(side * 0.014, 0.06, 0.03);
      one.mesh.rotation.x = 0.5;
      piece.bring(bow, one.mesh);
      return one;
    });
    const dust = new Motes(piece, bow.parent!, 10, new THREE.OctahedronGeometry(0.008, 0), std(0xffe6a0, 0.6, 0.2, { emissive: 0xffd27a, emissiveIntensity: 0.6 }));
    const air = new Spring(0, 0.8, 0.9);
    let flap = 0;
    let flown = 99;
    let cool = 6;
    return f => {
      // Out for a flight now and then, or at once when touched.
      cool -= f.dt * (0.4 + f.awake);
      if (f.joy > 0.6 && flown > 8) cool = 0;
      if (cool <= 0 && flown > 8) { flown = 0; cool = 9 + hash(Math.floor(f.t)) * 8; }
      flown += f.dt;
      const visiting = f.friendOf(FLOWERS);
      piece.size(bow, Math.max(0.001, 1 - f.away));
      const long = visiting ? 8 : 4.6;
      const k = flown / long;
      const up = air.to(k < 1 ? 1 : 0, f.dt);
      const settled = visiting && k > 0.3 && k < 0.72 ? smooth(Math.min((k - 0.3) / 0.08, (0.72 - k) / 0.08)) : 0;
      const speed = mix(1.1, 17, clamp01(up) * (1 - settled * 0.88)) + f.awake * 1.2;
      flap += f.dt * speed;
      const fold = Math.sin(flap) * mix(0.3, 0.85, clamp01(up)) + 0.3 * f.awake + 0.1;
      wings.apply((out, base) => {
        const c = Math.cos(fold), s = Math.sin(fold);
        for (let i = 0; i < wings.count; i += 1) {
          const x = base[i * 3], z = base[i * 3 + 2];
          const side = x < 0 ? -1 : 1;
          out[i * 3] = x * c - side * z * s * 0.4;
          out[i * 3 + 2] = z * c + Math.abs(x) * s;
        }
      });
      piece.turn(left, 0, fold, 0);
      piece.turn(right, 0, -fold, 0);
      if (k < 1) {
        // A loop out in front of her, or over to the flower and back.
        const a = smooth(k) * TAU;
        let x = -Math.sin(a) * 0.42 + Math.sin(a * 2) * 0.12;
        let y = 0.16 * (1 - Math.cos(a)) * 1.5 + Math.sin(flap * 0.5) * 0.02;
        let z = 0.3 * (1 - Math.cos(a));
        if (visiting) {
          const flower = f.friend(visiting);
          if (flower) {
            toward(flower, bow, spot);
            const { p } = piece.rest(bow);
            const there = smooth(clamp01(k / 0.32)) * (1 - smooth(clamp01((k - 0.7) / 0.3)));
            const arc = Math.sin(there * Math.PI);
            x = (spot.x - p.x) * there + Math.sin(a * 3) * 0.06 * arc;
            y = (spot.y - p.y + 0.08) * there + arc * 0.25 + Math.sin(flap * 0.5) * 0.02 * (1 - settled);
            z = (spot.z - p.z + 0.18) * there + arc * 0.2;
          }
        }
        piece.move(bow, x, y, z);
        piece.turn(bow, -0.3 * up * (1 - settled), Math.cos(a) * 0.5 * up, Math.sin(a) * 0.5 * up);
      } else {
        piece.move(bow, 0, 0, 0);
        piece.turn(bow, 0, wander(f.c, 3) * 0.2 * f.awake, 0);
      }
      feelers.forEach((one, i) => {
        one.mesh.visible = true;
        one.pose((i ? 1 : -1) * (0.5 + Math.sin(f.t * 2 + i) * 0.1), 0.12, f.t * 3, 0, 0.3 + f.awake * 0.7, (i ? 1 : -1) * 0.9);
      });
      dust.show(up > 0.05);
      for (let i = 0; i < 10; i += 1) {
        const life = (f.t * 0.8 + i * 0.1) % 1;
        const at = bow.position;
        dust.set(i, at.x + (hash(i) - 0.5) * 0.2, at.y - life * 0.3, at.z + (hash(i + 5) - 0.5) * 0.12, clamp01(up) * (1 - life), f.t * 3 + i, i, 0);
      }
    };
  },

  /* An orchid: open by day, shut at night, always turned to whoever is there. */
  "orchid-clip": piece => {
    const petals = [piece.pivot([piece.part("petal0")], [-0.03, 0.03, 0.02]), piece.pivot([piece.part("petal1")], [0.03, 0.03, 0.02])];
    const sepals = [piece.pivot([piece.part("sepal0")], [-0.03, -0.06, 0]), piece.pivot([piece.part("sepal1")], [0.03, -0.06, 0])];
    const top = piece.pivot([piece.part("top")], [0, 0.06, 0]);
    const face = piece.pivot([...petals, ...sepals, top, piece.part("lip"), piece.part("column"), piece.part("pollen")], [0, 0, 0]);
    const lip = piece.part("lip");
    const turning = new Turning();
    const open = new Spring(1, 0.9, 0.6);
    const pollen = new Motes(piece, face, 14, new THREE.SphereGeometry(0.009, 8, 6), std(0xf7cf4a, 0, 0.4, { emissive: 0xf2b630, emissiveIntensity: 0.5 }));
    const glow = new Glow(piece, face, 0xf2b8ff, 0.8, [0, 0, 0.08]);
    return f => {
      // The butterfly on its way: it opens to meet it.
      const guest = f.friendOf(VISITORS) ? 0.3 : 0;
      const o = open.to(clamp01(opened(f) + guest), f.dt);
      const shut = 1 - o;
      const breath = Math.sin(f.t * 1.3) * 0.05 * (0.5 + f.awake);
      petals.forEach((petal, i) => piece.turn(petal, 0, (i ? -1 : 1) * (shut * 1.25 + 0.05 - breath), (i ? 1 : -1) * breath * 0.6));
      sepals.forEach((sepal, i) => piece.turn(sepal, -shut * 1.05 + breath, 0, (i ? 1 : -1) * breath * 0.5));
      piece.turn(top, shut * 1.1 - breath, 0, 0);
      const at = turning.step(f, face, 2);
      // Forward as it turns, so no petal goes into her.
      piece.turn(face, -at.y * 0.22, at.x * 0.26, Math.sin(f.t * 0.9) * 0.05);
      piece.move(face, 0, 0, 0.03 + (Math.abs(at.x) + Math.abs(at.y)) * 0.07);
      // The lip moves as if it were saying something.
      const says = hold(f.act(2, 6, 2.2), 0.2) * f.awake;
      piece.turn(lip, 0.35 * says * Math.abs(Math.sin(f.t * 6)), 0, 0);
      piece.size(lip, 1 + says * 0.12);
      const burst = 1 - f.joy;
      pollen.show(f.joy > 0.02 || f.awake > 0.6);
      for (let i = 0; i < 14; i += 1) {
        const k = f.joy > 0.02 ? burst : (f.c * 0.16 + hash(i)) % 1;
        const a = hash(i) * TAU;
        const r = f.joy > 0.02 ? 0.05 + k * 0.4 : 0.04 + k * 0.14;
        pollen.set(i, Math.cos(a + f.t * 0.4) * r, Math.sin(a) * r * 0.7 + k * 0.16, 0.1 + k * 0.12, (f.joy > 0.02 ? f.joy : i < 5 ? bump(k) * 0.7 : 0) * o);
      }
      glow.set(f.night * 0.25 * (0.7 + Math.sin(f.t * 1.3) * 0.3) + f.joy * 0.2);
    };
  },

  /* A lemon with a bee for a friend. The bee comes back every time. */
  "lemon-brooch": piece => {
    const lemon = piece.part("lemon");
    const blossom = piece.part("blossom");
    const leaf = piece.pivot([piece.part("leaf")], [-0.02, 0.13, 0.03]);
    const bee = insect("bee");
    const home = lemon.parent!;
    const holder = piece.bring(home, group(bee.group));
    bee.group.scale.setScalar(0.085);
    const eye = new MiniEye(piece, home, [0.05, -0.005, 0.117], [0.1, 0, 1], 0.045, 3, 0x7d6410);
    const juice = new Motes(piece, home, 9, new THREE.SphereGeometry(0.012, 8, 6), phys(0xfff08a, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }));
    const hop = new Spring(0, 2.6, 0.25);
    const last = new THREE.Vector3();
    return f => {
      const squeeze = hop.to(f.joy > 0.5 ? 1 : 0, f.dt);
      const breath = Math.sin(f.t * 1.5) * 0.02;
      piece.size(lemon, 1 + squeeze * 0.09 + breath, 1 - squeeze * 0.12 - breath, 1 + breath);
      piece.turn(leaf, 0, 0, Math.sin(f.c * 2.1) * 0.12 + squeeze * 0.4);
      piece.size(blossom, 0.85 + opened(f) * 0.25 + Math.sin(f.t * 1.2) * 0.03);
      piece.turn(blossom, 0, 0, f.c * 0.15);
      eye.update(f.awake, f);
      // Round the lemon, then down onto the blossom for a while.
      const round = (f.c * 0.085 + 0.1) % 1;
      const sitting = round > 0.62 ? smooth(Math.min((round - 0.62) / 0.07, (1 - round) / 0.07)) : 0;
      const a = round * TAU * 2.6;
      last.copy(holder.position);
      const rained = f.world.rain > 0.5 ? 1 : 0;
      const stay = Math.max(sitting, rained) * (1 - f.joy);
      holder.position.set(
        mix(Math.cos(a) * 0.34, 0.06, stay), mix(0.12 + Math.sin(a * 1.7) * 0.14, 0.205, stay), mix(0.12 + Math.sin(a) * 0.2, 0.1, stay) + Math.sin(f.t * 9) * 0.006 * (1 - stay));
      holder.visible = true;
      const dx = holder.position.x - last.x;
      if (Math.abs(dx) > 1e-5 && stay < 0.5) bee.group.rotation.y = THREE.MathUtils.lerp(bee.group.rotation.y, dx > 0 ? 0 : Math.PI, 0.12);
      bee.group.rotation.z = stay * Math.sin(f.t * 3) * 0.2;
      bee.fly(f, 1 - stay * 0.95);
      const k = 1 - f.joy;
      juice.show(f.joy > 0.02);
      for (let i = 0; i < 9; i += 1) {
        const b = -0.6 + (i / 8) * 1.2;
        juice.set(i, 0.24 + Math.cos(b) * k * 0.35, Math.sin(b) * k * 0.3 - k * k * 0.4, 0.05 + hash(i) * 0.1, f.joy, 0, 0, 0);
      }
    };
  },

  /* Orange blossom: its petals open one behind another, and one is always let go. */
  "s33v3-orange-blossom": piece => {
    const flower = piece.part("flower");
    const petals = piece.all("petal").map((petal, i) => {
      const a = (i * TAU) / 5;
      return piece.pivot([petal], [Math.sin(a) * 0.03, Math.cos(a) * 0.03, 0]);
    });
    const heart = piece.part("heart");
    const leaves = piece.all("leaf");
    const turning = new Turning();
    const open = petals.map(() => new Spring(1, 1, 0.5));
    const loose = new Motes(piece, flower.parent!, 4, new THREE.SphereGeometry(0.05, 12, 8), std(0xf6efe2, 0, 0.7, { emissive: 0xfff4e0, emissiveIntensity: 0.35 }));
    const scent = new Glow(piece, flower, 0xfff0c9, 0.5, [0, 0, 0.06]);
    return f => {
      const o = opened(f);
      petals.forEach((petal, i) => {
        const a = (i * TAU) / 5;
        // The wave of opening goes round, five petals behind one another.
        const wave = Math.sin(f.t * 1.1 - i * 0.9) * 0.16 * (0.4 + f.awake);
        const shut = open[i].to(1 - clamp01(o - i * 0.03), f.dt) * 1.15 + wave;
        piece.turn(petal, Math.cos(a) * shut, -Math.sin(a) * shut, 0);
      });
      const at = turning.step(f, flower, 5);
      piece.turn(flower, -at.y * 0.25, at.x * 0.35, Math.sin(f.c * 0.7) * 0.1 + f.joy * Math.sin(f.t * 15) * 0.08);
      piece.size(heart, 1 + Math.sin(f.t * 2.2) * 0.06 + f.joy * 0.4);
      leaves.forEach((leaf, i) => piece.turn(leaf, 0, 0, Math.sin(f.c * 1.6 + i * 2) * 0.16));
      loose.show(f.awake > 0.1);
      for (let i = 0; i < 4; i += 1) {
        const k = (f.c * 0.17 + i * 0.27) % 1;
        const base = flower.position;
        const on = i < 1 + f.world.study * 2 + f.joy * 3 ? bump(Math.sqrt(k)) : 0;
        loose.set(i, base.x + Math.sin(k * 9 + i) * 0.14 * k + (hash(i) - 0.5) * 0.2, base.y - k * 0.75, base.z + 0.06 + k * 0.05, on * 0.8, k * 7 + i, k * 5, i, on * 1.1, on * 0.25);
      }
      scent.set(f.night * 0.3 + f.joy * 0.25);
    };
  },

  /* Plum blossom comes into its own in the cold: snow is its season. */
  "plum-orbit-necklace": piece => {
    const petals = piece.all("petal");
    const heart = piece.part("heart");
    const pendant = piece.part("pendant");
    const eye = new MiniEye(piece, pendant, [0, 0, 0.088], [0, 0, 1], 0.026, 7, 0x6b4a12);
    const flakes = new Motes(piece, pendant, 12, new THREE.SphereGeometry(0.02, 10, 6), phys(0xe9b8d0, { roughness: 0.5, sheen: 1 }));
    const glow = new Glow(piece, pendant, 0xffc9e2, 0.7, [0, 0, 0.05]);
    const spread = new Spring(0, 1.2, 0.4);
    let turn = 0;
    return f => {
      const cold = f.world.snow;
      const o = clamp01(opened(f) + cold);
      turn += f.dt * (0.12 + f.awake * 0.35 + f.joy * 5);
      const wide = spread.to(o * 0.3 + cold * 0.35 + Math.sin(f.t * 1.2) * 0.08 + f.joy * 0.5, f.dt);
      petals.forEach((petal, i) => {
        const a = (i * TAU) / 5;
        // They orbit the gold, each breathing in and out of step.
        const r = 0.09 * (0.86 + wide * 0.45 + Math.sin(f.t * 1.8 + i * 1.25) * 0.07 * f.awake);
        const { p } = piece.rest(petal);
        piece.move(petal, Math.cos(a + turn) * r - p.x, Math.sin(a + turn) * r - p.y, Math.sin(f.t * 1.8 + i) * 0.012);
        piece.size(petal, 1, 1, 0.75 + wide * 0.3);
      });
      piece.size(heart, 1 + Math.sin(f.t * 1.2) * 0.05);
      eye.update(f.awake, f);
      flakes.show(true);
      for (let i = 0; i < 12; i += 1) {
        const k = (f.t * (0.1 + hash(i) * 0.06) + hash(i + 3)) % 1;
        const on = i < 3 + cold * 9 + f.joy * 9 ? bump(Math.sqrt(k)) * mix(0.5, 1, f.awake) : 0;
        flakes.set(i, (hash(i) - 0.5) * 0.6 + Math.sin(k * 8 + i) * 0.07, 0.12 - k * 0.75, 0.04 + hash(i + 6) * 0.12, on, k * 8, i, k * 6, on, on * 0.3);
      }
      glow.set(cold * 0.25 + f.night * 0.18 + f.joy * 0.2);
    };
  },

  /* A cacao pod with three beans at home. They look out between the ridges. */
  "s33v4-orbital-cacao": piece => {
    const cacao = piece.part("cacao");
    const ridges = piece.all("ridge");
    const pod = piece.part("pod");
    const bean = glaze(0x5b2d16, 0.3);
    const beans = [0, 1, 2].map(i => {
      const body = mesh(new THREE.SphereGeometry(0.038, 16, 12), bean);
      body.scale.set(0.85, 1.15, 0.8);
      const one = piece.bring(cacao, group(body));
      return { one, eye: new MiniEye(piece, one, [0, 0.008, 0.028], [0, 0, 1], 0.021, i + 2, 0x2b1208) };
    });
    const swell = new Spring(0, 1.4, 0.3);
    return f => {
      const open = swell.to(f.awake * 0.6 + f.joy * 0.9, f.dt);
      piece.size(pod, 1 - open * 0.06, 1 + Math.sin(f.t * 1.4) * 0.02, 1 - open * 0.06);
      ridges.forEach((ridge, i) => {
        piece.size(ridge, 1 + Math.max(0, open) * 0.22 + Math.sin(f.t * 1.4 + i) * 0.02, 1, 1 + Math.max(0, open) * 0.22);
        piece.turn(ridge, 0, Math.sin(f.c * 0.4) * 0.5, 0);
      });
      piece.turn(cacao, 0, wander(f.c, 2) * 0.4, Math.sin(f.c * 1.1) * 0.08);
      const spots = [[-0.1, 0.085, 0.085], [0.105, 0.015, 0.085], [-0.075, -0.09, 0.09]] as const;
      beans.forEach(({ one, eye }, i) => {
        // They take it in turns, and all come out for a finger.
        const k = clamp01(hold((f.c * 0.13 + i * 0.33) % 1, 0.18) * f.awake * 1.1 + f.joy);
        const [x, y, z] = spots[i];
        grow(one, smooth(k));
        one.position.set(x * (0.35 + k * 0.85), y + Math.abs(Math.sin(f.t * 7 + i * 2)) * 0.03 * f.joy, z * (0.2 + k * 0.95));
        one.rotation.z = Math.sin(f.c * 2 + i) * 0.3;
        eye.update(k, f);
      });
    };
  },

  /* A baobab fruit that lets its seeds go up like lamps, and calls them home. */
  "s33v4-orbital-baobab": piece => {
    const fruit = piece.part("fruit");
    const face = piece.part("face");
    const shell = piece.part("shell");
    const seeds = piece.all("seed");
    const lights = seeds.map((_, i) => new Glow(piece, fruit, i % 2 ? 0xffb35c : 0xffd88a, 0.15));
    const eye = new MiniEye(piece, fruit, [0, 0.155, 0.1], [0, 0.35, 1], 0.026, 4, 0x3f250e);
    return f => {
      const pulse = Math.sin(f.t * 1.3) * 0.5 + 0.5;
      piece.size(shell, 1 + pulse * 0.03, 1, 1 + pulse * 0.03);
      piece.size(face, 1 + pulse * 0.03 * f.awake, 1 + pulse * 0.02, 1);
      const beat = (f.c * 0.1) % 1;
      const up = beat < 0.75 ? hold(beat / 0.75, 0.3) * f.awake : 0;
      seeds.forEach((seed, i) => {
        // Out in a spiral, each a little after the last, and back the same way.
        const k = clamp01(up * 1.5 - i * 0.07 + f.joy);
        const a = f.c * 0.8 + i * 0.9;
        const r = (0.16 + (i % 3) * 0.05) * smooth(k);
        const { p } = piece.rest(seed);
        piece.move(seed, Math.cos(a) * r - p.x * smooth(k), k * (0.1 + i * 0.045) + Math.sin(f.t * 1.7 + i) * 0.008, Math.sin(a) * r * 0.6 + k * 0.08);
        lights[i].sprite.position.copy(seed.position);
        lights[i].set((k * 0.55 + 0.08) * (0.2 + f.night * 0.8) * (0.8 + Math.sin(f.t * 3 + i) * 0.2));
      });
      eye.update(f.awake, f);
    };
  },

  /* An ammonite, two hundred million years shy. */
  "s33v4-orbital-ammonite": piece => {
    const stone = piece.part("stone");
    const spiral = piece.part("spiral");
    const skin = phys(0xf2a27a, { roughness: 0.3, clearcoat: 0.6 });
    const mouth = piece.bring(stone, group());
    mouth.position.set(0.138, 0.1, 0.045);
    mouth.rotation.z = -1.15;
    const arms = Array.from({ length: 8 }, (_, i) => {
      const one = new Tendril(skin, 0.15 + (i % 3) * 0.03, t => 0.0105 * (1 - t * 0.8), 10, 6);
      one.mesh.rotation.z = (i - 3.5) * 0.2;
      one.mesh.rotation.x = (i % 2 ? 1 : -1) * 0.16;
      mouth.add(one.mesh);
      return one;
    });
    const head = mesh(new THREE.SphereGeometry(0.03, 14, 10), skin);
    mouth.add(head);
    const eye = new MiniEye(piece, mouth, [0.004, 0.012, 0.027], [0, 0, 1], 0.022, 5, 0x7a3217);
    const out = new Spring(0, 1, 0.5);
    let fright = 0;
    return f => {
      // A touch, and it is gone; then one arm, then another.
      if (f.joy > 0.6) fright = 2.2;
      fright = Math.max(0, fright - f.dt);
      const want = fright > 0 ? 0 : f.awake;
      const k = clamp01(out.to(want, f.dt * (want ? 1 : 4)));
      mouth.visible = k > 0.02;
      arms.forEach((arm, i) => {
        const mine = clamp01(k * 1.8 - i * 0.1);
        arm.pose((i - 3.5) * 0.14 + Math.sin(f.t * 0.8 + i) * 0.4, 0.45, f.t * 2.2 + i * 0.9, 0.5, Math.max(0.03, mine), (i % 2 ? 1 : -1) * 0.8);
      });
      head.scale.setScalar(Math.max(0.01, k));
      eye.update(k > 0.5 ? 1 : 0, f);
      eye.group.visible = k > 0.25;
      piece.turn(spiral, 0, 0, Math.sin(f.c * 0.6) * 0.04);
      piece.turn(stone, 0, wander(f.c, 1) * 0.2, (fright > 1.7 ? Math.sin(f.t * 40) * 0.05 : 0) + Math.sin(f.c * 0.8) * 0.05);
    };
  },

  /* Papercut: the leaves stir, and a bird cut from the same sheet comes to sit. */
  "s33v4-orbital-papercut": piece => {
    const hoop = piece.part("hoop");
    const leaves = piece.all("leaf");
    const red = phys(0xd7263d, { roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide });
    const flat = (points: Array<[number, number]>) => {
      const shape = new THREE.Shape();
      points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
      return new THREE.ExtrudeGeometry(shape, { depth: 0.007, bevelEnabled: false });
    };
    const body = mesh(flat([[-0.1, 0.035], [-0.055, 0.005], [0, -0.012], [0.035, 0.012], [0.055, 0.034], [0.078, 0.034], [0.055, 0.05], [0.036, 0.056], [0.015, 0.036], [-0.05, 0.022]]), red);
    const wing = flat([[-0.028, 0], [0.028, 0], [0.012, 0.07], [-0.03, 0.095]]);
    const wings = [-1, 1].map(side => {
      const one = group(mesh(wing, red));
      one.position.set(-0.004, 0.018, 0.004);
      one.userData.side = side;
      return one;
    });
    const bird = piece.bring(hoop, group(body, ...wings));
    const perches: Array<[number, number]> = [[-0.085, -0.028], [0.005, 0.022], [0.09, 0.075]];
    let from = 0;
    let to = 1;
    let k = 1;
    let wait = 1.5;
    return f => {
      leaves.forEach((leaf, i) => piece.turn(leaf, Math.sin(f.c * 1.7 + i * 1.1) * 0.35, Math.sin(f.c * 1.2 + i) * 0.45, Math.sin(f.c * 2.2 + i * 0.8) * 0.12 + f.joy * Math.sin(f.t * 18 + i) * 0.15));
      wait -= f.dt * (0.25 + f.awake + f.joy * 5);
      if (wait < 0 && k >= 1) { from = to; to = (to + 1 + Math.floor(hash(f.t) * 2)) % 3; k = 0; wait = 2 + hash(f.t + 1) * 3; }
      k = Math.min(1, k + f.dt * 1.3);
      const e = smooth(k);
      const arc = Math.sin(e * Math.PI);
      const [x0, y0] = perches[from];
      const [x1, y1] = perches[to];
      bird.visible = true;
      const turnAt = x1 === x0 ? 0 : x1 > x0 ? 0 : Math.PI;
      bird.position.set(mix(x0, x1, e), mix(y0, y1, e) + arc * 0.1 + 0.012 + Math.abs(Math.sin(f.t * 2.4)) * 0.003, 0.03 + arc * 0.14);
      bird.rotation.set(0, mix(bird.rotation.y, turnAt, 0.14), arc * 0.2 + (k >= 1 ? Math.sin(f.c * 3) * 0.08 : 0));
      for (const one of wings) one.rotation.x = (one.userData.side as number) * (0.35 + arc * (0.55 + Math.sin(f.t * 26) * 0.75) + Math.max(0, Math.sin(f.c * 0.9)) ** 12 * 0.6);
    };
  },

  /* A seed bank that cannot wait: each seed puts up a shoot, taller on a day of study. */
  "s33v4-orbital-seedbank": piece => {
    const home = piece.part("case");
    const seeds = piece.all("seed");
    const green = phys(0x58b368, { roughness: 0.35, clearcoat: 0.4 });
    const leafShape = new THREE.SphereGeometry(0.03, 12, 8);
    const shoots = [-0.14, 0, 0.14].map((x, i) => {
      const stem = new Tendril(green, 0.17, t => 0.0075 * (1 - t * 0.35), 10, 6);
      const leaves = [-1, 1].map(side => {
        const blade = mesh(leafShape, green, side * 0.026, 0.006, 0);
        blade.scale.set(1, 0.3, 0.55);
        const leaf = group(blade);
        leaf.userData.side = side;
        return leaf;
      });
      const tip = group(...leaves);
      const shoot = piece.bring(home, group(stem.mesh, tip));
      shoot.position.set(x, 0.02, 0.012);
      return { shoot, stem, tip, leaves, spring: new Spring(0, 0.9, 0.5), i };
    });
    return f => {
      shoots.forEach(({ shoot, stem, tip, leaves, spring, i }) => {
        const water = f.world.rain * 0.4;
        const want = clamp01(0.3 + f.world.study * 0.6 + water + f.awake * 0.35 - i * 0.07 + Math.sin(f.c * 0.35 + i * 2) * 0.12) + f.joy * 0.25;
        const k = Math.max(0.02, spring.to(want, f.dt));
        shoot.visible = k > 0.05;
        const at = stem.pose(Math.sin(f.c * 0.9 + i * 1.6) * 0.35 + (f.look ? 0.2 : 0), 0.14, f.c * 1.7 + i, 0.2, k);
        tip.position.copy(at);
        tip.scale.setScalar(clamp01(k * 1.3));
        tip.rotation.z = -Math.sin(f.c * 0.9 + i * 1.6) * 0.3;
        const open = mix(0.9, 0.12, opened(f)) + Math.sin(f.t * 1.6 + i) * 0.08;
        for (const leaf of leaves) leaf.rotation.z = (leaf.userData.side as number) * open;
      });
      seeds.forEach((seed, i) => {
        const jump = bump(clamp01(((f.c * 0.5 + i * 0.33) % 1) * 3)) * f.awake;
        piece.move(seed, 0, jump * 0.025, 0);
        piece.turn(seed, 0, 0, Math.sin(f.c * 2 + i) * 0.25 * f.awake);
      });
    };
  },

  /* Three grains on a thread, who have invented a game. */
  "s33-rice-chain": piece => {
    const grains = piece.all("grain");
    const swings = grains.map(grain => piece.pivot([grain], [grain.position.x, grain.position.y + 0.085, grain.position.z]));
    const eyes = grains.map((_, i) => new MiniEye(piece, swings[i], [0, -0.07, 0.037], [0, 0, 1], 0.019, i * 2 + 1, 0x6b5d3c));
    const whirl = grains.map(() => 0);
    return f => {
      // Who is swinging: the push is passed along, and one in a while goes right over the top.
      swings.forEach((swing, i) => {
        const phase = f.c * 2.6 - i * 0.75;
        const a = Math.sin(phase) * mix(0.06, 0.42, f.awake);
        const over = f.act(i + 1, 11, 1.4);
        whirl[i] = over >= 0 ? smooth(over) * TAU * (i % 2 ? -1 : 1) : 0;
        piece.turn(swing, f.joy * Math.sin(f.t * 12 + i) * 0.3, 0, a + whirl[i]);
        piece.size(swing, 1, 1 + Math.abs(Math.sin(phase)) * 0.06 * f.awake, 1);
        eyes[i].update(clamp01(f.awake * 1.3 - i * 0.12), f);
      });
    };
  },

  /* A rice parcel fresh from the steamer: it loosens its string and looks out. */
  "s33v3-rice-parcel": piece => {
    const parcel = piece.part("parcel");
    const leaf = piece.part("leaf");
    const strings = piece.all("string");
    const eyes = [-1, 1].map((side, i) => new MiniEye(piece, parcel, [side * 0.034, 0.012, 0.128], [side * 0.1, 0, 1], 0.026, i + 3, 0x26351a));
    const steam = new Puffs(piece, parcel, 5, 0xffffff, 0.13);
    const hop = new Spring(0, 2.3, 0.26);
    return f => {
      const up = hop.to(f.joy > 0.5 ? 1 : bump(clamp01(((f.c * 0.3) % 1) * 4)) * 0.35 * f.awake, f.dt);
      const puffed = Math.sin(f.t * 1.5) * 0.02 + f.awake * 0.03;
      piece.size(leaf, 1 + puffed - up * 0.06, 1 - puffed * 0.5 + up * 0.1, 1 + puffed);
      piece.move(parcel, 0, up * 0.05, 0);
      piece.turn(parcel, 0, wander(f.c, 4) * 0.3 * f.awake, Math.sin(f.c * 1.9) * 0.1 * f.awake);
      // The string gives a little when it breathes in.
      strings.forEach((string, i) => {
        piece.move(string, 0, 0, 0.012 + puffed * 0.3 + up * 0.03);
        piece.turn(string, 0, 0, (i ? 1 : -1) * (f.awake * 0.2 + up * 0.25));
      });
      eyes.forEach(eye => eye.update(f.awake, f));
      for (let i = 0; i < 5; i += 1) {
        const k = (f.t * 0.22 + i * 0.2) % 1;
        steam.set(i, k, Math.sin(k * 5 + i * 2) * 0.05 + (hash(i) - 0.5) * 0.1, 0.14 + k * 0.32, 0.08, 0.35 * (0.4 + f.awake * 0.6) + f.joy * 0.2, 1.3);
      }
    };
  },
};
