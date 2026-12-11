import * as THREE from "three";

import { EYE_RADIUS } from "../anatomy";
import { extrude, group, heartPath, IRIS_RADIUS, mesh, phys, radialShape, std } from "../outfitKit";
import { blink, fish, gaze, insect, MiniEye, penguin, Tendril, turtle } from "./creatures";
import { Glow, Motes, Puffs, Ripple } from "./props";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU, wander, type Piece, type SoulBuilder, type SoulFrame } from "./soul";
import { box, car, lampMaterial } from "./toys";

/* =========================================================
   有情緒的眼睛 · eyes that feel something (Chi, 2026-12-10)

   Pupils and irises are drawn on the eyeball (+Z out through its middle, its
   surface at EYE_RADIUS) and close with her blink; eyewear stands in front
   at about z = 0.75. An iris also moves her own pupil (`f.eye.pupil`): it
   narrows in the light, widens in the dark and when she is moved, as
   anyone's does. Its painted fibres are stirred by moving the picture on
   the cap (`Soft.redraw`), never by painting again.
   ========================================================= */

/** How far out the eyeball's surface is, `r` from the middle of the eye. */
const out = (r: number, lift = 1.02) => Math.sqrt(Math.max(0, (EYE_RADIUS * lift) ** 2 - r * r));

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
const BASIS = new THREE.Matrix4();
/** Stands a thing on the eyeball at (r, a): its +Y out of the eye, its +X heading `turn` from the way round. */
function standOn(object: THREE.Object3D, r: number, a: number, turn = 0, lift = 1.02) {
  object.position.set(Math.cos(a) * r, Math.sin(a) * r, out(r, lift));
  Y.copy(object.position).normalize();
  X.set(-Math.sin(a) * Math.cos(turn) + Math.cos(a) * Math.sin(turn), Math.cos(a) * Math.cos(turn) + Math.sin(a) * Math.sin(turn), 0);
  X.addScaledVector(Y, -X.dot(Y)).normalize();
  Z.crossVectors(X, Y);
  object.quaternion.setFromRotationMatrix(BASIS.makeBasis(X, Y, Z));
}

/** What a pupil does with light and with feeling. */
function reflex(f: SoulFrame, seed: number, feel = 1) {
  const light = mix(0.9, 1.16, f.night);
  f.eye.pupil = light + f.joy * 0.26 * feel + wander(f.c * 1.3, seed) * 0.05 + (1 - f.awake) * 0.04;
}

/** Breath on a lens, wiped from the middle outward. */
class Fog {
  private readonly material: THREE.MeshBasicMaterial;
  private readonly mesh: THREE.Mesh;
  private readonly rings: number;
  constructor(piece: Piece, parent: THREE.Object3D, private readonly radius: number, at: readonly [number, number, number]) {
    this.rings = 5;
    this.material = new THREE.MeshBasicMaterial({ color: 0xf4f8fb, transparent: true, opacity: 0, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.RingGeometry(0.001, radius, 40, this.rings), this.material);
    this.mesh.position.set(...at);
    piece.bring(parent, this.mesh);
  }
  set(amount: number, cleared: number) {
    this.mesh.visible = amount > 0.01 && cleared < 0.98;
    if (!this.mesh.visible) return;
    this.material.opacity = amount;
    const { position } = this.mesh.geometry.attributes;
    for (let j = 0; j <= this.rings; j += 1) {
      const r = mix(Math.max(0.001, cleared * this.radius), this.radius, j / this.rings);
      for (let i = 0; i <= 40; i += 1) position.setXY(j * 41 + i, Math.cos((i / 40) * TAU) * r, Math.sin((i / 40) * TAU) * r);
    }
    position.needsUpdate = true;
  }
}

const heartGeometry = (k: number) => extrude(heartPath(new THREE.Shape(), k) as THREE.Shape, 0.02 * k * 4, 0.02 * k, 10);

/** Lub-dub: two beats and a rest. */
const heartbeat = (t: number) => { const k = ((t % 1) + 1) % 1; return Math.exp(-((k - 0.1) ** 2) * 260) + 0.62 * Math.exp(-((k - 0.3) ** 2) * 260); };

export const EYE_SOULS: Record<string, SoulBuilder> = {
  // ------------------------------------------------------------- pupils

  /* Tonight's moon, the real one. A touch runs the whole month through. */
  "moon-pupil": piece => {
    const crescent = piece.part("pupil");
    piece.rest(crescent);
    const root = crescent.parent!;
    const ROWS = 28, COLS = 8, R = 0.3;
    // The night side is her pupil; the lit side is the moon herself.
    const gold = std(0xf0c45e, 0, 0.6, { emissive: 0xd9a03a, emissiveIntensity: 0.4, side: THREE.DoubleSide });
    const geometry = new THREE.PlaneGeometry(1, 1, COLS, ROWS);
    const lit = piece.bring(root, mesh(geometry, gold));
    lit.frustumCulled = false;
    const rim = piece.bring(root, mesh(new THREE.TorusGeometry(R, 0.007, 8, 64), std(0x2b3558, 0.3, 0.3), 0, 0, out(R, 1.03)));
    // The rest of her, by earthshine: the pupil always reads.
    const shade = piece.bring(root, new THREE.Mesh(new THREE.SphereGeometry(EYE_RADIUS * 1.012, 40, 8, 0, TAU, 0, Math.asin(R / EYE_RADIUS)), std(0x0b0f1d, 0.2, 0.25, { envMapIntensity: 0.6 })));
    shade.rotation.x = Math.PI / 2;
    const halo = new Glow(piece, root, 0xdfe6ff, 0.95, [0, 0, EYE_RADIUS * 1.08]);
    const stars = new Motes(piece, root, 5, new THREE.OctahedronGeometry(0.02, 0), lampMaterial(0x8fa6e6));
    let shown = 0.88;
    let drawn = -1;
    let extra = 0;
    let wasGlad = false;
    const draw = (phase: number) => {
      const p = ((phase % 1) + 1) % 1;
      const waxing = p < 0.5;
      const c = Math.cos(p * TAU);
      const { position, normal } = geometry.attributes;
      for (let j = 0; j <= ROWS; j += 1) {
        const y = R * Math.cos((j / ROWS) * Math.PI);
        const limb = Math.sqrt(Math.max(0, R * R - y * y));
        const from = waxing ? c * limb : -limb;
        const to = waxing ? limb : -c * limb;
        for (let i = 0; i <= COLS; i += 1) {
          const x = mix(from, to, i / COLS);
          const r = Math.hypot(x, y);
          const z = out(r, 1.055);
          position.setXYZ(j * (COLS + 1) + i, x, y, z);
          normal.setXYZ(j * (COLS + 1) + i, x / z * 0.8, y / z * 0.8, 1);
        }
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
    };
    return f => {
      crescent.visible = false;
      lit.visible = rim.visible = shade.visible = true;
      if (f.joy > 0.6 && !wasGlad) extra += 1;
      wasGlad = f.joy > 0.3;
      // Forward only, as the month goes.
      let ahead = f.world.moon + extra - shown;
      if (extra) ahead = Math.max(0, f.world.moon + extra - shown);
      else if (Math.abs(ahead) > 0.5) ahead -= Math.sign(ahead);
      shown += ahead * Math.min(1, f.dt * 1.1) * 1;
      if (extra && shown > 1.2 + f.world.moon) { shown -= 1; extra -= 1; }
      if (Math.abs(shown - drawn) > 0.0015) { draw(shown); drawn = shown; }
      const tilt = Math.sin(f.c * 0.35) * 0.14;
      lit.rotation.z = tilt;
      const s = 1 + f.joy * 0.08 + Math.sin(f.t * 1.2) * 0.015;
      for (const part of [lit, rim, shade]) part.scale.setScalar(1);
      lit.scale.set(s, s, 1);
      // As bright as there is of it tonight.
      halo.set((0.12 + 0.4 * (0.5 - 0.5 * Math.cos(shown * TAU))) * f.night + f.joy * 0.2);
      stars.show();
      for (let i = 0; i < 5; i += 1) {
        const a = 0.7 + i * 1.23 + f.c * 0.03;
        stars.set(i, Math.cos(a) * 0.42, Math.sin(a) * 0.42, out(0.42, 1.04), (0.25 + 0.75 * Math.max(0, Math.sin(f.t * 1.7 + i * 2.3))) * (0.35 + f.night * 0.65), 0, 0, f.t * 0.6 + i);
      }
    };
  },

  /* A slit in the sun, a moon in the dark. When something moves, it pounces. */
  "cat-pupil": piece => {
    const pupil = piece.part("pupil");
    const iris = piece.soft(piece.part("iris"));
    const wide = new Spring(1, 2.2, 0.75);
    const want = { x: 0, y: 0 };
    let before = 0;
    let hunt = 0;
    return f => {
      gaze(f, pupil, 3, want);
      const moved = Math.abs(want.x - before) / Math.max(f.dt, 1e-3);
      before = want.x;
      hunt = Math.max(hunt - f.dt * 0.5, clamp01(moved * 0.25 - 0.2), f.joy);
      const open = wide.to(mix(0.5, 2.5, f.night) + hunt * 2.6 + (1 - f.awake) * -0.12 + wander(f.c, 4) * 0.12, f.dt);
      piece.size(pupil, Math.max(0.3, open), 1 + (open - 1) * -0.03, 1);
      piece.turn(pupil, 0, 0, wander(f.c * 0.4, 8) * 0.06);
      // The fibres are drawn in with it.
      iris.redraw((r, a, o) => { o.r = r + (1 - r) * r * (open - 1) * -0.22; o.a = a + Math.sin(a * 3 + f.c * 0.6) * 0.03; });
    };
  },

  /* A brilliant that turns itself to find the light, and throws it about. */
  "diamond-pupil": piece => {
    const gem = piece.part("gem");
    const root = gem.parent!;
    const pivot = piece.pivot([gem], [0, 0, EYE_RADIUS * 1.02]);
    const COLOURS = [0xff7d7d, 0xffe27a, 0x8dffb5, 0x8fd0ff, 0xd5a3ff];
    const fire = COLOURS.map(colour => new Motes(piece, root, 4, new THREE.OctahedronGeometry(0.022, 0), lampMaterial(colour)));
    const flash = new Glow(piece, root, 0xe9f6ff, 0.7, [0.06, 0.08, EYE_RADIUS * 1.2]);
    const spin = new Spring(0, 1.1, 0.6);
    return f => {
      const step = Math.floor(f.c / 2.6);
      const turn = spin.to(step * (Math.PI / 4) + (f.joy > 0.3 ? Math.PI / 2 : 0), f.dt);
      piece.turn(pivot, Math.sin(f.c * 0.9) * 0.22, Math.cos(f.c * 0.7) * 0.26, turn);
      const beat = heartbeat(f.t * 0.9) * 0.05;
      piece.size(pivot, 1 + beat + f.joy * 0.12);
      // Dispersion: each colour leaves at its own angle.
      const near = 1 - Math.abs(((f.c / 2.6) % 1) - 0.35) * 3;
      flash.set(clamp01(near) * 0.9 + f.joy * 0.5, 0.6 + clamp01(near) * 0.5);
      fire.forEach((set, c) => {
        set.show();
        for (let i = 0; i < 4; i += 1) {
          const a = turn * 1.7 + (i / 4) * TAU + c * 0.14;
          const r = 0.3 + 0.09 * Math.sin(f.c * 1.4 + i + c * 0.4);
          set.set(i, Math.cos(a) * r, Math.sin(a) * r, out(r, 1.05), clamp01(0.35 + Math.sin(f.t * 3 + c * 1.7 + i * 2.6) * 0.8) * (0.4 + f.awake * 0.6), f.t, f.t * 1.3, 0);
        }
      });
    };
  },

  /* Clover sleeps: its leaves fold when it naps and at night. Some days it grows a fifth. */
  "clover-pupil": piece => {
    const leaves = piece.all("leaf");
    const root = leaves[0].parent!;
    const fifth = piece.bring(root, group(mesh((leaves[0] as THREE.Mesh).geometry.clone(), (leaves[0] as THREE.Mesh).material as THREE.Material)));
    const lucky = new Spring(0, 1.6, 0.4);
    const folds = leaves.map(() => new Spring(0, 1.4, 0.5));
    const bug = insect("ladybird");
    const visitor = piece.bring(root, group(bug.group));
    return f => {
      leaves.forEach((leaf, i) => {
        const fold = folds[i].to((1 - f.awake) * 0.95 - f.joy * 0.35, f.dt);
        const breeze = Math.sin(f.t * 1.3 + i * 1.7) * 0.07;
        // Each folds along its own stem, toward the reader.
        const a = (i / 4) * TAU + Math.PI / 4 + Math.PI / 2;
        piece.turn(leaf, 0, 0, breeze + Math.sin(f.c * 0.5 + i) * 0.05);
        leaf.rotation.x = -Math.sin(a) * fold * -0.75;
        leaf.rotation.y = -Math.cos(a) * fold * 0.75;
        piece.size(leaf, 1 - fold * 0.16 + f.joy * 0.1);
      });
      const k = clamp01(lucky.to(f.world.study > 0.5 || f.joy > 0.4 ? 1 : 0, f.dt));
      fifth.visible = k > 0.03;
      fifth.position.set(0, 0, EYE_RADIUS * 1.02);
      fifth.scale.setScalar(k * 0.78);
      fifth.rotation.z = Math.sin(f.t * 1.1) * 0.1;
      const walk = f.c * 0.22;
      visitor.visible = true;
      standOn(visitor, 0.4, walk, Math.sin(f.c * 0.8) * 0.2, 1.02);
      visitor.scale.setScalar(0.085);
      bug.fly(f, f.joy * 0.6);
    };
  },

  /* A plum opens in the cold. The colder, the more. */
  "plum-pupil": piece => {
    const flower = piece.part("pupil");
    const stamen = piece.part("stamen");
    const root = flower.parent!;
    const soft = piece.soft(flower);
    const threads = new Motes(piece, root, 14, new THREE.CylinderGeometry(0.004, 0.006, 1, 5), std(0xf0d9a0, 0.2, 0.4));
    const anthers = new Motes(piece, root, 14, new THREE.SphereGeometry(0.0125, 8, 6), lampMaterial(0xf6c95a));
    const fall = new Motes(piece, root, 5, new THREE.SphereGeometry(0.05, 10, 8), phys(0xf0a7bd, { roughness: 0.5, sheen: 0.6 }));
    const bloom = new Spring(0.4, 0.9, 0.55);
    return f => {
      const k = bloom.to(0.35 + f.awake * 0.4 + f.world.snow * 0.5 + f.joy * 0.45, f.dt);
      soft.apply((o, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const x = base[i * 3], y = base[i * 3 + 1];
          const r = Math.hypot(x, y), a = Math.atan2(y, x);
          const petal = Math.cos((a - Math.PI / 2) * 5);
          const each = Math.sin(f.c * 0.9 + Math.round(((a - Math.PI / 2) / TAU) * 5) * 1.4);
          const s = 1 + r * 3 * (petal * 0.05 * k + each * 0.045 + (k - 0.5) * 0.1);
          const turn = r * 0.25 * Math.sin(f.c * 0.5);
          o[i * 3] = Math.cos(a + turn) * r * s; o[i * 3 + 1] = Math.sin(a + turn) * r * s;
          o[i * 3 + 2] = base[i * 3 + 2] + r * r * (0.4 - k * 0.5) * 0.5;
        }
      });
      piece.size(stamen, 0.8 + k * 0.3 + f.joy * 0.2);
      threads.show(); anthers.show();
      for (let i = 0; i < 14; i += 1) {
        const a = (i / 14) * TAU + Math.sin(f.t * 1.1 + i) * 0.05;
        const long = (0.075 + hash(i) * 0.045) * clamp01(k * 1.3);
        const z = EYE_RADIUS * 1.04;
        threads.set(i, Math.cos(a) * (0.035 + long / 2), Math.sin(a) * (0.035 + long / 2), z + 0.016, 1, 0, 0, a - Math.PI / 2, long, 1);
        anthers.set(i, Math.cos(a) * (0.035 + long), Math.sin(a) * (0.035 + long), z + 0.02, clamp01(k * 1.4));
      }
      fall.show();
      for (let i = 0; i < 5; i += 1) {
        const u = (f.t * 0.13 + i / 5) % 1;
        const on = i < 1 + Math.round(f.world.snow * 2) + f.joy * 2 ? bump(Math.sqrt(u)) : 0;
        fall.set(i, 0.14 + (hash(i) - 0.5) * 0.4 + Math.sin(u * 8 + i) * 0.08, 0.12 - u * 0.75, EYE_RADIUS * 1.1 + u * 0.08, on * 0.8, u * 6 + i, u * 4, i, on, on * 0.25);
      }
    };
  },

  /* A star twinkles because it is a long way off. This one also sends for its friends. */
  "star-pupil": piece => {
    const star = piece.part("pupil");
    const root = star.parent!;
    const soft = piece.soft(star);
    const shoot = new Motes(piece, root, 12, new THREE.SphereGeometry(0.018, 10, 8), lampMaterial(0xffe9a8));
    const twinkles = new Motes(piece, root, 7, new THREE.OctahedronGeometry(0.024, 0), lampMaterial(0xfff2c0));
    const glow = new Glow(piece, root, 0xffe9b0, 0.55, [0, 0, EYE_RADIUS * 1.1]);
    const spin = new Spring(0, 0.9, 0.55);
    let turns = 0;
    let glad = false;
    return f => {
      if (f.joy > 0.6 && !glad) turns += 1;
      glad = f.joy > 0.3;
      piece.turn(star, 0, 0, spin.to((turns * TAU) / 5 * 2, f.dt) + Math.sin(f.c * 0.6) * 0.08);
      soft.apply((o, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const x = base[i * 3], y = base[i * 3 + 1];
          const r = Math.hypot(x, y), a = Math.atan2(y, x);
          const point = Math.max(0, Math.cos((a - Math.PI / 2) * 5));
          const which = Math.round(((a - Math.PI / 2) / TAU) * 5);
          const s = 1 + point * (r / 0.3) * (Math.sin(f.t * 2.1 + which * 2.5) * 0.13 * (0.4 + f.awake * 0.6) + f.joy * 0.16);
          o[i * 3] = x * s; o[i * 3 + 1] = y * s; o[i * 3 + 2] = base[i * 3 + 2];
        }
      });
      glow.set(0.2 + Math.max(0, Math.sin(f.t * 2.1)) * 0.3);
      // A shooting star over the white of her eye, now and then.
      const k = f.act(2, 5.5, 1.1);
      shoot.show(k >= 0);
      if (k >= 0) for (let i = 0; i < 12; i += 1) {
        const u = clamp01(k * 1.25 - i * 0.02);
        const x = mix(-0.4, 0.42, u), y = 0.36 - u * 0.5 + Math.sin(u * Math.PI) * 0.06;
        shoot.set(i, x, y, out(Math.hypot(x, y), 1.08), (1 - i / 12) * bump(clamp01(k)) * 1.2);
      }
      twinkles.show();
      const many = 2 + Math.round(f.world.study * 5);
      for (let i = 0; i < 7; i += 1) {
        const a = i * 2.4 + 0.5, r = 0.42;
        twinkles.set(i, Math.cos(a) * r, Math.sin(a) * r, out(r, 1.05), i < many ? Math.max(0, Math.sin(f.t * 1.6 + i * 1.9)) : 0, 0, 0, f.t + i);
      }
    };
  },

