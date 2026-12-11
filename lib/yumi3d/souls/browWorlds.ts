import * as THREE from "three";

import { TUBE_FRONT } from "../anatomy";
import { bake, glaze, group, mesh, phys, std } from "../outfitKit";
import { animal, MiniEye, Tendril } from "./creatures";
import { box, car, lampMaterial } from "./toys";
import { Glow, Motes, Puffs, Ripple } from "./props";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU, type Piece, type SoulBuilder } from "./soul";

/* =========================================================
   眉環上的小世界 · a place small enough to wear over an eye

   (Chi, 2026-12-10.) A brow bar is a bridge, a colonnade, a canyon, so it
   has its traffic: a train through the arches, cars over the bridge with
   their lamps on at night, water along the aqueduct, a rover across a
   canyon on Mars. They keep going while the piece naps, only slowly.

   Two frames: the pieces built by `brow()` are drawn front-on (x along the
   brow, y up it, z to the reader; the part called `world`). Station 33's
   first three are in the tube's ring frame (x up, y to the reader, z along).
   ========================================================= */

/** The front of her tube, in the ring frame (anatomy.ts). */
const TUBE_TOP = TUBE_FRONT;

/** An inchworm's arch: both ends down, the middle up by `k`. Returns its head. */
function archPose(worm: Tendril, k: number) {
  // Up at the tail, over, and down at the head.
  worm.mesh.rotation.z = -k * 0.9;
  return worm.pose(-k * 1.8, 0, 0).applyEuler(worm.mesh.rotation);
}

/** The five signal rings: the beads and where they sit. */
function signal(piece: Piece) {
  const beads = piece.all("bead");
  const ring = piece.part("ring");
  const home = ring.parent!;
  /** A bead put at an angle on the ring, `out` from it. */
  const place = (i: number, a: number, out = 0, z = 0) => {
    const { p } = piece.rest(beads[i]);
    piece.move(beads[i], Math.cos(a) * (0.16 + out) - p.x, Math.sin(a) * (0.16 + out) - p.y, z);
  };
  return { beads, ring, home, place, at: (i: number) => i * 0.65 + 0.35 };
}

/** The ring is open at its lower right, so nothing runs through the gap. */
const ARC_FROM = -0.5;
const ARC_TO = 3.7;

