import * as THREE from "three";

import { buildJellyfish } from "../companions";
import { group, mesh, phys } from "../outfitKit";
import { Tendril } from "../souls/creatures";
import { hash, TAU } from "../souls/soul";
import { gem, type FormPiece } from "./crystal";
import {
  at, behindForm, besideForm, core, crown, formLife, head, helm, kitOf, markings, ringForm, shield, turned, warrior,
  weapon, type Colours, type Head, type Kit, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The jellyfish's forms (Chi, 2026-12-12): 極光術士 → 極光聖堂.
   It floats and keeps quiet, and its light grows into an aurora.

     0 寶寶   hanging from her earring (companions.ts)
     1 少年   光邊水母: a ring of crystal beads round its bell's rim, light
              in its threads
     2 成年   浮空水母: floating over her ring, its threads hanging down
              over the front of it, a core in its bell
     3 完全體 極光術士: beside her, tentacles below, its bell a helm and a
              visor, a whip of light, a ring of light for a shield
     4 究極體 極光聖堂: behind her, its bell a great dome, its threads
              curtains of aurora, a gem on its brow
   ========================================================= */

const COLOURS: Colours = { body: 0x8fd0ff, pale: 0xe8f6ff, dark: 0x3d6fa8, crystal: 0xd6b8ff, glow: 0x8a7bff, core: 0xf4f0ff, iris: 0x7d8cff, wet: true };

/** Its bell: clear, oil-on-water bright, a little light of its own. */
const bellOf = (k: Kit) => phys(0xbfe6ff, {
  roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.42, iridescence: 1, iridescenceIOR: 1.5, side: THREE.DoubleSide, depthWrite: false,
  emissive: k.c.glow, emissiveIntensity: 0.18,
});
/** Its threads: thin, clear, lit from within. */
const threadOf = (k: Kit) => phys(0xd6f0ff, { roughness: 0.2, transparent: true, opacity: 0.8, emissive: k.c.glow, emissiveIntensity: 0.45 });
const armOf = () => phys(0xffd3ec, { roughness: 0.25, clearcoat: 0.6, transparent: true, opacity: 0.85, emissive: 0xff9ad6, emissiveIntensity: 0.15 });

/** A bell of `r`, its crown at y = r * 0.95 and its rim at y = 0, flaring a little at the rim. */
function bellGeometry(r: number, segments = 32) {
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i += 1) {
    const t = i / 14, a = t * (Math.PI / 2);
    profile.push(new THREE.Vector2(Math.max(0.0001, Math.sin(a) * r * (1 + t ** 6 * 0.08)), Math.cos(a) * r * 0.95));
  }
  return new THREE.LatheGeometry(profile, segments);
}

/** Its face under its bell: round and calm, the bell over it, its frill at the rim, its heart showing through. */
function jellyHead(k: Kit, scale: number, place: V3, o: { visor?: boolean } = {}): Head & { bell: THREE.Group } {
  const bell = group();
  const made = head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.085, wet: true, wide: 1.12 }, {
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.22, 0.46], mouthSize: 0.06,
    dress(look) {
      look.head.scale.set(1.05, 0.88, 1);
      const dome = mesh(bellGeometry(0.62), bellOf(k), 0, 0.02, 0);
      dome.renderOrder = 2;
      const frill = turned(mesh(new THREE.TorusGeometry(0.64, 0.025, 8, 48), phys(0xffffff, { roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.75, emissive: k.c.glow, emissiveIntensity: 0.3 }), 0, 0.02, 0), Math.PI / 2);
      // Its heart, four rings over its crown, seen through the bell.
      const heart = group(...[0, 1, 2, 3].map(i => {
        const a = (i / 4) * TAU + 0.4;
        return turned(mesh(new THREE.TorusGeometry(0.075, 0.028, 8, 16), phys(0xffa9d8, { roughness: 0.2, clearcoat: 0.8, emissive: 0xff7cc4, emissiveIntensity: 0.4 }), Math.cos(a) * 0.12, 0.46, Math.sin(a) * 0.12), Math.PI / 2);
      }));
      // Crystal beads round the rim, every one lit.
      const beads = Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * TAU;
        return mesh(new THREE.OctahedronGeometry(0.03, 0), i % 2 ? k.shell : k.light, Math.cos(a) * 0.65, -0.01, Math.sin(a) * 0.65);
      });
      bell.add(dome, frill, heart, ...beads);
      look.head.add(bell);
    },
  });
  return { ...made, bell };
}