  /* Lub-dub. Faster when you are near. */
  "heart-pupil": piece => {
    const heart = piece.part("pupil");
    const root = heart.parent!;
    const pink = phys(0xff5d7a, { roughness: 0.2, clearcoat: 1 });
    const up = new Motes(piece, root, 9, heartGeometry(0.2), pink);
    let beat = 0;
    let quick = 0;
    return f => {
      quick += ((f.look ? 0.45 : 0) + f.joy * 0.9 - quick) * Math.min(1, f.dt * 2);
      beat += f.dt * (mix(0.62, 0.95, f.awake) + quick);
      const b = heartbeat(beat);
      piece.size(heart, 1 + b * (0.13 + quick * 0.08), 1 + b * (0.1 + quick * 0.08), 1 + b * 0.3);
      piece.turn(heart, 0, 0, wander(f.c * 0.5, 2) * 0.08);
      up.show();
      for (let i = 0; i < 9; i += 1) {
        const k = (f.t * (0.22 + hash(i) * 0.1) + hash(i + 4)) % 1;
        const on = i < quick * 8 + f.joy * 5 ? bump(Math.sqrt(k)) : 0;
        up.set(i, (hash(i + 1) - 0.5) * 0.5 + Math.sin(k * 7 + i) * 0.05, -0.05 + k * 0.72, EYE_RADIUS * 1.08 + k * 0.1, on * (0.7 + hash(i) * 0.7), 0, Math.sin(k * 6 + i) * 0.5, Math.sin(k * 5 + i) * 0.3);
      }
    };
  },

