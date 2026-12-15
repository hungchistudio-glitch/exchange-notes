import * as THREE from "three";

import { alive, along, drowse, mapped, Mouth, Snore } from "../companions";
import { bake, group, mesh, phys, std } from "../outfitKit";
import { real } from "../realism";
import { coatMaterial } from "../skin/field";
import { animal, furred, Tendril, type Animal, type AnimalLook } from "../souls/creatures";
import { Glow, Motes } from "../souls/props";
import { greeting, hash, mix, smooth, Spring, TAU, type SoulFrame } from "../souls/soul";
import {
  behindAt, besideAt, GUARDIAN_SCALE, bladeGeometry, crystal, crystalGeometry, energy, gem, helmetGeometry, lineGeometry, litCrystal, onRing, plateGeometry,
  platinum, visorGeometry, type FormPiece,
} from "./crystal";
import { calmFor, matureEyes, type EyeStage } from "./eyes";

/* =========================================================
   What every form after the first is built from (Chi, 2026-12-12)

   Chi chose for all nineteen: a route by its nature, a whole new body worn
   somewhere new, a helmet or visor, a weapon and a shield, wings or
   thrusters, lines of light and a core, all in crystal energy; and then
   (確定要做到細緻入微以及高級感的質感) that every one of them be made with
   the care of a jeweller. So every crystal here has a heart of light, every
   stone sits in a platinum bezel, every edge of armour has a line of light
   along it, and every rim is metal.

   - `kitOf`: a little one's materials from its colours.
   - `head`: its head as a form has it (souls/creatures.ts `animal`, with the
     eyes of its form, eyes.ts).
   - `weapon`, `shield`, `wing`, `crown`: the crystal things it carries.
   - `warrior`: the third form's body, standing beside her, on legs, on
     tentacles, on a fish's tail or on a snail's foot.
   - `guardian`: the last form's chest and shoulders, rising behind her.
   - `formLife`: what every form does (it naps and wakes, breathes, looks
     about with a steady gaze, its tails and limbs sway, its wings open, its
     lights burn brighter at night and when touched), with room for its own.

   Sizes are in the fox's units (fox.ts): a warrior is about 1.9 tall before
   it is scaled, a guardian's chest about 1.3 across.
   ========================================================= */

export type Piece = Parameters<Parameters<typeof alive>[1]>[0];
export type V3 = readonly [number, number, number];

/** A little one's colours: its coat, and its crystal and light. */
export type Colours = {
  body: number;
  pale: number;
  dark: number;
  crystal: number;
  glow: number;
  core: number;
  iris: number;
  /** The metal of its settings; a warm platinum unless it says. */
  trim?: number;
  /** Smooth and wet rather than furred (a fish, an axolotl). */
  wet?: boolean;
};

export type Kit = {
  c: Colours;
  /** How grown its body is (`GROWN`). */
  g: Grown;
  fur: THREE.MeshStandardMaterial;
  pale: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  /** Crystal: armour, blades, spines. */
  shell: THREE.MeshStandardMaterial;
  /** Thin crystal, seen from both sides: wings, visors, fins. */
  clear: THREE.MeshStandardMaterial;
  /** The light at the heart of a core or a gem. */
  heart: THREE.MeshStandardMaterial;
  /** Lines of light. */
  light: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
};

// --------------------------------------------------------------- growing

/*
 * How its body grows up (Chi, 2026-12-12: 身體細節也要隨著進化改變). Chi chose:
 *   proportion  頭越來越小、身體越修長: the head smaller and the body longer each form
 *   surface     毛皮從尖端慢慢結晶化 · 發光紋路越長越多 · 毛變長變蓬、長出鬃毛 ·
 *               鱗片或甲殼一片片覆蓋: crystal creeping in from the tips, lines
 *               of light that lengthen and multiply, a mane, plates spreading
 *   markings    花紋越來越銳利清楚 · 花紋變成發光的光紋 · 毛色漸漸轉淡、帶金屬光澤
 *   signature   每階變長變多 · 長出爪、牙、角等成熟特徵 · 末端長出水晶飾件
 * `GROWN` is how far each of those has gone at each form; the builders read it.
 */
export type Grown = {
  stage: EyeStage;
  /** Its head, against the size it was: smaller with each form. */
  head: number;
  /** Its limbs and body, longer; its girth, slimmer. */
  limb: number;
  slim: number;
  /** How far the crystal has come in from its tips, 0..1. */
  frost: number;
  /** How many lines of light it wears. */
  lines: number;
  /** Its mane, 0 none .. 1 full. */
  mane: number;
  /** How many plates of scale or shell. */
  plates: number;
  /** Its coat gone pale and metallic, 0..1. */
  metal: number;
  /** How hard the edges of its markings are, and whether they glow. */
  sharp: number;
  glowing: number;
  claws: boolean;
  fangs: boolean;
  horns: number;
  /** The size of the crystal at its tips. */
  tip: number;
};

export const GROWN: Record<EyeStage, Grown> = {
  1: { stage: 1, head: 1, limb: 1, slim: 1, frost: 0.14, lines: 1, mane: 0, plates: 0, metal: 0, sharp: 0.2, glowing: 0, claws: false, fangs: false, horns: 0, tip: 0.7 },
  2: { stage: 2, head: 0.9, limb: 1.1, slim: 0.96, frost: 0.3, lines: 3, mane: 0.4, plates: 3, metal: 0.1, sharp: 0.45, glowing: 0.2, claws: true, fangs: false, horns: 0.4, tip: 0.85 },
  3: { stage: 3, head: 0.8, limb: 1.2, slim: 0.9, frost: 0.48, lines: 6, mane: 0.7, plates: 6, metal: 0.2, sharp: 0.7, glowing: 0.6, claws: true, fangs: true, horns: 0.7, tip: 1 },
  4: { stage: 4, head: 0.7, limb: 1.3, slim: 0.86, frost: 0.7, lines: 10, mane: 1, plates: 10, metal: 0.36, sharp: 0.9, glowing: 1, claws: true, fangs: true, horns: 1, tip: 1.3 },
};

/** Its coat as a form wears it: paler and with more of a metal's sheen as it grows. */
export function coat(colour: number, g: Grown, wet = false, toward = 0xfff4dc) {
  const c = new THREE.Color(colour).lerp(new THREE.Color(toward), g.metal * 0.5);
  // Wet skin: lumps, pores and mottling under a film of water (realism/), or what COATS says it is.
  if (wet) return real(phys(c, { roughness: 0.28 - g.metal * 0.12, metalness: g.metal * 0.35, clearcoat: 0.8 + g.metal * 0.2, clearcoatRoughness: 0.15 - g.metal * 0.1 }), { skin: { kind: "wet" } });
  if (g.metal === 0) return furred(colour);
  // Still fur, its tips gone paler and catching the light like metal.
  return real(phys(c, {
    roughness: 0.86 - g.metal * 0.55, metalness: g.metal * 0.45, sheen: 0.7 + g.metal * 0.3, sheenRoughness: 0.5 - g.metal * 0.3,
    sheenColor: c.clone().lerp(new THREE.Color(0xffffff), 0.35 + g.metal), envMapIntensity: 1 + g.metal,
  }), { fur: { tipMix: 0.35 + g.metal, length: g.stage === 4 ? 0.034 : 0.046 } });
}

/** A coat's colours along a tail or a limb, root to tip: its markings harder-edged, then lit, and crystal coming in from the tip. */
export function frosted(k: Kit, stops: ReadonlyArray<readonly [number, number]>, g: Grown) {
  const edge = 1 - g.frost;
  const kept = stops.filter(([t]) => t < edge).map(([t, c]) => [t, c] as const);
  const last = kept.length ? kept[kept.length - 1][1] : stops[0][1];
  const material = tailMaterial([...kept, [edge, last], [Math.min(1, edge + 0.08), new THREE.Color(last).lerp(new THREE.Color(k.c.crystal), 0.6).getHex()], [1, k.c.crystal]], k.c.glow, g.sharp);
  // A furred tail's fur takes the colours down it, crystal at the tip included (realism/).
  return k.c.wet ? material : real(material, { fur: {} });
}

/** A crystal's colour as a cut stone shows it: richer and a little deeper than the pale it is named by. */
export function stone(colour: number) {
  const hsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(colour).getHSL(hsl);
  // The studio lights everything a step paler than its colour (the fur's rust
  // comes out salmon), so a stone is set a step deeper to come out as itself.
  return new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.1 + 0.1), hsl.l > 0.38 ? 0.38 + (hsl.l - 0.38) * 0.25 : hsl.l).getHex();
}

export function kitOf(c: Colours, stage: EyeStage = 1): Kit {
  const g = GROWN[stage];
  const clear = crystal(c.crystal, c.glow, 0.5, 0.6);
  clear.side = THREE.DoubleSide;
  clear.depthWrite = false;
  const toward = new THREE.Color(c.pale).lerp(new THREE.Color(c.crystal), 0.4).getHex();
  return {
    c, g,
    fur: coat(c.body, g, c.wet, toward), pale: coat(c.pale, g, c.wet, toward), dark: coat(c.dark, g, c.wet, toward),
    // Solid stones: over a pale page a see-through one only ever looks paler.
    shell: crystal(stone(c.crystal), c.glow, 0.12, 1, 1.4, 0.45),
    clear,
    heart: energy(c.core, 2.3),
    light: energy(c.glow, 1.8),
    trim: platinum(c.trim),
  };
}

/** An object moved to where it goes. */
export function at<T extends THREE.Object3D>(object: T, x: number, y: number, z: number): T {
  object.position.set(x, y, z);
  return object;
}

/** An object turned. */
export function turned<T extends THREE.Object3D>(object: T, x: number, y = 0, z = 0): T {
  object.rotation.set(x, y, z);
  return object;
}

/** An object scaled. */
export function sized<T extends THREE.Object3D>(object: T, x: number, y = x, z = x): T {
  object.scale.set(x, y, z);
  return object;
}

/** Lines of light, each [x, y, z, length, angle about Z]. */
export function lines(material: THREE.Material, list: ReadonlyArray<readonly [number, number, number, number, number]>, width = 0.012) {
  return list.map(([x, y, z, length, angle]) => {
    const line = mesh(lineGeometry(length, width), material, x, y, z);
    line.rotation.z = angle;
    return line;
  });
}

/** A line of light from one point to another. */
export function beam(material: THREE.Material, from: V3, to: V3, width = 0.01) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const line = mesh(lineGeometry(Math.max(0.001, a.distanceTo(b) - width * 2), width), material);
  line.position.copy(a).add(b).multiplyScalar(0.5);
  line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return line;
}

/** A core of light in its chest, in a crystal setting (the fox's, as it was first made). */
export function chestCore(radius: number, shell: THREE.Material, heart: THREE.Material) {
  const setting = mesh(plateGeometry(), shell);
  setting.scale.set(radius * 1.9, radius * 2.2, radius * 0.7);
  const core = mesh(new THREE.IcosahedronGeometry(radius, 0), heart, 0, 0, radius * 0.55);
  return group(setting, core);
}

/** A core as a jeweller sets it: crystal, a platinum bezel and six studs, a heart, rays of light. Faces +Z. */
export function core(k: Kit, r: number, rays = 6) {
  const setting = mesh(plateGeometry(), k.shell);
  setting.scale.set(r * 1.9, r * 2.2, r * 0.7);
  const bezel = mesh(new THREE.TorusGeometry(r * 1.12, r * 0.15, 4, 24), k.trim, 0, 0, r * 0.38);
  const heart = mesh(new THREE.IcosahedronGeometry(r, 1), k.heart, 0, 0, r * 0.55);
  const studs = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU + Math.PI / 6;
    return mesh(new THREE.OctahedronGeometry(r * 0.17, 0), k.trim, Math.cos(a) * r * 1.55, Math.sin(a) * r * 1.75, r * 0.3);
  });
  const shine = rays ? lines(k.light, Array.from({ length: rays }, (_, i) => {
    const a = ((i + 0.5) / rays) * TAU;
    return [Math.cos(a) * r * 2.35, Math.sin(a) * r * 2.6, r * 0.18, r * 1.15, a - Math.PI / 2] as const;
  }), r * 0.1) : [];
  return group(setting, bezel, heart, ...studs, ...shine);
}

/** A plate of crystal armour with a platinum back that shows at its edge and a line of light across it. */
export function armour(k: Kit, sx: number, sy: number, sz: number, line = true) {
  const plate = sized(mesh(plateGeometry(), k.shell), sx, sy, sz);
  const back = sized(mesh(plateGeometry(), k.trim, 0, 0, -sz * 0.35), sx * 1.08, sy * 1.08, sz * 0.7);
  const parts: THREE.Object3D[] = [plate, back];
  if (line) parts.push(mesh(lineGeometry(sy * 1.1, Math.max(0.005, sx * 0.05)), k.light, 0, 0, sz * 0.92));
  return group(...parts);
}

/** A small flame: a teardrop that burns from within. */
export function flameGeometry() {
  const points = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return new THREE.Vector2(Math.sin(t * Math.PI) * (0.5 - t * 0.32) * (t < 0.5 ? 1 : 1 - (t - 0.5) * 0.9), t * 1.6 - 0.5);
  });
  return new THREE.LatheGeometry(points, 6);
}

// ----------------------------------------------------------------- tails

export type Tail = { tail: Tendril; root: THREE.Group; bend: number; phase: number; wave: number; segments: number; around: number };

/** A point of a tail in its parent's frame: ring `ring`, the point `k` of it. */
function pointOf(one: Tail, ring: number, k: number, into: THREE.Vector3) {
  one.tail.pointAt(ring, k, into);
  one.root.updateMatrix();
  return into.applyMatrix4(one.root.matrix);
}

/** Where a tail's tip is, in its parent's frame: the root does not move, only the tail's own points. */
function tipOf(one: Tail, into: THREE.Vector3) {
  return pointOf(one, one.segments, 0, into);
}

const scratchA = new THREE.Vector3();
const scratchB = new THREE.Vector3();
/** Which way a tail's end points, as an angle about Z from +Y. */
function tipAngle(one: Tail) {
  const ring = one.segments - 3;
  pointOf(one, ring, 0, scratchA);
  pointOf(one, ring, Math.floor(one.around / 2), scratchB);
  scratchA.add(scratchB).multiplyScalar(0.5);
  tipOf(one, scratchB).sub(scratchA);
  return Math.atan2(-scratchB.x, scratchB.y);
}

