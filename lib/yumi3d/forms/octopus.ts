import * as THREE from "three";

import { SHELL_RADIUS, TUBE_RADIUS } from "../anatomy";
import { buildOctopus } from "../companions";
import { group, mesh, phys, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { TAU } from "../souls/soul";
import { BEHIND, gem, GUARDIAN_SCALE, type FormPiece } from "./crystal";
import {
  at, behindForm, besideForm, core, formLife, head, helm, kitOf, ringForm, shield, sized, warrior, weapon,
  type Colours, type Head, type Kit, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The octopus's forms (Chi, 2026-12-12): 深海騎士 → 擁抱巨章.
   Clever and clinging: it holds on to her, more of her with every form.
   It has eight arms in every form, and they are counted (Chi: 章魚最後應該
   要有八隻腳).

     0 寶寶   hanging from her ring (companions.ts)
     1 少年   晶盤章魚: its suckers crystal, a small gem on its crown
     2 成年   抱環章魚: sitting on her ring, four arms hugging it, a crystal
              helmet over its mantle
     3 完全體 深海騎士: beside her on eight arms, a diver's helmet and a
              visor, a crystal anchor and a round shield
     4 究極體 擁抱巨章: behind her, six arms spread wide and two wound round
              her ring in front, crystal suckers, a core at its chest
   ========================================================= */

const COLOURS: Colours = { body: 0xf0665a, pale: 0xffd0c8, dark: 0xb83a30, crystal: 0x8ff0e0, glow: 0x2fd8c0, core: 0xeafffb, iris: 0xffbf2a, wet: true };

const skinOf = (k: Kit) => real(phys(k.c.body, { roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.15 }), { skin: { kind: "wet" } });

/** One arm along `points`, `r` thick at its root and fine at its tip. */
function arm(points: readonly THREE.Vector3[], r: number, material: THREE.Material, segments = 48) {
  const curve = new THREE.CatmullRomCurve3([...points], false, "centripetal");
  return { curve, mesh: mesh(taperedTube(curve, t => r * (1 - t * 0.86) + 0.004, segments, 8), material) };
}

/**
 * Crystal suckers down arms, `each` to an arm, set on the side `facing(t)`
 * says (toward her ring for an arm round it, toward the reader for one
 * spread out), smaller toward the tip.
 */
function suckers(k: Kit, arms: ReadonlyArray<{ curve: THREE.Curve<THREE.Vector3>; r: number; facing: (t: number, at: THREE.Vector3) => THREE.Vector3 }>, each: number) {
  const disc = new THREE.SphereGeometry(1, 6, 3);
  const many = new THREE.InstancedMesh(disc, k.shell, arms.length * each);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  arms.forEach((one, i) => {
    for (let n = 0; n < each; n += 1) {
      const t = 0.12 + (n / each) * 0.78;
      one.curve.getPointAt(t, p);
      const out = one.facing(t, p).normalize();
      const r = one.r * (1 - t * 0.86) + 0.004;
      p.addScaledVector(out, r * 0.85);
      q.setFromUnitVectors(up, out);
      const size = r * 0.42;
      m.compose(p, q, s.set(size, size, size * 0.45));
      many.setMatrixAt(i * each + n, m);
    }
  });
  many.instanceMatrix.needsUpdate = true;
  return many;
}

/** Its face: big slotted eyes, a small smile, and its mantle rising behind and above. */
function octoHead(k: Kit, scale: number, place: V3, o: { visor?: boolean; mantle?: number } = {}): Head & { mantle: THREE.Group } {
  const mantle = group();
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.1, wet: true, wide: 1.12, iris: k.c.iris }, {
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.24, 0.46], mouthSize: 0.06,
    dress(look) {
      const size = o.mantle ?? 1;
      const dome = sized(mesh(new THREE.SphereGeometry(0.5, 28, 20), skinOf(k), 0, 0, 0), 0.98 * size, 1.18 * size, 1.02 * size);
      // Pale spots over its mantle, and a pale ring under each eye.
      const spots = [[-0.2, 0.25, 0.4], [0.18, 0.32, 0.38], [0.04, 0.46, 0.3], [-0.3, 0.05, 0.36], [0.3, 0.1, 0.34]].map(([x, y, z], i) => mesh(new THREE.SphereGeometry(0.035 + (i % 2) * 0.015, 10, 8), k.pale, x * size, y * size, z * size));
      mantle.add(dome, ...spots);
      mantle.position.set(0, 0.36, -0.14);
      mantle.rotation.x = -0.28;
      look.head.add(mantle);
    },
  });
  return { ...made, mantle };
}