  /* Eight petals and their shadow turn against each other: a kaleidoscope. */
  "s33-eight-petal": piece => {
    const flower = piece.part("pupil");
    const root = flower.parent!;
    const soft = piece.soft(flower);
    const make = (k: number, lobes: number, colour: number) => mesh(extrude(radialShape(160, (_i, a) => k * (0.2 + 0.09 * Math.pow(Math.abs(Math.cos((lobes / 2) * (a - Math.PI / 2))), 0.75))), 0.02, 0.006, 40), phys(colour, { roughness: 0.25, clearcoat: 0.8 }));
    const layers = [make(0.74, 8, 0x4468b8), make(0.5, 8, 0x86b7ee), make(0.27, 8, 0xe4f1ff)].map((layer, i) => { layer.position.z = EYE_RADIUS * 0.97 + 0.055 + i * 0.016; return piece.bring(root, group(layer)); });
    return f => {
      soft.apply((o, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const x = base[i * 3], y = base[i * 3 + 1];
          const a = Math.atan2(y, x), r = Math.hypot(x, y);
          // A wave runs round, petal by petal.
          const s = 1 + (r / 0.29) * (Math.sin(a * 2 - f.c * 1.8) * 0.07 * (0.4 + f.awake) + f.joy * 0.12 * Math.abs(Math.cos(a * 4)));
          o[i * 3] = x * s; o[i * 3 + 1] = y * s; o[i * 3 + 2] = base[i * 3 + 2];
        }
      });
      piece.turn(flower, 0, 0, f.c * 0.25);
      layers.forEach((layer, i) => {
        const k = clamp01(f.awake * 1.6 - i * 0.2) * (0.94 + 0.12 * Math.sin(f.c * 1.3 - i * 0.9)) + f.joy * 0.14;
        layer.visible = k > 0.03;
        layer.scale.set(k, k, 1);
        layer.rotation.z = f.c * (i % 2 ? 0.5 : -0.42) * (1 + i * 0.2);
      });
    };
  },

  /* The eclipse itself: the line of light crosses, the corona stands out, the diamond ring. */
  "s33v3-eclipse-cut": piece => {
    const pupil = piece.part("pupil");
    const cut = piece.part("cut");
    const root = pupil.parent!;
    const flame = new THREE.ConeGeometry(0.018, 1, 5);
    flame.translate(0, 0.5, 0);
    const corona = new Motes(piece, root, 26, flame, new THREE.MeshBasicMaterial({ color: 0xffa94d, transparent: true, opacity: 0.7, depthWrite: false }));
    const ring = new Glow(piece, root, 0xffe9c4, 0.95, [0, 0, EYE_RADIUS * 0.98]);
    const diamond = new Glow(piece, root, 0xffffff, 0.34);
    const spark = new Motes(piece, root, 1, new THREE.OctahedronGeometry(0.045, 1), lampMaterial(0xfffdf2));
    const prominences = [0, 1, 2].map(i => ({ a: 0.7 + i * 2.1, one: piece.bring(root, mesh(new THREE.TorusGeometry(0.035, 0.007, 6, 16, Math.PI), lampMaterial(0xff6a4d))) }));
    return f => {
      const k = (f.c * 0.07) % 1;
      // Across, and off the far limb; totality; and back in on the near one.
      const side = k < 0.4 ? mix(-1, 1, smooth(k / 0.4)) : k < 0.6 ? 1 : mix(-1, -1, 0);
      const total = k > 0.38 && k < 0.95 ? hold((k - 0.38) / 0.57, 0.18) : 0;
      const across = side * 0.235;
      const length = Math.sqrt(Math.max(0, 1 - side * side * 0.96));
      const c = Math.cos(-0.48), s = Math.sin(-0.48);
      piece.move(cut, c * across * (1 - total), s * across * (1 - total), 0);
      piece.size(cut, 1 - total * 0.98, Math.max(0.05, length) * (1 - total * 0.98), 1);
      piece.size(pupil, 1 + Math.sin(f.t * 1.1) * 0.012);
      corona.show(total > 0.02 || f.joy > 0.02);
      for (let i = 0; i < 26; i += 1) {
        const a = (i / 26) * TAU;
        const long = (0.05 + 0.1 * hash(i) + Math.sin(f.t * 3 + i * 1.7) * 0.022) * Math.max(total, f.joy);
        corona.set(i, Math.cos(a) * 0.24, Math.sin(a) * 0.24, EYE_RADIUS * 0.96, 1.1, 0, 0, a - Math.PI / 2, long, 0.4);
      }
      ring.set(Math.max(total * 0.9, f.joy * 0.5));
      const flash = bump(clamp01((k - 0.37) / 0.06)) + bump(clamp01((k - 0.91) / 0.06));
      const at = k < 0.65 ? 0.9 : 3.6;
      spark.show(flash > 0.01);
      spark.set(0, Math.cos(at) * 0.25, Math.sin(at) * 0.25, EYE_RADIUS * 1.08, flash * 1.5, f.t * 3, f.t * 2, 0);
      diamond.sprite.position.set(Math.cos(at) * 0.25, Math.sin(at) * 0.25, EYE_RADIUS * 1.12);
      diamond.set(flash * 1.2);
      prominences.forEach(({ a, one }, i) => {
        one.visible = total > 0.1;
        one.position.set(Math.cos(a) * 0.25, Math.sin(a) * 0.25, EYE_RADIUS * 1.04);
        one.rotation.z = a - Math.PI / 2;
        one.scale.setScalar(total * (0.8 + Math.sin(f.t * 2 + i * 2) * 0.3));
      });
    };
  },

  /* The quill takes itself up and writes, and the ink dries behind it. */
  "s33v4-orbital-quill": piece => {
    const quill = piece.part("quill");
    const root = quill.parent!;
    const pen = piece.pivot([quill], [-0.115, -0.21, EYE_RADIUS]);
    const DOTS = 64;
    const ink = new Motes(piece, root, DOTS, new THREE.SphereGeometry(0.0115, 8, 6), std(0x15306e, 0.1, 0.2));
    const line: Array<{ x: number; y: number; born: number }> = Array.from({ length: DOTS }, () => ({ x: 0, y: 0, born: -99 }));
    let next = 0;
    let laid = new THREE.Vector2(9, 9);
    laid = laid.clone();
    return f => {
      // A hand at speed: loops along a line, then back to the margin.
      const k = (f.c * 0.16) % 1;
      const writing = k < 0.82 && f.awake > 0.25;
      const u = clamp01(k / 0.82);
      const back = k > 0.82 ? smooth((k - 0.82) / 0.18) : 0;
      const loop = u * 38;
      const x = mix(mix(-0.27, 0.12, u), -0.27, back) + Math.cos(loop) * 0.022;
      const y = -0.15 + Math.sin(loop) * 0.048 + Math.sin(loop * 0.37) * 0.02 + bump(back) * 0.14;
      const lift = writing ? 0 : 1;
      piece.move(pen, x + 0.115, y + 0.21 - 0.06, 0.02 + (bump(back) + (1 - f.awake) * 0.1) * 0.06);
      piece.turn(pen, 0, 0, -0.28 + Math.sin(loop) * 0.07 + f.joy * Math.sin(f.t * 12) * 0.12);
      piece.size(pen, 0.82);
      if (writing && !lift && Math.hypot(x - laid.x, y - laid.y) > 0.011) {
        line[next] = { x, y: y - 0.06, born: f.t };
        next = (next + 1) % DOTS;
        laid.set(x, y);
      }
      ink.show();
      for (let i = 0; i < DOTS; i += 1) {
        const age = f.t - line[i].born;
        const size = age < 0.1 ? age * 10 : clamp01(1 - (age - 2.4) / 2);
        const r = Math.hypot(line[i].x, line[i].y);
        ink.set(i, line[i].x, line[i].y, out(r, 1.012), size, 0, 0, 0, size, size * 0.5);
      }
    };
  },

  // ------------------------------------------------------------- irises

  /* A lake with a fish in it. Rain makes rings on it, and so does a finger. */
  "lake-iris": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const water = piece.soft(iris);
    const koi = fish({ body: 0xf4693a, belly: 0xfff4e6, patch: 0xfffaf0 });
    const swimmer = piece.bring(root, group(koi.group));
    const rings = [0, 1, 2, 3, 4].map(() => new Ripple(piece, root, 0xdff4ff, 0.01, 0.12));
    return f => {
      reflex(f, 2, 0.6);
      const chop = 0.3 + f.world.rain * 0.8 + f.joy;
      water.redraw((r, a, o) => {
        // Light bent through a moving surface.
        o.r = r + (Math.sin(r * 26 - f.t * 3.4) * 0.022 + Math.sin(a * 3 + f.t * 1.3) * 0.02) * chop;
        o.a = a + (Math.sin(r * 17 + f.t * 1.9) * 0.05 + Math.sin(a * 5 - f.t * 1.6) * 0.03) * chop;
      });
      const speed = mix(0.12, 0.55, f.awake) + f.joy * 1.3;
      const a = f.c * 0.42 + f.joy * 0.2;
      swimmer.visible = true;
      standOn(swimmer, 0.3 + Math.sin(f.c * 0.6) * 0.03, a, Math.sin(f.t * (3 + speed * 9)) * 0.12, 1.015);
      swimmer.scale.setScalar(0.2);
      koi.swim(f, 3, speed, 1);
      rings.forEach((ring, i) => {
        const n = f.t * (0.35 + f.world.rain * 0.4) + i * 0.2;
        const j = Math.floor(n);
        const wet = f.world.rain > 0.05 || f.joy > 0.05 || i === 0;
        const b = hash(j * 5 + i) * TAU, r = 0.24 + hash(j * 3 + i) * 0.12;
        ring.mesh.position.set(Math.cos(b) * r, Math.sin(b) * r, out(r, 1.03));
        ring.mesh.rotation.set(-Math.sin(b) * 0.5, Math.cos(b) * 0.5, 0);
        ring.set(wet ? n - j : -1, 0.9);
      });
    };
  },

  /* Forty million years in amber, and it has only just woken up. */
  "amber-iris": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const resin = piece.soft(iris);
    const fly = insect("bee");
    const guest = piece.bring(root, group(fly.group));
    const bubbles = new Motes(piece, root, 16, new THREE.SphereGeometry(0.011, 8, 6), phys(0xffe2a0, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.75 }));
    const warm = new Glow(piece, root, 0xffb347, 0.9, [0, 0, EYE_RADIUS * 0.9]);
    return f => {
      reflex(f, 5);
      // Honey moves, if you wait.
      resin.redraw((r, a, o) => { o.a = a + Math.sin(f.c * 0.35 + r * 4) * 0.28; o.r = r + Math.sin(a * 2 + f.c * 0.5) * 0.04; });
      const up = clamp01(f.awake * 1.3 - 0.2);
      const a = -0.75 + Math.sin(f.c * 0.21) * 0.5;
      guest.visible = true;
      standOn(guest, 0.315, a, 0.6 + Math.sin(f.c * 0.8) * 0.5 * up, 1.03 + f.joy * 0.14);
      guest.scale.setScalar(0.15);
      fly.fly(f, f.joy + up * Math.max(0, Math.sin(f.c * 1.2)) * 0.35);
      bubbles.show();
      for (let i = 0; i < 16; i += 1) {
        const k = (f.c * 0.05 * (0.6 + hash(i)) + hash(i + 2)) % 1;
        const y = mix(-0.36, 0.36, k), x = (hash(i + 8) - 0.5) * 0.66 * Math.sqrt(Math.max(0, 1 - (y / 0.38) ** 2));
        bubbles.set(i, x, y, out(Math.hypot(x, y), 1.018), hold(k, 0.12) * (0.5 + hash(i + 4)));
      }
      warm.set(0.25 + Math.sin(f.t * 1.1) * 0.06 + f.joy * 0.4);
    };
  },

  /* A violet nebula: stars turn round the dark, the inner ones faster. */
  "violet-iris": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const cloud = piece.soft(iris);
    const N = 46;
    const stars = new Motes(piece, root, N, new THREE.OctahedronGeometry(0.0115, 0), lampMaterial(0xf3e6ff));
    const born = new Glow(piece, root, 0xe3b8ff, 0.2);
    return f => {
      reflex(f, 7, 1.3);
      const breathe = Math.sin(f.c * 0.8) * 0.09 + f.joy * 0.2;
      cloud.redraw((r, a, o) => { o.r = r + r * (1 - r) * breathe; o.a = a + (1 - r) * 1.1 * Math.sin(f.c * 0.18) + f.c * 0.05; });
      stars.show();
      for (let i = 0; i < N; i += 1) {
        const r = 0.2 + 0.175 * hash(i * 2.3);
        const a = hash(i) * TAU + (f.c * 0.11 + f.joy * 0.4) / (r * r * 9);
        const on = i < 16 + f.world.study * 30;
        stars.set(i, Math.cos(a) * r, Math.sin(a) * r, out(r, 1.014), on ? 0.45 + 0.75 * Math.max(0, Math.sin(f.t * (1 + hash(i + 3)) + i)) : 0, 0, 0, i);
      }
      // One is born now and then.
      const k = f.act(3, 6, 1.6);
      const n = Math.floor(f.c / 6);
      const a = hash(n) * TAU;
      born.sprite.position.set(Math.cos(a) * 0.29, Math.sin(a) * 0.29, out(0.29, 1.04));
      born.set(k >= 0 ? bump(k) * 1.4 : 0, 0.6 + Math.max(0, k) * 1.6);
    };
  },

  /* Moss on jade: a vine goes round it, a leaf for each word you keep today. */
  "jade-iris": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const stone = piece.soft(iris);
    const SEGMENTS = 140;
    const points = Array.from({ length: SEGMENTS }, (_, i) => {
      const a = -2.2 + (i / (SEGMENTS - 1)) * TAU * 0.96;
      const r = 0.335 + Math.sin(i * 0.5) * 0.013;
      return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, out(r, 1.02));
    });
    const curve = new THREE.CatmullRomCurve3(points);
    const tube = new THREE.TubeGeometry(curve, SEGMENTS, 0.0068, 6);
    const vine = piece.bring(root, mesh(tube, std(0x2c6b3b, 0, 0.6)));
    const LEAVES = 16;
    const leafShape = new THREE.SphereGeometry(0.034, 10, 8);
    const leaves = new Motes(piece, root, LEAVES, leafShape, phys(0x8fe08a, { roughness: 0.4, sheen: 0.5 }));
    const flowers = new Motes(piece, root, 5, extrude(radialShape(40, (_i, a) => 0.016 + 0.018 * Math.abs(Math.cos(a * 2.5))), 0.006, 0.003, 6), phys(0xfff4f7, { roughness: 0.4 }));
    const grown = new Spring(0.2, 0.6, 0.8);
    const at = new THREE.Vector3(), next = new THREE.Vector3();
    return f => {
      reflex(f, 4, 0.7);
      stone.redraw((r, a, o) => { o.r = r + Math.sin(a * 4 + f.c * 0.4) * 0.03; o.a = a + Math.sin(r * 8 - f.c * 0.6) * 0.06; });
      const k = clamp01(grown.to(0.42 + f.world.study * 0.5 + f.awake * 0.06 + f.joy * 0.2, f.dt));
      vine.visible = true;
      tube.setDrawRange(0, Math.floor(k * SEGMENTS) * 36);
      leaves.show();
      for (let i = 0; i < LEAVES; i += 1) {
        const u = (i + 0.6) / LEAVES;
        const on = smooth(clamp01((k - u) * 9));
        curve.getPoint(u, at);
        curve.getPoint(Math.min(1, u + 0.01), next);
        const a = Math.atan2(next.y - at.y, next.x - at.x);
        const side = i % 2 ? 1 : -1;
        const flutter = Math.sin(f.t * 2 + i * 1.3) * 0.16 * (0.4 + f.awake) + f.joy * Math.sin(f.t * 14 + i) * 0.3;
        const b = a + side * (0.95 + flutter);
        leaves.set(i, at.x + Math.cos(b) * 0.03 * on, at.y + Math.sin(b) * 0.03 * on, at.z + 0.012, on, 0, 0, b, on * 0.5, on * 0.3);
      }
      flowers.show();
      for (let i = 0; i < 5; i += 1) {
        const u = (i + 1) / 6;
        curve.getPoint(u, at);
        const on = smooth(clamp01((k - u - 0.3) * 6)) * (0.9 + Math.sin(f.t * 1.4 + i) * 0.1);
        flowers.set(i, at.x, at.y, at.z + 0.014, on, 0, 0, f.c * 0.2 + i);
      }
    };
  },

  /* A cup of tea, stirred. The leaves stand up, which is lucky. */
  "s33-tea-radial": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const tea = piece.soft(iris);
    const leaf = new THREE.SphereGeometry(0.05, 12, 8);
    const leaves = new Motes(piece, root, 5, leaf, phys(0x5f7a35, { roughness: 0.5, sheen: 0.4 }));
    const steam = new Puffs(piece, root, 5, 0xffffff, 0.22);
    let swirl = 0;
    let speed = 0.2;
    return f => {
      reflex(f, 9, 0.7);
      speed += ((f.joy * 5 + 0.2 + f.awake * 0.25) - speed) * Math.min(1, f.dt * 0.9);
      swirl += f.dt * speed;
      tea.redraw((r, a, o) => { o.a = a - swirl - (1 - r) * speed * 0.9; o.r = r + Math.sin(a * 3 - swirl * 2) * 0.02; });
      leaves.show();
      for (let i = 0; i < 5; i += 1) {
        const a = -(-i * 1.26 - swirl * (0.9 + hash(i) * 0.3));
        const r = 0.24 + hash(i + 2) * 0.09 + Math.sin(f.c * 0.7 + i) * 0.015;
        const up = Math.max(0, Math.sin(f.c * 0.5 + i * 2));
        leaves.set(i, Math.cos(a) * r, Math.sin(a) * r, out(r, 1.02) + up * 0.02, 0.75, Math.sin(f.c + i) * 0.3, up * 0.8, a + 1.4 + Math.sin(f.c * 0.6 + i) * 0.5, 0.26, 0.16);
      }
      for (let i = 0; i < 5; i += 1) {
        const k = (f.t * 0.2 + i / 5) % 1;
        steam.set(i, k, Math.sin(k * 5 + i * 2) * 0.1 + (hash(i) - 0.5) * 0.2, 0.2 + k * 0.5, EYE_RADIUS + 0.08, 0.4 * (0.5 + f.awake * 0.5), 1.3);
      }
    };
  },

  /* Just poured. The dial's rays turn with the sun, and it sparkles. */
  "s33-champagne-sunray": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const dial = piece.soft(iris);
    const N = 34;
    const bubbles = new Motes(piece, root, N, new THREE.SphereGeometry(0.012, 10, 8), phys(0xfff6dc, { roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.8 }));
    const pops = [0, 1, 2].map(() => new Ripple(piece, root, 0xfff2cc, 0.008, 0.045));
    const gleam = new Glow(piece, root, 0xffefc0, 0.3);
    return f => {
      reflex(f, 11);
      dial.redraw((r, a, o) => { o.a = a + f.c * 0.16 + Math.sin(a * 2 - f.c * 0.7) * 0.22; });
      bubbles.show();
      for (let i = 0; i < N; i += 1) {
        // Threads of them from the same few places in the glass.
        const thread = i % 6;
        const k = (f.t * (0.3 + f.joy * 0.5) * (0.8 + hash(thread) * 0.4) + i * 0.19) % 1;
        const x = -0.3 + thread * 0.12 + Math.sin(k * 9 + thread) * 0.012;
        const top = Math.sqrt(Math.max(0, 0.37 ** 2 - x * x));
        const y = mix(-top, top, k ** 0.85);
        bubbles.set(i, x, y, out(Math.hypot(x, y), 1.02), hold(k, 0.06) * (0.35 + k * 0.75) * (f.awake * 0.7 + 0.3));
      }
      pops.forEach((pop, i) => {
        const n = f.t * 1.3 + i / 3, j = Math.floor(n);
        const x = -0.3 + Math.floor(hash(j + i * 7) * 6) * 0.12, y = Math.sqrt(Math.max(0, 0.37 ** 2 - x * x));
        pop.mesh.position.set(x, y, out(0.37, 1.04));
        pop.set(n - j, 0.9);
      });
      // The gleam stands where the sun does.
      const a = Math.PI * 1.5 - (f.world.hour / 24) * TAU;
      gleam.sprite.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, out(0.3, 1.06));
      gleam.set(0.6 + Math.sin(f.t * 1.7) * 0.15);
    };
  },

  /* The glass flowers of Murano come up out of the glass, one ring after the other. */
  "murano-iris": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const glass = piece.soft(iris);
    const flower = extrude(radialShape(48, (_i, a) => 0.0125 + 0.011 * Math.abs(Math.cos(a * 3))), 0.006, 0.003, 6);
    const inner = [0xff6a5a, 0xfff6ea, 0xffd45e].map((colour, c) => ({ c, set: new Motes(piece, root, 3, flower, phys(colour, { roughness: 0.08, clearcoat: 1 })) }));
    const outer = [0xfff6ea, 0x57d6a2, 0xff9dc0].map((colour, c) => ({ c, set: new Motes(piece, root, 5, flower, phys(colour, { roughness: 0.08, clearcoat: 1 })) }));
    const place = (sets: typeof inner, count: number, r: number, phase: number, f: SoulFrame) => {
      for (const { c, set } of sets) {
        set.show();
        for (let i = 0; i < set.count; i += 1) {
          const n = i * 3 + c;
          const a = (n / count) * TAU;
          const wave = Math.max(0, Math.sin(a - f.c * 1.5 + phase));
          const up = wave * (0.35 + f.awake * 0.65) + f.joy;
          const size = n < count ? 0.5 + up * 1.15 : 0;
          // The painted v runs up, so the picture's flowers are where these are.
          set.set(i, Math.cos(a) * r, Math.sin(a) * -r, out(r, 1.01) + up * 0.028, size, 0, 0, f.c * (n % 2 ? 1 : -1) * 0.9 + up * 2);
        }
      }
    };
    return f => {
      reflex(f, 13);
      glass.redraw((r, a, o) => { o.r = r; o.a = a + Math.sin(f.c * 0.5) * 0.02; });
      place(inner, 9, IRIS_RADIUS * 0.62, 0, f);
      place(outer, 13, IRIS_RADIUS * 0.86, 2.2, f);
    };
  },

  /* A lagoon, its tide going out and in, and a turtle who has all day. */
  "s33-lagoon-rings": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const tide = piece.soft(iris);
    const one = turtle(0x7a6a33, 0x86b56a);
    const swimmer = piece.bring(root, group(one.group));
    const bubbles = new Motes(piece, root, 6, new THREE.SphereGeometry(0.01, 8, 6), phys(0xe9fbff, { roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.8 }));
    return f => {
      reflex(f, 15, 0.8);
      tide.redraw((r, a, o) => {
        const swell = Math.sin(f.c * 0.5) * 0.09;
        o.r = r + swell * (1 - r) + Math.sin(a * 4 + f.c * 1.1) * 0.02 + Math.sin(r * 30 - f.c * 2.4) * 0.016;
      });
      const a = -f.c * 0.16 - f.joy * 0.15;
      const speed = mix(0.1, 0.5, f.awake) + f.joy;
      swimmer.visible = true;
      // Round the other way from the lake's fish: -X of the circle is forward, so it is turned about.
      standOn(swimmer, 0.31, a, Math.PI + Math.sin(f.c * 0.7) * 0.3, 1.02);
      swimmer.scale.setScalar(0.22);
      one.swim(f, 2, speed, mix(0.4, 1, f.awake));
      bubbles.show();
      for (let i = 0; i < 6; i += 1) {
        const k = (f.t * 0.4 + i / 6) % 1;
        const b = a + 0.1 - 0.28 * 0;
        const r = 0.31 + k * 0.05;
        bubbles.set(i, Math.cos(b - 0.36) * r + Math.sin(k * 8 + i) * 0.008, Math.sin(b - 0.36) * r + k * 0.1, out(r, 1.04) + k * 0.03, bump(Math.sqrt(k)) * (0.4 + hash(i)) * f.awake);
      }
    };
  },

  /* A caterpillar walks the rings, one for each year. It has got to 1986. */
  "s33v4-orbital-tree-rings": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const wood = piece.soft(iris);
    const BEADS = 8;
    const body = new Motes(piece, root, BEADS, new THREE.SphereGeometry(0.03, 14, 10), phys(0x9edb4f, { roughness: 0.4, clearcoat: 0.5 }));
    const stripes = new Motes(piece, root, BEADS, new THREE.SphereGeometry(0.019, 10, 8), phys(0xf5f07a, { roughness: 0.4 }));
    const skin = phys(0x7cc43a, { roughness: 0.4, clearcoat: 0.5 });
    const head = piece.bring(root, group(mesh(new THREE.SphereGeometry(0.038, 16, 12), skin)));
    const eyes = [-1, 1].map((side, i) => new MiniEye(piece, head, [0.014, 0.026, side * 0.016], [0.35, 1, side * 0.3], 0.0155, i + 6, 0x3b5a1c));
    const horns = [-1, 1].map(side => { const horn = mesh(new THREE.CapsuleGeometry(0.0035, 0.026, 3, 6), std(0x2c3a16, 0, 0.5), 0.016, 0.034, side * 0.022); horn.rotation.set(side * 0.7, 0, -0.9); head.add(horn); return horn; });
    const leaves = new Motes(piece, root, 4, new THREE.SphereGeometry(0.04, 10, 8), phys(0xe0702c, { roughness: 0.5 }));
    let along = 0;
    return f => {
      reflex(f, 17, 0.7);
      wood.redraw((r, a, o) => { o.r = r + Math.sin(a * 2 + f.c * 0.3) * 0.025 + Math.sin(f.c * 0.45) * 0.03 * (1 - r); });
      along += f.dt * (f.awake * 0.14 + f.joy * 0.4);
      const gait = along * 46;
      body.show(); stripes.show();
      for (let i = 0; i < BEADS; i += 1) {
        const a = along - (i + 1) * 0.094 + Math.sin(gait - i * 0.9) * 0.018;
        const up = Math.max(0, Math.sin(gait - i * 0.9)) * 0.024 * (0.3 + f.awake) + f.joy * 0.01;
        const r = 0.305 + Math.sin(a * 3) * 0.014;
        const z = out(r, 1.03) + up;
        body.set(i, Math.cos(a) * r, Math.sin(a) * r, z, 1 - i * 0.045);
        stripes.set(i, Math.cos(a) * r, Math.sin(a) * r, z + 0.018, i % 2 ? 1 : 0.5);
      }
      head.visible = true;
      const r = 0.305 + Math.sin(along * 3) * 0.014;
      standOn(head, r, along, Math.sin(f.c * 1.4) * 0.3 * f.awake, 1.05 + f.joy * 0.05);
      eyes.forEach(eye => eye.update(f.awake, f));
      horns.forEach((horn, i) => { horn.rotation.y = Math.sin(f.t * 4 + i) * 0.3; });
      leaves.show();
      for (let i = 0; i < 4; i += 1) {
        const k = (f.t * 0.1 + i / 4) % 1;
        const on = i < 1 + f.joy * 3 ? bump(Math.sqrt(k)) : 0;
        leaves.set(i, (hash(i) - 0.5) * 0.7 + Math.sin(k * 8 + i) * 0.1, 0.5 - k * 1.05, EYE_RADIUS + 0.08, on, k * 5 + i, k * 7, i, on * 0.6, on * 0.15);
      }
    };
  },

  /* The mineral is still growing: crystals come up along the gold and go back. */
  "s33v4-orbital-mineral-cut": piece => {
    const iris = piece.part("iris");
    const root = iris.parent!;
    const rock = piece.soft(iris);
    const shard = new THREE.CylinderGeometry(0, 0.032, 0.07, 6);
    shard.translate(0, 0.08, 0);
    const prism = new THREE.CylinderGeometry(0.032, 0.024, 0.045, 6);
    prism.translate(0, 0.0225, 0);
    const N = 18;
    const glassy = (colour: number) => phys(colour, { roughness: 0.06, clearcoat: 1, flatShading: true, emissive: colour, emissiveIntensity: 0.18 });
    const sets = [0x3fe0cf, 0xffd36a].map(colour => { const material = glassy(colour); return [new Motes(piece, root, N, shard, material), new Motes(piece, root, N, prism, material)]; });
    const glints = [0, 1, 2].map(() => new Glow(piece, root, 0xe9fff8, 0.2));
    const e = new THREE.Euler();
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
    return f => {
      reflex(f, 19);
      rock.redraw((r, a, o) => { o.a = a + Math.sin(r * 6 + f.c * 0.3) * 0.05; });
      sets.forEach(([tips, stems], s) => {
        tips.show(); stems.show();
        for (let i = 0; i < N; i += 1) {
          const a = hash(i * 3.7 + s * 11) * TAU;
          const r = 0.235 + hash(i + s * 5 + 2) * 0.13;
          const k = clamp01(Math.sin(f.c * 0.55 + i * 1.9 + s) * 1.4) * (0.55 + f.world.study * 0.45) + f.joy * 0.6;
          const size = smooth(clamp01(k)) * (0.5 + hash(i + 8) * 0.7);
          n.set(Math.cos(a) * (r + 0.1 + hash(i) * 0.3), Math.sin(a) * (r + 0.1 + hash(i + 1) * 0.3), out(r, 1)).normalize();
          e.setFromQuaternion(q.setFromUnitVectors(up, n));
          const z = out(r, 1.0);
          tips.set(i, Math.cos(a) * r, Math.sin(a) * r, z, size, e.x, e.y, e.z);
          stems.set(i, Math.cos(a) * r, Math.sin(a) * r, z, size, e.x, e.y, e.z);
        }
      });
      glints.forEach((glint, i) => {
        const k = (f.t * 0.5 + i / 3) % 1, j = Math.floor(f.t * 0.5 + i / 3);
        const a = hash(j + i * 4) * TAU;
        glint.sprite.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, out(0.3, 1.1));
        glint.set(bump(clamp01(k * 2.5)) * 1.2, 0.5 + bump(clamp01(k * 2.5)) * 0.5);
      });
    };
  },

  // ------------------------------------------------------------ eyewear

  /* A reader's glasses: they slide down as it reads, and are pushed up again. */
  "round-glasses": piece => {
    const glasses = piece.part("glasses");
    const fog = new Fog(piece, glasses, 0.47, [0, 0, 0.772]);
    const page = new Motes(piece, glasses, 12, new THREE.PlaneGeometry(0.1, 0.012), new THREE.MeshBasicMaterial({ color: 0x2b5fb8, transparent: true, opacity: 0.34, depthWrite: false }));
    const push = new Spring(0, 5, 0.5);
    let slide = 0;
    let breath = 0;
    return f => {
      // Down, a little at a time; up, at once.
      slide += f.dt * (0.1 + f.awake * 0.07);
      if (slide > 1 || f.joy > 0.7) slide = 0;
      const k = push.to(slide, f.dt);
      piece.move(glasses, 0, -k * 0.13, k * 0.07);
      piece.turn(glasses, k * 0.2, 0, Math.sin(f.c * 0.7) * 0.02);
      // What it is reading goes by in the lens: more lines on a day of study.
      page.show(f.awake > 0.1);
      for (let i = 0; i < 12; i += 1) {
        const row = i % 4;
        const u = (f.c * 0.11 + i * 0.083) % 1;
        const y = 0.2 - row * 0.12 + ((f.c * 0.05) % 0.12);
        const x = mix(0.4, -0.4, u);
        const inside = Math.hypot(x, y) < 0.36 && Math.hypot(x, y) > 0.0;
        const on = i < 6 + f.world.study * 6 && inside ? f.awake * hold(u, 0.1) : 0;
        page.set(i, x, y, 0.775, on * (0.6 + hash(i) * 0.7), 0, 0, 0, on, 1);
      }
      // Cold or wet outside: they steam up, and clear from the middle.
      const cold = Math.max(f.world.rain, f.world.snow);
      breath = (breath + f.dt * (0.05 + cold * 0.07)) % 1;
      fog.set((0.25 + cold * 0.4) * hold(clamp01(breath * 1.6), 0.25) * (cold > 0.05 || breath < 0.5 ? 1 : 0), smooth(clamp01(breath * 2.2 - 0.75)));
    };
  },

  /* The patch is for show. It lifts a corner to check. */
  "pirate-patch": piece => {
    const patch = piece.part("patch");
    const flap = piece.pivot([patch], [-0.4, 0.3, 0.72]);
    const root = flap.parent!;
    const coin = piece.bring(root, group(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.016, 28), std(0xf0c14a, 0.9, 0.25)), mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 24), std(0xd19a26, 0.9, 0.3), 0, 0.009, 0)));
    coin.children[1].rotation.x = Math.PI / 2;
    const skull = piece.bring(patch, (() => {
      const bone = phys(0xf4efe2, { roughness: 0.4, clearcoat: 0.4 });
      const dark = std(0x0d0d0f, 0, 0.5);
      const top = mesh(new THREE.SphereGeometry(0.1, 18, 14), bone);
      top.scale.set(1, 0.9, 0.4);
      const jaw = mesh(new THREE.BoxGeometry(0.09, 0.055, 0.04), bone, 0, -0.09, 0.004);
      const g = group(top, jaw);
      for (const side of [-1, 1]) {
        const socket = mesh(new THREE.SphereGeometry(0.026, 12, 8), dark, side * 0.038, -0.008, 0.034);
        socket.scale.z = 0.4;
        const limb = mesh(new THREE.CapsuleGeometry(0.014, 0.26, 4, 8), bone, 0, -0.1, -0.02);
        limb.rotation.z = side * 1.05;
        g.add(socket, limb);
      }
      return g;
    })());
    const lift = new Spring(0, 2.1, 0.32);
    let toss = -1;
    return f => {
      const peek = f.act(1, 5.5, 2);
      // A corner, then a little more, then down with a slap.
      const want = f.joy > 0.25 ? 2.3 : peek >= 0 ? (peek < 0.45 ? 0.42 : 0.75) * hold(peek, 0.12) : 0;
      const k = lift.to(want, f.dt);
      piece.turn(flap, -Math.max(0, k) * 0.35, -Math.max(0, k) * 0.2, Math.max(-0.05, k) * 0.62);
      skull.visible = true;
      skull.position.set(0, 0.01, 0.82);
      skull.rotation.z = Math.sin(f.c * 1.7) * 0.06;
      skull.scale.setScalar(0.95 + Math.sin(f.t * 1.4) * 0.02);
      // A doubloon for whoever touched it.
      if (f.joy > 0.8 && toss < 0) toss = 0;
      if (toss >= 0) { toss += f.dt * 0.75; if (toss > 1) toss = -1; }
      coin.visible = toss >= 0;
      if (toss >= 0) {
        coin.position.set(mix(0.1, 0.46, toss), -0.2 + Math.sin(toss * Math.PI) * 0.95, 0.98);
        coin.rotation.set(toss * 22, 0.4, 0);
        coin.scale.setScalar(hold(toss, 0.12));
      }
    };
  },

  /* Seven lashes, each with its own opinion. Snow settles on them. */
  "long-lashes": piece => {
    const lashes = piece.all("lash");
    const root = lashes[0].parent!;
    const tips = lashes.map((_, i) => {
      const t = i / (lashes.length - 1);
      const a = THREE.MathUtils.degToRad(35 + 110 * t);
      const length = 0.2 + 0.08 * Math.sin(Math.PI * t);
      const x = Math.cos(a) * 0.43, y = Math.sin(a) * 0.43, z = out(0.43, 1);
      return { a, pivot: piece.pivot([lashes[i]], [x, y, z]), tip: [Math.cos(a) * length, Math.sin(a) * length + length * 0.45, 0.08] as const };
    });
    const drops = new Motes(piece, root, lashes.length, new THREE.SphereGeometry(0.022, 12, 8), phys(0xdff3ff, { roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.85 }));
    const flakes = new Motes(piece, root, lashes.length, new THREE.IcosahedronGeometry(0.026, 0), phys(0xffffff, { roughness: 0.5 }));
    const at = new THREE.Vector3();
    return f => {
      // Batted, twice, when it is pleased; a wave along them now and then.
      const bat = f.joy > 0.05 ? Math.max(0, Math.sin(f.t * 15)) * Math.min(1, f.joy * 1.6) : 0;
      const wave = f.act(3, 4.5, 1.2);
      drops.show(); flakes.show();
      tips.forEach(({ a, pivot, tip }, i) => {
        const run = wave >= 0 ? Math.exp(-((wave * 8 - i) ** 2) * 0.8) : 0;
        const droop = (1 - f.awake) * 0.5 + bat * 0.9 - run * 0.45 + Math.sin(f.t * 1.2 + i * 0.5) * 0.06;
        // About the tangent of the lid: in over the eye, or out.
        piece.turn(pivot, Math.sin(a) * droop, -Math.cos(a) * droop, Math.sin(f.c * 0.8 + i * 1.3) * 0.05);
        piece.size(pivot, 1, 1 + run * 0.14, 1);
        at.set(...tip).applyEuler(pivot.rotation).add(pivot.position);
        const bead = (f.t * 0.35 + hash(i)) % 1;
        const wet = f.world.rain * (bead < 0.7 ? bead * 1.4 : 1);
        drops.set(i, at.x, at.y - (bead > 0.7 ? (bead - 0.7) ** 2 * 5 : 0), at.z, wet * (bead > 0.97 ? 0 : 1));
        flakes.set(i, at.x, at.y + 0.012, at.z, f.world.snow * (0.6 + hash(i + 2) * 0.6) * (1 - bat * 0.7), i, i * 2, 0);
      });
    };
  },

  /* Somebody is always flying over these. */
  "aviator-shades": piece => {
    const glasses = piece.part("glasses");
    const white = phys(0xf6f8fb, { roughness: 0.25, clearcoat: 0.6 });
    const red = phys(0xe2483d, { roughness: 0.3, clearcoat: 0.6 });
    const fuselage = mesh(new THREE.CapsuleGeometry(0.018, 0.13, 6, 12), white);
    fuselage.rotation.z = Math.PI / 2;
    const prop = mesh(new THREE.BoxGeometry(0.004, 0.09, 0.008), std(0x2b2f36, 0.4, 0.4), 0.09, 0, 0);
    const plane = piece.bring(glasses, group(fuselage, box(0.045, 0.008, 0.2, red, 0.015, 0.012, 0), box(0.026, 0.006, 0.08, red, -0.072, 0.008, 0), box(0.026, 0.04, 0.006, red, -0.074, 0.024, 0), prop));
    const trail = new Puffs(piece, glasses, 9, 0xffffff, 0.07);
    const sun = new Glow(piece, glasses, 0xffc27a, 0.5);
    const tip = new Spring(0, 1.8, 0.42);
    return f => {
      const k = (f.c * 0.085) % 1;
      const size = hold(k, 0.08);
      const loop = f.joy > 0.02 ? f.joy : 0;
      const x = mix(-0.52, 0.5, k), y = -0.2 + k * 0.34 + Math.sin(k * 7) * 0.05 + loop * Math.sin(f.t * 5) * 0.06;
      const slope = 0.33 + Math.cos(k * 7) * 0.32;
      plane.visible = size > 0.02;
      plane.position.set(x, y, 0.84);
      plane.rotation.set(0.45 + loop * f.t * 6, 0, slope);
      plane.scale.setScalar(size * 1.15);
      prop.rotation.x = f.t * 40;
      for (let i = 0; i < 9; i += 1) {
        const u = (f.t * 0.5 + i / 9) % 1;
        trail.set(i, size > 0.5 ? u : -1, x - 0.09 - u * 0.2, y - 0.03 - u * 0.06, 0.83, 0.5, 0.8);
      }
      // The sun in them is where the sun is.
      const day = clamp01((f.world.hour - 5) / 14);
      sun.sprite.position.set(mix(-0.42, 0.42, day), -0.3 + Math.sin(day * Math.PI) * 0.5, 0.8);
      sun.set(0.55);
      const t = tip.to(f.joy > 0.3 ? 1 : 0, f.dt);
      piece.move(glasses, 0, -t * 0.16 + Math.sin(f.t * 1.3) * 0.005, t * 0.08);
      piece.turn(glasses, t * 0.24, 0, Math.sin(f.c * 0.6) * 0.02);
    };
  },

  /* A visor has no eye to show, so it draws one. */
  "s33-titanium-visor": piece => {
    const glasses = piece.part("glasses");
    const light = std(0x9ff4ff, 0, 0.3, { emissive: 0x58e6ff, emissiveIntensity: 1.2 });
    const eye = piece.bring(glasses, group(mesh(new THREE.SphereGeometry(0.5, 24, 16), light)));
    const smile = new Tendril(light, 0.36, t => 0.024 * Math.sqrt(Math.max(0.05, 1 - (2 * t - 1) ** 6)), 18, 8);
    piece.bring(glasses, smile.mesh);
    const scan = new Motes(piece, glasses, 13, new THREE.BoxGeometry(0.03, 0.1, 0.006), light);
    const halo = new Glow(piece, glasses, 0x7cecff, 0.5);
    const want = { x: 0, y: 0 };
    const now = { x: 0, y: 0 };
    const glad = new Spring(0, 3, 0.6);
    const front = (x: number, y: number) => 0.782 - 0.26 * x * x - 0.12 * y * y;
    return f => {
      gaze(f, glasses, 5, want);
      now.x += (want.x - now.x) * Math.min(1, f.dt * 9);
      now.y += (want.y - now.y) * Math.min(1, f.dt * 9);
      const x = now.x * 0.3 * f.awake, y = now.y * 0.13 * f.awake;
      const happy = clamp01(glad.to(f.joy > 0.12 ? 1 : 0, f.dt));
      const lid = f.awake * (1 - blink(f, 5)) * (1 - happy);
      eye.visible = f.awake > 0.04 && happy < 0.95;
      eye.position.set(x, y, front(x, y));
      eye.rotation.y = x * 0.5;
      // Her own pupil stays behind it.
      f.eye.pupil = 0.55;
      eye.scale.set(0.19 + (1 - lid) * 0.08, Math.max(0.025, 0.25 * lid), 0.02);
      smile.mesh.visible = happy > 0.05;
      smile.mesh.rotation.z = -Math.PI / 2 + 0.95 * happy;
      smile.mesh.position.set(x - 0.15, y - 0.035, front(x, y));
      smile.mesh.scale.setScalar(0.4 + happy * 0.6);
      smile.pose(1.9 * happy, 0, 0);
      // Asleep, a light goes to and fro, keeping watch.
      scan.show(f.awake < 0.96);
      const at = Math.sin(f.t * 1.6) * 6;
      for (let i = 0; i < 13; i += 1) {
        const sx = (i - 6) * 0.075;
        const on = Math.exp(-((i - 6 - at) ** 2) * 0.28) * (1 - f.awake);
        scan.set(i, sx, 0, front(sx, 0), 0.9, 0, 0, 0, on, 1);
      }
      halo.sprite.position.set(x, y, 0.8);
      halo.set(0.5 * Math.max(f.awake, happy));
    };
  },

  /* The monocle starts back in surprise, and has to be polished after. */
  monocle: piece => {
    const glass = piece.part("glass");
    const eyepiece = piece.pivot([glass], [-0.34, -0.36, 0.72]);
    const fog = new Fog(piece, glass, 0.465, [0, 0, 0.752]);
    const cloth = mesh(new THREE.PlaneGeometry(0.26, 0.26, 8, 8), phys(0xfdfbf5, { roughness: 0.8, sheen: 0.6, side: THREE.DoubleSide }));
    const soft = piece.soft(cloth);
    const rag = piece.bring(glass, group(cloth));
    const gleam = new Motes(piece, glass, 2, new THREE.PlaneGeometry(0.05, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }));
    const pop = new Spring(0, 2, 0.28);
    return f => {
      const k = Math.max(-0.1, pop.to(f.joy > 0.3 ? 1 : 0, f.dt));
      piece.turn(eyepiece, 0, -k * 0.75, k * 0.16 + Math.sin(f.c * 0.8) * 0.025);
      piece.move(eyepiece, 0, 0, Math.sin(f.c * 0.6) * 0.02 + k * 0.05);
      // Breathed on, then polished, round and round.
      const p = f.act(2, 9, 4.2);
      fog.set(p >= 0 ? hold(clamp01(p * 1.5), 0.12) * 0.62 : 0, p >= 0 ? smooth(clamp01((p - 0.3) / 0.4)) : 0);
      const wipe = p >= 0 ? hold(clamp01((p - 0.22) / 0.6), 0.14) : 0;
      rag.visible = wipe > 0.02;
      const a = p * 34;
      const r = 0.06 + clamp01((p - 0.25) / 0.45) * 0.22;
      rag.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.81);
      rag.rotation.z = a * 0.35;
      rag.scale.setScalar(wipe);
      if (rag.visible) soft.apply((o, base) => {
        for (let i = 0; i < soft.count; i += 1) {
          const x = base[i * 3], y = base[i * 3 + 1];
          const d = Math.hypot(x, y);
          o[i * 3] = x * (1 - d * 0.9); o[i * 3 + 1] = y * (1 - d * 0.9);
          o[i * 3 + 2] = 0.05 * Math.exp(-d * d * 90) + Math.sin(x * 30 + a) * Math.cos(y * 26 - a) * 0.018;
        }
      });
      // And then it gleams.
      const shine = p > 0.8 ? (p - 0.8) / 0.2 : f.act(5, 4, 0.8);
      gleam.show(shine >= 0);
      if (shine >= 0) for (let i = 0; i < 2; i += 1) {
        const x = mix(-0.42, 0.42, shine) + i * 0.09;
        const half = Math.sqrt(Math.max(0, 0.45 ** 2 - x * x));
        gleam.set(i, x, 0, 0.758, i ? 0.4 : 1, 0, 0, -0.2, half * 1.7, 1);
      }
    };
  },

  /* These are a cat. The corner is its ear. */
  "cat-eye-glasses": piece => {
    const glasses = piece.part("glasses");
    const stones = piece.part("stones");
    const frame = piece.soft(piece.part("frame"));
    const corner = piece.pivot([stones], [0.5, 0.26, 0.7]);
    const whisker = std(0x1c1a1b, 0, 0.4);
    const whiskers = [-1, 1].flatMap(side => [0, 1, 2].map(i => {
      const one = new Tendril(whisker, 0.34 - Math.abs(i - 1) * 0.05, t => 0.0075 * (1 - t * 0.8), 12, 5);
      one.mesh.position.set(side * 0.52 + 0.04, -0.2 - i * 0.05, 0.71);
      one.mesh.rotation.z = -side * (Math.PI / 2 + (i - 1) * 0.24);
      piece.bring(glasses, one.mesh);
      return { one, side, i };
    }));
    const twinkle = [[0.84, 0.44], [0.74, 0.36], [0.64, 0.3]].map(([x, y]) => new Glow(piece, stones, 0xffe9b8, 0.16, [x, y, 0.75 - 0.22 * x * x + 0.1]));
    const ear = new Spring(0, 5, 0.3);
    let bent = 9;
    piece.whenStill(() => { bent = 9; });
    return f => {
      // Flicked at a sound, and turned a little toward it.
      const flick = f.act(4, 3.2, 0.35);
      const k = ear.to((flick >= 0 ? -0.34 : 0) + f.joy * 0.4 + (1 - f.awake) * -0.16, f.dt);
      // Only while it moves: the frame is a big extrusion, and an ear is mostly still.
      if (Math.abs(k - bent) > 0.0015) frame.apply((o, base) => {
        bent = k;
        for (let i = 0; i < frame.count; i += 1) {
          const x = base[i * 3], y = base[i * 3 + 1];
          const w = smooth(clamp01((x - 0.46) / 0.2)) * smooth(clamp01((y - 0.12) / 0.2));
          const a = k * w;
          const dx = x - 0.5, dy = y - 0.26;
          o[i * 3] = 0.5 + dx * Math.cos(a) - dy * Math.sin(a);
          o[i * 3 + 1] = 0.26 + dx * Math.sin(a) + dy * Math.cos(a);
          o[i * 3 + 2] = base[i * 3 + 2] + Math.abs(a) * dx * 0.2;
        }
      });
      piece.turn(corner, 0, 0, k);
      whiskers.forEach(({ one, side, i }) => {
        one.mesh.visible = f.awake > 0.02 || f.night > 2;
        one.pose(side * (0.25 + (i - 1) * 0.2) + Math.sin(f.t * 1.6 + i) * 0.08 + f.joy * Math.sin(f.t * 26 + i) * 0.12, 0.04, f.t * 3, 0, smooth(clamp01(f.awake * 1.4)), 0);
      });
      twinkle.forEach((glow, i) => glow.set(Math.max(0, Math.sin(f.t * 2.4 - i * 0.8)) * 0.9));
      piece.turn(glasses, 0, 0, Math.sin(f.c * 0.6) * 0.03 + f.joy * 0.06);
    };
  },

  /* Three octagons, a lock between two wars. Each clicks round in its turn. */
  "s33-deco-lens": piece => {
    const steps = piece.all("step");
    const root = steps[0].parent!;
    const springs = steps.map(() => new Spring(0, 2.4, 0.5));
    const rays = new Motes(piece, root, 16, new THREE.ConeGeometry(0.012, 0.16, 4), std(0xe3c587, 0.8, 0.25));
    const glow = new Glow(piece, root, 0xffe6b0, 0.9, [0, 0, 0.8]);
    const fan = new Spring(0, 1.4, 0.45);
    return f => {
      const n = Math.floor(f.c / 1.5);
      steps.forEach((step, i) => {
        // One of the three at a time: 1, 2, 3, and all together.
        const count = Math.floor((n + 3 - i) / 4) + Math.floor(n / 4);
        const goal = count * (Math.PI / 4) * (i % 2 ? -1 : 1);
        const a = springs[i].to(goal, f.dt);
        const moving = Math.min(1, Math.abs(goal - a) * 3);
        piece.turn(step, 0, 0, a);
        piece.move(step, 0, 0, moving * 0.035 + f.joy * 0.03 * (i + 1));
        piece.size(step, 1 + moving * 0.015);
      });
      // A sunburst when it opens.
      const k = clamp01(fan.to(n % 4 === 3 || f.joy > 0.3 ? 1 : 0, f.dt));
      rays.show(k > 0.02);
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * TAU + Math.PI / 16;
        const r = 0.55 + k * 0.1;
        rays.set(i, Math.cos(a) * r, Math.sin(a) * r, 0.7 - 0.24 * (Math.cos(a) * r) ** 2, k, 0, 0, a - Math.PI / 2, k * (i % 2 ? 1 : 0.65), k * 0.6);
      }
      glow.set(k * 0.4);
    };
  },

  /* Two of them, round the rim, every lap the last. */
  "s33-racing-lens": piece => {
    const glasses = piece.part("glasses");
    const cars = [0xf2ead8, 0x2f6fd6].map(colour => piece.bring(glasses, group(car(colour))));
    const smoke = new Puffs(piece, glasses, 8, 0xe9e4da, 0.09);
    const lights = [0, 1, 2].map(i => new Glow(piece, glasses, 0xff4b3a, 0.16, [-0.1 + i * 0.1, 0.36, 0.86]));
    const lamps = [0, 1, 2].map(i => piece.bring(glasses, mesh(new THREE.SphereGeometry(0.022, 12, 8), lampMaterial(0xff4b3a), -0.1 + i * 0.1, 0.36, 0.8)));
    const RX = 0.56, RY = 0.282;
    let race = 0;
    const gap = [0, 0];
    return f => {
      race += f.dt * (0.2 + f.awake * 1.1 + f.joy * 2.4);
      cars.forEach((holder, i) => {
        // The one behind is always about to pass.
        gap[i] = Math.sin(f.c * 0.5) * 0.35 * (i ? 1 : -1) + (i ? 0.45 : 0);
        const a = -race + gap[i];
        const lane = i ? 0.94 : 1.06;
        const x = Math.cos(a) * RX * lane, y = Math.sin(a) * RY * lane;
        const z = 0.846 - 0.24 * x * x - 0.1 * y * y;
        // Nose along the track (clockwise), wheels on the rim: its up is out of the rim.
        X.set(Math.sin(a) * RX, -Math.cos(a) * RY, 0).normalize();
        Y.set(x * 0.4, y * 0.2, 1).normalize();
        X.addScaledVector(Y, -X.dot(Y)).normalize();
        Z.crossVectors(X, Y);
        holder.visible = true;
        holder.quaternion.setFromRotationMatrix(BASIS.makeBasis(X, Y, Z));
        holder.position.set(x, y, z);
        holder.rotateY(Math.sin(a * 2) * 0.22 * f.awake);
        holder.scale.setScalar(1.8);
      });
      for (let i = 0; i < 8; i += 1) {
        const u = (f.t * 0.9 + i / 8) % 1;
        const a = -race + gap[i % 2] + 0.2 + u * 0.28;
        smoke.set(i, f.awake > 0.4 ? u : -1, Math.cos(a) * RX, Math.sin(a) * RY, 0.87, 0.28 + f.joy * 0.4, 1.2);
      }
      const start = Math.floor(f.t * 1.4) % 5;
      lamps.forEach((lamp, i) => {
        lamp.visible = f.awake < 0.9;
        lamp.scale.setScalar((1 - f.awake) * (i <= start ? 1 : 0.6) || 0.001);
        lights[i].set(i <= start ? (1 - f.awake) * 0.9 : 0);
      });
      piece.turn(glasses, 0, 0, Math.sin(f.t * 9) * 0.004 * f.awake);
    };
  },

  /* In love. It is not subtle. */
  "heart-shades": piece => {
    const glasses = piece.part("glasses");
    const frame = piece.part("frame"), lens = piece.part("lens");
    const up = new Motes(piece, glasses, 10, heartGeometry(0.24), phys(0xff4f6d, { roughness: 0.15, clearcoat: 1 }));
    const over = new Spring(0, 1.7, 0.45);
    let beat = 0;
    return f => {
      beat += f.dt * (0.7 + f.awake * 0.35 + (f.look ? 0.3 : 0) + f.joy * 0.8);
      const b = heartbeat(beat);
      piece.size(frame, 1 + b * 0.055, 1 + b * 0.045, 1 + b * 0.2);
      piece.size(lens, 1 + b * 0.04);
      // Lowered, to look at you over them.
      const k = over.to(f.joy > 0.25 || hold(f.act(3, 9, 2.4), 0.2) > 0.5 ? 1 : 0, f.dt);
      piece.move(glasses, 0, -k * 0.24, k * 0.14);
      piece.turn(glasses, k * 0.34, 0, Math.sin(f.c * 0.8) * 0.04);
      up.show();
      for (let i = 0; i < 10; i += 1) {
        const u = (f.t * (0.16 + hash(i) * 0.1) + hash(i + 3)) % 1;
        const on = i < 3 + f.joy * 7 + f.world.study * 3 ? bump(Math.sqrt(u)) * f.awake : 0;
        const side = i % 2 ? 1 : -1;
        up.set(i, side * (0.3 + hash(i) * 0.3) + Math.sin(u * 7 + i) * 0.06, 0.25 + u * 0.65, 0.78 + u * 0.1, on * (0.6 + hash(i + 1) * 0.8), 0, Math.sin(u * 5 + i) * 0.7, Math.sin(u * 4 + i) * 0.3);
      }
    };
  },

  /* A rose window: the sun goes round it, and each colour has its moment. */
  "s33v4-orbital-stainedglass": piece => {
    const window_ = piece.part("window");
    const panes = piece.all("pane");
    const COLOURS = [0xff4a5f, 0xffd24a, 0x3fe08a, 0x5a86ff, 0xff63ad, 0x66d4ff];
    const lit = panes.map((_, i) => {
      const a = ((i + 0.5) * Math.PI) / 3;
      return new Glow(piece, window_, COLOURS[i], 0.46, [Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0.76]);
    });
    // Dust in the light, taking the colour it passes through.
    const dust = COLOURS.map(colour => new Motes(piece, window_, 4, new THREE.OctahedronGeometry(0.012, 0), lampMaterial(colour)));
    const turn = new Spring(0, 0.8, 0.6);
    return f => {
      const n = Math.floor(f.c / 4.5) + (f.joy > 0.4 ? 1 : 0);
      piece.turn(window_, 0, 0, turn.to(n * (Math.PI / 3), f.dt));
      panes.forEach((pane, i) => {
        const a = ((i + 0.5) * Math.PI) / 3;
        const sun = Math.max(0, Math.cos(a - f.c * 0.9));
        const k = sun ** 2 * (0.4 + f.awake * 0.6) + f.joy * 0.5;
        piece.move(pane, Math.cos(a) * k * 0.012, Math.sin(a) * k * 0.012, k * 0.045);
        lit[i].set(k, 0.8 + k * 0.3);
        dust[i].show();
        for (let j = 0; j < 4; j += 1) {
          const u = (f.t * 0.16 + j / 4 + i * 0.13) % 1;
          const b = a + (hash(i * 4 + j) - 0.5) * 0.8;
          const r = 0.34 + u * 0.24;
          dust[i].set(j, Math.cos(b) * r, Math.sin(b) * r, 0.75 + u * 0.16, bump(u) * (0.25 + k), f.t + j, f.t, 0);
        }
      });
    };
  },

  /* A penguin has found the only snow for miles, and it is on your goggles. */
  "s33v4-orbital-snowgoggle": piece => {
    const mask = piece.part("mask");
    const snow = new THREE.SphereGeometry(1, 28, 12);
    const drift = piece.bring(mask, mesh(snow, phys(0xffffff, { roughness: 0.65, sheen: 0.5 }), 0, 0.385, 0.71));
    const flakes = new Motes(piece, mask, 16, new THREE.IcosahedronGeometry(0.013, 0), phys(0xffffff, { roughness: 0.5 }));
    const pip = penguin();
    const walker = piece.bring(mask, group(pip.group));
    const deep = new Spring(0.4, 0.8, 0.7);
    let x = -0.2, goal = 0.2, wait = 1, way = 1, belly = 0;
    const top = (at: number) => 0.4 * Math.sqrt(Math.max(0, 1 - (at / 0.64) ** 2));
    return f => {
      const depth = deep.to(0.35 + f.world.snow * 0.75 + f.awake * 0.08, f.dt);
      drift.visible = true;
      drift.scale.set(0.34 + depth * 0.1, 0.05 + depth * 0.055, 0.075);
      wait -= f.dt * (0.2 + f.awake);
      if (wait < 0 && Math.abs(goal - x) < 0.01) { goal = -goal * (0.7 + hash(f.t) * 0.5); if (Math.abs(goal) < 0.12) goal = 0.22 * -Math.sign(x || 1); goal = Math.max(-0.28, Math.min(0.28, goal)); wait = 2 + hash(f.t + 1) * 3; }
      const d = goal - x;
      const moving = Math.abs(d) > 0.01 ? 1 : 0;
      // It walks, until it remembers it does not have to.
      belly += ((f.joy > 0.2 || (moving && Math.sin(f.c * 0.4) > 0.2) ? 1 : 0) - belly) * Math.min(1, f.dt * 6);
      x += Math.sign(d) * Math.min(Math.abs(d), f.dt * (0.07 + belly * 0.28 + f.joy * 0.3));
      if (moving) way += (Math.sign(d) - way) * Math.min(1, f.dt * 8);
      walker.visible = true;
      walker.position.set(x, top(x) + 0.03 + depth * 0.04 + belly * 0.05, 0.74 - belly * 0.06);
      walker.scale.setScalar(0.27);
      const waddle = moving * (1 - belly);
      walker.rotation.set(0, way * (moving ? 1.2 : 0.35), 0);
      walker.rotateX(belly * 1.35);
      walker.rotateZ(Math.sin(f.t * 11) * 0.16 * waddle);
      pip.live(f, 3, mix(0.1, 1, f.awake), Math.max(waddle * 0.5, belly));
      flakes.show();
      for (let i = 0; i < 16; i += 1) {
        const k = (f.t * (0.14 + hash(i) * 0.08) + hash(i + 3)) % 1;
        const on = i < 5 + f.world.snow * 11 ? hold(k, 0.1) : 0;
        flakes.set(i, (hash(i + 5) - 0.5) * 1.2 + Math.sin(k * 8 + i) * 0.05, 0.75 - k * 1.2, 0.84 + hash(i) * 0.06, on * (0.6 + hash(i + 1) * 0.8), k * 5, i, k * 4);
      }
      piece.turn(mask, 0, 0, x * -0.02);
    };
  },

  /* Nearest the sun: the visor comes down by day, and up at dusk. */
  "s33v4-space-mercury-shield": piece => {
    const visor = piece.part("visor");
    const glass = piece.part("glass");
    const root = visor.parent!;
    const brim = piece.pivot([visor], [0, 0.52, 0.5]);
    const wind = new Motes(piece, root, 22, new THREE.CapsuleGeometry(0.005, 0.05, 3, 6), lampMaterial(0xffca7a));
    const world = piece.bring(root, group(mesh(new THREE.SphereGeometry(0.06, 20, 14), std(0x9b9086, 0.2, 0.7)), mesh(new THREE.SphereGeometry(0.0615, 20, 14, 0, Math.PI), std(0xe9d8bd, 0.1, 0.6))));
    const sun = new Glow(piece, root, 0xffc46a, 0.6);
    const down = new Spring(0, 1.1, 0.45);
    return f => {
      const bright = f.world.hour > 6 && f.world.hour < 18 ? 1 : 0;
      const k = down.to((bright ? 0.34 : -0.5) * (0.5 + f.awake * 0.5) - f.joy * 0.8 + Math.sin(f.c * 0.7) * 0.06, f.dt);
      piece.turn(brim, k, 0, 0);
      piece.move(glass, 0, 0, Math.sin(f.t * 1.3) * 0.006);
      // 88 days a year: it hurries.
      const a = f.c * 0.75;
      const px = Math.cos(a) * 0.66, pz = Math.sin(a);
      world.visible = true;
      // Below the pupil as it passes in front.
      world.position.set(px, 0.02 - Math.sin(a) * 0.44, 0.72 + pz * 0.24);
      world.rotation.y = f.t * 0.6;
      world.scale.setScalar(0.9 + pz * 0.2);
      sun.sprite.position.set(-0.6, 0.36, 0.8);
      sun.set(0.7 + Math.sin(f.t * 2.2) * 0.12);
      wind.show();
      for (let i = 0; i < 22; i += 1) {
        const u = (f.t * (0.35 + hash(i) * 0.25 + f.joy * 0.6) + hash(i + 2)) % 1;
        const lane = (hash(i + 6) - 0.5) * 0.9;
        const x = mix(-0.75, 0.8, u);
        // Parted by the shield, as a stream is by a stone.
        const part = Math.exp(-x * x * 7);
        const y = lane + Math.sign(lane || 1) * part * Math.max(0, 0.56 - Math.abs(lane));
        const slope = -2 * 7 * x * part * Math.sign(lane || 1) * Math.max(0, 0.56 - Math.abs(lane)) ;
        wind.set(i, x, y, 0.76, hold(u, 0.15) * (0.6 + hash(i) * 0.6), 0, 0, Math.atan(slope * 0.6) - Math.PI / 2);
      }
    };
  },

  /* It listens to the deep: a sweep, an echo, and once in a while a light down there. */
  "s33v4-space-neptune-depth": piece => {
    const inner = piece.part("inner");
    const root = inner.parent!;
    const beam = piece.bring(root, group(new THREE.Mesh(new THREE.RingGeometry(0.3, 0.495, 18, 1, 0, 0.9), new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })), box(0.2, 0.008, 0.006, lampMaterial(0xbfeaff), 0.395, 0, 0)));
    beam.children[0].rotation.z = -0.9;
    const blips = [0, 1, 2, 3].map(i => ({ a: hash(i * 2 + 1) * TAU, r: 0.35 + hash(i + 4) * 0.11, glow: new Glow(piece, root, 0x9be4ff, 0.16), dot: piece.bring(root, mesh(new THREE.SphereGeometry(0.014, 10, 8), lampMaterial(0xbfeaff))) }));
    const deep = fish({ body: 0x2b3a6a, belly: 0x5468a6, round: 1.35, iris: 0xd8f6ff });
    const angler = piece.bring(root, group(deep.group));
    const rod = new Tendril(std(0x2b3a6a, 0, 0.5), 0.36, t => 0.018 * (1 - t * 0.6), 12, 6);
    rod.mesh.position.set(0.16, 0.16, 0);
    rod.mesh.rotation.z = -0.5;
    const lure = mesh(new THREE.SphereGeometry(0.05, 12, 10), lampMaterial(0xc9fff0));
    angler.children[0].add(rod.mesh, lure);
    const shine = new Glow(piece, angler, 0x9dffe6, 0.7);
    const bubbles = new Motes(piece, root, 8, new THREE.SphereGeometry(0.014, 8, 6), phys(0xdff5ff, { roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.75 }));
    return f => {
      const sweep = -f.c * 1.15;
      piece.turn(inner, 0, 0, f.c * 0.2);
      beam.visible = true;
      beam.position.z = 0.735;
      beam.rotation.z = sweep;
      blips.forEach(({ a, r, glow, dot }) => {
        // Lit as the beam passes it, and fading after.
        const since = ((((a - sweep) % TAU) + TAU) % TAU) / TAU;
        const k = Math.exp(-since * 5) * (0.3 + f.awake * 0.7);
        dot.visible = k > 0.03;
        dot.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.74);
        dot.scale.setScalar(k);
        glow.sprite.position.copy(dot.position).setZ(0.77);
        glow.set(k, 1 + k);
      });
      const b = 1.2 + f.c * 0.2;
      angler.visible = true;
      angler.position.set(Math.cos(b) * 0.7, Math.sin(b) * 0.68, 0.74);
      angler.rotation.set(0, Math.sin(b) > 0 ? Math.PI : 0, Math.sin(f.c) * 0.1);
      angler.scale.setScalar(0.24);
      deep.swim(f, 4, mix(0.1, 0.5, f.awake) + f.joy, mix(0.35, 1, f.awake));
      const tip = rod.pose(1.5 + Math.sin(f.t * 1.6) * 0.3, 0.1, f.t * 2);
      lure.position.copy(tip).applyEuler(rod.mesh.rotation).add(rod.mesh.position);
      shine.sprite.position.copy(lure.position);
      shine.set(0.7 + Math.sin(f.t * 3) * 0.2 + f.joy * 0.5);
      bubbles.show();
      for (let i = 0; i < 8; i += 1) {
        const k = (f.t * 0.22 + i / 8) % 1;
        bubbles.set(i, 0.62 + Math.sin(k * 9 + i) * 0.03, 0.2 + k * 0.5, 0.7, bump(Math.sqrt(k)) * (0.5 + hash(i)));
      }
    };
  },
};

