import * as THREE from "three";

import { SHELL_DEPTH, SHELL_RADIUS, TUBE_RADIUS } from "../anatomy";
import { buildBat } from "../companions";
import { group, mesh, phys } from "../outfitKit";
import { Ripple } from "../souls/props";
import { TAU } from "../souls/soul";
import { gem, litCrystal, type FormPiece } from "./crystal";
import { matureEyes } from "./eyes";
import {
  at, behindForm, besideForm, core, crown, fangs, formLife, frostSleeve, guardian, head, helm, kitOf, limb, lines, mane, markings, paw, shield, sized,
  tipJewel, turned, warrior, weapon, wings, type Colours, type Kit,
} from "./kit";

/* =========================================================
   The bat's forms (Chi, 2026-12-12): 音波刺客 → 夜幕守護.
   It hangs, it keeps the night's hours, it calls and listens.

     0 寶寶   hanging from a little bar under her ear (companions.ts)
     1 少年   水晶耳蝙蝠: crystal at the tips of its ears, its calls rings
              you can see
     2 成年   倒掛蝙蝠: hanging upside down inside the top of her ring, its
              wings wrapped round it for a cloak, its core showing through
              the slit
     3 完全體 音波刺客: beside her, a visor, twin crescent blades at its
              wrist, a shield of sound rings, bat wings on its back
     4 究極體 夜幕守護: behind her, great bat wings open, ring after ring of
              sound round it, a new moon on its brow
   ========================================================= */

const COLOURS: Colours = { body: 0x5b4868, pale: 0xb3a5c0, dark: 0x2a1f33, crystal: 0xc9a6ff, glow: 0xa066ff, core: 0xf2e6ff, iris: 0xffc94d };

/** Its head: tufted ears tipped with crystal, the big night eyes, two small fangs. */
function batHead(k: Kit, scale: number, place: readonly [number, number, number], visor = false) {
  return head(k, { fur: k.c.body, pale: 0x7c6387, ears: "tuft", inner: 0xd99ab0, muzzle: 0.16, nose: 0x2a1822, eye: 0.12 }, {
    stage: k.g.stage, scale, at: place, visor, mouth: [0, -0.24, 0.5], mouthSize: 0.07,
    dress(look) {
      look.ears.forEach(ear => {
        ear.add(at(tipJewel(k, 0.05), 0, 0.4, 0.01));
        // The edge of each ear lit, longer with each form.
        ear.add(...lines(k.light, [[0, 0.16, 0.09, 0.2 + k.g.stage * 0.04, 0]], 0.006));
      });
      fangs(k, look.head, [0, -0.25, 0.5], 0.07);
      if (k.g.stage >= 3) for (const side of [-1, 1]) look.head.add(...lines(k.light, [[side * 0.3, 0.12, 0.36, 0.14, side * 0.9]], 0.007));
    },
  });
}

/** A membrane, its colour the bat's, catching its glow at the edge. */
const membraneOf = (k: Kit) => phys(k.c.body, { roughness: 0.48, sheen: 0.7, sheenColor: new THREE.Color(k.c.glow), side: THREE.DoubleSide, emissive: k.c.glow, emissiveIntensity: 0.07, transparent: true, opacity: 0.94 });

// ------------------------------------------------------------- 1 少年

/* 水晶耳蝙蝠: crystal ear tips, eyes waking into almonds, its calls seen as rings. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const bat = buildBat(({ look, trunk }) => {
    matureEyes(look, { stage: 1, size: 0.13, iris: COLOURS.iris, glow: COLOURS.glow, brow: COLOURS.dark, wide: 1.08 });
    look.ears.forEach(ear => ear.add(at(tipJewel(k, 0.085), 0, 0.4, 0.01)));
    trunk.add(at(litCrystal(0.012, 0.04, k.shell, k.heart), 0, 0.02, 0.07));
  });
  const front = group(bat);
  front.scale.setScalar(1.15);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* Its feet on the front of the top of her ring, a little left of the top, so
   that it hangs down in front of the bar and its head stays clear of her eye. */
const HANG_ANGLE = THREE.MathUtils.degToRad(120);