// ------------------------------------------------------------- 1 少年

/* 晶盤章魚: its suckers crystal, a small gem on its crown. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const octopus = buildOctopus(({ mantle, suckers: cups, body }) => {
    cups.material = k.shell;
    body.add(at(gem(0.026, k.shell, k.trim, k.heart), mantle.position.x, mantle.position.y + 0.17, mantle.position.z + 0.02));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(octopus);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 抱環章魚: sitting on her ring, four arms hugging it, a crystal helmet over its mantle. */
function buildHugger(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const skin = skinOf(k);
  const SCALE = 1.6;
  // Her ring's tube, in this form's own frame: along X, under it.
  const tubeY = -(TUBE_RADIUS * 0.88) / SCALE, tubeR = TUBE_RADIUS / SCALE;
  const face = octoHead(k, 0.36, [0, 0.27, 0.06]);
  helm(k, face.mantle, ["cap"]);
  const UP = [0, 0.04, 0.02] as const, DOWN = [0, -0.03, 0.04] as const;
  face.look.group.position.set(...UP);
  // Four arms round her ring, two to each side of it, each wound a turn and a half.
  const hold = [-0.27, -0.13, 0.13, 0.27].map((x, i) => {
    const points: THREE.Vector3[] = [new THREE.Vector3(x * 0.4, 0.08, 0.05)];
    for (let n = 0; n <= 10; n += 1) {
      const a = Math.PI / 2 - (n / 10) * Math.PI * 1.6, r = tubeR + 0.045;
      points.push(new THREE.Vector3(x + Math.sign(x) * n * 0.012, tubeY + Math.sin(a) * r, Math.cos(a) * r * (i % 2 ? 1 : 1.04)));
    }
    return { ...arm(points, 0.05, skin, 40), r: 0.05, facing: (_t: number, p: THREE.Vector3) => new THREE.Vector3(0, tubeY - p.y, -p.z) };
  });
  // The other four lie along the top of her ring, two each way, curling.
  const rest = [-1, -1, 1, 1].map((side, i) => {
    const z = i % 2 ? -0.06 : 0.1;
    const points = [0, 1, 2, 3, 4].map(n => new THREE.Vector3(side * (0.08 + n * 0.12), 0.04 + Math.sin(n * 0.9 + i) * 0.03, z + (n === 4 ? 0.06 : 0)));
    points.push(new THREE.Vector3(side * 0.62, 0.1, z + 0.12));
    return { ...arm(points, 0.045, skin, 36), r: 0.045, facing: () => new THREE.Vector3(0, -0.4, 1) };
  });
  // Suckers on the arms that move go with them, inside their own pivots.
  const cups = suckers(k, hold, 9);
  const rests = rest.map(one => group(one.mesh, suckers(k, [one], 9)));
  const heart = at(core(k, 0.03), 0, 0.12, 0.2);
  const front = group(...hold.map(one => one.mesh), ...rests, cups, face.face, heart);
  formLife(front, {
    seed: 131, head: face, up: UP, down: DOWN, tilt: 0.12, body: face.mantle,
    lights: [{ at: [0, 0.14, 0.26], colour: k.c.glow, size: 0.26, base: 0.55 }],
    more: piece => f => {
      // The free arms curl and uncurl, one after the other.
      rests.forEach((one, i) => piece.turn(one, Math.sin(f.t * 0.8 + i * 1.6) * 0.08, 0, Math.sin(f.t * 0.6 + i) * 0.06 * (1 + f.joy * 2)));
    },
  });
  return ringForm(front, 104, SCALE);
}

// ------------------------------------------------------------- 3 完全體