/** A tail's colours, root to tip, glowing where it is told to. */
export function tailMaterial(stops: ReadonlyArray<readonly [number, THREE.ColorRepresentation]>, emissive?: THREE.ColorRepresentation, hard = 0) {
  const map = along(stops, hard);
  const material = mapped(std(0xffffff, 0, 0.8, emissive === undefined ? {} : { emissive, emissiveIntensity: 0.22 }), map);
  if (emissive !== undefined) material.emissiveMap = map;
  // Part of the one skin, grown out of the body it is on (skin/).
  return coatMaterial(material);
}

/** A full brush of a tail: thin at the root, round in the middle, a soft point. */
export const fullBrush = (r: number) => (t: number) => r * (0.32 + 0.68 * Math.sin(Math.min(1, t / 0.78) * Math.PI * 0.62)) * (t > 0.8 ? Math.sqrt(Math.max(0.0004, 1 - ((t - 0.8) / 0.2) ** 2)) : 1);
/** A limb that tapers to a point. */
export const taper = (r: number, tip = 0.18) => (t: number) => r * (1 - t * (1 - tip));

export function addTail(parent: THREE.Object3D, material: THREE.Material, length: number, radius: number | ((t: number) => number), from: V3, turn: number, bend: number, phase: number, options: { wave?: number; lean?: number; segments?: number; around?: number } = {}): Tail {
  const segments = options.segments ?? 20;
  const around = options.around ?? 14;
  const tail = new Tendril(material, length, typeof radius === "number" ? fullBrush(radius) : radius, segments, around);
  const root = group(tail.mesh);
  root.position.set(...from);
  root.rotation.set(options.lean ?? 0, 0, turn);
  parent.add(root);
  const wave = options.wave ?? 0.07;
  tail.pose(bend, wave, phase);
  return { tail, root, bend, phase, wave, segments, around };
}

/** Something carried at the end of each tail, built where the tip rests, pointing the way it points. */
export type Tip = { one: Tail; holder: THREE.Group; rest: THREE.Vector3; angle: number };
export function tipsOf(parent: THREE.Object3D, tails: Tail[], make: () => THREE.Object3D): Tip[] {
  return tails.map(one => {
    const rest = tipOf(one, new THREE.Vector3());
    const angle = tipAngle(one);
    const holder = group(make());
    holder.position.copy(rest);
    holder.rotation.z = angle;
    parent.add(holder);
    return { one, holder, rest, angle };
  });
}
const tipNow = new THREE.Vector3();
export function followTips(piece: Piece, tips: Tip[]) {
  for (const { one, holder, rest, angle } of tips) {
    tipOf(one, tipNow);
    piece.move(holder, tipNow.x - rest.x, tipNow.y - rest.y, tipNow.z - rest.z);
    piece.turn(holder, 0, 0, tipAngle(one) - angle);
  }
}

/** Wraps a built soul with more of its own, which needs the piece. */
export function withMore(front: THREE.Object3D, more: (piece: Piece) => ((f: SoulFrame) => void) | void) {
  const base = front.userData.soul as Parameters<typeof alive>[1];
  front.userData.soul = ((piece: Piece) => {
    const own = base(piece);
    const extra = more(piece);
    return (f: SoulFrame) => { own(f); extra?.(f); };
  }) as typeof base;
  return front;
}

/** A crystal at a tip (an ear, a tail, a fin, a feeler), in a platinum cap, as big as the form says. Points up +Y. */
export function tipJewel(k: Kit, size = 0.05) {
  const r = size * k.g.tip;
  const cap = mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.55, r * 0.6, 8), k.trim, 0, r * 0.1, 0);
  return group(cap, at(litCrystal(r * 0.7, r * 3.2, k.shell, k.heart), 0, r * 0.35, 0));
}

/** Crystal sleeves over the ends of a limb running down -Y from the origin, `length` long: frost from the tip. */
export function frostSleeve(k: Kit, length: number, radius: number) {
  // Shards of crystal growing out of the fur, thickest at the tip and thinning
  // up the limb as far as the frost has come, under a fine platinum band:
  // the fur turning to crystal, not a sleeve pulled over it.
  const reach = length * k.g.frost;
  const shards: THREE.Object3D[] = [];
  const rows = 1 + Math.round(k.g.frost * 2.5);
  for (let row = 0; row < rows; row += 1) {
    const v = rows === 1 ? 0 : row / (rows - 1);
    const y = -length + radius * 0.6 + v * Math.max(0, reach - radius);
    const count = 4 + (row % 2);
    const size = radius * (0.62 - v * 0.32);
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * TAU + row * 0.55;
      const shard = mesh(crystalGeometry(size * 0.42, size * 1.5, 5), k.shell, Math.cos(a) * radius * 0.92, y, Math.sin(a) * radius * 0.92);
      shard.rotation.set(Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05);
      shards.push(shard);
    }
  }
  const ring = turned(mesh(new THREE.TorusGeometry(radius * 1.03, radius * 0.07, 4, 12), k.trim, 0, -length + reach + radius * 0.35, 0), Math.PI / 2);
  return group(...shards, ring);
}

/** A mane: tufts round a neck of radius `r` at the origin, facing +Z, fuller with each form, crystal at the tips once grown. */
export function mane(k: Kit, r: number, o: { fur?: THREE.Material; pale?: THREE.Material; spread?: number } = {}) {
  const g = k.g;
  if (g.mane <= 0) return group();
  const count = 9 + g.stage * 3;
  const tufts: THREE.Object3D[] = [];
  for (let i = 0; i < count; i += 1) {
    const u = i / (count - 1);
    const a = Math.PI * (1.1 + u * 0.8) + Math.PI * (o.spread ?? 1) * 0;
    const ring = i % 2;
    const len = r * (0.55 + 0.45 * Math.sin(u * Math.PI)) * g.mane * (ring ? 0.8 : 1);
    const tuft = mesh(new THREE.ConeGeometry(r * 0.2, len, 8), ring ? o.pale ?? k.pale : o.fur ?? k.fur);
    const dir = new THREE.Vector3(Math.cos(a - Math.PI) * 0.9, -Math.sin(a - Math.PI) * 0.4 - 0.55, 0.35).normalize();
    tuft.position.set(Math.cos(a) * r * 0.9 + dir.x * len * 0.45, Math.sin(a) * r * 0.4 + dir.y * len * 0.45, r * 0.4 + dir.z * len * 0.45 - ring * r * 0.1);
    tuft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    tufts.push(tuft);
    if (g.stage >= 3 && !ring) {
      const tip = mesh(new THREE.OctahedronGeometry(r * 0.08, 0), k.shell, tuft.position.x + dir.x * len * 0.55, tuft.position.y + dir.y * len * 0.55, tuft.position.z + dir.z * len * 0.55);
      tufts.push(tip);
    }
  }
  return group(...tufts);
}

/** Plates of scale or shell, as many as the form has, set where `places` say in order: [x, y, z, size, angle about Z]. */
export function plates(k: Kit, places: ReadonlyArray<readonly [number, number, number, number, number]>, o: { material?: THREE.Material; up?: boolean } = {}) {
  const scale = o.material ?? phys(new THREE.Color(k.c.dark).lerp(new THREE.Color(k.c.crystal), 0.25 + k.g.metal), { roughness: 0.25, metalness: 0.3 + k.g.metal * 0.4, clearcoat: 1, clearcoatRoughness: 0.1 });
  return group(...places.slice(0, k.g.plates).map(([x, y, z, size, angle], i) => {
    const plate = sized(mesh(new THREE.CylinderGeometry(size, size * 0.9, size * 0.35, 6), scale, x, y, z), 1, 1, 0.75);
    // Facing the reader (+Z), or lying flat facing up (+Y) along a back, each overlapping the one before.
    if (o.up) {
      plate.rotation.set(0, angle + (i % 2) * 0.2, -0.22);
      const edge = turned(mesh(new THREE.TorusGeometry(size * 0.98, size * 0.06, 4, 6), k.g.glowing > 0.5 ? k.light : k.trim, x, y + size * 0.14, z), Math.PI / 2, 0, -0.22);
      edge.rotation.z = angle + Math.PI / 6;
      return group(plate, edge);
    }
    plate.rotation.set(Math.PI / 2 - 0.25, 0, angle + (i % 2) * 0.2);
    const edge = turned(mesh(new THREE.TorusGeometry(size * 0.98, size * 0.06, 4, 6), k.g.glowing > 0.5 ? k.light : k.trim, x, y, z + size * 0.14), -0.25, 0, angle + Math.PI / 6 + (i % 2) * 0.2);
    return group(plate, edge);
  }));
}

/** Lines of light on a body, as many as the form wears, from the list of places in order: [x, y, z, length, angle about Z]. */
export function markings(k: Kit, places: ReadonlyArray<readonly [number, number, number, number, number]>, width = 0.009) {
  return lines(k.light, places.slice(0, k.g.lines).map(([x, y, z, len, a]) => [x, y, z, len * (0.7 + k.g.stage * 0.1), a] as const), width * (0.8 + k.g.stage * 0.1));
}

/** Claws of crystal on a paw at the origin, pointing +Z and down. */
export function claws(k: Kit, size: number, count = 3) {
  if (!k.g.claws) return group();
  return group(...Array.from({ length: count }, (_, i) => {
    const claw = mesh(crystalGeometry(size * 0.22, size, 4), k.shell, (i - (count - 1) / 2) * size * 0.45, -size * 0.2, size * 0.5);
    claw.rotation.x = 1.6;
    return claw;
  }));
}

/** Two small crystal fangs under a head's lip, once grown. */
export function fangs(k: Kit, on: THREE.Object3D, mouth: V3, size = 0.06) {
  if (!k.g.fangs) return;
  for (const side of [-1, 1]) {
    const fang = mesh(new THREE.ConeGeometry(size * 0.3, size, 6), k.shell, mouth[0] + side * size * 0.9, mouth[1] - size * 0.2, mouth[2] + size * 0.15);
    fang.rotation.x = Math.PI;
    on.add(fang);
  }
}

/** Horns of crystal, swept back, longer each form: on a head of radius about 0.5. */
export function horns(k: Kit, on: THREE.Object3D, o: { at?: V3; length?: number; curl?: number; segments?: number } = {}) {
  const h = k.g.horns;
  if (h <= 0) return;
  const [x0, y0, z0] = o.at ?? [0.2, 0.38, 0.05];
  const n = o.segments ?? (2 + k.g.stage);
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const seg = mesh(crystalGeometry(0.05 * (1 - t * 0.6) * (0.6 + h * 0.4), (o.length ?? 0.32) * h / n * 1.8, 5), k.shell);
      seg.position.set(side * (x0 + t * 0.12 * h), y0 + t * 0.26 * h, z0 - t * (o.curl ?? 0.2) * h);
      seg.rotation.set(-0.4 - t * 0.6, 0, -side * (0.3 + t * 0.35));
      on.add(seg);
    }
    on.add(at(turned(mesh(new THREE.TorusGeometry(0.052, 0.012, 4, 12), k.trim), Math.PI / 2 - 0.4, 0, -side * 0.3), side * x0, y0 + 0.01, z0));
  }
}

// ------------------------------------------------------------------ head

export type Head = { look: Animal; mouth: Mouth; face: THREE.Group };

/**
 * Its head as a form has it: `animal` with the eyes of the form, a mouth
 * that talks, scaled and placed. `dress` adds what is its own to the head.
 */
export function head(k: Kit, look: AnimalLook, o: { stage: EyeStage; scale: number; at: V3; visor?: boolean; mouth?: V3; mouthSize?: number; brow?: number; dress?: (look: Animal) => void; skull?: V3; snout?: ReadonlyArray<{ at: V3; size: V3; pale?: boolean }>; eyesAt?: readonly [number, number]; marks?: boolean }): Head {
  const size = look.eye ?? 0.075;
  const one = animal({ inner: 0xe9a9a0, nose: 0x1a1210, ...look, eye: size, calm: calmFor(o.stage) });
  /* Its own head, not a ball with a face on it (Chi, 2026-12-14: 改回各自的頭型、
     嘴和身形): `skull` its proportions, `snout` what stands out of it, and
     `eyesAt` where its eyes are set (x, y), each looking out along the
     slope it lies on. Behind a visor the eyes stay where the visor is. */
  const shape = o.skull ?? [look.wide ?? 1.08, 0.94, 0.94];
  if (o.skull) one.head.children[0].scale.set(...o.skull);
  // Its snout is of its face's own coat: a lamb's is dark, not wool.
  const hide = (one.head.children[0] as THREE.Mesh).material as THREE.Material;
  for (const part of o.snout ?? []) one.head.add(sized(mesh(new THREE.SphereGeometry(1, 16, 12), part.pale ? k.pale : hide, ...part.at), ...part.size));
  if (o.eyesAt && !o.visor) {
    const [ex, ey] = o.eyesAt, [a, b, c] = shape.map(v => v * 0.5);
    const ez = c * Math.sqrt(Math.max(0.05, 1 - (ex / a) ** 2 - (ey / b) ** 2));
    const out = Math.atan2(ex / (a * a), ez / (c * c));
    one.eyes.forEach((eye, i) => {
      const side = i ? 1 : -1;
      eye.position.set(side * ex, ey, ez - size * 0.35);
      eye.rotation.y = side * out * 0.75;
    });
  }
  matureEyes(one, { stage: o.stage, size, iris: k.c.iris, glow: k.c.glow, brow: o.brow ?? k.c.dark, visor: o.visor, wide: look.wide ?? 1.08, marks: o.marks, brows: o.brow !== undefined });
  o.dress?.(one);
  const mouth = new Mouth(one.head, o.mouth ?? [0, -0.25, 0.5], o.mouthSize ?? 0.08);
  const face = group(one.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look: one, mouth, face };
}

export type HelmKind = "cap" | "visor" | "hood" | "dive" | "crest";

/**
 * A helmet on a head of radius about 0.5: a crystal cap with a platinum
 * brow band and a crest; a visor of light across its eyes; a hood of leaves;
 * a diver's dome.
 */
