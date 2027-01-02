import * as THREE from "three";

import { alive, along, drowse, mapped, Mouth, Snore } from "../companions";
import { clothBand, group, mesh, phys, std } from "../outfitKit";
import { real, wound } from "../realism";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { coatMaterial, lying } from "../skin/field";
import type { Animal } from "../souls/creatures";
import { ball, FLANK, FLANK_COLOURS, fox, foxFoot, foxHeadShape, HAIR, lock, stroke, tube, type FoxCoat, type FoxEyes, type V3 } from "../souls/foxShape";
import { asArms, asLimb, rides, asWings } from "../souls/limbs";
import { Glow, Motes } from "../souls/props";
import { bump, greeting, hash, hold, smooth, Spring, TAU, type SoulFrame } from "../souls/soul";
import { calmFor, type EyeStage } from "./eyes";
import { behindAt, besideAt, GUARDIAN_SCALE, energy, onRing, type FormPiece } from "./crystal";
import { bladeCut, brilliantCut, collar, cutStone, featherCut, gold, growthCut, inlay, mirrored, rim, setGem, stone, type Bend, type V2 } from "./jewels";
import { addTail, at, flameGeometry, followTips, SALUTE, SKULL, tipsOf, turned, withMore, type Tail } from "./kit";

/* =========================================================
   The fox's forms (Chi, 2026-12-12: 每隻依個性配 · 完全換體型＋換位置 ·
   頭盔／面罩, 武器與盾, 翅膀／推進器, 發光紋路＋胸口核心 · 水晶能量)

   Its route is the holy one, the fox that becomes a sky fox of nine tails.
   Its crystal is foxfire: warm white-gold, burning amber inside.

     0 寶寶   the sleepy kit of the shop's picture, round her neck (companions.ts)
     1 少年   Lantern fox, sitting up on its scarf at her neck: its own tail
              the lamp post, hooked over its head with a paper lantern hung
              from the end, one paw up to bat at it; a crystal on its brow.
     2 成年   Crystal-armoured fox, lying along the top of her ring: twice the
              size, a crystal helmet with a crest, crystal down its spine,
              crystal claws (what grows out of it paler than
              its coat, or it does not show), a core in its chest, lines of light on its
              flanks, two tails tipped with crystal.
     3 完全體 Foxfire warrior, standing beside her: up on two legs, a glowing
              visor, crystal pauldrons and greaves, a crystal sword and a
              six-sided shield, foxfire thrusters on its back, three tails.
     4 究極體 Nine-tailed sky fox, a guardian behind her, out to her left:
              its coat turned pale gold, a crown of crystal, four crystal
              wings, nine tails sweeping out behind her like a halo, each
              ending in a blade, nine foxfires.

   One soul for all of them (`foxSoul`): it naps and wakes, its tails sway
   and wag with joy, it sniffs, breathes, and all of it bounces with each
   syllable it says. What a form adds (its lights, its sword, its wings)
   rides on it (`withMore`).

   Made again, finer, on 2026-12-15 (Chi: 每個角色的質感還做得很粗曠，我要細緻),
   the sample before the other eighteen: its body and face are sculpted
   (souls/foxShape.ts), its fur is finer (realism/fineFur.ts), its skin is
   thinned where it is plain and kept where it curves (`finerSkin`), and its
   armour is cut and set by a jeweller (jewels.ts). The same five forms, in
   the same colours, doing what they did.
   ========================================================= */

const RUST = 0xdb6a28;
const DEEP = 0xb8501a;
const CREAM = 0xfff5e8;
const SOCK = 0x2d1b16;
/** Its lines of light. */
const FIRE = 0xff9632;

/** Its coat: the fur, its pale front, its socks. Only the last form changes it. */
const KIT_COAT: FoxCoat = { fur: RUST, pale: CREAM, sock: SOCK };

type FoxParts = {
  look: Animal;
  mouth: Mouth;
  face: THREE.Group;
  up: readonly [number, number, number];
  down: readonly [number, number, number];
  tails: Tail[];
  /** How far over its tails are hooked at their ends, and how far they wag, 1 as the others do. */
  curl?: number;
  wag?: number;
  paws: THREE.Object3D[];
  body: THREE.Object3D;
  /** Lit things that glow more at night and with joy. */
  lights?: Array<{ glow: Glow; base: number }>;
  /** Little fires that circle it. */
  fires?: { motes: Motes; glows: Glow[]; r: number; y: number; z: number; speed: number; size: number; tilt?: number };
};

// ------------------------------------------------------------- its body

const SIDES = [-1, 1] as const;

/** Foxfire, cut: gold where the light comes out of it, ember a long way in. */
const foxfire = (lit = 1) => stone(0xff8c14, 0x7c1800, { lit });

/** Its eyes as it grows: the same amber, the pupil drawn upright, the look steadier, never narrowed. */
const EYES: Record<EyeStage, FoxEyes> = {
  1: { size: 0.124, iris: 0xf0a236, deep: 0x7c3409, pupil: [0.5, 0.53], lid: 0, slant: 0.03, lit: 0.5 },
  2: { size: 0.116, iris: 0xf2a636, deep: 0x7c3409, pupil: [0.38, 0.5], lid: 0.03, slant: 0.07, lit: 0.56 },
  3: { size: 0.112, iris: 0xf6ac38, deep: 0x863a08, pupil: [0.28, 0.5], lid: 0.06, slant: 0.12, lit: 0.72 },
  4: { size: 0.114, iris: 0xffb840, deep: 0x924408, pupil: [0.25, 0.5], lid: 0.05, slant: 0.13, lit: 0.82 },
};

/** The scarf's thick back, as the kit has it. */
function lining(colour: number) {
  return at(lying(clothBand(fox(colour, 1, HAIR.brush), 0.18, 0.2), FLANK), 0, 0, -0.06);
}

/** The fox's head, as each form has it. Its marks of light come in with the second. */
function foxHead(o: { scale: number; at: V3; stage: EyeStage; coat?: FoxCoat; ears: number; ruff: number; tips?: number; light?: THREE.Material }) {
  const { stage } = o, coat = o.coat ?? KIT_COAT, grown = [0, 0.35, 0.75, 0.9, 1][stage];
  const { look, mouth: lips, brow, face: front } = foxHeadShape({ coat, grown, eyes: EYES[stage], ears: o.ears, tips: o.tips ?? coat.sock, ruff: o.ruff, calm: calmFor(stage) });
  if (stage >= 2 && o.light) {
    // From the corner of each eye, out and up: longer with each form, a second under it on the last.
    const on = (x: number, y: number): V3 => [x, y, front(x, y) + 0.012];
    for (const side of SIDES) {
      const reach = [0, 0, 0.1, 0.13, 0.15][stage];
      look.head.add(stroke(o.light, [on(side * 0.272, 0.095), on(side * (0.272 + reach * 0.5), 0.125), on(side * (0.272 + reach), 0.175)], 0.0085));
      if (stage === 4) look.head.add(stroke(o.light, [on(side * 0.262, 0.03), on(side * 0.315, 0.04), on(side * 0.36, 0.075)], 0.007));
    }
  }
  const mouth = new Mouth(look.head, lips, 0.062);
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth, face, brow, grown };
}

/** A front leg hanging down -Y from its shoulder: upper arm, wrist, a foot with its toes. */
function foreleg(length: number, r: number, coat: FoxCoat, claw?: THREE.Material) {
  const rust = fox(coat.fur, 0.7), sock = fox(coat.sock, 0.45, HAIR.paw);
  const cut: V3 = [0, -length * 0.6, -0.004];
  return group(
    tube(rust, [[0, r * 0.4, 0], [0, -length * 0.3, -0.012], cut], [r * 1.42, r * 1.12, r * 0.86], 9),
    tube(sock, [cut, [0, -length * 0.84, 0.004], [0, -length, 0.012]], [r * 0.86, r * 0.76, r * 0.84], 7),
    at(foxFoot(sock, r * 1.32, claw), 0, -length - r * 0.42, r * 0.5),
  );
}

