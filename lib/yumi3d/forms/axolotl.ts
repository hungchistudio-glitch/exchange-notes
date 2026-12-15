import * as THREE from "three";

import { buildAxolotl } from "../hatchlings";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import type { Animal } from "../souls/creatures";
import { Motes } from "../souls/props";
import { hash, TAU } from "../souls/soul";
import { crystal, crystalGeometry, gem, type FormPiece } from "./crystal";
import { matureEyes } from "./eyes";
import {
  addTail, at, behindForm, besideForm, core, foldedPaws, formLife, frosted, head, helm, kitOf, lyingBody, markings, ringForm,
  shield, sized, warrior, weapon, wings, type Colours, type Kit,
} from "./kit";
import { guardian, trunk } from "./majesty";

/* =========================================================
   The axolotl's forms (Chi, 2026-12-12): 水靈術士 → 河靈守護.
   It has never once stopped smiling, and it does not start now.

     0 寶寶   on her brow, under its egg-shell hat (hatchlings.ts)
     1 少年   晶鰓六角: its feathered gills turned to crystal, a crystal
              fin down its tail
     2 成年   趴環六角: lying along her ring, its tail down over the front,
              a crystal helm
     3 完全體 水靈術士: beside her, a crown of gills and a visor, a water
              staff, a bubble for a shield, a fin down its back
     4 究極體 河靈守護: behind her, a ring of crystal gills round its head
              like a halo, its fins grown into wings, a gem on its brow
   ========================================================= */

const COLOURS: Colours = { body: 0xf7a8bf, pale: 0xffe0ea, dark: 0xd0607e, crystal: 0xc8f0ff, glow: 0x7fd8ff, core: 0xeefbff, iris: 0xffbf2a, wet: true };

/** A feathered gill of crystal from its root along +Y, curving out: a stalk and its barbs. */
function gill(k: Kit, length: number, side: number) {
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [side * 0.03 * length, length * 0.5, 0], [side * 0.12 * length, length, -0.04 * length]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const parts: THREE.Object3D[] = [mesh(taperedTube(curve, t => length * 0.07 * (1 - t * 0.6), 10, 6), k.shell)];
  const p = new THREE.Vector3(), tangent = new THREE.Vector3();
  for (let i = 0; i < 6; i += 1) {
    const t = 0.25 + i * 0.13;
    curve.getPointAt(t, p);
    curve.getTangentAt(t, tangent);
    for (const s of [-1, 1]) {
      // A plain spike: its crown has two hundred of them.
      const long = length * 0.26 * (1 - t * 0.35);
      const barb = mesh(new THREE.ConeGeometry(length * 0.035, long, 4, 1, true).translate(0, long / 2, 0), i % 2 ? k.clear : k.shell);
      barb.position.copy(p);
      barb.rotation.z = Math.atan2(-tangent.x, tangent.y) - s * 0.9;
      parts.push(barb);
    }
  }
  return group(...parts);
}

/** Its head: wide and flat, a smile from cheek to cheek, three crystal gills a side. */
function axoHead(k: Kit, scale: number, place: readonly [number, number, number], o: { visor?: boolean; gills?: number } = {}) {
  const gills: THREE.Group[] = [];
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.06, wet: true, wide: 1.28 }, {
    // Broad and flat, small eyes set wide apart, as its little one's are.
    snout: [{ at: [0, -0.12, 0.3], size: [0.44, 0.22, 0.24] }], eyesAt: [0.42, 0.14],
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.2, 0.47], mouthSize: 0.07,
    dress(look) {
      look.head.scale.set(1, 0.82, 0.92);
      // The smile: never once stopped.
      const smile = trunk(std(0xa83a5c, 0, 0.6), [[-0.3, -0.06, 0.44], [-0.17, -0.15, 0.53], [0, -0.175, 0.545], [0.17, -0.15, 0.53], [0.3, -0.06, 0.44]], [0.008, 0.014, 0.014, 0.014, 0.008], 24, 6);
      look.head.add(smile);
      for (const side of [-1, 1]) {
        look.head.add(sized(mesh(new THREE.SphereGeometry(0.07, 10, 8), phys(0xff6f98, { roughness: 0.6 }), side * 0.4, -0.1, 0.32), 1.1, 0.65, 0.4));
        for (let i = 0; i < 3; i += 1) {
          const one = gill(k, (o.gills ?? 0.5) * (1 - Math.abs(i - 1) * 0.15), side);
          one.position.set(side * 0.55, 0.22 - i * 0.16, -0.08);
          one.rotation.set(-0.2, 0, -side * (0.55 + i * 0.48));
          look.head.add(one);
          gills.push(one);
        }
      }
      if (k.g.stage >= 3) look.head.add(at(gem(0.05, k.shell, k.trim, k.heart), 0, 0.32, 0.38));
    },
  });
  return { ...made, gills };
}

