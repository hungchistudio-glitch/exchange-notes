import * as THREE from "three";

import { buildHermitCrab } from "../companions";
import { group, mesh, phys, std } from "../outfitKit";
import { real } from "../realism";
import { TAU } from "../souls/soul";
import { crystal, gem, litCrystal, type FormPiece } from "./crystal";
import {
  at, behindForm, besideForm, core, crown, formLife, head, kitOf, limb, markings, ringForm, shield, sized, turned,
  warrior, weapon, type Colours, type Head, type Kit, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The hermit crab's forms (Chi, 2026-12-12): 鉗盾騎士 → 城塞守護.
   It loves its home and it keeps it: the house it carries grows into a
   castle, and the castle into a fortress round her.

     0 寶寶   in its turban shell on her head (companions.ts)
     1 少年   尖塔寄居蟹: a crystal spire on the shell's tip, its eye stalks
              longer, almond eyes with an iris
     2 成年   水晶城寄居蟹: on her ring, its shell grown into a crystal
              castle of three towers, the gate lit
     3 完全體 鉗盾騎士: beside her, the shell its back armour, one claw a
              shield and a lance in the other hand, its eye stalks helmed
     4 究極體 城塞守護: behind her, a whole crystal fortress, two great
              claws like shields, a crown of towers, a core in its gate
   ========================================================= */

const COLOURS: Colours = { body: 0xef6a3c, pale: 0xffd8c4, dark: 0x8a3b22, crystal: 0xa8e6ff, glow: 0x5cc8ff, core: 0xf2fbff, iris: 0xffbf2a };
const NACRE = 0xf3e1d0;

/** The shell it carries: pearly, its growth laid down ring by ring (realism/). */
const nacreOf = (k: Kit) => real(phys(new THREE.Color(NACRE).lerp(new THREE.Color(k.c.crystal), k.g.metal * 0.5), {
  roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.35 + k.g.metal, iridescenceIOR: 1.5,
}), { skin: { kind: "shell", flow: [0, 1, 0] } });

/** A tower of crystal: a shaft, a crenellated platinum ring, a roof, a lit window toward +Z. Its foot at the origin. */
function tower(k: Kit, r: number, h: number, spire = false) {
  const shaft = mesh(new THREE.CylinderGeometry(r, r * 1.12, h, 8), k.shell, 0, h / 2, 0);
  const crenel = turned(mesh(new THREE.TorusGeometry(r * 1.08, r * 0.14, 4, 8), k.trim, 0, h, 0), Math.PI / 2);
  const merlons = Array.from({ length: 4 }, (_, i) => {
    const a = (i / 4) * TAU + Math.PI / 4;
    return mesh(new THREE.BoxGeometry(r * 0.34, r * 0.4, r * 0.34), k.trim, Math.cos(a) * r * 1.05, h + r * 0.3, Math.sin(a) * r * 1.05);
  });
  const roof = mesh(new THREE.ConeGeometry(r * 0.95, r * 2.1, 8), k.clear, 0, h + r * 1.4, 0);
  const window = sized(mesh(new THREE.BoxGeometry(1, 1, 1), k.light, 0, h * 0.62, r * 1.0), r * 0.36, r * 0.7, r * 0.1);
  const parts: THREE.Object3D[] = [shaft, crenel, ...merlons, roof, window];
  if (spire) parts.push(at(litCrystal(r * 0.3, r * 1.6, k.shell, k.heart), 0, h + r * 2.3, 0));
  return group(...parts);
}

/**
 * The house it carries, grown into a castle: the turban it was, each turn
 * narrower, with towers of crystal standing on it and a lit gate facing +Z.
 * Its foot at the origin, about `size` tall.
 */
function castle(k: Kit, size: number, towers: number) {
  const s = size;
  // The turban, turn on turn, stepping in as it rises.
  const profile = [new THREE.Vector2(0.001, 0)];
  const turns = 4;
  for (let i = 0; i < turns; i += 1) {
    const r = s * 0.44 * (1 - i * 0.2), y = s * 0.13 * i;
    profile.push(new THREE.Vector2(r, y), new THREE.Vector2(r * 1.04, y + s * 0.05), new THREE.Vector2(r * 0.84, y + s * 0.13));
  }
  profile.push(new THREE.Vector2(0.001, s * 0.56));
  const mound = mesh(new THREE.LatheGeometry(profile, 18), nacreOf(k));
  const keep = at(tower(k, s * 0.09, s * 0.5, true), 0, s * 0.42, -s * 0.03);
  const ring = Array.from({ length: towers - 1 }, (_, i) => {
    const a = Math.PI / 2 + (i - (towers - 2) / 2) * (towers > 3 ? 0.95 : 1.5);
    return at(tower(k, s * 0.07, s * (0.3 + (i % 2) * 0.06)), Math.cos(a) * s * 0.3, s * 0.18, Math.sin(a) * s * 0.26 - s * 0.04);
  });
  // The gate, at the mouth of the shell where it used to come out: lit, under a platinum arch.
  const door = sized(mesh(new THREE.CircleGeometry(1, 16, 0, Math.PI), k.light, 0, s * 0.04, s * 0.44), s * 0.1, s * 0.16, 1);
  const arch = mesh(new THREE.TorusGeometry(s * 0.105, s * 0.016, 4, 14, Math.PI), k.trim, 0, s * 0.04, s * 0.445);
  const gate = group(door, arch);
  return { castle: group(mound, keep, ...ring, gate), gate, door };
}

/** Its head: wide and low, eyes up on stalks, its mouthparts below; `helmed` caps the stalks in crystal. */
function crabHead(k: Kit, scale: number, place: V3, o: { helmed?: boolean } = {}): Head {
  return head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eyesOnTop: true, eye: 0.08, wide: 1.1 }, {
    marks: false,
    stage: k.g.stage, scale, at: place, mouth: [0, -0.2, 0.42], mouthSize: 0.07,
    dress(look) {
      look.head.scale.set(1.15, 0.78, 0.95);
      for (const [i, eye] of look.eyes.entries()) {
        const side = i ? 1 : -1;
        // Up on a stalk, a little out.
        eye.position.set(side * 0.3, 0.74, 0.16);
        const stalk = mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.36, 10), k.fur, side * 0.29, 0.54, 0.12);
        stalk.rotation.z = -side * 0.08;
        look.head.add(stalk);
        if (o.helmed) {
          const cap = mesh(new THREE.SphereGeometry(0.125, 16, 8, 0, TAU, 0, Math.PI * 0.55), k.shell, side * 0.3, 0.76, 0.14);
          const band = turned(mesh(new THREE.TorusGeometry(0.118, 0.012, 4, 18), k.trim, side * 0.3, 0.74, 0.14), Math.PI / 2 - 0.2);
          look.head.add(cap, band, at(litCrystal(0.022, 0.12, k.shell, k.heart), side * 0.3, 0.9, 0.12));
        }
      }
      // Its mouthparts: two small pale plates that work as it talks.
      for (const side of [-1, 1]) {
        const plate = sized(mesh(new THREE.SphereGeometry(0.07, 10, 8), k.pale, side * 0.07, -0.18, 0.42), 1, 1.3, 0.6);
        look.head.add(plate);
      }
    },
  });
}

