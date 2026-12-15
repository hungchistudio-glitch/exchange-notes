import * as THREE from "three";

import { alive, drowse, Mouth, Snore } from "../companions";
import { clothBand, group, mesh, std } from "../outfitKit";
import { real } from "../realism";
import { animal, furred, type Animal } from "../souls/creatures";
import { Glow, Motes } from "../souls/props";
import { bump, greeting, hash, hold, Spring, TAU, type SoulFrame } from "../souls/soul";
import { calmFor, matureEyes, type EyeStage } from "./eyes";
import { behindAt, besideAt, GUARDIAN_SCALE, bladeGeometry, crystal, crystalGeometry, energy, helmetGeometry, lineGeometry, litCrystal, onRing, plateGeometry, visorGeometry, type FormPiece } from "./crystal";
import { addTail, armOf, at, chestCore, flameGeometry, followTips, kitOf, knightBody, LEGS, lines, paw, SALUTE, SKULL, stanceLeg, tailMaterial, tipsOf, withMore, type Tail } from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The fox's forms (Chi, 2026-12-12: 每隻依個性配 · 完全換體型＋換位置 ·
   頭盔／面罩, 武器與盾, 翅膀／推進器, 發光紋路＋胸口核心 · 水晶能量)

   Its route is the holy one, the fox that becomes a sky fox of nine tails.
   Its crystal is foxfire: warm white-gold, burning amber inside.

     0 寶寶   the sleepy kit of the shop's picture, round her neck (companions.ts)
     1 少年   Kindle fox, round her neck: awake and lanky, a crystal on its
              brow and a crystal foxfire at its tail's tip.
     2 成年   Crystal-armoured fox, lying along the top of her ring: twice the
              size, a crystal helmet with a crest, crystal down its spine,
              crystal claws, a core in its chest, lines of light on its
              flanks, two tails tipped with crystal.
     3 完全體 Foxfire warrior, standing beside her: up on two legs, a glowing
              visor, crystal pauldrons and greaves, a crystal sword and a
              six-sided shield, foxfire thrusters on its back, three tails.
     4 究極體 Nine-tailed sky fox, a guardian behind her, out to her left:
              its coat turned pale gold, a crown of crystal, four crystal
              wings, nine tails sweeping out behind her like a halo, each
              ending in a blade, a floating mirror-shield, nine foxfires.

   One soul for all of them (`foxSoul`): it naps and wakes, its tails sway
   and wag with joy, it sniffs, breathes, and all of it bounces with each
   syllable it says. What a form adds (its lights, its sword, its wings)
   rides on it (`withMore`).
   ========================================================= */

const RUST = 0xdb6a28;
const DEEP = 0xb8501a;
const CREAM = 0xfff5e8;
const SOCK = 0x2d1b16;
/** Foxfire crystal: the shell, the burning inside, the hottest light. */
const CRYSTAL = 0xffcf7a;
const FIRE = 0xff9632;
const CORE = 0xffd27a;

/** Its coat: the fur, its pale front, its socks. Only the last form changes it. */
type Coat = { fur: number; pale: number; sock: number };
const KIT_COAT: Coat = { fur: RUST, pale: CREAM, sock: SOCK };

type FoxParts = {
  look: Animal;
  mouth: Mouth;
  face: THREE.Group;
  up: readonly [number, number, number];
  down: readonly [number, number, number];
  tails: Tail[];
  paws: THREE.Object3D[];
  body: THREE.Object3D;
  /** Lit things that glow more at night and with joy. */
  lights?: Array<{ glow: Glow; base: number }>;
  /** Little fires that circle it. */
  fires?: { motes: Motes; glows: Glow[]; r: number; y: number; z: number; speed: number; size: number; tilt?: number };
};

/** The scarf's thick back, as the kit has it. */
function lining(colour: number) {
  return at(clothBand(furred(colour), 0.18, 0.2), 0, 0, -0.06);
}