/** Its gills breathe: all six swept back and let go. */
function breathing(gills: THREE.Group[]) {
  return (piece: { turn(part: THREE.Object3D, x: number, y: number, z: number): void }, t: number, glad: number) => {
    const breath = Math.max(0, Math.sin(t * 1.5)) ** 3;
    gills.forEach((one, i) => piece.turn(one, 0, 0, (i < 3 ? 1 : -1) * (breath * 0.25 + glad * 0.2 + Math.sin(t * 1.7 + i) * 0.04)));
  };
}

// ------------------------------------------------------------- 1 少年

/* 晶鰓六角: its feathered gills crystal, a crystal fin down its tail, almond eyes. */
function buildYoung(): FormPiece {
  const axolotl = buildAxolotl(({ head: face, eyes, gills, keel }) => {
    const look: Animal = { group: face, head: face, ears: [], eyes, paws: [], live() {} };
    matureEyes(look, { stage: 1, size: 0.022, iris: COLOURS.iris, glow: COLOURS.glow, brow: COLOURS.dark, wide: 0.3 });
    const feathers = crystal(COLOURS.crystal, COLOURS.glow, 0.35, 0.92, 1.6);
    for (const { stalk, barbs } of gills) { stalk.mesh.material = feathers; barbs.material = feathers; }
    keel.mesh.material = crystal(COLOURS.crystal, COLOURS.glow, 0.4, 0.75);
  });
  const front = group(axolotl);
  front.scale.setScalar(1.15);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 趴環六角: lying along her ring, its tail down over the front of it, a crystal helm. */
function buildRingLier(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const g = 0.15;
  const { body, shoulder, hip, chest } = lyingBody(k, { length: 0.6, girth: g, belly: k.pale, socks: k.fur });
  body.position.y = g;
  const [sx, sy, sz] = [shoulder.x, shoulder.y + g, shoulder.z];
  const face = axoHead(k, 0.44, [sx + 0.2, sy + 0.04, sz + 0.06], { gills: 0.55 });
  helm(k, face.look.head, ["cap"]);
  const UP = [0.02, 0.08, 0.04] as const, DOWN = [0.06, -0.04, 0.08] as const;
  face.look.group.position.set(...UP);
  const paws = foldedPaws(k, new THREE.Vector3(sx, sy, sz), g, 0.15, { socks: k.fur });
  // A fin of crystal down its back, and spots of light along its flank.
  const fin = Array.from({ length: 7 }, (_, i) => at(sized(mesh(crystalGeometry(0.03, 0.1 - Math.abs(i - 3) * 0.012, 4), i % 2 ? k.clear : k.shell), 1, 1, 0.35), sx - 0.04 - i * 0.08, g * 2 - 0.02, 0));
  const flank = markings(k, [[0.02, g + 0.02, g * 0.9, 0.09, 1.2], [-0.12, g + 0.02, g * 0.9, 0.09, 1.2], [-0.25, g + 0.01, g * 0.86, 0.07, 1.2]]);
  const heart = at(core(k, 0.03), chest.x, chest.y + g - 0.02, chest.z);
  const front = group(body, face.face, ...paws, ...fin, ...flank, heart);
  // Its tail down over the front of her ring, a crystal fin along it.
  const tail = addTail(front, frosted(k, [[0, k.c.body], [0.7, k.c.body], [1, k.c.dark]], k.g), 0.85, (t: number) => g * 0.84 * (1 - t) ** 0.85 + 0.012, [hip.x + 0.14, hip.y + g * 0.95, 0.04], Math.PI / 2 + 0.3, 1.25, 0, { lean: -0.2, segments: 20, around: 10 });
  const breathe = breathing(face.gills);
  formLife(front, {
    seed: 71, head: face, up: UP, down: DOWN, tilt: 0.2, body, tails: [tail], snore: [0.45, 0.35, 0.4],
    lights: [{ at: [chest.x, chest.y + g, chest.z + 0.05], colour: k.c.glow, size: 0.26, base: 0.55 }],
    more: piece => f => breathe(piece, f.t, f.joy),
  });
  return ringForm(front, 100, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 水靈術士: beside her, a crown of gills and a visor, a water staff, a bubble shield, a fin down its back. */
function buildWaterMage(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const staff = weapon("staff", k);
  const bubble = shield("bubble", k, 0.26);
  const w = warrior(k, { lower: "legs", weapon: staff.object, shield: bubble, hands: k.fur, front: k.pale, softArms: true });
  const face = axoHead(k, 0.56, [w.neck[0], w.neck[1] - 0.06, w.neck[2]], { visor: true, gills: 0.7 });
  helm(k, face.look.head, ["visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = wings("fin", k, { at: [w.back[0], w.back[1] + 0.05, w.back[2]], span: 0.6, spread: 0.1, back: 0.6 });
  w.front.add(face.face, ...back.map(b => b.pivot));
  const tail = addTail(w.front, frosted(k, [[0, k.c.body], [0.75, k.c.body], [1, k.c.dark]], k.g), 0.85, (t: number) => 0.09 * (1 - t) ** 0.8 + 0.012, [0, 0.62, -0.18], -2.4, -0.5, 0, { lean: -0.6, segments: 20, around: 10 });
  const breathe = breathing(face.gills);
  formLife(w.front, {
    seed: 73, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: staff.object, tails: [tail],
    wings: back.map(b => ({ ...b, amp: 0.1, speed: 0.6 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xc8f4ff, size: 0.4, base: 0.5 }],
    more: piece => f => breathe(piece, f.t, f.joy),
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 河靈守護: behind her, a ring of crystal gills round its head, fins grown into wings, a gem on its brow. */
function buildRiverGuardian(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "beast", tall: 0.88, chest: k.fur, ruff: k.pale, socks: k.fur, mane: false });
  const face = axoHead(k, 0.77, neck, { gills: 0.75 });
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // A ring of crystal gills behind its head, like a halo.
  const halo = group(
    mesh(new THREE.TorusGeometry(0.62, 0.014, 4, 48), k.trim),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * TAU;
      const one = gill(k, 0.42, i % 2 ? 1 : -1);
      one.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0);
      one.rotation.z = a - Math.PI / 2;
      return one;
    }),
  );
  halo.position.set(neck[0], neck[1] + 0.12, neck[2] - 0.5);
  const span = wings("fin", k, { at: [0, 0.4, -0.25], span: 1.6, spread: 0.3, back: 0.3, tilt: 0.1 });
  // Its long keeled tail, round behind it along the ground and up at its side.
  const tail = trunk(k.fur, [[0.04, -0.6, -0.2], [0.42, -0.86, -0.5], [0.98, -0.84, -0.5], [1.32, -0.42, -0.4], [1.34, 0.12, -0.35]], [0.36, 0.27, 0.19, 0.11, 0.02], 30, 12);
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const spots = markings(k, [[-0.4, 0.2, 0.42, 0.18, 1.1], [0.4, 0.2, 0.42, 0.18, 2.0], [-0.3, -0.15, 0.48, 0.16, 1.2], [0.3, -0.15, 0.48, 0.16, 1.9]], 0.014);
  const front = group(halo, ...span.map(s => s.pivot), body, tail, heart, ...spots, face.face);
  const breathe = breathing(face.gills);
  const water = phys(0xeafaff, { roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.5, iridescence: 1 });
  formLife(front, {
    seed: 77, head: face, up: UP, down: DOWN, body,
    wings: span.map(s => ({ ...s, amp: 0.12, speed: 0.45, joy: 0.3 })),
    spin: [{ part: halo, speed: 0.15, axis: "z" }],
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xd8f6ff, size: 0.7, base: 0.85 }],
    more: piece => {
      const bubbles = new Motes(piece, front, 14, new THREE.SphereGeometry(0.05, 10, 8), water);
      return f => {
        breathe(piece, f.t, f.joy);
        // Bubbles rising round it, as from a river bed.
        bubbles.show();
        for (let i = 0; i < 14; i += 1) {
          const u = (f.t * 0.09 + hash(i)) % 1, a = hash(i + 3) * TAU;
          bubbles.set(i, Math.cos(a) * (0.9 + hash(i + 7) * 0.4) + Math.sin(u * 9 + i) * 0.05, -0.9 + u * 2.6, Math.sin(a) * 0.4 + 0.2, Math.sin(u * Math.PI) * (0.6 + hash(i + 1) * 0.6));
        }
      };
    },
  });
  return behindForm(front);
}

export const AXOLOTL_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildRingLier, 3: buildWaterMage, 4: buildRiverGuardian };