/** A crab's walking leg hanging from its hip at the origin, down -Y and out: thigh, knee, a pointed tip. One skin. */
function crabLeg(material: THREE.Material, length: number, r: number) {
  return group(...limb([[0, 0, 0, r], [0, -length * 0.45, length * 0.12, r * 0.9, 1.1], [0, -length * 0.75, length * 0.1, r * 0.7], [0, -length, length * 0.02, r * 0.3]], [[material, Infinity]], { radial: 8, open: true }));
}

/** A great claw at its wrist (the origin), out along +X: a palm, a fixed finger, and a moving one. */
function bigClaw(k: Kit, size: number) {
  const palm = sized(mesh(new THREE.SphereGeometry(size, 16, 12), k.fur, size * 0.6, 0, 0), 1.15, 0.8, 0.6);
  const fixed = turned(mesh(new THREE.ConeGeometry(size * 0.32, size * 1.1, 10), k.fur, size * 1.75, -size * 0.25, 0), 0, 0, -Math.PI / 2 - 0.15);
  const moving = group(turned(mesh(new THREE.ConeGeometry(size * 0.3, size * 1.0, 10), k.fur, size * 0.5, 0, 0), 0, 0, -Math.PI / 2 + 0.1));
  moving.position.set(size * 1.25, size * 0.3, 0);
  const teeth = [0, 1, 2].map(i => turned(mesh(new THREE.ConeGeometry(size * 0.07, size * 0.18, 4), k.shell, size * (1.4 + i * 0.22), -size * 0.08, 0), 0, 0, 0));
  return { claw: group(palm, fixed, moving, ...teeth), moving };
}

// ------------------------------------------------------------- 1 少年