export function helm(k: Kit, on: THREE.Object3D, kinds: readonly HelmKind[], o: { crest?: number; tint?: THREE.Material } = {}) {
  const cap = crystal(k.c.crystal, k.c.glow, 0.38, 0.74);
  cap.side = THREE.DoubleSide;
  for (const kind of kinds) {
    if (kind === "cap") {
      on.add(mesh(helmetGeometry(0.56), o.tint ?? cap, 0, 0.05, 0.02));
      const band = mesh(new THREE.TorusGeometry(0.5, 0.022, 4, 24, Math.PI * 0.9), k.trim, 0, 0.16, 0.05);
      band.rotation.set(-0.35, 0, Math.PI * 0.05);
      on.add(band, at(gem(0.05, k.shell, k.trim, k.heart), 0, 0.27, 0.43));
    } else if (kind === "crest") {
      const crest = mesh(crystalGeometry(0.07, o.crest ?? 0.46), k.shell, 0, 0.42, 0.06);
      crest.rotation.x = -0.68;
      on.add(crest);
    } else if (kind === "visor") {
      const glass = crystal(k.c.crystal, k.c.glow, 0.9, 0.5);
      glass.side = THREE.DoubleSide;
      glass.depthWrite = false;
      on.add(mesh(visorGeometry(0.53, 0.13), glass, 0, 0.06, 0.02));
      for (const side of [-1, 1]) on.add(at(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), k.trim), side * 0.47, 0.06, 0.12).rotateZ(Math.PI / 2));
    } else if (kind === "hood") {
      for (let i = 0; i < 7; i += 1) {
        const a = -1.2 + (i / 6) * 2.4;
        const leaf = mesh(new THREE.SphereGeometry(0.2, 10, 8), o.tint ?? cap, Math.sin(a) * 0.36, 0.3 + Math.cos(a) * 0.12, -0.02 + Math.cos(a) * 0.05);
        leaf.scale.set(0.55, 1.1, 0.24);
        leaf.rotation.set(-0.3, 0, -a * 0.9);
        on.add(leaf);
        on.add(at(turned(mesh(lineGeometry(0.28, 0.006), k.light), -0.3, 0, -a * 0.9), Math.sin(a) * 0.37, 0.31 + Math.cos(a) * 0.12, 0.03 + Math.cos(a) * 0.05));
      }
    } else if (kind === "dive") {
      const dome = phys(0xeef9ff, { roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.6 });
      on.add(mesh(new THREE.SphereGeometry(0.66, 25, 17), dome, 0, 0.02, 0));
      const collar = mesh(new THREE.TorusGeometry(0.5, 0.05, 4, 24), k.trim, 0, -0.42, 0);
      collar.rotation.x = Math.PI / 2;
      on.add(collar);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        on.add(mesh(new THREE.SphereGeometry(0.022, 10, 8), k.trim, Math.cos(a) * 0.5, -0.38, Math.sin(a) * 0.5));
      }
      const lamp = at(gem(0.06, k.shell, k.trim, k.heart), 0, 0.5, 0.36);
      lamp.rotation.x = -0.9;
      on.add(lamp);
    }
  }
}

// --------------------------------------------------------------- weapons

export type WeaponKind = "sword" | "rapier" | "spear" | "lance" | "trident" | "anchor" | "staff" | "whip" | "blades" | "bow" | "bolt" | "quill" | "leaf";
export type Weapon = { object: THREE.Group; whip?: Tendril; string?: THREE.Object3D };

/** A grip wound with platinum, a gem for a pommel. From the origin down. */
function grip(k: Kit, length = 0.15) {
  const handle = mesh(new THREE.CylinderGeometry(0.021, 0.024, length, 10), k.dark, 0, -length / 2, 0);
  const rings = [0.08, 0.5, 0.92].map(t => turned(mesh(new THREE.TorusGeometry(0.025, 0.006, 4, 12), k.trim, 0, -length * t, 0), Math.PI / 2));
  const pommel = mesh(new THREE.OctahedronGeometry(0.032, 0), k.shell, 0, -length - 0.03, 0);
  pommel.scale.y = 1.4;
  const cup = turned(mesh(new THREE.TorusGeometry(0.026, 0.008, 4, 12), k.trim, 0, -length - 0.008, 0), Math.PI / 2);
  return group(handle, ...rings, cup, pommel);
}

/** A crystal thing it carries, its grip at the origin, its business up +Y. */
export function weapon(kind: WeaponKind, k: Kit, size = 1): Weapon {
  const s = size;
  const build = (): Weapon => {
    switch (kind) {
      case "sword": {
        const blade = sized(mesh(bladeGeometry(0.058, 0.84), k.shell, 0, 0.05, 0), 1, 1, 0.3);
        const fuller = mesh(lineGeometry(0.62, 0.007), k.light, 0, 0.4, 0.012);
        const guard = sized(mesh(new THREE.OctahedronGeometry(1, 0), k.trim, 0, 0.03, 0), 0.15, 0.032, 0.045);
        const quillons = [-1, 1].map(side => turned(mesh(crystalGeometry(0.018, 0.08, 4), k.shell, side * 0.14, 0.03, 0), 0, 0, -side * 1.45));
        return { object: group(blade, fuller, guard, ...quillons, at(gem(0.026, k.shell, k.trim, k.heart), 0, 0.035, 0.03), grip(k)) };
      }
      case "rapier": {
        const blade = sized(mesh(bladeGeometry(0.026, 1.04), k.shell, 0, 0.04, 0), 1, 1, 0.45);
        const edge = mesh(lineGeometry(0.86, 0.005), k.light, 0, 0.5, 0.008);
        const cup = mesh(new THREE.SphereGeometry(0.075, 18, 8, 0, TAU, 0, Math.PI * 0.42), k.trim, 0, -0.01, 0);
        const bow = turned(mesh(new THREE.TorusGeometry(0.08, 0.008, 4, 12, Math.PI), k.trim, 0.0, -0.08, 0.02), 0, 0, -Math.PI / 2);
        return { object: group(blade, edge, cup, bow, grip(k, 0.13)) };
      }
      case "spear":
      case "lance": {
        const lance = kind === "lance";
        const shaft = mesh(new THREE.CylinderGeometry(0.02, 0.022, 1.3, 10), k.trim, 0, 0.3, 0);
        const head = lance ? mesh(new THREE.ConeGeometry(0.1, 0.78, 8), k.shell, 0, 1.33, 0) : litCrystal(0.055, 0.34, k.shell, k.heart);
        if (!lance) head.position.y = 0.95;
        const parts: THREE.Object3D[] = [shaft, head, grip(k, 0.12)];
        if (lance) {
          const vamplate = mesh(new THREE.ConeGeometry(0.12, 0.14, 16, 1, true), k.trim, 0, 0.88, 0);
          vamplate.rotation.x = Math.PI;
          parts.push(vamplate, ...[0, 1, 2].map(i => at(turned(mesh(lineGeometry(0.62, 0.006), k.light), 0, (i / 3) * TAU, 0.08), Math.cos((i / 3) * TAU) * 0.05, 1.28, Math.sin((i / 3) * TAU) * 0.05)));
        } else {
          parts.push(...[-1, 1].map(side => turned(mesh(crystalGeometry(0.025, 0.14, 4), k.shell, side * 0.04, 0.97, 0), 0, 0, -side * 0.9)));
          parts.push(...[0.93, 0.89].map(y => turned(mesh(new THREE.TorusGeometry(0.03, 0.008, 4, 12), k.trim, 0, y, 0), Math.PI / 2)));
        }
        return { object: group(...parts) };
      }
      case "trident": {
        const shaft = mesh(new THREE.CylinderGeometry(0.02, 0.022, 1.25, 10), k.trim, 0, 0.3, 0);
        const bar = turned(mesh(new THREE.TorusGeometry(0.12, 0.014, 4, 12, Math.PI), k.trim, 0, 0.95, 0), 0, 0, 0);
        bar.rotation.z = Math.PI;
        bar.position.y = 1.06;
        const prongs = [-1, 0, 1].map(i => litCrystal(0.035, i ? 0.24 : 0.32, k.shell, k.heart));
        prongs.forEach((prong, i) => prong.position.set((i - 1) * 0.12, i === 1 ? 0.96 : 1.04, 0));
        return { object: group(shaft, bar, ...prongs, at(gem(0.03, k.shell, k.trim, k.heart), 0, 0.95, 0.03), grip(k, 0.12)) };
      }
      case "anchor": {
        const shaft = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.9, 10), k.trim, 0, 0, 0);
        const ring = mesh(new THREE.TorusGeometry(0.06, 0.016, 4, 12), k.trim, 0, 0.5, 0);
        const stock = turned(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), k.trim, 0, 0.36, 0), 0, 0, Math.PI / 2);
        const crown = mesh(new THREE.TorusGeometry(0.26, 0.032, 4, 24, Math.PI), k.shell, 0, -0.2, 0);
        crown.rotation.z = Math.PI;
        const flukes = [-1, 1].map(side => turned(mesh(bladeGeometry(0.05, 0.16), k.shell, side * 0.26, -0.2, 0), 0, 0, side * 0.5));
        const glow = mesh(new THREE.TorusGeometry(0.26, 0.008, 4, 24, Math.PI), k.light, 0, -0.2, 0.03);
        glow.rotation.z = Math.PI;
        return { object: group(shaft, ring, stock, crown, glow, ...flukes, at(gem(0.035, k.shell, k.trim, k.heart), 0, -0.45, 0.02)) };
      }
      case "staff": {
        const shaft = mesh(new THREE.CylinderGeometry(0.02, 0.026, 1.3, 10), k.dark, 0, 0.3, 0);
        const bands = [0.2, 0.62, 0.9].map(y => turned(mesh(new THREE.TorusGeometry(0.026, 0.007, 4, 12), k.trim, 0, y, 0), Math.PI / 2));
        const orb = mesh(new THREE.IcosahedronGeometry(0.075, 1), k.heart, 0, 1.06, 0);
        const shell = sized(mesh(new THREE.IcosahedronGeometry(0.1, 0), k.clear, 0, 1.06, 0), 1, 1.15, 1);
        const prongs = [0, 1, 2, 3].map(i => {
          const a = (i / 4) * TAU + 0.4;
          return turned(mesh(crystalGeometry(0.018, 0.22, 4), k.shell, Math.cos(a) * 0.08, 0.96, Math.sin(a) * 0.08), Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
        });
        const ring = turned(mesh(new THREE.TorusGeometry(0.14, 0.005, 4, 24), k.light, 0, 1.06, 0), 1.2, 0, 0.3);
        return { object: group(shaft, ...bands, orb, shell, ...prongs, ring, at(litCrystal(0.03, 0.12, k.shell, k.heart), 0, 1.18, 0)) };
      }
      case "whip": {
        const lash = new Tendril(energy(k.c.glow, 1.6), 0.95, t => 0.014 * (1 - t * 0.7), 22, 6);
        lash.pose(0.9, 0.12, 0);
        const root = group(lash.mesh);
        return { object: group(grip(k, 0.14), turned(mesh(new THREE.TorusGeometry(0.03, 0.008, 4, 12), k.trim, 0, 0.0, 0), Math.PI / 2), root), whip: lash };
      }
      case "blades": {
        const cuff = turned(mesh(new THREE.TorusGeometry(0.075, 0.022, 4, 24), k.trim, 0, 0, 0), Math.PI / 2);
        const blades = [-1, 1].map(side => {
          const blade = mesh(new THREE.TorusGeometry(0.3, 0.03, 4, 12, 1.2), k.shell, 0, 0, 0);
          blade.scale.z = 0.35;
          const edge = mesh(new THREE.TorusGeometry(0.33, 0.006, 4, 12, 1.15), k.light, 0, 0, 0);
          const one = group(blade, edge);
          one.position.set(side * 0.02, -0.2, 0);
          one.rotation.set(0, side > 0 ? 0 : Math.PI, 0.6);
          return one;
        });
        return { object: group(cuff, ...blades, at(gem(0.03, k.shell, k.trim, k.heart), 0, 0, 0.08)) };
      }
      case "bow": {
        const limb = mesh(new THREE.TorusGeometry(0.46, 0.02, 4, 24, Math.PI * 0.86), k.shell, 0, 0, 0);
        limb.rotation.z = Math.PI / 2 - Math.PI * 0.43;
        const back = mesh(new THREE.TorusGeometry(0.47, 0.006, 4, 24, Math.PI * 0.86), k.light, 0, 0, 0);
        back.rotation.z = limb.rotation.z;
        const tipA = new THREE.Vector3(Math.cos(Math.PI / 2 - Math.PI * 0.43) * 0.46, Math.sin(Math.PI / 2 - Math.PI * 0.43) * 0.46, 0);
        const tips = [1, -1].map(side => at(turned(litCrystal(0.022, 0.1, k.shell, k.heart), 0, 0, side > 0 ? -0.9 : Math.PI + 0.9), tipA.x, side * tipA.y, 0));
        const string = beam(k.light, [tipA.x, tipA.y, 0], [tipA.x, -tipA.y, 0], 0.004);
        const arrow = group(beam(k.light, [-0.22, 0, 0], [0.42, 0, 0], 0.006), at(turned(mesh(crystalGeometry(0.03, 0.12, 4), k.shell), 0, 0, -Math.PI / 2), 0.42, 0, 0));
        arrow.position.x = tipA.x - 0.2;
        const hold = group(sized(mesh(new THREE.SphereGeometry(0.05, 10, 8), k.dark, -0.46, 0, 0), 0.8, 1.6, 0.8), turned(mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 12), k.trim, -0.46, 0.06, 0), Math.PI / 2), turned(mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 12), k.trim, -0.46, -0.06, 0), Math.PI / 2));
        const bow = group(limb, back, ...tips, string, arrow, hold);
        bow.position.x = 0.46;
        return { object: group(bow), string: arrow };
      }
      case "bolt": {
        const zig: V3[] = [[0, 0, 0], [0.06, 0.24, 0], [-0.04, 0.42, 0], [0.07, 0.66, 0], [-0.02, 0.84, 0], [0.02, 1.08, 0]];
        const parts: THREE.Object3D[] = [grip(k, 0.13)];
        for (let i = 0; i < zig.length - 1; i += 1) {
          const [ax, ay] = zig[i], [bx, by] = zig[i + 1];
          const piece = mesh(new THREE.OctahedronGeometry(1, 0), k.shell, (ax + bx) / 2, (ay + by) / 2, 0);
          piece.scale.set(0.034, Math.hypot(bx - ax, by - ay) * 0.56, 0.02);
          piece.rotation.z = -Math.atan2(bx - ax, by - ay);
          parts.push(piece, beam(k.light, zig[i], zig[i + 1], 0.007));
        }
        parts.push(at(litCrystal(0.04, 0.2, k.shell, k.heart), 0.02, 1.06, 0));
        return { object: group(...parts) };
      }
      case "quill": {
        const nib = sized(mesh(bladeGeometry(0.06, 0.66), k.trim, 0, 0.04, 0), 1, 1, 0.28);
        const slit = mesh(lineGeometry(0.42, 0.006), k.light, 0, 0.36, 0.014);
        const hole = mesh(new THREE.SphereGeometry(0.014, 10, 8), k.heart, 0, 0.18, 0.012);
        const plume = group();
        for (let i = 0; i < 9; i += 1) {
          const t = i / 8;
          const barb = mesh(new THREE.SphereGeometry(0.1, 10, 8), k.clear, Math.sin(t * 2.2) * 0.05, -0.18 - t * 0.34, -0.01);
          barb.scale.set(0.5 + Math.sin(t * Math.PI) * 0.5, 0.36, 0.06);
          barb.rotation.z = -0.5 - t * 0.4;
          plume.add(barb);
        }
        plume.add(beam(k.trim, [0, -0.12, 0], [0.12, -0.6, 0], 0.008));
        return { object: group(nib, slit, hole, turned(sized(mesh(new THREE.OctahedronGeometry(1, 0), k.trim, 0, 0.02, 0), 0.1, 0.03, 0.04), 0), grip(k, 0.12), plume) };
      }
      case "leaf": {
        const blade = sized(mesh(new THREE.SphereGeometry(1, 14, 9), k.shell, 0, 0.42, 0), 0.1, 0.42, 0.018);
        const rib = mesh(lineGeometry(0.72, 0.006), k.light, 0, 0.42, 0.02);
        const veins = lines(k.light, [0.2, 0.32, 0.44, 0.56, 0.68].flatMap(y => [-1, 1].map(side => [side * 0.035, y, 0.018, 0.08, -side * 0.9] as const)), 0.004);
        return { object: group(blade, rib, ...veins, grip(k, 0.12)) };
      }
    }
  };
  const made = build();
  made.object.scale.setScalar(s);
  return made;
}

