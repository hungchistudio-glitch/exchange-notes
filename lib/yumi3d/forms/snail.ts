import * as THREE from "three";

import { buildSnail } from "../companions";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { hash, TAU } from "../souls/soul";
import { gem, type FormPiece } from "./crystal";
import {
  at, behindForm, besideForm, core, formLife, head, helm, kitOf, ringForm, shield, sized, turned, warrior, weapon,
  type Colours, type Head, type Kit, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The snail's forms (Chi, 2026-12-12): 慢步騎士 → 銀河螺守護.
   Slow and steady: its shell keeps time, and at last it keeps the stars.

     0 寶寶   walking her brow (companions.ts)
     1 少年   螺旋蝸牛: a crystal spiral along its shell, the tips of its
              tentacles lit
     2 成年   時鐘蝸牛: sliding along the top of her ring, its shell a clock
              whose hands go round
     3 完全體 慢步騎士: beside her on its foot, its shell a great shield, a
              clock hand for a lance, a helm over its eye stalks
     4 究極體 銀河螺守護: behind her, its shell a galaxy turning, its eyes the
              steadiest, a gem on its brow
   ========================================================= */

const COLOURS: Colours = { body: 0xe8c9a8, pale: 0xfff1e0, dark: 0x8a3f28, crystal: 0xffd49a, glow: 0xffb35c, core: 0xfff6e6, iris: 0xffbf2a, wet: true };

const fleshOf = (k: Kit) => real(phys(k.c.body, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.2 }), { skin: { kind: "wet", scale: 0.06 } });
/** Its shell, in bands of rust and cream along its growth (realism/ draws the lines). */
const shellOf = () => real(phys(0xd9714f, { roughness: 0.16, clearcoat: 1, iridescence: 0.4 }), { skin: { kind: "shell", flow: [1, 0, 0] } });
const lit = (k: Kit) => phys(0xfff0c8, { roughness: 0.3, emissive: k.c.glow, emissiveIntensity: 1.1 });

/** A flat spiral `r` across, its side toward +Z, turning `turns` times in to its centre. */
function spiral(r: number, turns: number, n = 90) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, a = -1.9 + t * TAU * turns, rr = r * (1 - t) ** 1.05;
    pts.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, t * r * 0.45));
  }
  return pts;
}

/** A shell: a coiled tube, thick at its mouth and fine at its centre. */
function shellCoil(r: number, material: THREE.Material, turns = 2.6, segments = 120, thick = 0.75) {
  const pts = spiral(r, turns);
  return { pts, coil: mesh(taperedTube(new THREE.CatmullRomCurve3(pts), t => r * thick * (1 - t) ** 0.9 + r * 0.04, segments, 14), material) };
}

/** Its face: soft and wet, its eyes up on stalks, two short feelers below, lit at their tips. */
function snailHead(k: Kit, scale: number, place: V3, o: { visor?: boolean; helmed?: boolean } = {}): Head & { stalks: THREE.Object3D[] } {
  const stalks: THREE.Object3D[] = [];
  const flesh = fleshOf(k);
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eyesOnTop: true, eye: 0.085, wet: true, wide: 1.05 }, {
    marks: false,
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.18, 0.45], mouthSize: 0.06,
    dress(look) {
      look.head.scale.set(1.05, 0.86, 1);
      for (const [i, eye] of look.eyes.entries()) {
        const side = i ? 1 : -1;
        // Up on a long soft stalk, leaning out.
        eye.position.set(side * 0.3, 0.92, 0.12);
        const stalk = turned(mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.6, 10), flesh, side * 0.25, 0.6, 0.1), 0, 0, -side * 0.16);
        stalks.push(stalk);
        look.head.add(stalk);
        if (o.helmed) {
          // A crystal sleeve up each stalk, a platinum band at its top.
          const sleeve = turned(mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.36, 10, 1, true), phys(k.c.crystal, { roughness: 0.1, transparent: true, opacity: 0.5, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }), side * 0.27, 0.66, 0.11), 0, 0, -side * 0.16);
          const band = turned(mesh(new THREE.TorusGeometry(0.075, 0.012, 4, 16), k.trim, side * 0.29, 0.82, 0.12), Math.PI / 2, 0, -side * 0.16);
          look.head.add(sleeve, band);
        }
      }
      // Two short feelers under its face, their tips lit.
      for (const side of [-1, 1]) {
        const feeler = turned(mesh(new THREE.CapsuleGeometry(0.035, 0.14, 4, 8), flesh, side * 0.18, -0.24, 0.4), 0.9, 0, side * 0.5);
        const tip = mesh(new THREE.SphereGeometry(0.04, 10, 8), lit(k), side * 0.24, -0.32, 0.5);
        look.head.add(feeler, tip);
      }
    },
  });
  return { ...made, stalks };
}