export const BROW_SOULS: Record<string, SoulBuilder> = {
  /* A jade inchworm lives between two jade beads, and is always on its way to the other one. */
  "s33-jade-hinge": piece => {
    const beads = piece.all("bead");
    const home = beads[0].parent!;
    const skin = phys(0xa8d3ac, { roughness: 0.3, clearcoat: 0.6 });
    const worm = new Tendril(skin, 0.17, t => 0.021 * (0.75 + 0.25 * Math.sin(Math.PI * t)), 14, 8);
    const holder = piece.bring(home, group(worm.mesh));
    // The limb grows along y and bends toward x: lie it along the brow (z), arching up it (x).
    holder.rotation.set(Math.PI / 2, 0, 0);
    const head = piece.bring(holder, mesh(new THREE.SphereGeometry(0.028, 16, 12), skin));
    const eyes = [new MiniEye(piece, head, [0.008, 0.006, -0.021], [0.2, 0.2, -1], 0.0145, 2, 0x2c4a33)];
    return f => {
      // Along and back: a stride is an arch that rises, then is paid out forward.
      const way = (f.c * 0.045) % 2;
      const there = way < 1;
      const along = there ? way : 2 - way;
      const steps = along * 9;
      const stride = steps - Math.floor(steps);
      const arch = bump(stride) * 1.35 + 0.12;
      const walked = (Math.floor(steps) + smooth(stride)) / 9;
      const z = mix(-0.19, 0.06, walked);
      const lift = 0.085 + 0.03 * Math.sin(Math.PI * clamp01((z + 0.25) / 0.5));
      holder.visible = true;
      holder.position.set(0.036, TUBE_TOP + lift + 0.008, z);
      // Its middle up, both feet down.
      const tip = archPose(worm, arch);
      head.visible = true;
      head.position.copy(tip);
      eyes.forEach(eye => eye.update(f.awake, f));
      beads.forEach((bead, i) => {
        const near = clamp01(1 - Math.abs(z - (i ? 0.18 : -0.2)) * 9);
        piece.size(bead, 1 + near * 0.12 + Math.sin(f.t * 1.5 + i * 2) * 0.02 + f.joy * 0.1);
        piece.turn(bead, f.c * 0.3 * (i ? 1 : -1), 0, 0);
      });
    };
  },

  /* A combination lock that has been trying numbers since it was made. */
  "s33-machined-lock": piece => {
    const nuts = piece.all("nut");
    const groove = piece.part("groove");
    const home = groove.parent!;
    const marker = piece.bring(home, box(0.03, 0.02, 0.03, std(0xd8452f, 0.2, 0.3, { emissive: 0xff5a3a, emissiveIntensity: 0.4 })));
    const { p: at } = piece.rest(groove);
    const glow = new Glow(piece, home, 0xffb27a, 0.16);
    const seam = piece.bring(home, box(0.024, 0.006, 0.31, lampMaterial(0xffd29a), at.x, at.y + 0.006, at.z));
    const slide = new Spring(0, 1.8, 0.55);

    const open = new Spring(0, 1.5, 0.5);
    const dial = [new Spring(0, 3, 0.35), new Spring(0, 3, 0.35)];
    return f => {
      const n = Math.floor(f.c / 1.15);
      const round = n % 7;
      const found = round === 6 || f.joy > 0.5;
      const z = slide.to(found ? 0 : (Math.floor(hash(n) * 7) - 3) * 0.043, f.dt);
      piece.move(groove, 0, 0.003, 0);
      marker.visible = true;
      marker.position.set(at.x, at.y + 0.012, at.z + z);
      nuts.forEach((nut, i) => piece.turn(nut, 0, dial[i].to((Math.floor(hash(n + i * 9) * 8) - 4) * (Math.PI / 3), f.dt), 0));
      const k = clamp01(open.to(found ? 1 : 0, f.dt));
      seam.visible = k > 0.03;
      seam.scale.set(1 + k * 0.6, 1, k);
      glow.sprite.position.copy(marker.position);
      glow.set(0.25 + k * 0.6);
    };
  },

  /* Three pearls playing leapfrog along the arch. */
  "s33-pearl-arch": piece => {
    const pearls = piece.all("pearl");
    const eyes = pearls.map((pearl, i) => new MiniEye(piece, pearl, [0.004, 0.061, 0], [0, 1, 0], 0.03, i * 3 + 1, 0x6b5c46));
    for (const eye of eyes) eye.group.rotateZ(-Math.PI / 2);
    const place = [0, 1, 2];
    let turn = -1;
    return f => {
      const beat = f.c / 2.1;
      const n = Math.floor(beat);
      const k = clamp01((beat - n) * 1.7);
      if (n !== turn) {
        // The one that just jumped is home; the next is the one at the back.
        if (turn >= 0) for (let i = 0; i < 3; i += 1) place[i] = (place[i] + 1) % 3;
        turn = n;
      }
      pearls.forEach((pearl, i) => {
        const here = piece.rest(pearls[place[i]]).p;
        const next = piece.rest(pearls[(place[i] + 1) % 3]).p;
        const mine = piece.rest(pearl).p;
        const jumping = place[i] === 2;
        const e = smooth(k);
        const over = jumping ? bump(k) * 0.16 : 0;
        piece.move(pearl, mix(here.x, next.x, e) - mine.x + over * 0.6, mix(here.y, next.y, e) - mine.y + over, mix(here.z, next.z, e) - mine.z);
        const squash = jumping ? bump(clamp01((k - 0.85) * 7)) * 0.16 : 0;
        piece.size(pearl, 1 + squash, 1 - squash, 1 + squash);
        eyes[i].update(clamp01(f.awake * 1.3 - i * 0.12) * (jumping && k < 1 ? 1 : 1), f);
      });
    };
  },

  /* Taiwan: three lanterns let go into the evening, one after another. */
  "tw-signal-brow": piece => {
    const { beads, ring, home, place, at } = signal(piece);
    const paper = std(0xff9a5a, 0, 0.7, { emissive: 0xff7a35, emissiveIntensity: 0.7 });
    const shape = new THREE.CylinderGeometry(0.026, 0.019, 0.044, 10);
    const lanterns = [0, 1, 2].map(i => ({ one: piece.bring(home, mesh(shape, paper)), glow: new Glow(piece, home, 0xffb066, 0.17), i }));
    return f => {
      piece.turn(ring, 0, 0, Math.sin(f.c * 0.4) * 0.06);
      beads.forEach((_, i) => place(i, at(i) + Math.sin(f.c * 0.8 + i * 0.9) * 0.05, f.joy * 0.02 * Math.sin(f.t * 18 + i), 0));
      lanterns.forEach(({ one, glow, i }) => {
        const k = (f.c * 0.085 + i / 3) % 1;
        const size = hold(k, 0.18);
        const a = 1.9 + i * 0.35;
        one.visible = size > 0.02;
        one.scale.setScalar(size * (1 + f.joy * 0.2));
        one.position.set(Math.cos(a) * 0.16 + Math.sin(f.t * 0.7 + i * 2) * 0.03 * k, Math.sin(a) * 0.16 + 0.03 + k * 0.34, 0.07);
        one.rotation.z = Math.sin(f.t * 1.1 + i) * 0.14;
        glow.sprite.position.copy(one.position);
        glow.set(size * (0.6 + Math.sin(f.t * 5 + i * 2) * 0.12));
      });
    };
  },

  /* America: a comet runs the ring, and goes off like the Fourth of July. */
  "us-signal-brow": piece => {
    const { beads, ring, home, place, at } = signal(piece);
    const sparks = [new Motes(piece, home, 12, new THREE.OctahedronGeometry(0.011, 0), lampMaterial(0xff5c5c)), new Motes(piece, home, 12, new THREE.OctahedronGeometry(0.011, 0), lampMaterial(0x8fc4ff))];
    const comet = new Motes(piece, home, 9, new THREE.SphereGeometry(0.02, 12, 8), lampMaterial(0xfff2d0));
    const glow = new Glow(piece, home, 0xffe7b8, 0.24);
    return f => {
      piece.turn(ring, 0, 0, 0);
      const k = (f.c * 0.28) % 1;
      const run = clamp01(k / 0.62);
      const boom = k > 0.62 ? (k - 0.62) / 0.38 : -1;
      const a = mix(ARC_TO, ARC_FROM, smooth(run));
      comet.show(true);
      for (let i = 0; i < 9; i += 1) {
        const b = Math.min(ARC_TO, a + i * 0.07);
        comet.set(i, Math.cos(b) * 0.16, Math.sin(b) * 0.16, 0.055, run < 1 && run > 0 ? (1 - i / 9) * Math.min(1, run * 8) : 0);
      }
      glow.sprite.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.06);
      glow.set(run < 1 ? 0.8 : 0);
      const x = Math.cos(ARC_FROM) * 0.2, y = Math.sin(ARC_FROM) * 0.2 + 0.03;
      sparks.forEach((burst, s) => {
        const b = boom - s * 0.12;
        burst.show(b > 0 && f.awake > 0.2);
        for (let i = 0; i < 12; i += 1) {
          const c = (i / 12) * TAU + s * 0.26;
          const r = (1 - (1 - b) ** 3) * (0.17 - s * 0.05);
          burst.set(i, x + Math.cos(c) * r, y + Math.sin(c) * r - b * b * 0.06, 0.08, b > 0 ? (1 - b) * 1.1 : 0, b * 4, i, 0);
        }
      });
      beads.forEach((_, i) => place(i, at(i), bump(clamp01(1 - Math.abs(a - at(i)) * 2)) * 0.035 + f.joy * 0.03, 0));
    };
  },

  /* France: the three beads waltz, and a balloon goes over. */
  "fr-signal-brow": piece => {
    const { beads, ring, home, place, at } = signal(piece);
    const striped = [0x355b9c, 0xf3ecdd, 0xd35455].map(colour => phys(colour, { roughness: 0.5, sheen: 0.6, side: THREE.DoubleSide }));
    const balloon = piece.bring(home, group());
    for (let i = 0; i < 9; i += 1) {
      const gore = mesh(new THREE.SphereGeometry(0.055, 4, 12, (i / 9) * TAU, TAU / 9, 0, Math.PI * 0.8), striped[i % 3]);
      balloon.add(gore);
    }
    balloon.add(box(0.026, 0.02, 0.026, std(0x8a5c33, 0, 0.8), 0, -0.088));
    for (const side of [-1, 1]) balloon.add(box(0.003, 0.04, 0.003, std(0x8a5c33, 0, 0.8), side * 0.011, -0.062));
    const flame = new Glow(piece, balloon, 0xffc47a, 0.12, [0, -0.05, 0]);
    return f => {
      // One-two-three: a step out on the first beat, two small ones after.
      const bar = f.c * 1.15;
      piece.turn(ring, 0, 0, Math.sin(bar * TAU / 6) * 0.1);
      beads.forEach((bead, i) => {
        const beat = (bar + i / 3) % 1;
        const a = at(i) + Math.sin(bar * TAU / 6 + i * 0.4) * 0.12 * f.awake;
        place(i, a, Math.sin(beat * TAU) * 0.022 * (0.3 + f.awake), Math.cos(beat * TAU) * 0.03 * f.awake);
        piece.size(bead, 1 + bump(clamp01(beat * 3)) * 0.14 * f.awake + f.joy * 0.1);
      });
      const k = (f.c * 0.05) % 1;
      const size = hold(k, 0.12);
      balloon.visible = size > 0.02;
      balloon.scale.setScalar(size);
      balloon.position.set(mix(-0.26, 0.3, k), 0.14 + Math.sin(k * Math.PI) * 0.14 + Math.sin(f.t * 1.1) * 0.012, 0.1);
      balloon.rotation.set(0.1, f.t * 0.25, Math.sin(f.t * 0.8) * 0.07);
      flame.set(Math.max(0, Math.sin(f.t * 2.3)) * 0.8);
    };
  },

  /* Italy: the beads are on the water, and a gondola goes between them. */
  "it-signal-brow": piece => {
    const { beads, ring, home, place, at } = signal(piece);
    const hull = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.085, 0.05, 0), new THREE.Vector3(-0.055, 0.008, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.055, 0.008, 0), new THREE.Vector3(0.085, 0.045, 0)]);
    const black = glaze(0x14161b, 0.15);
    const boat = piece.bring(home, group(mesh(new THREE.TubeGeometry(hull, 24, 0.014, 8, false), black), box(0.06, 0.008, 0.022, glaze(0xb4232a, 0.3), 0, 0.012)));
    boat.add(mesh(new THREE.SphereGeometry(0.012, 10, 8), std(0xe0a77d, 0, 0.6), -0.05, 0.062), mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.036, 8), std(0xf3ecdd, 0, 0.7), -0.05, 0.036), mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 12), std(0xe5c777, 0, 0.7), -0.05, 0.072));
    const oar = group(box(0.004, 0.11, 0.004, std(0x8a5c33, 0, 0.6), 0, -0.03));
    oar.position.set(-0.04, 0.05, 0.02);
    boat.add(oar);
    const wake = [0, 1].map(() => new Ripple(piece, home, 0x9fd9e6, 0.02, 0.1));
    return f => {
      piece.turn(ring, 0, 0, Math.sin(f.c * 0.9) * 0.05);
      beads.forEach((_, i) => place(i, at(i) + Math.sin(f.c * 1.3 - i * 1.1) * 0.06, Math.sin(f.c * 1.3 - i * 1.1 + 1) * 0.016, 0));
      const k = (f.c * 0.06) % 1;
      const size = hold(k, 0.12);
      // Along the inside of the ring, where the water would lie.
      const x = mix(-0.15, 0.15, k);
      boat.visible = size > 0.02;
      boat.scale.setScalar(size * 1.15);
      boat.position.set(x, -0.04 + Math.sin(f.c * 1.6) * 0.008, 0.085);
      boat.rotation.set(0.1, Math.sin(f.c * 0.5) * 0.2, Math.sin(f.c * 1.6 + 1) * 0.08);
      const row = f.c * 1.6;
      oar.rotation.set(0.5 + Math.sin(row) * 0.3, 0, Math.cos(row) * 0.6);
      wake.forEach((one, i) => {
        one.mesh.position.set(x - 0.03, -0.05, 0.07);
        one.mesh.rotation.x = -1.2;
        one.set(size > 0.5 ? (f.c * 0.5 + i * 0.5) % 1 : -1, 0.55);
      });
    };
  },

  /* Spain: the three stamp a compás, and the ring answers. */
  "es-signal-brow": piece => {
    const { beads, ring, home, place, at } = signal(piece);
    const rings = [0, 1, 2].map(() => new Ripple(piece, home, 0xffb14a, 0.04, 0.13));
    const skirt = phys(0xc2262f, { roughness: 0.5, sheen: 1, side: THREE.DoubleSide });
    const frill = mesh(new THREE.ConeGeometry(0.075, 0.1, 22, 3, true), skirt);
    const soft = piece.soft(frill);
    const dancer = piece.bring(home, group(frill, mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.05, 10), glaze(0x1a1a1f), 0, 0.066), mesh(new THREE.SphereGeometry(0.016, 12, 10), std(0xd89b73, 0, 0.6), 0, 0.104), mesh(new THREE.SphereGeometry(0.011, 8, 6), std(0x171012, 0, 0.4), 0, 0.114, -0.012)));
    // Twelve quavers; the accents fall on 3, 6, 8, 10 and 12.
    const ACCENTS = [0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1];
    let spin = 0;
    return f => {
      const q = f.c * 3.1;
      const n = Math.floor(q) % 12;
      const k = q % 1;
      const hit = ACCENTS[n] * (1 - k) ** 2 * mix(0.35, 1, f.awake);
      const who = n % 3;
      beads.forEach((bead, i) => {
        const up = i === who ? bump(k) * 0.04 * f.awake : 0;
        place(i, at(i), up, 0);
        piece.size(bead, 1 + (i === who ? hit * 0.3 : 0));
        rings[i].mesh.position.copy(bead.position).setZ(0.07);
        rings[i].set(i === who && ACCENTS[n] ? k : -1, 0.7 * f.awake);
      });
      piece.turn(ring, 0, 0, hit * 0.05 * (n % 2 ? 1 : -1));
      spin += f.dt * (0.6 + hit * 12 + f.joy * 10);
      dancer.visible = true;
      dancer.position.set(-0.005, -0.045 + bump(k) * ACCENTS[n] * 0.014, 0.075);
      dancer.rotation.set(0.12, spin, Math.sin(f.c * 1.5) * 0.1);
      soft.apply((out, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
          const low = clamp01(0.5 - y / 0.1);
          const a = Math.atan2(z, x);
          const wave = 1 + low * (Math.sin(a * 5 + spin * 2) * 0.16 + hit * 0.45);
          out[i * 3] = x * wave; out[i * 3 + 1] = y + low * (hit * 0.025 + Math.sin(a * 5 + spin) * 0.008); out[i * 3 + 2] = z * wave;
        }
      });
    };
  },

  /* A metro train, through both arches and away, with its windows lit. */
  "s33v3-metro-arch": piece => {
    const world = piece.part("world");
    const train = piece.bring(world, group());
    const paint = glaze(0xe9ecdf, 0.25), green = glaze(0x2f6f57, 0.2), window_ = lampMaterial(0xffe9b0);
    const coaches = [0, 1, 2].map(c => {
      const x = 0;
      const coach = group(box(0.126, 0.062, 0.04, paint, x, 0.01), box(0.127, 0.014, 0.041, green, x, -0.013));
      for (let w = 0; w < 3; w += 1) coach.add(box(0.026, 0.02, 0.042, window_, x - 0.037 + w * 0.037, 0.02));
      for (const w of [-0.04, 0.04]) { const wheel = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.042, 10), std(0x202428, 0.5, 0.4), x + w, -0.024); wheel.rotation.x = Math.PI / 2; coach.add(wheel); }
      bake(coach);
      coach.position.x = -c * 0.135;
      train.add(coach);
      return coach;
    });
    coaches[0].add(box(0.006, 0.012, 0.028, lampMaterial(0xfffbe6), 0.064, 0));
    const lamp = new Glow(piece, coaches[0], 0xfff3c0, 0.2, [0.08, 0, 0.02]);
    const eye = new MiniEye(piece, coaches[0], [0.052, 0.02, 0.022], [0.3, 0, 1], 0.017, 3);
    return f => {
      const k = (f.c * 0.13) % 1;
      // It slows for the station between the arches, and waits.
      const stop = k < 0.4 ? smooth(k / 0.4) * 0.5 : k < 0.6 ? 0.5 : 0.5 + smooth((k - 0.6) / 0.4) * 0.5;
      const x = mix(-0.34, 0.6, stop);
      train.visible = true;
      // It comes out of the dark at each end.
      for (const coach of coaches) {
        const size = smooth(clamp01((0.33 - Math.abs(coach.position.x + x)) / 0.07));
        coach.visible = size > 0.02;
        coach.scale.setScalar(size || 0.001);
      }
      train.position.set(x, 0.0 + Math.abs(Math.sin(x * 60)) * 0.002, 0);
      lamp.set(0.8);
      eye.update(f.awake, f);
      piece.move(world, 0, f.joy * Math.sin(f.t * 30) * 0.003, 0);
    };
  },

  /* A loggia, and the cat who thinks it is hers. */
  "s33v3-loggia-cuff": piece => {
    const world = piece.part("world");
    const fur = { fur: 0xe39a4f, pale: 0xfff1dd, ears: "point" as const, muzzle: 0.17 };
    const head = animal(fur);
    const coat = phys(0xe39a4f, { roughness: 0.85, sheen: 0.8 });
    const body = mesh(new THREE.CapsuleGeometry(0.026, 0.045, 6, 14), coat);
    body.rotation.z = Math.PI / 2;
    const legs = [-0.03, -0.018, 0.018, 0.03].map((x, i) => {
      const leg = group(mesh(new THREE.CapsuleGeometry(0.0065, 0.022, 4, 8), coat, 0, -0.016));
      leg.position.set(x, -0.016, i % 2 ? 0.012 : -0.012);
      return leg;
    });
    const tail = new Tendril(coat, 0.085, t => 0.0075 * (1 - t * 0.3), 12, 6);
    tail.mesh.position.set(-0.045, 0.01, 0);
    tail.mesh.rotation.z = 0.8;
    const cat = piece.bring(world, group(body, ...legs, tail.mesh, head.group));
    head.group.scale.setScalar(0.06);
    head.group.position.set(0.052, 0.03, 0.006);
    let x = -0.18;
    let goal = 0;
    let wait = 2;
    let face = 1;
    return f => {
      wait -= f.dt * (0.3 + f.awake);
      if (f.joy > 0.6) wait = Math.max(wait, 1.2);
      if (wait < 0 && Math.abs(goal - x) < 0.004) { goal = [-0.17, 0, 0.17][Math.floor(hash(f.t) * 3)]; wait = 2.4 + hash(f.t + 2) * 4; }
      const d = goal - x;
      const going = Math.abs(d) > 0.004;
      x += Math.sign(d) * Math.min(Math.abs(d), f.dt * 0.075 * (0.4 + f.awake));
      if (going) face += (Math.sign(d) - face) * Math.min(1, f.dt * 6);
      cat.visible = true;
      const walk = going ? f.t * 9 : 0;
      const sit = going ? 0 : 1 - f.awake;
      // Asleep she lies down in the arch she likes.
      cat.position.set(x, -0.034 - sit * 0.018 + (going ? Math.abs(Math.sin(walk)) * 0.003 : 0), 0.014);
      cat.scale.set(Math.abs(face) < 0.2 ? 0.2 * Math.sign(face || 1) : face, 1, 1);
      legs.forEach((leg, i) => { leg.rotation.z = going ? Math.sin(walk + (i % 2 ? Math.PI : 0) + (i > 1 ? 1 : 0)) * 0.6 : sit * (i > 1 ? 1.3 : -1.3); });
      tail.pose(0.5, 0.5, f.t * 2.2, 0.2, 1, -1.8 + Math.sin(f.c * 1.3) * 0.8);
      head.live(f, 3, f.awake);
      head.group.rotation.y = going ? 0.9 : 0;
    };
  },

  /* A memory cuff: a head runs along, and what it reads stays lit. */
  "s33v3-memory-cuff": piece => {
    const world = piece.part("world");
    const head = piece.part("head");
    const line = piece.part("line");
    const cells = new Motes(piece, world, 20, new THREE.BoxGeometry(0.02, 0.02, 0.008), std(0xaef2f5, 0, 0.3, { emissive: 0x74dfe8, emissiveIntensity: 0.9 }));
    const glow = new Glow(piece, world, 0xa4f1f6, 0.2);
    const bits = Array.from({ length: 20 }, (_, i) => (hash(i) > 0.5 ? 1 : 0));
    const lit = bits.slice();
    let x = -0.19;
    let way = 1;
    let last = -1;
    return f => {
      x += way * f.dt * (0.05 + f.awake * 0.15 + f.joy * 0.35);
      if (x > 0.18) { x = 0.18; way = -1; } else if (x < -0.19) { x = -0.19; way = 1; }
      piece.move(head, x + 0.19, Math.sin(f.t * 22) * 0.0012 * f.awake, 0);
      const column = Math.round((x + 0.145) / 0.034);
      if (column !== last && column >= 0 && column < 10) {
        // The more words kept today, the fuller it is.
        for (const row of [0, 1]) bits[column * 2 + row] = hash(column * 3 + row + Math.floor(f.t)) < 0.34 + f.world.study * 0.6 ? 1 : 0;
        last = column;
      }
      cells.show(true);
      for (let i = 0; i < 20; i += 1) {
        lit[i] += (bits[i] - lit[i]) * Math.min(1, f.dt * 9);
        cells.set(i, -0.145 + Math.floor(i / 2) * 0.034, -0.022 - (i % 2) * 0.03, 0.056, 0.25 + lit[i] * 0.75, 0, 0, 0);
      }
      piece.size(line, 1, 1 + Math.sin(f.t * 7) * 0.25 * f.awake, 1);
      glow.sprite.position.set(x, 0.02, 0.09);
      glow.set(0.35 + f.joy * 0.5);
    };
  },

  /* Two pylons holding hands across the gap. Light goes from one to the other and back. */
  "s33v3-phase-bridge": piece => {
    const world = piece.part("world");
    const pylons = piece.all("pylon");
    const arc = piece.part("arc");
    const cord = piece.soft(arc.children[0]);
    const eyes = pylons.map((pylon, i) => new MiniEye(piece, pylon, [0, 0.015, 0.063], [0, 0, 1], 0.026, i * 3 + 2, 0x9fe6f0));
    const glows = [0, 1].map(() => new Glow(piece, world, 0x9ff0ff, 0.2));
    const lean = new Spring(0, 1.6, 0.3);
    return f => {
      const k = lean.to(Math.sin(f.c * 0.8) * 0.5 * f.awake + f.joy, f.dt);
      pylons.forEach((pylon, i) => piece.turn(pylon, 0, (i ? 1 : -1) * -k * 0.12, (i ? 1 : -1) * k * 0.13));
      cord.apply((out, base) => {
        for (let i = 0; i < cord.count; i += 1) {
          const x = base[i * 3];
          const t = clamp01((x + 0.19) / 0.38);
          const stand = Math.sin(t * Math.PI);
          // A standing wave whose number of humps changes with its mood.
          const wave = Math.sin(t * Math.PI * (2 + Math.round(f.awake * 2))) * Math.sin(f.t * 7) * 0.02 * (0.3 + f.awake + f.joy * 2);
          out[i * 3] = x; out[i * 3 + 1] = base[i * 3 + 1] + wave + stand * k * 0.02; out[i * 3 + 2] = base[i * 3 + 2] + stand * k * 0.02;
        }
      });
      glows.forEach((glow, i) => {
        const t = ((f.c * 0.35 + i * 0.5) % 1);
        const s = i ? 1 - t : t;
        glow.sprite.position.set(mix(-0.19, 0.19, s), 0.055 * Math.sin(s * Math.PI), 0.055);
        glow.set(0.75 * Math.min(1, Math.sin(t * Math.PI) * 3));
      });
      eyes.forEach(eye => eye.update(f.awake, f));
    };
  },

  /* A suspension bridge at rush hour. At night its lamps come on one by one. */
  "s33v4-orbital-bridge": piece => {
    const world = piece.part("world");
    const cars = [0xffc93c, 0x3fa7d6, 0xf3efe6, 0x59c08a].map((colour, i) => ({ one: piece.bring(world, car(colour)), i }));
    const lamps = Array.from({ length: 7 }, (_, i) => new Glow(piece, world, 0xffdf9e, 0.1, [-0.21 + i * 0.07, 0.05 + Math.abs(Math.abs(-0.21 + i * 0.07) - 0) * 0.5, 0.05]));
    const beacons = [-0.16, 0.16].map(x => new Glow(piece, world, 0xff5a4a, 0.14, [x, 0.145, 0.03]));
    return f => {
      cars.forEach(({ one, i }) => {
        const east = i % 2 === 0;
        const k = (f.c * (0.085 + i * 0.012) + i * 0.27) % 1;
        one.visible = true;
        const x = mix(-0.27, 0.27, east ? k : 1 - k);
        const size = hold(k, 0.09);
        one.scale.set((east ? 1 : -1) * size, size, size);
        // Two lanes: the near one drives on the right.
        one.position.set(x, -0.027 + Math.abs(Math.sin(f.t * 9 + i)) * 0.001 + f.joy * Math.abs(Math.sin(f.t * 14 + i)) * 0.02, east ? 0.05 : 0.005);
      });
      lamps.forEach((lamp, i) => lamp.set(clamp01(Math.max(f.night, f.world.rain * 0.6) * 1.8 - i * 0.12) * 0.8));
      beacons.forEach((beacon, i) => beacon.set(Math.max(0, Math.sin(f.t * 1.8 + i * Math.PI)) * 0.8));
      piece.turn(world, 0, 0, Math.sin(f.t * 1.1) * 0.006 + f.joy * Math.sin(f.t * 12) * 0.02);
    };
  },

  /* Bamboo with a panda in it, eating the evidence. */
  "s33v4-orbital-bamboo": piece => {
    const world = piece.part("world");
    const look = animal({ fur: 0xf7f4ec, pale: 0xffffff, ears: "round", inner: 0x16181b, muzzle: 0.17, paws: true });
    const black = phys(0x191b1f, { roughness: 0.85, sheen: 0.5 });
    look.ears.forEach(ear => ear.traverse(child => { if (child instanceof THREE.Mesh) child.material = black; }));
    for (const side of [-1, 1]) {
      const patch = mesh(new THREE.SphereGeometry(0.12, 14, 10), black, side * 0.22, 0.06, 0.37);
      patch.scale.set(0.85, 1.15, 0.5);
      patch.rotation.z = side * 0.4;
      look.head.add(patch);
    }
    look.eyes.forEach(eye => { eye.position.z += 0.035; });
    look.paws.forEach(paw => { (paw as THREE.Mesh).material = black; });
    const panda = piece.bring(world, group(look.group));
    const green = phys(0x8bd450, { roughness: 0.35, clearcoat: 0.5 });
    const shoot = mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.1, 8), green);
    const snack = piece.bring(world, group(shoot));
    const leaves = [-1, 1].map(side => {
      const leaf = mesh(new THREE.SphereGeometry(0.026, 10, 6), green, side * 0.02, 0.048, 0);
      leaf.scale.set(1, 0.18, 0.4);
      leaf.rotation.z = side * 0.5;
      snack.add(leaf);
      return leaf;
    });
    const sway = new Tendril(green, 0.12, t => 0.006 * (1 - t * 0.5), 10, 6);
    piece.bring(world, sway.mesh).position.set(-0.2, 0.04, 0.01);
    const up = new Spring(0, 1.4, 0.45);
    return f => {
      const k = up.to(mix(0.55, 1, f.awake) + f.joy * 0.2, f.dt);
      panda.visible = true;
      panda.position.set(0.075, 0.005 + k * 0.075, 0.03);
      panda.scale.setScalar(0.135);
      const chew = Math.max(0, Math.sin(f.c * 0.7)) > 0.2 ? Math.abs(Math.sin(f.t * 7)) * f.awake : 0;
      look.live(f, 4, mix(0.06, 1, f.awake));
      look.head.scale.set(1 + chew * 0.05, 1 - chew * 0.06, 1);
      look.paws.forEach((paw, i) => { paw.position.y = -0.4 + chew * 0.06 * (i ? 1 : 0.4); });
      snack.visible = k > 0.5;
      const eaten = (f.c * 0.05) % 1;
      snack.position.set(0.1, 0.055 + k * 0.04 - eaten * 0.02, 0.1);
      snack.rotation.z = -0.85 + chew * 0.12;
      snack.scale.setScalar(1 - eaten * 0.65);
      leaves.forEach((leaf, i) => { leaf.rotation.z = (i ? 1 : -1) * (0.5 + chew * 0.2); });
      sway.mesh.visible = true;
      sway.pose(0.4 + Math.sin(f.t * 1.2) * 0.25, 0.15, f.t * 1.5, 0.2, 0.75 + f.world.rain * 0.25 + f.world.study * 0.25);
    };
  },

  /* Water along the aqueduct, and over the edge at the far end. */
  "s33v4-orbital-aqueduct": piece => {
    const world = piece.part("world");
    const water = phys(0x58c3dd, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 });
    const channel = mesh(new THREE.BoxGeometry(0.5, 0.014, 0.05, 40, 1, 2), water, 0, 0.127, -0.02);
    const soft = piece.soft(channel);
    piece.bring(world, channel);
    const fall = new Motes(piece, world, 26, new THREE.SphereGeometry(0.0105, 8, 6), water);
    const leaks = new Motes(piece, world, 6, new THREE.SphereGeometry(0.008, 8, 6), water);
    const splash = new Ripple(piece, world, 0x9ee6f5, 0.015, 0.07, [0.268, -0.14, 0.01]);
    const boat = piece.bring(world, group(mesh(new THREE.ConeGeometry(0.02, 0.045, 4), std(0xfaf6ea, 0, 0.8)), mesh(new THREE.BoxGeometry(0.05, 0.01, 0.024), std(0xfaf6ea, 0, 0.8), 0, -0.02)));
    return f => {
      const full = 0.6 + f.world.rain * 0.6 + f.joy * 0.5;
      channel.visible = true;
      soft.apply((out, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const x = base[i * 3], y = base[i * 3 + 1];
          out[i * 3] = x; out[i * 3 + 2] = base[i * 3 + 2];
          out[i * 3 + 1] = y > 0 ? y + (Math.sin(x * 42 - f.c * 6) * 0.004 + Math.sin(x * 23 - f.c * 4) * 0.004) * full + (full - 0.6) * 0.012 : y;
        }
      });
      fall.show(true);
      for (let i = 0; i < 26; i += 1) {
        const k = (f.c * 0.85 + i / 26) % 1;
        fall.set(i, 0.252 + k * 0.02 + (hash(i) - 0.5) * 0.012 * k, 0.125 - k * k * 0.27, -0.02 + (hash(i + 7) - 0.5) * 0.045, (0.7 + full * 0.5) * (1 - k * 0.35), 0, 0, 0, (0.9 + k * 1.1) * full * 1.3);
      }
      leaks.show(true);
      for (let i = 0; i < 6; i += 1) {
        const k = (f.c * (0.3 + hash(i) * 0.2) + hash(i + 3)) % 1;
        const x = [-0.15, 0.02, 0.16][i % 3] + (hash(i) - 0.5) * 0.04;
        leaks.set(i, x, 0.078 - Math.max(0, k - 0.4) ** 2 * 0.6, 0.012, k < 0.4 ? k * 2 : k < 0.97 ? 1 : 0);
      }
      splash.mesh.rotation.x = -1.25;
      splash.set((f.c * 1.1) % 1, 0.6);
      const go = (f.c * 0.06) % 1;
      boat.visible = go < 0.94;
      const over = Math.max(0, go - 0.88) / 0.06;
      boat.position.set(mix(-0.24, 0.25, Math.min(1, go / 0.88)) + over * 0.02, 0.158 + Math.sin(f.c * 4) * 0.004 - over * over * 0.2, -0.018);
      boat.rotation.set(0, Math.PI / 4, Math.sin(f.c * 3) * 0.1 - over * 1.4);
      boat.scale.setScalar(Math.min(1, go * 12));
    };
  },

  /* Three pieces of type setting a line by themselves, each one struck in turn. */
  "s33v4-orbital-letterpress": piece => {
    const types = piece.all("type");
    const world = piece.part("world");
    const springs = types.map(() => new Spring(0, 4, 0.3));
    const ink = new Motes(piece, world, 12, new THREE.SphereGeometry(0.007, 8, 6), std(0x1b2330, 0.1, 0.3));
    const marks = types.map((type, i) => piece.bring(world, (() => {
      // What each has printed: a ghost of its own face, floating off.
      const face = type.children[1] as THREE.Mesh;
      const copy = mesh(face.geometry, new THREE.MeshBasicMaterial({ color: [0xff6b76, 0xffd36a, 0x7fa4ff][i], transparent: true, opacity: 0, depthWrite: false }));
      copy.rotation.copy(face.rotation);
      return copy;
    })()));
    // A little rhythm, as a hand on a composing stick has.
    const ORDER = [0, 1, 2, 1, 0, 2, 2, 1];
    return f => {
      const q = f.c * 1.9;
      const n = Math.floor(q);
      const who = ORDER[n % ORDER.length];
      const k = q % 1;
      types.forEach((type, i) => {
        const s = springs[i].to(i === who && k < 0.45 ? 1 : f.joy * (i % 2 ? -0.6 : 0.6), f.dt) * f.awake;
        piece.move(type, 0, s * 0.028, s * 0.05);
        piece.turn(type, -s * 0.12, 0, Math.sin(f.c + i * 2) * 0.03);
        const mark = marks[i];
        const age = i === who ? k : -1;
        mark.visible = age > 0.25 && f.awake > 0.3;
        const e = clamp01((age - 0.25) / 0.75);
        mark.position.set((i - 1) * 0.15, e * 0.16, 0.09 + e * 0.05);
        mark.scale.setScalar(1 + e * 0.35);
        (mark.material as THREE.MeshBasicMaterial).opacity = (1 - e) * 0.75;
      });
      ink.show(f.awake > 0.3);
      for (let i = 0; i < 12; i += 1) {
        const a = hash(i + n) * TAU;
        const r = k * 0.09;
        ink.set(i, (who - 1) * 0.15 + Math.cos(a) * r, Math.sin(a) * r - k * k * 0.05, 0.07, k > 0.03 ? (1 - k) * (0.6 + hash(i)) : 0);
      }
    };
  },

  /* A loom that never stops: the shuttle goes over and under, and the cloth gives. */
  "s33v4-orbital-weft": piece => {
    const world = piece.part("world");
    const wefts = piece.all("weft");
    const warps = piece.all("warp");
    const softs = wefts.map(weft => piece.soft(weft.children[0]));
    const wood = glaze(0xa8652f, 0.3);
    const boat = mesh(new THREE.SphereGeometry(0.03, 18, 12), wood);
    boat.scale.set(1.7, 0.6, 0.6);
    const spool = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.045, 12), std(0xd13c8a, 0.1, 0.5), 0, 0.006, 0.014);
    spool.rotation.z = Math.PI / 2;
    const shuttle = piece.bring(world, group(boat, spool));
    return f => {
      const q = f.c * 0.42;
      const row = Math.floor(q) % 3;
      const k = q % 1;
      const way = Math.floor(q) % 2 ? -1 : 1;
      const x = mix(-0.27, 0.27, way > 0 ? smooth(k) : 1 - smooth(k));
      const weaving = Math.cos((x + 0.22) / 0.055 * Math.PI + row * Math.PI);
      shuttle.visible = true;
      shuttle.position.set(x, -0.07 + row * 0.07, 0.038 + weaving * 0.022);
      shuttle.rotation.set(0, weaving * 0.35, 0);
      softs.forEach((soft, r) => soft.apply((out, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const bx = base[i * 3];
          const near = r === row ? Math.exp(-(((bx - x) * 14) ** 2)) : 0;
          const breath = Math.sin(bx * 16 - f.c * 2.4 + r * 2) * 0.005 * (0.4 + f.awake) + f.joy * Math.sin(f.t * 24 + bx * 30) * 0.006;
          out[i * 3] = bx; out[i * 3 + 1] = base[i * 3 + 1] + breath; out[i * 3 + 2] = base[i * 3 + 2] + near * 0.014;
        }
      }));
      warps.forEach((warp, i) => {
        const near = Math.exp(-(((-0.18 + i * 0.09 - x) * 13) ** 2));
        piece.move(warp, 0, 0, near * 0.012);
        piece.turn(warp, near * 0.1, 0, Math.sin(f.c * 1.8 + i) * 0.04);
      });
    };
  },

  /* A rover crosses a Martian canyon on one beam. It checks first. */
  "s33v4-space-mars-bridge": piece => {
    const world = piece.part("world");
    const white = std(0xe9ecef, 0.3, 0.4);
    const dark = std(0x23272d, 0.3, 0.5);
    const wheels = [-0.026, 0, 0.026].flatMap(x => [-1, 1].map(side => {
      const wheel = mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.009, 10), dark, x, 0.0115, side * 0.02);
      wheel.rotation.x = Math.PI / 2;
      return wheel;
    }));
    const neck = group(box(0.006, 0.034, 0.006, white, 0, 0.017), box(0.02, 0.013, 0.016, white, 0.003, 0.038), mesh(new THREE.SphereGeometry(0.0052, 10, 8), glaze(0x14171b, 0.05), 0.013, 0.038, 0.004));
    neck.position.set(0.02, 0.03, 0);
    const panel = box(0.052, 0.004, 0.038, glaze(0x1c3f7a, 0.15), -0.008, 0.039);
    const rover = piece.bring(world, group(box(0.062, 0.014, 0.026, white, 0, 0.026), panel, neck, ...wheels));
    const lamp = new Glow(piece, rover, 0xfff2cf, 0.16, [0.045, 0.05, 0.01]);
    const dust = new Puffs(piece, world, 4, 0xd9825c, 0.07);
    const devil = new Puffs(piece, world, 6, 0xe0916b, 0.045);
    return f => {
      const q = f.c * 0.05;
      const there = Math.floor(q) % 2 === 0;
      const k = q % 1;
      // Up to the edge, a look down, then across.
      const path = k < 0.3 ? smooth(k / 0.3) * 0.33 : k < 0.44 ? 0.33 : 0.33 + smooth((k - 0.44) / 0.56) * 0.67;
      const s = there ? path : 1 - path;
      const x = mix(-0.2, 0.2, s);
      const ground = x < -0.08 ? 0.085 : x > 0.08 ? 0.09 : 0.0;
      const onBeam = Math.abs(x) < 0.09;
      const y = onBeam ? 0.06 : ground + 0.002 + Math.abs(Math.sin(x * 90)) * 0.004;
      rover.visible = true;
      rover.position.set(x, y, onBeam ? 0.08 : 0.05);
      rover.position.y += (f.joy > 0 ? Math.abs(Math.sin(f.t * 12)) * 0.012 * f.joy : 0);
      rover.scale.x = there ? 1 : -1;
      rover.rotation.z = onBeam ? Math.sin(f.t * 3) * 0.06 : Math.sin(x * 70) * 0.06;
      const looking = k > 0.3 && k < 0.44 ? 1 : 0;
      neck.rotation.set(0, Math.sin(f.c * (looking ? 2.6 : 0.8)) * 0.9, -looking * 0.35);
      const moving = k < 0.3 || k > 0.44 ? 1 : 0;
      wheels.forEach(wheel => { wheel.rotation.y = -x * 80 * (there ? 1 : -1) ; });
      lamp.set(0.3 + f.night * 0.5);
      for (let i = 0; i < 4; i += 1) {
        const life = (f.t * 0.7 + i / 4) % 1;
        dust.set(i, moving && !onBeam ? life : -1, x - (there ? 1 : -1) * (0.03 + life * 0.05), y + 0.008 + life * 0.02, 0.05, 0.5);
      }
      // A dust devil wanders about on the far wall.
      const dx = 0.17 + Math.sin(f.c * 0.4) * 0.05;
      for (let i = 0; i < 6; i += 1) {
        const a = f.t * 6 + i * 1.1;
        devil.set(i, 0.35 + Math.sin(f.t + i) * 0.1, dx + Math.cos(a) * 0.006 * (i + 1), 0.1 + i * 0.015, 0.02 + Math.sin(a) * 0.006 * (i + 1), 0.42 * f.awake, 0.6);
      }
    };
  },

  /* Under Europa's ice there is something large, and it is friendly. */
  "s33v4-space-europa-seam": piece => {
    const world = piece.part("world");
    const under = [0, 1, 2].map(() => new Glow(piece, world, 0x5cf2ee, 0.2));
    const plume = new Puffs(piece, world, 8, 0xe9fbff, 0.07);
    const skin = phys(0x2d6f8f, { roughness: 0.2, clearcoat: 1 });
    const fluke = new THREE.Shape();
    fluke.moveTo(0, 0); fluke.bezierCurveTo(0.012, 0.05, 0.03, 0.062, 0.075, 0.075); fluke.bezierCurveTo(0.05, 0.09, 0.02, 0.086, 0, 0.07);
    fluke.bezierCurveTo(-0.02, 0.086, -0.05, 0.09, -0.075, 0.075); fluke.bezierCurveTo(-0.03, 0.062, -0.012, 0.05, 0, 0);
    const tail = piece.bring(world, group(mesh(new THREE.ExtrudeGeometry(fluke, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 10 }), skin)));
    const rise = new Spring(0, 1.1, 0.5);
    return f => {
      const swim = Math.sin(f.c * 0.45) * 0.2;
      under.forEach((glow, i) => {
        const x = swim - i * 0.05 * Math.cos(f.c * 0.45);
        glow.sprite.position.set(x, 0.005 + Math.sin(x * 26) * 0.018, 0.05);
        glow.set((1 - i * 0.28) * 0.8);
      });
      // A wave of its tail now and then, through the seam, and a plume after.
      const wave = f.act(2, 9, 3);
      const want = hold(wave, 0.25) * f.awake + (f.joy > 0.4 ? 1 : 0);
      const k = clamp01(rise.to(want, f.dt));
      tail.visible = k > 0.03;
      tail.position.set(0.1, -0.005, 0.045);
      tail.scale.set(0.6 + k * 0.6, k * 1.5, 1);
      tail.rotation.set(0.25 + Math.sin(f.t * 2.2) * 0.25, 0, Math.sin(f.t * 1.6) * 0.22);
      for (let i = 0; i < 8; i += 1) {
        const life = (f.t * 0.45 + i / 8) % 1;
        plume.set(i, life, -0.13 + (hash(i) - 0.5) * 0.12 * life, 0.0 + life * 0.3, 0.05, (0.2 + 0.5 * Math.max(0, Math.sin(f.c * 0.6))) * f.awake + f.joy * 0.3, 1.4);
      }
    };
  },

  /* Aurelia's day is nine hours long: her arcs open like a lid, and the leaf goes up. */
  "s33v4-space-aurelia": piece => {
    const world = piece.part("world");
    const segments = piece.all("segment");
    const glass = piece.part("glass");
    const glow = new Glow(piece, world, 0xffc9b0, 0.5, [0, 0.07, 0.06]);
    const moths = new Motes(piece, world, 7, new THREE.OctahedronGeometry(0.009, 0), lampMaterial(0xffe2b8));
    const lid = new Spring(0, 0.8, 0.5);
    return f => {
      const day = 0.5 + 0.5 * Math.sin(f.c * 0.55);
      const k = lid.to(day * mix(0.5, 1, f.awake) + f.joy * 0.4, f.dt);
      segments.forEach((segment, i) => {
        piece.turn(segment, 0, 0, (i - 1.5) * k * 0.1 + Math.sin(f.c * 0.9 + i) * 0.025);
        piece.move(segment, 0, 0, Math.sin(f.c * 1.1 + i * 1.4) * 0.008);
      });
      piece.move(glass, 0, k * 0.055 + Math.sin(f.t * 1.4) * 0.006, k * 0.03);
      piece.turn(glass, 0, f.c * 0.8 + f.joy * Math.sin(f.t * 8), Math.sin(f.c * 0.7) * 0.16);
      glow.set(k * 0.55);
      moths.show(f.awake > 0.1);
      for (let i = 0; i < 7; i += 1) {
        const a = f.c * (0.7 + hash(i) * 0.6) + i * 0.9;
        moths.set(i, Math.cos(a) * 0.12 * (0.6 + hash(i + 2)), 0.08 + Math.sin(a * 1.3) * 0.07, 0.06 + Math.sin(a) * 0.05, f.awake * (0.7 + Math.sin(f.t * 5 + i) * 0.3) * k, a, a, 0);
      }
    };
  },
};
