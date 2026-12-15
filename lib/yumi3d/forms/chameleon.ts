import * as THREE from "three";

import { buildChameleon } from "../companions";
import { group, mesh, phys, std } from "../outfitKit";
import { Tendril } from "../souls/creatures";
import { smooth, TAU } from "../souls/soul";
import { crystal, gem, litCrystal, type FormPiece } from "./crystal";
import {
  at, behindForm, besideForm, claws, core, crown, foldedPaws, formLife, head, helm, kitOf, lyingBody, ringForm, shield, sized,
  tipJewel, turned, warrior, weapon, type Colours, type Kit,
} from "./kit";
import { guardian, trunk } from "./majesty";

/* =========================================================
   The chameleon's forms (Chi, 2026-12-12): 稜鏡忍者 → 虹光守護.
   It takes on the colour of whatever she wears, and its light learns to.

     0 寶寶   on its twig on her head (companions.ts)
     1 少年   稜鏡變色龍: a prism grown on its casque, a crystal held in the
              curl of its tail, each eye still turning for itself
     2 成年   偽裝變色龍: along her ring, a sail of seven-coloured prisms
              down its back, its tail coiled about the ring, its lines
              taking on what she wears
     3 完全體 稜鏡忍者: beside her, a visor and a prism crown, its long
              tongue a whip of light, a diamond mirror for a shield, a cape
              that bends the light
     4 究極體 虹光守護: behind her, a prism crown, a fan of prisms opening
              behind it, a rainbow at its heart, each eye locked on its own
   ========================================================= */

const COLOURS: Colours = { body: 0x58b34c, pale: 0xc8ec8a, dark: 0x2f6e2a, crystal: 0x8ff0ff, glow: 0xb07bff, core: 0xf4fbff, iris: 0xffbf2a, wet: true };

/** The seven colours of its prisms, red to violet. */
const SEVEN = Array.from({ length: 7 }, (_, i) => new THREE.Color().setHSL((i / 7) * 0.82, 0.78, 0.66).getHex());

/** A prism plate: a tall thin crystal, `h` high, standing on the origin. */
const prism = (colour: number, glow: number, w: number, h: number) =>
  at(mesh(new THREE.CylinderGeometry(0, w, h, 3), crystal(colour, glow, 0.5, 0.82, 1.8, 0.3)), 0, h / 2, 0);

/**
 * Its own light, which takes on what she wears: one material, made here and
 * nowhere else, so that no twin of it changes with it. A soul calls `tint`
 * every frame; `whenStill` puts it back.
 */
function moodLight(k: Kit) {
  const light = std(0xffffff, 0, 0.3, { emissive: k.c.glow, emissiveIntensity: 1.37 });
  const rest = new THREE.Color(k.c.glow), want = new THREE.Color(), now = new THREE.Color().copy(rest);
  let next = 0, wait = 0;
  return {
    light,
    tint(piece: { whenStill(f: () => void): void }, f: { dt: number; tones: readonly THREE.Color[] }) {
      if (wait === 0) piece.whenStill(() => { light.emissive.copy(rest); now.copy(rest); });
      wait -= f.dt;
      if (wait <= 0) { next += 1; want.copy(f.tones.length ? f.tones[next % f.tones.length] : rest); wait = 5.5; }
      now.lerp(want, 1 - Math.exp(-f.dt * 1.5));
      light.emissive.copy(now);
    },
  };
}