// --------------------------------------------------------------- shields

export type ShieldKind = "hex" | "round" | "mirror" | "claw" | "lid" | "bubble" | "ring" | "rings" | "lantern" | "shell" | "leaf" | "smoke" | "sun" | "starmap" | "cloud" | "scroll";

/** A shield facing +Z, about `r` across from its middle, its middle at the origin. */
export function shield(kind: ShieldKind, k: Kit, r = 0.26, extra: { colours?: readonly number[] } = {}): THREE.Group {
  const face = (sides: number) => turned(mesh(new THREE.CylinderGeometry(r, r, 0.05, sides), k.shell), Math.PI / 2);
  const rim = (sides: number, rr = r) => {
    const metal = mesh(new THREE.TorusGeometry(rr * 1.03, 0.018, 6, sides), k.trim);
    const glow = mesh(new THREE.TorusGeometry(rr * 0.9, 0.007, 4, sides), k.light, 0, 0, 0.03);
    if (sides === 6) { metal.rotation.z = glow.rotation.z = Math.PI / 6; }
    return [metal, glow];
  };
  const boss = (rr = r * 0.2) => at(core(k, rr, 0), 0, 0, 0.035);
  switch (kind) {
    case "hex":
      return group(face(6), ...rim(6), boss(), ...lines(k.light, [0, 1, 2, 3, 4, 5].map(i => {
        const a = (i / 6) * TAU + Math.PI / 6;
        return [Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0.03, r * 0.42, a - Math.PI / 2] as const;
      }), 0.005));
    case "round":
      return group(face(28), ...rim(28), turned(mesh(new THREE.TorusGeometry(r * 0.62, 0.008, 4, 24), k.trim, 0, 0, 0.03), 0), boss());
    case "mirror": {
      const plate = sized(mesh(new THREE.OctahedronGeometry(1, 0), k.shell), r * 0.82, r * 1.2, 0.05);
      const back = sized(mesh(new THREE.OctahedronGeometry(1, 0), k.trim, 0, 0, -0.012), r * 0.88, r * 1.27, 0.04);
      const corners: V3[] = [[0, r * 1.15, 0.04], [r * 0.78, 0, 0.04], [0, -r * 1.15, 0.04], [-r * 0.78, 0, 0.04]];
      return group(plate, back, ...corners.map((c, i) => beam(k.light, c, corners[(i + 1) % 4], 0.006)), at(gem(0.05, k.shell, k.trim, k.heart), 0, 0, 0.05));
    }
    case "claw": {
      const palm = sized(mesh(new THREE.SphereGeometry(1, 17, 12), k.fur), r * 0.9, r * 0.62, r * 0.42);
      const upper = sized(mesh(new THREE.SphereGeometry(1, 14, 9), k.fur, r * 0.55, r * 0.5, 0), r * 0.7, r * 0.26, r * 0.3);
      upper.rotation.z = -0.4;
      const lower = sized(mesh(new THREE.SphereGeometry(1, 14, 9), k.fur, r * 0.62, -r * 0.18, 0), r * 0.62, r * 0.22, r * 0.28);
      lower.rotation.z = 0.25;
      const teeth = [0, 1, 2, 3].map(i => turned(mesh(crystalGeometry(0.02, 0.08, 4), k.shell, r * (0.35 + i * 0.22), r * 0.32 - i * 0.012, 0.02), 0, 0, Math.PI));
      const plate = at(armour(k, r * 0.5, r * 0.38, 0.05), -r * 0.1, 0, r * 0.38);
      return group(palm, upper, lower, ...teeth, plate, at(gem(0.04, k.shell, k.trim, k.heart), -r * 0.1, 0, r * 0.44));
    }
    case "lid": {
      const dome = mesh(new THREE.SphereGeometry(r * 1.4, 32, 8, 0, TAU, 0, 0.42), k.trim, 0, 0, -r * 1.24);
      dome.rotation.x = Math.PI / 2;
      const weave = Array.from({ length: 3 }, (_, i) => turned(mesh(new THREE.TorusGeometry(r * (0.36 + i * 0.24), 0.006, 4, 24), k.light, 0, 0, 0.07 - i * 0.02), 0));
      const knob = mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.06, 12), k.dark, 0, 0, 0.12);
      knob.rotation.x = Math.PI / 2;
      const leaf = sized(mesh(new THREE.SphereGeometry(1, 10, 8), k.shell, 0.05, 0.04, 0.15), 0.025, 0.07, 0.01);
      leaf.rotation.z = -0.7;
      return group(dome, ...weave, knob, leaf);
    }
    case "bubble": {
      const film = phys(0xeef9ff, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.28, iridescence: 1, iridescenceIOR: 1.4, depthWrite: false, side: THREE.DoubleSide });
      const cap = mesh(new THREE.SphereGeometry(r * 1.3, 28, 14, 0, TAU, 0, 0.75), film, 0, 0, -r * 0.95);
      cap.rotation.x = Math.PI / 2;
      const beads = [0, 1, 2, 3, 4].map(i => mesh(new THREE.SphereGeometry(0.018 + hash(i) * 0.02, 10, 8), film, Math.cos(i * 1.7) * r * 0.6, Math.sin(i * 2.3) * r * 0.6, 0.12));
      return group(cap, ...rim(32, r * 0.95), ...beads, boss());
    }
    case "ring":
      return group(mesh(new THREE.TorusGeometry(r, 0.02, 4, 40), k.light), mesh(new THREE.TorusGeometry(r * 0.82, 0.03, 4, 8), k.shell), mesh(new THREE.TorusGeometry(r * 1.05, 0.01, 4, 40), k.trim), boss());
    case "rings":
      return group(...[0.45, 0.72, 1].map((t, i) => mesh(new THREE.TorusGeometry(r * t, 0.012 - i * 0.002, 4, 40), i === 1 ? k.trim : k.light, 0, 0, -i * 0.02)), boss());
    case "lantern": {
      const glass = mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, r * 1.3, 8, 1, true), k.clear);
      const caps = [-1, 1].map(side => mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.68, 0.04, 8), k.trim, 0, side * r * 0.66, 0));
      const bars = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (i / 8) * TAU; return mesh(new THREE.CylinderGeometry(0.006, 0.006, r * 1.3, 4), k.trim, Math.cos(a) * r * 0.56, 0, Math.sin(a) * r * 0.56); });
      const flame = sized(mesh(new THREE.IcosahedronGeometry(r * 0.26, 1), k.heart), 1, 1.4, 1);
      const loop = mesh(new THREE.TorusGeometry(0.05, 0.01, 4, 12), k.trim, 0, r * 0.76, 0);
      return group(glass, ...caps, ...bars, flame, loop);
    }
    case "shell": {
      const swirl: THREE.Vector3[] = [];
      for (let i = 0; i <= 80; i += 1) { const t = i / 80, a = t * TAU * 2.6, rr = r * (1 - t * 0.9); swirl.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0.03 + t * 0.12)); }
      const dome = mesh(new THREE.SphereGeometry(r, 30, 12, 0, TAU, 0, Math.PI * 0.42), k.fur, 0, 0, -r * 0.72);
      dome.rotation.x = Math.PI / 2;
      dome.scale.z = 0.8;
      const line = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(swirl), 120, 0.012, 6), k.light);
      const ridge = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(swirl.map(p => p.clone().multiplyScalar(1.03).setZ(p.z - 0.01))), 120, 0.02, 6), k.shell);
      return group(dome, ridge, line, ...rim(32), at(gem(0.035, k.shell, k.trim, k.heart), 0, 0, 0.16));
    }
    case "leaf": {
      const blade = sized(mesh(new THREE.SphereGeometry(1, 17, 11), k.shell), r * 0.75, r * 1.25, 0.04);
      const edge = sized(mesh(new THREE.SphereGeometry(1, 17, 11), k.trim, 0, 0, -0.01), r * 0.79, r * 1.3, 0.03);
      const rib = mesh(lineGeometry(r * 2.1, 0.007), k.light, 0, 0, 0.04);
      const veins = lines(k.light, [-0.5, -0.2, 0.1, 0.4].flatMap(y => [-1, 1].map(side => [side * r * 0.25, y * r * 1.1 + 0.03, 0.035, r * 0.5, -side * 0.85] as const)), 0.005);
      return group(blade, edge, rib, ...veins, at(gem(0.035, k.shell, k.trim, k.heart), 0, -r * 0.55, 0.05));
    }
    case "smoke": {
      const puff = phys(0xf3f6f4, { roughness: 0.9, transparent: true, opacity: 0.82 });
      const rings = [1, 0.66].map((t, i) => mesh(new THREE.TorusGeometry(r * t, r * 0.2 * t, 4, 24), puff, 0, 0, -i * 0.03));
      return group(...rings, mesh(new THREE.TorusGeometry(r * 1.02, 0.007, 4, 40), k.light, 0, 0, 0.05), boss());
    }
    case "sun": {
      const disc = turned(mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.05, 28), k.shell), Math.PI / 2);
      const rays = Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * TAU;
        return at(turned(mesh(crystalGeometry(0.03, i % 2 ? r * 0.42 : r * 0.6, 4), k.shell), 0, 0, a - Math.PI / 2), Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7, 0);
      });
      return group(disc, ...rays, ...rim(28, r * 0.72), boss(r * 0.26));
    }
    case "starmap": {
      const disc = turned(mesh(new THREE.CylinderGeometry(r, r, 0.05, 30), std(0x101a3a, 0.3, 0.3, { envMapIntensity: 1.2 })), Math.PI / 2);
      const stars: V3[] = Array.from({ length: 11 }, (_, i) => { const a = hash(i * 3.1) * TAU, rr = Math.sqrt(hash(i * 7.7)) * r * 0.82; return [Math.cos(a) * rr, Math.sin(a) * rr, 0.035]; });
      const dots = stars.map(([x, y, z], i) => sized(mesh(new THREE.OctahedronGeometry(i % 3 ? 0.012 : 0.02, 0), k.heart, x, y, z), 1, 1, 0.4));
      const links = [[0, 3], [3, 5], [5, 1], [1, 7], [2, 4], [4, 8], [8, 6]].map(([a, b]) => beam(k.light, stars[a], stars[b], 0.004));
      return group(disc, ...rim(30), ...dots, ...links);
    }
    case "cloud": {
      const puff = phys(0xffffff, { roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0xdbe8ff) });
      const balls = [[0, 0, 0.3], [-0.6, -0.1, 0.24], [0.6, -0.1, 0.24], [-0.3, 0.3, 0.22], [0.32, 0.28, 0.22], [0, -0.35, 0.22]].map(([x, y, rr]) => mesh(new THREE.SphereGeometry(rr * r * 1.9, 11, 7), puff, x * r, y * r, 0));
      const bolt = weapon("bolt", k, 0.34).object;
      bolt.position.set(-0.02, -0.15, r * 0.6);
      bolt.rotation.z = -0.25;
      return group(...balls, bolt);
    }
    case "scroll": {
      const sheet = mesh(new THREE.PlaneGeometry(r * 1.4, r * 1.6), phys(0xfbf6ea, { roughness: 0.7, side: THREE.DoubleSide }));
      const rollers = [-1, 1].map(side => turned(mesh(new THREE.CylinderGeometry(0.034, 0.034, r * 1.6, 14), k.trim, 0, side * r * 0.82, 0.02), 0, 0, Math.PI / 2));
      const knobs = [-1, 1].flatMap(side => [-1, 1].map(end => mesh(new THREE.OctahedronGeometry(0.03, 0), k.shell, end * r * 0.84, side * r * 0.82, 0.02)));
      const colours = extra.colours ?? [k.c.glow];
      const rows = colours.map((c, i) => mesh(lineGeometry(r * 1.0, 0.008), energy(c, 1.4), 0, r * 0.6 - (i + 0.5) * (r * 1.2 / colours.length), 0.01).rotateZ(Math.PI / 2));
      return group(sheet, ...rollers, ...knobs, ...rows);
    }
  }
}

// ----------------------------------------------------------------- wings

export type WingKind = "crystal" | "bat" | "membrane" | "insect" | "stained" | "jewel" | "flame" | "fin" | "cloud" | "star";

/** A scalloped hand of a wing, shoulder at the origin, out along +X, in the X-Y plane. */
function handShape(points: ReadonlyArray<readonly [number, number]>, wrist: readonly [number, number], scallop: number) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(wrist[0], wrist[1]);
  points.forEach(([x, y], i) => {
    if (i === 0) { shape.lineTo(x, y); return; }
    const [px, py] = points[i - 1];
    // The hem between two fingers hangs in toward the wrist.
    const mx = (px + x) / 2, my = (py + y) / 2;
    shape.quadraticCurveTo(mx + (wrist[0] - mx) * scallop, my + (wrist[1] - my) * scallop, x, y);
  });
  const [lx, ly] = points[points.length - 1];
  shape.quadraticCurveTo(lx * 0.4, ly * 0.4 + 0.05, 0, -0.04);
  shape.lineTo(0, 0);
  return shape;
}

/** Gives a flat geometry uv from its own bounds. */
function boxUv(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const p = geometry.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 1) {
    uv[i * 2] = (p.getX(i) - min.x) / Math.max(1e-6, max.x - min.x);
    uv[i * 2 + 1] = (p.getY(i) - min.y) / Math.max(1e-6, max.y - min.y);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}