/** Its body lying along +X: a deep chest toward +X, drawn in at the waist, its haunch at -X and a hind leg folded under it. */
function lyingBody(o: { length: number; girth: number; coat?: FoxCoat; claw?: THREE.Material }) {
  const coat = o.coat ?? KIT_COAT, { length: l, girth: g } = o;
  const rust = fox(coat.fur), cream = fox(coat.pale, 1.15), leg = fox(coat.fur, 0.7), sock = fox(coat.sock, 0.45, HAIR.paw);
  const back = -l * 0.5 - 0.02, hock: V3 = [back - g * 0.5, -g * 1.5, g * 0.42];
  const hind = group(
    ball(rust, [back + g * 0.12, -g * 0.42, g * 0.42], [g * 0.78, g * 0.92, g * 0.6]),
    tube(leg, [[back + g * 0.42, -g * 0.92, g * 0.66], [back - g * 0.1, -g * 1.26, g * 0.56], hock], [g * 0.44, g * 0.33, g * 0.23], 8),
    tube(sock, [hock, [back - g * 0.42, -g * 1.78, g * 0.44], [back - g * 0.3, -g * 2.02, g * 0.5]], [g * 0.23, g * 0.2, g * 0.22], 7),
    turned(at(foxFoot(sock, g * 0.34, o.claw), back - g * 0.24, -g * 2.14, g * 0.62), 0, 0.35),
  );
  const body = group(
    // Haunch, loin, ribs and shoulder: thick, thin, thick, as a fox is under its coat.
    tube(rust, [[back, 0, -0.02], [-l * 0.2, -g * 0.02, 0], [l * 0.14, -g * 0.12, 0.01], [l * 0.46, 0, 0.03]], [g * 0.98, g * 0.82, g * 1.0, g * 0.96], 14),
    ball(rust, [l * 0.43, g * 0.06, g * 0.12], [g * 0.66, g * 1.0, g * 0.88]),
    tube(cream, [[-l * 0.32, -g * 0.52, g * 0.24], [l * 0.06, -g * 0.6, g * 0.32], [l * 0.42, -g * 0.36, g * 0.46]], [g * 0.5, g * 0.64, g * 0.74], 10),
    ball(cream, [l * 0.5 + 0.03, -g * 0.08, g * 0.46], [g * 0.82, g * 1.02, g * 0.74]),
    // The fur of its chest, in locks.
    ...[[-0.5, -1.12, 0.62], [0.0, -1.42, 0.8], [0.52, -1.16, 0.66]].map(([x, y, z]) =>
      lock(cream, [l * 0.5 + 0.03 + x * g * 0.7, -g * 0.4, g * 0.72], [l * 0.5 + 0.03 + x * g * 1.1, y * g, z * g + 0.02], g * 0.46, [0, 0, g * 0.16])),
    hind,
  );
  return {
    body,
    shoulder: new THREE.Vector3(l * 0.5 + 0.03, -0.02, 0.1),
    hip: new THREE.Vector3(back - g * 0.42, g * 0.16, -0.04),
    chest: new THREE.Vector3(l * 0.5 + 0.03, -g * 0.08, g * 1.2),
  };
}

/** A fox's brush: slight at its root, full past its middle, drawn out to a soft point. */
const foxBrush = (r: number, full = 0.56) => (t: number) => r * (0.36 + 0.64 * smooth(Math.min(1, t / full))) * (t > full ? Math.max(0.1, Math.cos(((t - full) / (1 - full)) * Math.PI * 0.5) ** 0.72) : 1);

/** Its colours down it, root to tip, in its long fur. */
function brushOf(stops: ReadonlyArray<readonly [number, number]>, long = 1.5) {
  return real(coatMaterial(mapped(std(0xffffff, 0, 0.8), along(stops))), { fur: { fine: true, long, hair: HAIR.tail } });
}

// ----------------------------------------------------------- its armour

/** A plate of foxfire in a gold setting, facing +Z, and raised lines of gold over it. */
function plate(outline: readonly V2[], thick: number, jewel: THREE.Material, metal: THREE.Material, o: { bend?: Bend; edge?: number; lines?: ReadonlyArray<readonly V2[]>; keep?: number; middle?: V2 } = {}) {
  const edge = o.edge ?? thick * 0.32;
  return group(
    mesh(cutStone(outline, thick, { bend: o.bend, middle: o.middle, cuts: [[o.keep ?? 0.8, 0.66], [0.4, 1]] }), jewel),
    mesh(rim(outline, edge, edge * 1.1, o.bend), metal),
    ...(o.lines ?? []).map(line => mesh(inlay(line, edge * 0.55, edge * 0.6, { bend: o.bend, lift: thick * 0.82, steps: 6 }), metal)),
  );
}
const both = (lines: ReadonlyArray<readonly V2[]>) => [...lines, ...lines.map(line => line.map(([x, y]) => [-x, y] as const))];

/** The crystal its tail ends in: foxfire grown out of a gold collar, two small ones at its foot. */
function tipFire(size: number, jewel: THREE.Material, metal: THREE.Material, seed = 0) {
  const small = (x: number, lean: number, k: number) => turned(at(mesh(growthCut(size * 0.42, size * 2 * k, seed + k, 5), jewel), x * size, size * 0.6, size * 0.3), 0.25, 0, lean);
  return group(
    at(collar(size * 0.98, size * 0.9, metal, 10), 0, -size * 0.12, 0),
    at(mesh(growthCut(size * 0.78, size * 4.4, seed), jewel), 0, size * 0.5, 0),
    small(0.55, -0.42, 1), small(-0.5, 0.5, 0.8),
  );
}

/** The plate over its brow, widow's-peaked, a stone at its middle; `wings` sweep back from it beside its ears. */
function browPlate(size: number, jewel: THREE.Material, metal: THREE.Material, heart: THREE.Material) {
  const outline = mirrored([[0, 0.135], [0.05, 0.1], [0.105, 0.125], [0.2, 0.1], [0.262, 0.03], [0.17, 0.018], [0.096, -0.018], [0.045, -0.066], [0, -0.13]].map(([x, y]) => [x * size, y * size] as const));
  const bend = { x: 0.4, y: 0.52 };
  return group(
    plate(outline, 0.034, jewel, metal, { bend, edge: 0.01, lines: both([[[0.052 * size, 0.0], [0.11 * size, 0.056 * size], [0.2 * size, 0.07 * size]]]) }),
    at(setGem(0.036, heart, metal, { stretch: 1.35, sides: 8 }), 0, 0.005, 0.036),
  );
}

// --------------------------------------------------------------- its life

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
        const swing = (Math.sin(f.c * 0.9 - i * 0.55) * 0.22 * (0.25 + f.awake) + f.joy * Math.sin(f.t * 12 - i * 0.7) * 0.45) * (parts.wag ?? 1);
        const bend = wags[i].to(one.bend - cold * 0.8 * (parts.wag ?? 1) + swing, f.dt);
        one.tail.pose(bend, one.wave + f.awake * 0.05 + f.joy * 0.08, f.t * (1 + f.awake * 1.4) + one.phase, 0.06, 1, (parts.curl ?? 0) - cold * 0.6 * (parts.wag ?? 1) + Math.sin(f.c * 0.47 + i) * 0.3 * f.awake * (parts.wag ?? 1));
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

