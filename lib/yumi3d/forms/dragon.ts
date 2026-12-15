import * as THREE from "three";

import { buildDragon } from "../hatchlings";
import { group, mesh, phys, taperedTube } from "../outfitKit";
import { Glow } from "../souls/props";
import { bump, clamp01 } from "../souls/soul";
import { crystalGeometry, gem, type FormPiece } from "./crystal";
import { matureEyes } from "./eyes";
import {
  addTail, at, behindForm, besideForm, claws, core, fangs, foldedPaws, formLife, frosted, head, helm, horns, kitOf, limb, lyingBody, mane, markings, paw,
  ringForm, shield, sized, tipJewel, turned, warrior, weapon, wings, type Colours, type Kit,
} from "./kit";

/* =========================================================
   The dragon's forms (Chi, 2026-12-12): 龍騎士 → 盤天龍.
   It blows smoke rings, the middle one the good one.

     0 寶寶   in its egg cup on a chain (hatchlings.ts)
     1 少年   角晶小龍: horns of crystal, a crystal blade for its tail's spade
     2 成年   盤環龍: lying along the top of her ring, wings open, crystal
              down its spine, a crystal helm
     3 完全體 龍騎士: beside her, a dragon's helm and visor, a crystal spear,
              a shield of smoke rings, dragon wings
     4 究極體 盤天龍: its long body coiled round behind her, great crystal
              horns, smoke rings drifting up
   ========================================================= */

const COLOURS: Colours = { body: 0x2a9a80, pale: 0xffe7b0, dark: 0x1d6a58, crystal: 0xb8fff0, glow: 0x3fe8c0, core: 0xeafff8, iris: 0xffbf2a, wet: true };

/** Its head: no ears, a long muzzle, nostrils, a frill each side, horns of crystal longer each form. */
function dragonHead(k: Kit, scale: number, place: readonly [number, number, number], visor = false) {
  return head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0.25, nose: k.c.body, eye: 0.09, wet: true, wide: 1.04 }, {
    snout: [{ at: [0, -0.08, 0.36], size: [0.26, 0.2, 0.3] }], eyesAt: [0.29, 0.12],
    stage: k.g.stage, scale, at: place, visor, mouth: [0, -0.25, 0.55], mouthSize: 0.1,
    dress(look) {
      for (const side of [-1, 1]) {
        const frill = mesh(new THREE.ConeGeometry(0.1, 0.26 + k.g.stage * 0.04, 4), k.fur, side * 0.5, 0.04, -0.08);
        frill.rotation.z = -side * 1.35; frill.scale.z = 0.3;
        const edge = at(turned(mesh(crystalGeometry(0.02, 0.16, 4), k.shell), 0, 0, -side * 1.35), side * 0.62, 0.06, -0.08);
        const nostril = mesh(new THREE.SphereGeometry(0.026, 8, 6), k.dark, side * 0.075, -0.06, 0.665);
        look.head.add(frill, edge, nostril);
      }
      // Cream spines down the back of its head, crystal once grown.
      for (let i = 0; i < 3; i += 1) {
        const spine = mesh(crystalGeometry(0.04 - i * 0.007, 0.16 + k.g.stage * 0.02, 4), i === 0 || k.g.stage >= 3 ? k.shell : k.pale, 0, 0.46 - i * 0.11, -0.12 - i * 0.14);
        spine.rotation.x = -0.5 - i * 0.45;
        look.head.add(spine);
      }
      horns(k, look.head, { at: [0.22, 0.34, -0.05], length: 0.34 + k.g.stage * 0.08, curl: 0.3 });
      fangs(k, look.head, [0, -0.26, 0.56], 0.06);
    },
  });
}

const dragonSkin = (k: Kit) => phys(k.c.body, { roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color(k.c.glow), side: THREE.DoubleSide, emissive: k.c.glow, emissiveIntensity: 0.06 });

// ------------------------------------------------------------- 1 少年