/* 倒掛蝙蝠: upside down under the top of her ring, wrapped in its wings, its core in the slit. */
function buildHanger(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const skin = membraneOf(k);
  // Built the right way up, feet at the top (the bar), then it is all turned over.
  const trunk = sized(mesh(new THREE.SphereGeometry(0.14, 18, 14), k.fur, 0, 0.32, 0), 1, 1.5, 0.92);
  const face = batHead(k, 0.3, [0, 0.62, 0.02]);
  helm(k, face.look.head, ["cap"]);
  // The wings wrapped round it: two halves of a cloak, a slit down the front.
  const half = (side: -1 | 1) => {
    // Wide at its shoulders, wrapped close at its feet.
    const cloak = mesh(new THREE.CylinderGeometry(0.25, 0.13, 0.5, 14, 1, true, side > 0 ? 0.18 : Math.PI, Math.PI - 0.18), skin, 0, 0.32, 0);
    cloak.scale.z = 0.9;
    const bones = lines(k.trim, [0.4, 1.0, 1.6, 2.2].map(a => {
      const t = side > 0 ? 0.18 + a * 0.45 : Math.PI + a * 0.45;
      return [Math.sin(t) * 0.215, 0.32, Math.cos(t) * 0.215 * 0.9, 0.48, 0] as const;
    }), 0.006);
    const thumb = at(turned(litCrystal(0.022, 0.085, k.shell, k.heart), 0, 0, side * 0.5), side * 0.12, 0.6, 0.12);
    return group(cloak, ...bones, thumb);
  };
  const cloak = group(half(1), half(-1));
  const heart = at(core(k, 0.035, 6), 0, 0.34, 0.15);
  const seam = lines(k.light, [[0, 0.32, 0.2, 0.36, 0]], 0.008);
  const feet = [-1, 1].map(side => group(
    mesh(new THREE.CapsuleGeometry(0.014, 0.08, 3, 8), k.dark, side * 0.04, 0.1, 0),
    at(turned(mesh(new THREE.TorusGeometry(0.02, 0.006, 4, 12, 4), k.trim), 0, 0, Math.PI), side * 0.04, 0.03, 0),
  ));
  const creature = group(trunk, face.face, cloak, heart, ...seam, ...feet);
  creature.rotation.z = Math.PI;
  const UP = [0, 0.02, 0.02] as const, DOWN = [0, -0.02, 0.06] as const;
  face.look.group.position.set(...UP);
  const front = group(creature);
  formLife(front, {
    seed: 31, head: face, up: UP, down: DOWN, tilt: 0.15, body: trunk,
    lights: [{ parent: creature, at: [0, 0.34, 0.2], colour: k.c.glow, size: 0.24, base: 0.6 }],
    more: piece => {
      const calls = [0, 1, 2].map(() => new Ripple(piece, creature, 0xd8c4ff, 0.04, 0.36, [0, 0.62, 0.14]));
      return f => {
        // It sways on its feet, and calls now and then: rings you can see.
        piece.turn(creature, 0, 0, Math.sin(f.t * 1.1) * 0.06);
        const cry = f.act(7, 5, 1.2);
        calls.forEach((call, i) => call.set(cry >= 0 && f.awake > 0.3 ? Math.min(1, cry * 1.5 - i * 0.2) || -1 : -1, 0.7));
      };
    },
  });
  /* Leaning out from its feet, so that the bar it hangs from is behind it (the
     front of her tube is 0.49 out). Bigger than the earring it was, which
     hangs from her ear with its hook. */
  front.rotation.x = -0.4;
  front.scale.setScalar(1.9);
  const out = 0.25, r = SHELL_RADIUS + out;
  const z = TUBE_RADIUS * SHELL_DEPTH * Math.sqrt(1 - (out / TUBE_RADIUS) ** 2);
  return { band: group(), front, alive: true, at: [Math.cos(HANG_ANGLE) * r, Math.sin(HANG_ANGLE) * r, z] };
}

// ------------------------------------------------------------- 3 完全體