/** A round lantern of ribbed paper hung from the origin by its cord: `r` is its radius. A flame is brushed on its front. */
function paperLantern(r: number, paper: THREE.Material, flame: THREE.Material, metal: THREE.Material, jewel: THREE.Material) {
  const top = -r * 0.62, h = r * 1.7, rows = 20;
  // Paper over hoops of bamboo: it draws in a little between each and the next.
  const profile = Array.from({ length: rows + 1 }, (_, i) => {
    const t = i / rows, round = Math.sin(Math.PI * (0.13 + t * 0.74)) ** 0.62;
    return new THREE.Vector2(r * round * (i % 2 ? 1 : 0.955), top - h * t);
  });
  const cord = mesh(shapes.cylinder(r * 0.03, r * 0.03, r * 0.5, 5), metal, 0, -r * 0.22, 0);
  cord.geometry.deleteAttribute("uv");
  // The same foxfire its later armour is cut from, only brushed on for now.
  const onPaper = (x: number, y: number): V3 => [x * r, top - h / 2 + y * r, Math.sqrt(Math.max(0.1, 1 - x * x - y * y * 0.7)) * r * 1.0];
  const tongues: ReadonlyArray<readonly [V2, V2, V2, number]> = [[[0.02, -0.4], [-0.1, -0.08], [0.06, 0.5], 0.2], [[-0.08, -0.38], [-0.3, -0.12], [-0.22, 0.22], 0.13], [[0.1, -0.38], [0.3, -0.14], [0.27, 0.14], 0.12]];
  const brushed = tongues.map(([from, by, to, wide]) =>
    stroke(flame, [onPaper(...from), onPaper(...by), onPaper(...to)], r * wide, 9));
  return group(
    mesh(new THREE.LatheGeometry(profile, 20), paper), cord, ...brushed,
    at(collar(r * 0.46, r * 0.2, metal, 12), 0, top - r * 0.06, 0),
    at(collar(r * 0.44, r * 0.18, metal, 12), 0, top - h - r * 0.12, 0),
    at(turned(mesh(growthCut(r * 0.14, r * 0.6, 5), jewel), Math.PI), 0, top - h - r * 0.1, 0),
  );
}

/* 燈火小狐 (made again, Chi, 2026-12-26: 這兩個太像了; it lay as the grown one lies): sitting up on its scarf, its own
   tail the lamp post: straight up behind it and hooked over, a paper lantern hung from the end, which it bats at. */
function buildKindleFox(): FormPiece {
  const band = wound(group(lying(clothBand(fox(FLANK_COLOURS[0], 1, HAIR.brush), 0.34, 0.1), FLANK), lining(FLANK_COLOURS[1])), 3200);
  const rust = fox(RUST), cream = fox(CREAM, 1.15), leg = fox(RUST, 0.7), sock = fox(SOCK, 0.45, HAIR.paw);
  const shell = foxfire(), metal = gold();
  // Sat on its haunches, half turned to its lantern.
  const body = group(
    tube(rust, [[0.02, 0.172, -0.06], [0.02, 0.28, -0.05], [0.01, 0.42, 0], [0, 0.53, 0.02]], [0.155, 0.142, 0.122, 0.1], 12),
    ball(cream, [0.005, 0.33, 0.066], [0.112, 0.155, 0.088]),
    ...[-1, 0, 1].map(i => lock(cream, [i * 0.045, 0.42, 0.09], [i * 0.07, 0.25 + Math.abs(i) * 0.03, 0.17 - Math.abs(i) * 0.02], 0.058, [0, 0, 0.026])),
    ...SIDES.flatMap(side => [
      ball(rust, [0.02 + side * 0.115, 0.142, 0.0], [0.092, 0.118, 0.14]),
      turned(at(foxFoot(sock, 0.07), 0.02 + side * 0.165, 0.035, 0.125), 0, side * 0.45),
    ]),
  );
  const planted = foreleg(0.235, 0.045, KIT_COAT);
  planted.position.set(0.05, 0.3, 0.1);
  planted.rotation.set(-0.16, 0, 0.02);
  // The other paw up at the lantern.
  const raised = group(tube(leg, [[0, 0, 0], [-0.075, -0.045, 0.045], [-0.135, 0.01, 0.085]], [0.062, 0.05, 0.042], 8), tube(sock, [[-0.135, 0.01, 0.085], [-0.17, 0.062, 0.1], [-0.195, 0.105, 0.108]], [0.042, 0.038, 0.042], 7), turned(at(foxFoot(sock, 0.058), -0.205, 0.135, 0.116), -1.15, 0, 0.45));
  raised.position.set(-0.075, 0.36, 0.07);
  const { look, mouth, face, brow } = foxHead({ scale: 0.52, at: [0.02, 0.6, 0.06], stage: 1, ears: 0.5, ruff: 0.7 });
  face.rotation.set(0.02, -0.16, 0.1);
  look.head.add(turned(at(setGem(0.04, shell, metal, { stretch: 1.55, sides: 6 }), 0, brow[1] + 0.012, brow[2] + 0.028), -0.78));
  const UP = [0, 0.1, 0.06] as const, DOWN = [0.04, -0.03, 0.12] as const;
  look.group.position.set(...UP);
  const kit = group(body, planted, raised, face);
  const one = addTail(kit, brushOf([[0, DEEP], [0.45, RUST], [0.68, RUST], [0.77, CREAM], [1, 0xfffdf8]]), 1.44, foxBrush(0.118, 0.6), [0.05, 0.17, -0.13], -0.12, HOOK.bend, 0, { segments: 26, around: 12, lean: -0.2 });
  one.root.rotation.y = 0.75;
  one.tail.pose(HOOK.bend, one.wave, 0, 0, 1, HOOK.curl);
  // It hangs plumb whatever the tail does.
  const paper = std(0xffe6b8, 0, 0.72, { emissive: 0xff9a30, emissiveIntensity: 0.42 });
  const lamp = paperLantern(0.135, paper, energy(0xe8501c, 0.95), metal, shell);
  const [tip] = tipsOf(kit, [one], () => lamp);
  tip.holder.rotation.z = 0;
  asLimb("hand", raised, { up: [0.75, 0, 0.1], root: "own" });
  asLimb("far", planted, { up: [-1.5, 0, 0], root: "own" });
  finerSkin(kit);
  kit.position.set(...SEAT);
  kit.scale.setScalar(KIT_SIZE);
  const front = group(kit);
  const parts: FoxParts = { look, mouth, face, up: UP, down: DOWN, tails: [one], curl: HOOK.curl, wag: 0.35, paws: [], body };
  withMore(foxSoul(parts, front, 11), piece => {
    const glow = new Glow(piece, lamp, 0xffb050, 0.62, [0, -0.2, 0.1]), lit = paper.emissiveIntensity, swing = new Spring(0, 0.9, 0.12);
    piece.whenStill(() => { paper.emissiveIntensity = lit; });
    let was = tip.rest.x;
    return f => {
      const batted = f.act(3, 6, 1.6), reach = batted >= 0 ? Math.sin(batted * Math.PI * 3) * hold(batted, 0.2) * f.awake : 0;
      piece.turn(raised, 0, 0, -reach * 0.28 + f.joy * Math.sin(f.t * 12) * 0.25);
      piece.turn(planted, f.joy * Math.sin(f.t * 12 + 2) * 0.12, 0, 0);
      followTips(piece, [tip]);
      const x = tip.holder.position.x, push = (x - was) * 9;
      was = x;
      piece.turn(tip.holder, 0, Math.sin(f.t * 0.5) * 0.25, Math.max(-0.7, Math.min(0.12, swing.to(-push - reach * 0.32 + Math.sin(f.t * 1.3) * 0.05, f.dt))));
      paper.emissiveIntensity = lit * (0.92 + Math.sin(f.t * 2.3) * 0.06 + Math.sin(f.t * 7.1) * 0.03 + f.joy * 0.5 + f.night * 0.5);
      glow.set(0.5 + f.joy * 0.5 + f.night * 0.5, 1 + Math.sin(f.t * 2.3) * 0.05);
    };
  });
  return { band, front, alive: true };
}
/** How its tail is held: up, then over at the end. */
const HOOK = { bend: -0.35, curl: -2.5 };
const SEAT: V3 = [0.0, -0.66, 0.22], KIT_SIZE = 1.26;

