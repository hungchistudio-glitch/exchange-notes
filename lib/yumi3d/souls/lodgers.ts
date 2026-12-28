import * as THREE from "three";

import { group, mesh, phys, std } from "../outfitKit";
import { HAIRS } from "../realism/light";
import { shapes } from "../shapes";
import { lying, stained } from "../skin/field";
import { animal, bird, crab, furred, insect, lizard, MiniEye, Tendril, toward, type Animal, type AnimalLook } from "./creatures";
import { Glow, Motes, Puffs } from "./props";
import { SOUL_GROUPS } from "./registry";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU, wander, type Piece, type SoulBuilder, type SoulFrame } from "./soul";

/* =========================================================
   帽子裡的小住客 · someone lives in every hat (Chi, 2026-12-10)

   Fourteen hats, fourteen lodgers. Some live under the hat and lift it to
   look out; some live on top. All of them nap, wake to a finger, and look
   at the pointer. The mouse can smell whatever she has in her mouth.

   The frame: +Y up out of the top of her, +Z to the reader. Her shell's top
   is a little above y = 0, its front at about z = 0.5.
   ========================================================= */

const there = new THREE.Vector3();

/** Lives under the hat: the brim goes up on its hinge at the back, and a face comes out. */
function under(piece: Piece, look: AnimalLook, options: {
  size: number; at: readonly [number, number, number]; hinge: readonly [number, number, number]; lift: number; raise?: number; seed: number;
}, more?: (made: { f: SoulFrame; out: number; pet: Animal; den: THREE.Group }) => void) {
  const hat = piece.part("hat");
  const lid = piece.pivot([hat], options.hinge);
  const pet = animal({ paws: true, ...look });
  const den = piece.bring(lid.parent!, group(pet.group));
  const open = new Spring(0, 1.3, 0.42);
  const [x, y, z] = options.at;
  return (f: SoulFrame) => {
    // It looks out, thinks about it, and goes back; a touch fetches it at once.
    const turn = (f.c * 0.085 + hash(options.seed)) % 1;
    const want = clamp01(hold(clamp01(turn * 1.45), 0.1) * (0.35 + f.awake * 0.75) + f.joy + f.fresh) * (1 - f.away);
    const out = Math.max(0, open.to(want > 0.45 ? 1 : want * 0.5, f.dt));
    piece.turn(lid, -options.lift * out, 0, Math.sin(f.t * 1.6) * 0.012 + (out > 0.05 && out < 0.9 ? Math.sin(f.t * 22) * 0.012 : 0));
    piece.move(lid, 0, (options.raise ?? 0) * out + Math.sin(f.t * 1.5) * 0.004, 0);
    den.visible = out > 0.02;
    den.scale.setScalar(options.size);
    den.position.set(x, y - (1 - out) * options.size * 0.85, z - (1 - out) * options.size * 0.6);
    pet.live(f, options.seed, clamp01(out * 1.4 - 0.2));
    more?.({ f, out, pet, den });
  };
}

/** Up on top, hopping from perch to perch. `k` 0..1 through a hop. */
class Perches {
  private from = 0;
  private to: number;
  private k = 1;
  private wait: number;
  private n = 0;
  readonly at = new THREE.Vector3();
  facing = 0;
  arc = 0;
  constructor(private readonly spots: ReadonlyArray<readonly [number, number, number]>, private readonly high: number, private readonly speed: number, private readonly stay: number, start = 0) {
    this.to = start; this.from = start; this.wait = stay;
  }
  get moving() { return this.k < 1; }
  step(f: SoulFrame, keen = 1) {
    this.wait -= f.dt * (0.15 + f.awake * keen + f.joy * 4);
    if (this.k >= 1 && this.wait < 0 && f.awake > 0.3) {
      this.n += 1;
      this.from = this.to;
      this.to = (this.to + 1 + Math.floor(hash(this.n * 3.1 + this.stay) * (this.spots.length - 1))) % this.spots.length;
      this.k = 0;
      this.wait = this.stay * (0.5 + hash(this.n + 5));
    }
    if (this.k < 1) this.k = Math.min(1, this.k + f.dt * this.speed);
    const e = smooth(this.k);
    const [ax, ay, az] = this.spots[this.from];
    const [bx, by, bz] = this.spots[this.to];
    this.arc = Math.sin(e * Math.PI);
    this.at.set(mix(ax, bx, e), mix(ay, by, e) + this.arc * this.high, mix(az, bz, e));
    const going = this.k < 1 ? Math.atan2(bx - ax, bz - az) : 0;
    let d = going - this.facing;
    d -= Math.round(d / TAU) * TAU;
    this.facing += d * Math.min(1, f.dt * (this.k < 1 ? 14 : 4));
    return this.at;
  }
}

const SNACKS: readonly string[] = SOUL_GROUPS.snacks.slice(0, 16);