/* 音波刺客: beside her, visor down, crescent blades at the wrist, sound for a shield, wings on its back. */
function buildAssassin(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const blades = weapon("blades", k);
  const rings = shield("rings", k, 0.26);
  const w = warrior(k, { lower: "legs", weapon: blades.object, shield: rings, hands: k.dark, front: k.pale, slim: 0.92 });
  const face = batHead(k, 0.54, [w.neck[0], w.neck[1] - 0.08, w.neck[2]], true);
  helm(k, face.look.head, ["visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = wings("bat", k, { at: [w.back[0], w.back[1] + 0.12, w.back[2]], span: 0.95, spread: 0.1, back: 0.5, membrane: membraneOf(k) });
  back.forEach(({ pivot }) => { pivot.scale.setScalar(0.95); });
  w.front.add(face.face, ...back.map(b => b.pivot));
  formLife(w.front, {
    seed: 33, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: blades.object,
    wings: back.map(b => ({ ...b, amp: 0.12, speed: 0.5 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xd8c4ff, size: 0.4, base: 0.5 }],
    spin: [{ part: rings, speed: 0.3, axis: "z" }],
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 夜幕守護: behind her, wings open over her, rings of sound, a new moon on its brow. */
function buildNightGuardian(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { chest: k.fur, ruff: k.pale });
  const face = batHead(k, 0.95, neck);
  face.look.head.add(crown("moon", k));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  const skin = membraneOf(k);
  const span = wings("bat", k, { at: [0, 0.55, -0.2], span: 2.1, spread: 0.3, back: 0.25, tilt: 0.1, membrane: skin });
  // Ring after ring of sound behind it, each a little further out and fainter.
  const rings = group(...[1.05, 1.32, 1.6].map((r, i) => {
    const ring = mesh(new THREE.TorusGeometry(r, 0.012 - i * 0.002, 4, 64), i === 1 ? k.trim : k.light);
    return ring;
  }), ...Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU;
    return at(sized(mesh(new THREE.OctahedronGeometry(0.03, 0), k.heart), 1, 1.6, 0.5), Math.cos(a) * 1.32, Math.sin(a) * 1.32, 0.01);
  }));
  rings.position.set(-0.05, 0.75, -0.5);
  const moonHeart = at(group(mesh(new THREE.IcosahedronGeometry(0.1, 1), k.heart), mesh(new THREE.TorusGeometry(0.15, 0.018, 4, 32), k.trim)), heartAt[0], heartAt[1], heartAt[2] + 0.04);
  // Clawed feet below its chest.
  const feet = [-1, 1].map(side => {
    // A bat's leg, thin and bent, to a foot of five hooked toes: one skin.
    const foot = group(...limb([[0, 0.06, 0, 0.07], [0, -0.06, 0.02, 0.072, 1.1], [0, -0.17, 0.06, 0.045], [0, -0.24, 0.1, 0.05]], [[k.dark, Infinity]], { open: true }),
      at(paw(k.dark, 0.06, { toes: 5, grip: true }), 0, -0.27, 0.14), frostSleeve(k, 0.3, 0.07));
    foot.position.set(side * 0.3, -0.6, 0.3);
    return foot;
  });
  const lit = markings(k, [[-0.3, 0.2, 0.62, 0.3, 0.7], [0.3, 0.2, 0.62, 0.3, -0.7]]);
  const ruff = at(mane(k, 0.4), 0, 0.62, 0.32);
  const front = group(rings, ...span.map(s => s.pivot), body, moonHeart, face.face, ...feet, ...lit, ruff, at(gem(0.06, k.shell, k.trim, k.heart), 0, -0.3, 0.6));
  formLife(front, {
    seed: 37, head: face, up: UP, down: DOWN, body,
    wings: span.map(s => ({ ...s, amp: 0.08, speed: 0.4, joy: 0.2 })),
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.1], colour: 0xe6d4ff, size: 0.7, base: 0.85 }, { parent: face.look.head, at: [0, 0.6, 0.12], colour: 0xffe9a8, size: 0.45, base: 0.55 }],
    spin: [{ part: rings, speed: 0.08, axis: "z" }],
    more: piece => {
      const calls = [0, 1, 2].map(() => new Ripple(piece, front, 0xd8c4ff, 0.2, 1.8, [0, 0.75, -0.4]));
      return f => {
        // It breathes out a ring of sound now and then, out past the others.
        const cry = f.act(11, 6, 2.4);
        calls.forEach((call, i) => call.set(cry >= 0 ? Math.min(1, cry * 1.2 - i * 0.25) || -1 : -1, 0.5));
        piece.size(rings, 1 + Math.sin(f.t * 0.8) * 0.02);
      };
    },
  });
  return behindForm(front);
}

export const BAT_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildHanger, 3: buildAssassin, 4: buildNightGuardian };