/** Its head: a long jaw, a casque behind, each eye in a turret of its own. */
function chamHead(k: Kit, scale: number, place: readonly [number, number, number], o: { visor?: boolean; light?: THREE.Material } = {}) {
  const sockets: THREE.Object3D[] = [];
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.085, wet: true, wide: 1.0 }, {
    // A chameleon's: narrow, a long snout running down from its casque, an eye on a turret at each side.
    skull: [0.8, 0.86, 1.02], snout: [{ at: [0, -0.06, 0.42], size: [0.25, 0.2, 0.36] }, { at: [0, -0.2, 0.34], size: [0.24, 0.13, 0.36], pale: true }], marks: false,
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.19, 0.74], mouthSize: 0.07,
    dress(look) {
      // A turret round each eye, scaled to its lid, the eye at its tip; behind a visor it looks ahead.
      for (const [i, eye] of look.eyes.entries()) {
        const side = i ? 1 : -1;
        const out = o.visor ? 0.2 : 0.75;
        const dir = new THREE.Vector3(side * Math.sin(out), 0.06, Math.cos(out)).normalize();
        const root = new THREE.Vector3(side * (o.visor ? 0.22 : 0.27), 0.12, 0.24);
        const turret = mesh(new THREE.SphereGeometry(0.19, 16, 12), k.fur, root.x, root.y, root.z);
        const lid = mesh(new THREE.SphereGeometry(0.145, 14, 10), k.fur, root.x + dir.x * 0.1, root.y + dir.y * 0.1, root.z + dir.z * 0.1);
        look.head.add(turret, lid);
        eye.position.copy(root).addScaledVector(dir, 0.185);
        eye.rotation.set(0, side * out, 0);
        sockets.push(eye);
      }
      // Its casque, a tall keel from its brow to its nape, the ridge of light along it.
      const casque = sized(mesh(new THREE.SphereGeometry(1, 16, 12), k.fur, 0, 0.36, -0.2), 0.15, 0.36, 0.36);
      casque.rotation.x = -0.5;
      look.head.add(casque);
      if (o.light) look.head.add(at(turned(mesh(new THREE.BoxGeometry(0.02, 0.62, 0.02), o.light), -0.85), 0, 0.62, -0.08));
      // The long line of its mouth, round its snout and up at both ends.
      const smile = trunk(std(0x2d3a22, 0, 0.6), [[-0.3, -0.04, 0.16], [-0.255, -0.15, 0.44], [0, -0.175, 0.755], [0.255, -0.15, 0.44], [0.3, -0.04, 0.16]], [0.006, 0.012, 0.012, 0.012, 0.006], 26, 6);
      look.head.add(smile);
    },
  });
  return { ...made, sockets };
}

/** Its tail, coiled the way only a chameleon's is: the coil tightens and lets go. */
function coiledTail(material: THREE.Material, length: number, radius: number) {
  const tail = new Tendril(material, length, t => radius * (1 - t) ** 0.8 + radius * 0.17, 30, 10);
  const pose = (k: number, t: number) => tail.pose(-0.9 * k, 0.02, t, 0.02, 1, -7.4 * k);
  pose(1, 0);
  return { tail, pose };
}

// ------------------------------------------------------------- 1 少年

/* 稜鏡變色龍: a prism on its casque, a crystal held in its tail's curl, each eye turning for itself. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const chameleon = buildChameleon(({ head: face, turrets, tail, tailRoot, crest }) => {
    // Its eyes catch the light now.
    const iris = std(COLOURS.iris, 0, 0.2, { emissive: COLOURS.glow, emissiveIntensity: 0.3 });
    for (const turret of turrets) (turret.children[2] as THREE.Mesh).material = iris;
    // A prism grown on the tip of its casque.
    face.add(at(turned(litCrystal(0.03, 0.14, k.shell, k.heart), 0, 0, -0.75), 0.17, 0.2, 0));
    // A crystal in the curl of its tail, where the coil closes.
    tailRoot.add(at(tipJewel(k, 0.05), tail.tip.x * 0.8, tail.tip.y * 0.8, 0.02));
    crest.forEach((spike, i) => { if (i % 3 === 1) spike.material = k.shell; });
  });
  const front = group(chameleon);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 偽裝變色龍: along her ring, a sail of seven prisms down its back, its tail coiled about the ring. */