const stainedCache = new Map<string, THREE.DataTexture>();
/** Stained glass: cells of its colours between dark lead, painted once. */
function stainedGlass(colours: readonly number[]): THREE.DataTexture {
  const key = colours.join(",");
  const kept = stainedCache.get(key);
  if (kept) return kept;
  const W = 128, H = 96, data = new Uint8Array(W * H * 4);
  const seeds = Array.from({ length: 26 }, (_, i) => [hash(i * 1.37) * W, hash(i * 2.91 + 4) * H] as const);
  const tint = colours.map(c => new THREE.Color(c));
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    let best = 1e9, next = 1e9, which = 0;
    seeds.forEach(([sx, sy], i) => {
      const d = Math.hypot(x - sx, (y - sy) * 1.2);
      if (d < best) { next = best; best = d; which = i; } else if (d < next) next = d;
    });
    const lead = next - best < 2.2 || x < 2 || y < 2 || x > W - 3 || y > H - 3;
    const c = tint[which % tint.length];
    const light = 0.82 + 0.18 * (1 - best / 26);
    const i = (y * W + x) * 4;
    data[i] = lead ? 26 : Math.min(255, c.r * 255 * light);
    data[i + 1] = lead ? 22 : Math.min(255, c.g * 255 * light);
    data[i + 2] = lead ? 30 : Math.min(255, c.b * 255 * light);
    data[i + 3] = 255;
  }
  const map = new THREE.DataTexture(data, W, H);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  stainedCache.set(key, map);
  return map;
}

/**
 * One wing, its shoulder at the origin, reaching out along +X for `side` 1
 * (mirrored for -1), about `span` long. Turn it about Y to fold it back.
 */
/** The arm a bird's wing hangs from, in its own plumage, out of its shoulder (a bare rod there read as a bar it carried). */
const wingArm = (k: Kit) => group(...limb([[-0.06, -0.02, -0.01, 0.06], [0.12, 0.06, -0.01, 0.055], [0.3, 0.12, 0, 0.042], [0.46, 0.13, 0, 0.026]], [[k.fur, Infinity]]));

export function wing(kind: WingKind, k: Kit, side: -1 | 1, span = 1, o: { colours?: readonly number[]; membrane?: THREE.Material } = {}): THREE.Group {
  const out = group();
  switch (kind) {
    case "crystal": {
      for (let i = 0; i < 4; i += 1) {
        const feather = mesh(new THREE.OctahedronGeometry(1, 0), k.clear, 0.22 + i * 0.17, 0.06 - i * 0.07, -i * 0.01);
        feather.scale.set(0.42 - i * 0.05, 0.065, 0.02);
        feather.rotation.z = 0.55 - i * 0.32;
        out.add(feather, at(turned(mesh(lineGeometry(0.5 - i * 0.07, 0.005), k.light), 0, 0, 0.55 - i * 0.32 - Math.PI / 2), 0.22 + i * 0.17, 0.06 - i * 0.07, 0.015));
      }
      out.add(wingArm(k));
      break;
    }
    case "bat":
    case "membrane": {
      const dragon = kind === "membrane";
      const tips: Array<readonly [number, number]> = dragon ? [[0.95, 0.18], [0.86, -0.22], [0.62, -0.46], [0.32, -0.5]] : [[0.92, 0.02], [0.8, -0.36], [0.5, -0.52], [0.22, -0.44]];
      const wrist = dragon ? [0.4, 0.32] as const : [0.34, 0.16] as const;
      const shape = handShape(tips, wrist, dragon ? 0.28 : 0.4);
      const skin = o.membrane ?? phys(k.c.body, { roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color(k.c.glow), side: THREE.DoubleSide, emissive: k.c.glow, emissiveIntensity: 0.08 });
      out.add(mesh(new THREE.ShapeGeometry(shape, 10), skin));
      out.add(beam(k.dark, [0, 0, 0.004], [wrist[0], wrist[1], 0.004], 0.022));
      for (const [x, y] of tips) out.add(beam(k.dark, [wrist[0], wrist[1], 0.006], [x, y, 0.006], 0.011), beam(k.light, [wrist[0], wrist[1], 0.012], [x * 0.97 + wrist[0] * 0.03, y * 0.97 + wrist[1] * 0.03, 0.012], 0.004));
      const claw = turned(litCrystal(0.025, 0.1, k.shell, k.heart), 0, 0, -0.5);
      claw.position.set(wrist[0], wrist[1] + 0.02, 0.01);
      out.add(claw);
      if (dragon) for (const [x, y] of tips) out.add(at(turned(mesh(crystalGeometry(0.018, 0.08, 4), k.shell), 0, 0, -Math.atan2(x - wrist[0], y - wrist[1])), x, y, 0.01));
      break;
    }
    case "insect": {
      for (const [x, y, sx, sy, a] of [[0.36, 0.1, 0.42, 0.14, 0.25], [0.3, -0.12, 0.32, 0.12, -0.35]] as const) {
        const lobe = sized(mesh(new THREE.SphereGeometry(1, 16, 8), k.clear, x, y, 0), sx, sy, 0.012);
        lobe.rotation.z = a;
        out.add(lobe, at(turned(mesh(lineGeometry(sx * 1.6, 0.004), k.light), 0, 0, a - Math.PI / 2), x, y, 0.01));
        for (const dv of [-0.35, 0.35]) out.add(at(turned(mesh(lineGeometry(sx * 1.2, 0.003), k.light), 0, 0, a - Math.PI / 2 + dv * 0.3), x + Math.cos(a) * 0.02, y + dv * sy * 0.6, 0.01));
      }
      break;
    }
    case "stained": {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.bezierCurveTo(0.2, 0.42, 0.62, 0.66, 0.9, 0.6);
      shape.bezierCurveTo(1.0, 0.45, 0.86, 0.12, 0.62, 0.04);
      shape.bezierCurveTo(0.8, -0.16, 0.7, -0.5, 0.42, -0.56);
      shape.bezierCurveTo(0.22, -0.5, 0.06, -0.24, 0, 0);
      const geometry = boxUv(new THREE.ShapeGeometry(shape, 18));
      const map = stainedGlass(o.colours ?? [k.c.crystal, k.c.glow, k.c.body, k.c.pale]);
      const glass = phys(0xffffff, { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
      const rim = new THREE.Shape(shape.getPoints(40));
      out.add(mesh(geometry, glass));
      out.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim.getPoints(60).map(p => new THREE.Vector3(p.x, p.y, 0.004)), true), 56, 0.009, 4, true), k.trim));
      for (const [x, y] of [[0.62, 0.38], [0.5, -0.3]] as const) out.add(at(gem(0.035, k.shell, k.trim, k.heart), x, y, 0.012));
      break;
    }
    case "jewel": {
      for (let i = 0; i < 3; i += 1) {
        const blade = mesh(new THREE.OctahedronGeometry(1, 0), k.clear, 0.3 + i * 0.08, 0.08 - i * 0.1, -i * 0.01);
        blade.scale.set(0.5 - i * 0.1, 0.07, 0.016);
        blade.rotation.z = 0.35 - i * 0.28;
        out.add(blade, at(turned(mesh(lineGeometry(0.62 - i * 0.12, 0.005), k.light), 0, 0, 0.35 - i * 0.28 - Math.PI / 2), 0.3 + i * 0.08, 0.08 - i * 0.1, 0.012));
      }
      out.add(at(gem(0.035, k.shell, k.trim, k.heart), 0.08, 0.02, 0.02));
      break;
    }
    case "flame": {
      const fire = std(0xfff2d8, 0, 0.3, { emissive: k.c.glow, emissiveIntensity: 1.25, transparent: true, opacity: 0.9 });
      for (let i = 0; i < 6; i += 1) {
        const a = 0.75 - i * 0.3;
        const feather = mesh(flameGeometry(), i % 2 ? fire : k.shell, Math.cos(a) * (0.32 + i * 0.03), Math.sin(a) * (0.32 + i * 0.03), -i * 0.01);
        feather.scale.set(0.14, 0.42 + Math.sin((i / 5) * Math.PI) * 0.12, 0.05);
        feather.rotation.z = a - Math.PI / 2;
        out.add(feather);
      }
      out.add(wingArm(k));
      break;
    }
    case "fin": {
      const webbing = mesh(new THREE.CircleGeometry(0.62, 24, -0.15, 1.35), k.clear);
      out.add(webbing);
      for (let i = 0; i < 6; i += 1) {
        const a = -0.12 + (i / 5) * 1.28;
        out.add(beam(k.light, [0, 0, 0.004], [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.004], 0.006));
        out.add(at(turned(mesh(crystalGeometry(0.014, 0.1, 4), k.shell), 0, 0, a - Math.PI / 2), Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.004));
      }
      break;
    }
    case "cloud": {
      const puff = phys(0xffffff, { roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0xdbe8ff) });
      for (let i = 0; i < 7; i += 1) {
        const t = i / 6;
        out.add(mesh(new THREE.SphereGeometry(0.13 - t * 0.04, 9, 6), puff, 0.12 + t * 0.62, 0.12 + Math.sin(t * Math.PI) * 0.12 - t * 0.12, 0));
        if (i % 2) out.add(mesh(new THREE.SphereGeometry(0.1 - t * 0.03, 8, 6), puff, 0.14 + t * 0.56, -0.06 - t * 0.04, -0.02));
      }
      out.add(at(gem(0.03, k.shell, k.trim, k.heart), 0.3, 0.06, 0.12));
      break;
    }
    case "star": {
      const points: V3[] = [[0.1, 0.05, 0], [0.34, 0.22, 0], [0.6, 0.3, 0], [0.88, 0.22, 0], [0.7, -0.02, 0], [0.5, -0.24, 0], [0.24, -0.2, 0]];
      points.forEach(([x, y, z], i) => out.add(sized(mesh(new THREE.OctahedronGeometry(i === 3 ? 0.04 : 0.025, 0), k.heart, x, y, z), 1, 1, 0.5)));
      for (let i = 0; i < points.length; i += 1) out.add(beam(k.light, points[i], points[(i + 1) % points.length], 0.005));
      out.add(beam(k.light, points[1], points[5], 0.004), beam(k.light, points[2], points[4], 0.004));
      const veil = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
      out.add(mesh(new THREE.ShapeGeometry(veil), k.clear));
      break;
    }
  }
  out.scale.set(side * span, span, span);
  return out;
}

/** A pair of wings at a back, each in a pivot that turns: the soul opens and folds them. */
export function wings(kind: WingKind, k: Kit, o: { at: V3; span: number; spread?: number; tilt?: number; back?: number; colours?: readonly number[]; membrane?: THREE.Material }) {
  return ([-1, 1] as const).map(side => {
    const one = wing(kind, k, side, o.span, { colours: o.colours, membrane: o.membrane });
    const pivot = group(one);
    pivot.position.set(side * (o.spread ?? 0.12) + o.at[0], o.at[1], o.at[2]);
    pivot.rotation.set(o.tilt ?? 0, side * (o.back ?? 0.45), side * 0.12);
    return { pivot, side };
  });
}

// ----------------------------------------------------------------- crowns

export type CrownKind = "spires" | "gem" | "prism" | "moon" | "tower" | "flower" | "horns" | "flame" | "bolt" | "stars";

/** A crown for a head of radius about 0.5. */
export function crown(kind: CrownKind, k: Kit): THREE.Group {
  const band = turned(mesh(new THREE.TorusGeometry(0.3, 0.018, 4, 24), k.trim, 0, 0.36, 0.04), Math.PI / 2 - 0.35);
  switch (kind) {
    case "spires":
    case "gem":
      return group(band, ...[-2, -1, 0, 1, 2].map(i => turned(litCrystal(0.04, 0.2 + (2 - Math.abs(i)) * (kind === "spires" ? 0.09 : 0.05), k.shell, k.heart), 0, 0, -i * 0.22).translateX(i * 0.1).translateY(0.42 - Math.abs(i) * 0.03).translateZ(0.12)), at(gem(0.05, k.shell, k.trim, k.heart), 0, 0.34, 0.44));
    case "prism":
      return group(band, ...[-3, -2, -1, 0, 1, 2, 3].map(i => {
        const prism = mesh(new THREE.CylinderGeometry(0, 0.05, 0.3 + (3 - Math.abs(i)) * 0.06, 3), crystal(new THREE.Color().setHSL(((i + 3) / 7) * 0.85, 0.75, 0.68).getHex(), k.c.glow, 0.5, 0.8));
        prism.position.set(i * 0.08, 0.5 - Math.abs(i) * 0.03, 0.1);
        prism.rotation.z = -i * 0.18;
        return prism;
      }));
    case "moon": {
      const moon = mesh(new THREE.TorusGeometry(0.16, 0.035, 4, 24, Math.PI * 1.3), k.shell, 0, 0.56, 0.12);
      moon.rotation.z = -Math.PI * 0.15 + Math.PI;
      return group(band, moon, mesh(new THREE.TorusGeometry(0.17, 0.008, 4, 24, Math.PI * 1.3), k.light, 0, 0.56, 0.13).rotateZ(-Math.PI * 0.15 + Math.PI), at(gem(0.04, k.shell, k.trim, k.heart), 0, 0.38, 0.4));
    }
    case "tower":
      return group(band, ...[-1, 0, 1].map(i => group(
        mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.18 + (i ? 0 : 0.08), 8), k.shell, i * 0.15, 0.5 + (i ? 0 : 0.04), 0.1),
        mesh(new THREE.ConeGeometry(0.075, 0.12, 8), k.trim, i * 0.15, 0.65 + (i ? 0 : 0.08), 0.1),
        mesh(new THREE.BoxGeometry(0.03, 0.04, 0.01), k.heart, i * 0.15, 0.48, 0.16),
      )));
    case "flower":
      return group(band, ...[0, 1, 2, 3, 4].map(i => { const a = (i / 5) * TAU; return sized(mesh(new THREE.SphereGeometry(1, 10, 8), k.shell, Math.cos(a) * 0.08, 0.52 + Math.sin(a) * 0.08, 0.16), 0.06, 0.03, 0.02).rotateZ(a); }), at(gem(0.04, k.shell, k.trim, k.heart), 0, 0.52, 0.18));
    case "horns":
      return group(...[-1, 1].map(side => {
        const horn = new THREE.Group();
        for (let i = 0; i < 4; i += 1) horn.add(at(turned(mesh(crystalGeometry(0.06 - i * 0.012, 0.2), k.shell), 0, 0, -side * (0.3 + i * 0.25)), side * (0.2 + i * 0.07), 0.38 + i * 0.12, -0.04 - i * 0.04));
        return horn;
      }));
    case "flame": {
      const fire = std(0xfff2d8, 0, 0.3, { emissive: k.c.glow, emissiveIntensity: 1.3, transparent: true, opacity: 0.92 });
      return group(band, ...[-2, -1, 0, 1, 2].map(i => sized(mesh(flameGeometry(), Math.abs(i) % 2 ? fire : k.shell, i * 0.09, 0.56 - Math.abs(i) * 0.04, 0.06), 0.09, 0.24 - Math.abs(i) * 0.03, 0.05).rotateZ(-i * 0.2)));
    }
    case "bolt":
      return group(band, ...[-1, 1].map(side => at(turned(weapon("bolt", k, 0.28).object, 0, 0, -side * 0.5), side * 0.14, 0.4, 0.08)), at(gem(0.05, k.shell, k.trim, k.heart), 0, 0.36, 0.42));
    case "stars":
      return group(band, ...[-2, -1, 0, 1, 2].map(i => sized(mesh(new THREE.OctahedronGeometry(0.05 + (2 - Math.abs(i)) * 0.012, 0), k.heart, i * 0.12, 0.5 - Math.abs(i) * 0.04, 0.1), 1, 1.3, 0.5)), ...[-2, -1, 0, 1].map(i => beam(k.light, [i * 0.12, 0.5 - Math.abs(i) * 0.04, 0.1], [(i + 1) * 0.12, 0.5 - Math.abs(i + 1) * 0.04, 0.1], 0.004)));
  }
}