/* 尖塔寄居蟹: a crystal spire on its shell's tip, its eye stalks longer, almond eyes with an iris. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const crab = buildHermitCrab(({ shell, tip, stalks }) => {
    // Grown from the last turn of the shell, where it narrows to its point.
    shell.add(at(litCrystal(0.04, 0.2, k.shell, k.heart), tip.x, tip.y - 0.17, tip.z));
    const iris = std(COLOURS.iris, 0, 0.22, { emissive: COLOURS.glow, emissiveIntensity: 0.35 });
    const slit = std(0x07080a, 0.1, 0.1);
    for (const stalk of stalks) {
      const [rod, ball, shine] = stalk.children as THREE.Mesh[];
      // Longer: the stalk stretched, the eye carried up on it.
      rod.scale.y = 1.7;
      rod.position.y = 0.11;
      ball.position.y += 0.1;
      shine.position.y += 0.1;
      // An almond with an iris, a slit of a pupil in it.
      ball.material = iris;
      ball.scale.set(1.15, 0.82, 1);
      const pupil = sized(mesh(new THREE.SphereGeometry(0.03, 10, 8), slit, 0, ball.position.y, 0.055), 0.45, 1.2, 0.35);
      stalk.add(pupil);
    }
  });
  const front = group(crab);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 水晶城寄居蟹: on her ring, its shell grown into a crystal castle of three towers, the gate lit. */