function buildCamouflage(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const g = 0.15;
  const mood = moodLight(k);
  const { body, shoulder, hip, chest } = lyingBody(k, { length: 0.6, girth: g, belly: k.pale, socks: k.fur });
  body.position.y = g;
  const [sx, sy, sz] = [shoulder.x, shoulder.y + g, shoulder.z];
  const face = chamHead(k, 0.44, [sx + 0.2, sy + 0.06, sz + 0.06], { light: mood.light });
  const UP = [0.02, 0.08, 0.04] as const, DOWN = [0.06, -0.04, 0.08] as const;
  face.look.group.position.set(...UP);
  const paws = foldedPaws(k, new THREE.Vector3(sx, sy, sz), g, 0.15, { socks: k.fur });
  // Seven prisms down its back, red at its shoulders to violet at its hip, tallest in the middle.
  const sail = SEVEN.map((colour, i) => {
    const one = prism(colour, k.c.glow, 0.035, 0.13 + Math.sin(((i + 0.5) / 7) * Math.PI) * 0.1);
    one.position.set(sx - 0.05 - i * 0.075, g * 1.95, 0);
    one.rotation.z = 0.12;
    return one;
  });
  const lines = [0.04, -0.1, -0.24].map(x => at(turned(mesh(new THREE.BoxGeometry(0.1, 0.012, 0.012), mood.light), 0, 0, 0.9), x, g + 0.04, g * 0.9));
  const heart = at(core(k, 0.03), chest.x, chest.y + g - 0.02, chest.z);
  const front = group(body, face.face, ...paws, ...sail, ...lines, heart);
  // Its tail down over the front of her ring, coiled.
  const coil = coiledTail(k.fur, 0.75, 0.065);
  const tailRoot = group(coil.tail.mesh);
  tailRoot.position.set(hip.x + 0.04, hip.y + g * 0.6, 0.2);
  tailRoot.rotation.set(-0.5, 0, Math.PI - 0.15);
  front.add(tailRoot);
  formLife(front, {
    seed: 81, head: face, up: UP, down: DOWN, tilt: 0.2, body, snore: [0.45, 0.35, 0.4],
    lights: [{ at: [chest.x, chest.y + g, chest.z + 0.05], colour: k.c.glow, size: 0.26, base: 0.55 }],
    more: piece => f => {
      mood.tint(piece, f);
      coil.pose(0.86 + Math.sin(f.c * 0.6) * 0.14 - f.joy * 0.35, f.t);
      // Each prism of its sail rises and settles, a wave from its head down.
      sail.forEach((one, i) => piece.size(one, 1, 1 + Math.sin(f.t * 1.8 - i * 0.7) * 0.06 + f.joy * 0.15, 1));
    },
  });
  return ringForm(front, 100, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/** A cape that bends the light: a fall of thin crystal down its back, rainbow at its hem. */
function cape(k: Kit, width: number, length: number) {
  const sheet = phys(0xe8fbff, { roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.42, iridescence: 1, iridescenceIOR: 1.6, side: THREE.DoubleSide, depthWrite: false });
  const fall = mesh(new THREE.CylinderGeometry(width * 0.4, width * 0.62, length, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76), sheet, 0, -length / 2, 0);
  const hem = SEVEN.map((colour, i) => {
    const a = Math.PI * 0.62 + ((i + 0.5) / 7) * Math.PI * 0.76;
    return at(turned(mesh(new THREE.CylinderGeometry(0, 0.03, 0.09, 3), crystal(colour, k.c.glow, 0.5, 0.85)), Math.PI), Math.sin(a) * width * 0.62, -length - 0.03, Math.cos(a) * width * 0.62);
  });
  const clasp = at(gem(0.045, k.shell, k.trim, k.heart), 0, -0.02, 0.02);
  return group(fall, ...hem, clasp);
}

/* 稜鏡忍者: beside her, visor and prism crown, a whip of light, a diamond mirror shield, a cape. */
function buildNinja(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const whip = weapon("whip", k);
  const mirror = shield("mirror", k, 0.27);
  const w = warrior(k, { lower: "legs", weapon: whip.object, shield: mirror, hands: k.fur, front: k.pale });
  const face = chamHead(k, 0.54, [w.neck[0], w.neck[1] - 0.06, w.neck[2]], { visor: true });
  helm(k, face.look.head, ["visor"]);
  face.look.head.add(crown("prism", k));
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  const back = cape(k, 0.5, 0.95);
  back.position.set(w.back[0], w.back[1] + 0.2, w.back[2] - 0.02);
  w.front.add(face.face, back);
  const coil = coiledTail(k.fur, 0.8, 0.07);
  const tailRoot = group(coil.tail.mesh);
  tailRoot.position.set(0, 0.62, -0.18);
  tailRoot.rotation.set(-0.6, 0, -2.4);
  w.front.add(tailRoot);
  formLife(w.front, {
    seed: 83, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: whip.object, whip: whip.whip,
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xd6c0ff, size: 0.4, base: 0.5 }],
    more: piece => f => {
      coil.pose(0.86 + Math.sin(f.c * 0.6) * 0.14 - f.joy * 0.35, f.t);
      piece.turn(back, Math.sin(f.t * 1.3) * 0.05 + f.joy * 0.12, 0, 0);
    },
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 虹光守護: behind her, a prism crown, a fan of prisms opening behind, a rainbow at its heart. */
function buildRainbowGuardian(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const mood = moodLight(k);
  const { body, neck, heartAt } = guardian(k, { build: "beast", tall: 0.92, chest: k.fur, ruff: k.pale, socks: k.fur });
  const face = chamHead(k, 0.8, neck, { light: mood.light });
  face.look.head.add(crown("prism", k));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // A fan of prisms behind it, opened like a display, the seven colours twice over.
  const fan = group(...Array.from({ length: 15 }, (_, i) => {
    const a = Math.PI * (0.08 + (i / 14) * 0.84);
    const one = prism(SEVEN[i % 7], k.c.glow, 0.09, 1.1 + Math.sin((i / 14) * Math.PI) * 0.35);
    const holder = group(one);
    holder.rotation.z = a - Math.PI / 2;
    return holder;
  }), turned(mesh(new THREE.TorusGeometry(0.42, 0.02, 4, 32, Math.PI), k.trim), 0, 0, 0));
  fan.position.set(0, 0.15, -0.55);
  // A rainbow at its heart: seven rings round its core.
  const rings = SEVEN.map((colour, i) => mesh(new THREE.TorusGeometry(0.13 + i * 0.022, 0.008, 4, 28), std(colour, 0, 0.3, { emissive: colour, emissiveIntensity: 0.7 }), 0, 0, 0.01 * i));
  const heart = at(group(core(k, 0.09), ...rings), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const lines = [[-0.35, 0.25], [0.35, 0.25], [-0.3, -0.12], [0.3, -0.12]].map(([x, y]) => at(turned(mesh(new THREE.BoxGeometry(0.2, 0.016, 0.016), mood.light), 0, 0, x < 0 ? 0.6 : -0.6), x, y, 0.48));
  const front = group(fan, body, heart, ...lines, face.face);
  formLife(front, {
    seed: 87, head: face, up: UP, down: DOWN, body,
    spin: [{ part: heart.children[0], speed: 0.3, axis: "z" }],
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xf2e8ff, size: 0.7, base: 0.85 }],
    more: piece => f => {
      mood.tint(piece, f);
      // The fan opens wider with joy, and breathes.
      const open = 1 + Math.sin(f.t * 0.8) * 0.03 + smooth(f.joy) * 0.12;
      piece.size(fan, open, open, 1);
      // Each eye locked on its own: one follows you, the other keeps watch.
      face.sockets.forEach((eye, i) => piece.turn(eye, 0, i ? Math.sin(f.t * 0.4) * 0.3 : 0, 0));
      rings.forEach((ring, i) => piece.turn(ring, 0, 0, f.t * (0.2 + i * 0.05) * (i % 2 ? 1 : -1) % TAU));
    },
  });
  return behindForm(front);
}

export const CHAMELEON_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCamouflage, 3: buildNinja, 4: buildRainbowGuardian };