/* 角晶小龍: its horns crystal, its tail's spade a blade of crystal, almond eyes. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const egg = buildDragon(({ look, hornTips, spade }) => {
    matureEyes(look, { stage: 1, size: 0.098, iris: COLOURS.iris, glow: COLOURS.glow, brow: COLOURS.dark, wide: 1.04 });
    hornTips.forEach(horn => { horn.material = k.shell; horn.add(at(tipJewel(k, 0.035), 0, 0, 0)); });
    spade.material = k.shell;
    spade.scale.set(1.3, 1.5, 0.45);
  });
  const front = group(egg);
  front.scale.setScalar(1.15);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 盤環龍: lying along the top of her ring, wings open, crystal down its spine, a crystal helm. */
function buildRingDragon(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const g = 0.17;
  const { body, shoulder, hip, chest } = lyingBody(k, { length: 0.6, girth: g, belly: k.pale, socks: k.fur });
  body.position.y = g;
  const [sx, sy, sz] = [shoulder.x, shoulder.y + g, shoulder.z];
  const face = dragonHead(k, 0.46, [sx + 0.22, sy + 0.08, sz + 0.08]);
  helm(k, face.look.head, ["cap"]);
  const UP = [0.02, 0.1, 0.04] as const, DOWN = [0.08, -0.04, 0.08] as const;
  face.look.group.position.set(...UP);
  // Crystal down its spine, tallest over its shoulders.
  const spine = Array.from({ length: 7 }, (_, i) => {
    const x = sx - 0.06 - i * 0.1;
    return at(turned(mesh(crystalGeometry(0.026, 0.13 - i * 0.012, 4), k.shell), 0, 0, 0.35), x, g * 2 - 0.01, 0);
  });
  const open = wings("membrane", k, { at: [sx - 0.04, g * 1.8, -0.02], span: 0.62, spread: 0.06, back: 0.9, tilt: -0.3, membrane: dragonSkin(k) });
  const paws = foldedPaws(k, new THREE.Vector3(sx, sy, sz), g, 0.18, { socks: k.fur });
  const heart = at(core(k, 0.035), chest.x, chest.y + g - 0.02, chest.z);
  const flank = markings(k, [[0.06, g + 0.04, g * 0.9, 0.12, 0.9], [-0.1, g + 0.04, g * 0.9, 0.12, 0.9], [-0.24, g + 0.02, g * 0.86, 0.1, 0.5]]);
  const front = group(body, face.face, ...spine, ...open.map(o => o.pivot), ...paws, heart, ...flank);
  // Its tail down over the front of her ring, a blade of crystal at its end.
  const tail = addTail(front, frosted(k, [[0, k.c.body], [0.7, k.c.body], [1, k.c.dark]], k.g), 0.8, (t: number) => g * 0.84 * (1 - t) ** 0.85 + 0.012, [hip.x + 0.14, hip.y + g * 0.95, 0.04], Math.PI / 2 + 0.3, 1.25, 0, { lean: -0.2, segments: 20, around: 10 });
  formLife(front, {
    seed: 41, head: face, up: UP, down: DOWN, tilt: 0.2, body, tails: [tail],
    wings: open.map(o => ({ ...o, amp: 0.14, speed: 0.5, joy: 0.4 })),
    lights: [{ at: [chest.x, chest.y + g, chest.z + 0.05], colour: k.c.glow, size: 0.28, base: 0.6 }],
    snore: [0.45, 0.4, 0.4],
  });
  return ringForm(front, 104, 1.35);
}

// ------------------------------------------------------------- 3 完全體