/** Its threads and frilled arms hanging from a rim of `r` at the origin, only on the side toward +Z if `front`. */
function hanging(k: Kit, r: number, length: number, o: { threads: number; arms: number; front?: boolean }) {
  const span = o.front ? Math.PI * 0.9 : TAU;
  const from = o.front ? Math.PI * 0.05 : 0;
  const thread = threadOf(k), frilled = armOf();
  const threads = Array.from({ length: o.threads }, (_, i) => {
    const a = from + ((i + 0.5) / o.threads) * span;
    const one = new Tendril(thread, length * (0.9 + (i % 3) * 0.12), () => 0.007, 16, 4);
    one.mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    one.mesh.rotation.set(Math.PI, a, 0);
    one.pose(0.1, 0.3, i);
    return one;
  });
  const arms = Array.from({ length: o.arms }, (_, i) => {
    const a = from + ((i + 0.5) / o.arms) * span;
    const one = new Tendril(frilled, length * 0.8, t => 0.03 * (1 - t * 0.75) * (1 + Math.sin(t * 30) * 0.35), 20, 7);
    one.mesh.position.set(Math.cos(a) * r * 0.3, 0, Math.sin(a) * r * 0.3);
    one.mesh.rotation.set(Math.PI, a, 0);
    one.pose(0.1, 0.35, i * 1.3);
    return one;
  });
  // Small lights strung down its threads (Chi: 觸手帶光點), hung where they rest.
  const spots = threads.flatMap((one, i) => [0.3, 0.55, 0.8].map(t => {
    const a = from + ((i + 0.5) / o.threads) * span;
    return mesh(new THREE.SphereGeometry(0.014, 8, 6), k.light, Math.cos(a) * r, -t * length * 0.9, Math.sin(a) * r);
  }));
  return { threads, arms, spots, all: group(...threads.map(t => t.mesh), ...arms.map(a => a.mesh)) };
}