// ----------------------------------------------------------------- bodies

export type Lower = "legs" | "tentacles" | "fishtail" | "foot";
export type Limb = { tendril: Tendril; bend: number; wave: number; phase: number; curl?: number; sway?: number };

/** Sucker cups down one side of a tentacle (a texture that runs along it). */
function suckered(colour: number, cups: number) {
  const stops: Array<[number, number]> = [];
  for (let i = 0; i <= cups * 2; i += 1) stops.push([i / (cups * 2), i % 2 ? new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.45).getHex() : colour]);
  return stops;
}

/** A tentacle's material, banded with cups toward the tip, and a glow at it. */
export function tentacleMaterial(k: Kit, cups = 9) {
  return tailMaterial(suckered(k.c.body, cups), k.c.glow, 0.3);
}

export type Warrior = {
  front: THREE.Group;
  body: THREE.Group;
  swordArm: THREE.Group;
  shieldArm: THREE.Group;
  limbs: Limb[];
  /** Where its head goes, and its back. */
  neck: V3;
  back: V3;
};

/**
 * A point a limb passes through: where it is and how thick it is there, `r`
 * across and `r * depth` the other way (front to back on an upright limb,
 * top to bottom on a foot).
 */
export type Joint = readonly [x: number, y: number, z: number, r: number, depth?: number];

const LIMB_SIDE = new THREE.Vector3(1, 0, 0);

/**
 * One limb as one skin (Chi, 2026-12-12: 關節和關節應該要連結在一起): a
 * smooth tube through its joints, from inside the body it grows out of to a
 * rounded end, thick where the muscle is and narrowing at each joint between,
 * with no crease or gap anywhere along it. `coats` says where its coat
 * changes, `[material, until]` with `until` counted in joints (2.5 is half
 * way from the third joint to the fourth): the pieces share the ring where
 * they meet, so a sock begins on the same skin, not a sleeve over it.
 *
 * Joints run along a limb bending in its own Y-Z plane (as legs and arms
 * do here), so each ring is laid across X.
 */
export function limb(joints: readonly Joint[], coats: ReadonlyArray<readonly [THREE.Material, number]>, o: { rings?: number; radial?: number; caps?: number; open?: boolean } = {}): THREE.Mesh[] {
  const ringsPer = o.rings ?? 3, radial = o.radial ?? 10, caps = o.caps ?? 2;
  const spans = joints.length - 1;
  const curve = new THREE.CatmullRomCurve3(joints.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, "centripetal");
  // Thickness between two joints eases from one to the other, so each joint
  // and each muscle is a smooth crest or waist, never a step.
  const size = (s: number) => {
    const i = Math.min(spans - 1, Math.floor(s)), f = s - i, w = (1 - Math.cos(Math.PI * f)) / 2;
    const [, , , r0, d0 = 1] = joints[i], [, , , r1, d1 = 1] = joints[i + 1];
    return [mix(r0, r1, w), mix(d0, d1, w)] as const;
  };
  type Ring = { at: THREE.Vector3; along: THREE.Vector3; r: number; depth: number; cap: number; s: number };
  const rings: Ring[] = [];
  const end = (s: number) => {
    const t = s / spans, at = curve.getPoint(t), along = curve.getTangent(t);
    const [r, depth] = size(s);
    return { at, along, r, depth, s };
  };
  // A rounded end before the first joint (unless it is out of sight, inside
  // the body: `open`) and after the last.
  const first = end(0), last = end(spans);
  for (let c = o.open ? 0 : caps; c >= 1; c -= 1) {
    const phi = (c / caps) * (Math.PI / 2);
    rings.push({ at: first.at.clone().addScaledVector(first.along, -Math.sin(phi) * first.r), along: first.along, r: first.r * Math.cos(phi), depth: first.depth, cap: -1, s: 0 });
  }
  for (let k = 0; k <= spans * ringsPer; k += 1) {
    const s = k / ringsPer, t = s / spans;
    const [r, depth] = size(s);
    rings.push({ at: curve.getPoint(t), along: curve.getTangent(t), r, depth, cap: 0, s });
  }
  for (let c = 1; c <= caps; c += 1) {
    const phi = (c / caps) * (Math.PI / 2);
    rings.push({ at: last.at.clone().addScaledVector(last.along, Math.sin(phi) * last.r), along: last.along, r: last.r * Math.cos(phi), depth: last.depth, cap: 1, s: spans });
  }
  const positions: number[] = [], uvs: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  rings.forEach((ring, i) => {
    a.crossVectors(ring.along, LIMB_SIDE);
    if (a.lengthSq() < 1e-6) a.set(0, 0, 1);
    a.normalize();
    b.crossVectors(a, ring.along).normalize();
    for (let j = 0; j <= radial; j += 1) {
      const angle = (j / radial) * TAU;
      const p = ring.at.clone().addScaledVector(b, Math.cos(angle) * ring.r).addScaledVector(a, Math.sin(angle) * ring.r * ring.depth);
      positions.push(p.x, p.y, p.z);
      uvs.push(i / (rings.length - 1), j / radial);
    }
  });
  const whole = new THREE.BufferGeometry();
  whole.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const indices: number[] = [];
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const p = i * (radial + 1) + j, q = p + radial + 1;
      indices.push(p, p + 1, q, q, p + 1, q + 1);
    }
  }
  whole.setIndex(indices);
  whole.computeVertexNormals();
  const normals = whole.attributes.normal as THREE.BufferAttribute;
  rings.forEach((ring, i) => {
    const o0 = i * (radial + 1), o1 = o0 + radial;
    if ((i === 0 && !o.open) || i === rings.length - 1) {
      // Its two poles look straight out along it.
      const out = ring.along.clone().multiplyScalar(i === 0 ? -1 : 1);
      for (let j = 0; j <= radial; j += 1) normals.setXYZ(o0 + j, out.x, out.y, out.z);
      return;
    }
    // Where a ring closes on itself its two copies of a point share one normal.
    const n = new THREE.Vector3(normals.getX(o0) + normals.getX(o1), normals.getY(o0) + normals.getY(o1), normals.getZ(o0) + normals.getZ(o1)).normalize();
    normals.setXYZ(o0, n.x, n.y, n.z);
    normals.setXYZ(o1, n.x, n.y, n.z);
  });
  // One mesh for each coat, cut at a ring, so they meet edge to edge.
  const ringAt = (until: number) => {
    let best = rings.length - 1;
    for (let i = 0; i < rings.length; i += 1) if (rings[i].cap === 0 && rings[i].s >= until - 1e-6) { best = i; break; }
    return best;
  };
  const meshes: THREE.Mesh[] = [];
  let from = 0;
  coats.forEach(([material, until], n) => {
    const to = n === coats.length - 1 ? rings.length - 1 : ringAt(until);
    if (to <= from) return;
    const piece = new THREE.BufferGeometry();
    const slice = (attribute: THREE.BufferAttribute, size: number) =>
      new THREE.Float32BufferAttribute((attribute.array as Float32Array).slice(from * (radial + 1) * size, (to + 1) * (radial + 1) * size), size);
    piece.setAttribute("position", slice(whole.attributes.position as THREE.BufferAttribute, 3));
    piece.setAttribute("normal", slice(normals, 3));
    piece.setAttribute("uv", new THREE.Float32BufferAttribute(uvs.slice(from * (radial + 1) * 2, (to + 1) * (radial + 1) * 2), 2));
    const local: number[] = [];
    for (let i = 0; i < to - from; i += 1) {
      for (let j = 0; j < radial; j += 1) {
        const p = i * (radial + 1) + j, q = p + radial + 1;
        local.push(p, p + 1, q, q, p + 1, q + 1);
      }
    }
    piece.setIndex(local);
    const part = new THREE.Mesh(piece, material);
    // Its rings, for the one skin (skin/): round cones through them make the same tube.
    part.userData.sweep = rings.slice(from, to + 1).filter(ring => ring.cap === 0).map(ring => [ring.at.x, ring.at.y, ring.at.z, ring.r * mix(1, ring.depth, 0.5)]);
    meshes.push(part);
    from = to;
  });
  whole.dispose();
  return meshes;
}

/**
 * A paw at the end of a limb: a soft pad with its toes (or fingers) round
 * its front edge, each a little apart, curled down as a paw rests or grips.
 * At the origin, facing +Z, its sole at y = -size * 0.45.
 */
export function paw(material: THREE.Material, size: number, o: { toes?: number; grip?: boolean; hoof?: boolean } = {}) {
  if (o.hoof) {
    // A cloven hoof: two halves, hard and a little shiny, the cleft between.
    return group(...[-1, 1].map(side => {
      const half = sized(mesh(new THREE.SphereGeometry(size * 0.62, 7, 5), material, side * size * 0.34, -size * 0.12, size * 0.18), 0.85, 0.75, 1.25);
      half.rotation.y = side * 0.18;
      return half;
    }));
  }
  const toes = o.toes ?? 4;
  const pad = sized(mesh(new THREE.SphereGeometry(size, 8, 6), material), 1, 0.62, 1.08);
  const parts: THREE.Object3D[] = [pad];
  for (let i = 0; i < toes; i += 1) {
    const u = toes === 1 ? 0 : i / (toes - 1) - 0.5;
    const a = u * (toes > 3 ? 1.5 : 1.2);
    const toe = sized(mesh(new THREE.SphereGeometry(size * 0.36, 6, 4), material, Math.sin(a) * size * 0.78, o.grip ? -size * 0.18 : -size * 0.12, Math.cos(a) * size * 0.82), 1, 0.85, 1.15);
    toe.rotation.y = a;
    if (o.grip) toe.rotation.x = 0.6;
    parts.push(toe);
  }
  return group(...parts);
}

/** How a knight stands, after its own kind (Chi, 2026-12-14: 騎士各自的體型, not one human body with nineteen heads). */
export type Stance = "beast" | "hoofed" | "bird" | "insect" | "crab";
type LegPlan = { joints: readonly Joint[]; sock: number; foot: V3; knee: V3; greave: V3; lean: number; shin: number };
export const LEGS: Record<Stance, LegPlan> = {
  // Up on its toes: the knee forward, the hock back.
  beast: { joints: [[0.11, 0.76, 0, 0.12], [0.155, 0.6, 0.04, 0.135, 1.15], [0.17, 0.44, 0.1, 0.092], [0.17, 0.31, 0.03, 0.068, 1.1], [0.17, 0.2, -0.045, 0.058], [0.17, 0.11, -0.005, 0.055], [0.17, 0.07, 0.04, 0.066, 0.9]], sock: 3.3, foot: [0.17, 0.055, 0.07], knee: [0.17, 0.45, 0.195], greave: [0.17, 0.3, 0.1], lean: 0.6, shin: 0.072 },
  hoofed: { joints: [[0.11, 0.78, 0, 0.12], [0.15, 0.62, 0.04, 0.128, 1.15], [0.16, 0.47, 0.09, 0.078], [0.16, 0.36, 0.03, 0.05], [0.16, 0.25, -0.045, 0.047], [0.16, 0.14, -0.01, 0.038], [0.16, 0.07, 0.03, 0.046]], sock: 3.6, foot: [0.16, 0.06, 0.05], knee: [0.16, 0.475, 0.17], greave: [0.16, 0.33, 0.075], lean: 0.6, shin: 0.058 },
  // Feathered to the knee, then a thin scaled shank.
  bird: { joints: [[0.1, 0.78, 0, 0.13], [0.145, 0.62, 0.03, 0.14, 1.1], [0.155, 0.47, 0.075, 0.082], [0.155, 0.38, 0.06, 0.042], [0.155, 0.23, -0.045, 0.036], [0.155, 0.11, 0.005, 0.034], [0.155, 0.06, 0.03, 0.042]], sock: 2.6, foot: [0.155, 0.05, 0.06], knee: [0.155, 0.45, 0.16], greave: [0.155, 0.31, 0.06], lean: 0.55, shin: 0.048 },
  insect: { joints: [[0.08, 0.76, 0, 0.07], [0.17, 0.64, 0.05, 0.066], [0.215, 0.48, 0.085, 0.05], [0.2, 0.3, 0.02, 0.04], [0.19, 0.14, 0, 0.034], [0.19, 0.07, 0.03, 0.04]], sock: 2.2, foot: [0.19, 0.05, 0.055], knee: [0.215, 0.49, 0.14], greave: [0.2, 0.32, 0.075], lean: 0.2, shin: 0.05 },
  crab: { joints: [[0.12, 0.7, 0, 0.08], [0.23, 0.6, 0.04, 0.08], [0.27, 0.44, 0.07, 0.064], [0.24, 0.27, 0.03, 0.052], [0.22, 0.13, 0.01, 0.042], [0.22, 0.07, 0.03, 0.046]], sock: 2.6, foot: [0.22, 0.05, 0.05], knee: [0.27, 0.45, 0.135], greave: [0.25, 0.3, 0.09], lean: 0.2, shin: 0.06 },
};

/** A knight's leg on one side (-1 or 1), from inside its hip to its toes, after its kind. */
export function stanceLeg(plan: LegPlan, side: number, slim: number, fur: THREE.Material, sock: THREE.Material) {
  return limb(plan.joints.map(([x, y, z, r, depth]) => [side * x, y, z, r * slim, depth] as const), [[fur, plan.sock], [sock, Infinity]], { open: true });
}