/* 龍騎士: beside her in a dragon's helm, a crystal spear, a shield of smoke rings, dragon wings. */
function buildKnight(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const spear = weapon("spear", k);
  const smoke = shield("smoke", k, 0.26);
  const w = warrior(k, { lower: "legs", weapon: spear.object, shield: smoke, hands: k.dark, front: k.pale });
  const face = dragonHead(k, 0.52, [w.neck[0], w.neck[1] - 0.08, w.neck[2]], true);
  helm(k, face.look.head, ["visor", "crest"], { crest: 0.5 });
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = wings("membrane", k, { at: [w.back[0], w.back[1] + 0.12, w.back[2]], span: 0.95, spread: 0.1, back: 0.5, membrane: dragonSkin(k) });
  w.front.add(face.face, ...back.map(b => b.pivot));
  const tail = addTail(w.front, frosted(k, [[0, k.c.body], [0.75, k.c.body], [1, k.c.dark]], k.g), 0.9, (t: number) => 0.09 * (1 - t) ** 0.8 + 0.012, [0, 0.62, -0.18], -2.4, -0.5, 0, { lean: -0.6, segments: 20, around: 10 });
  formLife(w.front, {
    seed: 43, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: spear.object, tails: [tail],
    wings: back.map(b => ({ ...b, amp: 0.12, speed: 0.5 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xbfffee, size: 0.4, base: 0.5 }],
    spin: [{ part: smoke, speed: 0.25, axis: "z" }],
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 盤天龍: its long body coiled round behind her, great crystal horns, smoke rings drifting up. */
function buildSkyDragon(): FormPiece {
  const k = kitOf(COLOURS, 4);
  // From the tip of its tail at her upper right, down round under her, up her
  // left side, and its neck rising over her upper left to its head.
  const path = new THREE.CatmullRomCurve3([
    [1.12, 0.62, -0.1], [1.32, -0.15, -0.05], [1.0, -0.9, 0], [0.25, -1.22, 0.04], [-0.5, -0.95, 0.06],
    [-0.82, -0.25, 0.06], [-0.72, 0.45, 0.06], [-0.42, 0.9, 0.1],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, "centripetal");
  const girth = (t: number) => 0.035 + 0.15 * Math.min(1, t * 1.6) ** 0.8 * (t > 0.9 ? 1 - (t - 0.9) * 2 : 1);
  const coil = mesh(taperedTube(path, girth, 120, 14), k.fur);
  // Crystal down the outside of its back, pale plates of belly along the inside.
  const p = new THREE.Vector3(), tangent = new THREE.Vector3(), out = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const centre = new THREE.Vector3(0.25, -0.15, 0);
  const spines: THREE.Object3D[] = [];
  for (let i = 0; i < 22; i += 1) {
    const t = 0.08 + (i / 21) * 0.84;
    path.getPointAt(t, p);
    path.getTangentAt(t, tangent);
    out.copy(p).sub(centre).setZ(0).normalize();
    const size = 0.5 + Math.sin(t * Math.PI) * 0.5;
    const spine = mesh(crystalGeometry(0.03 * size + 0.01, 0.16 * size + 0.05, 4), i % 2 ? k.shell : k.clear);
    spine.position.copy(p).addScaledVector(out, girth(t) * 0.85);
    spine.quaternion.setFromUnitVectors(up, out.clone().addScaledVector(tangent, -0.35).normalize());
    spines.push(spine);
  }
  const belly: THREE.Object3D[] = [];
  for (let i = 0; i < 16; i += 1) {
    const t = 0.12 + (i / 15) * 0.8;
    path.getPointAt(t, p);
    path.getTangentAt(t, tangent);
    out.copy(p).sub(centre).setZ(0).normalize();
    const plate = sized(mesh(new THREE.SphereGeometry(1, 10, 6), k.pale), girth(t) * 0.55, girth(t) * 0.32, girth(t) * 0.3);
    plate.position.copy(p).addScaledVector(out, -girth(t) * 0.62).setZ(p.z + girth(t) * 0.55);
    plate.rotation.z = Math.atan2(tangent.y, tangent.x);
    belly.push(plate);
  }
  // Four clawed legs along it.
  const legs = [0.28, 0.42, 0.62, 0.78].map((t, i) => {
    path.getPointAt(t, p);
    out.copy(p).sub(centre).setZ(0).normalize();
    // A leg out of its side, bent at the elbow, to a clawed foot: one skin.
    const leg = group(...limb([[0, 0.03, 0, 0.05], [0, -0.06, 0.005, 0.052, 1.1], [0, -0.13, 0.025, 0.034], [0, -0.18, 0.05, 0.038]], [[k.fur, Infinity]], { open: true }),
      at(paw(k.fur, 0.045, { toes: 3 }), 0, -0.2, 0.07), at(claws(k, 0.06), 0, -0.21, 0.1));
    leg.position.copy(p).addScaledVector(out, -girth(t) * 0.7).setZ(p.z + 0.12);
    leg.rotation.z = Math.atan2(out.y, out.x) + Math.PI / 2 + (i % 2 ? 0.4 : -0.4);
    return leg;
  });
  const scales = markings(k, Array.from({ length: 10 }, (_, i) => {
    const t = 0.15 + i * 0.075;
    path.getPointAt(t, p);
    path.getTangentAt(t, tangent);
    return [p.x, p.y, p.z + girth(t) * 0.95, 0.12, Math.atan2(tangent.y, tangent.x) - Math.PI / 2] as const;
  }), 0.012);
  // Its head over her upper left, looking down at her; great horns, a mane, its pearl.
  const end = path.getPointAt(1);
  const face = dragonHead(k, 0.8, [end.x + 0.08, end.y + 0.26, end.z + 0.12]);
  face.face.rotation.z = -0.25;
  face.look.head.add(at(mane(k, 0.42), 0, -0.2, -0.2));
  const UP = [0, 0.06, 0.04] as const, DOWN = [0, -0.06, 0.1] as const;
  face.look.group.position.set(...UP);
  const pearl = group(mesh(new THREE.IcosahedronGeometry(0.11, 2), k.heart), sized(mesh(new THREE.IcosahedronGeometry(0.15, 1), k.clear), 1, 1, 1), mesh(new THREE.TorusGeometry(0.19, 0.012, 4, 32), k.trim));
  pearl.position.set(0.25, 1.05, 0.15);
  const front = group(coil, ...belly, ...spines, ...legs, ...scales, face.face, pearl, at(gem(0.05, k.shell, k.trim, k.heart), end.x, end.y - 0.1, end.z + 0.18));
  formLife(front, {
    seed: 47, head: face, up: UP, down: DOWN, tilt: 0.15,
    float: [{ part: pearl, amp: 0.05, speed: 0.9 }],
    spin: [{ part: pearl, speed: 0.4, axis: "y" }],
    lights: [{ parent: pearl, at: [0, 0, 0], colour: 0xdfffff, size: 0.6, base: 0.85 }],
    more: piece => {
      // Smoke rings, three at a time, the middle one the good one, drifting up and away.
      const puff = phys(0xf3f6f4, { roughness: 1, transparent: true, opacity: 0.6, depthWrite: false });
      const rings = [0, 1, 2].map(() => piece.bring(face.look.head, mesh(new THREE.TorusGeometry(1, 0.17, 6, 24), puff)));
      const breath = new Glow(piece, face.look.head, k.c.glow, 0.5, [0, -0.2, 0.7]);
      return f => {
        const smoke = f.awake > 0.4 ? f.act(2, 8, 5) : -1;
        face.mouth.set(Math.max(smoke >= 0 && smoke < 0.4 ? 0.35 : 0, clamp01(f.say * 2)));
        rings.forEach((ring, i) => {
          const u = smoke >= 0 ? clamp01(smoke * 1.6 - i * 0.22) : 0, on = u > 0 && u < 1;
          ring.visible = on;
          if (!on) return;
          const s = 0.06 + u * (0.25 + i * 0.05);
          ring.scale.set(s, s, s * (1 - u * 0.4));
          ring.position.set(Math.sin(u * 3 + i) * 0.1, 0.1 + u * u * 1.2, 0.7 + u * 0.4);
          (ring.material as THREE.MeshStandardMaterial).opacity = 0.6 * (1 - u);
        });
        breath.set(smoke >= 0 ? bump(Math.min(1, smoke * 2.5)) * 0.8 : 0);
        // The coil breathes and shifts a little, the whole of it.
        piece.size(coil, 1, 1 + Math.sin(f.t * 1.2) * 0.012, 1);
        piece.turn(front, 0, 0, Math.sin(f.c * 0.25) * 0.02);
      };
    },
  });
  // Lighter than the others for being all body and no chest: worn a little bigger.
  return behindForm(front, 2.2);
}

export const DRAGON_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildRingDragon, 3: buildKnight, 4: buildSkyDragon };
