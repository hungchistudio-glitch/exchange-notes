import * as THREE from "three";

import { along, mapped } from "../companions";
import { buildStarWhale } from "../hatchlings";
import { group, mesh, phys, std, taperedTube } from "../outfitKit";
import { real } from "../realism";
import { hash, TAU } from "../souls/soul";
import { type FormPiece } from "./crystal";
import {
  at, beam, behindForm, besideForm, core, crown, formLife, head, helm, kitOf, ringForm, shield, sized, thrusters, turned, warrior,
  weapon, wings, type Colours, type Head, type Kit, type V3,
} from "./kit";
import { guardian } from "./majesty";

/* =========================================================
   The star whale's forms (Chi, 2026-12-12): 星艦領航員 → 宇宙鯨.
   It swims the night: what it carries on its back is the sky.

     0 寶寶   hanging from her ear under a moon (hatchlings.ts)
     1 少年   星斑鯨: a constellation of crystal stars down its back, its
              flukes edged in crystal
     2 成年   巡游鯨: swimming above her ring, blowing a column of stars
     3 完全體 星艦領航員: beside her, a fishtail, a visor and jets, a
              star map for a shield and a star for a spear
     4 究極體 宇宙鯨: behind her, a nebula at its back, fins of light for
              wings, a crown of stars, its great tail rising
   ========================================================= */

const COLOURS: Colours = { body: 0x2d4fa8, pale: 0xe8f0ff, dark: 0x1a2f6a, crystal: 0xb8d8ff, glow: 0x8fd0ff, core: 0xf4f8ff, iris: 0x4aa8ff, wet: true };

/** A whale's hide: dark above, pale below, by which way each point faces (the first form's own). */
function hideOf() {
  return real(mapped(phys(0xffffff, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 }), along([[0, 0x13236b], [0.4, 0x22418f], [0.62, 0x3b6fc4], [0.7, 0xdfeaff], [1, 0xf6f9ff]])), { skin: { kind: "wet", scale: 0.12 } });
}
/** Paints a geometry's hide by its normals: its back dark, its belly pale. */
function byFacing(geometry: THREE.BufferGeometry) {
  const uv = geometry.attributes.uv, nor = geometry.attributes.normal;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5, 0.5 - nor.getY(i) * 0.5);
  return geometry;
}
const navyOf = () => real(phys(0x1c357f, { roughness: 0.22, clearcoat: 1 }), { skin: { kind: "wet", scale: 0.12 } });

/**
 * Its face: a broad, blunt head, a pale throat with grooves under it, pink
 * cheeks, and a blowhole on top.
 */
function whaleHead(k: Kit, scale: number, place: V3, o: { visor?: boolean } = {}): Head {
  return head(k, { fur: k.c.body, pale: k.c.pale, ears: "none", muzzle: 0, eye: 0.08, wide: 1.12, wet: true }, {
    // A whale's: a broad rostrum over a pleated throat, small eyes low at the corners of its smile.
    skull: [1.06, 0.9, 1.1], snout: [{ at: [0, 0, 0.36], size: [0.38, 0.23, 0.42] }], eyesAt: [0.38, 0.02],
    stage: k.g.stage, scale, at: place, visor: o.visor, mouth: [0, -0.13, 0.74], mouthSize: 0.07,
    dress(look) {
      look.head.scale.set(1.22, 0.94, 1.04);
      const throat = sized(mesh(new THREE.SphereGeometry(0.5, 22, 14), phys(0xeef3ff, { roughness: 0.3, clearcoat: 0.8 }), 0, -0.2, 0.14), 0.9, 0.6, 1.08);
      const grooves = phys(0xaebfe2, { roughness: 0.4 });
      const pleats = [-2, -1, 0, 1, 2].map(i => beam(grooves, [i * 0.08, -0.47, 0.32 - Math.abs(i) * 0.04], [i * 0.11, -0.4, -0.06], 0.008));
      const cheeks = [-1, 1].map(side => sized(mesh(new THREE.SphereGeometry(1, 10, 8), phys(0xffa7c4, { roughness: 0.6 }), side * 0.3, -0.1, 0.39), 0.07, 0.04, 0.03));
      const blowhole = sized(mesh(new THREE.SphereGeometry(0.05, 10, 6), std(0x0e1a3e, 0, 0.6), 0, 0.47, -0.05), 1.4, 0.35, 0.8);
      look.head.add(throat, ...pleats, ...cheeks, blowhole);
    },
  });
}