export const LODGER_SOULS: Record<string, SoulBuilder> = {
  /* A mouse under the beret. Asleep, only its tail shows. */
  beret: piece => {
    const pink = furred(0xe8a59c, true);
    const tail = new Tendril(pink, 0.5, t => 0.02 * (1 - t * 0.75), 18, 7);
    const root = piece.part("hat").parent!;
    piece.bring(root, tail.mesh).position.set(0.62, -0.02, 0.28);
    tail.mesh.rotation.set(0.2, 0, -1.9);
    const peek = under(piece, { fur: 0xa8a3a0, pale: 0xd9d2cc, ears: "round", inner: 0xeeb0a6, nose: 0xe98f8c, muzzle: 0.18, wide: 1 },
      { size: 0.34, at: [0.1, 0.06, 0.5], hinge: [0, 0.02, -0.6], lift: 0.5, raise: 0.02, seed: 3 },
      ({ f, pet, den, out }) => {
        // Something to eat: it leans over the edge and smells it.
        const snack = f.friendOf(SNACKS);
        const where = snack ? f.friend(snack) : null;
        const sniff = where ? out : 0;
        if (where) {
          toward(where, den, there);
          den.position.x += clamp01(there.x * 0.3) * 0.14 * sniff;
          den.position.y -= 0.03 * sniff;
          den.rotation.z = -0.3 * sniff;
          pet.head.rotation.x += 0.28 * sniff;
          pet.head.rotation.y += 0.5 * sniff;
        }
        pet.head.position.y = Math.sin(f.t * (sniff ? 17 : 9)) * 0.012 * (0.4 + sniff) * f.awake;
      });
    return f => {
      peek(f);
      tail.mesh.visible = f.away < 0.5;
      tail.pose(-0.5 + Math.sin(f.c * 1.1) * 0.5, 0.35, f.t * 1.6, 0.25, 1 - f.joy * 0.4, 1.6 + Math.sin(f.c * 0.6) * 0.8);
    };
  },

  /* The cap's front panel is a door. A chipmunk keeps an acorn behind it. */
  "baseball-cap": piece => {
    const nut = group(mesh(shapes.sphere(0.13, 16, 12), phys(0xb5763a, { roughness: 0.25, clearcoat: 0.8 })), mesh(shapes.sphere(0.145, 16, 8, 0, TAU, 0, 1.2), std(0x6d4a2b, 0, 0.9), 0, 0.02, 0), mesh(shapes.cylinder(0.014, 0.018, 0.07, 6), std(0x5a3b20, 0, 0.9), 0, 0.17, 0));
    nut.position.set(0, -0.42, 0.56);
    const dark = furred(0x3b2719);
    const button = piece.part("button");
    // The cap was never made to be seen from below: a lining, for when it is up.
    const lining = mesh(shapes.sphere(0.545, 32, 14, 0, TAU, 0, Math.PI / 2), std(0x172034, 0, 0.9, { side: THREE.BackSide }));
    lining.scale.set(1.08, 0.9, 1.12);
    piece.bring(piece.part("hat"), lining);
    const peek = under(piece, { fur: 0xb9763c, pale: 0xf6e7cf, ears: "small", inner: 0xe8bfa0, muzzle: 0.23, wide: 1.18 },
      { size: 0.42, at: [0.08, 0.2, 0.34], hinge: [0, 0.04, -0.5], lift: 0.5, raise: 0.03, seed: 5 },
      ({ f, pet, out }) => {
        // Cheeks full, then fuller.
        const chew = Math.sin(f.t * 12) * Math.max(0, Math.sin(f.c * 0.9)) * out * 0.05;
        pet.head.scale.set(1 + chew, 1 - chew * 0.6, 1);
        nut.rotation.y = Math.sin(f.t * 9) * 0.5 * out;
        nut.position.y = -0.42 + Math.max(0, Math.sin(f.c * 0.9)) * 0.08;
      });
    const pet = piece.extras[piece.extras.length - 1].children[0];
    pet.add(nut);
    for (const x of [-0.23, 0, 0.23]) {
      // (In its hair: a marking from its brow over its crown, tapering at both ends, deep enough to be found wherever its head is
      // round, and as wide as a few tufts: a narrower one came out as spots.)
      const stripe = stained(mesh(shapes.sphere(1, 16, 12), dark, x, 0.43 - Math.abs(x) * 0.2, 0.16));
      stripe.scale.set(x ? 0.056 : 0.066, 0.12, x ? 0.29 : 0.34);
      stripe.rotation.x = 0.36;
      pet.children[0].add(stripe);
    }
    return f => {
      peek(f);
      lining.visible = true;
      piece.turn(button, 0, f.c * 1.2, 0);
    };
  },

  /* A gecko that uses the comb's openwork as a set of doors. */
  "hair-comb": piece => {
    const hat = piece.part("hat");
    const gecko = lizard(0x6fbf73, 0xf2d24a);
    const body = piece.bring(hat, group(gecko.group));
    // In by one hole, out by another; in front of the plate, then behind it.
    const path = new THREE.CatmullRomCurve3([
      [0, 0.2, 0.06], [0.1, 0.36, 0.07], [0.24, 0.42, 0.07], [0.24, 0.3, -0.02], [0.14, 0.2, -0.07], [0, 0.3, -0.07], [0, 0.42, 0],
      [-0.06, 0.52, 0.07], [-0.2, 0.46, 0.07], [-0.3, 0.3, 0.07], [-0.2, 0.18, 0.07],
    ].map(p => new THREE.Vector3(...(p as [number, number, number]))), true);
    const at = new THREE.Vector3();
    const way = new THREE.Vector3();
    let along = 0.05;
    let pace = 0;
    return f => {
      // Geckos run, and stop dead, and run.
      const go = Math.sin(f.c * 1.1) + Math.sin(f.c * 2.7) * 0.5 > 0.25 ? f.awake : 0;
      pace += ((f.joy > 0.4 ? 1.6 : go) - pace) * Math.min(1, f.dt * 9);
      along = (along + f.dt * pace * 0.11) % 1;
      path.getPointAt(along, at);
      path.getTangentAt(along, way);
      body.visible = true;
      body.position.copy(at);
      body.rotation.set(0, 0, Math.atan2(-way.x, way.y));
      body.rotation.x = Math.abs(way.z) > 0.2 ? way.z * 1.1 : 0;
      body.scale.setScalar(0.42);
      gecko.live(f, 3, f.awake, clamp01(pace));
    };
  },

  /* A white-eye on the tea cone, with the whole valley to sing to. */
  "s33-tea-cone": piece => {
    const hat = piece.part("hat");
    const one = bird({ back: 0x93ab3e, breast: 0xf4ecc4, beak: 0x32302b, ring: 0xffffff });
    const holder = piece.bring(hat, group(one.group));
    const perches = new Perches([[0, 0.655, 0], [0.42, 0.32, 0.3], [-0.46, 0.3, 0.26], [0.12, 0.24, 0.56]], 0.22, 1.5, 4);
    const notes = [0, 1, 2].map(i => {
      const ink = std(0x3d4a24, 0.1, 0.4);
      const note = group(mesh(shapes.sphere(0.022, 10, 8), ink), mesh(shapes.cylinder(0.0045, 0.0045, 0.085, 6), ink, 0.018, 0.044, 0), mesh(shapes.box(0.03, 0.012, 0.006), ink, 0.032, 0.08, 0));
      note.userData.i = i;
      return piece.bring(hat, note);
    });
    return f => {
      const p = perches.step(f);
      holder.visible = true;
      holder.position.copy(p);
      holder.scale.setScalar(0.27);
      holder.rotation.set(0, perches.facing + (perches.moving ? 0 : wander(f.c * 0.6, 2) * 0.5), 0);
      one.live(f, 4, f.awake, perches.moving ? 1 : 0);
      const singing = f.awake > 0.5 && !perches.moving && (Math.sin(f.c * 0.8) > 0.1 || f.joy > 0.2);
      notes.forEach((note, i) => {
        const k = (f.t * 0.45 + i / 3) % 1;
        note.visible = singing;
        note.position.set(p.x + 0.1 + k * 0.22 + Math.sin(k * 7 + i) * 0.03, p.y + 0.24 + k * 0.32, p.z + 0.1);
        note.scale.setScalar(bump(Math.sqrt(k)) * 1.1);
        note.rotation.z = Math.sin(k * 9) * 0.3;
      });
      // Its weight moves the hat a little when it lands.
      piece.turn(hat, 0, 0, -p.x * 0.05 * (1 - perches.arc));
    };
  },

  /* A tree frog on the bucket hat. Rain is the best thing that can happen to it. */
  "tea-bucket-hat": piece => {
    const hat = piece.part("hat");
    const look = animal({ fur: 0x6cc04a, pale: 0xe9f3b8, ears: "none", iris: 0xe8482c, eye: 0.15, eyesOnTop: true, wet: true, muzzle: 0, wide: 1.3 });
    const skin = furred(0x6cc04a, true);
    const throat = mesh(shapes.sphere(0.3, 18, 14), furred(0xf2f5c8, true), 0, -0.2, 0.24);
    const back = mesh(shapes.sphere(0.42, 18, 14), skin, 0, -0.18, -0.26);
    back.scale.set(1.05, 0.75, 1.1);
    const legs = [-1, 1].map(side => {
      const thigh = mesh(shapes.sphere(0.2, 14, 10), skin, side * 0.42, -0.28, -0.3);
      thigh.scale.set(0.7, 0.8, 1.35);
      const foot = mesh(shapes.sphere(0.1, 12, 8), furred(0xf08a3c, true), side * 0.5, -0.42, 0.12);
      foot.scale.set(1.3, 0.4, 1.3);
      return group(thigh, foot);
    });
    look.head.add(throat);
    const frog = piece.bring(hat, group(group(look.group, back, ...legs)));
    const perches = new Perches([[0.34, 0.14, 0.42], [-0.38, 0.14, 0.4], [0.05, 0.44, 0.06]], 0.34, 1.7, 4.4);
    const drops = new Motes(piece, hat, 10, shapes.sphere(0.014, 8, 6), phys(0xbfe6f2, { roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.8 }));
    return f => {
      const wet = f.world.rain;
      const p = perches.step(f, 1 + wet * 2);
      frog.visible = true;
      frog.position.copy(p);
      const crouch = perches.moving ? 0 : Math.max(0, Math.sin(f.c * 1.4)) * 0.06;
      frog.scale.set(0.3 * (1 - perches.arc * 0.14 + crouch), 0.3 * (1 + perches.arc * 0.22 - crouch), 0.3);
      frog.rotation.set(0, perches.facing, 0);
      look.live(f, 6, mix(0.1, 1, Math.max(f.awake, wet)));
      const croak = Math.max(0, Math.sin(f.c * (1.6 + wet))) ** 2 * (0.35 + f.awake * 0.65) + f.joy * 0.5;
      throat.scale.setScalar(0.7 + croak * (0.5 + 0.08 * Math.sin(f.t * 40)));
      legs.forEach((leg, i) => { leg.rotation.x = perches.arc * 1.1; leg.position.z = -perches.arc * 0.2; leg.rotation.z = (i ? 1 : -1) * perches.arc * 0.2; });
      drops.show(wet > 0.05 || perches.moving);
      for (let i = 0; i < 10; i += 1) {
        const k = (f.t * (0.8 + hash(i) * 0.5) + hash(i + 3)) % 1;
        const a = hash(i + 7) * TAU;
        drops.set(i, Math.cos(a) * 0.6, 0.06 - k * k * 0.35, Math.sin(a) * 0.5, wet > 0.05 ? wet * (1 - k * 0.4) : 0, 0, 0, 0, wet * 1.6);
      }
    };
  },

  /* The pompom was never a pompom. */
  "orbital-beanie": piece => {
    const SPINES = 240;
    const pompom = piece.part("pompom");
    const hat = piece.part("hat");
    const spine = new Motes(piece, pompom, SPINES, shapes.cone(0.0095, 0.095, 5), std(0xb08a5e, 0.05, 0.6));
    const tips: Array<{ x: number; y: number; z: number; rx: number; rz: number; s: number }> = [];
    for (let i = 0; i < SPINES; i += 1) {
      const y = 1 - ((i + 0.5) / SPINES) * 2;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // None over its face.
      const face = z > 0.5 && y < 0.55 && y > -0.75;
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z)));
      tips.push({ x, y, z, rx: e.x, rz: e.z, s: face ? 0 : 0.85 + hash(i) * 0.4 });
    }
    const look = animal({ fur: 0xf1ddba, pale: 0xfff3df, ears: "small", inner: 0xd9a58c, muzzle: 0.22, paws: true });
    const face = piece.bring(pompom, group(look.group));
    const uncurl = new Spring(0, 1.2, 0.45);
    // The pompom's own stray hairs (realism/yarn.ts) would be over its face: its spines stand there instead.
    const wisps = pompom.getObjectByName(HAIRS);
    if (wisps) piece.whenStill(() => { wisps.visible = true; });
    return f => {
      if (wisps) wisps.visible = false;
      const k = clamp01(uncurl.to(f.awake > 0.4 && f.joy < 0.75 ? 1 : 0, f.dt));
      // Startled, it is a ball again, all spines; then it looks to see who it was.
      const bristle = 1 + f.joy * 0.7 + Math.sin(f.t * 1.6) * 0.05;
      spine.show();
      for (let i = 0; i < SPINES; i += 1) {
        const tip = tips[i];
        const r = 0.11 + 0.035 * bristle;
        spine.set(i, tip.x * r, tip.y * r, tip.z * r, (tip.s || (1 - k) * 0.9) * bristle, tip.rx, 0, tip.rz);
      }
      face.visible = k > 0.03;
      face.scale.setScalar(0.2 * k);
      face.position.set(0, -0.008, 0.055 + k * 0.035);
      look.live(f, 7, k);
      piece.move(pompom, 0, Math.abs(Math.sin(f.t * 3.2)) * 0.012 * f.awake, 0);
      piece.size(pompom, 1 + Math.sin(f.t * 1.6) * 0.025);
      piece.turn(hat, 0, 0, Math.sin(f.c * 0.9) * 0.02);
    };
  },

  /* The boater came back from the Riviera with someone on the brim. */
  "riviera-boater": piece => {
    const hat = piece.part("hat");
    const one = crab(0xf0653a);
    const holder = piece.bring(hat, group(one.group));
    let a = 1.1;
    let goal = 2;
    let wait = 2;
    let pace = 0;
    return f => {
      wait -= f.dt * (0.2 + f.awake);
      if (wait < 0) { goal = 0.35 + hash(f.t) * 2.45; wait = 2.5 + hash(f.t + 1) * 3; }
      if (f.joy > 0.6 && Math.abs(goal - a) < 0.2) goal = a < 1.57 ? 2.6 : 0.5;
      const d = goal - a;
      const step = Math.sign(d) * Math.min(Math.abs(d), f.dt * (0.35 + f.joy * 1.2) * (0.3 + f.awake));
      a += step;
      pace += ((Math.abs(step) > 1e-5 ? 1 : 0) - pace) * Math.min(1, f.dt * 12);
      holder.visible = true;
      // Round the front of the brim, belly to the crown: sideways, of course.
      holder.position.set(Math.cos(a) * 0.6, 0.04, Math.sin(a) * 0.6 * 0.82);
      holder.rotation.set(0, Math.PI / 2 - a, 0);
      holder.scale.setScalar(0.33);
      one.live(f, 2, f.awake, pace * (0.4 + f.joy));
      piece.turn(hat, 0, 0, -Math.cos(a) * 0.025);
    };
  },

  /* A hat that raises itself to people. There is a cat under it, which explains it. */
  "espresso-fedora": piece => under(piece, { fur: 0x2b2624, pale: 0x3a3431, ears: "point", inner: 0x8a5a55, iris: 0xe9c33a, eye: 0.115, nose: 0xb5736c, muzzle: 0.17 },
    { size: 0.46, at: [0.04, 0.2, 0.36], hinge: [0.1, 0.03, -0.62], lift: 0.46, raise: 0.14, seed: 9 },
    ({ f, pet, out }) => {
      // The slow blink cats give people they approve of.
      const slow = Math.max(0, Math.sin(f.c * 0.75)) ** 10;
      for (const eye of pet.eyes) {
        eye.scale.y *= 1 - slow * 0.9;
        const pupil = eye.getObjectByName("life-pupil");
        // Slits by day, round at night.
        if (pupil) { pupil.scale.x = mix(0.32, 1, Math.max(f.night, f.joy)); pupil.scale.y = 1.15; }
      }
      pet.head.rotation.z += Math.sin(f.c * 0.5) * 0.14 * out;
    }),

  /* A small owl on the flat crown: half asleep by day, all eyes by night. */
  "cordoba-flat-hat": piece => {
    const hat = piece.part("hat");
    const look = animal({ fur: 0x9a6f47, pale: 0xf1e2c6, ears: "tuft", inner: 0x7a5434, iris: 0xf7b52c, eye: 0.16, beak: 0x4a3a2a, muzzle: 0, wide: 1.12 });
    for (const side of [-1, 1]) {
      // (Its face is two dishes of fine feathers, each spreading from its eye.)
      const disc = lying(mesh(shapes.sphere(0.23, 18, 12), furred(0xf1e2c6), side * 0.2, 0.06, 0.32), { from: [0, 0, 0.26], long: 0.7 });
      disc.scale.set(1, 1.1, 0.42);
      look.head.add(disc);
    }
    look.eyes.forEach(eye => { eye.position.z += 0.07; });
    const coat = furred(0x9a6f47);
    const body = mesh(shapes.sphere(0.42, 20, 16), coat, 0, 0.44, 0);
    body.scale.set(0.95, 1.12, 0.9);
    const bib = mesh(shapes.sphere(0.34, 18, 14), furred(0xf1e2c6), 0, 0.4, 0.14);
    bib.scale.set(0.9, 1.1, 0.8);
    const wings = [-1, 1].map(side => {
      const leaf = lying(mesh(shapes.sphere(0.3, 16, 12), furred(0x7a5434), side * 0.03, -0.2, 0), { way: [0, -1, -0.15], long: 1.7 });
      leaf.scale.set(0.3, 1.1, 0.8);
      const wing = group(leaf);
      wing.position.set(side * 0.38, 0.62, -0.02);
      return wing;
    });
    const feet = [-1, 1].map(side => mesh(shapes.sphere(0.08, 10, 8), std(0xd89a3a, 0, 0.6), side * 0.15, 0.02, 0.2));
    look.group.position.y = 0.98;
    const owl = piece.bring(hat, group(group(body, bib, ...wings, ...feet, look.group)));
    const swivel = new Spring(0, 3.2, 0.7);
    const glow = [-1, 1].map(side => new Glow(piece, look.head, 0xffc84a, 0.6, [side * 0.21, 0.07, 0.55]));
    return f => {
      owl.visible = true;
      owl.position.set(0.02, 0.335, 0.02);
      owl.scale.setScalar(0.34);
      const up = mix(0.2 + f.awake * 0.75, 1, f.night);
      look.live(f, 8, clamp01(up + f.joy));
      // Right round to the back, to see what is there, and round again.
      const look_ = f.act(3, 7, 3);
      const turn = swivel.to(look_ >= 0 ? (look_ < 0.5 ? 2.6 : -1.2) * (hold(look_, 0.2) > 0.05 ? 1 : 0) : 0, f.dt);
      look.head.rotation.y += turn;
      wings.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * (0.08 + Math.sin(f.t * 1.4) * 0.03 + f.joy * (0.9 + Math.sin(f.t * 24) * 0.4)); });
      owl.position.y += f.joy * 0.05;
      const puffed = 1 + Math.sin(f.t * 1.4) * 0.02 + (1 - up) * 0.07;
      body.scale.set(0.95 * puffed, 1.12, 0.9 * puffed);
      glow.forEach(one => one.set(f.night * 0.35));
    };
  },

  /* A dormouse asleep in the quilt. It would like five more minutes. */
  "s33v3-quilt-hood": piece => {
    const hat = piece.part("hat");
    const root = hat.parent!;
    const z = [0, 1, 2].map(i => {
      const ink = std(0x6f7f9c, 0, 0.5);
      const bar = (w: number, y: number, tilt = 0) => { const one = mesh(shapes.box(w, 0.011, 0.008), ink, 0, y, 0); one.rotation.z = tilt; return one; };
      const letter = group(bar(0.052, 0.026), bar(0.066, 0, 0.88), bar(0.052, -0.026));
      letter.userData.i = i;
      return piece.bring(root, letter);
    });
    const breath = new Spring(0, 0.9, 0.6);
    const peek = under(piece, { fur: 0xd99a56, pale: 0xfff0dc, ears: "round", inner: 0xf0b8a2, muzzle: 0.19, wide: 1.12 },
      { size: 0.38, at: [-0.02, 0.1, 0.4], hinge: [0, 0.05, -0.42], lift: 0.42, raise: 0.02, seed: 11 },
      ({ f, pet, out }) => {
        // Up only half way: the eyes open last and close first.
        const sleepy = 0.45 + 0.35 * Math.sin(f.c * 0.8) + f.joy;
        pet.eyes.forEach(eye => { eye.scale.y = Math.max(0.08, eye.scale.y * clamp01(sleepy)); });
        const yawn = hold(f.act(2, 8, 1.8), 0.3);
        pet.head.rotation.x += 0.2 * (1 - clamp01(sleepy)) - yawn * 0.35;
        pet.head.scale.y = 1 + yawn * 0.1;
        for (const letter of z) {
          const i = letter.userData.i as number;
          const k = (f.t * 0.28 + i / 3) % 1;
          const on = (1 - out) * (1 - f.awake * 0.5);
          letter.visible = on > 0.05;
          letter.position.set(0.16 + k * 0.2 + Math.sin(k * 6) * 0.03, 0.46 + k * 0.42, 0.28);
          letter.scale.setScalar(bump(Math.sqrt(k)) * (1.5 + k * 1.6) * on);
          letter.rotation.z = Math.sin(k * 5 + i) * 0.25;
        }
      });
    return f => {
      peek(f);
      const k = breath.to(Math.sin(f.t * 1.15), f.dt);
      piece.size(hat, 1 + k * 0.012, 1 + k * 0.04, 1 + k * 0.012);
    };
  },

  /* Ladybirds on the tailored cap: one more on a day of study. They keep to the seams. */
  "s33v3-tailored-cap": piece => {
    const hat = piece.part("hat");
    const bugs = [0, 1, 2].map(i => {
      const bug = insect("ladybird");
      return { bug, holder: piece.bring(hat, group(bug.group)), i, fly: 1, to: i * 2, from: i * 2, up: 0.5 };
    });
    const at = (seam: number, up: number, out: THREE.Vector3) => {
      // The cap: an ellipsoid .515 x .253 x .46 about y .12.
      const a = (seam * Math.PI) / 4;
      const r = Math.cos(up);
      return out.set(Math.sin(a) * r * 0.515, 0.12 + Math.sin(up) * 0.253, Math.cos(a) * r * 0.46);
    };
    const a = new THREE.Vector3(), b = new THREE.Vector3(), next = new THREE.Vector3();
    const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
    const basis = new THREE.Matrix4();
    const FRONT = [0, 1, 7, 2, 6];
    return f => {
      bugs.forEach(one => {
        const { i } = one;
        one.holder.visible = i < 1 + Math.round(f.world.study * 2) || f.joy > 0.05 || i === 1;
        // It walks up its seam, and from the button it flies to another.
        if (one.fly >= 1) {
          one.up += f.dt * (0.05 + f.awake * 0.16) * (0.8 + hash(i) * 0.4);
          if (one.up > 1.25 || (f.joy > 0.7 && one.up > 0.5)) { one.fly = 0; one.from = one.to; one.to = FRONT[Math.floor(hash(f.t + i) * FRONT.length)]; }
        } else one.fly = Math.min(1, one.fly + f.dt * 0.55);
        const flying = one.fly < 1;
        at(one.from, Math.max(one.up, 0.5), a);
        at(one.to, 0.28, b);
        if (flying) {
          const e = smooth(one.fly);
          one.holder.position.lerpVectors(a, b, e);
          one.holder.position.y += Math.sin(e * Math.PI) * 0.3 + Math.sin(f.t * 11 + i) * 0.012;
          one.holder.position.z += Math.sin(e * Math.PI) * 0.18;
          one.holder.rotation.set(0, Math.sin(e * 6) * 1.2, 0.3);
          if (one.fly > 0.99) { one.up = 0.28; one.fly = 1; }
        } else {
          at(one.to, one.up, one.holder.position);
          at(one.to, one.up + 0.05, next);
          x.subVectors(next, one.holder.position).normalize();
          y.set(one.holder.position.x / 0.265, (one.holder.position.y - 0.12) / 0.064, one.holder.position.z / 0.212).normalize();
          z.crossVectors(x, y).normalize();
          y.crossVectors(z, x);
          one.holder.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
          one.holder.position.addScaledVector(y, 0.004);
        }
        one.holder.scale.setScalar(0.13);
        one.bug.fly(f, flying ? 1 : f.joy * 0.4);
      });
    };
  },

  /* A sloth in the canopy. It is on its way. */
  "s33v4-orbital-woven-canopy": piece => {
    const hat = piece.part("hat");
    const coat = furred(0x9b8467);
    const look = animal({ fur: 0xe7d9bd, pale: 0xf6ecd8, ears: "none", muzzle: 0.17, nose: 0x3a2a20, wide: 1.1 });
    const mask = furred(0x54412f);
    for (const side of [-1, 1]) {
      const patch = stained(mesh(shapes.sphere(1, 16, 12), mask, side * 0.27, 0.01, 0.38));
      patch.scale.set(0.075, 0.18, 0.14);
      patch.rotation.set(0, side * 0.5, side * 1.15);
      look.head.add(patch);
    }
    look.eyes.forEach(eye => { eye.position.z += 0.05; });
    look.head.add(lying(mesh(shapes.sphere(0.46, 20, 16), coat, 0, 0.06, -0.07), { from: [0, 0.3, 0.42], long: 1.5 }));
    // It hangs from the front of the brim by its arms, its back to her.
    const body = mesh(shapes.capsule(0.27, 0.34, 8, 18), coat, 0, -0.62, -0.08);
    const bib = mesh(shapes.sphere(0.22, 16, 12), furred(0xc9b592), 0, -0.6, 0.1);
    bib.scale.set(0.9, 1.35, 0.6);
    const claw = std(0xf0e4c8, 0, 0.5);
    const arms = [-1, 1].map(side => {
      const limb = mesh(shapes.capsule(0.08, 0.62, 4, 10), coat, 0, 0.36, 0);
      const arm = group(limb);
      for (const c of [-0.05, 0, 0.05]) { const one = mesh(shapes.capsule(0.017, 0.11, 3, 6), claw, c, 0.76, 0.04); one.rotation.x = 0.7; arm.add(one); }
      arm.position.set(side * 0.24, -0.42, -0.06);
      // Built held out: hung as it hangs, its arms are inside its head, and what is inside is no part of its skin.
      arm.rotation.z = side * -1.5;
      return arm;
    });
    const legs = [-1, 1].map(side => {
      const limb = mesh(shapes.capsule(0.085, 0.2, 4, 10), coat, 0, -0.14, 0.05);
      limb.rotation.x = -0.5;
      const leg = group(limb);
      for (const c of [-0.04, 0.04]) leg.add(mesh(shapes.capsule(0.016, 0.07, 3, 6), claw, c, -0.27, 0.16));
      leg.position.set(side * 0.16, -0.86, 0);
      return leg;
    });
    // From the chest down it leans out over her, or she would swallow it.
    const trunk = group(body, bib, ...legs);
    trunk.position.set(0, -0.2, 0.1);
    trunk.rotation.x = -0.72;
    for (const part of [body, bib, ...legs]) part.position.y += 0.2;
    const sloth = piece.bring(hat, group(group(trunk, ...arms, look.group)));
    // Its hair is long, and lies the way it hangs.
    sloth.userData.shaggy = 1.5;
    const bugs = new Motes(piece, hat, 6, shapes.sphere(0.01, 8, 6), std(0xfff3a0, 0, 0.3, { emissive: 0xffe66a, emissiveIntensity: 1 }));
    const glows = [0, 1, 2].map(() => new Glow(piece, hat, 0xffe98a, 0.14));
    return f => {
      // Hand over hand along the brim, so slowly, and back.
      const s = f.c * 0.13;
      const x = Math.sin(s) * 0.26;
      const z = 0.38 * Math.sqrt(1 - (x / 0.62) ** 2);
      const reach = Math.sin(s * 16);
      sloth.visible = true;
      sloth.scale.setScalar(0.3);
      sloth.position.set(x, -0.085 + Math.abs(reach) * 0.006, z + 0.085);
      sloth.rotation.set(-0.06, x * 0.8, Math.sin(f.t * 0.9) * 0.05 + reach * 0.05);
      look.live(f, 5, mix(0.06, 0.8, f.awake) + f.joy * 0.2);
      look.group.rotation.z = f.joy * 0.2 + Math.sin(f.c * 0.4) * 0.12;
      // One arm lets go to wave. It takes its time about that, too.
      const wave = clamp01(hold(f.act(4, 9, 5), 0.3) * f.awake + f.joy);
      arms.forEach((arm, i) => { arm.rotation.set(0.1, 0, (i ? -1 : 1) * 0.08 + reach * 0.1 * (i ? 1 : -1) - (i ? wave * (0.9 + Math.sin(f.t * 2.2) * 0.35) : 0)); });
      legs.forEach((leg, i) => { leg.rotation.set(Math.sin(f.t * 0.8 + i * 2) * 0.12, 0, (i ? 1 : -1) * 0.12); });
      bugs.show();
      for (let i = 0; i < 6; i += 1) {
        const a = f.t * (0.35 + hash(i) * 0.3) + i * 1.3;
        const on = Math.max(0, Math.sin(f.t * 1.6 + i * 2.1)) * mix(0.25, 1, f.night);
        const bx = Math.cos(a) * 0.5 * (0.5 + hash(i + 1) * 0.5), by = 0.2 + Math.sin(a * 1.7) * 0.16, bz = Math.sin(a) * 0.32;
        bugs.set(i, bx, by, bz, on);
        if (i < 3) { glows[i].sprite.position.set(bx, by, bz); glows[i].set(on * 0.8); }
      }
    };
  },

  /* A pika behind the ridge, bringing in the hay: a flower at a time. */
  "s33v4-orbital-felt-ridge": piece => {
    const hat = piece.part("hat");
    const look = animal({ fur: 0xc59a6b, pale: 0xf3e6cf, ears: "round", inner: 0x8f6a4b, muzzle: 0.19, wide: 1.15, paws: true });
    const stem = mesh(shapes.cylinder(0.012, 0.012, 0.5, 6), std(0x4f9a4a, 0, 0.6));
    stem.rotation.z = Math.PI / 2;
    const petals = std(0xff8fb1, 0, 0.5);
    const head = group(...Array.from({ length: 6 }, (_, i) => { const one = mesh(shapes.sphere(0.055, 10, 8), petals, 0, Math.cos(i * TAU / 6) * 0.07, Math.sin(i * TAU / 6) * 0.07); one.scale.x = 0.5; return one; }), mesh(shapes.sphere(0.045, 10, 8), std(0xf6c945, 0, 0.5), 0.02, 0, 0));
    head.position.set(0.28, 0, 0);
    const flower = group(stem, head);
    flower.position.set(0.04, -0.2, 0.58);
    look.head.add(flower);
    const pika = piece.bring(hat, group(look.group));
    // Where it comes up: left of the ridge, right of it, and over the top.
    const doors = [[0.3, 0.2, 0.24], [-0.32, 0.19, 0.22], [0.02, 0.42, -0.02]] as const;
    const up = new Spring(0, 1.9, 0.4);
    let door = 0;
    let timer = 0;
    return f => {
      timer += f.dt * (0.3 + f.awake * 0.7);
      const long = 4.6;
      if (timer > long || (f.joy > 0.7 && timer > 0.9 && timer < 3.4)) { if (timer > long) { door = (door + 1) % 3; timer = 0; } else timer = 3.6; }
      const want = timer > 0.5 && timer < 3.6 ? 1 : 0;
      const k = clamp01(up.to(want, f.dt));
      const [x, y, z] = doors[door];
      pika.visible = k > 0.03;
      pika.scale.setScalar(0.3);
      pika.position.set(x, y - (1 - k) * 0.24, z - (1 - k) * 0.12);
      pika.rotation.z = -x * 0.35;
      look.live(f, 2 + door, f.awake);
      // Every trip it has something new in its mouth.
      flower.visible = door !== 2;
      look.head.position.y = Math.sin(f.t * 11) * 0.012 * k;
    };
  },

  /* Ceres has a resident. It has come up to see the cap, and approves. */
  "s33v4-space-ceres": piece => {
    const hat = piece.part("hat");
    const skin = phys(0x9fe3b4, { roughness: 0.25, clearcoat: 0.8, sheen: 0.4 });
    const dome = mesh(shapes.sphere(0.42, 22, 16), skin);
    dome.scale.set(1, 0.95, 0.95);
    const body = mesh(shapes.capsule(0.2, 0.22, 6, 16), skin, 0, -0.5, 0);
    const arms = [-1, 1].map(side => {
      const arm = new Tendril(skin, 0.42, t => 0.045 * (1 - t * 0.3), 10, 7);
      arm.mesh.position.set(side * 0.18, -0.42, 0.04);
      arm.mesh.rotation.z = -side * 1.7;
      arm.mesh.userData.side = side;
      return arm;
    });
    const feelers = [-1, 1].map(side => {
      const feeler = new Tendril(skin, 0.34, t => 0.02 * (1 - t * 0.2), 10, 6);
      feeler.mesh.position.set(side * 0.16, 0.34, 0);
      feeler.mesh.rotation.z = -side * 0.35;
      return { feeler, side, tip: mesh(shapes.sphere(0.05, 12, 10), std(0xfff0a0, 0, 0.3, { emissive: 0xffe066, emissiveIntensity: 0.8 })) };
    });
    const green = piece.bring(hat, group(dome, body, ...arms.map(arm => arm.mesh), ...feelers.flatMap(({ feeler, tip }) => [feeler.mesh, tip])));
    const eye = new MiniEye(piece, green, [0, 0.02, 0.37], [0, 0, 1], 0.19, 4, 0x2f6b46);
    const lights = feelers.map(() => new Glow(piece, green, 0xffe98a, 0.5));
    const dust = new Puffs(piece, hat, 4, 0xaab4c0, 0.12);
    const rise = new Spring(0, 1.3, 0.4);
    return f => {
      const k = clamp01(rise.to(hold((f.c * 0.075 + 0.2) % 1, 0.12) * (0.5 + f.awake) + f.joy + f.fresh > 0.45 ? 1 : 0, f.dt));
      green.visible = k > 0.02;
      green.scale.setScalar(0.27);
      green.position.set(0.0, 0.05 + k * 0.33, 0.04);
      green.rotation.set(0, wander(f.c, 3) * 0.3, Math.sin(f.c * 1.7) * 0.08);
      eye.update(k * f.awake + k * 0.2, f);
      eye.group.scale.setScalar(0.19);
      const hello = hold(f.act(5, 6, 2.4), 0.2) * f.awake + f.joy;
      arms.forEach((arm, i) => arm.pose((i ? -1 : 1) * (hello * 1.2 + (i ? Math.sin(f.t * 9) * 0.5 * hello : 0)), 0.2, f.t * 2 + i, 0, 1, 0));
      feelers.forEach(({ feeler, side, tip }, i) => {
        const end = feeler.pose(side * 0.4 + Math.sin(f.t * 1.9 + i) * 0.25, 0.25, f.t * 2.4 + i, 0.3, 1, side * 0.5);
        tip.position.copy(end).applyEuler(feeler.mesh.rotation).add(feeler.mesh.position);
        lights[i].sprite.position.copy(tip.position);
        lights[i].set((0.3 + 0.5 * Math.max(0, Math.sin(f.t * 3 + i * Math.PI))) * k);
      });
      for (let i = 0; i < 4; i += 1) {
        const life = (f.t * 0.6 + i / 4) % 1;
        dust.set(i, k > 0.05 && k < 0.9 ? life : -1, (i - 1.5) * 0.09, 0.27 + life * 0.08, 0.14, 0.45);
      }
    };
  },
};