/**
 * An arm hanging from a shoulder at the origin, `side` -1 or 1, from inside
 * the body beside it down to its paw at (0, -0.45, 0.14), bent forward at the
 * elbow and its fingers curled to hold.
 */
export function armOf(side: number, slim: number, fur: THREE.Material, sock: THREE.Material, hoof = false) {
  const tube = limb([
    [-side * 0.11, 0.03, 0, 0.075 * slim],
    [0, -0.02, 0, 0.085 * slim],
    [0, -0.13, 0.005, 0.074 * slim, 1.05],
    [0, -0.24, 0.0, 0.056 * slim],
    [0, -0.32, 0.045, 0.064 * slim, 1.05],
    [0, -0.4, 0.105, 0.048 * slim],
  ], [[fur, 3.4], [sock, Infinity]], { open: true });
  const hand = turned(at(paw(sock, 0.07, { toes: 4, grip: true, hoof }), 0, -0.45, 0.14), -0.7);
  return [...tube, hand];
}

/** A knight's trunk after its kind, hips to shoulders, in the knight's own frame: its coat and its pale front. */
export function knightBody(stance: Stance, slim: number, coats: { torso: THREE.Material; front: THREE.Material; hand: THREE.Material; limb?: THREE.Material }) {
  const { torso: torsoMat, front: frontMat, hand: handMat } = coats;
  // Deep in the chest and broad at the shoulder, drawn in at the waist: each kind in its own measure.
  const ball = (material: THREE.Material, where: V3, size: V3) => sized(mesh(new THREE.SphereGeometry(1, 16, 12), material, ...where), ...size);
  const waist = stance === "insect" ? 0.13 : stance === "crab" ? 0.24 : 0.185;
  const ribs: V3 = stance === "crab" ? [0.36, 0.22, 0.24] : stance === "bird" ? [0.29, 0.27, 0.27] : stance === "insect" ? [0.26, 0.2, 0.22] : [0.31, 0.25, 0.235];
  const torso = group(
    mesh(new THREE.CapsuleGeometry(waist * slim, 0.42, 3, 14), torsoMat, 0, 0.92, 0),
    ball(torsoMat, [0, 1.07, 0], [ribs[0] * slim, ribs[1], ribs[2]]),
    ball(torsoMat, [0, 0.74, -0.01], [0.225 * slim, 0.15, 0.185]),
    ...[-1, 1].map(side => ball(torsoMat, [side * 0.27, 1.17, 0], [0.12, 0.11, 0.12])),
  );
  const chest = group(ball(frontMat, [0, 1.0, 0.1], [0.2 * slim, 0.24, 0.135]), ball(frontMat, [0, 0.8, 0.07], [0.14 * slim, 0.14, 0.13]));
  if (stance === "insect") {
    // Its abdomen hangs behind in bands, and a second pair of arms is held in at its waist.
    const bands = [[0.7, -0.17, 0.15], [0.56, -0.27, 0.165], [0.42, -0.34, 0.14], [0.31, -0.37, 0.09]];
    torso.add(...bands.map(([y, z, r], i) => ball(i % 2 ? frontMat : torsoMat, [0, y, z], [r, r * 0.72, r])));
    for (const side of [-1, 1]) torso.add(...limb([[side * 0.1, 0.94, 0.04, 0.045], [side * 0.27, 0.86, 0.08, 0.042], [side * 0.25, 0.8, 0.2, 0.032], [side * 0.14, 0.83, 0.27, 0.026]], [[coats.limb ?? torsoMat, 1.6], [handMat, Infinity]]));
  }
  if (stance === "crab") for (const side of [-1, 1]) for (const i of [0, 1]) {
    // Two walking legs arch out at each flank and come down to their points.
    torso.add(...limb([[side * 0.14, 0.8 - i * 0.08, -0.06, 0.07], [side * (0.42 + i * 0.04), 0.92 - i * 0.16, -0.12 - i * 0.04, 0.056], [side * (0.58 + i * 0.02), 0.62 - i * 0.14, -0.12 - i * 0.06, 0.042], [side * (0.6 + i * 0.03), 0.26 - i * 0.1, -0.08 - i * 0.08, 0.014]], [[torsoMat, 2.1], [handMat, Infinity]]));
  }
  return { torso, chest };
}

/**
 * The third form's body, standing (Chi chose it beside her): a torso in its
 * coat with a crystal breastplate and its core, pauldrons, gauntlets, a
 * weapon in its right hand and a shield on its left arm.
 */
export function warrior(k: Kit, o: {
  lower: Lower;
  weapon: THREE.Object3D;
  shield: THREE.Object3D;
  legs?: number;
  /** Arms of the same soft stuff as its tentacles. */
  softArms?: boolean;
  limbMaterial?: THREE.Material;
  torso?: THREE.Material;
  front?: THREE.Material;
  hands?: THREE.Material;
  slim?: number;
  /** Hooves, not paws (a lamb, a fawn). */
  hoof?: boolean;
  /** How it stands; a paw's way unless it says (`hoof` stands as hooved ones do). */
  stance?: Stance;
}): Warrior {
  const torsoMat = o.torso ?? k.fur, frontMat = o.front ?? k.pale, handMat = o.hands ?? k.dark;
  const g = k.g;
  const slim = (o.slim ?? 1) * g.slim;
  const stance: Stance = o.stance ?? (o.hoof ? "hoofed" : "beast");
  const front = group();
  const limbs: Limb[] = [];
  const lowerGroup = group();
  if (o.lower === "legs") {
    for (const side of [-1, 1]) {
      const plan = LEGS[stance];
      const [fx, fy, fz] = plan.foot, [kx, ky, kz] = plan.knee, [gx, gy, gz] = plan.greave;
      lowerGroup.add(...stanceLeg(plan, side, slim, torsoMat, handMat));
      const foot = at(paw(handMat, stance === "bird" || stance === "insect" || stance === "crab" ? 0.062 : 0.085, { toes: 3, hoof: o.hoof }), side * fx, fy, fz);
      // Its greave lies along its shin, whichever way that leans.
      const greave = turned(armour(k, plan.shin, 0.12, 0.04), plan.lean);
      greave.position.set(side * gx, gy, gz);
      const knee = at(gem(0.026, k.shell, k.trim, k.heart), side * kx, ky, kz);
      // Crystal in from its feet, claws on them (Chi: 毛皮從尖端慢慢結晶化 · 長出爪).
      const frost = at(turned(frostSleeve(k, 0.2, plan.shin * 0.82 * slim), -0.4), side * fx, 0.24, -0.04);
      const toes = at(claws(k, stance === "beast" ? 0.07 : 0.052), side * fx, fy - 0.01, fz + 0.08);
      lowerGroup.add(foot, greave, knee, frost, toes);
    }
  } else if (o.lower === "tentacles") {
    const count = o.legs ?? 6;
    const material = o.limbMaterial ?? tentacleMaterial(k);
    for (let i = 0; i < count; i += 1) {
      const a = ((i + 0.5) / count) * TAU;
      const one = new Tendril(material, 0.78, taper(0.085, 0.12), 18, 10);
      const root = group(one.mesh);
      root.position.set(Math.cos(a) * 0.12, 0.66, Math.sin(a) * 0.1);
      // Down, then out along the ground, curling at the tip.
      root.rotation.set(0, -a + Math.PI / 2, Math.PI);
      const limb: Limb = { tendril: one, bend: -1.5, wave: 0.06, phase: i * 0.9, curl: -2.4, sway: 0.08 };
      one.pose(limb.bend, limb.wave, limb.phase, 0, 1, limb.curl);
      lowerGroup.add(root);
      limbs.push(limb);
    }
    lowerGroup.add(at(turned(mesh(new THREE.TorusGeometry(0.17, 0.024, 4, 24), k.trim), Math.PI / 2), 0, 0.68, 0));
  } else if (o.lower === "fishtail") {
    const material = o.limbMaterial ?? torsoMat;
    const one = new Tendril(material, 0.95, t => 0.17 * (1 - t * 0.78) * (t < 0.12 ? 0.9 + t : 1), 18, 14);
    const root = group(one.mesh);
    root.position.set(0, 0.66, 0);
    root.rotation.set(0, Math.PI / 2, Math.PI);
    const limb: Limb = { tendril: one, bend: -1.9, wave: 0.12, phase: 0, curl: -1.2, sway: 0.1 };
    one.pose(limb.bend, limb.wave, limb.phase, 0, 1, limb.curl);
    limbs.push(limb);
    const fin = group(...[-1, 1].map(side => turned(wing("fin", k, side as -1 | 1, 0.5), 0, 0, side * -0.4)));
    fin.name = "tail-fin";
    lowerGroup.add(root, fin);
  } else {
    // A snail's foot: long and low along the ground, wet, its edge lit.
    const foot = sized(mesh(new THREE.CapsuleGeometry(0.16, 0.7, 3, 16), o.limbMaterial ?? torsoMat, 0.12, 0.1, 0), 1, 0.42, 0.9);
    foot.rotation.z = Math.PI / 2;
    const skirt = sized(mesh(new THREE.TorusGeometry(0.42, 0.02, 4, 24), k.light, 0.12, 0.04, 0), 1.05, 0.38, 1);
    skirt.rotation.x = Math.PI / 2;
    const stem = mesh(new THREE.CapsuleGeometry(0.17, 0.3, 3, 10), o.limbMaterial ?? torsoMat, 0, 0.42, 0);
    lowerGroup.add(foot, skirt, stem);
  }
  // Its body: its coat, a pale front, a crystal breastplate edged in platinum with the core in it.
  const { torso, chest } = knightBody(stance, slim, { torso: torsoMat, front: frontMat, hand: handMat, limb: o.limbMaterial });
  const plate = at(armour(k, 0.23, 0.19, 0.1, false), 0, 1.06, 0.205);
  const belt = turned(sized(mesh(new THREE.TorusGeometry(0.235 * slim, 0.022, 4, 24), k.trim, 0, 0.74, 0.0), 1, 0.85, 1), Math.PI / 2);
  const buckle = at(gem(0.032, k.shell, k.trim, k.heart), 0, 0.74, 0.21);
  const heart = at(core(k, 0.05), 0, 1.05, 0.285);
  const body = group(torso, chest, plate, belt, buckle, heart);
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pauldron = at(armour(k, 0.15, 0.1, 0.15, false), side * 0.31, 1.2, 0);
    const spike = turned(litCrystal(0.034, 0.2, k.shell, k.heart), 0, 0, -side * 0.8);
    spike.position.set(side * 0.36, 1.27, 0);
    // One arm from inside its shoulder to its paw, bent at the elbow; its
    // sock from the elbow down.
    const upperMat = o.softArms ? o.limbMaterial ?? torsoMat : torsoMat, lowerMat = o.softArms ? o.limbMaterial ?? torsoMat : handMat;
    const gauntlet = turned(armour(k, 0.08, 0.1, 0.07), -0.75);
    gauntlet.position.set(0, -0.32, 0.105);
    const arm = group(...armOf(side, slim, upperMat, lowerMat, o.hoof), gauntlet);
    if (!o.softArms) {
      const frost = turned(frostSleeve(k, 0.5, 0.068 * slim), -0.25);
      arm.add(frost, at(claws(k, 0.05), 0, -0.5, 0.18));
    }
    // Lines of light along its upper arm once it wears enough of them.
    const armLines: Array<readonly [number, number, number, number, number]> = [[side * 0.06, -0.1, 0.06, 0.12, 0], [-side * 0.05, -0.12, 0.05, 0.1, 0]];
    arm.add(...markings(k, armLines.slice(0, Math.max(0, g.lines - 4))));
    arm.position.set(side * 0.35, 1.16, 0.02);
    arm.rotation.z = side * 0.18;
    body.add(pauldron, spike);
    arms.push(arm);
  }
  const [swordArm, shieldArm] = arms;
  o.weapon.position.set(0, -0.46, 0.16);
  o.weapon.rotation.set(0.5, 0, 0.35);
  swordArm.add(o.weapon);
  o.shield.position.set(0.04, -0.34, 0.2);
  o.shield.rotation.y = 0.35;
  shieldArm.add(o.shield);
  const neck = mesh(new THREE.CapsuleGeometry(0.12, 0.08, 3, 8), frontMat, 0, 1.32, 0.04);
  // Its mane, plates on its shoulders and flanks, and lines of light on its body (Chi, 2026-12-12).
  body.add(at(mane(k, 0.22), 0, 1.3, 0.02));
  body.add(plates(k, [[-0.3, 1.04, 0.14, 0.045, 0.3], [0.3, 1.04, 0.14, 0.045, -0.3], [-0.26, 0.88, 0.16, 0.04, 0.2], [0.26, 0.88, 0.16, 0.04, -0.2], [-0.14, 0.52, 0.12, 0.04, 0], [0.14, 0.52, 0.12, 0.04, 0]]));
  const bodyLines: Array<readonly [number, number, number, number, number]> = [[-0.13, 0.86, 0.215, 0.12, 0.35], [0.13, 0.86, 0.215, 0.12, -0.35], [0, 0.82, 0.22, 0.08, 0], [-0.2, 0.98, 0.17, 0.1, 0.6], [0.2, 0.98, 0.17, 0.1, -0.6]];
  body.add(...markings(k, bodyLines));
  front.add(lowerGroup, body, ...arms, neck);
  return { front, body, swordArm, shieldArm, limbs, neck: [0, 1.6, 0.04], back: [0, 1.1, -0.22] };
}

/** Thrusters on a back: two crystal fins, platinum nozzles, and where their light goes. */
export function thrusters(k: Kit, back: V3) {
  const parts: THREE.Object3D[] = [];
  const jets: V3[] = [];
  for (const side of [-1, 1]) {
    const fin = turned(litCrystal(0.06, 0.42, k.shell, k.heart), -0.55, 0, -side * 0.35);
    fin.position.set(back[0] + side * 0.14, back[1] + 0.02, back[2]);
    const nozzle = mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.1, 14, 1, true), k.trim, back[0] + side * 0.18, back[1] - 0.12, back[2] - 0.08);
    nozzle.rotation.x = 0.5;
    parts.push(fin, nozzle);
    jets.push([back[0] + side * 0.18, back[1] - 0.2, back[2] - 0.12]);
  }
  return { parts, jets };
}

/**
 * A four-legged body lying along +X: its chest toward +X, its hip at -X, its
 * belly at y = -girth. One smooth turned profile (haunch, waist, ribs,
 * shoulders), not capsules and balls stuck together, with its belly in the
 * second colour tucked under it and its hind leg folded at its side.
 */