// ------------------------------------------------------------- 2 成年

/* 晶甲狐: twice the size, lying along the top of her ring, armoured in crystal. */
function buildCrystalFox(): FormPiece {
  const shell = foxfire(), metal = gold();
  // What grows out of it is paler than its coat, white-gold at the points: as amber as its armour it was lost on it (Chi, 2026-12-26).
  const grown = stone(0xffd484, 0xe87808, { lit: 1.2 });
  const heart = stone(0xffc04a, 0xd23c00, { lit: 1.6 });
  const light = energy(FIRE, 1.8);
  const g = 0.19;
  const { body, shoulder, hip, chest } = lyingBody({ length: 0.8, girth: g, claw: shell });
  body.position.y = g;
  const lift = (v: THREE.Vector3) => [v.x, v.y + g, v.z] as const;
  const [sx, sy, sz] = lift(shoulder);
  const { look, mouth, face, brow } = foxHead({ scale: 0.76, at: [sx + 0.06, sy + 0.38, sz + 0.08], stage: 2, ears: 0.55, ruff: 0.95, light });
  look.head.add(turned(at(browPlate(1, shell, metal, heart), 0, brow[1] + 0.03, brow[2] + 0.03), -0.8));
  // Its crest: crystal grown up between its ears, swept back.
  look.head.add(...[[0, 0.5, 0.068], [-0.085, 0.33, 0.05], [0.085, 0.33, 0.05]].map(([x, h, r], i) => turned(at(mesh(growthCut(r, h, i), grown), x, 0.4 - Math.abs(x) * 0.3, 0.06), -0.5, 0, -x * 4)));
  const UP = [0, 0.1, 0.18] as const, DOWN = [0.05, -0.08, 0.24] as const;
  look.group.position.set(...UP);
  const neck = tube(fox(RUST), [[sx - 0.06, sy - 0.02, sz - 0.04], [sx + 0.02, sy + 0.2, sz + 0.02], [sx + 0.05, sy + 0.36, sz + 0.1]], [0.17, 0.145, 0.135], 8);
  const throat = tube(fox(CREAM, 1.15), [[sx + 0.04, sy, sz + 0.12], [sx + 0.07, sy + 0.24, sz + 0.14]], [0.13, 0.11], 6);
  // Crystal down its spine, tallest at its shoulders, each out of a gold root, a small one by it.
  const spine = [0.3, 0.13, -0.04, -0.2, -0.35].flatMap((x, i) => {
    const r = 0.064 - i * 0.005, h = 0.56 - i * 0.07, y = g * (i > 0 && i < 3 ? 1.78 : 1.86);
    const lean = 0.32 + i * 0.03;
    return [
      turned(at(group(at(collar(r * 1.12, r * 0.95, metal, 8), 0, -r * 0.3, 0), mesh(growthCut(r, h, i + 3), grown)), x, y, 0.005), 0.08, 0, lean),
      turned(at(mesh(growthCut(r * 0.62, h * 0.52, i + 9, 5), grown), x - r * 1.1, y - 0.01, r * 0.9), 0.4, 0, lean + 0.25),
    ];
  });
  // Flames of light along its flank.
  const flank = (x: number, y: number, long: number): V3[] => [0, 0.5, 1].map(t => {
    const px = x - t * long, py = y + Math.sin(t * Math.PI) * 0.035 + t * 0.03;
    return [px, g + py, Math.sqrt(Math.max(0.2, 1 - (py / g) ** 2)) * g * 0.94 + 0.022] as V3;
  });
  const marks = [flank(0.2, 0.02, 0.17), flank(0.14, -0.055, 0.2), flank(-0.1, 0.03, 0.15), flank(-0.15, -0.045, 0.14)].map(line => stroke(light, line, 0.0105));
  // A plate over its shoulder, another lapped behind it, and the core at its chest in a setting of three.
  const leaf: V2[] = [[0, 0.15], [0.07, 0.1], [0.1, 0.01], [0.075, -0.08], [0, -0.16], [-0.075, -0.08], [-0.1, 0.01], [-0.07, 0.1]];
  const shoulderPlates = [0, 1].map(i => turned(at(plate(leaf.map(([x, y]) => [x * (1 - i * 0.16), y * (1 - i * 0.12)] as const), 0.03, shell, metal, {
    bend: { x: 0.16, y: 0.2 }, edge: 0.0085, lines: i ? [] : both([[[0.018, -0.1], [0.045, -0.01], [0.02, 0.09]]]),
  }), 0.31 - i * 0.135, g * 1.28, g * (1.02 - i * 0.04)), -0.42, 0, 0.22 + i * 0.1));
  const [cx, cy, cz] = lift(chest);
  const petal = (tilt: number, k: number) => turned(plate([[0, 0.1], [0.04, 0.05], [0.036, -0.02], [0, -0.07], [-0.036, -0.02], [-0.04, 0.05]].map(([x, y]) => [x * k, (y + 0.085) * k] as const), 0.02, shell, metal, { bend: { x: 0.12, y: 0.3 }, edge: 0.0062 }), 0, 0, tilt);
  const core = at(group(petal(1.15, 0.9), petal(-1.15, 0.9), petal(Math.PI, 1.15), at(setGem(0.052, heart, metal, { sides: 10, claws: 5 }), 0, 0, 0.02)), cx + 0.02, cy - 0.03, cz + 0.03);
  const front = group(body, neck, throat, face, ...spine, ...marks, ...shoulderPlates, core);
  // Its front paws over the front of her ring, in crystal claws, a gold band at each wrist.
  const paws = [sx + 0.1, sx - 0.12].map(x => {
    const leg = foreleg(0.33, 0.062, KIT_COAT, shell);
    leg.add(at(collar(0.062, 0.036, metal, 10), 0, -0.255, 0.003));
    leg.position.set(x, g * 0.75, g * 0.85);
    leg.rotation.x = -1.02;
    return leg;
  });
  front.add(...paws);
  // Two tails trailing down her ring, each ending in crystal.
  const material = brushOf([[0, DEEP], [0.45, RUST], [0.64, RUST], [0.73, CREAM], [1, 0xffffff]]);
  const [hx, hy, hz] = lift(hip);
  const tails = [
    addTail(front, material, 1.12, foxBrush(0.155), [hx, hy + 0.02, hz], 1.35, 0.55, 0, { lean: -0.15 }),
    addTail(front, material, 1.0, foxBrush(0.142), [hx, hy - 0.04, hz - 0.08], 1.7, 0.75, 1.4, { lean: -0.35 }),
  ];
  const tips = tipsOf(front, tails, () => tipFire(0.082, grown, metal, 2));
  asArms(paws[0], paws[1], [-1.3, 0, 0]);
  finerSkin(front);
  const parts: FoxParts = { look, mouth, face, up: UP, down: DOWN, tails, paws, body };
  withMore(foxSoul(parts, front, 13), piece => {
    parts.lights = [{ glow: new Glow(piece, front, 0xffb050, 0.32, [cx + 0.02, cy - 0.03, cz + 0.07]), base: 0.6 }];
    const glows = tips.map(tip => new Glow(piece, front, 0xffa850, 0.36, [tip.rest.x, tip.rest.y, tip.rest.z]));
    return f => {
      followTips(piece, tips);
      tips.forEach((tip, i) => {
        glows[i].sprite.position.copy(tip.holder.position);
        glows[i].set(0.38 + f.joy * 0.5 + f.night * 0.5, 1 + Math.sin(f.t * 2.6 + i) * 0.07);
      });
    };
  });
  front.scale.setScalar(1.19);
  return { band: group(), front, alive: true, at: onRing(front, 122) };
}