/** The fox's head, as each form has it. */
function foxHead(options: { scale: number; at: readonly [number, number, number]; stage: EyeStage; iris?: number; eye?: number; muzzle?: number; earTips?: number; ear?: number; coat?: Coat; earTufts?: number; visor?: boolean }) {
  const muzzle = options.muzzle ?? 0.24;
  const coat = options.coat ?? KIT_COAT;
  const size = options.eye ?? 0.075;
  const look = animal({ fur: coat.fur, pale: coat.pale, ears: "point", inner: 0x33201a, muzzle, nose: 0x120c0b, eye: size, wide: 1.0, calm: calmFor(options.stage) });
  // Its eyes grow up with it (eyes.ts).
  matureEyes(look, { stage: options.stage, size, iris: options.iris ?? 0xffb040, glow: FIRE, brow: options.stage >= 4 ? 0xd98a3a : DEEP, visor: options.visor });
  const cream = furred(coat.pale);
  // Grown, its muzzle is narrow and runs forward: the kit's round one, widened with it, made every grown fox a seal.
  if (options.stage > 1) {
    const grown = look.head.children.find(part => part instanceof THREE.Mesh && part !== look.head.children[0] && part.position.x === 0 && part.position.y < 0 && part.position.z > 0.3 && part.scale.x > 0.5);
    grown?.scale.multiply(new THREE.Vector3(0.64, 0.74, 1.16));
  }
  for (const side of [-1, 1]) {
    const cheek = mesh(new THREE.SphereGeometry(0.17, 18, 12), cream, side * 0.27, -0.19, 0.2);
    cheek.scale.set(1, 0.7, 0.8);
    cheek.rotation.z = side * 0.35;
    const tuft = mesh(new THREE.ConeGeometry(0.075, 0.2, 12), cream, side * 0.44, -0.22, 0.1);
    tuft.rotation.z = side * (Math.PI / 2 + 0.5);
    tuft.scale.z = 0.6;
    look.head.add(cheek, tuft);
  }
  // A longer face than the kit's, longer with each form.
  const bridge = mesh(new THREE.SphereGeometry(0.15, 16, 12), furred(coat.fur), 0, 0.02, 0.42);
  bridge.scale.set(0.6, 0.6, 1 + (muzzle - 0.21) * 2);
  look.head.add(bridge);
  look.ears.forEach(ear => {
    ear.scale.set(1, options.ear ?? 1.3, 1);
    if (options.earTips !== undefined) ear.add(at(mesh(new THREE.ConeGeometry(0.07, 0.12, 12), furred(options.earTips)), 0, 0.17, 0));
    // Long fur standing up out of the ear.
    if (options.earTufts !== undefined) {
      const tuft = mesh(new THREE.ConeGeometry(0.05, 0.2, 10), furred(options.earTufts), 0, 0.04, 0.05);
      tuft.rotation.x = 0.25;
      ear.add(tuft);
    }
  });
  const mouth = new Mouth(look.head, [0, -0.235, 0.54 + (muzzle - 0.21)], 0.08);
  const face = group(look.group);
  face.scale.setScalar(options.scale);
  face.position.set(...options.at);
  return { look, mouth, face };
}

/** Its body lying along +X: a chest toward +X, a hip at -X, its belly at y = -girth. */
function foxBody(options: { length: number; girth: number; coat?: Coat }) {
  const coat = options.coat ?? KIT_COAT;
  const rust = furred(coat.fur), cream = furred(coat.pale), sock = furred(coat.sock);
  const { length: l, girth: g } = options;
  const torso = mesh(new THREE.CapsuleGeometry(g, l, 6, 16), rust, 0.04, -0.06, 0.02);
  torso.rotation.z = Math.PI / 2;
  torso.scale.set(1, 1, 0.9);
  const belly = mesh(new THREE.CapsuleGeometry(g * 0.78, l * 0.8, 6, 14), cream, 0.0, -0.1, 0.09);
  belly.rotation.z = Math.PI / 2;
  belly.scale.set(1, 1, 0.7);
  const chest = mesh(new THREE.SphereGeometry(g * 1.15, 18, 12), cream, l * 0.5 + 0.02, -0.02, 0.1);
  chest.scale.set(1, 1.1, 0.85);
  const hip = mesh(new THREE.SphereGeometry(g * 1.15, 18, 12), rust, -l * 0.5 - 0.04, -0.02, -0.02);
  // Hind leg tucked under the hip, its sock showing.
  const hind = group(mesh(new THREE.SphereGeometry(g * 0.62, 14, 10), rust, 0, 0, 0), mesh(new THREE.SphereGeometry(g * 0.42, 12, 10), sock, -0.05, -g * 0.5, 0.06));
  hind.position.set(-l * 0.5 - 0.06, -g * 0.8, 0.08);
  return {
    body: group(torso, belly, chest, hip, hind),
    shoulder: new THREE.Vector3(l * 0.5 + 0.04, -0.04, 0.12),
    hip: new THREE.Vector3(-l * 0.5 - 0.08, 0.02, -0.04),
    chest: new THREE.Vector3(l * 0.5 + 0.02, -0.02, 0.1 + g * 1.15 * 0.85),
  };
}