/** Its body behind its head, back along -Z from the origin; flukes on a pivot at the end. */
function whaleBody(k: Kit, length: number, radius: number) {
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.03, -length * 0.35], [0, 0.05, -length * 0.7], [0, 0.13, -length]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const at_ = (t: number) => radius * (1 - t * 0.82) * (t < 0.1 ? 0.92 + t * 0.8 : 1);
  const trunk = mesh(byFacing(taperedTube(curve, at_, 40, 20)), hideOf());
  const navy = navyOf();
  const fluke = (side: number) => turned(sized(mesh(new THREE.SphereGeometry(1, 18, 10), navy, side * radius * 0.5, 0, -radius * 0.35), radius * 0.85, radius * 0.12, radius * 0.5), 0, side * 0.55, 0);
  const flukes = group(fluke(-1), fluke(1));
  flukes.position.copy(curve.getPoint(1));
  const fins = [-1, 1].map(side => {
    const fin = group(turned(sized(mesh(new THREE.SphereGeometry(1, 14, 8), navy, side * radius * 0.55, 0, 0), radius * 0.7, radius * 0.1, radius * 0.32), 0, side * 0.4, 0));
    fin.position.set(side * radius * 0.85, -radius * 0.45, -length * 0.18);
    fin.rotation.z = side * -0.5;
    return fin;
  });
  return { trunk, flukes, fins, curve, radius: at_ };
}

/** Crystal stars down its back, joined by lines of light: a constellation. */
function backStars(k: Kit, curve: THREE.Curve<THREE.Vector3>, radius: (t: number) => number, count: number, size: number) {
  const places: V3[] = Array.from({ length: count }, (_, i) => {
    const t = 0.12 + (i / (count - 1)) * 0.7, p = curve.getPoint(t), side = (hash(i * 5.1) - 0.5) * 0.9;
    return [p.x + Math.sin(side) * radius(t), p.y + Math.cos(side) * radius(t) * 1.02, p.z];
  });
  const stars = places.map((p, i) => sized(mesh(new THREE.OctahedronGeometry(i % 2 ? size * 0.7 : size, 0), i % 3 ? k.shell : k.heart, ...p), 1, 1.3, 1));
  const lines = places.slice(1).map((p, i) => beam(k.light, places[i], p, size * 0.12));
  return group(...stars, ...lines);
}

/** A column of stars blown from its blowhole: clear water, and stars at its crown. */
function spout(k: Kit, height: number) {
  const column = mesh(new THREE.CylinderGeometry(0.012, 0.03, height, 10, 1, true), k.clear, 0, height / 2, 0);
  const spray = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU, r = 0.05 + hash(i) * 0.05;
    return sized(mesh(new THREE.OctahedronGeometry(0.018 + hash(i + 3) * 0.012, 0), i % 2 ? k.heart : k.shell, Math.cos(a) * r, height + 0.02 - r * 0.8, Math.sin(a) * r), 1, 1.3, 1);
  });
  return group(column, ...spray);
}

/** A nebula's cloud: soft colour, thickest in the middle, painted once. */
function nebulaTexture() {
  const S = 96, data = new Uint8Array(S * S * 4);
  const tones = [new THREE.Color(0x5a6cff), new THREE.Color(0xb48cff), new THREE.Color(0x7fd8ff), new THREE.Color(0xff9ad6)];
  const blobs = Array.from({ length: 7 }, (_, i) => ({ x: 0.25 + hash(i * 3) * 0.5, y: 0.25 + hash(i * 3 + 1) * 0.5, r: 0.14 + hash(i * 3 + 2) * 0.16, c: tones[i % tones.length] }));
  const c = new THREE.Color();
  for (let y = 0; y < S; y += 1) for (let x = 0; x < S; x += 1) {
    const u = x / (S - 1), v = y / (S - 1);
    let w = 0;
    c.setRGB(0, 0, 0);
    for (const b of blobs) {
      const d = Math.hypot(u - b.x, v - b.y) / b.r, k = Math.exp(-d * d * 1.6);
      c.r += b.c.r * k; c.g += b.c.g * k; c.b += b.c.b * k; w += k;
    }
    const edge = Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2);
    const i = (y * S + x) * 4;
    data.set([Math.min(255, (c.r / Math.max(w, 1e-3)) * 255), Math.min(255, (c.g / Math.max(w, 1e-3)) * 255), Math.min(255, (c.b / Math.max(w, 1e-3)) * 255), Math.min(1, w * 0.8) * edge * edge * 255], i);
  }
  const texture = new THREE.DataTexture(data, S, S);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// ------------------------------------------------------------- 1 少年