// ------------------------------------------------------------- 3 完全體

/** A lens across both its eyes, swept up to a point at each temple, notched for its nose: thin enough to see the eyes through. */
function visorLens(r: number): { lens: THREE.BufferGeometry; line: V3[] } {
  const n = 18, top: V3[] = [], low: V3[] = [];
  for (let i = 0; i <= n; i += 1) {
    const u = (i / n) * 2 - 1, a = u * 1.08, end = Math.abs(u);
    const z = Math.cos(a) * r, x = Math.sin(a) * r * 0.94;
    const rise = end ** 2 * 0.085;
    top.push([x, 0.135 + rise + (1 - end) * 0.012, z]);
    low.push([x, Math.min(0.13 + rise, (end < 0.22 ? 0.105 - (end / 0.22) ** 1.5 * 0.105 : 0) - 0.022 + (end > 0.62 ? ((end - 0.62) / 0.38) ** 1.4 * 0.2 : 0)), z]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...top, ...low].flat(), 3));
  g.setIndex(Array.from({ length: n }, (_, i) => [i, n + 1 + i, i + 1, i + 1, n + 1 + i, n + 2 + i]).flat());
  g.computeVertexNormals();
  return { lens: g, line: [...top, ...[...low].reverse()] };
}

/* 狐火武者: up on two legs beside her, a visor of light, a crystal sword and a shield. */
function buildFoxfireWarrior(): FormPiece {
  const shell = foxfire(), metal = gold();
  const heart = stone(0xffc04a, 0xd23c00, { lit: 1.6 });
  const light = energy(FIRE, 1.8);
  const rust = fox(RUST, 0.85), cream = fox(CREAM, 1.2), sock = fox(SOCK, 0.4, HAIR.paw), leg = fox(RUST, 0.6);
  const grip = std(0x2a1712, 0.1, 0.6);

  // Legs: a fox's, up on its toes, the hock back, with shaped greaves and a stone at each knee.
  const shin: V2[] = [[0, 0.105], [0.045, 0.07], [0.05, 0], [0.032, -0.075], [0, -0.115], [-0.032, -0.075], [-0.05, 0], [-0.045, 0.07]];
  const legs = group(...SIDES.flatMap(side => {
    const cut: V3 = [side * 0.165, 0.33, 0.035];
    return [
      tube(leg, [[side * 0.09, 0.78, 0], [side * 0.142, 0.63, 0.045], [side * 0.162, 0.47, 0.1], cut], [0.115, 0.128, 0.088, 0.06], 12),
      tube(sock, [cut, [side * 0.165, 0.205, -0.055], [side * 0.165, 0.115, -0.015], [side * 0.165, 0.07, 0.03]], [0.06, 0.044, 0.043, 0.05], 10),
      at(foxFoot(sock, 0.082, shell), side * 0.168, 0.046, 0.062),
      turned(at(plate(shin, 0.022, shell, metal, { bend: { x: 0.07 }, edge: 0.0068, lines: [[[0, 0.05], [0, -0.08]]] }), side * 0.166, 0.315, 0.104), 0.62, 0, 0),
      turned(at(setGem(0.025, heart, metal, { sides: 6 }), side * 0.164, 0.475, 0.196), -0.12),
      at(collar(0.052, 0.03, metal, 10), side * 0.165, 0.12, -0.012),
    ];
  }));

  // Its body: slight at the waist, deep in the chest, its ruff lying over the top of its armour.
  const torso = group(
    tube(rust, [[0, 0.7, -0.01], [0, 0.88, 0], [0, 1.06, 0], [0, 1.2, 0]], [0.168, 0.142, 0.205, 0.17], 12),
    ball(rust, [0, 0.755, -0.015], [0.195, 0.135, 0.165]),
    ball(rust, [0, 1.09, -0.005], [0.255, 0.195, 0.19]),
    ...SIDES.map(side => ball(rust, [side * 0.235, 1.165, 0], [0.105, 0.1, 0.105])),
    ball(cream, [0, 0.98, 0.085], [0.165, 0.21, 0.115]),
    ball(cream, [0, 0.79, 0.07], [0.12, 0.13, 0.1]),
    tube(cream, [[0, 1.18, 0.03], [0, 1.36, 0.035], [0, 1.5, 0.06]], [0.16, 0.13, 0.13], 8),
    ...[-2, -1, 0, 1, 2].map(i => lock(cream, [i * 0.062, 1.27, 0.1 - Math.abs(i) * 0.016], [i * 0.094, 1.11 + Math.abs(i) * 0.03, 0.235 - Math.abs(i) * 0.034], 0.07, [i * 0.012, 0.01, 0.045])),
    ...SIDES.map(side => lock(rust, [side * 0.12, 1.29, -0.02], [side * 0.26, 1.2, -0.03], 0.08, [side * 0.02, 0.03, 0])),
  );
  // The breastplate: foxfire in gold, its lines nine tails rising from the core.
  const breast = mirrored([[0, 0.075], [0.06, 0.12], [0.135, 0.15], [0.19, 0.085], [0.178, -0.02], [0.115, -0.105], [0.05, -0.145], [0, -0.185]]);
  const tailsOver = both([[[0.04, 0.035], [0.1, 0.06], [0.145, 0.115]], [[0.045, 0.01], [0.115, 0.015], [0.165, 0.06]], [[0.042, -0.02], [0.1, -0.035], [0.155, -0.005]], [[0.03, -0.045], [0.072, -0.08], [0.112, -0.075]]]);
  const armour = [
    at(plate(breast, 0.045, shell, metal, { bend: { x: 0.21, y: 0.45 }, edge: 0.0115, lines: tailsOver, middle: [0, -0.005] }), 0, 1.0, 0.222),
    at(setGem(0.044, heart, metal, { sides: 10, claws: 5 }), 0, 0.992, 0.266),
    // Two lames under it, and a leaf over each hip.
    ...[0, 1].map(i => at(plate(mirrored([[0, 0.02], [0.07, 0.034], [0.118 - i * 0.012, 0.018], [0.1 - i * 0.012, -0.022], [0, -0.05]]), 0.018, shell, metal, { bend: { x: 0.13, y: 0.4 }, edge: 0.0062 }), 0, 0.815 - i * 0.062, 0.178 - i * 0.008)),
    ...SIDES.map(side => turned(at(plate([[0, 0.085], [0.052, 0.05], [0.058, -0.025], [0.028, -0.1], [0, -0.135], [-0.028, -0.1], [-0.058, -0.025], [-0.052, 0.05]], 0.022, shell, metal, { bend: { x: 0.1, y: 0.3 }, edge: 0.0068, lines: [[[0, 0.05], [0.012, -0.02], [0, -0.095]]] }), side * 0.236, 0.69, 0.128), -0.1, side * 0.95, side * 0.06)),
  ];
  const body = group(torso, ...armour);
  // Arms in socks, a vambrace on each; a pauldron of two leaves over each shoulder, a flame of crystal rising from it.
  const guardLeaf: V2[] = [[0, 0.1], [0.07, 0.078], [0.104, 0.01], [0.072, -0.068], [0, -0.112], [-0.072, -0.068], [-0.104, 0.01], [-0.07, 0.078]];
  const arms = SIDES.map(side => {
    const cut: V3 = [0, -0.255, 0.008];
    const pauldron = turned(group(
      plate(guardLeaf.map(([x, y]) => [x * 0.86, y * 0.86 - 0.075] as const), 0.024, shell, metal, { bend: { x: 0.09, y: 0.12 }, edge: 0.0072 }),
      at(plate(guardLeaf, 0.03, shell, metal, { bend: { x: 0.1, y: 0.12 }, edge: 0.0082, lines: both([[[0.02, -0.07], [0.05, -0.01], [0.024, 0.055]]]) }), 0, 0, 0.026),
      turned(at(mesh(growthCut(0.026, 0.19, side + 2), shell), 0, 0.06, 0.02), -0.28),
      turned(at(mesh(growthCut(0.018, 0.11, side + 5, 5), shell), 0.034, 0.05, 0.022), -0.2, 0, -0.45),
    ), 0.16, side * 0.95, 0);
    pauldron.position.set(side * 0.052, 0.0, 0.058);
    const arm = group(
      tube(leg, [[-side * 0.09, 0.02, 0], [0, -0.03, 0], [0, -0.14, 0.004], cut], [0.072, 0.08, 0.066, 0.05], 10),
      tube(sock, [cut, [0, -0.325, 0.045], [0, -0.405, 0.108]], [0.05, 0.053, 0.04], 7),
      turned(at(foxFoot(sock, 0.062, shell), 0, -0.452, 0.142), 0.62),
      turned(at(plate([[0, 0.085], [0.04, 0.05], [0.044, -0.01], [0.026, -0.065], [0, -0.09], [-0.026, -0.065], [-0.044, -0.01], [-0.04, 0.05]], 0.018, shell, metal, { bend: { x: 0.06 }, edge: 0.006, lines: [[[0, 0.045], [0, -0.06]]] }), 0, -0.325, 0.106), -0.72),
      pauldron,
    );
    arm.position.set(side * 0.31, 1.165, 0.01);
    arm.rotation.z = side * 0.16;
    return arm;
  });
  // In its right hand a crystal sword, held up and out; on its left arm a shield, nine tails of gold fanned over it.
  const [swordArm, shieldArm] = arms;
  const guardWing = (side: number) => mesh(inlay([[side * 0.012, 0], [side * 0.07, -0.012], [side * 0.115, 0.034]], 0.014, 0.016, { steps: 7 }), metal);
  const sword = group(
    at(mesh(bladeCut(0.84, [[0, 0.034], [0.05, 0.046], [0.4, 0.037], [0.66, 0.047], [0.86, 0.028]], 0.0135), shell), 0, 0.03, 0),
    ...[1, -1].map(z => at(mesh(bladeCut(0.6, [[0, 0.004], [0.7, 0.003]], 0.003), light), 0, 0.06, z * 0.0075)),
    ...SIDES.map(guardWing), ...SIDES.map(side => turned(guardWing(side), 0, Math.PI)),
    at(setGem(0.021, heart, metal, { sides: 6 }), 0, 0.006, 0.014),
    mesh(new THREE.LatheGeometry([[0.0001, -0.162], [0.016, -0.158], [0.0135, -0.145], [0.0165, -0.13], [0.0135, -0.115], [0.0165, -0.1], [0.0135, -0.085], [0.0165, -0.07], [0.0135, -0.055], [0.0165, -0.04], [0.013, -0.02], [0.017, 0.01]].map(([r, y]) => new THREE.Vector2(r, y)), 8), grip),
    turned(at(mesh(brilliantCut(0.019, 6), heart), 0, -0.17, 0), Math.PI / 2),
  );
  sword.position.set(0, -0.46, 0.16);
  sword.rotation.set(0.5, 0, 0.35);
  swordArm.add(sword);
  const field = mirrored([[0, 0.235], [0.085, 0.215], [0.178, 0.165], [0.212, 0.05], [0.178, -0.085], [0.1, -0.205], [0, -0.3]]);
  const fan = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8 - 0.5) * 3.5, s = Math.sin(a), c = Math.cos(a), long = 0.118 + Math.cos(a * 0.8) * 0.03;
    return [[s * 0.05, c * 0.05], [s * long * 0.66 + c * 0.013 * Math.sign(s || 1), c * long * 0.66], [s * long * 1.06, c * long * 1.1]] as V2[];
  });
  const shield = group(
    plate(field, 0.042, shell, metal, { bend: { x: 0.42, y: 0.6 }, edge: 0.0145, lines: fan, middle: [0, 0], keep: 0.84 }),
    at(setGem(0.046, heart, metal, { sides: 10, claws: 5 }), 0, 0, 0.038),
    ...field.filter((_, i) => i % 3 === 1).map(([x, y]) => { const stud = mesh(shapes.octahedron(0.0135, 0), metal, x * 0.92, y * 0.92, 0.02 - (x * x) / 0.84 - (y * y) / 1.2); stud.geometry.deleteAttribute("uv"); return stud; }),
  );
  shield.position.set(0.05, -0.33, 0.2);
  shield.rotation.set(0, 0.35, -0.04);
  shieldArm.add(shield);
  // Its head: a brow of crystal with gold wings swept back by its ears, and a lens of light across its eyes.
  const { look, mouth, face, brow } = foxHead({ scale: 0.78, at: [0, 1.62, 0.06], stage: 3, ears: 0.58, ruff: 1.05, light });
  const { lens, line } = visorLens(0.49);
  const glass = phys(0xffd9a0, { roughness: 0.04, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, emissive: FIRE, emissiveIntensity: 0.1, envMapIntensity: 1.5 });
  const frame = new THREE.CatmullRomCurve3(line.map(p => new THREE.Vector3(...p)), true, "centripetal");
  const edge = new THREE.TubeGeometry(frame, 48, 0.0055, 3, true);
  edge.deleteAttribute("uv");
  look.head.add(at(group(mesh(lens, glass), mesh(edge, metal)), 0, -0.004, 0.035));
  look.head.add(turned(at(browPlate(1.04, shell, metal, heart), 0, brow[1] + 0.035, brow[2] + 0.026), -0.8));
  for (const side of SIDES) look.head.add(...[0, 1].map(i => turned(at(mesh(featherCut(0.27 - i * 0.07, 0.085 - i * 0.015, 0.012), i ? shell : metal), side * (0.3 + i * 0.012), 0.27 - i * 0.055, 0.2 - i * 0.02), 0.1, side > 0 ? -1.12 : Math.PI + 1.12, side * 0.34)));
  look.head.add(...[[0, 0.36, 0.05], [-0.062, 0.23, 0.036], [0.062, 0.23, 0.036]].map(([x, h, r], i) => turned(at(mesh(growthCut(r, h, i + 1), shell), x, 0.405 - Math.abs(x) * 0.3, 0.04), -0.52, 0, -x * 4)));
  const UP = [0, 0.06, 0.04] as const, DOWN = [0, -0.04, 0.12] as const;
  look.group.position.set(...UP);
  // Foxfire thrusters on its back: three feathers of crystal a side, out of a gold root.
  const fins = SIDES.map(side => {
    const fin = group(
      ...[0, 1, 2].map(i => turned(at(mesh(featherCut(0.42 - i * 0.07, 0.1 - i * 0.012, 0.012), shell), 0, -i * 0.035, i * 0.008), 0, 0, 1.06 - i * 0.36)),
      turned(at(collar(0.036, 0.05, metal, 8), -0.01, -0.02, 0), 0, 0, -1.1),
    );
    if (side < 0) fin.rotation.y = Math.PI;
    fin.position.set(side * 0.11, 1.15, -0.17);
    fin.rotation.x = side < 0 ? 0.3 : -0.3;
    return fin;
  });
  const front = group(legs, body, ...arms, face, ...fins);
  // Three tails rising behind it, tipped with crystal.
  const material = brushOf([[0, DEEP], [0.42, RUST], [0.6, RUST], [0.7, CREAM], [1, 0xffffff]]);
  const tails = [0.72, 0, -0.72].map((turn, i) => addTail(front, material, 1.02, foxBrush(0.14), [turn * 0.05, 0.68, -0.15], turn, turn * 0.75, i * 1.1, { lean: -0.7 }));
  const tips = tipsOf(front, tails, () => tipFire(0.044, shell, metal, 4));
  asArms(shieldArm, swordArm);
  finerSkin(front);
  const parts: FoxParts = { look, mouth, face, up: UP, down: DOWN, tails, paws: [], body };
  withMore(foxSoul(parts, front, 17), piece => {
    parts.lights = [{ glow: new Glow(piece, front, 0xffb050, 0.32, [0, 0.992, 0.31]), base: 0.6 }];
    const jets = fins.map((_, i) => new Glow(piece, front, 0xff9a40, 0.4, [i ? 0.2 : -0.2, 1.05, -0.3]));
    const tipGlows = tips.map(tip => new Glow(piece, front, 0xffa850, 0.3, [tip.rest.x, tip.rest.y, tip.rest.z]));
    return f => {
      followTips(piece, tips);
      tips.forEach((tip, i) => { tipGlows[i].sprite.position.copy(tip.holder.position); tipGlows[i].set(0.36 + f.joy * 0.4 + f.night * 0.5, 1); });
      // On guard: the sword sways a little; with joy it is raised; greeting the reader, a salute.
      const hi = greeting(f.greet);
      piece.turn(swordArm, Math.sin(f.c * 0.8) * 0.05 - f.joy * 0.4 + hi * SALUTE.arm[0], 0, Math.sin(f.c * 0.6) * 0.04 - f.joy * 0.25 + hi * SALUTE.arm[1]);
      piece.turn(shieldArm, Math.sin(f.c * 0.7 + 1) * 0.04 + hi * SALUTE.shield[0], 0, hi * SALUTE.shield[1]);
      piece.turn(sword, Math.sin(f.t * 1.1) * 0.03 + hi * SALUTE.weapon[0], 0, hi * SALUTE.weapon[1]);
      jets.forEach((jet, i) => jet.set((0.2 + f.awake * 0.2 + f.joy * 0.6 + f.night * 0.35 + hi * 0.8) * (0.85 + Math.sin(f.t * 17 + i) * 0.15), 1 + f.joy * 0.4 + hi * 0.5));
    };
  });
  front.scale.setScalar(1.6);
  return { band: group(), front, alive: true, at: besideAt(front) };
}