/** Front legs, down -Y, in socks. */
function frontPaws(xs: readonly number[], length: number, y: number, z: number, radius = 0.055, coat: Coat = KIT_COAT) {
  const sock = furred(coat.sock), rust = furred(coat.fur);
  return xs.map(x => {
    const leg = mesh(new THREE.CapsuleGeometry(radius, length, 6, 14), rust, 0, -length * 0.5, 0);
    const foot = mesh(new THREE.SphereGeometry(radius * 1.25, 14, 10), sock, 0, -length - radius * 0.6, 0.03);
    foot.scale.set(1, 0.8, 1.25);
    const sockLeg = mesh(new THREE.CapsuleGeometry(radius * 1.02, length * 0.3, 6, 14), sock, 0, -length * 0.85, 0);
    const paw = group(leg, sockLeg, foot);
    paw.position.set(x, y, z);
    paw.rotation.x = -0.2;
    return paw;
  });
}

/** What every form of it does. */
function foxSoul(parts: FoxParts, front: THREE.Object3D, seed: number) {
  // All of it bounces on each syllable it says (souls/soul.ts, speak).
  front.userData.talks = {};
  // Come up to, its face and chest are framed (kit.ts, formLife).
  parts.look.head.userData.closeLook = SKULL;
  return alive(front, piece => {
    const snore = new Snore(piece, parts.face, [0.45, 0.4, 0.5], 0.2);
    const wags = parts.tails.map(one => new Spring(one.bend, 1, 0.35));
    return (f: SoulFrame) => {
      drowse(f, parts.look, parts.mouth, seed, parts.up, parts.down, -0.28);
      snore.update(f);
      const cold = f.world.snow * (1 - f.joy);
      parts.tails.forEach((one, i) => {
        const swing = Math.sin(f.c * 0.9 - i * 0.55) * 0.22 * (0.25 + f.awake) + f.joy * Math.sin(f.t * 12 - i * 0.7) * 0.45;
        const bend = wags[i].to(one.bend - cold * 0.8 + swing, f.dt);
        one.tail.pose(bend, one.wave + f.awake * 0.05 + f.joy * 0.08, f.t * (1 + f.awake * 1.4) + one.phase, 0.06, 1, -cold * 0.6 + Math.sin(f.c * 0.47 + i) * 0.3 * f.awake);
      });
      const knead = f.act(seed + 2, 9, 3);
      parts.paws.forEach((paw, i) => {
        const press = knead >= 0 ? Math.max(0, Math.sin(f.t * 5 + i * Math.PI)) * hold(knead, 0.2) * f.awake : 0;
        piece.turn(paw, press * 0.5 + f.joy * Math.sin(f.t * 12 + i * 3) * 0.28, 0, Math.sin(f.c * 0.7 + i) * 0.06);
      });
      const sniff = f.act(seed + 4, 7, 1.4);
      if (sniff >= 0) parts.look.head.rotation.x -= bump(sniff) * 0.25 * f.awake + Math.sin(f.t * 24) * 0.02 * f.awake;
      // Greeting the reader (soul.ts, greet; kit.ts, formLife does the same for the others).
      const hi = greeting(f.greet);
      // It breathes: its body more than its head; its chest swells as it greets.
      piece.size(parts.body, 1 + hi * 0.035, 1 + Math.sin(f.t * 1.5) * 0.025 + hi * 0.05, 1 + Math.sin(f.t * 1.5) * 0.02 + hi * 0.035);
      for (const { glow, base } of parts.lights ?? []) glow.set(base * (0.55 + f.awake * 0.25 + f.joy * 0.5 + f.night * 0.3 + hi * 0.9), 1 + Math.sin(f.t * 2.3) * 0.08 + hi * 0.25);
      const fires = parts.fires;
      if (fires) {
        fires.motes.show(true);
        const n = fires.motes.count;
        for (let i = 0; i < n; i += 1) {
          const a = f.c * fires.speed + (i / n) * TAU;
          const bob = Math.sin(f.t * 1.7 + i * 1.3) * 0.04;
          const r = fires.r * (1 + hi * 0.4);
          const x = Math.cos(a) * r, y = fires.y + Math.sin(a) * r * (fires.tilt ?? 0.5) + bob, z = fires.z + Math.sin(a) * 0.15;
          const flicker = 0.85 + Math.sin(f.t * 9 + hash(i) * 20) * 0.15;
          fires.motes.set(i, x, y, z, fires.size * flicker, 0, a, 0, fires.size * 1.5 * flicker, fires.size * flicker);
          fires.glows[i]?.sprite.position.set(x, y, z);
          fires.glows[i]?.set(0.6 * (0.6 + f.joy * 0.4), flicker);
        }
      }
    };
  });
}