/** A gradient of aurora up a curtain: none at its foot, green, blue, violet, gone again at its top. */
function auroraTexture() {
  const H = 64, data = new Uint8Array(H * 4);
  const stops = [new THREE.Color(0x5cf0c8), new THREE.Color(0x7fd8ff), new THREE.Color(0xb48cff)];
  for (let i = 0; i < H; i += 1) {
    const v = i / (H - 1);
    const c = v < 0.5 ? stops[0].clone().lerp(stops[1], v / 0.5) : stops[1].clone().lerp(stops[2], (v - 0.5) / 0.5);
    const alpha = Math.min(1, v / 0.25) * Math.min(1, (1 - v) / 0.3);
    data.set([c.r * 255, c.g * 255, c.b * 255, alpha * 255], i * 4);
  }
  const texture = new THREE.DataTexture(data, 1, H);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

// ------------------------------------------------------------- 1 少年

/* 光邊水母: a ring of crystal beads round its bell's rim, light in its threads. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const jelly = buildJellyfish(({ dome, threads }) => {
    // Crystal beads round the rim, lit and plain in turn.
    dome.add(...Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * TAU;
      return mesh(new THREE.OctahedronGeometry(0.0115, 0), i % 2 ? k.shell : k.light, Math.cos(a) * 0.152, -0.04, Math.sin(a) * 0.152);
    }));
    const lit = threadOf(k);
    for (const one of threads) (one.mesh as THREE.Mesh).material = lit;
    dome.add(at(gem(0.016, k.shell, k.trim, k.heart), 0, 0.14, 0));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(jelly);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 浮空水母: floating over her ring, its threads hanging over the front of it, a core in its bell. */
function buildFloater(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const face = jellyHead(k, 0.42, [0, 0.52, 0.14]);
  const UP = [0, 0.03, 0.02] as const, DOWN = [0, -0.02, 0.04] as const;
  face.look.group.position.set(...UP);
  // What hangs from it goes down over the front of her ring, never through it.
  const below = hanging(k, 0.22, 0.75, { threads: 9, arms: 4, front: true });
  below.all.position.set(0, 0.5, 0.2);
  below.all.rotation.x = 0.35;
  const spots = group(...below.spots);
  spots.position.copy(below.all.position);
  spots.rotation.copy(below.all.rotation);
  const heart = at(core(k, 0.035), 0, 0.78, 0.14);
  const jelly = group(face.face, below.all, spots, heart);
  const front = group(jelly);
  formLife(front, {
    seed: 111, head: face, up: UP, down: DOWN, tilt: 0.1, body: face.bell,
    float: [{ part: jelly, amp: 0.035, speed: 0.6 }],
    lights: [{ at: [0, 0.75, 0.2], colour: k.c.glow, size: 0.34, base: 0.55 }],
    more: piece => f => {
      // It pulses: the bell squeezes, and what hangs from it hears of it late.
      const k2 = (f.t * (0.4 + f.joy * 0.6)) % 1, squeeze = k2 < 0.25 ? k2 / 0.25 : 1 - (k2 - 0.25) / 0.75;
      piece.size(face.bell, 1 - squeeze * 0.12, 1 + squeeze * 0.12, 1 - squeeze * 0.12);
      below.threads.forEach((one, i) => one.pose(0.12 + Math.sin(f.t * 1.1 + i) * 0.08 - squeeze * 0.2, 0.3, f.t * 1.3 + i * 0.7, 0.3, 1));
      below.arms.forEach((one, i) => one.pose(0.08 + Math.sin(f.t * 0.9 + i * 1.5) * 0.1, 0.34, f.t * 1.5 + i * 1.5, 0.35, 1 - squeeze * 0.1));
    },
  });
  return ringForm(front, 112, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 極光術士: beside her, tentacles below, its bell a helm and a visor, a whip of light, a ring of light for a shield. */
function buildAuroraMage(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const whip = weapon("whip", k);
  const halo = shield("ring", k, 0.27);
  const clear = armOf();
  const w = warrior(k, { lower: "tentacles", legs: 8, weapon: whip.object, shield: halo, hands: k.fur, front: k.pale, softArms: true, limbMaterial: clear });
  const face = jellyHead(k, 0.56, [w.neck[0], w.neck[1] - 0.04, w.neck[2]], { visor: true });
  helm(k, face.look.head, ["visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // Threads of light down its back from under the bell.
  const below = hanging(k, 0.26, 0.6, { threads: 7, arms: 0 });
  below.all.position.set(w.neck[0], w.neck[1] - 0.06, w.neck[2] - 0.1);
  w.front.add(face.face, below.all);
  formLife(w.front, {
    seed: 113, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: whip.object, whip: whip.whip, limbs: w.limbs,
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.32, base: 0.7 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xd6c8ff, size: 0.4, base: 0.5 }],
    more: piece => f => {
      const squeeze = Math.max(0, Math.sin(f.t * 1.6)) * 0.5;
      piece.size(face.bell, 1 - squeeze * 0.08, 1 + squeeze * 0.08, 1 - squeeze * 0.08);
      below.threads.forEach((one, i) => one.pose(0.2 + Math.sin(f.t + i) * 0.08, 0.3, f.t * 1.2 + i, 0.3, 1));
    },
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 極光聖堂: behind her, its bell a great dome, its threads curtains of aurora, a gem on its brow. */
function buildAuroraSanctum(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "jelly", tall: 0.88, chest: k.fur, ruff: k.pale, mane: false });
  const face = jellyHead(k, 0.77, neck);
  face.look.head.add(crown("gem", k));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  // The great dome, high behind it, ribbed in platinum, beads of crystal round its rim.
  const R = 1.35;
  const dome = mesh(bellGeometry(R, 48), bellOf(k));
  dome.renderOrder = 2;
  const ribs = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU;
    const rib = mesh(new THREE.TorusGeometry(R * 0.98, 0.012, 4, 24, Math.PI / 2), k.trim);
    rib.rotation.set(0, -a, Math.PI / 2);
    rib.scale.y = 0.97;
    return rib;
  });
  const rim = turned(mesh(new THREE.TorusGeometry(R * 1.02, 0.035, 8, 72), k.trim), Math.PI / 2);
  const beads = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * TAU;
    return mesh(new THREE.OctahedronGeometry(0.05, 0), i % 2 ? k.shell : k.light, Math.cos(a) * R * 1.04, -0.02, Math.sin(a) * R * 1.04);
  });
  const lantern = at(core(k, 0.1), 0, R * 0.55, 0);
  const sanctum = group(dome, ...ribs, rim, ...beads, lantern);
  sanctum.position.set(0, 0.55, -0.75);
  // Curtains of aurora hanging from the rim, folding as they sway.
  const aurora = new THREE.MeshBasicMaterial({ map: auroraTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.6 });
  const curtains = Array.from({ length: 9 }, (_, i) => {
    // Round the back of the dome only: in front they would hang over her.
    const a = Math.PI * (1.08 + (i / 8) * 0.84);
    const sheet = new THREE.PlaneGeometry(0.42, 1.9, 1, 10);
    // Folded a little along its fall.
    const p = sheet.attributes.position;
    for (let j = 0; j < p.count; j += 1) p.setZ(j, Math.sin(p.getY(j) * 3 + i) * 0.06);
    sheet.computeVertexNormals();
    const one = mesh(sheet, aurora, 0, -0.95, 0);
    const hung = group(one);
    hung.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
    hung.rotation.y = -a + Math.PI / 2;
    return hung;
  });
  sanctum.add(...curtains);
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const lit = markings(k, [[-0.4, 0.2, 0.42, 0.2, 1.1], [0.4, 0.2, 0.42, 0.2, 2.0]], 0.014);
  const front = group(sanctum, body, heart, ...lit, face.face);
  formLife(front, {
    seed: 117, head: face, up: UP, down: DOWN, body,
    spin: [{ part: sanctum, speed: 0.05, axis: "y" }],
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xe4dcff, size: 0.7, base: 0.85 }, { parent: sanctum, at: [0, R * 0.55, 0], colour: k.c.glow, size: 0.9, base: 0.5 }],
    more: piece => f => {
      curtains.forEach((one, i) => piece.turn(one, Math.sin(f.t * 0.5 + i * 0.8) * 0.08, Math.sin(f.t * 0.3 + hash(i) * 6) * 0.25, 0));
      const squeeze = Math.max(0, Math.sin(f.t * 0.9)) * 0.4;
      piece.size(dome, 1 - squeeze * 0.04, 1 + squeeze * 0.05, 1 - squeeze * 0.04);
    },
  });
  return behindForm(front);
}

export const JELLYFISH_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildFloater, 3: buildAuroraMage, 4: buildAuroraSanctum };