function buildCastleCrab(): FormPiece {
  const k = kitOf(COLOURS, 2);
  // Its body sits on the ring, the castle up on its back, its face toward you.
  const carapace = sized(mesh(new THREE.SphereGeometry(0.2, 22, 14), k.fur, 0, 0.12, 0.06), 1.3, 0.62, 1);
  const belly = sized(mesh(new THREE.SphereGeometry(0.17, 16, 10), k.pale, 0, 0.07, 0.1), 1.2, 0.45, 0.9);
  const { castle: home, door } = castle(k, 0.62, 3);
  home.position.set(-0.02, 0.14, -0.1);
  home.rotation.y = 0.2;
  const face = crabHead(k, 0.3, [0, 0.16, 0.26]);
  const UP = [0, 0.04, 0.02] as const, DOWN = [0, -0.03, 0.05] as const;
  face.look.group.position.set(...UP);
  // Three walking legs a side, down over the ring.
  const legs = [-1, 1].flatMap(side => [0, 1, 2].map(i => {
    const leg = crabLeg(k.fur, 0.2, 0.025);
    leg.position.set(side * 0.18, 0.1, 0.12 - i * 0.12);
    leg.rotation.set(0, side * (i - 1) * 0.35, side * 0.7);
    return leg;
  }));
  // Its claws held up in front, the right one the bigger.
  const claws = [-1, 1].map(side => {
    const made = bigClaw(k, side > 0 ? 0.075 : 0.055);
    made.claw.position.set(side * 0.2, 0.14, 0.24);
    made.claw.rotation.set(0, side > 0 ? -0.9 : Math.PI + 0.9, side * 0.4);
    return made;
  });
  const lit = markings(k, [[-0.1, 0.2, 0.2, 0.08, 0.4], [0.1, 0.2, 0.2, 0.08, -0.4], [0, 0.22, 0.22, 0.06, 0]]);
  const heart = at(core(k, 0.03), 0, 0.12, 0.27);
  const front = group(home, carapace, belly, face.face, ...legs, ...claws.map(c => c.claw), ...lit, heart);
  formLife(front, {
    seed: 91, head: face, up: UP, down: DOWN, tilt: 0.15, body: carapace,
    lights: [{ at: [0, 0.18, 0.18], colour: k.c.glow, size: 0.3, base: 0.6 }, { parent: home, at: [0, 0.04, 0.3], colour: 0xfff2c0, size: 0.24, base: 0.5 }],
    more: piece => f => {
      // It waves the big claw now and then, as if it knew you; the gate light breathes.
      const wave = Math.max(0, Math.sin(f.c * 0.7)) * f.awake + f.joy;
      claws.forEach((c, i) => piece.turn(c.moving, 0, 0, (i ? 1 : -1) * (0.1 + Math.max(0, Math.sin(f.t * 5)) * 0.35 * wave)));
      piece.size(door, 1, 1 + Math.sin(f.t * 1.2) * 0.04, 1);
      legs.forEach((leg, i) => piece.turn(leg, 0, 0, Math.sin(f.t * 1.5 + i) * 0.03 * f.awake));
    },
  });
  return ringForm(front, 104, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 鉗盾騎士: beside her, the shell its back armour, a claw for a shield, a lance, its eye stalks helmed. */
function buildClawKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const lance = weapon("lance", k);
  const guard = shield("claw", k, 0.3);
  const w = warrior(k, { stance: "crab", lower: "legs", weapon: lance.object, shield: guard, hands: k.dark, front: k.pale });
  const face = crabHead(k, 0.52, [w.neck[0], w.neck[1] - 0.24, w.neck[2] + 0.04], { helmed: true });
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // Its house on its back: a castle carried as armour.
  const { castle: home } = castle(k, 0.62, 3);
  home.position.set(w.back[0], w.back[1] - 0.2, w.back[2] - 0.12);
  home.rotation.x = -0.25;
  // Two small walking legs a side, still a crab's, at its hips.
  const legs = [-1, 1].flatMap(side => [0, 1].map(i => {
    const leg = crabLeg(k.fur, 0.24, 0.028);
    leg.position.set(side * 0.24, 0.66, -0.05 - i * 0.12);
    leg.rotation.set(0, 0, side * 1.1);
    return leg;
  }));
  w.front.add(face.face, home, ...legs);
  formLife(w.front, {
    seed: 93, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: lance.object,
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: home, at: [0, 0.03, 0.3], colour: 0xfff2c0, size: 0.28, base: 0.5 }],
    more: piece => f => legs.forEach((leg, i) => piece.turn(leg, 0, 0, Math.sin(f.t * 2 + i * 1.3) * 0.08 * f.awake)),
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 城塞守護: behind her, a whole crystal fortress, two great claws like shields, a crown of towers, a core in its gate. */
function buildFortress(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "crab", tall: 0.84, chest: k.fur, ruff: k.pale, mane: false });
  const face = crabHead(k, 0.71, neck, { helmed: true });
  face.look.head.add(crown("tower", k));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // The fortress behind it: the castle grown huge, walls of crystal between its towers.
  const { castle: keep, door } = castle(k, 1.9, 5);
  keep.position.set(0, -0.95, -0.75);
  const walls = [-1, 1].map(side => {
    const wall = mesh(new THREE.BoxGeometry(0.9, 0.42, 0.08), crystal(k.c.crystal, k.c.glow, 0.35, 0.72), side * 0.95, -0.55, -0.55);
    wall.rotation.y = side * 0.35;
    const top = mesh(new THREE.BoxGeometry(0.94, 0.04, 0.12), k.trim, 0, 0.23, 0);
    wall.add(top, ...[-0.36, -0.12, 0.12, 0.36].map(x => mesh(new THREE.BoxGeometry(0.1, 0.09, 0.12), k.trim, x, 0.29, 0)));
    return wall;
  });
  // Its two great claws, raised like two shields.
  const claws = [-1, 1].map(side => {
    const made = bigClaw(k, 0.26);
    const held = group(made.claw, at(shield("claw", k, 0.22), 0.25, 0.02, 0.17));
    held.position.set(side * 0.95, -0.05, 0.45);
    held.rotation.set(0, side > 0 ? -0.5 : Math.PI + 0.5, side * 0.55);
    return { held, moving: made.moving };
  });
  // Its heart is the gate's light: a core in an arch of platinum.
  const arch = mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 24, Math.PI), k.trim, heartAt[0], heartAt[1] - 0.06, heartAt[2] + 0.02);
  const heart = at(group(core(k, 0.09), at(gem(0.05, k.shell, k.trim, k.heart), 0, 0.2, 0.02)), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const front = group(keep, ...walls, body, arch, heart, ...claws.map(c => c.held), face.face);
  formLife(front, {
    seed: 97, head: face, up: UP, down: DOWN, body,
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xe0f6ff, size: 0.7, base: 0.85 }, { parent: keep, at: [0, 0.08, 0.9], colour: 0xfff2c0, size: 0.6, base: 0.5 }],
    more: piece => f => {
      const wave = f.joy + Math.max(0, Math.sin(f.c * 0.5)) * 0.4 * f.awake;
      claws.forEach((c, i) => {
        piece.turn(c.moving, 0, 0, (i ? 1 : -1) * Math.max(0, Math.sin(f.t * 3 + i)) * 0.3 * wave);
        piece.move(c.held, 0, Math.sin(f.t * 0.8 + i) * 0.02, 0);
      });
      piece.size(door, 1, 1 + Math.sin(f.t * 0.9) * 0.05, 1);
    },
  });
  return behindForm(front);
}

export const HERMIT_CRAB_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCastleCrab, 3: buildClawKnight, 4: buildFortress };