/* 星斑鯨: a constellation of crystal stars down its back, its flukes edged in crystal. */
function buildYoung(): FormPiece {
  const k = kitOf(COLOURS, 1);
  const drop = buildStarWhale(({ whale, flukes, fins, onHide }) => {
    // Seven crystal stars down its back, joined by lines of light.
    const places = [0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86].map((t, i) => onHide(t, (hash(i * 2.3) - 0.5) * 1.1));
    whale.add(...places.map((p, i) => sized(mesh(new THREE.OctahedronGeometry(i % 2 ? 0.006 : 0.009, 0), i % 3 ? k.shell : k.heart, ...p), 1, 1.3, 1)));
    whale.add(...places.slice(1).map((p, i) => beam(k.light, places[i], p, 0.0012)));
    // Its flukes' trailing edges, and its fins', in crystal: a sliver in each one's own frame (a sphere of 0.075 and of 0.07, flattened).
    flukes.children.forEach(one => one.add(sized(mesh(new THREE.SphereGeometry(0.075, 12, 6), k.shell, 0.04, 0, 0), 0.5, 0.6, 1.0)));
    fins.forEach(fin => fin.children[0].add(sized(mesh(new THREE.SphereGeometry(0.07, 10, 6), k.shell, -0.035, 0, 0), 0.5, 0.7, 1.0)));
  });
  // A little bigger than the one it was (tests/yumiSouls.test.ts: never smaller).
  const front = group(drop);
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 巡游鯨: swimming above her ring, blowing a column of stars. */
function buildCruising(): FormPiece {
  const k = kitOf(COLOURS, 2);
  const face = whaleHead(k, 0.4, [0, 0, 0]);
  const UP = [0, 0.01, 0] as const, DOWN = [0, -0.01, 0] as const;
  face.look.group.position.set(...UP);
  const body = whaleBody(k, 0.7, 0.19);
  body.trunk.position.z = -0.08;
  body.flukes.position.z -= 0.08;
  body.fins.forEach(fin => { fin.position.z -= 0.08; });
  const stars = backStars(k, body.curve, body.radius, 7, 0.018);
  stars.position.z = -0.08;
  const blow = spout(k, 0.42);
  blow.position.set(0, 0.18, -0.02);
  const swimmer = group(body.trunk, body.flukes, ...body.fins, stars, face.face, blow);
  // Swimming across the top of her ring, toward the reader and a little down its curve.
  swimmer.rotation.set(0.12, -1.0, 0);
  swimmer.position.set(0, 0.5, 0.05);
  const front = group(swimmer);
  formLife(front, {
    seed: 181, head: face, up: UP, down: DOWN, body: body.trunk,
    float: [{ part: swimmer, amp: 0.035, speed: 0.7 }],
    lights: [{ at: [0, 0.95, 0], colour: k.c.glow, size: 0.3, base: 0.45 }],
    more: piece => f => {
      // Its tail is what moves it: up, and slowly down; every so often it blows.
      piece.turn(body.flukes, Math.sin(f.t * 1.6) * 0.32 * (1 + f.joy), 0, 0);
      body.fins.forEach((fin, i) => piece.turn(fin, 0, 0, (i ? 1 : -1) * Math.sin(f.t * 1.2) * 0.2));
      const blowing = f.act(4, 8, 2.4), u = blowing >= 0 ? Math.sin(Math.PI * blowing) : 0;
      piece.size(blow, 1, 0.55 + 0.45 * Math.max(u, f.joy), 1);
    },
  });
  return ringForm(front, 112, 1.6);
}

// ------------------------------------------------------------- 3 完全體

/* 星艦領航員: beside her, a fishtail, a visor and jets, a star map for a shield and a star for a spear. */
function buildNavigator(): FormPiece {
  const k = kitOf(COLOURS, 3);
  const spear = weapon("spear", k);
  const map = shield("starmap", k, 0.27);
  const hide = navyOf();
  const w = warrior(k, { lower: "fishtail", weapon: spear.object, shield: map, hands: k.dark, front: k.pale, torso: hide, limbMaterial: hide, slim: 0.95 });
  const face = whaleHead(k, 0.55, [w.neck[0], w.neck[1] - 0.04, w.neck[2]], { visor: true });
  helm(k, face.look.head, ["visor"]);
  const UP = [0, 0.05, 0.03] as const, DOWN = [0, -0.04, 0.1] as const;
  face.look.group.position.set(...UP);
  // Its spear's head is a star: the crystal point (weapon(), at 0.95) in a ring of light, four rays across it.
  spear.object.add(at(mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 24), k.light), 0, 1.05, 0));
  spear.object.add(...[0, 1, 2, 3].map(i => at(turned(sized(mesh(new THREE.OctahedronGeometry(1, 0), k.shell), 0.018, 0.07, 0.018), 0, 0, i * Math.PI / 2), Math.cos(i * Math.PI / 2) * 0.09, 1.05 + Math.sin(i * Math.PI / 2) * 0.09, 0)));
  const jet = thrusters(k, w.back);
  w.front.add(face.face, ...jet.parts);
  formLife(w.front, {
    seed: 183, head: face, up: UP, down: DOWN, body: w.body, swordArm: w.swordArm, shieldArm: w.shieldArm, weapon: spear.object, limbs: w.limbs,
    jets: jet.jets.map(p => ({ at: p, colour: k.c.glow, size: 0.22 })),
    lights: [{ at: [0, 1.05, 0.3], colour: k.c.glow, size: 0.3, base: 0.65 }, { parent: face.look.head, at: [0, 0.06, 0.56], colour: 0xe0f0ff, size: 0.36, base: 0.5 }],
  });
  return besideForm(w.front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/* 宇宙鯨: behind her, a nebula at its back, fins of light for wings, a crown of stars, its great tail rising. */
function buildCosmic(): FormPiece {
  const k = kitOf(COLOURS, 4);
  const { body, neck, heartAt } = guardian(k, { build: "sea", tall: 0.9, chest: navyOf(), ruff: phys(0xeef3ff, { roughness: 0.3, clearcoat: 0.8 }), mane: false });
  const face = whaleHead(k, 0.8, neck);
  face.look.head.add(crown("stars", k));
  const UP = [0, 0.08, 0.06] as const, DOWN = [0, -0.08, 0.12] as const;
  face.look.group.position.set(...UP);
  const fins = wings("fin", k, { at: [0, 0.55, -0.3], span: 1.7, spread: 0.3, back: 0.25, tilt: 0.15 });
  // Its body carried on from its chest, down and round behind it, its great tail rising over its shoulder, flukes up.
  const curve = new THREE.CatmullRomCurve3([[0, 0.1, 0], [0.14, -0.5, -0.16], [0.68, -0.78, -0.5], [1.24, -0.28, -0.82], [1.42, 0.55, -0.98], [1.25, 1.25, -0.95]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const tail = mesh(byFacing(taperedTube(curve, t => 0.45 * (1 - t * 0.84), 44, 18)), hideOf());
  const navy = navyOf();
  const flukes = group(...[-1, 1].map(side => turned(sized(mesh(new THREE.SphereGeometry(1, 18, 10), navy, side * 0.2, 0, 0), 0.32, 0.07, 0.17), 0, side * 0.5, 0)));
  const end = curve.getPoint(1);
  flukes.position.copy(end);
  flukes.rotation.set(Math.PI / 2 - 0.3, 0, -0.4);
  const tailStars = backStars(k, curve, t => 0.45 * (1 - t * 0.84), 9, 0.035);
  // The nebula behind: three veils of colour, turning slowly, and stars through them.
  const veil = new THREE.MeshBasicMaterial({ map: nebulaTexture(), transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  const veils = [0, 1, 2].map(i => turned(sized(mesh(new THREE.PlaneGeometry(1, 1), veil, (i - 1) * 0.45, (i % 2) * 0.2, -i * 0.06), 2.2 - i * 0.3, 1.7 - i * 0.2, 1), 0, 0, i * 1.1));
  const starGeometry = new THREE.OctahedronGeometry(1, 0);
  const field = new THREE.InstancedMesh(starGeometry, k.heart, 48);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < 48; i += 1) {
    const a = hash(i * 1.7) * TAU, r = Math.sqrt(hash(i * 2.9)) * 1.25;
    p.set(Math.cos(a) * r, Math.sin(a) * r * 0.8, 0.05);
    s.setScalar(0.008 + hash(i * 4.1) * 0.016);
    field.setMatrixAt(i, m.compose(p, q, s));
  }
  // Centred where it turns about.
  const nebula = group(...veils, field);
  nebula.position.set(0, 0.85, -1.1);
  const heart = at(core(k, 0.09), heartAt[0], heartAt[1], heartAt[2] + 0.05);
  const front = group(nebula, tail, flukes, tailStars, ...fins.map(w => w.pivot), body, heart, face.face);
  formLife(front, {
    seed: 187, head: face, up: UP, down: DOWN, body,
    wings: fins.map(w => ({ ...w, amp: 0.12, speed: 0.45, joy: 0.35 })),
    spin: [{ part: nebula, speed: 0.03, axis: "z" }],
    lights: [{ at: [heartAt[0], heartAt[1], heartAt[2] + 0.2], colour: 0xe0f0ff, size: 0.75, base: 0.85 }],
    orbit: { geometry: new THREE.OctahedronGeometry(0.02, 0), material: k.light, count: 8, r: 1.45, y: 0.55, z: -0.1, speed: 0.15, size: 1, tilt: 0.5, colour: k.c.glow },
    more: piece => f => piece.turn(flukes, Math.sin(f.t * 0.9) * 0.18 * (1 + f.joy), 0, 0),
  });
  return behindForm(front);
}

export const STAR_WHALE_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCruising, 3: buildNavigator, 4: buildCosmic };