/* 深海騎士: beside her on eight arms, a diver's helmet and a visor, a crystal anchor and a round shield. */
function buildDeepKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const anchor = weapon("anchor", k);
  const round = shield("round", k, 0.26);
  const skin = skinOf(k);
  const w = warrior(k, { lower: "tentacles", legs: 8, weapon: anchor.object, shield: round, hands: skin, front: k.pale, torso: skin, softArms: true, limbMaterial: skin });
  // Its mantle kept small, inside the diver's dome.
  const face = octoHead(k, 0.5, [w.neck[0], w.neck[1] - 0.02, w.neck[2]], { visor: true, mantle: 0.62 });
  face.mantle.position.set(0, 0.26, -0.1);
  helm(k, face.look.head, ["dive", "visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // Bubbles from its helmet's valve.
  const valve = at(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 10), k.trim), 0.3, 0.42, -0.1);
  face.look.head.add(valve);
  w.front.add(face.face);
  formLife(w.front, {
    seed: 133, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: anchor.object, limbs: w.limbs,
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xc8fff4, size: 0.4, base: 0.5 }],
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 擁抱巨章: behind her, six arms spread wide and two wound round her ring in front, crystal suckers, a core at its chest. */
function buildGreatHug(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const skin = skinOf(k);
  const { body, neck, heartAt } = guardian(k, { build: "octopus", tall: 0.88, chest: skin, ruff: k.pale, mane: false });
  const face = octoHead(k, 0.8, neck, { mantle: 1.15 });
  face.look.head.add(at(gem(0.07, k.shell, k.trim, k.heart), 0, 0.98, 0.2));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // Six arms spread behind it in a fan, three each side, clear of its head above and of her below; their tips curl up.
  const spread = [195, 155, 118, 62, 25, -15].map(degrees => {
    const a = THREE.MathUtils.degToRad(degrees), length = 1.6;
    const dir = new THREE.Vector2(Math.cos(a), Math.sin(a));
    const side = new THREE.Vector2(-dir.y, dir.x);
    if (side.y < 0) side.multiplyScalar(-1);
    const points = [0, 1, 2, 3, 4, 5, 6, 7].map(n => {
      // A wave along it, as an arm lies in water, then a curl at the tip.
      const u = n / 7, curl = Math.max(0, u - 0.55) * 1.6 + Math.sin(u * Math.PI * 1.6) * 0.22;
      return new THREE.Vector3(dir.x * length * u + side.x * curl * 0.5, -0.1 + dir.y * length * u + side.y * curl * 0.5 + (1 - u) * 0.2, -0.45 - u * 0.25);
    });
    return { ...arm(points, 0.2, skin, 40), r: 0.2, facing: () => new THREE.Vector3(0, 0, 1) };
  });
  /* Two round her ring, in front of her, worked out in her own frame and
     brought into this one: the guardian stands at BEHIND, GUARDIAN_SCALE big. */
  const toHere = (x: number, y: number, z: number) => new THREE.Vector3((x - BEHIND[0]) / GUARDIAN_SCALE, (y - BEHIND[1]) / GUARDIAN_SCALE, (z - BEHIND[2]) / GUARDIAN_SCALE);
  const hug = [{ from: -1, at: 205 }, { from: 1, at: 248 }].map(({ from, at: degrees }) => {
    const c = THREE.MathUtils.degToRad(degrees), r = TUBE_RADIUS + 0.12;
    const points = [toHere(from * 0.9 - 1.05, 0.1, -1.1), toHere(Math.cos(c) * 2.3, Math.sin(c) * 2.3, -0.6)];
    // A turn and a half round the tube, sliding along the ring as it goes.
    for (let n = 0; n <= 12; n += 1) {
      const along = c + (n / 12) * 0.35 * -from, spin = Math.PI * 0.5 + (n / 12) * TAU * 1.4;
      const radial = new THREE.Vector3(Math.cos(along), Math.sin(along), 0);
      const p = radial.clone().multiplyScalar(SHELL_RADIUS + Math.cos(spin) * r);
      p.z = Math.sin(spin) * r;
      points.push(toHere(p.x, p.y, p.z));
    }
    const centre = (t: number) => {
      const along = c + Math.max(0, (t - 0.25) / 0.75) * 0.35 * -from;
      return toHere(Math.cos(along) * SHELL_RADIUS, Math.sin(along) * SHELL_RADIUS, 0);
    };
    return { ...arm(points, 0.11, skin, 72), r: 0.11, facing: (t: number, p: THREE.Vector3) => centre(t).sub(p) };
  });
  const cups = suckers(k, hug, 12);
  const roots = spread.map(one => group(one.mesh, suckers(k, [one], 10)));
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const front = group(...roots, ...hug.map(one => one.mesh), cups, body, heart, face.face);
  formLife(front, {
    seed: 137, head: face, up: UP, down: DOWN, body,
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xd8fff8, size: 0.7, base: 0.85 }],
    more: piece => f => {
      // The spread arms sway like weed in a slow swell.
      roots.forEach((one, i) => piece.turn(one, 0, 0, Math.sin(f.t * 0.5 + i * 0.9) * 0.03 * (1 + f.joy * 2)));
    },
  });
  return behindForm(front);
}

export const OCTOPUS_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildHugger, 3: buildDeepKnight, 4: buildGreatHug };