/** Its body: a soft foot from the origin along +X, its head end raised, its tail end fine. */
function footOf(k: Kit, length: number, girth: number) {
  const points = [[-length * 0.55, girth * 0.25, 0], [-length * 0.25, girth * 0.55, 0], [0, girth * 0.75, 0], [length * 0.3, girth * 0.85, 0], [length * 0.45, girth * 1.3, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  return mesh(taperedTube(new THREE.CatmullRomCurve3(points), t => girth * (0.25 + 0.75 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5)), 32, 14), fleshOf(k));
}

// ------------------------------------------------------------- 1 少年

/* 螺旋蝸牛: a crystal spiral along its shell, the tips of its tentacles lit. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const snail = buildSnail(({ house, pts, balls, feelers }) => {
    // A line of crystal following the shell's turn, just proud of it.
    const ridge = pts.slice(4, 80).map((p, i) => p.clone().setZ(p.z + 0.066 * (1 - (i + 4) / 90) ** 0.9 + 0.006));
    house.add(mesh(taperedTube(new THREE.CatmullRomCurve3(ridge), t => 0.009 * (1 - t * 0.6), 70, 5), k.shell));
    house.add(at(gem(0.012, k.shell, k.trim, k.heart), pts[pts.length - 1].x, pts[pts.length - 1].y, pts[pts.length - 1].z + 0.03));
    // Lit tips: a small lamp over each eye and at each feeler's end.
    const lamp = lit(k);
    for (const ball of balls) ball.add(at(mesh(new THREE.SphereGeometry(0.008, 8, 6), lamp), 0, 0.016, 0));
    for (const feeler of feelers) feeler.add(at(mesh(new THREE.SphereGeometry(0.0075, 8, 6), lamp), 0, 0.016, 0));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(snail);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 時鐘蝸牛: sliding along the top of her ring, its shell a clock whose hands go round. */
function buildClockSnail(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const body = footOf(k, 0.62, 0.075);
  const { coil } = shellCoil(0.21, shellOf());
  const house = group(coil);
  house.position.set(-0.06, 0.32, -0.02);
  // The clock: a face of mother-of-pearl over the coil, twelve marks, two hands.
  const dial = mesh(new THREE.CircleGeometry(0.13, 36), phys(0xfff8ec, { roughness: 0.2, clearcoat: 1, iridescence: 0.8, transparent: true, opacity: 0.88 }), 0, 0, 0.115);
  const ring = mesh(new THREE.TorusGeometry(0.13, 0.008, 6, 36), k.trim, 0, 0, 0.116);
  const marks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU;
    return turned(mesh(new THREE.BoxGeometry(0.006, i % 3 ? 0.016 : 0.028, 0.004), i % 3 ? k.trim : k.shell, Math.sin(a) * 0.11, Math.cos(a) * 0.11, 0.118), 0, 0, -a);
  });
  const hourHand = group(mesh(new THREE.BoxGeometry(0.012, 0.065, 0.004), k.dark, 0, 0.03, 0));
  const minuteHand = group(mesh(new THREE.BoxGeometry(0.008, 0.1, 0.004), k.dark, 0, 0.048, 0));
  hourHand.position.z = 0.12; minuteHand.position.z = 0.122;
  const pin = mesh(new THREE.SphereGeometry(0.012, 10, 8), k.shell, 0, 0, 0.124);
  house.add(dial, ring, ...marks, hourHand, minuteHand, pin);
  const face = snailHead(k, 0.3, [0.3, 0.17, 0.04]);
  const UP = [0.02, 0.03, 0.02] as const, DOWN = [0.03, -0.03, 0.03] as const;
  face.look.group.position.set(...UP);
  // A trail of shine behind it, along her ring.
  const trail = sized(mesh(new THREE.CircleGeometry(0.2, 20), phys(0xeafbff, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.4, iridescence: 1, depthWrite: false }), -0.5, 0.004, 0.02), 1.6, 1, 0.35);
  trail.rotation.x = -Math.PI / 2;
  const heart = at(core(k, 0.026), 0.16, 0.12, 0.09);
  const front = group(trail, body, house, face.face, heart);
  formLife(front, {
    seed: 151, head: face, up: UP, down: DOWN, tilt: 0.1, body: house,
    lights: [{ at: [0.16, 0.12, 0.14], colour: k.c.glow, size: 0.22, base: 0.5 }],
    more: piece => f => {
      // The hands keep her own time, as the world says it is.
      const hour = f.world.hour;
      piece.turn(hourHand, 0, 0, -(hour % 12) / 12 * TAU);
      piece.turn(minuteHand, 0, 0, -(hour % 1) * TAU);
      face.stalks.forEach((one, i) => piece.turn(one, 0, 0, Math.sin(f.t * 0.7 + i * 1.8) * 0.08));
    },
  });
  return ringForm(front, 100, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 慢步騎士: beside her on its foot, its shell a great shield, a clock hand for a lance, a helm over its eye stalks. */
function buildSlowKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const lance = weapon("lance", k);
  // A clock hand's point on the lance's tip.
  const arrow = turned(mesh(new THREE.ConeGeometry(0.06, 0.14, 4), k.dark, 0, 1.12, 0), 0, Math.PI / 4, 0);
  lance.object.add(arrow);
  const shell = shield("shell", k, 0.3);
  const flesh = fleshOf(k);
  const w = warrior(k, { lower: "foot", weapon: lance.object, shield: shell, hands: flesh, front: k.pale, torso: flesh, softArms: true, limbMaterial: flesh });
  const face = snailHead(k, 0.5, [w.neck[0], w.neck[1] - 0.04, w.neck[2]], { visor: true, helmed: true });
  helm(k, face.look.head, ["visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // Its own shell on its back, a smaller one, a clock in it.
  const { coil } = shellCoil(0.24, shellOf(), 2.4, 100);
  const house = group(coil);
  house.position.set(w.back[0], w.back[1] + 0.05, w.back[2] - 0.12);
  house.rotation.y = Math.PI;
  w.front.add(face.face, house);
  formLife(w.front, {
    seed: 153, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: lance.object, limbs: w.limbs,
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.3, base: 0.65 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xffe4c0, size: 0.36, base: 0.5 }],
    more: piece => f => face.stalks.forEach((one, i) => piece.turn(one, 0, 0, Math.sin(f.t * 0.6 + i * 1.8) * 0.05)),
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 銀河螺守護: behind her, its shell a galaxy turning, its eyes the steadiest, a gem on its brow. */
function buildGalaxy(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const flesh = fleshOf(k);
  const { body, neck, heartAt } = guardian(k, { build: "snail", tall: 0.9, chest: flesh, ruff: k.pale, mane: false });
  const face = snailHead(k, 0.77, neck, { helmed: true });
  face.look.head.add(at(gem(0.07, k.shell, k.trim, k.heart), 0, 0.32, 0.46));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // The shell, great and behind it: a coil that is a galaxy, its arms of stars turning.
  const R = 1.25;
  // Deep violet, lit from within: on the pale page a dark glass only read as grey.
  const { coil } = shellCoil(R, phys(0x3b2a6e, { roughness: 0.2, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.4, emissive: 0x6a4cc8, emissiveIntensity: 0.4, transparent: true, opacity: 0.6, depthWrite: false }), 2.2, 110, 0.3);
  // Its stars lie over the coil, not inside it (the outer whorl is about 0.43 thick).
  const starMat = std(0xffffff, 0, 0.3, { emissive: k.c.glow, emissiveIntensity: 1.2 });
  const paleStar = std(0xffffff, 0, 0.3, { emissive: 0xcfe0ff, emissiveIntensity: 1.1 });
  const ARMS = 3, EACH = 40;
  const stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), starMat, ARMS * EACH);
  const blue = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), paleStar, 40);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (let arm = 0; arm < ARMS; arm += 1) for (let i = 0; i < EACH; i += 1) {
    const t = i / EACH, a = (arm / ARMS) * TAU + t * TAU * 0.9, r = 0.12 + t * R * 0.95;
    const scatter = (hash(arm * 100 + i) - 0.5) * 0.14 * (0.5 + t);
    p.set(Math.cos(a) * (r + scatter), Math.sin(a) * (r + scatter), 0.46 + (hash(i + arm) - 0.5) * 0.08);
    const size = 0.02 + hash(i * 3 + arm) * 0.03 * (1 - t * 0.5);
    stars.setMatrixAt(arm * EACH + i, m.compose(p, q, s.set(size, size, size)));
  }
  for (let i = 0; i < 40; i += 1) {
    const a = hash(i * 7) * TAU, r = Math.sqrt(hash(i * 11)) * R;
    blue.setMatrixAt(i, m.compose(p.set(Math.cos(a) * r, Math.sin(a) * r, 0.44), q, s.setScalar(0.01 + hash(i) * 0.014)));
  }
  stars.instanceMatrix.needsUpdate = true; blue.instanceMatrix.needsUpdate = true;
  const centre = sized(mesh(new THREE.SphereGeometry(0.14, 16, 12), std(0xfff6e0, 0, 0.3, { emissive: k.c.glow, emissiveIntensity: 1.4 }), 0, 0, 0.4), 1, 1, 0.5);
  const galaxy = group(coil, stars, blue, centre);
  galaxy.position.set(0.1, 0.75, -0.7);
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const front = group(galaxy, body, heart, face.face);
  formLife(front, {
    seed: 157, head: face, up: UP, down: DOWN, body,
    spin: [{ part: galaxy, speed: 0.08, axis: "z" }],
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xfff0dc, size: 0.7, base: 0.85 }, { parent: galaxy, at: [0, 0, 0.3], colour: k.c.glow, size: 0.9, base: 0.45 }],
    // Its stalks hardly move: the steadiest eyes of all.
    more: piece => f => face.stalks.forEach((one, i) => piece.turn(one, 0, 0, Math.sin(f.t * 0.3 + i * 1.8) * 0.02)),
  });
  return behindForm(front);
}

export const SNAIL_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildClockSnail, 3: buildSlowKnight, 4: buildGalaxy };