// ------------------------------------------------------------- 1 少年

/* 火苗狐: awake now, lanky, a crystal on its brow and a crystal foxfire at its tail's tip. */
function buildKindleFox(): FormPiece {
  const band = group(clothBand(furred(RUST), 0.34, 0.1), lining(0xc4581f));
  const { body, shoulder, hip } = foxBody({ length: 0.56, girth: 0.14 });
  const { look, mouth, face } = foxHead({ scale: 0.5, at: [shoulder.x + 0.02, shoulder.y + 0.2, shoulder.z + 0.04], stage: 1, eye: 0.08, earTips: SOCK, muzzle: 0.25, ear: 1.4 });
  const shell = crystal(CRYSTAL, FIRE, 0.5);
  const heart = energy(CORE, 2);
  // Its first crystal, on its brow.
  const brow = mesh(crystalGeometry(0.05, 0.16, 4), shell, 0, 0.3, 0.38);
  brow.rotation.x = 0.55;
  look.head.add(brow);
  const UP = [0, 0.12, 0.2] as const, DOWN = [0.06, -0.06, 0.26] as const;
  look.group.position.set(...UP);
  const front = group(body, face);
  const one = addTail(front, real(tailMaterial([[0, DEEP], [0.5, RUST], [0.72, CREAM], [1, 0xfffdf8]]), { fur: {} }), 0.9, 0.13, [hip.x, hip.y, hip.z], 2.3, 0.45, 0);
  one.root.scale.setScalar(1.1);
  const tips = tipsOf(front, [one], () => litCrystal(0.06, 0.24, shell, heart));
  const paws = frontPaws([shoulder.x + 0.06, shoulder.x - 0.08], 0.2, -0.14, 0.1);
  front.add(...paws);
  const parts: FoxParts = { look, mouth, face, up: UP, down: DOWN, tails: [one], paws, body };
  withMore(foxSoul(parts, front, 11), piece => {
    const glow = new Glow(piece, front, 0xffa850, 0.42, [tips[0].rest.x, tips[0].rest.y, tips[0].rest.z]);
    return f => {
      followTips(piece, tips);
      glow.sprite.position.copy(tips[0].holder.position);
      glow.set(0.75 + f.joy * 0.5 + f.night * 0.3, 1 + Math.sin(f.t * 3.1) * 0.06);
    };
  });
  return { band, front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 晶甲狐: twice the size, lying along the top of her ring, armoured in crystal. */
function buildCrystalFox(): FormPiece {
  const shell = crystal(CRYSTAL, FIRE, 0.42);
  const helm = crystal(CRYSTAL, FIRE, 0.38, 0.72);
  helm.side = THREE.DoubleSide;
  const heart = energy(CORE, 2.2);
  const light = energy(FIRE, 1.8);
  const g = 0.2;
  const { body, shoulder, hip, chest } = foxBody({ length: 0.78, girth: g });
  body.position.y = g;
  const lift = (v: THREE.Vector3) => [v.x, v.y + g, v.z] as const;
  const [sx, sy, sz] = lift(shoulder);
  const { look, mouth, face } = foxHead({ scale: 0.74, at: [sx + 0.06, sy + 0.34, sz + 0.06], stage: 2, iris: 0xffb040, eye: 0.072, earTips: SOCK, muzzle: 0.3, ear: 1.5 });
  // The helmet: a cap of crystal over its brow, a crest swept back, guards at its cheeks.
  const cap = mesh(helmetGeometry(0.56), helm, 0, 0.05, 0.02);
  const crest = mesh(crystalGeometry(0.07, 0.42), shell, 0, 0.42, 0.08);
  crest.rotation.x = -0.75;
  look.head.add(cap, crest);
  for (const side of [-1, 1]) {
    const guard = mesh(new THREE.OctahedronGeometry(1, 0), shell, side * 0.42, -0.06, 0.22);
    guard.scale.set(0.05, 0.17, 0.035);
    guard.rotation.z = side * 0.55;
    look.head.add(guard);
  }
  const UP = [0, 0.1, 0.18] as const, DOWN = [0.05, -0.08, 0.24] as const;
  look.group.position.set(...UP);
  // Crystal down its spine, tallest at its shoulders.
  const spine = [0.32, 0.14, -0.04, -0.22, -0.38].map((x, i) => {
    const spike = mesh(crystalGeometry(0.05 - i * 0.004, 0.3 - i * 0.04), shell, x, g + g * 0.92, -0.02);
    spike.rotation.z = 0.35;
    return spike;
  });
  // Lines of light along its flank, and the core in its chest.
  const flank = lines(light, [
    [0.12, g + 0.03, g * 0.95 + 0.02, 0.13, 0.7], [0.12, g - 0.07, g * 0.95 + 0.02, 0.13, -0.7],
    [-0.08, g + 0.03, g * 0.95 + 0.02, 0.13, 0.7], [-0.08, g - 0.07, g * 0.95 + 0.02, 0.13, -0.7],
    [-0.28, g - 0.02, g * 0.92 + 0.02, 0.1, 0],
  ]);
  const [cx, cy, cz] = lift(chest);
  const core = at(chestCore(0.045, shell, heart), cx + 0.02, cy - 0.02, cz);
  const front = group(body, face, ...spine, ...flank, core);
  // Its front paws over the front of her ring, in crystal claws.
  const paws = frontPaws([sx + 0.1, sx - 0.12], 0.3, g * 0.6, g * 0.85, 0.072).map(paw => {
    paw.rotation.x = -1.05;
    for (const k of [-1, 0, 1]) {
      const claw = mesh(crystalGeometry(0.018, 0.09, 4), shell, k * 0.035, -0.4, 0.09);
      claw.rotation.x = 1.4;
      paw.add(claw);
    }
    return paw;
  });
  front.add(...paws);
  // Two tails trailing down her ring, each ending in crystal.
  const material = real(tailMaterial([[0, DEEP], [0.45, RUST], [0.68, CREAM], [1, 0xffffff]]), { fur: {} });
  const [hx, hy, hz] = lift(hip);
  const tails = [
    addTail(front, material, 1.05, 0.15, [hx, hy + 0.04, hz], 1.35, 0.55, 0, { lean: -0.15 }),
    addTail(front, material, 0.95, 0.14, [hx, hy - 0.02, hz - 0.08], 1.7, 0.75, 1.4, { lean: -0.35 }),
  ];
  const tips = tipsOf(front, tails, () => litCrystal(0.07, 0.3, shell, heart));
  const parts: FoxParts = { look, mouth, face, up: UP, down: DOWN, tails, paws, body };
  withMore(foxSoul(parts, front, 13), piece => {
    parts.lights = [{ glow: new Glow(piece, front, 0xffb050, 0.32, [cx + 0.02, cy - 0.02, cz + 0.05]), base: 0.75 }];
    const glows = tips.map(tip => new Glow(piece, front, 0xffa850, 0.36, [tip.rest.x, tip.rest.y, tip.rest.z]));
    return f => {
      followTips(piece, tips);
      tips.forEach((tip, i) => {
        glows[i].sprite.position.copy(tip.holder.position);
        glows[i].set(0.55 + f.joy * 0.5 + f.night * 0.35, 1 + Math.sin(f.t * 2.6 + i) * 0.07);
      });
    };
  });
  front.scale.setScalar(1.3);
  return { band: group(), front, alive: true, at: onRing(front, 122) };
}

// ------------------------------------------------------------- 3 完全體

/* 狐火武者: up on two legs beside her, a visor of light, a crystal sword and a shield. */
function buildFoxfireWarrior(): FormPiece {
  const shell = crystal(CRYSTAL, FIRE, 0.42);
  const visorGlass = crystal(0xffe2a8, FIRE, 0.9, 0.55);
  visorGlass.side = THREE.DoubleSide;
  const helm = crystal(CRYSTAL, FIRE, 0.38, 0.72);
  helm.side = THREE.DoubleSide;
  const heart = energy(CORE, 2.2);
  const light = energy(FIRE, 1.8);
  const fur = furred(RUST), cream = furred(CREAM), sock = furred(SOCK);

  // Legs: a fox's, bent at the hock, in socks, with crystal greaves.
  const legs = group();
  for (const side of [-1, 1]) {
    // One leg, hip to toes, one skin (Chi, 2026-12-12: 關節和關節應該要連結在一起).
    const plan = LEGS.beast;
    const foot = at(paw(sock, 0.085, { toes: 3 }), side * plan.foot[0], plan.foot[1], plan.foot[2]);
    const greave = mesh(plateGeometry(), shell, side * plan.greave[0], plan.greave[1], plan.greave[2]);
    greave.scale.set(plan.shin, 0.12, 0.04);
    greave.rotation.x = plan.lean;
    legs.add(...stanceLeg(plan, side, 0.94, fur, sock), foot, greave);
  }
  // Its body: rust, a cream front, a breastplate of crystal with the core in it.
  const { torso, chest: chestFur } = knightBody("beast", 0.94, { torso: fur, front: cream, hand: sock });
  const plate = mesh(plateGeometry(), shell, 0, 1.06, 0.205);
  plate.scale.set(0.23, 0.19, 0.1);
  const core = at(chestCore(0.05, shell, heart), 0, 1.05, 0.285);
  const rays = lines(light, [0.5, 1.3, 1.85, 2.65].map(a => [Math.cos(a) * 0.12, 1.05 + Math.sin(a) * 0.1, 0.285, 0.1, a - Math.PI / 2] as const));
  const body = group(torso, chestFur, plate, core, ...rays);
  // Pauldrons with a spike, arms in socks, crystal gauntlets.
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pauldron = mesh(plateGeometry(), shell, side * 0.31, 1.2, 0);
    pauldron.scale.set(0.15, 0.1, 0.15);
    const spike = mesh(crystalGeometry(0.035, 0.2), shell, side * 0.36, 1.27, 0);
    spike.rotation.z = -side * 0.8;
    const gauntlet = mesh(plateGeometry(), shell, 0, -0.32, 0.105);
    gauntlet.scale.set(0.08, 0.1, 0.07);
    gauntlet.rotation.x = -0.75;
    const arm = group(...armOf(side, 1, fur, sock), gauntlet);
    arm.position.set(side * 0.35, 1.16, 0.02);
    arm.rotation.z = side * 0.18;
    body.add(pauldron, spike);
    arms.push(arm);
  }
  // In its right hand a crystal sword, held up and out; on its left arm a shield of six sides.
  const [swordArm, shieldArm] = arms;
  const blade = mesh(bladeGeometry(0.055, 0.82), shell, 0, 0.05, 0);
  blade.scale.z = 0.3;
  const edge = mesh(lineGeometry(0.7, 0.008), light, 0, 0.42, 0);
  const guard = mesh(new THREE.OctahedronGeometry(1, 0), shell, 0, 0.02, 0);
  guard.scale.set(0.13, 0.035, 0.04);
  const hilt = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), sock, 0, -0.07, 0);
  const sword = group(blade, edge, guard, hilt);
  sword.position.set(0, -0.46, 0.16);
  sword.rotation.set(0.5, 0, 0.35);
  swordArm.add(sword);
  const disc = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 6), shell);
  disc.rotation.x = Math.PI / 2;
  const rim = mesh(new THREE.TorusGeometry(0.26, 0.014, 4, 6), light);
  rim.rotation.z = Math.PI / 6;
  const boss = at(chestCore(0.05, shell, heart), 0, 0, 0.03);
  const shield = group(disc, rim, boss);
  shield.position.set(0.04, -0.34, 0.2);
  shield.rotation.y = 0.35;
  shieldArm.add(shield);
  // Its head: a visor of light across its eyes, a crystal brow and crest.
  const { look, mouth, face } = foxHead({ scale: 0.8, at: [0, 1.6, 0.04], stage: 3, visor: true, iris: 0xffb040, eye: 0.068, earTips: SOCK, earTufts: CREAM, muzzle: 0.32, ear: 1.55 });
  const visor = mesh(visorGeometry(0.53, 0.12), visorGlass, 0, 0.06, 0.02);
  const cap = mesh(helmetGeometry(0.55, 0.3), helm, 0, 0.06, 0.02);
  const crest = mesh(crystalGeometry(0.07, 0.5), shell, 0, 0.42, 0.06);
  crest.rotation.x = -0.6;
  look.head.add(visor, cap, crest);
  const neck = mesh(new THREE.CapsuleGeometry(0.12, 0.08, 6, 12), cream, 0, 1.32, 0.04);
  const UP = [0, 0.06, 0.04] as const, DOWN = [0, -0.04, 0.12] as const;
  look.group.position.set(...UP);
  // Foxfire thrusters on its back.
  const fins = [-1, 1].map(side => {
    const fin = mesh(crystalGeometry(0.06, 0.42), shell, side * 0.14, 1.12, -0.22);
    fin.rotation.set(-0.55, 0, -side * 0.35);
    return fin;
  });
  const front = group(legs, body, ...arms, neck, face, ...fins);
  // Three tails rising behind it, tipped with crystal.
  const material = real(tailMaterial([[0, DEEP], [0.42, RUST], [0.66, CREAM], [1, 0xffffff]]), { fur: {} });
  const tails = [0.55, 0, -0.55].map((turn, i) => addTail(front, material, 0.95, 0.14, [0, 0.62, -0.18], turn, turn * 0.6, i * 1.1, { lean: -0.7 }));
  const tips = tipsOf(front, tails, () => litCrystal(0.06, 0.26, shell, heart));
  const parts: FoxParts = { look, mouth, face, up: UP, down: DOWN, tails, paws: [], body };
  withMore(foxSoul(parts, front, 17), piece => {
    parts.lights = [
      { glow: new Glow(piece, front, 0xffb050, 0.36, [0, 1.05, 0.3]), base: 0.75 },
      { glow: new Glow(piece, look.head, 0xffc070, 0.5, [0, 0.06, 0.56]), base: 0.5 },
    ];
    const jets = fins.map((_, i) => new Glow(piece, front, 0xff9a40, 0.4, [i ? 0.18 : -0.18, 1.0, -0.32]));
    const tipGlows = tips.map(tip => new Glow(piece, front, 0xffa850, 0.3, [tip.rest.x, tip.rest.y, tip.rest.z]));
    return f => {
      followTips(piece, tips);
      tips.forEach((tip, i) => { tipGlows[i].sprite.position.copy(tip.holder.position); tipGlows[i].set(0.5 + f.joy * 0.4 + f.night * 0.3, 1); });
      // On guard: the sword sways a little; with joy it is raised; greeting the reader, a salute.
      const hi = greeting(f.greet);
      piece.turn(swordArm, Math.sin(f.c * 0.8) * 0.05 - f.joy * 0.4 + hi * SALUTE.arm[0], 0, Math.sin(f.c * 0.6) * 0.04 - f.joy * 0.25 + hi * SALUTE.arm[1]);
      piece.turn(shieldArm, Math.sin(f.c * 0.7 + 1) * 0.04 + hi * SALUTE.shield[0], 0, hi * SALUTE.shield[1]);
      piece.turn(sword, Math.sin(f.t * 1.1) * 0.03 + hi * SALUTE.weapon[0], 0, hi * SALUTE.weapon[1]);
      jets.forEach((jet, i) => jet.set((0.35 + f.awake * 0.25 + f.joy * 0.6 + f.night * 0.25 + hi * 0.8) * (0.85 + Math.sin(f.t * 17 + i) * 0.15), 1 + f.joy * 0.4 + hi * 0.5));
    };
  });
  front.scale.setScalar(1.6);
  return { band: group(), front, alive: true, at: besideAt(front) };
}