export function lyingBody(k: Kit, o: { length: number; girth: number; belly?: THREE.Material; socks?: THREE.Material; fur?: THREE.Material }) {
  const fur = o.fur ?? k.fur, belly = o.belly ?? k.pale, socks = o.socks ?? k.dark;
  const l = o.length * k.g.limb, gr = o.girth * k.g.slim;
  // Radius along the body, hip (0) to chest (1).
  const profile: Array<[number, number]> = [[0, 0.05], [0.04, 0.62], [0.12, 0.95], [0.24, 1.02], [0.42, 0.86], [0.6, 0.9], [0.78, 1.05], [0.9, 0.98], [0.97, 0.7], [1, 0.08]];
  const span = l + gr * 2;
  const points = profile.map(([t, r]) => new THREE.Vector2(Math.max(0.0005, r * gr), t * span - span / 2));
  const shape = new THREE.LatheGeometry(points, 28);
  const torso = sized(turned(mesh(shape, fur, 0, 0, 0), 0, 0, -Math.PI / 2), 1, 1, 0.92);
  const under = sized(turned(mesh(new THREE.LatheGeometry(points.map(p => new THREE.Vector2(p.x * 0.86, p.y * 0.92)), 20), belly, 0, -gr * 0.22, 0.02), 0, 0, -Math.PI / 2), 1, 0.9, 0.84);
  // Its hind legs folded at its sides: the round of the thigh, the knee forward, the hock back, the foot along the ground.
  const hind = [1, -1].flatMap(side => {
    const z = (v: number) => side * gr * v;
    const thigh = sized(mesh(new THREE.SphereGeometry(gr * 0.6, 12, 9), fur, -l * 0.34, -gr * 0.22, z(0.6)), 1.2, 1, 0.66);
    const leg = limb([
      [-l * 0.34, -gr * 0.1, z(0.7), gr * 0.42],
      [-l * 0.16, -gr * 0.3, z(0.92), gr * 0.34],
      [-l * 0.3, -gr * 0.66, z(0.96), gr * 0.24],
      [-l * 0.42, -gr * 0.82, z(0.94), gr * 0.2],
      [-l * 0.24, -gr * 0.88, z(1), gr * 0.2],
      [-l * 0.1, -gr * 0.88, z(1.02), gr * 0.23],
    ], [[fur, 2.6], [socks, Infinity]]);
    return [thigh, ...leg];
  });
  return {
    body: group(torso, under, ...hind),
    length: l, girth: gr,
    shoulder: new THREE.Vector3(l * 0.36, 0, gr * 0.3),
    hip: new THREE.Vector3(-span / 2 + gr * 0.2, gr * 0.1, 0),
    chest: new THREE.Vector3(span / 2 - gr * 0.25, -gr * 0.1, gr * 0.7),
  };
}

/** Forelegs folded forward under its chin, lying along +X from the shoulder, paws in its socks. */
export function foldedPaws(k: Kit, shoulder: THREE.Vector3, girth: number, length: number, o: { fur?: THREE.Material; socks?: THREE.Material } = {}) {
  const socks = o.socks ?? k.dark, fur = o.fur ?? k.fur;
  return [-1, 1].map(side => {
    const r = girth * 0.32;
    const leg = turned(mesh(new THREE.CapsuleGeometry(r, length, 4, 12), side < 0 ? fur : fur, length / 2, 0, 0), 0, 0, -Math.PI / 2);
    const sock = turned(mesh(new THREE.CapsuleGeometry(r * 1.04, length * 0.45, 4, 12), socks, length * 0.72, 0, 0), 0, 0, -Math.PI / 2);
    const paw = sized(mesh(new THREE.SphereGeometry(r * 1.25, 11, 8), socks, length + r * 0.8, -r * 0.2, 0), 1.35, 0.7, 1.1);
    const toes = at(turned(claws(k, r * 1.1), 0, 0, -Math.PI / 2), length + r * 1.9, -r * 0.3, 0);
    const frost = at(turned(frostSleeve(k, length + r, r), 0, 0, Math.PI / 2), 0, 0, 0);
    const limb = group(leg, sock, paw, toes, frost);
    limb.position.set(shoulder.x, shoulder.y - girth * 0.62, shoulder.z + side * girth * 0.42 + girth * 0.25);
    limb.rotation.y = -side * 0.08;
    return limb;
  });
}

// ----------------------------------------------------------------- places

export const ringForm = (front: THREE.Group, degrees: number, scale: number): FormPiece => {
  front.scale.setScalar(scale);
  return { band: group(), front, alive: true, at: onRing(front, degrees) };
};
export const besideForm = (front: THREE.Group, scale: number): FormPiece => {
  front.scale.setScalar(scale);
  return { band: group(), front, alive: true, at: besideAt(front) };
};
export const behindForm = (front: THREE.Group, scale = GUARDIAN_SCALE): FormPiece => {
  front.scale.setScalar(scale);
  return { band: group(), front, alive: true, at: behindAt(front) };
};

/** Parts that never move, as one mesh a material (outfitKit.ts, bake): rims, studs, lines, plates. */
export const still = (...parts: THREE.Object3D[]) => bake(group(...parts));

// ------------------------------------------------------------------ life

export type FormLife = {
  seed: number;
  head: Head;
  /** Where its head is held awake and where it sinks asleep. */
  up: V3;
  down: V3;
  tilt?: number;
  /** What breathes. */
  body?: THREE.Object3D;
  tails?: Tail[];
  tips?: Tip[];
  limbs?: Limb[];
  /** Opened and folded slowly, wide with joy. */
  wings?: Array<{ pivot: THREE.Object3D; side: number; amp?: number; speed?: number; joy?: number }>;
  /** A wing that beats fast (a hummingbird, an insect). */
  beats?: Array<{ pivot: THREE.Object3D; side: number; amp: number; hz: number }>;
  swordArm?: THREE.Object3D;
  shieldArm?: THREE.Object3D;
  weapon?: THREE.Object3D;
  whip?: Tendril;
  /** Floats up and down. */
  float?: Array<{ part: THREE.Object3D; amp: number; speed?: number; phase?: number }>;
  /** Turns slowly round. */
  spin?: Array<{ part: THREE.Object3D; speed: number; axis: "x" | "y" | "z" }>;
  lights?: Array<{ parent?: THREE.Object3D; at: V3; colour: number; size: number; base: number }>;
  /** Jets that flare when it moves and with joy. */
  jets?: Array<{ at: V3; colour: number; size: number }>;
  snore?: V3;
  /** Little lights that circle it. */
  orbit?: { geometry: THREE.BufferGeometry; material: THREE.Material; count: number; r: number; y: number; z: number; speed: number; size: number; tilt?: number; colour: number; x?: number };
  more?: (piece: Piece) => ((f: SoulFrame) => void) | void;
};

/** How many times its own radius a spark's halo is across. */
const HALO = 11;

/** The radius of an animal's skull in its head's own units (souls/creatures.ts, animal). */
export const SKULL = 0.5;

/**
 * A knight's salute, as it greets the reader (soul.ts, greet), in radians at
 * its height: the sword arm up and in before its face, and the weapon turned
 * back in its hand by nearly as much, so a sword, a spear or a staff is held
 * upright there rather than levelled at the reader; the shield arm drawn in.
 */
export const SALUTE = { arm: [-1.5, 0.7], weapon: [1.35, -0.6], shield: [-0.45, -0.3] } as const;

/** What every form does (fox.ts's, for all of them), and what is its own on top. */
export function formLife(front: THREE.Object3D, life: FormLife) {
  const { look, mouth, face } = life.head;
  front.userData.talks = {};
  /* A tap on it brings the camera to its face and chest, not to the whole
     of it: a knight with its spear, or a guardian with its wings, is as big
     as she is, and framed whole it hardly came nearer (Chi, 2026-12-12:
     點到寵物時應該要 zoom in). Its head is marked with its skull's radius
     (souls/creatures.ts, animal), and souls/ends.ts frames from that, a
     little below it to take in the chest: never from what the head wears. */
  life.head.look.head.userData.closeLook = SKULL;
  return alive(front, piece => {
    const snore = life.snore ? new Snore(piece, face, life.snore, 0.2) : null;
    const tails = life.tails ?? [];
    const wags = tails.map(one => new Spring(one.bend, 1, 0.35));
    const glows = (life.lights ?? []).map(l => ({ glow: new Glow(piece, l.parent ?? front, l.colour, l.size, l.at), base: l.base }));
    const jets = (life.jets ?? []).map(j => new Glow(piece, front, j.colour, j.size, j.at));
    const o = life.orbit;
    const motes = o ? new Motes(piece, front, o.count, o.geometry, o.material) : null;
    /* A spark's halo goes by how big the spark is. It went by `size` alone,
       and a spark of 0.02 wore a light four across: nine of them, each most of
       the screen, laid over one another and again in the mirror, an orange
       mist that cost a phone more than the whole of the pet (2026-12-15). */
    if (o && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const halo = o ? o.geometry.boundingSphere!.radius * o.size * HALO : 0;
    const moteGlows = o ? Array.from({ length: o.count }, () => new Glow(piece, front, o.colour, halo)) : [];
    const extra = life.more?.(piece);
    return (f: SoulFrame) => {
      drowse(f, look, mouth, life.seed, life.up, life.down, life.tilt ?? -0.22);
      snore?.update(f);
      /* Greeting the reader before it talks (Chi, 2026-12-13: 說話前先有反應;
         soul.ts, greet): each form with what it has. A knight raises its
         sword before its face and brings its shield in; wings open wide; its
         chest swells, its lights and jets flare, what circles it swings
         out, a whip cracks and tentacles ripple. The hop is the soul's. */
      const hi = greeting(f.greet);
      const cold = f.world.snow * (1 - f.joy);
      tails.forEach((one, i) => {
        const swing = Math.sin(f.c * 0.9 - i * 0.55) * 0.22 * (0.25 + f.awake) + f.joy * Math.sin(f.t * 12 - i * 0.7) * 0.45;
        const bend = wags[i].to(one.bend - cold * 0.6 + swing, f.dt);
        one.tail.pose(bend, one.wave + f.awake * 0.05 + f.joy * 0.08, f.t * (1 + f.awake * 1.4) + one.phase, 0.06, 1, Math.sin(f.c * 0.47 + i) * 0.3 * f.awake);
      });
      if (life.tips) followTips(piece, life.tips);
      for (const limb of life.limbs ?? []) {
        const sway = limb.sway ?? 0.1;
        limb.tendril.pose(limb.bend + Math.sin(f.c * 0.8 + limb.phase) * sway * (0.3 + f.awake) + f.joy * Math.sin(f.t * 9 + limb.phase) * 0.25 + hi * Math.sin(f.t * 14 + limb.phase) * 0.3, limb.wave + f.awake * 0.03, f.t * (0.8 + f.awake * 0.8) + limb.phase, 0.04, 1, (limb.curl ?? 0) + Math.sin(f.c * 0.6 + limb.phase) * 0.25 * f.awake);
      }
      if (life.whip) life.whip.pose(0.9 + Math.sin(f.c * 1.3) * 0.5 * f.awake - f.joy * 0.8 - hi * 1.0, 0.12 + f.joy * 0.25, f.t * (2 + f.joy * 6), 0.1, 1, Math.sin(f.c * 0.9) * 1.2);
      if (life.body) piece.size(life.body, 1 + hi * 0.035, 1 + Math.sin(f.t * 1.5) * 0.022 + hi * 0.05, 1 + Math.sin(f.t * 1.5) * 0.018 + hi * 0.035);
      for (const w of life.wings ?? []) piece.turn(w.pivot, 0, w.side * (Math.sin(f.c * (w.speed ?? 0.6) + (w.side > 0 ? 0.4 : 0)) * (w.amp ?? 0.1) - f.joy * (w.joy ?? 0.3) - hi * 0.35), w.side * (Math.sin(f.c * (w.speed ?? 0.6) * 0.7) * 0.04 + hi * 0.42));
      for (const b of life.beats ?? []) piece.turn(b.pivot, 0, b.side * Math.sin(f.t * b.hz * TAU) * b.amp * (0.3 + f.awake * 0.7), 0);
      if (life.swordArm) piece.turn(life.swordArm, Math.sin(f.c * 0.8) * 0.05 - f.joy * 0.4 + hi * SALUTE.arm[0], 0, Math.sin(f.c * 0.6) * 0.04 - f.joy * 0.25 + hi * SALUTE.arm[1]);
      if (life.shieldArm) piece.turn(life.shieldArm, Math.sin(f.c * 0.7 + 1) * 0.04 + hi * SALUTE.shield[0], 0, hi * SALUTE.shield[1]);
      if (life.weapon) piece.turn(life.weapon, Math.sin(f.t * 1.1) * 0.03 + hi * SALUTE.weapon[0], 0, hi * SALUTE.weapon[1]);
      for (const fl of life.float ?? []) piece.move(fl.part, 0, Math.sin(f.t * (fl.speed ?? 0.9) + (fl.phase ?? 0)) * fl.amp, 0);
      for (const sp of life.spin ?? []) {
        const a = f.c * sp.speed;
        piece.turn(sp.part, sp.axis === "x" ? a : 0, sp.axis === "y" ? a : 0, sp.axis === "z" ? a : 0);
      }
      for (const { glow, base } of glows) glow.set(base * (0.55 + f.awake * 0.25 + f.joy * 0.5 + f.night * 0.3 + hi * 0.9), 1 + Math.sin(f.t * 2.3) * 0.08 + hi * 0.25);
      jets.forEach((jet, i) => jet.set((0.35 + f.awake * 0.25 + f.joy * 0.6 + f.night * 0.25 + hi * 0.8) * (0.85 + Math.sin(f.t * 17 + i) * 0.15), 1 + f.joy * 0.4 + hi * 0.5));
      if (o && motes) {
        motes.show(true);
        for (let i = 0; i < o.count; i += 1) {
          const a = f.c * o.speed + (i / o.count) * TAU;
          const bob = Math.sin(f.t * 1.7 + i * 1.3) * 0.04;
          const r = o.r * (1 + hi * 0.4);
          const x = (o.x ?? 0) + Math.cos(a) * r, y = o.y + Math.sin(a) * r * (o.tilt ?? 0.5) + bob, z = o.z + Math.sin(a) * 0.15;
          const flicker = 0.85 + Math.sin(f.t * 9 + hash(i) * 20) * 0.15;
          motes.set(i, x, y, z, o.size * flicker, 0, a, 0);
          moteGlows[i].sprite.position.set(x, y, z);
          moteGlows[i].set(0.55 * (0.6 + f.joy * 0.4), flicker);
        }
      }
      extra?.(f);
    };
  });
}

/** 0..1 eased in and out, for a thing that comes and goes. */
export const ease = (x: number) => smooth(x);
export { mix };