// ------------------------------------------------------------- 4 究極體

/** One wing of crystal feathers on a gold arm, spreading along +X from its root: long ones at its edge, short ones lapped over them. */
function crystalWing(span: number, glass: THREE.Material, metal: THREE.Material) {
  return group(
    ...Array.from({ length: 6 }, (_, i) => turned(at(mesh(featherCut(span * (0.98 - i * 0.1), span * 0.135, span * 0.016), glass), span * (0.16 - i * 0.024), span * (0.13 - i * 0.026), -i * 0.004), 0, 0, 0.78 - i * 0.27)),
    ...Array.from({ length: 3 }, (_, i) => turned(at(mesh(featherCut(span * (0.46 - i * 0.06), span * 0.12, span * 0.018), glass), span * (0.1 - i * 0.02), span * (0.11 - i * 0.03), span * 0.03), 0, 0, 0.66 - i * 0.34)),
    mesh(inlay([[-span * 0.04, -span * 0.02], [span * 0.1, span * 0.12], [span * 0.34, span * 0.36]], span * 0.026, span * 0.03, { steps: 8, lift: span * 0.03 }), metal),
  );
}

/* 九尾天狐: a guardian rising behind her, white, crowned, winged, nine tails round her. */
function buildSkyFox(): FormPiece {
  const sky: FoxCoat = { fur: 0xf2d6a2, pale: 0xfff6e4, sock: 0xd48a2c };
  const shell = stone(0xff9418, 0x8a2000, { lit: 1 }), metal = gold(0xe6b050);
  const heart = stone(0xffc856, 0xd84400, { lit: 1.6 });
  const light = energy(FIRE, 1.9);
  const coat = fox(sky.fur), bib = fox(sky.pale, 1.5, HAIR.mane), limb = fox(sky.fur, 0.65), sock = fox(sky.sock, 0.45, HAIR.paw);
  // Sitting upright behind her, as a guardian does: forelegs straight, haunches folded at its sides, its neck carried high.
  const neck: V3 = [-0.14, 1.165, 0.34];
  const flesh = [
    ball(coat, [0, 0.08, 0.04], [0.37, 0.5, 0.39]),
    tube(coat, [[0.05, -0.74, -0.24], [0.045, -0.4, -0.2], [0.01, 0.0, -0.02], [0, 0.3, 0.02]], [0.42, 0.37, 0.36, 0.34], 12),
    tube(coat, [[0, 0.28, 0], [-0.04, 0.62, 0.02], [-0.1, 0.92, 0.12], [-0.135, 1.14, 0.26]], [0.31, 0.235, 0.19, 0.18], 12),
    tube(bib, [[-0.01, 0.34, 0.2], [-0.05, 0.7, 0.18], [-0.11, 1.0, 0.26]], [0.23, 0.165, 0.14], 10),
    ball(bib, [0, 0.17, 0.26], [0.27, 0.38, 0.22]),
    // Its ruff falls down its chest in three rows of locks.
    ...[-2, -1, 0, 1, 2].map(i => lock(bib, [-0.06 + i * 0.075, 0.72 - Math.abs(i) * 0.03, 0.24 - Math.abs(i) * 0.04], [-0.05 + i * 0.135, 0.46 - Math.abs(i) * 0.01, 0.43 - Math.abs(i) * 0.075], 0.1, [i * 0.02, 0.02, 0.06])),
    ...[-1.5, -0.5, 0.5, 1.5].map(i => lock(bib, [i * 0.12, 0.42, 0.34 - Math.abs(i) * 0.03], [i * 0.15, 0.12 + Math.abs(i) * 0.03, 0.53 - Math.abs(i) * 0.07], 0.12, [i * 0.02, 0.02, 0.07])),
    ...[-1, 0, 1].map(i => lock(bib, [i * 0.12, 0.08, 0.38], [i * 0.11, -0.28 + Math.abs(i) * 0.07, 0.47 - Math.abs(i) * 0.03], 0.13, [0, 0, 0.07])),
    ...SIDES.flatMap(side => {
      const cut: V3 = [side * 0.188, -0.56, 0.325], heel: V3 = [side * 0.43 + 0.04, -0.97, 0.06];
      return [
        ball(coat, [side * 0.25, 0.08, 0.13], [0.19, 0.32, 0.24]),
        ...asLimb(side > 0 ? "hand" : "far", [
          tube(limb, [[side * 0.22, 0.08, 0.2], [side * 0.205, -0.2, 0.28], cut], [0.17, 0.125, 0.084], 10),
          tube(sock, [cut, [side * 0.182, -0.78, 0.335], [side * 0.182, -0.95, 0.35]], [0.084, 0.07, 0.08], 8),
          at(foxFoot(sock, 0.13, shell), side * 0.184, -0.99, 0.41),
        ], { up: [-2.1, 0, side * 0.5], bend: [0.6, 0, 0] }),
        ball(coat, [side * 0.36 + 0.04, -0.62, -0.06], [0.22, 0.37, 0.39]),
        tube(sock, [heel, [side * 0.475 + 0.04, -1.0, 0.22], [side * 0.495 + 0.04, -1.0, 0.32]], [0.1, 0.085, 0.085], 8),
        turned(at(foxFoot(sock, 0.114, shell), side * 0.51 + 0.04, -1.0, 0.36), 0, side * 0.22),
      ];
    }),
  ];
  // A collar of five leaves lying on its ruff, the core at their middle.
  const leafOf = (k: number): V2[] => [[0, 0.055], [0.05, 0.045], [0.062, -0.01], [0.04, -0.085], [0, -0.13], [-0.04, -0.085], [-0.062, -0.01], [-0.05, 0.045]].map(([x, y]) => [x * k, y * k] as const);
  const necklace = [-2, -1, 0, 1, 2].map(i => {
    const a = i * 0.44, k = [1.5, 1.18, 0.92][Math.abs(i)];
    return turned(at(plate(leafOf(k), 0.034 * k, shell, metal, { bend: { x: 0.24, y: 0.4 }, edge: 0.0092, lines: i ? [[[0, 0.02 * k], [0, -0.085 * k]]] : both([[[0.022, -0.13], [0.05, -0.06], [0.046, 0.03]]]) }), Math.sin(a) * 0.34, 0.32 - Math.cos(a) * 0.2 - (i ? 0 : 0.015), 0.585 - Math.abs(i) * 0.062), 0.06, i * 0.3, i * 0.34);
  });
  const core = at(setGem(0.072, heart, metal, { sides: 12, claws: 6, stretch: 1.12 }), 0, 0.125, 0.645);
  // Over each shoulder two leaves, a flame of crystal behind them; a gold band set with a stone at each wrist.
  const guardLeaf: V2[] = [[0, 0.2], [0.12, 0.14], [0.165, 0.0], [0.11, -0.13], [0, -0.21], [-0.11, -0.13], [-0.165, 0.0], [-0.12, 0.14]];
  const shoulders = SIDES.map(side => at(turned(group(
    at(plate(guardLeaf.map(([x, y]) => [x * 0.82, y * 0.82 - 0.13] as const), 0.036, shell, metal, { bend: { x: 0.16, y: 0.26 }, edge: 0.0105 }), 0, 0, -0.012),
    at(plate(guardLeaf, 0.046, shell, metal, { bend: { x: 0.17, y: 0.26 }, edge: 0.0125, lines: both([[[0.03, -0.14], [0.085, -0.03], [0.04, 0.12]], [[0.02, -0.06], [0.045, 0.0], [0.016, 0.06]]]) }), 0, 0, 0.03),
    ...[[0, 0.36, 0.044, 0], [0.066, 0.24, 0.032, -0.36], [-0.066, 0.24, 0.032, 0.36]].map(([x, h, r, lean], i) => turned(at(mesh(growthCut(r, h, i + side + 4), shell), x, 0.12 - Math.abs(x) * 0.4, 0.004), -0.2, 0, lean)),
  ), -0.12, side * 1.0, side * 0.06), side * 0.375, 0.25, 0.2));
  const bands = SIDES.flatMap(side => [at(collar(0.084, 0.05, metal, 12), side * 0.182, -0.84, 0.34), at(setGem(0.026, heart, metal, { sides: 6 }), side * 0.182, -0.812, 0.424)]);
  rides("far", bands.slice(0, 2));
  rides("hand", bands.slice(2));
  const body = group(...flesh, ...necklace, core, ...shoulders, ...bands);
  // Its head over her ring: a circlet and five spires of crystal, its markings lines of light.
  const { look, mouth, face, brow } = foxHead({ scale: 0.84, at: neck, stage: 4, ears: 0.64, ruff: 1.2, coat: sky, tips: 0xc9772a, light });
  const crown = group(...[-2, -1, 0, 1, 2].map(i => turned(at(group(at(collar(0.034, 0.03, metal, 8), 0, -0.012, 0), mesh(growthCut(0.034 - Math.abs(i) * 0.003, 0.36 - Math.abs(i) * 0.085, i + 6), shell)), i * 0.066, 0.425 - i * i * 0.011, 0.1 - Math.abs(i) * 0.008), -0.14, 0, -i * 0.15)));
  look.head.add(crown, turned(at(browPlate(1.02, shell, metal, heart), 0, brow[1] + 0.03, brow[2] + 0.028), -0.8));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  look.group.position.set(...UP);
  // Four wings of crystal from its shoulders, an upper and a lower each side.
  const wingGlass = stone(0xffa02c, 0xa83000, { lit: 0.95, scale: 0.14 });
  const wings = SIDES.flatMap(side => [0, 1].map(row => {
    const spread = crystalWing(1.06 - row * 0.2, wingGlass, metal);
    spread.rotation.z = row ? -0.5 : 0.1;
    const wing = group(side < 0 ? turned(group(spread), 0, Math.PI) : group(spread));
    wing.position.set(side * 0.28, 0.46 - row * 0.16, -0.2 - row * 0.06);
    return wing;
  }));
  const front = group(body, face, ...wings);
  // Nine tails fanned out behind it like the rays of a halo, each bowed its own way and ending in a blade of crystal.
  const material = brushOf([[0, 0xd48a2c], [0.22, 0xf2d6a2], [0.62, 0xfff2dc], [0.84, 0xffe2a8], [1, 0xf2a238]], 1.7);
  const tails = Array.from({ length: 9 }, (_, i) => {
    const u = i / 8, out = u - 0.5;
    return addTail(front, material, 1.42 + Math.cos(out * Math.PI) * 0.34, foxBrush(0.135, 0.6), [0.08 - out * 0.16, -0.6 + Math.cos(out * Math.PI) * 0.06, -0.42 - Math.abs(out) * 0.06 - (i % 2) * 0.07], 1.42 - u * 2.84, -out * 1.15, i * 0.7, { lean: -0.12, wave: 0.07, segments: 15, around: 7 });
  });
  const tips = tipsOf(front, tails, () => group(
    at(collar(0.034, 0.05, metal, 8), 0, -0.02, 0),
    at(mesh(bladeCut(0.34, [[0, 0.02], [0.2, 0.052], [0.55, 0.04], [0.82, 0.018]], 0.017), shell), 0, 0.02, 0),
  ));
  asWings(wings);
  finerSkin(front);
  const flame = std(0xfff8ea, 0, 0.25, { emissive: FIRE, emissiveIntensity: 1.5, transparent: true, opacity: 0.92 });
  const parts: FoxParts = { look, mouth, face, up: UP, down: DOWN, tails, paws: [], body };
  withMore(foxSoul(parts, front, 19), piece => {
    const motes = new Motes(piece, front, 9, flameGeometry(), flame);
    const glows = Array.from({ length: 9 }, () => new Glow(piece, front, 0xffb060, 0.26));
    parts.fires = { motes, glows, r: 0.8, y: 1.0, z: 0.4, speed: 0.22, size: 0.045, tilt: 0.35 };
    parts.lights = [
      { glow: new Glow(piece, front, 0xffc070, 0.5, [0, 0.125, 0.72]), base: 0.6 },
      { glow: new Glow(piece, look.head, 0xffd890, 0.5, [0, 0.6, 0.12]), base: 0.45 },
    ];
    return f => {
      followTips(piece, tips);
      // Its wings open and fold a little, slowly; wide with joy, and wider still as it greets the reader.
      const hi = greeting(f.greet);
      wings.forEach((wing, i) => {
        const side = i < 2 ? -1 : 1;
        piece.turn(wing, 0, 0, side * (Math.sin(f.c * 0.6 + (i % 2) * 0.6) * 0.08 + f.joy * 0.25 + hi * 0.5));
      });
    };
  });
  front.scale.setScalar(GUARDIAN_SCALE);
  return { band: group(), front, alive: true, at: behindAt(front) };
}

export const FOX_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildKindleFox, 2: buildCrystalFox, 3: buildFoxfireWarrior, 4: buildSkyFox };