// ------------------------------------------------------------- 4 究極體

/* 九尾天狐: a guardian rising behind her, white, crowned, winged, nine tails round her. */
function buildSkyFox(): FormPiece {
  const sky: Coat = { fur: 0xf4ddb0, pale: 0xfff6e4, sock: 0xd99a3a };
  const shell = crystal(0xffc061, 0xff7a1a, 0.6, 0.88);
  const wingGlass = crystal(0xffd27a, 0xff8a2a, 0.75, 0.72);
  wingGlass.side = THREE.DoubleSide;
  const heart = energy(CORE, 2.4);
  const light = energy(FIRE, 1.9);
  // Its body, behind her: chest, long neck, shoulders and legs, as every guardian has (majesty.ts).
  const k = kitOf({ body: sky.fur, pale: sky.pale, dark: sky.sock, crystal: 0xffc061, glow: FIRE, core: CORE, iris: 0xffb040 }, 4);
  const { body, neck } = guardian(k, { build: "beast", tall: 0.94 });
  // Its head over her ring: a crown of crystal, its old rust markings now lines of light.
  const { look, mouth, face } = foxHead({ scale: 0.84, at: neck, stage: 4, iris: 0xffb040, eye: 0.075, earTips: RUST, earTufts: 0xfff4e0, muzzle: 0.32, ear: 1.6, coat: sky });
  const crown = group(...[-2, -1, 0, 1, 2].map(i => {
    const spire = mesh(crystalGeometry(0.045, 0.22 + (2 - Math.abs(i)) * 0.09), shell, i * 0.1, 0.44 - Math.abs(i) * 0.03, 0.12);
    spire.rotation.z = -i * 0.2;
    return spire;
  }));
  const gem = mesh(new THREE.OctahedronGeometry(0.045, 0), heart, 0, 0.3, 0.45);
  look.head.add(crown, gem);
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  look.group.position.set(...UP);
  // Four wings of crystal from its shoulders, each three long feathers.
  const wings = [-1, 1].flatMap(side => [0, 1].map(row => {
    const wing = group(...[0, 1, 2].map(k => {
      const feather = mesh(new THREE.OctahedronGeometry(1, 0), wingGlass, side * (0.28 + k * 0.2), 0.34 + k * 0.06 - row * 0.12, 0);
      feather.scale.set(0.42 - k * 0.07, 0.06, 0.02);
      feather.rotation.z = side * (0.5 + k * 0.32 - row * 0.65);
      return feather;
    }));
    wing.position.set(side * 0.42, 0.42 - row * 0.12, -0.2);
    return wing;
  }));
  // A mirror-shield floating at its side.
  const disc = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 6), shell);
  disc.rotation.x = Math.PI / 2;
  const rim = mesh(new THREE.TorusGeometry(0.3, 0.016, 4, 6), light);
  rim.rotation.z = Math.PI / 6;
  const mirror = group(disc, rim, at(chestCore(0.06, shell, heart), 0, 0, 0.03));
  mirror.position.set(-0.95, 0.3, 0.6);
  mirror.rotation.y = 0.4;
  const front = group(body, face, ...wings, mirror);
  // Nine tails fanned out round her from behind, each ending in a blade of crystal.
  // From its hip they sweep out behind her, up over her and down past her right.
  const material = real(tailMaterial([[0, 0xd98a3a], [0.3, 0xf4ddb0], [0.8, 0xfff4e2], [1, 0xffc061]], FIRE), { fur: {} });
  const tails = Array.from({ length: 9 }, (_, i) => {
    const u = i / 8;
    return addTail(front, material, 1.25 + Math.sin(u * Math.PI) * 0.35, 0.1, [0.14 + u * 0.1, -0.62, -0.42 - Math.sin(u * Math.PI) * 0.05], 1.15 - u * 2.9, -0.2, i * 0.7, { lean: -0.1, wave: 0.05, segments: 16, around: 8 });
  });
  const tips = tipsOf(front, tails, () => {
    const blade = mesh(bladeGeometry(0.06, 0.42), shell);
    blade.scale.z = 0.35;
    return group(blade, at(mesh(lineGeometry(0.34, 0.007), light), 0, 0.2, 0));
  });
  const flame = std(0xfff8ea, 0, 0.25, { emissive: FIRE, emissiveIntensity: 1.5, transparent: true, opacity: 0.92 });
  const parts: FoxParts = { look, mouth, face, up: UP, down: DOWN, tails, paws: [], body };
  withMore(foxSoul(parts, front, 19), piece => {
    const motes = new Motes(piece, front, 9, flameGeometry(), flame);
    const glows = Array.from({ length: 9 }, () => new Glow(piece, front, 0xffb060, 0.26));
    parts.fires = { motes, glows, r: 0.8, y: 1.0, z: 0.4, speed: 0.22, size: 0.045, tilt: 0.35 };
    parts.lights = [
      { glow: new Glow(piece, front, 0xffc070, 0.6, [0, 0.05, 0.7]), base: 0.8 },
      { glow: new Glow(piece, look.head, 0xffd890, 0.55, [0, 0.6, 0.12]), base: 0.65 },
    ];
    return f => {
      followTips(piece, tips);
      // Its wings open and fold a little, slowly; wide with joy, and wider still as it greets the reader.
      const hi = greeting(f.greet);
      wings.forEach((wing, i) => {
        const side = i < 2 ? -1 : 1;
        piece.turn(wing, 0, 0, side * (Math.sin(f.c * 0.6 + (i % 2) * 0.6) * 0.08 + f.joy * 0.25 + hi * 0.5));
      });
      piece.move(mirror, 0, Math.sin(f.t * 0.9) * 0.05, 0);
      piece.turn(mirror, 0, Math.sin(f.c * 0.3) * 0.3, 0);
    };
  });
  front.scale.setScalar(GUARDIAN_SCALE);
  return { band: group(), front, alive: true, at: behindAt(front) };
}

export const FOX_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildKindleFox, 2: buildCrystalFox, 3: buildFoxfireWarrior, 4: buildSkyFox };
